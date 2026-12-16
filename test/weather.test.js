import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, PerspectiveCamera } from 'three/webgpu'
import { Rain } from '../src/rain.js'
import { Shafts } from '../src/shafts.js'
import { Take } from '../src/replay.js'

test('rain uses a quarter of exterior seeds, repeats in replays and stays outside',()=>{
  for (const [map,seed,rain] of [[0,0,true],[1,0x3fffffff,true],[2,1,true],
    [0,0x40000000,false],[1,0xffffffff,false],[3,0,false],[4,0,false],[5,0,false]]) {
    const tape=new Take(map,1,false,true)
    tape.seed=seed
    const game=tape.create(), playback=tape.playback().game
    assert.equal(game.raining,rain)
    assert.equal(playback.raining,rain)
    assert.deepEqual(game.warnings,playback.warnings)
  }
})

test('drops, ripples, occlusion and light shafts follow the active location and time',()=>{
  const scene=new Scene(), camera=new PerspectiveCamera(60,16/9,.045,180)
  const weather=new Rain(scene), light=new Shafts(scene)
  const load=(index,seed)=>{
    const take=new Take(index,1,false,false)
    take.seed=seed
    const game=take.create()
    camera.position.copy(game.eye)
    camera.updateMatrixWorld()
    light.reset(game)
    weather.reset(game)
    light.update(game,camera)
    weather.update(game,camera)
    return game
  }
  const wet=load(0,4)
  const {streaks,rings,tracks}=weather
  assert.ok(streaks.mesh.visible && rings.mesh.visible)
  assert.ok(tracks.some(t=>t.end<1 && !t.splash))
  assert.ok(tracks.some(t=>t.end===1 && t.splash))
  assert.ok(tracks.every(t=>t.dx>0 && t.start.x+t.dx*t.enter>=-wet.map.bounds[0]))
  assert.equal(scene.children.length,2)
  const sample=()=>streaks.pos.array.slice(0,240)
  const initial=sample()
  weather.update(wet,camera)
  assert.deepEqual(sample(),initial)
  wet.update(.1,{x:0,z:0})
  weather.update(wet,camera)
  assert.notDeepEqual(sample(),initial)
  load(0,4)
  assert.deepEqual(sample(),initial)
  for(const i of [3,3,4,5]) {
    load(i,4)
    assert.ok(!streaks.mesh.visible && !rings.mesh.visible)
    assert.equal(scene.children.length,4)
  }
  load(0,0xfffffffe)
  assert.ok(!streaks.mesh.visible && !rings.mesh.visible)
  assert.equal(scene.children.length,2)
  weather.dispose()
  light.dispose()
  assert.equal(scene.children.length,0)
})
