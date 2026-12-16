import { readFile } from 'node:fs/promises'
import { test, expect, content, loadSample, date, sample, useTestClipboard, openFilters, copyText, copyEmail, rendersHtml, csv, header } from './offline'
import expected from '../fixtures/sample-expected.json' with { type: 'json' }
import type { Page } from '@playwright/test'

test('the standalone file opens offline and accepts a local CSV', async ({ openApp, page }) => {
  await openApp()
  await expect(page.getByTestId('file')).toHaveAttribute('type', 'file')
  await expect(page.getByTestId('date')).toBeVisible()
  await expect(page.getByTestId('manager')).toHaveCount(0)
})

const manager = (page: Page, name: string) => page.getByTestId('manager').filter({hasText: name})
const field = (page: Page, status: string) => page.locator(`[data-testid="threshold"][data-status="${status}"]`)

const entries = {
  'Dana Wu': ['Omar Patel', 'Ivan Santos', 'Lena Smith', 'Kai Lopez', 'Sam Santos', 'Ana Patel', 'Pia Patel', 'Dev Garcia', 'Carla Garcia', 'Ana Kim', 'Nia Brown', 'Tara Lee'],
  'Mike Torres': ['Kai Brown', 'Lena Lee', 'Rosa Lopez', 'Hana Lee'],
}
/** Reply-sized questions in each sample draft: Dana rows 20 and 46, Mike rows 3, 4, 6 & 48, 24 & 25. */
const questionCount = { 'Dana Wu': 2, 'Mike Torres': 4 }
const replySaves = (page: Page) => page.locator('[data-testid^="reply-save-"]')
  .evaluateAll(list => list.map(b => Number(b.getAttribute('data-testid')!.replace('reply-save-', ''))))

test('View shows the selected email and shares copy progress with the inbox', async ({ openApp, page }) => {
  await useTestClipboard(page)
  await openApp()
  await loadSample(page)
  await page.getByText('Record breakdown', { exact: true }).click()
  await expect(page.getByText('16 for follow-up · 18 unresolved · 8 waiting · 4 closed · 1 duplicate')).toBeVisible()
  const view = page.getByRole('button', { name: 'View', exact: true })
  await view.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toHaveAccessibleName('Dana Wu')
  await expect(dialog.getByLabel('Subject')).toHaveValue(await content(page.getByTestId('subject')))
  const {html} = await copyEmail(page, 'view-copy-body')
  expect(await rendersHtml(dialog.getByLabel('Body'), html)).toBe(true)
  expect(await rendersHtml(page.getByTestId('body'), html)).toBe(true)
  await expect(dialog.getByRole('button', { name: 'Body copied' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(view).toBeFocused()
  await expect(page.getByTestId('copy-body')).toHaveText('Body copied')
  await manager(page, 'Mike Torres').click()
  await page.setViewportSize({ width: 390, height: 844 })
  await view.click()
  await expect(dialog).toHaveAccessibleName('Mike Torres')
  expect(await content(dialog.getByLabel('Body'))).toBe(await content(page.getByTestId('body')))
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(dialog).toBeHidden()
})

test('both messages can be copied immediately and include only the correct applications', async ({ openApp, page }) => {
  await useTestClipboard(page)
  await openApp()
  await loadSample(page)
  await expect(page.getByTestId('manager')).toHaveCount(2)
  await expect(page.getByTestId('candidate-row')).not.toBeVisible()
  for (const name of ['Dana Wu', 'Mike Torres'] as const) {
    if (name === 'Mike Torres') await manager(page, name).click()
    const subject = await copyText(page, 'subject')
    expect(subject).toBe(await content(page.getByTestId('subject')))
    expect(subject).toContain(`${name} · ${entries[name].length} applications · ${questionCount[name]} questions · November 30, 2026`)
    const {plain:body, html} = await copyEmail(page)
    expect(await rendersHtml(page.getByTestId('body'), html)).toBe(true)
    expect(body).toContain('Follow-up needed')
    expect(body).toContain(`Please confirm (${questionCount[name]})`)
    expect(body).not.toMatch(/@example|held for review|Hana Nguyen/)
    // Questions come first; the follow-up lists never include a question's candidate.
    expect(body.split('Follow-up needed')[1]).not.toMatch(/Tara Reyes|Carla Nguyen|Quinn Santos|Pia Lee/)
    const names = [...body.matchAll(/^- (.+?) · .+ · \d+ days? in status$/gm)].map(match => match[1])
    expect(names).toEqual(entries[name])
    expect(body.split('Please verify')[0].match(/ · \d+ days? in status/g)).toHaveLength(expected[name].followUp.length)
    expect(body.split('Please verify')[1].match(/ · \d+ days? in status/g)).toHaveLength(expected[name].verify.length)
    // Every sample exclusion with a manager is a safe question, so there is no private exclusion preview.
    const exclusions = page.getByRole('region', { name: 'Excluded applications', exact: true })
    await expect(exclusions.getByTestId('enter-replies')).toBeVisible()
    await expect(exclusions).toContainText(`${questionCount[name]} questions in this draft`)
    await expect(exclusions.getByRole('button', { name: /excluded$/ })).toHaveCount(0)
    await expect(exclusions.getByTestId('held-link')).toHaveCount(0)
  }
  await page.getByTestId('enter-replies').click()
  await expect(page.getByTestId('review-tab')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('route-questions')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('reply-manager')).toHaveValue('Mike Torres')
  expect(await replySaves(page)).toEqual([3, 4, 6, 24])
  await page.getByTestId('route-all').click()
  await expect(page.getByTestId('route-all')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('candidate-row')).toHaveCount(18)
  await page.getByTestId('managers-tab').click()
  await page.setViewportSize({width: 390, height: 844})
  expect(await content(page.getByTestId('subject'))).toContain('Mike Torres')
  await expect(page.getByTestId('copy-body')).toContainText(/body copied/i)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

for (const [timezoneId, today] of [['America/New_York','2026-11-29'], ['Pacific/Auckland','2026-11-30']]) {
  test.describe(timezoneId, () => {
    test.use({ timezoneId })
    test('local default and explicitly selected dates survive time zone shifts', async ({ page, openApp }) => {
      await page.clock.setFixedTime(new Date('2026-11-30T02:00:00Z'))
      await openApp()
      await expect(page.getByTestId('date')).toHaveValue(today)
      await loadSample(page)
      expect(await content(page.getByTestId('subject'))).toContain('November 30, 2026')
      expect(await content(page.getByTestId('body'))).toContain('Ivan Santos · Office Assistant · 4 days in status')
    })
  })
}


test('all 47 spreadsheet rows have the expected outcome, including omitted records', async ({ openApp, page }) => {
  await openApp()
  await loadSample(page)
  await page.getByTestId('candidates-tab').click()
  const outcomes = page.getByTestId('candidate-row')
  await expect(outcomes).toHaveCount(47)
  const observed = await outcomes.evaluateAll(rows => rows.map(row => [
    row.getAttribute('data-row'), [row.getAttribute('data-outcome'), row.getAttribute('data-priority')].filter(Boolean).join('-'),
  ]))
  const known: Record<string, string> = {}
  for (const [label, rows] of Object.entries({
    included: [...expected['Dana Wu'].followUp, ...expected['Dana Wu'].verify, ...expected['Mike Torres'].followUp, ...expected['Mike Torres'].verify],
    'held-high': expected.high, 'held-medium': expected.medium, 'held-low': expected.low,
    below: expected.below, closed: expected.closed, duplicate: expected.duplicate,
  })) {
    for (const row of rows) known[row] = label
  }
  expect(Object.fromEntries(observed)).toEqual(known)
})

async function openSettings(page: Page) {
  if (!(await page.getByTestId('apply').isVisible())) await page.getByTestId('settings').click()
}

async function restore(page: Page) {
  await openSettings(page)
  await page.getByTestId('reset').click()
  await page.getByTestId('apply').click()
}

async function wording(page: Page) {
  await openSettings(page)
  await page.getByTestId('wording').click()
}

test('native dialogs dismiss on backdrop clicks and keep inside clicks and edge-crossing drags open', async ({ openApp, page }) => {
  await openApp()
  await loadSample(page)
  const settings = page.getByTestId('settings')
  const view = page.getByRole('button', { name: 'View', exact: true })
  const dialog = page.getByRole('dialog')
  const assessment = field(page, 'Assessment Completed')
  const initialBody = await content(page.getByTestId('body'))
  let initialWait = ''
  for (const opener of [settings, view]) {
    await opener.click()
    await expect(dialog).toBeVisible()
    if (opener === settings) {
      initialWait = await assessment.inputValue()
      await assessment.fill('21')
    }
    const box = (await dialog.boundingBox())!
    const inside = { x: box.x + 8, y: box.y + 8 }
    const outside = { x: 2, y: 2 }
    await page.mouse.click(inside.x, inside.y)
    await expect(dialog).toBeVisible()
    for (const [start, end] of [[inside, outside], [outside, inside]]) {
      await page.mouse.move(start.x, start.y)
      await page.mouse.down()
      await page.mouse.move(end.x, end.y)
      await page.mouse.up()
      await expect(dialog).toBeVisible()
    }
    await page.mouse.click(outside.x, outside.y)
    await expect(dialog).toBeHidden()
    await expect(opener).toBeFocused()
  }
  expect(await content(page.getByTestId('body'))).toBe(initialBody)
  await settings.click()
  await expect(assessment).toHaveValue(initialWait)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(settings).toBeFocused()
})

test('waiting periods and reusable wording update drafts and are the only saved data', async ({ openApp, page }) => {
  await useTestClipboard(page)
  await openApp()
  await loadSample(page)
  await copyText(page, 'body')
  await expect(manager(page, 'Dana Wu')).toContainText(/body copied/i)
  await openSettings(page)
  await expect(page.getByTestId('threshold')).toHaveCount(6)
  const assessment = field(page, 'Assessment Completed')
  await assessment.fill('-1')
  await page.getByTestId('apply').click()
  await expect(page.getByRole('alert').first()).toBeVisible()
  await expect(page.getByRole('dialog')).toBeVisible()
  await assessment.fill('7')
  await page.getByTestId('apply').click()
  await expect(manager(page, 'Dana Wu')).toContainText('Not copied')
  expect(await content(page.getByTestId('body'))).not.toContain('Ivan Santos')
  expect(await content(page.getByTestId('subject'))).toContain('10 applications')
  await openSettings(page)
  await assessment.fill('9')
  await wording(page)
  await page.getByTestId('greeting').fill('Good morning {Manager},')
  await page.getByTestId('apply').click()
  expect(await content(page.getByTestId('body'))).toContain('Good morning Dana Wu,')
  await manager(page,'Mike Torres').click()
  expect(await content(page.getByTestId('body'))).toContain('Good morning Mike Torres,')
  expect(await content(page.getByTestId('subject'))).toContain('4 applications')
  await expect(page.getByTestId('review-toggle')).toHaveText('Review 10 unassigned')
  await page.getByTestId('candidates-tab').click()
  for (const row of [10, 18]) await expect(page.locator(`[data-testid="candidate-row"][data-row="${row}"]`)
    .getByText('No hiring manager · Weekly review', { exact: true })).toBeVisible()
  const saved = await page.evaluate(() => ({...localStorage}))
  expect(Object.keys(saved)).toHaveLength(1)
  const [key] = Object.keys(saved)
  const preferences = JSON.parse(saved[key])
  expect(Object.keys(preferences).sort()).toEqual(['template', 'thresholds', 'version'])
  expect(Object.keys(preferences.template).sort()).toEqual(['greeting', 'introduction', 'signoff', 'subject'])
  expect(Object.keys(preferences.thresholds)).toHaveLength(6)
  expect(saved[key]).not.toMatch(/Dana Wu|Mike Torres|example\.com|Santos|2026-11-30|Omar Patel/)
  await page.evaluate(() => localStorage.setItem('unrelated', 'keep'))
  await page.reload()
  await expect(page.getByTestId('manager')).toHaveCount(0)
  await openSettings(page)
  await expect(assessment).toHaveValue('9')
  await wording(page)
  await expect(page.getByTestId('greeting')).toHaveValue('Good morning {Manager},')
  await page.getByTestId('reset').click()
  await expect(page.getByTestId('greeting')).toHaveValue('Hi {Manager},')
  await page.getByTestId('cancel-settings').click()
  await expect(page.getByTestId('settings')).toBeFocused()
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe(saved[key])
  await restore(page)
  expect(await page.evaluate(() => ({...localStorage}))).toEqual({unrelated:'keep'})
  await loadSample(page)
  expect(await content(page.getByTestId('subject'))).toContain('12 applications')
  await page.evaluate(k => localStorage.setItem(k,'{broken'), key)
  await page.reload()
  await openSettings(page)
  await expect(assessment).toHaveValue('2')
  await expect(page.getByText(/built-in defaults/i).first()).toBeVisible()
})

test('email wording previews the selected manager and staged waits before applying', async ({ openApp, page }) => {
  await useTestClipboard(page)
  await openApp()
  await loadSample(page)
  await manager(page, 'Mike Torres').click()
  await openSettings(page)
  await field(page, 'Assessment Completed').fill('7')
  await wording(page)

  const picker = page.getByLabel('Preview manager')
  const previewSubject = page.getByLabel('Preview subject')
  const previewBody = page.getByRole('document', { name: 'Preview body' })
  await expect(picker).toHaveValue('Mike Torres')
  await expect(previewSubject).toHaveValue('Follow-up — Mike Torres · 4 applications · 4 questions · November 30, 2026')
  await picker.selectOption('Dana Wu')
  await expect(previewSubject).toHaveValue('Follow-up — Dana Wu · 10 applications · 2 questions · November 30, 2026')
  await expect(previewBody).not.toContainText('Ivan Santos')

  const subject = page.getByTestId('template-subject')
  await subject.fill('{Date} / {Applications}')
  await page.getByTestId('apply').click()
  await expect(page.getByRole('alert')).toHaveText('Add {Manager} to the subject.')
  await subject.press('End')
  await subject.press('Space')
  await subject.press('/')
  await subject.press('Space')
  await page.getByRole('button', { name: '{Manager}', exact: true }).click()
  await expect(subject).toBeFocused()
  await expect(previewSubject).toHaveValue('November 30, 2026 / 10 applications · 2 questions / Dana Wu')
  await expect(previewSubject).toHaveAttribute('readonly', '')

  const introduction = page.getByTestId('template-introduction')
  await introduction.fill('Review COUNT, please. <b>Thanks</b>')
  await introduction.evaluate((control: HTMLTextAreaElement) => control.setSelectionRange(7, 12))
  await page.getByRole('button', { name: '{Applications}', exact: true }).click()
  await expect(introduction).toHaveValue('Review {Applications}, please. <b>Thanks</b>')
  await expect(introduction).toBeFocused()
  expect(await introduction.evaluate((control: HTMLTextAreaElement) => control.selectionStart)).toBe(21)
  await expect(previewBody).toContainText('Review 10 applications · 2 questions, please. <b>Thanks</b>')
  await expect(previewBody.locator('b')).toHaveCount(0)
  const html = await previewBody.innerHTML()
  const renderedSubject = await previewSubject.inputValue()

  await page.getByTestId('apply').click()
  await manager(page, 'Dana Wu').click()
  await expect(page.getByTestId('subject')).toHaveValue(renderedSubject)
  expect(await page.getByTestId('body').innerHTML()).toBe(html)
  const copied = await copyEmail(page)
  expect(copied.plain).toContain('Review 10 applications · 2 questions, please. <b>Thanks</b>')
  expect(await rendersHtml(page.getByTestId('body'), copied.html)).toBe(true)
})

test('email wording has a fictional example on a narrow screen without drafts', async ({ openApp, page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await openApp()
  await wording(page)
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('Fictional example')).toBeVisible()
  await expect(dialog.getByLabel('Preview manager')).toHaveCount(0)
  await expect(dialog.getByLabel('Preview subject')).toHaveValue(/Alex Morgan · 2 applications/)
  const greeting = page.getByTestId('greeting')
  await greeting.fill('For ')
  await greeting.press('Tab')
  const insert = page.getByRole('button', { name: '{Manager}', exact: true })
  await expect(insert).toBeFocused()
  await insert.press('Enter')
  await expect(greeting).toHaveValue('For {Manager}')
  await expect(dialog.getByRole('document', { name: 'Preview body' })).toContainText('For Alex Morgan')
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.getByTestId('cancel-settings').click()
  await wording(page)
  await expect(greeting).toHaveValue('Hi {Manager},')
})

test('missing storage and denied clipboard leave the preview usable', async ({ page, openApp }) => {
  await useTestClipboard(page, true)
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
    get() { throw new DOMException('Disabled', 'SecurityError') },
  }))
  await openApp()
  await loadSample(page)
  await expect(page.getByText(/storage is unavailable/i).first()).toBeVisible()
  await wording(page)
  await page.getByTestId('greeting').fill('Hello {Manager},')
  await page.getByTestId('apply').click()
  const body = await content(page.getByTestId('body'))
  expect(body).toContain('Hello Dana Wu')
  await page.getByTestId('copy-body').click()
  await expect(manager(page,'Dana Wu')).toContainText('Not copied')
  const preview = page.getByTestId('body')
  await expect(preview).toBeFocused()
  expect(await preview.evaluate(el => {
    const selection = getSelection()
    return selection?.rangeCount === 1 && selection.getRangeAt(0).cloneContents().textContent === el.textContent
  })).toBe(true)
})

test('an invalid replacement never leaves previous drafts accessible', async ({ openApp, page }) => {
  await openApp()
  await loadSample(page)
  for (const text of ['', header, 'Candidate Name,Job Title\nChris,Assistant', header + '\n"Unclosed']) {
    await page.getByTestId('file').setInputFiles(csv(text))
    await expect(page.getByRole('alert').first()).toBeVisible()
    await expect(page.getByTestId('copy-body')).toHaveCount(0)
    await expect(page.getByText(/Dana Wu/)).toHaveCount(0)
  }
  // A missing date with a known manager becomes a question, so the draft can be copied.
  await page.getByTestId('file').setInputFiles(csv(header+'\nTina,t@example.com,Plumber,Steve,Interview Requested,'))
  await expect(manager(page, 'Steve')).toContainText(/0 for follow-up\s*1 question/)
  await expect(page.getByTestId('copy-body')).toHaveCount(1)
  await expect(page.getByTestId('held-link')).toHaveCount(0)
  await page.getByTestId('enter-replies').click()
  expect(await replySaves(page)).toEqual([2])
  await page.getByTestId('route-all').click()
  await expect(page.getByTestId('candidate-row')).toHaveCount(1)
})




test('only unchanged copies survive settings, and reverting cannot resurrect old progress', async ({ openApp, page }) => {
  await useTestClipboard(page)
  await openApp()
  await loadSample(page)
  await copyText(page,'body')
  await manager(page,'Mike Torres').click()
  await copyText(page,'body')
  await openSettings(page)
  // Only Dana has offers. The wait in her draft changes even with identical membership.
  await field(page,'Offer Sent').fill('6')
  await page.getByTestId('apply').click()
  await expect(manager(page,'Mike Torres')).toContainText('Body copied')
  await expect(manager(page,'Dana Wu')).toContainText('Not copied')
  await expect(manager(page,'Dana Wu')).toContainText('12 for follow-up')
  await openSettings(page)
  await page.getByTestId('reset').click()
  await page.getByTestId('apply').click()
  await expect(manager(page,'Dana Wu')).toContainText('Not copied')
  await expect(manager(page,'Mike Torres')).toContainText('Body copied')
  await wording(page)
  await page.getByTestId('template-subject').fill('Weekly check — {Manager} · {Applications} · {Date}')
  await page.getByTestId('apply').click()
  await expect(manager(page,'Mike Torres')).toContainText('Body copied')
  await wording(page)
  await page.getByTestId('greeting').fill('Hello')
  await page.getByTestId('apply').click()
  await expect(manager(page,'Mike Torres')).toContainText('Not copied')
  await copyText(page,'body')
  await page.getByTestId('date').fill('')
  await expect(page.getByTestId('copy-body')).toHaveCount(0)
  await page.getByTestId('date').fill(date)
  await expect(manager(page,'Mike Torres')).toContainText('Not copied')
})

test('failed writes warn and retain settings in the running page', async ({ openApp, page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Quota', 'QuotaExceededError') }
  })
  await openApp()
  await loadSample(page)
  await wording(page)
  await page.getByTestId('greeting').fill('Welcome {Manager},')
  await page.getByTestId('apply').click()
  await expect(page.getByText(/may not persist/).first()).toBeVisible()
  await expect(page.getByTestId('body')).toHaveText(/^Welcome Dana Wu/)
  await page.reload()
  await wording(page)
  await expect(page.getByTestId('greeting')).toHaveValue('Hi {Manager},')
})

test('late clipboard completion cannot mark a replacement report copied', async ({ openApp, page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator,'clipboard',{
    value: { writeText: () => new Promise<void>(resolve => {
      document.addEventListener('release', () => resolve(), {once:true})
    }) },
  }))
  await openApp()
  await loadSample(page)
  await page.getByTestId('copy-body').click()
  await page.getByTestId('file').setInputFiles(sample)
  await expect(page.getByTestId('body')).toBeVisible()
  await page.evaluate(() => document.dispatchEvent(new Event('release')))
  await expect(manager(page,'Dana Wu')).toContainText('Not copied')
})

test('interleaved conflicts stay together across a page boundary', async ({ openApp, page }) => {
  await openApp()
  await page.getByTestId('date').fill(date)
  const records = Array.from({length:49},(_,i) => 'Test ' + i + ',t' + i + '@example.com,Tech,Blair,Offer Sent,')
  records.push('Alex,a@example.com,Tech,Blair,New candidate,2026-11-15',
    'Other,o@example.com,Tech,Blair,Offer Sent,',
    'Alex,a@example.com,Tech,Blair,Offer Sent,2026-11-25')
  await page.getByTestId('file').setInputFiles(csv([header,...records].join('\n')))
  await expect(page.getByTestId('review-toggle')).toHaveText('Review 51 questions')
  await page.getByTestId('review-toggle').click()
  await expect(page.getByTestId('route-questions')).toHaveAttribute('aria-pressed', 'true')
  await page.getByTestId('route-all').click()
  await expect(page.getByTestId('candidate-row')).toHaveCount(49)
  await page.getByLabel('Next page').click()
  expect(await page.getByTestId('candidate-row').evaluateAll(rows => rows.map(r => r.getAttribute('data-row')))).toEqual(['51','53','52'])
})

test('native clipboard pastes both messages into a separate local text field', async ({ openApp, page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const started = performance.now()
  await openApp()
  const imported = performance.now()
  await page.getByTestId('file').setInputFiles(sample)
  await expect(page.getByTestId('body')).toBeVisible()
  await page.getByTestId('date').fill(date)
  await expect(page.getByRole('button', { name: 'Review 10 unassigned', exact: true })).toBeVisible()
  await expect(manager(page, 'Dana Wu')).toContainText('12 for follow-up')
  console.log('Offline open through sample results (automated): ' + Math.round(performance.now()-started) + ' ms')
  const editor = await context.newPage()
  await editor.setContent('<textarea aria-label="Plain text"></textarea><div contenteditable="true"></div>')
  for (const name of ['Dana Wu','Mike Torres']) {
    await page.bringToFront()
    await manager(page,name).click()
    for (const kind of ['subject','body']) {
      const preview = page.getByTestId(kind)
      if (kind === 'subject') await expect(preview).toHaveAttribute('readonly','')
      const expectedText = await content(preview)
      await page.getByTestId('copy-'+kind).click()
      await expect(page.getByTestId('copy-'+kind)).toContainText(/copied/i)
      await editor.bringToFront()
      await editor.locator('textarea').fill('')
      await editor.locator('textarea').press('Control+v')
      if (kind === 'subject') await expect(editor.locator('textarea')).toHaveValue(expectedText)
      else {
        const pasted = await editor.locator('textarea').inputValue()
        expect(pasted.replace(/^- /gm, '').replace(/\s+/g,' ')).toBe(expectedText.replace(/\s+/g,' '))
        const rich = editor.locator('div[contenteditable]')
        await rich.fill('')
        await rich.press('Control+v')
        // Question titles come first, then one bold name per follow-up application.
        const key = name as keyof typeof entries
        const bold = await rich.locator('li strong').allTextContents()
        expect(bold).toHaveLength(questionCount[key] + entries[key].length)
        expect(bold.slice(questionCount[key])).toEqual(entries[key])
        await expect(rich.locator('h2')).toHaveCount(3)
        await expect(rich.locator('h2').first()).toHaveText(`Please confirm (${questionCount[key]})`)
      }
      await page.bringToFront()
    }
  }
  console.log('Sample selection through four verified pastes (automated): ' + Math.round(performance.now()-imported) + ' ms')
})



test('a clean week with nothing due has no copy buttons, and malformed rows display the original fields', async ({ page, openApp }) => {
  await openApp()
  await page.getByTestId('date').fill(date)
  await page.getByTestId('file').setInputFiles('tests/fixtures/no-stuck.csv')
  await expect(page.getByTestId('manager')).toHaveCount(2)
  await expect(page.getByTestId('copy-body')).toHaveCount(0)
  await page.getByTestId('review-tab').click()
  await expect(page.getByText('No corrections needed')).toBeVisible()
  await expect(page.getByTestId('download-unresolved')).toBeDisabled()
  await page.getByRole('button', { name: 'Review summary' }).click()
  await expect(page.locator('#review-summary')).not.toContainText('Download the corrected CSV')
  await page.getByTestId('file').setInputFiles('tests/fixtures/messy.csv')
  await page.getByTestId('review-toggle').click()
  await expect(page.getByTestId('candidate-row')).toHaveCount(9)
  for (const [row, text] of [[12,'Ivy Jones'],[13,'expected 7'],[6,'<script>alert(1)</script>']] as const) {
    await page.getByLabel('Details for row ' + row, {exact:true}).click()
    await expect(page.locator('#candidate-details-' + row)).toContainText(text)
  }
  await page.getByTestId('managers-tab').click()
  await expect(page.getByTestId('body')).not.toHaveText(/Ivy Jones|Jo King|<script>/)
})

test('tagged fields have separate issue filters and only trusted managers receive drafts', async ({ openApp, page }) => {
  await useTestClipboard(page)
  await openApp()
  await page.getByTestId('date').fill(date)
  await page.getByTestId('file').setInputFiles(csv([
    header,
    '<b>Dee</b>,dee@example.com,Driver,Lee,New candidate,2026-11-20',
    'Pat,<i>pat@example.com</i>,Driver,Lee,New candidate,2026-11-20',
    'Tim,tim@example.com,<b>Painter</b>,Lee,New candidate,2026-11-20',
    'Kay,kay@example.com,Driver,<b>Lee</b>,New candidate,2026-11-20',
    "O'Neil,oneil@example.com,A&B,Lee,New candidate,2026-11-20",
  ].join('\n')))
  await expect(page.getByTestId('manager')).toHaveCount(1)
  await expect(manager(page, 'Lee')).toContainText('3 excluded')
  await expect(page.getByTestId('review-toggle')).toHaveText('Review 4 excluded')
  const { plain, html } = await copyEmail(page)
  expect(plain).toContain("O'Neil · A&B")
  for (const body of [plain, html]) expect(body).not.toMatch(/Dee|Pat|Tim|Kay|Painter/)
  await page.getByTestId('review-toggle').click()
  await openFilters(page)
  const row = page.getByTestId('candidate-row')
  for (const [field, value] of [
    ['candidate name', '<b>Dee</b>'], ['email', '<i>pat@example.com</i>'],
    ['job title', '<b>Painter</b>'], ['hiring manager', '<b>Lee</b>'],
  ]) {
    await page.getByTestId('filter-issue').selectOption({ label: 'Invalid ' + field + ' (1)' })
    await expect(row).toHaveCount(1)
    await expect(row).toContainText('Invalid ' + field)
    const number = await row.getAttribute('data-row')
    await page.getByLabel('Details for row ' + number, { exact: true }).click()
    const details = page.locator('#candidate-details-' + number)
    await expect(details).toContainText(value)
    await expect(details.locator('b, i, script')).toHaveCount(0)
  }
})

async function correctedStatus() {
  const messy = await readFile('tests/fixtures/messy.csv', 'utf8')
  return messy.replace('<script>alert(1)</script>', 'New candidate')
}

test('repairing only the status leaves the tagged name excluded on reimport', async ({ openApp, page }) => {
  await useTestClipboard(page)
  await openApp()
  await page.getByTestId('date').fill(date)
  const file = page.getByTestId('file')
  await file.setInputFiles('tests/fixtures/messy.csv')
  await page.getByTestId('review-toggle').click()
  const row = page.locator('[data-testid="candidate-row"][data-row="6"]')
  await expect(row).toContainText('Unknown status · Invalid candidate name')
  await expect(row).toContainText('<script>alert(1)</script>')
  await expect(row.locator('b, script')).toHaveCount(0)
  await file.setInputFiles(csv(await correctedStatus()))
  await manager(page, 'Mike Torres').click()
  const { plain, html } = await copyEmail(page)
  for (const body of [plain, html]) expect(body).not.toContain('Dee')
  await page.getByTestId('review-toggle').click()
  await expect(row).toContainText('Invalid candidate name')
  await expect(row).not.toContainText('Unknown status')
  await expect(row).toContainText('Correct the candidate name')
})

test('correcting both fields on reimport adds Dee only to Mike’s email', async ({ openApp, page }) => {
  await useTestClipboard(page)
  await openApp()
  await page.getByTestId('date').fill(date)
  const file = page.getByTestId('file')
  const statusOnly = await correctedStatus()
  await file.setInputFiles(csv(statusOnly))
  await expect(page.getByTestId('review-toggle')).toHaveText('Review 9 excluded')
  await file.setInputFiles(csv(statusOnly.replace('<b>Dee</b>', 'Dee')))
  await expect(page.getByTestId('review-toggle')).toHaveText('Review 8 excluded')
  await manager(page, 'Dana Wu').click()
  await expect(page.getByTestId('body')).not.toContainText('Dee')
  await manager(page, 'Mike Torres').click()
  const { plain, html } = await copyEmail(page)
  expect(plain).toContain('Dee · Plumber')
  expect(html).toContain('<strong>Dee</strong>')
  expect(await rendersHtml(page.getByTestId('body'), html)).toBe(true)
})

test('each wait changes only its status, and each wording field changes only its own text', async ({openApp,page}) => {
  await openApp()
  await page.getByTestId('date').fill(date)
  const statuses = ['New candidate','Send Assessment','Assessment Completed','Interview Requested','Interview Scheduled','Offer Sent']
  const rows = statuses.map((status,i) => 'Applicant ' + i + ',case' + i + '@example.com,Tech,Lee,' + status + ',2026-11-22')
  await page.getByTestId('file').setInputFiles(csv([header,...rows].join('\n')))
  const body = page.getByTestId('body')
  await expect(body).toBeVisible()
  const original = await content(body)
  const subject = await content(page.getByTestId('subject'))
  for (const status of statuses) {
    await openSettings(page)
    await field(page,status).fill('8')
    await page.getByTestId('apply').click()
    const included = await content(body)
    const verification = included.split('Please verify')[1].replace(/\s+/g, ' ')
    expect(verification).toContain(`${status} · Configured wait 8 days Weekly review.`)
    expect(verification).toContain(`before following up. Applicant ${statuses.indexOf(status)} · Tech · 8 days in status`)
    expect(included.match(/Weekly review\./g)).toHaveLength(1)
    expect(included.match(/ · 8 days in status/g)).toHaveLength(6)
    expect(await content(page.getByTestId('subject'))).toBe(subject)
    await restore(page)
    expect(await content(body)).toBe(original)
  }
  for (const label of ['Subject','Greeting','Introduction','Sign-off']) {
    await wording(page)
    const text = 'Custom ' + label + ' $&'
    await page.getByRole('dialog').getByLabel(label, {exact:true})
      .fill(label === 'Subject' ? text + ' {Manager} · {Applications} · {Date}' : text)
    await page.getByTestId('apply').click()
    const updated = await content(body)
    const head = await content(page.getByTestId('subject'))
    if (label === 'Subject') {
      expect(head).toContain(text)
      expect(updated).toBe(original)
    } else {
      expect(updated).toContain(text)
      expect(head).toBe(subject)
      expect(updated.match(/ · \d+ days? in status/g)).toHaveLength(6)
    }
    await restore(page)
  }
})

test('slow file reads cannot replace a newer import, and reader failure clears the result', async ({openApp,page}) => {
  await page.addInitScript(() => {
    const read = File.prototype.arrayBuffer
    File.prototype.arrayBuffer = async function () {
      if (this.name === 'unreadable.csv') throw new DOMException('Read failed', 'NotReadableError')
      if (this.name === 'slow.csv') await new Promise<void>(resolve => {
        document.addEventListener('finish-read', () => resolve(), {once:true})
      })
      return read.call(this)
    }
  })
  await openApp()
  await page.getByTestId('date').fill(date)
  const old = csv(header+'\nOld,o@example.com,Tech,Blair,New candidate,2026-11-01')
  await page.getByTestId('file').setInputFiles({...old,name:'slow.csv'})
  await page.getByTestId('file').setInputFiles(sample)
  await expect(manager(page,'Dana Wu')).toBeVisible()
  await page.evaluate(() => document.dispatchEvent(new Event('finish-read')))
  await page.getByTestId('review-toggle').click()
  await expect(page.getByTestId('route-assign')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('candidate-row')).toHaveCount(10)
  await page.getByTestId('managers-tab').click()
  await expect(manager(page,'Dana Wu')).toBeVisible()
  await page.getByTestId('file').setInputFiles({...old,name:'unreadable.csv'})
  await expect(page.getByRole('alert')).toContainText('The file could not be read.')
  await expect(page.getByTestId('copy-body')).toHaveCount(0)
})


test('manager exclusions show a bounded preview and open the selected manager in Needs review', async ({ openApp, page }) => {
  await useTestClipboard(page)
  await openApp()
  await page.getByTestId('date').fill(date)
  // Missing emails keep these rows private: they are excluded, never manager questions.
  const held = Array.from({ length: 9 }, (_, i) => `Held Avery ${i},,Tech,Avery,Offer Sent,`)
  await page.getByTestId('file').setInputFiles(csv([header,
    'Included Avery,included@example.com,Tech,Avery,Offer Sent,2026-11-01',
    ...held,
    'Held Blair,,Tech,Blair,Interview Requested,',
  ].join('\n')))

  await expect(manager(page, 'Avery')).toContainText(/1 for follow-up\s*9 excluded/)
  await expect(manager(page, 'Blair')).toContainText(/0 for follow-up\s*1 excluded/)
  for (const name of ['Avery', 'Blair']) await expect(manager(page, name)).not.toContainText('question')
  await expect(page.getByTestId('enter-replies')).toHaveCount(0)
  const exclusions = page.getByRole('region', { name: 'Excluded applications', exact: true })
  const toggle = exclusions.getByRole('button', { name: '9 excluded', exact: true })
  const preview = exclusions.getByRole('region', { name: 'Excluded candidate preview' })
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await toggle.press('Enter')
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(preview.getByRole('listitem')).toHaveCount(8)
  await expect(preview.getByRole('listitem').first()).toContainText(/Held Avery 0.*Offer Sent/)
  await expect(preview.getByRole('listitem').first()).toContainText('Missing email')
  await expect(preview.getByRole('listitem').first()).toContainText('Missing status date')
  await expect(exclusions.getByText('1 more in Needs review')).toBeVisible()

  const { plain, html } = await copyEmail(page)
  expect(plain).toContain('Included Avery')
  expect(plain + html).not.toMatch(/Held Avery|Status Date is blank|Please confirm/)
  await page.getByRole('button', { name: 'View', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Included Avery')
  await expect(dialog).not.toContainText(/excluded|Held Avery|Status Date is blank/)
  await dialog.getByRole('button', { name: 'Close', exact: true }).click()

  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByTestId('manager-picker').click()
  await expect(manager(page, 'Avery')).toContainText(/1 for follow-up\s*9 excluded/)
  await expect(manager(page, 'Blair')).toContainText(/0 for follow-up\s*1 excluded/)
  await manager(page, 'Blair').click()
  await expect(page.getByTestId('copy-body')).toHaveCount(0)
  await exclusions.getByRole('button', { name: '1 excluded', exact: true }).click()
  await expect(preview.getByRole('listitem')).toContainText(/Held Blair.*Interview Requested/)
  await expect(preview.getByRole('listitem')).toContainText('Missing status date')
  await page.getByTestId('held-link').click()
  await expect(page.getByTestId('filter-manager')).toHaveValue('Blair')
  await expect(page.getByTestId('review-tab')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('route-all')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('scope-manager')).toContainText('Blair')
  await expect(page.locator('#candidate-review-title')).toBeFocused()
  await expect(page.getByTestId('filters-toggle')).toHaveAttribute('aria-expanded', 'false')
  const rows = page.getByTestId('candidate-row')
  await expect(rows).toHaveCount(1)
  await expect(rows.getByText('Interview Requested', { exact: true })).toBeVisible()
  await expect(rows).toContainText('Missing status date')
  await expect(rows.locator('.candidate-outcome')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('manager review shows conflicting owners together without inflating the owner count', async ({page,openApp}) => {
  await openApp()
  await page.getByTestId('date').fill(date)
  await page.getByTestId('file').setInputFiles(csv([header,
    'Sam,s@example.com,Tech,Dana,Offer Sent,2026-11-01',
    'Sam,s@example.com,Tech,Mike,Offer Sent,2026-11-01',
    'Joe,j@example.com,Tech,Mike,Offer Sent,',
  ].join('\n')))
  await expect(manager(page, 'Dana')).toContainText('1 excluded')
  await manager(page, 'Dana').click()
  await page.getByTestId('held-link').click()
  await expect(page.getByTestId('candidate-row')).toHaveCount(2)
  await expect(page.getByTestId('candidate-row').last()).toContainText('Mike')
  await page.getByTestId('row-details').last().click()
  await expect(page.locator('#candidate-details-3')).toContainText('Hiring Manager differs')
  await openFilters(page)
  const issues = page.getByTestId('filter-issue')
  await expect(issues.locator('option[value=""]')).toHaveText('All issues (1)')
  await expect(issues.locator('option[value="conflict"]')).toHaveText('Conflicting records (1)')
  await page.getByTestId('scope-manager').click()
  await expect(page.getByTestId('candidate-row')).toHaveCount(3)
  await expect(issues.locator('option[value=""]')).toHaveText('All issues (3)')
  await expect(issues.locator('option[value="conflict"]')).toHaveText('Conflicting records (2)')
  await page.getByTestId('file').setInputFiles(csv(header+'\n,,,,,\n\n""\n'))
  await expect(page.getByText('2 empty records contained no values.')).toBeVisible()
  await expect(page.getByText('1 blank line skipped.')).toBeVisible()
  await expect(page.getByTestId('manager')).toHaveCount(0)
})

test('one manager shortcut opens assignment first and All open rows keeps the priority-ordered review on a narrow screen', async ({openApp,page}) => {
  await openApp()
  await loadSample(page)
  await page.setViewportSize({width:390,height:844})
  const rows = page.getByTestId('candidate-row')
  const excluded = page.getByRole('button', { name: 'Review 10 unassigned', exact: true })
  await expect(page.getByRole('button', { name: /due without a manager/i })).toHaveCount(0)
  await expect(page.getByTestId('review-tab')).toHaveText(/Needs review\s*18/)
  await expect(page.getByRole('navigation', {name:'Report views'}).getByRole('button')).toHaveCount(3)
  await excluded.press('Enter')
  const reviewHeading = page.locator('#candidate-review-title')
  await expect(reviewHeading).toBeFocused()
  await expect(page.getByTestId('review-tab')).toHaveAttribute('aria-pressed','true')
  await expect(page.getByTestId('route-assign')).toHaveAttribute('aria-pressed','true')
  await expect(page.getByTestId('route-assign')).toContainText('10')
  await expect(page.getByTestId('route-questions')).toContainText('6')
  await expect(page.getByTestId('route-all')).toContainText('18')
  await expect(rows).toHaveCount(10)
  expect((await rows.evaluateAll(list => list.map(row => Number(row.getAttribute('data-row'))))).sort((a, b) => a - b))
    .toEqual([8, 10, 18, 21, 22, 28, 32, 35, 40, 45])
  await page.getByTestId('route-all').click()
  await expect(page.getByTestId('group-fixes')).toBeVisible()
  await expect(rows).toHaveCount(18)
  expect(await rows.evaluateAll(list => list.map(row => row.getAttribute('data-row')))).toEqual(
    ['10', '18', '21', '22', '32', '3', '4', '6', '48', '20', '24', '25', '45', '46', '8', '28', '35', '40'],
  )
  await expect(rows.last().getByText('No hiring manager · Still waiting')).toBeVisible()
  await expect(page.getByTestId('filter-quick')).toBeHidden()
  await page.getByRole('button', { name: 'All candidates' }).click()
  await expect(rows).toHaveCount(47)
  await expect(page.getByTestId('filter-quick')).toBeVisible()
  await expect(page.getByTestId('group-fixes')).toHaveCount(0)
  await page.getByTestId('review-tab').press('Enter')
  await expect(reviewHeading).toBeVisible()
  await expect(page.getByTestId('route-assign')).toHaveAttribute('aria-pressed','true')
  await page.getByTestId('route-all').click()
  await expect(rows).toHaveCount(18)
  await openFilters(page)
  const issues = page.getByTestId('filter-issue')
  await page.getByTestId('filter-manager').selectOption({label:'Unassigned (10)'})
  await expect(rows).toHaveCount(10)
  await page.getByTestId('filter-job').selectOption('Electrician')
  await page.getByTestId('filter-status').selectOption('Assessment Completed')
  await expect(rows).toHaveCount(3)
  await expect(issues.locator('option[value=""]')).toHaveText('All issues (3)')
  await expect(issues.locator('option[value="manager"]')).toHaveText('No hiring manager (3)')
  await page.getByTestId('row-details').first().click()
  await expect(page.getByText('How to fix')).toBeVisible()
  expect(await page.locator('.candidate-scroll').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
})

test('review shows weekly checks and due follow-ups ahead of applications still waiting', async ({ openApp, page }) => {
  await openApp()
  await page.getByTestId('date').fill(date)
  const assigned = ',assigned@example.com,Tech,Dana,New candidate,2026-11-01'
  const waiting = 'Waiting,waiting@example.com,Tech,,New candidate,2026-11-30'
  await page.getByTestId('file').setInputFiles(csv([header, assigned, waiting].join('\n')))
  await expect(page.getByRole('button', { name: 'Review 2 excluded' })).toBeVisible()
  await expect(page.getByTestId('urgent')).toHaveCount(0)
  await page.getByTestId('file').setInputFiles(csv([header, assigned, waiting,
    'Weekly,weekly@example.com,Tech,,Assessment Completed,2026-11-22',
    'Due,due@example.com,Tech,,New candidate,2026-11-01',
  ].join('\n')))
  await openSettings(page)
  await page.locator('[data-testid="threshold"][data-status="Assessment Completed"]').fill('9')
  await page.getByTestId('apply').click()
  await page.getByRole('button', { name: 'Review 4 excluded' }).click()
  const rows = page.getByTestId('candidate-row')
  await expect(rows).toHaveCount(4)
  await expect(rows.getByText('No hiring manager · Weekly review')).toBeVisible()
  await expect(rows.getByText('No hiring manager · Follow-up due')).toBeVisible()
  await expect(rows.last()).toHaveAttribute('data-row','3')
  await expect(page.getByTestId('fix-manager')).toContainText('3')
})
