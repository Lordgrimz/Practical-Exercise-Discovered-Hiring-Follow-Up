import type { ApplicationField, RecordRow, Report, Thresholds } from './model'
import { dayNumber, formatLabel, isValidDate, parseIso, readDate, toIso, type CalendarDate } from './dates'
import { FIELD_LABELS, FIELDS, plural, type Field, type ParsedCsv } from './import'
import {
  BELOW_ACTION, CLOSED_REASON, REJECTED, WEEKLY_ACTION, WEEKLY_WAIT,
  normalizeText, ruleFor, stuckReason, weeklyReason, withinReason,
} from './rules'

type DateResult =
  | { ok: true; date: CalendarDate }
  | { ok: false; issue: string; future?: CalendarDate }

interface Item {
  row: RecordRow
  norm: Record<Field, string>
  date: DateResult
  signature: string
  key: string | null
}

const CONFLICT_FIELDS: Field[] = ['name', 'manager', 'status', 'date']
const APPLICATION_FIELDS: ApplicationField[] = ['name', 'email', 'job', 'manager']
// Match tag-like text, declarations and comment/CDATA openers, while allowing comparisons and ampersands.
const HTML_MARKUP = /<(?:\/?[a-z][\w:.-]*(?:[\s/](?:[^<>"']|"[^"]*"|'[^']*')*)?>|!--|![a-z][^<>]*>|!\[cdata\[|\?[a-z][^<>]*>)/i

export function hasApplicationMarkup(text: string): boolean {
  return HTML_MARKUP.test(normalizeText(text))
}

export function classify(parsed: ParsedCsv, date: string, thresholds: Thresholds): Report {
  return analyzeApplications(parsed, date, thresholds).report
}

export function analyzeApplications(parsed: ParsedCsv, date: string, thresholds: Thresholds) {
  const reporting = parseIso(date)
  if (!reporting) throw new Error(`Reporting date “${date}” is not a valid YYYY-MM-DD calendar date.`)
  const today = dayNumber(reporting)
  const data = parsed.records.flatMap((r) => (r.kind === 'data' ? [r] : []))

  // First-seen display spelling for values compared after normalization.
  const display = { job: new Map<string, string>(), manager: new Map<string, string>(), status: new Map<string, string>() }
  for (const r of data) {
    for (const field of ['job', 'manager', 'status'] as const) {
      const n = normalizeText(r.values[field])
      if (n && !display[field].has(n)) display[field].set(n, collapse(r.values[field]))
    }
  }

  // Date formats and slash-order evidence across the whole file.
  const raws = data.map((r) => readDate(r.values.date))
  const formats = new Map<string, number>()
  let monthFirstEvidence: string | null = null
  const dayFirstRows = new Set<number>()
  const ambiguousRows = new Set<number>()
  raws.forEach((raw, i) => {
    if (raw.kind === 'date' || raw.kind === 'impossible') bump(formats, raw.format)
    if (raw.kind !== 'slash') return
    bump(formats, 'M/D/YYYY')
    const validMonthFirst = isValidDate({ y: raw.y, m: raw.a, d: raw.b })
    const validDayFirst = isValidDate({ y: raw.y, m: raw.b, d: raw.a })
    if (validMonthFirst && !validDayFirst && !monthFirstEvidence) monthFirstEvidence = collapse(data[i].values.date)
    if (!validMonthFirst && validDayFirst) dayFirstRows.add(data[i].row)
  })

  const notices = [...parsed.notices]
  if (formats.size) {
    notices.push(`Status Date formats found: ${[...formats].map(([f, n]) => `${f} (${n})`).join(', ')}.`)
  }
  if (formats.has('M/D/YYYY')) {
    notices.push(monthFirstEvidence
      ? `Slash dates are read month first (M/D/YYYY), as ${monthFirstEvidence} confirms.`
      : 'Slash dates are read month first (M/D/YYYY). No slash date in this file confirms the order.')
  }
  if (dayFirstRows.size) {
    notices.push('Some slash dates are valid only day first. Confirm those dates and any ambiguous slash dates before entering them in Group fixes.')
  }

  const resolve = (value: string, i: number): DateResult => {
    const raw = raws[i]
    const shown = `“${collapse(value)}”`
    let cal: CalendarDate
    switch (raw.kind) {
      case 'blank': return { ok: false, issue: 'Status Date is blank.' }
      case 'unsupported': return { ok: false, issue: `Status Date ${shown} is not in a supported format (YYYY-MM-DD, M/D/YYYY or D Mon YYYY).` }
      case 'impossible': return { ok: false, issue: `Status Date ${shown} is not a real calendar date.` }
      case 'date': cal = raw.date; break
      case 'slash': {
        const validMonthFirst = isValidDate({ y: raw.y, m: raw.a, d: raw.b })
        if (!validMonthFirst) return { ok: false, issue: `Status Date ${shown} is valid only as day/month/year, but this file is read month first.` }
        if (dayFirstRows.size && raw.a !== raw.b && raw.b <= 12) {
          ambiguousRows.add(data[i].row)
          return { ok: false, issue: `Status Date ${shown} could be month/day or day/month because this file mixes both orders.` }
        }
        cal = { y: raw.y, m: raw.a, d: raw.b }
      }
    }
    if (dayNumber(cal) > today) {
      return { ok: false, issue: `Status Date ${shown} is after the reporting date, ${formatLabel(reporting)}.`, future: cal }
    }
    return { ok: true, date: cal }
  }

  const rows: RecordRow[] = []
  const items: Item[] = []
  let dataIndex = 0
  for (const rec of parsed.records) {
    if (rec.kind === 'empty') {
      rows.push(base(rec.row, rec.raw, { outcome: 'empty', reason: 'Empty record with no values.', action: '' }))
      continue
    }
    if (rec.kind === 'malformed') {
      rows.push(base(rec.row, rec.raw, {
        outcome: 'held',
        priority: 'medium',
        malformed: true,
        reason: `Row has ${rec.raw.length} ${plural(rec.raw.length, 'value')}; expected ${rec.expected}. Values may be shifted, so this row is not matched or routed.`,
        action: 'Compare this row with the source and check for missing or extra fields.',
        warnings: [`Malformed row: ${rec.raw.length} values instead of ${rec.expected}.`],
      }))
      continue
    }
    const v = rec.values
    const norm = {} as Record<Field, string>
    for (const f of FIELDS) norm[f] = f === 'email' ? v.email.trim().toLowerCase() : normalizeText(v[f])
    const dateResult = resolve(v.date, dataIndex++)
    const row = base(rec.row, rec.raw, {
      name: collapse(v.name),
      email: v.email.trim(),
      job: display.job.get(norm.job) ?? '',
      manager: display.manager.get(norm.manager) ?? '',
      status: display.status.get(norm.status) ?? '',
      date: v.date,
      warnings: [...rec.warnings],
    })
    const invalidFields = APPLICATION_FIELDS.filter(field => hasApplicationMarkup(v[field]))
    if (invalidFields.length) {
      row.invalidFields = invalidFields
      for (const field of invalidFields) row[field] = v[field]
    }
    if (dateResult.ok) {
      row.statusDateIso = toIso(dateResult.date)
      norm.date = row.statusDateIso
      row.age = today - dayNumber(dateResult.date)
    }
    else if (dateResult.future) {
      norm.date = toIso(dateResult.future)
      row.futureDate = true
    }
    const key = norm.email && norm.job ? JSON.stringify([norm.email, norm.job]) : null
    const signature = JSON.stringify([norm.name, norm.manager, norm.status, norm.date])
    rows.push(row)
    items.push({ row, norm, date: dateResult, signature, key })
  }

  // Group by email + job; mark extra identical copies first.
  const groups = new Map<string, Map<string, Item>>()
  const singles: Item[][] = []
  const copies = new Map<number, number[]>()
  for (const item of items) {
    if (item.key === null) { singles.push([item]); continue }
    const group = groups.get(item.key) ?? new Map<string, Item>()
    groups.set(item.key, group)
    const original = group.get(item.signature)
    if (original) {
      const originalRow = original.row.row
      const related = copies.get(originalRow)
      if (related) related.push(item.row.row)
      else copies.set(originalRow, [item.row.row])
      item.row.warnings.push(...fieldIssues(item).issues)
      Object.assign(item.row, {
        outcome: 'duplicate',
        reason: `Exact copy of row ${original.row.row}. Counted once.`,
        action: '',
      })
    } else group.set(item.signature, item)
  }

  for (const group of [...Array.from(groups.values(), g => [...g.values()]), ...singles]) {
    if (group.length === 1) { decide(group[0]); continue }
    const rowList = group.length > 8
      ? `${group[0].row.row} and ${group.length - 1} related records`
      : listRows(group.map((g) => g.row.row))
    const differ = CONFLICT_FIELDS.filter((f) => new Set(group.map((g) => g.norm[f])).size > 1)
      .map((f) => FIELD_LABELS[f]).join(', ')
    if (group.every((g) => g.norm.status === REJECTED)) {
      for (const g of group) {
        g.row.warnings.push(`Rows ${rowList} record this rejected application differently (${differ}).`)
        close(g)
      }
      continue
    }
    const conflict = `conflict-${group[0].row.row}`
    for (const g of group) {
      Object.assign(g.row, {
        outcome: 'held',
        priority: 'medium',
        conflict,
        conflictSize: group.length,
        reason: `Rows ${rowList} conflict for this application: ${differ} ${differ.includes(',') ? 'differ' : 'differs'}. No row is chosen automatically.`,
        action: 'Compare the versions and choose the current record in Group fixes if you can verify it.',
      })
      g.row.warnings.push(`Conflicting application starting at row ${group[0].row.row} (${group.length} records).`)
      for (const issue of fieldIssues(g).issues) g.row.warnings.push(issue)
    }
  }

  function close(item: Item) {
    Object.assign(item.row, { outcome: 'closed', reason: CLOSED_REASON, action: '' })
    for (const issue of fieldIssues(item).issues) item.row.warnings.push(issue)
  }

  function decide(item: Item) {
    if (item.norm.status === REJECTED) { close(item); return }
    const { issues, checks, blocking } = fieldIssues(item)
    const rule = ruleFor(item.norm.status)
    const row = item.row
    if (rule && row.age !== null) {
      const wait = thresholds[rule.status]
      row.wait = wait
      row.flag = row.age > wait ? 'wait' : row.age > WEEKLY_WAIT ? 'weekly' : undefined
      row.reason = row.flag === 'wait' ? stuckReason(row.status, row.age)
        : row.flag === 'weekly' ? weeklyReason(row.status, row.age, wait)
          : withinReason(row.status, row.age, wait)
    }
    if (issues.length) {
      row.outcome = 'held'
      row.warnings.push(...issues)
      row.action = checks.join(' ')
      if (blocking || !rule || row.age === null) {
        row.priority = 'medium'
        row.reason = issues.join(' ')
      } else {
        row.priority = row.flag ? 'high' : 'low'
        row.reason = `${row.reason} ${issues.join(' ')}`
      }
      return
    }
    if (!rule || row.age === null) throw new Error('Unreachable: open record without status rule or age')
    if (row.flag === 'wait') {
      Object.assign(row, { outcome: 'included', section: rule.section, action: rule.action })
    } else if (row.flag === 'weekly') {
      Object.assign(row, { outcome: 'included', section: 'Please verify', action: WEEKLY_ACTION })
    } else {
      Object.assign(row, { outcome: 'below', action: BELOW_ACTION })
    }
  }

  function fieldIssues(item: Item) {
    const issues: string[] = []
    const checks: string[] = []
    let blocking = false
    for (const f of APPLICATION_FIELDS) {
      if (!item.norm[f]) {
        issues.push(`${FIELD_LABELS[f]} is blank.`)
        checks.push(f === 'manager'
          ? 'Confirm who owns this application and assign them in Group fixes.'
          : `Check the source for the missing ${FIELD_LABELS[f].toLowerCase()}.`)
      }
      else if (item.row.invalidFields?.includes(f)) {
        issues.push(`${FIELD_LABELS[f]} contains HTML markup: “${item.row[f]}”.`)
        checks.push(`Check why the ${FIELD_LABELS[f].toLowerCase()} contains markup and verify its plain-text value.`)
        blocking = true
      }
    }
    if (!item.norm.status) {
      issues.push('Status is blank.')
      checks.push('Check the source for the current application status.')
      blocking = true
    } else if (item.norm.status !== REJECTED && !ruleFor(item.norm.status)) {
      issues.push(`Status “${item.row.status}” is not a recognized status.`)
      checks.push('Verify the current status against the statuses listed in Settings.')
      blocking = true
    }
    if (!item.date.ok) {
      issues.push(item.date.issue)
      checks.push('Confirm when the displayed status began and enter the date in Group fixes.')
      blocking = true
    }
    return { issues, checks, blocking }
  }

  const latest = items.reduce<number | null>((max, i) => (i.date.ok ? Math.max(max ?? -Infinity, dayNumber(i.date.date)) : max), null)
  const latestItem = latest === null ? undefined : items.find((i) => i.date.ok && dayNumber(i.date.date) === latest)

  return {
    report: {
      rows,
      latest: latestItem && latestItem.date.ok ? toIso(latestItem.date.date) : null,
      notices,
      blanks: parsed.blanks,
    } satisfies Report,
    copies,
    dayFirstRows,
    ambiguousRows,
  }
}

function base(row: number, raw: string[], fields: Partial<RecordRow>): RecordRow {
  return {
    row, raw, name: '', email: '', job: '', manager: '', status: '', date: '',
    age: null, outcome: 'held', reason: '', action: '', warnings: [], ...fields,
  }
}

function collapse(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

function bump(map: Map<string, number>, key: string) {
  map.set(key, (map.get(key) ?? 0) + 1)
}

function listRows(rows: number[]): string {
  return joinAnd(rows.map(String))
}

function joinAnd(parts: string[]): string {
  if (parts.length <= 1) return parts.join('')
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}
