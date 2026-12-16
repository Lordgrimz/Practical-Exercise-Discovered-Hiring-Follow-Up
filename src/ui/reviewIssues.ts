import type { RecordRow } from '../model'
import { normalizeText, REJECTED, ruleFor } from '../rules'

export const ISSUES = {
  manager: 'No hiring manager',
  'missing-date': 'Missing status date',
  conflict: 'Conflicting records',
  malformed: 'Malformed CSV row',
  'future-date': 'Future status date',
  'invalid-date': 'Invalid status date',
  'missing-status': 'Missing status',
  'unknown-status': 'Unknown status',
  name: 'Missing candidate name',
  email: 'Missing email',
  job: 'Missing job title',
  'invalid-name': 'Invalid candidate name',
  'invalid-email': 'Invalid email',
  'invalid-job': 'Invalid job title',
  'invalid-manager': 'Invalid hiring manager',
} as const

export type Issue = keyof typeof ISSUES

export function reviewIssues(row: RecordRow): Issue[] {
  if (row.outcome !== 'held') return []
  if (row.malformed) return ['malformed']
  const issues: Issue[] = []
  if (!row.manager) issues.push('manager')
  if (row.conflict) issues.push('conflict')
  if (!row.date.trim()) issues.push('missing-date')
  else if (row.futureDate) issues.push('future-date')
  else if (row.age === null) issues.push('invalid-date')
  if (!row.status) issues.push('missing-status')
  else if (normalizeText(row.status) !== REJECTED && !ruleFor(row.status)) issues.push('unknown-status')
  if (!row.name) issues.push('name')
  if (!row.email) issues.push('email')
  if (!row.job) issues.push('job')
  for (const field of row.invalidFields ?? []) issues.push(`invalid-${field}`)
  return issues
}

export function compareReviewOrder(a: RecordRow, b: RecordRow) {
  const rank = (row: RecordRow) => row.flag ? 0 : row.wait === undefined ? 1 : 2
  return rank(a) - rank(b)
}

export function reviewIssueSummary(row: RecordRow, issues: Issue[]) {
  return issues.map(issue => {
    if (issue !== 'manager') return ISSUES[issue]
    if (row.flag === 'wait') return 'No hiring manager · Follow-up due'
    if (row.flag === 'weekly') return 'No hiring manager · Weekly review'
    if (row.wait !== undefined) return 'No hiring manager · Still waiting'
    return ISSUES.manager
  }).join(' · ')
}

const fixes: Record<Issue, string> = {
  manager: 'Assign a hiring manager',
  'missing-date': 'Add the status date',
  conflict: 'Compare the versions and confirm which is current',
  malformed: 'Check the columns against the CSV header',
  'future-date': 'Correct the status date',
  'invalid-date': 'Correct the status date',
  'missing-status': 'Add the status',
  'unknown-status': 'Confirm the hiring stage with the team',
  name: 'Add the candidate name',
  email: 'Add the email',
  job: 'Add the job title',
  'invalid-name': 'Correct the candidate name',
  'invalid-email': 'Correct the email',
  'invalid-job': 'Correct the job title',
  'invalid-manager': 'Correct the hiring manager',
}

export function reviewNextStep(issues: Issue[]) {
  if (issues.includes('conflict')) return fixes.conflict
  if (issues.length > 1 && issues.some(issue => issue.startsWith('invalid-') && !isDateIssue(issue))) {
    return 'Correct the marked fields'
  }
  return issues.map(issue => fixes[issue]).join('. ')
}

export function isDateIssue(issue: Issue) {
  return issue === 'missing-date' || issue === 'invalid-date' || issue === 'future-date'
}

export function otherIssue(issue: Issue) {
  return issue !== 'manager' && issue !== 'conflict' && !isDateIssue(issue)
}

export function otherCheck(issue: Issue) {
  switch (issue) {
    case 'malformed': return 'Check the number of columns, quotes and commas against the CSV header.'
    case 'missing-status': case 'unknown-status': return 'Confirm the exact hiring stage with the hiring team.'
    case 'email': return 'Confirm the email that identifies this application.'
    case 'job': return 'Confirm which job this application belongs to.'
    case 'name': return 'Confirm the candidate’s full name.'
    default: return 'Ask for plain text without HTML tags in this field.'
  }
}
