import fs from 'node:fs'
import { build } from 'esbuild'
const read = (p) => fs.readFileSync(p, 'utf8')
const crew = JSON.parse(read('src/crew.json'))
const lines = JSON.parse(read('src/dialogue.json'))
for(const [id,[speaker,text,seconds]] of Object.entries(lines)){
  if(!crew[speaker] || !text || !(seconds>0)) throw Error('Invalid dialogue '+id)
}
const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  write: false,
  minify: true,
  target: 'es2020',
  legalComments: 'inline',
  define: { TEST: String(process.argv.includes('--test')) },
})
const html = read('src/page.html')
  .replace('/* BUNDLE_CSS */', () => read('src/ui.css'))
  .replace('@ART', () => fs.readFileSync('output/imagegen/convoy.png').toString('base64'))
  .replace('@GAME', () => result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
  .replace('@LICENSE', () => read('node_modules/three/LICENSE'))
if (
  !html.includes('url(data:image/png;base64,iVBOR') ||
  html.includes('@GAME') ||
  !html.includes('The MIT License')
) {
  throw new Error('Incomplete release. Check template markers and embedded assets.')
}
fs.writeFileSync(process.argv.includes('--test') ? 'tests/test.html' : 'index.html', html)
