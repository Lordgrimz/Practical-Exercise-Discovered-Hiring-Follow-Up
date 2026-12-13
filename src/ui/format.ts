import { formatLabel, parseIso } from '../dates'

export function formatDate(iso: string): string {
  const date = parseIso(iso)
  return date ? formatLabel(date) : iso
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString()} ${n === 1 ? one : many}`
}

export function days(age: number | null): string {
  return age === null ? 'Cannot determine' : plural(age, 'day')
}
