import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import navigation from '../../design/navigation.json' with { type: 'json' }
import { expectScreen, fillCart, PASSWORD, PNG, registerCustomer, signIn } from './helpers'

const file = (name: string, content: Buffer | string, mimeType = 'image/png') => ({
  name,
  mimeType,
  buffer: Buffer.from(content),
})

async function fillDelivery(page: Page) {
  await page.getByLabel('Mobile number').fill('0300 1234567')
  await page.getByLabel('House and street').fill('House 5, Street 9')
  await page.getByLabel('Area in Lahore').fill('Gulberg')
}

async function orderNumber(page: Page) {
  const text = await page.getByText(/^Order FP-\d+ is placed/).textContent()
  return text!.match(/FP-\d+/)![0]
}

/** The user flow in the report: a guest orders a prescription medicine. */
async function orderAmoxicillinAsGuest(page: Page) {
  await page.goto('/')
  await page.getByLabel('Search by medicine or condition').fill('amoxi')
  await page.getByRole('button', { name: 'Add to cart: Amoxicillin 250 mg capsule' }).click()
  await page.getByRole('link', { name: /^Cart/ }).click()
  await page.getByRole('button', { name: 'Go to checkout' }).click()

  await expectScreen(page, 'S6')
  await page.getByRole('button', { name: 'Create account' }).first().click()
  await page.getByLabel('Full name').fill('Hina Tariq')
  await page.getByLabel('Email').fill(`hina-${crypto.randomUUID()}@example.com`)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.locator('form').getByRole('button', { name: 'Create account' }).click()
  await expectScreen(page, 'S4')
}

test('prescription order: guest, wrong file, approval and delivery', async ({ page, browser }) => {
  await orderAmoxicillinAsGuest(page)
  await page.getByRole('button', { name: 'Place order' }).click()
  await expect(page.getByText('Add a photo or PDF of your prescription.')).toHaveCount(0)
  await expect(page.getByText('Enter an 11-digit mobile number that starts with 03.')).toBeVisible()

  await fillDelivery(page)
  await page.getByRole('button', { name: 'Place order' }).click()
  await expect(page.getByText('Add a photo or PDF of your prescription.')).toBeVisible()

  const input = page.locator('input[type=file]')
  await input.setInputFiles(file('notes.docx', 'not an image', 'application/msword'))
  await expect(page.getByText('Choose a JPG, PNG or PDF.')).toBeVisible()
  await input.setInputFiles(file('prescription.png', PNG))
  await expect(page.getByText('prescription.png', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Place order' }).click()

  await expectScreen(page, 'S5')
  await expect(page.getByText('A pharmacist checks your prescription next.')).toBeVisible()
  const number = await orderNumber(page)

  const pharmacist = await (await browser.newContext()).newPage()
  await signIn(pharmacist, 'pharmacist@example.com')
  await pharmacist.goto('/review')
  await pharmacist.getByRole('button', { name: number }).click()
  await expect(pharmacist.getByAltText('Prescription from Hina Tariq')).toBeVisible()
  await pharmacist.getByRole('button', { name: 'Approve order' }).click()
  await expect(pharmacist.getByText(`${number} is approved.`)).toBeVisible()
  await pharmacist.getByRole('button', { name: /^To send/ }).click()
  await pharmacist.getByRole('button', { name: number }).click()
  await pharmacist.getByRole('button', { name: 'Send for delivery' }).click()
  await expect(pharmacist.getByText(`${number} is out for delivery.`)).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { name: number })).toContainText('Out for delivery')
  await expect(page.getByRole('button', { name: `Cancel order ${number}` })).toHaveCount(0)

  await pharmacist.getByRole('button', { name: /^On the way/ }).click()
  await pharmacist.getByRole('button', { name: number }).click()
  await pharmacist.getByRole('button', { name: 'Mark as delivered' }).click()
  await expect(pharmacist.getByText(`${number} is delivered.`)).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: number })).toContainText('Delivered')
})

test('refused prescription: the customer sees the reason', async ({ page, browser }) => {
  await registerCustomer(page)
  await fillCart(page, 'azithromycin-250-mg-capsule')
  await page.goto('/checkout')
  await fillDelivery(page)
  await page.locator('input[type=file]').setInputFiles(file('rx.png', PNG))
  await expect(page.getByText('rx.png', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Place order' }).click()
  const number = await orderNumber(page)

  const pharmacist = await (await browser.newContext()).newPage()
  await signIn(pharmacist, 'pharmacist@example.com')
  await pharmacist.goto('/review')
  await pharmacist.getByRole('button', { name: number }).click()
  await pharmacist.getByRole('button', { name: 'Do not approve' }).click()
  const dialog = pharmacist.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Do not approve' }).click()
  await expect(dialog.getByText('Write a reason, so the customer knows')).toBeVisible()
  await dialog.getByRole('button', { name: /hard to read/ }).click()
  await dialog.getByRole('button', { name: 'Do not approve' }).click()
  await expect(pharmacist.getByText(`${number} was not approved.`)).toBeVisible()

  await page.reload()
  await expect(page.getByText('Not approved').first()).toBeVisible()
  await expect(page.getByText(/Reason: The prescription is hard to read/)).toBeVisible()
})

test('stock runs out: checkout sends the customer to fix the cart', async ({ page }) => {
  await registerCustomer(page)
  await fillCart(page, 'azithromycin-500-mg-tablet', 2)
  await page.route('**/api/orders', (route) =>
    route.fulfill({
      status: 409,
      json: { error: { code: 'CART_PROBLEM', message: 'Your cart changed.', fields: {} } },
    }),
  )
  await page.goto('/checkout')
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.getByRole('link', { name: 'Open cart' }).click()
  await expectScreen(page, 'S3')
})

test('closing a dialog gives the focus back to the button that opened it', async ({ page }) => {
  await registerCustomer(page)
  await page.goto('/')
  const opener = page.getByRole('button', { name: /^Sign out/ })
  await opener.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(opener).toBeFocused()
})

test('order again uses the saved details and needs one click', async ({ page }) => {
  await registerCustomer(page)
  await fillCart(page, 'paracetamol-500-mg-tablet', 2)
  await page.goto('/checkout')
  await fillDelivery(page)
  await page.getByRole('button', { name: 'Place order' }).click()
  await page.getByRole('link', { name: /^Order again/ }).click()
  await expect(page.getByText('House 5, Street 9, Gulberg, Lahore')).toBeVisible()
  await page.getByRole('button', { name: 'Place order' }).click()
  await expect(page.getByRole('heading', { level: 2, name: /^Order FP-/ })).toHaveCount(2)
})

for (const { id, path, role } of navigation.screens) {
  test(`${id} has no accessibility errors`, async ({ page }) => {
    if (role === 'Customer') await signIn(page, 'ayesha@example.com')
    if (role === 'Pharmacist') await signIn(page, 'pharmacist@example.com')
    await fillCart(page, 'amoxicillin-500-mg-capsule')
    await page.goto(path)
    await expectScreen(page, id)
    await expect(page.locator('.animate-spin, .animate-pulse')).toHaveCount(0)
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(({ id: rule, nodes }) => [rule, nodes[0]?.html])).toEqual([])
  })
}
