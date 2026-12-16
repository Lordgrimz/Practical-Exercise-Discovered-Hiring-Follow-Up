import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { classify } from '../../src/applications'
import { correctedReport, type Correction } from '../../src/corrections'
import { parseCsv } from '../../src/import'
import { DEFAULT_THRESHOLDS } from '../../src/rules'
import { predict, verifiedAge } from '../../src/ui/GroupFixesPreview'

const sample = parseCsv(readFileSync(new URL('../../sample.csv', import.meta.url)))
const date = '2026-11-30'
const settings = { ...DEFAULT_THRESHOLDS, 'Offer Sent': 12 }
const rows = classify(sample, date, settings).rows

test('previews agree with classification for waiting, due, weekly, overlapping and conflicting records', () => {
  const cases: [number, Correction][] = [
    [3, { kind: 'dates', dates: { 3: '2026-11-28' } }],
    [3, { kind: 'dates', dates: { 3: '2026-11-27' } }],
    [45, { kind: 'dates', dates: { 45: '2026-11-20' } }],
    [45, { kind: 'manager', rows: [45], manager: 'Morgan' }],
    [10, { kind: 'manager', rows: [10], manager: 'Morgan' }],
    [8, { kind: 'manager', rows: [8], manager: 'Morgan' }],
    [6, { kind: 'conflict', rows: [6, 48], keep: 6 }],
  ]
  for (const [id, change] of cases) {
    const row = rows.find(r => r.row === id)!
    const age = change.kind === 'dates' ? verifiedAge(change.dates[id], date) : row.age
    const actual = correctedReport(sample, date, settings, [change]).rows.find(r => r.row === id)!
    expect(predict(row, change.kind, settings, age).outcome).toBe(actual.outcome)
  }
  const assigned = correctedReport(sample, date, settings, [cases[3][1]]).rows.find(r => r.row === 45)!
  expect(predict(assigned, 'dates', settings, 10).label).toContain('Weekly review')
  expect(predict({ ...assigned, status: 'Rejected' }, 'conflict', settings).outcome).toBe('closed')
})

test('date previews use strict calendar days up to and including the report date', () => {
  for (const value of ['', '2026-02-29', '2026-11-31', '2026-12-01', '11/27/2026']) {
    expect(verifiedAge(value, date)).toBeNull()
  }
  expect(verifiedAge(date, date)).toBe(0)
  expect(verifiedAge('2024-02-29', '2024-03-01')).toBe(1)
})

test('assignment previews distinguish date questions from private checks', () => {
  const row = rows.find(r => r.row === 45)!
  expect(predict(row, 'manager', settings).question).toBe(true)
  expect(predict({ ...row, name: '' }, 'manager', settings).question).toBeFalsy()
  expect(predict({ ...row, status: 'Unknown' }, 'manager', settings).question).toBeFalsy()
  expect(predict({ ...row, date: 'bad' }, 'manager', settings).question).toBeFalsy()
})
