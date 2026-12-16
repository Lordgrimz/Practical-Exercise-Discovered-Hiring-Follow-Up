import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { classify } from '../../src/applications'
import { groupDraftRows, makeDrafts, needsSpreadsheet, renderDraft } from '../../src/drafts'
import { parseCsv } from '../../src/import'
import { DEFAULTS } from '../../src/preferences'
import { DEFAULT_THRESHOLDS } from '../../src/rules'
import { DEFAULT_FILTERS, scopeChips, setFilter } from '../../src/ui/candidateFilters'
import { reviewIssues, reviewIssueSummary, reviewNextStep } from '../../src/ui/reviewIssues'

const date = '2026-11-30'
const header = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date'
const run = (csv: string) => classify(parseCsv(new TextEncoder().encode(csv)), date, DEFAULT_THRESHOLDS)
const rowsFrom = (...records: string[]) => run([header, ...records].join('\n')).rows

test('fixing only the messy fixture status leaves row 6 held, and a clean reimport includes it', () => {
  const csv = readFileSync(new URL('../fixtures/messy.csv', import.meta.url), 'utf8')
  const findDee = (csv: string) => run(csv).rows.find(row => row.row === 6)!
  expect(reviewIssues(findDee(csv))).toEqual(['unknown-status', 'invalid-name'])

  const statusFixed = csv.replace('<script>alert(1)</script>', 'Offer Sent')
  const held = findDee(statusFixed)
  expect(held).toMatchObject({ name: '<b>Dee</b>', outcome: 'held', priority: 'medium', status: 'Offer Sent' })
  expect(held.raw[0]).toBe('<b>Dee</b>')
  expect(reviewIssues(held)).toEqual(['invalid-name'])
  expect(reviewNextStep(reviewIssues(held))).toBe('Correct the candidate name')
  const mike = makeDrafts(run(statusFixed).rows, date, DEFAULTS.template).find(d => d.manager === 'Mike Torres')!
  expect(mike.held).toContainEqual(held)
  expect(mike.included).not.toContainEqual(held)
  expect(mike.body).not.toContain('Dee')

  const clean = statusFixed.replace('<b>Dee</b>', 'Dee')
  const included = findDee(clean)
  expect(included).toMatchObject({ name: 'Dee', outcome: 'included', warnings: [] })
  expect(makeDrafts(run(clean).rows, date, DEFAULTS.template).find(d => d.manager === 'Mike Torres')?.body)
    .toContain('- Dee · Plumber')
})

test('lists each marked field once alongside status and date issues and preserves original values', () => {
  const [row] = rowsFrom('  <b>Dee</b>  ,<b>dee</b>@example.com,<!DOCTYPE html>,<!--Dana-->,Pending,2026-02-30')
  const issues = reviewIssues(row)
  expect(row).toMatchObject({
    outcome: 'held', name: '  <b>Dee</b>  ', email: '<b>dee</b>@example.com',
    job: '<!DOCTYPE html>', manager: '<!--Dana-->', age: null,
    action: [
      'Check why the candidate name contains markup and verify its plain-text value.',
      'Check why the email contains markup and verify its plain-text value.',
      'Check why the job title contains markup and verify its plain-text value.',
      'Check why the hiring manager contains markup and verify its plain-text value.',
      'Verify the current status against the statuses listed in Settings.',
      'Confirm when the displayed status began and enter the date in Group fixes.',
    ].join(' '),
  })
  expect(issues).toEqual(['invalid-date', 'unknown-status', 'invalid-name', 'invalid-email', 'invalid-job', 'invalid-manager'])
  expect(reviewIssueSummary(row, issues)).toBe('Invalid status date · Unknown status · Invalid candidate name · Invalid email · Invalid job title · Invalid hiring manager')
  expect(reviewNextStep(issues)).toBe('Correct the marked fields')
  expect(scopeChips(setFilter(DEFAULT_FILTERS, 'issue', 'invalid-manager'))).toEqual([
    { key: 'issue', label: 'Invalid hiring manager' },
  ])
  expect(issues).not.toContain('manager')
})

test('holds tag-like values while preserving ordinary comparison, apostrophe and ampersand text', () => {
  const rows = rowsFrom(
    'A,a@example.com,Analyst,<x-team role="Hiring > Lead"/>,Offer Sent,2026-11-01',
    'B,b@example.com,Support </abbr>,Dana,Offer Sent,2026-11-01',
    'C,c@example.com,<span title="<3">Support,Dana,Offer Sent,2026-11-01',
    "O'Neil,o'neil@example.com,Experience < 5 years,A&B,Offer Sent,2026-11-01",
    'Math,math@example.com,Score <5 & >2,A&B,Offer Sent,2026-11-01',
    'Literal,literal@example.com,A &lt;b&gt; B,A&B,Offer Sent,2026-11-01',
  )
  expect(rows.map(row => row.outcome)).toEqual(['held', 'held', 'held', 'included', 'included', 'included'])
  expect(rows.slice(0, 3).map(row => row.invalidFields)).toEqual([['manager'], ['job'], ['job']])
  const [draft] = makeDrafts(rows, date, DEFAULTS.template)
  expect(draft.manager).toBe('A&B')
  expect(draft.body).toContain("O'Neil · Experience < 5 years")
  expect(draft.html).toContain('O&#39;Neil</strong> · Experience &lt; 5 years')
  expect(draft.html).toContain('A &amp;lt;b&amp;gt; B')
})

test('keeps duplicate, conflict and rejected outcomes for suspicious rows', () => {
  const original = '<b>Dee</b>,dee@example.com,Tech,Dana,Offer Sent,2026-11-01'
  const rows = rowsFrom(original, original, 'Dee,dee@example.com,Tech,Dana,Offer Sent,2026-11-01',
    'Closed,closed@example.com,Tech,<b>Dana</b>,Rejected,2026-11-01')
  expect(rows.map(row => row.outcome)).toEqual(['held', 'duplicate', 'held', 'closed'])
  expect(rows.map(row => row.conflict)).toEqual(['conflict-2', undefined, 'conflict-2', undefined])
  expect(reviewIssues(rows[0])).toEqual(['conflict', 'invalid-name'])
  expect(rows[0].action).toBe('Compare the versions and choose the current record in Group fixes if you can verify it.')
  expect(rows[1].warnings).toContain('Candidate Name contains HTML markup: “<b>Dee</b>”.')
  expect(rows[3].warnings).toContain('Hiring Manager contains HTML markup: “<b>Dana</b>”.')
  expect(groupDraftRows(rows).map(group => [group.manager, group.held.map(row => row.row)])).toEqual([['Dana', [2, 4]]])
})

test('excludes markup rows from the large manager spreadsheet and the email preview inputs', () => {
  const valid = Array.from({ length: 1000 }, (_, i) => `Applicant ${i},a${i}@example.com,Tech,Dana,Offer Sent,2026-11-01`)
  const rows = rowsFrom(
    '<b>Marked name</b>,bad-name@example.com,Tech,Dana,Offer Sent,2026-10-01',
    'Marked email,<b>bad</b>@example.com,Tech,Dana,Offer Sent,2026-10-01',
    'Marked job,bad-job@example.com,<b>Tech</b>,Dana,Offer Sent,2026-10-01',
    'Marked manager,bad-manager@example.com,Tech,<b>Dana</b>,Offer Sent,2026-10-01',
    ...valid,
  )
  const groups = groupDraftRows(rows)
  expect(groups).toHaveLength(1)
  expect(groups[0].held).toEqual(rows.slice(0, 3))
  expect(rows.slice(0, 4).map(row => row.outcome)).toEqual(Array(4).fill('held'))
  const draft = renderDraft(groups[0], date, DEFAULTS.template)
  expect(needsSpreadsheet(draft.included.length)).toBe(true)
  expect(draft.included).toEqual(rows.slice(4))
  expect(draft.body).toContain('1,000 applications in the attached spreadsheet')
  expect(draft.html).not.toContain('Marked')
})
