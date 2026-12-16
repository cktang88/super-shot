import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { skipOpening } from '../tools/fixture.js'
import { up } from '../src/space.js'

function room({props=[],boxes=[],events=[],kind='pulse'}={}) {
  const map={bounds:[9,9],start:[0,5],spawns:[[0,0]],boxes,items:[],props,waves:[[[0,kind,0]]]}
  const g=skipOpening(new Game(map,1,1,false,()=>{},false,Math.random,events))
  const [e]=g.enemies
  e.wait=0
  e.charge=.999
  e.lock=up(g.eye,-.39)
  return {g,e}
}

function step(g,e) {
  g.stepEnemy(e,.01,.01)
  assert.ok(g.bolts.length)
  for(const b of g.bolts) for(let i=0;i<150 && !b.remove;i++) g.stepBolt(b,1/144)
}

test('a nearby pane shatters before a hostile shot can pass through it',()=>{
  const {g,e}=room({props:[[0,.52,4,.04,3,'glass']]})
  step(g,e)
  assert.equal(g.scenery.objects[0].intact,false)
  assert.equal(g.life,1)
})

test('an opaque breakable intercepts a shot even when the actor is touching it',()=>{
  const {g,e}=room({props:[[0,.52,4,.04,3,'panel']]})
  step(g,e)
  assert.equal(g.scenery.objects[0].intact,false)
  assert.equal(g.life,2)
})

test('a committed volley cannot appear on the far side of solid cover',()=>{
  const {g,e}=room({boxes:[[0,.53,4,.06,3]],kind:'scatter'})
  step(g,e)
  assert.equal(g.life,2)
  for(const bolt of g.bolts) assert.ok(bolt.pos.z<.53)
})

test('Hands off blocks close-range disarm along with the other melee actions',()=>{
  const {g,e}=room({events:['handsOff']})
  e.pos.z=3.2
  assert.equal(g.target(),undefined)
  g.take()
  assert.equal(e.kind,'pulse')
  assert.equal(g.score,0)
})

test('an explosion cannot reverse a confirmed victory during the results transition',()=>{
  const {g,e}=room()
  g.wave=3
  g.life=1
  g.hit(e,g.dir)
  g.update(.02,{x:0,z:0})
  assert.ok(g.next>0)
  g.hurt(g.pos.clone())
  g.update(1.4,{x:0,z:0})
  assert.equal(g.finished,'won')
  assert.equal(g.life,1)
})
