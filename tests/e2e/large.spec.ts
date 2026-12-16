import { cpus, platform, release } from 'node:os'
import { readFile } from 'node:fs/promises'
import Papa from 'papaparse'
import type { Locator, Page } from '@playwright/test'
import { test, expect, copyEmail, copyText, openFilters, rendersHtml, useTestClipboard, date, header } from './offline'

async function spreadsheet(page: Page, filename: string, scope: Page | Locator = page) {
  const saving = page.waitForEvent('download')
  await scope.getByRole('button', {name:'Download CSV'}).click()
  const file = await saving
  expect(file.suggestedFilename()).toBe(filename)
  const csv = await readFile(await file.path(), 'utf8')
  const parsed = Papa.parse<string[]>(csv)
  expect(parsed.errors).toEqual([])
  expect(parsed.data.shift()).toEqual(['Candidate','Job','Status','Days in status','Configured wait (days)','Reason flagged','Next action'])
  return parsed.data
}

test('a tagged application stays out of the 26-application summary and downloaded CSV', async ({ openApp, page }) => {
  await useTestClipboard(page)
  await openApp()
  await page.getByTestId('date').fill(date)
  const names = Array.from({ length: 26 }, (_, i) => 'Applicant ' + i)
  const rows = names.map((name, i) => name + ',a' + i + '@example.com,Tech,Dana Wu,New candidate,2026-11-20')
  rows.unshift('<b>Dee</b>,dee@example.com,Plumber,Dana Wu,Offer Sent,2026-11-01')
  await page.getByTestId('file').setInputFiles({name:'tagged.csv',mimeType:'text/csv',buffer:Buffer.from([header,...rows].join('\n'))})
  await expect(page.getByTestId('review-toggle')).toHaveText('Review 1 excluded')
  expect(await copyText(page, 'subject')).toContain('26 applications')
  const { plain, html } = await copyEmail(page)
  for (const body of [plain, html]) {
    expect(body).toContain('26 applications')
    expect(body).not.toMatch(/Dee|Offer Sent|Plumber/)
  }
  const data = await spreadsheet(page, 'Dana-Wu-2026-11-30.csv')
  expect(data.map(record => record[0])).toEqual(names)
})

test('the 26th qualifying application switches to a summary and a safe manager CSV', async ({ openApp, page }) => {
  await useTestClipboard(page)
  await openApp()
  await page.getByTestId('date').fill(date)
  await page.getByTestId('settings').click()
  await page.locator('[data-testid="threshold"][data-status="Offer Sent"]').fill('12')
  await page.getByTestId('apply').click()
  const rows = Array.from({length:25}, (_,i) => `Applicant ${i},a${i}@example.com,Sales,Dana Wu,New candidate,2026-11-11`)
  rows.push('Held,,Sales,Dana Wu,New candidate,2026-11-01', 'Other,x@example.com,Sales,Mike,New candidate,2026-11-01',
    '"=1+1",test@example.com,"Café, Lead",Dana Wu,Offer Sent,2026-11-23')
  await page.getByTestId('file').setInputFiles({name:'boundary.csv',mimeType:'text/csv',buffer:Buffer.from([header,...rows].join('\n'))})
  const body = page.getByTestId('body')
  await expect(body.locator('li')).toHaveCount(25)
  await expect(page.getByText('Download CSV')).toHaveCount(0)
  await page.getByTestId('date').fill('2026-12-01')
  await expect(body).toContainText('26 applications in the attached spreadsheet')
  await expect(body).toContainText('New candidate (25)')
  await expect(body).toContainText('Offer Sent (1) · Configured wait 12 days')
  const { plain, html } = await copyEmail(page)
  for (const draft of [plain, html]) {
    expect(draft).toContain('Weekly review. More than 7 days in status and still within the configured wait.')
    expect(draft).toContain('Check progress and respect any agreed timing before following up.')
    expect(draft).not.toContain('Check for a reply')
  }
  await page.setViewportSize({width:390,height:844})
  await page.getByRole('button',{name:'View',exact:true}).click()
  const modal = page.getByRole('dialog')
  await modal.getByText(/Preview CSV/).click()
  await expect(modal.locator('tbody tr')).toHaveCount(3)
  const data = await spreadsheet(page,'Dana-Wu-2026-12-01.csv',modal)
  expect(data).toHaveLength(26)
  expect(data.at(-1)).toEqual([
    "'=1+1", 'Café, Lead', 'Offer Sent', '8', '12',
    'Weekly review. More than 7 days in status and still within the configured wait.',
    'Check progress and respect any agreed timing before following up.',
  ])
  const preview = await modal.locator('tbody tr').evaluateAll(rows => rows.map(row =>
    Array.from(row.querySelectorAll('td'), cell => cell.textContent)))
  expect(preview).toEqual(data.slice(0, 3))
  expect(data.flat().join(' ')).not.toMatch(/@example|Held|Other/)
  await page.keyboard.press('Escape')
  await page.getByTestId('date').fill(date)
  await expect(page.getByText('Download CSV')).toHaveCount(0)
  await expect(body.locator('li')).toHaveCount(25)
})

test('10,000 applications stay accessible to the last row and the last downloaded entry', async ({ openApp, page, browser }) => {
  test.setTimeout(60_000)
  await useTestClipboard(page)
  await openApp()
  await page.getByTestId('date').fill(date)
  // Only the final 200 records are unassigned. The other 9,800 split evenly.
  const records = Array.from({length: 10_000}, (_, i) => {
    const manager = i >= 9800 ? '' : i % 2 === 0 ? 'Avery' : 'Blair'
    return `Applicant ${i},person${i}@example.com,Technician,${manager},New candidate,2026-11-01`
  })
  const buffer = Buffer.from([header, ...records].join('\r\n'))
  const start = performance.now()
  await page.getByTestId('file').setInputFiles({name: 'large.csv', buffer, mimeType: 'text/csv'})
  await expect(page.getByTestId('copy-body')).toBeEnabled({timeout: 15000})
  const elapsed = Math.round(performance.now() - start)
  console.log(`10,000 rows to usable results: ${elapsed} ms. ${platform()} ${release()}, ${cpus()[0].model}, Chromium ${browser.version()}`)
  const managers = page.getByTestId('manager')
  await expect(managers).toHaveCount(2)
  for (const index of [0, 1]) {
    if (index) await managers.nth(index).click()
    const {plain,html} = await copyEmail(page)
    expect(await rendersHtml(page.getByTestId('body'),html)).toBe(true)
    expect(plain).toContain('New candidate (4,900)')
    expect(plain + html).not.toContain('Applicant ')
    const data = await spreadsheet(page,(index ? 'Blair' : 'Avery') + '-' + date + '.csv')
    const ids = data.map(([name])=>Number(name.replace('Applicant ','')))
    expect(ids).toEqual(Array.from({length: 4900}, (_, i) => i * 2 + index))
    expect(data.every(r => r[3] === '29' && r[4] === '2' && r[5] === 'Configured wait exceeded.'
      && r[6] === 'Review the application and record the next step.')).toBe(true)
  }
  await expect(page.getByTestId('review-toggle')).toHaveText('Review 200 unassigned')
  await page.getByTestId('review-toggle').click()
  await expect(page.getByTestId('route-assign')).toHaveAttribute('aria-pressed', 'true')
  const reviewPages = page.getByRole('navigation', {name: /Candidate pages/})
  await expect(reviewPages).toContainText('200 of 200 records')
  await reviewPages.getByLabel('Last page').click()
  await expect(page.getByTestId('candidate-row').last()).toHaveAttribute('data-row', '10001')
  await openFilters(page)
  const issues = page.getByTestId('filter-issue')
  await expect(issues.locator('option[value=""]')).toHaveText('All issues (200)')
  await expect(issues.locator('option[value="manager"]')).toHaveText('No hiring manager (200)')
  await page.getByTestId('select-all-manager').check()
  await page.getByTestId('assign-manager').selectOption({ label: 'Avery' })
  await expect(page.getByTestId('apply-manager')).toHaveText('Assign 200 selected')
  await page.getByTestId('apply-manager').click()
  await expect(page.getByTestId('candidate-row')).toHaveCount(0)
  await page.getByTestId('managers-tab').click()
  await expect(managers.first()).toContainText('5,100 for follow-up')
  await page.getByRole('button', { name: 'Undo last change' }).click()
  await expect(page.getByTestId('review-toggle')).toHaveText('Review 200 unassigned')
  await page.getByTestId('candidates-tab').click()
  await expect(page.getByTestId('group-fixes')).toHaveCount(0)
  const pages = page.getByRole('navigation', {name: /Candidate pages/})
  await expect(pages).toContainText('10,000 of 10,000 records')
  await pages.getByLabel('Last page').click()
  await expect(page.getByTestId('candidate-row').last()).toHaveAttribute('data-row','10001')
  expect(elapsed, 'local performance target in milliseconds').toBeLessThan(5000)
})

test('10,000 rows across 100 managers support direct navigation and copy tracking', async ({ openApp, page }) => {
  await useTestClipboard(page)
  await openApp()
  const byId = (id: string) => page.getByTestId(id)
  await byId('date').fill(date)
  const statuses = ['New candidate','Send Assessment','Assessment Completed','Interview Requested','Interview Scheduled','Offer Sent','Rejected']
  const records = Array.from({length: 10000}, (_, i) => {
    const owner = i < 100 ? i : Math.floor(100 * ((i - 100) / 9900) ** 2)
    const unassigned = i >= 100 && i % 50 === 0
    const manager = unassigned ? '' : 'Manager ' + String(owner).padStart(3, '0')
    const status = unassigned || i < 100 ? 'New candidate' : statuses[i % 7]
    const day = unassigned || i < 100 ? '01' : i % 4 ? '12' : '29'
    return ['Applicant ' + i, 'person' + i + '@example.com', i % 2 ? 'Plumber' : 'Technician', manager, status, '2026-11-' + day].join(',')
  })
  const buffer = Buffer.from([header,...records].join('\r\n'))
  const start = performance.now()
  await byId('file').setInputFiles({name:'many-managers.csv',buffer,mimeType:'text/csv'})
  await expect(byId('copy-body')).toBeEnabled()
  const elapsed = Math.round(performance.now() - start)
  console.log('100 managers, 10,000 rows to usable results: ' + elapsed + ' ms')
  expect(elapsed).toBeLessThan(5000)
  await expect(byId('manager')).toHaveCount(100)
  await byId('manager-search').fill('087')
  await byId('manager-search').press('Enter')
  expect(await copyText(page,'subject')).toContain('Manager 087')
  const {plain,html} = await copyEmail(page)
  expect(plain).toContain('attached spreadsheet')
  const data = await spreadsheet(page,'Manager-087-' + date + '.csv')
  expect(data.some(([name,job]) => name === 'Applicant 87' && job === 'Plumber')).toBe(true)
  await byId('manager-search').clear()
  await page.getByRole('button',{name:'Copied',exact:true}).click()
  await expect(byId('manager')).toHaveCount(1)
  await page.getByRole('button',{name:'Remaining'}).click()
  await expect(byId('manager')).toHaveCount(99)
  await byId('review-toggle').click()
  await expect(byId('review-tab')).toHaveAttribute('aria-pressed', 'true')
  await expect(byId('group-fixes')).toBeVisible()
  await expect(page.getByLabel('Candidate pages')).toContainText('198 of 198 records')
  await byId('candidates-tab').click()
  await openFilters(page)
  await byId('filter-outcome').selectOption('included')
  await expect(byId('group-fixes')).toHaveCount(0)
  await byId('candidate-search').fill('#101')
  await expect(byId('candidate-row')).toHaveCount(1)
  await byId('candidate-row').getByText('Manager 099').click()
  await expect(byId('subject')).toHaveValue(/Manager 099/)
  await byId('candidates-tab').click()
  await expect(byId('candidate-search')).toHaveValue('#101')
  await byId('managers-tab').click()
  await page.setViewportSize({ width:390, height:844 })
  await byId('manager-picker').click()
  await byId('manager-search').fill('087')
  await byId('manager-search').press('Enter')
  await expect(byId('copy-body')).toContainText('Body copied')
  expect(await rendersHtml(byId('body'),html)).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
