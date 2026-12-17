// node tools/arsenal.mjs [--out DIRECTORY] [--grid] [--gold] [--only pulse,lance]   (requires Playwright)
// Print the four guns as flat-shaded studio plates: right and left side
// profiles, a three-quarter view, a rear view and a muzzle view that shows
// the open bore. Each paint gets its own flat colour so parts and joins are
// easy to read. --grid adds a 50 mm grid through the palm on the side view.
// Writes to .playwright/arsenal unless --out names another folder.
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { createServer } from 'vite'

const { values } = parseArgs({ options: { out: { type: 'string' }, grid: { type: 'boolean' }, only: { type: 'string' }, gold: { type: 'boolean' } } })
const { chromium } = createRequire(import.meta.url)('playwright')
const root = fileURLToPath(new URL('../', import.meta.url))
const out = resolve(values.out ?? root + '.playwright/arsenal')
const kinds = values.only?.split(',') ?? ['pulse', 'stream', 'scatter', 'lance']
const views = {
  side: [0, -Math.PI / 2, 0],
  left: [0, Math.PI / 2, 0],
  quarter: [.18, -.62, 0],
  rear: [.22, -.42, 0],
  muzzle: [.1, Math.PI - .32, 0],
}

async function studio(grid) {
  const { T, makeRelic } = await import('/arsenal.js')
  const renderer = new T.WebGPURenderer({ antialias: true, forceWebGL: true })
  await renderer.init()
  const scene = new T.Scene()
  scene.background = new T.Color('#b7c0c9')
  scene.add(new T.HemisphereLight('#ffffff', '#6b7078', 1.6))
  const sun = new T.DirectionalLight('#ffffff', 2.2)
  sun.position.set(-.4, 1, .8)
  scene.add(sun)
  const fill = new T.DirectionalLight('#ffffff', .8)
  fill.position.set(.6, -.2, -1)
  scene.add(fill)
  const lights = [...scene.children]
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .01, 20)
  // Paint values from relics.js mapped to readable studio colours.
  const palette = [
    [-30, '#2a3a4c'], [-24, '#7a4a2a'], [-20, '#8f5a33'], [-16, '#b58a45'], [-13, '#9aa3ad'], [-12, '#7d8791'],
    [-10, '#c9a24c'], [-6, '#b9bec4'], [-3, '#e9e4d6'], [-1, '#9ad1b5'], [.16, '#141518'],
    [.43, '#2b2e34'], [.87, '#555d69'], [1.46, '#355068'], [2.7, '#e6e9ee'],
  ]
  const colour = v => {
    let best = palette[0]
    for (const p of palette) if (Math.abs(p[0] - v) < Math.abs(best[0] - v)) best = p
    return new T.Color(best[1])
  }
  window.plate = ({ kind, view, size, grid: lines, gilded }) => {
    const model = makeRelic(kind, false, true, gilded)
    const group = new T.Group()
    for (const mesh of model.children) {
      const geo = mesh.geometry.clone()
      const facet = geo.getAttribute('facet')
      const colours = new Float32Array(facet.count * 3)
      for (let i = 0; i < facet.count; i++) colour(facet.getX(i)).toArray(colours, i * 3)
      geo.setAttribute('color', new T.BufferAttribute(colours, 3))
      geo.computeVertexNormals()
      const mat = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .62, metalness: .1, side: T.FrontSide })
      group.add(new T.Mesh(geo, mat))
    }
    scene.clear()
    scene.add(...lights)
    group.rotation.set(...view, 'YXZ')
    scene.add(group)
    if (grid && lines) {
      // 50 mm grid in the prop's own side plane, origin at the palm.
      const lines = new T.Group()
      const mat = new T.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .35 })
      for (let i = -16; i <= 6; i++) {
        const g = new T.BufferGeometry().setFromPoints([new T.Vector3(0, -.15, i * .05), new T.Vector3(0, .2, i * .05)])
        lines.add(new T.Line(g, i === 0 ? new T.LineBasicMaterial({ color: '#ff3020' }) : mat))
      }
      for (let j = -3; j <= 4; j++) {
        const g = new T.BufferGeometry().setFromPoints([new T.Vector3(0, j * .05, -.8), new T.Vector3(0, j * .05, .3)])
        lines.add(new T.Line(g, j === 0 ? new T.LineBasicMaterial({ color: '#ff3020' }) : mat))
      }
      lines.position.x = .06
      group.add(lines)
    }
    const box = new T.Box3().setFromObject(group, true)
    const centre = box.getCenter(new T.Vector3())
    const extent = box.getSize(new T.Vector3())
    camera.position.set(centre.x, centre.y, centre.z + 5)
    camera.lookAt(centre)
    const half = Math.max(extent.x, extent.y * size[0] / size[1]) * .54
    camera.left = -half; camera.right = half
    camera.top = half * size[1] / size[0]; camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    renderer.setSize(...size)
    renderer.render(scene, camera)
    return renderer.domElement.toDataURL('image/png').split(',')[1]
  }
}

const server = await createServer({
  root, logLevel: 'error', server: { host: '127.0.0.1', hmr: false },
  plugins: [{
    name: 'arsenal',
    resolveId(id) { if (id === '/arsenal.js') return id },
    load(id) {
      if (id === '/arsenal.js') return `export * as T from 'three/webgpu'\nexport {makeRelic} from '/src/relics.js'`
    },
  }],
})
let browser
try {
  await mkdir(out, { recursive: true })
  await server.listen()
  const executablePath = process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
  browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage()
  page.on('console', m => { if (m.type() === 'error') console.error(m.text()) })
  page.on('pageerror', e => console.error(e.message))
  await page.route('**/arsenal.html', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Arsenal</title>' }))
  await page.goto(server.resolvedUrls.local[0] + 'arsenal.html')
  await page.evaluate(studio, !!values.grid)
  for (const kind of kinds) {
    for (const [name, view] of Object.entries(views)) {
      const size = name === 'muzzle' || name === 'rear' ? [480, 480] : [1200, 560]
      const png = await page.evaluate(p => window.plate(p), { kind, view, size, grid: name === 'side', gilded: !!values.gold })
      await writeFile(`${out}/${kind}-${name}.png`, Buffer.from(png, 'base64'))
    }
    console.log(kind)
  }
} finally {
  await browser?.close()
  await server.close()
}
