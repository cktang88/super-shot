import test from 'node:test'
import assert from 'node:assert/strict'
import { createSentinel } from '../src/sentinels.js'
import { duetPose } from '../src/barrage.js'
import { vec } from '../src/space.js'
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
  const regular=fit(), roles=['tank','counter','twins','ghost','king','duet','vault','breaker','drummer']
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

test('the original costumes retain distinguishing inks without painting over the armored shirt',()=>{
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

test('the new silhouettes retain their identifying trim and split colors',()=>{
  const fit=fitting('ranger')
  assert.ok(patches(fit('breaker'),2,vermilion)>0)
  const duet=fit('duet')
  assert.ok(patches(duet,3,ivory)>0 && patches(duet,9,0)>0)
  const drummer=fit('drummer')
  assert.ok(patches(drummer,3,ivory)>0 && patches(drummer,9,ivory)>0)
  const vault=fitting('warden')('vault')
  assert.ok(patches(vault,0,3)>0 && patches(vault,7,vermilion)>0)
})

test('Duet sockets follow separate wrists and alternate their animation on every beat',()=>{
  const figure=createSentinel('ranger',true)
  const sockets=[figure.socket,figure.secondSocket]
  for(const kind of ['pulse','stream']) {
    const firingPose=duetPose(vec(0,1.25,5),kind)
    const pose={boss:'duet',kind,charge:1,firingPose}
    figure.animate(pose)
    const controls=[firingPose,firingPose.second]
    for(const [i,socket] of sockets.entries()) {
      assert.equal(socket.parent,figure.landmarks.hands[i])
      assert.ok(socket.getWorldPosition(vec()).distanceTo(controls[i].position)<1e-6)
      assert.ok(socket.parent.quaternion.angleTo(controls[i].rotation)<1e-6)
    }
    for(const offhand of [false,true]) {
      figure.animate({...pose,offhand,attack:.85})
      for(const [i,socket] of sockets.entries()) {
        const change=socket.getWorldPosition(vec()).distanceTo(controls[i].position)
        assert.ok(i===Number(offhand) ? change>.06 : change<1e-6)
      }
    }
  }
})

test('Vault bends on both contacts, folds the trailing leg and recovers continuously',()=>{
  const figure=createSentinel('warden',true)
  const {hip,head,boots}=figure.landmarks
  const leap={windup:.48,air:.64,recover:.69,duration:1.81}
  const pose={boss:'vault',kind:'maul'}
  figure.animate(pose)
  const height=hip.position.y
  for(let tick=0;tick<=181;tick++) {
    leap.time=tick*.01
    const last=hip.position.clone()
    figure.animate({...pose,leap})
    assert.ok(hip.position.distanceTo(last)<.05)
    assert.ok(head.position.y+.18<1.95)
    if(tick===32 || tick===126) {
      assert.ok(hip.position.y<height-.24)
      assert.ok(boots.every(b=>Math.abs(b.position.y-.1)<.002))
    }
    if(tick===80) {
      assert.ok(boots.every(b=>b.position.y>.4))
      assert.ok(boots[1].position.z-boots[0].position.z>.55)
    }
  }
  assert.ok(Math.abs(hip.position.y-height)<1e-6)
})

test('Drummer drops the held prop and bows the head until recovery ends',()=>{
  const figure=createSentinel('ranger',true)
  const pose={boss:'drummer',kind:'stream'}
  const {head,hands}=figure.landmarks
  figure.animate(pose)
  const start=head.position.clone(), wrist=hands[0].position.clone()
  figure.animate({...pose,recovery:1.6})
  assert.ok(head.position.y<start.y-.09)
  assert.ok(hands[0].position.y<wrist.y-.18)
  figure.animate({...pose,recovery:0})
  assert.ok(head.position.distanceTo(start)<1e-6)
  assert.ok(hands[0].position.distanceTo(wrist)<1e-6)
})
