// Takes the screenshots for the report.
// Needs the back end with demo data, and the built site: npm run build && npx vite preview
// Usage: node scripts/capture.mjs [output folder] [part of a name]
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { forEachShot, SHOTS } from './shots.mjs'

const [folder = '../report/images/final', only = ''] = process.argv.slice(2)
mkdirSync(folder, { recursive: true })

const browser = await chromium.launch()
try {
  const names = Object.keys(SHOTS).filter((name) => name.includes(only))
  await forEachShot(browser, names, (page, name) =>
    page.screenshot({ path: `${folder}/${name}.png` }),
  )
  console.log(`Saved ${names.length} screenshots in ${folder}`)
} finally {
  await browser.close()
}
