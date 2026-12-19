import {
  ACHIEVEMENTS,
  CROPS,
  COOK,
  DAY_START,
  DAY_END,
  FIXES,
  FRIEND_MAX,
  GUESTS,
  ITEMS,
  NPC_IDS,
  PROJECTS,
  TASKS,
  SNACKS,
  cell,
  pos,
  hash,
  order,
  price,
  seasonOf,
  wetDay,
} from './data.js'
import { START, zones, doors, forestTypes, occupancy, placeable, rocks, sleeping } from './world.js'
import { fairToday, judge } from './fair.js'
import { labor, seedPrice, nextLetter, letters } from './friendship.js'
import { FLOWERS, newGarden, plantCost, restoreGarden, potIndex, growGarden, blooming } from './flowers.js'

export const SCHEMA = 1
export const animalInfo = {
  hen1: { type: 'hen', name: '小米', x: 23.5, y: 14.88 },
  hen2: { type: 'hen', name: '糯米', x: 25.65, y: 15.38 },
  hen3: { type: 'hen', name: '薏米', x: 24.46, y: 15.89 },
  cow1: { type: 'cow', name: '奶糖', x: 6.28, y: 20.52 },
  cow2: { type: 'cow', name: '可可', x: 7.95, y: 21.55 },
  cat: { type: 'cat', name: '橘饼', x: 17.87, y: 16.2 },
}
export const herdCost = { hen: 140, cow: 260 }
export const herdMax = { hen: 3, cow: 2 }
export const emptyCounters = () => ({
  harvested: 0,
  sold: 0,
  earn: 0,
  spent: 0,
  planted: 0,
  watered: 0,
  fish: 0,
  mined: 0,
  animal: 0,
})
export function fresh() {
  const s = {
    version: SCHEMA,
    day: 1,
    minute: DAY_START,
    map: 'valley',
    player: { ...START },
    gold: 320,
    energy: 100,
    identity: { farm: '栗风农场', name: '小满', outfit: '' },
    tool: 1,
    seed: 'radish',
    snack: 'apple',
    bag: { apple: 3 },
    seeds: { radish: 12, carrot: 6, cabbage: 4, wheat: 4 },
    plots: {},
    installations: [],
    upgrades: {},
    nextId: 1,
    herd: { hen: 2, cow: 1 },
    nodes: {},
    treated: {},
    daily: emptyCounters(),
    totals: {},
    found: {},
    harvests: {},
    bonds: {},
    greet: {},
    gifts: {},
    quest: 0,
    orderDay: 0,
    opened: false,
    repairs: {},
    cast: 0,
    records: {},
    flags: {},
    fair: { day: 0, score: 0, prizes: [0, 0, 0, 0] },
    favors: {},
    garden: newGarden(),
    settings: { sound: true, motion: true, pace: 1, zoom: 1, guide: true },
  }
  const set = (x, y, id = '', age = 0, wet = false) => (s.plots[cell(x, y)] = { id, age, wet, first: true })
  const starters = [
    ['cabbage', 'cabbage', 'cabbage', 'carrot', 'carrot', 'radish', 'radish'],
    ['cabbage', 'cabbage', 'cabbage', 'carrot', 'carrot', 'radish', 'radish'],
    ['strawberry', 'strawberry', 'strawberry', 'carrot', 'carrot', 'radish', 'radish'],
    ['strawberry', 'strawberry', 'strawberry', '', '', '', ''],
  ]
  starters.forEach((row, j) =>
    row.forEach((id, i) => {
      const age = id ? (j === 3 || (j === 2 && id === 'carrot') ? 1 : CROPS[id].days) : 0
      set(12 + i, 18 + j, id, age, j === 3 && i < 3)
    }),
  )
  for (let y = 19; y <= 21; y++)
    for (let x = 22; x <= 25; x++) {
      const id = x === 22 ? 'tomato' : x === 23 ? 'wheat' : y === 21 ? '' : 'radish'
      set(x, y, id, x === 22 ? 4 : x === 23 ? 2 : y === 19 ? 1 : 0, y === 20)
    }
  return s
}
export const maxEnergy = s => 100 + (s.upgrades.bag ? 30 : 0) + (s.repairs.bell ? 20 : 0)
export const stat = (s, key) =>
  key === 'met'
    ? Object.keys(s.greet).length
    : key === 'colors'
      ? s.repairs.glass
        ? s.garden.known.length
        : 0
      : key === 'species'
        ? Object.keys(s.harvests).length
        : key === 'friends'
          ? NPC_IDS.filter(k => s.bonds[k] >= 6).length
          : key === 'mill' || key === 'bell'
            ? Number(!!s.repairs[key])
            : s.totals[key] || 0
export const ripe = p => !!p?.id && p.age >= CROPS[p.id].days
export const count = (s, id) => s.bag[id] || 0
export const canPay = (s, recipe) => Object.entries(recipe).every(([id, n]) => count(s, id) >= n)
export const projectReady = (s, project) => s.gold >= project.cost && canPay(s, project.recipe)
export const task = s => TASKS[s.quest]
export const reached = (s, t = task(s)) => !!t && stat(s, t.stat) >= t.goal
export const badges = s => ACHIEVEMENTS.filter(([, , key, n]) => stat(s, key) >= n)
export const starLevel = s =>
  1 +
  Math.floor(
    Math.sqrt(
      (stat(s, 'harvested') +
        stat(s, 'animal') +
        stat(s, 'fish') * 3 +
        stat(s, 'mined') * 2 +
        stat(s, 'built') * 5) /
        10,
    ),
  )
export function animals(s) {
  return Object.entries(animalInfo)
    .filter(([id, o]) => o.type === 'cat' || Number(id.slice(-1)) <= s.herd[o.type])
    .map(([id, o]) => ({ ...o, id, animal: true, scale: 1, w: 1, h: 1 }))
}
export function actorList(s) {
  return s.map === 'valley' ? animals(s) : []
}

function bump(s, key, n = 1) {
  s.totals[key] = (s.totals[key] || 0) + n
  if (Object.hasOwn(s.daily, key)) s.daily[key] += n
}
function get(s, id, n = 1) {
  s.bag[id] = count(s, id) + n
  if (n > 0) s.found[id] = (s.found[id] || 0) + n
  if (s.bag[id] <= 0) delete s.bag[id]
}
function seed(s, id, n) {
  s.seeds[id] = (s.seeds[id] || 0) + n
}
function earn(s, n) {
  s.gold += n
  if (n > 0) bump(s, 'earn', n)
  if (n < 0) bump(s, 'spent', -n)
}
function pay(s, project) {
  earn(s, -project.cost)
  for (const [id, n] of Object.entries(project.recipe)) get(s, id, -n)
}
function friend(s, id, n) {
  const old = s.bonds[id] || 0
  s.bonds[id] = Math.min(FRIEND_MAX, old + n)
  if (old < 6 && s.bonds[id] >= 6) {
    seed(s, GUESTS[id].gift, 4)
    return '\u3000收到' + CROPS[GUESTS[id].gift].name + '种子 ×4'
  }
  return ''
}
function spend(s, n) {
  if (s.energy < n) return false
  s.energy -= n
  return true
}
const ok = (text = '', icon = '', fx = 'pop', extra = {}) => ({ ok: true, text, icon, fx, ...extra })
const no = text => ({ ok: false, text, fx: 'no' })
const tired = () => no('体力不够了，吃点东西或回家休息吧')
const show = (panel, arg) => ({ ok: true, panel, arg })
const lack = () => no('材料或金币还不够')
export function go(s, map) {
  const location = map === 'valley' ? doors[s.map].out : doors[map].inside
  s.map = map
  s.player = { x: location[0], y: location[1], dir: map === 'valley' ? 'down' : 'up' }
  return { ok: true, moved: true, fx: 'door' }
}

export function plotHint(p) {
  if (!p?.id) return p?.wet ? '湿润的空田' : '空田'
  const c = CROPS[p.id]
  return ripe(p)
    ? '采收' + c.name
    : c.name + ' · ' + (p.wet ? '已浇水' : '待浇水') + ' · ' + (c.days - p.age) + ' 天'
}
export function plotAction(s, key) {
  const p = s.plots[key]
  if (p && s.tool === 0) return 'manage'
  if (ripe(p)) return 'harvest'
  if (!p) return 'till'
  if (!p.id) return s.tool === 1 && !p.wet ? 'water' : 'plant'
  return 'water'
}

function till(s, key) {
  const p = pos(key)
  if (s.plots[key] || !placeable(s, occupancy(s), Math.floor(p.x), Math.floor(p.y)))
    return no('请在农场的空草地上开垦')
  if (!spend(s, 2)) return tired()
  s.plots[key] = { id: '', age: 0, wet: wetDay(s.day), first: false }
  return ok('已开垦', 'hoe', 'dig')
}
function plant(s, key) {
  const p = s.plots[key]
  if (!p || p.id) return no('先找一格空田')
  if (!s.seeds[s.seed]) return show('seeds')
  if (!spend(s, 1)) return tired()
  seed(s, s.seed, -1)
  Object.assign(p, { id: s.seed, age: 0, first: false })
  if (wetDay(s.day)) p.wet = true
  bump(s, 'planted')
  return ok(CROPS[s.seed].name + ' · 已播种', s.seed, 'plant')
}
export function irrigate(s, point) {
  let n = 0
  for (const [key, p] of Object.entries(s.plots)) {
    const q = pos(key)
    if (!p.wet && Math.abs(point.x - q.x) <= 1 && Math.abs(point.y - q.y) <= 1) {
      p.wet = true
      n++
    }
  }
  return n
}
function water(s, key) {
  const p = s.plots[key]
  if (!p) return no('请对准田地')
  if (p.wet && !s.upgrades.can) return no(plotHint(p))
  if (s.energy < 1) return tired()
  let n = 1
  if (s.upgrades.can) n = irrigate(s, pos(key))
  else p.wet = true
  if (!n) return no(plotHint(p))
  s.energy--
  bump(s, 'watered', n)
  return ok(n > 1 ? '浇水 ×' + n : '已浇水', 'can', 'splash')
}
function harvest(s, key) {
  const p = s.plots[key]
  if (!ripe(p)) return no('还没成熟')
  const id = p.id,
    c = CROPS[id]
  get(s, id)
  bump(s, 'harvested')
  s.harvests[id] = (s.harvests[id] || 0) + 1
  if (id === 'radish') bump(s, 'radishes')
  if (!p.first) bump(s, 'homegrown')
  if (c.regrow) Object.assign(p, { age: c.days - c.regrow, first: false })
  else Object.assign(p, { id: '', age: 0, first: false })
  return ok(c.name + ' +1', id, 'pick')
}

function collect(s, o) {
  const { id, type } = o
  if (o.fixed) return no('林地外围的树木为山谷挡风')
  if (sleeping(s, o)) return no('还要 ' + (s.nodes[id] - s.day) + ' 天')
  if (forestTypes.includes(type)) {
    if (!spend(s, labor(s, 'axe'))) return tired()
    const n = 3 + (hash(Math.floor(o.x), Math.floor(o.y), s.day) > 0.62 ? 1 : 0)
    get(s, 'wood', n)
    s.nodes[id] = s.day + 5
    return ok('木材 +' + n, 'wood', 'chop', { refresh: true })
  }
  if (rocks.includes(type)) {
    if (!spend(s, labor(s, 'pick'))) return tired()
    const ore = type === 'vein',
      gem = type === 'crystal',
      v = ore ? 'ore' : gem ? 'gem' : 'stone'
    const n = gem ? 1 : ore ? 2 : 3
    get(s, v, n)
    s.nodes[id] = s.day + (s.map === 'cave' ? 1 : 3)
    if (ore) bump(s, 'mined', n)
    return ok(ITEMS[v].name + ' +' + n, v, 'stone', { refresh: true })
  }
  const fruit = type === 'appleTree' ? 'apple' : 'berry'
  s.nodes[id] = s.day + 2
  const quantity = s.favors.mo?.done ? 3 : 2
  get(s, fruit, quantity)
  return ok(ITEMS[fruit].name + ' +' + quantity, fruit, 'pick')
}
function pet(s, o) {
  if (s.treated[o.id] === s.day) return ok(o.name + '今天很开心', o.type + '0', 'heart')
  s.treated[o.id] = s.day
  if (o.type === 'cat') {
    bump(s, 'pets')
    const add = Math.min(8, maxEnergy(s) - s.energy)
    s.energy += add
    return ok('橘饼蹭了蹭你' + (add ? ' · 体力 +' + add : ''), 'cat0', 'heart')
  }
  const item = o.type === 'cow' ? 'milk' : 'egg'
  get(s, item)
  bump(s, 'animal')
  return ok(o.name + ' · ' + ITEMS[item].name + ' +1', item, 'heart')
}
function interact(s, id) {
  const o = zones[s.map].ids.get(id) || actorList(s).find(a => a.id === id)
  if (!o) {
    const it = s.installations.find(a => a.id === id)
    if (s.map !== 'valley' || !it) return no('这里没有东西')
    if (it.type === 'hive' && s.day - it.since >= 2) {
      get(s, 'honey')
      it.since = s.day
      return ok('百花蜜 +1', 'hive', 'pick')
    }
    return show('placed', it.id)
  }
  const t = o.type
  if (o.animal) return pet(s, o)
  if (o.npc) {
    let message = ''
    if (s.greet[id] !== s.day) {
      s.greet[id] = s.day
      message = friend(s, id, 1)
    }
    return { ...show('chat', id), text: message }
  }
  if (rocks.includes(t) || forestTypes.includes(t) || t === 'appleTree' || t === 'berryBush')
    return collect(s, o)
  switch (t) {
    case 'glass':
      return s.repairs.glass ? go(s, 'glass') : show('glass')
    case 'bench':
      return show('botany')
    case 'planter': {
      const index = potIndex(o.id),
        pot = s.garden.pots[index]
      if (!pot) return show('blossoms', index)
      if (!blooming(s, pot)) return no('新芽明早开花，花房会自动浇水')
      get(s, pot.id)
      s.garden.pots[index] = null
      return ok(ITEMS[pot.id].name + ' +1', pot.id, 'pick')
    }
    case 'home':
      return go(s, 'cabin')
    case 'mine':
      return go(s, 'cave')
    case 'exit':
      return go(s, 'valley')
    case 'coop':
    case 'barn':
      return show('herd', t === 'coop' ? 'hen' : 'cow')
    case 'bed':
      return show('sleep')
    case 'clock':
      return show('calendar')
    case 'table':
    case 'stove':
      return show('cook')
    case 'chest':
      return show('collection')
    case 'shelf':
    case 'scarecrow':
      return show('help')
    case 'hedgehog':
    case 'mail':
      s.opened = true
      return show('tasks')
    case 'crate':
      return show('sell', 'crate')
    case 'sign':
      return show('map')
    case 'board':
      return show('orders')
    case 'festival':
      return show('festival')
    case 'cart':
      return show('craft')
    case 'smith':
      return show('forge')
    case 'shop':
      return show('buy')
    case 'bell':
    case 'mill':
      return show(t)
    case 'vault': {
      if (s.nodes[id] === s.day + 1) return no('明天再来看看')
      s.nodes[id] = s.day + 1
      const coins = 50 + Math.floor(hash(s.day, 47) * 50)
      get(s, 'gem')
      earn(s, coins)
      return ok('紫水晶 +1 · 金币 +' + coins, 'gem', 'reward')
    }
    case 'hearth':
    case 'well': {
      if (s.nodes[id] > s.day) return no('今天已经休息过了')
      const add = Math.min(maxEnergy(s) - s.energy, t === 'hearth' ? 30 : 15)
      if (!add) return no('体力已满')
      s.energy += add
      s.nodes[id] = s.day + 1
      return ok('体力 +' + add, t, 'heart')
    }
    default:
      return no('这里很安静')
  }
}
export function nextSnack(s) {
  return count(s, s.snack) ? s.snack : SNACKS.find(id => count(s, id)) || 'apple'
}
export function sleep(s) {
  const summary = { ...s.daily, day: s.day, grown: 0, ready: 0 }
  for (const p of Object.values(s.plots)) {
    if (p.id && p.wet && !ripe(p)) {
      p.age++
      summary.grown++
      if (ripe(p)) summary.ready++
    }
    p.wet = false
  }
  s.day++
  s.minute = DAY_START
  summary.flowers = growGarden(s)
  s.energy = maxEnergy(s)
  s.map = 'valley'
  s.player = { ...START }
  s.daily = emptyCounters()
  let auto = 0
  if (wetDay(s.day)) {
    for (const p of Object.values(s.plots)) {
      p.wet = true
      auto++
    }
  } else for (const a of s.installations) if (a.type === 'sprinkler') auto += irrigate(s, a)
  if (auto) bump(s, 'watered', auto)
  summary.auto = auto
  for (const [key, d] of Object.entries(s.nodes)) if (d <= s.day) delete s.nodes[key]
  return { ok: true, moved: true, panel: 'morning', arg: summary, fx: 'door' }
}
export function clockTick(s, seconds) {
  s.minute += seconds * 2 * s.settings.pace
  if (s.minute >= DAY_END) return sleep(s)
}
export function catchFish(s, perfect) {
  const r = hash(s.cast, s.day, 983)
  const late = s.minute >= 18 * 60 || wetDay(s.day)
  const id =
    r < (perfect ? 0.34 : 0.04)
      ? 'goldfish'
      : late && r < 0.82
        ? 'koi'
        : s.player.y > 21 && r < 0.84
          ? 'perch'
          : 'carp'
  get(s, id)
  bump(s, 'fish')
  if (id === 'goldfish') bump(s, id)
  const size =
    { carp: 18, koi: 32, perch: 26, goldfish: 16 }[id] +
    Math.floor(hash(s.cast, 7, s.day) * 18) +
    (perfect ? 8 : 0)
  const record = size > (s.records[id] || 0)
  s.records[id] = Math.max(size, s.records[id] || 0)
  return ok(
    (perfect ? '完美！' : '钓到') + ITEMS[id].name + ' · ' + size + ' cm' + (record ? ' 新纪录' : ''),
    id,
    'reward',
  )
}

function transact(s, c) {
  const { type, id } = c,
    n = c.n ?? 1
  if (!Number.isSafeInteger(n) || n < 1 || n > 999999) return no('数量无效')
  switch (type) {
    case 'manage':
      return s.plots[id] ? show('plot', id) : no('这里还没有开垦')
    case 'clearPlot': {
      const p = s.plots[id]
      if (!p || s.map !== 'valley') return no('找不到这块田地')
      if (!spend(s, 1)) return tired()
      if (p.id) s.plots[id] = { id: '', age: 0, wet: p.wet, first: false }
      else delete s.plots[id]
      return ok(p.id ? '作物已移除，保留了耕地' : '已恢复草地', 'hoe', 'dig')
    }
    case 'till':
      return till(s, id)
    case 'plant':
      return plant(s, id)
    case 'harvest':
      return harvest(s, id)
    case 'water':
      return water(s, id)
    case 'interact':
      return interact(s, id)
    case 'cast':
      if (!spend(s, 3)) return tired()
      s.cast++
      return { ok: true, fish: true, fx: 'splash' }
    case 'eat': {
      if (!ITEMS[id]?.food || !count(s, id)) return no('背包里没有这份食物')
      const add = Math.min(maxEnergy(s) - s.energy, ITEMS[id].food)
      if (add <= 0) return no('体力已满')
      get(s, id, -1)
      s.energy += add
      s.snack = id
      return ok('体力 +' + add, id, 'heart')
    }
    case 'buy': {
      if (!CROPS[id] || s.gold < seedPrice(s, id) * n) return no('金币不够')
      seed(s, id, n)
      earn(s, -seedPrice(s, id) * n)
      if (s.seeds[s.seed] === 0) s.seed = id
      return ok(CROPS[id].name + '种子 +' + n, id, 'cash')
    }
    case 'sell': {
      if (!ITEMS[id] || count(s, id) < n) return no('数量不足')
      const income = n * price(id, s.day)
      earn(s, income)
      get(s, id, -n)
      bump(s, 'sold', n)
      return ok('金币 +' + income, 'coin', 'cash')
    }
    case 'adopt': {
      if (!herdCost[id] || s.herd[id] >= herdMax[id]) return no('已经满员了')
      if (s.gold < herdCost[id]) return no('金币不够')
      earn(s, -herdCost[id])
      s.herd[id]++
      return ok(animalInfo[id + s.herd[id]].name + '入住了', id + '0', 'heart')
    }
    case 'cook': {
      if (!COOK[id] || !canPay(s, COOK[id])) return lack()
      pay(s, { recipe: COOK[id], cost: 0 })
      get(s, id)
      bump(s, 'cooked')
      return ok(ITEMS[id].name + ' +1', id, 'reward')
    }
    case 'build': {
      if (FLOWERS[id]) {
        if (
          !count(s, id) ||
          !Number.isInteger(c.x) ||
          !Number.isInteger(c.y) ||
          !placeable(s, occupancy(s), c.x, c.y, true)
        )
          return no('请在农场选择空地')
        get(s, id, -1)
        s.installations.push({
          type: id,
          id: 'placed-' + s.nextId++,
          x: c.x + 0.5,
          y: c.y + 0.5,
          since: s.day,
        })
        return ok(ITEMS[id].name + '已摆放', id, 'plant')
      }
      const pr = PROJECTS[id]
      if (!pr || !projectReady(s, pr)) return lack()
      if (pr.upgrade) {
        if (s.upgrades[id]) return no('这件工具已升级')
        s.upgrades[id] = true
        if (id === 'bag') s.energy += 30
      } else {
        if (!Number.isInteger(c.x) || !Number.isInteger(c.y) || !placeable(s, occupancy(s), c.x, c.y, true))
          return no('请在农场空地上放置')
        s.installations.push({
          type: id,
          id: 'placed-' + s.nextId++,
          x: c.x + 0.5,
          y: c.y + 0.5,
          since: s.day,
        })
      }
      pay(s, pr)
      bump(s, 'built')
      return ok(pr.name + (pr.upgrade ? '已升级' : '已摆放'), id, 'reward')
    }
    case 'relocate': {
      const a = s.installations.find(a => a.id === id)
      if (
        !a ||
        !Number.isInteger(c.x) ||
        !Number.isInteger(c.y) ||
        !placeable(s, occupancy(s), c.x, c.y, true)
      )
        return no('请在农场空地上放置')
      a.x = c.x + 0.5
      a.y = c.y + 0.5
      return ok('已搬动' + (PROJECTS[a.type] || FLOWERS[a.type]).name, a.type, 'pop')
    }
    case 'potFlower': {
      if (
        s.map !== 'glass' ||
        !s.repairs.glass ||
        !Number.isInteger(c.index) ||
        c.index < 0 ||
        c.index > 8 ||
        !s.garden.known.includes(id) ||
        s.garden.pots[c.index]
      )
        return no('请选择空花盆')
      if (s.gold < plantCost) return no('金币不足')
      earn(s, -plantCost)
      s.garden.pots[c.index] = { id, since: s.day }
      return ok('种下' + FLOWERS[id].name, id, 'plant')
    }
    case 'packFlower': {
      const index = s.installations.findIndex(a => a.id === id && FLOWERS[a.type])
      if (index < 0) return no('这里没有花盆')
      const [o] = s.installations.splice(index, 1)
      // Putting a decoration back in the bag is not another harvest.
      s.bag[o.type] = count(s, o.type) + 1
      return ok('已收回' + ITEMS[o.type].name, o.type, 'plant')
    }
    case 'repair': {
      const f = FIXES[id]
      if (!f || s.repairs[id]) return no('已修好')
      if (id === 'bell' && !s.repairs.mill) return no('请先修好磨坊')
      if (id === 'glass' && !s.repairs.bell) return no('请先修好村里的风铃')
      if (!projectReady(s, f)) return lack()
      pay(s, f)
      s.repairs[id] = s.day
      if (id === 'glass') {
        restoreGarden(s)
        return { ...go(s, 'glass'), panel: 'botany', fx: 'reward', confetti: true }
      }
      if (id === 'bell') s.energy += 20
      return { ok: true, panel: 'story', arg: id, fx: 'reward', confetti: true }
    }
    case 'mill': {
      if (!s.repairs.mill || count(s, 'wheat') < 2) return no('需要两份小麦')
      get(s, 'wheat', -2)
      get(s, 'bread')
      return ok('麦香面包 +1', 'bread', 'reward')
    }
    case 'promise': {
      if (!letters[id] || nextLetter(s, id) !== 'choose' || ![0, 1].includes(c.choice))
        return no('还没有新的心愿')
      s.favors[id] = { choice: c.choice, done: false }
      return ok('已记到手账的「邻里」里', id, 'heart')
    }
    case 'fulfill': {
      if (!letters[id] || nextLetter(s, id) !== 'deliver') return no('还不能交付')
      const { item, need } = letters[id].options[s.favors[id].choice]
      if (count(s, item) < need) return no('材料还不够')
      get(s, item, -need)
      s.favors[id].done = true
      friend(s, id, 2)
      bump(s, 'favors')
      return ok('心愿达成', id, 'reward', { confetti: true })
    }
    case 'gift': {
      if (!GUESTS[id] || !ITEMS[c.item] || !count(s, c.item)) return no('请选择礼物')
      if (s.gifts[id] === s.day) return no('今天送过礼物了')
      s.gifts[id] = s.day
      get(s, c.item, -1)
      const loves = GUESTS[id].loves.includes(c.item)
      const extra = friend(s, id, loves ? 3 : 1)
      return ok(GUESTS[id].name + (loves ? '很喜欢这份礼物！' : '收下了礼物') + extra, id, 'heart')
    }
    case 'order': {
      const req = order(s.day)
      if (s.orderDay === s.day || count(s, req.item) < req.n) return no('还不能交付')
      get(s, req.item, -req.n)
      earn(s, req.coins)
      s.orderDay = s.day
      bump(s, 'orders')
      return ok('委托完成 · 金币 +' + req.coins + friend(s, req.who, 1), 'scroll', 'reward')
    }
    case 'exhibit': {
      const result = judge(s, c.items)
      if (!fairToday(s.day) || s.fair.day === s.day || !result || c.items.length !== 3)
        return no('今天不能再参展了')
      for (const item of c.items) get(s, item, -1)
      s.fair.day = s.day
      s.fair.score = result.score
      const season = seasonOf(s.day)
      s.fair.prizes[season] = Math.max(s.fair.prizes[season], result.score)
      earn(s, result.reward)
      bump(s, 'fairs')
      if (result.score >= 90) bump(s, 'wins')
      return { ok: true, panel: 'ribbon', arg: result, fx: 'reward', confetti: true }
    }
    case 'claim': {
      const t = task(s)
      if (!t || !reached(s, t)) return no('任务还未完成')
      s.quest++
      earn(s, t.coins)
      return ok('任务完成 · 金币 +' + t.coins, 'coin', 'reward', { confetti: true })
    }
    case 'sleep':
      return sleep(s)
    case 'exit':
      return s.map === 'valley' ? no('已经在户外') : go(s, 'valley')
    case 'home':
      s.map = 'valley'
      s.player = { x: 16.5, y: 16.45, dir: 'down' }
      return { ok: true, moved: true, fx: 'door' }
    default:
      return no('没有可执行的操作')
  }
}
export function act(s, command) {
  const ready = reached(s),
    level = starLevel(s)
  const r = transact(s, command)
  if (!ready && reached(s)) r.taskReady = true
  if (starLevel(s) > level) r.level = starLevel(s)
  return r
}
