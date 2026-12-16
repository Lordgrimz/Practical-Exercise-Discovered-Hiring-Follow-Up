import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { parseCsv } from '../../src/import'
import { classify } from '../../src/applications'
import { DEFAULT_THRESHOLDS } from '../../src/rules'
import type { RecordRow } from '../../src/model'
import { candidatePages, matchesQuick, overdue, QUICK_FILTERS, quickCounts } from '../../src/ui/paging'
import { candidateScope, clearScope, needsAssignment, reviewRoute, DEFAULT_FILTERS, panelCount, removeScope, scopeChips, setFilter, UNASSIGNED } from '../../src/ui/candidateFilters'
import { reviewIssues, reviewIssueSummary, reviewNextStep } from '../../src/ui/reviewIssues'

const bytes = new Uint8Array(readFileSync(new URL('../../sample.csv', import.meta.url)))
const rows = classify(parseCsv(bytes), '2026-11-30', DEFAULT_THRESHOLDS).rows

test('quick filters count only applications in emails on the Nov 30 sample', () => {
  expect(quickCounts(rows)).toEqual({ calls: 4, bookings: 2, over7: 14 })
  // Overdue rows without a manager are held, so they never count as calls to check.
  expect(rows.filter(r => r.status === 'Assessment Completed' && r.outcome === 'held' && (r.age ?? 0) > 3).length).toBeGreaterThan(0)
  expect(rows.filter(r => matchesQuick(r, 'calls')).map(r => r.row).sort((a, b) => a - b)).toEqual([7, 15, 34, 42])
  expect(quickCounts(rows.filter(r => r.manager === 'Mike Torres'))).toEqual({ calls: 1, bookings: 2, over7: 4 })
})

test('days past wait use the configured threshold and only apply to rows in emails', () => {
  const row15 = rows.find(r => r.row === 15)!
  expect(overdue(row15)).toEqual({ past: 9, wait: 2 })
  const raised = (wait: number) => classify(parseCsv(bytes), '2026-11-30', { ...DEFAULT_THRESHOLDS, 'Assessment Completed': wait })
    .rows.find(r => r.row === 15)!
  expect(overdue(raised(5))).toEqual({ past: 6, wait: 5 })
  for (const wait of [11, 12]) {
    const weekly = raised(wait)
    expect(weekly.outcome).toBe('included')
    expect(overdue(weekly)).toBeNull()
    expect(quickCounts([weekly])).toEqual({ calls: 0, bookings: 0, over7: 1 })
  }
  for (const row of rows.filter(r => r.outcome !== 'included')) expect(overdue(row)).toBeNull()
})

test('sorting by days keeps unknown ages last, ties in source order and conflicts together', () => {
  const at = (row: number, age: number | null, conflict?: string) => ({ row, age, conflict } as RecordRow)
  const input = [at(2, 4), at(3, null), at(4, 9, 'c'), at(5, 4), at(6, 1, 'c'), at(7, 12)]
  const order = (sort: 'asc' | 'desc') => candidatePages(input, () => true, sort).pages.flat().map(r => r.row)
  expect(order('desc')).toEqual([7, 4, 6, 2, 5, 3])
  expect(order('asc')).toEqual([6, 4, 2, 5, 7, 3])
  expect(candidatePages(input, () => true).pages.flat()).toEqual([input[0], input[1], input[2], input[4], input[3], input[5]])
})

test('action labels say what to check and name the email scope criteria', () => {
  expect(Object.values(QUICK_FILTERS).map(q => [q.label, q.context])).toEqual([
    ['Check call history', 'Assessment completed and past the wait'],
    ['Check interview booking', 'Interview requested and past the wait'],
    ['Waiting over 7 days', 'More than 7 days in the current stage'],
  ])
  // "More than 7 days" is strict: a row at exactly 7 days is not a long wait.
  const at = (age: number | null) => ({ outcome: 'included', status: 'New candidate', age } as RecordRow)
  expect([at(7), at(8), at(null)].map(r => matchesQuick(r, 'over7'))).toEqual([false, true, false])
  expect(matchesQuick({ ...at(30), outcome: 'held' }, 'over7')).toBe(false)
})

const reviewByRow = new Map(rows.filter(row => row.outcome === 'held').map(row => [row, reviewIssues(row)]))

test('priority totals count each record once and follow the search and issue filters', () => {
  const review = (filters: typeof DEFAULT_FILTERS) => candidateScope(rows, filters, reviewByRow, true)
  expect(review(DEFAULT_FILTERS).priorities).toEqual({ '': 18, high: 5, medium: 9, low: 4 })
  const unassigned = setFilter(DEFAULT_FILTERS, 'issue', 'manager')
  const filters = setFilter(unassigned, 'priority', 'medium')
  const scope = review(filters)
  expect(scope.priorities).toEqual({ '': 10, high: 5, medium: 1, low: 4 })
  expect([...scope.hits].map(row => row.row)).toEqual([45])
  expect(scope.issues.get('missing-date')).toBe(5)
  expect(scopeChips(filters)).toContainEqual({ key: 'priority', label: 'Verify details' })
  expect(panelCount(filters)).toBe(1)
  expect(removeScope(filters, 'priority')).toEqual(unassigned)
  expect(review(setFilter(filters, 'search', 'Hana')).priorities).toEqual({ '': 2, high: 2, medium: 0, low: 0 })
  expect(review(clearScope(filters)).hits.size).toBe(18)
})

test('follow-up types and draft statuses replace each other and count alternatives in the current scope', () => {
  const held = setFilter(DEFAULT_FILTERS, 'outcome', 'held')
  const calls = setFilter({ ...held, manager: 'Mike Torres', sort: 'desc' }, 'quick', 'calls')
  expect(calls).toMatchObject({ quick: 'calls', outcome: 'all', manager: 'Mike Torres', sort: 'desc' })
  const scope = candidateScope(rows, calls, reviewByRow, false)
  expect(scope.hits.size).toBe(1)
  expect(scope.counts).toEqual({ calls: 1, bookings: 2, over7: 4 })
  expect(scope.fieldCounts.manager.get('Dana Wu')).toBe(3)
  expect(scope.outcomes.get('held')).toBe(rows.filter(row => row.manager === 'Mike Torres' && row.outcome === 'held').length)
  expect(setFilter(calls, 'outcome', 'included')).toMatchObject({ quick: '', outcome: 'included' })
  expect(candidateScope(rows, held, reviewByRow, false).hits.size).toBe(18)
  expect(scopeChips(setFilter(held, 'quick', 'over7'))).toEqual([{ key: 'quick', label: 'Waiting over 7 days' }])
})

test('review stays limited to held records after clearing row, issue and manager filters', () => {
  const filters = { ...setFilter(DEFAULT_FILTERS, 'issue', 'missing-date'), manager: UNASSIGNED, search: 'Row 45', sort: 'asc' as const }
  const scope = candidateScope(rows, filters, reviewByRow, true)
  expect([...scope.hits].map(row => row.row)).toEqual([45])
  expect(scope.issues.get('manager')).toBe(1)
  expect(scopeChips(filters)).toEqual([
    { key: 'issue', label: 'Missing status date' },
    { key: 'manager', label: 'No manager' },
    { key: 'search', label: '“Row 45”' },
  ])
  expect(panelCount(filters)).toBe(2)
  expect(removeScope(filters, 'issue')).toMatchObject({ issue: '', manager: UNASSIGNED })
  expect(clearScope(filters)).toEqual({ ...DEFAULT_FILTERS, sort: 'asc' })
  expect(candidateScope(rows, clearScope(filters), reviewByRow, true).hits).toEqual(new Set(reviewByRow.keys()))
})

test('row destinations never include another application with the same text in its job title', () => {
  const target = rows.find(row => row.row === 45)!
  const other = { ...target, row: 46, job: 'Electrician #45' }
  const input = [target, other]
  const issues = new Map(input.map(row => [row, reviewIssues(row)]))
  const scope = candidateScope(input, { ...DEFAULT_FILTERS, search: '#45' }, issues, true)
  expect([...scope.hits]).toEqual([target])
})

test('review order starts with due rows, keeps unknown timing and conflicts together, and ends with waiting rows', () => {
  const held = (row: RecordRow) => row.outcome === 'held'
  const order = (sort: '' | 'asc' | 'desc') => candidatePages(rows, held, sort, true).pages.flat().map(row => row.row)
  expect(order('')).toEqual([10, 18, 21, 22, 32, 3, 4, 6, 48, 20, 24, 25, 45, 46, 8, 28, 35, 40])
  expect(order('asc').slice(0, 3)).toEqual([24, 25, 28])
  expect(order('desc')[0]).toBe(32)
})

test('each issue can match a held row once, and summaries omit timing when the status date is missing', () => {
  const eli = rows.find(row => row.row === 45)!
  const issues = reviewIssues(eli)
  expect(issues).toEqual(['manager', 'missing-date'])
  expect(reviewIssueSummary(eli, issues)).toBe('No hiring manager · Missing status date')
  expect(reviewNextStep(issues)).toBe('Assign a hiring manager. Add the status date')
  for (const issue of issues) {
    const matches = candidatePages(rows, row => reviewIssues(row).includes(issue))
    expect([...matches.hits].filter(row => row.name === 'Eli Kim')).toEqual([eli])
  }
  const summary = (row: RecordRow) => reviewIssueSummary(row, reviewIssues(row))
  expect(summary(rows.find(row => row.row === 8)!)).toBe('No hiring manager · Still waiting')
  expect(summary(rows.find(row => row.row === 10)!)).toBe('No hiring manager · Follow-up due')
  const weekly = classify(parseCsv(bytes), '2026-11-30', { ...DEFAULT_THRESHOLDS, 'Assessment Completed': 9 })
    .rows.find(row => row.row === 10)!
  expect(summary(weekly)).toBe('No hiring manager · Weekly review')
  expect(summary({ ...weekly, manager: 'Dana Wu' })).toBe('')
})

test('review issues cover unusable fields, malformed records and independent issues on conflicts', () => {
  const data = [
    'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date',
    ',, ,Dana,Unknown,2026-02-29',
    'Future,future@example.com,Tech,Dana,,2026-12-01',
    'Malformed,too,few',
    'Conflict,conflict@example.com,Tech,,Offer Sent,',
    'Conflict,conflict@example.com,Tech,Dana,Rejected,2026-11-02',
  ].join('\n')
  const report = classify(parseCsv(new TextEncoder().encode(data)), '2026-11-30', DEFAULT_THRESHOLDS)
  expect(report.rows.map(reviewIssues)).toEqual([
    ['invalid-date', 'unknown-status', 'name', 'email', 'job'],
    ['future-date', 'missing-status'],
    ['malformed'],
    ['manager', 'conflict', 'missing-date'],
    ['conflict'],
  ])
  for (const row of report.rows) {
    expect(reviewIssueSummary(row, reviewIssues(row))).not.toMatch(/Follow-up due|Weekly review/)
  }
})

test('review defaults follow the remaining work and explicit candidate links retain all open rows', () => {
  expect(reviewRoute({}, 2, 3)).toBe('assign')
  expect(reviewRoute({}, 0, 3)).toBe('questions')
  expect(reviewRoute({}, 0, 0)).toBe('all')
  expect(reviewRoute({ manager: 'Morgan' }, 2, 3)).toBe('all')
  expect(reviewRoute({ search: '' }, 2, 3)).toBe('all')
  expect(reviewRoute({ route: 'all' }, 2, 3)).toBe('all')
  expect(reviewRoute({ route: 'questions', manager: 'Morgan' }, 2, 3)).toBe('questions')
  expect(reviewRoute({ route: 'questions', manager: 'Morgan' }, 2, 0)).toBe('assign')
  expect(reviewRoute({ route: 'assign' }, 0, 3)).toBe('questions')
})

test('assignment work contains only editable held rows without a manager', () => {
  const row = rows.find(r => r.row === 45)!
  expect(needsAssignment(row)).toBe(true)
  expect(needsAssignment({ ...row, malformed: true })).toBe(false)
  expect(needsAssignment({ ...row, conflict: 'group' })).toBe(false)
  expect(needsAssignment({ ...row, outcome: 'duplicate' })).toBe(false)
  expect(needsAssignment({ ...row, manager: 'Morgan' })).toBe(false)
})
