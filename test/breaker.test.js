import test from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three/webgpu'
import { Breakables } from '../src/breakables.js'
import { fireInk, stepInk, inkPulse, inkCharge } from '../src/breaker.js'
import { Game } from '../src/game.js'
import { enemyShot } from '../src/shot.js'
import { campaign } from '../src/levels.js'
import { up, vec } from '../src/space.js'

const pane=[0,0,3,.08,2.6,'glass']
function stage(props=[],boxes=[]) {
  const events=[]
  const map={bounds:[12,12],start:[0,3,0],spawns:[],items:[],waves:[[]],props,boxes}
  const g=new Game(map,3,1,false,(type,data)=>events.push([type,data]))
  const e={kind:'lance',id:1,wait:.2,pos:vec(0,0,-4),charge:.8,lock:up(g.pos,1.32)}
  const release=()=>fireInk(g,e,up(e.pos,1.32),vec(0,0,1))
  return {g,e,events,release}
}
function advance(g,b) {
  for(let i=0;!b.remove && i<1440;i++) stepInk(g,b,1/144)
  assert.equal(b.remove,true)
}

test('Breaker warning stays fixed on the old location as the player sidesteps',()=>{
  const {g,e,release,events}=stage()
  const b=release()
  assert.equal(b.ink,true)
  assert.equal(b.hostile,true)
  assert.ok(b.speed<g.shotSpeed*.6)
  assert.ok(e.wait>1.4)
  g.pos.x+=1.45
  advance(g,b)
  assert.ok(b.pos.distanceTo(e.lock)<1e-6)
  assert.equal(g.life,g.maxLife)
  assert.equal(events.filter(([type])=>type==='inkBurst').length,1)
})

test('a close contact has a half-second travel budget and deals one hit',()=>{
  const {g,e,release}=stage()
  e.pos.z=g.pos.z-1.8
  const b=release()
  assert.ok(b.limit/b.speed>=.5)
  advance(g,b)
  assert.equal(g.life,g.maxLife-1)
})

test('a partition shields one splash while breaking along with nearby panels and props',()=>{
  const {g,e,release}=stage([pane,[4,0,5,.08,2.6,'glass'],[1,-1,.8,.8,.8,'crate'],[5,1,1,1,1,'vase'],[0,1.5,.64,.64,.92,'core']])
  g.pos.z=.6
  e.lock=up(g.pos,1.32)
  const b=release()
  assert.ok(b.mark.z<0)
  advance(g,b)
  assert.equal(g.life,g.maxLife)
  assert.deepEqual(g.scenery.objects.map(p=>p.intact),[false,false,false,true,true])
  advance(g,release())
  assert.equal(g.life,g.maxLife-1)
})

test('permanent walls shield actors and props from a burst',()=>{
  const {g,e,release}=stage([[1,.8,.45,.45,.8,'crate']],[[0,0,3,.2,3]])
  g.pos.z=.45
  e.lock=up(g.pos,1.32)
  advance(g,release())
  assert.equal(g.life,g.maxLife)
  assert.ok(g.scenery.objects[0].intact)
})

test('Breaker marked panels in Headquarters, Works and Backstage use real mapped collisions',()=>{
  for(const index of [3,2,8]) {
    const glass=campaign[index][0].props.filter(p=>p[5]==='glass')
    const g=new Game(campaign[index][0],index,1,false)
    const p=g.scenery.objects.find(o=>o.kind==='glass')
    const axis=p.box[2]<p.box[3] ? vec(1,0,0) : vec(0,0,1)
    const start=p.center.clone().addScaledVector(axis,-.37)
    const e={pos:up(start,-1.32),kind:'lance',id:1,wait:0,lock:p.center.clone().add(axis)}
    advance(g,fireInk(g,e,start,axis))
    assert.equal(p.intact,false,String(index))
    assert.ok(glass.length>1)
  }
})

test('marked glass resets, windup and flight update, and a reflected pulse sheds its warning',()=>{
  const {g,e,release}=stage([pane])
  const parts=new Breakables(new Group(),{})
  parts.reset(g.map.props)
  g.boss={id:'breaker'}
  parts.update(.01,g)
  assert.equal(parts.materials.breaker.value,1)
  g.boss=null
  parts.update(.01,g)
  assert.equal(parts.materials.breaker.value,0)
  parts.dispose()
  const charge=inkCharge(e)
  charge.update(.5,null,g)
  const b=release(), flight=inkPulse(b)
  flight.update(.5)
  b.hostile=false
  flight.update(.6)
  assert.deepEqual(flight.root.children.map(c=>c.visible),[false,false,true])
})

test('the real Breaker handoff enters charge, locks the old point, and releases a single ink pulse',()=>{
  const events=[]
  const map={...campaign[2][1],checkpoints:null,waves:[[],[],[]]}
  const g=new Game(map,2,1,false,name=>events.push(name))
  g.finale='breaker'
  g.update(.03,{x:0,z:0})
  const direction=g.intro.direction.clone()
  g.skipIntro()
  const [e]=g.enemies
  g.pos.copy(e.pos).addScaledVector(direction,3.45)
  g.invuln=0
  for(let i=0;i<480 && !e.lock;i++) g.stepEnemy(e,1/120,1/120)
  assert.ok(e.lock)
  const old=e.lock.clone()
  g.pos.addScaledVector(vec(direction.z,0,-direction.x),-2.6)
  for(let i=0;i<120 && !g.bolts.length;i++) g.stepEnemy(e,1/120,1/120)
  assert.equal(g.bolts.length,1)
  const [b]=g.bolts
  assert.ok(b.ink)
  for(let i=0;i<480 && !b.remove;i++) g.stepBolt(b,1/120)
  assert.ok(b.remove)
  assert.ok(b.pos.distanceTo(old)<.02)
  assert.equal(g.life,g.maxLife)
  assert.deepEqual(events.filter(n=>n==='enemyFire' || n==='inkBurst'),['enemyFire','inkBurst'])
})

test('glass within the start of a charge gives a single consistent warning on the near side',()=>{
  const {g,e}=stage([[0,-3.35,3,.08,2.6,'glass']])
  const charge=inkCharge(e)
  charge.update(.1,null,g)
  const {source,axis}=enemyShot(e,e.lock)
  const b=fireInk(g,e,source,axis)
  assert.ok(source.z>-3.35 && b.mark.z<-3.35)
  assert.deepEqual(charge.root.children[0].position,b.pos)
  assert.deepEqual(charge.root.children[1].position,b.mark)
  advance(g,b)
  assert.equal(g.scenery.objects[0].intact,false)
})

test('breaking the targeted panel during flight keeps the splash at its promised location',()=>{
  const {g,release}=stage([pane])
  const b=release()
  stepInk(g,b,1/144)
  g.scenery.objects[0].intact=false
  advance(g,b)
  assert.ok(Math.abs(b.pos.z-b.mark.z)<1e-4)
  assert.equal(g.life,g.maxLife)
})
