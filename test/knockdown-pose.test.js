import test from 'node:test'
import assert from 'node:assert/strict'
import { createSentinel } from '../src/sentinels.js'
import { fallTime, knockdownTime } from '../src/knockdown.js'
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
      if(Math.abs(t-fallTime)<.02) {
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
    const a=sample(fallTime+.45)
    assert.ok(a[0].y>.3 && a[0].y<.46)
    assert.ok((a[4].y-a[5].y)*side>.08)
    const b=sample(fallTime+.81)
    assert.ok(b[0].y>.64 && b[4].y>.7 && b[5].y>.7)
  }
})

test('a knocked down actor breaks apart without springing to their feet',()=>{
  for(const t of [.4,1,fallTime+.46]) {
    const {sample}=landing(-1,0)
    sample(0)
    const frozen=sample(t)
    for(const death of [.04,.4,.97]) assert.deepEqual(sample(t,death),frozen)
  }
})

test('both arms brace, load and release without folding or snapping on oblique impacts',()=>{
  // Exercise the interrupted stumble and both sides of the front/back
  // transition. A wrist at floor height alone says nothing about the elbow.
  for(const kind of ['ranger','runner','warden']) {
    const rig=createSentinel(kind)
    const {shoulders,elbows,hands}=rig.landmarks
    for(const degrees of [0,45,90,105,135,180,-45,-90,-105,-135]) {
      const angle=degrees*Math.PI/180
      const state={back:Math.cos(angle),lateral:Math.sin(angle),turn:.62,time:0}
      const support=state.lateral<-.15 ? 0 : 1
      const actor={kind:'fists',armed:false,melee:true,pos:vec()}
      rig.animate(actor)
      for(let frame=0;frame<19;frame++)
        rig.animate({...actor,reel:{...state,force:1},stun:1-frame/90})
      const planted=[],previous=[]
      let low,high,tilt=0
      for(let frame=0;frame<knockdownTime*120;frame++) {
        const t=state.time=frame/120, rise=t-fallTime
        const label=kind+' '+degrees+'° at '+t.toFixed(3)
        rig.animate({...actor,knockdown:state,stun:1-t/knockdownTime})
        if(t<fallTime) tilt=Math.max(tilt,shoulders[1-support].position.y-shoulders[support].position.y)
        for(let i=0;i<2;i++) {
          const a=shoulders[i].position, b=elbows[i].position, c=hands[i].position
          const arm=b.clone().sub(a), forearm=c.clone().sub(b)
          const inside=180-arm.angleTo(forearm)*180/Math.PI
          assert.ok(Math.abs(arm.length()-.313)<1e-5 && Math.abs(forearm.length()-.349)<1e-5,label)
          if(t>.16) {
            assert.ok(inside>42 && inside<159,label+' elbow '+inside)
            const fingers=vec(0,0,1).applyQuaternion(hands[i].quaternion)
            assert.ok(fingers.angleTo(forearm)<1.2,label+' wrist')
          }
          if(previous[i]) {
            assert.ok(arm.angleTo(previous[i].arm)<(t<.16 ? .23 : .16),label+' arm jump')
            assert.ok(hands[i].quaternion.angleTo(previous[i].q)<.16,label+' glove flip')
          }
          previous[i]={arm,q:hands[i].quaternion.clone()}
          assert.ok(b.y>.063 && c.y>.05,label+' floor')
          if(c.y<.068) planted[i]??=t
          if(i===support && rise>.22 && rise<.335) {
            low??={pos:c.clone(),inside}
            high=inside
            assert.ok(c.distanceTo(low.pos)<.013,label+' palm slip')
          }
        }
      }
      assert.ok(high>low.inside+10,kind+' '+degrees+' push')
      assert.ok(planted[1-support]>planted[support]+.02,kind+' '+degrees+' contact order')
      if(Math.abs(state.lateral)>.65) assert.ok(tilt>.125,kind+' '+degrees+' shoulder roll')
    }
  }
})
