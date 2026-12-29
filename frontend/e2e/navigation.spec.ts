// Checks design/navigation.json against the running site: the report's navigation table is
// printed from the same file, so the table and the site cannot disagree.
import { expect, type Locator, type Page, test } from '@playwright/test'
import navigation from '../../design/navigation.json' with { type: 'json' }
import { expectScreen, fillCart, PASSWORD, signIn } from './helpers'

type Control = (typeof navigation.controls)[number] & {
  path?: string
  cart?: boolean
  order?: boolean
  /** Use a phone-sized window. */
  phone?: boolean
  /** The medicine list cannot be loaded. */
  offline?: boolean
  /** The list of orders is empty. */
  empty?: boolean
  /** A button to press before this control can be used. */
  first?: string
}

// Each dialog: the screen it opens from, the button that opens it, and its title.
const DIALOGS: Record<string, { from: string; opener: RegExp; title: RegExp }> = {
  'Sign out dialog': { from: 'S1', opener: /^Sign out/, title: /^Sign out\?/ },
  'Cancel order dialog': { from: 'S5', opener: /^Cancel order GP-/, title: /^Cancel order/ },
  'Reject dialog': { from: 'S7', opener: /^Do not approve$/, title: /^Do not approve/ },
}
const ACCOUNTS: Record<string, string> = {
  customer: 'ayesha@example.com',
  pharmacist: 'pharmacist@example.com',
}
// These change orders or need a special situation, so flows.spec.ts covers them with its own data
// (Fix in cart: shopping.test.tsx).
const COVERED_BY_FLOWS = new Set([
  'Approve order',
  'Choose prescription file',
  'Fix in cart',
  'Mark as delivered',
  'Open cart',
  'Place order',
  'Send for delivery',
])

const pathOf = (id: string) => navigation.screens.find((screen) => screen.id === id)?.path
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function findControl(scope: Page | Locator, { control, type }: Control): Locator {
  const name = new RegExp(`^${escape(control)}`)
  if (type === 'Trail link') {
    return scope.getByRole('navigation', { name: 'You are here' }).getByRole('link', { name })
  }
  if (type === 'Menu item') {
    return scope.getByRole('navigation', { name: 'Main' }).getByRole('link', { name })
  }
  if (type === 'Check box') return scope.getByRole('checkbox', { name })
  return scope.getByRole('link', { name }).or(scope.getByRole('button', { name })).last()
}

async function placeOrderToCancel(page: Page) {
  const { items } = await (await page.request.get('/api/medicines?q=cetirizine')).json()
  await page.request.post('/api/orders', {
    data: {
      lines: [{ medicine_id: items[0].id, quantity: 1 }],
      delivery: { name: 'A', phone: '03001234567', address: 'House 1', area: 'Gulberg' },
    },
  })
}

async function prepare(page: Page, row: Control) {
  const account = ACCOUNTS[row.as]
  if (account) await signIn(page, account)
  if (row.cart) await fillCart(page, 'paracetamol-500-mg-tablet')
  if (row.order) await placeOrderToCancel(page)
  if (row.phone) await page.setViewportSize({ width: 390, height: 844 })
  if (row.offline) await page.route('**/api/medicines?*', (route) => route.abort())
  if (row.empty) {
    const nothing = { items: [], counts: {} }
    await page.route(/\/api\/(pharmacist\/)?orders(\?.*)?$/, (route) =>
      route.fulfill({ json: nothing }),
    )
  }
}

async function expectOpened(page: Page, opens: string, screen: string, dialog?: { title: RegExp }) {
  if (opens === 'Same dialog') {
    return expect(page.getByRole('dialog', { name: dialog!.title })).toBeVisible()
  }
  const opened = DIALOGS[opens]
  if (opened) return expect(page.getByRole('dialog', { name: opened.title })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  return expectScreen(page, opens === 'Same screen' ? screen : opens)
}

for (const row of navigation.controls as Control[]) {
  if (COVERED_BY_FLOWS.has(row.control)) continue

  test(`${row.on}: ${row.control} opens ${row.opens} (${row.condition})`, async ({ page }) => {
    await prepare(page, row)
    const dialog = DIALOGS[row.on]
    const screen = row.on === 'All' ? 'S3' : (dialog?.from ?? row.on)
    await page.goto(row.path ?? pathOf(screen) ?? '/')

    let scope: Page | Locator = page
    if (dialog) {
      await page.getByRole('button', { name: dialog.opener }).first().click()
      scope = page.getByRole('dialog', { name: dialog.title })
    }
    if (row.on === 'S6' && row.control === 'Sign in') {
      await page.getByLabel('Email').fill(ACCOUNTS.customer!)
      await page.getByLabel('Password').fill(PASSWORD)
      scope = page.locator('main form')
    }
    // An empty reason keeps the dialog open; the flow test covers a real refusal.
    if (row.on === 'Reject dialog' && row.control === 'Do not approve') {
      await expect(findControl(scope, row)).toBeEnabled()
      return
    }
    const control =
      row.order && !dialog
        ? page.getByRole('button', { name: /^Cancel order GP-/ }).first()
        : findControl(scope, row)
    if (row.first) await page.getByRole('button', { name: row.first }).first().click()
    if (row.opens.endsWith('new tab')) {
      const [tab] = await Promise.all([page.waitForEvent('popup'), control.click()])
      expect(tab.url()).toMatch(/\/api\/prescriptions\/\d+\/file$/)
      return
    }
    await control.click()
    await expectOpened(page, row.opens, screen, dialog)
  })
}

test('every screen says where you are and links back to the shop', async ({ page }) => {
  await fillCart(page, 'paracetamol-500-mg-tablet')
  for (const { id, path, role } of navigation.screens) {
    if (role === 'Customer') await signIn(page, ACCOUNTS.customer!)
    if (role === 'Pharmacist') await signIn(page, ACCOUNTS.pharmacist!)
    if (id === 'S6') await page.request.post('/api/auth/sign-out')
    await page.goto(path)
    await expectScreen(page, id)
    await expect(page.locator('header [aria-current=page]')).toHaveCount(1)
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
    if (id === 'S1') continue
    const trail = page.getByRole('navigation', { name: 'You are here' })
    await expect(trail.getByRole('link', { name: 'Shop' })).toBeVisible()
  }
})
