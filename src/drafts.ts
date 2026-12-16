import { formatLabel, parseIso } from './dates'
import { days, normalizeText, WEEKLY_REASON } from './rules'
import type { ManagerDraft, ManagerQuestion, RecordRow, Template } from './model'
import { questions } from './questions'
import { fillVariables, type Variable } from './template'

const SECTIONS = ['Follow-up needed', 'Please verify'] as const
export const needsSpreadsheet = (count: number) => count > 25
const countLabel = (n: number) => n.toLocaleString('en-US')

const plural = (n: number, word: string) => `${countLabel(n)} ${word}${n === 1 ? '' : 's'}`

/** Keep exclusions visible to a known manager even when other fields need correction. */
function reliableManager(row: RecordRow): string {
  if (row.outcome === 'empty' || row.outcome === 'superseded' || row.invalidFields?.includes('manager')) return ''
  if (row.malformed) return ''
  return normalizeText(row.manager)
}

const byRow = (a: RecordRow, b: RecordRow) => a.row - b.row

const byAge = (a: RecordRow, b: RecordRow) => (b.age ?? 0) - (a.age ?? 0) || a.row - b.row

interface ActionGroup { description: string; rows: RecordRow[] }
interface Group { status: string; wait?: number; actions: Map<string, ActionGroup> }
interface Section { title: string; count: number; groups: Group[] }

/**
 * Groups each section by status with separate instructions when the flag differs.
 * Each group and list starts with its oldest application.
 */
function sections(included: RecordRow[]): Section[] {
  const result: Section[] = []
  for (const title of SECTIONS) {
    const rows = included.filter(r => (r.section ?? SECTIONS[0]) === title).sort(byAge)
    if (!rows.length) continue
    const groups = new Map<string, Group>()
    for (const row of rows) {
      const key = normalizeText(row.status)
      let group = groups.get(key)
      if (!group) groups.set(key, group = { status: row.status.trim(), wait: row.wait, actions: new Map() })
      const description = row.flag === 'weekly' ? WEEKLY_REASON + ' ' + row.action : row.action.trim()
      let action = group.actions.get(description)
      if (!action) group.actions.set(description, action = { description, rows: [] })
      action.rows.push(row)
    }
    result.push({ title, count: rows.length, groups: [...groups.values()] })
  }
  return result
}

function lead(n: number, asked: number, rich = false) {
  if (asked) {
    const count = plural(n, 'application')
    const emphasis = rich ? `<strong>${count}</strong>` : count
    const target = needsSpreadsheet(n) ? `the ${emphasis} in the attached spreadsheet` : emphasis
    return `Please review ${target} for follow-up and reply to the questions below.`
  }
  const count = countLabel(n) + ' applications'
  const emphasis = rich ? `<strong>${count}</strong>` : count
  const target = needsSpreadsheet(n) ? `the ${emphasis} in the attached spreadsheet`
    : n === 1 ? 'this application' : 'these ' + emphasis
  return `Please review ${target}. The export shows no newer status.`
}

const waitLabel = (group: Group) => group.wait === undefined ? '' : ' · Configured wait ' + days(group.wait)

function summaryLabel(group: Group) {
  const count = [...group.actions.values()].reduce((sum, action) => sum + action.rows.length, 0)
  return group.status + ' (' + countLabel(count) + ')' + waitLabel(group)
}

function summaryActions(group: Group) {
  return [...group.actions.values()].map(action => group.actions.size === 1
    ? action.description : plural(action.rows.length, 'application') + ' · ' + action.description).join(' ')
}

const elapsed = (row: RecordRow) => days(row.age ?? 0) + ' in status'

const clean = (value: string) => value.replace(/\r\n?/g, '\n')

const CONFIRM = 'Please confirm'

function text(parts: Section[], total: number, asks: ManagerQuestion[], template: Template): string {
  const blocks = [template.greeting]
  if (template.introduction.trim()) blocks.push(template.introduction)
  if (total) blocks.push(lead(total, asks.length))
  if (asks.length) {
    blocks.push(`${CONFIRM} (${countLabel(asks.length)})\n` + asks.map(q => `- ${q.title} — ${q.prompt}`).join('\n'))
  }
  for (const section of parts) {
    blocks.push(`${section.title} (${countLabel(section.count)})`)
    if (needsSpreadsheet(total)) {
      blocks.push(section.groups.map(g => `- ${summaryLabel(g)} · ${summaryActions(g)}`).join('\n'))
      continue
    }
    for (const group of section.groups) {
      const lines = [group.status + waitLabel(group)]
      for (const action of group.actions.values()) {
        if (action.description) lines.push(action.description)
        for (const row of action.rows) lines.push(`- ${row.name} · ${row.job} · ${elapsed(row)}`)
      }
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

function html(parts: Section[], total: number, asks: ManagerQuestion[], template: Template): string {
  const out = [`<div style="${STYLE.wrap}">`, paragraphs(template.greeting)]
  if (template.introduction.trim()) out.push(paragraphs(template.introduction))
  if (total) out.push(`<p style="${STYLE.p}">${lead(total, asks.length, true)}</p>`)
  if (asks.length) {
    out.push(`<h2 style="${STYLE.h2}">${CONFIRM} (${countLabel(asks.length)})</h2>`, `<ul style="${STYLE.ul}">`)
    for (const q of asks) {
      out.push(`<li style="${STYLE.li}"><strong>${escapeHtml(q.title)}</strong> — ${escapeHtml(q.prompt)}</li>`)
    }
    out.push('</ul>')
  }
  for (const section of parts) {
    out.push(`<h2 style="${STYLE.h2}">${section.title} (${countLabel(section.count)})</h2>`)
    if (needsSpreadsheet(total)) {
      out.push(`<ul style="${STYLE.ul}">`)
      for (const group of section.groups) {
        out.push(`<li style="${STYLE.li}"><strong>${escapeHtml(summaryLabel(group))}</strong> · ${escapeHtml(summaryActions(group))}</li>`)
      }
      out.push('</ul>')
      continue
    }
    for (const group of section.groups) {
      out.push(`<h3 style="${STYLE.h3}">${escapeHtml(group.status + waitLabel(group))}</h3>`)
      for (const action of group.actions.values()) {
        if (action.description) out.push(`<p style="${STYLE.action}">${escapeHtml(action.description)}</p>`)
        out.push(`<ul style="${STYLE.ul}">`)
        for (const row of action.rows) {
          out.push(`<li style="${STYLE.li}"><strong>${escapeHtml(row.name)}</strong> · ${escapeHtml(row.job)} · ${elapsed(row)}</li>`)
        }
        out.push('</ul>')
      }
    }
  }
  if (template.signoff.trim()) out.push(paragraphs(template.signoff))
  out.push('</div>')
  return out.join('')
}

type DraftRows = Pick<ManagerDraft, 'manager' | 'included' | 'held' | 'questions'>

export function groupDraftRows(rows: RecordRow[]): DraftRows[] {
  const groups = new Map<string, DraftRows>()
  const groupFor = (row: RecordRow, key: string) => {
    let group = groups.get(key)
    if (!group) {
      group = { manager: row.manager.trim().replace(/\s+/g, ' '), included: [], held: [], questions: [] }
      groups.set(key, group)
    }
    return group
  }

  for (const row of [...rows].sort(byRow)) {
    const key = reliableManager(row)
    if (!key) continue
    const group = groupFor(row, key)
    if (row.outcome === 'included') group.included.push(row)
    else if (row.outcome === 'held') group.held.push(row)
  }
  // Judge each question on every row first; a question names one manager across all its versions.
  for (const question of questions(rows)) {
    const first = question.rows[0]
    groupFor(first, reliableManager(first)).questions.push(question)
  }

  return [...groups.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([, group]) => group)
}

/** Render the same draft for the inbox, clipboard, and Settings preview. */
export function renderDraft(group: DraftRows, date: string, template: Template): ManagerDraft {
  const { manager, included, questions: asks } = group
  if (!included.length && !asks.length) return { ...group, subject: '', body: '', html: '' }
  const parsed = parseIso(date)
  const total = included.length
  const parts = sections(included)
  const counts = [total && plural(total, 'application'), asks.length && plural(asks.length, 'question')]
  const variables: Record<Variable, string> = {
    '{Manager}': manager,
    '{Applications}': counts.filter(Boolean).join(' · '),
    '{Date}': parsed ? formatLabel(parsed) : date,
  }
  const wording = {
    subject: fillVariables(template.subject, variables),
    greeting: fillVariables(template.greeting, variables),
    introduction: fillVariables(template.introduction, variables),
    signoff: fillVariables(template.signoff, variables),
  }
  return {
    ...group,
    // The email's order: section, then group, then age.
    included: parts.flatMap(s => s.groups.flatMap(g => [...g.actions.values()].flatMap(a => a.rows))),
    subject: wording.subject,
    body: text(parts, total, asks, wording),
    html: html(parts, total, asks, wording),
  }
}

export function makeDrafts(rows: RecordRow[], date: string, template: Template): ManagerDraft[] {
  return groupDraftRows(rows).map(group => renderDraft(group, date, template))
}
