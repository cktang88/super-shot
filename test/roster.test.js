import { strict as assert } from 'node:assert'
import test from 'node:test'
import { bosses, bossFor } from '../src/bosses.js'
import { newRun, restoreCampaign, nextMission, collect, rewards, recordWin, placeGold } from '../src/campaign.js'
import { Take } from '../src/replay.js'
import { makeRelic } from '../src/relics.js'

function save() {
  const state={}
  restoreCampaign(state)
  return state
}
const win=(s,index,stage)=>recordWin(s,{index,map:{stage},boss:{id:bossFor(index,stage,s.run.order)}})

test('a fresh campaign draws all nine once and resumes in the same order after storage',()=>{
  const a=newRun(()=>.01), b=newRun(()=>.99)
  assert.notDeepEqual(a.order,b.order)
  const s=save()
  assert.deepEqual(new Set(s.run.order),new Set(Object.keys(bosses)))
  win(s,8,2)
  const persisted=JSON.parse(JSON.stringify(s))
  restoreCampaign(persisted)
  assert.deepEqual(persisted,s)
  const tape=new Take(8,2,false,true,2)
  tape.order=persisted.run.order
  assert.equal(tape.create().finale,s.run.order[8])
  assert.equal(tape.playback().game.finale,s.run.order[8])
})

test('direct final mission and repeats cannot bypass missing bosses',()=>{
  const s=save()
  assert.equal(win(s,8,2),false)
  assert.equal(win(s,8,2),false)
  assert.deepEqual(nextMission(8,2,s.run,false),{level:3,stage:0})
  assert.equal(s.run.beaten.length,1)
  for(let stage=0;stage<3;stage++) for(const level of [3,2,8]) {
    if(stage===2 && level===8) continue
    assert.equal(win(s,level,stage),stage===2 && level===2)
  }
  assert.equal(s.run.beaten.length,9)
  assert.equal(nextMission(2,2,s.run,true),null)
})

test('each gold prize needs a victory and unlocks cleared levels through that mission',()=>{
  const s=save(), id=s.run.order[1]
  collect(s,id,2,0)
  assert.deepEqual(s.gold,{})
  win(s,2,0)
  win(s,8,0)
  collect(s,id,2,0)
  assert.deepEqual(rewards(s,2,0),[id])
  assert.deepEqual(rewards(s,8,0),[])
  assert.deepEqual(rewards(s,0,0),[])
  recordWin(s,{index:0,map:{stage:0}})
  assert.deepEqual(rewards(s,0,0),[id])
  s.run=newRun()
  assert.deepEqual(rewards(s,0,0),[id])
})

test('one eligible gold pickup occurs on about 12% of runs, survives input replay and respects restrictions',()=>{
  const tape=new Take(0,1,false,false,0)
  const g=tape.create()
  let count=0,seed
  for(let i=0;i<2048;i++) {
    g.prize=null
    const n=Math.imul(i,0x9e3779b9)>>>0
    placeGold(g,['counter'],n)
    if(g.prize) { count++; seed=n }
  }
  assert.ok(Math.abs(count/2048-.12)<.015)
  tape.prizes=['counter']
  tape.seed=seed
  const current=tape.create(), replay=tape.playback().game
  const gold=g=>g.drops.filter(d=>d.gold)
  assert.equal(gold(current).length,1)
  assert.equal(gold(current)[0].kind,'pulse')
  assert.deepEqual(gold(current),gold(replay))
  const restricted=new Take(0,1,true,false).create()
  placeGold(restricted,['counter'],seed)
  assert.equal(gold(restricted).length,0)
  current.rules.handsOff=true
  current.prize=null
  placeGold(current,['tank'],seed)
  assert.equal(current.prize,null)
})

test('gold material is private to the edition and the finish stays on a swapped pickup',()=>{
  const gold=makeRelic('pulse',true,false,'counter'), normal=makeRelic('pulse',true)
  assert.notEqual(gold.children[0].material,normal.children[0].material)
  const g=new Take(0,1,false,false).create()
  const d=g.drop({...g.equip('pulse'),gold:'counter'},g.eye.addScaledVector(g.dir,.92),g.dir)
  g.take()
  assert.equal(d.remove,true)
  assert.equal(g.item.gold,'counter')
  g.toss()
  g.release()
  assert.equal(g.drops.at(-1).gold,'counter')
})
