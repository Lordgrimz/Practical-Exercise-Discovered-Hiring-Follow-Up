export type DateFormat = 'YYYY-MM-DD' | 'M/D/YYYY' | 'D Mon YYYY'

export interface CalendarDate { y: number; m: number; d: number }

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const MONTH_INDEX = new Map<string, number>()
MONTHS.forEach((name, i) => {
  MONTH_INDEX.set(name.toLowerCase(), i + 1)
  MONTH_INDEX.set(name.slice(0, 3).toLowerCase(), i + 1)
})
MONTH_INDEX.set('sept', 9)

export function isValidDate({ y, m, d }: CalendarDate): boolean {
  if (y < 1 || m < 1 || m > 12 || d < 1) return false
  const days = [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  return d <= days[m - 1]
}

function isLeap(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
}

export function dayNumber({ y, m, d }: CalendarDate): number {
  const t = new Date(0)
  t.setUTCFullYear(y, m - 1, d)
  t.setUTCHours(0, 0, 0, 0)
  return Math.round(t.getTime() / 86_400_000)
}

export function toIso({ y, m, d }: CalendarDate): string {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

export function formatLabel({ y, m, d }: CalendarDate): string {
  return `${MONTHS[m - 1]} ${d}, ${y}`
}

/** Strict YYYY-MM-DD with a real calendar date, or null. */
export function parseIso(value: string): CalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const date = { y: +match[1], m: +match[2], d: +match[3] }
  return isValidDate(date) ? date : null
}

/** Today's date from local date parts, as YYYY-MM-DD. */
export function todayIso(now: Date = new Date()): string {
  return toIso({ y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() })
}

export type RawDate =
  | { kind: 'blank' }
  | { kind: 'unsupported' }
  | { kind: 'impossible'; format: DateFormat }
  | { kind: 'date'; format: 'YYYY-MM-DD' | 'D Mon YYYY'; date: CalendarDate }
  | { kind: 'slash'; a: number; b: number; y: number }

/** Recognize a status date's format without resolving slash order. */
export function readDate(value: string): RawDate {
  const text = value.trim().replace(/\s+/g, ' ')
  if (text === '') return { kind: 'blank' }
  let match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (match) {
    const date = { y: +match[1], m: +match[2], d: +match[3] }
    return isValidDate(date) ? { kind: 'date', format: 'YYYY-MM-DD', date } : { kind: 'impossible', format: 'YYYY-MM-DD' }
  }
  match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text)
  if (match) {
    const a = +match[1], b = +match[2], y = +match[3]
    const monthFirst = isValidDate({ y, m: a, d: b })
    const dayFirst = isValidDate({ y, m: b, d: a })
    return monthFirst || dayFirst ? { kind: 'slash', a, b, y } : { kind: 'impossible', format: 'M/D/YYYY' }
  }
  match = /^(\d{1,2}) ([A-Za-z]+)\.? (\d{4})$/.exec(text)
  if (match) {
    const m = MONTH_INDEX.get(match[2].toLowerCase())
    if (m === undefined) return { kind: 'unsupported' }
    const date = { y: +match[3], m, d: +match[1] }
    return isValidDate(date) ? { kind: 'date', format: 'D Mon YYYY', date } : { kind: 'impossible', format: 'D Mon YYYY' }
  }
  return { kind: 'unsupported' }
}
