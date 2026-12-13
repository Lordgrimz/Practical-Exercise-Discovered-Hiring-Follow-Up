import { describe, expect, it } from 'vitest'
import { formatLabel, readDate, todayIso } from '../../src/dates'

describe('dates', () => {
  it('builds today from local date parts', () => {
    const zone = process.env.TEST_ZONE ?? Intl.DateTimeFormat().resolvedOptions().timeZone
    const expected = zone === 'America/New_York' ? '2026-11-29' : zone === 'Pacific/Auckland' ? '2026-11-30' : null
    if (expected) expect(todayIso(new Date('2026-11-30T02:00:00Z'))).toBe(expected)
    expect(todayIso(new Date(2026, 10, 30, 23, 59))).toBe('2026-11-30')
  })

  it('formats labels from calendar parts', () => {
    expect(formatLabel({ y: 2026, m: 11, d: 30 })).toBe('November 30, 2026')
  })

  it('recognizes the three formats strictly', () => {
    expect(readDate(' 12  Nov 2026 ')).toMatchObject({ kind: 'date', format: 'D Mon YYYY', date: { y: 2026, m: 11, d: 12 } })
    expect(readDate('2026-1-05')).toEqual({ kind: 'unsupported' })
    expect(readDate('13/13/2026')).toEqual({ kind: 'impossible', format: 'M/D/YYYY' })
    expect(readDate('31 Jun 2026')).toEqual({ kind: 'impossible', format: 'D Mon YYYY' })
    expect(readDate('1 Smarch 2026')).toEqual({ kind: 'unsupported' })
  })
})
