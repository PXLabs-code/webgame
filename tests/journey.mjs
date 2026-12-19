import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs'
import { TASKS } from '../src/data.js'

execFileSync(process.execPath, ['tools/build.mjs', '--test'], { stdio: 'inherit' })
const b = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', headless: true })
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
const errors = []
p.on('pageerror', e => {
  errors.push(e)
  console.log(e)
})
p.setDefaultTimeout(6500)
fs.mkdirSync('output/journey', { recursive: true })
const shot = key => p.screenshot({ path: 'output/journey/' + key + '.png' })
const state = () => p.evaluate(() => testGame.s)
const act = async (keyword, id) => {
  let selector = '#panel button[data-do="' + keyword + '"]'
  if (id) selector += '[data-id="' + id + '"]'
  await p.locator(selector).first().click()
}
const menu = id => p.waitForFunction(key => testGame.menu.current === key, id, { timeout: 14000 })
const key = k => p.keyboard.press(k)
const close = () => p.locator('#panel header [data-do=close]').click()
async function idle() {
  await p.waitForFunction(
    () => !testGame.walking && !testGame.action && !testGame.destination && !testGame.queue.length,
    undefined,
    { timeout: 14000 },
  )
  await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
}
async function click(pt) {
  assert(pt && pt.x > 0 && pt.x < 1440 && pt.y > 0 && pt.y < 900, JSON.stringify(pt) + ' is off screen')
  await p.mouse.click(pt.x, pt.y)
}
async function tile(x, y) {
  await click(await p.evaluate(([x, y]) => testGame.r.toScreen(x, y), [x, y]))
  await idle()
}
async function object(id, screen) {
  const pt = await p.evaluate(id => testGame.r.aimLocation(id), id)
  assert(pt, 'Missing ' + id)
  await click(pt)
  if (screen) await menu(screen)
  else await idle()
}
async function travel(id, screen) {
  await key('m')
  await menu('map')
  await act('travel', id)
  if (screen) await menu(screen)
  else await idle()
}
async function reward() {
  const seq = (await state()).quest
  await key('j')
  await menu('tasks')
  await act('claim')
  assert.equal((await state()).quest, seq + 1)
  console.log('✓', TASKS[seq].title, await summary())
  await close()
}
async function summary() {
  const s = await state()
  return { day: s.day, gold: s.gold, energy: s.energy }
}
async function sleep() {
  await travel('home')
  await object('bed', 'sleep')
  await act('sleep')
  await menu('morning')
  await close()
  await idle()
}
async function reload() {
  const prev = await state()
  await p.reload()
  await p.waitForSelector('#loading', { state: 'hidden' })
  const cur = await state()
  assert.equal(cur.quest, prev.quest)
  assert.equal(cur.gold, prev.gold)
  assert.equal(cur.day, prev.day)
  assert.deepEqual(cur.bag, prev.bag)
}

// Follow the same clicks a player makes. Test-only helpers read screen
// coordinates and assert model state. No inventory, time or location writes.
try {
  await p.goto(pathToFileURL('output/test.html').href)
  await p.waitForSelector('#loading', { state: 'hidden' })
  await p.evaluate(() => document.fonts.ready)
  await shot('day-1')
  for (const [x, y] of [
    [18, 18],
    [17, 18],
    [17, 19],
    [18, 19],
    [18, 20],
  ])
    await tile(x + 0.5, y + 0.5)
  await reward()
  await travel('crate', 'sell')
  for (let i = 0; i < 3; i++) await act('sell', 'radish')
  await close()
  await reward()
  await key('j')
  await menu('tasks')
  await act('tab', 'orders')
  await act('deliver')
  await close()
  assert.equal((await state()).orderDay, 1)
  await travel('shop', 'buy')
  await act('buy', 'sunflower')
  await close()
  await travel('field')
  await key('q')
  await menu('seeds')
  await act('inspectSeed', 'sunflower')
  await act('seed', 'sunflower')
  await tile(18.5, 18.5)
  await key('q')
  await act('inspectSeed', 'radish')
  await act('seed', 'radish')
  for (const [x, y] of [
    [17, 18],
    [17, 19],
    [18, 19],
  ])
    await tile(x + 0.5, y + 0.5)
  await reward()
  await key('2')
  for (const [x, y] of [
    [18, 18],
    [17, 18],
    [17, 19],
    [18, 19],
  ])
    await tile(x + 0.5, y + 0.5)
  await reward()
  await travel('dock')
  await tile(30.5, 24.5)
  await p.waitForFunction(
    () => testGame.fish?.phase === 'reel' && Math.abs(testGame.fish.needle - testGame.fish.center) < 0.035,
  )
  await key('Space')
  await reward()
  for (const id of ['lina', 'hai', 'su', 'mo']) {
    await key('j')
    await act('tab', 'friends')
    await act('travel', id)
    await menu('chat')
    if (id === 'mo') {
      await act('giftMenu', 'mo')
      await act('gift', 'apple')
    }
    await close()
  }
  await reward()
  await reload()
  await travel('mine')
  for (const id of ['cave-7-15', 'cave-5-11', 'cave-6-12', 'cave-8-12', 'cave-4-6']) await object(id)
  await reward()
  const ore = (await state()).bag
  assert(ore.stone >= 6 && ore.gem >= 1 && ore.ore >= 3)
  await p.locator('#leave').click()
  await idle()
  for (const id of ['pine-19-10', 'pine-26-11', 'lime-17-11', 'fir-13-11', 'oak-12-11']) {
    if ((await state()).bag.wood >= 13) break
    await object(id)
  }
  assert((await state()).bag.wood >= 13)
  await travel('mill', 'mill')
  await act('repair', 'mill')
  await menu('story')
  await shot('mill')
  await close()
  await reward()
  for (let i = 1; i <= 5; i++) {
    if (!(await state()).plots['18,18'].wet) {
      await travel('field')
      await key('2')
      await tile(18.5, 18.5)
    }
    await sleep()
    console.log('slept', await summary())
  }
  await tile(18.5, 18.5)
  assert((await state()).bag.sunflower)
  await travel('bell', 'bell')
  await act('repair', 'bell')
  await menu('story')
  await shot('bell')
  await close()
  await reward()
  await reload()
  assert.equal((await state()).quest, 9)
  assert.equal((await state()).repairs.bell, 6)
  await sleep()
  await tile(17.5, 18.5)
  await tile(14.5, 18.5)
  await object('hen1')
  await travel('festival', 'festival')
  for (const id of ['radish', 'egg', 'apple']) await act('exhibitItem', id)
  await shot('fair')
  await act('submitBasket')
  await menu('ribbon')
  await shot('ribbon')
  await act('travel', 'dock')
  await idle()
  await p.mouse.move(0, 0)
  await p.waitForTimeout(600)
  await shot('lanterns')
  await reload()
  const s = await state()
  assert.equal(s.fair.day, 7)
  assert.equal(s.totals.fairs, 1)
  assert.equal(s.fair.score, 84)
  assert.equal(errors.length, 0)
  console.log('✓ All 9 chapters and first festival complete', await summary())
} catch (e) {
  await shot('failed')
  console.log(
    await p.evaluate(() => {
      const g = testGame
      return {
        where: g.s.map,
        player: g.s.player,
        bag: g.s.bag,
        totals: g.s.totals,
        quest: g.s.quest,
        active: g.menu.current,
        target: g.destination?.point,
        path: g.waypoints,
        toast: document.querySelector('#tips')?.textContent,
      }
    }),
  )
  throw e
} finally {
  await b.close()
}
