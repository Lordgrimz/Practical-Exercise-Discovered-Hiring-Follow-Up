import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { correctedReport, type Correction } from '../../src/corrections'
import { groupDraftRows, makeDrafts } from '../../src/drafts'
import { parseCsv } from '../../src/import'
import type { ManagerDraft, RecordRow, Template } from '../../src/model'
import { DEFAULTS } from '../../src/preferences'
import { questions } from '../../src/questions'
import { DEFAULT_THRESHOLDS } from '../../src/rules'

const date = '2026-11-30'
const sample = parseCsv(readFileSync(new URL('../../sample.csv', import.meta.url)))
const header = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date'
const inline = (...records: string[]) => parseCsv(new TextEncoder().encode([header, ...records].join('\n')))
const report = (changes: Correction[] = [], parsed = sample) => correctedReport(parsed, date, DEFAULT_THRESHOLDS, changes).rows
const drafts = (rows: RecordRow[], template: Template = DEFAULTS.template) => makeDrafts(rows, date, template)
const asked = (rows: RecordRow[]) => questions(rows).map(q => [q.title, q.prompt, q.rows.map(r => r.row)])
const summary = (list: ManagerDraft[]) => list.filter(d => d.included.length || d.questions.length)
  .map(d => [d.manager, d.included.length, d.questions.length])
const total = (list: ManagerDraft[]) => [
  list.reduce((n, d) => n + d.included.length, 0),
  list.reduce((n, d) => n + d.questions.length, 0),
]
const electricians = [8, 10, 18, 21, 22, 28, 32, 35, 40, 45]

describe('manager questions on the supplied sample', () => {
  it('asks Dana 2 and Mike 4 questions across 8 rows beside the 16 follow-ups', () => {
    const rows = report()
    const list = drafts(rows)
    expect(summary(list)).toEqual([['Dana Wu', 12, 2], ['Mike Torres', 4, 4]])
    expect(total(list)).toEqual([16, 6])
    expect(list.flatMap(d => d.questions.flatMap(q => q.rows.map(r => r.row))).sort((a, b) => a - b))
      .toEqual([3, 4, 6, 20, 24, 25, 46, 48])
    expect(asked(rows)).toEqual([
      ['Lena Lee · HVAC Technician', 'What date did we request the interview?', [3]],
      ['Carla Nguyen · HVAC Technician', 'When was the interview booked?', [4]],
      ['Rosa Lopez · Plumber', 'Interview Scheduled (November 17, 2026) and New candidate (November 28, 2026). Which is current, or are these separate applications?', [6, 48]],
      ['Pia Lee · Customer Service Rep', 'What date did we request the interview?', [20]],
      ['Tara Reyes · HVAC Technician', 'New candidate (November 30, 2026) and Offer Sent (November 24, 2026). Which is current, or are these separate applications?', [24, 25]],
      ['Quinn Santos · Office Assistant', 'When did this move to “Send Assessment”?', [46]],
    ])
  })

  it('keeps every row’s classification and the held lists unchanged', () => {
    const rows = report()
    const before = JSON.stringify(rows)
    const groups = groupDraftRows(rows)
    expect(JSON.stringify(rows)).toBe(before)
    const dana = groups.find(g => g.manager === 'Dana Wu')!
    expect(dana.held.map(r => r.row)).toEqual(dana.questions.flatMap(q => q.rows.map(r => r.row)))
    expect(groups.find(g => g.manager === 'Mike Torres')!.held.map(r => r.row)).toEqual([3, 4, 6, 24, 25, 48])
  })

  it('asks about row 45 only after its manager is assigned: 21 follow-ups and 7 questions', () => {
    const rows = report([{ kind: 'manager', rows: electricians, manager: 'Casey Chen' }])
    const list = drafts(rows)
    expect(total(list)).toEqual([21, 7])
    expect(summary(list)).toEqual([['Casey Chen', 5, 1], ['Dana Wu', 12, 2], ['Mike Torres', 4, 4]])
    expect(list.find(d => d.manager === 'Casey Chen')!.questions)
      .toMatchObject([{ title: 'Eli Kim · Electrician', prompt: 'When did we send the offer?' }])
  })

  it('has no questions left after every reply: 24 follow-ups and 0 questions', () => {
    const rows = report([
      { kind: 'manager', rows: electricians, manager: 'Casey Chen' },
      { kind: 'dates', dates: { 3: '2026-11-27', 4: '2026-11-28', 20: '2026-11-27', 45: '2026-11-19', 46: '2026-11-29' } },
      { kind: 'conflict', rows: [6, 48], keep: 48 },
      { kind: 'conflict', rows: [24, 25], keep: 25 },
    ])
    const list = drafts(rows)
    expect(total(list)).toEqual([24, 0])
    expect(list.every(d => !d.subject.includes('question') && !d.body.includes('Please confirm'))).toBe(true)
  })
})

describe('question safety', () => {
  const one = (...records: string[]) => asked(report([], inline(...records)))

  it('asks a stage-specific date question for each active status', () => {
    const statuses = ['New candidate', 'Send Assessment', 'Assessment Completed', 'Interview Requested', 'Interview Scheduled', 'Offer Sent']
    expect(one(...statuses.map((s, i) => `C${i},c${i}@example.com,Tech,Dana,${s},`)).map(q => q[1])).toEqual([
      'When did the application arrive?',
      'When did this move to “Send Assessment”?',
      'When was the assessment completed?',
      'What date did we request the interview?',
      'When was the interview booked?',
      'When did we send the offer?',
    ])
  })

  it('skips rows with any other issue: invalid, future or unknown dates, rejected or unknown statuses, blank fields, markup, malformed', () => {
    expect(one(
      'A,a@example.com,Tech,Dana,Offer Sent,2026-02-30',
      'B,b@example.com,Tech,Dana,Offer Sent,2026-12-02',
      'C,c@example.com,Tech,Dana,Offer Sent,soon',
      'D,d@example.com,Tech,Dana,Rejected,',
      'E,e@example.com,Tech,Dana,Pending,',
      'F,f@example.com,Tech,Dana,,',
      ',g@example.com,Tech,Dana,Offer Sent,',
      'H,,Tech,Dana,Offer Sent,',
      'I,i@example.com,,Dana,Offer Sent,',
      'J,j@example.com,Tech,,Offer Sent,',
      '<b>K</b>,k@example.com,Tech,Dana,Offer Sent,',
      'L,l@example.com,Tech,<i>Dana</i>,Offer Sent,',
      'M,m@example.com,Tech,Dana,Offer Sent,,extra',
      'N,n@example.com,Tech,Dana,Offer Sent',
    )).toEqual([])
  })

  it('asks one neutral question for three versions and never picks a winner', () => {
    const [q] = one(
      'Ann,ann@example.com,Tech,Dana,Offer Sent,2026-11-20',
      'Ann,ann@example.com,Tech,Dana,New candidate,11/10/2026',
      'Ann,ann@example.com,Tech,Dana,Interview Scheduled,12 Nov 2026',
      'Ann,ann@example.com,Tech,Dana,Offer Sent,2026-11-20',
    )
    expect(q).toEqual(['Ann · Tech',
      'Offer Sent (November 20, 2026), New candidate (November 10, 2026) and Interview Scheduled (November 12, 2026). Which is current, or are these separate applications?',
      [2, 3, 4]])
  })

  it('skips conflicts with a disputed identity or manager, or any unusable version', () => {
    const conflict = (a: string, b: string) => one(a, b)
    const ok = 'Ann,ann@example.com,Tech,Dana,Offer Sent,2026-11-20'
    expect(conflict(ok, 'Ann,ann@example.com,Tech,Dana,New candidate,2026-11-10')).toHaveLength(1)
    expect(conflict(ok, 'Anne,ann@example.com,Tech,Dana,New candidate,2026-11-10')).toEqual([])
    expect(conflict(ok, 'Ann,ann@example.com,Tech,Mike,New candidate,2026-11-10')).toEqual([])
    expect(conflict(ok, 'Ann,ann@example.com,Tech,,New candidate,2026-11-10')).toEqual([])
    expect(conflict(ok, 'Ann,ann@example.com,Tech,Dana,New candidate,')).toEqual([])
    expect(conflict(ok, 'Ann,ann@example.com,Tech,Dana,New candidate,2026-12-10')).toEqual([])
    expect(conflict(ok, 'Ann,ann@example.com,Tech,Dana,Pending,2026-11-10')).toEqual([])
    expect(conflict(ok, 'Ann,ann@example.com,Tech,Dana,Rejected,2026-11-10')).toEqual([])
    expect(conflict(ok, 'Ann,ann@example.com,Tech,<b>Dana</b>,New candidate,2026-11-10')).toEqual([])
  })

  it('routes a disputed-manager conflict to neither manager as a question', () => {
    const rows = report([], inline(
      'Ann,ann@example.com,Tech,Dana,Offer Sent,2026-11-20',
      'Ann,ann@example.com,Tech,Mike,New candidate,2026-11-10',
    ))
    expect(groupDraftRows(rows).map(g => [g.manager, g.held.length, g.questions.length])).toEqual([['Dana', 1, 0], ['Mike', 1, 0]])
    expect(drafts(rows).map(d => d.subject)).toEqual(['', ''])
  })

  it('never asks about a conflict from a partial view of its versions', () => {
    const rows = report([], inline(
      'Ann,ann@example.com,Tech,Dana,Offer Sent,2026-11-20',
      'Ann,ann@example.com,Tech,Dana,Interview Requested,2026-11-18',
      'Ann,ann@example.com,Tech,Mike,New candidate,2026-11-10',
    ))
    expect(questions(rows.filter(r => r.manager === 'Dana'))).toEqual([])
    expect(questions(rows)).toEqual([])
  })

  it('uses the import date decision and ignores a missing optional score', () => {
    const parsed = parseCsv(new TextEncoder().encode([
      header + ',Assessment Score',
      'Ann,ann@example.com,Tech,Dana,Offer Sent,11/10/2026,',
      'Ann,ann@example.com,Tech,Dana,Interview Requested,2026-11-18,',
      'Bo,bo@example.com,Tech,Dana,New candidate,30/11/2026,',
      'Cy,cy@example.com,Tech,Dana,Offer Sent,',
    ].join('\n')))
    expect(asked(report([], parsed))).toEqual([['Cy · Tech', 'When did we send the offer?', [5]]])
  })
})

describe('question drafts', () => {
  const template: Template = {
    subject: 'Check {Applications} for {Manager} by {Date}',
    greeting: 'Hi {Manager},',
    introduction: 'Intro {{Date}.',
    signoff: 'Thanks.',
  }

  it('writes a questions-only draft with a subject, plain text and matching HTML', () => {
    const [d] = drafts(report([], inline('Ann,ann@example.com,Tech,Dana,Offer Sent,')), template)
    expect(d.included).toEqual([])
    expect(d.subject).toBe('Check 1 question for Dana by November 30, 2026')
    expect(d.body).toBe('Hi Dana,\n\nIntro {Date}.\n\nPlease confirm (1)\n- Ann · Tech — When did we send the offer?\n\nThanks.')
    expect(d.html).toContain('<h2 style="font-family:Arial,Helvetica,sans-serif;margin:28px 0 12px;font-size:18px;line-height:1.3;font-weight:bold;color:#1f2328;">Please confirm (1)</h2>')
    expect(d.html).toContain('<li style="margin:0 0 6px;"><strong>Ann · Tech</strong> — When did we send the offer?</li>')
    expect(d.html).not.toContain('Please review')
  })

  it('counts follow-ups and questions separately and puts Please confirm first', () => {
    const [d] = drafts(report([], inline(
      'Ann,ann@example.com,Tech,Dana,Offer Sent,',
      'Bo,bo@example.com,Tech,Dana,Offer Sent,2026-11-01',
      'Cy,cy@example.com,Tech,Dana,New candidate,2026-11-01',
    )), template)
    expect(d.subject).toBe('Check 2 applications · 1 question for Dana by November 30, 2026')
    expect(d.body.indexOf('Please review 2 applications for follow-up and reply to the questions below.')).toBeGreaterThan(0)
    expect(d.body.indexOf('Please confirm (1)')).toBeLessThan(d.body.indexOf('Follow-up needed (1)'))
    expect(d.html.indexOf('Please confirm (1)')).toBeLessThan(d.html.indexOf('Follow-up needed (1)'))
    expect(d.html).toContain('Please review <strong>2 applications</strong> for follow-up and reply to the questions below.')
    for (const text of [d.subject, d.body, d.html]) {
      expect(text).not.toMatch(/@example\.com|\brows?\s+\d/i)
    }
  })

  it('escapes question values in HTML and keeps template markers literal in them', () => {
    const [d] = drafts(report([], inline('A & {Date} “B”,ab@example.com,R&D {Manager},Dana,Offer Sent,')), template)
    expect(d.body).toContain('- A & {Date} “B” · R&D {Manager} — When did we send the offer?')
    expect(d.html).toContain('<strong>A &amp; {Date} “B” · R&amp;D {Manager}</strong>')
  })

  it('keeps the attachment rule on follow-ups only and still lists questions', () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => `C${i},c${i}@example.com,Tech,Dana,Offer Sent,2026-11-01`)
    const [at25] = drafts(report([], inline(...many(25), 'Q,q@example.com,Tech,Dana,Offer Sent,')), template)
    expect(at25.body).not.toContain('attached spreadsheet')
    expect(at25.body).toContain('- C0 · Tech')
    const [at26] = drafts(report([], inline(...many(26), 'Q,q@example.com,Tech,Dana,Offer Sent,')), template)
    expect(at26.body).toContain('Please review the 26 applications in the attached spreadsheet for follow-up and reply to the questions below.')
    expect(at26.html).toContain('Please review the <strong>26 applications</strong> in the attached spreadsheet')
    expect(at26.body).toContain('- Q · Tech — When did we send the offer?')
    expect(at26.body).not.toContain('- C0 · Tech')
  })

  it('leaves drafts without questions exactly as before', () => {
    const [d] = drafts(report([], inline('Bo,bo@example.com,Tech,Dana,Offer Sent,2026-11-01')), template)
    expect(d.questions).toEqual([])
    expect(d.subject).toBe('Check 1 application for Dana by November 30, 2026')
    expect(d.body).toBe('Hi Dana,\n\nIntro {Date}.\n\nPlease review this application. The export shows no newer status.\n\nPlease verify (1)\n\nOffer Sent · Configured wait 7 days\nCheck for a reply and whether follow-up is due.\n- Bo · Tech · 29 days in status\n\nThanks.')
  })
})
