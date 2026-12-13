import { test as base, expect, type Page, type Locator } from '@playwright/test'
import { copyFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export { expect }
export const sample = resolve('sample.csv')
export const date = '2026-11-30'

export const test = base.extend<{ openApp: () => Promise<void> }>({
  openApp: async ({ page, context }, use) => {
    const directory = await mkdtemp(join(tmpdir(), 'discovered-offline-'))
    try {
      const artifact = 'Discovered-Follow-Up.html'
      const file = join(directory, artifact)
      await copyFile(artifact, file)
      const url = pathToFileURL(file).href
      const problems: string[] = []
      await context.setOffline(true)
      await context.route(/^https?:/, route => {
        problems.push('Network request: ' + route.request().url())
        return route.abort()
      })
      page.on('pageerror', error => problems.push(error.message))
      page.on('console', msg => {
        if (msg.type() === 'error') problems.push(msg.text())
      })
      page.on('request', request => {
        if (request.url().startsWith('file:') && request.url() !== url) problems.push(request.url())
      })
      await use(async () => {
        await page.goto(url)
        await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', /connect-src 'none'/)
      })
      expect(problems).toEqual([])
      expect(page.url()).toBe(url)
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  }
})

export async function loadSample(page: Page) {
  await page.getByTestId('date').fill(date)
  await page.getByTestId('file').setInputFiles(sample)
  await expect(page.getByTestId('manager').first()).toBeVisible()
}

/** Opens the candidate Filters disclosure if it is closed. */
export async function openFilters(page: Page) {
  const toggle = page.getByTestId('filters-toggle')
  if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click()
  await expect(page.getByTestId('filter-outcome')).toBeVisible()
}

export function content(locator: Locator) {
  return locator.evaluate(element => element instanceof HTMLTextAreaElement || element instanceof HTMLInputElement
    ? element.value : (element as HTMLElement).innerText)
}

/** Replaces the clipboard. Copies dispatch a 'copied' event with the plain text and keep the HTML in window.copiedHtml. */
export async function useTestClipboard(page: Page, fail = false) {
  await page.addInitScript(deny => {
    const done = (text: string, html: string) => {
      Object.assign(window, { copiedHtml: html })
      document.dispatchEvent(new CustomEvent('copied', {detail:text}))
    }
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          if (deny) throw new DOMException('Clipboard permission denied', 'NotAllowedError')
          done(text, '')
        },
        write: async (items: ClipboardItem[]) => {
          if (deny) throw new DOMException('Clipboard permission denied', 'NotAllowedError')
          if (items.length !== 1) throw new Error('Expected one clipboard item')
          const read = async (type: string) => items[0].types.includes(type) ? (await items[0].getType(type)).text() : ''
          done(await read('text/plain'), await read('text/html'))
        },
      },
    })
  }, fail)
}

export async function copyText(page: Page, field: 'subject' | 'body', testId = 'copy-' + field) {
  const copied = page.evaluate(() => new Promise<string>(resolve => {
    document.addEventListener('copied', e => resolve((e as CustomEvent<string>).detail), { once:true })
  }))
  await page.getByTestId(testId).click()
  return copied
}

/** Copies the body and returns both clipboard types. */
export async function copyEmail(page: Page, testId = 'copy-body') {
  const plain = await copyText(page, 'body', testId)
  const html = await page.evaluate(() => (window as unknown as { copiedHtml: string }).copiedHtml)
  return { plain, html }
}

/** True when the element renders exactly this HTML, after the browser normalizes both. */
export function rendersHtml(locator: Locator, html: string) {
  return locator.evaluate((element, html) => {
    const parsed = document.createElement('template')
    parsed.innerHTML = html
    return html !== '' && parsed.innerHTML === element.innerHTML
  }, html)
}

export const header = 'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date'
export function csv(data: string) {
  return { name: 'weekly.csv', mimeType: 'text/csv', buffer: Buffer.from(data) }
}
