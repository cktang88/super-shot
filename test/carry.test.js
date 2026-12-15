import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, gear } from '../src/game.js'
import { createSentinel } from '../src/sentinels.js'
import { enemyPose } from '../src/shot.js'
import { up } from '../src/space.js'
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
