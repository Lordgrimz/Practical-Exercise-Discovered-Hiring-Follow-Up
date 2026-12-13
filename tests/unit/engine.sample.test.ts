import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseCsv } from '../../src/import'
import { classify } from '../../src/applications'
import { DEFAULT_THRESHOLDS } from '../../src/rules'
import type { RecordRow, Report } from '../../src/model'
import expected from '../fixtures/sample-expected.json'

const bytes = new Uint8Array(readFileSync(new URL('../../sample.csv', import.meta.url)))
const run = (thresholds = DEFAULT_THRESHOLDS): Report => classify(parseCsv(bytes), '2026-11-30', thresholds)

const rowsWhere = (report: Report, test: (r: RecordRow) => boolean) => report.rows.filter(test)
const sorted = (rows: number[]) => [...rows].sort((a, b) => a - b)
const nums = (rows: RecordRow[]) => rows.map((r) => r.row)

/** Draft order: decreasing age, then ascending source row. */
function draftOrder(report: Report, manager: string, section: RecordRow['section']) {
  return nums(rowsWhere(report, (r) => r.outcome === 'included' && r.manager === manager && r.section === section)
    .sort((a, b) => (b.age ?? 0) - (a.age ?? 0) || a.row - b.row))
}

describe('supplied sample export on 2026-11-30 with default waits', () => {
  const report = run()

  it('accounts for all 47 data records exactly once', () => {
    expect(report.rows).toHaveLength(47)
    expect(sorted(nums(report.rows))).toEqual(Array.from({ length: 47 }, (_, i) => i + 2))
    const count = (o: RecordRow['outcome']) => rowsWhere(report, (r) => r.outcome === o).length
    expect([count('included'), count('held'), count('below'), count('closed'), count('duplicate'), count('empty')])
      .toEqual([15, 18, 9, 4, 1, 0])
    expect(report.blanks).toBe(0)
  })

  it('routes included applications to each manager and section in order', () => {
    for (const manager of ['Dana Wu', 'Mike Torres'] as const) {
      const e = expected[manager]
      expect(draftOrder(report, manager, 'Follow-up needed')).toEqual(e.followUp)
      expect(draftOrder(report, manager, 'Please verify')).toEqual(e.verify)
      expect(sorted(nums(rowsWhere(report, (r) => r.outcome === 'held' && r.manager === manager)))).toEqual(sorted(e.held))
    }
  })

  it('assigns held priorities, below, closed and duplicate outcomes', () => {
    for (const p of ['high', 'medium', 'low'] as const) {
      expect(nums(rowsWhere(report, (r) => r.outcome === 'held' && r.priority === p))).toEqual(sorted(expected[p]))
    }
    expect(nums(rowsWhere(report, (r) => r.outcome === 'below'))).toEqual(expected.below)
    expect(nums(rowsWhere(report, (r) => r.outcome === 'closed'))).toEqual(expected.closed)
    expect(nums(rowsWhere(report, (r) => r.outcome === 'duplicate'))).toEqual(expected.duplicate)
    expect(report.rows.find((r) => r.row === 47)?.reason).toBe('Exact copy of row 5. Counted once.')
  })

  it('writes exact reasons, ages and actions', () => {
    const at = (n: number) => report.rows.find((r) => r.row === n)!
    expect(at(2)).toMatchObject({
      age: 20, section: 'Please verify', manager: 'Dana Wu',
      reason: 'Interview Scheduled recorded 20 days ago. No later status recorded in this CSV.',
      action: 'Check the interview date. If it has passed, record the outcome.',
    })
    expect(at(42)).toMatchObject({
      age: 4, section: 'Follow-up needed',
      reason: 'Assessment Completed recorded 4 days ago. No later status recorded in this CSV.',
      action: 'Check whether anyone has made contact. If needed, call to discuss next steps.',
    })
    expect(at(13)).toMatchObject({ age: 19, action: 'Check for a booking. If none exists, resend the invitation or call.' })
    expect(at(9)).toMatchObject({ age: 18, action: 'Check whether the invitation went out. Send it only if still pending.' })
    expect(at(33)).toMatchObject({ age: 19, action: 'Check whether a response has come in and whether follow-up is due.' })
    expect(at(34)).toMatchObject({ outcome: 'below', age: 3, reason: 'Assessment Completed recorded 3 days ago. Within the 3-day waiting period.' })
    expect(at(10)).toMatchObject({ priority: 'high', manager: '', warnings: ['Hiring Manager is blank.'] })
  })

  it('gives row 45 two warnings and keeps Rosa’s HVAC entry in Mike’s draft', () => {
    const r45 = report.rows.find((r) => r.row === 45)!
    expect(r45.warnings).toEqual(['Hiring Manager is blank.', 'Status Date is blank.'])
    const rosa = rowsWhere(report, (r) => r.name === 'Rosa Lopez')
    expect(rosa.filter((r) => r.conflict).map((r) => [r.row, r.job])).toEqual([[6, 'Plumber'], [48, 'Plumber']])
    expect(rosa.find((r) => r.row === 7)).toMatchObject({ outcome: 'included', manager: 'Mike Torres', job: 'HVAC Technician' })
    expect(report.rows.find((r) => r.row === 6)!.conflict).toBe(report.rows.find((r) => r.row === 48)!.conflict)
    expect(report.rows.find((r) => r.row === 24)!.conflict).not.toBe(report.rows.find((r) => r.row === 6)!.conflict)
  })

  it('reports date formats, slash order evidence and latest date', () => {
    expect(report.latest).toBe('2026-11-30')
    expect(report.notices).toContain('Slash dates are read month first (M/D/YYYY), as 11/18/2026 confirms.')
    expect(report.notices).toContain('Status Date formats found: YYYY-MM-DD (20), D Mon YYYY (13), M/D/YYYY (9).')
    expect(report.notices.some((n) => n.includes('valid only day first'))).toBe(false)
  })

  it('recalculates when thresholds change', () => {
    const at7 = run({ ...DEFAULT_THRESHOLDS, 'Assessment Completed': 7 })
    expect(draftOrder(at7, 'Dana Wu', 'Follow-up needed')).toEqual([15])
    expect(rowsWhere(at7, (r) => r.outcome === 'included' && r.manager === 'Mike Torres')).toHaveLength(4)
    const at9 = run({ ...DEFAULT_THRESHOLDS, 'Assessment Completed': 9 })
    expect(at9.rows.filter((r) => r.row === 10 || r.row === 18).map((r) => r.priority)).toEqual(['low', 'low'])
  })
})
