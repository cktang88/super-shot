import test from 'node:test'
import assert from 'node:assert/strict'
import { createSentinel } from '../src/sentinels.js'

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
