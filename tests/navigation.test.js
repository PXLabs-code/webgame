import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, actorList } from '../src/model.js'
import { dist } from '../src/data.js'
import { zones, occupancy, doors, places, markers } from '../src/world.js'
import { clear, route, move } from '../src/navigation.js'
import { objectTarget } from '../src/targets.js'
import { villager } from '../src/fair.js'

for (const [name, zone] of Object.entries(zones)) {
  test('all ' + name + ' interactions have a clear approach', () => {
    const s = fresh()
    s.map = name
    if (name !== 'valley') {
      const [x, y] = doors[name].inside
      s.player = { x, y, dir: 'up' }
    }
    const grid = occupancy(s)
    const blocked = []
    for (const o of zone.objects.concat(actorList(s))) {
      const target = objectTarget(s, o)
      if (!target) continue
      const path = route(grid, s.player, target.point, target.range)
      if (!path) {
        blocked.push(o.id)
        continue
      }
      const walker = { ...s.player }
      for (const p of path) {
        move(grid, walker, p.x - walker.x, p.y - walker.y)
        if (dist(walker, p) > 0.1) {
          blocked.push(o.id + ' corner')
          break
        }
      }
      if (dist(walker, target.point) > target.range + 0.1) blocked.push(o.id + ' out of reach')
    }
    assert.deepEqual(blocked, [])
  })
}
test('every named landmark is connected to every other public entrance', () => {
  const s = fresh(),
    g = occupancy(s),
    z = zones.valley
  const all = places.map(([k]) =>
    markers[k]
      ? { point: { x: markers[k][0], y: markers[k][1] }, range: 0.1 }
      : objectTarget(s, z.ids.get(k)),
  )
  for (const a of all)
    for (const b of all) {
      const origin = route(g, s.player, a.point, a.range).at(-1) || s.player
      assert(route(g, origin, b.point, b.range))
    }
})
test('every local villager remains on a walkable path, including festivals', () => {
  const s = fresh(),
    g = occupancy(s),
    z = zones.valley
  for (const day of [1, 7]) {
    s.day = day
    for (let i = 0; i <= 180; i++) {
      s.minute = (day === 7 ? 840 : 1030) + i / 10
      for (const o of z.objects.filter(o => o.npc)) {
        const p = villager(s, o)
        assert(clear(g, p.x, p.y), o.id + ' ' + s.minute)
      }
    }
  }
})
test('diagonal movement does not clip through a blocked corner', () => {
  const grid = { w: 3, h: 3, mask: [1, 0, 1, 0, 1, 1, 1, 1, 1] }
  const p = { x: 0.5, y: 0.5 }
  assert.equal(route(grid, p, { x: 1.5, y: 1.5 }, 0.1), null)
  move(grid, p, 1, 1)
  assert(p.x < 1 && p.y < 1)
})
