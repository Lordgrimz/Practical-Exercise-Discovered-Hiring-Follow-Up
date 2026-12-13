import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULTS, loadPreferences, resetPreferences, savePreferences, validatePreferences,
} from '../../src/preferences'
import { DEFAULT_THRESHOLDS } from '../../src/rules'
import { ACTIVE, type Preferences } from '../../src/model'

const KEY = 'discovered-follow-up:preferences:v1'

class MemoryStorage {
  data = new Map<string, string>()
  failGet = false
  failSet = false
  failRemove = false
  getItem(k: string) { if (this.failGet) throw new Error('denied'); return this.data.get(k) ?? null }
  setItem(k: string, v: string) { if (this.failSet) throw new Error('quota'); this.data.set(k, String(v)) }
  removeItem(k: string) { if (this.failRemove) throw new Error('denied'); this.data.delete(k) }
}

let store: MemoryStorage
beforeEach(() => {
  store = new MemoryStorage()
  vi.stubGlobal('localStorage', store)
})
afterEach(() => vi.unstubAllGlobals())

function custom(): Preferences {
  return {
    thresholds: { ...DEFAULT_THRESHOLDS, 'Assessment Completed': 0, 'Offer Sent': 12 },
    template: {
      subject: 'Weekly check — {Manager} · {Applications} · {Date}',
      greeting: 'Hello {Manager},', introduction: 'Line one\nLine two', signoff: '',
    },
  }
}

describe('DEFAULTS', () => {
  it('uses the rules thresholds and a working template', () => {
    expect(DEFAULTS.thresholds).toEqual(DEFAULT_THRESHOLDS)
    expect(DEFAULTS.thresholds).toEqual({
      'Assessment Completed': 2, 'Interview Requested': 2, 'New candidate': 2,
      'Send Assessment': 7, 'Interview Scheduled': 7, 'Offer Sent': 7,
    })
    expect(DEFAULTS.template).toEqual({
      subject: 'Follow-up — {Manager} · {Applications} · {Date}',
      greeting: 'Hi {Manager},', introduction: '', signoff: 'Thanks.',
    })
    expect(validatePreferences(DEFAULTS)).toBe('')
  })
})

it('preserves saved waits from before the defaults changed', () => {
  const previous = {
    ...custom(),
    thresholds: {
      'Assessment Completed': 3, 'Interview Requested': 3, 'New candidate': 7,
      'Send Assessment': 7, 'Interview Scheduled': 7, 'Offer Sent': 12,
    },
  }
  store.setItem(KEY, JSON.stringify({ version: 1, thresholds: previous.thresholds, template: {
    ...previous.template, subject: 'Weekly check', greeting: 'Hello',
  } }))
  expect(loadPreferences().preferences).toEqual(previous)
})

describe('validatePreferences', () => {
  it('accepts zero and safe integers', () => {
    expect(validatePreferences(custom())).toBe('')
  })

  it.each([
    ['negative', -1], ['fraction', 1.5], ['blank', ''], ['string number', '3'], ['NaN', NaN],
    ['unsafe', Number.MAX_SAFE_INTEGER + 1], ['null', null],
  ])('rejects a %s wait', (_label, value) => {
    const p = custom() as any
    p.thresholds['Interview Requested'] = value
    expect(validatePreferences(p)).toMatch(/Interview Requested/)
  })

  it('requires exactly the six active statuses', () => {
    const missing = custom() as any
    delete missing.thresholds['Offer Sent']
    expect(validatePreferences(missing)).not.toBe('')
    const extra = custom() as any
    extra.thresholds.Rejected = 3
    expect(validatePreferences(extra)).not.toBe('')
  })

  it('requires a nonblank single-line subject and greeting', () => {
    for (const field of ['subject', 'greeting'] as const) {
      for (const bad of ['', '   ', 'two\nlines', 'cr\rline']) {
        const p = custom()
        p.template[field] = bad
        expect(validatePreferences(p)).not.toBe('')
      }
    }
  })

  it('requires the four template fields as strings and nothing else', () => {
    const notString = custom() as any
    notString.template.signoff = 5
    expect(validatePreferences(notString)).not.toBe('')
    const extra = custom() as any
    extra.template.footer = 'x'
    expect(validatePreferences(extra)).not.toBe('')
  })

  it.each(['{Manager}', '{Applications}', '{Date}'])('requires an active %s in the subject', variable => {
    const p = custom()
    p.template.subject = p.template.subject.replace(variable, '{' + variable)
    expect(validatePreferences(p)).toBe(`Add ${variable} to the subject.`)
  })

  it.each([null, undefined, 'x', 7, [], { thresholds: DEFAULT_THRESHOLDS }, { ...custom(), extra: 1 }])(
    'rejects malformed value %#', value => {
      expect(validatePreferences(value)).not.toBe('')
    })
})

describe('storage', () => {
  it('updates the previous built-in template only when all fields are unchanged', () => {
    const previous = {
      subject: 'Applications to check',
      greeting: 'Hi',
      introduction: 'These applications have passed their waiting periods. Please check each one and take the suggested next step.',
      signoff: 'Thank you.',
    }
    const { thresholds } = custom()
    store.data.set(KEY, JSON.stringify({ version: 1, thresholds, template: previous }))
    expect(loadPreferences().preferences).toEqual({ thresholds, template: DEFAULTS.template })
    const edited = { ...previous, greeting: 'Hello' }
    store.data.set(KEY, JSON.stringify({ version: 1, thresholds, template: edited }))
    expect(loadPreferences().preferences).toEqual({ thresholds, template: {
      ...edited, subject: 'Applications to check — {Manager} · {Applications} · {Date}', greeting: 'Hello {Manager},',
    } })
  })

  it('keeps old variables and braces literal while migrating the automatic subject and greeting', () => {
    const { thresholds } = custom()
    store.setItem(KEY, JSON.stringify({ version: 1, thresholds, template: {
      subject: '{Date} update', greeting: 'To {Manager} and {{team}}', introduction: '{Applications}', signoff: '',
    } }))
    const { preferences, warning } = loadPreferences()
    expect(warning).toBe('')
    expect(preferences.template).toEqual({
      subject: '{{Date} update — {Manager} · {Applications} · {Date}', greeting: 'To {{Manager} and {{{{team}} {Manager},',
      introduction: '{{Applications}', signoff: '',
    })
    expect(savePreferences(preferences)).toBe('')
    expect(loadPreferences().preferences).toEqual(preferences)
  })

  it('returns defaults without warning when nothing is saved', () => {
    expect(loadPreferences()).toEqual({ preferences: DEFAULTS, warning: '' })
  })

  it('saves only the allowlisted fields under one versioned key and restores them', () => {
    const clean = custom()
    expect(savePreferences(clean)).toBe('')
    expect([...store.data.keys()]).toEqual([KEY])
    const saved = JSON.parse(store.data.get(KEY)!)
    expect(saved.version).toBe(2)
    expect(Object.keys(saved).sort()).toEqual(['template', 'thresholds', 'version'])
    expect(Object.keys(saved.thresholds).sort()).toEqual([...ACTIVE].sort())
    expect(Object.keys(saved.template).sort()).toEqual(['greeting', 'introduction', 'signoff', 'subject'])
    expect(loadPreferences()).toEqual({ preferences: clean, warning: '' })
  })

  it('does not save invalid preferences and returns the error', () => {
    const p = custom()
    p.template.subject = ''
    expect(savePreferences(p)).not.toBe('')
    expect(store.data.size).toBe(0)
  })

  it('does not persist extra properties passed at runtime', () => {
    const p = { ...custom(), rows: ['Omar Patel'] } as unknown as Preferences
    savePreferences(p)
    expect(store.data.get(KEY) ?? '').not.toContain('Omar')
  })

  it.each([
    'not json', '{}', 'null', JSON.stringify({ version: 3, ...custom() }),
    JSON.stringify({ version: 1, ...custom(), extra: true }),
    JSON.stringify({ version: 1, thresholds: { ...DEFAULT_THRESHOLDS, 'Offer Sent': -2 }, template: DEFAULTS.template }),
  ])('falls back to defaults with a warning for corrupt saved data %#', raw => {
    store.data.set(KEY, raw)
    const { preferences, warning } = loadPreferences()
    expect(preferences).toEqual(DEFAULTS)
    expect(warning).not.toBe('')
  })

  it('stays usable when storage reads, writes or removals fail', () => {
    store.failGet = true
    const loaded = loadPreferences()
    expect(loaded.preferences).toEqual(DEFAULTS)
    expect(loaded.warning).toMatch(/may not persist/)
    store.failSet = true
    expect(savePreferences(custom())).toMatch(/may not persist/)
    store.failRemove = true
    expect(resetPreferences()).toMatch(/may not persist/)
  })

  it('stays usable when localStorage itself is unavailable', () => {
    vi.stubGlobal('localStorage', undefined)
    expect(loadPreferences().warning).toMatch(/may not persist/)
    expect(savePreferences(custom())).toMatch(/may not persist/)
    expect(resetPreferences()).toMatch(/may not persist/)
  })

  it('stays usable when reading the localStorage property throws', () => {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError') } })
    expect(loadPreferences()).toEqual({ preferences: DEFAULTS, warning: expect.stringMatching(/may not persist/) })
    expect(savePreferences(custom())).toMatch(/may not persist/)
    expect(resetPreferences()).toMatch(/may not persist/)
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: store })
  })

  it('reset removes only this key', () => {
    store.data.set('sentinel', 'keep')
    savePreferences(custom())
    expect(resetPreferences()).toBe('')
    expect([...store.data.entries()]).toEqual([['sentinel', 'keep']])
    expect(loadPreferences().preferences).toEqual(DEFAULTS)
  })

  it('returns copies so callers cannot mutate DEFAULTS', () => {
    const { preferences } = loadPreferences()
    preferences.thresholds['Offer Sent'] = 99
    preferences.template.subject = 'changed'
    expect(DEFAULTS.thresholds['Offer Sent']).toBe(DEFAULT_THRESHOLDS['Offer Sent'])
    expect(loadPreferences().preferences.template.subject).not.toBe('changed')
  })
})
