import { useState } from 'react'
import { PAGE_SIZE } from './paging'

export function usePage<T>(rows: T[]) {
  const [page, setPage] = useState(0)
  const count = Math.ceil(rows.length / PAGE_SIZE)
  const current = Math.min(page, count - 1)
  const start = current * PAGE_SIZE
  const pager = count > 1 && <div className="fix-bar">
    <button type="button" className="btn btn-ghost" disabled={!current} onClick={() => setPage(current - 1)}>Previous group page</button>
    <span>Page {current + 1} of {count}</span>
    <button type="button" className="btn btn-ghost" disabled={current + 1 === count} onClick={() => setPage(current + 1)}>Next group page</button>
  </div>
  return { visible: rows.slice(start, start + PAGE_SIZE), pager, current }
}
