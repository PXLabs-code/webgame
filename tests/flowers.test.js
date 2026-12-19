import { strict as assert } from 'node:assert'
import test from 'node:test'
import { act, fresh, stat, sleep } from '../src/model.js'
import { BASE_FLOWERS, FLOWER_IDS, mixPetals, previewCross, neighborhood } from '../src/flowers.js'
import { decode } from '../src/storage.js'

const fixed = () => {
  const s = fresh()
  s.gold = 1280
  s.bag = { wood: 14, stone: 8, ore: 4, gem: 1 }
  const cmd = { type: 'repair', id: 'glass' }
  assert(!act(s, cmd).ok)
  s.repairs = { mill: 1, bell: 1 }
  assert(act(s, cmd).ok)
  assert.equal(s.gold, 680)
  assert.deepEqual(s.bag, {})
  assert.deepEqual(s.garden.known, BASE_FLOWERS)
  return s
}
test('two adjacent empty beds never trigger a same-night chain reaction', () => {
  const s = fixed()
  for (const index of [6, 8]) assert(act(s, { type: 'potFlower', index, id: 'azure' }).ok)
  assert(!act(s, { type: 'potFlower', index: 8, id: 'lemon' }).ok)
  assert(!act(s, { type: 'potFlower', index: 5, id: 'prism' }).ok)
  assert.equal(previewCross(s, 1).id, 'flame')
  assert.equal(previewCross(s, 3).id, 'iris')
  assert.equal(previewCross(s, 5).id, 'mint')
  assert.equal(previewCross(s, 4), null)
  const day = sleep(s)
  assert.deepEqual(day.arg.flowers, ['flame', 'iris', 'mint'])
  assert.equal(s.garden.pots[4], null)
  assert.equal(previewCross(s, 4).id, 'prism')
  sleep(s)
  assert.deepEqual([...s.garden.known].sort(), [...FLOWER_IDS].sort())
  assert.equal(stat(s, 'colors'), 7)
  assert(act(s, { type: 'interact', id: 'glass' }).ok)
  assert.equal(s.map, 'glass')
  assert(act(s, { type: 'interact', id: 'bed-4' }).ok)
  assert.equal(s.bag.prism, 1)
  act(s, { type: 'exit' })
  const build = { type: 'build', id: 'prism', x: 18, y: 23 }
  assert(act(s, build).ok)
  assert(!act(s, build).ok)
  const save = decode(JSON.stringify(s))
  const id = save.installations[0].id
  assert(act(save, { type: 'packFlower', id }).ok)
  assert(!act(save, { type: 'packFlower', id }).ok)
  assert.equal(save.bag.prism, 1)
  assert.equal(save.found.prism, 1)
})
test('colored slots combine only when a distinct new color can be made', () => {
  assert.equal(mixPetals('ruby', 'ruby'), null)
  assert.equal(mixPetals('ruby', 'flame'), null)
  assert.equal(mixPetals('ruby', 'mint'), 'prism')
  assert.deepEqual(neighborhood(0).sort(), [1, 3])
  assert.deepEqual(neighborhood(4).sort(), [1, 3, 5, 7])
  const s = fixed()
  s.garden.pots[7] = { id: 'unsupported', since: 0 }
  assert.throws(() => decode(JSON.stringify(s)))
})
