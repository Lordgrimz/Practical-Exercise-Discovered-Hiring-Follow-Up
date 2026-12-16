import { readFile } from 'node:fs/promises'
import Papa from 'papaparse'
import type { Page } from '@playwright/test'
import { test, expect, loadSample, useTestClipboard, copyEmail, copyText, content, rendersHtml, csv, date, header } from './offline'

const manager = (page: Page, name: string) => page.getByTestId('manager').filter({ hasText: name })
const rows = (page: Page) => page.getByTestId('candidate-row')
const rowIds = (page: Page) => rows(page).evaluateAll(list =>
  list.map(r => Number(r.getAttribute('data-row'))).sort((a, b) => a - b))
/** The first CSV row of every reply form on the page, from its reply-save-{row} button. */
const replySaves = (page: Page) => page.locator('[data-testid^="reply-save-"]').evaluateAll(list =>
  list.map(b => Number(b.getAttribute('data-testid')!.replace('reply-save-', ''))).sort((a, b) => a - b))
const pressed = (page: Page, id: string) => expect(page.getByTestId(id)).toHaveAttribute('aria-pressed', 'true')

/** Lines of the plain-text "Please confirm (n)" section, which comes before any follow-up list. */
function confirmLines(plain: string, count: number) {
  const heading = `Please confirm (${count})`
  expect(plain).toContain(heading)
  const section = plain.split(heading)[1].split(/Follow-up needed|Please verify|attached spreadsheet/)[0]
  return section.split('\n').map(line => line.trim()).filter(line => line.startsWith('- '))
}

test('the sample routes Review to assignment first, then to manager questions', async ({ openApp, page }) => {
  await openApp()
  await loadSample(page)
  await expect(page.getByText('16 for follow-up · 6 manager questions · 47 source records')).toBeVisible()
  await expect(manager(page, 'Dana Wu')).toContainText(/12 for follow-up\s*2 questions/)
  await expect(manager(page, 'Mike Torres')).toContainText(/4 for follow-up\s*4 questions/)
  for (const name of ['Dana Wu', 'Mike Torres']) await expect(manager(page, name)).not.toContainText('excluded')

  const toggle = page.getByTestId('review-toggle')
  await expect(toggle).toHaveText('Review 10 unassigned')
  await toggle.click()
  await pressed(page, 'review-tab')
  await pressed(page, 'route-assign')
  expect(await rowIds(page)).toEqual([8, 10, 18, 21, 22, 28, 32, 35, 40, 45])

  // The overview link opens every manager's questions.
  await page.getByTestId('managers-tab').click()
  await page.getByTestId('review-questions').click()
  await pressed(page, 'route-questions')
  await expect(page.getByTestId('reply-manager')).toHaveValue('')
  expect(await replySaves(page)).toEqual([3, 4, 6, 20, 24, 46])
  await expect(rows(page)).toHaveCount(0)
  await page.getByTestId('reply-manager').selectOption('Dana Wu')
  expect(await replySaves(page)).toEqual([20, 46])
  await page.getByRole('button', { name: /^View draft/ }).click()
  await pressed(page, 'managers-tab')
  await expect(page.getByTestId('subject')).toHaveValue(/Dana Wu/)

  // The tab itself also starts on assignment while unassigned rows remain.
  await page.getByTestId('review-tab').click()
  await pressed(page, 'route-assign')
  await page.getByTestId('select-all-manager').check()
  await page.getByTestId('assign-manager').selectOption({ label: 'New manager…' })
  await page.getByTestId('new-manager').fill('Morgan Bell')
  await expect(page.getByTestId('assignment-preview')).toContainText('5 for follow-up · 4 still waiting · 1 question')
  await page.getByTestId('apply-manager').click()

  await page.getByTestId('managers-tab').click()
  await expect(page.getByText('21 for follow-up · 7 manager questions · 47 source records')).toBeVisible()
  await expect(manager(page, 'Morgan Bell')).toContainText(/5 for follow-up\s*1 question/)
  await expect(toggle).toHaveText('Review 7 questions')
  await toggle.click()
  await pressed(page, 'route-questions')
  await expect(page.getByTestId('route-assign')).toBeDisabled()
  expect(await replySaves(page)).toEqual([3, 4, 6, 20, 24, 45, 46])
  await page.getByTestId('managers-tab').click()
  await page.getByTestId('review-tab').click()
  await pressed(page, 'route-questions')
  await page.getByTestId('route-all').click()
  await expect(rows(page)).toHaveCount(9)
  await expect(page.getByTestId('group-fixes')).toBeVisible()
})

test('drafts ask safe questions before the follow-ups without emails, row numbers or blame', async ({ openApp, page }) => {
  await useTestClipboard(page)
  await openApp()
  await loadSample(page)
  await manager(page, 'Mike Torres').click()
  expect(await copyText(page, 'subject')).toBe('Follow-up — Mike Torres · 4 applications · 4 questions · November 30, 2026')
  const mike = await copyEmail(page)
  expect(await rendersHtml(page.getByTestId('body'), mike.html)).toBe(true)
  expect(mike.plain.indexOf('Please confirm (4)')).toBeLessThan(mike.plain.indexOf('Follow-up needed'))
  expect(mike.html.indexOf('Please confirm (4)')).toBeGreaterThan(-1)
  expect(mike.html.indexOf('Please confirm (4)')).toBeLessThan(mike.html.indexOf('Follow-up needed'))
  const lines = confirmLines(mike.plain, 4)
  expect(lines).toHaveLength(4)
  const line = (text: string) => lines.filter(l => l.includes(text))
  // Each missing date asks about its own stage.
  expect(line('Lena Lee · HVAC Technician')).toHaveLength(1)
  expect(line('Lena Lee · HVAC Technician')[0]).toMatch(/request/i)
  expect(line('Carla Nguyen · HVAC Technician')[0]).toMatch(/book|schedul/i)
  // Each conflict is one neutral question listing both versions.
  for (const [name, statuses] of [['Rosa Lopez · Plumber', ['Interview Scheduled', 'New candidate']],
    ['Tara Reyes · HVAC Technician', ['New candidate', 'Offer Sent']]] as const) {
    expect(line(name)).toHaveLength(1)
    for (const status of statuses) expect(line(name)[0]).toContain(status)
    expect(line(name)[0]).not.toMatch(/duplicate|error|wrong|mistake/i)
  }
  for (const body of [mike.plain, mike.html]) {
    expect(body).not.toMatch(/@example|\bRows? \d/)
    expect(body).toMatch(/Lena Lee · HVAC Technician/)
  }
  expect(mike.html).toMatch(/<strong[^>]*>Carla Nguyen · HVAC Technician<\/strong>/)

  await manager(page, 'Dana Wu').click()
  expect(await copyText(page, 'subject')).toBe('Follow-up — Dana Wu · 12 applications · 2 questions · November 30, 2026')
  const dana = await copyEmail(page)
  const danaLines = confirmLines(dana.plain, 2)
  expect(danaLines).toHaveLength(2)
  expect(danaLines.find(l => l.includes('Pia Lee · Customer Service Rep'))).toMatch(/request/i)
  expect(danaLines.find(l => l.includes('Quinn Santos · Office Assistant'))).toContain('Send Assessment')
  expect(dana.plain + dana.html).not.toMatch(/@example|\bRows? \d/)
})

test('entering replies updates counts, drafts and copy progress, and an unchosen conflict stays open', async ({ openApp, page }) => {
  await useTestClipboard(page)
  await openApp()
  await loadSample(page)
  await manager(page, 'Mike Torres').click()
  await copyEmail(page)
  await expect(manager(page, 'Mike Torres')).toContainText(/body copied/i)

  await page.getByTestId('enter-replies').click()
  await pressed(page, 'review-tab')
  await pressed(page, 'route-questions')
  await expect(page.getByTestId('reply-manager')).toHaveValue('Mike Torres')
  expect(await replySaves(page)).toEqual([3, 4, 6, 24])

  // A date after the report date cannot be saved.
  await page.getByTestId('reply-date-3').fill('2026-12-01')
  await expect(page.getByTestId('reply-save-3')).toBeDisabled()
  // Confirmed and still within the wait: the question goes, and the application waits.
  await page.getByTestId('reply-date-3').fill('2026-11-28')
  await page.getByTestId('reply-save-3').click()
  expect(await replySaves(page)).toEqual([4, 6, 24])
  // Confirmed and past the wait: the application joins the follow-ups.
  await page.getByTestId('reply-date-4').fill('2026-11-22')
  await page.getByTestId('reply-save-4').click()
  expect(await replySaves(page)).toEqual([6, 24])

  // Conflicts save nothing until a version is chosen.
  const rosa = page.getByRole('form', { name: 'Rosa Lopez · Plumber' })
  await expect(page.getByTestId('reply-save-6')).toBeDisabled()
  await expect(rosa).toContainText('Leave open if unsure')
  await page.getByTestId('reply-keep-25').check()
  await page.getByTestId('reply-save-24').click()
  expect(await replySaves(page)).toEqual([6])
  await expect(page.getByTestId('reply-keep-6')).not.toBeChecked()
  await expect(page.getByTestId('reply-keep-48')).not.toBeChecked()

  // The open conflict stays tracked with the other unresolved rows.
  await expect(page.getByTestId('review-tab')).toContainText('14')
  await page.getByTestId('route-all').click()
  for (const n of [6, 48]) await expect(page.locator(`[data-testid="candidate-row"][data-row="${n}"]`)).toBeVisible()
  for (const n of [3, 4, 24, 25]) await expect(page.locator(`[data-testid="candidate-row"][data-row="${n}"]`)).toHaveCount(0)

  await page.getByTestId('managers-tab').click()
  await expect(page.getByText('17 for follow-up · 3 manager questions · 47 source records')).toBeVisible()
  await expect(manager(page, 'Mike Torres')).toContainText(/5 for follow-up\s*1 question/)
  await expect(manager(page, 'Mike Torres')).toContainText(/copy again|recopy/i)
  await manager(page, 'Mike Torres').click()
  await expect(page.getByTestId('subject')).toHaveValue('Follow-up — Mike Torres · 5 applications · 1 question · November 30, 2026')
  const { plain } = await copyEmail(page)
  expect(confirmLines(plain, 1)).toEqual([expect.stringContaining('Rosa Lopez · Plumber')])
  expect(plain).toMatch(/^- Carla Nguyen · HVAC Technician · 8 days in status$/m)
  expect(plain).not.toMatch(/Lena Lee · HVAC|Tara Reyes/)
  await expect(manager(page, 'Mike Torres')).toContainText(/body copied/i)
})

test('a manager with only questions gets a copyable draft and a Settings preview', async ({ openApp, page }) => {
  await useTestClipboard(page)
  await openApp()
  await page.getByTestId('date').fill(date)
  await page.getByTestId('file').setInputFiles(csv([header,
    'Tina,tina@example.com,Plumber,Steve,Interview Requested,',
    'Ada,ada@example.com,Tech,Lee,Offer Sent,2026-11-01',
  ].join('\n')))
  await expect(page.getByText('1 for follow-up · 1 manager question · 2 source records')).toBeVisible()
  await expect(page.getByTestId('review-toggle')).toHaveText('Review 1 question')
  await expect(manager(page, 'Steve')).toContainText(/0 for follow-up\s*1 question/)
  await manager(page, 'Steve').click()
  const subject = 'Follow-up — Steve · 1 question · November 30, 2026'
  expect(await copyText(page, 'subject')).toBe(subject)
  const { plain, html } = await copyEmail(page)
  expect(confirmLines(plain, 1)).toEqual([expect.stringContaining('Tina · Plumber')])
  for (const body of [plain, html]) expect(body).not.toMatch(/Follow-up needed|Please verify|tina@example|Ada/)
  await expect(manager(page, 'Steve')).toContainText(/copied/i)

  await page.getByTestId('settings').click()
  await page.getByTestId('wording').click()
  const picker = page.getByLabel('Preview manager')
  await expect(picker).toHaveValue('Steve')
  await expect(page.getByLabel('Preview subject')).toHaveValue(subject)
  await expect(page.getByRole('document', { name: 'Preview body' })).toContainText('Tina · Plumber')
  await page.getByTestId('cancel-settings').click()

  // Once answered, Steve's draft becomes an ordinary follow-up and needs copying again.
  await page.getByTestId('enter-replies').click()
  expect(await replySaves(page)).toEqual([2])
  await page.getByTestId('reply-date-2').fill('2026-11-01')
  await page.getByTestId('reply-save-2').click()
  await page.getByTestId('managers-tab').click()
  await expect(page.getByTestId('review-toggle')).toHaveCount(0)
  await expect(page.getByTestId('review-questions')).toHaveCount(0)
  await expect(manager(page, 'Steve')).toContainText('1 for follow-up')
  await expect(manager(page, 'Steve')).not.toContainText('question')
  await expect(manager(page, 'Steve')).toContainText(/copy again|recopy/i)
  await manager(page, 'Steve').click()
  await expect(page.getByTestId('subject')).toHaveValue('Follow-up — Steve · 1 application · November 30, 2026')
  expect(await content(page.getByTestId('body'))).not.toContain('Please confirm')
})

test('only safe identities become questions; private issues stay out of every draft', async ({ openApp, page }) => {
  await useTestClipboard(page)
  await openApp()
  await page.getByTestId('date').fill(date)
  await page.getByTestId('file').setInputFiles(csv([header,
    'Ok,ok@example.com,Tech,Lee,Interview Requested,',
    '<b>Dee</b>,dee@example.com,Tech,Lee,Interview Requested,',
    'Pat,,Tech,Lee,Offer Sent,',
    'Casey,casey@example.com,Tech,Lee,Offer Sent,not a date',
    'Finn,finn@example.com,Tech,Lee,New candidate,2026-12-05',
    'Sam,sam@example.com,Tech,Lee,Offer Sent,',
    'Sam,sam@example.com,Tech,Kim,Offer Sent,',
    'Una,una@example.com,Tech,,Offer Sent,',
    'Rex,rex@example.com,Tech,Lee,Rejected,',
    'Ada,ada@example.com,Tech,Lee,Offer Sent,2026-11-01',
  ].join('\n')))
  await expect(page.getByText('1 for follow-up · 1 manager question ·', { exact: false })).toBeVisible()
  await expect(manager(page, 'Lee')).toContainText('1 question')
  await expect(manager(page, 'Kim')).not.toContainText('question')

  // Private issues win over the unassigned shortcut and open every open row.
  const toggle = page.getByTestId('review-toggle')
  await expect(toggle).toHaveText(/^Review \d+ excluded$/)
  await toggle.click()
  await pressed(page, 'route-all')
  await page.getByTestId('managers-tab').click()

  await manager(page, 'Lee').click()
  expect(await copyText(page, 'subject')).toContain('Lee · 1 application · 1 question ·')
  const { plain, html } = await copyEmail(page)
  expect(confirmLines(plain, 1)).toEqual([expect.stringContaining('Ok · Tech')])
  for (const body of [plain, html]) expect(body).not.toMatch(/Dee|Pat|Casey|Finn|Sam|Una|Rex|@example|not a date|2026-12-05/)

  // The private preview lists the excluded rows and never the question.
  const exclusions = page.getByRole('region', { name: 'Excluded applications', exact: true })
  await expect(exclusions.getByTestId('enter-replies')).toBeVisible()
  await exclusions.getByRole('button', { name: /^\d+ excluded$/ }).click()
  const preview = exclusions.getByRole('region', { name: 'Excluded candidate preview' })
  await expect(preview).toContainText('Pat')
  await expect(preview).toContainText('Casey')
  await expect(preview.getByText('Ok', { exact: true })).toHaveCount(0)

  await exclusions.getByTestId('enter-replies').click()
  expect(await replySaves(page)).toEqual([2])
  await expect(page.getByTestId('reply-manager').locator('option')).toHaveText(['All managers', 'Lee'])
  await page.getByTestId('managers-tab').click()
  await exclusions.getByTestId('held-link').click()
  await pressed(page, 'route-all')
  await expect(page.getByTestId('scope-manager')).toContainText('Lee')
  await expect(rows(page).filter({ hasText: 'Dee' })).toHaveCount(1)
})

test('a narrow reply list keeps the final page reachable and the global count accurate', async ({ openApp, page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openApp()
  await page.getByTestId('date').fill(date)
  const records = Array.from({ length: 51 }, (_, i) => `Person ${i},p${i}@example.com,Tech,Lee,Offer Sent,`)
  await page.getByTestId('file').setInputFiles(csv([header, ...records].join('\n')))
  await page.getByTestId('enter-replies').click()
  await expect(page.getByTestId('route-questions')).toContainText('51')
  expect(await replySaves(page)).toHaveLength(50)
  await page.getByRole('button', { name: 'Next group page' }).click()
  expect(await replySaves(page)).toEqual([52])
  await page.getByTestId('reply-date-52').fill('2026-11-30')
  await page.getByTestId('reply-save-52').click()
  await expect(page.getByTestId('review-progress')).toContainText('1 of 51 resolved')
  expect(await replySaves(page)).toHaveLength(50)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('more than 25 follow-ups move to the attachment while the questions stay in the email', async ({ openApp, page }) => {
  await useTestClipboard(page)
  await openApp()
  await page.getByTestId('date').fill(date)
  const names = Array.from({ length: 26 }, (_, i) => 'Applicant ' + i)
  await page.getByTestId('file').setInputFiles(csv([header,
    ...names.map((name, i) => name + ',a' + i + '@example.com,Tech,Dana Wu,New candidate,2026-11-20'),
    'Quest A,qa@example.com,Tech,Dana Wu,Offer Sent,',
    'Quest B,qb@example.com,Tech,Dana Wu,Interview Scheduled,',
  ].join('\n')))
  await expect(page.getByTestId('body')).toContainText('26 applications in the attached spreadsheet')
  expect(await copyText(page, 'subject')).toBe('Follow-up — Dana Wu · 26 applications · 2 questions · November 30, 2026')
  const { plain, html } = await copyEmail(page)
  const lines = confirmLines(plain, 2)
  expect(lines).toHaveLength(2)
  expect(lines.some(l => l.includes('Quest A · Tech'))).toBe(true)
  expect(lines.some(l => l.includes('Quest B · Tech'))).toBe(true)
  for (const body of [plain, html]) {
    expect(body).toContain('attached spreadsheet')
    expect(body).toContain('Please confirm (2)')
    expect(body.indexOf('Please confirm (2)')).toBeLessThan(body.indexOf('Follow-up needed (26)'))
    expect(body).not.toMatch(/Applicant \d|@example/)
  }
  const saving = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download CSV' }).click()
  const file = await saving
  expect(file.suggestedFilename()).toBe('Dana-Wu-2026-11-30.csv')
  const parsed = Papa.parse<string[]>(await readFile(await file.path(), 'utf8'), { skipEmptyLines: true })
  expect(parsed.errors).toEqual([])
  const [, ...records] = parsed.data
  expect(records.map(record => record[0])).toEqual(names)
})
