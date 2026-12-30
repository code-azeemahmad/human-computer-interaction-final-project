import { afterEach, expect, test, vi } from 'vitest'
import { api } from './api'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('the Vercel build sends one request at a time and continues after a failure', async () => {
  // Arrange
  vi.stubEnv('VITE_ONE_REQUEST_AT_A_TIME', '1')
  let open = 0
  let mostOpen = 0
  let calls = 0
  const slowFetch = async () => {
    calls += 1
    const isFirst = calls === 1
    open += 1
    mostOpen = Math.max(mostOpen, open)
    await new Promise((resolve) => setTimeout(resolve, 5))
    open -= 1
    if (isFirst) throw new TypeError('offline')
    return Response.json({ items: [], user: null })
  }
  vi.stubGlobal('fetch', slowFetch)

  // Act
  const results = await Promise.allSettled([api.me(), api.orders(), api.me()])

  // Assert
  expect(mostOpen).toBe(1)
  expect(results.map(({ status }) => status)).toEqual(['rejected', 'fulfilled', 'fulfilled'])
})
