import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three/webgpu'
import { createHands } from '../src/relics.js'
import { createKick } from '../src/kick.js'
import { punchContact, punchDuration, kickContact, kickDuration } from '../src/motion.js'

test('each glove winds back, reaches maximum extension at contact and settles before the next punch',()=>{
  const hands=createHands()
  for(const aspect of [16/9,9/16]) {
    new PerspectiveCamera(60,aspect,.01,6).add(hands.root)
    hands.equip('fists')
    hands.update(1,{})
    for (const side of ['right','left']) {
      const palm=hands.root.getObjectByName(side+' palm')
      const sleeve=hands.root.getObjectByName(side+' sleeve')
      const start=palm.position.clone()
      hands.play('punch')
      hands.update(.046,{})
      assert.ok(palm.position.z>start.z+.024)
      hands.update(punchContact-.046,{})
      const impact=palm.position.clone()
      assert.ok(Math.abs(impact.x)<.045 && impact.z<start.z-.18)
      assert.ok(sleeve.scale.z<1.8)
      hands.update(.09,{})
      assert.ok(palm.position.z>impact.z+.035)
      hands.update(punchDuration-punchContact-.09,{})
      assert.ok(palm.position.distanceTo(start)<1e-6)
    }
  }
})

test('a punch releases and restores the support hand only once',()=>{
  const hands=createHands()
  for(const kind of ['pulse','stream','scatter','lance']) {
    hands.equip(kind)
    hands.update(1,{})
    const palm=hands.root.getObjectByName('left palm')
    const start=palm.position.clone()
    hands.play('punch')
    hands.update(.048,{})
    let previous=palm.position.z
    for(let i=1;i<=24;i++){
      hands.update((punchContact-.048)/24,{})
      assert.ok(palm.position.z<=previous+1e-5,kind)
      previous=palm.position.z
    }
    hands.update(punchDuration-punchContact,{})
    assert.ok(palm.position.distanceTo(start)<1e-6,kind)
  }
})

test('a kick lifts the knee, reaches contact, recoils and clears the frame during recovery',()=>{
  const kick=createKick()
  const [knee,shin,shoe]=kick.root.children
  for(const aspect of [16/9,9/16]){
    kick.update(.1,aspect)
    assert.ok(knee.position.y>shoe.position.y+.1)
    kick.update(kickContact,aspect)
    const peak=shoe.position.clone()
    assert.ok(Math.abs(peak.x)<.045 && peak.y>-.095)
    for(let t=.24;t<.6;t+=1/120) {
      kick.update(t,aspect)
      assert.ok(shoe.position.y<peak.y-.025)
      assert.ok(Math.abs(knee.position.distanceTo(shin.position)-.446)<1e-6)
      assert.ok(shoe.position.equals(shin.position))
    }
    kick.update(kickDuration,aspect)
    assert.equal(kick.root.visible,false)
  }
})
