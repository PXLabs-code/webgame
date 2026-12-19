import { strict as assert } from 'node:assert'
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs'
import { fresh } from '../src/model.js'

execFileSync(process.execPath, ['tools/build.mjs', '--test'], { stdio: 'inherit' })
fs.mkdirSync('output/controls', { recursive: true })
const b = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', headless: true })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
const err = []
p.on('pageerror', e => err.push(e.message))
p.setDefaultTimeout(7600)
const ready = () => p.waitForSelector('#loading', { state: 'hidden' })
const state = () => p.evaluate(() => testGame.s)
const shot = name => p.screenshot({ path: 'output/controls/' + name + '.png' })
const key = code => p.keyboard.press(code)
const wait = test => p.waitForFunction(test)
const idle = async () => {
  await wait(() => !testGame.destination && !testGame.action && !testGame.walking && !testGame.queue.length)
  await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
}
const menu = id => p.waitForFunction(id => testGame.menu.current === id, id)
const click = (cmd, id) =>
  p
    .locator('button[data-do="' + cmd + '"]' + (id ? '[data-id="' + id + '"]' : ''))
    .first()
    .click()
const point = (x, y) => p.evaluate(([x, y]) => testGame.r.toScreen(x, y), [x, y])
const tile = async (x, y, options = {}) => {
  const q = await point(x + 0.5, y + 0.5)
  await p.mouse.click(q.x, q.y, options)
  await idle()
}
const load = async s => {
  await p.evaluate(s => testGame.restore(s), s)
  await idle()
}
const stroke = async (x1, x2, y, rewind = false) => {
  const start = await point(x1 + 0.5, y + 0.5),
    end = await point(x2 + 0.5, y + 0.5)
  const pos = (await state()).player
  await p.mouse.move(start.x, start.y)
  await p.mouse.down()
  await p.mouse.move(end.x, end.y, { steps: 2 })
  if (rewind) {
    await p.mouse.move(start.x, start.y, { steps: 3 })
    await shot('irrigate')
  }
  assert.deepEqual((await state()).player, pos)
  await p.mouse.up()
  await idle()
}
try {
  await p.goto(pathToFileURL('output/test.html').href)
  await ready()
  await key('1')
  await stroke(11, 18, 23)
  for (let i = 11; i <= 18; i++) assert((await state()).plots[i + ',23'])
  assert.equal((await state()).energy, 84)
  await key('3')
  await stroke(18, 11, 23, true)
  assert.equal((await state()).seeds.radish, 4)
  await key('2')
  await stroke(11, 18, 23)
  assert.equal((await state()).daily.watered, 8)
  await key('2')
  await stroke(18, 12, 18)
  assert.equal((await state()).daily.harvested, 7)
  await tile(12, 19, { button: 'right' })
  assert.equal((await state()).daily.harvested, 7)
  assert((await state()).player.y >= 19)
  console.log('✓ drag to till, plant, water and harvest, right click walks only')
  await key('1')
  await tile(12, 20)
  await menu('plot')
  await click('clearConfirm')
  await menu('clearPlot')
  await click('back')
  assert.equal((await state()).plots['12,20'].id, 'strawberry')
  await click('clearConfirm')
  await click('clearPlot')
  assert.equal((await state()).plots['12,20'].id, '')
  await tile(12, 20)
  await click('clearPlot')
  assert.equal((await state()).plots['12,20'], undefined)
  console.log('✓ safe crop removal and grass restoration')
  await load(fresh())
  await p.keyboard.down('a')
  await wait(() => testGame.s.player.x < 18.55)
  await p.keyboard.up('a')
  await p.keyboard.down('s')
  await wait(() => testGame.s.player.y > 17.92)
  await p.keyboard.up('s')
  await key('e')
  assert.equal((await state()).bag.radish, 1)
  await key('Escape')
  await menu('gear')
  const time = (await state()).minute
  await p.waitForTimeout(430)
  assert.equal((await state()).minute, time)
  await click('toggle', 'motion')
  await click('toggle', 'sound')
  await click('pace', '2')
  await click('zoom', '1.15')
  await key('Escape')
  const opt = (await state()).settings
  assert.deepEqual(opt, { motion: false, sound: false, pace: 2, zoom: 1.15, guide: true })
  console.log('✓ WASD, interaction, pause, menu controls')
  const rich = fresh()
  rich.bag = { wood: 40, stone: 20, ore: 16, sunflower: 4, wheat: 5, egg: 2 }
  rich.gold = 1000
  await load(rich)
  await key('c')
  await click('place', 'sprinkler')
  await tile(15, 22)
  assert.equal((await state()).installations.length, 1)
  await tile(15, 22)
  await menu('placed')
  await click('relocate')
  await tile(18, 23)
  assert.equal((await state()).installations[0].x, 18.5)
  await key('c')
  await click('place', 'pot')
  await tile(14, 19)
  assert.equal((await state()).installations.length, 1)
  await tile(17, 23)
  assert.equal((await state()).installations.length, 2)
  await tile(17, 23)
  await menu('placed')
  await key('Escape')
  await key('m')
  await click('travel', 'coop')
  await menu('herd')
  await click('adopt', 'hen')
  await click('animal', 'hen3')
  assert.equal((await state()).herd.hen, 3)
  await key('Escape')
  await key('m')
  await click('travel', 'home')
  await idle()
  assert.equal((await state()).map, 'cabin')
  await tile(2, 4)
  await menu('cook')
  await click('cook', 'bread')
  assert.equal((await state()).bag.bread, 1)
  await key('Escape')
  await click('exit')
  await idle()
  await p.reload()
  await ready()
  assert.equal((await state()).installations.length, 2)
  assert.equal((await state()).bag.bread, 1)
  console.log('✓ craft, placement, relocation, livestock, cooking and persistence')
  assert.deepEqual(err, [])
} catch (e) {
  await shot('failed')
  console.log(
    err,
    await p.evaluate(() => {
      const g = testGame
      return {
        where: g.s.map,
        player: g.s.player,
        panel: g.menu.current,
        hint: g.hover,
        press: g.press,
        goal: g.destination,
        tips: document.querySelector('#tips').textContent,
      }
    }),
  )
  throw e
} finally {
  await b.close()
}
