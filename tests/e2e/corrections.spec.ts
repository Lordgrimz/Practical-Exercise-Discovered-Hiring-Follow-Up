import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import Papa from 'papaparse'
import { test, expect, loadSample, useTestClipboard, copyEmail, copyText, sample, csv, date, header } from './offline'

const manager = (page: Page, name: string) => page.getByTestId('manager').filter({ hasText: name })
const undo = (page: Page) => page.getByRole('button', { name: 'Undo last change' })
const row = (page: Page, n: number) => page.locator(`[data-testid="candidate-row"][data-row="${n}"]`)
const statusDate = (page: Page, n: number) => page.getByTestId('date-' + n)
const showDates = (page: Page) => page.getByTestId('fix-dates').click()
const saveDates = (page: Page) => page.getByTestId('save-dates').click()
const showConflicts = (page: Page) => page.getByTestId('fix-conflict').click()
const exportUnresolved = (page: Page) => page.getByRole('button', { name: 'Download unresolved CSV' })

async function unresolvedRecords(page: Page) {
  const saved = page.waitForEvent('download')
  await exportUnresolved(page).click()
  const file = await saved
  expect(file.suggestedFilename()).toMatch(/unresolved.*\.csv$/i)
  const parsed = Papa.parse<string[]>(await readFile(await file.path(), 'utf8'), { skipEmptyLines: true })
  expect(parsed.errors).toEqual([])
  const [columns, ...records] = parsed.data
  expect(columns).toEqual(['CSV row', 'Candidate', 'Job', 'Manager', 'Stage', 'Status date', 'Priority', 'Issue', 'What to check'])
  expect(records.every(r => r.length === columns.length && r[7] && r[8])).toBe(true)
  return records
}

async function assignAll(page: Page, name: string) {
  await page.getByTestId('select-all-manager').check()
  await page.getByTestId('assign-manager').selectOption({label:'New manager…'})
  await page.getByTestId('new-manager').fill(name)
  await expect(page.getByTestId('assignment-preview')).toContainText('5 for follow-up · 4 still waiting · 1 question')
  await page.getByTestId('apply-manager').click()
}

async function assignExisting(page: Page, name: string) {
  await page.getByTestId('select-all-manager').check()
  await page.getByTestId('assign-manager').selectOption({label:name})
  await expect(page.getByTestId('apply-manager')).toContainText('Assign 1 selected')
  await page.getByTestId('apply-manager').click()
}

async function chooseRecord(page: Page, n: number) {
  await page.getByTestId('keep-' + n).check()
  await page.getByTestId('save-conflict').click()
}

async function download(page: Page) {
  const saved = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download corrected CSV' }).click()
  const file = await saved
  expect(file.suggestedFilename()).toBe('sample-corrected.csv')
  const bytes = await readFile(await file.path())
  const parsed = Papa.parse<string[]>(bytes.toString('utf8'), { skipEmptyLines: true })
  expect(parsed.errors).toEqual([])
  return { bytes, records: parsed.data }
}

test('a full review keeps separate jobs, recalculates drafts and reopens without conflicts', async ({ openApp, page }) => {
  await openApp()
  await loadSample(page)
  const started = performance.now()
  await expect(page.getByTestId('review-toggle')).toHaveText('Review 10 unassigned')
  await page.getByTestId('review-toggle').click()
  await expect(page.getByTestId('route-assign')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('0 of 18 resolved')).toBeVisible()
  await assignAll(page, 'Morgan Bell')
  await expect(page.getByText('9 of 18 resolved')).toBeVisible()
  await expect(page.getByText('5 added for follow-up', { exact: true })).toBeVisible()
  await page.getByTestId('managers-tab').click()
  await expect(page.getByTestId('review-toggle')).toHaveText('Review 7 questions')
  await expect(page.getByTestId('urgent')).toHaveCount(0)
  await expect(manager(page, 'Morgan Bell')).toContainText('5 for follow-up')
  await expect(manager(page, 'Morgan Bell')).toContainText('1 question')
  await expect(page.getByText('21 for follow-up · 7 manager questions · 47 source records')).toBeVisible()
  await page.getByTestId('review-toggle').click()
  await expect(page.getByTestId('route-questions')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('route-assign')).toBeDisabled()
  // The full Group fixes path still corrects every date at once.
  await page.getByTestId('route-all').click()
  await showDates(page)
  // Hypothetical verified answers. Check both sides of the configured wait.
  for (const [id, day] of [[3,28], [4,22], [20,27], [45,29], [46,23]]) {
    await statusDate(page, id).fill('2026-11-' + day)
  }
  await saveDates(page)
  await expect(page.getByTestId('candidate-row')).toHaveCount(4)
  await expect(page.getByText('14 of 18 resolved')).toBeVisible()
  await expect(page.getByText('7 added for follow-up', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Review summary' }).click()
  await expect(page.getByText('Resolution summary')).toBeVisible()
  await expect(page.getByText(/23 applications.*3 managers/)).toBeVisible()
  await page.getByRole('button', { name: 'Hide summary' }).click()
  await showConflicts(page)
  await page.getByRole('button', { name: 'Skip for now' }).click()
  const conflicts = await unresolvedRecords(page)
  expect(conflicts.map(r => Number(r[0])).sort((a,b) => a - b)).toEqual([6, 24, 25, 48])
  expect(conflicts.every(r => r[7].includes('Conflicting records') && r[8].includes('current'))).toBe(true)
  await page.getByLabel('Conflict to compare').selectOption({ index: 0 })
  await chooseRecord(page, 6)
  await chooseRecord(page, 25)
  await expect(page.getByTestId('candidate-row')).toHaveCount(0)
  await expect(page.getByText('18 of 18 resolved')).toBeVisible()
  await expect(page.getByText('8 added for follow-up', { exact: true })).toBeVisible()
  await expect(exportUnresolved(page)).toBeDisabled()
  console.log(`Automated sample review with known answers: ${Math.round(performance.now() - started)} ms, 0 held`)
  await page.getByRole('button', { name: 'All candidates' }).click()
  await expect(page.getByTestId('candidate-row')).toHaveCount(47)
  for (const n of [3,45,46,25]) await expect(row(page,n)).toHaveAttribute('data-outcome','below')
  for (const n of [4,6,7,20]) await expect(row(page,n)).toHaveAttribute('data-outcome','included')
  for (const n of [24,48]) await expect(row(page,n)).toHaveAttribute('data-outcome','superseded')
  const { bytes, records } = await download(page)
  expect(records).toHaveLength(46) // header and 45 retained rows
  expect(records[0].at(-1)).toBe('Assessment Score')
  expect(records.filter(r => r[0] === 'Rosa Lopez').map(r => r[2])).toEqual(['Plumber','HVAC Technician'])
  expect(records.find(r => r[0] === 'Tara Reyes')?.slice(4)).toEqual(['Offer Sent','24 Nov 2026','85'])
  await page.getByTestId('file').setInputFiles({name:'corrected.csv', mimeType:'text/csv', buffer:bytes})
  await expect(page.getByText('24 for follow-up · 45 source records')).toBeVisible()
  await expect(page.getByTestId('review-questions')).toHaveCount(0)
  await expect(page.getByTestId('review-toggle')).toHaveCount(0)
  await expect(undo(page)).toHaveCount(0)
  await expect(manager(page, 'Morgan Bell')).toContainText('5 for follow-up')
})

test('filtered review exports all outstanding questions and undo restores the full list', async ({ openApp, page }) => {
  await openApp()
  await loadSample(page)
  await page.getByTestId('review-tab').click()
  await page.getByTestId('candidate-search').fill('#10')
  await expect(page.getByTestId('candidate-row')).toHaveCount(1)
  await assignExisting(page, 'Dana Wu')
  await expect(page.getByText('1 of 18 resolved')).toBeVisible()
  const pending = await unresolvedRecords(page)
  expect(pending).toHaveLength(17)
  expect(pending.some(r => r[0] === '10')).toBe(false)
  const eli = pending.filter(r => r[0] === '45')
  expect(eli).toHaveLength(1)
  expect(eli[0].slice(1, 7)).toEqual(['Eli Kim', 'Electrician', '', 'Offer Sent', '', 'Verify details'])
  expect(eli[0][7]).toMatch(/No hiring manager.*Missing status date/)
  expect(eli[0][8]).toMatch(/assign.*date/i)
  await expect(page.getByText(/Changes are held in this tab/)).toBeVisible()
  await undo(page).click()
  await expect(page.getByText('0 of 18 resolved')).toBeVisible()
  const restored = await unresolvedRecords(page)
  expect(restored).toHaveLength(18)
  expect(restored.find(r => r[0] === '10')?.[6]).toBe('Due now')
  expect(restored.find(r => r[0] === '8')?.[6]).toBe('Still waiting')
})

test('the unresolved CSV quotes commas and protects spreadsheet cells without changing the application', async ({ openApp, page }) => {
  await openApp()
  await page.getByTestId('date').fill(date)
  await page.getByTestId('file').setInputFiles(csv([header,
    '"=SUM(1,2)",candidate@example.com,"Tech, North",@Manager,Interview Requested,',
    'Ready,ready@example.com,Office,Dana,New candidate,2026-11-01',
  ].join('\n')))
  await page.getByTestId('review-tab').click()
  await page.getByTestId('route-all').click()
  const list = await unresolvedRecords(page)
  expect(list).toHaveLength(1)
  expect(list[0].slice(0, 5)).toEqual(['2', "'=SUM(1,2)", 'Tech, North', "'@Manager", 'Interview Requested'])
  await expect(row(page, 2)).toContainText('=SUM(1,2)')
  await expect(undo(page)).toHaveCount(0)
})

test('partial dates, then a scoped assignment, preserve unrelated copy progress and undo independently', async ({ openApp, page }) => {
  await useTestClipboard(page)
  await openApp()
  await loadSample(page)
  for (const name of ['Dana Wu','Mike Torres']) {
    await manager(page,name).click()
    await copyText(page,'subject')
    await copyEmail(page)
  }
  await page.getByTestId('review-toggle').press('Enter')
  await expect(page.getByTestId('route-assign')).toHaveAttribute('aria-pressed', 'true')
  await page.getByTestId('route-all').click()
  await showDates(page)
  await statusDate(page,45).fill('2026-11-20')
  await page.getByTestId('fix-manager').click()
  await showDates(page)
  await expect(statusDate(page,45)).toHaveValue('2026-11-20')
  await saveDates(page)
  await expect(row(page,45)).toContainText('No hiring manager')
  await expect(page.getByText('0 of 18 resolved')).toBeVisible()
  await expect(page.getByTestId('candidate-row')).toHaveCount(18)
  await page.getByTestId('managers-tab').click()
  await expect(page.getByTestId('review-tab')).toContainText('18')
  await page.getByTestId('review-toggle').click()
  await expect(row(page,45)).toContainText('Follow-up due')
  await page.getByTestId('candidate-search').fill('#45')
  await assignExisting(page,'Mike Torres')
  await page.getByTestId('managers-tab').click()
  await expect(manager(page,'Dana Wu')).toContainText('Subject and body copied')
  await expect(manager(page,'Mike Torres')).toContainText(/copy again|recopy/i)
  await expect(page.getByTestId('review-toggle')).toHaveText('Review 9 unassigned')
  await manager(page,'Mike Torres').click()
  const {plain} = await copyEmail(page)
  expect(plain).toContain('Eli Kim')
  expect(plain).not.toContain('Hana Smith')
  await undo(page).click()
  await expect(page.getByTestId('review-toggle')).toHaveText('Review 10 unassigned')
  await page.getByTestId('review-tab').click()
  await expect(row(page,45)).toContainText('Follow-up due')
  await undo(page).click()
  await expect(row(page,45)).toContainText('Missing status date')
  await expect(undo(page)).toHaveCount(0)
})

test('a three-way conflict can be skipped, reviewed from one manager and undone', async ({ openApp, page }) => {
  await openApp()
  await page.setViewportSize({width:390,height:844})
  await page.getByTestId('date').fill(date)
  await page.getByTestId('file').setInputFiles(csv([header,
    'Dev,d@example.com,HVAC,Avery,New candidate,2026-11-29',
    'Dev,d@example.com,HVAC,Blair,Interview Requested,2026-11-20',
    'Dev,d@example.com,HVAC,Blair,Rejected,2026-11-21',
    'Dev,d@example.com,Office,Avery,Interview Requested,2026-11-20',
  ].join('\n')))
  await page.getByTestId('held-link').click()
  const group = page.getByTestId('group-fixes')
  await expect(group.getByRole('radio')).toHaveCount(3)
  await expect(group).toContainText('Which status and date are current?')
  await expect(group.getByText('Outside filters')).toHaveCount(2)
  await expect(page.getByTestId('save-conflict')).toBeDisabled()
  await page.getByTestId('keep-3').check()
  await group.getByRole('button', {name:'Skip for now'}).click()
  await expect(group.getByRole('radio', {checked:true})).toHaveCount(0)
  await expect(undo(page)).toHaveCount(0)
  await expect(page.getByTestId('candidate-row')).toHaveCount(3)
  await page.getByTestId('keep-4').press('Space')
  await page.getByTestId('save-conflict').press('Enter')
  await expect(page.getByTestId('candidate-row')).toHaveCount(0)
  await page.getByRole('button', { name: 'Review summary' }).click()
  await expect(page.getByText('3 of 3 resolved')).toBeVisible()
  await expect(page.getByText('0 added for follow-up', { exact: true })).toBeVisible()
  await expect(page.locator('#review-summary')).toContainText(/2\s*Superseded/)
  await expect(page.locator('#review-summary')).toContainText(/1\s*Closed/)
  await undo(page).click()
  await expect(group.getByRole('radio')).toHaveCount(3)
  await chooseRecord(page,3)
  await page.getByTestId('managers-tab').click()
  await page.getByTestId('manager-picker').click()
  await expect(manager(page,'Avery')).toContainText('1 for follow-up')
  await expect(manager(page,'Blair')).toContainText('1 for follow-up')
  await expect(page.getByTestId('review-toggle')).toHaveCount(0)
})

test('versions differing only by manager ask the user to verify the highlighted field', async ({ openApp, page }) => {
  await openApp()
  await page.getByTestId('date').fill(date)
  await page.getByTestId('file').setInputFiles(csv([header,
    'Alex,a@example.com,Tech,Avery,Offer Sent,2026-11-10',
    'Alex,a@example.com,Tech,Blair,Offer Sent,2026-11-10',
  ].join('\n')))
  await page.getByTestId('review-toggle').click()
  await expect(page.getByTestId('group-fixes')).toContainText('Check the highlighted differences')
  await expect(page.locator('.fix-different')).toHaveCount(1)
  await expect(page.locator('.fix-different')).toContainText('Manager')
  await expect(page.getByTestId('save-conflict')).toBeDisabled()
})

test('correcting a date on a narrow screen protects the work when replacing a file', async ({ openApp, page }) => {
  await openApp()
  await page.setViewportSize({width:390,height:844})
  await page.getByTestId('date').fill(date)
  await page.getByTestId('file').setInputFiles(csv([header,
    'Alex,a@example.com,Office,Mike,Interview Requested,2026-12-02',
    'Casey,c@example.com,Office,Mike,Offer Sent,not a date',
  ].join('\n')))
  await page.getByTestId('review-toggle').click()
  await showDates(page)
  await expect(statusDate(page,2)).toBeVisible()
  await statusDate(page,3).fill('2026-12-01')
  await expect(statusDate(page,3)).toHaveAttribute('max',date)
  await expect(page.getByTestId('save-dates')).toBeDisabled()
  await statusDate(page,3).fill('2026-11-12')
  await saveDates(page)
  await expect(page.getByTestId('candidate-row')).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByTestId('file').setInputFiles(sample)
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button',{name:'Keep current file'}).click()
  await expect(undo(page)).toBeVisible()
  await page.getByTestId('file').setInputFiles(sample)
  await dialog.getByRole('button',{name:/replace/i}).click()
  await expect(page.getByTestId('review-toggle')).toHaveText('Review 10 unassigned')
  await expect(undo(page)).toHaveCount(0)
})
