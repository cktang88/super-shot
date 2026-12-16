import test from 'node:test'
import assert from 'node:assert/strict'
import { gear } from '../src/game.js'
import { restoreCampaign, newRun } from '../src/campaign.js'
import { encounter, restoreDiscoveries, sections } from '../src/discoveries.js'

test('the book includes every collectible gear type exactly once',()=>{
  assert.deepEqual([...sections.Weapons,...sections.Throwables].sort(),Object.keys(gear).filter(k=>k!=='fists').sort())
})

test('suits and minibosses unlock their own portraits with the gear actually encountered',()=>{
  const book={}
  const blue={deflector:true,type:'ranger',kind:'stream'}
  assert.ok(encounter(book,0,blue))
  book.deflector.read=true
  assert.equal(encounter(book,3,blue),false)
  assert.deepEqual(book.deflector,{level:0,read:true})
  encounter(book,3,{type:'runner',armored:true,kind:'saber'})
  encounter(book,3,{type:'ranger',boss:'king',armored:true,deflector:true,kind:'scatter',gold:'king'})
  assert.deepEqual(Object.keys(book),['deflector','stream','armored','saber','king','scatter','gold-scatter'])
  assert.equal(encounter(book,3,{kind:'fists'}),false)
})

test('gold sightings persist across run resets without awarding a prize',()=>{
  const settings={run:newRun(),gold:{}}
  restoreDiscoveries(settings)
  assert.deepEqual(settings.discoveries,{})
  encounter(settings.discoveries,6,{kind:'pulse'})
  assert.ok(encounter(settings.discoveries,5,{kind:'pulse',gold:'counter'}))
  settings.run=newRun()
  const loaded=JSON.parse(JSON.stringify(settings))
  restoreCampaign(loaded)
  restoreDiscoveries(loaded)
  assert.deepEqual(loaded.discoveries,{pulse:{level:6,read:false},'gold-pulse':{level:5,read:false}})
  assert.deepEqual(loaded.gold,{})
})

test('restore only real entries and carry forward proven encounters from prior saves',()=>{
  const settings={run:{...newRun(),beaten:['king']},gold:{vault:2},discoveries:{
    fake:{read:false},ranger:{level:'<bad>',read:true},runner:{read:'false'},warden:null}}
  restoreCampaign(settings)
  restoreDiscoveries(settings)
  assert.deepEqual(settings.discoveries,{king:{level:null,read:false},vault:{level:null,read:false},ranger:{level:null,read:true}})
})

test('first encounters and first pickups notify independently, once across reloads',()=>{
  const s={run:newRun(),gold:{},discoveries:{}}, notices=[]
  const notify=id=>notices.push(id)
  const blue={type:'ranger',deflector:true,kind:'pulse'}
  encounter(s.discoveries,1,blue,false,notify)
  encounter(s.discoveries,1,blue,false,notify)
  encounter(s.discoveries,1,{kind:'brick'},false,notify)
  assert.deepEqual(notices,['deflector'])
  for (let i=0;i<2;i++) {
    restoreDiscoveries(s)
    for (const kind of ['pulse','brick','fists']) encounter(s.discoveries,5,{kind},true,notify)
  }
  assert.deepEqual(notices,['deflector','pulse','brick'])
  assert.equal(s.discoveries.brick.level,1)
})
