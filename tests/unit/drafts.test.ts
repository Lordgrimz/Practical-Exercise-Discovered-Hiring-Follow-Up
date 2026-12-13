import { describe, expect, it } from 'vitest'
import { makeDrafts } from '../../src/drafts'
import { DEFAULTS } from '../../src/preferences'
import { STATUS_RULES } from '../../src/rules'
import type { RecordRow, Template } from '../../src/model'

const template: Template = {
  subject: 'Applications to check',
  greeting: 'Hi',
  introduction: 'Please check these applications.',
  signoff: 'Thank you.',
}

let nextRow = 2
function row(over: Partial<RecordRow>): RecordRow {
  const r = over.row ?? nextRow++
  return {
    row: r,
    name: 'Candidate ' + r,
    email: `c${r}@example.com`,
    job: 'Office Assistant',
    manager: 'Dana Wu',
    status: 'Offer Sent',
    date: '2026-11-01',
    raw: [],
    age: 10,
    outcome: 'included',
    reason: 'Offer Sent recorded 10 days ago. No later status recorded in this CSV.',
    action: 'Check for a reply.',
    section: 'Please verify',
    warnings: [],
    ...over,
  }
}

describe('makeDrafts', () => {
  it('groups included rows by normalized manager and keeps the first-seen spelling', () => {
    const rows = [
      row({ row: 3, manager: 'Dana Wu' }),
      row({ row: 4, manager: '  dana   WU ' }),
      row({ row: 5, manager: 'Mike Torres' }),
    ]
    const drafts = makeDrafts(rows, '2026-11-30', template)
    expect(drafts.map(d => d.manager)).toEqual(['Dana Wu', 'Mike Torres'])
    expect(drafts[0].included.map(r => r.row)).toEqual([3, 4])
    expect(drafts[1].included.map(r => r.row)).toEqual([5])
  })

  it('sorts managers by name regardless of input order', () => {
    const rows = [row({ manager: 'Zoe Ng' }), row({ manager: 'adam Li' }), row({ manager: 'Mike Torres' })]
    expect(makeDrafts(rows, '2026-11-30', template).map(d => d.manager)).toEqual(['adam Li', 'Mike Torres', 'Zoe Ng'])
  })

  it('builds the exact subject suffix with singular and plural counts', () => {
    const one = makeDrafts([row({ manager: 'Dana Wu' })], '2026-11-30', template)
    expect(one[0].subject).toBe('Applications to check — Dana Wu · 1 application · November 30, 2026')
    const two = makeDrafts([row({}), row({})], '2026-03-09', template)
    expect(two[0].subject).toBe('Applications to check — Dana Wu · 2 applications · March 9, 2026')
  })

  it('orders Follow-up needed before Please verify, by decreasing age then ascending row', () => {
    const rows = [
      row({ row: 9, age: 5, section: 'Please verify' }),
      row({ row: 2, age: 20, section: 'Please verify' }),
      row({ row: 15, age: 11, section: 'Follow-up needed' }),
      row({ row: 8, age: 5, section: 'Please verify' }),
      row({ row: 42, age: 4, section: 'Follow-up needed' }),
    ]
    const [d] = makeDrafts(rows, '2026-11-30', template)
    expect(d.included.map(r => r.row)).toEqual([15, 42, 2, 8, 9])
    expect(d.body.indexOf('Follow-up needed')).toBeLessThan(d.body.indexOf('Please verify'))
    const names = [15, 42, 2, 8, 9].map(n => d.body.indexOf('Candidate ' + n))
    expect(names).toEqual([...names].sort((a, b) => a - b))
  })

  it('renders the body: greeting, introduction, sections, entries and sign-off', () => {
    const rows = [
      row({
        row: 15, name: 'Omar Patel', job: 'Office Assistant', status: 'Assessment Completed', age: 11,
        section: 'Follow-up needed',
        reason: 'Assessment Completed recorded 11 days ago. No later status recorded in this CSV.',
        action: 'Check for prior contact. Call if needed.',
      }),
      row({
        row: 2, name: 'Kai Lopez', status: 'Interview Scheduled', age: 1, section: 'Please verify',
        reason: 'Interview Scheduled recorded 1 day ago. No later status recorded in this CSV.',
        action: 'Check the date. Record the outcome if past.',
      }),
    ]
    const [d] = makeDrafts(rows, '2026-11-30', template)
    expect(d.body).toBe([
      'Hi Dana Wu,',
      '',
      'Please check these applications.',
      '',
      'These applications passed their waiting periods. The CSV shows no later status.',
      '',
      'Follow-up needed (1)',
      '',
      'Omar Patel · Office Assistant',
      'Assessment Completed · 11 days. Check for prior contact. Call if needed.',
      '',
      'Please verify (1)',
      '',
      'Kai Lopez · Office Assistant',
      'Interview Scheduled · 1 day. Check the date. Record the outcome if past.',
      '',
      'Thank you.',
    ].join('\n'))
  })

  it('skips empty sections and blank introduction or sign-off', () => {
    const [d] = makeDrafts([row({ section: 'Please verify' })], '2026-11-30', { ...template, introduction: '  ', signoff: '' })
    expect(d.body).not.toContain('Follow-up needed')
    expect(d.body.startsWith('Hi Dana Wu,\n\nThese applications passed their waiting periods. The CSV shows no later status.\n\nPlease verify (1)\n\n')).toBe(true)
    expect(d.body.endsWith('Check for a reply.')).toBe(true)
  })

  it('keeps each status, elapsed time and assigned action in the default draft', () => {
    const rows = STATUS_RULES.map(({ status, section, action }, i) =>
      row({ status, section, action, age: 10 + i }))
    const [draft] = makeDrafts(rows, '2026-11-30', DEFAULTS.template)
    expect(draft.subject).toBe('Follow-up — Dana Wu · 6 applications · November 30, 2026')
    expect(draft.body).toContain('Follow-up needed (3)')
    expect(draft.body).toContain('Please verify (3)')
    for (const r of rows) {
      expect(draft.body).toContain(`${r.name} · ${r.job}\n${r.status} · ${r.age} days. ${r.action}\n`)
    }
  })

  it('renders a single section larger than the function argument limit', () => {
    const rows = Array<RecordRow>(150_000).fill(row({ name: 'First' }))
    rows[rows.length - 1] = row({ name: 'Last' })
    const [draft] = makeDrafts(rows, '2026-11-30', DEFAULTS.template)
    expect(draft.body).toContain('Please verify (150000)\n\nFirst · Office Assistant')
    expect(draft.body).toContain('Last · Office Assistant')
  })

  it('omits addresses, scores, warnings and held rows from copied text', () => {
    const rows = [
      row({ email: 'secret@example.com', raw: ['x', 'secret@example.com', '', '', '', '', '97'], warnings: ['WARNTEXT'] }),
      row({ outcome: 'held', name: 'Held Person', priority: 'medium', reason: 'HELDREASON', section: undefined }),
    ]
    const [d] = makeDrafts(rows, '2026-11-30', template)
    for (const s of ['secret@example.com', '97', 'WARNTEXT', 'Held Person', 'HELDREASON']) {
      expect(d.body + d.subject).not.toContain(s)
    }
    expect(d.held.map(r => r.name)).toEqual(['Held Person'])
  })

  it('creates a no-draft entry for a known manager with only held rows', () => {
    const rows = [
      row({ manager: 'Dana Wu' }),
      row({ row: 20, manager: 'Mike Torres', outcome: 'held', section: undefined }),
      row({ row: 21, manager: 'mike torres', outcome: 'held', section: undefined }),
    ]
    const drafts = makeDrafts(rows, '2026-11-30', template)
    const mike = drafts.find(d => d.manager === 'Mike Torres')!
    expect(mike.included).toEqual([])
    expect(mike.held.map(r => r.row)).toEqual([20, 21])
    expect(mike.subject).toBe('')
    expect(mike.body).toBe('')
  })

  it('keeps known managers with only below-threshold or closed rows as no-draft entries', () => {
    const drafts = makeDrafts([row({ manager: 'Ann Bo', outcome: 'below', section: undefined })], '2026-11-30', template)
    expect(drafts).toEqual([{ manager: 'Ann Bo', included: [], held: [], subject: '', body: '' }])
  })

  it('never creates an ownerless manager or counts malformed or empty rows', () => {
    const rows = [
      row({ manager: '   ' }),
      row({ manager: '', outcome: 'held', section: undefined }),
      row({ manager: 'Shifted Value', malformed: true, outcome: 'held', reason: 'held · malformed: expected 7 fields, found 8.', section: undefined }),
      row({ manager: 'Ghost', outcome: 'empty', section: undefined }),
    ]
    expect(makeDrafts(rows, '2026-11-30', template)).toEqual([])
  })

  it('treats CSV and template values literally, including $& and HTML', () => {
    const rows = [row({ manager: 'A $& <b>Lee</b>', name: '<script>x</script>', job: "$1 $' $`", age: 1 })]
    const t = { ...template, subject: '$& <i>', greeting: '$1' }
    const [d] = makeDrafts(rows, '2026-11-30', t)
    expect(d.subject).toBe('$& <i> — A $& <b>Lee</b> · 1 application · November 30, 2026')
    expect(d.body.startsWith('$1 A $& <b>Lee</b>,\n')).toBe(true)
    expect(d.body).toContain("<script>x</script> · $1 $' $`")
  })

  it('does not mutate its inputs and is deterministic', () => {
    const rows = [row({ row: 30, age: 1 }), row({ row: 31, age: 9 }), row({ manager: 'Mike Torres', outcome: 'held', section: undefined })]
    const snapshot = JSON.stringify(rows)
    const a = makeDrafts(rows, '2026-11-30', template)
    const b = makeDrafts([...rows].reverse(), '2026-11-30', template)
    expect(JSON.stringify(rows)).toBe(snapshot)
    expect(b).toEqual(a)
  })
})
