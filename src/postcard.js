import { Renderer } from './renderer.js'
import { canvas, frame, box, oval } from './pixel.js'
import { region } from './world.js'
import { seasonOf, SEASONS, yearOf, dayOf, timeText, weather, WEATHER } from './data.js'

// Postcards are rendered from the live world, with their own camera and no HUD.
// A separate canvas avoids changing the player's zoom, hit tests or animation.
const viewports = { valley: [576, 336], cabin: [360, 264], cave: [492, 324], glass: [408, 312] }
const stamps = [
  ['strawberry', '#bb5257', '#ffdeda'],
  ['sunflower', '#49764b', '#d9f3c3'],
  ['pumpkin', '#ad5331', '#ffe3ad'],
  ['lamp3', '#415d8e', '#d2edff'],
]
function stamp(g, art, season, x, y) {
  const [id, ink, paper] = stamps[season]
  frame(g, x, y, 46, 50, '#fffcf2', '#baa686')
  for (let i = 2; i < 46; i += 4) {
    box(g, x + i, y, 2, 2, '#f9efd8')
    box(g, x + i, y + 48, 2, 2, '#f9efd8')
  }
  for (let i = 2; i < 50; i += 4) {
    box(g, x, y + i, 2, 2, '#f9efd8')
    box(g, x + 44, y + i, 2, 2, '#f9efd8')
  }
  frame(g, x + 4, y + 4, 38, 42, paper, ink)
  const dim = art.size(id)
  art.draw(g, id, x + 23, y + 40, Math.min(29 / dim.w, 31 / dim.h))
  const u = x - 7,
    v = y + 31
  g.globalAlpha = 0.82
  oval(g, u, v, 16, 16, ink)
  oval(g, u, v, 14, 14, '#fcf4e0')
  oval(g, u, v, 12, 12, ink)
  oval(g, u, v, 11, 11, '#fcf4e0')
  g.fillStyle = ink
  g.font = '18px Pixel'
  g.textAlign = 'center'
  g.fillText(SEASONS[season], u, v + 6)
  const waves = g.canvas.width < 365 ? 19 : 41
  for (let i = 0; i < waves; i++)
    for (const offset of [-5, 0, 5]) {
      box(g, u - 14 - waves + i, v + Math.sin(i * 0.21) * 2 + offset, 1, 1, ink)
    }
  g.globalAlpha = 1
}
function printCard(g, s, art, photo) {
  const w = g.canvas.width,
    h = g.canvas.height
  const season = seasonOf(s.day)
  const place = region(s.map, s.player.x, s.player.y)
  const title = place === '栗风农场' ? s.identity.farm : place
  const date =
    '第 ' +
    yearOf(s.day) +
    ' 年 · ' +
    SEASONS[season] +
    ' ' +
    dayOf(s.day) +
    ' 日   ' +
    timeText(s.minute) +
    '   ' +
    WEATHER[weather(s.day)]
  frame(g, 0, 0, w, h, '#f9efd8', '#bc9e74')
  frame(g, 10, 10, w - 20, h - 73, '#fffdf4', '#745638')
  g.drawImage(photo, 12, 12)
  const signature = s.identity.name + '的农场手记'
  const textWidth = w - (w < 365 ? 116 : 138)
  g.font = '24px Pixel'
  g.textAlign = 'left'
  const gap = Math.ceil(g.measureText(title).width)
  g.font = '12px Pixel'
  const stacked = gap + 10 + g.measureText(signature).width > textWidth
  g.fillStyle = '#492f21'
  g.font = '24px Pixel'
  g.fillText(title, 15, h - (stacked ? 37 : 34), textWidth)
  g.font = '12px Pixel'
  g.fillStyle = '#724d37'
  g.fillText(signature, stacked ? 16 : gap + 26, h - (stacked ? 22 : 34), textWidth)
  g.fillText(date, 16, h - (stacked ? 7 : 16), textWidth)
  stamp(g, art, season, w - 59, h - 57)
}
export function renderPostcard(game, el, opts) {
  const { s, art, r } = game
  const [width, height] = viewports[s.map]
  const scale = opts.near ? 0.75 : 1
  const w = Math.round(width * scale),
    h = Math.round(height * scale)
  const shot = document.createElement('canvas')
  const lens = new Renderer(shot, art, { w, h, farmer: opts.farmer })
  lens.season = r.season
  lens.grounds = r.grounds
  lens.plotLayer = r.plotLayer
  lens.birds = r.birds?.map(b => ({ ...b }))
  lens.render(s, { elapsed: game.elapsed }, 0)
  const mat = opts.frame ? canvas(w + 24, h + 75) : null
  if (mat) printCard(mat, s, art, shot)
  const printed = mat?.canvas || shot
  const multiplier = Math.ceil(1440 / printed.width)
  el.width = printed.width * multiplier
  el.height = printed.height * multiplier
  const g = el.getContext('2d')
  g.imageSmoothingEnabled = false
  g.drawImage(printed, 0, 0, el.width, el.height)
  el.setAttribute(
    'aria-label',
    (opts.frame ? '像素明信片' : '无边框风景') + '，' + el.width + ' × ' + el.height,
  )
}
export function savePostcard(el, s) {
  const link = document.createElement('a')
  link.download = s.identity.farm + '-第' + s.day + '天-' + timeText(s.minute).replace(':', '') + '.png'
  link.href = el.toDataURL('image/png')
  document.body.append(link)
  link.click()
  link.remove()
}
