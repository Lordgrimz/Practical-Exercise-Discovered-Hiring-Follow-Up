import { cpus, platform, release } from 'node:os'
import { test, expect, content, copyText, useTestClipboard, date, header } from './offline'

test('10,000 applications stay accessible to the last row and the last copied entry', async ({ openApp, page, browser }) => {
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
    const copied = await copyText(page, 'body')
    expect(copied).toBe(await content(page.getByTestId('body')))
    const ids = [...copied.matchAll(/^Applicant (\d+) · Technician$/gm)].map(match => Number(match[1]))
    expect(ids).toEqual(Array.from({length: 4900}, (_, i) => i * 2 + index))
    expect(copied.match(/Review the application and record the next step\./g)).toHaveLength(4900)
  }
  await page.getByTestId('review-toggle').click()
  const reviewPages = page.getByRole('navigation', {name: /Held records pages/})
  await expect(reviewPages).toContainText('200 rows')
  await reviewPages.getByLabel('Last page').click()
  await expect(page.getByTestId('review-row').last()).toHaveAttribute('data-row', '10001')
  await page.getByTestId('outcomes-toggle').click()
  const pages = page.getByRole('navigation', {name: /Outcomes pages/})
  await expect(pages).toContainText(/10,?000 rows/)
  await pages.getByLabel('Last page').click()
  await expect(page.getByTestId('outcome-row').last()).toHaveAttribute('data-row','10001')
  expect(elapsed, 'local performance target in milliseconds').toBeLessThan(5000)
})
