import test from 'node:test'
import assert from 'node:assert/strict'
import { createSentinel } from '../src/sentinels.js'
import { fallTime, floorTime, knockdownTime } from '../src/knockdown.js'
import { vec } from '../src/space.js'

function landing(back,lateral,turn=1,compact=0) {
  const rig=createSentinel('ranger')
  const state={back,lateral,turn,compact,time:0}
  const actor={armed:false,kind:'fists',melee:true,pos:vec()}
  rig.animate(actor)
  const {hip,head,knees,hands,elbows}=rig.landmarks
  const joints=[hip,head,...knees,...hands,...elbows,...rig.feet]
  const positions=()=>joints.map(j=>j.position.clone())
  const sample=(t,death=0)=>{
    state.time=t
    const travel=.45*(1-Math.exp(-6.6*Math.min(.5,t)))
    actor.pos.set(lateral*travel,0,-back*travel)
    rig.animate({...actor,knockdown:t<knockdownTime ? state : null,
      stun:Math.max(0,1-t/knockdownTime),death})
    return positions()
  }
  return {sample,positions}
}

test('a fall starts in the interrupted pose, lands along the impulse and returns to standing',()=>{
  for(const [back,lateral] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const {sample,positions}=landing(back,lateral,lateral||1)
    const rest=positions()
    let previous=sample(0)
    for(const i of [0,1,4,5]) assert.ok(previous[i].distanceTo(rest[i])<.0001)
    for(let i=1;i<=Math.ceil(knockdownTime*60);i++) {
      const t=i/60
      const pose=sample(t)
      const [hips,head,,,left,right]=pose
      if(t>=fallTime && t<fallTime+floorTime) {
        assert.ok(hips.y<.19 && head.y<.21)
        assert.ok(head.x*lateral-head.z*back>.70)
        assert.ok(left.y<.12 && right.y<.12)
      }
      for(const [j,p] of pose.entries()) {
        assert.ok(p.y>=-.002,'floor '+j+' at '+t)
        assert.ok(p.distanceTo(previous[j])<.19,'jump '+j+' at '+t)
      }
      previous=pose
    }
    assert.ok(previous[1].y>1.6)
  }
})

test('a recovery uses a support hand, then releases it as the hips rise',()=>{
  for(const side of [-1,1]) {
    const {sample}=landing(1,0,side,1)
    sample(0)
    const a=sample(fallTime+floorTime+.45)
    assert.ok(a[0].y>.3 && a[0].y<.46)
    assert.ok((a[4].y-a[5].y)*side>.08)
    const b=sample(fallTime+floorTime+.81)
    assert.ok(b[0].y>.64 && b[4].y>.7 && b[5].y>.7)
  }
})

test('a knocked down actor breaks apart without springing to their feet',()=>{
  for(const t of [.4,1,fallTime+floorTime+.46]) {
    const {sample}=landing(-1,0)
    sample(0)
    const frozen=sample(t)
    for(const death of [.04,.4,.97]) assert.deepEqual(sample(t,death),frozen)
  }
})
