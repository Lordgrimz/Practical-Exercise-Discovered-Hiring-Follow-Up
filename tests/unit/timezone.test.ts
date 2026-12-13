import { expect, test } from 'vitest'

const target = process.env.TEST_ZONE
test.runIf(target)('the unit test process uses the requested calendar zone', () => {
  expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(target)
  expect(new Date('2026-11-30T02:00:00Z').getDate()).toBe(target === 'America/New_York' ? 29 : 30)
})
