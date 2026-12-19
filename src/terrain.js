import { mineGround } from './cavern.js'
import { seeded, clamp } from './data.js'
import { TILE as T, zones, shore, pathDistance, pathSegments, isDeck, decks, inFarm } from './world.js'
import { canvas, box, line, oval, frame, rgb } from './pixel.js'
import { conservatory } from './glasshouse.js'

const palettes = [
  ['#4d9e50', '#70ba50', '#83c84f', '#98d450', '#a4da55', '#afdc5e', '#bce66c', '#d6ed83'],
  ['#3a9156', '#50a959', '#65bd5b', '#7dc857', '#90d65f', '#9cdb63', '#b0e573', '#caec83'],
  ['#977337', '#b58c42', '#c7a54b', '#d7b557', '#e6c263', '#edca69', '#f5db7d', '#fae298'],
  ['#729bc3', '#9fbad8', '#b8d4ea', '#cce4f1', '#daecf7', '#e3f1fa', '#eff8fe', '#ffffff'],
]
const roads = [
  ['#b97845', '#d99955', '#e8ae60', '#f0bd70', '#f6c878', '#fbd081', '#ffda90', '#ffe2a4'],
  ['#ac7749', '#c98e53', '#dbab62', '#e9b970', '#efbf78', '#f5cb83', '#f7d390', '#ffdfa2'],
  ['#aa693d', '#c37c49', '#d99054', '#e89d5c', '#efa865', '#f7b772', '#ffc882', '#ffce88'],
  ['#9d8d80', '#baaa98', '#cbb8a6', '#dccbb5', '#e4d3bc', '#e8d8c3', '#f1e0cf', '#fff6e9'],
]
const water = [
  '#254f66',
  '#317785',
  '#42999c',
  '#52b59b',
  '#66cfad',
  '#60d6c7',
  '#47c6cb',
  '#36b6ca',
  '#2da7c8',
  '#2b96bd',
  '#318eb8',
]
const noise = new Float32Array(256 * 256)
const roll = seeded(42356)
for (let n = 0; n < noise.length; n++) noise[n] = roll() - 0.5
function cloud(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y)
  let a = x - i,
    b = y - j
  a = a * a * (3 - 2 * a)
  b = b * b * (3 - 2 * b)
  const p = (j & 255) << 8,
    q = ((j + 1) & 255) << 8,
    k = i & 255,
    l = (i + 1) & 255
  return (
    (noise[p + k] * (1 - a) + noise[p + l] * a) * (1 - b) + (noise[q + k] * (1 - a) + noise[q + l] * a) * b
  )
}
function jitter(x, y, k = 0) {
  return noise[((y * 11 + k * 151) & 255) * 256 + ((x * 7 + k * 107) & 255)]
}

function carpet(g, season) {
  const grass = palettes[season].map(rgb),
    sand = roads[season].map(rgb),
    blue = water.map(rgb)
  const { width: w, height: h } = g.canvas
  const img = g.createImageData(w, h)
  const d = img.data
  const lines = pathSegments()
  const tiles = Array.from({ length: h / T }, (_, j) =>
    Array.from({ length: w / T }, (_, i) =>
      lines.filter(s => s.minX < i + 1 && s.maxX >= i && s.minY < j + 1 && s.maxY >= j),
    ),
  )
  const waterline = new Float32Array(w * h)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const y = j / T,
        x = i / T,
        k = j * w + i
      let bank = 100
      if ((x > 23 && x < 40) || (x > 42 && x < 55 && y > 26 && y < 38))
        bank = shore(x, y) + 0.16 * cloud(i / 7, j / 7) + 0.06 * jitter(i >> 1, j >> 1)
      waterline[k] = bank
      const a = cloud(i / 74, j / 56),
        b = cloud(i / 22, j / 16),
        c = cloud(i / 8, j / 6),
        dots = jitter(i, j)
      let col
      if (bank < -0.02) {
        const depth = -bank
        // An exposed layer of earth along the far bank and a pale foam line.
        const far = waterline[k - 5 * w] > -0.02
        if (far && k > w * 5 && depth < 0.24 && waterline[k - w * 2] < 0.1) {
          col = sand[depth > 0.13 ? 0 : 1 + Number(b > 0.23)]
          if (waterline[k - w * 4] < -0.015) col = blue[1]
        } else if (depth < 0.055) col = blue[4]
        else {
          const channel = depth * 2.7 + a * 1.02 + cloud(i / 30, j / 4) * 0.59 + cloud(i / 10, j / 2) * 0.24
          let shade = clamp(Math.floor(4.6 + channel), 4, 10)
          if (far || waterline[k - 7 * w] > -0.02) shade = 3
          if (depth < 0.36 && dots > 0.46) shade = 5
          col = blue[shade]
        }
      } else {
        const near = tiles[(j / T) | 0][(i / T) | 0]
        const path = near.length
          ? pathDistance(x, y, near) + b * 0.31 + c * 0.23 + jitter(i >> 1, j >> 1, 3) * 0.08 + dots * 0.04
          : 100
        if (path < 0) {
          let shade = Math.floor(4.6 + a * 1.6 + b * 1.25 + c * 0.86 + dots * 0.26)
          if (path > -0.23) shade -= 1
          if (path > -0.09) shade -= 1
          if (path > -0.04) shade -= 1
          col = sand[clamp(shade, 1, 6)]
        } else {
          const wild = Number(x < 9 || y < 10 || x > 51 || y > 31) * 0.68
          const light = 4.44 + a * 2.38 + b * 1.86 + c * 0.86 + dots * 0.28 - wild
          let shade = Math.floor(light)
          if (path < 0.09) shade += 1
          if (bank < 0.33) shade -= 2
          if (bank < 0.12) shade = 1
          if (bank < 0.03) shade = 0
          col = grass[clamp(shade, 0, 6)]
        }
      }
      d[k * 4] = col[0]
      d[k * 4 + 1] = col[1]
      d[k * 4 + 2] = col[2]
      d[k * 4 + 3] = 255
    }
  g.putImageData(img, 0, 0)
  return waterline
}

function grassTuft(g, x, y, p, rand, big = false) {
  const h = big ? 5 : 2 + Math.floor(rand() * 2),
    tone = rand() > 0.5
  const base = p[tone ? 1 : 2],
    glint = p[tone ? 5 : 6]
  box(g, x - 2, y, 5, 1, base)
  for (let i = -1; i <= 1; i++) {
    const v = h - (i !== 0 ? 1 : 0) - (rand() > 0.72 ? 1 : 0)
    line(g, x + i, y, x + i * 2, y - v, base)
    box(g, x + i * 2, y - v, 1, 1, glint)
    if (big && i !== 0) box(g, x + i * 3, y - v + 1, 1, 2, p[3])
  }
}
function flower(g, x, y, p, r, type) {
  const [deep, light] = [
    ['#c97b19', '#fff2ae'],
    ['#dc6272', '#ff98af'],
    ['#8865bc', '#c499ff'],
    ['#db9c2e', '#fffefa'],
  ][type]
  const h = Math.round(2 + r() * 3)
  box(g, x - 1, y, 3, 1, p[1])
  box(g, x, y - h + 1, 1, h, p[0])
  box(g, x - 2, y - 2, 2, 1, p[1])
  box(g, x + 1, y - 3, 2, 1, p[1])
  box(g, x - 1, y - h, 3, 2, deep)
  box(g, x, y - h - 1, 1, 3, light)
  box(g, x - 1, y - h, 3, 1, light)
  box(g, x, y - h, 1, 1, type === 3 ? '#ffbf36' : '#fff6a4')
}
function pebble(g, x, y, r, palette) {
  const w = Math.ceil(r() * 3),
    h = w === 3 ? 2 : 1
  box(g, x, y, w, h, palette[2])
  box(g, x + 1, y, w - 1, 1, palette[1])
  box(g, x, y + h, w, 1, palette[6])
}
function stepStone(g, x, y, r) {
  const w = 5 + Math.round(r() * 5),
    h = 2 + Math.round(r())
  oval(g, x, y + 1, w, h, '#bd8350')
  oval(g, x, y, w, h, '#e6c494')
  box(g, x - w + 2, y - h, Math.max(1, w * 2 - 4), 1, '#fff1bd')
  box(g, x - w, y - 1, 2, 1, '#fff1bd')
  box(g, x + 1, y + h - 1, w - 3, 1, '#d5ae7e')
  box(g, x + 2, y + h - 2, 2, 1, '#deb688')
}
function lily(g, x, y, r) {
  const w = 3 + Math.floor(r() * 3)
  oval(g, x, y + 1, w, 2, '#238b83')
  oval(g, x, y, w, 2, '#73bc45')
  box(g, x - w + 1, y - 1, w + 1, 1, '#afe267')
  box(g, x + 1, y + 1, 3, 1, '#459e62')
  box(g, x + w - 2, y, 3, 1, '#38ada2')
  if (r() > 0.59) {
    box(g, x - 2, y - 3, 5, 3, '#f081a2')
    box(g, x - 1, y - 4, 3, 3, '#fff1e4')
    box(g, x - 2, y - 3, 1, 2, '#ffbad0')
    box(g, x + 2, y - 3, 1, 2, '#ffbad0')
    box(g, x, y - 2, 1, 1, '#ffd558')
  }
}
function reeds(g, x, y, r) {
  oval(g, x, y, 5, 1, '#48855a')
  for (let i = 0; i < 9; i++) {
    const dx = Math.round((r() - 0.5) * 9),
      h = Math.round(3 + 8 * r())
    const side = dx > 0 ? 1 : -1
    line(g, x + dx / 2, y, x + dx, y - h, ['#31764c', '#528e31', '#79a636'][i % 3])
    line(g, x + dx - side, y - h + 2, x + dx - side, y - h, '#c1db61')
    if (i % 5 === 1) {
      box(g, x + dx, y - h - 3, 2, 5, '#894c29')
      box(g, x + dx, y - h - 4, 1, 4, '#ce7332')
    }
  }
}
function detailField(g, season, waterline) {
  const { width: w, height: h } = g.canvas
  const rand = seeded(753011)
  const p = palettes[season],
    road = roads[season],
    animations = { ripples: [], flies: [], flowers: [], stones: [] }
  for (let i = 0; i < 38000; i++) {
    const x = Math.floor(rand() * w),
      y = Math.floor(rand() * h),
      u = x / T,
      v = y / T
    const k = waterline[y * w + x]
    if (isDeck(u, v)) continue
    if (k < -0.1) {
      if (rand() < 0.3) box(g, x, y, 1 + rand() * 6, 1, rand() > 0.33 ? '#a7fae73c' : '#1c609634')
      if (k < -0.48 && rand() < 0.155) animations.ripples.push([x, y, rand() * 6])
      if (k > -0.85 && k < -0.33 && rand() < 0.087) lily(g, x, y, rand)
      if (k > -0.28 && k < -0.15 && rand() < 0.14) oval(g, x, y, rand() * 3, 1, '#336d6e6c')
      continue
    }
    if (k < 0.23) {
      if (k > 0.04 && rand() < 0.36) reeds(g, x, y, rand)
      else if (k > 0) grassTuft(g, x, y, p, rand, true)
      continue
    }
    const path = pathDistance(u, v)
    if (path < 0) {
      if (rand() < 0.29) pebble(g, x, y, rand, road)
      else box(g, x, y, rand() * 4 + 1, 1, rand() < 0.56 ? '#fff2ad58' : '#c3772e2b')
      if (path > -0.25 && rand() < 0.12) box(g, x, y, rand() * 3 + 1, 2, p[4])
      continue
    }
    const n = cloud(x / 42, y / 44)
    if (rand() < 0.13 + n * 0.24) grassTuft(g, x, y, p, rand, n > 0.18 && rand() > 0.46)
    else {
      const a = rand() > 0.6 ? 6 : 2
      box(g, x, y, 1 + rand() * 2, 1, p[a] + 'a8')
      if (rand() > 0.38) box(g, x + 1, y - 1, 1, 1, p[a] + 'a2')
    }
  }
  for (let i = 0; i < 740; i++) {
    const x = Math.round(rand() * w),
      y = Math.round(rand() * h)
    if (waterline[x + y * w] < 0.32 || isDeck(x / T, y / T) || pathDistance(x / T, y / T) < 0.12) continue
    if (inFarm(Math.floor(x / T), Math.floor(y / T)) && rand() < 0.45) continue
    const type = Math.floor(rand() * 4)
    if (rand() < 0.77 && season !== 3) {
      for (let j = 0, n = 2 + Math.floor(rand() * 5); j < n; j++) {
        const a = x + Math.round((rand() - 0.5) * 18),
          b = y + Math.round((rand() - 0.5) * 12)
        if (pathDistance(a / T, b / T) > 0.04 && waterline[a + b * w] > 0.1) flower(g, a, b, p, rand, type)
      }
      if (rand() < 0.16) animations.flies.push([x, y, rand() * 12])
    } else {
      for (let j = 0; j < 6; j++) grassTuft(g, x + rand() * 12 - 6, y + rand() * 6 - 3, p, rand, true)
    }
  }
  for (const [x, y, amount] of [
    [16.5, 15.74, 3],
    [24.56, 13.9, 2],
    [37.47, 13.9, 4],
    [50.5, 13.91, 3],
    [38.45, 24.88, 3],
    [6.4, 14.88, 3],
    [20.5, 6.88, 2],
    [45.5, 6.89, 3],
  ]) {
    for (let j = 0; j < amount; j++) stepStone(g, (x + (rand() - 0.5) * 0.19) * T, (y + j * 0.36) * T, rand)
  }
  return animations
}
const timber = ['#592e24', '#794028', '#a0572b', '#bd7539', '#de9751', '#f9c46d', '#ffe8a3']
function post(g, x, y, h = 17, big = false) {
  const r = big ? 5 : 3
  const t = timber
  frame(g, x - r, y - h, 2 * r + 1, h + 2, t[3], t[0])
  box(g, x - r + 1, y - h + 1, 2, h - 1, t[5])
  box(g, x + r - 1, y - h + 2, 1, h - 2, t[1])
  box(g, x, y - h + 3, 1, 5, t[4])
  box(g, x - r + 1, y - h - 1, r * 2 - 1, 4, t[1])
  box(g, x - r + 1, y - h, r * 2 - 1, 2, t[6])
  box(g, x - r + 2, y - h + 1, r, 1, t[4])
  box(g, x - 1, y - h + 5, 2, 2, t[1])
  box(g, x - 1, y - h + 5, 1, 1, t[6])
  box(g, x - r + 1, y - 2, r * 2 - 1, 2, t[2])
  if (big) for (const i of [5, 8]) frame(g, x - r - 1, y - h + i, r * 2 + 3, 3, '#c1a574', '#53362e')
}
function beam(g, x, y, w, t) {
  frame(g, x, y, w, 6, t[3], t[0])
  box(g, x + 1, y + 1, w - 2, 1, t[6])
  box(g, x + 2, y + 2, w - 4, 1, t[4])
  box(g, x + 4, y + 3, 5, 1, t[2])
  box(g, x + 11, y + 4, 6, 1, t[1])
  box(g, x + w - 9, y + 1, 4, 1, t[5])
}
function fence(g, coords, p, rand) {
  const [a, b, c, d] = coords.map(n => Math.round(n * T))
  for (let x = a; x <= c; x += T)
    for (let y = b; y <= d; y += T) {
      oval(g, x + 2, y + 1, 6, 2, '#30502e55')
      if (x < c) {
        box(g, x, y + 1, T, 3, '#47602838')
        for (const m of [6, 14]) beam(g, x, y - m, T, timber)
      }
      if (y < d) {
        box(g, x - 1, y, 6, T, '#47602858')
        frame(g, x - 2, y - 15, 5, T + 7, timber[2], timber[0])
        box(g, x - 1, y - 15, 2, T + 3, timber[5])
      }
      post(g, x, y)
      if (rand() < 0.85) grassTuft(g, x - 4, y + 2, p, rand)
    }
}
function boardwalk(g, d) {
  const inset = d.h === 3 ? 9 : 0
  const x = d.x * T,
    y = d.y * T + inset,
    w = d.w * T,
    h = d.h * T - inset * 2
  const r = seeded(x * 201 + y),
    t = timber
  box(g, x + 3, y + 6, w, h + 3, '#14475666')
  if (!d.pier) {
    box(g, x + 6, y + h, w - 12, 6, t[0])
    box(g, x + 7, y + h + 1, w - 14, 3, t[2])
    for (let i = 0; i < d.w; i++) {
      const xx = x + i * T + T / 2
      box(g, xx - 3, y + h, 7, 10, '#573626')
      box(g, xx - 2, y + h + 1, 2, 8, t[2])
      if (i > 0 && i < d.w - 1) {
        box(g, xx - 6, y + h + 9, 13, 2, '#83e2cf')
        box(g, xx - 2, y + h + 12, 5, 1, '#caf5d7')
        box(g, xx - 3, y + h + 11, 4, 1, '#376f72')
      }
    }
  }
  frame(g, x, y, w, h, t[1], t[0])
  const len = d.vertical ? h : w,
    other = d.vertical ? w : h
  for (let i = 0; i < len - 1; i += 8) {
    const shade = r() < 0.58 ? 3 : 4
    const rect = (m, n, a, b, c) =>
      d.vertical ? box(g, x + n, y + i + m, b, a, c) : box(g, x + i + m, y + n, a, b, c)
    rect(1, 1, 7, other - 3, t[shade])
    rect(1, 2, 1, other - 4, t[5])
    rect(7, 2, 1, other - 4, t[2])
    rect(2, 3, 5, 1, t[5])
    for (let j = 0; j < 5; j++)
      rect(2 + r() * 3, 3 + r() * (other - 12), 1, Math.round(r() * 7 + 1), t[r() < 0.5 ? 3 : 5])
    for (const a of [6, other - 8]) rect(3, a, 2, 2, t[1])
  }
  if (!d.pier) {
    box(g, x + 1, y + h - 6, w, 5, '#743e2c')
    box(g, x, y + 1, w, 10, '#93502d70')
    for (const b of [y + 2, y + h - 1]) {
      beam(g, x, b - 13, w, t)
      beam(g, x, b - 5, w, t)
      for (let k = 0; k < d.w; k += 1) post(g, x + k * T + T / 2, b, 18, k === 0 || k === d.w - 1)
    }
  } else {
    for (const a of [x + 5, x + w - 6]) for (const b of [y + 4, y + h - 3]) post(g, a, b, 10, true)
  }
}

function cabin(g, art) {
  const w = g.canvas.width,
    h = g.canvas.height
  const r = seeded(4580)
  box(g, 0, 0, w, h, '#482829')
  box(g, 9, 12, w - 18, h - 19, '#6d3928')
  for (let x = 13; x < w - 16; x += 10) {
    box(g, x, 17, 9, 61, r() > 0.38 ? '#cc8247' : '#da9454')
    box(g, x, 19, 1, 57, '#fbb761')
    box(g, x + 2, 35 + r() * 20, 1, 12, '#af663d')
  }
  for (let y = 76; y < h - 17; y += 10) {
    for (let x = 12 - (y % 20 ? 0 : 21); x < w - 4; x += 42) {
      const c = r() > 0.58 ? '#bc703c' : '#c47a42'
      frame(g, x, y, 43, 11, c, '#865332')
      box(g, x + 1, y + 1, 41, 1, '#eaa85a')
      for (let j = 0; j < 4; j++)
        box(
          g,
          x + Math.round(1 + r() * 29),
          y + 3 + Math.round(r() * 6),
          Math.round(3 + r() * 8),
          1,
          r() > 0.5 ? '#df8d4f' : '#a36036',
        )
      box(g, x + 3, y + 5, 1, 1, '#77452d')
      box(g, x + 40, y + 5, 1, 1, '#77452d')
    }
  }
  for (const x of [0, w - 17]) {
    frame(g, x, 4, 17, h - 5, '#88452b', '#462427')
    box(g, x + 3, 13, 4, h - 16, '#c36e35')
  }
  for (const y of [5, 18, 70, h - 17]) {
    for (let x = 0; x < w; x += T) beam(g, x, y, T, timber)
    if (y === 70) box(g, 16, y + 6, w - 32, 7, '#59243555')
  }
  box(g, 0, h - 10, w, 10, '#4e2725')
  frame(g, 105, 118, 150, 79, '#a34837', '#6c322f')
  frame(g, 109, 122, 142, 71, '#cf5b39', '#f5c973')
  frame(g, 117, 129, 126, 57, '#a04131', '#ed9f51')
  for (let i = 0; i < 12; i++) for (const y of [126, 188]) box(g, 112 + i * 12, y, 4, 2, '#ffd989')
  for (let k = 0; k < 4; k++) {
    const x = 180,
      y = 157
    line(g, x - 20 + k * 5, y, x, y - 16 + k * 4, '#ffbb63')
    line(g, x - 20 + k * 5, y, x, y + 16 - k * 4, '#ffbb63')
    line(g, x + 20 - k * 5, y, x, y - 16 + k * 4, '#ffbb63')
    line(g, x + 20 - k * 5, y, x, y + 16 - k * 4, '#ffbb63')
  }
  frame(g, 153, h - 42, 54, 35, '#ab693e', '#4a2826')
  for (let i = 0; i < 4; i++) box(g, 155, h - 40 + i * 8, 50, 4, '#df9954')
  for (const d of zones.cabin.decor) art.draw(g, d.sprite, d.x * T, d.y * T)
}

export function buildGround(map, season, art) {
  const z = zones[map],
    g = canvas(z.w * T, z.h * T)
  let fx = { ripples: [], flies: [] }
  if (map === 'cabin') cabin(g, art)
  else if (map === 'glass') conservatory(g, art)
  else if (map === 'cave') mineGround(g)
  else {
    const banks = carpet(g, season)
    fx = detailField(g, season, banks)
    for (const d of decks) boardwalk(g, d)
    const r = seeded(2712)
    for (const coords of z.fences) fence(g, coords, palettes[season], r)
  }
  return { surface: g.canvas, ...fx }
}
// Neighbor masks join adjacent soil while preserving a shallow furrow per crop.
export function plotSurface(plots, w, h) {
  const g = canvas(w * T, h * T)
  for (const key of Object.keys(plots)) {
    const [i, j] = key.split(',').map(Number),
      x = i * T,
      y = j * T
    const has = (a, b) => !!plots[i + a + ',' + (j + b)]
    const l = has(-1, 0),
      r = has(1, 0),
      u = has(0, -1),
      b = has(0, 1)
    const rand = seeded(i * 6747 + j * 18293)
    const p = plots[key].wet
      ? ['#552c29', '#68362b', '#804231', '#934f37', '#a15a3c', '#b16a47', '#c9824c']
      : ['#884121', '#a3542b', '#b76630', '#c67a3b', '#d78b47', '#e49951', '#f4b85d']
    if (!b) box(g, x + 2, y + T, 20, 2, '#59773577')
    const left = x + (l ? 0 : 1),
      right = x + T - (r ? 0 : 1),
      top = y + (u ? 0 : 1),
      bottom = y + T - (b ? 0 : 1)
    box(g, left, top, right - left, bottom - top, p[3])
    box(g, left, top, right - left, 2, p[2])
    box(g, left, top, 1, bottom - top, p[2])
    box(g, left, bottom - 2, right - left, 2, p[2])
    box(g, left + 3, top + 3, right - left - 6, bottom - top - 7, p[4])
    for (let k = 0; k < 30; k++) {
      const xx = x + 2 + Math.floor(rand() * 18),
        yy = y + 2 + Math.floor(rand() * 19)
      const width = Math.floor(1 + rand() * 3)
      const shade = Math.floor(rand() * 4)
      box(g, xx, yy, width, 1, p[shade + 2])
      if (k % 4 === 0) box(g, xx + 1, yy + 1, width - 1, 1, p[2])
    }
    for (let a = 1; a < T - 1; a++) {
      const n = rand() > 0.8 ? 1 : 0
      if (!u) {
        box(g, x + a, y + n, 1, 2, p[0])
        box(g, x + a, y + n + 2, 1, 1, p[5])
      }
      if (!b) {
        box(g, x + a, y + T - n - 2, 1, 2, p[0])
        box(g, x + a, y + T - n - 3, 1, 1, p[1])
      }
      if (!l) box(g, x + n, y + a, 1, 1, p[0])
      if (!r) box(g, x + T - 1 - n, y + a, 1, 1, p[1])
    }
    for (const [edge, px, py, dx, dy] of [
      [!l && !u, x, y, 1, 1],
      [!r && !u, x + T - 1, y, -1, 1],
      [!l && !b, x, y + T - 1, 1, -1],
      [!r && !b, x + T - 1, y + T - 1, -1, -1],
    ]) {
      if (!edge) continue
      for (let d = 0; d < 4; d++) {
        g.clearRect(px, py + d * dy, (4 - d) * dx, dy)
        box(g, px + (4 - d) * dx, py + d * dy, 1, 1, p[0])
      }
    }
    if (plots[key].wet) {
      for (let a = 0; a < 3; a++) box(g, x + 3 + rand() * 14, y + 3 + rand() * 15, 2, 1, '#f2c488')
    }
  }
  return g.canvas
}
export function sprout(g, x, y, phase) {
  const size = phase > 0.6 ? 2 : 1
  oval(g, x, y - 1, 6, 2, '#6e3929')
  if (phase === 0) {
    box(g, x - 4, y - 3, 3, 2, '#f6c255')
    box(g, x + 2, y - 4, 3, 2, '#ffda7d')
    box(g, x - 2, y - 2, 3, 2, '#fdc568')
    return
  }
  const h = size * 4
  box(g, x - 1, y - h, 3, h, '#2b5326')
  box(g, x, y - h, 1, h - 1, '#94ce41')
  for (const i of [-1, 1]) {
    oval(g, x + i * (2 + size), y - h + (i === 1 ? -2 : 0), 2 + size, 1 + size, '#285634')
    oval(g, x + i * (2 + size), y - h - 1 + (i === 1 ? -2 : 0), 1 + size, size, '#78bf34')
    box(g, x + i * (2 + size) - 1, y - h - 2 + (i === 1 ? -2 : 0), 3, 1, '#c2ec53')
    if (size === 2) {
      oval(g, x + i * 4, y - 3, 3, 1, '#3c762e')
      box(g, x + i * 4 - 2, y - 4, 4, 1, '#7db72b')
    }
  }
}
