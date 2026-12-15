import test from 'node:test'
import assert from 'node:assert/strict'
import { Gait } from '../src/gait.js'
import { createSentinel } from '../src/sentinels.js'
import { vec } from '../src/space.js'

const dt = 1/144
const flat = { stairs:[] }
const actor = () => ({
  id:1, type:'runner', kind:'saber', pos:vec(0,0,0), charge:0, attack:0, vy:0,
})

test('the solved soles stay planted through a sprint, sidestep and retreat',()=>{
  const e=actor(), target=vec(0,0,10)
  const gait=new Gait(e,target)
  const model=createSentinel(e.type)
  const last=[], planted=[0,0]
  for (let i=0;i<720;i++) {
    if (i<144) e.pos.z+=4.3*dt
    else if (i<360) e.pos.x+=1.37*dt
    else if (i<576) e.pos.z-=1.3*dt
    target.copy(e.pos)
    target.z+=10
    gait.update(e,target,dt,flat)
    model.root.position.copy(e.pos)
    model.root.rotation.y=gait.yaw
    model.animate({...e,gait,time:i*dt})
    for(const [j,foot] of gait.feet.entries()) {
      const point=model.feet[j].getWorldPosition(vec())
      if (foot.planted) {
        assert.ok(Math.abs(point.y-.001)<.002)
        if (last[j]) {
          assert.ok(point.distanceTo(last[j])<.002)
          planted[j]++
        }
        last[j]=point
      } else last[j]=null
    }
    if (i===320) assert.ok(gait.strafe>.7)
    if (i===530) assert.ok(gait.forward<-.95)
  }
  assert.ok(planted.every(n=>n>140))
  assert.ok(gait.feet.every(foot=>foot.planted))
  assert.ok(gait.speed<.001)
})

test('a stationary turn lifts the feet and the final pose faces the target',()=>{
  const e=actor(), target=vec(0,0,4)
  const gait=new Gait(e,target)
  target.set(3,0,-2)
  let lifted=false
  for(let i=0;i<360;i++) {
    const previous=gait.yaw
    gait.update(e,target,dt,flat)
    assert.ok(Math.abs(gait.yaw-previous)<8*dt)
    lifted ||= gait.feet.some(f=>f.y>.15)
  }
  assert.ok(lifted)
  assert.ok(gait.feet.every(f=>f.planted))
  for (const phase of ['charge','attack']) {
    e.charge=e.attack=0
    e[phase]=.95
    target.x*=-1
    gait.update(e,target,dt,flat)
    assert.ok(Math.abs(gait.look)<1e-6)
    assert.ok(Math.cos(gait.yaw-Math.atan2(target.x,target.z))>.999999)
  }
})

test('planted soles rest on rendered treads while the actor follows a smooth ramp',()=>{
  const space={stairs:[[0,3.5,3,7,3.6,'z']]}
  const e=actor(), target=vec(0,3.6,12)
  const gait=new Gait(e,target)
  let contacts=0
  for(let i=0;i<400;i++) {
    e.pos.z+=2.6*dt
    e.pos.y=3.6*Math.min(e.pos.z/7,1)
    gait.update(e,target,dt,space)
    for(const foot of gait.feet) {
      if (!foot.planted || e.pos.z<.9) continue
      const y=e.pos.y+foot.y-.1
      const step=y/(3.6/21)
      assert.ok(Math.abs(step-Math.round(step))<1e-5)
      contacts++
    }
  }
  assert.ok(contacts>100)
})

test('foot tracks narrow at walking speed and shoulder rotation counters the hips',()=>{
  const e=actor(), target=vec(0,0,12)
  e.type='ranger'
  e.kind='pulse'
  const gait=new Gait(e,target)
  const model=createSentinel(e.type)
  let sum=0,feet=0,n=0
  for(let i=0;i<500;i++) {
    e.pos.z+=1.65*dt
    gait.update(e,target,dt,flat)
    model.animate({...e,gait,time:i*dt})
    if(i<200) continue
    const {hip,torso}=model.landmarks
    sum+=hip.rotation.y*(torso.rotation.y+.21)
    feet+=gait.feet[1].x-gait.feet[0].x
    n++
  }
  assert.ok(sum/n<-.0004)
  assert.ok(feet/n>.11 && feet/n<.20)
})

test('long lateral steps leave room between the boots without falling behind',()=>{
  for (const side of [-1,1]) {
    const e=actor(), target=vec(0,0,12)
    const gait=new Gait(e,target)
    for(let i=0;i<576;i++) {
      e.pos.x+=side*1.3*dt
      target.x=e.pos.x
      gait.update(e,target,dt,flat)
      const [a,b]=gait.feet
      assert.ok(b.x-a.x>.127 && b.x-a.x<.66)
      assert.ok(Math.max(Math.abs(a.x),Math.abs(b.x))<.48)
    }
  }
})
