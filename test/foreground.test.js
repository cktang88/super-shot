import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, PerspectiveCamera, Scene, Vector3 } from 'three/webgpu'
import { createHands, makeRelic } from '../src/relics.js'
import { Brass } from '../src/brass.js'

test('the three foreground layers settle to the same silhouette as a dropped prop', () => {
  const hands = createHands()
  for (const kind of ['pulse','stream','scatter','lance']) {
    hands.equip(kind)
    hands.update(.75,{})
    const [body,jacket,inset] = hands.item.children
    assert.ok(body && jacket && inset)
    hands.play('fire')
    hands.update(.024,{})
    assert.equal(body.position.length(),0)
    assert.ok(jacket.position.z>inset.position.z && inset.position.z>0)
    hands.update(.35,{})
    assert.equal(jacket.position.length(),0)
    assert.equal(inset.position.length(),0)
    const held = new Box3().setFromObject(hands.item.clone())
    const dropped = new Box3().setFromObject(makeRelic(kind,true))
    assert.ok(held.equals(dropped),kind)
  }
})

test('brass moves in world time, stays behind on a turn and is recycled', () => {
  const hands = createHands()
  const camera = new PerspectiveCamera(60,16/9,.045,180)
  camera.position.y = 1.62
  camera.updateMatrixWorld()
  hands.equip('pulse')
  hands.update(1,{})
  const effects = new Brass(new Scene())
  const space = {floor:()=>0}
  effects.release(hands.item,camera)
  const {mesh}=effects.pool[0]
  const start = mesh.position.clone()
  const initial = mesh.quaternion.clone()
  camera.rotation.y = Math.PI/2
  camera.updateMatrixWorld()
  effects.update(0,camera,space)
  assert.ok(start.equals(mesh.position))
  effects.update(.075,camera,space)
  assert.ok(mesh.position.x>start.x)
  assert.ok(mesh.position.y>start.y)
  assert.ok(mesh.quaternion.angleTo(initial)>.5)
  for (let i=0;i<160;i++) {
    effects.update(.01,camera,space)
    assert.ok(mesh.position.y>=0)
  }
  assert.equal(mesh.visible,false)
  const capacity = effects.pool.length
  for (let i=0;i<30;i++) effects.release(hands.item,camera)
  assert.equal(effects.pool.length,capacity)
  effects.clear()
  assert.ok(effects.pool.every(p=>!p.mesh.visible))
})

test('each animated panel has the same vertex positions on the single-mesh pickup',()=>{
  for (const kind of ['pulse','stream','scatter','lance']) {
    function vertices(held) {
      const points=[]
      for(const mesh of makeRelic(kind,!held,held).children) {
        const p=mesh.geometry.getAttribute('position')
        for(let i=0;i<p.count;i++) points.push([p.getX(i),p.getY(i),p.getZ(i)].join(','))
      }
      return points.sort()
    }
    const held=vertices(true), dropped=vertices(false)
    assert.equal(held.length,dropped.length)
    assert.equal(held.findIndex((p,i)=>p!==dropped[i]),-1,kind)
  }
})

test('switching props preserves each finger, thumb and cuff at the handoff',()=>{
  const hands=createHands()
  const parts=[]
  for(const side of ['left','right']) {
    parts.push(hands.root.getObjectByName(side+' sleeve'))
    hands.root.getObjectByName(side+' palm').children[0].traverse(part=>parts.push(part))
  }
  function capture() {
    hands.root.updateMatrixWorld(true)
    return parts.map(part=>part.matrixWorld.clone())
  }
  for (const [start,next,action] of [['pulse','stream','catch'],['scatter','fists','throw'],['fists','lance','catch']]) {
    hands.equip(start)
    hands.update(.8,{})
    const before=capture()
    hands.equip(next,action)
    hands.play(action)
    hands.update(0,{})
    capture().forEach((m,i)=>m.elements.forEach((v,k)=>assert.ok(Math.abs(v-before[i].elements[k])<1e-7)))
    hands.update(.75,{})
    assert.ok(capture().some((m,i)=>!m.equals(before[i])))
  }
})

test('each thumb joint bends locally through parry and release',()=>{
  const hands=createHands()
  for(const kind of ['pulse','stream','book','can']) {
    for(const side of ['left','right']) {
      hands.equip(kind)
      hands.update(.8,{})
      const joints=['metacarpal','proximal','distal'].map(name=>
        hands.root.getObjectByName(side+' thumb '+name))
      const rest=joints.map(joint=>joint.quaternion.clone())
      if (side==='left') hands.play('parry')
      hands.update(.076,side==='left' ? {} : {windup:1})
      joints.forEach((joint,i)=>assert.ok(
        joint.quaternion.angleTo(rest[i])>.05,kind+' '+joint.name))
    }
  }
})

test('cupped support hands retain contact and a relaxed wrist through animated movement',()=>{
  const hands=createHands()
  const camera=new PerspectiveCamera(60,16/9,.01,6)
  camera.add(hands.root)
  const palm=hands.root.getObjectByName('left palm')
  const sleeve=hands.root.getObjectByName('left sleeve')
  const web=hands.root.getObjectByName('left thumb web')
  const thumb=hands.root.getObjectByName('left thumb distal')
  const axis=part=>new Vector3(0,0,1).applyQuaternion(part.quaternion)
  for (const aspect of [16/9,9/16]) {
    camera.aspect=aspect
    for (const kind of ['stream','scatter','lance']) {
      hands.equip(kind)
      hands.update(1,{time:2})
      const grip=()=>hands.item.worldToLocal(thumb.localToWorld(new Vector3(0,0,-.016)))
      const rest=grip()
      assert.ok(web.visible && rest.x<-.018 && rest.x>-.06,kind+' thumb')
      for (const action of ['fire','parry','dash']) {
        hands.play(action)
        for (let i=0;i<84;i++) {
          const previous=palm.quaternion.clone()
          hands.update(1/120,{time:2+i/120})
          assert.ok(axis(palm).angleTo(axis(sleeve))<.66,kind+' wrist bend')
          assert.ok(previous.angleTo(palm.quaternion)<.26,kind+' sudden wrist rotation')
          if(action==='fire') {
            assert.ok(sleeve.scale.z<1.25,kind+' stretched sleeve')
            assert.ok(grip().distanceTo(rest)<1e-6,kind+' loose thumb')
          }
        }
        assert.ok(grip().distanceTo(rest)<1e-6,kind+' hand did not settle')
      }
    }
  }
})
