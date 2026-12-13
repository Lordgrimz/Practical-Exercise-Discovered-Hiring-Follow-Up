import { expect, test } from 'vitest'
import type { RecordRow } from '../../src/model'
import { candidatePages, paginate } from '../../src/ui/paging'

const rows = Array.from({ length: 10000 }, (_, i) => ({ row: i + 2 } as RecordRow))

test('10k rows stay in source order in 200 bounded pages', () => {
  expect(paginate([])).toEqual([])
  const pages = paginate(rows)
  expect(pages).toHaveLength(200)
  expect(pages.flat()).toEqual(rows)
})

test('a scattered conflict at the page boundary stays together across managers', () => {
  const a = { ...rows[49], conflict: 'pair', manager: 'A' }
  const b = { ...rows[51], conflict: 'pair', manager: 'B' }
  const input = [...rows.slice(0, 49), a, rows[50], b]
  const pages = paginate(input)
  expect(pages[0]).toHaveLength(49)
  expect(pages[1]).toEqual([a, b, rows[50]])
  const result = candidatePages(input, row => row.manager === 'B')
  expect(result.pages).toEqual([[a, b]])
  expect(result.hits).toEqual(new Set([b]))
  expect(result.related).toBe(1)
})

test('oversized groups never render more than 50 rows at once', () => {
  const input = rows.slice(0, 101).map(row => ({ ...row, conflict: 'large' }))
  const pages = paginate(input)
  expect(pages.map(page => page.length)).toEqual([50, 50, 1])
  expect(pages.flat()).toEqual(input)
})
