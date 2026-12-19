import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CROPS,
  CROP_IDS,
  DAY_END,
  ITEMS,
  FISH,
  SEASON_DAYS,
  order,
  seasonOf,
  price,
  wetDay,
  cell,
  weather,
} from '../src/data.js'
import { judge, exhibits } from '../src/fair.js'
import { act, fresh, clockTick, sleep, catchFish, ripe, stat, maxEnergy } from '../src/model.js'
import { decode } from '../src/storage.js'

const run = (s, type, id, extra = {}) => act(s, { type, id, ...extra })
const checkSave = s => assert.deepEqual(decode(JSON.stringify(s)), s)
function reject(s, type, id, extra) {
  const before = structuredClone(s)
  assert.equal(run(s, type, id, extra).ok, false)
  assert.deepEqual(s, before)
}
test('all crops wait for water, mature after exactly their stated time, then harvest or regrow', () => {
  for (const id of CROP_IDS) {
    const s = fresh(),
      k = '18,21',
      p = s.plots[k]
    s.seed = id
    s.seeds[id] = 1
    assert(run(s, 'plant', k).ok)
    assert.equal(s.seeds[id], 0)
    sleep(s)
    assert.equal(p.age, 0)
    for (let i = 0; i < CROPS[id].days; i++) {
      assert(!ripe(p))
      if (!p.wet) assert(run(s, 'water', k).ok)
      sleep(s)
    }
    assert(ripe(p))
    run(s, 'harvest', k)
    assert.equal(s.bag[id], 1)
    assert(!ripe(p))
    reject(s, 'harvest', k)
    if (CROPS[id].regrow) {
      assert.equal(p.id, id)
      for (let j = 0; j < CROPS[id].regrow; j++) {
        if (!p.wet) run(s, 'water', k)
        sleep(s)
      }
      assert(ripe(p))
      run(s, 'harvest', k)
      assert.equal(s.bag[id], 2)
    } else assert.equal(p.id, '')
    checkSave(s)
  }
})
test('time passes consistently, seasons cycle, rain and snow water new and old plots', () => {
  const s = fresh()
  const start = s.minute
  s.settings.pace = 0.5
  clockTick(s, 19)
  assert.equal(s.minute, start + 19)
  s.minute = DAY_END - 0.02
  assert.equal(clockTick(s, 1).panel, 'morning')
  assert.equal(s.day, 2)
  for (let i = 2; i < SEASON_DAYS * 8 + 1; i++) {
    assert.equal(seasonOf(i), Math.floor((i - 1) / SEASON_DAYS) % 4)
    assert(Object.values(s.plots).every(p => p.wet === wetDay(i)))
    if (i === 3) {
      assert.equal(weather(i), 'rain')
      assert(run(s, 'till', '18,23').ok)
      assert(s.plots['18,23'].wet)
    }
    if (i === 45) assert.equal(weather(i), 'snow')
    sleep(s)
  }
  assert.equal(seasonOf(s.day), 0)
  checkSave(s)
})
test('payment, planting and harvesting are atomic with insufficient resources', () => {
  const s = fresh()
  reject(s, 'sell', 'radish')
  reject(s, 'sell', 'apple', { n: 4 })
  reject(s, 'buy', 'corn', { n: -3 })
  reject(s, 'sell', 'apple', { n: NaN })
  reject(s, 'buy', 'radish', { n: 1000 })
  reject(s, 'till', '1,2')
  reject(s, 'eat', 'apple')
  reject(s, 'mill')
  reject(s, 'repair', 'bell')
  reject(s, 'build', 'sprinkler', { x: 18, y: 23 })
  reject(s, 'claim')
  reject(s, 'order')
  reject(s, 'adopt', 'cow', { n: 0 })
  s.energy = 0
  reject(s, 'till', '18,23')
  reject(s, 'plant', '18,21')
  reject(s, 'water', '18,21')
  reject(s, 'cast')
  run(s, 'eat', 'apple')
  assert.equal(s.energy, ITEMS.apple.food)
  assert.equal(s.bag.apple, 2)
  assert.equal(price('radish', 1), 30)
  assert.equal(price('radish', 14), 38)
  checkSave(s)
})
test('friendship and daily order cannot be claimed twice', () => {
  const s = fresh()
  run(s, 'interact', 'mo')
  run(s, 'interact', 'mo')
  assert.equal(s.bonds.mo, 1)
  run(s, 'gift', 'mo', { item: 'apple' })
  assert.equal(s.bonds.mo, 4)
  reject(s, 'gift', 'mo', { item: 'apple' })
  run(s, 'harvest', '17,18')
  run(s, 'harvest', '18,18')
  assert.equal(order(s.day).n, 2)
  assert(run(s, 'order').ok)
  reject(s, 'order')
  assert.equal(stat(s, 'met'), 1)
  sleep(s)
  run(s, 'interact', 'mo')
  run(s, 'gift', 'mo', { item: 'apple' })
  assert.equal(s.bonds.mo, 8)
  assert.equal(s.seeds.sunflower, 4)
  assert.equal(stat(s, 'friends'), 1)
  checkSave(s)
})
test('replenishing mines, fruit trees and daily animal yield', () => {
  const s = fresh()
  for (const k of ['hen1', 'hen2', 'cow1', 'cat', 'hen1', 'cow1', 'cat']) run(s, 'interact', k)
  assert.equal(s.bag.egg, 2)
  assert.equal(s.bag.milk, 1)
  assert.equal(s.totals.pets, 1)
  run(s, 'interact', 'appleTree-10-17')
  assert.equal(s.bag.apple, 5)
  reject(s, 'interact', 'appleTree-10-17')
  run(s, 'interact', 'mine')
  run(s, 'interact', 'cave-7-15')
  reject(s, 'interact', 'cave-7-15')
  assert.equal(s.bag.ore, 2)
  run(s, 'interact', 'vault')
  reject(s, 'interact', 'vault')
  sleep(s)
  reject(s, 'interact', 'appleTree-10-17')
  run(s, 'interact', 'mine')
  run(s, 'interact', 'cave-7-15')
  assert.equal(s.bag.ore, 4)
  sleep(s)
  assert(run(s, 'interact', 'appleTree-10-17').ok)
  checkSave(s)
})
test('tool upgrades, automatic watering, moving a sprinkler and cooking', () => {
  const s = fresh()
  Object.assign(s.bag, { wood: 30, stone: 18, ore: 9, wheat: 5, egg: 1 })
  s.gold = 600
  run(s, 'build', 'bag')
  reject(s, 'build', 'bag')
  assert.equal(maxEnergy(s), 130)
  run(s, 'build', 'can')
  const k = cell(17, 19)
  run(s, 'water', k)
  assert.equal(s.daily.watered, 9)
  run(s, 'build', 'sprinkler', { x: 18, y: 23 })
  assert.equal(s.installations.length, 1)
  const id = s.installations[0].id
  reject(s, 'relocate', id, { x: 18, y: 19 })
  reject(s, 'relocate', id, { x: 16, y: 22 }) // Fence
  assert(run(s, 'relocate', id, { x: 15, y: 22 }).ok)
  sleep(s)
  assert.equal(s.daily.watered, 3)
  assert(run(s, 'cook', 'bread').ok)
  reject(s, 'cook', 'bread')
  assert.equal(s.bag.wheat, 3)
  checkSave(s)
})
test('fair scoring, one entry per fair, and no duplicate item charging', () => {
  const s = fresh()
  const items = ['strawberry', 'koi', 'bread']
  for (const k of items) s.bag[k] = 2
  const best = judge(s, items)
  assert.equal(best.score, 100)
  reject(s, 'exhibit', '', { items })
  s.day = 7
  reject(s, 'exhibit', '', { items: ['apple', 'apple', 'koi'] })
  reject(s, 'exhibit', '', { items: ['apple', 'koi'] })
  assert.equal(judge(s, ['goldfish']), null)
  assert.equal(judge(s, ['ore']), null)
  assert(!exhibits.includes('wood'))
  assert(run(s, 'exhibit', '', { items }).ok)
  assert.equal(s.bag.strawberry, 1)
  assert.equal(s.gold, 320 + best.reward)
  assert.equal(s.fair.prizes[0], 100)
  reject(s, 'exhibit', '', { items })
  s.day = 14
  assert(run(s, 'exhibit', '', { items }).ok)
  assert.equal(stat(s, 'wins'), 2)
  checkSave(s)
})
test('all four fish are obtainable, length records only improve', () => {
  const s = fresh()
  let longest = 0
  for (let i = 0; i < 120; i++) {
    s.cast = i + 1
    s.player.y = i % 2 ? 24 : 17
    s.minute = i % 3 ? 1110 : 580
    catchFish(s, i % 7 === 2)
    if (s.records.carp) {
      assert(s.records.carp >= longest)
      longest = s.records.carp
    }
  }
  assert(FISH.every(id => s.records[id] > 0))
  assert.equal(s.totals.fish, 120)
  checkSave(s)
})
test('plots can be restored to grass without duplicating seeds or destroying neighboring crops', () => {
  const s = fresh()
  const prior = s.plots['12,19']
  s.tool = 0
  assert.equal(run(s, 'manage', '12,20').panel, 'plot')
  run(s, 'clearPlot', '12,20')
  assert.equal(s.plots['12,20'].id, '')
  assert.equal(s.seeds.strawberry, undefined)
  assert.deepEqual(s.plots['12,19'], prior)
  run(s, 'clearPlot', '12,20')
  assert.equal(s.plots['12,20'], undefined)
  reject(s, 'clearPlot', '12,20')
  assert.equal(s.energy, 98)
  checkSave(s)
})
test('player labels and outfit ids are validated before rendering imported content', () => {
  const s = fresh()
  for (const name of ['<img>', '有七个字的名字', '\u0000', '"onclick', 'a b', '']) {
    s.identity.name = name
    assert.throws(() => decode(JSON.stringify(s)))
  }
  s.identity.name = '阿禾'
  s.identity.outfit = 'constructor'
  assert.throws(() => decode(JSON.stringify(s)))
  s.identity.outfit = 'fern'
  checkSave(s)
})
