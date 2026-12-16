import assert from 'node:assert/strict'
import test from 'node:test'
import { Game, warningTime } from '../src/game.js'
import { campaign, maps } from '../src/levels.js'
import { up } from '../src/space.js'

test('every stage schedules both physical entrances even in the reduced Rookie cast',()=>{
  for(const stages of campaign) for(const map of stages) {
    const routes=new Set()
    assert.equal(map.entries.length,2)
    for(const wave of map.waves) {
      for(const i of [0,wave.length-1]) {
        const entry=map.entries.find(e=>map.spawns[wave[i][0]]===e.to)
        if(entry) routes.add(entry.key)
      }
    }
    assert.equal(routes.size,2)
  }
})

for(const [i,map] of maps.entries()) {
  test(map.entries.map(e=>e.key).join(' and ')+' clear the door and transfer seamlessly into play',()=>{
    const first=map.spawns.length-map.entries.length
    const g=new Game({...map,waves:[[[first,'pulse',0],[first+1,'saber',0]]]},i,1,false)
    const cues=g.entryCues.slice()
    assert.equal(cues.length,2)
    const last=cues.map(c=>c.actor.pos.clone())
    for(let n=1;n<=warningTime*60;n++) {
      g.reinforce(1/60)
      for(const [j,{entry,actor}] of cues.entries()) {
        const p=actor.pos
        assert.ok(p.distanceTo(last[j])<.09,entry.key+' jumped')
        last[j].copy(p)
        if(n>=entry.walkStart*60 || n>=4.5*60) {
          assert.ok(g.space.clear(up(p,.47),up(p,1.41),.365),entry.key+' hit cover at '+p.toArray())
          assert.ok(!g.scenery.obstructs(up(p,.36),up(p,1.75)),entry.key+' hit scenery')
        }
      }
      if(n<300) assert.equal(g.remaining,0)
    }
    for(const {actor,entry,id} of cues) {
      const e=g.enemies.find(e=>e.id===id)
      assert.equal(e.arrived,entry.key)
      assert.ok(actor.pos.distanceTo(e.pos)<1e-6)
      assert.ok(Math.abs(actor.gait.yaw-e.gait.yaw)<1e-6)
      assert.ok(Math.abs(g.space.floor(e.pos)-e.pos.y)<1e-6)
    }
    g.reinforce(3)
    assert.equal(g.entryCues.length,0)
  })
}

test('camping the landing cancels activation and grants another full warning',()=>{
  const map=maps[0]
  const g=new Game({...map,waves:[[[map.spawns.length-2,'pulse',0]]]},0,1,false)
  const [w]=g.warnings
  g.reinforce(4.9)
  g.pos.copy(w.pos)
  g.reinforce(.1)
  assert.equal(g.remaining,0)
  assert.equal(w.cancelled,true)
  assert.equal(w.cue.cancelled,true)
  assert.equal(g.warnings[0].left,warningTime)
  assert.ok(g.warnings[0].pos.distanceTo(g.pos)>3.3)
  g.reinforce(5)
  assert.equal(g.remaining,1)
})

test('an arrival acquires a side target without a one-frame head turn',()=>{
  const map=maps[2]
  const g=new Game({...map,waves:[[[map.spawns.length-1,'pulse',0]]]},2,1,false)
  g.reinforce(5)
  const [e]=g.enemies
  const heading=()=>e.gait.yaw+e.gait.look
  const initial=heading()
  g.pos.copy(e.pos)
  g.pos.z+=4
  for(let i=0;i<14;i++) {
    const before=heading()
    g.update(1/60,{x:0,z:0})
    assert.ok(Math.abs(heading()-before)<.04)
  }
  assert.ok(Math.abs(heading()-initial)>.08)
})
