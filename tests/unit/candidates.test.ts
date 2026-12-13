import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { parseCsv } from '../../src/import'
import { classify } from '../../src/applications'
import { DEFAULT_THRESHOLDS } from '../../src/rules'
import type { RecordRow } from '../../src/model'
import { candidatePages, matchesQuick, overdue, QUICK_FILTERS, quickCounts } from '../../src/ui/paging'
import { clearScope, DEFAULT_FILTERS, panelCount, removeScope, scopeChips, setFilter, UNASSIGNED } from '../../src/ui/candidateFilters'

const bytes = new Uint8Array(readFileSync(new URL('../../sample.csv', import.meta.url)))
const rows = classify(parseCsv(bytes), '2026-11-30', DEFAULT_THRESHOLDS).rows

test('quick filters count only applications in emails on the Nov 30 sample', () => {
  expect(quickCounts(rows)).toEqual({ calls: 3, bookings: 2, over7: 14 })
  // Overdue rows without a manager are held, so they never count as calls to check.
  expect(rows.filter(r => r.status === 'Assessment Completed' && r.outcome === 'held' && (r.age ?? 0) > 3).length).toBeGreaterThan(0)
  expect(rows.filter(r => matchesQuick(r, 'calls')).map(r => r.row).sort((a, b) => a - b)).toEqual([7, 15, 42])
  expect(quickCounts(rows.filter(r => r.manager === 'Mike Torres'))).toEqual({ calls: 1, bookings: 2, over7: 4 })
})

test('days past wait use the configured threshold and only apply to rows in emails', () => {
  const row15 = rows.find(r => r.row === 15)!
  expect(overdue(row15, DEFAULT_THRESHOLDS)).toEqual({ past: (row15.age ?? 0) - 3, wait: 3 })
  expect(overdue(row15, { ...DEFAULT_THRESHOLDS, 'Assessment Completed': 5 })).toEqual({ past: (row15.age ?? 0) - 5, wait: 5 })
  for (const row of rows.filter(r => r.outcome !== 'included')) expect(overdue(row, DEFAULT_THRESHOLDS)).toBeNull()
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

test('filters stay consistent: an action replaces an outcome, priority implies needs review', () => {
  const held = setFilter(DEFAULT_FILTERS, 'priority', 'high')
  expect(held).toMatchObject({ outcome: 'held', priority: 'high', quick: '' })
  const calls = setFilter({ ...held, manager: 'Dana Wu', sort: 'desc' }, 'quick', 'calls')
  expect(calls).toMatchObject({ quick: 'calls', outcome: 'all', priority: '', manager: 'Dana Wu', sort: 'desc' })
  expect(setFilter(calls, 'outcome', 'included')).toMatchObject({ quick: '', outcome: 'included' })
  expect(setFilter(held, 'outcome', 'held').priority).toBe('high')
  expect(setFilter(held, 'outcome', 'below').priority).toBe('')
  expect(setFilter(calls, 'quick', '')).toMatchObject({ quick: '', outcome: 'all', manager: 'Dana Wu' })
})

test('active scope lists each filter, removes one at a time and resets without losing the sort', () => {
  expect(scopeChips(DEFAULT_FILTERS)).toEqual([])
  expect(panelCount(DEFAULT_FILTERS)).toBe(0)
  const filters = { ...setFilter(DEFAULT_FILTERS, 'priority', 'high'), manager: UNASSIGNED, job: 'Electrician', search: ' Omar ', sort: 'asc' as const }
  expect(scopeChips(filters)).toEqual([
    { key: 'outcome', label: 'Needs review' },
    { key: 'priority', label: 'Priority High · Overdue' },
    { key: 'manager', label: 'No manager' },
    { key: 'job', label: 'Job Electrician' },
    { key: 'search', label: '“Omar”' },
  ])
  expect(panelCount(filters)).toBe(4)
  expect(removeScope(filters, 'outcome')).toMatchObject({ outcome: 'all', priority: '', manager: UNASSIGNED })
  expect(removeScope(filters, 'priority')).toMatchObject({ outcome: 'held', priority: '' })
  expect(scopeChips(setFilter(filters, 'quick', 'over7'))[0]).toEqual({ key: 'quick', label: 'Review long waits' })
  expect(clearScope(filters)).toEqual({ ...DEFAULT_FILTERS, sort: 'asc' })
})
