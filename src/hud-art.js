import { canvas, box, oval, line, sparkle } from './pixel.js'

// Pixel-cut panels use a small nine-slice frame so labels remain native text.
function woodFrame(kind) {
  const g = canvas(40, 40)
  function layer(i, r, c) {
    for (let y = i; y < 40 - i; y++) {
      const d = Math.min(y - i, 39 - i - y)
      const cut = d === 0 ? r : d < r ? Math.max(1, r - d - 1) : 0
      box(g, i + cut, y, 40 - 2 * i - 2 * cut, 1, c)
    }
  }
  const dark = '#4c2924',
    lo = '#8f472b',
    mid = '#cf7739',
    light = '#f2ac56',
    gold = '#ffd477'
  layer(0, 4, dark)
  layer(1, 3, lo)
  layer(2, 2, light)
  layer(3, 1, mid)
  layer(4, 1, '#a7572e')
  box(g, 4, 1, 32, 1, gold)
  box(g, 2, 2, 36, 1, light)
  box(g, 1, 4, 1, 30, '#ed9843')
  box(g, 3, 5, 1, 29, '#e6923c')
  box(g, 4, 36, 32, 1, '#d57b3d')
  box(g, 3, 37, 34, 1, '#a65830')
  box(g, 5, 38, 30, 1, '#733623')
  box(g, 37, 5, 1, 30, '#e29146')
  box(g, 36, 6, 1, 26, '#ac5e2f')
  box(g, 12, 3, 6, 1, '#b96230')
  box(g, 26, 3, 8, 1, '#e79442')
  if (kind === 'cream') {
    layer(4, 1, '#7d3f29')
    layer(5, 1, '#ebb46a')
    layer(6, 0, '#ffe5a7')
    box(g, 6, 7, 28, 27, '#fff0bd')
    box(g, 7, 34, 26, 1, '#ffdb8f')
    box(g, 6, 6, 28, 1, '#ffd48b')
  } else if (kind === 'active') {
    layer(1, 3, '#b64518')
    layer(2, 2, '#ff7529')
    layer(3, 1, '#ffca44')
    layer(4, 1, '#fff08a')
    layer(5, 1, '#e28631')
    layer(6, 0, '#ffce64')
    box(g, 7, 7, 26, 26, '#ffe28b')
  } else if (kind === 'tool') {
    layer(1, 2, '#ad5c33')
    layer(2, 1, '#f1ad58')
    layer(3, 1, '#ffe6a4')
    layer(4, 1, '#ffeeb6')
    box(g, 4, 35, 32, 1, '#f8c274')
    box(g, 3, 36, 34, 1, '#de8c46')
  } else if (kind === 'tag') {
    layer(1, 3, '#e69846')
    layer(2, 2, '#ffc875')
    layer(3, 1, '#ffe9ac')
    layer(4, 0, '#fff0bf')
    box(g, 4, 36, 32, 1, '#f6c978')
  } else {
    layer(4, 1, '#733725')
    layer(5, 1, '#8e492c')
  }
  if (kind === 'bar' || kind === 'cream')
    for (const x of [3, 36])
      for (const y of [3, 36]) {
        box(g, x - 1, y - 1, 3, 3, '#804022')
        box(g, x - 1, y - 1, 2, 2, '#ffdd86')
        box(g, x, y, 1, 1, '#d58643')
      }
  return g.canvas.toDataURL()
}

export function decorate() {
  const root = document.documentElement.style
  for (const kind of ['cream', 'tool', 'tag', 'bar', 'active'])
    root.setProperty('--' + kind + '-frame', 'url(' + woodFrame(kind) + ')')
}
export function sky(g, kind, season = 0, night = false) {
  const w = g.canvas.width,
    h = g.canvas.height
  const rain = kind === 'rain',
    snow = kind === 'snow',
    gray = rain || kind === 'cloud' || snow
  const bands = night
    ? ['#21335a', '#2b4676', '#47568a', '#626499']
    : gray
      ? ['#6993bd', '#83adce', '#acccd8', '#d1ddd7']
      : ['#4799e0', '#64bdf0', '#84d6f9', '#b4e7fb']
  for (let i = 0; i < 4; i++) box(g, 0, (h * i) / 4, w, Math.ceil(h / 4) + 1, bands[i])
  const x = Math.floor(w * 0.45),
    y = Math.round(h * 0.38)
  if (night) {
    oval(g, x, y, 5, 5, '#fffab1')
    oval(g, x + 2, y - 2, 4, 4, bands[1])
    for (let j = 0; j < 7; j++) box(g, (7 * j + 1) % w, (j * 17) % (h * 0.64), 1, 1, '#fffdda')
    sparkle(g, w - 7, 7, 0)
  } else if (!rain && !snow) {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      line(
        g,
        x + Math.cos(a) * 7,
        y + Math.sin(a) * 7,
        x + Math.cos(a) * 8,
        y + Math.sin(a) * 8,
        '#ffda44',
        1,
      )
    }
    oval(g, x, y, 5, 5, '#ff9624')
    oval(g, x, y - 1, 4, 4, '#ffe052')
    box(g, x - 2, y - 4, 4, 1, '#fff6b4')
    box(g, x - 3, y - 3, 2, 1, '#fff6b4')
  }
  function puff(px, py, c) {
    box(g, px - 7, py, 15, 2, c)
    box(g, px - 5, py - 2, 10, 2, c)
    box(g, px - 2, py - 4, 5, 2, c)
  }
  const cx = rain || snow ? x + 1 : w - 5
  puff(cx, y + 3, '#9abad9')
  puff(cx, y + 2, gray ? '#eef1ee' : '#fffdf1')
  if (gray) {
    puff(4, y + 4, '#c3dbeb')
    puff(4, y + 3, '#eef8ff')
    if (rain || snow)
      for (let j = 0; j < 4; j++) {
        if (snow) sparkle(g, 6 + j * 4, y + 6 + (j % 2) * 2, 0)
        else line(g, 7 + j * 4, y + 5, 6 + j * 4, y + 7, '#2165aa')
      }
  }
  const p = night
    ? ['#354266', '#233d4a', '#30575e']
    : [
        ['#7ac746', '#50a645', '#aad54c'],
        ['#59b963', '#428950', '#8bce4b'],
        ['#d8974f', '#bb7042', '#f8be48'],
        ['#cff1ff', '#85b2d8', '#e5f8ff'],
      ][season]
  for (let i = 0; i < w; i++) {
    box(g, i, h - 6 + Math.round(Math.sin(i * 0.28) * 1.5), 1, 9, p[0])
    box(g, i, h - 4 + Math.round(Math.cos(i * 0.25 - 1) * 1.8), 1, 8, p[1])
    box(g, i, h - 2 + Math.round(Math.cos(i * 0.18 + 1) * 1.6), 1, 5, p[2])
  }
}
export function portrait(g, art, outfit = '') {
  g.imageSmoothingEnabled = false
  sky(g, 'sun')
  art.draw(g, outfit + 'front1', 18, 48, 1.19)
}
export function glyph(id) {
  const g = canvas(14, 16)
  if (id === 'bolt') {
    const rows = [
      '        xxx',
      '       xyyx',
      '      xyyx',
      '     xyyx',
      '    xyywx',
      '   xyyyxxxxxx',
      '  xwwyyyyyyoX',
      '  xxxxoyyyoX',
      '     xyyyox',
      '    xyyyox',
      '    xyyox',
      '   xyyox',
      '   xyox',
      '  xyox',
      '  xxx',
    ]
    const p = { x: '#733d23', X: '#733d23', y: '#ffce2c', w: '#fff5ae', o: '#ff9a18' }
    rows.forEach((row, y) =>
      Array.from(row).forEach((c, x) => {
        if (c !== ' ') box(g, x, y, 1, 1, p[c])
      }),
    )
  } else if (id === 'clock') {
    oval(g, 7, 8, 6, 6, '#71351e')
    oval(g, 7, 8, 5, 5, '#e3953b')
    oval(g, 7, 8, 4, 4, '#fff8d0')
    box(g, 7, 5, 1, 4, '#763f27')
    box(g, 7, 8, 3, 1, '#763f27')
  } else if (id === 'leaf') {
    line(g, 2, 14, 7, 8, '#426721', 2)
    for (let i = 0; i < 7; i++) {
      const w = [4, 7, 9, 9, 8, 7, 5][i],
        x = [9, 6, 4, 4, 4, 4, 5][i]
      box(g, x, 3 + i, w, 1, '#355022')
      if (i !== 0 && i !== 6) box(g, x + 1, 3 + i, w - 2, 1, i < 4 ? '#9ccf42' : '#5aa332')
    }
    line(g, 4, 10, 10, 5, '#356326')
  }
  return g.canvas.toDataURL()
}
