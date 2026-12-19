import { strict as assert } from 'node:assert'
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs'
import { fresh, sleep } from '../src/model.js'
import { KEY, decode } from '../src/storage.js'
import { SEASONS } from '../src/data.js'

// Exercise the shipping HTML through the public JSON importer. Each fixture
// starts one game-minute before the last bedtime in a season.
fs.mkdirSync('output/year', { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', headless: true })
const page = await browser.newPage({
  offline: true,
  viewport: { width: 1280, height: 760 },
  reducedMotion: 'reduce',
  acceptDownloads: true,
})
const errors = []
page.on('pageerror', e => errors.push(e.message))
page.setDefaultTimeout(11000)
const key = code => page.keyboard.press(code)
const btn = name => page.getByRole('button', { name, exact: true })
const data = async () => decode(await page.evaluate(k => localStorage.getItem(k), KEY))
const ready = async () => {
  await page.waitForSelector('#loading', { state: 'hidden' })
  await page.evaluate(() => document.fonts.ready)
}
async function load(s) {
  await key('Escape')
  await btn('存档管理').click()
  await page.locator('#importer').setInputFiles({
    name: 'farm.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(s)),
  })
  await btn('确认载入').click()
  await page.waitForSelector('#panel', { state: 'hidden' })
  assert.equal((await data()).day, s.day)
}
async function photo(tag) {
  await key('v')
  const dl = page.waitForEvent('download')
  await btn('保存 PNG').click()
  const result = await dl
  await result.saveAs('output/year/' + tag + '.png')
  assert(fs.statSync('output/year/' + tag + '.png').size > 100000)
  await key('v')
}
try {
  await page.goto(pathToFileURL('index.html').href)
  await ready()
  await key('h')
  await key('Escape')
  assert.equal((await data()).settings.motion, false)
  const fixture = fresh()
  fixture.settings.sound = false
  fixture.settings.motion = false
  fixture.identity.farm = '栗风农场'
  for (let i = 1; i <= 4; i++) {
    while (fixture.day < i * 14) sleep(fixture)
    fixture.minute = 1379
    fixture.energy = 4
    fixture.plots['18,21'] = { id: 'strawberry', wet: true, age: 2, first: false }
    await load(fixture)
    await key('Shift')
    await page.getByRole('heading', { name: '早安，栗风溪' }).waitFor()
    const s = await data()
    assert.equal(s.day, 14 * i + 1)
    assert.equal(s.minute, 420)
    assert.equal(s.energy, 100)
    assert.equal(s.plots['18,21'].age, 3)
    assert.equal(s.plots['18,21'].wet, false)
    const season = SEASONS[i % 4]
    assert((await page.locator('#date').textContent()).startsWith(season + ' 1日'))
    await key('Escape')
    await page.reload()
    await ready()
    assert.equal((await data()).day, 14 * i + 1)
    await photo('season-' + (i % 4))
    console.log('✓ auto sleep, crop growth, restore, postcard ·', season + '季第 1 天')
  }
  for (const [day, tag] of [
    [3, 'rain'],
    [45, 'snow'],
  ]) {
    const s = fresh()
    while (s.day < day) sleep(s)
    await load(s)
    assert(Object.values((await data()).plots).every(p => p.wet))
    await page.waitForFunction(
      d => document.getElementById('calendar').dataset.tip.includes(d),
      day === 3 ? '小雨' : '小雪',
    )
    await photo(tag)
    console.log('✓ precipitation and irrigation ·', tag)
  }
  assert.deepEqual(errors, [])
} catch (error) {
  await page.screenshot({ path: 'output/year/failed.png' })
  console.error(errors)
  throw error
} finally {
  await browser.close()
}
