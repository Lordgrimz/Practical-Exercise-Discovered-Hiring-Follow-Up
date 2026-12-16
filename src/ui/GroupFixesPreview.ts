import type { RecordRow, Thresholds } from '../model'
import { dayNumber, parseIso } from '../dates'
import { normalizeText, REJECTED, ruleFor, WEEKLY_WAIT } from '../rules'
import { days } from './format'
import { isDateIssue, ISSUES, reviewIssues } from './reviewIssues'

type Fix = 'manager' | 'dates' | 'conflict'
type Preview = { question?: boolean; outcome: 'included' | 'held' | 'below' | 'closed'; label: string }

export function predict(row: RecordRow, fix: Fix, thresholds: Thresholds, age = row.age): Preview {
  if (normalizeText(row.status) === REJECTED) return { outcome: 'closed', label: 'Closed · Rejected' }
  const remaining = reviewIssues(row).filter(issue => fix === 'dates' ? !isDateIssue(issue) : issue !== fix)
  if (fix === 'manager' && remaining.length === 1 && remaining[0] === 'missing-date' && ruleFor(row.status)) {
    return { outcome: 'held', label: 'Question in draft', question: true }
  }
  if (remaining.length) return { outcome: 'held', label: 'Excluded · ' + remaining.map(issue => ISSUES[issue]).join(' · ') }
  const rule = ruleFor(row.status)
  if (!rule || age === null) return { outcome: 'held', label: 'Excluded' }
  const wait = thresholds[rule.status]
  if (fix === 'manager' && (age > wait || age > WEEKLY_WAIT)) {
    return { outcome: 'included', label: age > wait ? 'Follow-up due · add to draft on assignment' : 'Weekly review · add to draft on assignment' }
  }
  const draft = row.manager ? row.manager + '’s draft' : 'draft'
  if (age > wait) return { outcome: 'included', label: 'In ' + draft + ' · ' + days(age) }
  if (age > WEEKLY_WAIT) return { outcome: 'included', label: 'In ' + draft + ' · Weekly review' }
  return { outcome: 'below', label: 'Waiting · review in ' + days(Math.min(wait, WEEKLY_WAIT) + 1 - age) }
}

export function verifiedAge(value: string, reporting: string) {
  const start = parseIso(value)
  const end = parseIso(reporting)
  return start && end && value <= reporting ? dayNumber(end) - dayNumber(start) : null
}
