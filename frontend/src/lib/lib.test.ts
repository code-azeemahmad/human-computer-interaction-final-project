import { readFileSync } from 'node:fs'
import { describe, expect, test, vi } from 'vitest'
import { tokensToCss } from '../../scripts/build-tokens.mjs'
import tokens from '../../../design/tokens.json'
import { makeCart, paracetamol } from '../test/helpers'
import { api, ApiError } from './api'
import { readCart, withQuantity } from './cart'
import { count, money, problemText, when } from './format'
import { safeNext } from './session'
import type { CartProblem } from './types'

describe('cart', () => {
  const lines = [{ medicine_id: 1, quantity: 2 }]

  test('adds, changes and removes without changing the old cart', () => {
    expect(withQuantity(lines, 2, 1)).toEqual([...lines, { medicine_id: 2, quantity: 1 }])
    expect(withQuantity(lines, 1, 5)).toEqual([{ medicine_id: 1, quantity: 5 }])
    expect(withQuantity(lines, 1, 0)).toEqual([])
    expect(lines).toEqual([{ medicine_id: 1, quantity: 2 }])
  })

  test.each([null, 'broken', '{}', '[{"medicine_id":"1"}]', '[null]'])(
    'treats stored text %s as an empty cart',
    (text) => expect(readCart(text)).toEqual([]),
  )

  test('reads a stored cart', () => expect(readCart(JSON.stringify(lines))).toEqual(lines))
})

describe('format', () => {
  test('writes money in rupees', () => {
    expect(money(125000)).toBe('Rs 1,250')
    expect(money(1050)).toBe('Rs 10.5')
  })
  test('writes Lahore time', () => expect(when('2026-12-29T07:00:00Z')).toMatch(/29 Dec.*12:00/))
  test('writes counts', () => {
    expect(count(1, 'pack')).toBe('1 pack')
    expect(count(0, 'pack')).toBe('0 packs')
  })
  test.each<[CartProblem | null, RegExp]>([
    ['unavailable', /no longer sell/],
    ['out_of_stock', /Out of stock/],
    ['not_enough_stock', /Only 40 packs left/],
    ['over_limit', /limit is 5 packs/],
  ])('explains %s', (problem, text) => {
    const [line] = makeCart(paracetamol).lines
    expect(problemText({ ...line!, problem })).toMatch(text)
  })
})

describe('safeNext', () => {
  test('keeps paths inside the site', () => expect(safeNext('/orders?a=1')).toBe('/orders?a=1'))
  test.each([null, '', 'https://x.pk', '//x.pk', '/\\x.pk', '/\t/x.pk'])('refuses %s', (next) =>
    expect(safeNext(next)).toBeNull(),
  )
})

describe('api errors', () => {
  test('explains a lost connection', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('failed')))
    await expect(api.me()).rejects.toThrow('could not reach the pharmacy')
  })
  test('copes with an answer that is not ours', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>', { status: 502 })))
    const error = await api.me().catch((reason: unknown) => reason)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 502, message: expect.stringContaining('our side') })
  })
})

test('tokens.css is up to date with design/tokens.json', () => {
  expect(readFileSync('src/tokens.css', 'utf8')).toBe(tokensToCss(tokens))
})

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

test.each(tokens.textPairs)('%s on %s has a contrast of at least 4.5:1', (text, background) => {
  const colors = tokens.color as Record<string, { value: string }>
  const [light, dark] = [text!, background!]
    .map((name) => luminance(colors[name]!.value))
    .sort((a, b) => b - a) as [number, number]
  expect((light + 0.05) / (dark + 0.05)).toBeGreaterThanOrEqual(4.5)
})
