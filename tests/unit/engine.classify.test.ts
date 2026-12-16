import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseCsv } from '../../src/import'
import { classify } from '../../src/applications'
import { DEFAULT_THRESHOLDS, WEEKLY_ACTION } from '../../src/rules'
import type { RecordRow, Report, Thresholds } from '../../src/model'

const fixture = (name: string) => parseCsv(new Uint8Array(readFileSync(new URL(`../fixtures/${name}`, import.meta.url))))
const inline = (body: string) => parseCsv(new TextEncoder().encode(`Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date\n${body}`))
const run = (name: string, date = '2026-11-30', t: Thresholds = DEFAULT_THRESHOLDS) => classify(fixture(name), date, t)
const byOutcome = (report: Report) => {
  const out: Record<string, number[]> = {}
  for (const r of report.rows) {
    const key = r.outcome === 'held' ? `held:${r.priority}` : r.outcome
    ;(out[key] ??= []).push(r.row)
  }
  return out
}
const at = (report: Report, row: number) => report.rows.find((r) => r.row === row)!
const named = (report: Report, name: string) => report.rows.find((r) => r.name === name)!

describe('classify', () => {
  it('rejects an invalid reporting date', () => {
    expect(() => classify(fixture('clean.csv'), '2026-02-30', DEFAULT_THRESHOLDS)).toThrow('Reporting date')
  })

  it('classifies a clean export by status table', () => {
    const report = run('clean.csv')
    expect(byOutcome(report)).toEqual({ included: [2, 4, 5, 6, 7], below: [3, 8], closed: [9] })
    expect(at(report, 2)).toMatchObject({ section: 'Follow-up needed', age: 10 })
    expect(at(report, 5)).toMatchObject({ section: 'Please verify', age: 29 })
    expect(at(report, 3)).toMatchObject({ reason: 'Interview Requested recorded 2 days ago. Within the 2-day waiting period.', action: 'No follow-up due yet.' })
    expect(at(report, 9)).toMatchObject({ reason: 'Rejected. Closed applications need no follow-up.', warnings: [] })
  })

  it('handles a messy export without guessing', () => {
    const report = run('messy.csv')
    expect(byOutcome(report)).toEqual({
      included: [2, 3, 5, 17],
      empty: [7],
      'held:medium': [6, 8, 9, 12, 13, 14, 15, 16],
      closed: [10],
      'held:high': [11],
    })
    expect(report.blanks).toBe(2)
    expect(at(report, 3)).toMatchObject({ name: 'Ben Ortiz', manager: 'Dana Wu', job: 'Office Assistant', status: 'Offer Sent', age: 18 })
    expect(at(report, 5)).toMatchObject({ name: 'Cara "CJ" Diaz', manager: 'Mike Torres', section: 'Please verify' })
    expect(at(report, 6)).toMatchObject({
      name: '<b>Dee</b>', status: '<script>alert(1)</script>', invalidFields: ['name'],
      warnings: [
        'Candidate Name contains HTML markup: “<b>Dee</b>”.',
        'Status “<script>alert(1)</script>” is not a recognized status.',
      ],
      action: 'Check why the candidate name contains markup and verify its plain-text value. Verify the current status against the statuses listed in Settings.',
    })
    expect(at(report, 8).reason).toBe('Status Date “2026-02-30” is not a real calendar date.')
    expect(at(report, 9).reason).toBe('Status Date “2026-12-05” is after the reporting date, November 30, 2026.')
    expect(at(report, 10).warnings).toEqual(['Email is blank.', 'Hiring Manager is blank.', 'Status Date is blank.'])
    expect(at(report, 11)).toMatchObject({
      reason: 'Assessment Completed recorded 10 days ago. No later status recorded in this CSV. Hiring Manager is blank.',
      action: 'Confirm who owns this application and assign them in Group fixes.',
      warnings: ['Row is missing 1 trailing optional value; treated as blank.', 'Hiring Manager is blank.'],
    })
    expect(at(report, 12)).toMatchObject({ manager: '', name: '', reason: 'Row has 8 values; expected 7. Values may be shifted, so this row is not matched or routed.' })
    expect(at(report, 12).raw).toEqual(['Ivy Jones', 'ivy@example.com', 'Electrician', 'Mike Torres', 'Offer Sent', '2026-11-20', '90', 'EXTRA'])
    expect(at(report, 13)).toMatchObject({
      malformed: true, manager: '', priority: 'medium',
      action: 'Compare this row with the source and check for missing or extra fields.',
    })
    expect(at(report, 16)).toMatchObject({
      reason: 'Job Title is blank. Status Date “Nov 1 2026” is not in a supported format (YYYY-MM-DD, M/D/YYYY or D Mon YYYY).',
      action: 'Check the source for the missing job title. Confirm when the displayed status began and enter the date in Group fixes.',
    })
    expect(at(report, 17).age).toBe(29)
    expect(report.notices).toContain('Slash dates are read month first (M/D/YYYY). No slash date in this file confirms the order.')
  })

  it('collapses identical copies and holds conflicts together', () => {
    const report = run('duplicates.csv')
    expect(byOutcome(report)).toEqual({
      included: [2, 8, 9, 14, 15],
      duplicate: [3, 10, 13],
      closed: [4, 5],
      'held:medium': [6, 7, 11, 12],
      'held:high': [16, 17],
    })
    expect(at(report, 3).reason).toBe('Exact copy of row 2. Counted once.')
    expect(at(report, 13).reason).toBe('Exact copy of row 11. Counted once.')
    expect(at(report, 4).warnings).toEqual(['Rows 4 and 5 record this rejected application differently (Status Date).'])
    expect(at(report, 6)).toMatchObject({ conflict: 'conflict-6', reason: 'Rows 6 and 7 conflict for this application: Status, Status Date differ. No row is chosen automatically.' })
    expect(at(report, 7).conflict).toBe('conflict-6')
    expect(at(report, 11)).toMatchObject({ conflict: 'conflict-11', manager: 'Mike Torres', reason: 'Rows 11 and 12 conflict for this application: Hiring Manager differs. No row is chosen automatically.' })
    expect(at(report, 12).manager).toBe('Dana Wu')
    expect(at(report, 16).conflict).toBeUndefined()
  })

  it('uses strict calendar-day boundaries for all six defaults and a zero-day wait', () => {
    const report = run('boundaries.csv')
    const outcome = (name: string) => named(report, name).outcome
    expect(['AC Zero', 'AC One', 'AC Two', 'IR Two', 'NC Two', 'SA Seven', 'IS Seven', 'OS Seven'].map(outcome)).toEqual(Array(8).fill('below'))
    expect(['AC Three', 'IR Three', 'NC Three', 'SA Eight', 'IS Eight', 'OS Eight'].map(outcome)).toEqual(Array(6).fill('included'))
    const zero = run('boundaries.csv', '2026-11-30', { ...DEFAULT_THRESHOLDS, 'Assessment Completed': 0, 'Interview Requested': 0 })
    expect(named(zero, 'AC Zero')).toMatchObject({ outcome: 'below', age: 0 })
    expect(named(zero, 'AC One')).toMatchObject({ outcome: 'included', age: 1, reason: 'Assessment Completed recorded 1 day ago. No later status recorded in this CSV.' })
    expect(named(zero, 'Solo One')).toMatchObject({ outcome: 'included', manager: 'Pat $& Lee', reason: 'Interview Requested recorded 1 day ago. No later status recorded in this CSV.' })
  })

  it('reviews weekly-only applications once and uses normal actions once the configured wait passes', () => {
    const report = run('boundaries.csv', '2026-11-30', { ...DEFAULT_THRESHOLDS, 'Assessment Completed': 8 })
    expect(named(report, 'AC Seven')).toMatchObject({ outcome: 'below', age: 7, wait: 8 })
    expect(report.rows.filter(row => row.name === 'AC Eight').map(row => row.outcome)).toEqual(['included', 'duplicate'])
    expect(named(report, 'AC Eight')).toMatchObject({
      outcome: 'included', section: 'Please verify', age: 8, wait: 8, flag: 'weekly', action: WEEKLY_ACTION,
      reason: 'Assessment Completed recorded 8 days ago. Flagged for weekly review and still within the 8-day waiting period.',
    })
    expect(named(report, 'AC Nine')).toMatchObject({
      outcome: 'included', section: 'Follow-up needed', age: 9, wait: 8, flag: 'wait', action: 'Check for prior contact. Call if needed.',
    })
    expect(named(report, 'Unassigned Eight')).toMatchObject({
      outcome: 'held', priority: 'high', flag: 'weekly',
      action: 'Confirm who owns this application and assign them in Group fixes.',
    })
    expect(named(report, 'Rejected Eight')).toMatchObject({ outcome: 'closed', age: 8, action: '' })
  })

  it('validates calendar dates, leap days and future dates', () => {
    const report = run('boundaries.csv')
    expect(named(report, 'Leap Day')).toMatchObject({ outcome: 'included', age: 1005 })
    expect(named(report, 'Not Leap')).toMatchObject({ outcome: 'held', priority: 'medium' })
    expect(named(report, 'Future Leap').reason).toBe('Status Date “29 Feb 2028” is after the reporting date, November 30, 2026.')
    expect(report.latest).toBe('2026-11-30')
  })

  it('counts whole calendar days across daylight-saving changes', () => {
    expect(named(run('boundaries.csv', '2026-03-09'), 'Spring Ahead').age).toBe(2)
    expect(named(run('boundaries.csv', '2026-11-02'), 'Fall Back').age).toBe(2)
  })

  it('rechecks future dates when the reporting date changes', () => {
    expect(named(run('boundaries.csv', '2026-11-28'), 'AC Zero')).toMatchObject({ outcome: 'held', priority: 'medium', age: null })
    expect(named(run('boundaries.csv', '2026-11-30'), 'AC Zero').outcome).toBe('below')
  })

  it('treats day-first and ambiguous slash dates as unusable once day-first evidence appears', () => {
    const report = classify(inline([
      'A,a@x.com,P,M,Offer Sent,25/11/2026',
      'B,b@x.com,P,M,Offer Sent,05/11/2026',
      'C,c@x.com,P,M,Offer Sent,11/11/2026',
      'D,d@x.com,P,M,Offer Sent,11/25/2026',
      'E,e@x.com,P,M,Rejected,26/11/2026',
    ].join('\n')), '2026-11-30', DEFAULT_THRESHOLDS)
    expect(report.rows.map((r) => [r.name, r.outcome, r.age])).toEqual([
      ['A', 'held', null], ['B', 'held', null], ['C', 'included', 19], ['D', 'below', 5], ['E', 'closed', null],
    ])
    expect(at(report, 2).reason).toBe('Status Date “25/11/2026” is valid only as day/month/year, but this file is read month first.')
    expect(at(report, 3).reason).toBe('Status Date “05/11/2026” could be month/day or day/month because this file mixes both orders.')
    expect(at(report, 6).warnings).toEqual(['Status Date “26/11/2026” is valid only as day/month/year, but this file is read month first.'])
    expect(report.notices).toContain('Some slash dates are valid only day first. Confirm those dates and any ambiguous slash dates before entering them in Group fixes.')
  })

  it('reads columns in any order and ignores extras', () => {
    const report = run('columns.csv')
    expect(byOutcome(report)).toEqual({ included: [2], below: [3] })
    expect(report.notices[0]).toBe('Extra columns ignored: Notes, (unnamed column 8).')
  })

  it('produces no included rows when nothing is stuck', () => {
    const report = run('no-stuck.csv')
    expect(byOutcome(report)).toEqual({ below: [2, 3], closed: [4] })
  })

  it('keeps first-seen display spelling and never merges on name alone', () => {
    const report = classify(inline([
      'Ann,ann@x.com,Plumber,Dana Wu,New candidate,2026-11-01',
      'Ann,ann2@x.com,plumber ,DANA  WU,new CANDIDATE,2026-11-01',
    ].join('\n')), '2026-11-30', DEFAULT_THRESHOLDS)
    expect(report.rows.map((r: RecordRow) => [r.outcome, r.manager, r.job, r.status])).toEqual([
      ['included', 'Dana Wu', 'Plumber', 'New candidate'], ['included', 'Dana Wu', 'Plumber', 'New candidate'],
    ])
  })
})

it('preserves internal spaces in email keys and reports quality issues on duplicate rows', () => {
  const parsed = inline([
    'A,"""a b""@example.test",Tech,M,Offer Sent,2026-11-01',
    'B,"""a  b""@example.test",Tech,M,Offer Sent,2026-11-01',
    'C,c@example.test,Tech,,Rejected,',
    'C, C@example.test ,Tech,,Rejected,',
  ].join('\n'))
  const { rows } = classify(parsed, '2026-11-30', DEFAULT_THRESHOLDS)
  expect(rows.map(row => row.outcome)).toEqual(['included','included','closed','duplicate'])
  expect(rows[3].warnings).toEqual(['Hiring Manager is blank.', 'Status Date is blank.'])
})
