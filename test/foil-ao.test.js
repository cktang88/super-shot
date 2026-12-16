import test from 'node:test'
import assert from 'node:assert/strict'
import { BufferAttribute, PlaneGeometry } from 'three/webgpu'
import { bakeFoilAO } from '../src/foil-ao.js'

function plane(height,span=.04,facet=-13) {
  const g=new PlaneGeometry(span,span,2,2).toNonIndexed()
  g.translate(0,0,height)
  g.setAttribute('facet',new BufferAttribute(new Float32Array(g.attributes.position.count).fill(facet),1))
  return g
}

test('nearby details reduce ambient light only on the facing side of the surface',()=>{
  const base=plane(0,.002)
  const testLayer=layer=>{
    bakeFoilAO([base,layer])
    return Math.max(...base.attributes.cavity.array)
  }
  assert.ok(testLayer(plane(.003))<.6)
  for(const layer of [plane(-.003),plane(.003,.04,0),plane(.04)]) {
    testLayer(layer)
    assert.ok(base.attributes.cavity.array.every(v=>v===1))
  }
})

test('the bake respects narrow trim, ignores outlines and leaves mesh data in place',()=>{
  const base=plane(0), trim=plane(.003,.012), outline=plane(.001,.05,0)
  const {position,normal}=base.attributes
  const xyz=position.array.slice(), normals=normal.array.slice()
  bakeFoilAO([base,trim,outline])
  const first=base.attributes.cavity.array
  assert.equal(first.length,position.count)
  assert.ok(first.every((v,i)=>position.getX(i)||position.getY(i) ? v===1 : v>=0 && v<.6))
  assert.ok(outline.attributes.cavity.array.every(v=>v===1))
  bakeFoilAO([base,trim,outline])
  assert.deepEqual(base.attributes.cavity.array,first)
  assert.deepEqual(position.array,xyz)
  assert.deepEqual(normal.array,normals)
})

test('rotating all layers preserves occlusion and an unobstructed plane stays bright',()=>{
  for(const angle of [[.36,-.61],[Math.PI/2,0],[0,Math.PI/2]]) {
    const layers=[plane(0,.005),plane(.003)]
    for(const mesh of layers) mesh.rotateX(angle[0]).rotateY(angle[1])
    bakeFoilAO(layers)
    const [bottom,top]=layers
    assert.ok(bottom.attributes.cavity.array.every(v=>v<.67))
    assert.ok(top.attributes.cavity.array.every(v=>v>.96))
  }
})
