import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const vitest = fileURLToPath(new URL('vitest.mjs', import.meta.resolve('vitest/package.json')))
for (const TZ of ['America/New_York', 'Pacific/Auckland']) {
  const run = spawnSync(process.execPath, [vitest, 'run', 'tests/unit'], {
    env: { ...process.env, TZ, TEST_ZONE: TZ },
    stdio: 'inherit',
  })
  if (run.error) throw run.error
  if (run.status !== 0) process.exit(run.status ?? 1)
}
