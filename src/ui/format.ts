import { formatLabel, parseIso } from '../dates'
export { parseIso as isoParts, todayIso as localToday } from '../dates'

const WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']

export function formatDate(iso: string): string {
  const date = parseIso(iso)
  return date ? formatLabel(date) : iso
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`
}

export function countWord(n: number): string {
  return n >= 0 && n <= 10 ? WORDS[n] : String(n)
}

export function days(age: number | null): string {
  return age === null ? 'Cannot determine' : plural(age, 'day')
}
