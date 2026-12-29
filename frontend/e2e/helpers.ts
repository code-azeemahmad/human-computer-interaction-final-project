import { expect, type Page } from '@playwright/test'

export const PASSWORD = 'gentian-demo'
export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)

export async function signIn(page: Page, email: string) {
  const response = await page.request.post('/api/auth/sign-in', {
    data: { email, password: PASSWORD },
  })
  expect(response.ok()).toBe(true)
}

/** A new customer for each test, so tests can run side by side. */
export async function registerCustomer(page: Page) {
  const email = `test-${crypto.randomUUID()}@example.com`
  const response = await page.request.post('/api/auth/register', {
    data: { name: 'Test Customer', email, password: PASSWORD },
  })
  expect(response.status()).toBe(201)
  return email
}

export async function fillCart(page: Page, slug: string, quantity = 1) {
  const { items } = await (await page.request.get('/api/medicines')).json()
  const medicine = items.find((item: { slug: string }) => item.slug === slug)
  await page.addInitScript(
    // Only on the first page, so the test can still empty the cart.
    (cart) => localStorage.getItem('gentian-cart') ?? localStorage.setItem('gentian-cart', cart),
    JSON.stringify([{ medicine_id: medicine.id, quantity }]),
  )
}

export const expectScreen = (page: Page, id: string) =>
  expect(page.locator(`main[data-screen="${id}"]`)).toBeVisible()
