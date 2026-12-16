import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { fallTime, floorTime, knockdownTime } from '../src/knockdown.js'
import { vec, up } from '../src/space.js'
import { skipOpening } from '../tools/fixture.js'

function scene(boxes=[],props=[]) {
  const g=skipOpening(new Game({
    start:[0,5],bounds:[10,10],boxes,props,items:[],spawns:[[0,0]],
    waves:Array(3).fill([[0,'pulse',0]])
  },1,1,false))
  const [e]=g.enemies
  e.wait=10
  g.pos.z=1.2
  return {g,e}
}

for(const [kind,reach] of [['punch',1.75],['kick',1.95]]) {
  test(kind+' requires proximity, a clear path and a target inside the facing cone',()=>{
    for(const [deg,distance,hit] of [[0,.33,true],[29,1.2,true],[31,1.2,false],[-40,1,false],
      [180,.4,false],[0,reach-.01,true],[0,reach+.01,false]]) {
      const {g,e}=scene()
      g.pos.z=distance
      g.yaw=deg*Math.PI/180
      g.strikeImpact(kind)
      assert.equal(!!e.reel,hit,deg+'° at '+distance)
    }
    const {g,e}=scene([[0,.55,2,.1,2.3]])
    g.strikeImpact(kind)
    assert.equal(e.kind,'pulse')
    const steep=scene()
    steep.g.pitch=1.1
    steep.g.strikeImpact(kind)
    assert.equal(steep.e.kind,'pulse')
  })

  test(kind+' can topple a staggering opponent from either side, front or behind',()=>{
    for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]) {
      const {g,e}=scene()
      e.gait.yaw=yaw
      g.stagger(e,vec(0,0,-1),'book',up(e.pos,1))
      assert.ok(e.reel && !e.knockdown)
      g.strikeImpact(kind)
      const state=e.knockdown
      assert.ok(state && !e.reel && !e.dead)
      assert.ok(Math.abs(state.back-Math.cos(yaw))<1e-6)
      assert.ok(Math.abs(state.lateral-Math.sin(yaw))<1e-6)
      g.yaw=Math.PI/2
      g.stepEnemy(e,.25,.25)
      assert.ok(e.pos.z<-.3 && Math.abs(e.pos.x)<1e-6)
      assert.equal(g.kills,0)
      assert.equal(g.score,50)
    }
  })
}

test('a wall or intact pane redirects a fall along the available floor',()=>{
  const wall=[0,-.77,4,.12,2]
  for(const {g,e} of [scene([wall]),scene([],[[...wall,'glass']])]) {
    g.strikeImpact('punch')
    g.strikeImpact('kick')
    assert.ok(Math.abs(e.knockdown.axis.x)>.9)
    for(let i=0;i<90;i++) g.stepEnemy(e,1/60,1/60)
    assert.ok(e.pos.z>-.3)
  }
})

test('a low silhouette replaces the standing hit volume through the floor hold',()=>{
  const {g,e}=scene()
  g.strikeImpact('punch')
  g.strikeImpact('kick')
  for(let i=0;i<60;i++) g.stepEnemy(e,1/60,1/60)
  const shot=(h,z)=>{
    const b=g.bolt(up(e.pos,h).add(vec(0,0,z)),vec(0,0,-1),'pulse')
    g.stepBolt(b,1/120)
    return b
  }
  assert.ok(!shot(1.32,.1).remove && !e.dead)
  assert.ok(shot(.2,-.61).remove && e.dead)
  assert.equal(g.kills,1)
})

test('the 1.3 world second floor hold cannot be reset, and the actor resumes after rising',()=>{
  assert.equal(floorTime,1.3)
  for(const hz of [30,60,144]) {
    const {g,e}=scene()
    g.strikeImpact('kick')
    g.strikeImpact('punch')
    const state=e.knockdown
    for(let i=1;i<knockdownTime*hz;i++) {
      g.stepEnemy(e,1/hz,1/hz)
      assert.ok(!e.seek && !e.pickup && !e.attack && e.kind==='fists')
      if(i/hz>fallTime && i/hz<fallTime+floorTime) {
        g.strikeImpact('kick')
        g.stagger(e,vec(1,0,0),'brick',e.pos)
      }
      assert.equal(e.knockdown,state)
      assert.ok(Math.abs(state.time-i/hz)<1e-6)
    }
    g.stepEnemy(e,1/hz,1/hz)
    assert.ok(!e.stun && !e.knockdown && !e.dead)
    assert.equal(g.kills,0)
    g.strikeImpact('kick')
    assert.ok(e.reel && !e.knockdown)
  }
})

test('a late turn or a step out of reach defeats the follow-up at contact',()=>{
  for(const action of ['turn','distance','expired']) {
    const {g,e}=scene()
    g.attack(true)
    g.update(.57,{x:0,z:0})
    assert.ok(e.reel)
    if(action==='expired') {
      while(e.reel) g.stepEnemy(e,1/120,1/120)
    }
    g.kick()
    g.update(.18,{x:0,z:0})
    if(action==='turn') g.look(Math.PI/3,0)
    if(action==='distance') g.pos.z+=.9
    g.update(.02,{x:0,z:0})
    assert.ok(!e.knockdown && !e.dead)
    assert.equal(e.reel?.force,action==='expired' ? 1.18 : .9)
  }
})
