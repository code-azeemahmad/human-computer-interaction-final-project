// Measures the system response times (R) for the KLM and writes them to design/klm.json.
// Needs the back end, and the built site: npm run build && npx vite preview
// It places a few demo orders. Put the data back with: uv run python -m app.seed --reset
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const BASE = process.env.BASE ?? 'http://localhost:4173'
const FILE = new URL('../../design/klm.json', import.meta.url)
const RUNS = 7

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

async function timed(action, isDone) {
  const start = performance.now()
  await action()
  await isDone()
  return (performance.now() - start) / 1000
}

async function oneRun(page) {
  const seen = (locator) => () => locator.waitFor()
  const cartLink = page.getByRole('link', { name: /^Cart/ })
  await page.goto(BASE)
  await page.getByText('30 medicines').waitFor()

  const search = await timed(
    () => page.getByLabel('Search by medicine or condition').fill('para'),
    seen(page.getByText('2 medicines for “para”')),
  )
  await page.getByRole('button', { name: 'Add to cart: Paracetamol 500 mg tablet' }).click()
  const cart = await timed(
    () => cartLink.click(),
    seen(page.getByRole('button', { name: 'Go to checkout' })),
  )
  const placeButton = page.getByRole('button', { name: 'Place order' })
  const checkout = await timed(
    () => page.getByRole('button', { name: 'Go to checkout' }).click(),
    seen(placeButton),
  )
  const place = await timed(() => placeButton.click(), seen(page.getByText(/is placed\./)))
  await page.goto(BASE)
  await page.getByText('30 medicines').waitFor()
  const orders = await timed(
    () => page.getByRole('link', { name: 'My orders' }).click(),
    seen(page.getByRole('link', { name: /^Order again/ }).first()),
  )
  return { search, cart, checkout, orders, place }
}

const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  await page.request.post(`${BASE}/api/auth/sign-in`, {
    data: { email: 'ayesha@example.com', password: 'gentian-demo' },
  })
  await oneRun(page) // The first run warms up the server and browser.
  const runs = []
  for (let run = 0; run < RUNS; run += 1) runs.push(await oneRun(page))

  const data = JSON.parse(readFileSync(FILE, 'utf8'))
  const responses = Object.fromEntries(
    Object.entries(data.responses).map(([name, response]) => {
      const values = runs.map((run) => run[name])
      const seconds = Math.round(median(values) * 100) / 100
      console.log(
        name,
        seconds,
        `(${Math.min(...values).toFixed(2)}-${Math.max(...values).toFixed(2)})`,
      )
      return [name, { ...response, seconds }]
    }),
  )
  writeFileSync(FILE, `${JSON.stringify({ ...data, responses }, null, 2)}\n`)
} finally {
  await browser.close()
}
