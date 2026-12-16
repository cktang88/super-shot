// node tools/gear-art.mjs   (requires Playwright, as do the other visual reviews)
// Print the live pickup models to cropped, transparent compendium plates.
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const { chromium }=createRequire(import.meta.url)('playwright')
const dest=new URL('../src/art/compendium/',import.meta.url)
const poses={
  pulse:[.23,1.19,-.33], stream:[.25,1.16,-.29], scatter:[.24,1.23,-.26], lance:[.22,1.19,-.27],
  saber:[.24,1.18,-.34], maul:[.14,1.12,-.36], disc:[-.5,-.35,-.15], shard:[2,.12,.55],
  mug:[2,.11,.24], phone:[.88,.61,.18], stapler:[.46,1.09,-.49],
  can:[1.95,.11,-.32], brick:[.68,-1.28,-.53], book:[.79,.46,-.07],
}
const gold=['pulse','stream','scatter','lance','saber','maul']

async function studio() {
  const {T,makeRelic,normalView,vec3,smoothstep,attribute}=await import('/gallery.js')
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,10)
  camera.position.z=5
  const renderer=new T.WebGPURenderer({alpha:true})
  renderer.setClearColor(0,0)
  await renderer.init()

  // Decode the same enamel and foil separation as the print shader. The
  // catalog uses a transparent paper edge so thumbnails also work as masks.
  const steel=[[9,9,13],[44,42,50],[92,97,106],[166,171,174],[255,248,226]]
  const foil=[[48,19,3],[133,64,6],[221,149,28],[255,210,83],[255,251,198]]
  const vermilion=[[13,6,10],[92,18,18],[184,32,29],[240,106,75],[255,248,226]]
  const fills=new Map()
  // The world normally supplies bounced light. Add a cool side panel
  // here to pick out dark shapes and a sharp strip on curved surfaces.
  function fill(mesh) {
    const ink=mesh.material
    if(!fills.has(ink)) {
      const mat=ink.clone()
      const grade=attribute('facet','float').abs().clamp(.035,1)
      const wall=smoothstep(-.6,1,normalView.dot(vec3(-.77,.14,.60)))
      const sheen=smoothstep(.02,.07,normalView.x.add(normalView.y.mul(.25)).sub(.54).abs()).oneMinus()
      const light=wall.mul(.085).add(sheen.mul(.22)).mul(grade)
      mat.colorNode=ink.colorNode.add(light)
      fills.set(ink,mat)
    }
    mesh.material=fills.get(ink)
  }
  const source=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
  const out=document.createElement('canvas').getContext('2d')
  window.printGear=({kind,pose,gold})=>{
    const model=makeRelic(kind,false,true,gold)
    if(!gold) model.children.forEach(fill)
    model.rotation.set(...pose,'ZXY')
    scene.add(model)
    const box=new T.Box3().setFromObject(model,true)
    model.position.sub(box.getCenter(new T.Vector3()))
    const size=box.getSize(new T.Vector3())
    // 2x supersampling, preserving three transparent pixels on each side.
    const scale=1388/Math.max(size.x,size.y)
    const w=source.canvas.width=Math.round(size.x*scale)+24
    const h=source.canvas.height=Math.round(size.y*scale)+24
    camera.left=-(camera.right=w/(2*scale))
    camera.bottom=-(camera.top=h/(2*scale))
    camera.updateProjectionMatrix()
    renderer.setSize(w,h)
    renderer.render(scene,camera)
    source.drawImage(renderer.domElement,0,0)
    scene.remove(model)

    const pixels=source.getImageData(0,0,w,h)
    const data=pixels.data
    const enamel=kind==='brick'||kind==='can' ? vermilion : steel
    let coverage=0
    for(let i=0;i<data.length;i+=4) {
      if(!data[i+3]) continue
      coverage++
      const palette=data[i+1]>1.4*data[i] ? foil : enamel
      const a=i+3
      const edge=!data[a+8] || !data[a-8] || !data[a+w*8] || !data[a-w*8]
      const t=edge ? 0 : data[i+1]*4/255
      const n=Math.min(3,Math.floor(t))
      for(let j=0;j<3;j++) data[i+j]=T.MathUtils.lerp(palette[n][j],palette[n+1][j],t-n)
    }
    if(coverage<w*h*.02) throw new Error('Missing model '+kind)
    source.putImageData(pixels,0,0)
    const width=out.canvas.width=Math.round((w-12)/2)
    const height=out.canvas.height=Math.round((h-12)/2)
    out.imageSmoothingQuality='high'
    out.drawImage(source.canvas,6,6,w-12,h-12,0,0,width,height)
    return out.canvas.toDataURL('image/webp',.89).split(',')[1]
  }
}

const server=await createServer({
  root:fileURLToPath(new URL('../',import.meta.url)), logLevel:'error',
  server:{host:'127.0.0.1',hmr:false},
  plugins:[{
    name:'gallery',
    resolveId(id){if(id==='/gallery.js') return id},
    load(id) {
      if(id==='/gallery.js') return `
        export {normalView, vec3, smoothstep, attribute} from 'three/tsl'
        export * as T from 'three/webgpu'
        export {makeRelic} from '/src/relics.js'
      `
    },
  }],
})
let browser
try {
  await mkdir(dest,{recursive:true})
  await server.listen()
  const executablePath=process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
  browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage()
  page.on('console',m=>{if(m.type()==='error') console.error(m.text())})
  await page.route('**/gallery.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Gallery</title>'}))
  await page.goto(server.resolvedUrls.local[0]+'gallery.html')
  await page.evaluate(studio)
  for(const kind of Object.keys(poses)) {
    for(const gilded of gold.includes(kind) ? [false,true] : [false]) {
      const id=(gilded ? 'gold-' : '')+kind
      const pixels=await page.evaluate(props=>window.printGear(props),{kind,pose:poses[kind],gold:gilded})
      await writeFile(new URL(id+'.webp',dest),Buffer.from(pixels,'base64'))
      console.log(id)
    }
  }
} finally {
  await browser?.close()
  await server.close()
}
