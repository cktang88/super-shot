import test from 'node:test'
import assert from 'node:assert/strict'
import { Quaternion, Vector3 } from 'three/webgpu'
import { flightPose } from '../src/flight.js'

const z=q=>new Vector3(0,0,1).applyQuaternion(q)
const drop=kind=>({kind,vel:new Vector3(.3,.2,-1),age:0,spin:0,thrown:true})

test('a thrown blade spins around its path as gravity bends it',()=>{
  const d=drop('saber')
  const animate=flightPose(d)
  const q=new Quaternion()
  for (let i=0;i<90;i++) {
    d.vel.y-=.008
    d.spin+=.1
    const previous=q.clone()
    animate(q)
    assert.ok(z(q).negate().distanceTo(d.vel.clone().normalize())<1e-6)
    if (i) assert.ok(Math.abs(q.angleTo(previous)-.1)<.001)
  }
})

test('disc stays edge-on to travel, banking with aim and spinning through a reversal',()=>{
  const poses=[]
  for (const rise of [-.65,.1,.85]) {
    const d=drop('disc')
    d.vel.y=rise
    const animate=flightPose(d)
    const q=new Quaternion()
    animate(q)
    poses.push(z(q))
    for(const velocity of [0,-1,-2,-3]) {
      d.vel.set(.3,rise,-1).multiplyScalar(velocity)
      d.spin+=.22
      const previous=q.clone()
      animate(q)
      assert.ok(Math.abs(z(q).dot(d.vel))<1e-6)
      assert.ok(Math.abs(q.angleTo(previous)-.22)<1e-6)
    }
    d.vel.x+=.13
    animate(q)
    assert.ok(Math.abs(z(q).dot(d.vel))<1e-6)
  }
  assert.ok(poses[0].x-poses[2].x>.4)
})

test('release and impact keep a continuous rotation in slow motion',()=>{
  for (const kind of ['saber','disc']) {
    const d=drop(kind)
    const rotation=new Quaternion(.25,.5,-.5,.12).normalize()
    const animate=flightPose(d,{rotation})
    const q=new Quaternion()
    animate(q)
    assert.ok(q.angleTo(rotation)<1e-6)
    for(let i=1;i<=25;i++) {
      d.age+=.004
      d.spin+=.06
      const previous=q.clone()
      animate(q)
      assert.ok(q.angleTo(previous)<.3)
    }
    const contact=q.clone()
    d.thrown=false
    animate(q)
    assert.ok(q.angleTo(contact)<1e-6)
    d.spin+=.06
    animate(q)
    assert.ok(Math.abs(q.angleTo(contact)-.06)<1e-6)
  }
})
