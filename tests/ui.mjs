import { strict as assert } from 'node:assert'
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { fresh } from '../src/model.js'
import { ITEMS } from '../src/data.js'

execFileSync(process.execPath, ['tools/build.mjs', '--test'], { stdio: 'inherit' })
fs.mkdirSync('output/ui', { recursive: true })
const errors = []
const b = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', headless: true })
const p = await b.newPage({ viewport: { width: 1280, height: 800 }, acceptDownloads: true })
p.on('pageerror', e => {
  errors.push(e)
  console.log(e)
})
p.on('console', line => {
  if (line.type() === 'error') errors.push(line.text())
})
p.setDefaultTimeout(6500)
const url = pathToFileURL('output/test.html').href
const ready = () => p.waitForSelector('#loading', { state: 'hidden' })
const cp = () => p.evaluate(() => testGame.s)
const shot = file => p.screenshot({ path: 'output/ui/' + file + '.png', animations: 'disabled' })
const key = k => p.keyboard.press(k)
const click = (action, id = '') =>
  p
    .locator('button[data-do="' + action + '"]' + (id ? '[data-id="' + id + '"]' : ''))
    .first()
    .click()
const close = () => p.locator('#panel header [data-do=close]').click()
const assertPanel = name => p.waitForFunction(panel => testGame.menu.current === panel, name)
try {
  await p.goto(url)
  await ready()
  await click('profile')
  await click('open', 'identity')
  await p.fill('#nameInput', '小禾')
  await p.fill('#farmInput', '小禾的花园')
  await click('outfit', 'poppy')
  await click('saveLook')
  await close()
  await p.reload()
  await ready()
  assert.deepEqual((await cp()).identity, { name: '小禾', farm: '小禾的花园', outfit: 'poppy' })
  await shot('dressed')
  console.log('✓ outfit and farm identity persist')

  await key('Escape')
  await click('tab', 'files')
  const dl = p.waitForEvent('download')
  await click('export')
  const backup = await dl
  const exported = JSON.parse(fs.readFileSync(await backup.path(), 'utf8'))
  assert.deepEqual(exported.identity, (await cp()).identity)
  await click('open', 'reset')
  await click('reset')
  assert.equal((await cp()).identity.name, '小满')
  await key('Escape')
  await click('tab', 'files')
  await p.locator('#importer').setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"version":1}'),
  })
  await p.waitForFunction(() => document.getElementById('menu-note').textContent.includes('存档无效'))
  assert.equal((await cp()).identity.name, '小满')
  await p.locator('#importer').setInputFiles({
    name: 'restore.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(exported)),
  })
  await assertPanel('confirmLoad')
  await click('confirm')
  assert.equal((await cp()).identity.name, '小禾')
  assert.equal((await cp()).identity.outfit, 'poppy')
  console.log('✓ export, reset, bad import and valid import')

  const data = fresh()
  data.gold = 123456
  data.bag = Object.fromEntries(Object.keys(ITEMS).map(id => [id, 23]))
  data.day = 7
  data.bonds.hai = 3
  data.garden.known.push('flame', 'iris', 'mint', 'prism')
  data.installations = [{ id: 'placed-1', x: 18.5, y: 23.5, type: 'lamp', since: 2 }]
  data.identity = { name: '栗子小精灵', farm: '六个字的农场', outfit: 'fern' }
  data.nextId = 2
  await p.evaluate(data => testGame.restore(data), data)
  const sizes = [
    [1440, 900],
    [1280, 720],
    [1024, 600],
    [800, 600],
    [768, 1024],
    [430, 930],
    [390, 844],
    [360, 740],
    [320, 568],
    [844, 390],
    [667, 375],
    [568, 320],
  ]
  const findings = []
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height })
    await p.evaluate(() => document.fonts.ready)
    const result = await p.evaluate(() => {
      const g = testGame
      const cases = [
        'profile',
        'identity',
        'bag',
        'seeds',
        'craft',
        'gear',
        'help',
        'files',
        'account',
        'calendar',
        'tasks',
        'orders',
        'friends',
        'badges',
        'collection',
        'map',
        'buy',
        'sell',
        'forge',
        'cook',
        'sleep',
        'mill',
        'bell',
        'festival',
        'fish',
        'reset',
        'glass',
        'botany',
        'postcard',
      ]
      const special = [
        ['placed', 'placed-1'],
        ['ribbon', { reward: 200 }],
        ['herd', 'cow'],
        ['gift', 'mo'],
        ['chat', 'su'],
        ['story', 'bell'],
        ['morning', { ...g.s.daily, ready: 2, grown: 24, auto: 20 }],
        ['confirmLoad', g.s],
      ]
      special.push(['blossoms', 1], ['favor', 'hai'], ['plot', '12,20'], ['clearPlot', '12,20'])
      const out = []
      const outside = (el, root) => {
        const b = el.getBoundingClientRect()
        return b.x < root.x - 1 || b.right > root.right + 1 || b.y < root.y - 1 || b.bottom > root.bottom + 1
      }
      const v = { x: 0, y: 0, right: innerWidth, bottom: innerHeight }
      for (const item of document.querySelectorAll('#hud button')) {
        if (item.offsetWidth && outside(item, v))
          out.push(['hud offscreen', item.dataset.do, item.dataset.id])
      }
      for (const [id, arg] of [...cases.map(id => [id, null]), ...special]) {
        g.open(id, arg)
        const page = document.querySelector('#page'),
          dialog = document.querySelector('dialog')
        if (page.scrollWidth > page.clientWidth + 1)
          out.push([id, 'horizontal', page.scrollWidth - page.clientWidth])
        if (dialog.querySelectorAll('.btn.primary').length > 1) out.push([id, 'more than one primary button'])
        if (outside(dialog, v)) out.push([id, 'offscreen'])
        if (page.clientHeight < 100) out.push([id, 'compressed', page.clientHeight])
        for (const btn of dialog.querySelectorAll('button')) {
          const r = btn.getBoundingClientRect()
          if (btn.offsetWidth && (r.height < 39.9 || r.width < 39.9))
            out.push([id, 'target', btn.textContent])
        }
      }
      g.menu.close()
      return out
    })
    if (result.length) findings.push({ width, height, result })
    if ([1440, 390, 320, 667].includes(width)) {
      await shot('hud-' + width)
      for (const id of ['buy', 'identity', 'gear', 'map', 'festival']) {
        await p.evaluate(id => testGame.open(id), id)
        await shot(id + '-' + width)
      }
      await close()
    }
  }
  console.log(JSON.stringify(findings))
  assert.deepEqual(errors, [])
  assert.deepEqual(findings, [])
  console.log('✓ Every panel fits ' + sizes.length + ' sizes')
} catch (e) {
  console.error(errors)
  await shot('failed')
  throw e
} finally {
  await b.close()
}
