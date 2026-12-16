// Run from any directory. Review real, unmodified frames from the normal Play path.
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const { values } = parseArgs({ options: {
  local: { type: 'boolean' },
  quality: { type: 'string', default: 'auto' },
  out: { type: 'string' },
  help: { type: 'boolean', short: 'h' },
} })
if (values.help) {
  console.log(`node tools/compare-art.mjs [--local] [--quality high|medium|low|auto] [--out DIRECTORY]
Defaults to automatic graphics on live GitHub Pages. For --local run npm run package first.
Requires Playwright and Chromium. CHROMIUM_PATH selects a custom executable.
Open side-by-side.png to inspect the reference (left) and game (right).
The 16:9 detail-sheet.png also shows the same 1.5× crop of each frame.`)
  process.exit(0)
}
const { quality, local } = values
if (!['high','medium','low','auto'].includes(quality)) throw Error('Unknown graphics quality')
const root = fileURLToPath(new URL('../', import.meta.url))
const reference = 'docs/art/rooftop-red-ink.png'
const html = join(root, 'dist/Last-Shot.html')
if (local && !existsSync(html)) throw Error('Run npm run package before using --local')
const date = new Date().toISOString().replaceAll(':','-')
const source = local ? 'http://localhost/Last-Shot.html' : 'https://cktang88.github.io/super-shot/?compare=' + date
const out = values.out ? resolve(values.out) : join(root,'.playwright/compare-art',(local ? 'local-' : 'live-') + date)
const viewport = { width: 960, height: 540 }
const sha256 = data => createHash('sha256').update(data).digest('hex')
const art = await readFile(join(root,reference))
const { chromium } = createRequire(import.meta.url)('playwright')
const executablePath = process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, reducedMotion: 'reduce' })
  // Supply the standalone build directly. This also works on browsers that
  // disallow file URLs and requires no separate development server.
  // The standalone bundle exceeds Chromium's inspector body cache. Hash
  // exactly the same bytes that we give the browser in the local route.
  const bundle = local ? await readFile(html) : null
  if (local) await page.route(source, route => route.fulfill({ body: bundle, contentType: 'text/html' }))
  const errors = []
  page.setDefaultTimeout(180_000)
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => {
    if (msg.type()==='error' || msg.text().includes('THREE.TSL:')) errors.push(msg.text())
  })
  await page.addInitScript(q => {
    localStorage.setItem('last-shot', JSON.stringify({quality:q, muted:true, tutorialComplete:true, events:false}))
    // Keep native browser timestamps and real draws. Once seven paints have
    // passed after the entrance, hold this tab on that frame so that slow
    // software rasterizers don't queue extra draws during readback.
    const request = window.requestAnimationFrame.bind(window)
    let first, previous, paints = 0
    window.requestAnimationFrame = callback => request(now => {
      if (window.captureReady) return
      if (document.body?.dataset.mode === 'play') {
        first ??= now
        if (now-first >= 5500 && now !== previous) paints++
        previous = now
      }
      callback(now)
      if (paints >= 7) window.captureReady = true
    })
    // Trigger the ordinary Play button as soon as its handlers are installed.
    // This avoids compiling a second animated scene on software renderers.
    document.addEventListener('DOMContentLoaded', () => {
      document.querySelector('#menu [data-act="play"]').click()
    }, {once:true})
  }, quality)
  console.log('Loading', source)
  const response = await page.goto(source, { waitUntil: 'domcontentloaded' })
  if (!response?.ok()) throw Error('Source unavailable ' + response?.status())
  const buildHash = sha256(bundle ?? await response.body())
  await page.evaluate(async () => { await document.fonts.ready })
  console.log('Opening Rooftop Level 1 at', quality)
  await page.waitForFunction(() => window.captureReady || document.body.dataset.panel === 'error',
    null, {polling:250,timeout:300_000})
  if (!await page.locator('#hud').isVisible()) throw Error('Renderer failed. ' + errors.join('\n'))
  const frame = await page.screenshot()
  const info = await page.evaluate(() => ({
    mode: document.body.dataset.mode,
    level: document.querySelector('#place').textContent,
    backend: document.querySelector('#world').getContext('webgl2') ? 'WebGL2' : 'WebGPU',
  }))
  if (info.mode!=='play' || !/rooftop.*level 1/i.test(info.level)) throw Error('Unexpected screen ' + JSON.stringify(info))
  await page.close()

  // Composite offline in a blank tab, so the game never sees the reference.
  const sheet = await browser.newPage()
  const images = await sheet.evaluate(async ({ width, height, art, frame }) => {
    const canvas = document.createElement('canvas')
    canvas.width = width * 2
    canvas.height = height
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    for (const [index, png] of [art, frame].entries()) {
      const image = new Image()
      image.src = 'data:image/png;base64,' + png
      await image.decode()
      ctx.drawImage(image, index * width, 0, width, height)
    }
    const pair = canvas.toDataURL().split(',')[1]
    const panels = ctx.getImageData(0,0,width*2,height)
    const left = ctx.getImageData(0,0,width,height)
    // The same 640×360 window from each frame covers face to boots and
    // foreground hand. Preserve the uncropped pair above it for context.
    canvas.height = height * 2
    ctx.putImageData(panels,0,0)
    for (const x of [0,width]) ctx.drawImage(canvas,x+200,155,640,360,x,height,width,height)
    const detail = canvas.toDataURL().split(',')[1]
    canvas.width = width
    canvas.height = height
    ctx.putImageData(left,0,0)
    return { pair, detail, left: canvas.toDataURL().split(',')[1] }
  }, { ...viewport, art: art.toString('base64'), frame: frame.toString('base64') })

  const report = { source, buildHash, reference, referenceHash: sha256(art), viewport,
    quality, ...info, browser: browser.version(), left: 'reference.png', right: 'game.png', errors }
  await mkdir(out, {recursive:true})
  await Promise.all([
    writeFile(join(out, 'game.png'), frame),
    writeFile(join(out, 'reference.png'), Buffer.from(images.left, 'base64')),
    writeFile(join(out, 'side-by-side.png'), Buffer.from(images.pair, 'base64')),
    writeFile(join(out, 'detail-sheet.png'), Buffer.from(images.detail, 'base64')),
    writeFile(join(out, 'review.json'), JSON.stringify(report,null,2)+'\n'),
  ])
  console.log(info.backend, '· Reference left, game right ·', join(out,'side-by-side.png'))
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
}
