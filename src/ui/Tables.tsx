import { Fragment, memo, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, SlidersHorizontal, X } from 'lucide-react'
import type { ActiveStatus, RecordRow } from '../model'
import { normalizeText, ruleFor, WEEKLY_WAIT } from '../rules'
import { days, plural } from './format'
import { candidatePages, matchesQuick, overdue, quickCounts, QUICK_FILTERS, type Quick, type Sort } from './paging'
import {
  clearScope, DEFAULT_FILTERS, FIELDS, OUTCOMES, panelCount, removeScope, scopeChips, setFilter,
  UNASSIGNED, type Filters, type Outcome,
} from './candidateFilters'
import { dueWithoutManager, ISSUES, reviewIssueSummary, reviewIssues, reviewNextStep, type Issue } from './reviewIssues'
import './Tables.css'

const sorts: Record<Sort, string> = { '': 'Source order', desc: 'Most days first', asc: 'Fewest days first' }
type Props = {
  rows: RecordRow[]
  initial: Pick<Filters, 'outcome' | 'manager' | 'due'>
  onManager: (name: string) => void
}

const issueKeys = Object.keys(ISSUES) as Issue[]

// Short labels for the full rule actions. They name what to check, never what the check will find.
const checks: Record<ActiveStatus, string> = {
  'Assessment Completed': 'Check call history', 'Interview Requested': 'Check booking',
  'New candidate': 'Review the application', 'Send Assessment': 'Check the invite went out',
  'Interview Scheduled': 'Check the interview date', 'Offer Sent': 'Check for an offer reply',
}

function nextStep(row: RecordRow, issues: Issue[]) {
  const rule = ruleFor(row.status)
  switch (row.outcome) {
    case 'included': return row.flag === 'weekly' ? 'Check progress and agreed timing' : rule ? checks[rule.status] : row.action
    case 'held': return reviewNextStep(issues)
    case 'below': {
      if (row.wait === undefined || row.age === null) return 'None yet'
      return 'None yet · review in ' + days(Math.min(row.wait, WEEKLY_WAIT) + 1 - row.age)
    }
    case 'duplicate': return 'None · duplicate row'
    default: return 'None'
  }
}

const outcomeLabels = { ...OUTCOMES, included: 'In email', duplicate: 'Duplicate' }

function Details({ row }: { row: RecordRow }) {
  return <div className="candidate-detail">
    <span className="candidate-outcome" data-outcome={row.outcome}>{outcomeLabels[row.outcome]}</span>
    <p>{row.reason}</p>
    {row.warnings.filter(w => !row.reason.includes(w)).map((w, i) => <p key={i}>{w}</p>)}
    {row.action && <p><strong>{row.outcome === 'held' ? 'How to fix' : 'Next step'}</strong> {row.action}</p>}
    <p>CSV row {row.row}{row.email && ' · ' + row.email}
      {row.date.trim() && ' · Status date ' + row.date}
      {row.wait !== undefined && ' · Configured wait ' + days(row.wait)}
      {row.section && ' · ' + row.section}</p>
    {row.malformed && <p>Original fields <code>{JSON.stringify(row.raw)}</code></p>}
  </div>
}

const Options = memo(function Options({ values }: { values: string[] }) {
  return <>{values.map(value => <option key={value} value={value}>{value}</option>)}</>
})

const SortIcon = { '': ArrowUpDown, desc: ArrowDown, asc: ArrowUp }
const nextSort: Record<Sort, Sort> = { '': 'desc', desc: 'asc', asc: '' }

export function Candidates({ rows, initial, onManager }: Props) {
  const [filters, setFilters] = useState<Filters>({ ...DEFAULT_FILTERS, ...initial })
  const [panelOpen, setPanelOpen] = useState(false)
  const [page, setPage] = useState(0)
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  function apply(next: Filters) {
    setFilters(next)
    setPage(0)
  }
  function update<K extends keyof Filters>(key: K, value: Filters[K]) {
    apply(setFilter(filters, key, value))
  }
  const options = useMemo(() => FIELDS.map(field => ({
    field, values: [...new Set(rows.filter(row => field !== 'manager' || !row.invalidFields?.includes(field))
      .map(row => row[field]).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
  })), [rows])
  const outcomeKeys = useMemo(() => (Object.keys(OUTCOMES) as Outcome[])
    .filter(key => key !== 'empty' || rows.some(row => row.outcome === 'empty')), [rows])
  const held = filters.outcome === 'held'
  const reviewByRow = useMemo(() => new Map(rows.filter(row => row.outcome === 'held')
    .map(row => [row, reviewIssues(row)])), [rows])
  // Search, job, manager and status scope both sets of counts.
  const scoped = useMemo(() => {
    const query = normalizeText(filters.search)
    return rows.filter(row =>
      FIELDS.every(field => !filters[field] || (filters[field] === UNASSIGNED ? !row[field] : filters[field] === row[field]))
      && (!query || String(row.row) === query.replace(/^(row\s*|#)/, '')
        || [row.name, row.email, row.job, row.manager].some(value => normalizeText(value).includes(query))))
  }, [rows, filters.search, filters.job, filters.manager, filters.status])
  const narrowed = scoped.length !== rows.length
  const counts = useMemo(() => quickCounts(scoped), [scoped])
  const { totalHeld, issueCounts } = useMemo(() => {
    let totalHeld = 0
    const issueCounts = new Map<Issue, number>()
    for (const row of scoped) {
      const issues = reviewByRow.get(row)
      if (!issues || (filters.due && !dueWithoutManager(row))) continue
      totalHeld++
      for (const issue of issues) issueCounts.set(issue, (issueCounts.get(issue) ?? 0) + 1)
    }
    return { totalHeld, issueCounts }
  }, [scoped, reviewByRow, filters.due])
  const { pages, hits, related } = useMemo(() => {
    const inScope = new Set(scoped)
    const { outcome, issue, due, quick, sort } = filters
    return candidatePages(rows, row => inScope.has(row)
      && (outcome === 'all' || outcome === row.outcome)
      && (!issue || reviewByRow.get(row)?.includes(issue) === true)
      && (!due || dueWithoutManager(row))
      && (!quick || matchesQuick(row, quick)), sort, held)
  }, [rows, scoped, reviewByRow, held, filters.outcome, filters.issue, filters.due, filters.quick, filters.sort])
  const current = Math.min(page, Math.max(0, pages.length - 1))
  const chips = scopeChips(filters)
  const inPanel = panelCount(filters)
  const Sorted = SortIcon[filters.sort]
  const sortOptions = held ? { ...sorts, '': 'Review order' } : sorts
  const sortLabel = 'Time in status, ' + sortOptions[filters.sort].toLowerCase()
  return <section className="candidates" aria-label="Candidates">
    {held ? <div className="candidate-review-context">
      <div>
        <h2 id="candidate-review-title" tabIndex={-1}>{filters.due ? 'Due without a manager' : 'Excluded from emails'}</h2>
        <p>{filters.due ? 'Assign a hiring manager in Discovered, then import a fresh CSV.'
          : 'Fix the issues in Discovered, then import a fresh CSV.'}</p>
      </div>
      <button className="btn btn-ghost" type="button" onClick={() => {
        apply(clearScope(filters))
        document.getElementById('candidate-search')?.focus()
      }}>All candidates</button>
    </div> : <div className="candidate-actions" role="group" aria-labelledby="candidate-actions-title">
      <p id="candidate-actions-title" className="candidate-actions-title">
        To check before sending · applications in this week's emails{narrowed && ', within current filters'}
      </p>
      <div className="candidate-action-list">
        {(Object.keys(QUICK_FILTERS) as Quick[]).map(quick => {
          const on = filters.quick === quick
          return <button key={quick} type="button" className="candidate-action" aria-pressed={on} data-testid={'quick-' + quick}
            onClick={() => update('quick', on ? '' : quick)}>
            <span className="action-text">
              <span className="action-label">{QUICK_FILTERS[quick].label}</span>
              <small>{QUICK_FILTERS[quick].context}</small>
            </span>
            <span className="action-count" data-testid={'quick-count-' + quick}>{counts[quick].toLocaleString()}</span>
          </button>
        })}
      </div>
    </div>}
    <div className="candidate-toolbar">
      <input type="search" id="candidate-search" data-testid="candidate-search" aria-label="Search candidates, jobs, managers or row numbers"
        placeholder="Search candidate, job, manager or row" value={filters.search}
        onChange={e => update('search', e.target.value)} />
      <button type="button" className="btn btn-ghost candidate-filters-toggle" data-testid="filters-toggle"
        aria-expanded={panelOpen} aria-controls="candidate-filter-panel" onClick={() => setPanelOpen(!panelOpen)}>
        <SlidersHorizontal size={15} aria-hidden /> Filters
        {inPanel > 0 && <span className="filter-count" aria-label={plural(inPanel, 'active filter')}>{inPanel}</span>}
        <ChevronDown size={15} aria-hidden className="disclosure-icon" />
      </button>
      <label className="candidate-sort">
        <span className="sr-only">Sort by time in status</span>
        <Sorted size={15} aria-hidden />
        <select data-testid="candidate-sort" value={filters.sort} onChange={e => update('sort', e.target.value as Sort)}>
          {(Object.keys(sortOptions) as Sort[]).map(sort => <option key={sort} value={sort}>{sortOptions[sort]}</option>)}
        </select>
      </label>
    </div>
    <div id="candidate-filter-panel" className="candidate-filter-panel" role="group" aria-label="Filters" hidden={!panelOpen}>
      <label><span>Outcome</span>
        <select data-testid="filter-outcome" value={filters.outcome} onChange={e => update('outcome', e.target.value as Outcome)}>
          {outcomeKeys.map(key => <option key={key} value={key}>{OUTCOMES[key]}</option>)}
        </select>
      </label>
      {options.map(({ field, values }) => <label key={field}><span>{field[0].toUpperCase() + field.slice(1)}</span>
        <select data-testid={'filter-' + field} value={filters[field]} onChange={e => update(field, e.target.value)}>
          <option value="">{field === 'status' ? 'All statuses' : 'All ' + field + 's'}</option>
          {field === 'manager' && <option value={UNASSIGNED}>Unassigned</option>}
          <Options values={values} />
        </select>
      </label>)}
      <label className="candidate-issue-filter"><span>Issue</span>
        <select data-testid="filter-issue" value={filters.issue}
          onChange={e => update('issue', e.target.value as Filters['issue'])}>
          <option value="">All issues ({totalHeld.toLocaleString()})</option>
          {issueKeys.map(issue => <option key={issue} value={issue}>
            {ISSUES[issue]} ({(issueCounts.get(issue) ?? 0).toLocaleString()})
          </option>)}
        </select>
      </label>
    </div>
    {chips.length > 0 && <div className="candidate-scope" role="group" aria-label="Active filters" data-testid="active-filters">
      <span className="scope-label">Showing</span>
      {chips.map(({ key, label }) => <button key={key} type="button" className="scope-chip" data-testid={'scope-' + key}
        aria-label={'Remove filter: ' + label} onClick={() => apply(removeScope(filters, key))}>
        {label} <X size={13} aria-hidden />
      </button>)}
      <button type="button" className="link-btn" data-testid="clear-filters" onClick={() => apply(clearScope(filters))}>Reset</button>
    </div>}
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
        <table className={held ? 'review-table' : undefined}>
          <thead><tr>
            <th scope="col">Candidate</th>
            <th scope="col">Status</th>
            <th scope="col" aria-sort={filters.sort === 'desc' ? 'descending' : filters.sort === 'asc' ? 'ascending' : undefined}>
              <button type="button" className="sort-btn" data-testid="sort-time" onClick={() => update('sort', nextSort[filters.sort])}
                aria-label={sortLabel + '. Change sort'}>
                Time in status <Sorted size={14} aria-hidden />
              </button>
            </th>
            <th scope="col">{held ? 'Issue' : 'Outcome'}</th>
            <th scope="col">Next step</th>
            <th scope="col"><span className="sr-only">Details</span></th>
          </tr></thead>
          <tbody>{pages[current].map(row => {
            const open = expanded.has(row.row)
            const id = 'candidate-details-' + row.row
            const late = overdue(row)
            const issues = reviewByRow.get(row) ?? []
            return <Fragment key={row.row}>
              <tr data-testid="candidate-row" data-row={row.row} data-outcome={row.outcome}
                data-priority={row.priority ?? ''} data-section={row.section ?? ''}>
                <th scope="row" className="candidate-who">
                  <span className="candidate-name">{row.name || '—'}</span>
                  <small><span className="row-id">Row {row.row}</span>
                    {row.job ? ' · ' + row.job : row.outcome !== 'held' && ' · No job'}</small>
                  {!hits.has(row) && <small className="related">Related row · outside filters</small>}
                </th>
                <td className="candidate-state">
                  <span className="candidate-status">{row.status || (row.outcome === 'held' ? '—' : 'Missing status')}</span>
                  {row.manager ? <small>{row.invalidFields?.includes('manager') ? row.manager
                    : <button className="link-btn" type="button" onClick={() => onManager(row.manager)}>{row.manager}</button>}</small>
                    : row.outcome !== 'held' && <small>No manager</small>}
                </td>
                <td className="candidate-age" title={days(row.age)}>
                  <span className="age-number">{row.age === null ? 'Days unknown' : days(row.age)}</span>
                  {late && <small className="age-past" data-testid="days-past" title={days(late.wait) + ' allowed'}>
                    {days(late.past)} past wait</small>}
                  {row.outcome === 'included' && row.flag === 'weekly' && <small>Weekly review</small>}
                </td>
                <td>
                  {!held && <span className="candidate-outcome" data-outcome={row.outcome}>{outcomeLabels[row.outcome]}</span>}
                  {issues.length > 0 && <div className="candidate-review">{reviewIssueSummary(row, issues)}</div>}
                </td>
                <td className="candidate-next" data-testid="next-step">{nextStep(row, issues)}</td>
                <td><button className="btn btn-ghost btn-icon" type="button" aria-expanded={open}
                  aria-controls={open ? id : undefined} aria-label={'Details for row ' + row.row}
                  data-testid="row-details" onClick={() => {
                    const next = new Set(expanded)
                    if (open) next.delete(row.row)
                    else next.add(row.row)
                    setExpanded(next)
                  }}><ChevronDown size={16} aria-hidden /></button></td>
              </tr>
              {open && <tr id={id}><td colSpan={6}><Details row={row} /></td></tr>}
            </Fragment>
          })}</tbody>
        </table>
      </div>}
  </section>
}
