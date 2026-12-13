import type { ActiveStatus, RecordRow, Thresholds } from './model'

export interface StatusRule {
  status: ActiveStatus
  wait: number
  section: NonNullable<RecordRow['section']>
  action: string
}

export const STATUS_RULES: readonly StatusRule[] = [
  { status: 'Assessment Completed', wait: 2, section: 'Follow-up needed', action: 'Check for prior contact. Call if needed.' },
  { status: 'Interview Requested', wait: 2, section: 'Follow-up needed', action: 'Check for a booking. If none, resend the invite or call.' },
  { status: 'New candidate', wait: 2, section: 'Follow-up needed', action: 'Review the application and record the next step.' },
  { status: 'Send Assessment', wait: 7, section: 'Please verify', action: 'Check whether the invite went out. Send only if pending.' },
  { status: 'Interview Scheduled', wait: 7, section: 'Please verify', action: 'Check the interview date. Record the outcome if it has passed.' },
  { status: 'Offer Sent', wait: 7, section: 'Please verify', action: 'Check for a reply and whether follow-up is due.' },
]

export const DEFAULT_THRESHOLDS: Thresholds = Object.fromEntries(
  STATUS_RULES.map((r) => [r.status, r.wait]),
) as Thresholds

export const REJECTED = 'rejected'

const BY_KEY = new Map(STATUS_RULES.map((r) => [normalizeText(r.status), r]))

export function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}

export function ruleFor(status: string): StatusRule | undefined {
  return BY_KEY.get(normalizeText(status))
}

export const WEEKLY_WAIT = 7
export const WEEKLY_REASON = `Weekly review. More than ${WEEKLY_WAIT} days in status and still within the configured wait.`
export const WEEKLY_ACTION = 'Check progress and respect any agreed timing before following up.'

export function days(n: number): string {
  return `${n} ${n === 1 ? 'day' : 'days'}`
}

export function stuckReason(status: string, age: number): string {
  return `${status} recorded ${days(age)} ago. No later status recorded in this CSV.`
}

export function withinReason(status: string, age: number, wait: number): string {
  return `${status} recorded ${days(age)} ago. Within the ${wait}-day waiting period.`
}

export function weeklyReason(status: string, age: number, wait: number): string {
  return `${status} recorded ${days(age)} ago. Flagged for weekly review and still within the ${wait}-day waiting period.`
}

export const BELOW_ACTION = 'No follow-up due yet.'
export const CLOSED_REASON = 'Rejected. Closed applications need no follow-up.'
