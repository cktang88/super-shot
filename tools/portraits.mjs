// Run with Playwright available: node tools/portraits.mjs [entry ...]
// Draw the actual articulated costumes and ink plates against a depth matte.
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const {chromium}=createRequire(import.meta.url)('playwright')
const root=fileURLToPath(new URL('../',import.meta.url))
const folder=root+'src/art/compendium'
const portraits={
  ranger:   {yaw:-.26,turn:.08,roll:-.08,charge:.82,x:-.045,y:1.43,time:1.95},
  runner:   {yaw:.47,turn:-.22,roll:.16,charge:.28,y:1.31,time:1.37},
  warden:   {yaw:-.66,turn:.38,charge:.29,x:-.07,y:1.36,time:1.35},
  armored:  {yaw:.36,turn:-.28,roll:.09,kind:'stream',charge:.4,y:1.44,time:1.65},
  deflector:{yaw:-.08,turn:.05,guard:1,charge:.41,y:1.44,time:1.13},
  tank:     {yaw:.49,turn:-.32,charge:.22,x:.05,y:1.4,time:3},
  counter:  {yaw:.43,turn:-.22,guard:1,charge:.69,y:1.43,time:1.6},
  twins:    {yaw:.85,turn:-.42,charge:.39,z:2.6,y:1.37,time:1.43},
  ghost:    {yaw:-.31,turn:.06,charge:.4,roll:-.13,x:-.08,y:1.29,time:2.8},
  vault:    {yaw:.36,turn:-.3,charge:.47,roll:.07,x:.08,y:1.33,time:1.8},
  breaker:  {yaw:-.3,turn:.14,charge:.42,x:-.03,time:2.76},
  duet:     {yaw:.05,turn:-.35,charge:.93,y:1.44,time:.5},
  drummer:  {yaw:.39,turn:-.32,charge:.75,roll:.12,y:1.42,time:1.68},
  king:     {yaw:-.23,turn:.16,charge:.48,y:1.49,time:1.78},
}
async function studio(){
  const {T,nodes}=await import('/studio.js')
  const {createSentinel}=await import('/src/sentinels.js')
  const {bosses}=await import('/src/bosses.js')
  const {enemyPose}=await import('/src/shot.js')
  const {duetPose}=await import('/src/barrage.js')
  const {makeRelic}=await import('/src/relics.js')
  const {print,logDistance}=await import('/src/print.js')
  const {pass,rtt,uniform,renderOutput,vec4}=nodes
  const renderer=new T.WebGPURenderer({alpha:true,forceWebGL:true})
  await renderer.init()
  renderer.setSize(1024,1024)
  const scene=new T.Scene()
  scene.background=new T.Color('#ededed')
  const camera=new T.PerspectiveCamera(25,1,.04,12)
  const world=pass(scene,camera,{samples:0,type:T.HalfFloatType})
  const color=world.getTextureNode()
  const depth=world.getTextureNode('depth').r
  const srgb=renderOutput(color,renderer.toneMapping,renderer.outputColorSpace)
  const plate=rtt(vec4(srgb.rgb,logDistance(depth,camera.near,camera.far)),null,null,
    {type:T.UnsignedByteType,depthBuffer:false})
  const data={pixel:uniform(new T.Vector2(1/1024,1/1024)),optics:uniform(0)}
  const art=print(plate,false,data,false)
  const alpha=depth.lessThan(1).select(1,0)
  const pipeline=new T.RenderPipeline(renderer,vec4(art.rgb.mul(alpha),alpha))
  pipeline.outputColorTransform=false

  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d')
  window.capture=({id,time,yaw,turn,roll=0,charge,guard=0,kind,z=2.23,x=0,y=1.4})=>{
    scene.clear()
    camera.position.set(0,1.47,z)
    camera.lookAt(x,y,0)
    camera.rotateZ(roll)
    const profile=bosses[id]
    const cast=profile?.cast ?? [kind ?? ({runner:'saber',warden:'maul'}[id] ?? 'pulse')]
    cast.forEach((item,twin)=>{
      const actor=createSentinel(item==='maul'?'warden':item==='saber'?'runner':'ranger')
      const sign=twin?-1:1
      actor.root.rotation.y=sign*yaw
      if(cast.length>1) actor.root.position.set(.189*sign,0,twin?-.11:.11)
      actor.socket.add(makeRelic(item,false,false,!!profile))
      if(id==='duet') actor.secondSocket.add(makeRelic(item,false,false,true))
      const focus=new T.Vector3(0,1.5,6)
      const firingPose=id==='duet'?duetPose(focus):enemyPose(item,focus)
      actor.animate({
        time,firingPose,kind:item,charge,boss:profile && id,twin,
        armored:id==='armored'||!!profile?.armor,deflector:id==='deflector'||!!profile?.guard,
        guardPrep:guard,guardPoint:guard?new T.Vector3(-.12,1.5,.43):undefined,
        pose:({head})=>{
          if(head) head.rotation.set(.105,sign*turn,.03,'YXZ')
        },
      })
      scene.add(actor.root)
    })
    pipeline.render()
    ctx.clearRect(0,0,512,512)
    ctx.drawImage(renderer.domElement,0,0,512,512)
    return canvas.toDataURL('image/webp',.89).split(',')[1]
  }
}
const server=await createServer({
  root,logLevel:'error',server:{host:'127.0.0.1',hmr:false},
  plugins:[{
    name:'portrait-studio',
    resolveId(id){if(id==='/studio.js') return id},
    load(id){if(id==='/studio.js') return "export * as T from 'three/webgpu';export * as nodes from 'three/tsl'"},
  }],
})
try {
  await mkdir(folder,{recursive:true})
  await server.listen()
  const browser=await chromium.launch({
    executablePath:existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined,
    args:['--enable-unsafe-swiftshader'],
  })
  try {
    const page=await browser.newPage()
    page.on('console',msg=>{if(msg.type()==='error') console.error(msg.text())})
    const url=server.resolvedUrls.local[0]+'portraits.html'
    await page.route(url,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><body>'}))
    await page.goto(url)
    await page.evaluate(studio)
    const ids=process.argv.slice(2)
    for(const id of ids.length?ids:Object.keys(portraits)) {
      if(!Object.hasOwn(portraits,id)) throw Error('Unknown portrait '+id)
      const image=await page.evaluate(options=>window.capture(options),{id,...portraits[id]})
      await writeFile(folder+'/'+id+'.webp',Buffer.from(image,'base64'))
      console.log(id)
    }
  } finally { await browser.close() }
} finally { await server.close() }
