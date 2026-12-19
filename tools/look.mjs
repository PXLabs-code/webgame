import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs'
const [width = 1440, height = 900, tag = 'field', query = ''] = process.argv.slice(2)
const b = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', headless: true })
try {
  const page = await b.newPage({ viewport: { width: +width, height: +height }, deviceScaleFactor: 1 })
  page.on('pageerror', err => console.log(err))
  page.on('console', msg => {
    if (msg.type() === 'error') console.log(msg.text())
  })
  const now = Date.now()
  await page.goto(pathToFileURL(fs.existsSync('output/test.html') ? 'output/test.html' : 'index.html').href)
  await page.waitForFunction(() => document.querySelector('#loading').hidden, undefined, { timeout: 6000 })
  console.log('loaded', Date.now() - now)
  if (query) await page.evaluate(query)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(250)
  await page.screenshot({ path: 'output/' + tag + '.png' })
} finally {
  await b.close()
}
