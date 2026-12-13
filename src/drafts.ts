import { formatLabel, parseIso } from './dates'
import { days, normalizeText } from './rules'
import type { ManagerDraft, RecordRow, Template } from './model'

const SECTIONS = ['Follow-up needed', 'Please verify'] as const
export const needsSpreadsheet = (count: number) => count > 25
const countLabel = (n: number) => n.toLocaleString('en-US')

const plural = (n: number, word: string) => `${countLabel(n)} ${word}${n === 1 ? '' : 's'}`

/** Malformed and empty records may carry shifted values, so their manager label is not reliable. */
function reliableManager(row: RecordRow): string {
  if (row.outcome === 'empty') return ''
  if (row.malformed) return ''
  return normalizeText(row.manager)
}

const byRow = (a: RecordRow, b: RecordRow) => a.row - b.row

const byAge = (a: RecordRow, b: RecordRow) => (b.age ?? 0) - (a.age ?? 0) || a.row - b.row

interface Group { status: string; action: string; rows: RecordRow[] }
interface Section { title: string; count: number; groups: Group[] }

/**
 * Splits rows into sections, then groups each section by status and action.
 * Rows stay oldest first inside a group, and groups are ordered by their oldest row.
 */
function sections(included: RecordRow[]): Section[] {
  const result: Section[] = []
  for (const title of SECTIONS) {
    const rows = included.filter(r => (r.section ?? SECTIONS[0]) === title).sort(byAge)
    if (!rows.length) continue
    const groups = new Map<string, Group>()
    for (const row of rows) {
      const key = normalizeText(row.status) + '\n' + row.action.trim()
      let group = groups.get(key)
      if (!group) groups.set(key, group = { status: row.status.trim(), action: row.action.trim(), rows: [] })
      group.rows.push(row)
    }
    result.push({ title, count: rows.length, groups: [...groups.values()] })
  }
  return result
}

function lead(n: number, rich = false) {
  const count = countLabel(n) + ' applications'
  const emphasis = rich ? `<strong>${count}</strong>` : count
  const target = needsSpreadsheet(n) ? `the ${emphasis} in the attached spreadsheet`
    : n === 1 ? 'this application' : 'these ' + emphasis
  return `Please review ${target}. The export shows no newer status.`
}

const summaryLabel = (group: Group) => group.status + ' (' + countLabel(group.rows.length) + ')'

const elapsed = (row: RecordRow) => days(row.age ?? 0) + ' in status'

const clean = (value: string) => value.replace(/\r\n?/g, '\n')

function text(manager: string, parts: Section[], total: number, template: Template): string {
  const blocks = [template.greeting + ' ' + manager + ',']
  if (template.introduction.trim()) blocks.push(template.introduction)
  blocks.push(lead(total))
  for (const section of parts) {
    blocks.push(`${section.title} (${countLabel(section.count)})`)
    if (needsSpreadsheet(total)) {
      blocks.push(section.groups.map(g => `- ${summaryLabel(g)} · ${g.action}`).join('\n'))
      continue
    }
    for (const group of section.groups) {
      const lines = [group.status]
      if (group.action) lines.push(group.action)
      for (const row of group.rows) lines.push(`- ${row.name} · ${row.job} · ${elapsed(row)}`)
      blocks.push(lines.join('\n'))
    }
  }
  if (template.signoff.trim()) blocks.push(template.signoff)
  return clean(blocks.join('\n\n'))
}

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, c => ENTITIES[c])

// Inline styles only: mail clients drop <style> blocks and classes.
const FONT = 'font-family:Arial,Helvetica,sans-serif;'
const STYLE = {
  wrap: FONT + 'font-size:16px;line-height:1.5;color:#1f2328;',
  p: 'margin:0 0 16px;',
  h2: FONT + 'margin:28px 0 12px;font-size:18px;line-height:1.3;font-weight:bold;color:#1f2328;',
  h3: FONT + 'margin:20px 0 4px;font-size:16px;line-height:1.4;font-weight:bold;color:#1f2328;',
  action: 'margin:0 0 8px;color:#3d4450;',
  ul: 'margin:0 0 16px;padding:0 0 0 24px;list-style:disc;',
  li: 'margin:0 0 6px;',
}

/** Paragraphs split on blank lines; single line breaks become <br>. */
function paragraphs(value: string): string {
  return clean(value).trim().split(/\n[ \t]*\n\s*/)
    .map(p => `<p style="${STYLE.p}">${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('')
}

function html(manager: string, parts: Section[], total: number, template: Template): string {
  const out = [`<div style="${STYLE.wrap}">`, paragraphs(template.greeting + ' ' + manager + ',')]
  if (template.introduction.trim()) out.push(paragraphs(template.introduction))
  out.push(`<p style="${STYLE.p}">${lead(total, true)}</p>`)
  for (const section of parts) {
    out.push(`<h2 style="${STYLE.h2}">${section.title} (${countLabel(section.count)})</h2>`)
    if (needsSpreadsheet(total)) {
      out.push(`<ul style="${STYLE.ul}">`)
      for (const group of section.groups) {
        out.push(`<li style="${STYLE.li}"><strong>${escapeHtml(summaryLabel(group))}</strong> · ${escapeHtml(group.action)}</li>`)
      }
      out.push('</ul>')
      continue
    }
    for (const group of section.groups) {
      out.push(`<h3 style="${STYLE.h3}">${escapeHtml(group.status)}</h3>`)
      if (group.action) out.push(`<p style="${STYLE.action}">${escapeHtml(group.action)}</p>`)
      out.push(`<ul style="${STYLE.ul}">`)
      for (const row of group.rows) {
        out.push(`<li style="${STYLE.li}"><strong>${escapeHtml(row.name)}</strong> · ${escapeHtml(row.job)} · ${elapsed(row)}</li>`)
      }
      out.push('</ul>')
    }
  }
  if (template.signoff.trim()) out.push(paragraphs(template.signoff))
  out.push('</div>')
  return out.join('')
}

/**
 * One draft per known manager, sorted by name. Managers with no included rows
 * get an empty subject and body (the no-draft confirmation) plus their held rows.
 * The plain body joins values literally; the HTML body escapes every value.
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
      if (!included.length) return { manager, included, held, subject: '', body: '', html: '' }
      const parts = sections(included)
      return {
        manager,
        // The email's order: section, then group, then age.
        included: parts.flatMap(s => s.groups.flatMap(g => g.rows)),
        held,
        subject: template.subject + ' — ' + manager + ' · ' + plural(included.length, 'application') + ' · ' + dateLabel,
        body: text(manager, parts, included.length, template),
        html: html(manager, parts, included.length, template),
      }
    })
}
