import { wheel, fishingLine } from './motion.js'
import { CROPS, hash, seeded, clamp, pos, seasonOf, weather, wetDay } from './data.js'
import { TILE as T, zones, treeTypes, forestTypes, removed, sleeping, onWater } from './world.js'
import { animals, ripe, reached } from './model.js'
import { canvas, box, line, oval, frame, arrow, heart, sparkle } from './pixel.js'
import { buildGround, plotSurface, sprout } from './terrain.js'
import { fairToday, villager } from './fair.js'
import { meadowDetails, waterLife, birds, festivalLights } from './ecology.js'
import { blooming, potIndex, previewCross } from './flowers.js'

const TAU = Math.PI * 2
const asPixel = n => Math.round(n * T)
const anchor = o => [asPixel(o.x) + (o.dx || 0), asPixel(o.y) + 6 + (o.dy || 0)]
const noiseRng = seeded(814)
const dust = Array.from({ length: 390 }, () => [noiseRng(), noiseRng(), noiseRng(), noiseRng(), noiseRng()])
function daylight(s) {
  if (s.minute < 16 * 60) return 0
  return clamp((s.minute - 16 * 60) / 280, 0, 1)
}

export class Renderer {
  constructor(screen, art, photo = null) {
    this.photo = photo
    this.screen = screen
    this.art = art
    this.g = screen.getContext('2d', { alpha: false })
    this.grounds = new Map()
    this.plotLayer = null
    this.cam = { x: 0, y: 0 }
    this.hits = []
    this.lights = []
    this.bursts = []
    this.lastMap = ''
    this.zoom = 0
    this.runner = 0
    this.meadow = zones.valley.decor.concat(meadowDetails())
  }
  resize(s) {
    const screen = this.screen
    const vw = screen.clientWidth || innerWidth,
      vh = screen.clientHeight || innerHeight
    const vertical = vw < vh * 0.94
    const ideal = vertical ? Math.min(vw / 276, vh / 486) : Math.min(vw / 536, vh / 388)
    const scale =
      s.map === 'cabin'
        ? Math.min(vw / 398, vh / 328)
        : s.map === 'glass'
          ? Math.min(vw / 450, vh / 370)
          : s.map === 'cave'
            ? Math.min(vw / 435, vh / 333)
            : Math.max(ideal, vw / 864, vh / 586) * s.settings.zoom
    const w = this.photo?.w ?? Math.round(vw / scale),
      h = this.photo?.h ?? Math.round(vh / scale)
    if (screen.width !== w || screen.height !== h) {
      screen.width = w
      screen.height = h
      this.g.imageSmoothingEnabled = false
      this.lightLayer = canvas(w, h)
    }
    this.w = w
    this.h = h
    this.zoom = s.settings.zoom
    this.vw = vw
    this.vh = vh
    this.deviceRatio = vw / w
  }
  toWorld(clientX, clientY) {
    const rect = this.screen.getBoundingClientRect()
    return {
      x: (((clientX - rect.left) * this.w) / rect.width + this.cam.x) / T,
      y: (((clientY - rect.top) * this.h) / rect.height + this.cam.y) / T,
    }
  }
  toScreen(x, y) {
    return { x: ((x * T - this.cam.x) * this.vw) / this.w, y: ((y * T - this.cam.y) * this.vh) / this.h }
  }
  objectAt(point) {
    const x = point.x * T,
      y = point.y * T
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i]
      if (this.art.hit(h.sprite, x - h.x, y - h.y, h.scale, h.flip)) return h.object
    }
    return null
  }
  aimLocation(id) {
    const hit = this.hits.find(o => o.object.id === id)
    if (!hit) return
    const size = this.art.size(hit.sprite, hit.scale)
    for (const fy of [0.47, 0.22, 0.7, 0.88, 0.08])
      for (const fx of [0, 0.22, -0.22, 0.35, -0.35]) {
        const x = (hit.x + size.w * fx) / T,
          y = (hit.y - size.h * fy) / T
        if (this.objectAt({ x, y })?.id === id) return this.toScreen(x, y)
      }
  }
  invalidate() {
    this.plotLayer = null
  }
  ground(map) {
    if (!this.grounds.has(map)) this.grounds.set(map, buildGround(map, this.season, this.art))
    return this.grounds.get(map)
  }
  effect(point, type, icon) {
    if (!point) return
    const p = { x: point.x * T, y: point.y * T, t: 0, type, icon }
    this.bursts.push(p)
  }
  focus(s) {
    const zone = zones[s.map]
    const { w, h } = this
    const cx = Math.round(s.player.x * T - w / 2),
      cy = Math.round((s.player.y - 0.35) * T - h / 2)
    const target = (n, max, view) => (view > max ? Math.round((max - view) / 2) : clamp(n, 0, max - view))
    this.cam.x = target(cx, zone.w * T, w)
    this.cam.y = target(cy, zone.h * T, h)
  }
  visible(x, y, pad = 125) {
    return (
      x > this.cam.x - pad &&
      x < this.cam.x + this.w + pad &&
      y > this.cam.y - pad &&
      y < this.cam.y + this.h + pad
    )
  }
  render(s, v, dt) {
    const g = this.g,
      zone = zones[s.map]
    if (this.lastMap !== s.map || this.zoom !== s.settings.zoom) {
      this.resize(s)
      this.lastMap = s.map
      this.bursts.length = 0
    }
    this.focus(s)
    const season = seasonOf(s.day)
    if (season !== this.season) {
      this.season = season
      this.grounds.clear()
      this.art.changeSeason(season)
    }
    const ground = this.ground(s.map)
    const world = s.map === 'valley',
      motion = s.settings.motion,
      t = motion ? v.elapsed : 0
    this.hits.length = 0
    this.lights.length = 0
    if (!this.lightLayer) this.lightLayer = canvas(this.w, this.h)
    g.save()
    g.translate(-this.cam.x, -this.cam.y)
    box(
      g,
      this.cam.x,
      this.cam.y,
      this.w,
      this.h,
      s.map === 'cabin'
        ? '#291c22'
        : s.map === 'cave'
          ? '#141625'
          : s.map === 'glass'
            ? '#203438'
            : '#5aab53',
    )
    g.drawImage(ground.surface, 0, 0)
    if (world) {
      this.water(ground, t)
      waterLife(this, s, t)
      if (!this.plotLayer) this.plotLayer = plotSurface(s.plots, zone.w, zone.h)
      g.drawImage(this.plotLayer, 0, 0)
    }
    if (v.walking) this.runner += dt * (v.running ? 1.45 : 1)
    const draw = []
    for (const raw of zone.objects) {
      const obj = villager(s, raw)
      const [x, y] = anchor(obj)
      if (!this.visible(x, y, 156)) continue
      if (removed(s, obj)) {
        if (forestTypes.includes(obj.type)) this.art.draw(g, 'stump', x, y, 0.74)
        else {
          oval(g, x, y, 7, 2, '#532f2444')
          box(g, x - 3, y - 1, 3, 1, '#a5a0a4')
          box(g, x + 1, y, 2, 1, '#c0bfc2')
        }
        continue
      }
      if (obj.type === 'exit') {
        if (!this.photo) arrow(g, x, y - 10 + Math.sin(t * 3) * 1.5)
        continue
      }
      let sprite = obj.sprite || obj.type
      const scale = obj.scale || 1
      if (obj.type === 'glass' && !s.repairs.glass) sprite = 'ruins'
      if (obj.type === 'planter') {
        const pot = s.garden.pots[potIndex(obj.id)]
        if (pot) sprite = blooming(s, pot) ? pot.id : 'seedling'
        if (!pot && previewCross(s, potIndex(obj.id))) sparkle(g, x, y - 23, t * 4, '#fffdb2', 2)
        if (sprite === 'prism') this.lights.push([x, y - 17, 46, '#bdfdfa21'])
      }
      if (sleeping(s, obj))
        sprite = obj.type === 'appleTree' ? 'lime' : obj.type === 'berryBush' ? 'bush' : sprite
      if ((season === 1 || season === 2) && obj.type === 'blossom') sprite = 'lime'
      if (season === 3 && this.art.frames[sprite + 'Snow']) sprite += 'Snow'
      const { w, h } = this.art.size(sprite, scale)
      this.shadow(obj, x, y, w)
      draw.push({
        obj,
        x,
        y,
        sprite,
        scale,
        w,
        h,
        flip: obj.type === 'mill',
        z: obj.y + (obj.type === 'pot' ? 0.12 : 0),
      })
    }
    if (world) {
      for (const o of this.meadow) {
        if (season === 3 && !['log', 'gravel', 'bush'].includes(o.sprite)) continue
        const x = asPixel(o.x),
          y = asPixel(o.y)
        if (!this.visible(x, y, 50)) continue
        oval(g, x, y - 1, 11 * o.scale, 2, o.sprite === 'lily' ? '#27628977' : '#355d334d')
        draw.push({
          obj: o,
          x,
          y,
          sprite: season === 3 && o.sprite === 'bush' ? 'bushSnow' : o.sprite,
          scale: o.scale,
          z: o.y - 0.22,
          decor: true,
        })
      }
      if (fairToday(s.day)) {
        draw.push({ x: 37.9 * T, y: 17.62 * T, sprite: 'arch', scale: 0.83, z: 17.62, decor: true })
        draw.push({ x: 38 * T, y: 19.6 * T, sprite: 'cartFest', scale: 1, z: 19.6, decor: true })
      }
      if (s.fair.prizes.some(v => v >= 90))
        draw.push({ x: 12.5 * T, y: 15.02 * T, sprite: 'cup', scale: 0.78, z: 15.9, decor: true })
      for (const a of s.installations) {
        const [x, y] = anchor(a)
        if (!this.visible(x, y)) continue
        if (a.type === 'prism') this.lights.push([x, y - 15, 47, '#bdfdfa21'])
        oval(g, x, y, 11, 3, '#4263325e')
        draw.push({ obj: a, x, y, sprite: a.type, scale: 1, z: a.y, w: 24, h: this.art.size(a.type).h })
      }
      for (const o of animals(s)) {
        const moving = o.type !== 'cat'
        const cycle = t * (o.type === 'cow' ? 0.48 : 0.84) + o.x * 2.17
        const dx = moving ? Math.round(Math.sin(cycle) * 7) : 0
        const walk = moving && Math.abs(Math.cos(cycle)) > 0.55
        const eating = !walk && Math.sin(t * 4 + o.y) > 0.3
        const flip = o.type === 'cat' ? false : Math.cos(cycle) < 0
        const frame =
          o.type === 'cat'
            ? s.minute >= 18 * 60 || t % 23 > 19
              ? 2
              : 0
            : eating
              ? 2
              : walk
                ? Math.floor(t * 5) % 2
                : 0
        const sprite = o.type + frame
        const x = asPixel(o.x) + dx,
          y = asPixel(o.y) + 5 + (walk && frame ? 1 : 0)
        const { w, h } = this.art.size(sprite)
        oval(g, x, y - 1, w * 0.43, Math.max(3, w * 0.1), '#42332658')
        draw.push({ obj: o, x, y, sprite, flip, w, h, z: o.y, scale: 1 })
      }
      for (const [key, p] of Object.entries(s.plots)) {
        if (!p.id) continue
        const q = pos(key),
          x = asPixel(q.x),
          y = asPixel(q.y) + 8
        if (!this.visible(x, y, 36)) continue
        if (!ripe(p)) sprout(g, x, y, p.age / CROPS[p.id].days)
        else {
          const scale = ['tomato', 'corn', 'sunflower'].includes(p.id) ? 1.11 : 0.91
          oval(g, x, y - 1, 9, 3, '#60282169')
          draw.push({ x, y, z: q.y + 0.06, sprite: p.id, scale, crop: true, phase: hash(x, y) * 10 })
        }
      }
    }
    const show = this.photo?.farmer !== false
    const px = show ? asPixel(s.player.x) : -1000,
      py = asPixel(s.player.y) + 3
    if (show) {
      oval(g, px, py - 1, 11, 4, '#42273050')
      oval(g, px, py - 1, 8, 2, '#3b282b44')
      draw.push({ player: true, x: px, y: py, z: s.player.y + 0.09 })
    }
    this.marker(v, false)
    draw.sort((a, b) => a.z - b.z)
    for (const a of draw) {
      if (a.player) {
        this.farmer(s, v, a.x, a.y)
        continue
      }
      if (a.crop || a.decor) {
        this.art.draw(g, a.sprite, a.x, a.y, a.scale)
        if (a.crop && motion && (t + a.phase) % 5 < 0.57) sparkle(g, a.x + 6, a.y - 17, (t + a.phase) * 11)
        continue
      }
      this.entity(s, a, t, px, py, v)
    }
    if (world) {
      festivalLights(this, s, t)
      if (motion) birds(this, s, t, dt)
      this.ambient(s, t, ground)
    }
    this.marker(v, true)
    if (v.fish) fishingLine(g, s, v, px, py)
    this.atmosphere(s, t)
    this.effects(s, dt)
    g.restore()
  }
  shadow(o, x, y, w) {
    const g = this.g
    if (treeTypes.includes(o.type)) {
      oval(g, x + 8, y - 4, w * 0.47, w * 0.165, '#2446254e')
      oval(g, x + 4, y - 3, w * 0.35, w * 0.095, '#32452042')
      oval(g, x, y, w * 0.19, 4, '#49311c69')
    } else if (o.building) {
      const l = x - w / 2
      for (let i = 0; i < 7; i++) box(g, l + 5 + i, y + i - 6, w - 5, 1, '#54351e4a')
      box(g, l + 5, y - 6, w - 8, 7, '#50342151')
      box(g, l + 14, y + 1, w - 12, 2, '#462f2237')
    } else {
      oval(g, x + 1, y - 1, w * 0.47, Math.max(2, w * 0.12), '#42351c50')
      oval(g, x, y, w * 0.32, 2, '#432c1a46')
    }
  }
  entity(s, a, t, px, py, v) {
    const { obj: o, sprite, x, y, w, h, scale, flip } = a
    const g = this.g
    const highlight = v.hover?.obj?.id === o.id
    const fade =
      Math.abs(x - px) < w / 2 + 4 &&
      py < y - 5 &&
      py > y - h + 2 &&
      (h > 34 || treeTypes.includes(o.type)) &&
      a.z > s.player.y
    // Allow walking behind leaves and roofs without losing sight of the farmer.
    if (fade) g.globalAlpha = o.fixed ? 0.13 : o.building ? 0.52 : 0.32
    const dy = o.walking
      ? Math.round(Math.sin(t * 12) * 1.5)
      : (o.npc || o.type === 'hedgehog') && Math.sin(t * 3 + x * 0.1) > 0.54
        ? -1
        : 0
    if (highlight) g.filter = 'brightness(1.13)'
    this.art.draw(g, sprite, x, y + dy, scale, flip)
    if (highlight) g.filter = 'none'
    if (fade) g.globalAlpha = 1
    if (!o.fixed && (o.type !== 'pot' || o.id.startsWith('placed-')))
      this.hits.push({ object: o, sprite, x, y, scale, flip })
    switch (o.type) {
      case 'home':
      case 'smith': {
        const sx = x - w * 0.305,
          sy = y - h + 5
        for (let i = 0; i < 5; i++) {
          const f = (t * 0.23 + i * 0.2) % 1
          oval(
            g,
            sx + Math.sin(f * 6.28) * 2 + f * 10,
            sy - f * 29,
            2 + f * 4,
            2 + f * 2,
            'rgba(255,251,233,' + 0.65 * (1 - f) + ')',
          )
        }
        this.lights.push([x, y - 39, 43], [x - 35, y - 34, 30], [x + 35, y - 34, 30])
        if (daylight(s) > 0.32 && o.type === 'home') {
          box(g, x - 42, y - 44, 10, 15, '#ffd369ad')
          box(g, x + 32, y - 44, 10, 15, '#ffd369ad')
        }
        break
      }
      case 'lamp':
        this.lights.push([x + w * 0.27, y - h * 0.47, 42])
        break
      case 'mine':
        this.lights.push([x - 29, y - 40, 30])
        break
      case 'hearth':
        this.lights.push([x, y - 11, 55])
        for (let j = 0; j < 4; j++) box(g, x - 11 + j * 6, y - 14 + Math.sin(t * 7 + j) * 3, 3, 5, '#ffdb4c')
        break
      case 'vein':
      case 'crystal': {
        this.lights.push([x, y - 10, 31, o.type === 'crystal' ? '#d858fb0d' : '#48d5ff0d'])
        if ((t + x * 0.13) % 2 < 1) sparkle(g, x + 2, y - 16, t * 5 + x)
        break
      }
      case 'mill': {
        if (s.repairs.mill && !fade) wheel(g, x - 32, y - 29, t)
        break
      }
      case 'bell':
        if (s.repairs.bell) {
          this.lights.push([x, y - 25, 66])
          sparkle(g, x + 12, y - 26, t * 6)
        }
        break
      case 'hedgehog':
      case 'mail': {
        if (!this.photo && o.type === 'mail' && reached(s)) arrow(g, x, y - h - 11 + Math.sin(t * 4) * 2)
        break
      }
      case 'hive':
        if (s.day - o.since >= 2) sparkle(g, x + 6, y - h, t * 6)
        break
      case 'vault':
        if (!s.nodes.vault) sparkle(g, x + 4, y - 13, t * 5)
        break
    }
    if (!this.photo && o.npc && s.greet[o.id] !== s.day) {
      const yy = y - h - 10 + Math.round(Math.sin(t * 3) * 1.1)
      frame(g, x - 7, yy, 15, 8, '#fffce1', '#562e25')
      box(g, x - 1, yy + 7, 3, 2, '#562e25')
      for (const u of [-4, 0, 4]) box(g, x + u - 1, yy + 3, 2, 2, '#743c27')
    }
  }
  farmer(s, v, x, y) {
    const g = this.g,
      dir = s.player.dir
    const side = dir === 'left' || dir === 'right',
      flip = dir === 'left'
    const step = v.walking ? [0, 1, 2, 1][Math.floor(this.runner * 10) % 4] : 1
    const bob = !v.walking
      ? s.settings.motion && Math.sin(v.elapsed * 2.8) > 0.6
        ? -1
        : 0
      : step === 1
        ? -1
        : 0
    const anim = v.action
    const f = anim ? clamp((v.elapsed - anim.start) / anim.duration, 0, 1) : 1
    const lean = Math.sin(Math.PI * f)
    this.art.draw(
      g,
      s.identity.outfit + (side ? 'side' : dir === 'up' ? 'back' : 'front') + step,
      x + Math.round(lean * (flip ? -2 : 2)),
      y + bob,
      1 - lean * 0.085,
      flip,
    )
    if (f < 1 && anim?.sprite) {
      const facing = flip ? -1 : 1
      g.save()
      g.translate(x + facing * 9, y - 13)
      g.scale(facing, 1)
      g.rotate(anim.sprite === 'can' ? -lean * 0.77 : lean * 1.23 - 0.75)
      this.art.draw(g, anim.sprite, 7, 2, 0.72, anim.sprite === 'can')
      g.restore()
    }
    if (v.walking && s.settings.motion && Math.sin(this.runner * 12) > 0.4) {
      box(g, x + (flip ? 9 : -9), y, 3, 2, '#fff8be96')
      box(g, x + (flip ? 12 : -12), y - 3, 2, 2, '#ffe89f63')
    }
  }
  marker(v, front) {
    const g = this.g
    if (front) {
      const batch = v.press?.batch ?? v.queue
      if (batch && batch.length > 0)
        for (const t of batch) {
          const x = asPixel(t.point.x) - 12,
            y = asPixel(t.point.y) - 12
          box(g, x + 1, y + 1, 22, 22, '#ffe2814d')
          for (const i of [0, 1]) {
            box(g, x, y + i * 23, 24, 1, '#fff9bd')
            box(g, x + i * 23, y, 1, 24, '#fff9bd')
          }
        }
    }
    const target = v.destination || v.hover
    if (!target || v.fish) return
    const { x, y } = target.point
    if (target.obj) {
      if (!front) return
      const hit = this.hits.find(h => h.object.id === target.obj.id)
      if (hit)
        arrow(g, hit.x, hit.y - this.art.size(hit.sprite, hit.scale).h - 12 + Math.sin(v.elapsed * 4) * 1.6)
      return
    }
    const l = Math.floor(x) * T,
      u = Math.floor(y) * T
    if (!front) {
      if (v.placing) {
        g.globalAlpha = 0.72
        this.art.draw(g, v.placing.type, l + 12, u + 19)
        g.globalAlpha = 1
      }
      if (v.destination?.walk) {
        oval(g, x * T, y * T, 5, 3, '#fff6ce')
        oval(g, x * T, y * T, 3, 2, '#b06933')
      }
      return
    }
    if (target.walk && !v.placing) return
    const c = target.invalid ? '#ff8665' : v.destination ? '#ffe077' : '#fffde3'
    for (const i of [0, 1])
      for (const j of [0, 1]) {
        const dx = i ? -1 : 1,
          dy = j ? -1 : 1,
          px = l + i * (T - 1),
          py = u + j * (T - 1)
        for (const [k, color] of [
          [1, '#733923'],
          [0, c],
        ]) {
          box(g, px, py + k, 6 * dx, 2 * dy, color)
          box(g, px, py + k, 2 * dx, 6 * dy, color)
        }
      }
  }
  water(bg, t) {
    const g = this.g
    for (const [x, y, f] of bg.ripples) {
      if (!this.visible(x, y, 8)) continue
      const u = Math.sin(t * 2.8 + f * 6)
      const sx = x + Math.round(Math.sin(t * 0.92 + f * 3) * 2)
      const width = Math.round(3 + u * 3)
      box(g, sx, y, width, 1, u > 0.7 ? '#c5f9ea' : '#9ce7da')
      if (u > 0.5) box(g, sx + 3, y + 2, 2, 1, '#74dace')
      if (u > 0.9 && f > 3.5) sparkle(g, sx, y, t * 6 + f)
    }
    for (let i = 0; i < 11; i++) {
      const x = 31 + Math.sin(t * 0.56 + i * 7.3) * 1.42
      const y = 4 + i * 3.29 + Math.sin(t * 0.43 + i * 4.63) * 1.08
      if (onWater(x, y) && onWater(x - 0.34, y) && onWater(x + 0.34, y) && onWater(x, y + 0.1)) {
        const u = x * T,
          v = y * T,
          k = Math.cos(t * 0.56 + i * 7.3) > 0 ? -1 : 1
        oval(g, u, v, 5, 2, '#1d57795c')
        box(g, u + 4 * k, v - 1, 3 * k, 3, '#1d577953')
        box(g, u + 7 * k, v + Math.sin(t * 7) * 2 - 1, 2, 3, '#1d57796b')
      }
    }
  }
  ambient(s, t, ground) {
    const g = this.g
    if (!s.settings.motion) return
    if (s.minute < 1120 && !wetDay(s.day) && this.season !== 3) {
      for (const [x, y, f] of ground.flies) {
        if (!this.visible(x, y, 32)) continue
        const u = x + Math.sin(t * 0.93 + f) * 19,
          v = y + Math.sin(t * 1.8 + 2 * f) * 5 + Math.cos(t + f) * 9 - 9
        const k = Math.round(1.8 + Math.sin(t * 14 + f) * 1.1)
        const pale = f < 4 ? '#fff9aa' : f < 8 ? '#fff8ed' : '#a6efff'
        const edge = f < 4 ? '#de8233' : f < 8 ? '#cd9352' : '#497cba'
        oval(g, u, v + 11, 2, 1, '#36442a3b')
        for (const i of [-1, 1]) {
          box(g, u + i, v - 2, i * k, 3, edge)
          box(g, u + i, v - 2, i * (k - 1), 2, pale)
          box(g, u + i, v + 1, i * (k - 1), 1, pale)
        }
        box(g, u, v - 1, 1, 3, '#69382a')
      }
    }
    if (this.season === 0 || this.season === 2) {
      for (const a of zones.valley.objects) {
        if (a.type !== 'blossom' || !this.visible(a.x * T, a.y * T)) continue
        for (let j = 0; j < 11; j++) {
          const f = (t * 0.13 + dust[j][1]) % 1
          const x = a.x * T + 32 * f + Math.sin(f * 9 + j) * 9 + dust[j][2] * 78 - 39
          const y = a.y * T - 51 + f * 78
          box(g, x, y, 1 + Math.abs(Math.sin(f * 8 + j)) * 2, 1, this.season === 0 ? '#fff3ed' : '#ffdf70')
          box(g, x + 1, y + 1, 2, 1, this.season === 0 ? '#ffa4bf' : '#db7137')
        }
      }
    }
    if (!wetDay(s.day))
      for (let i = 0; i < 42; i++) {
        const [a, b, c, d] = dust[i]
        const x = ((a * this.w + t * 4 * c) % this.w) + this.cam.x,
          y = b * this.h + this.cam.y + Math.sin(t + a * 20) * 7
        if (daylight(s) > 0.74) {
          if (Math.sin(t * 3 + d * 10) > 0.4) {
            oval(g, x, y, 3, 3, '#f3ff7655')
            box(g, x, y, 2, 2, '#fbff84')
          }
        } else if (Math.sin(t * 2 + d * 20) > 0.5) box(g, x, y, 1 + c, 1 + c, '#fffbc4b3')
      }
  }
  atmosphere(s, t) {
    const g = this.g,
      l = this.lightLayer
    const night = daylight(s),
      sky = weather(s.day)
    const cave = s.map === 'cave',
      cabin = s.map === 'cabin' || s.map === 'glass'
    const storm = !cave && !cabin && (sky === 'rain' || sky === 'snow')
    if (!cave && !cabin && sky === 'cloud') box(g, this.cam.x, this.cam.y, this.w, this.h, '#4c5e9018')
    if (night > 0.04 && night < 0.91 && !cave)
      box(g, this.cam.x, this.cam.y, this.w, this.h, 'rgba(247,112,30,' + Math.sin(night * 3.45) * 0.22 + ')')
    if (cave || night > 0.09 || storm) {
      l.clearRect(0, 0, this.w, this.h)
      const alpha = cave ? 0.58 : Math.min(0.63, (cabin ? 0.32 : 0.61) * night + (storm ? 0.18 : 0))
      l.fillStyle = 'rgba(24,25,69,' + alpha + ')'
      l.fillRect(0, 0, this.w, this.h)
      l.globalCompositeOperation = 'destination-out'
      if (cave || night > 0.55) this.lights.push([s.player.x * T, s.player.y * T - 10, cave ? 105 : 57])
      const glowing = cave || night > 0.37 || cabin
      if (glowing)
        for (const [x, y, r] of this.lights) {
          const u = x - this.cam.x,
            v = y - this.cam.y
          const grad = l.createRadialGradient(u, v, 1, u, v, r)
          grad.addColorStop(0, '#fffffffc')
          grad.addColorStop(0.5, '#ffffffa5')
          grad.addColorStop(1, '#ffffff00')
          l.fillStyle = grad
          l.fillRect(u - r, v - r, r * 2, r * 2)
        }
      l.globalCompositeOperation = 'source-over'
      g.drawImage(l.canvas, this.cam.x, this.cam.y)
      if (glowing)
        for (const [x, y, r, color] of this.lights) {
          if (r >= 55) continue
          for (let i = 1; i < 5; i++) oval(g, x, y, r * 0.22 * i, r * 0.22 * i, color || '#ffae3012')
          if (!color) oval(g, x, y, 3, 4, '#ffef909e')
        }
    }
    if (storm) {
      const snow = sky === 'snow'
      for (const [a, b, c, d] of dust) {
        const x =
          this.cam.x +
          ((a * this.w - t * (snow ? 6 : 32) + this.w * 10000) % this.w) +
          Math.sin(t * c) * (snow ? 10 : 2)
        const y = this.cam.y + ((b * this.h + t * (snow ? 18 + c * 12 : 154 + c * 73)) % this.h)
        if (snow) box(g, x, y, d * 2 + 1, d * 2 + 1, '#fffeeab5')
        else {
          line(g, x, y, x - 1 - c, y + 3 + c * 3, '#c7f6fa8f')
          if ((t * 3 + d * 5) % 1 < 0.14)
            box(g, this.cam.x + a * this.w, this.cam.y + b * this.h, 3, 1, '#caf7faaf')
        }
      }
    }
  }
  effects(s, dt) {
    const g = this.g
    for (const b of this.bursts) {
      b.t += dt
      const t = b.t / 0.79
      if (t > 1) continue
      const colors = {
        splash: ['#4ec6ff', '#e1fcff'],
        dig: ['#e2a54f', '#894727'],
        stone: ['#a5b4cf', '#edf3ee'],
        chop: ['#e6b360', '#9a533a'],
        pick: ['#fff6ac', '#d5e85e'],
        plant: ['#a8d849', '#fcdd68'],
      }
      if (s.settings.motion && colors[b.type])
        for (let i = 0; i < 10; i++) {
          const dx = Math.cos((i * TAU) / 10) * 15 * t,
            dy = Math.sin((i * TAU) / 10) * 8 * t - 24 * t + 32 * t * t
          if (t < 0.81) box(g, b.x + dx, b.y + dy, 2, 2, colors[b.type][i % 2])
        }
      if (b.type === 'heart') heart(g, b.x, b.y - 23 - t * 13)
      else if (b.icon && ['pick', 'stone', 'reward', 'chop'].includes(b.type)) {
        g.globalAlpha = Math.min(1, (1 - t) * 4)
        this.art.draw(g, b.icon, b.x, b.y - 12 - t * 20, 0.7)
        g.globalAlpha = 1
      }
    }
    this.bursts = this.bursts.filter(b => b.t < 0.8)
  }
}
