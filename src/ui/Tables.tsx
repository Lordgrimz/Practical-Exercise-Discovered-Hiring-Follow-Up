import { useMemo, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronsRight, ChevronsLeft } from 'lucide-react'
import type { RecordRow } from '../model'
import { days } from './format'
import { paginate } from './paging'

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 } as const
const PRIORITY_LABEL = { high: 'High', medium: 'Medium', low: 'Low' } as const

const OUTCOME_LABEL: Record<RecordRow['outcome'], string> = {
  included: 'In email',
  held: 'Held for review',
  below: 'Within waiting period',
  closed: 'Closed',
  duplicate: 'Extra copy',
  empty: 'Empty record',
}

export function outcomeLabel(row: RecordRow): string {
  if (row.outcome === 'held' && row.priority) return `Held · ${PRIORITY_LABEL[row.priority]}`
  return OUTCOME_LABEL[row.outcome]
}

function Cell({ value }: { value: string }) {
  return value.trim() ? <>{value}</> : <span className="missing">Missing</span>
}

function Pager({
  page, pages, total, onPage, testId, label,
}: {
  page: number; pages: number; total: number; onPage: (p: number) => void; testId: string; label: string
}) {
  if (pages <= 1) return <p className="pager-note">{total === 1 ? '1 row' : `${total} rows`}</p>
  return (
    <nav className="pager" aria-label={`${label} pages`}>
      <span className="pager-note" aria-live="polite">Page {page + 1} of {pages} · {total} rows</span>
      <div className="pager-buttons">
        <button type="button" className="btn btn-ghost btn-icon" onClick={() => onPage(0)} disabled={page === 0} aria-label="First page">
          <ChevronsLeft size={16} aria-hidden />
        </button>
        <button type="button" className="btn btn-ghost btn-icon" onClick={() => onPage(page - 1)} disabled={page === 0} aria-label="Previous page">
          <ChevronLeft size={16} aria-hidden />
        </button>
        <button type="button" className="btn btn-ghost btn-icon" data-testid={testId} onClick={() => onPage(page + 1)} disabled={page >= pages - 1} aria-label="Next page">
          <ChevronRight size={16} aria-hidden />
        </button>
        <button type="button" className="btn btn-ghost btn-icon" onClick={() => onPage(pages - 1)} disabled={page >= pages - 1} aria-label="Last page">
          <ChevronsRight size={16} aria-hidden />
        </button>
      </div>
    </nav>
  )
}

function usePaged(rows: RecordRow[]) {
  const pages = useMemo(() => paginate(rows), [rows])
  const [page, setPage] = useState(0)
  const current = Math.min(page, Math.max(0, pages.length - 1))
  return { pages, current, rows: pages[current] ?? [], setPage }
}

export function Disclosure({
  open, onToggle, testId, title, meta, controls, children,
}: {
  open: boolean; onToggle: () => void; testId: string; title: string; meta: ReactNode; controls: string; children: ReactNode
}) {
  return (
    <section className="disclosure">
      <h3 className="disclosure-heading">
        <button type="button" className="disclosure-toggle" data-testid={testId} aria-expanded={open} aria-controls={controls} onClick={onToggle}>
          <ChevronDown size={16} aria-hidden className={open ? 'chev open' : 'chev'} />
          <span>{title}</span>
          <span className="disclosure-meta">{meta}</span>
        </button>
      </h3>
      {open && <div id={controls} className="disclosure-body">{children}</div>}
    </section>
  )
}

function Details({ row }: { row: RecordRow }) {
  return <>
    {row.reason}
    {row.malformed && <div className="sub">Original fields · {JSON.stringify(row.raw)}</div>}
    {!row.malformed && row.warnings.filter(w => !row.reason.includes(w)).map(w => <div key={w} className="sub">{w}</div>)}
  </>
}

export function sortHeld(rows: RecordRow[]): RecordRow[] {
  const anchor = new Map<string, number>()
  for (const r of rows) if (r.conflict) anchor.set(r.conflict, Math.min(anchor.get(r.conflict) ?? r.row, r.row))
  return [...rows].sort((a, b) =>
    PRIORITY_ORDER[a.priority ?? 'medium'] - PRIORITY_ORDER[b.priority ?? 'medium']
    || a.job.trim().toLowerCase().localeCompare(b.job.trim().toLowerCase())
    || (a.conflict ? anchor.get(a.conflict)! : a.row) - (b.conflict ? anchor.get(b.conflict)! : b.row)
    || a.row - b.row)
}

export function ReviewTable({ rows }: { rows: RecordRow[] }) {
  const sorted = useMemo(() => sortHeld(rows), [rows])
  const paged = usePaged(sorted)
  let lastPriority: string | undefined
  return (
    <>
      <div className="table-wrap" role="region" aria-label="Held records" tabIndex={0}>
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Row</th>
              <th scope="col">Candidate</th>
              <th scope="col">Job</th>
              <th scope="col">Manager</th>
              <th scope="col">Status</th>
              <th scope="col">Days</th>
              <th scope="col">Reason and correction</th>
            </tr>
          </thead>
          <tbody>
            {paged.rows.map((row) => {
              const priority = row.priority ?? 'medium'
              const header = priority !== lastPriority
              lastPriority = priority
              return [
                header && (
                  <tr key={`h-${priority}-${row.row}`} className="group-row">
                    <th scope="colgroup" colSpan={7}>
                      <span className={`badge badge-${priority}`}>{PRIORITY_LABEL[priority]} priority</span>
                    </th>
                  </tr>
                ),
                <tr key={row.row} data-testid="review-row" data-row={row.row} className={row.conflict ? 'conflict-row' : undefined}>
                  <td className="num">{row.row}</td>
                  {row.malformed ? <td colSpan={5}>Fields cannot be matched safely</td> : <>
                    <td><Cell value={row.name} /></td>
                    <td><Cell value={row.job} /></td>
                    <td><Cell value={row.manager} /></td>
                    <td><Cell value={row.status} />{row.date.trim() && <div className="sub">{row.date}</div>}</td>
                    <td className="nowrap">{days(row.age)}</td>
                  </>}
                  <td className="reason">
                    <Details row={row} />
                    {row.action && <div className="sub">{row.action}</div>}
                  </td>
                </tr>,
              ]
            })}
          </tbody>
        </table>
      </div>
      <Pager page={paged.current} pages={paged.pages.length} total={sorted.length} onPage={paged.setPage} testId="review-next" label="Held records" />
    </>
  )
}

export function OutcomesTable({ rows }: { rows: RecordRow[] }) {
  const sorted = useMemo(() => [...rows].sort((a, b) => a.row - b.row), [rows])
  const paged = usePaged(sorted)
  return (
    <>
      <div className="table-wrap" role="region" aria-label="All rows by outcome" tabIndex={0}>
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Row</th>
              <th scope="col">Candidate</th>
              <th scope="col">Job</th>
              <th scope="col">Manager</th>
              <th scope="col">Status</th>
              <th scope="col">Days</th>
              <th scope="col">Outcome</th>
              <th scope="col">Reason</th>
            </tr>
          </thead>
          <tbody>
            {paged.rows.map((row) => (
              <tr key={row.row} data-testid="outcome-row" data-row={row.row}>
                <td className="num">{row.row}</td>
                <td>{row.name}</td>
                <td>{row.job}</td>
                <td>{row.manager}</td>
                <td>{row.status}</td>
                <td className="nowrap">{row.outcome === 'empty' ? '' : days(row.age)}</td>
                <td className="nowrap"><span className={`outcome outcome-${row.outcome}`}>{outcomeLabel(row)}</span></td>
                <td className="reason">
                  <Details row={row} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={paged.current} pages={paged.pages.length} total={sorted.length} onPage={paged.setPage} testId="outcomes-next" label="Outcomes" />
    </>
  )
}
