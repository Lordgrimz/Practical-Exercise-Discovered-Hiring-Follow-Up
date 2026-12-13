import { formatLabel, parseIso } from './dates'
import { days, normalizeText } from './rules'
import type { ManagerDraft, RecordRow, Template } from './model'

const SECTIONS = ['Follow-up needed', 'Please verify'] as const

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Malformed and empty records may carry shifted values, so their manager label is not reliable. */
function reliableManager(row: RecordRow): string {
  if (row.outcome === 'empty') return ''
  if (row.malformed) return ''
  return normalizeText(row.manager)
}

const byRow = (a: RecordRow, b: RecordRow) => a.row - b.row

const entryOrder = (a: RecordRow, b: RecordRow) =>
  SECTIONS.indexOf(a.section ?? SECTIONS[0]) - SECTIONS.indexOf(b.section ?? SECTIONS[0])
  || (b.age ?? 0) - (a.age ?? 0)
  || a.row - b.row

function entry(row: RecordRow): string {
  return [
    row.name + ' · ' + row.job,
    row.status + ' · ' + days(row.age ?? 0) + '. ' + row.action,
  ].join('\n')
}

function body(manager: string, included: RecordRow[], template: Template): string {
  const blocks = [template.greeting + ' ' + manager + ',']
  if (template.introduction.trim()) blocks.push(template.introduction)
  blocks.push('These applications passed their waiting periods. The CSV shows no later status.')
  for (const section of SECTIONS) {
    const rows = included.filter(r => (r.section ?? SECTIONS[0]) === section)
    if (!rows.length) continue
    blocks.push(`${section} (${rows.length})`)
    for (const row of rows) blocks.push(entry(row))
  }
  if (template.signoff.trim()) blocks.push(template.signoff)
  return blocks.join('\n\n').replace(/\r\n?/g, '\n')
}

/**
 * One draft per known manager, sorted by name. Managers with no included rows
 * get an empty subject and body (the no-draft confirmation) plus their held rows.
 * All values are joined literally, never through replacement patterns or HTML.
 */
export function makeDrafts(rows: RecordRow[], date: string, template: Template): ManagerDraft[] {
  const parsed = parseIso(date)
  const dateLabel = parsed ? formatLabel(parsed) : date
  const groups = new Map<string, { manager: string; included: RecordRow[]; held: RecordRow[] }>()

  for (const row of [...rows].sort(byRow)) {
    const key = reliableManager(row)
    if (!key) continue
    let group = groups.get(key)
    if (!group) {
      group = { manager: row.manager.trim().replace(/\s+/g, ' '), included: [], held: [] }
      groups.set(key, group)
    }
    if (row.outcome === 'included') group.included.push(row)
    else if (row.outcome === 'held') group.held.push(row)
  }

  return [...groups.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([, { manager, included, held }]) => {
      included.sort(entryOrder)
      if (!included.length) return { manager, included, held, subject: '', body: '' }
      return {
        manager,
        included,
        held,
        subject: template.subject + ' — ' + manager + ' · ' + plural(included.length, 'application') + ' · ' + dateLabel,
        body: body(manager, included, template),
      }
    })
}
