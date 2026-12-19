import {
  nameOK,
  OUTFITS,
  SEASONS,
  WEATHER,
  weather,
  seasonOf,
  week,
  dateText,
  dayOf,
  yearOf,
  timeText,
  SEASON_DAYS,
  FRIEND_MAX,
  PROJECTS,
  CROPS,
  CROP_IDS,
  ITEMS,
  FISH,
  COOK,
  FIXES,
  TASKS,
  GUESTS,
  NPC_IDS,
  ACHIEVEMENTS,
  order,
  price,
} from './data.js'
import {
  herdCost,
  herdMax,
  animals,
  fresh,
  maxEnergy,
  canPay,
  projectReady,
  count,
  task,
  reached,
  stat,
  badges,
  starLevel,
  ripe,
} from './model.js'
import { places } from './world.js'
import { drawValleyMap } from './map.js'
import { renderPostcard, savePostcard } from './postcard.js'
import { downloadSave } from './storage.js'
import { fairToday, fairIn, exhibits, judge, grade, fairTitles, lanternNames, produceGroup } from './fair.js'
import { seedPrice, nextLetter, letters } from './friendship.js'
import { FLOWERS, FLOWER_IDS, previewCross, blooming, plantCost } from './flowers.js'

const shelves = [
  ['tasks', 'orders', 'friends', 'badges', 'collection'],
  ['bag', 'seeds', 'craft'],
  ['buy', 'sell'],
  ['profile', 'account', 'calendar'],
  ['gear', 'help', 'files'],
]
const names = {
  tasks: '农场故事',
  orders: '今日委托',
  friends: '邻里',
  badges: '成就',
  collection: '图鉴',
  identity: '装扮与名字',
  plot: '打理田地',
  clearPlot: '移除作物',
  bag: '物品',
  seeds: '种子袋',
  craft: '制作',
  buy: '购买种子',
  sell: '出售物品',
  profile: '农场资料',
  account: '收支',
  calendar: '日历',
  postcard: '像素明信片',
  gear: '设置',
  help: '玩法指南',
  files: '存档管理',
  map: '栗风溪地图',
  herd: '牧场',
  forge: '桐火工坊',
  cook: '小屋厨房',
  mill: '溪畔磨坊',
  bell: '村口的风铃',
  sleep: '结束今天',
  morning: '早安，栗风溪',
  chat: '交谈',
  gift: '挑选礼物',
  favor: '朋友的心愿',
  placed: '农场装饰',
  story: '来自栗风溪的信',
  glass: '琉璃花房',
  botany: '花房笔记',
  blossoms: '琉璃花盆',
  confirmLoad: '载入存档',
  reset: '重新开始',
  fish: '钓鱼记录',
  festival: '灯船集会',
  ribbon: '集会颁奖',
}
const heads = [
  ['农场手账', 'hedgehog'],
  ['我的背包', 'bag'],
  ['芽芽杂货铺', 'shop'],
  ['栗风农场', 'home'],
  ['暂停游戏', 'gear'],
]
const icons = {
  postcard: 'mail',
  map: 'map',
  herd: 'cow0',
  forge: 'smith',
  cook: 'soup',
  mill: 'mill',
  bell: 'bell',
  sleep: 'bed',
  morning: 'front1',
  story: 'mail',
  reset: 'scroll',
  confirmLoad: 'scroll',
  fish: 'rod',
  festival: 'basket',
  ribbon: 'cup',
}
const $ = id => document.getElementById(id)
const btn = (cmd, title, id = '', style = '', disabled = false, extra = '') =>
  `<button type="button" class="btn ${style}" data-do="${cmd}" data-id="${id}" ${disabled ? 'disabled' : ''} ${extra}>${title}</button>`
const go = (id, txt, style) => btn('open', txt || names[id], id, style)
const callout = (html, type = 'info') => `<div class="callout ${type}">${html}</div>`
const meter = (n, max) =>
  `<span class="line-meter" aria-label="进度 ${n} / ${max}"><i style="width:${Math.min(n / max, 1) * 100}%"></i></span>`
const statCell = (name, val) => `<div class="stat"><span>${name}</span><strong>${val}</strong></div>`
const row = (icon, title, description, actions = '', cls = '') =>
  `<div class="list-row ${cls}">${icon}<div class="flex"><strong>${title}</strong><div class="muted">${description}</div></div>${actions}</div>`
const heartText = (s, id) => `<span class="friend-heart">♥</span> ${s.bonds[id] || 0} / ${FRIEND_MAX}`
const tipsFor = ['field', 'crate', 'field', 'field', 'dock', 'lina', 'mine', 'mill', 'bell']
const shortcuts = {
  escape: 'gear',
  b: 'bag',
  i: 'bag',
  j: 'tasks',
  m: 'map',
  v: 'postcard',
  c: 'craft',
  h: 'help',
  p: 'gear',
  q: 'seeds',
}

export class Menu {
  constructor(game) {
    this.game = game
    this.dialog = $('panel')
    this.icon = game.ui.img
    this.stack = []
    this.selection = {}
    this.photo = { frame: true, near: false, farmer: true }
    this.dialog.addEventListener('click', e => {
      const b = e.target.closest('button')
      if (b && !b.disabled) this.click(b.dataset.do, b.dataset.id)
      else if (e.target === this.dialog) {
        const r = this.dialog.getBoundingClientRect()
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
          this.close()
      }
    })
    this.dialog.addEventListener('cancel', e => {
      e.preventDefault()
      this.back()
    })
    this.dialog.addEventListener('pointerdown', () => this.game.sound.unlock())
    addEventListener('fullscreenchange', () => {
      if (this.current === 'gear' && this.visible) this.draw(true)
    })
  }
  get visible() {
    return this.dialog.open
  }
  get state() {
    return this.game.s
  }
  open(panel, arg, history = false) {
    if (!Object.hasOwn(names, panel)) return
    if (this.visible && history)
      this.stack.push({ panel: this.current, arg: this.arg, scroll: $('page').scrollTop })
    if (!history) this.stack = []
    this.current = panel
    this.arg = arg
    if (panel === 'festival') this.basket = []
    this.game.ui.hideTip()
    this.draw()
    if (!this.visible) {
      this.dialog.showModal()
      this.game.sound.play('tap')
    }
    this.dialog.querySelector('[data-do="close"]')?.focus({ preventScroll: true })
  }
  close() {
    if (!this.visible) return
    this.dialog.close()
    this.stack = []
    this.current = null
    this.game.last = performance.now()
    this.game.ui.update(this.state, this.game)
    this.game.scene.focus({ preventScroll: true })
    this.game.save()
  }
  back() {
    const prev = this.stack.pop()
    if (!prev) return this.close()
    this.current = prev.panel
    this.arg = prev.arg
    this.draw()
    $('page').scrollTop = prev.scroll
  }
  notify(text, icon) {
    const el = $('menu-note')
    if (!el) return
    el.replaceChildren()
    if (icon) {
      const img = new Image()
      img.src = this.game.art.icon(ITEMS[icon]?.icon || icon)
      el.append(img)
    }
    el.append(document.createTextNode(text))
    el.hidden = false
    clearTimeout(this.timer)
    this.timer = setTimeout(() => (el.hidden = true), 2350)
  }
  key(e, k) {
    if (k === 'escape') {
      e.preventDefault()
      this.back()
      return
    }
    if (shortcuts[k]) {
      e.preventDefault()
      const next = shortcuts[k]
      if (this.current === next || k === 'p') this.close()
      else this.open(next)
    }
  }
  draw(keep = false) {
    const s = this.state,
      id = this.current,
      art = this.icon
    const scene = $('page'),
      scroll = keep && scene ? scene.scrollTop : 0
    const active = keep ? document.activeElement?.dataset : null
    const setIndex = shelves.findIndex(set => set.includes(id))
    const tabs = setIndex === 2 && this.arg === 'crate' ? null : shelves[setIndex]
    let [title, icon] = heads[setIndex] || [names[id], icons[id]]
    if (id === 'chat' || id === 'gift') {
      title = id === 'chat' ? GUESTS[this.arg].name : '送给' + GUESTS[this.arg].name
      icon = this.arg
    }
    if (id === 'favor') {
      title = letters[this.arg].title
      icon = this.arg
    }
    if (id === 'herd') {
      title = this.arg === 'hen' ? '鸡舍' : '西牧场'
      icon = this.arg + '0'
    }
    if (id === 'placed') {
      const o = s.installations.find(a => a.id === this.arg)
      if (!o) return this.close()
      title = (PROJECTS[o.type] || FLOWERS[o.type]).name
      icon = o.type
    }
    if (id === 'glass' || id === 'botany' || id === 'blossoms') icon = id === 'blossoms' ? 'planter' : 'glass'
    if (id === 'identity') {
      icon = s.identity.outfit + 'front1'
      this.outfit = s.identity.outfit
    }
    if (id === 'plot' || id === 'clearPlot') icon = 'hoe'
    if (id === 'morning') icon = s.identity.outfit + 'front1'
    if (setIndex === 3) title = s.identity.farm
    if (id === 'sell' && this.arg === 'crate') {
      title = '农场出货箱'
      icon = 'crate'
    }
    const tag = `<div class="menu-money">${art('coin')}<strong>${s.gold.toLocaleString('en-US')}</strong></div>`
    const body = this.body(id, s)
    this.dialog.className =
      'menu ' +
      (id === 'map'
        ? 'wide'
        : [
              'sleep',
              'reset',
              'morning',
              'story',
              'chat',
              'herd',
              'placed',
              'confirmLoad',
              'mill',
              'bell',
              'plot',
              'clearPlot',
            ].includes(id)
          ? 'small'
          : '')
    this.dialog.innerHTML = `<div class="menu-shell">
      <header>${this.stack.length ? btn('back', '‹', '', 'square', '', 'aria-label="返回"') : art(icon, 'menu-icon')}
       <h1 id="panel-title">${title}</h1>${tag}${btn('close', '×', '', 'square', false, 'aria-label="关闭"')}</header>
      ${tabs ? `<nav aria-label="${title}">${tabs.map(k => btn('tab', names[k], k, k === id ? 'active' : '', false, k === id ? 'aria-current="page"' : '')).join('')}</nav>` : ''}
      <div id="page" tabindex="-1">${body}</div>
      <div id="menu-note" role="status" hidden></div>
    </div>`
    $('page').scrollTop = scroll
    this.dialog.querySelector('nav .active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    if (id === 'map') drawValleyMap(this.game, $('mapview'))
    if (id === 'postcard') renderPostcard(this.game, $('postcard'), this.photo)
    if (active?.do) {
      const match = [...this.dialog.querySelectorAll('button')].find(
        b => b.dataset.do === active.do && b.dataset.id === active.id && !b.disabled,
      )
      match?.focus({ preventScroll: true })
    }
  }
  body(id, s) {
    const art = this.icon,
      a = this.arg
    if (id === 'postcard') {
      const option = (key, label) =>
        btn(
          'photoOption',
          label,
          key,
          this.photo[key] ? 'chosen' : '',
          false,
          'aria-pressed="' + this.photo[key] + '"',
        )
      return `<canvas id="postcard" role="img"></canvas>
        <div class="actions photo-actions"><span class="choose">${option('frame', '邮戳边框')}${option('farmer', '人物')}${option('near', '近景')}</span>
        ${btn('savePhoto', '保存 PNG', '', 'primary')}</div>`
    }
    if (id === 'identity') {
      return `<div class="paper"><div class="names">
        <label>你的名字<input id="nameInput" autocomplete="off" maxlength="6" value="${s.identity.name}"></label>
        <label>农场名字<input id="farmInput" autocomplete="off" maxlength="6" value="${s.identity.farm}"></label>
        </div><small>最多 6 个字，可使用汉字、字母、数字和间隔号。</small>
        <div class="wardrobe">${Object.entries(OUTFITS)
          .map(([code, label]) =>
            btn(
              'outfit',
              art(code + 'front1') + label,
              code,
              'item ' + (code === s.identity.outfit ? 'chosen' : ''),
              false,
              'aria-pressed="' + (code === s.identity.outfit) + '"',
            ),
          )
          .join('')}</div></div>
        <div class="actions">${btn('back', '取消')}${btn('saveLook', '保存修改', '', 'primary')}</div>`
    }
    if (id === 'tasks') {
      const t = task(s)
      const done = reached(s)
      let page
      if (t) {
        const n = Math.min(stat(s, t.stat), t.goal)
        const destination = t.stat === 'met' ? NPC_IDS.find(id => !s.greet[id]) : tipsFor[s.quest]
        page = `<div class="paper letter">
          <div class="title-row"><div class="flex"><div class="eyebrow">栗团的来信\u3000${s.quest + 1} / ${TASKS.length}</div>
          <h2>${t.title}</h2></div>${art(t.icon, 'big-icon')}</div>
          <p>${t.note}</p>
          <div class="title-row"><b>${t.short}</b><b>${n} / ${t.goal}</b></div>${meter(n, t.goal)}
          <div class="title-row"><span class="muted">报酬\u3000${this.money(t.coins)}</span>
          ${done ? btn('claim', '领取奖励', '', 'primary') : btn('travel', s.map === 'valley' ? '带我过去' : '出门前往', destination, 'primary')}</div>
          </div>${callout(art('hedgehog') + `<span>${done ? '完成啦！领完奖励，我还有封信给你。' : t.tip}</span>`, done ? 'good' : 'info')}`
      } else
        page = `<div class="paper cover">${art('bell', 'cover-art')}<h2>风铃又响了</h2><p>水车把溪水送进麦田，新的来信还会在清晨抵达。接下来的日子，由你自己安排。</p>${go('orders', '看看今日委托', 'primary')}</div>`
      if (!t)
        page += `<div class="paper list">${row(art('glass'), '镇北的琉璃花房', s.repairs.glass ? '花色记录 ' + s.garden.known.length + ' / 7' : '风铃响了，花房也可以修复了。', btn('travel', '去花房', 'glass'))}</div>`
      if (s.quest)
        page += `<details><summary>已完成的故事 · ${s.quest}</summary>${TASKS.slice(0, s.quest)
          .map(t => row(art(t.icon), t.title, t.note))
          .join('')}</details>`
      return page
    }
    if (id === 'orders') {
      const q = order(s.day),
        delivered = s.orderDay === s.day,
        have = count(s, q.item)
      return `<div class="paper letter">
        <div class="title-row"><div class="flex"><div class="eyebrow">${dateText(s.day)} · ${GUESTS[q.who].name}的委托</div><h2>${q.title}</h2></div>${art(q.who, 'big-icon')}</div>
        <p>${this.orderLetter(q.item)}</p>
        ${row(art(q.item), ITEMS[q.item].name + ' × ' + q.n, '背包里有 ' + have + ' 份', this.money(q.coins))}
        <div class="title-row"><span class="muted">交付后好感 +1</span>
        ${delivered ? '<strong>今日已完成</strong>' : btn('deliver', '交给栗团捎去', '', 'primary', have < q.n)}</div>
      </div>${callout(art('mail') + '委托每天更换。手账里就能交货，无需再跑一趟。')}`
    }
    if (id === 'friends') {
      return `<div class="paper list">${NPC_IDS.map(k => {
        const npc = GUESTS[k]
        const met = s.greet[k]
        let description = met ? '喜欢' + npc.loves.map(a => ITEMS[a].name).join('、') : '还没聊过天'
        const favor = s.favors[k],
          stage = nextLetter(s, k)
        if (stage === 'choose') description += '<br>有件心事想和你聊聊'
        if (favor && !favor.done) {
          const item = letters[k].options[favor.choice]
          description +=
            '<br>心愿 · ' +
            ITEMS[item.item].name +
            ' × ' +
            item.need +
            (stage === 'chat' ? '（好感 6 时交付）' : '')
        }
        if (favor?.done) description += '<br>' + letters[k].perk
        return row(
          art(k + 'Face', 'friend-face'),
          npc.name + ' · ' + npc.role,
          description,
          `<div class="stack-end"><b>${heartText(s, k)}</b>${btn('travel', '去见面', k)}</div>`,
        )
      }).join(
        '',
      )}</div>${callout(art('hedgehog') + '每天第一次聊天和送礼会增加好感。达到 6 点好感时，朋友会回赠种子。')}`
    }
    if (id === 'badges')
      return `<h2>解锁成就\u3000${badges(s).length} / ${ACHIEVEMENTS.length}</h2><div class="paper list">${ACHIEVEMENTS.map(([title, txt, key, n, icon]) => row(art(icon), title, txt, `<b>${stat(s, key) >= n ? '已达成' : stat(s, key) + ' / ' + n}</b>`, stat(s, key) >= n ? '' : 'quiet')).join('')}</div>`
    if (id === 'collection' || id === 'fish') return this.collection(s, id === 'fish')
    if (id === 'bag' || id === 'seeds') return this.inventory(s, id === 'seeds')
    if (id === 'buy' || id === 'sell') return this.shop(s, id === 'buy')
    if (id === 'craft' || id === 'forge' || id === 'cook') return this.crafting(s, id)
    if (id === 'profile' || id === 'account' || id === 'calendar') return this.farm(s, id)
    if (id === 'map') return this.mapPage()
    if (id === 'glass' || id === 'botany' || id === 'blossoms') return this.garden(s, id)
    if (id === 'festival' || id === 'ribbon') return this.exhibition(s, id)
    if (id === 'gear' || id === 'help' || id === 'files' || id === 'reset' || id === 'confirmLoad')
      return this.settings(s, id)
    return this.event(s, id, a)
  }
  money(n) {
    return `<span class="money">${this.icon('coin')}${n}</span>`
  }
  garden(s, id) {
    const art = this.icon,
      { known, pots } = s.garden
    if (id === 'glass') {
      const fixed = FIXES.glass
      return `<div class="paper cover">${art('ruins', 'cover-art')}<h2>长满藤蔓的旧花房</h2>
        <p>玻璃穹顶下还藏着柏叔的花房笔记。修好这里，用红、黄、蓝三色培育七种花，带回农场摆在窗下吧。</p>
        <div class="ingredients">${this.recipe(s, fixed.recipe)}${this.money(fixed.cost)}</div></div>
        ${s.repairs.bell ? '' : callout('修好风铃架后才能动工。')}
        <div class="actions">${btn('repair', '修复花房', 'glass', 'primary', !s.repairs.bell || !projectReady(s, fixed))}</div>`
    }
    if (id === 'botany') {
      const mini = pots
        .map((p, i) => {
          const cross = previewCross(s, i)
          const spr = p ? (blooming(s, p) ? p.id : 'seedling') : cross?.id || 'planter'
          return `<span class="garden-square ${cross ? 'next' : ''}">${art(spr)}<small>${p ? FLOWERS[p.id].name : cross ? '明早开花' : '空盆'}</small></span>`
        })
        .join('')
      return `<div class="paper"><div class="title-row"><h2>已发现 ${known.length} / 7 种花色</h2>${art('prism')}</div>
        <div class="garden-guide"><div class="garden-sample">${mini}</div><div class="flex"><b>给新花留一个空盆</b>
          <p>在空盆的上、下、左、右放两种不同颜色的花。花房会自己浇水，第二天早上，空盆就能开出新颜色。</p>
          <p>比如红花和黄花能配出橙花。让橙花和蓝花相邻的盆空着，试试看会发生什么。</p></div></div>
        <div class="ingredients">${FLOWER_IDS.map(k => `<span class="ingredient ${known.includes(k) ? '' : 'unknown'}">${art(k)}${known.includes(k) ? FLOWERS[k].name : '未发现'}</span>`).join('')}</div>
      </div>${callout(art('bench') + '点空盆可以种花，点成熟的花即可采收。混色花会自己留下花种。随时来工作台查笔记。')}
      <div class="actions">${btn('close', '去看看', '', 'primary')}</div>`
    }
    const cross = previewCross(s, this.arg)
    const hint = cross
      ? art(cross.id) + '如果保留空盆，明早会开出' + FLOWERS[cross.id].name + '。'
      : art('seedling') + '栽下一株幼苗，明早就能开花。'
    return `${callout(hint, cross ? 'good' : 'info')}<div class="paper list">${known.map(k => row(art(k), FLOWERS[k].name, ITEMS[k].hint, `<div class="row-actions">${this.money(plantCost)}${btn('plantFlower', '栽下', k, '', s.gold < plantCost)}</div>`)).join('')}</div>
      <div class="actions">${go('botany')}${btn('close', '保留空盆', '', 'primary')}</div>`
  }
  exhibition(s, id) {
    const art = this.icon,
      season = seasonOf(s.day),
      name = fairTitles[season],
      lantern = 'lamp' + season
    const history = `<div class="medals">${s.fair.prizes.map((v, i) => `<div class="stat ${v ? '' : 'unknown'}">${art('lamp' + i)}<b>${fairTitles[i]}</b><small>${v ? grade(v) : '未参展'}</small></div>`).join('')}</div>`
    if (id === 'ribbon' || s.fair.day === s.day) {
      return `<div class="paper cover">${art(lantern, 'cover-art')}<h2>${name} · ${grade(s.fair.score)}</h2>
        <p>本次得分 ${s.fair.score} 分${id === 'ribbon' ? '，已收到 ' + this.money(this.arg.reward) : ''}。你的${lanternNames[season]}已经漂进溪流，回去看看吧。</p></div>
        ${history}<div class="actions">${btn('travel', '去月牙湾赏灯', 'dock', 'primary')}</div>`
    }
    if (!fairToday(s.day))
      return `<div class="paper cover">${art('festival', 'cover-art')}<h2>距离${name}还有 ${fairIn(s.day)} 天</h2>
      <p>每季第 7 天和第 14 天，村民们带着收成来赶集。准备三种不同的食材，争取拿下金穗奖。参展后，你的花灯会顺着小溪漂向月牙湾。</p></div>
      ${history}${callout(art('cup') + '建议带上一种当季作物、一份料理和一条鱼。评分达到 90 分即可领取金穗奖。')}`
    const ids = exhibits.filter(k => s.bag[k])
    const q = judge(s, this.basket)
    return `<div class="title-row">${art(lantern, 'big-icon')}<div class="flex"><h2>${name} · 选三件展品</h2><small>每种交一份，今天只能参展一次。90 分金奖，70 分银奖。</small></div></div>
      <div class="inventory-grid">${ids.map(k => btn('exhibitItem', art(k) + `<span>${s.bag[k]}</span><small>${ITEMS[k].name}</small>`, k, 'item ' + (this.basket.includes(k) ? 'chosen' : ''), false, 'aria-pressed="' + this.basket.includes(k) + '" aria-label="' + ITEMS[k].name + '，' + produceGroup(k) + '"')).join('')}</div>
      ${ids.length < 3 ? callout('还缺少展品。可以把农作物、溪鱼、料理、牧场出产和野果带来。', 'warn') : ''}
      <div class="paper"><div class="title-row"><h2>预计得分\u3000${q.score} / 100</h2>${this.money(q.reward)}</div>
        ${meter(q.score, 100)}<small>品类 ${q.groups * 15}/45\u3000当季作物 ${q.seasonal ? 25 : 0}/25\u3000原价 ${q.quality}/30</small>
        <div class="title-row"><span>已选 ${this.basket.length} / 3</span>${btn('submitBasket', '交付参展', '', 'primary', this.basket.length !== 3)}</div></div>
      ${callout(art('hedgehog') + '每种品类加 15 分，带当季作物额外加 25 分。总原价每 5 金币加 1 分，最多加 30 分。')}`
  }
  orderLetter(item) {
    return {
      radish: '想做一盘脆生生的沙拉，招待今天过桥的客人。能匀我两颗红萝卜吗？',
      egg: '明早要上山，带两颗水煮蛋，刚好可以在松林里吃。',
      wood: '刨刀的木柄松了，劳你挑几根纹路笔直的好木头来。',
      apple: '摆渡的时候口渴，想带两颗酸甜的苹果上船。',
      jam: '想把果酱抹在刚出炉的面包上，试试今年树莓的甜度。',
      ore: '老朋友能用这种蓝色矿石吹出透明花瓶。我想试试。',
      wheat: '小鸡一听我摇麦穗就跟着跑，可爱得不得了。',
      bread: '今晚不回家吃了。要块大面包，钓到鱼分你一半。',
      stone: '后山花园缺一圈石头。下过雨，小径总是泥泞不堪。',
      tomato: '我的红桌布还差两只番茄作点缀。开饭时一人一半。',
      milk: '船上的猫昨天生了小猫，给守夜的船夫留两瓶牛奶吧。',
      berry: '铁炉旁太热，想做几瓶树莓汽水放在井里冰着。',
      sunflower: '把最高的那朵花留给我，我要收下它的种子。',
      soup: '今晚要摆长桌！这碗浓汤，留给最后一个赶来的人。',
    }[item]
  }
  collection(s, fish) {
    const art = this.icon
    const ids = fish ? FISH : Object.keys(ITEMS)
    const have = ids.filter(k => s.found[k]).length
    const selected = ids.includes(this.selection.collection)
      ? this.selection.collection
      : ids.find(k => s.found[k]) || ids[0]
    const info = ITEMS[selected],
      q = s.found[selected] || 0
    return `<div class="title-row"><h2>${fish ? '鱼类记录' : '山谷图鉴'}\u3000${have} / ${ids.length}</h2>${fish ? '' : go('fish', '钓鱼记录')}</div>
      <div class="inventory-grid">${ids.map(k => btn('inspect', art(k) + `<small>${ITEMS[k].name}</small>`, k, 'item ' + (selected === k ? 'chosen ' : '') + (s.found[k] ? '' : 'unknown'))).join('')}</div>
      <div class="paper list">${row(art(selected), info.name + (q ? ' · 累计获得 ' + q : ' · 未收集'), this.description(selected) + (s.records[selected] ? ' 最长纪录 ' + s.records[selected] + ' cm。' : ''), this.money(price(selected, s.day)))}</div>`
  }
  description(id) {
    const obj = ITEMS[id]
    return (
      obj.hint ||
      `生长 ${obj.days} 天${obj.regrow ? '，之后每 ' + obj.regrow + ' 天再结果' : ''}。${SEASONS[obj.season]}季售价提高 25%。`
    )
  }
  inventory(s, isSeeds) {
    const art = this.icon
    const ids = isSeeds ? CROP_IDS : Object.keys(ITEMS).filter(k => count(s, k))
    const key = isSeeds ? 'seed' : 'bag'
    const selected = ids.includes(this.selection[key]) ? this.selection[key] : isSeeds ? s.seed : ids[0]
    let box = `<div class="title-row"><h2>${isSeeds ? '挑选播种的作物' : '随身物品'}</h2>${isSeeds ? btn('travel', '前往杂货铺', 'shop') : btn('travel', '前往出货箱', 'crate')}</div>`
    if (!ids.length) return box + callout(art('bag') + '背包还是空的。去田里采收，或去果园采摘苹果吧。')
    box += `<div class="inventory-grid">${ids
      .map(k => {
        const n = isSeeds ? s.seeds[k] || 0 : count(s, k)
        return btn(
          isSeeds ? 'inspectSeed' : 'inspectItem',
          art(k) + `<span>${n}</span><small>${ITEMS[k].name}</small>`,
          k,
          'item ' + (selected === k ? 'chosen ' : '') + (n ? '' : 'unknown'),
        )
      })
      .join('')}</div>`
    const item = ITEMS[selected]
    const name = item.name + (isSeeds ? '种子' : '')
    const value = isSeeds ? seedPrice(s, selected) : price(selected, s.day)
    const actions = isSeeds
      ? btn('seed', '选用种子', selected, 'primary', !s.seeds[selected])
      : FLOWERS[selected]
        ? btn('arrange', '在农场摆放', selected, 'primary')
        : item.food
          ? btn('eat', '食用\u3000+' + item.food + ' 体力', selected, 'primary', s.energy >= maxEnergy(s))
          : ''
    return (
      box +
      `<div class="paper">
      ${row(art(selected), name, this.description(selected), this.money(value))}
      <div class="title-row compact"><small>${isSeeds ? '播种当天就要浇水，睡过一晚长大' : '体力 ' + s.energy + ' / ' + maxEnergy(s)}</small>${actions}</div>
    </div>`
    )
  }
  shop(s, buy) {
    const art = this.icon
    const ids = buy ? CROP_IDS : Object.keys(ITEMS).filter(k => count(s, k))
    const festival = dayOf(s.day) === SEASON_DAYS
    let out = `<div class="title-row"><h2>${buy ? '种子铺' : '今日收购'}</h2>${this.arg === 'crate' ? btn('travel', '前往杂货铺', 'shop') : `<small>${dateText(s.day)} · ${festival ? '丰收集市' : '风铃镇'}</small>`}</div>`
    if (!ids.length) return out + callout(art('crate') + '暂时没有能卖的物品。成熟的菜、野果和鱼都可以带来。')
    out += `<p class="brief">${buy ? '四季都能种。每天浇水，睡过一晚成长一天。' : festival ? '今天是丰收集市，所有物品额外加价 25%。' : '当季作物加价 25%，货款立即到账。'}</p>
      <div class="paper list">${ids
        .map(k => {
          const c = ITEMS[k],
            n = buy ? s.seeds[k] || 0 : count(s, k)
          const boosted = c.season === seasonOf(s.day)
          const val = buy ? seedPrice(s, k) : price(k, s.day)
          const limit = buy ? Math.floor(s.gold / val) : n
          const tip = buy
            ? `${c.days} 天成熟${c.regrow ? ' · 多收' : ''} · <span class="qty">余 ${n}</span>`
            : '库存 ' + n + ' · 合计 ' + n * val
          return row(
            art(k),
            c.name + (boosted ? ' <span class="season-label">当季</span>' : ''),
            tip,
            `<div class="row-actions">${this.money(val)}${btn(buy ? 'buy' : 'sell', buy ? '买 1' : '卖 1', k, '', limit < 1)}
          ${btn(buy ? 'buyFive' : 'sellAll', buy ? '买 5' : '全卖', k, '', limit < (buy ? 5 : 2))}</div>`,
            'trade',
          )
        })
        .join('')}</div>`
    return out
  }
  recipe(s, recipe) {
    return Object.entries(recipe)
      .map(
        ([id, n]) =>
          `<span class="ingredient ${count(s, id) < n ? 'missing' : ''}">${this.icon(id)}${ITEMS[id].name} ${count(s, id)}/${n}</span>`,
      )
      .join('')
  }
  crafting(s, id) {
    const art = this.icon,
      cooking = id === 'cook',
      forge = id === 'forge'
    const ids = cooking
      ? Object.keys(COOK)
      : Object.keys(PROJECTS).filter(k => !!PROJECTS[k].upgrade === forge)
    return `<div class="title-row"><h2>${cooking ? '今日食谱' : forge ? '工具升级' : '农场布置'}</h2>
      ${cooking ? `<small>体力 ${s.energy} / ${maxEnergy(s)}</small>` : forge ? go('craft', '手工制作') : btn('travel', '前往工坊', 'smith')}</div>
      <div class="paper list">${ids
        .map(k => {
          const obj = cooking ? ITEMS[k] : PROJECTS[k],
            recipe = cooking ? COOK[k] : obj.recipe
          const done = s.upgrades[k]
          const able = cooking ? canPay(s, recipe) : projectReady(s, obj) && s.map === 'valley'
          const caption = cooking ? '食用恢复 ' + obj.food + ' 体力 · 背包 ' + count(s, k) : obj.desc
          const act = btn(
            cooking ? 'cook' : forge ? 'upgrade' : 'place',
            done ? '已升级' : cooking ? '烹饪' : forge ? '升级' : '摆放',
            k,
            '',
            done || !able,
          )
          return `<section class="recipe">
          ${row(art(k), obj.name, caption, act)}
          ${done ? '' : `<div class="ingredients">${this.recipe(s, recipe)}${cooking ? '' : this.money(obj.cost)}</div>`}
        </section>`
        })
        .join('')}</div>
      ${!cooking && !forge ? callout(art('sprinkler') + (s.map === 'valley' ? '在农场选择空地摆放。点已放好的物件可以搬动。' : '请先回到户外，再选择摆放位置。')) : ''}`
  }
  farm(s, id) {
    const art = this.icon
    if (id === 'calendar') {
      const start = s.day - dayOf(s.day) + 1
      return `<div class="title-row"><h2>第 ${yearOf(s.day)} 年 · ${SEASONS[seasonOf(s.day)]}季</h2>
        <small>第 ${dayOf(s.day)} 天\u3000${WEATHER[weather(s.day)]}</small></div>
        <div class="calendar-grid">${[1, 2, 3, 4, 5, 6, 7].map(d => `<b>${week(d)}</b>`).join('')}
        ${Array.from({ length: SEASON_DAYS }, (_, i) => `<span class="day ${start + i === s.day ? 'today' : start + i < s.day ? 'past' : ''}"><b>${i + 1}</b><small>${fairToday(start + i) ? '集会' : WEATHER[weather(start + i)]}</small></span>`).join('')}</div>
        ${callout(art('seeds') + '每季 14 天，雨雪自动浇灌。季末集市全品加价 25%，跨季的作物仍会生长。')}
        <div class="paper list">${row(art('lamp' + seasonOf(s.day)), '灯船集会', fairToday(s.day) ? '今天开集' : '还有 ' + fairIn(s.day) + ' 天', btn('travel', fairToday(s.day) ? '去参展' : '去看看', 'festival', 'primary'))}</div>
        <div class="paper"><b>当季高价作物</b><div class="ingredients">${CROP_IDS.filter(
          k => CROPS[k].season === seasonOf(s.day),
        )
          .map(k => `<span class="ingredient">${art(k)} ${CROPS[k].name}</span>`)
          .join('')}</div></div>`
    }
    if (id === 'account') {
      return `<h2>今日收支</h2><div class="stats">${statCell('收入', '+' + s.daily.earn)}${statCell('支出', '−' + s.daily.spent)}${statCell('结余', s.daily.earn - s.daily.spent)}</div>
        <h2>开业至今</h2><div class="stats">${statCell('总收入', stat(s, 'earn'))}${statCell('总支出', stat(s, 'spent'))}${statCell('出售数量', stat(s, 'sold'))}</div>
        <div class="actions">${btn('travel', '前往杂货铺', 'shop')}${btn('travel', '去出货', 'crate', 'primary')}</div>`
    }
    const lv = starLevel(s)
    return `<div class="paper"><div class="title-row">${art(s.identity.outfit + 'front1', 'big-icon')}<div class="flex">
       <h2>${s.identity.name}\u3000·\u3000农场 ${lv} 级</h2><p>第 ${yearOf(s.day)} 年 · ${dateText(s.day)}\u3000${week(s.day)}\u3000${timeText(s.minute)}</p>
       <b>体力\u3000${s.energy} / ${maxEnergy(s)}</b>${meter(s.energy, maxEnergy(s))}</div></div></div>
       <div class="stats">${statCell('田地', Object.keys(s.plots).length)}${statCell('可采收', Object.values(s.plots).filter(ripe).length)}${statCell('待浇灌', Object.values(s.plots).filter(p => p.id && !p.wet && !ripe(p)).length)}
       ${statCell('采收', stat(s, 'harvested'))}${statCell('钓鱼', stat(s, 'fish'))}${statCell('成就', badges(s).length + '/' + ACHIEVEMENTS.length)}</div>
       <div class="actions">${go('identity')}${go('postcard')}${go('map')}${btn('home', '回到家门口', '', 'primary')}</div>`
  }
  event(s, id, a) {
    const art = this.icon
    if (id === 'plot' || id === 'clearPlot') {
      const p = s.plots[a],
        c = CROPS[p.id]
      if (id === 'clearPlot')
        return `${callout(art(p.id) + '移除这株' + c.name + '后不返还种子，田地可以重新播种。', 'warn')}
        <div class="actions">${btn('back', '保留作物')}${btn('clearPlot', '确认移除', a, 'primary', s.energy < 1)}</div>`
      const main = ripe(p)
        ? btn('farmAction', '采收', 'harvest', 'primary')
        : !c
          ? btn('farmAction', '播种' + CROPS[s.seed].name, 'plant', 'primary')
          : btn('farmAction', p.wet ? '已浇水' : '浇水', 'water', 'primary', p.wet)
      return `<div class="paper"><div class="title-row">${art(p.id || 'seeds', 'big-icon')}
        <div class="flex"><h2>${c ? c.name : '空田'} · ${p.wet ? '湿润' : '干燥'}</h2>
        <p>${c ? (ripe(p) ? '已经成熟，今天就能采收。' : '再浇灌 ' + (c.days - p.age) + ' 天即可采收。') : '可种植新作物，或恢复草地用于布置。'}</p>
        ${c ? meter(p.age, c.days) : ''}</div></div>
        ${c ? `<small>${this.description(p.id)}${c.regrow ? '移除后才可以换种。' : ''}</small>` : ''}</div>
        <div class="actions">${btn(c ? 'clearConfirm' : 'clearPlot', c ? '移除作物' : '恢复草地', a, '', s.energy < 1)}${main}</div>`
    }
    if (id === 'sleep') {
      const waiting = Object.values(s.plots).filter(p => p.id && !ripe(p) && !p.wet).length
      return `<div class="paper cover">${art('bed', 'cover-art')}<h2>休息到明早？</h2>
        <p>明天是${dateText(s.day + 1)}，${WEATHER[weather(s.day + 1)]}。睡一觉会恢复全部体力。</p>
        ${waiting ? callout('还有 ' + waiting + ' 株作物没浇水，今晚会暂停生长。', 'warn') : ''}</div>
        <div class="actions">${btn('close', '再等一会儿')}${btn('sleep', '睡到明早', '', 'primary')}</div>`
    }
    if (id === 'morning') {
      return `<div class="title-row">${art('home', 'big-icon')}<div class="flex">
        <h2>${s.identity.name}，早上好</h2><p>第 ${yearOf(s.day)} 年 · ${dateText(s.day)}\u3000${WEATHER[weather(s.day)]}\u3000体力已恢复</p></div></div>
        <div class="stats">${statCell('昨日收入', a.earn)}${statCell('昨日支出', a.spent)}${statCell('采收', a.harvested)}</div>
        <div class="paper list">${row(art('seeds'), '一夜之间', a.grown + ' 株作物长大了，' + a.ready + ' 株刚刚成熟。')}
          ${row(art('can'), '今日浇灌', a.auto ? '天气或洒水器为你浇了 ' + a.auto + ' 格田。' : '阳光正好，别忘记给幼苗浇水。')}
          ${row(art('scroll'), '新的委托', order(s.day).title + ' · ' + GUESTS[order(s.day).who].name)}</div>
        ${a.flowers?.length ? callout(art(a.flowers[0]) + '花房里开出了新花 · ' + a.flowers.map(k => FLOWERS[k].name).join('、'), 'good') : ''}
        ${fairToday(s.day) ? callout(art('lamp' + seasonOf(s.day)) + '灯船集会今天开放，带三样不同的食材去风铃镇参展吧。', 'good') : ''}
        <div class="actions">${fairToday(s.day) ? btn('travel', '去集会', 'festival') : ''}${btn('close', '开始新一天', '', 'primary')}</div>`
    }
    if (id === 'chat') {
      const person = GUESTS[a],
        friend = s.bonds[a] >= 6
      const line = friend && s.day % 2 === 0 ? person.friend : person.lines[(s.day - 1) % person.lines.length]
      const shops = { lina: 'buy', su: 'forge', mo: 'collection', hai: 'fish' }
      const phase = nextLetter(s, a)
      const caption = { choose: '听听心事', chat: '查看约定', deliver: '完成心愿', done: '回忆往事' }[phase]
      return `<div class="paper">
        <div class="title-row conversation">${art(a + 'Face', 'portrait-large')}<div class="flex"><b>${person.role} · ${friend ? '挚友' : '邻居'}</b>
          <p>${line}</p><small>${heartText(s, a)}</small>${meter(s.bonds[a] || 0, FRIEND_MAX)}</div></div></div>
        <div class="actions">${caption ? btn('favor', caption, a) : ''}${btn('giftMenu', s.gifts[a] === s.day ? '今天已送礼' : '送礼物', a, '', s.gifts[a] === s.day)}${go(shops[a], null, 'primary')}</div>`
    }
    if (id === 'favor') {
      const phase = nextLetter(s, a),
        letter = letters[a],
        branch = letter.options[s.favors[a]?.choice]
      const person = GUESTS[a]
      const prompt = phase === 'done' ? branch.finish : letter.start
      const intro = `<div class="paper"><div class="title-row conversation">${art(a + 'Face', 'portrait-large')}<div class="flex"><b>${person.name}\u3000${heartText(s, a)}</b><p>${prompt}</p></div></div></div>`
      if (phase === 'done')
        return (
          intro +
          callout(art(letter.token) + letter.perk, 'good') +
          `<div class="actions">${btn('back', '回到对话', '', 'primary')}</div>`
        )
      if (phase === 'choose')
        return (
          intro +
          `<small>选一件想为朋友做的事。好感达到 6 点后可交付，不限日期。</small><div class="paper list">
        ${letter.options.map((opt, i) => row(art(opt.item), opt.label, ITEMS[opt.item].name + ' × ' + opt.need, btn('promise', '约定', i))).join('')}</div>`
        )
      return (
        intro +
        `<div class="paper list">${row(
          art(branch.item),
          branch.label,
          ITEMS[branch.item].name + '\u3000' + count(s, branch.item) + ' / ' + branch.need,
          btn(
            'fulfill',
            phase === 'chat' ? '好感未满 6' : '交给' + person.name,
            a,
            'primary',
            phase !== 'deliver' || count(s, branch.item) < branch.need,
          ),
        )}</div>
        ${callout(art(letter.token) + '完成回礼 · ' + letter.perk)}`
      )
    }
    if (id === 'gift') {
      const ids = Object.keys(ITEMS).filter(k => count(s, k))
      if (!ids.length) return callout(art('bag') + '背包是空的，先去采些果子吧。')
      return `<div class="paper list">${ids.map(k => row(art(k), ITEMS[k].name + ' × ' + count(s, k), GUESTS[a].loves.includes(k) ? '特别喜欢' : '普通礼物', btn('gift', '送一份', k))).join('')}</div>`
    }
    if (id === 'herd') {
      const name = a === 'hen' ? '母鸡' : '奶牛',
        max = herdMax[a],
        n = s.herd[a]
      return `<h2>${name}\u3000${n} / ${max}</h2>
        <div class="paper list">${animals(s)
          .filter(o => o.type === a)
          .map(o =>
            row(
              art(o.type + '0'),
              o.name,
              s.treated[o.id] === s.day ? '今天已照料' : '还在等你',
              btn('animal', '照料', o.id, '', s.treated[o.id] === s.day),
            ),
          )
          .join('')}</div>
        <div class="title-row"><b>迎接新${name}\u3000${this.money(herdCost[a])}</b>${btn('adopt', n >= max ? '已满员' : '领养', a, 'primary', n >= max || s.gold < herdCost[a])}</div>`
    }
    if (id === 'placed') {
      const obj = s.installations.find(o => o.id === a)
      if (FLOWERS[obj.type])
        return `<div class="paper cover">${art(obj.type, 'cover-art')}<p>${ITEMS[obj.type].hint}</p></div>
        <div class="actions">${btn('packFlower', '收回背包', a)}${btn('relocate', '移到别处', a, 'primary')}</div>`
      const tip =
        obj.type === 'hive'
          ? '再等 ' + Math.max(0, 2 - s.day + obj.since) + ' 天就可以收蜜。'
          : PROJECTS[obj.type].desc
      return `<div class="paper cover">${art(obj.type, 'cover-art')}<p>${tip}</p></div>
        <div class="actions">${btn('close', '留在原地')}${btn('relocate', '移到别处', a, 'primary')}</div>`
    }
    if (id === 'story') {
      const mill = a === 'mill'
      return `<div class="paper cover">${art(a, 'cover-art')}<h2>${mill ? '水车又转起来了' : '今夜，风又认得回家的路'}</h2>
        <p>${mill ? '第一捧新磨的麦粉还带着暖意。小穗把面包炉的钥匙塞到你手里。以后来这里，两把小麦就能换一条面包。' : '黄昏，栗团把最后一封信放在铃架下。阿桐拉了一下新绳，河对岸的鸡群抬起了头。远处的路灯一盏一盏亮起来。'}</p>
        <b>${mill ? '解锁磨坊烘焙' : '体力上限永久增加 20'}</b></div>
        <div class="actions">${btn('close', '回到山谷', '', 'primary')}</div>`
    }
    if (id === 'bell' || id === 'mill') {
      const obj = FIXES[id],
        fixed = s.repairs[id],
        mill = id === 'mill'
      const title = mill ? (fixed ? '新鲜出炉' : '生锈的水车') : fixed ? '风铃回响' : '缺了一块的风铃'
      const info = mill
        ? fixed
          ? '用两把小麦烤一条面包，热乎乎的。'
          : '水车停了很久。收集木材、石料和矿石，让河水带动它。'
        : fixed
          ? '村民把那天的故事讲了很多遍。铃铛下的小花又开了。'
          : '用紫水晶做铃心，向日葵做花环，木头做架子。'
      return `<div class="paper cover">${art(id, 'cover-art')}<h2>${title}</h2><p>${info}</p>
        ${!fixed ? `<div class="ingredients">${this.recipe(s, obj.recipe)}${obj.cost ? this.money(obj.cost) : ''}</div>` : mill ? this.recipe(s, { wheat: 2 }) : ''}</div>
        ${!mill && !fixed && !s.repairs.mill ? callout('先修好溪畔磨坊，再回来修风铃。') : ''}
        <div class="actions">${
          !fixed
            ? btn('repair', '动手修复', id, 'primary', !projectReady(s, obj) || (!mill && !s.repairs.mill))
            : mill
              ? btn('mill', '烤面包', '', 'primary', count(s, 'wheat') < 2)
              : btn('close', '我知道了', '', 'primary')
        }</div>`
    }
    throw new Error('Unknown panel ' + id)
  }
  mapPage() {
    return `<div class="map-layout"><div class="map-picture"><canvas id="mapview" width="480" height="352" aria-label="山谷全图"></canvas>
      <div class="muted">${this.state.map === 'valley' ? '红点是你。选一个地点或村民，自动步行前往。' : '选一个地点或村民，出门后自动步行前往。'}</div>
        <div class="map-people">${NPC_IDS.map(k => btn('travel', this.icon(k + 'Face') + GUESTS[k].name, k)).join('')}</div></div>
      <div class="map-actions">${places.map(([k, label, icon]) => btn('travel', this.icon(icon) + label, k)).join('')}
        ${btn('home', '回到家门口', '', 'primary')}</div></div>`
  }
  settings(s, id) {
    const opt = s.settings,
      art = this.icon
    const switcher = (k, title, desc) =>
      row(
        '',
        title,
        desc,
        btn(
          'toggle',
          opt[k] ? '已开启' : '已关闭',
          k,
          'switch ' + (opt[k] ? 'on' : ''),
          false,
          'aria-pressed="' + opt[k] + '"',
        ),
      )
    const choices = (key, list) =>
      `<span class="choose">${list.map(([n, txt]) => btn(key, txt, n, n === opt[key] ? 'chosen' : '', false, 'aria-pressed="' + (n === opt[key]) + '"')).join('')}</span>`
    if (id === 'gear') {
      return `<div class="paper list">
        ${switcher('sound', '游戏音效', '脚步、工具和水花')}
        ${switcher('motion', '场景动效', '花瓣、蝴蝶与水波')}
        ${switcher('guide', '任务追踪', '在左上角显示故事进度')}
        ${row(
          '',
          '时间流速',
          '菜单打开时暂停',
          choices('pace', [
            [0.5, '慢'],
            [1, '正常'],
            [2, '快'],
          ]),
        )}
        ${row(
          '',
          '户外缩放',
          '调整地图视野',
          choices('zoom', [
            [0.85, '85%'],
            [1, '100%'],
            [1.15, '115%'],
            [1.3, '130%'],
          ]),
        )}
      </div><div class="actions">${btn('fullscreen', document.fullscreenElement ? '退出全屏' : '全屏显示')}${btn('save', '手动保存')}${btn('close', '继续游戏', '', 'primary')}</div>`
    }
    if (id === 'help') {
      const tips = [
        [
          'front1',
          '走动与互动',
          '点地面行走，点目标会自动靠近并互动。右键或按住 Shift 点击只走路。键盘用 WASD 或方向键移动，Shift 加速，E 或空格互动。手机可拖动屏幕行走。',
        ],
        [
          'hoe',
          '从收获到播种',
          '先点小屋前成熟的红萝卜。选 1 开田或打理已有田地，3 选种，2 浇水。电脑上按住鼠标划过多格可连续劳作。',
        ],
        [
          'can',
          '照看幼苗',
          '每天浇一次水，睡觉时长大。缺水会暂停生长。雨雪天自动浇灌。番茄、甜玉米和草莓可以反复结果。',
        ],
        [
          'crate',
          '买卖与委托',
          '屋左的出货箱可卖掉货物，过桥去杂货铺能买种子。点手账看委托、送货和领故事奖励。',
        ],
        [
          'rod',
          '溪边钓鱼',
          '点击水面自动抛竿，等浮标下沉，再在指针经过绿条时点击或按空格。中央亮条内可完美收竿。',
        ],
        ['cow0', '动物与朋友', '抚摸动物可收鸡蛋和牛奶。与村民聊天、送礼提升好感，达到 6 点有回礼。'],
        [
          'axe',
          '采集与建造',
          '点击林木、岩石或果树采集。选背包里的制作来放置物件。北山矿洞每天重新生成矿脉，工坊在镇子东头。',
        ],
        [
          'bed',
          '时间与体力',
          '用点心、井水和壁炉恢复体力。回家点床结束一天。晚上 23 点自动过夜。设置里可调整流速、关闭音效、导入导出存档。',
        ],
      ]
      return `${callout(art('book') + '1–7 选工具 · Q 换种 · B 背包 · C 制作 · M 地图 · J 手账 · V 明信片 · F 全屏 · Esc 暂停或返回')}
        <div class="paper list">${tips.map(([ic, k, txt]) => row(art(ic), k, txt)).join('')}</div>
        <details><summary>关于栗风农场</summary><p>原创像素农场游戏。界面依据 VoltAgent 的 awesome-design-md 设计库中 PostHog 规范制作。使用 IBM Plex Sans 与缝合像素字体，完整许可随文件提供。像素图集由内置图像工具生成，场景与动画由游戏实时绘制。</p></details>`
    }
    if (id === 'files') {
      return `${callout(art('scroll') + (this.game.persisted ? '进度自动保存在当前浏览器里。换设备、清理浏览器或移动游戏文件前，请导出一份备份。' : '本地存储不可用，请用导出功能保存进度。'), this.game.persisted ? 'info' : 'warn')}
        <div class="paper list">${row(art('home'), '当前农场', '第 ' + yearOf(s.day) + ' 年 · ' + dateText(s.day) + ' · ' + timeText(s.minute), btn('save', '保存', '', 'primary'))}
        ${row(art('book'), '存档文件', '保存为 JSON 文件，或载入已有进度。', `<div class="row-actions">${btn('export', '导出')}${btn('import', '导入')}</div>`)}
        ${row(art('seeds'), '重新开始', '将当前进度重置为第一天。', btn('open', '重置', 'reset'))}</div>`
    }
    if (id === 'reset' || id === 'confirmLoad') {
      const reset = id === 'reset',
        target = this.arg
      return `${callout(art('scroll') + (reset ? '重置后会回到春季第一天。' : '准备载入第 ' + yearOf(target.day) + ' 年 ' + dateText(target.day) + ' 的农场。') + '确认会替换当前进度。可先导出一份备份。', 'warn')}
        <div class="actions">${btn('export', '导出当前进度')}${btn('back', '取消')}${btn(reset ? 'reset' : 'confirm', reset ? '确认重置' : '确认载入', '', 'primary')}</div>`
    }
  }
  click(cmd, id) {
    const g = this.game,
      s = g.s
    g.begin()
    const transact = (type, id, n = 1, more = {}) => {
      const result = g.exec({ type, id, n, ...more })
      if (!this.visible || result?.panel) return
      this.draw(true)
      if (result?.text) this.notify(result.text, result.icon)
    }
    if (cmd === 'close') this.close()
    else if (cmd === 'back') this.back()
    else if (cmd === 'tab') this.open(id)
    else if (cmd === 'open') this.open(id, null, true)
    else if (cmd === 'photoOption') {
      if (!Object.hasOwn(this.photo, id)) return
      this.photo[id] = !this.photo[id]
      this.draw(true)
    } else if (cmd === 'savePhoto') {
      const el = $('postcard')
      savePostcard(el, s)
      this.notify('已请求保存图片 · ' + el.width + ' × ' + el.height, 'mail')
    } else if (cmd === 'outfit') {
      this.outfit = id
      for (const button of this.dialog.querySelectorAll('[data-do=outfit]')) {
        const active = button.dataset.id === id
        button.classList.toggle('chosen', active)
        button.setAttribute('aria-pressed', String(active))
      }
    } else if (cmd === 'saveLook') {
      const name = $('nameInput').value.trim(),
        farm = $('farmInput').value.trim()
      if (!nameOK(name) || !nameOK(farm)) return this.notify('请填入 1–6 个字的名字', 'book')
      s.identity = { name, farm, outfit: this.outfit }
      this.back()
      this.notify('已经保存', 'book')
      g.r.render(s, g, 0)
    } else if (cmd === 'travel') g.travel(id)
    else if (cmd === 'inspectItem' || cmd === 'inspectSeed' || cmd === 'inspect') {
      this.selection[cmd === 'inspectItem' ? 'bag' : cmd === 'inspectSeed' ? 'seed' : 'collection'] = id
      this.draw(true)
      const detail = $('page').lastElementChild
      if (detail?.classList.contains('paper')) detail.scrollIntoView({ block: 'nearest' })
    } else if (cmd === 'seed') {
      s.tool = 2
      s.seed = id
      this.close()
      g.ui.toast('已选 ' + CROPS[id].name + '种子', id)
    } else if (cmd === 'eat') transact('eat', id)
    else if (cmd === 'buy' || cmd === 'buyFive') transact('buy', id, cmd === 'buy' ? 1 : 5)
    else if (cmd === 'sell' || cmd === 'sellAll') transact('sell', id, cmd === 'sell' ? 1 : count(s, id))
    else if (cmd === 'claim') transact('claim')
    else if (cmd === 'clearConfirm') this.open('clearPlot', id, true)
    else if (cmd === 'clearPlot' || cmd === 'farmAction') {
      const k = this.arg
      this.close()
      g.exec({ type: cmd === 'farmAction' ? id : 'clearPlot', id: k })
    } else if (cmd === 'exhibitItem') {
      if (this.basket.includes(id)) this.basket = this.basket.filter(k => k !== id)
      else if (this.basket.length < 3) this.basket.push(id)
      else return this.notify('先取消一件展品，再选择新的物品', 'basket')
      this.draw(true)
    } else if (cmd === 'submitBasket') transact('exhibit', '', 1, { items: [...this.basket] })
    else if (cmd === 'deliver') transact('order')
    else if (cmd === 'cook' || cmd === 'adopt' || cmd === 'repair' || cmd === 'mill') transact(cmd, id)
    else if (cmd === 'animal') transact('interact', id)
    else if (cmd === 'upgrade') transact('build', id)
    else if (cmd === 'place') g.place(id)
    else if (cmd === 'arrange') {
      if (s.map !== 'valley' || s.player.x >= 29 || s.player.y < 9 || s.player.y > 32)
        g.exec({ type: 'home' })
      g.place(id)
    } else if (cmd === 'plantFlower') {
      const index = this.arg
      this.close()
      g.exec({ type: 'potFlower', id, index })
    } else if (cmd === 'packFlower') {
      this.close()
      g.exec({ type: 'packFlower', id })
    } else if (cmd === 'relocate') g.place(s.installations.find(a => a.id === id).type, id)
    else if (cmd === 'sleep') g.exec({ type: 'sleep' })
    else if (cmd === 'home') {
      this.close()
      g.exec({ type: 'home' })
    } else if (cmd === 'giftMenu') this.open('gift', id, true)
    else if (cmd === 'favor') this.open('favor', id, true)
    else if (cmd === 'promise') transact('promise', this.arg, 1, { choice: Number(id) })
    else if (cmd === 'fulfill') transact('fulfill', id)
    else if (cmd === 'gift') {
      const npc = this.arg
      this.back()
      transact('gift', npc, 1, { item: id })
    } else if (cmd === 'toggle') {
      s.settings[id] = !s.settings[id]
      g.sound.enabled = s.settings.sound
      g.sound.unlock()
      this.draw(true)
    } else if (cmd === 'zoom' || cmd === 'pace') {
      s.settings[cmd] = Number(id)
      if (cmd === 'zoom') {
        g.r.resize(s)
        g.r.render(s, g, 0)
      }
      this.draw(true)
    } else if (cmd === 'fullscreen') g.fullscreen()
    else if (cmd === 'save') g.save(true) && this.notify('进度已保存', 'book')
    else if (cmd === 'export') {
      downloadSave(s)
      this.notify('已请求下载存档', 'scroll')
    } else if (cmd === 'import') $('importer').click()
    else if (cmd === 'reset') g.restore(fresh())
    else if (cmd === 'confirm') g.restore(this.arg)
    g.ui.update(g.s, g)
    if (this.visible) g.save()
  }
}
