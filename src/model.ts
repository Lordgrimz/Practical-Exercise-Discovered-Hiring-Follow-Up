export const ACTIVE = [
  'New candidate', 'Send Assessment', 'Assessment Completed',
  'Interview Requested', 'Interview Scheduled', 'Offer Sent',
] as const
export type ActiveStatus = typeof ACTIVE[number]
export type ApplicationField = 'name' | 'email' | 'job' | 'manager'
export type Thresholds = Record<ActiveStatus, number>
export interface Template {
  subject: string
  greeting: string
  introduction: string
  signoff: string
}
export interface Preferences {
  thresholds: Thresholds
  template: Template
}
export interface RecordRow {
  row: number
  name: string
  email: string
  job: string
  manager: string
  status: string
  date: string // status date as supplied or corrected
  statusDateIso?: string // only when accepted by the whole-file date checks
  futureDate?: boolean
  raw: string[]
  age: number | null
  wait?: number
  flag?: 'wait' | 'weekly'
  outcome: 'included' | 'held' | 'below' | 'closed' | 'duplicate' | 'empty' | 'superseded'
  priority?: 'high' | 'medium' | 'low'
  reason: string
  action: string
  section?: 'Follow-up needed' | 'Please verify'
  warnings: string[]
  invalidFields?: ApplicationField[]
  malformed?: boolean
  conflict?: string // stable group ID for related rows
  conflictSize?: number // number of distinct versions, even when a view is filtered
}
export interface Report {
  rows: RecordRow[]
  latest: string | null // ISO date
  notices: string[] // file-level warnings and date formats
  blanks: number
}
/** One question covers either an undated application or every version of a conflict. */
export interface ManagerQuestion {
  rows: RecordRow[]
  prompt: string
  title: string // candidate name and job; never an email or row number
}
export interface ManagerDraft {
  manager: string
  included: RecordRow[]
  held: RecordRow[]
  questions: ManagerQuestion[]
  subject: string
  body: string // plain text; also the copy-progress identity
  html: string // the same email with inline styles, every value escaped
}
