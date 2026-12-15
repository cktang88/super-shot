import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, PerspectiveCamera } from 'three/webgpu'
import { Game } from '../src/game.js'
import { Fall, fallDuration, resetDuration, resetCamera } from '../src/fall.js'
import { vec } from '../src/space.js'

function setup(boxes=[]) {
  const game=new Game({bounds:[12,12],boxes,items:[],start:[0,0],spawns:[[0,-3]],waves:[[[0,'saber',0]]]},0,2,false)
  const camera=new PerspectiveCamera(60,16/9,.045,180)
  camera.position.copy(game.eye)
  return {game,camera,fall:new Fall(new Scene())}
}

test('only the final impact determines the fall, even after a projectile moves on',()=>{
  const {game}=setup()
  game.life=2
  game.hurt(vec(1,1,2))
  assert.equal(game.impact,undefined)
  const point=vec(.21,.4,0), source=vec(3,1,-4)
  game.invuln=0
  game.hurt(source,point)
  point.set(0,0,0)
  source.set(0,0,0)
  game.hurt(vec(-4,1,0))
  assert.equal(game.finished,'lost')
  assert.deepEqual(game.impact,{source:vec(3,1,-4),point:vec(.21,.4,0)})
})

test('the hit side changes the catching foot and a low hit folds the hips sooner',()=>{
  function sample(x,y) {
    const {game,camera,fall}=setup()
    game.hurt(vec(0,1,-4),vec(x,y,0))
    fall.begin(game,camera)
    fall.frame(game,camera,.36)
    return {hip:fall.rig.landmarks.hip.position.y,feet:fall.rig.feet.map(f=>f.position.y)}
  }
  const left=sample(-.2,.3), right=sample(.2,.3)
  assert.ok(left.hip<sample(-.2,1.6).hip-.02)
  assert.ok((left.feet[0]-left.feet[1])*(right.feet[0]-right.feet[1])<0)
})

test('the camera leaves first person and tracks the stumbling player through contact',()=>{
  const {game,camera,fall}=setup()
  for(const source of [vec(0,1,-5),vec(0,1,5),vec(-5,1,0),vec(5,1,0)]) {
    camera.position.copy(game.eye)
    camera.rotation.set(0,0,0)
    game.impact={source,point:vec(.1,1,0)}
    fall.begin(game,camera)
    assert.ok(fall.axis.dot(source)<-4.99)
    fall.frame(game,camera,0)
    assert.ok(camera.position.distanceTo(game.eye)<1e-6)
    assert.equal(fall.root.visible,false)
    const {hip,head,knees,hands}=fall.rig.landmarks
    let previous
    for(let i=1;i<=Math.ceil(fallDuration*60);i++) {
      fall.frame(game,camera,i/60)
      const joints=[hip,head,...knees,...hands].map(j=>j.position.clone())
      for(const [j,q] of joints.entries()) {
        assert.ok(q.y>0)
        if(previous) assert.ok(q.distanceTo(previous[j])<.14)
      }
      previous=joints
      if(i>30) {
        const ndc=hip.position.clone().applyQuaternion(fall.root.quaternion).add(fall.root.position).project(camera)
        assert.ok(Math.max(Math.abs(ndc.x),Math.abs(ndc.y))<.94)
      }
    }
    assert.ok(camera.position.y>3.7)
    assert.ok(head.position.y<.2 && hip.position.y<.17)
    assert.ok(hands.every(h=>h.position.y<.16))
    assert.ok(fall.root.visible)
  }
})

test('overhead and retry cameras stay below a ceiling and return to the exact spawn view',()=>{
  const {game,camera,fall}=setup([[0,0,8,8,.25,3.3],[0,1,4,.2,3]])
  game.hurt(vec(0,1,-5))
  fall.begin(game,camera)
  assert.ok(fall.axis.z<.55)
  for(let i=0;i<=60;i++) {
    fall.frame(game,camera,i*fallDuration/60)
    assert.ok(camera.position.y<3.3 && camera.position.z<.9)
    resetCamera(game,camera,i*resetDuration/60)
    assert.ok(camera.position.y<3.3 && camera.position.z<.9)
  }
  assert.ok(camera.position.distanceTo(game.eye)<1e-6)
  assert.ok(camera.getWorldDirection(vec()).distanceTo(vec(0,0,-1))<1e-6)
})

test('near a wall the camera pulls out to the side to keep the head in frame',()=>{
  const {game,camera,fall}=setup([[0,.89,10,1,3]])
  game.hurt(vec(0,1,-5))
  fall.begin(game,camera)
  for(let i=14;i<=60;i++) {
    fall.frame(game,camera,i/60)
    const head=fall.rig.landmarks.head.position.clone().applyQuaternion(fall.root.quaternion).project(camera)
    assert.ok(Math.abs(head.y)<.98 && Math.abs(head.x)<.98)
    assert.ok(camera.position.z<.39)
  }
})
