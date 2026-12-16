import test from 'node:test'
import assert from 'node:assert/strict'
import { cancelVault, stepVault, vaultMarker } from '../src/vault.js'
import { Space, vec } from '../src/space.js'
import { Gait } from '../src/gait.js'
import { Scenery } from '../src/scenery.js'

function scene(boxes=[],props=[]) {
  const events=[]
  const map={bounds:[10,10],boxes,props}
  const g={map,pos:vec(0,0,3),space:new Space(map),
    emit:name=>events.push(name),hurt:()=>events.push('hurt')}
  g.scenery=new Scenery(g)
  const e={id:1,type:'warden',kind:'maul',pos:vec(0,0,-3),leapWait:0,charge:0,attack:0,stun:0}
  e.gait=new Gait(e,g.pos)
  function advance(t) {
    const n=Math.ceil(144*t)
    for(let i=0;i<n;i++) stepVault(g,e,t/n)
  }
  return {g,e,events,advance}
}

test('Vault marks the current spot, clears low cover and lands once even if the player moves',()=>{
  const {g,e,events,advance}=scene([[0,0,2,.4,.79]])
  advance(.32)
  assert.deepEqual(events,['leap'])
  assert.deepEqual(e.pos,e.leap.from)
  const mark=g.pos.clone()
  const marker=vaultMarker(e)
  marker.update()
  assert.ok(marker.root.visible)
  g.pos.x+=2.5
  advance(.48)
  assert.ok(Math.abs(e.pos.z)<.01 && e.pos.y>1)
  marker.update()
  assert.equal(marker.root.position.x,mark.x)
  assert.deepEqual(e.leap.to,mark)
  advance(.36)
  assert.deepEqual(events,['leap','slam'])
  assert.deepEqual(e.pos,mark)
  advance(.5)
  marker.update()
  assert.ok(!marker.root.visible)
  marker.dispose()
  advance(.35)
  assert.equal(e.leap,null)
  assert.ok(e.leapWait>0)
  assert.deepEqual(events,['leap','slam'])
})

test('Vault gives a full warning, applies one hit on landing and steps clear of the player',()=>{
  const {g,e,events,advance}=scene()
  advance(1.09)
  assert.deepEqual(events,['leap'])
  advance(.04)
  assert.ok(e.pos.distanceTo(g.pos)>.7)
  advance(.76)
  assert.deepEqual(events,['leap','slam','hurt'])
  assert.ok(e.pos.distanceTo(g.pos)>.7)
  assert.ok(e.pos.y===0 && !e.leap)
})

test('a jump, a separating wall or interrupting the windup prevents landing damage',()=>{
  for(const avoid of ['jump','wall','interrupt']) {
    const {g,e,events,advance}=scene([[.55,3,.1,3,3]])
    advance(.4)
    assert.ok(e.leap)
    if(avoid==='jump') g.pos.y=1
    if(avoid==='wall') g.pos.x=1.1
    if(avoid==='interrupt') cancelVault(e)
    advance(1.6)
    assert.deepEqual(events,avoid==='interrupt'?['leap']:['leap','slam'])
  }
})

test('Vault rejects thin partitions, intact glass, low ceilings and a destination on a higher floor',()=>{
  for(const {g,e} of [
    scene([[0,-.17,2,.012,2]]),
    scene([],[[0,-.17,2,.012,2,'glass']]),
    scene([[0,0,10,10,.12,2.43]]),
    scene([[0,3,4,4,1]]),
  ]) {
    g.pos.y=g.space.floor(vec(0,1,3),.33)
    assert.equal(stepVault(g,e,.01),false)
    assert.ok(!e.leap)
  }
})

test('Vault can reduce leap height to fit an ordinary ceiling',()=>{
  const {g,e,advance}=scene([[0,0,10,10,.12,2.84]])
  advance(.8)
  assert.ok(e.leap && e.leap.lift>.72)
  assert.ok(e.pos.y+1.95<g.space.ceiling(e.pos,.365))
})
