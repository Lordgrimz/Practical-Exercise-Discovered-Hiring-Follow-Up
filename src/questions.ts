import { formatLabel, parseIso } from './dates'
import type { ActiveStatus, ManagerQuestion, RecordRow } from './model'
import { normalizeText, ruleFor } from './rules'

export const DATE_PROMPTS: Record<ActiveStatus, string> = {
  'New candidate': 'When did the application arrive?',
  'Send Assessment': 'When did this move to “Send Assessment”?',
  'Assessment Completed': 'When was the assessment completed?',
  'Interview Requested': 'What date did we request the interview?',
  'Interview Scheduled': 'When was the interview booked?',
  'Offer Sent': 'When did we send the offer?',
}

function knownIdentity(row: RecordRow) {
  return !row.malformed && !row.invalidFields?.length
    && [row.name, row.email, row.job, row.manager].every(value => value.trim() !== '')
}

const title = (row: RecordRow) => `${row.name} · ${row.job}`

function conflictQuestion(rows: RecordRow[]): ManagerQuestion | null {
  const first = rows[0]
  // A filtered subset could hide a disputed owner. Only ask about a complete group.
  if (rows.length < 2 || first.conflictSize !== rows.length) return null
  const versions: string[] = []
  for (const row of rows) {
    if (!knownIdentity(row) || row.conflictSize !== rows.length) return null
    for (const field of ['name', 'email', 'job', 'manager'] as const) {
      if (normalizeText(row[field]) !== normalizeText(first[field])) return null
    }
    const status = ruleFor(row.status)?.status
    const date = row.statusDateIso && parseIso(row.statusDateIso)
    if (!status || !date) return null
    versions.push(`${status} (${formatLabel(date)})`)
  }
  const listed = versions.slice(0, -1).join(', ') + ' and ' + versions[versions.length - 1]
  return { rows, title: title(first), prompt: `${listed}. Which is current, or are these separate applications?` }
}

/** Evaluate every held version together before grouping drafts by manager. */
export function questions(rows: RecordRow[]): ManagerQuestion[] {
  const conflicts = new Map<string, RecordRow[]>()
  const result: ManagerQuestion[] = []
  for (const row of rows) {
    if (row.outcome !== 'held') continue
    if (row.conflict) {
      const group = conflicts.get(row.conflict)
      if (group) group.push(row)
      else conflicts.set(row.conflict, [row])
    } else if (!row.date.trim() && knownIdentity(row)) {
      const status = ruleFor(row.status)?.status
      if (status) result.push({ rows: [row], title: title(row), prompt: DATE_PROMPTS[status] })
    }
  }
  for (const group of conflicts.values()) {
    const question = conflictQuestion(group.sort((a, b) => a.row - b.row))
    if (question) result.push(question)
  }
  return result.sort((a, b) => a.rows[0].row - b.rows[0].row)
}
