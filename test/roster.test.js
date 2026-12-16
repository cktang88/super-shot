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

test('legacy clear badges restore gold eligibility across modes and difficulties without granting boss wins',()=>{
  // Level 1 saves predate the stage suffix. Endless, incomplete and unknown
  // entries are not campaign wins. Existing visited data must also survive.
  const s={
    clears:{'0.0.1':true,'6.2.0':true,'4.0.2.1':true,'2.1.0':true,'5.0.0':false,'999.0.0':true},
    gold:{counter:17},visited:[3],
  }
  restoreCampaign(s)
  assert.deepEqual(s.run.beaten,[])
  assert.deepEqual(new Set(s.visited),new Set([0,1,3,15]))
  assert.deepEqual(rewards(s,0,0),['counter'])
  assert.deepEqual(rewards(s,4,1),['counter'])
  assert.deepEqual(rewards(s,2,0),[])
  restoreCampaign(s)
  assert.equal(s.visited.length,4)
})

test('partially corrupted save data cannot crash loading or invent collected items',()=>{
  const s=save()
  const order=s.run.order.slice()
  s.run.beaten={}
  s.visited='123'
  s.gold={ghost:null,twins:20,counter:300,removed:11}
  restoreCampaign(s)
  assert.deepEqual(s.run,{order,beaten:[]})
  assert.deepEqual(s.gold,{twins:20})
  assert.deepEqual(s.visited,[])
  assert.equal(win(s,3,0),false)
  const id=s.run.order[0]
  collect(s,id,3,0)
  assert.equal(s.gold[id],id==='twins'?20:2)
})

test('the final missing boss must belong to the cleared mission in the saved draw',()=>{
  const s=save()
  const missing=s.run.order[3]
  s.run.beaten=s.run.order.filter(id=>id!==missing)
  assert.equal(recordWin(s,{index:3,map:{stage:0},boss:{id:missing}}),false)
  assert.equal(s.run.beaten.length,8)
  assert.deepEqual(nextMission(8,2,s.run,false),{level:3,stage:1})
  assert.equal(win(s,3,1),true)
})

test('every edition can appear on every map even without a matching ordinary pickup',()=>{
  // Seed zero falls inside the 12% reward window.
  for(let level=0;level<9;level++) {
    const game=new Take(level,1,false,false).create()
    const authored=game.drops
    for(const [id,boss] of Object.entries(bosses)) {
      game.drops=authored.map(d=>({...d}))
      game.prize=null
      placeGold(game,[id],0)
      assert.equal(game.prize,id,'level '+level+' with '+id)
      const found=game.drops.filter(d=>d.gold)
      assert.equal(found.length,1)
      const [item]=found
      const source=authored.find(d=>d.id===item.id)
      assert.ok(!source.stock && source.ground && !source.restricted)
      assert.equal(item.kind,boss.cast[0])
      assert.deepEqual(item.pos,source.pos)
      assert.equal(item.surfaceOffset,source.surfaceOffset)
      assert.equal(item.yaw,source.yaw)
    }
  }
})
