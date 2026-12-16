import { describe, expect, it } from 'vitest'
import { makeDrafts } from '../../src/drafts'
import { DEFAULTS } from '../../src/preferences'
import { STATUS_RULES, WEEKLY_ACTION, WEEKLY_REASON } from '../../src/rules'
import { greetingSuffix, subjectSuffix } from '../../src/template'
import type { RecordRow, Template } from '../../src/model'

const template: Template = {
  subject: 'Applications to check' + subjectSuffix,
  greeting: 'Hi' + greetingSuffix,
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

/** Opening tags in order, so a test can prove no value created markup. */
const openingTags = (html: string) => [...html.matchAll(/<([a-z0-9]+)[\s>]/gi)].map(m => m[1])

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
    for (const body of [d.body, d.html]) {
      const names = [15, 42, 2, 8, 9].map(n => body.indexOf('Candidate ' + n))
      expect(names).toEqual([...names].sort((a, b) => a - b))
    }
  })

  it('groups each section by status and action, oldest group first, and states each action once', () => {
    const offer = { status: 'Offer Sent', action: 'Check for a reply.', section: 'Please verify' as const }
    const scheduled = { status: 'Interview Scheduled', action: 'Check the date.', section: 'Please verify' as const }
    const rows = [
      row({ row: 3, age: 9, name: 'Offer A', ...offer }),
      row({ row: 4, age: 30, name: 'Sched Oldest', ...scheduled }),
      row({ row: 5, age: 12, name: 'Offer B', ...offer, status: '  offer   SENT ' }),
      row({ row: 6, age: 8, name: 'Sched B', ...scheduled }),
      row({ row: 7, age: 8, name: 'Offer C', ...offer }),
    ]
    const [d] = makeDrafts(rows, '2026-11-30', template)
    expect(d.included.map(r => r.name)).toEqual(['Sched Oldest', 'Sched B', 'Offer B', 'Offer A', 'Offer C'])
    expect(d.body).toContain([
      'Please verify (5)',
      '',
      'Interview Scheduled',
      'Check the date.',
      '- Sched Oldest · Office Assistant · 30 days in status',
      '- Sched B · Office Assistant · 8 days in status',
      '',
      'offer   SENT',
      'Check for a reply.',
      '- Offer B · Office Assistant · 12 days in status',
      '- Offer A · Office Assistant · 9 days in status',
      '- Offer C · Office Assistant · 8 days in status',
    ].join('\n'))
    expect(d.body.match(/Check for a reply\./g)).toHaveLength(1)
    expect(d.html.match(/<h3 /g)).toHaveLength(2)
    expect(d.html.match(/<li /g)).toHaveLength(5)
    expect(d.html.match(/Check for a reply\./g)).toHaveLength(1)
  })

  it('states one configured wait for a status with both kinds of verification', () => {
    const rows = [
      row({ age: 10, wait: 9, name: 'Past wait', flag: 'wait' }),
      row({ age: 9, wait: 9, name: 'Weekly only', flag: 'weekly', action: WEEKLY_ACTION }),
    ]
    const [draft] = makeDrafts(rows, '2026-11-30', template)
    for (const body of [draft.body, draft.html]) {
      expect(body.match(/Configured wait 9 days/g)).toHaveLength(1)
      expect(body).toContain(WEEKLY_REASON + ' ' + WEEKLY_ACTION)
      expect(body.indexOf('Weekly only')).toBeGreaterThan(body.indexOf(WEEKLY_ACTION))
      expect(body).toContain('10 days in status')
      expect(body).toContain('9 days in status')
    }
    expect(draft.html.match(/<h3 /g)).toHaveLength(1)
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
      'Please review these 2 applications. The export shows no newer status.',
      '',
      'Follow-up needed (1)',
      '',
      'Assessment Completed',
      'Check for prior contact. Call if needed.',
      '- Omar Patel · Office Assistant · 11 days in status',
      '',
      'Please verify (1)',
      '',
      'Interview Scheduled',
      'Check the date. Record the outcome if past.',
      '- Kai Lopez · Office Assistant · 1 day in status',
      '',
      'Thank you.',
    ].join('\n'))
    const tags = [...d.html.matchAll(/<(\w+)[^>]*>([^<]*)/g)].map(([, tag, text]) => tag + ':' + text).filter(t => !t.endsWith(':'))
    expect(tags).toEqual([
      'p:Hi Dana Wu,',
      'p:Please check these applications.',
      'p:Please review these ',
      'strong:2 applications',
      'h2:Follow-up needed (1)',
      'h3:Assessment Completed',
      'p:Check for prior contact. Call if needed.',
      'strong:Omar Patel',
      'h2:Please verify (1)',
      'h3:Interview Scheduled',
      'p:Check the date. Record the outcome if past.',
      'strong:Kai Lopez',
      'p:Thank you.',
    ])
    expect(d.html).toContain('<strong>Omar Patel</strong> · Office Assistant · 11 days in status</li>')
  })

  it('styles the HTML body inline at 16px with no classes or style blocks', () => {
    const [d] = makeDrafts([row({})], '2026-11-30', template)
    expect(d.html.startsWith('<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;')).toBe(true)
    expect(d.html).not.toMatch(/class=|<style|<script|<link/)
    for (const tag of d.html.match(/<(?!\/|br>|strong>)[^>]+>/g)!) expect(tag).toMatch(/ style="[^"]+"/)
  })

  it('uses a singular lead for one application', () => {
    const [d] = makeDrafts([row({})], '2026-11-30', template)
    expect(d.body).toContain('\n\nPlease review this application. The export shows no newer status.\n\n')
  })

  it('keeps line breaks in multi-line wording as paragraphs and breaks', () => {
    const t = { ...template, introduction: 'Line one\r\nline two\n\nSecond para', signoff: 'Thanks,\nAlex' }
    const [d] = makeDrafts([row({})], '2026-11-30', t)
    expect(d.body).toContain('Line one\nline two\n\nSecond para')
    expect(d.html).toContain('>Line one<br>line two</p><p style="margin:0 0 16px;">Second para</p>')
    expect(d.html).toContain('>Thanks,<br>Alex</p></div>')
  })

  it('skips empty sections and blank introduction or sign-off', () => {
    const [d] = makeDrafts([row({ section: 'Please verify' })], '2026-11-30', { ...template, introduction: '  ', signoff: '' })
    expect(d.body).not.toContain('Follow-up needed')
    expect(d.body.startsWith('Hi Dana Wu,\n\nPlease review this application. The export shows no newer status.\n\nPlease verify (1)\n\n')).toBe(true)
    expect(d.body.endsWith('- Candidate ' + d.included[0].row + ' · Office Assistant · 10 days in status')).toBe(true)
    expect(d.html).not.toContain('Follow-up needed')
    expect(d.html.match(/<p /g)).toHaveLength(3)
  })

  it('keeps each status, elapsed time and assigned action in the default draft', () => {
    const rows = STATUS_RULES.map(({ status, section, action, wait }, i) =>
      row({ status, section, action, wait, age: 10 + i }))
    const [draft] = makeDrafts(rows, '2026-11-30', DEFAULTS.template)
    expect(draft.subject).toBe('Follow-up — Dana Wu · 6 applications · November 30, 2026')
    expect(draft.body).toContain('Follow-up needed (3)')
    expect(draft.body).toContain('Please verify (3)')
    for (const r of rows) {
      expect(draft.body).toContain(`${r.status} · Configured wait ${r.wait} days\n${r.action}\n- ${r.name} · ${r.job} · ${r.age} days in status\n`)
      expect(draft.html).toContain(`<strong>${r.name}</strong> · ${r.job} · ${r.age} days in status`)
    }
  })

  it('summarizes a huge section and keeps every row for the attachment', () => {
    const rows = Array<RecordRow>(150_000).fill(row({ name: 'First' }))
    rows[rows.length - 1] = row({ name: 'Last' })
    const [draft] = makeDrafts(rows, '2026-11-30', DEFAULTS.template)
    expect(draft.body).toContain('Please verify (150,000)\n\n- Offer Sent (150,000) · Check for a reply.')
    expect(draft.body).not.toMatch(/First|Last/)
    expect(draft.html.match(/<li /g)).toHaveLength(1)
    expect(draft.included.at(-1)?.name).toBe('Last')
    expect(draft.included).toHaveLength(150_000)
  })

  it('omits addresses, scores, warnings and held rows from copied text', () => {
    const rows = [
      row({ email: 'secret@example.com', raw: ['x', 'secret@example.com', '', '', '', '', '97'], warnings: ['WARNTEXT'] }),
      row({ outcome: 'held', name: 'Held Person', priority: 'medium', reason: 'HELDREASON', section: undefined }),
    ]
    const [d] = makeDrafts(rows, '2026-11-30', template)
    for (const s of ['secret@example.com', '97', 'WARNTEXT', 'Held Person', 'HELDREASON']) {
      expect(d.body + d.subject + d.html).not.toContain(s)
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
    expect(mike.html).toBe('')
  })

  it('keeps known managers with only below-threshold or closed rows as no-draft entries', () => {
    const drafts = makeDrafts([row({ manager: 'Ann Bo', outcome: 'below', section: undefined })], '2026-11-30', template)
    expect(drafts).toEqual([{ manager: 'Ann Bo', included: [], held: [], questions: [], subject: '', body: '', html: '' }])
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
    const t = { ...template, subject: '$& <i>' + subjectSuffix, greeting: '$1' + greetingSuffix }
    const [d] = makeDrafts(rows, '2026-11-30', t)
    expect(d.subject).toBe('$& <i> — A $& <b>Lee</b> · 1 application · November 30, 2026')
    expect(d.body.startsWith('$1 A $& <b>Lee</b>,\n')).toBe(true)
    expect(d.body).toContain("- <script>x</script> · $1 $' $`")
  })

  it('fills variables in any order in every field without substituting inserted values again', () => {
    const [draft] = makeDrafts([row({ manager: 'A & {Date}' })], '2026-11-30', {
      subject: '{Date} / {Applications} / {Manager}',
      greeting: 'To {Manager}',
      introduction: '{Applications} on {Date}\n{{Manager} and {Unknown}',
      signoff: 'For {Manager} · {Applications}',
    })
    expect(draft.subject).toBe('November 30, 2026 / 1 application / A & {Date}')
    expect(draft.body).toMatch(/^To A & \{Date\}\n\n1 application on November 30, 2026\n\{Manager\} and \{Unknown\}/)
    expect(draft.body).toMatch(/For A & \{Date\} · 1 application$/)
    expect(draft.html).toContain('To A &amp; {Date}')
    expect(draft.html).toContain('November 30, 2026<br>{Manager} and {Unknown}')
  })

  it('escapes every CSV and template value in the HTML body', () => {
    const rows = [row({
      manager: 'A & <b>Lee</b>', name: '<img src=x onerror=alert(1)>', job: '"Q" & \'A\'',
      status: '<i>Offer</i>', action: '</p><script>alert(2)</script>', age: 1,
    })]
    const t = { ...template, greeting: '<a href="javascript:x">Hi</a>' + greetingSuffix, introduction: '<style>*{}</style>', signoff: '&amp;' }
    const [d] = makeDrafts(rows, '2026-11-30', t)
    expect(openingTags(d.html)).toEqual(['div', 'p', 'p', 'p', 'h2', 'h3', 'p', 'ul', 'li', 'strong', 'p'])
    expect(d.html).toContain('&lt;a href=&quot;javascript:x&quot;&gt;Hi&lt;/a&gt; A &amp; &lt;b&gt;Lee&lt;/b&gt;,')
    expect(d.html).toContain('<strong>&lt;img src=x onerror=alert(1)&gt;</strong> · &quot;Q&quot; &amp; &#39;A&#39; · 1 day in status')
    expect(d.html).toContain('>&lt;i&gt;Offer&lt;/i&gt;</h3>')
    expect(d.html).toContain('>&lt;/p&gt;&lt;script&gt;alert(2)&lt;/script&gt;</p>')
    expect(d.html).toContain('>&lt;style&gt;*{}&lt;/style&gt;</p>')
    expect(d.html).toContain('>&amp;amp;</p>')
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
