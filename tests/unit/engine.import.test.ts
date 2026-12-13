import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseCsv, type ParsedRecord } from '../../src/import'

const fixture = (name: string) => new Uint8Array(readFileSync(new URL(`../fixtures/${name}`, import.meta.url)))
const text = (s: string) => new TextEncoder().encode(s)
const HEADER = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date,Assessment Score'
const kinds = (records: ParsedRecord[]) => records.map((r) => [r.row, r.kind])

describe('parseCsv file-level errors', () => {
  it('explains an empty file', () => {
    expect(() => parseCsv(fixture('empty.csv'))).toThrow('The selected file is empty.')
    expect(() => parseCsv(text('\r\n\n  \n'))).toThrow('The selected file is empty.')
  })

  it('distinguishes a header-only file from empty records and blank lines', () => {
    expect(() => parseCsv(text(`${HEADER}\r\n`))).toThrow('The file has column headings but no application rows.')
    const parsed = parseCsv(text(HEADER + '\n\n,,,,,,\n""\r\n'))
    expect(parsed.blanks).toBe(1)
    expect(kinds(parsed.records)).toEqual([[3, 'empty'], [4, 'empty']])
  })

  it('rejects invalid UTF-8', () => {
    const bytes = new Uint8Array([...text(`${HEADER}\nJos`), 0xe9, ...text(',j@example.com,Plumber,Mike,Offer Sent,2026-11-01,\n')])
    expect(() => parseCsv(bytes)).toThrow('This file is not valid UTF-8 text')
  })

  it('names missing and repeated required headers', () => {
    expect(() => parseCsv(text('Candidate Name,Email,Job Title,Status\nA,a@x.com,P,New candidate\n')))
      .toThrow('Missing required columns: Hiring Manager, Status Date.')
    expect(() => parseCsv(text(`${HEADER},status\nA,a@x.com,P,M,New candidate,2026-11-01,,x\n`)))
      .toThrow('Column appearing more than once: Status.')
  })

  it('stops on broken quoting', () => {
    expect(() => parseCsv(text(`${HEADER}\n"Ann,a@x.com,P,M,New candidate,2026-11-01,\nBen,b@x.com,P,M,New candidate,2026-11-01,\n`)))
      .toThrow('A quoted value is not closed or is malformed')
  })
})

describe('parseCsv records', () => {
  it('handles BOM, mixed newlines, quoting, multiline values, blanks, padding and malformed rows', () => {
    const parsed = parseCsv(fixture('messy.csv'))
    expect(parsed.columns).toEqual({ name: 0, email: 1, job: 2, manager: 3, status: 4, date: 5 })
    expect(parsed.blanks).toBe(2)
    expect(kinds(parsed.records)).toEqual([
      [2, 'data'], [3, 'data'], [5, 'data'], [6, 'data'], [7, 'empty'], [8, 'data'], [9, 'data'], [10, 'data'],
      [11, 'data'], [12, 'malformed'], [13, 'malformed'], [14, 'malformed'], [15, 'data'], [16, 'data'], [17, 'data'],
    ])
    const at = (row: number) => parsed.records.find((r) => r.row === row)!
    const r2 = at(2), r5 = at(5), r11 = at(11), r13 = at(13), r12 = at(12)
    if (r2.kind !== 'data' || r5.kind !== 'data' || r11.kind !== 'data' || r13.kind !== 'malformed' || r12.kind !== 'malformed') throw new Error('kind')
    expect(r2.values.name).toBe('Lopez, Ana')
    expect(r5.values.name).toBe('Cara "CJ"\r\nDiaz')
    expect(at(6).raw[0]).toBe('<b>Dee</b>')
    expect(r11.warnings).toEqual(['Row is missing 1 trailing optional value; treated as blank.'])
    expect(r13.expected).toBe(7)
    expect(r12.expected).toBe(7)
    expect(parsed.notices).toEqual([])
  })

  it('matches reordered headers by trimmed, collapsed, case-folded name and reports extras', () => {
    const parsed = parseCsv(fixture('columns.csv'))
    expect(parsed.columns).toEqual({ status: 0, job: 1, name: 3, date: 4, email: 5, manager: 6 })
    expect(parsed.notices).toEqual(['Extra columns ignored: Notes, (unnamed column 8).'])
    const r3 = parsed.records[1]
    if (r3.kind !== 'data') throw new Error('kind')
    expect(r3.values).toEqual({ name: 'Yan Bo', email: 'yan@example.com', job: 'Electrician', manager: 'Mike Torres', status: 'New candidate', date: '2026-11-28' })
    expect(r3.warnings).toHaveLength(1)
  })

  it('counts a final line terminator as nothing and later blank lines as rows', () => {
    const one = parseCsv(text(`${HEADER}\nA,a@x.com,P,M,New candidate,2026-11-01,`))
    const terminated = parseCsv(text(`${HEADER}\r\nA,a@x.com,P,M,New candidate,2026-11-01,\r\n`))
    const extraBlank = parseCsv(text(`${HEADER}\nA,a@x.com,P,M,New candidate,2026-11-01,\n\n`))
    expect([one.blanks, terminated.blanks, extraBlank.blanks]).toEqual([0, 0, 1])
    expect(kinds(terminated.records)).toEqual([[2, 'data']])
  })

  it('notes repeated optional and extra headers without stopping', () => {
    const parsed = parseCsv(text(`${HEADER},Assessment Score,Notes,notes\nA,a@x.com,P,M,New candidate,2026-11-01,1,2,,\n`))
    expect(parsed.notices).toEqual([
      'Extra columns ignored: Notes, notes.',
      'Columns appearing more than once, ignored: Assessment Score, Notes.',
    ])
  })
})
