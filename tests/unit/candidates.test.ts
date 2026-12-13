import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { parseCsv } from '../../src/import'
import { classify } from '../../src/applications'
import { DEFAULT_THRESHOLDS } from '../../src/rules'
import type { RecordRow } from '../../src/model'
import { candidatePages, matchesQuick, overdue, QUICK_FILTERS, quickCounts } from '../../src/ui/paging'
import { clearScope, DEFAULT_FILTERS, panelCount, removeScope, scopeChips, setFilter, UNASSIGNED } from '../../src/ui/candidateFilters'
import { dueWithoutManager, reviewIssues, reviewIssueSummary, reviewNextStep } from '../../src/ui/reviewIssues'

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
    ['Check call history', 'Assessment Completed'],
    ['Check interview booking', 'Interview Requested'],
    ['Review long waits', 'Any status, more than 7 days'],
  ])
  // "More than 7 days" is strict: a row at exactly 7 days is not a long wait.
  const at = (age: number | null) => ({ outcome: 'included', status: 'New candidate', age } as RecordRow)
  expect([at(7), at(8), at(null)].map(r => matchesQuick(r, 'over7'))).toEqual([false, true, false])
  expect(matchesQuick({ ...at(30), outcome: 'held' }, 'over7')).toBe(false)
})

test('filters stay consistent: an action replaces an outcome, and an issue implies needs review', () => {
  const held = setFilter(DEFAULT_FILTERS, 'issue', 'manager')
  expect(held).toMatchObject({ outcome: 'held', issue: 'manager', quick: '' })
  const calls = setFilter({ ...held, manager: 'Dana Wu', sort: 'desc' }, 'quick', 'calls')
  expect(calls).toMatchObject({ quick: 'calls', outcome: 'all', issue: '', manager: 'Dana Wu', sort: 'desc' })
  expect(setFilter(calls, 'outcome', 'included')).toMatchObject({ quick: '', outcome: 'included' })
  expect(setFilter(held, 'outcome', 'held').issue).toBe('manager')
  expect(setFilter(held, 'outcome', 'below').issue).toBe('')
  expect(setFilter(calls, 'quick', '')).toMatchObject({ quick: '', outcome: 'all', manager: 'Dana Wu' })
})

test('active scope lists each filter, removes one at a time and resets without losing the sort', () => {
  expect(scopeChips(DEFAULT_FILTERS)).toEqual([])
  expect(panelCount(DEFAULT_FILTERS)).toBe(0)
  const filters = { ...setFilter(DEFAULT_FILTERS, 'issue', 'missing-date'), due: true, manager: UNASSIGNED, job: 'Electrician', search: ' Omar ', sort: 'asc' as const }
  expect(scopeChips(filters)).toEqual([
    { key: 'outcome', label: 'Needs review' },
    { key: 'due', label: 'Due without a manager' },
    { key: 'issue', label: 'Missing status date' },
    { key: 'manager', label: 'No manager' },
    { key: 'job', label: 'Job Electrician' },
    { key: 'search', label: '“Omar”' },
  ])
  expect(panelCount(filters)).toBe(4)
  expect(removeScope(filters, 'outcome')).toMatchObject({ outcome: 'all', issue: '', due: false, manager: UNASSIGNED })
  expect(removeScope(filters, 'issue')).toMatchObject({ outcome: 'held', issue: '', due: true })
  expect(removeScope(filters, 'due')).toMatchObject({ outcome: 'held', issue: 'missing-date', due: false })
  expect(scopeChips(setFilter(filters, 'quick', 'over7'))[0]).toEqual({ key: 'quick', label: 'Review long waits' })
  expect(clearScope(filters)).toEqual({ ...DEFAULT_FILTERS, sort: 'asc' })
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
  expect(reviewNextStep(issues)).toBe('Add missing details')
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
  expect(dueWithoutManager(weekly)).toBe(true)
  expect(dueWithoutManager({ ...weekly, manager: 'Dana Wu' })).toBe(false)
  expect(dueWithoutManager(eli)).toBe(false)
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
  expect(report.rows.some(dueWithoutManager)).toBe(false)
})
