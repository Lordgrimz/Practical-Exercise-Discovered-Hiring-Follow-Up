import { Fragment, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Search, SlidersHorizontal, X } from 'lucide-react'
import type { ActiveStatus, ManagerQuestion, RecordRow, Thresholds } from '../model'
import type { Correction } from '../corrections'
import { Replies } from './Replies'
import { ReviewHeader } from './ReviewHeader'
import { GroupFixes } from './GroupFixes'
import { ruleFor, WEEKLY_WAIT } from '../rules'
import { days, plural } from './format'
import { candidatePages, overdue, QUICK_FILTERS, type Quick, type Sort } from './paging'
import {
  candidateScope, clearScope, needsAssignment, reviewRoute, DEFAULT_FILTERS, FIELDS, OUTCOMES, panelCount, removeScope, scopeChips, setFilter,
  PRIORITIES, type Priority, UNASSIGNED, type Filters, type Outcome, type ReviewScope,
} from './candidateFilters'
import { isDateIssue, ISSUES, reviewIssueSummary, reviewIssues, reviewNextStep, type Issue } from './reviewIssues'
import './Tables.css'

const sorts: Record<Sort, string> = { '': 'Source order', desc: 'Most days first', asc: 'Fewest days first' }
type Props = {
  rows: RecordRow[]
  baseline: RecordRow[]
  questions: ManagerQuestion[]
  date: string
  thresholds: Thresholds
  onCorrect: (change: Correction) => void
  review: boolean
  destination: ReviewScope & { revision: number }
  onReview: (scope: ReviewScope) => void
  onAllCandidates: () => void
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

function Details({ row }: { row: RecordRow }) {
  return <div className="candidate-detail">
    <span className="candidate-outcome" data-outcome={row.outcome}>{OUTCOMES[row.outcome]}</span>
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

const fieldLabels = { manager: 'Hiring manager', job: 'Job title', status: 'Hiring stage' }
const fieldDefaults = { manager: 'All managers', job: 'All jobs', status: 'All stages' }
const quickKeys = Object.keys(QUICK_FILTERS) as Quick[]

function initialView({ revision = 0, route, ...scope }: ReviewScope & { revision?: number } = {}) {
  return {
    route, revision, filters: { ...DEFAULT_FILTERS, ...scope },
    page: 0, panelOpen: false, expanded: new Set<number>(),
  }
}

const routes = [['assign', 'Assign managers'], ['questions', 'Manager questions'], ['all', 'All open rows']] as const
const SortIcon = { '': ArrowUpDown, desc: ArrowDown, asc: ArrowUp }
const nextSort: Record<Sort, Sort> = { '': 'desc', desc: 'asc', asc: '' }

export function Candidates({ rows: allRows, baseline, questions, review, destination, onReview, onAllCandidates, onManager, date, thresholds, onCorrect }: Props) {
  const work = useMemo(() => {
    const open = allRows.filter(row => row.outcome === 'held')
    return { assign: open.filter(needsAssignment), questions, all: open }
  }, [allRows, questions])
  const route = reviewRoute(destination, work.assign.length, work.questions.length)
  const rows = review && route === 'assign' ? work.assign : allRows
  const [candidateView, setCandidateView] = useState(() => initialView())
  // A manager selected for replies must never narrow the next route after the last reply.
  const target = destination.route === 'questions' ? { revision: destination.revision, route } : { ...destination, route }
  const [reviewView, setReviewView] = useState(() => initialView(target))
  if (reviewView.revision !== target.revision || reviewView.route !== route) setReviewView(initialView(target))
  const view = review ? reviewView : candidateView
  const setView = review ? setReviewView : setCandidateView
  return <section className="candidates" aria-label={review ? 'Needs review' : 'Candidates'}>
    {review && <ReviewHeader rows={allRows} baseline={baseline} onAll={() => {
      setCandidateView(initialView())
      onAllCandidates()
    }} />}
    {review && work.all.length > 0 && <div className="route-tabs" role="group" aria-label="Review work">
      {routes.map(([key, label]) =>
        <button key={key} type="button" data-testid={'route-' + key} disabled={!work[key].length}
          aria-pressed={route === key} onClick={() => onReview({ route: key })}>
          {label}
          <b>{work[key].length}</b>
        </button>)}
    </div>}
    {review && route === 'questions'
      ? <Replies items={work.questions} owner={destination.manager} date={date}
          onManager={onManager} onReview={onReview} onCorrect={onCorrect} />
      : <CandidateTable rows={rows} allRows={allRows} view={view} setView={setView} review={review}
          onManager={onManager} onReview={onReview} date={date} thresholds={thresholds} onCorrect={onCorrect} />}
  </section>
}

type TableView = ReturnType<typeof initialView>
type TableProps = Omit<Props, 'baseline' | 'questions' | 'destination' | 'onAllCandidates'> & {
  allRows: RecordRow[]
  view: TableView
  setView: (next: TableView) => void
}

function CandidateTable({ rows, allRows, view, setView, review, onManager, onReview, date, thresholds, onCorrect }: TableProps) {
  const { filters, panelOpen, page, expanded } = view
  function apply(next: Filters) {
    setView({ ...view, filters: next, page: 0 })
  }
  function update<K extends keyof Filters>(key: K, value: Filters[K]) {
    apply(setFilter(filters, key, value))
  }
  const options = useMemo(() => FIELDS.map(field => ({
    field, values: [...new Set((field === 'manager' ? allRows : rows).filter(row => field !== 'manager' || !row.invalidFields?.includes(field))
      .map(row => row[field]).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
  })), [rows, allRows])
  const outcomeKeys = useMemo(() => (Object.keys(OUTCOMES) as Outcome[])
    .filter(key => (key !== 'empty' && key !== 'superseded') || filters.outcome === key
      || rows.some(row => row.outcome === key)), [rows, filters.outcome])
  const reviewByRow = useMemo(() => new Map(rows.filter(row => row.outcome === 'held')
    .map(row => [row, reviewIssues(row)])), [rows])
  const scope = useMemo(() => candidateScope(rows, filters, reviewByRow, review), [rows, filters, reviewByRow, review])
  const { pages, hits, related } = useMemo(() =>
    candidatePages(rows, row => scope.hits.has(row), filters.sort, review), [rows, scope, filters.sort, review])
  const current = Math.min(page, Math.max(0, pages.length - 1))
  const chips = scopeChips(filters)
  const inPanel = panelCount(filters)
  const Sorted = SortIcon[filters.sort]
  const sortOptions = review ? { ...sorts, '': 'Review order' } : sorts
  const sortLabel = 'Time in status, ' + sortOptions[filters.sort].toLowerCase()
  return <>
    <div className="candidate-toolbar">
      {review && <div className="priority-strip" role="group" aria-label="Review priority">
        {(Object.keys(PRIORITIES) as Priority[]).map(level =>
          <button type="button" key={level} data-level={level} aria-pressed={filters.priority === level}
            data-testid={'priority-' + (level || 'all')} onClick={() => update('priority', level)}>
            {PRIORITIES[level]} <b>{scope.priorities[level].toLocaleString()}</b>
          </button>)}
      </div>}
      <label className="candidate-search">
        <span className={review ? 'sr-only' : undefined}>Search</span>
        <Search size={16} aria-hidden />
        <input type="search" id="candidate-search" data-testid="candidate-search"
          placeholder={review ? 'Search name, job, manager or row' : 'Name, email, job, manager or row'} value={filters.search}
          onChange={e => update('search', e.target.value)} />
      </label>
      {!review && <label>
        <span>Follow-up type</span>
        <select data-testid="filter-quick" value={filters.quick} aria-describedby={filters.quick ? 'follow-up-context' : undefined}
          onChange={e => update('quick', e.target.value as Filters['quick'])}>
          <option value="">All applications</option>
          {quickKeys.map(key => <option key={key} value={key}>{QUICK_FILTERS[key].label} ({scope.counts[key].toLocaleString()})</option>)}
        </select>
      </label>}
      <button type="button" className="btn btn-secondary candidate-filters-toggle" data-testid="filters-toggle"
        aria-expanded={panelOpen} aria-controls="candidate-filter-panel" onClick={() => setView({ ...view, panelOpen: !panelOpen })}>
        <SlidersHorizontal size={15} aria-hidden /> {panelOpen ? 'Fewer filters' : 'More filters'}
        {inPanel > 0 && <span className="filter-count" aria-label={plural(inPanel, 'active filter')}>{inPanel}</span>}
      </button>
    </div>
    <div id="candidate-filter-panel" className="candidate-filter-panel" role="group" aria-label="Filters" hidden={!panelOpen}>
      {options.map(({ field, values }) => <label key={field}><span>{fieldLabels[field]}</span>
        <select data-testid={'filter-' + field} value={filters[field]} onChange={e => update(field, e.target.value)}>
          <option value="">{fieldDefaults[field]}</option>
          {field === 'manager' && <option value={UNASSIGNED}>Unassigned ({(scope.fieldCounts.manager.get(UNASSIGNED) ?? 0).toLocaleString()})</option>}
          {values.map(value => <option key={value} value={value}>{value} ({(scope.fieldCounts[field].get(value) ?? 0).toLocaleString()})</option>)}
        </select>
      </label>)}
      {!review ? <label><span>Draft status</span>
        <select data-testid="filter-outcome" value={filters.outcome} onChange={e => {
          const outcome = e.target.value as Outcome
          if (outcome === 'held') {
            const { search, manager, job, status } = filters
            onReview({ search, manager, job, status })
          } else update('outcome', outcome)
        }}>
          {outcomeKeys.map(key => <option key={key} value={key}>{OUTCOMES[key]}
            {key !== 'all' && ' (' + (scope.outcomes.get(key) ?? 0).toLocaleString() + ')'}</option>)}
        </select>
      </label> : <label><span>Issue</span>
        <select data-testid="filter-issue" value={filters.issue}
          onChange={e => update('issue', e.target.value as Filters['issue'])}>
          <option value="">All issues ({scope.scopedCount.toLocaleString()})</option>
          {issueKeys.map(issue => <option key={issue} value={issue}>
            {ISSUES[issue]} ({(scope.issues.get(issue) ?? 0).toLocaleString()})
          </option>)}
        </select>
      </label>}
    </div>
    {filters.quick && <p className="follow-up-context" id="follow-up-context">
      In email drafts only · {QUICK_FILTERS[filters.quick].context}
    </p>}
    {chips.length > 0 && <div className="candidate-scope" role="group" aria-label="Active filters" data-testid="active-filters">
      <span className="scope-label">Showing</span>
      {chips.map(({ key, label }) => <button key={key} type="button" className="scope-chip" data-testid={'scope-' + key}
        aria-label={'Remove filter: ' + label} onClick={() => apply(removeScope(filters, key))}>
        {label} <X size={13} aria-hidden />
      </button>)}
      <button type="button" className="link-btn" data-testid="clear-filters" onClick={() => apply(clearScope(filters))}>Clear filters</button>
    </div>}
    {review && <GroupFixes assignmentOnly={view.route === 'assign'} key={JSON.stringify([view.revision, view.route, chips])}
      hits={hits} rows={rows} managers={options.find(o => o.field === 'manager')!.values}
      initialGroup={filters.issue && isDateIssue(filters.issue) ? 'dates' : undefined}
      date={date} thresholds={thresholds} onCorrect={onCorrect} />}
    {review && hits.size > 0 && <h2 className="excluded-title">Open records</h2>}
    <nav className="candidate-pages" aria-label="Candidate pages">
      <span aria-live="polite"><strong>{hits.size.toLocaleString()}</strong> of {plural(review ? reviewByRow.size : rows.length, 'record')}{related > 0 && ' + ' + related + ' related'}
        {pages.length > 1 && ' · Page ' + (current + 1) + ' of ' + pages.length}</span>
      <label className="candidate-sort">
        <span className="sr-only">Sort by time in status</span>
        <Sorted size={15} aria-hidden />
        <select data-testid="candidate-sort" value={filters.sort} onChange={e => update('sort', e.target.value as Sort)}>
          {(Object.keys(sortOptions) as Sort[]).map(sort => <option key={sort} value={sort}>{sortOptions[sort]}</option>)}
        </select>
      </label>
      {pages.length > 1 && <div>
        {([
          ['First page', 0, ChevronsLeft], ['Previous page', current - 1, ChevronLeft],
          ['Next page', current + 1, ChevronRight], ['Last page', pages.length - 1, ChevronsRight],
        ] as const).map(([label, target, Icon]) =>
          <button key={label} type="button" className="btn btn-ghost btn-icon" aria-label={label}
            disabled={target === current || target < 0 || target >= pages.length}
            onClick={() => setView({ ...view, page: target })}><Icon size={17} aria-hidden /></button>)}
      </div>}
    </nav>
    {!hits.size ? !review && <p>No candidates match these filters.</p> :
      <div className="candidate-scroll" role="region" aria-label="Candidate results" tabIndex={0}>
        <table className={review ? 'review-table' : undefined}>
          <thead><tr>
            <th scope="col">Candidate</th>
            <th scope="col">Hiring stage</th>
            <th scope="col" aria-sort={filters.sort === 'desc' ? 'descending' : filters.sort === 'asc' ? 'ascending' : undefined}>
              <button type="button" className="sort-btn" data-testid="sort-time" onClick={() => update('sort', nextSort[filters.sort])}
                aria-label={sortLabel + '. Change sort'}>
                Time in status <Sorted size={14} aria-hidden />
              </button>
            </th>
            <th scope="col">{review ? 'Issue' : 'Draft status'}</th>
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
                  {row.manager ? <small>{row.outcome === 'superseded' || row.invalidFields?.includes('manager') ? row.manager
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
                  {!review && <span className="candidate-outcome" data-outcome={row.outcome}>{OUTCOMES[row.outcome]}</span>}
                  {issues.length > 0 && <div className="candidate-review">{reviewIssueSummary(row, issues)}</div>}
                </td>
                <td className="candidate-next" data-testid="next-step">{
                  !review && row.outcome === 'held'
                    ? <button type="button" className="link-btn" data-testid="review-row" onClick={() => onReview({ search: '#' + row.row })}>
                        {row.conflict ? 'Compare records' : reviewNextStep(issues)}
                        <span className="sr-only"> for row {row.row}</span><ChevronRight size={14} aria-hidden />
                      </button>
                    : nextStep(row, issues)
                }</td>
                <td><button className="btn btn-ghost btn-icon" type="button" aria-expanded={open}
                  aria-controls={open ? id : undefined} aria-label={'Details for row ' + row.row}
                  data-testid="row-details" onClick={() => {
                    const next = new Set(expanded)
                    if (open) next.delete(row.row)
                    else next.add(row.row)
                    setView({ ...view, expanded: next })
                  }}><ChevronDown size={16} aria-hidden /></button></td>
              </tr>
              {open && <tr id={id}><td colSpan={6}><Details row={row} /></td></tr>}
            </Fragment>
          })}</tbody>
        </table>
      </div>}
  </>
}
