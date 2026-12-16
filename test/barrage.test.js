import assert from 'node:assert/strict'
import test from 'node:test'
import { Quaternion } from 'three/webgpu'
import { skipOpening } from '../tools/fixture.js'
import { Game } from '../src/game.js'
import { createSentinel } from '../src/sentinels.js'
import { tips } from '../src/shot.js'
import { duetPose, hasDuet } from '../src/barrage.js'
import { vec } from '../src/space.js'

const dt=1/144
function scene(boss,kind='stream') {
  const events=[]
  const g=skipOpening(new Game({
    bounds:[14,14],start:[0,7],boxes:[],spawns:[[0,0]],items:[],waves:Array(3).fill([[0,kind,0]]),
  },1,1,false,(name,data)=>{if(name==='enemyFire') events.push(data)}))
  const [e]=g.enemies
  Object.assign(e,{boss,wait:0,patrol:null,deflector:false})
  function steps(seconds) {
    for(let t=0;t<seconds-1e-8;t+=dt) {
      g.time+=dt
      g.stepEnemy(e,dt,dt)
    }
  }
  return {g,e,steps,events}
}

test('the Duet alternates wrists, both converging on the same announced point above or below',()=>{
  for(const kind of ['pulse','stream']) for(const elevation of [-2.5,1.5]) {
    const {g,e,steps}=scene('duet',kind)
    assert.ok(hasDuet(e))
    g.pos.y=elevation
    steps(.67)
    assert.ok(e.lock && g.bolts.length===0)
    const target=e.lock.clone()
    g.pos.x+=2
    steps(.44)
    assert.equal(g.bolts.length,2)
    const offset=target.clone().sub(e.pos)
    const first=duetPose(offset,kind)
    const yaw=new Quaternion().setFromAxisAngle(vec(0,1,0),Math.atan2(offset.x,offset.z))
    const rig=createSentinel('ranger',true)
    for(const [i,socket] of [rig.socket,rig.secondSocket].entries()) {
      const b=g.bolts[i]
      rig.animate({...e,melee:false,attack:1,firingPose:first,offhand:Boolean(i)})
      const tip=socket.localToWorld(vec(...tips[kind])).applyQuaternion(yaw).add(e.pos)
      assert.ok(tip.distanceTo(b.pos)<1e-6)
      assert.ok(b.dir.dot(target.clone().sub(b.pos).normalize())>.99999)
      assert.equal(b.speed,g.shotSpeed)
      assert.equal(b.attackerId,e.id)
    }
    assert.ok(g.bolts[0].pos.distanceTo(g.bolts[1].pos)>.35)
  }
})

test('Drummer commits to a long dodgeable lane and then moves during the full recovery',()=>{
  const {g,e,steps,events}=scene('drummer')
  steps(.81)
  assert.ok(e.lock)
  const target=e.lock.clone()
  g.pos.x+=2
  steps(2.2)
  assert.equal(events.length,13)
  assert.equal(g.bolts.length,13)
  assert.ok(e.recovery>2.65 && e.recovery<=2.8)
  for(const b of g.bolts) {
    assert.ok(b.dir.dot(target.clone().sub(b.pos).normalize())>.99999)
    for(let i=0;i<240 && !b.remove;i++) g.stepBolt(b,dt)
  }
  assert.equal(g.life,g.maxLife)
  const start=e.pos.clone()
  steps(2.65)
  assert.equal(events.length,13)
  assert.ok(e.recovery>0 && e.recovery<.15)
  assert.ok(start.distanceTo(e.pos)>.2 && !e.lock)
  steps(1.35)
  assert.ok(events.length>13)
})

test('overlapping the release point or blocking it with cover cancels the rest of the barrage',()=>{
  for(const cover of [true,false]) {
    const {g,e,steps}=scene('drummer')
    steps(1.2)
    assert.equal(g.bolts.length,1)
    if(cover) g.space.solids.push([e.pos.x,e.pos.z+.46,1,.08,2])
    else g.pos.copy(g.bolts[0].pos).setY(0)
    steps(.2)
    assert.equal(g.bolts.length,1)
    assert.ok(!e.burst && !e.lock)
  }
})

test('gear events keep one bolt per beat, and losing the prop interrupts the volley',()=>{
  const {g,e,steps}=scene('duet','scatter')
  steps(1.2)
  assert.equal(g.bolts.length,2)
  assert.ok(!hasDuet(e))
  const next=scene('drummer')
  next.steps(1.2)
  next.g.stagger(next.e,vec(0,0,-1),'kick',next.e.pos)
  next.steps(.5)
  assert.equal(next.g.bolts.length,1)
  assert.ok(!next.e.burst && !next.e.lock)
})

test('a boss pinned against a wall or overlapping the player can sidestep out and attack again',()=>{
  for(const separation of [0,.95]) {
    const {g,e,steps}=scene('duet')
    e.pos.set(0,0,-13.635)
    g.pos.copy(e.pos).z+=separation
    steps(.6)
    assert.equal(g.bolts.length,0)
    assert.ok(e.pos.z>=-13.635)
    steps(2.8)
    assert.ok(e.pos.distanceTo(g.pos)>2)
    assert.ok(g.bolts.length>0)
  }
})
