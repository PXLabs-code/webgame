import { loadArt } from './pixel.js'
import { Game } from './game.js'

async function start() {
  const art = await loadArt()
  const g = new Game(art)
  const icon = document.createElement('link')
  icon.rel = 'icon'
  icon.href = art.icon('hedgehog')
  document.head.appendChild(icon)
  if (__TEST__) window.testGame = g
  document.querySelector('#loading').hidden = true
}
start().catch(error => {
  console.error(error)
  document.querySelector('#loading').textContent = '农场载入失败，请重新打开文件。' + error.message
})
