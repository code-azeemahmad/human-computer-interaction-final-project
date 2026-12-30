// Finds every link, button, check box and file field on every screen and state, and checks that
// design/navigation.json lists it. The report prints its navigation table from that file.
// Needs the back end with demo data, and the built site: npm run build && npx vite preview
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { BASE, forEachShot, SHOTS } from './shots.mjs'

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const { controls } = read('../../design/navigation.json')
const { items, categories } = await (await fetch(`${BASE}/api/medicines`)).json()

const REASONS = ['The prescription is hard', 'The prescription is out', 'The medicine or strength']
const DIALOGS = { 'Sign out?': 'Sign out dialog', 'Cancel order': 'Cancel order dialog' }
const medicines = items
  .flatMap(({ name, strength, form }) => [
    `${name} ${strength} ${form.toLowerCase()}`,
    `${name} ${strength}`,
  ])
  .sort((a, b) => b.length - a.length)

/** One row stands for the same control on every medicine, category, order and reason. */
function shapeOf(name) {
  if (REASONS.some((reason) => name.startsWith(reason))) return 'REASON'
  const medicine = medicines.find((text) => name.includes(text))
  if (medicine) return name.replace(medicine, 'MEDICINE')
  if (categories.some((category) => name.startsWith(category.name))) return 'CATEGORY'
  return name
    .replace(/^(FP-)\d+.*/, '$1')
    .replace(/FP-\d+/, 'FP-')
    .replace(/^(prescription\.jpg added).*/, 'Choose prescription file')
}

function readControls() {
  const dialog = document.querySelector('dialog[open]')
  const all = [
    ...(dialog ?? document).querySelectorAll('a, button, input[type=checkbox], input[type=file]'),
  ]
  return all
    .filter((element) => element.type === 'file' || element.checkVisibility())
    .map((element) => ({
      name: (
        element.getAttribute('aria-label') ??
        (element.textContent || element.labels[0].textContent)
      )
        .replace(/\s+/g, ' ')
        .trim(),
      place: dialog?.querySelector('h2').textContent ?? (element.closest('header') ? 'All' : null),
    }))
}

function placeOf(place, shot) {
  if (!place || place === 'All')
    return place ?? (shot === 'page-not-found' ? 'Page not found' : shot.slice(0, 2))
  return Object.entries(DIALOGS).find(([title]) => place.startsWith(title))?.[1] ?? 'Reject dialog'
}

const isListed = (place, name) =>
  controls.some(({ on, control }) => {
    if (on !== place) return false
    const shape = shapeOf(control)
    return shape === shapeOf(name) || shapeOf(name).startsWith(shape)
  })

const missing = new Set()
let checked = 0
const browser = await chromium.launch()
try {
  await forEachShot(browser, Object.keys(SHOTS), async (page, shot) => {
    for (const { name, place } of await page.evaluate(readControls)) {
      const on = placeOf(place, shot)
      checked += 1
      // The trail starts with a link to the shop on every screen, also on Page not found.
      if (on === 'Page not found' && name === 'Shop') continue
      if (!isListed(on, name)) missing.add(`${on}: ${name}`)
    }
  })
} finally {
  await browser.close()
}
if (missing.size > 0) {
  console.error(`Not in design/navigation.json:\n${[...missing].join('\n')}`)
  process.exitCode = 1
} else {
  console.log(
    `All ${checked} controls on ${Object.keys(SHOTS).length} screens and states are listed`,
  )
}
