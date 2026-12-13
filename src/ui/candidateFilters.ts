import { QUICK_FILTERS, type Quick, type Sort } from './paging'
import { ISSUES, type Issue } from './reviewIssues'

export const OUTCOMES = {
  all: 'All outcomes', included: 'In emails', held: 'Needs review', below: 'Waiting',
  closed: 'Closed', duplicate: 'Duplicates', empty: 'Empty',
}
export const FIELDS = ['job', 'manager', 'status'] as const
/** Manager filter value for rows without a hiring manager. */
export const UNASSIGNED = '\0'

export type Outcome = keyof typeof OUTCOMES
export type Filters = {
  outcome: Outcome
  search: string
  job: string
  manager: string
  status: string
  issue: '' | Issue
  due: boolean
  quick: '' | Quick
  sort: Sort
}
export type ScopeKey = Exclude<keyof Filters, 'sort'>

export const DEFAULT_FILTERS: Filters = {
  outcome: 'all', search: '', job: '', manager: '', status: '', issue: '', due: false, quick: '', sort: '',
}

/**
 * Apply one change and keep the filters consistent: an action already means "in emails",
 * issue and due filters apply to rows that need review, and picking an outcome replaces an action.
 */
export function setFilter<K extends keyof Filters>(filters: Filters, key: K, value: Filters[K]): Filters {
  const next = { ...filters, [key]: value }
  if (key === 'quick' && value) Object.assign(next, { outcome: 'all', issue: '', due: false })
  if (key === 'outcome') {
    next.quick = ''
    if (value !== 'held') Object.assign(next, { issue: '', due: false })
  }
  if ((key === 'issue' || key === 'due') && value) Object.assign(next, { outcome: 'held', quick: '' })
  return next
}

/** Filters in the disclosure panel that differ from their default. */
export function panelCount(filters: Filters) {
  return [filters.outcome !== 'all', ...FIELDS.map(field => !!filters[field]), !!filters.issue].filter(Boolean).length
}

/** Every active filter, in reading order, with a label that names it. Sort is not a filter. */
export function scopeChips(filters: Filters): { key: ScopeKey; label: string }[] {
  const chips: { key: ScopeKey; label: string }[] = []
  if (filters.quick) chips.push({ key: 'quick', label: QUICK_FILTERS[filters.quick].label })
  if (filters.outcome !== 'all') chips.push({ key: 'outcome', label: OUTCOMES[filters.outcome] })
  if (filters.due) chips.push({ key: 'due', label: 'Due without a manager' })
  if (filters.issue) chips.push({ key: 'issue', label: ISSUES[filters.issue] })
  if (filters.manager) chips.push({ key: 'manager', label: filters.manager === UNASSIGNED ? 'No manager' : 'Manager ' + filters.manager })
  if (filters.job) chips.push({ key: 'job', label: 'Job ' + filters.job })
  if (filters.status) chips.push({ key: 'status', label: 'Status ' + filters.status })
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
