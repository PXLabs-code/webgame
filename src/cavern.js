import { caveFloor, TILE as T, zones } from './world.js'
import { seeded, hash } from './data.js'
import { box, line, oval, frame } from './pixel.js'

function shale(g, x, y, w, h, r) {
  const left = Math.floor(r() * w * 0.35),
    top = Math.floor(r() * h * 0.4)
  const rock = r() > 0.48 ? '#58455b' : '#4d4158'
  for (let i = 0; i < h; i++) {
    const n = i < top ? Math.ceil(left * (1 - i / (top || 1))) : i >= h - 2 ? i - h + 3 : 0
    box(g, x + n, y + i, w - 2 * n, 1, i > h - 3 ? '#2d273f' : i > h - 6 ? '#40344e' : rock)
    if (i === 0) box(g, x + n, y + i, w - 2 * n, 1, '#94839a')
    else if (i < 3) box(g, x + n, y + i, w - 2 * n - 2, 1, '#726078')
    if (i > 0 && i + 1 < h) box(g, x + n, y + i, 2, 1, '#67566c')
  }
  box(g, x + w - 5, y + 3, 2, 3, '#3b3049')
  box(g, x + w - 6, y + 6, 2, 2, '#352c46')
}

function beams(g, x, y) {
  const wood = '#914e2b'
  for (const p of [x + 2, x + 41]) {
    oval(g, p + 3, y + 1, 7, 3, '#3125368f')
    frame(g, p, y - 39, 7, 41, wood, '#311e2a')
    box(g, p + 1, y - 38, 2, 39, '#d08645')
    box(g, p + 3, y - 26, 1, 13, '#60352a')
    frame(g, p - 1, y - 7, 9, 5, '#6e6573', '#28243a')
    box(g, p, y - 6, 6, 1, '#a59ba6')
    frame(g, p - 1, y - 34, 9, 5, '#605870', '#292338')
    box(g, p, y - 33, 6, 1, '#aaa1a1')
  }
  for (const [u, v] of [
    [x + 6, x + 18],
    [x + 43, x + 31],
  ]) {
    line(g, u, y - 22, v, y - 36, '#321c27', 5)
    line(g, u + 1, y - 22, v + 1, y - 36, '#aa5e36', 3)
  }
  frame(g, x - 1, y - 41, 52, 8, '#a45d34', '#302337')
  box(g, x, y - 40, 50, 2, '#e39e59')
  box(g, x + 2, y - 35, 46, 1, '#66362c')
  for (const i of [4, 14, 28, 40]) box(g, x + i, y - 38, 6, 1, '#734132')
  for (const i of [2, 42]) {
    frame(g, x + i, y - 40, 5, 6, '#57596e', '#262638')
    box(g, x + i + 1, y - 39, 2, 2, '#c4b6a0')
  }
}

function rails(g, x, y, l, vertical = false) {
  const rect = (i, j, w, h, c) => (vertical ? box(g, x + j, y + i, h, w, c) : box(g, x + i, y + j, w, h, c))
  for (let i = 0; i < l - 4; i += 9) {
    rect(i, 0, 5, 17, '#4b2a2e')
    rect(i + 1, 1, 3, 15, '#865439')
    rect(i + 1, 2, 1, 11, '#b57a47')
  }
  for (const k of [2, 12]) {
    rect(0, k, l, 3, '#2b2637')
    rect(0, k, l, 1, '#aaa0a0')
    rect(0, k + 1, l, 1, '#676075')
    for (let i = 2; i < l; i += 9) rect(i, k, 2, 2, '#453a42')
  }
}

function glowCaps(g, x, y, r) {
  for (let j = 0; j < 3; j++) {
    const h = 4 + Math.floor(r() * 8),
      a = x + j * 4
    box(g, a, y - h, 2, h, '#8489a2')
    box(g, a + 1, y - h, 1, h - 1, '#b1e9e3')
    oval(g, a + 1, y - h, 3, 2, '#26979c')
    box(g, a - 1, y - h - 1, 5, 1, '#58f4ce')
    box(g, a, y - h - 2, 3, 1, '#caffeb')
  }
}

export function mineGround(g) {
  const { w, h } = zones.cave,
    r = seeded(94344)
  box(g, 0, 0, w * T, h * T, '#17172a')
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!caveFloor(x, y)) continue
      const a = x * T,
        b = y * T
      box(g, a, b, T, T, '#796468')
      for (let k = 0; k < 4; k++) {
        oval(
          g,
          a + 3 + r() * 18,
          b + 3 + r() * 18,
          3 + r() * 5,
          2 + r() * 3,
          r() < 0.5 ? '#866d6a' : '#765e63',
        )
      }
      for (let i = 0; i < 28; i++) {
        const xx = a + r() * T,
          yy = b + r() * T
        box(g, xx, yy, 1 + r() * 3, 1 + r(), r() > 0.5 ? '#432f3e77' : '#a38a8289')
        if (i % 8 === 0) box(g, xx - 1, yy + 1, 3, 1, '#bd977a66')
      }
      if (!caveFloor(x, y - 1)) {
        box(g, a, b, T, 13, '#49344546')
        box(g, a, b, T, 6, '#40334672')
      }
      if (!caveFloor(x - 1, y)) box(g, a, b, 6, T, '#3f334660')
      if (!caveFloor(x + 1, y)) box(g, a + 18, b, 6, T, '#4231434d')
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const a = x * T,
        b = y * T
      if (caveFloor(x, y)) continue
      if (caveFloor(x, y + 1) || caveFloor(x, y + 2)) {
        box(g, a, b, T, T, '#282032')
        let v = 0
        while (v < T) {
          const bh = Math.min(7 + Math.floor(r() * 10), T - v)
          let u = 0
          while (u < T) {
            const bw = Math.min(11 + Math.floor(r() * 13), T - u)
            if (bh > 3 && bw > 4) shale(g, a + u, b + v, bw - 1, bh, r)
            u += bw
          }
          v += bh
        }
        if (!caveFloor(x, y + 1)) {
          for (let n = 0; n < 6; n++) {
            const l = Math.floor(r() * 8) + 1
            box(g, a + n * 4, b, 4, l, '#231d33')
            box(g, a + n * 4, b + l - 1, 3, 1, '#382b47')
            if (r() > 0.65)
              for (let k = 0; k < 14; k++) {
                box(g, a + n * 4 + 1, b + l - 2 + k, 1, 1, '#325250')
                if (k % 2 === 0)
                  box(g, a + n * 4 + 1 + (k % 4 === 0 ? 1 : -2), b + l - 2 + k, 2, 3, '#588269')
              }
          }
        }
        if (caveFloor(x, y + 1)) {
          for (let j = 0; j < 6; j++) {
            const u = a + r() * T
            oval(g, u, b + T, 4, 2, '#3b3044')
            box(g, u - 3, b + T - 2, 6, 1, '#75667b')
          }
          if (r() < 0.32) glowCaps(g, a + 7, b + T + 3, r)
        }
      } else if (caveFloor(x + 1, y) || caveFloor(x - 1, y) || caveFloor(x, y - 1)) {
        for (let i = 0; i < 13; i++) {
          const u = a + r() * T,
            v = b + r() * T
          oval(g, u, v, 8, 6, '#272336')
          oval(g, u, v - 2, 7, 4, '#37314a')
          box(g, u - 3, v - 5, 6, 1, '#635972')
        }
      }
    }
  for (const [x, y] of [
    [3, 2],
    [6, 2],
    [12, 4],
    [18, 4],
    [20, 4],
    [16, 11],
    [9, 13],
    [3, 11],
  ]) {
    beams(g, x * T, y * T)
  }
  for (const [x, y] of [
    [3, 15],
    [7, 10],
    [13, 9],
    [19, 16],
    [16, 8],
    [22, 12],
    [11, 16],
  ]) {
    const a = x * T + 10,
      b = y * T + 7
    glowCaps(g, a, b, r)
    for (let i = 0; i < 6; i++) box(g, a - 3 + r() * 16, b + 2 + r() * 3, 2, 1, '#c2fbd9a0')
  }
  rails(g, 5 * T + 4, 4 * T, 7 * T + 9, true)
  rails(g, 9 * T, 14 * T + 5, 9 * T)
  rails(g, 22 * T + 2, 7 * T, 8 * T, true)
  for (let i = 0; i < 5; i++) frame(g, 5 * T - 3, 17 * T + 4 + i * 5, 30, 6, '#bd8549', '#734027')
  for (let i = 0; i < 5; i++) box(g, 5 * T - 2, 17 * T + 5 + i * 5, 28, 1, '#efbb6e')
  for (let i = 0; i < 60; i++) {
    const x = Math.floor(r() * w),
      y = Math.floor(r() * h)
    if (!caveFloor(x, y) && !caveFloor(x, y + 1) && !caveFloor(x, y + 2)) {
      const size = hash(x, y) > 0.4 ? 1 : 2
      box(g, x * T + 7, y * T + 4, size, size, '#395267')
    }
  }
}
