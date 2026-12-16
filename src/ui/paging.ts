import type { RecordRow } from '../model'
import { WEEKLY_WAIT, ruleFor } from '../rules'
import { compareReviewOrder } from './reviewIssues'

export const PAGE_SIZE = 50

/** Preserve first occurrence order and pull scattered conflicts next to their first row. */
export function paginate(rows: RecordRow[], size = PAGE_SIZE): RecordRow[][] {
  const conflicts = new Map<string, RecordRow[]>()
  for (const row of rows) {
    if (!row.conflict) continue
    const group = conflicts.get(row.conflict)
    if (group) group.push(row)
    else conflicts.set(row.conflict, [row])
  }

  const pages: RecordRow[][] = []
  let page: RecordRow[] = []
  for (const row of rows) {
    const group = row.conflict ? conflicts.get(row.conflict) : [row]
    if (!group || group[0] !== row) continue
    if (page.length && page.length + group.length > size) {
      pages.push(page)
      page = []
    }
    // Even a pathological conflict larger than one page must stay bounded.
    for (const member of group) {
      if (page.length === size) {
        pages.push(page)
        page = []
      }
      page.push(member)
    }
  }
  if (page.length) pages.push(page)
  return pages
}

export type Sort = '' | 'desc' | 'asc'

/** Unknown ages sort last either way; ties keep source order because Array.sort is stable. */
function compareDays(sort: Exclude<Sort, ''>) {
  return (a: RecordRow, b: RecordRow) =>
    a.age === null || b.age === null ? Number(a.age === null) - Number(b.age === null)
      : sort === 'desc' ? b.age - a.age : a.age - b.age
}

/** Context may cross manager, status and search filters. Only direct matches count. */
export function candidatePages(rows: RecordRow[], matches: (row: RecordRow) => boolean, sort: Sort = '', held = false) {
  const hits = new Set(rows.filter(matches))
  const conflicts = new Set<string>()
  for (const row of hits) if (row.conflict) conflicts.add(row.conflict)
  const visible = rows.filter(row => hits.has(row) || (row.conflict && conflicts.has(row.conflict)))
  if (sort) visible.sort(compareDays(sort))
  else if (held) visible.sort(compareReviewOrder)
  return { pages: paginate(visible), hits, related: visible.length - hits.size }
}

/** Actions cover only applications that go into an email this week. */
export const QUICK_FILTERS = {
  calls: {
    label: 'Check call history', context: 'Assessment completed and past the wait',
    matches: (row: RecordRow) => row.flag === 'wait' && ruleFor(row.status)?.status === 'Assessment Completed',
  },
  bookings: {
    label: 'Check interview booking', context: 'Interview requested and past the wait',
    matches: (row: RecordRow) => row.flag === 'wait' && ruleFor(row.status)?.status === 'Interview Requested',
  },
  over7: {
    label: `Waiting over ${WEEKLY_WAIT} days`, context: `More than ${WEEKLY_WAIT} days in the current stage`,
    matches: (row: RecordRow) => row.age !== null && row.age > WEEKLY_WAIT,
  },
} as const
export type Quick = keyof typeof QUICK_FILTERS

export function matchesQuick(row: RecordRow, quick: Quick) {
  return row.outcome === 'included' && QUICK_FILTERS[quick].matches(row)
}

export function quickCounts(rows: RecordRow[]): Record<Quick, number> {
  const counts = { calls: 0, bookings: 0, over7: 0 }
  for (const row of rows) for (const quick of Object.keys(counts) as Quick[]) if (matchesQuick(row, quick)) counts[quick]++
  return counts
}

/** Days beyond the configured wait, for applications in an email. */
export function overdue(row: RecordRow): { past: number; wait: number } | null {
  if (row.outcome !== 'included' || row.flag !== 'wait' || row.age === null || row.wait === undefined) return null
  return { past: row.age - row.wait, wait: row.wait }
}
