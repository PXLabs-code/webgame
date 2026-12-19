import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { makeAtlas } from './sheets.mjs'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
fs.mkdirSync('output', { recursive: true })
const { png, coords } = makeAtlas()
fs.writeFileSync('output/sprites.png', png)
if (process.argv.includes('--atlas')) process.exit(0)
const read = p => fs.readFileSync(p, 'utf8')
const embed = p => fs.readFileSync(p).toString('base64')
const licences = fs
  .readdirSync('assets/fonts', { recursive: true })
  .filter(s => s.endsWith('.txt'))
  .map(s => read(path.join('assets/fonts', s)))
  .concat(read('assets/VoltAgent-LICENSE.txt'))
  .join('\n\n')
const css = read('src/ui.css')
  .replace('PIXEL_FONT', embed('assets/fonts/FusionPixel.woff2'))
  .replace(
    'PLEX_FONT',
    embed('node_modules/@fontsource-variable/ibm-plex-sans/files/ibm-plex-sans-latin-wght-normal.woff2'),
  )
const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  write: false,
  target: 'es2020',
  minify: true,
  legalComments: 'inline',
  define: {
    __SPRITES__: JSON.stringify(coords),
    __ATLAS__: JSON.stringify('data:image/png;base64,' + png.toString('base64')),
    __TEST__: String(process.argv.includes('--test')),
  },
})
const html = read('src/shell.html')
  .replace('/* STYLES */', () => css)
  .replace('/* SCRIPT */', () => result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
  .replace(
    '<!-- RIGHTS -->',
    () =>
      '<script type="text/plain" id="licenses">\n' +
      licences.replace(/<\/script/gi, '<\\/script') +
      '\n</script>',
  )
const file = process.argv.includes('--test') ? 'output/test.html' : 'index.html'
fs.writeFileSync(file, html)
console.log(
  file + ' · ' + Math.round(Buffer.byteLength(html) / 1024) + ' KiB · ' + Object.keys(coords).length + ' 帧',
)
