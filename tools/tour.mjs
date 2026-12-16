// Repeatable views of architectural joins, changing light and floor reflections.
// Use the running game via compare-art.mjs as well to review actual play.
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { createServer } from 'vite'

const { chromium } = createRequire(import.meta.url)('playwright')
// [x, feet elevation, z, turn, downward tilt, optional train clock]
// Rooftop 5–7 are a single slow pan. Keep those three angles together.
const views = [
  [ // Rooftop
    [-9,0,5,-2.36,0.27],
    [9,0,-6,-1.94,0.19],
    [0,0,-10,3,0.13],
    [-9,0,-7,1,0.17],
    [4,0,2,1.96,0.01],
    [0,0,11,0,0.52],
    [0,0,11,0.004,0.52],
    [0,0,11,0.008,0.52],
    [6.2,0,8.95,1.57,0],
    [0,0,11,0,0],
  ],
  [ // High Line
    [8,0,5,1.57,0,4],
    [-8,0,5,-1.57,0],
    [0,0,-12,2.99,0.17],
    [-7,0,-6,1.17,0.05],
    [0,0,13,-0.4,0.18],
    [8,0,-12,0.76,0.32],
    [0,0,-11,0,-0.41,2],
    [7,0,-11,0.43,-0.52,3],
    [0,0,7.8,0,0.16],
    [0,0,-3.4,0,-0.32,2],
    [-9.6,0,10,-0.8,0.1],
  ],
  [ // The Works
    [-10,0,-6,-1.8,0.27],
    [0,0,-10,3.03,0.16],
    [10,0,-6,-1.67,0.17],
    [11,0,5,1.15,-0.22],
    [-11,0,5,0.48,0.13],
    [0,0,10,-0.56,0.26],
  ],
  [ // Headquarters
    [-12.2,3.6,-5.9,-1.64,0.34],
    [10.1,3.6,-3.1,1.74,0.32],
    [-1,0,-13.2,-0.32,0.09],
    [-8.6,3.6,3.4,2.82,0.33],
    [4,0,3.3,-1.2,0.08],
    [-10,0,-14.5,2.41,0.06],
    [11.8,0,8.8,0.53,-0.2],
    [0,0,13,0,0.34],
    [0,0,-3,0,0.12],
  ],
  [ // Northbank
    [-11.6,3.6,-9,-1.42,0.4],
    [10.12,3.6,0.86,-1.77,0.33],
    [0,3.6,-12.06,3,0.25],
    [-8,0,8.8,-0.75,0.12],
    [6.73,0,-3.7,2.35,0],
    [0,0,13,0,0.18],
    [10,2.06,5,1.57,0],
  ],
  [ // Canal Street
    [14,0,-3,1.57,0.02],
    [-14,0,-2,-1.57,0],
    [4,3.6,-17,0,0.04,3],
    [0,0,-5,0,0.03],
    [10.1,3.6,3.6,-2.3,0.33],
    [-3.93,0,6.55,-0.7,0.14],
    [12.8,3.6,-15.1,2.8,0.18],
    [0,0,15.8,0,0],
    [0,0,11,3.14,0.1],
    [12,3.6,-17,-1.12,0.03,3],
  ],
]

const { values } = parseArgs({ options:{
  quality:{type:'string',default:'low'},
  out:{type:'string',default:'.playwright/tour'},
  width:{type:'string',default:'960'},
  only:{type:'string'},
}})
const width=Number(values.width), quality=values.quality
if (!Number.isInteger(width) || width<320 || width%16) throw Error('Use a width divisible by 16 (320 or larger)')
if (!['low','medium','high'].includes(quality)) throw Error('Unknown quality')
const selected=new Set(values.only?.split(','))
const shots=views.flatMap((list,map)=>list.map((pose,n)=>({id:map+'-'+n,map,pose})))
for (const id of selected) if (!shots.some(s=>s.id===id)) throw Error('Unknown shot '+id)
const out=resolve(values.out)
await mkdir(out,{recursive:true})
const server=await createServer({
  root:fileURLToPath(new URL('../',import.meta.url)),logLevel:'error',
  server:{host:'127.0.0.1',hmr:false},
})
let browser
try {
  await server.listen()
  const executablePath=process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
  browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width,height:width*9/16},deviceScaleFactor:1})
  const url=server.resolvedUrls.local[0]+'__tour.html'
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'}))
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',msg=>{if(msg.type()==='error' || msg.text().includes('THREE.TSL:')) errors.push(msg.text())})
  await page.goto(url)
  const backend=await page.evaluate(async quality=>{
    const { View }=await import('/src/view.js')
    const { Game }=await import('/src/game.js')
    const { campaign }=await import('/src/levels.js')
    const canvas=document.querySelector('canvas')
    const view=new View(canvas)
    await view.init()
    const settings={quality,shake:true}
    // Settle the entrance once, then hold the clock almost still between angles.
    // Never blend the previous camera's light across a cut.
    let game
    window.drawShot=({map,pose:[x,y,z,turn,tilt,time=.27]})=>{
      const start=map!==game?.index
      if(start) {
        game=new Game(campaign[map][0],map,2,false,(name,data)=>view.event(name,data,game))
        game.raining=false
        view.start(game,settings)
      }
      const dt=start ? .25 : .004
      const input={x:0,z:0,dx:0,dy:0}
      game.look(turn+game.yaw,tilt+game.pitch)
      const elapsed=game.update(dt,input)
      game.pos.set(x,y,z)
      game.time=time
      view.foreground.game=null
      view.render(game,dt,elapsed,input,settings,game.target())
      return canvas.toDataURL('image/png')
    }
    return view.backend
  },quality)
  console.log(backend,quality,width,out)
  for(const shot of shots) {
    if (selected.size && !selected.has(shot.id)) continue
    const data=await page.evaluate(shot=>window.drawShot(shot),shot)
    if(errors.length) throw Error(errors.join('\n'))
    await writeFile(join(out,shot.id+'.png'),Buffer.from(data.split(',')[1],'base64'))
    console.log(shot.id)
  }
} finally {
  await browser?.close()
  await server.close()
}
