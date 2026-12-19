import { cell, clamp, hash, seeded, NAMES, GUESTS } from './data.js'
import { fairSite } from './fair.js'

export const TILE = 24
export const START = { x: 20.5, y: 17.65, dir: 'down' }
export const LIMITS = { valley: [60, 44], cabin: [15, 11], cave: [26, 19], glass: [17, 13] }
export const forestTypes = ['oak', 'fir', 'pine', 'lime']
export const rocks = ['rock', 'vein', 'crystal']
export const treeTypes = [...forestTypes, 'appleTree', 'blossom']
export function river(y) {
  return 31.4 + 0.93 * Math.sin((y - 3) * 0.32) + 0.74 * Math.sin(y * 0.61)
}
export function riverWidth(y) {
  return 1.76 + 0.18 * Math.sin(y * 1.64) + 0.43 * Math.cos(y * 0.7)
}
// Signed distance to the creek or pond, in tiles. Terrain and navigation share this shoreline.
export function shore(x, y) {
  const stream = Math.abs(x - river(y)) - riverWidth(y)
  const lake = Math.hypot((x - 31.7) * 0.86, y - 25.2) - 5.45 + 0.16 * Math.sin(x * 3 + y)
  const pond = Math.hypot((x - 48.4) * 0.79, y - 32) - 3.3 + 0.24 * Math.sin(y * 2)
  return Math.min(stream, lake, pond)
}
export const decks = [
  { x: 27, y: 16, w: 6, h: 3 },
  { x: 28, y: 6, w: 8, h: 2 },
  { x: 26, y: 23, w: 4, h: 2, pier: true },
  { x: 27, y: 35, w: 8, h: 2 },
  { x: 47, y: 28, w: 2, h: 4, pier: true, vertical: true },
]
export const isDeck = (x, y) => decks.some(d => x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h)
export const onWater = (x, y) => shore(x, y) < 0 && !isDeck(x, y)
export function inFarm(x, y) {
  return (
    (x >= 11 && x <= 18 && y >= 18 && y <= 31) ||
    (x >= 21 && x <= 25 && y >= 19 && y <= 30) ||
    (x >= 5 && x <= 10 && y >= 24 && y <= 31) ||
    (x >= 13 && x <= 18 && y >= 6 && y <= 9)
  )
}
export const paths = [
  // Each path has its own radius, followed by a polyline of control points.
  [
    0.98, 4, 16.8, 10, 16.7, 14.9, 16.9, 16.5, 16.55, 19, 17.1, 21.8, 17.6, 26.3, 17.45, 30, 17.48, 34, 17.45,
    38.1, 17.46, 42.5, 18, 48.8, 17, 54.8, 17.45,
  ],
  [0.92, 16.5, 14.2, 16.5, 16.55],
  [0.76, 20.1, 38, 20, 30.5, 20.3, 25.5, 20, 22.2, 20.45, 19.25, 20.5, 14.5, 20.9, 12, 20.44, 6.5],
  [0.66, 19.85, 7.1, 25, 6.83, 32, 7, 39.6, 6.95, 45.5, 7.15],
  [0.72, 12.9, 16.2, 12.8, 17],
  [0.68, 8.5, 14.5, 8.3, 16.7],
  [0.69, 11.8, 24.8, 10.86, 23.6, 8.2, 22.76, 7.23, 21.13, 7, 19.4],
  [0.74, 20.45, 22.88, 23.8, 22.97, 26.3, 23.94],
  [0.77, 24.5, 12, 24.65, 14.32, 24.42, 17.7],
  [
    0.8, 20.2, 31.7, 23.7, 32.15, 26.4, 34.7, 28.5, 36.1, 35.6, 35.86, 40.1, 34, 44, 30.3, 47.9, 28.3, 52.1,
    26.71,
  ],
  [1, 37.65, 12.8, 37.5, 17.02, 38.4, 22.7, 38.23, 25.8, 40, 33.87],
  [1.15, 42.46, 15, 42.25, 17.9, 44.2, 23.2, 45.48, 26.05, 47.8, 28.5],
  [0.8, 44.14, 23, 39.3, 22.86, 37.7, 23.77, 36.9, 24.65],
  [0.88, 50.49, 13, 51.06, 17.37, 50.1, 20.42, 51.99, 25, 52.5, 27],
  [0.74, 42.2, 17.39, 41.1, 12.9, 40.3, 7, 43.64, 6.87],
  [0.68, 14.1, 35, 18.4, 36.3, 20.05, 38, 25.1, 39.21],
  [0.6, 14, 10, 10.5, 9, 7, 7, 4, 7.3],
]
export function pathSegments() {
  const lines = []
  for (const [r, ...points] of paths)
    for (let i = 0; i < points.length - 2; i += 2) {
      const [x, y, bx, by] = points.slice(i, i + 4),
        dx = bx - x,
        dy = by - y
      lines.push({
        x,
        y,
        dx,
        dy,
        r,
        len: dx * dx + dy * dy,
        minX: Math.min(x, bx) - r - 1,
        maxX: Math.max(x, bx) + r + 1,
        minY: Math.min(y, by) - r - 1,
        maxY: Math.max(y, by) + r + 1,
      })
    }
  return lines
}
const segments = pathSegments()
export function pathDistance(x, y, lines = segments) {
  let best = 100
  for (const s of lines) {
    if (x < s.minX || x > s.maxX || y < s.minY || y > s.maxY) continue
    const a = x - s.x,
      b = y - s.y,
      t = clamp((a * s.dx + b * s.dy) / s.len, 0, 1)
    const u = a - t * s.dx,
      v = b - t * s.dy
    best = Math.min(best, Math.sqrt(u * u + v * v) - s.r)
  }
  return best
}

export const CAVE_ROOMS = [
  [2, 11, 9, 17],
  [8, 13, 16, 17],
  [16, 11, 23, 17],
  [19, 6, 23, 13],
  [11, 4, 21, 8],
  [3, 2, 8, 12],
  [7, 5, 12, 7],
  [12, 8, 14, 13],
]
export const caveFloor = (x, y) =>
  CAVE_ROOMS.some(([x1, y1, x2, y2]) => x >= x1 && x <= x2 && y >= y1 && y <= y2)
export const doors = {
  glass: { out: [45.5, 7.5], inside: [8.5, 10.5] },
  cabin: { out: [16.5, 16.5], inside: [7.5, 8.5] },
  cave: { out: [20.5, 7.5], inside: [5.5, 16.5] },
}

export function region(map, x, y) {
  if (map === 'glass') return '琉璃花房'
  if (map === 'cabin') return '我的小屋'
  if (map === 'cave') return '北山矿洞'
  if (y < 8.5) return '北山'
  if (x < 12 && y >= 17.5 && y < 23.8) return '西牧场'
  if (x > 25 && x < 37 && y > 20 && y < 32) return '月牙湾'
  if (x >= 33.6 && y < 28.5) return '风铃镇'
  if (y > 31 || (x >= 37 && y > 28.5)) return '蜜果林'
  return '栗风农场'
}
export const places = [
  ['home', '我的小屋', 'home'],
  ['field', '菜园', 'radish'],
  ['crate', '出货箱', 'crate'],
  ['coop', '鸡舍', 'hen0'],
  ['barn', '西牧场', 'cow0'],
  ['dock', '月牙湾', 'rod'],
  ['shop', '杂货铺', 'shop'],
  ['mine', '北山矿洞', 'mine'],
  ['smith', '工坊', 'smith'],
  ['mill', '磨坊', 'mill'],
  ['bell', '村口风铃', 'bell'],
  ['orchard', '蜜果林', 'appleTree'],
  ['festival', '灯船集会', 'festival'],
  ['board', '布告栏', 'board'],
  ['glass', '琉璃花房', 'glass'],
]
export const markers = { field: [19.5, 19.5], dock: [28.5, 24.5], orchard: [20.5, 35.5] }

function makeZone(map) {
  const [w, h] = LIMITS[map]
  const zone = { map, w, h, objects: [], ids: new Map(), fences: [], walk: new Uint8Array(w * h), decor: [] }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const pass =
        map === 'valley'
          ? x > 1 && y > 1 && x < w - 2 && y < h - 2 && !onWater(x + 0.5, y + 0.5)
          : map !== 'cave'
            ? x >= 1 && x < w - 1 && y >= 3 && y < h - 1
            : caveFloor(x, y)
      zone.walk[x + y * w] = Number(pass)
    }
  const used = new Set()
  const put = (type, x, y, opt = {}) => {
    const id = opt.id || type + '-' + x + '-' + y
    const o = { id, type, x: x + 0.5, y: y + 0.5, w: 1, h: 1, solid: true, scale: 1, ...opt }
    if (o.w % 2 === 0) o.x += 0.5
    zone.objects.push(o)
    zone.ids.set(id, o)
    const start = Math.floor(o.x - o.w / 2)
    for (let i = start; i < start + o.w; i++) for (let j = y - o.h + 1; j <= y; j++) used.add(cell(i, j))
    return o
  }
  const prop = (type, x, y, extra = {}) => put(type, x, y, { id: type, ...extra })
  const decor = (sprite, x, y, scale = 1, flip = false) => zone.decor.push({ sprite, x, y, scale, flip })
  const fence = (x1, y1, x2, y2) => {
    zone.fences.push([x1 + 0.5, y1 + 0.62, x2 + 0.5, y2 + 0.62])
    for (let y = y1; y <= y2; y++)
      for (let x = x1; x <= x2; x++) {
        zone.walk[y * w + x] = 0
        used.add(cell(x, y))
      }
  }
  if (map === 'valley') {
    // The farmyard
    prop('home', 16, 15, { w: 5, h: 4, building: true })
    prop('crate', 13, 15, { scale: 1.04 })
    prop('mail', 19, 15, { scale: 1.06 })
    prop('coop', 24, 13, { w: 3, h: 2, building: true })
    prop('well', 22, 14, { scale: 0.9 })
    prop('scarecrow', 11, 18, { scale: 1.05 })
    prop('sign', 28, 15, { scale: 0.96 })
    prop('barn', 6, 14, { w: 5, h: 4, building: true })
    prop('mine', 20, 6, { w: 5, h: 3, building: true })
    prop('cart', 11, 13, { scale: 0.95 })
    prop('hedgehog', 18, 16, { solid: false, scale: 0.75 })
    put('hay', 26, 13, { scale: 0.9 })
    put('barrel', 12, 15)
    put('pot', 15, 15, { solid: false, scale: 0.82, dy: -2 })
    put('pot', 17, 15, { solid: false, scale: 0.82, dy: -2 })
    put('lamp', 21, 12, { scale: 0.93 })
    put('lamp', 26, 22, { dx: -4, solid: false })
    put('lamp', 27, 16, { scale: 0.94 })
    put('lamp', 33, 16)
    fence(3, 18, 6, 18)
    fence(8, 18, 9, 18)
    fence(3, 18, 3, 22)
    fence(9, 18, 9, 22)
    fence(3, 22, 9, 22)
    put('hay', 4, 19, { scale: 0.85 })
    fence(9, 15, 11, 15)
    fence(21, 10, 27, 10)
    fence(27, 12, 27, 15)
    fence(21, 16, 23, 16)
    fence(25, 16, 26, 16)
    fence(10, 19, 10, 22)
    fence(10, 22, 14, 22)
    fence(16, 22, 18, 22)
    fence(22, 18, 23, 18)
    fence(25, 18, 26, 18)
    fence(26, 18, 26, 21)
    fence(12, 26, 12, 30)
    fence(13, 31, 17, 31)
    fence(21, 31, 23, 31)
    fence(4, 26, 4, 30)
    fence(6, 10, 9, 10)
    fence(12, 10, 17, 10)
    // The village
    prop('shop', 37, 13, { w: 5, h: 3, building: true })
    prop('smith', 50, 13, { w: 5, h: 3, building: true })
    prop('bell', 42, 15, { w: 3, h: 1, building: true })
    prop('festival', Math.floor(fairSite.x), Math.floor(fairSite.y), fairSite)
    prop('mill', 38, 24, { w: 5, h: 4, building: true })
    prop('board', 47, 16, { w: 2 })
    put('barrel', 34, 13)
    put('barrel', 53, 13)
    put('cart', 40, 14)
    put('pot', 44, 15)
    put('pot', 41, 15)
    put('lamp', 41, 18)
    put('lamp', 49, 15)
    put('lamp', 39, 8)
    put('lamp', 35, 34)
    put('lamp', 47, 27)
    put('lamp', 28, 8)
    put('well', 48, 21)
    put('hay', 42, 26)
    put('lamp', 41, 24)
    fence(44, 11, 47, 11)
    fence(53, 18, 56, 18)
    fence(42, 21, 47, 21)
    fence(51, 22, 55, 22)
    fence(55, 22, 55, 27)
    fence(35, 10, 36, 10)
    fence(37, 27, 41, 27)
    for (const [id, x, y] of [
      ['lina', 39, 16],
      ['hai', 35, 19],
      ['su', 51, 15],
      ['mo', 43, 19],
    ]) {
      prop(id, x, y, { npc: true, solid: false })
    }
    // Independent fruit trees and renewable resource nodes.
    const trees = [
      ['blossom', 10, 14, 1.13],
      ['appleTree', 9, 12],
      ['oak', 12, 11, 0.92],
      ['fir', 13, 11, 0.94],
      ['lime', 17, 11, 1.15],
      ['pine', 19, 10, 0.92],
      ['blossom', 23, 10, 0.98],
      ['pine', 26, 11, 1.04],
      ['oak', 28, 13, 1.01],
      ['fir', 28, 10],
      ['lime', 4, 17, 0.87],
      ['appleTree', 10, 17, 0.86],
      ['blossom', 9, 24, 1.11],
      ['pine', 7, 25],
      ['oak', 12, 26, 0.9],
      ['appleTree', 24, 26, 0.99],
      ['lime', 29, 30, 0.92],
      ['blossom', 34, 14, 0.91],
      ['pine', 34, 11, 0.9],
      ['oak', 35, 9],
      ['appleTree', 39, 10],
      ['blossom', 43, 11],
      ['pine', 47, 12],
      ['lime', 54, 14],
      ['blossom', 53, 21, 0.85],
      ['appleTree', 46, 25],
      ['blossom', 43, 30],
      ['oak', 54, 30],
      ['berryBush', 10, 16],
      ['berryBush', 21, 11],
      ['berryBush', 25, 25],
      ['berryBush', 8, 24],
      ['berryBush', 27, 20, 0.86],
      ['berryBush', 15, 9],
      ['berryBush', 36, 15],
      ['berryBush', 46, 22],
      ['rock', 11, 24],
      ['rock', 17, 26],
      ['rock', 22, 27],
      ['rock', 11, 11],
      ['rock', 24, 8],
      ['rock', 17, 8],
      ['rock', 25, 9, 0.8],
      ['rock', 26, 29],
      ['rock', 15, 27],
      ['rock', 24, 31],
    ]
    for (const [type, x, y, scale = 1] of trees) put(type, x, y, { scale })
    for (let i = 0; i < 7; i++)
      for (let j = 0; j < 2; j++)
        put(i % 3 === 2 ? 'blossom' : 'appleTree', 6 + i * 3, 33 + j * 6, { scale: 0.88 })
    // Clusters framing the paths. Avoid blocking any doorway, bridge or pen.
    const rand = seeded(271824)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const boundary = x < 2 || y < 2 || x >= w - 2 || y >= h - 2
        const forest =
          (y < 9 && x < 19) ||
          (x < 5 && y >= 24) ||
          (x < 10 && y < 12) ||
          (x > 52 && y < 12) ||
          (x > 54 && y > 26) ||
          y > 38 ||
          (x >= 31 && y >= 30) ||
          (y < 12 && x > 21)
        if (!boundary && (!forest || rand() > 0.19)) continue
        if ((x === 27 || x === 34) && y >= 8 && y <= 13) continue
        if (
          used.has(cell(x, y)) ||
          shore(x + 0.5, y + 0.5) < 0.32 ||
          pathDistance(x + 0.5, y + 0.5) < 0.33 ||
          inFarm(x, y)
        )
          continue
        const type =
          boundary || rand() > 0.17
            ? forestTypes[Math.floor(rand() * 4)]
            : rand() > 0.5
              ? 'rock'
              : 'berryBush'
        const scale = 0.69 + rand() * 0.49
        // Keep a one-tile opening between the southwest orchard and the forest edge.
        if (x >= 43 && x <= 47 && y >= 3 && y <= 10) continue
        if (!boundary && y >= 38 && x < 27) continue
        put(type, x, y, { scale, fixed: boundary, dy: boundary && y >= h - 2 ? 48 : 0 })
      }
    for (const [x, y, sc = 1] of [
      [10.6, 15.75, 0.85],
      [13.1, 14.6, 0.71],
      [21.9, 15.74, 0.65],
      [8.3, 18.4, 0.8],
      [23, 11.8, 0.86],
      [26.8, 16, 0.63],
      [27, 21.8, 0.67],
      [9.7, 22.7, 0.9],
      [38.7, 14.15, 0.9],
      [11.7, 23.2, 0.68],
      [44.8, 15.8],
      [33, 15],
      [7, 8],
      [37, 10],
      [25.6, 24.9],
      [26, 15.15, 0.6],
    ])
      decor('daisies', x, y, sc)
    for (const [x, y, s] of [
      [10.8, 12.5, 1.3],
      [12.4, 13.6, 1.3],
      [9.7, 15.4, 1],
      [26.6, 11.3, 1],
      [28.1, 14.5, 1],
      [25, 10.4, 1],
      [18.5, 10.2, 1.3],
      [8.9, 22.9, 1],
      [13.4, 26, 1.45],
      [22, 26, 1],
      [35, 9, 1.3],
    ])
      decor('bush', x, y, s)
    prop('glass', 45, 6, { w: 5, h: 4, building: true })
  } else if (map === 'glass') {
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 3; i++) put('planter', 5 + i * 3, 4 + j * 2, { id: 'bed-' + (3 * j + i) })
    prop('bench', 2, 4, { w: 2, scale: 0.92 })
    prop('exit', 8, 11, { solid: false })
    for (const [x, y, scale] of [
      [1, 6, 0.9],
      [2, 10, 1.05],
      [14, 5, 1.3],
      [15, 10, 0.9],
      [12, 10, 0.82],
    ]) {
      put('fernPot', x, y, { scale })
    }
    put('lamp', 4, 10)
    put('lamp', 10, 10)
  } else if (map === 'cabin') {
    prop('bed', 11, 5, { w: 2, h: 2 })
    prop('hearth', 7, 3, { w: 3 })
    prop('stove', 2, 4, { w: 3, h: 2 })
    prop('shelf', 9, 3, { w: 2 })
    prop('table', 4, 7, { w: 2 })
    prop('chest', 12, 8)
    prop('clock', 1, 7)
    prop('exit', 7, 9, { solid: false })
    put('plant', 13, 6)
    put('plant', 1, 9)
    decor('window', 5.05, 2.77)
    decor('window', 12.23, 2.77)
  } else {
    prop('exit', 5, 17, { solid: false })
    put('lamp', 3, 16)
    put('lamp', 9, 13)
    put('lamp', 18, 15)
    put('lamp', 21, 9)
    put('lamp', 9, 5)
    prop('vault', 5, 3, { sprite: 'chest' })
    for (const [x, y, type = 'rock'] of [
      [3, 13],
      [7, 15, 'vein'],
      [5, 11, 'vein'],
      [6, 12],
      [8, 12],
      [11, 15, 'vein'],
      [13, 14],
      [16, 16],
      [17, 13, 'vein'],
      [21, 15],
      [21, 12, 'crystal'],
      [22, 10],
      [20, 7, 'vein'],
      [18, 6],
      [17, 7, 'vein'],
      [14, 6, 'crystal'],
      [12, 10],
      [8, 7, 'vein'],
      [6, 7],
      [5, 9, 'vein'],
      [4, 6, 'crystal'],
      [7, 4],
      [11, 7],
      [13, 11, 'vein'],
    ])
      put(type, x, y, { id: 'cave-' + x + '-' + y, scale: 0.86 + hash(x, y) * 0.32 })
  }
  return zone
}

export const zones = Object.fromEntries(Object.keys(LIMITS).map(map => [map, makeZone(map)]))
export const sleeping = (s, o) => (s.nodes[o.id] || 0) > s.day
export function removed(s, o) {
  return sleeping(s, o) && (forestTypes.includes(o.type) || rocks.includes(o.type))
}
export function occupancy(s) {
  const z = zones[s.map]
  const mask = z.walk.slice()
  for (const o of z.objects) {
    if (!o.solid || removed(s, o)) continue
    const x = Math.floor(o.x - o.w / 2),
      y = Math.floor(o.y)
    for (let i = x; i < x + o.w; i++)
      for (let j = y - o.h + 1; j <= y; j++) if (i >= 0 && i < z.w && j >= 0) mask[i + j * z.w] = 0
  }
  return { mask, w: z.w, h: z.h }
}
export function walkable(grid, x, y) {
  return (
    x >= 0 && x < grid.w && y >= 0 && y < grid.h && grid.mask[Math.floor(x) + Math.floor(y) * grid.w] === 1
  )
}
export function placeable(s, grid, x, y, building = false) {
  return (
    s.map === 'valley' &&
    (inFarm(x, y) || (building && x > 5 && x < 27 && y > 9 && y < 32)) &&
    walkable(grid, x + 0.5, y + 0.5) &&
    !isDeck(x, y) &&
    !s.installations.some(a => cell(a.x, a.y) === cell(x, y)) &&
    !zones.valley.objects.some(o => Math.floor(o.x) === x && Math.floor(o.y) === y) &&
    (!building || !s.plots[cell(x, y)])
  )
}
export function label(o) {
  return GUESTS[o.type]?.name || NAMES[o.type] || o.type
}
export function spot(o) {
  return { x: o.x, y: o.y + (o.building ? 1 : 0) }
}
