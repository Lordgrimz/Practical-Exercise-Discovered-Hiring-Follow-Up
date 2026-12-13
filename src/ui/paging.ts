import type { RecordRow, Thresholds } from '../model'
import { ruleFor } from '../rules'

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
export function candidatePages(rows: RecordRow[], matches: (row: RecordRow) => boolean, sort: Sort = '') {
  const hits = new Set(rows.filter(matches))
  const conflicts = new Set<string>()
  for (const row of hits) if (row.conflict) conflicts.add(row.conflict)
  const visible = rows.filter(row => hits.has(row) || (row.conflict && conflicts.has(row.conflict)))
  if (sort) visible.sort(compareDays(sort))
  return { pages: paginate(visible), hits, related: visible.length - hits.size }
}

/** Actions cover only applications that go into an email this week. */
export const QUICK_FILTERS = {
  calls: {
    label: 'Check call history', context: 'Assessment Completed',
    matches: (row: RecordRow) => ruleFor(row.status)?.status === 'Assessment Completed',
  },
  bookings: {
    label: 'Check interview booking', context: 'Interview Requested',
    matches: (row: RecordRow) => ruleFor(row.status)?.status === 'Interview Requested',
  },
  over7: {
    label: 'Review long waits', context: 'Any status, more than 7 days',
    matches: (row: RecordRow) => row.age !== null && row.age > 7,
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
export function overdue(row: RecordRow, thresholds: Thresholds): { past: number; wait: number } | null {
  const rule = ruleFor(row.status)
  if (row.outcome !== 'included' || !rule || row.age === null) return null
  const wait = thresholds[rule.status]
  return { past: row.age - wait, wait }
}
