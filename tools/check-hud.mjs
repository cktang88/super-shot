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
  await page.evaluate(async()=>{
    const el=id=>document.getElementById(id)
    document.body.dataset.mode='play'
    for(const id of ['hud','duel','dodge']) el(id).hidden=false
    el('duel').querySelector('strong').textContent='The Vault'
    el('duel').querySelector('div').innerHTML='<b></b>'
    el('dodge').style.setProperty('--left',.65)
    el('relic').classList.add('gold')
    el('relic').querySelector('strong').textContent='Gold Shotgun'
    el('relic').querySelector('span').textContent='03'
    el('relic').querySelector('div').innerHTML='<b></b>'.repeat(3)
    await document.fonts.ready
  })
  const sizes=[[320,568],[360,640],[390,844],[430,932],[568,320],[640,360],[844,390],[932,430]]
  for(const [width,height] of sizes) {
    await page.setViewportSize({width,height})
    const collisions=await page.evaluate(()=>{
      const bounds=selector=>document.querySelector(selector).getBoundingClientRect()
      const overlap=(a,b)=>a.left<b.right && b.left<a.right && a.top<b.bottom && b.top<a.bottom
      const conflicts=[]
      const dodge=bounds('#dodge'), duel=bounds('#duel')
      if(!dodge.width || !duel.width || !bounds('#touch').width) return ['hidden HUD']
      if(overlap(duel,bounds('#relic'))) conflicts.push('boss and inventory')
      for(const el of document.querySelectorAll('#touch button,#stick')) {
        for(const [name,box] of [['dodge',dodge],['boss',duel]]) {
          if(overlap(box,el.getBoundingClientRect())) conflicts.push(name+' and '+(el.dataset.touch || el.id))
        }
      }
      return conflicts
    })
    assert.deepEqual(collisions,[],width+'×'+height+' '+collisions.join(', '))
  }
  console.log('Touch HUD clear at all '+sizes.length+' phone sizes')
} finally {
  await browser.close()
}
