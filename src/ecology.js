import { hash, seeded, dist, seasonOf, weather } from './data.js'
import { zones, shore, pathDistance, isDeck, inFarm, TILE as T, river, onWater } from './world.js'
import { box, oval, line } from './pixel.js'
import { fairToday } from './fair.js'

const drift = [
  [30.77, 14.99, 0.55, 0.47],
  [30.87, 20.59, 1.55, 0.49],
  [31.01, 26.33, 2.75, 0.68],
  [48.72, 32.31, 1.36, 0.6],
  [31.35, 10.02, 0.63, 0.67],
  [31.41, 32.38, 0.8, 1.4],
]
const soundsOfSpring = ['grass', 'yellows', 'violets', 'pinks', 'poppies']
const beds = [
  ['pinks', 12.5, 15.6, 0.7],
  ['grass', 11.5, 15.76, 0.72],
  ['violets', 11.27, 15.5, 0.6],
  ['poppies', 13.17, 13.56, 0.87],
  ['grass', 10.91, 18.62, 0.66],
  ['pinks', 11.13, 18.8, 0.59],
  ['grass', 10.34, 20.15, 0.68],
  ['grass', 11.74, 21.93, 0.71],
  ['violets', 10.87, 21.69, 0.76],
  ['yellows', 12.66, 23.27, 0.66],
  ['grass', 14.16, 23.07, 0.61],
  ['poppies', 17.88, 23.12, 0.63],
  ['grass', 18.44, 23.06, 0.65],
  ['grass', 18.21, 23.23, 0.62],
  ['violets', 18.96, 23.02, 0.55],
  ['pinks', 21.62, 16.48, 0.69],
  ['grass', 22.48, 16.27, 0.6],
  ['grass', 21.37, 16.93, 0.59],
  ['grass', 21.65, 14.1, 0.68],
  ['yellows', 22.18, 15.66, 0.56],
  ['grass', 21.28, 19.56, 0.52],
  ['pinks', 21.43, 21.87, 0.65],
  ['grass', 21.84, 22.05, 0.56],
  ['violets', 21.4, 22.23, 0.55],
  ['poppies', 25.36, 18.62, 0.52],
  ['grass', 25.47, 16.51, 0.69],
  ['pinks', 27.32, 16.23, 0.61],
  ['yellows', 26.92, 15.6, 0.69],
  ['grass', 27.09, 19.72, 0.62],
  ['grass', 26.51, 21.78, 0.73],
  ['grass', 25.72, 22.46, 0.6],
  ['reeds', 27.69, 15.5, 0.82],
  ['reeds', 27.94, 19.88, 0.72],
  ['reeds', 26.53, 21.93, 0.84],
  ['lily', 28.98, 14.07, 0.96],
  ['lily', 29.11, 20, 0.69],
  ['lily', 32.91, 22.47, 0.78],
  ['lily', 31.79, 25.6, 1],
  ['lily', 32.84, 25.9, 0.65],
  ['lily', 34.43, 23.61, 0.8],
  ['lily', 31.31, 12.64, 0.75],
  ['lily', 32.11, 12.44, 0.6],
  ['lily', 47.6, 33.54, 0.88],
  ['mushrooms', 11.31, 11.76, 0.83],
  ['grass', 19.39, 13.21, 0.7],
  ['pinks', 19.68, 14.25, 0.6],
  ['yellows', 26.41, 13.99, 0.62],
  ['grass', 28.67, 12.15, 0.84],
  ['pinks', 7.78, 18.56, 0.75],
  ['pinks', 38.52, 14.43, 0.62],
  ['violets', 44.4, 18.99, 0.73],
  ['grass', 42.31, 21.94, 0.92],
  ['yellows', 44.22, 7.23, 0.77],
  ['pinks', 43.44, 7.05, 0.73],
  ['grass', 43.85, 7.37, 0.66],
  ['violets', 46.59, 7.09, 0.8],
  ['poppies', 47.31, 6.99, 0.8],
  ['grass', 47.11, 7.28, 0.86],
  ['pinks', 34.38, 17, 0.75],
  ['log', 23.64, 7.64, 0.95],
  ['mushrooms', 22.82, 7.85, 0.77],
]

// Scenery is seeded separately from resources, so changes to a harvest or a
// screen resize cannot move a flower bed, a path or a fishing spot.
export function meadowDetails() {
  const random = seeded(704316)
  const out = beds.map(([sprite, x, y, scale]) => ({ sprite, x, y, scale }))
  for (let i = 0; i < 550; i++) {
    const x = random() * 60,
      y = random() * 44
    if ((x > 8.5 && x < 29 && y > 10 && y < 23.5) || inFarm(Math.floor(x), Math.floor(y)) || isDeck(x, y))
      continue
    const d = shore(x, y)
    if (pathDistance(x, y) < 0.36 || d < -0.85) continue
    if (d < -0.35) {
      if (random() < 0.12) out.push({ sprite: 'lily', x, y, scale: 0.48 + random() * 0.29 })
      continue
    }
    if (d < 0.14) {
      if (y < 34) out.push({ sprite: 'reeds', x, y, scale: 0.58 + random() * 0.35 })
      continue
    }
    if (zones.valley.objects.some(o => Math.abs(x - o.x) < 0.77 && Math.abs(y - o.y) < 0.58)) continue
    const kind = random()
    const sprite =
      kind < 0.53
        ? 'grass'
        : kind < 0.62
          ? 'mushrooms'
          : kind < 0.68
            ? 'gravel'
            : kind < 0.72
              ? 'log'
              : soundsOfSpring[Math.floor(random() * 5)]
    out.push({ sprite, x, y, scale: 0.48 + random() * 0.38 })
    if (random() < 0.44) out.push({ sprite: 'grass', x: x + 0.4, y: y + 0.07, scale: 0.5 + random() * 0.26 })
  }
  return out
}

export function waterLife(view, s, t) {
  const { art, g } = view
  if (seasonOf(s.day) !== 3)
    for (let i = 0; i < drift.length; i++) {
      const [x, y, w, h] = drift[i]
      const a = t * 0.42 + i * 2
      const u = (x + Math.sin(a) * w) * T,
        v = (y + Math.sin(a * 0.81) * h) * T
      if (!view.visible(u, v, 48)) continue
      const dir = Math.cos(a) < 0 ? -1 : 1
      for (let j = 0; j < (i % 2 ? 3 : 1); j++) {
        const f = j ? 1 : 0.86
        const px = u - j * dir * 15,
          py = v + (j > 0 ? 4 * j : 0) + Math.round(Math.sin(t * 2.7 + j))
        if (!onWater(px / T, py / T) || isDeck(px / T, py / T)) continue
        const ripple = (t * 0.78 + j * 0.91) % 1
        oval(g, px, py, 11 * f, 2, '#145e8077')
        box(g, px - 8, py + 1, 13, 1, '#adf4eb')
        box(g, px - dir * (10 + ripple * 6), py - 1, dir * 6, 1, '#a4f5e6')
        box(g, px - dir * (11 + ripple * 6), py + 2, dir * 4, 1, '#abf6ec')
        art.draw(g, j ? 'duckling' : 'duck', px, py, f, dir < 0)
      }
    }
  if (fairToday(s.day) && (s.minute >= 17 * 60 || s.fair.day === s.day)) {
    const season = seasonOf(s.day)
    for (let i = 0; i < 28; i++) {
      const y = (i * 1.79 + t * 0.16) % 44
      const x = river(y) + Math.sin(i * 1.5 + y * 0.57) * 0.91
      if (isDeck(x, y) || isDeck(x, y - 0.36) || isDeck(x, y + 0.44) || !view.visible(x * T, y * T)) continue
      glowBoat(view, season, x * T, y * T, i, t)
    }
    for (let i = 0; i < 10; i++)
      glowBoat(view, season, (30 + hash(i, 29) * 5) * T, (22 + hash(i, 396) * 6) * T, i, t)
  }
}
function glowBoat(view, season, x, y, i, t) {
  const { art, g, lights } = view
  const k = Math.sin(t * 2 + i)
  x = Math.round(x + Math.sin(t * 0.51 + i) * 6)
  y = Math.round(y + k)
  oval(g, x, y, 7, 2, '#ffd58294')
  box(g, x - 4, y + 3, 9, 1, '#fff7a3')
  box(g, x + 1, y + 6, 4, 1, '#ffd696')
  art.draw(g, 'lamp' + season, x, y, 0.64)
  lights.push([x, y - 7, 27, '#ffbd4723'])
}
export function birds(view, s, t, dt) {
  if (seasonOf(s.day) === 3 || s.minute > 1130 || weather(s.day) === 'rain') return
  if (!view.birds)
    view.birds = [
      [14.5, 21.9],
      [25.5, 15.93],
      [36.2, 27],
      [18, 9.77],
      [24.6, 23.83],
    ].map(([x, y], i) => ({ x, y, i, flight: 0 }))
  for (const b of view.birds) {
    const { x, y, i } = b
    const far = dist(b, s.player) > 3
    if (!b.flight && !far) b.flight = 0.01
    if (b.flight > 0) b.flight += dt
    if (b.flight > 5 && far) b.flight = 0
    if (b.flight > 2.5) continue
    const fly = b.flight > 0,
      dir = i % 2 === 0 ? -1 : 1
    const u = x * T + dir * b.flight * 60,
      v = y * T - 45 * b.flight - 6 * Math.sin(b.flight * 3)
    const wing = fly && Math.floor(b.flight * 9) % 2 === 1
    view.art.draw(view.g, wing ? 'wing' : 'bluebird', u, v, 0.84, fly ? dir < 0 : Math.sin(t * 0.64 + i) < 0)
  }
}
export function festivalLights(view, s, t) {
  if (!fairToday(s.day)) return
  const { g } = view
  for (const [a, b, y] of [
    [36, 41, 11.6],
    [43, 50, 10.5],
    [40, 49, 21.6],
    [21, 27, 9.5],
  ]) {
    const n = Math.round((b - a) * 2)
    for (let i = 0; i < n; i++) {
      const point = j => [(a + ((b - a) * j) / n) * T, y * T + Math.sin((j * Math.PI) / n) * 15]
      const [x0, y0] = point(i),
        [x1, y1] = point(i + 1)
      line(g, x0, y0, x1, y1, '#653529')
      const c = ['#ed6950', '#fff2a2', '#ebb342', '#6fbcc7'][i % 4]
      for (let p = 0; p < 4; p++)
        box(g, x0 + 2 + p, y0 + p * 2 + 1 + Math.round(Math.sin(t * 3 + i)), 8 - p * 2, 2, c)
    }
  }
  for (const [x, y] of [
    [43.8, 13.8],
    [47.2, 13.8],
  ])
    view.lights.push([x * T, y * T, 44, '#ffd15f13'])
}
