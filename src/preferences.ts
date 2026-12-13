import { ACTIVE, type Preferences, type Template, type Thresholds } from './model'
import { DEFAULT_THRESHOLDS } from './rules'
import { escapeVariables, greetingSuffix, missingSubjectVariables, subjectSuffix } from './template'

const KEY = 'discovered-follow-up:preferences:v1'
const VERSION = 2
const TEMPLATE_FIELDS = ['subject', 'greeting', 'introduction', 'signoff'] as const
const SINGLE_LINE = new Set<string>(['subject', 'greeting'])
const LABELS: Record<keyof Template, string> = {
  subject: 'Subject', greeting: 'Greeting', introduction: 'Introduction', signoff: 'Sign-off',
}

const NOT_PERSISTED = 'Browser storage is unavailable here, so changes may not persist after closing this page.'
const INVALID_SAVED = 'Saved preferences could not be read, so the built-in defaults are in use.'

export const DEFAULTS: Preferences = Object.freeze({
  thresholds: Object.freeze({ ...DEFAULT_THRESHOLDS }),
  template: Object.freeze({
    subject: 'Follow-up' + subjectSuffix,
    greeting: 'Hi' + greetingSuffix,
    introduction: '',
    signoff: 'Thanks.',
  }),
}) as Preferences

const previousTemplate: Template = {
  subject: 'Applications to check',
  greeting: 'Hi',
  introduction: 'These applications have passed their waiting periods. Please check each one and take the suggested next step.',
  signoff: 'Thank you.',
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

const sameKeys = (obj: Record<string, unknown>, keys: readonly string[]) => {
  const own = Object.keys(obj)
  return own.length === keys.length && keys.every(k => Object.hasOwn(obj, k))
}

/** Returns an error message, or '' when value is exactly a valid Preferences. */
export function validatePreferences(value: unknown): string {
  const error = validateFields(value)
  if (error) return error
  const missing = missingSubjectVariables((value as Preferences).template.subject)
  return missing.length ? `Add ${missing.join(', ')} to the subject.` : ''
}

function validateFields(value: unknown): string {
  if (!isRecord(value) || !sameKeys(value, ['thresholds', 'template'])) {
    return 'Preferences must contain exactly the waiting periods and the template.'
  }
  const { thresholds, template } = value
  if (!isRecord(thresholds) || !sameKeys(thresholds, ACTIVE)) {
    return `Waiting periods must list exactly these statuses: ${ACTIVE.join(', ')}.`
  }
  for (const status of ACTIVE) {
    const days = thresholds[status]
    if (typeof days !== 'number' || !Number.isSafeInteger(days) || days < 0) {
      return `${status} wait must be a whole number of days, 0 or more.`
    }
  }
  if (!isRecord(template) || !sameKeys(template, TEMPLATE_FIELDS)) {
    return 'The template must have exactly a subject, greeting, introduction and sign-off.'
  }
  for (const field of TEMPLATE_FIELDS) {
    const text = template[field]
    if (typeof text !== 'string') return `${LABELS[field]} must be text.`
    if (SINGLE_LINE.has(field)) {
      if (!text.trim()) return `${LABELS[field]} cannot be blank.`
      if (/[\r\n]/.test(text)) return `${LABELS[field]} must fit on one line.`
    }
  }
  return ''
}

/** Copy only the allowlisted fields, so no run data can reach storage. */
function pick(p: Preferences): Preferences {
  const thresholds = {} as Thresholds
  for (const status of ACTIVE) thresholds[status] = p.thresholds[status]
  const template = {} as Template
  for (const field of TEMPLATE_FIELDS) template[field] = p.template[field]
  return { thresholds, template }
}

function storage(): Storage | null {
  try {
    const s = globalThis.localStorage
    return s && typeof s.getItem === 'function' ? s : null
  } catch {
    return null
  }
}

export function loadPreferences(): { preferences: Preferences; warning: string } {
  const s = storage()
  if (!s) return { preferences: pick(DEFAULTS), warning: NOT_PERSISTED }
  let raw: string | null
  try {
    raw = s.getItem(KEY)
  } catch {
    return { preferences: pick(DEFAULTS), warning: NOT_PERSISTED }
  }
  if (raw === null) return { preferences: pick(DEFAULTS), warning: '' }
  try {
    const saved: unknown = JSON.parse(raw)
    if (isRecord(saved)) {
      const { version, ...rest } = saved
      if (version === VERSION && !validatePreferences(rest)) {
        return { preferences: pick(rest as unknown as Preferences), warning: '' }
      }
      if (version === 1 && !validateFields(rest)) {
        const preferences = pick(rest as unknown as Preferences)
        const template = preferences.template
        if (TEMPLATE_FIELDS.every(field => template[field] === previousTemplate[field])) {
          preferences.template = { ...DEFAULTS.template }
        } else {
          for (const field of TEMPLATE_FIELDS) template[field] = escapeVariables(template[field])
          template.subject += subjectSuffix
          template.greeting += greetingSuffix
        }
        return { preferences, warning: '' }
      }
    }
  } catch {
    // fall through to defaults
  }
  return { preferences: pick(DEFAULTS), warning: INVALID_SAVED }
}

/** Saves valid preferences. Returns a validation error, a storage warning, or ''. */
export function savePreferences(p: Preferences): string {
  const error = validatePreferences(isRecord(p) ? { thresholds: p.thresholds, template: p.template } : p)
  if (error) return error
  const s = storage()
  if (!s) return NOT_PERSISTED
  try {
    s.setItem(KEY, JSON.stringify({ version: VERSION, ...pick(p) }))
    return ''
  } catch {
    return NOT_PERSISTED
  }
}

/** Removes only this app's key. Returns a storage warning or ''. */
export function resetPreferences(): string {
  const s = storage()
  if (!s) return NOT_PERSISTED
  try {
    s.removeItem(KEY)
    return ''
  } catch {
    return NOT_PERSISTED
  }
}
