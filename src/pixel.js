export function canvas(w, h, options) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d', options)
  g.imageSmoothingEnabled = false
  return g
}

export async function loadArt() {
  const img = new Image()
  img.src = __ATLAS__
  await img.decode()
  const atlas = canvas(img.width, img.height, { willReadFrequently: true })
  atlas.drawImage(img, 0, 0)
  return new Art(atlas, __SPRITES__)
}

export class Art {
  constructor(atlas, frames) {
    this.atlas = atlas
    this.frames = frames
    this.cache = new Map()
    this.original = atlas.getImageData(0, 0, atlas.canvas.width, atlas.canvas.height)
    this.season = 0
  }
  // Seasonal palettes apply only to leaves. Item icons keep their original colors.
  changeSeason(season) {
    if (this.season === season) return
    this.season = season
    const data = new ImageData(
      new Uint8ClampedArray(this.original.data),
      this.atlas.canvas.width,
      this.atlas.canvas.height,
    )
    const d = data.data
    for (const name of [
      'oak',
      'blossom',
      'lime',
      'pine',
      'fir',
      'appleTree',
      'berryBush',
      'bush',
      'daisies',
    ]) {
      const [x, y, w, h] = this.frames[name]
      for (let j = y; j < y + h; j++)
        for (let i = x; i < x + w; i++) {
          const k = (j * data.width + i) * 4,
            r = d[k],
            g = d[k + 1],
            b = d[k + 2]
          if (!d[k + 3] || !((g > r * 0.93 && g > b) || (name === 'blossom' && b > g * 0.79 && b > r * 0.42)))
            continue
          const l = r * 0.28 + g * 0.6 + b * 0.12
          if (season === 1) {
            d[k] = l * 0.51
            d[k + 1] = l * 1.24
            d[k + 2] = l * 0.5
          } else if (season === 2) {
            if (['fir', 'pine'].includes(name)) {
              d[k] = l * 0.71
              d[k + 1] = l * 1.05
              d[k + 2] = l * 0.42
            } else {
              const red = ['blossom', 'appleTree', 'bush'].includes(name)
              d[k] = l * 1.51
              d[k + 1] = l * (red ? 0.65 : 1.03)
              d[k + 2] = l * (red ? 0.37 : 0.27)
            }
          } else if (season === 3) {
            const v = l < 100 ? l * 0.92 : Math.min(255, 1.08 * l + 55)
            d[k] = Math.max(0, v - 25)
            d[k + 1] = v + 4
            d[k + 2] = v + 34
          }
        }
    }
    this.atlas.putImageData(data, 0, 0)
    this.current = data
  }
  size(frame, scale = 1) {
    const r = this.frames[frame]
    return { w: Math.round(r[2] * scale), h: Math.round(r[3] * scale) }
  }
  draw(g, name, x, y, scale = 1, flip = false) {
    const f = this.frames[name]
    if (!f) return
    const w = Math.round(f[2] * scale),
      h = Math.round(f[3] * scale)
    if (flip) {
      g.save()
      g.translate(Math.round(x), Math.round(y))
      g.scale(-1, 1)
      g.drawImage(this.atlas.canvas, ...f, -Math.floor(w / 2), -h, w, h)
      g.restore()
    } else g.drawImage(this.atlas.canvas, ...f, Math.round(x - w / 2), Math.round(y - h), w, h)
  }
  hit(name, x, y, scale, flip = false) {
    const [sx, sy, w, h] = this.frames[name]
    const u = Math.floor((flip ? -x : x) / scale + w / 2),
      v = Math.floor(y / scale + h)
    if (u < 0 || u >= w || v < 0 || v >= h) return false
    return !!this.original.data[((v + sy) * this.original.width + sx + u) * 4 + 3]
  }
  icon(name) {
    if (this.cache.has(name)) return this.cache.get(name)
    const r = this.frames[name]
    if (!r) throw Error('Unknown icon ' + name)
    const g = canvas(r[2], r[3])
    g.putImageData(this.original, -r[0], -r[1])
    const url = g.canvas.toDataURL()
    this.cache.set(name, url)
    return url
  }
}
export function rgb(hex) {
  const n = parseInt(hex.slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}
export function box(g, x, y, w, h, col) {
  g.fillStyle = col
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}
export function line(g, x, y, u, v, col, size = 1) {
  g.fillStyle = col
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x - u), Math.abs(y - v))))
  for (let i = 0; i <= n; i++)
    g.fillRect(Math.round(x + ((u - x) * i) / n), Math.round(y + ((v - y) * i) / n), size, size)
}
export function oval(g, x, y, rx, ry, col) {
  rx = Math.round(rx)
  ry = Math.max(1, Math.round(ry))
  g.fillStyle = col
  for (let j = -ry; j <= ry; j++) {
    const dx = Math.round(rx * Math.sqrt(1 - (j * j) / ((ry + 0.25) * (ry + 0.25))))
    g.fillRect(Math.round(x) - dx, Math.round(y) + j, dx * 2 + 1, 1)
  }
}
export function frame(g, x, y, w, h, col, edge) {
  box(g, x, y, w, h, edge)
  box(g, x + 1, y + 1, w - 2, h - 2, col)
}
export function sparkle(g, x, y, t, color = '#fffce0', size = 1) {
  const len = Math.round((1 + Math.sin(t)) * size)
  box(g, x - len, y, len * 2 + 1, 1, color)
  box(g, x, y - len, 1, len * 2 + 1, color)
}
export function heart(g, x, y) {
  box(g, x - 3, y - 1, 7, 3, '#9b3832')
  box(g, x - 2, y + 2, 5, 1, '#9b3832')
  box(g, x - 1, y + 3, 3, 1, '#9b3832')
  box(g, x, y + 4, 1, 1, '#9b3832')
  for (const i of [-2, 1]) box(g, x + i, y - 2, 2, 1, '#9b3832')
  box(g, x - 2, y, 5, 2, '#fa5252')
  box(g, x - 1, y + 2, 3, 1, '#fa5252')
  box(g, x + 1, y - 1, 2, 1, '#fa5252')
  box(g, x - 2, y - 1, 2, 1, '#ffe1c7')
}
export function arrow(g, x, y, c = '#ffd960', edge = '#653526') {
  for (let i = 0; i < 5; i++) box(g, x - 5 + i, y + i * 2, 11 - 2 * i, 2, edge)
  for (let i = 0; i < 3; i++) box(g, x - 3 + i, y + 1 + i * 2, 7 - 2 * i, 2, c)
  box(g, x - 3, y + 1, 7, 1, '#fffbc2')
}
