import { clamp, dist, ITEMS, CROPS, TOOLS, hash } from './data.js'
import { occupancy, zones, markers } from './world.js'
import { act, clockTick, catchFish, task, nextSnack } from './model.js'
import { loadState, saveState, decode, SIZE_LIMIT } from './storage.js'
import { route, move, face } from './navigation.js'
import { objectTarget, pointerTarget, nearestTarget, extendStroke } from './targets.js'
import { Foley } from './foley.js'
import { Hud } from './hud.js'
import { Menu } from './menu.js'
import { Renderer } from './renderer.js'
import { villager } from './fair.js'
import { perfectWidth } from './friendship.js'

const $ = id => document.getElementById(id)
const directionKeys = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowright', 'arrowleft'])
const panels = {
  b: 'bag',
  i: 'bag',
  j: 'tasks',
  m: 'map',
  v: 'postcard',
  h: 'help',
  c: 'craft',
  p: 'gear',
  escape: 'gear',
}
const keyName = e => (/^Key[A-Z]$/.test(e.code) ? e.code.slice(3).toLowerCase() : e.key.toLowerCase())
export class Game {
  constructor(art, initial = loadState()) {
    this.s = initial.state
    this.art = art
    this.sound = new Foley()
    this.sound.enabled = this.s.settings.sound
    this.scene = $('scene')
    this.r = new Renderer(this.scene, art)
    this.ui = new Hud(art)
    this.menu = new Menu(this)
    this.elapsed = 0
    this.active = false
    this.persisted = true
    this.saveIn = 9
    this.keys = new Set()
    this.queue = []
    this.waypoints = []
    this.foot = 0
    this.reset()
    this.bind()
    this.r.render(this.s, this, 0)
    if (initial.damaged) this.ui.toast('无法读取本地存档，建议导出备份', 'scroll', 5500)
    if (initial.recovered) this.ui.toast('已从上一份备份恢复进度', 'scroll', 4500)
    this.nextFrame = now => this.frame(now)
    this.last = performance.now()
    this.handle = requestAnimationFrame(this.nextFrame)
  }
  reset() {
    this.stop()
    this.action = null
    this.hover = null
    this.pointer = null
    this.fish = null
    this.placing = null
    this.keys.clear()
    this.releasePointer()
    this.refresh()
    this.sound.enabled = this.s.settings.sound
    $('fish').hidden = true
    this.r.invalidate()
    this.r.lastMap = ''
    this.ui.update(this.s, this)
    this.ui.hideTip()
    this.ui.context(null, false)
  }
  restore(state) {
    this.menu.close()
    this.s = state
    this.active = false
    this.reset()
    this.save()
    this.ui.toast('已载入农场', 'home')
  }
  save(feedback = false) {
    const saved = saveState(this.s)
    if (!saved && (feedback || this.persisted))
      this.ui.toast('此浏览器无法保存，请在设置里导出存档', 'scroll', 5000)
    if (saved && feedback) this.ui.toast('农场进度已保存', 'book')
    this.persisted = saved
    this.saveIn = 9
    return saved
  }
  refresh() {
    this.grid = occupancy(this.s)
  }
  stop() {
    this.waypoints = []
    this.queue = []
    this.destination = null
    this.walking = false
  }
  begin() {
    this.active = true
    this.sound.unlock()
  }
  suspend() {
    this.keys.clear()
    this.releasePointer()
    this.stop()
    this.hover = null
    this.pointer = null
    this.ui.hideTip()
    this.ui.context(null, false)
  }
  open(panel, arg) {
    if (this.fish) return
    this.suspend()
    this.menu.open(panel === 'book' ? 'tasks' : panel, arg)
  }
  message(text, icon, dur) {
    if (this.menu.visible) this.menu.notify(text, icon)
    else this.ui.toast(text, icon, dur)
  }
  feedback(r, point) {
    if (!r) return
    if (r.fx) this.sound.play(r.fx)
    if (r.refresh || r.moved) this.refresh()
    if (r.moved) {
      this.stop()
      this.hover = null
      this.pointer = null
      this.releasePointer()
      this.keys.clear()
      this.ui.hideTip()
      this.action = null
      this.placing = null
    }
    if (r.ok) this.r.invalidate()
    if (r.fish) this.startFishing(point)
    if (r.panel) {
      if (r.moved) this.r.render(this.s, this, 0)
      this.open(r.panel, r.arg)
    }
    if (r.text) this.message(r.text + (r.level ? ' · 农场升至 ' + r.level + ' 级' : ''), r.icon)
    if (r.taskReady && !this.menu.visible)
      this.ui.toast('完成「' + task(this.s).title + '」· 点左上角领取奖励', 'scroll', 3200)
    if (r.ok && r.fx && !r.moved && point) this.r.effect(point, r.fx, r.icon)
    if (r.confetti && this.s.settings.motion) this.ui.celebrate()
    this.ui.update(this.s, this)
    if (r.ok) this.save()
    return r
  }
  exec(cmd, point) {
    return this.feedback(act(this.s, cmd), point)
  }
  select(i) {
    if (this.fish) return
    this.placing = null
    if (this.s.tool === i && i === 2) {
      this.open('seeds')
      return
    }
    if (this.s.tool === i && i === 6) {
      const snack = nextSnack(this.s)
      if (!this.s.bag[snack]) this.open('bag')
      else this.exec({ type: 'eat', id: snack }, this.s.player)
      return
    }
    this.s.tool = i
    this.ui.update(this.s, this)
    this.sound.play('tap')
    if (i === 2 && !this.s.seeds[this.s.seed]) this.open('seeds')
    else {
      const title =
        i === 2 ? CROPS[this.s.seed].name + '种子' : i === 6 ? ITEMS[nextSnack(this.s)].name : TOOLS[i][1]
      this.ui.toast(title + ' · ' + TOOLS[i][2], i === 6 ? nextSnack(this.s) : TOOLS[i][0], 1600)
    }
  }
  place(type, id) {
    this.menu.close()
    this.placing = { type, id }
    this.ui.update(this.s, this)
  }
  cancel() {
    this.stop()
    this.ui.hideTip()
    if (this.fish) {
      this.endFishing('收起鱼竿')
      return
    }
    if (this.placing) {
      this.placing = null
      this.hover = null
      this.ui.update(this.s, this)
      return
    }
    this.open('gear')
  }
  updateHover() {
    if (!this.pointer || this.menu.visible || this.fish || this.press?.drag) return
    const { x, y } = this.pointer
    const t = pointerTarget(this.s, this.r, this.grid, this.r.toWorld(x, y), this.placing)
    this.hover = t
    this.scene.style.cursor = t && !t.walk ? 'pointer' : this.placing ? 'crosshair' : 'default'
    if (t?.hint && !this.walking && !this.action) this.ui.tip(t.hint, x, y - 20, 'world')
    else if (this.ui.hint.dataset.source === 'world') this.ui.hideTip()
  }
  travel(id) {
    if (this.s.map !== 'valley') this.exec({ type: 'exit' })
    const coords = markers[id]
    const obj = coords ? null : villager(this.s, zones.valley.ids.get(id))
    const target = coords ? { point: { x: coords[0], y: coords[1] }, walk: true } : objectTarget(this.s, obj)
    this.menu.close()
    if (!target) return
    this.navigate(target)
  }
  navigate(t, fromQueue = false) {
    if (!t || this.fish || this.menu.visible) return false
    if (!fromQueue) this.stop()
    if (t.invalid) {
      this.ui.toast(t.hint)
      return false
    }
    this.ui.hideTip()
    const path = route(this.grid, this.s.player, t.point, t.range || 0, t.walk)
    if (!path) {
      this.ui.toast(t.cmd?.type === 'cast' ? '水太深了，试试更靠岸的位置' : '这里暂时走不到')
      return false
    }
    this.destination = t
    this.waypoints = path
    if (!path.length && !this.action) this.arrive()
    return true
  }
  arrive() {
    const t = this.destination
    this.destination = null
    this.walking = false
    if (!t?.cmd) return
    if (t.obj?.npc) {
      const current = objectTarget(this.s, villager(this.s, t.obj))
      if (dist(this.s.player, current.point) > current.range) return this.navigate(current)
      return this.use(current)
    }
    if (dist(this.s.player, t.point) > t.range + 0.09) {
      this.ui.toast('再靠近一点吧')
      return
    }
    this.use(t)
  }
  use(t) {
    if (!t?.cmd || this.action || this.menu.visible || this.fish) return
    const p = this.s.player
    face(p, t.point.x - p.x, t.point.y - p.y)
    const res = this.exec(t.cmd, t.point)
    if (res.ok && !res.panel && !res.fish && !res.moved) {
      if (this.placing) {
        this.placing = null
        this.ui.update(this.s, this)
      }
      this.action = { sprite: t.sprite, start: this.elapsed, duration: t.sprite ? 0.25 : 0.16 }
    }
    this.hover = null
  }
  interact() {
    if (this.fish) {
      this.reel()
      return
    }
    if (this.placing) {
      if (this.hover?.cmd) this.navigate(this.hover)
      return
    }
    if (this.action) return
    this.stop()
    const t = nearestTarget(this.s, this.grid)
    if (t) this.use(t)
    else if (this.s.tool === 2) this.ui.toast('对准空田播种，再按 3 可以更换种子', 'seeds')
    else this.ui.toast('走到目标旁，或直接点击它', 'hedgehog')
  }
  direction() {
    if (this.stick) return this.stick
    const k = this.keys,
      axis = (a, b) => Number(k.has(a) || k.has(b))
    return {
      x: axis('d', 'arrowright') - axis('a', 'arrowleft'),
      y: axis('s', 'arrowdown') - axis('w', 'arrowup'),
    }
  }
  step(dt) {
    const s = this.s,
      p = s.player
    if (this.active && s.settings.pace && !this.fish) {
      const next = clockTick(s, dt)
      if (next) {
        this.feedback(next)
        return
      }
      this.saveIn -= dt
      if (this.saveIn <= 0) this.save()
    }
    if (this.fish) {
      this.tickFishing()
      return
    }
    if (this.action && this.elapsed - this.action.start >= this.action.duration) this.action = null
    if (this.action) return
    if (this.press?.batch) return
    if (this.queue.length && !this.destination) {
      const next = this.queue.shift()
      // Wide watering may already have handled the next square.
      if (next.cmd.type === 'water' && this.s.plots[next.cmd.id]?.wet) return
      this.navigate(next, true)
    }
    const dir = this.direction()
    let length = Math.hypot(dir.x, dir.y)
    const manual = length > 0.05
    const dest = this.waypoints[0]
    this.walking = false
    if (manual || dest) {
      let dx, dy
      if (manual) {
        dx = dir.x
        dy = dir.y
        this.queue = []
        this.destination = null
        this.waypoints = []
      } else {
        dx = dest.x - p.x
        dy = dest.y - p.y
        length = Math.hypot(dx, dy)
      }
      this.running = this.keys.has('shift') || (!manual && length > 3.5)
      const speed = (this.running ? 6.6 : 4.65) * dt * (manual && this.stick ? Math.min(1, length) : 1)
      const stride = manual ? speed : Math.min(length, speed)
      face(p, dx, dy)
      const moved = length > 0 ? move(this.grid, p, (dx / length) * stride, (dy / length) * stride) : 0
      this.walking = moved > 0.00001
      this.foot += moved
      if (this.foot > 0.96) {
        this.sound.play('step')
        this.foot = 0
      }
      if (!manual) {
        if (dist(dest, p) < 0.045) {
          p.x = dest.x
          p.y = dest.y
          this.waypoints.shift()
        } else if (moved < 0.00001) {
          // Replan if the destination runs along the corner of a solid tile.
          this.navigate(this.destination, true)
        }
      }
    }
    if (!this.waypoints.length && this.destination) this.arrive()
    if (this.keys.has(' ') && this.holdTarget && this.elapsed > this.holdTime) {
      this.holdTime = this.elapsed + 0.28
      if (!this.menu.visible && !this.destination && !this.action) {
        const t = nearestTarget(s, this.grid)
        if (t?.cmd.type === this.holdTarget && t.cmd.id !== this.holdId) {
          this.holdId = t.cmd.id
          this.use(t)
        }
      }
    }
  }
  frame(now) {
    this.handle = requestAnimationFrame(this.nextFrame)
    if (document.hidden) {
      this.last = now
      return
    }
    if (this.menu.visible) {
      this.last = now
      return
    }
    const dt = clamp((now - this.last) / 1000, 0, 0.085)
    if (dt < 0.011) return
    this.last = now
    this.elapsed += dt
    this.step(dt)
    this.r.render(this.s, this, dt)
    if (
      this.pointer &&
      (this.walking || this.lastPointerRefresh === undefined || this.elapsed - this.lastPointerRefresh > 0.1)
    ) {
      this.updateHover()
      this.lastPointerRefresh = this.elapsed
    }
    if (this.elapsed >= (this.hudDue || 0)) {
      this.hudDue = this.elapsed + 0.12
      this.ui.update(this.s, this)
      const canShow =
        !this.fish && !this.destination && !this.placing && !this.hover?.hint && !this.menu.visible
      const near = canShow ? nearestTarget(this.s, this.grid) : null
      this.ui.context(near, canShow && (this.keyboard || this.s.map !== 'valley'))
    }
  }
  startFishing(point) {
    this.stop()
    this.hover = null
    this.pointer = null
    this.ui.hideTip()
    this.keys.clear()
    const s = this.s
    const width = s.upgrades.rod ? 0.48 : 0.32
    this.fish = {
      point,
      phase: 'wait',
      start: this.elapsed,
      delay: 1.15 + hash(s.cast, s.day) * 1.65,
      width,
      center: 0.29 + hash(s.day, s.cast, 102) * 0.42,
    }
    const el = $('fish')
    el.innerHTML = `<div class="fish-info"><b id="bite">等鱼咬钩…</b><button id="quitFish" aria-label="取消钓鱼">×</button></div>
      <div id="waterline"><i id="catch-zone"></i><i id="perfect-zone"></i><i id="needle"></i></div>
      <div class="fish-info"><span id="fish-help">浮标下沉后，在绿条里收竿</span><button id="reel" disabled>收竿</button></div>`
    $('catch-zone').style.left = (this.fish.center - width / 2) * 100 + '%'
    $('catch-zone').style.width = width * 100 + '%'
    $('perfect-zone').style.left = (this.fish.center - perfectWidth(s) / 2) * 100 + '%'
    $('perfect-zone').style.width = perfectWidth(s) * 100 + '%'
    $('reel').onclick = () => this.reel()
    $('quitFish').onclick = () => this.endFishing('收起鱼竿')
    el.hidden = false
  }
  tickFishing() {
    const f = this.fish
    const dt = this.elapsed - f.start - f.delay
    if (dt < 0) return
    if (f.phase !== 'reel') {
      f.phase = 'reel'
      $('bite').textContent = '上钩了！'
      $('reel').disabled = false
      this.sound.play('splash')
    }
    const position = 1 - Math.abs(((dt * 0.8) % 2) - 1)
    $('needle').style.left = position * 100 + '%'
    f.needle = position
    $('fish-help').textContent = '绿条内点击或按空格 · ' + Math.ceil(8 - dt) + ' 秒'
    if (dt >= 8) this.endFishing('鱼儿溜走了，下次再试试')
  }
  reel() {
    const f = this.fish
    if (!f || f.phase !== 'reel') return
    const d = Math.abs(f.needle - f.center)
    if (d > f.width / 2) {
      this.endFishing('差一点，指针进入绿条再收竿')
      return
    }
    this.endFishing()
    this.feedback(catchFish(this.s, d <= perfectWidth(this.s) / 2), this.s.player)
  }
  endFishing(message) {
    this.fish = null
    $('fish').hidden = true
    if (message) this.ui.toast(message, 'rod')
    this.ui.update(this.s, this)
  }
  releasePointer() {
    this.press = null
    this.stick = null
    $('touchpad').hidden = true
  }
  pointerDown(e) {
    if (this.menu.visible || this.press || !e.isPrimary) return
    e.preventDefault()
    this.begin()
    this.keyboard = false
    this.scene.focus({ preventScroll: true })
    if (this.fish) {
      e.button === 2 ? this.endFishing('收起鱼竿') : this.reel()
      return
    }
    if (e.button !== 0 && e.button !== 2) return
    if (this.placing && e.button === 2) {
      this.cancel()
      return
    }
    this.scene.setPointerCapture(e.pointerId)
    const x = e.clientX,
      y = e.clientY,
      touch = e.pointerType !== 'mouse'
    const world = this.r.toWorld(x, y)
    const t = pointerTarget(this.s, this.r, this.grid, world, this.placing, e.button === 2 || e.shiftKey)
    this.press = {
      origin: { x, y },
      id: e.pointerId,
      touch,
      target: t,
      seen: new Set(),
      secondary: e.button === 2 || e.shiftKey,
    }
    if (touch) return
    if (['till', 'water', 'harvest', 'plant'].includes(t?.cmd?.type)) {
      this.stop()
      this.press.seen.add(t.cmd.id)
      this.press.last = world
      this.press.batch = [t]
    } else this.navigate(t)
  }
  pointerMove(e) {
    if (this.menu.visible || this.fish) return
    const x = e.clientX,
      y = e.clientY,
      p = this.press
    if (e.pointerType === 'mouse') {
      this.pointer = { x, y }
      this.keyboard = false
      this.updateHover()
    }
    if (!p || p.id !== e.pointerId) return
    const dx = x - p.origin.x,
      dy = y - p.origin.y
    if (!p.drag && Math.hypot(dx, dy) < 9) return
    if (p.touch) {
      if (!p.drag) {
        this.stop()
        this.pointer = null
        this.hover = null
        this.ui.hideTip()
      }
      p.drag = true
      const a = $('touchpad'),
        len = Math.max(36, Math.hypot(dx, dy))
      a.hidden = false
      a.style.left = p.origin.x + 'px'
      a.style.top = p.origin.y + 'px'
      this.stick = { x: dx / len, y: dy / len }
      a.firstElementChild.style.transform = 'translate(' + (dx / len) * 35 + 'px,' + (dy / len) * 35 + 'px)'
    } else if (p.secondary) {
      const t = pointerTarget(this.s, this.r, this.grid, this.r.toWorld(x, y), null, true)
      if (t) this.navigate(t)
    } else if (p.batch) {
      p.drag = true
      this.ui.hideTip()
      extendStroke(this.s, this.grid, p, this.r.toWorld(x, y))
    }
  }
  bind() {
    const scene = this.scene
    scene.addEventListener('pointerdown', e => this.pointerDown(e))
    scene.addEventListener('pointermove', e => this.pointerMove(e))
    scene.addEventListener('pointerup', e => {
      const p = this.press
      if (!p || p.id !== e.pointerId) return
      if (p.touch && !p.drag) this.navigate(p.target)
      if (p.batch) {
        if (p.drag) extendStroke(this.s, this.grid, p, this.r.toWorld(e.clientX, e.clientY))
        this.queue = p.batch
        this.navigate(this.queue.shift(), true)
      }
      this.releasePointer()
    })
    scene.addEventListener('pointercancel', () => this.releasePointer())
    scene.addEventListener('lostpointercapture', () => this.releasePointer())
    scene.addEventListener('pointerleave', () => {
      this.pointer = null
      this.hover = null
      if (this.ui.hint.dataset.source === 'world') this.ui.hideTip()
    })
    scene.addEventListener('contextmenu', e => e.preventDefault())
    scene.addEventListener(
      'wheel',
      e => {
        e.preventDefault()
        if (this.menu.visible || this.fish || this.placing || e.ctrlKey) return
        this.begin()
        if ((this.wheelWait || 0) > this.elapsed) return
        this.wheelWait = this.elapsed + 0.11
        this.select((this.s.tool + (e.deltaY > 0 ? 1 : -1) + TOOLS.length) % TOOLS.length)
      },
      { passive: false },
    )
    $('hud').addEventListener('click', e => {
      const b = e.target.closest('button')
      if (!b || this.menu.visible || this.fish) return
      this.begin()
      const what = b.dataset.do
      if (what === 'tool') this.select(Number(b.dataset.id))
      else if (what === 'cancel') this.cancel()
      else if (what === 'use') this.interact()
      else if (what === 'exit') this.exec({ type: 'exit' })
      else this.open(what)
      if (!this.menu.visible) scene.focus({ preventScroll: true })
    })
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return
      const k = keyName(e)
      if (e.target instanceof HTMLInputElement && k !== 'escape') {
        if (k === 'enter' && this.menu.current === 'identity') this.menu.click('saveLook')
        return
      }
      if (this.menu.visible) {
        if (!e.repeat) this.menu.key(e, k)
        return
      }
      if (
        !directionKeys.has(k) &&
        !panels[k] &&
        !['e', ' ', 'enter', 'shift', 'q', 'f', '1', '2', '3', '4', '5', '6', '7'].includes(k)
      )
        return
      if (e.target instanceof HTMLButtonElement && (k === ' ' || k === 'enter')) return
      e.preventDefault()
      if (e.repeat) return
      this.begin()
      this.keyboard = true
      this.pointer = null
      this.hover = null
      this.ui.hideTip()
      if (this.fish) {
        if (k === 'escape') this.endFishing('收起鱼竿')
        if (k === ' ' || k === 'e' || k === 'enter') this.reel()
        return
      }
      if (k === 'escape') {
        this.cancel()
        return
      }
      if (panels[k]) {
        this.open(panels[k])
        return
      }
      if (k === 'f') {
        this.fullscreen()
        return
      }
      if (k === 'q') {
        this.open('seeds')
        return
      }
      if (/^\d$/.test(k)) {
        this.select(Number(k) - 1)
        return
      }
      if (directionKeys.has(k)) this.stop()
      if (k === ' ' || k === 'e' || k === 'enter') {
        const t = nearestTarget(this.s, this.grid)
        this.holdTarget = ['water', 'harvest', 'plant', 'till'].includes(t?.cmd.type) ? t.cmd.type : null
        this.holdId = t?.cmd.id
        this.holdTime = this.elapsed + 0.42
        this.interact()
      }
      if (!this.menu.visible) this.keys.add(k)
    })
    addEventListener('keyup', e => this.keys.delete(keyName(e)))
    addEventListener('resize', () => {
      this.r.resize(this.s)
      this.r.render(this.s, this, 0)
    })
    addEventListener('blur', () => {
      this.keys.clear()
      this.releasePointer()
    })
    addEventListener('visibilitychange', () => {
      this.last = performance.now()
      this.keys.clear()
      this.releasePointer()
      if (document.hidden && this.active) this.save()
    })
    addEventListener('pagehide', () => {
      if (this.active) this.save()
    })
    $('importer').addEventListener('change', async e => {
      const file = e.target.files[0]
      e.target.value = ''
      if (!file) return
      try {
        if (file.size > SIZE_LIMIT) throw Error('存档文件太大')
        const state = decode(await file.text())
        this.menu.open('confirmLoad', state)
      } catch {
        this.message('存档无效，原来的进度已保留', 'scroll')
      }
    })
  }
  async fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      this.message('当前浏览器不支持全屏，请使用浏览器的全屏功能')
    }
  }
}
