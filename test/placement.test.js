import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3 } from 'three/webgpu'
import { Game } from '../src/game.js'
import { maps } from '../src/levels.js'
import { makeDrop } from '../src/view.js'
import { vec } from '../src/space.js'

const eyes = [{eye:vec(-5,1.6,2)}, {eye:vec(3,2,-7)}]
function checkSupport(view,d) {
  view.root.updateMatrixWorld(true)
  const bounds = new Box3().setFromObject(view.model,true)
  const surface = d.pos.y-.24+(d.surfaceOffset ?? 0)
  const offset = bounds.min.y-surface
  assert.ok(Math.abs(offset-.0015)<.0001, d.kind+' at '+d.pos.toArray()+' clearance '+offset)
  return view.model.matrixWorld.clone()
}

test('authored gear rests on the support from the first frame regardless of the camera',()=>{
  for (const [i,map] of maps.entries()) {
    const g=new Game(map,i,1,false)
    const gear=g.drops.filter(d=>!d.stock)
    assert.ok(gear.length)
    for (const d of gear) {
      const view=makeDrop(d)
      view.update(0,null,eyes[0])
      const first=checkSupport(view,d)
      view.update(10,d,eyes[1])
      assert.ok(first.equals(checkSupport(view,d)))
    }
  }
})

test('a tumbling prop settles once on landing and keeps its world pose',()=>{
  for(const kind of ['pulse','stream','scatter','lance','disc','maul','saber','shard']) {
    const d={kind,pos:vec(.5,1,0),spin:4,id:2,age:.6,ground:false}
    const view=makeDrop(d)
    view.update(1,null,eyes[0])
    d.ground=true
    d.pos.y=.24
    view.update(1.1,null,eyes[0])
    view.update(1.26,null,eyes[0])
    const rest=checkSupport(view,d)
    view.update(3,null,eyes[1])
    assert.ok(rest.equals(checkSupport(view,d)))
  }
})

test('restricted items stay in the scene without advertising a pickup',()=>{
  const game=new Game(maps[0],0,1,false,undefined,false,undefined,['blades'])
  for(const [kind,visible] of [['pulse',false],['saber',true]]) {
    const d=game.drop({kind,ammo:1},vec(0,1,0),vec())
    const view=makeDrop(d)
    view.update(0,null,game)
    assert.ok(view.root.visible)
    assert.equal(view.root.children.find(c=>c.isSprite).visible,visible)
  }
})
