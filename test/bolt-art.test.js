import test from 'node:test'
import assert from 'node:assert/strict'
import { AdditiveBlending, Vector3 } from 'three/webgpu'
import { makeBolt } from '../src/bolt.js'

test('a close pass uses one feathered wake and a clipped additive glint, including after reversal',()=>{
  const b={kind:'pulse',hostile:true,source:new Vector3(0,0,-6),pos:new Vector3(-.45,0,-.46)}
  b.dir=b.pos.clone().sub(b.source).normalize()
  const {root,update}=makeBolt(b)
  for(const hostile of [true,false]) {
    if(!hostile) {
      b.hostile=false
      b.dir.negate()
      b.source.copy(b.pos)
    }
    for(const distance of [0,.1,1.4,4]) {
      b.pos.copy(b.source).addScaledVector(b.dir,distance)
      update()
      const sprite=root.children.find(o=>o.isSprite)
      const meshes=root.children.filter(o=>o.isMesh)
      assert.equal(meshes.length,2,'a second shell around the wake creates a gray slab')
      const [trail,tip]=meshes.sort((a,b)=>a.renderOrder-b.renderOrder)
      assert.ok(sprite.renderOrder>tip.renderOrder)
      assert.equal(sprite.material.blending,AdditiveBlending)
      for(const layer of [sprite,trail]) {
        assert.ok(layer.material.transparent && !layer.material.depthWrite)
        assert.ok(layer.material.alphaTest>0 && layer.material.opacityNode)
      }
      assert.ok(trail.scale.y>0 && trail.scale.y<=Math.max(.0001,distance))
      assert.ok(new Vector3(0,1,0).applyQuaternion(root.quaternion).distanceTo(b.dir)<1e-6)
    }
  }
})
