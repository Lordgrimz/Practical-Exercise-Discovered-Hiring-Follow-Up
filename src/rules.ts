import type { ActiveStatus, RecordRow, Thresholds } from './model'

export interface StatusRule {
  status: ActiveStatus
  wait: number
  section: NonNullable<RecordRow['section']>
  action: string
}

export const STATUS_RULES: readonly StatusRule[] = [
  { status: 'Assessment Completed', wait: 3, section: 'Follow-up needed', action: 'Check whether anyone has made contact. If needed, call to discuss next steps.' },
  { status: 'Interview Requested', wait: 3, section: 'Follow-up needed', action: 'Check for a booking. If none exists, resend the invitation or call.' },
  { status: 'New candidate', wait: 7, section: 'Follow-up needed', action: 'Review the application and record the next step.' },
  { status: 'Send Assessment', wait: 7, section: 'Please verify', action: 'Check whether the invitation went out. Send it only if still pending.' },
  { status: 'Interview Scheduled', wait: 7, section: 'Please verify', action: 'Check the interview date. If it has passed, record the outcome.' },
  { status: 'Offer Sent', wait: 7, section: 'Please verify', action: 'Check whether a response has come in and whether follow-up is due.' },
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

/** Flag only when days in status exceed the configured wait. */
export function isStuck(age: number, wait: number): boolean {
  return age > wait
}

export function days(n: number): string {
  return `${n} ${n === 1 ? 'day' : 'days'}`
}

export function stuckReason(status: string, age: number): string {
  return `${status} recorded ${days(age)} ago. No later status recorded in this CSV.`
}

export function withinReason(status: string, age: number, wait: number): string {
  return `${status} recorded ${days(age)} ago. Within the ${wait}-day waiting period.`
}

export const BELOW_ACTION = 'No follow-up due yet.'
export const CLOSED_REASON = 'Rejected. Closed applications need no follow-up.'
