import type { RecordRow } from '../model'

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

/** Context may cross manager, status and search filters. Only direct matches count. */
export function candidatePages(rows: RecordRow[], matches: (row: RecordRow) => boolean) {
  const hits = new Set(rows.filter(matches))
  const conflicts = new Set<string>()
  for (const row of hits) if (row.conflict) conflicts.add(row.conflict)
  const visible = rows.filter(row => hits.has(row) || (row.conflict && conflicts.has(row.conflict)))
  return { pages: paginate(visible), hits, related: visible.length - hits.size }
}
