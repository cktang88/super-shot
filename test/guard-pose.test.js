import { GuardPose } from '../src/guard.js'
import { Game, guardCooldown } from '../src/game.js'
import { vec, clamp } from '../src/space.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createSentinel } from '../src/sentinels.js'
import { skipOpening } from '../tools/fixture.js'

test('a guard flows from the interrupted pose into a sleeve sweep and recovers',()=>{
  for(const [type,kind] of [['ranger','pulse'],['ranger','lance'],['runner','saber'],['warden','maul']]) {
    const actor=createSentinel(type)
    const {hands,torso,elbows,shoulders}=actor.landmarks
    const pose={kind,deflector:true}
    actor.animate({...pose,charge:.84})
    const previous=hands.map(h=>h.position.clone())
    for(let frame=0;frame<=100;frame++) {
      actor.animate({...pose,guard:1-frame/100})
      for(let i=0;i<2;i++) {
        const p=hands[i].position, elbow=elbows[i].position
        const label=kind+' frame '+frame+' arm '+i
        assert.ok(previous[i].distanceTo(p)<(frame===0 ? .0001 : .17),label)
        assert.ok(Math.abs(elbow.distanceTo(p)-.349)<.001,label)
        assert.ok(Math.abs(elbow.distanceTo(shoulders[i].position)-.313)<.001,label)
        previous[i].copy(p)
      }
      if(frame===8) assert.ok(hands[1].position.y>torso.position.y+.61,kind)
      if(frame===15) assert.ok(hands[1].position.x>.32,kind)
    }
    actor.animate({...pose,deflector:false})
    hands.forEach((h,i)=>assert.ok(h.position.distanceTo(previous[i])<.0001,kind))
  }
})

test('an anticipated block reaches the chest before the flash and follows through',()=>{
  const actor=createSentinel('runner')
  const {hands,torso}=actor.landmarks
  const pose={kind:'saber',deflector:true}
  for(let i=0;i<=20;i++) actor.animate({...pose,guardPrep:i/20})
  const start=hands[1].position.clone()
  assert.ok(start.y>torso.position.y+.61 && Math.abs(start.x)<.15)
  actor.animate({...pose,guard:1})
  assert.ok(start.distanceTo(hands[1].position)<.0001)
  actor.animate({...pose,guard:.92})
  assert.ok(hands[1].position.x>.35)
})

test('the cuff covers the actual contact from either flank, above or below',()=>{
  const up=vec(0,1,0)
  const world={bolts:[],drops:[]}
  for(const [type,kind] of [['ranger','pulse'],['runner','saber'],['warden','maul']]) {
    const rig=createSentinel(type)
    for(const y of [.12,.34,.7,1,1.32,1.65,1.86,2.1,2.16]) for(const angle of [0,.8,-.8,1.5,-1.5,3]) {
      for(const radius of [.39,.53,.58]) {
        const guard=new GuardPose()
        const dir=vec(Math.sin(angle),0,Math.cos(angle))
        const contact=dir.multiplyScalar(radius)
        contact.y=y
        const e={deflector:true,gait:{yaw:.1},guard:guardCooldown,guardContact:contact}
        const yaw=guard.update(e,world,0)
        rig.animate({kind,deflector:true,guard:1,guardPrep:guard.weight,guardPoint:guard.point})
        const {hands,elbows,shoulders}=rig.landmarks
        const [a,b,c]=[shoulders,elbows,hands].map(pair=>pair[1].position.clone().applyAxisAngle(up,yaw))
        const upper=b.clone().sub(a), lower=c.clone().sub(b)
        const along=clamp(contact.clone().sub(b).dot(lower)/lower.lengthSq())
        const error=b.clone().addScaledVector(lower,along).distanceTo(contact)
        const label=[type,y,angle,radius].join(' ')
        assert.ok(error<.035,label+' miss '+error)
        assert.ok(Math.abs(lower.length()-.349)<1e-6,label+' forearm')
        assert.ok(upper.angleTo(lower)<2.48,label+' elbow')
        e.guard=guardCooldown-.46
        assert.equal(guard.update(e,world,.46),e.gait.yaw)
        assert.equal(guard.weight,0)
      }
    }
  }
})

test('a moving defender follows the first intercept and ignores the departing object',()=>{
  const e={deflector:true,gait:{yaw:-.46,vx:.6,vz:.1},pos:vec(1,0,1),guard:0}
  const guard=new GuardPose()
  const b={pos:vec(1.25,1.65,2.45),dir:vec(0,0,-1),speed:7.5,hit:new Set()}
  const d={pos:vec(.72,.88,2.25),vel:vec(0,-.4,-6),thrown:true,hit:new Set()}
  const world={bolts:[b],drops:[d],space:{clear:()=>true},scenery:{obstructs:()=>false}}
  guard.update(e,world,0)
  for(let frame=0;frame<14;frame++) {
    b.pos.addScaledVector(b.dir,b.speed/120)
    d.pos.addScaledVector(d.vel,1/120)
    e.pos.addScaledVector(vec(.6,0,.1),1/120)
    guard.update(e,world,(frame+1)/120)
  }
  assert.ok(guard.weight>.9 && guard.point.y<.9)
  assert.ok(Math.abs(Math.hypot(guard.point.x,guard.point.z)-.58)<.001)
  e.guardContact=guard.contact.clone()
  e.guard=guardCooldown
  const contact=guard.point.clone()
  d.pos.set(0,1,9)
  guard.update(e,world,.14)
  assert.ok(guard.point.distanceTo(contact)<1e-6)
  e.stun=1
  assert.equal(guard.update(e,world,.15),e.gait.yaw)
})

test('a nearby suit braces before a very short flight without spending its guard',()=>{
  for(const kind of ['mug','pulse']) {
    const g=new Game({bounds:[8,8],start:[0,5],boxes:[],spawns:[[0,0]],items:[],
      waves:[[[0,'saber',0]]]},0,1,false)
    g.reinforce(5)
    const [e]=g.enemies
    e.deflector=true
    e.wait=5
    g.item={kind,ammo:1}
    g.pos.z=1.35
    g.viewport(16/9)
    const pose=new GuardPose()
    const rig=createSentinel('runner')
    const up=vec(0,1,0)
    let previous,step=0
    for(let frame=0;frame<120 && !e.guard;frame++) {
      if(frame===45) {
        assert.equal(e.guard,0)
        assert.ok(pose.weight>.9)
        g.attack()
      }
      g.update(1/120,{x:0,z:0})
      const yaw=pose.update(e,g,g.time)
      rig.animate({...e,guard:e.guard/guardCooldown,guardPrep:pose.weight,
        guardPoint:pose.point,melee:true,time:g.time})
      const hand=rig.landmarks.hands[1].position.clone().applyAxisAngle(up,yaw).add(e.pos)
      if(previous) step=Math.max(step,hand.distanceTo(previous))
      previous=hand
    }
    assert.ok(e.guard>0 && !e.dead)
    assert.ok(step<.065,kind+' hand moved '+step)
  }
})

test('an advancing defender holds the cuff through a continuous burst and eases out',()=>{
  let blocks=0
  const g=skipOpening(new Game({bounds:[9,9],start:[0,5],boxes:[],spawns:[[0,0]],items:[],
    waves:[[[0,'pulse',0]]]},1,1,false,name=>{if(name==='deflect') blocks++}))
  const [e]=g.enemies
  e.deflector=true
  e.wait=e.advanceUntil=10
  g.item={kind:'stream',ammo:14}
  g.viewport(16/9)
  const rig=createSentinel(e.type), pose=new GuardPose()
  const up=vec(0,1,0)
  let previous
  for(let frame=0;frame<1000;frame++) {
    g.update(1/60,{x:0,z:0,fire:true})
    const yaw=pose.update(e,g,g.time)
    rig.animate({...e,guard:e.guard/guardCooldown,guardPrep:pose.weight,guardPoint:pose.point,time:g.time})
    const hand=rig.landmarks.hands[1].position.clone().applyAxisAngle(up,yaw)
    if(previous) assert.ok(previous.distanceTo(hand)<.06,'jump at frame '+frame)
    previous=hand
    if(!e.guardContact) continue
    if(e.guard<=guardCooldown-1) continue
    assert.equal(pose.weight,1)
    const elbow=rig.landmarks.elbows[1].position.clone().applyAxisAngle(up,yaw)
    const cuff=hand.clone().sub(elbow)
    const along=clamp(e.guardContact.clone().sub(elbow).dot(cuff)/cuff.lengthSq())
    assert.ok(elbow.addScaledVector(cuff,along).distanceTo(e.guardContact)<.04)
  }
  assert.equal(blocks,14)
  assert.ok(!e.dead && !pose.weight)
})
