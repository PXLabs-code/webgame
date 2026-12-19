import { NPC_IDS, pos } from './data.js'
import { zones, markers, places, treeTypes, sleeping, removed } from './world.js'
import { ripe } from './model.js'
import { villager } from './fair.js'
import { box, frame, arrow, canvas } from './pixel.js'

// Render a paused snapshot. Position markers share the schedule used by
// the outdoor renderer, including when the player loaded an indoor save.
export function drawValleyMap(game, el) {
  const s = game.s,
    r = game.r,
    art = game.art
  const g = el.getContext('2d')
  const unit = el.width / zones.valley.w
  const w = el.width,
    h = el.height
  const base = canvas(w, h)
  base.imageSmoothingEnabled = true
  base.drawImage(r.ground('valley').surface, 0, 0, w, h)
  base.imageSmoothingEnabled = false
  const spots = []
  for (const [cell, plant] of Object.entries(s.plots)) {
    const p = pos(cell),
      x = p.x * unit,
      y = p.y * unit
    box(base, x - 4, y - 4, 8, 8, plant.wet ? '#844b33' : '#b86b41')
    if (ripe(plant)) art.draw(base, plant.id, x, y + 3, 0.27)
    else if (plant.id) box(base, x - 2, y - 1, 4, 3, '#8bcf32')
  }
  for (const o of zones.valley.objects) {
    if (!treeTypes.includes(o.type) || removed(s, o)) continue
    let spr = o.type
    if ((spr === 'appleTree' && sleeping(s, o)) || (spr === 'blossom' && (r.season === 1 || r.season === 2)))
      spr = 'lime'
    if (r.season === 3 && art.frames[spr + 'Snow']) spr += 'Snow'
    art.draw(base, spr, unit * o.x, unit * o.y + (o.dy || 0) / 3, 0.13)
  }
  for (const obj of s.installations) art.draw(base, obj.type, obj.x * unit, obj.y * unit + 3, 0.27)
  for (const [key, , icon] of places) {
    const p = zones.valley.ids.get(key),
      coords = markers[key]
    const x = Math.round((p ? p.x : coords[0]) * unit),
      y = Math.round((p ? p.y : coords[1]) * unit)
    const spr = key === 'glass' && !s.repairs.glass ? 'ruins' : icon
    const size = art.size(spr)
    const scale = Math.min(1, (p?.building ? 39 : 20) / size.w, (p?.building ? 37 : 20) / size.h)
    art.draw(base, spr, x, y + 3, scale)
    spots.push({ key, x, y: y + 3 - (size.h * scale) / 2 })
  }
  if (s.map === 'valley') {
    const x = Math.round(s.player.x * unit),
      y = Math.round(s.player.y * unit)
    frame(base, x - 5, y - 5, 11, 11, '#fffce0', '#4f2121')
    box(base, x - 3, y - 3, 7, 7, '#d82e2b')
  }
  for (const key of NPC_IDS) {
    const o = villager(s, zones.valley.ids.get(key))
    const x = Math.round(o.x * unit),
      y = Math.round(o.y * unit)
    spots.push({ key, x, y, person: true })
  }
  function highlight(key) {
    g.drawImage(base.canvas, 0, 0)
    const p = spots.find(o => o.key === key)
    if (!p) return
    if (p.person) {
      frame(g, p.x - 12, p.y - 32, 25, 27, '#fffce6', '#4f2121')
      art.draw(
        g,
        key + 'Face',
        p.x,
        p.y - 6,
        Math.min(20 / art.size(key + 'Face').w, 24 / art.size(key + 'Face').h),
      )
      arrow(g, p.x, p.y - 7)
    } else arrow(g, p.x, p.y - 23)
  }
  highlight()
  for (const button of el.closest('.map-layout').querySelectorAll('button')) {
    button.onpointerenter = button.onfocus = () => highlight(button.dataset.id)
    button.onpointerleave = button.onblur = () => highlight()
  }
  el.onclick = e => {
    const rect = el.getBoundingClientRect(),
      x = ((e.clientX - rect.left) * w) / rect.width,
      y = ((e.clientY - rect.top) * h) / rect.height
    const d = a => Math.hypot(x - a.x, y - a.y)
    const near = spots.filter(o => !o.person).sort((a, b) => d(a) - d(b))[0]
    if (d(near) < 16) game.travel(near.key)
    else {
      game.menu.close()
      if (s.map !== 'valley') game.exec({ type: 'exit' })
      game.navigate({ point: { x: x / unit, y: y / unit }, walk: true })
    }
  }
}
