import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { classify } from '../../src/applications'
import { correctedCsv, correctedReport, reviewReports, type Correction } from '../../src/corrections'
import { makeDrafts } from '../../src/drafts'
import { parseCsv, type ParsedCsv } from '../../src/import'
import { DEFAULTS } from '../../src/preferences'
import { DEFAULT_THRESHOLDS } from '../../src/rules'

const date = '2026-11-30'
const sample = parseCsv(readFileSync(new URL('../../sample.csv', import.meta.url)))
const header = 'Job Title,Notes,Candidate Name,Status Date,Email,Status,Hiring Manager'
const parse = (text: string) => parseCsv(new TextEncoder().encode(text))
const inline = (...records: string[]) => parse([header, ...records].join('\n'))
const run = (changes: Correction[], parsed: ParsedCsv = sample, thresholds = DEFAULT_THRESHOLDS) =>
  correctedReport(parsed, date, thresholds, changes).rows
const assign = (rows: number[], manager = 'Casey Chen'): Correction => ({ kind: 'manager', rows, manager })
const dates = (dates: Record<number, string>): Correction => ({ kind: 'dates', dates })
const keep = (rows: number[], keep: number): Correction => ({ kind: 'conflict', rows, keep })
const at = (rows: ReturnType<typeof run>, row: number) => rows.find(record => record.row === row)

describe('confirmed corrections', () => {
  it('measures progress against the original records at the chosen date and configured waits', () => {
    const parsed = inline(
      'Office,,Lee,2026-11-27,lee@example.com,New candidate,Dana',
      'Tech,,Bo,2026-11-27,bo@example.com,New candidate,',
      'Tech,,Jo,2026-11-29,jo@example.com,New candidate,Mike',
    )
    const changes = [assign([3])]
    const custom = { ...DEFAULT_THRESHOLDS, 'New candidate': 4 }
    const current = reviewReports(parsed, date, DEFAULT_THRESHOLDS, changes)
    expect(current.baseline.map(r => r.outcome)).toEqual(['included', 'held', 'below'])
    expect(current.report.rows.map(r => r.outcome)).toEqual(['included', 'included', 'below'])
    const longer = reviewReports(parsed, date, custom, changes)
    expect(longer.baseline.map(r => r.outcome)).toEqual(['below', 'held', 'below'])
    expect(longer.report.rows.map(r => r.outcome)).toEqual(['below', 'below', 'below'])
    const earlier = reviewReports(parsed, '2026-11-28', custom, changes)
    expect(earlier.baseline.map(r => r.outcome)).toEqual(['below', 'held', 'held'])
    expect(earlier.report.rows.map(r => r.outcome)).toEqual(['below', 'below', 'held'])
  })

  it('keeps ambiguous dates held after the only day-first date is corrected or superseded', () => {
    const parsed = inline(
      'Tech,,A,21/11/2026,a@example.com,Offer Sent,Dana',
      'Tech,,B,10/11/2026,b@example.com,Offer Sent,Dana',
    )
    const partial = [dates({ 2: '2026-11-21' })]
    expect(at(run(partial, parsed), 3)).toMatchObject({ outcome: 'held', age: null })
    const reopened = parse(correctedCsv(parsed, partial))
    expect(at(run([], reopened), 3)).toMatchObject({ outcome: 'held', date: 'Unverified date: 10/11/2026' })
    expect(at(run([...partial, dates({ 3: '2026-11-10' })], parsed), 3)?.outcome).toBe('included')
    const conflict = inline(...parsed.records.map(record => record.raw.join(',')),
      'Tech,,A,2026-11-22,a@example.com,New candidate,Dana')
    expect(at(run([keep([2,4], 4)], conflict), 3)?.outcome).toBe('held')
  })

  it('assigns a selected subset to an existing manager or all ten Electrician records to a new manager', () => {
    const original = run([])
    expect(correctedReport(sample, date, DEFAULT_THRESHOLDS, [])).toEqual(classify(sample, date, DEFAULT_THRESHOLDS))
    const electrician = original.filter(row => row.job === 'Electrician' && row.outcome === 'held' && !row.manager)
    expect(electrician.map(row => row.row)).toEqual([8, 10, 18, 21, 22, 28, 32, 35, 40, 45])
    expect(original.filter(row => row.outcome === 'held' && !row.manager && row.flag)).toHaveLength(5)

    const subset = run([assign([10], ' mike  torres ')])
    expect(at(subset, 10)).toMatchObject({ manager: 'Mike Torres', outcome: 'included' })
    expect(at(subset, 18)).toEqual(at(original, 18))
    expect(makeDrafts(subset, date, DEFAULTS.template).filter(draft => draft.included.length)).toHaveLength(2)
    expect(makeDrafts(run([assign([8])]), date, DEFAULTS.template).find(draft => draft.manager === 'Casey Chen')?.included ?? [])
      .toEqual([])

    const assigned = run([assign(electrician.map(row => row.row))])
    expect(assigned.filter(row => row.outcome === 'included')).toHaveLength(21)
    expect(assigned.filter(row => row.outcome === 'held')).toHaveLength(9)
    expect(assigned.filter(row => row.outcome === 'below' && row.manager === 'Casey Chen')).toHaveLength(4)
    expect(at(assigned, 45)).toMatchObject({ manager: 'Casey Chen', outcome: 'held', warnings: ['Status Date is blank.'] })
    const drafts = makeDrafts(assigned, date, DEFAULTS.template).filter(draft => draft.included.length)
    expect(drafts.map(draft => draft.manager).sort()).toEqual(['Casey Chen', 'Dana Wu', 'Mike Torres'])
    expect(drafts.find(draft => draft.manager === 'Casey Chen')?.included.map(row => row.row).sort((a, b) => a - b))
      .toEqual([10, 18, 21, 22, 32])
    expect(run([])).toEqual(original)
  })

  it('handles partial date saves, the strict wait boundary, weekly review and both orders for a dual hold', () => {
    const onBoundary = run([dates({ 3: '2026-11-28', 20: '2026-11-27' })])
    expect(at(onBoundary, 3)).toMatchObject({ age: 2, outcome: 'below', warnings: [] })
    expect(at(onBoundary, 20)).toMatchObject({ age: 3, outcome: 'included', manager: 'Dana Wu' })
    expect(at(onBoundary, 4)).toMatchObject({ outcome: 'held', warnings: ['Status Date is blank.'] })
    const due = run([dates({ 3: '2026-11-27' })])
    expect(at(due, 3)).toMatchObject({ age: 3, outcome: 'included', manager: 'Mike Torres', flag: 'wait' })
    const weekly = run([dates({ 3: '2026-11-22' })], sample, { ...DEFAULT_THRESHOLDS, 'Interview Requested': 10 })
    expect(at(weekly, 3)).toMatchObject({ age: 8, outcome: 'included', flag: 'weekly', section: 'Please verify' })

    const manager = assign([45])
    const verified = dates({ 45: '2026-11-19' })
    expect(at(run([verified]), 45)).toMatchObject({ outcome: 'held', priority: 'high', warnings: ['Hiring Manager is blank.'] })
    expect(at(run([manager]), 45)).toMatchObject({ outcome: 'held', warnings: ['Status Date is blank.'] })
    expect(run([manager, verified])).toEqual(run([verified, manager]))
    expect(at(run([manager, verified]), 45)).toMatchObject({ outcome: 'included', manager: 'Casey Chen', date: '2026-11-19' })
  })

  it('validates corrections, rechecks future dates and retains unsupported holds', () => {
    const parsed = inline(
      'Tech,,A,2026-02-30,a@example.com,Offer Sent,Dana',
      'Tech,,B,2026-12-02,b@example.com,Offer Sent,Dana',
      'Tech,,C,,c@example.com,Pending,Dana',
      'Malformed row',
    )
    expect(() => run([dates({ 2: '2026-02-29' })], parsed)).toThrow('valid YYYY-MM-DD status date for row 2')
    expect(() => run([assign([2], '  ')], parsed)).toThrow('plain-text hiring manager')
    expect(() => run([assign([2], '<b>Casey</b>')], parsed)).toThrow('plain-text hiring manager')
    expect(() => run([dates({ 5: '2026-11-01' })], parsed)).toThrow('row 5 is unavailable')
    const valid = dates({ 2: '2026-11-20', 3: '2026-11-29', 4: '2026-11-20' })
    expect(run([valid], parsed).map(row => row.outcome)).toEqual(['included', 'below', 'held', 'held'])
    expect(at(run([valid], parsed), 4)?.warnings).toEqual(['Status “Pending” is not a recognized status.'])
    const earlier = correctedReport(parsed, '2026-11-28', DEFAULT_THRESHOLDS, [valid]).rows
    expect(at(earlier, 3)).toMatchObject({ outcome: 'held', futureDate: true, date: '2026-11-29' })
  })

  it('keeps a chosen rejection closed, rechecks other issues on a chosen open version, and preserves other jobs', () => {
    const parsed = inline(
      'Tech,,Rosa,2026-11-01,ROSA@example.com,Offer Sent,Dana',
      'tech,,Rosa,2026-11-02, rosa@example.com ,Rejected,Dana',
      'Tech,,Rosa,,rosa@example.com,New candidate,',
      'HVAC,,Rosa,2026-11-01,rosa@example.com,Offer Sent,Dana',
    )
    const unresolved = run([], parsed)
    expect(unresolved.map(row => row.outcome)).toEqual(['held', 'held', 'held', 'included'])
    expect(() => run([keep([2, 3], 3)], parsed)).toThrow('Compare every version')
    expect(() => run([keep([2, 3, 4, 5], 3)], parsed)).toThrow('Compare every version')
    expect(() => run([keep([2, 3, 4], 5)], parsed)).toThrow('unresolved conflict')
    expect(() => run([assign([4])], parsed)).toThrow('Confirm the current version')
    expect(() => run([dates({ 4: '2026-11-02' })], parsed)).toThrow('Confirm the current version')

    const rejected = run([keep([4, 2, 3], 3)], parsed)
    expect(rejected.map(row => row.outcome)).toEqual(['superseded', 'closed', 'superseded', 'included'])
    expect(at(rejected, 2)).toMatchObject({ status: 'Offer Sent', conflict: undefined, reason: 'Row 3 was confirmed as the current record for this application.' })
    const open = keep([2, 3, 4], 4)
    const chosen = at(run([open], parsed), 4)
    expect(chosen?.conflict).toBeUndefined()
    expect(chosen).toMatchObject({ outcome: 'held', warnings: ['Hiring Manager is blank.', 'Status Date is blank.'] })
    expect(run([open, dates({ 4: '2026-11-01' }), assign([4])], parsed).map(row => row.outcome))
      .toEqual(['superseded', 'superseded', 'included', 'included'])
    expect(at(run([keep([6, 48], 6)]), 7)).toEqual(at(run([]), 7))
    expect(run([], parsed)).toEqual(unresolved)
  })

  it('carries corrections to exact copies and omits all copies of a superseded version', () => {
    const parsed = inline(
      'Tech,original,A,11/20/2026,a@example.com,Offer Sent,',
      'tech,copy,A,2026-11-20,A@example.com,Offer Sent,',
      'Tech,losing version,A,2026-11-01,a@example.com,New candidate,Dana',
      'Tech,losing copy,A,1 Nov 2026,a@example.com,New candidate,Dana',
      'HVAC,independent,A,2026-11-01,a@example.com,Offer Sent,Dana',
    )
    const changes = [keep([2, 4], 2), assign([2]), dates({ 2: '2026-11-21' })]
    const rows = run(changes, parsed)
    expect(rows.map(row => row.outcome)).toEqual(['included', 'duplicate', 'superseded', 'superseded', 'included'])
    expect(at(rows, 3)).toMatchObject({ manager: 'Casey Chen', date: '2026-11-21', reason: 'Exact copy of row 2. Counted once.' })
    const reopened = parse(correctedCsv(parsed, changes))
    expect(reopened.records.map(record => record.raw[1])).toEqual(['original', 'copy', 'independent'])
    expect(run([], reopened).map(row => row.outcome)).toEqual(['included', 'duplicate', 'included'])
    expect(parsed.records.map(record => record.raw[6])).toEqual(['', '', 'Dana', 'Dana', 'Dana'])
  })

  it('retains reordered columns, multiline extras, malformed rows, explicit empty records and blank lines in CSV', () => {
    const parsed = inline(
      'Tech,"a ""quoted"" note,\r\ncontinued",A,,a@example.com,Offer Sent,',
      '',
      'Tech,unresolved,B,2026-11-01,b@example.com,Pending,Dana',
      'Tech,too short,C',
      '""',
      'Tech,,D,2026-11-01,d@example.com,Offer Sent,Dana,extra value',
      '\n',
    )
    const changes = [assign([2], 'Casey, Chen'), dates({ 2: '2026-11-01' })]
    const reopened = parse(correctedCsv(parsed, changes))
    expect(reopened.header).toEqual(parsed.header)
    expect(reopened.extras).toEqual(['Notes'])
    expect(reopened.blanks).toBe(2)
    expect(reopened.records[0].raw).toEqual([
      'Tech', 'a "quoted" note,\r\ncontinued', 'A', '2026-11-01', 'a@example.com', 'Offer Sent', 'Casey, Chen',
    ])
    expect(reopened.records.slice(1)).toEqual(parsed.records.slice(1))
    expect(run([], reopened).map(row => row.outcome)).toEqual(['included', 'held', 'held', 'empty', 'held'])
  })
})
