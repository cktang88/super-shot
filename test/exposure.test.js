import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three/webgpu'
import { ForegroundLight, illumination } from '../src/exposure.js'
import { createHands, makeRelic } from '../src/relics.js'
import { maps } from '../src/levels.js'
import { vec } from '../src/space.js'

function scene(index,x=0,z=0,y=0) {
  const map=maps[index]
  return {
    index, pos:vec(x,y,z), space:{solids:map.boxes.concat(map.stairs??[])},
    scenery:{objects:[]},
  }
}
function exposure(index,x,z,y) {
  const game=scene(index,x,z,y)
  return illumination(game,game.pos.clone().add(vec(0,1.6,0)))
}

test('foreground receives sun in the opening and shade from cover on every map',()=>{
  assert.equal(exposure(0,0,9.8),1)
  assert.ok(exposure(0,6.2,8.95)<.3)
  assert.ok(exposure(1,0,7.8)<exposure(1,0,5.8)*.5)
  assert.ok(exposure(2,0,-8)<.25)
  assert.ok(exposure(3,0,-3)<exposure(3,0,-3,3.6)*.5)
  assert.ok(exposure(4,9,-12)<exposure(4,-6,4)*.5)
  assert.ok(exposure(5,0,-1)<exposure(5,3.35,10.57)*.5)
})

test('a sheet of clear glass passes daylight, but opaque scenery blocks it until broken',()=>{
  const game=scene(0,0,9.8), eye=vec(0,1.6,9.8)
  const panel={intact:true,kind:'glass',box:[-1,9,1.4,1.4,3,0]}
  game.scenery.objects.push(panel)
  assert.equal(illumination(game,eye),1)
  panel.kind='crate'
  assert.ok(illumination(game,eye)<.5)
  panel.intact=false
  assert.equal(illumination(game,eye),1)
  game.raining=true
  assert.ok(illumination(game,eye)<.8)
})

test('shade eases at doorways, resets on restart and never darkens shared world templates',()=>{
  const hands=createHands(), camera=new PerspectiveCamera()
  const lighting=new ForegroundLight(hands)
  const world=makeRelic('pulse').children[0].material
  hands.equip('pulse')
  const game=scene(0,0,9.8)
  function step(g,flash=0) {
    camera.position.copy(g.pos).add(vec(0,1.6,0))
    camera.updateMatrixWorld()
    lighting.update(g,camera,hands.item,1/60,flash)
    return lighting.light.value.x
  }
  assert.equal(step(game),1)
  assert.notEqual(hands.item.children[0].material,world)
  game.pos.set(6.2,0,8.95)
  const start=step(game)
  assert.ok(start>.24 && start<1)
  for(let i=0;i<24;i++) step(game)
  assert.ok(step(game,.045)<.26)
  assert.equal(lighting.light.value.z,1)
  assert.equal(step(scene(0,0,9.8)),1)
  assert.equal(lighting.light.value.z,0)
  assert.equal(makeRelic('pulse').children[0].material,world)
})

test('the platform canopy lip and the projected concrete pier shadow soften foreground highlights',()=>{
  const camera=new PerspectiveCamera(), hands=createHands()
  const lighting=new ForegroundLight(hands)
  for (const [index,x,z,yaw,pitch] of [[1,0,7.8,0,-.16],[2,10,-6,1.67,-.17]]) {
    const game=scene(index,x,z)
    camera.position.set(x,1.62,z)
    camera.rotation.set(pitch,yaw,0,'YXZ')
    camera.updateMatrixWorld()
    lighting.update(game,camera,hands.item,.02,0)
    assert.ok(lighting.light.value.y<.41)
  }
})
