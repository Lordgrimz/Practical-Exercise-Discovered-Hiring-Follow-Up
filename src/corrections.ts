import Papa from 'papaparse'
import { analyzeApplications, classify, hasApplicationMarkup } from './applications'
import { parseIso } from './dates'
import type { ParsedCsv, ParsedRecord } from './import'
import type { RecordRow, Report, Thresholds } from './model'
import { DEFAULT_THRESHOLDS } from './rules'

export type Correction =
  | { kind: 'manager'; rows: number[]; manager: string }
  | { kind: 'dates'; dates: Record<number, string> }
  | { kind: 'conflict'; rows: number[]; keep: number }

type DataRecord = Extract<ParsedRecord, { kind: 'data' }>

export function correctedReport(parsed: ParsedCsv, date: string, thresholds: Thresholds, changes: Correction[]): Report {
  return reviewReports(parsed, date, thresholds, changes).report
}

export function reviewReports(parsed: ParsedCsv, date: string, thresholds: Thresholds, changes: Correction[]) {
  if (!changes.length) {
    const report = classify(parsed, date, thresholds)
    return { report, baseline: report.rows }
  }
  const { working, superseded, baseline } = replay(parsed, date, thresholds, changes)
  const report = classify(working, date, thresholds)
  if (superseded.size) {
    const active = new Map(report.rows.map(row => [row.row, row]))
    report.rows = parsed.records.map(({ row }) => superseded.get(row) ?? active.get(row)!)
  }
  return { report, baseline }
}

export function correctedCsv(parsed: ParsedCsv, changes: Correction[]): string {
  // Conflict identity is independent of the reporting date and wait thresholds.
  const working = !changes.length ? parsed : replay(parsed, '9999-12-31', DEFAULT_THRESHOLDS, changes).working
  const rows = [parsed.header]
  let nextSourceRow = 2
  let blanks = parsed.blanks
  const workingByRow = new Map(working.records.map(record => [record.row, record]))
  for (const record of parsed.records) {
    while (nextSourceRow < record.row) {
      rows.push([])
      nextSourceRow++
      blanks--
    }
    const saved = workingByRow.get(record.row)
    if (saved) rows.push(saved.raw)
    nextSourceRow = record.row + 1
  }
  for (let i = 0; i < blanks; i++) rows.push([])
  // Quoting a single empty field keeps it distinct from an empty source line.
  return Papa.unparse(rows, { quotes: value => value === '' }) + '\r\n'
}

function replay(parsed: ParsedCsv, date: string, thresholds: Thresholds, changes: Correction[]) {
  const superseded = new Map<number, RecordRow>()
  const records = new Map(parsed.records.map(record => [record.row, record]))
  // Edits never change email or job, and an unresolved group cannot be edited.
  // Index the original versions once, even when replaying many decisions.
  const { report, copies, dayFirstRows, ambiguousRows } = analyzeApplications(parsed, date, thresholds)
  const originals = new Map(report.rows.map(row => [row.row, row]))
  const conflicts = new Map<string, RecordRow[]>()
  for (const row of report.rows) {
    if (!row.conflict) continue
    const group = conflicts.get(row.conflict)
    if (group) group.push(row)
    else conflicts.set(row.conflict, [row])
  }

  function editable(row: number): DataRecord {
    const record = records.get(row)
    if (record?.kind !== 'data') throw new Error(`Source row ${row} is unavailable for correction.`)
    return record
  }

  function edit(field: 'manager' | 'date', values: [number, string][]) {
    const updates = new Map<number, DataRecord>()
    for (const [row, value] of values) {
      const record = editable(row)
      const currentRow = originals.get(row)!
      if (currentRow.outcome === 'duplicate') {
        throw new Error(`Correct the original version of duplicate row ${row}.`)
      }
      if (currentRow.conflict && conflicts.has(currentRow.conflict)) {
        throw new Error(`Confirm the current version of row ${row} before correcting it.`)
      }
      for (const current of [record, ...(copies.get(row) ?? []).map(editable)]) {
        const raw = [...current.raw]
        raw[parsed.columns[field]] = value
        updates.set(current.row, { ...current, raw, values: { ...current.values, [field]: value } })
      }
    }
    for (const [row, updated] of updates) records.set(row, updated)
  }

  for (const change of changes) {
    switch (change.kind) {
      case 'manager': {
        const manager = change.manager.trim().replace(/\s+/g, ' ')
        if (!manager || hasApplicationMarkup(manager)) throw new Error('Enter a plain-text hiring manager name.')
        edit('manager', change.rows.map(row => [row, manager]))
        break
      }
      case 'dates': {
        const dates = Object.entries(change.dates).map(([row, value]): [number, string] => {
          if (!parseIso(value)) throw new Error(`Enter a valid YYYY-MM-DD status date for row ${row}.`)
          return [Number(row), value]
        })
        // A verified date can become future if the reporting date is moved back.
        // Classification keeps it held until the reporting date reaches it.
        edit('date', dates)
        break
      }
      case 'conflict': {
        const keeper = originals.get(change.keep)
        const group = keeper?.conflict && conflicts.get(keeper.conflict)
        if (!keeper?.conflict || !group) throw new Error('Choose a current row from an unresolved conflict.')
        const choices = new Set(change.rows)
        if (choices.size !== group.length || group.some(row => !choices.has(row.row))) {
          throw new Error('Compare every version of this application before choosing the current record.')
        }
        conflicts.delete(keeper.conflict)
        for (const loser of group) {
          if (loser.row === keeper.row) continue
          for (const row of [loser.row, ...(copies.get(loser.row) ?? [])]) {
            const version = originals.get(row)!
            superseded.set(row, {
              ...version,
              outcome: 'superseded',
              conflict: undefined,
              conflictSize: undefined,
              priority: undefined,
              reason: `Row ${keeper.row} was confirmed as the current record for this application.`,
              action: '',
            })
            records.delete(row)
          }
        }
        break
      }
    }
  }
  // Losing the last day-first example must not turn an unverified date into
  // a month-first one on this run or when the working CSV is opened again.
  const unchangedDate = (id: number) => records.get(id)?.raw[parsed.columns.date] === originals.get(id)?.date
  if (ambiguousRows.size && ![...dayFirstRows].some(unchangedDate)) {
    for (const id of ambiguousRows) {
      if (!unchangedDate(id)) continue
      const record = editable(id)
      const value = 'Unverified date: ' + record.values.date
      const raw = [...record.raw]
      raw[parsed.columns.date] = value
      records.set(id, { ...record, raw, values: { ...record.values, date: value } })
    }
  }
  return { working: { ...parsed, records: [...records.values()] }, superseded, baseline: report.rows }
}
