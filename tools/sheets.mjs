// Native game sprite definitions. Widths are in world pixels. Zero = size by height.
import fs from 'node:fs'
import { PNG } from 'pngjs'

const nameList = s => s.split(' ')
const sheets = [
  ...['buildings', 'snow'].map((sheet, i) => [
    sheet,
    2,
    'home coop shop mill'
      .split(' ')
      .map(k => (i ? k + 'Snow' : k))
      .join(' '),
    [141, 68, 128, 137],
    [
      [0, 0, 667, 618],
      [685, 0, 569, 618],
      [0, 630, 620, 624],
      [620, 630, 634, 624],
    ],
  ]),
  ...['trees', 'woodland'].map((sheet, i) => [
    sheet,
    3,
    'oak blossom fir appleTree lime pine berryBush bush daisies'
      .split(' ')
      .map(k => (i ? k + 'Snow' : k))
      .join(' '),
    [97, 101, 77, 85, 92, 78, 42, 42, 34],
  ]),
  [
    'objects',
    3,
    'mail crate well scarecrow barrel sign hay stump rock',
    [20, 32, 43, 31, 23, 28, 38, 25, 29],
  ],
  ...['hero', 'poppy', 'fern'].map(name => [
    name,
    3,
    ['front', 'side', 'back']
      .flatMap(view => [0, 1, 2].map(i => (name === 'hero' ? '' : name) + view + i))
      .join(' '),
    Array(9).fill(-39),
  ]),
  ['tools', 3, 'hoe can seeds axe pick rod apple bag book', [30, 32, 28, 30, 30, 32, 25, 29, 32]],
  [
    'animals',
    3,
    'hen0 hen1 hen2 cow0 cow1 cow2 cat0 cat1 cat2',
    [-20, -20, -17, -34, -34, -30, -24, -22, -16],
  ],
  [
    'crops',
    3,
    'radish carrot cabbage tomato pumpkin corn strawberry wheat sunflower',
    [21, 21, 22, 24, 24, 24, 22, 22, 22],
  ],
  ['town', 3, 'lina hai su mo hedgehog bell smith mine board', [-39, -39, -40, -38, -29, 58, 120, 124, 56]],
  ['portraits', 2, 'linaFace haiFace suFace moFace', [-96, -96, -96, -96]],
  [
    'wild',
    4,
    'grass poppies violets pinks yellows mushrooms gravel log reeds lily duck duckling bluebird wing vein crystal',
    [21, 24, 22, 25, 22, 17, 24, 33, 23, 24, 24, 14, 14, 16, 28, 26],
  ],
  [
    'festival',
    3,
    'festival arch cartFest lamp0 lamp1 lamp2 lamp3 cup basket',
    [85, 86, 51, 24, 24, 24, 24, 24, 27],
  ],
  ['glass', 2, 'glass ruins fernPot bench', [135, 135, 41, 63]],
  [
    'flowers',
    3,
    'ruby lemon azure flame iris mint prism seedling planter',
    [26, 27, 26, 27, 26, 27, 27, 20, 20],
  ],
  [
    'goods',
    4,
    'coin egg milk berry wood stone ore gem carp koi goldfish perch jam bread cheese soup',
    [24, 19, 18, 24, 25, 24, 26, 20, 26, 27, 26, 27, 23, 26, 26, 26],
  ],
  ['extras', 3, 'map gear scroll sprinkler lamp hive barn cart pot', [30, 26, 29, 21, -52, 28, 125, 46, 21]],
  [
    'indoors',
    3,
    'bed hearth stove shelf window table chest plant clock',
    [52, 60, 75, 54, 45, 66, 32, 31, 33],
  ],
]

// Area sample a frame at its actual in-game resolution. Rasterize alpha with a
// single coverage threshold to keep sprites sharp at all integer display scales.
function raster(source, rect, size) {
  const [rx, ry, rw, rh] = rect
  const { data, width } = source
  let left = rx + rw,
    right = rx,
    top = ry + rh,
    bottom = ry
  for (let y = ry; y < ry + rh; ++y)
    for (let x = rx; x < rx + rw; ++x) {
      if (data[(x + y * width) * 4 + 3] < 160) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  const sw = right - left + 1,
    sh = bottom - top + 1
  if (sw < 1 || sh < 1) throw Error('Empty sprite in ' + rect)
  const w = size > 0 ? size : Math.round((-size * sw) / sh)
  const h = size < 0 ? -size : Math.round((size * sh) / sw)
  const out = new PNG({ width: w, height: h })
  for (let y = 0; y < h; ++y)
    for (let x = 0; x < w; ++x) {
      let a = 0,
        r = 0,
        g = 0,
        b = 0,
        total = 0
      const x0 = left + ((x + 0.5) * sw) / w,
        y0 = top + ((y + 0.5) * sh) / h
      for (let j = Math.floor((y * sh) / h) + top; j < Math.floor(((y + 1) * sh) / h) + top; ++j) {
        for (let i = Math.floor((x * sw) / w) + left; i < Math.floor(((x + 1) * sw) / w) + left; ++i) {
          const k = (i + j * width) * 4
          const weight =
            (1 - Math.min(0.99, (Math.abs(i + 0.5 - x0) * 1.8 * w) / sw)) *
            (1 - Math.min(0.99, (Math.abs(j + 0.5 - y0) * 1.8 * h) / sh))
          const aw = weight * data[k + 3]
          total += weight
          a += aw
          r += aw * data[k]
          g += aw * data[k + 1]
          b += aw * data[k + 2]
        }
      }
      const ix = (y * w + x) * 4
      if (a > 110 * total) {
        out.data[ix] = Math.round(r / a)
        out.data[ix + 1] = Math.round(g / a)
        out.data[ix + 2] = Math.round(b / a)
        out.data[ix + 3] = 255
      }
    }
  return out
}

export function makeAtlas() {
  const frames = []
  for (const [file, n, names, sizes, rects] of sheets) {
    const src = PNG.sync.read(fs.readFileSync('assets/art/' + file + '.png'))
    nameList(names).forEach((name, i) => {
      const l = Math.round(((i % n) * src.width) / n),
        t = Math.round((Math.floor(i / n) * src.height) / n)
      const box = rects?.[i] || [
        l,
        t,
        Math.round((((i % n) + 1) * src.width) / n) - l,
        Math.round(((Math.floor(i / n) + 1) * src.height) / n) - t,
      ]
      frames.push([name, raster(src, box, sizes[i])])
    })
  }
  frames.sort((a, b) => b[1].height - a[1].height)
  const coords = {},
    width = 640
  let x = 1,
    y = 1,
    row = 0
  for (const [name, spr] of frames) {
    if (x + spr.width + 1 > width) {
      y += row + 2
      x = 1
      row = 0
    }
    coords[name] = [x, y, spr.width, spr.height]
    x += spr.width + 2
    row = Math.max(row, spr.height)
  }
  const image = new PNG({ width, height: y + row + 1 })
  for (const [name, spr] of frames) {
    const [dx, dy, w, h] = coords[name]
    PNG.bitblt(spr, image, 0, 0, w, h, dx, dy)
  }
  return { coords, png: PNG.sync.write(image) }
}
