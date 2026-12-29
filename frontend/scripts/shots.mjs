// Every screen and state that the report and the design file show, and how to reach it.
// Uses the demo data and changes nothing in it: finished actions are answered by the browser.

export const BASE = process.env.BASE ?? 'http://localhost:4173'
const PASSWORD = 'gentian-demo'
const DESKTOP = { width: 1440, height: 900 }
const PHONE = { width: 390, height: 844 }
const PARACETAMOL = 'paracetamol-500-mg-tablet'
const AMOXICILLIN = 'amoxicillin-500-mg-capsule'
const PNG = Buffer.from('89504e470d0a1a0a00', 'hex')

const signIn = async (page, email) => {
  const response = await page.request.post(`${BASE}/api/auth/sign-in`, {
    data: { email, password: PASSWORD },
  })
  if (!response.ok()) throw new Error(`Sign-in failed for ${email}: ${response.status()}`)
}
const asCustomer = (page) => signIn(page, 'ayesha@example.com')
const asPharmacist = (page) => signIn(page, 'pharmacist@example.com')

const allMedicines = async (page) =>
  (await (await page.request.get(`${BASE}/api/medicines`)).json()).items
const bySlug = (items, slug) => items.find((item) => item.slug === slug)

const withCart = async (page, ...entries) => {
  const items = await allMedicines(page)
  const lines = entries.map(([slug, quantity]) => ({
    medicine_id: bySlug(items, slug).id,
    quantity,
  }))
  const text = JSON.stringify(lines)
  await page.addInitScript((cart) => localStorage.setItem('gentian-cart', cart), text)
}
const BOTH = [
  [PARACETAMOL, 2],
  [AMOXICILLIN, 1],
]
const customerWithCart = async (page, ...entries) => {
  await asCustomer(page)
  await withCart(page, ...entries)
}

const button = (page, name) => page.getByRole('button', { name, exact: true })
const inDialog = (page, name) => page.getByRole('dialog').getByRole('button', { name, exact: true })
const chooseFile = (page, name, mimeType, buffer) =>
  page.locator('input[type=file]').setInputFiles({ name, mimeType, buffer })

/** Shows the newest demo order as if it had just been placed. */
const showNewOrder = async (page, change = {}) =>
  page.route('**/api/orders', async (route) => {
    const response = await route.fetch()
    const { items } = await response.json()
    const [first, ...others] = items
    const status = change.status ?? 'confirmed'
    const start = first.events[0]
    const placed = { ...first, status, events: [{ ...start, status: 'confirmed' }], ...change }
    await route.fulfill({ response, json: { items: [placed, ...others] } })
  })

const showPrescriptionOrder = async (page) => {
  await asCustomer(page)
  const items = await allMedicines(page)
  const order = [
    { medicine: bySlug(items, PARACETAMOL), quantity: 2, price_paisa: 6000 },
    { medicine: bySlug(items, AMOXICILLIN), quantity: 1, price_paisa: 39000 },
  ]
  await showNewOrder(page, {
    status: 'awaiting_review',
    items: order,
    subtotal_paisa: 51000,
    total_paisa: 66000,
    events: [{ status: 'awaiting_review', note: null, at: '2026-12-29T08:00:00Z' }],
  })
}

/** Answers a decision without saving it, and then leaves the first order out of the list. */
const pretendDecision = async (page) => {
  await asPharmacist(page)
  let isDecided = false
  await page.route('**/api/pharmacist/orders/*/status', async (route) => {
    isDecided = true
    await route.fulfill({ json: {} })
  })
  await page.route('**/api/pharmacist/orders?*', async (route) => {
    const response = await route.fetch()
    const body = await response.json()
    const counts = { ...body.counts, awaiting_review: 1 }
    const json = isDecided ? { items: body.items.slice(1), counts } : body
    await route.fulfill({ response, json })
  })
}
const refuse = async (page) => {
  await button(page, 'Do not approve').click()
  await page.getByRole('button', { name: /out of date/ }).click()
}

export const SHOTS = {
  'S1-shop': { path: '/' },
  'S1-signed-in': { path: '/', before: asCustomer },
  'S1-search': { path: '/?q=para', before: asCustomer },
  'S1-added': { path: '/?q=para', before: (page) => customerWithCart(page, ...BOTH) },
  'S1-category': { path: '/?category=Antibiotics', before: asCustomer },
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
  'S1-sign-out-dialog': {
    path: '/',
    before: asCustomer,
    after: (page) => page.getByRole('button', { name: /^Sign out/ }).click(),
  },
  'S1-phone': { path: '/', size: PHONE },
  'S1-phone-menu': { path: '/', size: PHONE, after: (page) => button(page, 'Menu').click() },
  'S2-details': { path: `/medicines/${AMOXICILLIN}`, before: asCustomer },
  'S2-added': {
    path: `/medicines/${AMOXICILLIN}`,
    before: (page) => customerWithCart(page, ...BOTH),
  },
  'S2-out-of-stock': { path: '/medicines/fexofenadine-120-mg-tablet', before: asCustomer },
  'S3-cart': { path: '/cart', before: (page) => customerWithCart(page, ...BOTH) },
  'S3-problem': {
    path: '/cart',
    before: (page) => customerWithCart(page, [PARACETAMOL, 2], ['fexofenadine-120-mg-tablet', 1]),
  },
  'S3-empty': { path: '/cart' },
  'S4-checkout': { path: '/checkout', before: (page) => customerWithCart(page, ...BOTH) },
  'S4-no-prescription': {
    path: '/checkout',
    before: (page) => customerWithCart(page, [PARACETAMOL, 2]),
  },
  'S4-wrong-file': {
    path: '/checkout',
    before: (page) => customerWithCart(page, ...BOTH),
    after: async (page) => {
      await chooseFile(page, 'prescription.docx', 'application/msword', Buffer.from('no image'))
      await page.getByText('Choose a JPG, PNG or PDF.').waitFor()
    },
  },
  'S4-missing-file': {
    path: '/checkout',
    before: (page) => customerWithCart(page, ...BOTH),
    after: async (page) => {
      await button(page, 'Place order').click()
      await page.getByText('Add a photo or PDF of your prescription.').waitFor()
    },
  },
  'S4-ready': {
    path: '/checkout',
    before: async (page) => {
      await customerWithCart(page, ...BOTH)
      const json = { id: 0, original_name: 'prescription.jpg', media_type: 'image/jpeg' }
      await page.route('**/api/prescriptions', (route) => route.fulfill({ status: 201, json }))
    },
    after: async (page) => {
      await chooseFile(page, 'prescription.jpg', 'image/jpeg', PNG)
      await page.getByText('prescription.jpg', { exact: true }).waitFor()
    },
  },
  'S4-change-details': {
    path: '/checkout',
    before: (page) => customerWithCart(page, ...BOTH),
    after: (page) => button(page, 'Change details').click(),
  },
  'S4-order-again': { path: '/checkout?again=3', before: asCustomer },
  'S5-orders': { path: '/orders', before: asCustomer },
  'S5-details': {
    path: '/orders',
    before: asCustomer,
    after: (page) => page.getByRole('button', { name: 'Details of order GP-1002' }).click(),
  },
  'S5-placed': {
    path: '/orders?placed=3',
    before: async (page) => {
      await asCustomer(page)
      await showNewOrder(page)
    },
  },
  'S5-sent-to-pharmacist': { path: '/orders?placed=3', before: showPrescriptionOrder },
  'S5-cancel-dialog': {
    path: '/orders?placed=3',
    before: async (page) => {
      await asCustomer(page)
      await showNewOrder(page)
    },
    after: (page) => page.getByRole('button', { name: /^Cancel order GP-/ }).click(),
  },
  'S5-cancelled': {
    path: '/orders',
    before: async (page) => {
      await asCustomer(page)
      await showNewOrder(page, { status: 'cancelled' })
    },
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
      // A new address each time, so repeated runs do not reach the sign-in limit.
      await page.getByLabel('Email').fill(`ayesha${Date.now() % 1000}@example.com`)
      await page.getByLabel('Password').fill('wrong-password')
      await page.locator('form').getByRole('button', { name: 'Sign in' }).click()
      await page.getByRole('alert').waitFor()
    },
  },
  'S7-review': { path: '/review', before: asPharmacist },
  'S7-second-order': {
    path: '/review',
    before: asPharmacist,
    after: (page) => page.getByRole('button', { name: /^GP-1005/ }).click(),
  },
  'S7-approved': {
    path: '/review',
    before: pretendDecision,
    after: async (page) => {
      await button(page, 'Approve order').click()
      await page.getByRole('heading', { name: 'Order GP-1005' }).waitFor()
    },
  },
  'S7-reject-dialog': { path: '/review', before: asPharmacist, after: refuse },
  'S7-refused': {
    path: '/review',
    before: pretendDecision,
    after: async (page) => {
      await refuse(page)
      await inDialog(page, 'Do not approve').click()
      await page.getByRole('heading', { name: 'Order GP-1005' }).waitFor()
    },
  },
  'S7-to-send-empty': { path: '/review?status=confirmed', before: asPharmacist },
  'S7-on-the-way': { path: '/review?status=out_for_delivery', before: asPharmacist },
  'S7-sign-out-dialog': {
    path: '/review',
    before: asPharmacist,
    after: (page) => page.getByRole('button', { name: /^Sign out/ }).click(),
  },
  'page-not-found': { path: '/no-such-page' },
}

const isSettled = () =>
  document.querySelector('main') && !document.querySelector('.animate-spin, .animate-pulse')

/** Opens one shot, hands the page to `use`, and always closes it. */
async function withShot(browser, name, use) {
  const { path, size = DESKTOP, before, after, isLoading } = SHOTS[name]
  const context = await browser.newContext({ viewport: size, reducedMotion: 'reduce' })
  context.setDefaultTimeout(10_000)
  const page = await context.newPage()
  page.on('pageerror', (error) => console.error(name, error.message))
  try {
    await before?.(page)
    await page.goto(BASE + path)
    if (!isLoading) await page.waitForFunction(isSettled)
    await after?.(page)
    // Pictures and fonts have to be there before anything is measured or photographed.
    await page.waitForFunction(() => [...document.images].every((image) => image.complete))
    await page.evaluate(() => document.fonts.ready)
    await use(page)
  } finally {
    await context.close()
  }
}

/** Runs `use` for every named shot, two at a time to stay light on small machines. */
export async function forEachShot(browser, names, use) {
  const waiting = [...names]
  const failed = []
  const worker = async () => {
    for (let name = waiting.shift(); name; name = waiting.shift()) {
      const current = name
      try {
        await withShot(browser, current, (page) => use(page, current))
      } catch (error) {
        // Keep going, so one broken screen does not hide the others.
        failed.push(`${current}: ${error.message.split('\n')[0]}`)
      }
    }
  }
  await Promise.all([worker(), worker()])
  if (failed.length > 0) throw new Error(`Some shots failed:\n${failed.join('\n')}`)
}
