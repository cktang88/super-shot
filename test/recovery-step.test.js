import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { vec } from '../src/space.js'
import { skipOpening } from '../tools/fixture.js'

function recover(kind,hz,run=0,wall=false) {
  const game=skipOpening(new Game({
    bounds:[12,12], start:[0,6], boxes:wall ? [[0,-.81,3,.3,2]] : [],
    items:[], spawns:[[0,0]], waves:[[[0,'pulse',0]]]
  },1,1,false))
  const dt=1/hz, e=game.enemies[0], gait=e.gait
  for(let i=0;i<run;i++) {
    e.pos.z+=dt*3.5
    gait.update(e,game.pos,dt,game.space)
  }
  game.stagger(e,vec(0,0,-1),kind,vec(0,1,e.pos.z))
  const steps=[], last=[null,null], moving=[false,false]
  let lowest=1
  for(let i=0;e.reel && i<hz;i++) {
    game.stepEnemy(e,dt,dt)
    if(!e.reel) break
    gait.update(e,game.pos,dt,game.space)
    lowest=Math.min(lowest,gait.hip.y)
    for(const [j,foot] of gait.feet.entries()) {
      const z=e.pos.z+foot.z
      assert.ok(Math.abs(foot.z)<.68)
      if(wall) assert.ok(z>-.59)
      if(foot.planted && last[j]!=null) assert.ok(Math.abs(last[j]-z)<.00001)
      last[j]=foot.planted ? z : null
      if(foot.y>.155) moving[j]=true
      if(foot.planted && moving[j]) {
        steps.push({t:i*dt,z,j})
        moving[j]=false
      }
    }
  }
  assert.ok(lowest>.68 && gait.feet.every(f=>f.planted))
  return steps
}

test('a backward balance step plants before the other boot makes a smaller correction',()=>{
  for(const hz of [30,60,144]) {
    const small=recover('punch',hz), large=recover('kick',hz)
    assert.equal(small.length,1)
    assert.equal(large.length,2)
    assert.ok(large[0].z<small[0].z-.2)
    assert.ok(large[0].t>.15 && large[0].t<.26)
    assert.ok(large[1].t>.46 && large[1].t<.59)
    assert.notEqual(large[0].j,large[1].j)
    assert.ok(large[0].z<large[1].z && large[1].z<-.45)
    recover('kick',hz,0,true)
  }
})

test('interrupting a sprint does not strand the supporting leg beyond reach',()=>{
  for(const frame of [5,13,26,44,58,95,154]) recover('kick',144,frame)
})
