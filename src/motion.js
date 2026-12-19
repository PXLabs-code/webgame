import { box, oval, line, frame } from './pixel.js'
import { clamp } from './data.js'
import { TILE } from './world.js'

export function wheel(g, x, y, t) {
  // A timber hub, eight paddles and a fixed stone bearing. The surface of
  // the stream only kicks up spray when the leading edge enters the water.
  const theta = t * 0.72
  oval(g, x, y, 28, 28, '#492529')
  oval(g, x, y - 1, 27, 27, '#e49640')
  oval(g, x, y, 26, 26, '#a7552a')
  oval(g, x, y + 1, 23, 23, '#682f22')
  oval(g, x, y, 22, 22, '#4b231f')
  for (let i = 0; i < 8; i++) {
    const a = theta + (i * Math.PI) / 4,
      dx = Math.cos(a),
      dy = Math.sin(a)
    const at = (distance, offset) => [x + dx * distance - dy * offset, y + dy * distance + dx * offset]
    for (let j = -2; j <= 2; j++) {
      line(g, ...at(4, j), ...at(23, j), ['#562d22', '#f7b557', '#ce742b', '#a05224', '#71321c'][j + 2])
    }
    line(g, ...at(23, -5), ...at(26, -5), '#62291a', 2)
    line(g, ...at(26, -4), ...at(26, 4), dy < 0 ? '#fabe58' : '#c17230')
    const [px, py] = at(25, 0)
    oval(g, px, py, 1, 1, '#622b20')
    box(g, px, py - 1, 1, 1, '#f4c27b')
  }
  frame(g, x - 7, y, 15, 27, '#d29257', '#6c4136')
  for (let k = 0; k < 3; k++) {
    frame(g, x - 6, y + 4 + k * 7, 13, 8, '#c29e76', '#5f4135')
    box(g, x - 4, y + 5 + k * 7, 10, 1, '#f8d49e')
    box(g, x + 3, y + 6 + k * 7, 3, 4, '#957254')
  }
  oval(g, x, y, 10, 9, '#542c23')
  oval(g, x, y - 1, 9, 8, '#d67728')
  oval(g, x, y - 2, 8, 6, '#f9b54d')
  oval(g, x, y - 1, 6, 5, '#763818')
  oval(g, x, y - 1, 4, 3, '#ac6328')
  box(g, x - 2, y - 3, 3, 2, '#ffcd6e')
  for (let i = 0; i < 9; i++) {
    const f = (t * 1.1 + i * 0.127) % 1
    const px = x - 20 - 14 * f - 5 * Math.sin(i * 12.7),
      py = y + 17 + f * 12 - 11 * Math.sin(f * Math.PI)
    box(g, px, py, 2, 2, i % 2 ? '#c4fbff' : '#73dce1')
    box(g, px - 1, y + 31 + Math.sin(i * 3) * 3, 4 + f * 3, 1, '#b2efe9')
  }
}

export function fishingLine(g, s, v, x, y) {
  const f = v.fish
  const dir = f.point.x < s.player.x ? -1 : 1
  const time = v.elapsed - f.start
  const airborne = clamp(time / 0.46, 0, 1)
  const pull = f.phase === 'reel' ? Math.sin(time * 10) * 2 : 0
  const tipX = x + dir * (29 + Math.floor(pull)),
    tipY = y - 34 + pull
  const dx = tipX - x,
    dy = tipY - y
  // The bend of the bamboo follows the bite and the free line sags under gravity.
  const point = k => [
    x + dir * 7 + (dx - dir * 7) * k,
    y - 12 + (dy + 12) * k - Math.sin(k * Math.PI) * (3 + pull * 0.5),
  ]
  for (let i = 0; i < 7; i++) {
    const p = point(i / 7),
      q = point((i + 1) / 7)
    line(g, ...p, ...q, '#4b2924', i < 2 ? 3 : 2)
    line(g, p[0], p[1] - 1, q[0], q[1] - 1, i < 2 ? '#a76538' : '#e4a346')
    box(g, ...q, 1, 2, i % 2 ? '#fff0a0' : '#884625')
  }
  oval(g, x + dir * 11, y - 12, 2, 2, '#603724')
  box(g, x + dir * 11 - 1, y - 13, 2, 2, '#bcd6cf')
  const u = tipX + (f.point.x * TILE - tipX) * airborne
  const w =
    tipY + (f.point.y * TILE - tipY) * airborne - Math.sin(airborne * Math.PI) * 17 + Math.sin(time * 5) * 1.2
  const cable = k => [
    tipX + (u - tipX) * k,
    tipY + (w - tipY) * k + Math.sin(k * Math.PI) * (f.phase === 'wait' ? 4 : 1),
  ]
  for (let k = 0; k < 7; k++) line(g, ...cable(k / 7), ...cable((k + 1) / 7), '#fffde6d9')
  if (airborne === 1) {
    const phase = (time - 0.46) % 1
    for (let i = 0; i < 2; i++) {
      const r = (phase + i * 0.5) % 1
      box(g, u - 3 - 6 * r, w + 1 + 2 * r, 4, 1, '#d9fbff')
      box(g, u + 6 * r, w + 1 + 2 * r, 4, 1, '#d9fbff')
      box(g, u - 2, w + 2 + 3 * r, 5, 1, '#bbf9fc')
    }
  }
  const down = f.phase === 'reel' ? Math.sin(time * 12) : 0
  oval(g, u, w + down, 3, 2, '#963629')
  box(g, u - 2, w + down, 5, 2, '#fff3cc')
  box(g, u - 2, w - 2 + down, 5, 2, '#f5402b')
  box(g, u - 1, w - 2 + down, 1, 1, '#ffe1c3')
  if (f.phase === 'reel') {
    box(g, u - 2, w - 18, 5, 12, '#613725')
    box(g, u - 1, w - 17, 3, 7, '#ffec71')
    box(g, u - 1, w - 9, 3, 2, '#fff6bc')
  }
}
