// Run after npm run package. Exercise the shipped markup, fonts and styles
// without waiting for a specific boss draw or a graphics adapter.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'

const { chromium }=createRequire(import.meta.url)('playwright')
const html=await readFile(new URL('../dist/Last-Shot.html',import.meta.url),'utf8')
const executablePath=process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser=await chromium.launch({executablePath})
try {
  const page=await browser.newPage({hasTouch:true,isMobile:true})
  await page.setContent(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,''))
  const source=await readFile(new URL('../src/duel-hud.js',import.meta.url),'utf8')
  await page.evaluate(async source=>{
    const el=id=>document.getElementById(id)
    document.body.dataset.mode='play'
    for(const id of ['hud','duel','dodge']) el(id).hidden=false
    const {duelHud}=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(source))
    window.paintBoss=duelHud(el('duel'))
    window.paintBoss({actors:[{life:3}],marks:4,maxMarks:4,counter:0},'The Drummer')
    el('dodge').textContent='Incoming strike'
    el('dodge').style.setProperty('--left',.65)
    el('relic').classList.add('gold')
    el('relic').querySelector('strong').textContent='Gold Shotgun'
    el('relic').querySelector('span').textContent='03'
    el('relic').querySelector('div').innerHTML='<b></b>'.repeat(3)
    await document.fonts.ready
  },source)
  const sizes=[[320,568],[360,640],[390,844],[430,932],[568,320],[640,360],[844,390],[932,430]]
  const states=[
    {marks:4,counter:0,state:'open'},
    {marks:2,counter:3.75,state:'blocking'},
    {marks:0,counter:.05,state:'blocking'},
    {marks:0,counter:0,state:'broken'},
  ]
  for(const [width,height] of sizes) for(const phase of states) {
    await page.setViewportSize({width,height})
    const collisions=await page.evaluate(phase=>{
      const {marks,counter,state}=phase
      window.paintBoss({actors:[{life:3}],marks,maxMarks:4,counter},'The Drummer')
      const bounds=selector=>document.querySelector(selector).getBoundingClientRect()
      const overlap=(a,b)=>a.left<b.right && b.left<a.right && a.top<b.bottom && b.top<a.bottom
      const conflicts=[]
      const dodge=bounds('#dodge'), duel=bounds('#duel')
      if(!dodge.width || !duel.width || !bounds('#touch').width) return ['hidden HUD']
      if(document.querySelector('#duel').dataset.state!==state ||
        document.querySelectorAll('#resolve b:not(.empty)').length!==marks ||
        !!document.querySelector('#duelClock').textContent!==!!counter) conflicts.push('incorrect phase')
      for(const sel of ['#resolve','#duelAction','#duelClock','#duel strong','#duelHp']) {
        const part=bounds(sel)
        if(part.width && (part.left<duel.left || part.right>duel.right)) conflicts.push('overflow '+sel)
      }
      if(overlap(duel,dodge)) conflicts.push('boss and dodge')
      if(overlap(duel,bounds('#relic'))) conflicts.push('boss and inventory')
      for(const el of document.querySelectorAll('#touch button,#stick')) {
        for(const [name,box] of [['dodge',dodge],['boss',duel]]) {
          if(overlap(box,el.getBoundingClientRect())) conflicts.push(name+' and '+(el.dataset.touch || el.id))
        }
      }
      return conflicts
    },phase)
    assert.deepEqual(collisions,[],width+'×'+height+' '+phase.state+' '+collisions.join(', '))
  }
  console.log('Touch HUD clear at all '+sizes.length+' phone sizes across '+states.length+' guard states')
} finally {
  await browser.close()
}
