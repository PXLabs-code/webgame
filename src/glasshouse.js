import { box, line, oval, frame, sparkle } from './pixel.js'
import { seeded } from './data.js'
import { TILE } from './world.js'

// A sunlit conservatory with the beds laid out on a three-by-three lattice.
export function conservatory(g, art) {
  const { width: w, height: h } = g.canvas
  const random = seeded(8343),
    jade = '#244a42',
    deep = '#173b3d',
    light = '#7ba966'
  box(g, 3, 2, w - 6, h - 8, deep)
  for (let j = 0; j < 10; j++)
    for (let i = 0; i < 16; i++) {
      const x = i * 24 + 12,
        y = 66 + j * 24
      const c = random() < 0.5 ? '#d7b874' : '#e5c88b'
      frame(g, x, y, 25, 25, c, '#b58b56')
      box(g, x + 1, y + 1, 23, 1, '#f7e2a2')
      box(g, x + 1, y, 1, 23, '#f4d899')
      box(g, x + 3, y + 23, 21, 1, '#c99e64')
      for (let n = 0; n < 8; n++)
        box(
          g,
          x + 3 + random() * 16,
          y + 3 + random() * 17,
          random() * 3,
          1,
          random() < 0.5 ? '#cdac6a' : '#edd499',
        )
    }
  for (let i = 0; i < 8; i++) {
    const x = 12 + i * 48
    frame(g, x, 9, 49, 62, '#84cee1', deep)
    box(g, x + 2, 22, 46, 28, '#9ee2ea')
    box(g, x + 2, 40, 46, 23, '#cbf0d4')
    for (let j = 0; j < 11; j++) {
      const u = x + 4 + random() * 40
      oval(g, u, 61, 6, 10 + random() * 15, random() < 0.44 ? '#9fd26a' : '#68b967')
    }
    for (let j = 0; j < 6; j++) {
      const u = x + 6 + random() * 36
      oval(g, u, 61, 6, 9 + random() * 8, random() < 0.44 ? '#77ac49' : '#529656')
    }
    for (const a of [4, 17]) {
      line(g, x + 3 + a, 31, x + 16 + a, 14, '#ddffff9b', 2)
      line(g, x + 5 + a, 34, x + 18 + a, 17, '#ddffff6b')
    }
    frame(g, x + 23, 11, 3, 59, '#709860', jade)
    frame(g, x, 32, 48, 4, '#96bb70', jade)
    frame(g, x, 64, 48, 7, '#5f8a50', deep)
    box(g, x + 1, 65, 48, 1, '#bae07b')
    frame(g, x - 3, 4, 6, 70, '#55915d', jade)
    box(g, x - 2, 4, 1, 68, '#b4d66d')
    for (let j = 0; j < 11; j++) {
      const dx = Math.round(j * 4.6),
        dy = 8 + Math.round(Math.sin(j * 0.65 + 1) * 3)
      oval(g, x + dx, dy + 2, 5, 3, '#327d44')
      oval(g, x + dx, dy, 4, 2, '#83c147')
      if (j % 4 === 0)
        for (let k = 0; k < 7 * random() + 4; k++) {
          box(g, x + dx - 1, dy + k * 2, 2, 2, '#538938')
          box(g, x + dx + (k % 2 ? -3 : 1), dy + k * 2, 2, 3, k < 3 ? '#8fce43' : '#a48ed9')
        }
    }
  }
  for (const x of [4, w - 15]) {
    frame(g, x, 4, 12, h - 8, '#387258', deep)
    box(g, x + 2, 7, 2, h - 16, '#80aa59')
    box(g, x + 8, 7, 2, h - 16, '#295643')
    for (let j = 0; j < 5; j++) frame(g, x - 2, 55 * j + 12, 16, 7, '#d5a854', jade)
  }
  for (const x of [21, 363])
    for (let j = 0; j < 4; j++) {
      const y = 114 + j * 38
      oval(g, x + 12, y, 14, 8, '#538348')
      art.draw(g, ['pinks', 'yellows', 'violets', 'poppies'][j], x + 12, y, 0.92)
    }
  for (let j = 0; j < 3; j++) {
    const y = (4 + j * 2 + 0.5) * TILE + 6
    for (let x = 5; x < 12; x++) {
      const u = x * TILE
      frame(g, u, y - 8, TILE + 1, 17, '#906337', '#6f4b2d')
      box(g, u + 1, y - 7, 23, 10, '#d39248')
      box(g, u + 1, y - 7, 23, 1, '#ffe395')
      box(g, u + 1, y + 4, 23, 1, '#ba8134')
      box(g, u + 3, y - 4, 8, 1, '#b47433')
    }
    for (let i = 0; i < 3; i++) {
      const x = (5.5 + i * 3) * TILE
      oval(g, x, y, 19, 5, '#633f2f')
      oval(g, x, y - 1, 18, 4, '#bd7845')
      oval(g, x, y - 2, 16, 3, '#764435')
    }
  }
  for (let j = 0; j < 7; j++) {
    const x = j * 50 + 16
    for (let i = 0; i < 36; i++) line(g, x + i, 73, x + i - 61, 225, '#ffffce23')
  }
  frame(g, 16, h - 13, w - 32, 9, light, jade)
  for (let i = 0; i < 4; i++) frame(g, 176, h - 40 + i * 9, 56, 10, '#cd9052', '#804a27')
  sparkle(g, 142, 24, 1, '#fffbc9', 2)
  sparkle(g, 288, 46, 1, '#fffbc9', 2)
}
