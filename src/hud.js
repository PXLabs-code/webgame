import {
  dayOf,
  seasonOf,
  SEASONS,
  week,
  weather,
  WEATHER,
  timeText,
  TOOLS,
  CROPS,
  ITEMS,
  PROJECTS,
  hash,
} from './data.js'
import { maxEnergy, task, stat, reached, nextSnack } from './model.js'
import { region } from './world.js'
import { decorate, sky, portrait, glyph } from './hud-art.js'

const $ = id => document.getElementById(id)
const set = (id, val) => {
  const el = $(id)
  if (el.textContent !== String(val)) el.textContent = val
}
export class Hud {
  constructor(art) {
    this.art = art
    decorate()
    this.host = $('hud')
    this.img = (id, cls = '') =>
      `<img draggable="false" class="${cls}" alt="" src="${art.icon(ITEMS[id]?.icon || id)}">`
    const icon = this.img
    this.host.innerHTML = `
      <div class="corner left">
        <button class="wood profile" data-do="profile" aria-label="农场资料" data-tip="农场资料">
          <span class="portrait"><canvas id="portrait" width="36" height="36"></canvas></span>
          <span class="status">
            <span class="loc"><span id="region">栗风农场</span><img alt="" class="leaf" src="${glyph('leaf')}"></span>
            <span class="stamina">
              <img alt="" class="bolt" src="${glyph('bolt')}">
              <span class="meter"><span id="energy"></span><b id="energy-text"></b></span>
            </span>
          </span>
        </button>
        <button class="tag tracker" data-do="tasks" id="tracker" aria-label="查看任务">
          ${icon('scroll', 'scroll')}<span id="objective"></span><b id="progress"></b>
        </button>
      </div>
      <div class="corner right">
        <button class="wood calendar" data-do="calendar" id="calendar" aria-label="日历和天气">
          <span class="sky"><canvas id="sky" width="28" height="28"></canvas></span>
          <span class="date">
            <span id="date"></span>
            <span class="clock"><img src="${glyph('clock')}" alt=""><b id="time"></b></span>
          </span>
        </button>
        <button class="tag wallet" id="cash" data-do="account" aria-label="收支记录">${icon('coin')}<span id="money">320</span></button>
        <div class="quick">
          ${[
            ['map', '地图', 'M'],
            ['book', '手账', 'J'],
            ['gear', '设置与暂停', 'Esc'],
          ]
            .map(
              ([id, title, key]) =>
                `<button class="tile quick-btn" data-tip="${title}  ${key}" aria-label="${title}" data-do="${id}">${icon(id)}</button>`,
            )
            .join('')}
        </div>
      </div>
      <div id="action-line" hidden></div>
      <div id="belt" role="group" aria-label="工具栏">
        <div id="tools" class="bar">
          ${TOOLS.map(
            (
              [id, title],
              i,
            ) => `<button class="tile slot" id="slot-${i}" data-do="tool" data-id="${i}" aria-label="${title}" aria-pressed="false">
            <kbd>${i + 1}</kbd>${icon(id, 'slot-icon')}<b class="amount"></b></button>`,
          ).join('')}
        </div>
        <button class="wood bag-btn" data-do="bag" aria-label="背包" data-tip="背包  B"><kbd>B</kbd>${icon('bag')}</button>
      </div>
      <div class="utility"><button class="tag" data-do="exit" hidden id="leave">回到户外</button></div>
      <button id="interact" class="tile" data-do="use" aria-label="互动">互动</button>
      <div id="placement" class="tag" hidden><span></span><button data-do="cancel">取消</button></div>`
    this.last = {}
    this.toastTimer = 0
    this.hint = $('tooltip')
    this.host.addEventListener('pointerover', e => {
      if (e.pointerType === 'touch') return
      const b = e.target.closest('[data-tip]')
      if (!b) return
      const rect = b.getBoundingClientRect()
      let x = rect.x + rect.width / 2,
        y = rect.y - 12
      if (rect.y < 140) y = rect.bottom + 53
      if (b.classList.contains('quick-btn')) {
        x = rect.x - 75
        y = rect.y + rect.height / 2 + 16
      }
      this.tip(b.dataset.tip, x, y, 'hud')
    })
    this.host.addEventListener('pointerout', e => {
      if (!e.relatedTarget || !e.target.closest('[data-tip]')?.contains(e.relatedTarget)) this.hideTip()
    })
  }
  update(s, game) {
    const location = region(s.map, s.player.x, s.player.y)
    const name = location === '栗风农场' ? s.identity.farm : location
    set('region', name)
    $('region').parentElement.classList.toggle('long-name', name.length > 4)
    if (this.last.outfit !== s.identity.outfit) {
      portrait($('portrait').getContext('2d'), this.art, s.identity.outfit)
      this.last.outfit = s.identity.outfit
    }
    const hp = maxEnergy(s)
    if (this.last.e !== s.energy + ':' + hp) {
      this.last.e = s.energy + ':' + hp
      $('energy').style.width = (s.energy / hp) * 100 + '%'
      $('energy').className = s.energy / hp < 0.2 ? 'low' : ''
      set('energy-text', s.energy + ' / ' + hp)
    }
    const day = s.day,
      night = s.minute >= 18 * 60
    if (day !== this.last.day || night !== this.last.night) {
      const season = seasonOf(day),
        w = weather(day)
      sky($('sky').getContext('2d'), w, season, night)
      set('date', SEASONS[season] + ' ' + dayOf(day) + '日 ' + week(day))
      $('calendar').dataset.tip = WEATHER[w] + ' · 查看日历'
      this.last.day = day
      this.last.night = night
    }
    set('time', timeText(s.minute))
    set('money', s.gold.toLocaleString('en-US'))
    $('cash').dataset.tip = '今日收入 ' + s.daily.earn + ' · 查看账目'
    const t = task(s),
      done = reached(s)
    $('tracker').hidden = !s.settings.guide || s.map !== 'valley'
    $('tracker').classList.toggle('ready', done)
    set('objective', t ? (done ? '领取奖励' : t.short) : '农场手账')
    set('progress', t ? (done ? '!' : Math.min(stat(s, t.stat), t.goal) + '/' + t.goal) : '')
    $('tracker').dataset.tip = t ? t.title + ' · 点击查看' : '任务与成就'
    this.host.classList.toggle('inside', s.map === 'cabin' || s.map === 'glass')
    this.host.classList.toggle('underground', s.map === 'cave')
    $('leave').hidden = s.map === 'valley'
    const snack = nextSnack(s)
    const signature = [s.tool, s.seed, s.seeds[s.seed], snack, s.bag[snack], s.map].join(':')
    if (this.last.signature !== signature) {
      this.last.signature = signature
      TOOLS.forEach(([id, name, hint], i) => {
        const btn = $('slot-' + i),
          img = btn.querySelector('img'),
          qty = btn.querySelector('.amount')
        const item = i === 6 ? snack : i === 2 && s.seed !== 'radish' ? s.seed : id
        img.src = this.art.icon(ITEMS[item]?.icon || item)
        qty.textContent = i === 2 ? s.seeds[s.seed] || 0 : i === 6 ? s.bag[snack] || 0 : ''
        const title = i === 2 ? CROPS[s.seed].name + '种子' : i === 6 ? ITEMS[snack].name : name
        btn.setAttribute('aria-pressed', s.tool === i ? 'true' : 'false')
        btn.setAttribute('aria-label', title)
        btn.dataset.tip = title + ' · ' + hint
      })
    }
    const placement = game?.placing
    $('placement').hidden = !placement
    if (placement)
      $('placement').querySelector('span').textContent =
        '点空地摆放' + (PROJECTS[placement.type] || ITEMS[placement.type]).name
    $('belt').hidden = !!placement || !!game?.fish || s.map === 'cabin' || s.map === 'glass'
    $('interact').hidden = !!placement || !!game?.fish
  }
  context(target, show) {
    const el = $('action-line')
    const visible = show && target?.hint && !target.invalid
    el.hidden = !visible
    if (visible) set('action-line', 'E  ' + target.hint)
    set('interact', target?.verb || '互动')
  }
  tip(text, x, y, from) {
    if (!text) return this.hideTip()
    if (this.hint.textContent !== text) this.hint.textContent = text
    this.hint.hidden = false
    this.hint.dataset.source = from
    this.hint.style.left =
      Math.round(
        Math.max(8, Math.min(innerWidth - this.hint.offsetWidth - 8, x - this.hint.offsetWidth / 2)),
      ) + 'px'
    this.hint.style.top =
      Math.round(Math.max(6, Math.min(innerHeight - 44, y - this.hint.offsetHeight))) + 'px'
  }
  hideTip() {
    this.hint.hidden = true
  }
  toast(text, icon, duration = 1800) {
    if (!text) return
    const t = $('tips')
    clearTimeout(this.toastTimer)
    t.replaceChildren()
    if (icon) {
      const img = new Image()
      img.src = this.art.icon(ITEMS[icon]?.icon || icon)
      t.appendChild(img)
    }
    const label = document.createElement('span')
    label.textContent = text
    t.appendChild(label)
    t.classList.add('visible')
    this.toastTimer = setTimeout(() => t.classList.remove('visible'), duration)
  }
  celebrate() {
    const el = $('celebrate')
    el.replaceChildren()
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    for (let i = 0; i < 40; i++) {
      const p = document.createElement('i')
      p.style.left = hash(i, 8) * 100 + '%'
      p.style.animationDelay = hash(2, i) * 0.8 + 's'
      p.style.background = ['#ffed92', '#ffc5ad', '#a1de81', '#a3e1f7'][i % 4]
      el.append(p)
      p.onanimationend = () => p.remove()
    }
  }
}
