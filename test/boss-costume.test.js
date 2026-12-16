import test from 'node:test'
import assert from 'node:assert/strict'
import { createSentinel } from '../src/sentinels.js'
import { vermilion, cobalt, ivory } from '../src/boss-clothes.js'

function fitting(kind) {
  const actor=createSentinel(kind)
  const mesh=actor.root.children[0]
  return (boss,twin=0)=>{
    const armored=boss==='tank' || boss==='king'
    const deflector=boss==='counter' || boss==='king'
    actor.animate({boss,twin,armored,deflector,speed:.82,phase:.43})
    return mesh.geometry
  }
}

function patches(geometry,joint,ink) {
  const {costume}=geometry.attributes
  let count=0
  for(let i=0;i<costume.count;i+=3) {
    if(costume.getX(i)===joint && costume.getW(i)===ink) count++
  }
  return count
}

test('each miniboss uses its own tailoring and ordinary suits keep their geometry',()=>{
  const fit=fitting('ranger')
  const regular=fit(), roles=['tank','counter','twins','ghost','king']
  const costumes=roles.map(role=>fit(role))
  assert.equal(new Set(costumes).size,roles.length)
  for(const [i,role] of roles.entries()) {
    assert.notEqual(costumes[i],regular)
    assert.equal(fit(role),costumes[i])
    assert.equal(fit(),regular)
    for(const value of costumes[i].attributes.position.array) assert.ok(Number.isFinite(value))
  }
})

test('the twins mirror their jacket sleeves and keep the same pair of white bands',()=>{
  const dress=fitting('ranger')
  const left=dress('twins',0), right=dress('twins',1)
  assert.notEqual(left,right)
  for(const arm of [3,9]) {
    const mirror=12-arm
    assert.equal(patches(left,arm,ivory),patches(right,mirror,ivory))
    assert.ok(patches(left,arm,ivory)>0)
    assert.notEqual(patches(left,arm,0)===0,patches(right,arm,0)===0)
  }
})

test('the five costumes retain distinguishing inks without painting over the armored shirt',()=>{
  const tank=fitting('warden')('tank')
  const fit=fitting('ranger')
  const king=fit('king')
  assert.ok(patches(tank,3,vermilion)>0)
  assert.ok(patches(king,2,cobalt)>0)
  assert.ok(patches(fit('counter'),4,ivory)>0)
  const ghost=fitting('runner')('ghost')
  assert.ok(patches(ghost,1,ivory)>0 && patches(ghost,1,vermilion)>0)
  for(const mesh of [king,tank]) {
    const {costume}=mesh.attributes
    let seam=0
    for(let i=0;i<costume.count;i++) {
      if(costume.getY(i)>=13 && costume.getY(i)<14 && costume.getW(i)===4) seam++
    }
    assert.ok(seam>0)
  }
})
