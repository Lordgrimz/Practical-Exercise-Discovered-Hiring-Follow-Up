import { Fragment, memo, useMemo, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import type { RecordRow } from '../model'
import { normalizeText, ruleFor } from '../rules'
import { days, plural } from './format'
import { candidatePages } from './paging'
import './Tables.css'

const outcomes = {
  all: 'All', included: 'In emails', held: 'Needs review', below: 'Waiting',
  closed: 'Closed', duplicate: 'Duplicates', empty: 'Empty',
}
const priorities = { high: 'High · Overdue', medium: 'Medium · Check data', low: 'Low · Within wait' }
const fields = ['job', 'manager', 'status'] as const
type Outcome = keyof typeof outcomes
type Props = {
  rows: RecordRow[]
  initial: { outcome: 'all' | 'held'; manager: string; priority: '' | 'high' }
  onManager: (name: string) => void
}
const defaults = { outcome: 'all' as Outcome, search: '', job: '', manager: '', priority: '', status: '' }

function reviewReason(row: RecordRow) {
  if (row.malformed) return 'Malformed row'
  if (row.conflict) return 'Conflict'
  if (!row.date.trim()) return 'Missing date'
  if (!row.manager) return 'No manager'
  if (!row.status) return 'Missing status'
  if (!ruleFor(row.status)) return 'Unknown status'
  if (row.age === null) return 'Invalid date'
  if (!row.name) return 'Missing name'
  if (!row.email) return 'Missing email'
  if (!row.job) return 'Missing job'
  return null
}

const outcomeLabels = { ...outcomes, included: 'In email', duplicate: 'Duplicate' }

function Details({ row }: { row: RecordRow }) {
  return <div className="candidate-detail">
    <span className="candidate-outcome" data-outcome={row.outcome}>{outcomeLabels[row.outcome]}</span>
    <p>{row.reason}</p>
    {row.warnings.filter(w => !row.reason.includes(w)).map((w, i) => <p key={i}>{w}</p>)}
    {row.action && <p><strong>{row.outcome === 'held' ? 'How to fix' : 'Next step'}</strong> {row.action}</p>}
    <p>CSV row {row.row}{row.email && ' · ' + row.email}
      {row.date.trim() && ' · Status date ' + row.date}
      {row.section && ' · ' + row.section}</p>
    {row.malformed && <p>Original fields <code>{JSON.stringify(row.raw)}</code></p>}
  </div>
}

const Options = memo(function Options({ values }: { values: string[] }) {
  return <>{values.map(value => <option key={value} value={value}>{value}</option>)}</>
})

export function Candidates({ rows, initial, onManager }: Props) {
  const [filters, setFilters] = useState<typeof defaults>({ ...defaults, ...initial })
  const [page, setPage] = useState(0)
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  function update(changes: Partial<typeof defaults>) {
    setFilters({ ...filters, ...changes })
    setPage(0)
  }
  const unassigned = '\0'
  const options = useMemo(() => fields.map(field => ({
    field, values: [...new Set(rows.map(row => row[field]).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
  })), [rows])
  const { pages, hits, related } = useMemo(() => {
    const query = normalizeText(filters.search)
    return candidatePages(rows, row =>
      (filters.outcome === 'all' || filters.outcome === row.outcome)
      && (!filters.priority || filters.priority === row.priority)
      && fields.every(field => !filters[field] || (filters[field] === unassigned ? !row[field] : filters[field] === row[field]))
      && (!query || String(row.row) === query.replace(/^(row\s*|#)/, '')
        || [row.name, row.email, row.job, row.manager].some(value => normalizeText(value).includes(query))))
  }, [rows, filters])
  const current = Math.min(page, Math.max(0, pages.length - 1))
  return <section className="candidates" aria-label="Candidates">
    <div className="candidate-outcomes" role="group" aria-label="Outcome">
      {(Object.keys(outcomes) as Outcome[]).filter(key => key !== 'empty' || rows.some(row => row.outcome === 'empty')).map(outcome =>
        <button key={outcome} type="button" aria-pressed={filters.outcome === outcome}
          data-testid={'outcome-' + outcome} onClick={() => update({ outcome, priority: outcome === 'held' ? filters.priority : '' })}>{outcomes[outcome]}</button>)}
    </div>
    <div className="candidate-filters">
      <input type="search" data-testid="candidate-search" aria-label="Search candidates, jobs, managers or row numbers"
        placeholder="Candidate, job, manager or row" value={filters.search}
        onChange={e => update({ search: e.target.value })} />
      {options.map(({ field, values }) =>
        <select key={field} data-testid={'filter-' + field} aria-label={field[0].toUpperCase() + field.slice(1)}
          value={filters[field]} onChange={e => update({ [field]: e.target.value })}>
          <option value="">{field === 'status' ? 'All statuses' : 'All ' + field + 's'}</option>
          {field === 'manager' && <option value={unassigned}>Unassigned</option>}
          <Options values={values} />
        </select>)}
      <select data-testid="filter-priority" aria-label="Priority" value={filters.priority}
        onChange={e => update({ priority: e.target.value, outcome: e.target.value ? 'held' : filters.outcome })}>
        <option value="">All priorities</option>
        {Object.entries(priorities).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      <button type="button" className="link-btn" data-testid="clear-filters" onClick={() => update(defaults)}>Clear filters</button>
    </div>
    <nav className="candidate-pages" aria-label="Candidate pages">
      <span aria-live="polite">{plural(hits.size, 'row')}{related > 0 && ' + ' + related + ' related'}
        {pages.length > 1 && ' · Page ' + (current + 1) + ' of ' + pages.length}</span>
      {pages.length > 1 && <div>
        {([
          ['First page', 0, ChevronsLeft], ['Previous page', current - 1, ChevronLeft],
          ['Next page', current + 1, ChevronRight], ['Last page', pages.length - 1, ChevronsRight],
        ] as const).map(([label, target, Icon]) =>
          <button key={label} type="button" className="btn btn-ghost btn-icon" aria-label={label}
            disabled={target === current || target < 0 || target >= pages.length}
            onClick={() => setPage(target)}><Icon size={17} aria-hidden /></button>)}
      </div>}
    </nav>
    {!hits.size ? <p>No candidates match these filters.</p> :
      <div className="candidate-scroll" role="region" aria-label="Candidate results" tabIndex={0}>
        <table>
          <thead><tr>{['Row', 'Candidate', 'Job', 'Manager', 'Status', 'Days', 'Outcome', 'Details'].map(label =>
            <th scope="col" key={label}>{label}</th>)}</tr></thead>
          <tbody>{pages[current].map(row => {
            const open = expanded.has(row.row)
            const id = 'candidate-details-' + row.row
            return <Fragment key={row.row}>
              <tr data-testid="candidate-row" data-row={row.row} data-outcome={row.outcome}
                data-priority={row.priority ?? ''}>
                <td><span className="row-prefix">Row </span>{row.row}</td>
                <th scope="row">{row.name || '—'}{!hits.has(row) && <small>Related row · outside filters</small>}</th>
                <td>{row.job || '—'}</td>
                <td>{row.manager ? <button className="link-btn" type="button"
                  onClick={() => onManager(row.manager)}>{row.manager}</button> : '—'}</td>
                <td className="candidate-status">{row.status || 'Missing status'}</td>
                <td title={days(row.age)}><span className="age-number">{row.age ?? '—'}</span><span className="age-label">{row.age === null ? 'Days unknown' : days(row.age)}</span></td>
                <td>
                  <span className="candidate-outcome" data-outcome={row.outcome}>{outcomeLabels[row.outcome]}</span>
                  {row.outcome === 'held' && <div className="candidate-review">
                    {reviewReason(row)}
                    {row.priority && <span>{priorities[row.priority]}</span>}
                  </div>}
                </td>
                <td><button className="btn btn-ghost btn-icon" type="button" aria-expanded={open}
                  aria-controls={open ? id : undefined} aria-label={'Details for row ' + row.row}
                  data-testid="row-details" onClick={() => {
                    const next = new Set(expanded)
                    if (open) next.delete(row.row)
                    else next.add(row.row)
                    setExpanded(next)
                  }}><ChevronDown size={16} aria-hidden /></button></td>
              </tr>
              {open && <tr id={id}><td colSpan={8}><Details row={row} /></td></tr>}
            </Fragment>
          })}</tbody>
        </table>
      </div>}
  </section>
}
