import type { RecordRow } from '../model'
import { normalizeText } from '../rules'
import { matchesQuick, quickCounts, QUICK_FILTERS, type Quick, type Sort } from './paging'
import { ISSUES, type Issue } from './reviewIssues'

export const OUTCOMES = {
  all: 'All draft statuses', included: 'For follow-up', held: 'Needs review', below: 'Still waiting',
  closed: 'Closed', duplicate: 'Duplicate', superseded: 'Superseded', empty: 'Empty',
}
export const FIELDS = ['manager', 'job', 'status'] as const
/** Manager filter value for rows without a hiring manager. */
export const UNASSIGNED = '\0'

export const PRIORITIES = { '': 'All', high: 'Due now', medium: 'Verify details', low: 'Still waiting' }
export type Priority = keyof typeof PRIORITIES
export type Outcome = keyof typeof OUTCOMES
export type Filters = {
  outcome: Outcome
  search: string
  job: string
  manager: string
  status: string
  issue: '' | Issue
  priority: Priority
  quick: '' | Quick
  sort: Sort
}
export type ScopeKey = Exclude<keyof Filters, 'sort'>
export type ReviewRoute = 'assign' | 'questions' | 'all'
export type ReviewScope = Partial<Pick<Filters, 'search' | 'manager' | 'job' | 'status'>> & { route?: ReviewRoute }

export function needsAssignment(row: RecordRow) {
  return row.outcome === 'held' && !row.manager && !row.malformed && !row.conflict
}

export function reviewRoute(scope: ReviewScope, assignments: number, questions: number): ReviewRoute {
  // Candidate links can include an explicit scope with every field blank.
  if (scope.route === 'all' || (!scope.route && ('search' in scope || FIELDS.some(field => field in scope)))) return 'all'
  if (scope.route === 'questions' && questions) return 'questions'
  return assignments ? 'assign' : questions ? 'questions' : 'all'
}

export const DEFAULT_FILTERS: Filters = {
  outcome: 'all', search: '', job: '', manager: '', status: '', issue: '', priority: '', quick: '', sort: '',
}

// Both selects describe draft inclusion. Choosing either replaces the other.
export function setFilter<K extends keyof Filters>(filters: Filters, key: K, value: Filters[K]): Filters {
  const next = { ...filters, [key]: value }
  if (key === 'quick' && value) next.outcome = 'all'
  if (key === 'outcome') next.quick = ''
  return next
}

/** Filters in the disclosure panel that differ from their default. */
export function panelCount(filters: Filters) {
  return [filters.outcome !== 'all', ...FIELDS.map(field => !!filters[field]), !!filters.issue].filter(Boolean).length
}

/** Every active filter, in reading order, with a label that names it. Sort is not a filter. */
export function scopeChips(filters: Filters): { key: ScopeKey; label: string }[] {
  const chips: { key: ScopeKey; label: string }[] = []
  if (filters.priority) chips.push({ key: 'priority', label: PRIORITIES[filters.priority] })
  if (filters.quick) chips.push({ key: 'quick', label: QUICK_FILTERS[filters.quick].label })
  if (filters.outcome !== 'all') chips.push({ key: 'outcome', label: OUTCOMES[filters.outcome] })
  if (filters.issue) chips.push({ key: 'issue', label: ISSUES[filters.issue] })
  if (filters.manager) chips.push({ key: 'manager', label: filters.manager === UNASSIGNED ? 'No manager' : 'Manager ' + filters.manager })
  if (filters.job) chips.push({ key: 'job', label: 'Job ' + filters.job })
  if (filters.status) chips.push({ key: 'status', label: 'Hiring stage ' + filters.status })
  if (filters.search.trim()) chips.push({ key: 'search', label: '“' + filters.search.trim() + '”' })
  return chips
}

export function removeScope(filters: Filters, key: ScopeKey): Filters {
  return setFilter(filters, key, DEFAULT_FILTERS[key])
}

/** Clear every filter but keep the chosen sort. */
export function clearScope(filters: Filters): Filters {
  return { ...DEFAULT_FILTERS, sort: filters.sort }
}

/** Each dropdown counts matches with its own selection omitted. */
export function candidateScope(rows: RecordRow[], filters: Filters, reviewByRow: Map<RecordRow, Issue[]>, review: boolean) {
  const query = normalizeText(filters.search)
  const rowNumber = query.replace(/^(row\s*|#)/, '')
  const exactRow = /^(?:row\s*|#)\d+$/.test(query)
  const fieldCounts = { manager: new Map<string, number>(), job: new Map<string, number>(), status: new Map<string, number>() }
  const priorities = { '': 0, high: 0, medium: 0, low: 0 }
  const outcomes = new Map<Outcome, number>()
  const issues = new Map<Issue, number>()
  const scoped: RecordRow[] = []
  const hits = new Set<RecordRow>()
  function count<T>(map: Map<T, number>, key: T) {
    map.set(key, (map.get(key) ?? 0) + 1)
  }
  for (const row of rows) {
    const rowIssues = reviewByRow.get(row)
    if (review && !rowIssues) continue
    if (query && String(row.row) !== rowNumber) {
      if (exactRow || ![row.name, row.email, row.job, row.manager].some(value => normalizeText(value).includes(query))) continue
    }

    const mismatches = FIELDS.filter(field => filters[field] && filters[field] !== (row[field] || UNASSIGNED))
    if (mismatches.length > 1) continue
    if (review && !mismatches.length && (!filters.issue || rowIssues?.includes(filters.issue))) {
      priorities['']++
      priorities[row.priority ?? 'medium']++
    }
    if (review && filters.priority && row.priority !== filters.priority) continue
    if (!mismatches.length) {
      scoped.push(row)
      count(outcomes, row.outcome)
      if (rowIssues) for (const issue of rowIssues) count(issues, issue)
    }
    if (filters.outcome !== 'all' && row.outcome !== filters.outcome) continue
    if (filters.quick && !matchesQuick(row, filters.quick)) continue
    if (filters.issue && !rowIssues?.includes(filters.issue)) continue
    for (const field of mismatches.length ? mismatches : FIELDS) count(fieldCounts[field], row[field] || UNASSIGNED)
    if (!mismatches.length) hits.add(row)
  }
  return { hits, priorities, fieldCounts, outcomes, issues, scopedCount: scoped.length, counts: quickCounts(scoped) }
}
