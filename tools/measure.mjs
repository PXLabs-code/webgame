import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const t = Date.now()
  await page.goto(pathToFileURL('output/test.html').href)
  await page.waitForSelector('#loading', { state: 'hidden' })
  console.log('Cold start', Date.now() - t, 'ms')
  const stats = await page.evaluate(async () => {
    const game = testGame
    const perf = {}
    for (const [name, day, time, map, x, y] of [
      ['field', 1, 420, 'valley', 20.5, 17.5],
      ['rain', 3, 720, 'valley', 16.5, 16.5],
      ['festival', 7, 1190, 'valley', 29, 22],
      ['cave', 7, 1200, 'cave', 13, 14],
      ['cabin', 7, 910, 'cabin', 7, 6],
    ]) {
      const s = game.s
      s.day = day
      s.minute = time
      s.map = map
      s.player.x = x
      s.player.y = y
      game.reset()
      const marks = []
      const render = game.r.render.bind(game.r)
      const fn = (...args) => {
        const start = performance.now()
        render(...args)
        marks.push(performance.now() - start)
      }
      game.r.render = fn
      await new Promise(resolve => requestAnimationFrame(resolve))
      const first = marks[0],
        start = performance.now()
      await new Promise(resolve => setTimeout(resolve, 1250))
      const fps = (marks.length * 1000) / (performance.now() - start)
      marks.shift()
      marks.sort((a, b) => a - b)
      perf[name] = {
        first,
        renderHz: Math.round(fps),
        median: marks[Math.floor(marks.length / 2)]?.toFixed(1),
        p95: marks[Math.floor(marks.length * 0.95)]?.toFixed(1),
      }
      game.r.render = render
    }
    return perf
  })
  console.table(stats)
} finally {
  await browser.close()
}
