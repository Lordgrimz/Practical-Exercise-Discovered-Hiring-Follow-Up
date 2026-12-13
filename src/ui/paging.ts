import type { RecordRow } from '../model'

export const PAGE_SIZE = 50

/** Splits rows into pages, keeping rows that share a conflict group on one page. */
export function paginate(rows: RecordRow[], size = PAGE_SIZE): RecordRow[][] {
  const pages: RecordRow[][] = []
  let page: RecordRow[] = []
  let i = 0
  while (i < rows.length) {
    const group = rows[i].conflict
    let j = i + 1
    if (group) while (j < rows.length && rows[j].conflict === group) j++
    if (page.length > 0 && page.length + (j - i) > size) {
      pages.push(page)
      page = []
    }
    page.push(...rows.slice(i, j))
    i = j
  }
  if (page.length) pages.push(page)
  return pages
}
