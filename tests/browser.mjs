import { strict as assert } from 'node:assert'
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { PNG } from 'pngjs'
import fs from 'node:fs'

const only = process.argv.slice(2)
const wants = name => !only.length || only.includes(name)
fs.mkdirSync('output/test', { recursive: true })
execFileSync(process.execPath, ['tools/build.mjs', '--test'], { stdio: 'inherit' })
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', headless: true })
const errors = []
const url = pathToFileURL('output/test.html').href

async function open(width = 1280, height = 800, touch = false, release = false) {
  const page = await browser.newPage({
    viewport: { width, height },
    acceptDownloads: true,
    deviceScaleFactor: 1,
    hasTouch: touch,
    isMobile: touch,
  })
  page.on('pageerror', error => {
    console.error(error)
    errors.push(error.message)
  })
  page.on('console', line => {
    if (line.type() === 'error') {
      console.error(line.text())
      errors.push(line.text())
    }
  })
  page.on('request', req => {
    if (req.url().startsWith('http')) errors.push('External request ' + req.url())
  })
  page.setDefaultTimeout(6000)
  await page.goto(release ? pathToFileURL('index.html').href : url)
  await page.waitForSelector('#loading', { state: 'hidden' })
  await page.evaluate(() => document.fonts.ready)
  return page
}
const shot = (page, name) => page.screenshot({ path: 'output/test/' + name + '.png', animations: 'disabled' })
const wait = (p, pred, t = 8000) => p.waitForFunction(pred, undefined, { timeout: t })
const menu = (p, name) => p.waitForFunction(name => testGame.menu.current === name, name, { timeout: 12000 })
const close = p => p.locator('#panel header [data-do=close]').click()
const click = (p, cmd, id = '') =>
  p
    .locator('button[data-do="' + cmd + '"]' + (id ? '[data-id="' + id + '"]' : ''))
    .first()
    .click()
const key = (p, k) => p.keyboard.press(k)
const state = p => p.evaluate(() => testGame.s)
const point = (page, x, y) => page.evaluate(([x, y]) => testGame.r.toScreen(x, y), [x, y])
const idle = async p => {
  await wait(
    p,
    () => !testGame.destination && !testGame.action && !testGame.walking && !testGame.queue.length,
    11000,
  )
  await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
}
async function tile(page, x, y, touch = false) {
  const q = await point(page, x, y)
  if (touch) await page.touchscreen.tap(q.x, q.y)
  else await page.mouse.click(q.x, q.y)
}
async function object(page, id, touch = false) {
  const pt = await page.evaluate(id => testGame.r.aimLocation(id), id)
  assert(pt, 'No hit area for ' + id)
  if (touch) await page.touchscreen.tap(pt.x, pt.y)
  else await page.mouse.click(pt.x, pt.y)
}
async function travel(p, id, panel) {
  await key(p, 'm')
  await menu(p, 'map')
  await click(p, 'travel', id)
  if (panel) await menu(p, panel)
  else await idle(p)
}
async function verify(name, func) {
  if (!wants(name)) return
  console.log('→', name)
  const n = errors.length
  try {
    await func()
    assert.equal(errors.length, n, errors.slice(n).join('\n'))
    console.log('✓', name)
  } catch (e) {
    for (const [i, ctx] of browser.contexts().entries()) {
      for (const page of ctx.pages()) {
        await shot(page, 'failure-' + name + '-' + i)
        console.error(
          await page.evaluate(() => {
            const g = window.testGame
            return {
              dialog: g?.menu?.current,
              player: g?.s?.player,
              where: g?.s?.map,
              day: g?.s?.day,
              goal: g?.destination?.point,
              path: g?.waypoints,
              tips: document.querySelector('#tips').textContent,
            }
          }),
        )
      }
    }
    throw e
  }
}
try {
  await verify('farm', async () => {
    const p = await open()
    await shot(p, 'opening')
    assert.equal((await state(p)).minute, 420)
    for (const [x, y] of [
      [18.5, 18.5],
      [17.5, 18.5],
      [17.5, 19.5],
    ]) {
      await tile(p, x, y)
      await idle(p)
    }
    const s = await state(p)
    assert.equal(s.bag.radish, 3)
    assert.equal(s.totals.radishes, 3)
    await click(p, 'tasks')
    await menu(p, 'tasks')
    await shot(p, 'ready')
    await click(p, 'claim')
    assert.equal((await state(p)).quest, 1)
    await close(p)
    await object(p, 'crate')
    await menu(p, 'sell')
    await click(p, 'sellAll', 'radish')
    assert.equal((await state(p)).gold, 450)
    await close(p)
    await key(p, '3')
    await tile(p, 17.5, 18.5)
    await idle(p)
    assert.equal((await state(p)).plots['17,18'].age, 0)
    assert.equal((await state(p)).seeds.radish, 11)
    await key(p, '2')
    await tile(p, 17.5, 18.5)
    await idle(p)
    assert((await state(p)).plots['17,18'].wet)
    await object(p, 'home')
    await wait(p, () => testGame.s.map === 'cabin')
    await idle(p)
    await shot(p, 'cabin')
    await object(p, 'bed')
    await menu(p, 'sleep')
    await click(p, 'sleep')
    await menu(p, 'morning')
    await shot(p, 'morning')
    await close(p)
    assert.equal((await state(p)).day, 2)
    assert.equal((await state(p)).plots['17,18'].age, 1)
    await p.reload()
    await p.waitForSelector('#loading', { state: 'hidden' })
    assert.equal((await state(p)).day, 2)
    assert.equal((await state(p)).plots['17,18'].age, 1)
    assert.equal((await state(p)).gold, 450)
    await p.close()
  })

  await verify('town', async () => {
    const p = await open()
    await travel(p, 'shop', 'buy')
    await shot(p, 'shop')
    await click(p, 'buyFive', 'pumpkin')
    assert.equal((await state(p)).seeds.pumpkin, 5)
    assert.equal((await state(p)).gold, 150)
    await close(p)
    await idle(p)
    await object(p, 'lina')
    await menu(p, 'chat')
    await shot(p, 'chat')
    await click(p, 'giftMenu', 'lina')
    await click(p, 'gift', 'apple')
    await menu(p, 'chat')
    assert.equal((await state(p)).bonds.lina, 2)
    assert.equal((await state(p)).bag.apple, 2)
    await close(p)
    await travel(p, 'smith', 'forge')
    await close(p)
    await travel(p, 'mill', 'mill')
    await close(p)
    await travel(p, 'bell', 'bell')
    await close(p)
    await travel(p, 'mine')
    assert.equal((await state(p)).map, 'cave')
    await shot(p, 'cave')
    await object(p, 'cave-7-15')
    await idle(p)
    assert.equal((await state(p)).bag.ore, 2)
    await click(p, 'exit')
    await idle(p)
    assert.equal((await state(p)).map, 'valley')
    await p.close()
  })

  await verify('indoor-map', async () => {
    const p = await open()
    await travel(p, 'home')
    assert.equal((await state(p)).map, 'cabin')
    await p.reload()
    await p.waitForSelector('#loading', { state: 'hidden' })
    assert.equal((await state(p)).map, 'cabin')
    await key(p, 'm')
    await menu(p, 'map')
    const snapshot = () => p.locator('#mapview').evaluate(el => el.toDataURL())
    const first = await snapshot()
    await p.locator('.map-people button[data-id=lina]').hover()
    assert.notEqual(await snapshot(), first)
    await shot(p, 'indoor-map')
    await click(p, 'travel', 'lina')
    await menu(p, 'chat')
    assert.equal((await state(p)).map, 'valley')
    await close(p)
    await p.evaluate(() => {
      testGame.s.quest = 5
    })
    for (const id of ['hai', 'su']) {
      await key(p, 'j')
      await menu(p, 'tasks')
      assert.equal(await p.locator('#panel button[data-do=travel]').first().getAttribute('data-id'), id)
      await click(p, 'travel', id)
      await menu(p, 'chat')
      assert.equal((await state(p)).greet[id], 1)
      await close(p)
    }
    await key(p, 'j')
    await click(p, 'claim')
    assert.equal((await state(p)).quest, 6)
    await p.close()
  })

  await verify('fish', async () => {
    const p = await open()
    await travel(p, 'dock')
    await key(p, '6')
    await tile(p, 30.4, 24)
    await wait(p, () => testGame.fish?.phase === 'reel')
    await shot(p, 'fishing')
    await wait(p, () => Math.abs(testGame.fish.needle - testGame.fish.center) < 0.045)
    await key(p, 'Space')
    assert.equal((await state(p)).totals.fish, 1)
    assert.equal((await state(p)).energy, 97)
    await p.close()
  })

  await verify('garden', async () => {
    const p = await open(1366, 816)
    await p.evaluate(() => {
      const s = testGame.s
      s.repairs = { mill: 1, bell: 1 }
      s.gold = 1280
      s.bag = { wood: 14, stone: 8, ore: 4, gem: 1 }
    })
    await travel(p, 'glass', 'glass')
    await click(p, 'repair', 'glass')
    await menu(p, 'botany')
    await shot(p, 'botany')
    await close(p)
    await idle(p)
    for (const index of [6, 8]) {
      await object(p, 'bed-' + index)
      await menu(p, 'blossoms')
      await click(p, 'plantFlower', 'azure')
      await idle(p)
    }
    assert.equal((await state(p)).gold, 650)
    for (let i = 0; i < 2; i++) {
      await travel(p, 'home')
      await object(p, 'bed')
      await menu(p, 'sleep')
      await click(p, 'sleep')
      await menu(p, 'morning')
      await close(p)
    }
    await travel(p, 'glass')
    assert.equal((await state(p)).garden.known.length, 7)
    await shot(p, 'rainbow')
    await object(p, 'bed-4')
    await idle(p)
    assert.equal((await state(p)).bag.prism, 1)
    await key(p, 'b')
    await click(p, 'inspectItem', 'prism')
    await click(p, 'arrange', 'prism')
    await idle(p)
    await tile(p, 19.5, 20.5)
    await idle(p)
    assert.equal((await state(p)).installations[0].type, 'prism')
    await object(p, 'placed-1')
    await menu(p, 'placed')
    await click(p, 'packFlower', 'placed-1')
    assert.equal((await state(p)).bag.prism, 1)
    await p.reload()
    await p.waitForSelector('#loading', { state: 'hidden' })
    assert.equal((await state(p)).garden.known.length, 7)
    assert.equal((await state(p)).installations.length, 0)
    await p.close()
  })

  await verify('friends', async () => {
    const p = await open()
    await p.evaluate(() => {
      testGame.s.bonds.lina = 5
      testGame.s.bag.radish = 4
    })
    await key(p, 'j')
    await click(p, 'tab', 'friends')
    await click(p, 'travel', 'lina')
    await menu(p, 'chat')
    await click(p, 'favor', 'lina')
    await menu(p, 'favor')
    await click(p, 'promise', '1')
    await click(p, 'fulfill', 'lina')
    await shot(p, 'favor')
    assert((await state(p)).favors.lina.done)
    await key(p, 'Escape')
    await menu(p, 'chat')
    await click(p, 'open', 'buy')
    await click(p, 'buyFive', 'radish')
    assert.equal((await state(p)).gold, 290)
    assert.equal((await state(p)).bag.radish, 1)
    await p.close()
  })

  await verify('postcard', async () => {
    const p = await open()
    const download = async name => {
      const pending = p.waitForEvent('download')
      await click(p, 'savePhoto')
      const image = await pending
      const path = 'output/test/' + name + '.png'
      assert(image.suggestedFilename().endsWith('.png'))
      await image.saveAs(path)
      return PNG.sync.read(fs.readFileSync(path))
    }
    await click(p, 'profile')
    await click(p, 'open', 'postcard')
    await menu(p, 'postcard')
    const initial = await state(p)
    const postcard = await download('postcard')
    assert.equal(postcard.width, 1800)
    assert.equal(postcard.height, 1233)
    await click(p, 'photoOption', 'frame')
    const landscape = await download('scene')
    assert.equal(landscape.width, 1728)
    assert.equal(landscape.height, 1008)
    await click(p, 'photoOption', 'farmer')
    const empty = await download('scenery')
    assert(!empty.data.equals(landscape.data))
    assert.deepEqual(initial, await state(p))
    await close(p)
    await travel(p, 'home')
    await p.setViewportSize({ width: 390, height: 844 })
    await key(p, 'v')
    await menu(p, 'postcard')
    for (const option of ['farmer', 'frame', 'near']) await click(p, 'photoOption', option)
    await shot(p, 'interior-photo')
    const small = await download('postcard-cabin')
    assert(small.width >= 1440)
    await key(p, 'v')
    assert.equal((await state(p)).map, 'cabin')
    await p.close()
  })

  await verify('mobile', async () => {
    const p = await open(390, 844, true)
    await shot(p, 'touch')
    await tile(p, 18.5, 18.5, true)
    await idle(p)
    assert.equal((await state(p)).bag.radish, 1)
    await p.locator('#tracker').tap()
    await menu(p, 'tasks')
    await shot(p, 'touch-journal')
    await p.locator('button[data-do=close]').tap()
    await p.locator('button[data-do=map]').tap()
    await menu(p, 'map')
    await shot(p, 'touch-map')
    await p.locator('button[data-do=travel][data-id=shop]').tap()
    await menu(p, 'buy')
    await shot(p, 'touch-buy')
    await p.locator('button[data-do=buy][data-id=carrot]').tap()
    assert.equal((await state(p)).seeds.carrot, 7)
    await p.close()
  })
} finally {
  await browser.close()
}
