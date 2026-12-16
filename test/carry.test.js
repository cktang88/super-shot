import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, gear } from '../src/game.js'
import { createSentinel } from '../src/sentinels.js'
import { enemyPose } from '../src/shot.js'
import { up, vec } from '../src/space.js'
import { skipOpening } from '../tools/fixture.js'

test('elbow centers clear the jacket during locomotion, windup, contact and recovery',()=>{
  for(const kind of ['pulse','stream','lance','scatter','saber','maul','fists']) {
    const g=skipOpening(new Game({bounds:[30,30],boxes:[],items:[],props:[],
      spawns:[[0,0]],start:[0,5],waves:[[[0,kind,0]]]},0,1,false))
    const e=g.enemies[0]
    const model=createSentinel(e.type)
    const {torso,elbows,hands,shoulders}=model.landmarks
    const previous=[]
    for(let i=0;i<240;i++) {
      g.time+=1/60
      g.stepEnemy(e,1/60,1/60)
      e.gait.update(e,e.lock||g.pos,1/60,g.space)
      const melee=!!gear[kind].range
      const firingPose=melee?null:enemyPose(kind,(e.lock?.clone() || up(g.eye,-.39)).sub(e.pos))
      model.animate({...e,time:g.time,armed:kind!=='fists',melee,firingPose})
      elbows.forEach(({position},j)=>{
        const p=position.clone().sub(torso.position).applyQuaternion(torso.quaternion.clone().invert())
        const label=kind+' frame '+i+' arm '+j
        if(p.y>.07 && p.y<.565) assert.ok(Math.hypot(p.x/.15,p.z/.11)>1.15,label)
        assert.ok(Math.abs(position.distanceTo(hands[j].position)-.349)<.001,label)
        assert.ok(Math.abs(position.distanceTo(shoulders[j].position)-.313)<.001,label)
        if(previous[j]) assert.ok(position.distanceTo(previous[j])<(e.charge>.61?.136:.095),label)
        previous[j]=position.clone()
      })
    }
  }
})

test('the compact gesture rises from a lowered silhouette and keeps both elbows soft through extension',()=>{
  const rig=createSentinel('ranger')
  const {hands,elbows,shoulders}=rig.landmarks
  const firingPose=enemyPose('pulse',vec(0,1.23,6))
  let last, rest
  for(let frame=0;frame<=180;frame++) {
    const charge=frame<120 ? frame/120 : 0
    const attack=frame<120 ? 0 : 1-(frame-120)/60
    rig.animate({kind:'pulse',charge,attack,firingPose,time:frame/120})
    const pose=[...hands,...elbows].map(p=>p.position.clone())
    if(last) pose.forEach((p,i)=>assert.ok(p.distanceTo(last[i])<.054,'jump at '+frame+' joint '+i))
    if(frame===0) rest=pose
    for(const i of [0,1]) {
      const a=shoulders[i].position,b=elbows[i].position,c=hands[i].position
      const angle=a.clone().sub(b).angleTo(c.clone().sub(b))*180/Math.PI
      if(frame===0 || frame===180) {
        assert.ok(a.y-c.y>.30 && angle>140 && angle<168)
        assert.ok(c.distanceTo(rest[i])<.035)
      }
      if(frame===120) {
        assert.ok(angle>150 && angle<168)
        assert.ok(c.z-rest[i].z>.10 && c.y-rest[i].y>.28)
        assert.ok(Math.abs(a.y-c.y)<.05)
      }
    }
    const gap=hands[0].position.distanceTo(hands[1].position)
    assert.ok(gap>.06 && gap<.074)
    last=pose
  }
})
