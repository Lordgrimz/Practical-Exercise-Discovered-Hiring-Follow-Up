import { copyFileSync, readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const source = 'dist/index.html'
const target = 'Discovered-Follow-Up.html'
const html = readFileSync(source, 'utf8')
const policy = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1]
for (const directive of ['default-src', 'connect-src', 'form-action', 'base-uri']) {
  assert(policy?.split(';').some(part => part.trim() === directive + " 'none'"), 'Missing CSP restriction ' + directive)
}
assert.doesNotMatch(html, /<script\b[^>]*\bsrc=|<link\b[^>]*rel="(?:stylesheet|modulepreload)"/i)
assert.match(html, /<script\b[^>]*>\s*\S/)
copyFileSync(source, target)
assert(readFileSync(source).equals(readFileSync(target)))
console.log('Verified single-file build and byte parity:', target)
