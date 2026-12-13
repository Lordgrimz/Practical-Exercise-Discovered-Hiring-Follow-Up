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

export function dueWithoutManager(row: RecordRow) {
  return row.outcome === 'held' && !row.manager && !!row.flag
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
  conflict: 'Resolve the conflicting records',
  malformed: 'Fix the CSV row',
  'future-date': 'Correct the status date',
  'invalid-date': 'Correct the status date',
  'missing-status': 'Add the status',
  'unknown-status': 'Correct the status',
  name: 'Add the candidate name',
  email: 'Add the email',
  job: 'Add the job title',
  'invalid-name': 'Correct the candidate name',
  'invalid-email': 'Correct the email',
  'invalid-job': 'Correct the job title',
  'invalid-manager': 'Correct the hiring manager',
}

const missing = new Set<Issue>(['manager', 'missing-date', 'missing-status', 'name', 'email', 'job'])
const markup = new Set<Issue>(['invalid-name', 'invalid-email', 'invalid-job', 'invalid-manager'])

export function reviewNextStep(issues: Issue[]) {
  if (issues.includes('conflict')) return fixes.conflict
  if (issues.length === 1) return fixes[issues[0]]
  if (issues.length > 1 && issues.every(issue => missing.has(issue))) return 'Add missing details'
  if (issues.some(issue => markup.has(issue))) return 'Correct the marked fields'
  return 'Check the source data'
}
