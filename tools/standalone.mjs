import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname } from 'node:path'

// Bundle the production HTML without external fetches, including level cards
// that only become visible when the player opens the arena selector.
const read = name => readFileSync('dist'+name,'utf8')
const mime = {'.mp3':'audio/mpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff'}
const data = path => 'data:'+mime[extname(path)]+';base64,'+readFileSync('dist'+path).toString('base64')
let page = read('/index.html')
const css = page.match(/<link rel="stylesheet" [^>]*href="([^"]+)">/)
const js = page.match(/<script type="module" [^>]*src="([^"]+)"><\/script>/)
if (!js || !css) throw new Error('Expected one stylesheet and one module')
const styles = read(css[1]).replace(/\/assets\/[\w.-]+\.woff2?/g,data)
const code = read(js[1]).replace(/\/arena-\d+\.webp/g,data).replace(/<\/script/gi,'<\\/script')
page = page.replace(js[0],'').replace(css[0],()=>'<style>'+styles+'</style>')
  .replace(/<link rel="preload"[^>]+>/g,'')
  .replace(/\/(last\.svg|title\.svg)/g,data)
  .replace('</body>',()=>'<script type="module">'+code+'</script></body>')
// Keep the hosted page small. Only the selected location is requested.
// Preserve content hashes in the URLs for returning players and old tabs.
const music = /\/assets\/[\w.-]+\.mp3/g
const files = new Set(page.match(music))
if (files.size !== 10) throw new Error('Expected all ten location tracks')
mkdirSync('dist/pages/assets',{recursive:true})
for (const file of files) copyFileSync('dist'+file, 'dist/pages'+file)
const online = page.replace(music, file => '.'+file)
page = page.replace(music, data)
if (page.includes('/assets/') || page.includes('src="/arena-')) throw new Error('Missing inline asset')
const notices = read('/third-party.txt').replaceAll('--','–')
writeFileSync('dist/pages/.nojekyll','')
writeFileSync('dist/pages/index.html',online+'\n<!--\n'+notices+'\n-->\n')
writeFileSync('dist/Last-Shot.html',page+'\n<!--\n'+notices+'\n-->\n')
console.log('Created dist/pages/ and dist/Last-Shot.html')
