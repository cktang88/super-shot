import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, boltSpeed } from '../src/game.js'
import { skipOpening } from '../tools/fixture.js'

function trial(kind,level=1,distance=4) {
  const shots=[]
  const g=skipOpening(new Game({
    bounds:[14,14], start:[0,5], spawns:[[0,1]], waves:[[[0,kind,0]]],
    boxes:[],items:[],
  },1,level,false,name=>{if(name==='enemyFire') shots.push(...g.bolts.filter(b=>b.age===0))}))
  const [e]=g.enemies
  // Move to a closer encounter after materialization.
  e.pos.z=g.pos.z-distance
  e.wait=0
  return {g,e,shots}
}

const still={x:0,z:0}
test('one short sidestep beats a whole automatic burst even on the last difficulty',()=>{
  for(const hz of [30,60,120]) for(const side of [-1,1]) for(const distance of [2,4,8]) {
    const {g,e,shots}=trial('stream',2,distance)
    const dt=1/hz
    for(let i=0;i<10*hz && !e.lock;i++) g.update(dt,still)
    assert.ok(e.lock)
    const start=g.time
    const point=e.lock.clone()
    // Dodge once, then stop. No invulnerability, parry, or further input.
    for(let i=0;i<Math.round(.2*hz);i++) g.update(dt,{x:side,z:0})
    for(let i=0;i<29*hz && g.time-start<1.9;i++) g.update(dt,still)
    assert.equal(shots.length,3)
    for(const b of shots) {
      assert.equal(b.speed,boltSpeed)
      assert.ok(b.source.distanceTo(shots[0].source)<1e-6)
      assert.ok(b.dir.dot(point.clone().sub(b.source).normalize())>.999999)
    }
    assert.equal(g.life,1)
    assert.equal(g.parries,0)
  }
})

test('dodging at the flash works against the other ranged roles',()=>{
  for (const kind of ['pulse','scatter','lance']) {
    const {g,e}=trial(kind,2,4)
    for(let i=0;i<1200 && !e.lock;i++) g.update(1/60,still)
    assert.ok(e.lock)
    g.update(.44,{x:-1,z:0})
    g.update(11,still)
    assert.equal(g.life,1,kind)
  }
})

test('standing in the marked lane still hurts and later bursts reacquire the player',()=>{
  const {g,e,shots}=trial('stream')
  for(let i=0;i<2000 && g.life===g.maxLife;i++) g.update(.02,still)
  assert.equal(g.life,1)
  assert.equal(shots.length,3)
  g.update(.44,{x:1,z:0})
  for(let i=0;i<2000 && !e.lock;i++) g.update(.02,still)
  assert.ok(e.lock && e.lock.x>2)
})

test('disarming mid-burst cancels the follow-up shots and glint',()=>{
  const {g,e,shots}=trial('stream')
  for(let i=0;i<600 && !shots.length;i++) g.update(.02,still)
  assert.equal(e.burst,1)
  g.dislodge(e,true)
  g.update(.5,{x:1,z:0})
  assert.equal(e.lock,null)
  assert.equal(e.burst,0)
  assert.equal(shots.length,1)
})

test('three simultaneous warnings resolve as separate volleys',()=>{
  const times=[]
  const g=skipOpening(new Game({
    bounds:[18,18], start:[0,9], spawns:[[-4,-5],[0,-6],[4,-5]],
    waves:[[[0,'stream',0],[1,'pulse',0],[2,'lance',0]]],
    boxes:[],items:[],
  },1,1,false,(name,d)=>{ if(name==='enemyFire') times.push([d.kind,g.time]) }))
  for(const e of g.enemies) { e.wait=0; e.charge=.71 }
  for(let i=0;i<200 && times.length<5;i++) {
    g.update(1/60,{x:1,z:0})
    assert.ok(g.enemies.filter(e=>e.lock).length<=1)
  }
  assert.deepEqual(times.map(t=>t[0]),['stream','stream','stream','pulse','lance'])
  assert.ok(times[3][1]-times[2][1]>.3 && times[4][1]-times[3][1]>.3)
})

test('at full speed the player can react after the flash and avoid all three rounds',()=>{
  for(const hz of [30,60,120]) for(const side of [-1,1]) {
    const {g,e,shots}=trial('stream',2,4)
    const dt=1/hz
    // Hold against the rear boundary to keep the world at maximum speed.
    g.pos.z=13.67
    e.pos.z=9.67
    g.scale=.74
    const run={x:0,z:-1}
    for(let i=0;i<2*hz&&!e.lock;i++) g.update(dt,run)
    assert.ok(e.lock)
    const clock=g.time
    for(let i=0;i<Math.ceil(.29*hz);i++) g.update(dt,run)
    for(let i=0;i<Math.ceil(.24*hz);i++) g.update(dt,{x:side,z:0})
    for(let i=0;i<1.54*hz;i++) g.update(dt,run)
    assert.equal(shots.length,3)
    assert.equal(g.life,1)
    assert.ok(g.time-clock>=1.45)
    assert.equal(g.scale,.74)
  }
})
