// Takes the screenshots for the report and design file.
// Needs the back end, and the built site: npm run build && npx vite preview
// Usage: node scripts/capture.mjs <output folder> [name filter]
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'

const [folder = '../report/images', only = ''] = process.argv.slice(2)
const BASE = process.env.BASE ?? 'http://localhost:4173'
const PASSWORD = 'gentian-demo'
const DESKTOP = { width: 1440, height: 900 }
const PHONE = { width: 390, height: 844 }

const signIn = async (page, email) => {
  const response = await page.request.post(`${BASE}/api/auth/sign-in`, {
    data: { email, password: PASSWORD },
  })
  if (!response.ok()) throw new Error(`Sign-in failed for ${email}: ${response.status()}`)
}
const asCustomer = (page) => signIn(page, 'ayesha@example.com')
const asPharmacist = (page) => signIn(page, 'pharmacist@example.com')

const withCart = async (page, ...entries) => {
  const { items } = await (await page.request.get(`${BASE}/api/medicines`)).json()
  const lines = entries.map(([slug, quantity]) => ({
    medicine_id: items.find((item) => item.slug === slug).id,
    quantity,
  }))
  await page.addInitScript(
    (text) => localStorage.setItem('gentian-cart', text),
    JSON.stringify(lines),
  )
}
const PARACETAMOL = 'paracetamol-500-mg-tablet'
const AMOXICILLIN = 'amoxicillin-500-mg-capsule'
const button = (page, name) => page.getByRole('button', { name, exact: true })
const chooseFile = (page, name, mimeType, buffer) =>
  page.locator('input[type=file]').setInputFiles({ name, mimeType, buffer: Buffer.from(buffer) })

/** Shows the newest demo order as just placed, without changing the database. */
const showFirstOrderAsNew = (page) =>
  page.route('**/api/orders', async (route) => {
    const response = await route.fetch()
    const { items } = await response.json()
    const [first, ...others] = items
    const placed = { ...first, status: 'confirmed', events: first.events.slice(0, 1) }
    await route.fulfill({ response, json: { items: [placed, ...others] } })
  })

const SHOTS = {
  'S1-shop': { path: '/' },
  'S1-search': { path: '/?q=para' },
  'S1-empty': { path: '/?q=paracetmol' },
  'S1-loading': {
    path: '/',
    before: (page) => page.route('**/api/medicines?*', () => {}),
    after: (page) => page.getByRole('status', { name: 'Loading medicines' }).waitFor(),
    isLoading: true,
  },
  'S1-error': {
    path: '/',
    before: (page) => page.route('**/api/medicines?*', (route) => route.abort()),
    after: (page) => button(page, 'Try again').waitFor(),
  },
  'S1-phone': { path: '/', size: PHONE },
  'S1-phone-menu': { path: '/', size: PHONE, after: (page) => button(page, 'Menu').click() },
  'S2-details': { path: `/medicines/${AMOXICILLIN}` },
  'S2-out-of-stock': { path: '/medicines/fexofenadine-120-mg-tablet' },
  'S3-cart': {
    path: '/cart',
    before: (page) => withCart(page, [PARACETAMOL, 2], [AMOXICILLIN, 1]),
  },
  'S3-problem': {
    path: '/cart',
    before: (page) => withCart(page, [PARACETAMOL, 2], ['fexofenadine-120-mg-tablet', 1]),
  },
  'S3-empty': { path: '/cart' },
  'S4-checkout': {
    path: '/checkout',
    before: async (page) => {
      await asCustomer(page)
      await withCart(page, [PARACETAMOL, 2])
    },
  },
  'S4-wrong-file': {
    path: '/checkout',
    before: async (page) => {
      await asCustomer(page)
      await withCart(page, [AMOXICILLIN, 1])
    },
    after: async (page) => {
      await chooseFile(page, 'prescription.docx', 'application/msword', 'not an image')
      await page.getByText('Choose a JPG, PNG or PDF.').waitFor()
    },
  },
  'S5-orders': { path: '/orders', before: asCustomer },
  'S5-placed': {
    path: '/orders?placed=3',
    before: async (page) => {
      await asCustomer(page)
      await showFirstOrderAsNew(page)
    },
  },
  'S5-cancel-dialog': {
    path: '/orders',
    before: async (page) => {
      await asCustomer(page)
      await showFirstOrderAsNew(page)
    },
    after: (page) =>
      page
        .getByRole('button', { name: /^Cancel order/ })
        .first()
        .click(),
  },
  'S5-empty': {
    path: '/orders',
    before: async (page) => {
      await asCustomer(page)
      await page.route('**/api/orders', (route) => route.fulfill({ json: { items: [] } }))
    },
  },
  'S6-sign-in': { path: '/sign-in' },
  'S6-create-account': {
    path: '/sign-in',
    after: (page) => button(page, 'Create account').click(),
  },
  'S6-error': {
    path: '/sign-in',
    after: async (page) => {
      await page.getByLabel('Email').fill(`nobody${Date.now()}@example.com`)
      await page.getByLabel('Password').fill('wrong-password')
      await page.locator('form').getByRole('button', { name: 'Sign in' }).click()
      await page.getByRole('alert').waitFor()
    },
  },
  'S7-review': { path: '/review', before: asPharmacist },
  'S7-reject-dialog': {
    path: '/review',
    before: asPharmacist,
    after: (page) => button(page, 'Do not approve').click(),
  },
  'S7-empty': { path: '/review?status=confirmed', before: asPharmacist },
  'not-found': { path: '/no-such-page' },
}

const isSettled = () =>
  document.querySelector('main') && !document.querySelector('.animate-spin, .animate-pulse')

async function take(browser, name, { path, size = DESKTOP, before, after, isLoading }) {
  const context = await browser.newContext({ viewport: size, reducedMotion: 'reduce' })
  context.setDefaultTimeout(10_000)
  const page = await context.newPage()
  page.on('pageerror', (error) => console.error(name, error.message))
  try {
    await before?.(page)
    await page.goto(BASE + path, { waitUntil: 'load' })
    if (!isLoading) await page.waitForFunction(isSettled)
    await after?.(page)
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: `${folder}/${name}.png` })
    console.log('saved', name)
  } catch (error) {
    // Keep going, so one broken screen does not hide the others.
    console.error('FAILED', name, error.message.split('\n')[0])
    process.exitCode = 1
  } finally {
    await context.close()
  }
}

mkdirSync(folder, { recursive: true })
const names = Object.keys(SHOTS).filter((name) => name.includes(only))
const browser = await chromium.launch()
try {
  // Two at a time: quick, and light enough for a small machine.
  const worker = async () => {
    for (let name = names.shift(); name; name = names.shift())
      await take(browser, name, SHOTS[name])
  }
  await Promise.all([worker(), worker()])
} finally {
  await browser.close()
}
