import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3 } from 'three/webgpu'
import { Game,gear } from '../src/game.js'
import { vec } from '../src/space.js'
import { makeDrop } from '../src/view.js'

function arena(extra={}) {
  const hits=[]
  const g=new Game({bounds:[9,9],start:[0,2],boxes:[],items:[],spawns:[[4,6]],
    waves:[[[0,'stream',0]]],...extra},1,1,false,(name,event)=>{
    if(name==='clatter') hits.push(event)
  })
  const drop=(kind,p=vec(0,1.5,0),v=vec())=>g.drop({kind,ammo:1},p,v)
  return {g,drop,hits}
}
function step(g,d,seconds,check=()=>{},hz=144) {
  for(let i=0;i<Math.round(seconds*hz);i++){
    g.stepDrop(d,1/hz,1/hz)
    check()
  }
}

test('loose props bounce, lose energy and sleep with the rendered mesh on the floor',()=>{
  for(const kind of Object.keys(gear).filter(k=>k!=='fists')){
    const {g,drop,hits}=arena()
    const d=drop(kind,vec(0,1.5,0),vec(1,.2,1.8))
    const view=makeDrop(d)
    let rise=0
    step(g,d,3,()=>{
      if (hits.length) rise=Math.max(rise,d.bottom)
      if (!d.ground) assert.ok(d.bottom>=-.001,kind)
    })
    assert.ok(hits.length>=1 && hits[0].speed>2,kind)
    assert.ok(hits[0].normal.y>.99 && Math.abs(hits[0].pos.y)<.025,kind)
    assert.ok(rise>.005 && rise<.55,kind)
    assert.ok(d.ground && d.vel.length()===0,kind)
    view.update(3,null,g)
    view.root.updateMatrixWorld(true)
    const bottom=new Box3().setFromObject(view.model,true).min.y
    assert.ok(bottom>=0 && bottom<.004,kind+' clearance '+bottom)
    const pose=view.model.matrixWorld.clone(), n=hits.length
    step(g,d,.5)
    view.update(3.5,null,g)
    view.root.updateMatrixWorld(true)
    assert.deepEqual(view.model.matrixWorld,pose)
    assert.equal(hits.length,n)
  }
})

test('the loose body cannot tunnel through a thin window or ceiling slab',()=>{
  const {g,drop,hits}=arena({boxes:[[0,0,6,6,.2,2]],props:[[0,0,4,.026,1.99,'glass']]})
  const d=drop('stream',vec(0,1,-1.5),vec(0,6,6))
  step(g,d,3,()=>{
    assert.ok(d.pos.z<0 && d.centerY<2 && d.bottom>=0)
  },30)
  assert.ok(g.scenery.objects[0].intact && d.ground)
  assert.ok(hits.some(h=>h.normal.z<-.9))
  assert.ok(hits.some(h=>h.normal.y<-.9))

  // At higher horizontal speed the window is hit before the ceiling.
  const fast=arena({props:[[0,0,4,.026,1.99,'glass']]})
  const other=fast.drop('stream',vec(0,1,-1.5),vec(0,0,12))
  step(fast.g,other,2,()=>assert.ok(other.pos.z<0),30)
  assert.ok(fast.hits.some(h=>h.normal.z<-.9))
})

test('landings use actual treads, elevated supports and the edge of a desk',()=>{
  const {g,drop}=arena({stairs:[[0,0,4,8,3.6,'-z']],boxes:[[0,-5,4,2,.18,3.42]]})
  const d=drop('brick',vec(0,2.45,0))
  step(g,d,3)
  assert.ok(d.ground && d.bottom>1)
  assert.ok(Math.abs(d.bottom*21/3.6-Math.round(d.bottom*21/3.6))<.01)
  const top=drop('book',vec(0,4.3,-5))
  step(g,top,3)
  assert.ok(top.ground && Math.abs(top.bottom-3.6)<.001)
  const desk=arena({boxes:[[0,0,1,2,1]]})
  const loose=desk.drop('pulse',vec(.25,1.5,0),vec(2,0,0))
  step(desk.g,loose,3)
  assert.ok(loose.ground && loose.pos.x>.5 && loose.bottom<.001)
})

test('a resting object falls again when its support breaks and remains available to pick up',()=>{
  const {g,drop}=arena({props:[[0,0,3,2,1,'crate']]})
  const d=drop('pulse',vec(0,1.65,0))
  step(g,d,3)
  assert.ok(d.ground && Math.abs(d.bottom-1)<.001)
  g.scenery.break(g.scenery.objects[0],vec(0,1,0),vec(1,0,0))
  step(g,d,.15)
  assert.ok(!d.ground && d.vel.y<0)
  step(g,d,2)
  assert.ok(d.ground && d.bottom<.001)
  g.item={kind:'fists'}
  g.pitch=-.58
  assert.equal(g.target()?.action,'Take')
  g.take()
  g.update(.01,{x:0,z:0})
  assert.ok(d.remove && !g.loose.bodies.has(d))
})

test('the same world-time drop is stable at different frame rates',()=>{
  const simulate=hz=>{
    const {g,drop}=arena()
    const d=drop('scatter',vec(0,1.7,.4),vec(.4,0,.8))
    step(g,d,2,undefined,hz)
    return [d.pos.toArray(),d.orientation.toArray(),d.ground]
  }
  assert.deepEqual(simulate(30),simulate(144))
})

test('loose props stack, and picking one up wakes only the supported item',()=>{
  const {g,drop}=arena()
  const base=drop('brick',vec(0,.6,0))
  step(g,base,2)
  const far=drop('book',vec(6,.6,0))
  step(g,far,2)
  const top=drop('can',vec(base.pos.x,.25,base.pos.z))
  step(g,top,2)
  assert.ok(base.ground && top.ground && top.bottom>.04)
  const original=far.pos.clone()
  base.remove=true
  step(g,top,.08)
  assert.ok(!top.ground && top.vel.y<0)
  assert.ok(far.ground && far.pos.equals(original))
  step(g,top,2)
  assert.ok(top.ground && top.bottom<.001)
})
