import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, act, sleep } from '../src/model.js'
import { saveState, loadState, decode, KEY, BACKUP } from '../src/storage.js'

const memory = () => {
  const data = new Map()
  return { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) }
}

test('save and restore inventory, tools and the active location', () => {
  const db = memory(),
    s = fresh()
  for (const id of ['17,18', '18,18', '18,19']) act(s, { type: 'harvest', id })
  act(s, { type: 'claim' })
  act(s, { type: 'interact', id: 'mine' })
  assert(saveState(s, db))
  const saved = loadState(db).state
  assert.equal(saved.map, 'cave')
  assert.equal(saved.quest, 1)
  assert.equal(saved.bag.radish, 3)
  assert.equal(saved.gold, 360)
  assert.deepEqual(saved.player, s.player)
  assert.deepEqual(decode(JSON.stringify(saved)), saved)
})
test('backup survives corrupt current data and repeated identical writes', () => {
  const db = memory(),
    s = fresh()
  assert(saveState(s, db))
  sleep(s)
  assert(saveState(s, db))
  assert(saveState(s, db))
  assert.equal(decode(db.getItem(BACKUP)).day, 1)
  db.setItem(KEY, 'corrupt')
  assert.equal(loadState(db).state.day, 1)
  assert(loadState(db).recovered)
  saveState(s, db)
  assert.equal(decode(db.getItem(BACKUP)).day, 1)
  assert.equal(loadState(db).state.day, 2)
})
test('malformed, oversized and unexpected import data is refused', () => {
  for (const text of ['{', 'null', '{}', '[]', '0'.repeat(1024 ** 2 + 1), '{"version":1}'])
    assert.throws(() => decode(text))
  for (const p of [
    { day: -1 },
    { quest: 22 },
    { bag: { carp: -1 } },
    { bag: { constructor: 4 } },
    { seed: '<script>' },
    { map: '__proto__' },
    { energy: 999 },
    { plots: { '2,3': { id: 'apple', age: 0, wet: false } } },
    { settings: { pace: 9 } },
    { nextId: 0 },
    { installations: [{ id: 'placed-0', type: 'foo' }] },
    { herd: { hen: 200, cow: 2 } },
    { nodes: { __unknown__: 2 } },
  ]) {
    assert.throws(() => decode(JSON.stringify({ ...fresh(), ...p })))
  }
  const safe = decode(JSON.stringify({ ...fresh(), extra: '<script>', flags: { onload: 'bad' } }))
  assert.equal(safe.extra, undefined)
  assert.deepEqual(safe.flags, {})
})
test('storage disabled is recoverable without affecting play', () => {
  const db = {
    setItem() {
      throw Error('full')
    },
    getItem() {
      throw Error('not available')
    },
  }
  assert.equal(saveState(fresh(), db), false)
  assert(loadState(db).damaged)
  assert.equal(loadState(db).state.day, 1)
})
test('an obstructed return location is moved to the spawn point', () => {
  const s = fresh()
  s.player = { x: 16.5, y: 14.5, dir: 'right' }
  assert.deepEqual(decode(JSON.stringify(s)).player, fresh().player)
})

test('moving trees or rocks preserves a farm from the earlier valley layout', () => {
  const s = fresh()
  s.nodes = { 'lime-7-17': 4, 'appleTree-6-38': 3, 'rock-27-27': 3, 'oak-59-31': 2 }
  const updated = decode(JSON.stringify(s))
  assert.deepEqual(updated.nodes, { 'lime-4-17': 4, 'appleTree-6-39': 3, 'rock-26-29': 3 })
  assert.deepEqual(decode(JSON.stringify(updated)), updated)
  s.nodes['oak-59-31'] = -1
  assert.throws(() => decode(JSON.stringify(s)))
})
