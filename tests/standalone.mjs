import { strict as assert } from 'node:assert'
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs'
import { KEY } from '../src/storage.js'

// Launch the shipping build, with no test API and no other game files present.
const folder = 'output/standalone'
const file = folder + '/栗风农场.html'
fs.mkdirSync(folder, { recursive: true })
fs.copyFileSync('index.html', file)
const content = fs.readFileSync(file, 'utf8')
assert(!content.includes('window.testGame'))
assert(!content.match(/(script|link)[^>]+(src|href)=["']https?:/i))
const channels = process.argv.slice(2)
if (!channels.length) channels.push(process.env.CHANNEL || 'chrome')
for (const channel of channels) {
  const browser = await chromium.launch({ channel, headless: true })
  const errors = []
  const ctx = await browser.newContext({ offline: true, viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  page.on('pageerror', e => {
    errors.push(e.message)
    console.log(e)
  })
  page.on('request', req => {
    if (!/^(file:|data:|blob:)/.test(req.url())) errors.push('External ' + req.url())
  })
  page.setDefaultTimeout(9000)
  const state = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY)
  const ready = async () => {
    await page.waitForSelector('#loading', { state: 'hidden' })
    await page.evaluate(() => document.fonts.ready)
    assert(await page.evaluate(() => document.fonts.check('24px Pixel') && document.fonts.check('16px Plex')))
    assert(
      await page.evaluate(() =>
        Array.from(document.querySelectorAll('#hud img')).every(img => img.complete && img.naturalWidth > 0),
      ),
    )
    assert(await page.evaluate(() => window.testGame === undefined))
  }
  const btn = title => page.getByRole('button', { name: title, exact: true })
  try {
    const start = Date.now()
    await page.goto(pathToFileURL(file).href)
    await ready()
    const duration = Date.now() - start
    await page.screenshot({ path: 'output/release-' + channel + '.png' })
    await btn('查看任务').click()
    await btn('带我过去').click()
    await page.waitForTimeout(940)
    await page.keyboard.down('a')
    await page.waitForTimeout(120)
    await page.keyboard.up('a')
    await page.keyboard.press('e')
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.bag?.radish >= 1, KEY)
    const prev = await state()
    assert.equal(prev.bag.radish, 1)
    await page.reload()
    await ready()
    await page.keyboard.press('b')
    assert(await page.getByText('红萝卜', { exact: true }).first().isVisible())
    await page.keyboard.press('Escape')
    await btn('地图').click()
    await btn('鸡舍').click()
    await btn('领养').click()
    assert.equal((await state()).herd.hen, 3)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await btn('存档管理').click()
    const dl = page.waitForEvent('download')
    await btn('导出').click()
    const download = await dl
    const saved = JSON.parse(fs.readFileSync(await download.path(), 'utf8'))
    assert.equal(saved.bag.radish, 1)
    assert.equal(saved.herd.hen, 3)
    assert.deepEqual(errors, [])
    console.log(
      '✓',
      channel,
      browser.version(),
      '· offline launch, crop, persist, map, adopt, export · cold start',
      duration + 'ms',
    )
  } catch (e) {
    console.error(errors)
    await page.screenshot({ path: 'output/release-failure-' + channel + '.png' })
    throw e
  } finally {
    await browser.close()
  }
}
