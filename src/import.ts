import Papa from 'papaparse'

export const FIELDS = ['name', 'email', 'job', 'manager', 'status', 'date'] as const
export type Field = typeof FIELDS[number]

export const FIELD_LABELS: Record<Field, string> = {
  name: 'Candidate Name',
  email: 'Email',
  job: 'Job Title',
  manager: 'Hiring Manager',
  status: 'Status',
  date: 'Status Date',
}

export type ParsedRecord =
  | { row: number; kind: 'data'; raw: string[]; values: Record<Field, string>; warnings: string[] }
  | { row: number; kind: 'empty'; raw: string[] }
  | { row: number; kind: 'malformed'; raw: string[]; expected: number }

export interface ParsedCsv {
  header: string[]
  columns: Record<Field, number>
  extras: string[]
  records: ParsedRecord[] // data, empty and malformed records in source order
  blanks: number // blank lines, each occupying a row number
  notices: string[]
}

export const normalizeHeader = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase()

const OPTIONAL = new Set(['assessment score'])
const FIX = 'Export the file again from Discovered as comma-delimited UTF-8 CSV and select it here.'

// Papa accepts one record separator. Normalize mixed exports without rewriting
// embedded newlines, and distinguish a blank line from an explicit empty field.
function recordLines(source: string) {
  const lines: string[] = []
  const blankRows = new Set<number>()
  let quoted = false
  let start = 0
  for (let i = 0; i < source.length; i++) {
    const ch = source[i]
    if (quoted) {
      if (ch === '"') {
        if (source[i + 1] === '"') i++
        else quoted = false
      }
    } else if (ch === '"' && (i === start || source[i - 1] === ',')) {
      quoted = true
    } else if (ch === '\r' || ch === '\n') {
      if (i === start) blankRows.add(lines.length + 1)
      lines.push(source.slice(start, i))
      if (ch === '\r' && source[i + 1] === '\n') i++
      start = i + 1
    }
  }
  lines.push(source.slice(start))
  return { csv: lines.join('\n'), blankRows }
}

export function parseCsv(bytes: Uint8Array): ParsedCsv {
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw new Error(`This file is not valid UTF-8 text, so names could be misread. ${FIX}`)
  }
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1)
  if (text.trim() === '') throw new Error(`The selected file is empty. ${FIX}`)

  const { csv, blankRows } = recordLines(text)
  const result = Papa.parse<string[]>(csv, { delimiter: ',', newline: '\n', quoteChar: '"', skipEmptyLines: false })
  const quoteError = result.errors.find((e) => e.type === 'Quotes')
  if (quoteError) {
    const row = quoteError.row !== undefined ? ` near row ${quoteError.row + 1}` : ''
    throw new Error(`A quoted value is not closed or is malformed${row}, so row boundaries are uncertain. Fix the quotes or ${FIX[0].toLowerCase()}${FIX.slice(1)}`)
  }
  const data = result.data
  if (csv.endsWith('\n') && data.length > 0 && isBlank(data[data.length - 1])) data.pop()

  const header = data[0]
  const normalized = header.map(normalizeHeader)
  const columns = {} as Record<Field, number>
  const missing: string[] = []
  const ambiguous: string[] = []
  for (const field of FIELDS) {
    const key = normalizeHeader(FIELD_LABELS[field])
    const at = normalized.flatMap((h, i) => (h === key ? [i] : []))
    if (at.length === 0) missing.push(FIELD_LABELS[field])
    else if (at.length > 1) ambiguous.push(FIELD_LABELS[field])
    else columns[field] = at[0]
  }
  if (missing.length || ambiguous.length) {
    const parts: string[] = []
    if (missing.length) parts.push(`Missing required ${plural(missing.length, 'column')}: ${missing.join(', ')}.`)
    if (ambiguous.length) parts.push(`${plural(ambiguous.length, 'Column')} appearing more than once: ${ambiguous.join(', ')}.`)
    throw new Error(`${parts.join(' ')} The first row must contain the headings Candidate Name, Email, Job Title, Hiring Manager, Status and Status Date. ${FIX}`)
  }

  const required = new Set(Object.values(columns))
  const notices: string[] = []
  const extras: string[] = []
  const seen = new Map<string, number>()
  header.forEach((h, i) => {
    seen.set(normalized[i], (seen.get(normalized[i]) ?? 0) + 1)
    if (!required.has(i) && !OPTIONAL.has(normalized[i])) extras.push(h.trim() === '' ? `(unnamed column ${i + 1})` : h.trim())
  })
  if (extras.length) notices.push(`Extra ${plural(extras.length, 'column')} ignored: ${extras.join(', ')}.`)
  const repeated = [...seen].filter(([h, n]) => n > 1 && h !== '').map(([h]) => header[normalized.indexOf(h)].trim())
  if (repeated.length) notices.push(`${plural(repeated.length, 'Column')} appearing more than once, ignored: ${repeated.join(', ')}.`)

  const width = header.length
  const lastRequired = Math.max(...required)
  const records: ParsedRecord[] = []
  let blanks = 0
  for (let i = 1; i < data.length; i++) {
    const raw = data[i]
    const row = i + 1
    if (blankRows.has(row)) { blanks++; continue }
    if (raw.every((v) => v.trim() === '')) { records.push({ row, kind: 'empty', raw }); continue }
    const warnings: string[] = []
    let fields = raw
    if (raw.length > width) {
      records.push({ row, kind: 'malformed', raw, expected: width })
      continue
    } else if (raw.length < width) {
      if (raw.length <= lastRequired) { records.push({ row, kind: 'malformed', raw, expected: width }); continue }
      const absent = width - raw.length
      warnings.push(`Row is missing ${absent} trailing optional ${plural(absent, 'value')}; treated as blank.`)
      fields = [...raw, ...Array<string>(absent).fill('')]
    }
    const values = {} as Record<Field, string>
    for (const field of FIELDS) values[field] = fields[columns[field]]
    records.push({ row, kind: 'data', raw, values, warnings })
  }

  if (!records.length) {
    throw new Error(`The file has column headings but no application rows. ${FIX}`)
  }
  return { header, columns, extras, records, blanks, notices }
}

function isBlank(record: string[]): boolean {
  return record.length === 1 && record[0] === ''
}

export function plural(n: number, word: string): string {
  return n === 1 ? word : `${word}s`
}
