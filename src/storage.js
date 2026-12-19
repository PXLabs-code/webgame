import {
  ITEMS,
  CROPS,
  PROJECTS,
  NPC_IDS,
  FISH,
  DAY_START,
  DAY_END,
  TASKS,
  TOOLS,
  SNACKS,
  cell,
  OUTFITS,
  nameOK,
} from './data.js'
import { SCHEMA, fresh, animalInfo, maxEnergy } from './model.js'
import { zones, occupancy, placeable, START, inFarm } from './world.js'
import { clear } from './navigation.js'
import { FLOWER_IDS, BASE_FLOWERS } from './flowers.js'

export const KEY = 'chestnut-brook.save.v1'
export const BACKUP = KEY + '.backup'
export const SIZE_LIMIT = 1024 * 1024
const fail = () => {
  throw new Error('这份存档不完整，或来自不同的游戏版本')
}
function check(ok) {
  if (!ok) fail()
}
const record = v =>
  v && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype
const number = (n, min = 0, max = 1e12) => Number.isFinite(n) && n >= min && n <= max
const integer = (n, min = 0, max = 1e12) => number(n, min, max) && Number.isSafeInteger(n)
function dict(input, allowed, max) {
  check(record(input))
  const out = {}
  for (const [k, v] of Object.entries(input)) {
    check(allowed.includes(k) && integer(v, 0, max))
    out[k] = v
  }
  return out
}
function coordinates(p) {
  return record(p) && number(p.x, 0, 60) && number(p.y, 0, 44)
}
const counts = [
  'harvested',
  'sold',
  'earn',
  'spent',
  'planted',
  'watered',
  'fish',
  'mined',
  'animal',
  'orders',
  'homegrown',
  'radishes',
  'pets',
  'goldfish',
  'built',
  'cooked',
  'fairs',
  'wins',
  'favors',
]
const nodeIds = Object.values(zones).flatMap(z => [...z.ids.keys()])
// Earlier single-file builds had a tighter orchard and a tree at the pasture gate.
// A moved resource must not make the whole farm unreadable.
function readNodes(input, day) {
  check(record(input))
  const moved = {
    'lime-7-17': 'lime-4-17',
    'lime-6-17': 'lime-4-17',
    'pine-33-12': 'pine-34-11',
    'rock-25-11': 'rock-25-9',
    'rock-27-27': 'rock-26-29',
  }
  const nodes = {}
  for (const [id, expiry] of Object.entries(input)) {
    check(integer(expiry, 0, day + 5))
    const k = (Object.hasOwn(moved, id) ? moved[id] : id).replace(/^(appleTree-\d+)-38$/, '$1-39')
    if (nodeIds.includes(k)) nodes[k] = expiry
    else check(/^(?:oak|pine|lime|fir|rock|berryBush|appleTree)-\d{1,2}-\d{1,2}$/.test(id))
  }
  return nodes
}

// Reconstruct a new save from the known schema. Never insert imported strings as markup.
export function decode(text) {
  if (typeof text !== 'string' || !text.length || text.length > SIZE_LIMIT) fail()
  let a
  try {
    a = JSON.parse(text)
  } catch {
    fail()
  }
  check(record(a) && a.version === SCHEMA)
  const s = fresh()
  if (a.identity !== undefined) {
    const p = a.identity
    check(
      record(p) &&
        nameOK(p.name) &&
        nameOK(p.farm) &&
        typeof p.outfit === 'string' &&
        Object.hasOwn(OUTFITS, p.outfit),
    )
    s.identity = { name: p.name, farm: p.farm, outfit: p.outfit }
  }
  check(integer(a.day, 1, 10000000) && number(a.minute, DAY_START, DAY_END))
  check(integer(a.gold) && integer(a.energy, 0, 150) && integer(a.cast))
  check(
    integer(a.tool, 0, TOOLS.length - 1) &&
      Object.hasOwn(CROPS, a.seed) &&
      typeof a.seed === 'string' &&
      SNACKS.includes(a.snack),
  )
  check(integer(a.quest, 0, TASKS.length) && integer(a.orderDay, 0, a.day) && integer(a.nextId, 1))
  check(typeof a.opened === 'boolean' && Object.hasOwn(zones, a.map) && typeof a.map === 'string')
  for (const k of [
    'day',
    'minute',
    'gold',
    'energy',
    'cast',
    'tool',
    'seed',
    'snack',
    'quest',
    'orderDay',
    'nextId',
    'opened',
  ])
    s[k] = a[k]
  s.bag = dict(a.bag, Object.keys(ITEMS))
  s.found = dict(a.found, Object.keys(ITEMS))
  s.seeds = dict(a.seeds, Object.keys(CROPS))
  s.harvests = dict(a.harvests, Object.keys(CROPS))
  s.bonds = dict(a.bonds, NPC_IDS, 10)
  s.greet = dict(a.greet, NPC_IDS, a.day)
  s.gifts = dict(a.gifts, NPC_IDS, a.day)
  s.records = dict(a.records, FISH, 1000)
  if (a.favors !== undefined) {
    check(record(a.favors))
    for (const [k, v] of Object.entries(a.favors)) {
      check(NPC_IDS.includes(k) && record(v) && [0, 1].includes(v.choice) && typeof v.done === 'boolean')
      s.favors[k] = { choice: v.choice, done: v.done }
    }
  }
  if (a.fair !== undefined) {
    check(record(a.fair) && integer(a.fair.day, 0, s.day) && integer(a.fair.score, 0, 100))
    check(
      Array.isArray(a.fair.prizes) &&
        a.fair.prizes.length === 4 &&
        a.fair.prizes.every(score => integer(score, 0, 100)),
    )
    s.fair = { day: a.fair.day, score: a.fair.score, prizes: a.fair.prizes }
  }
  s.repairs = dict(a.repairs, ['mill', 'bell', 'glass'], a.day)
  if (a.garden !== undefined) {
    check(record(a.garden))
    const { known, pots } = a.garden
    check(
      Array.isArray(known) &&
        new Set(known).size === known.length &&
        known.every(k => FLOWER_IDS.includes(k)) &&
        BASE_FLOWERS.every(k => known.includes(k)),
    )
    check(Array.isArray(pots) && pots.length === 9)
    s.garden = {
      known,
      pots: pots.map(p => {
        if (p === null) return null
        check(record(p) && known.includes(p.id) && integer(p.since, 0, s.day))
        return { id: p.id, since: p.since }
      }),
    }
  }
  if (a.map === 'glass') check(!!s.repairs.glass)
  s.treated = dict(a.treated, Object.keys(animalInfo), a.day)
  s.nodes = readNodes(a.nodes, a.day)
  s.totals = dict(a.totals, counts)
  Object.assign(s.daily, dict(a.daily, Object.keys(s.daily)))
  check(record(a.herd) && integer(a.herd.hen, 2, 3) && integer(a.herd.cow, 1, 2))
  s.herd = { hen: a.herd.hen, cow: a.herd.cow }
  check(record(a.upgrades))
  for (const id of Object.keys(a.upgrades)) {
    check(PROJECTS[id]?.upgrade === true && a.upgrades[id] === true)
    s.upgrades[id] = true
  }
  check(s.energy <= maxEnergy(s))
  const opt = a.settings
  check(record(opt) && [0.5, 1, 2].includes(opt.pace) && [0.85, 1, 1.15, 1.3].includes(opt.zoom))
  for (const k of ['sound', 'motion', 'guide']) check(typeof opt[k] === 'boolean')
  for (const k of Object.keys(s.settings)) s.settings[k] = opt[k]
  check(record(a.plots) && Object.keys(a.plots).length <= 600)
  s.plots = {}
  const grid = occupancy(s)
  for (const [k, p] of Object.entries(a.plots)) {
    check(/^\d{1,2},\d{1,2}$/.test(k) && record(p))
    const [x, y] = k.split(',').map(Number)
    check(k === cell(x, y) && inFarm(x, y))
    check(typeof p.id === 'string' && (p.id === '' || Object.hasOwn(CROPS, p.id)))
    check(integer(p.age, 0, CROPS[p.id]?.days || 0) && typeof p.wet === 'boolean')
    s.plots[k] = { id: p.id, age: p.age, wet: p.wet, first: !!p.first }
  }
  check(Array.isArray(a.installations) && a.installations.length <= 600)
  for (const p of a.installations) {
    check(
      coordinates(p) &&
        typeof p.type === 'string' &&
        (FLOWER_IDS.includes(p.type) || (Object.hasOwn(PROJECTS, p.type) && !PROJECTS[p.type].upgrade)),
    )
    check(p.x % 1 === 0.5 && p.y % 1 === 0.5 && integer(p.since, 1, s.day))
    check(
      typeof p.id === 'string' &&
        /^placed-[1-9]\d{0,11}$/.test(p.id) &&
        Number(p.id.slice(7)) < s.nextId &&
        !s.installations.some(q => q.id === p.id),
    )
    check(placeable(s, grid, Math.floor(p.x), Math.floor(p.y), true))
    s.installations.push({ id: p.id, type: p.type, x: p.x, y: p.y, since: p.since })
  }
  const p = a.player
  check(coordinates(p) && ['left', 'right', 'down', 'up'].includes(p.dir))
  s.map = a.map
  if (clear(occupancy(s), p.x, p.y)) s.player = { x: p.x, y: p.y, dir: p.dir }
  else {
    s.map = 'valley'
    s.player = { ...START }
  }
  return s
}

export function loadState(storage) {
  let damaged = false
  for (const key of [KEY, BACKUP]) {
    try {
      const text = (storage ?? localStorage).getItem(key)
      if (!text) continue
      return { state: decode(text), recovered: damaged }
    } catch {
      damaged = true
    }
  }
  const state = fresh()
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)
    state.settings.motion = false
  return { state, damaged }
}
export function saveState(s, storage) {
  try {
    const db = storage ?? localStorage
    const text = JSON.stringify(s)
    const existing = db.getItem(KEY)
    if (text === existing) return true
    if (existing) {
      let valid = false
      try {
        decode(existing)
        valid = true
      } catch {
        /* Keep the last known-good backup. */
      }
      if (valid) db.setItem(BACKUP, existing)
    }
    db.setItem(KEY, text)
    return true
  } catch {
    return false
  }
}
export function downloadSave(s) {
  const link = document.createElement('a')
  const url = URL.createObjectURL(new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' }))
  link.href = url
  link.download = '栗风农场-第' + s.day + '天.json'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
