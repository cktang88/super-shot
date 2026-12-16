// Run node tools/materials.mjs with @napi-rs/canvas installed (npm i --no-save @napi-rs/canvas).
// Build the real map meshes without starting a renderer or loading GPU textures.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { Scene, Vector2, Vector3 } from 'three/webgpu'
import { arenas, buildArena } from '../src/levels.js'

const { createCanvas, Path2D } = createRequire(import.meta.url)('@napi-rs/canvas')
globalThis.Path2D = Path2D
globalThis.document = {
  createElement(tag) {
    assert.equal(tag, 'canvas')
    return createCanvas(1, 1)
  },
}

function audit(geometry, name) {
  const { position, uv, alloy } = geometry.attributes
  const index = geometry.index
  assert.ok(index && index.count % 3 === 0, name + ' needs indexed triangles')
  assert.equal(uv.itemSize, 2, name + ' UV dimensions')
  assert.equal(alloy.itemSize, 1, name + ' alloy dimensions')
  assert.equal(uv.count, position.count, name + ' UV count')
  assert.equal(alloy.count, position.count, name + ' alloy count')

  const origin = new Vector3(), edge = new Vector3(), other = new Vector3()
  const start = new Vector2(), du = new Vector2(), dv = new Vector2()
  let metal = 0
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i+1), c = index.getX(i+2)
    const value = alloy.getX(a)
    if (!(value >= 0 && value <= 1 && value === alloy.getX(b) && value === alloy.getX(c))) {
      assert.fail(`${name} triangle ${i/3} has invalid or mixed alloy values`)
    }
    if (value > 0) metal++

    origin.fromBufferAttribute(position,a)
    edge.fromBufferAttribute(position,b).sub(origin)
    other.fromBufferAttribute(position,c).sub(origin)
    const area = edge.cross(other).lengthSq()
    start.fromBufferAttribute(uv,a)
    du.fromBufferAttribute(uv,b).sub(start)
    dv.fromBufferAttribute(uv,c).sub(start)
    const determinant = du.cross(dv)
    if (!Number.isFinite(area) || !area || !Number.isFinite(determinant) || !determinant) {
      assert.fail(`${name} triangle ${i/3} at [${origin.toArray()}] has squared area factor ${area} and UV determinant ${determinant}`)
    }
  }
  return { metal, triangles: index.count / 3 }
}

for (const [index, name] of arenas.entries()) {
  const scene = new Scene()
  const arena = buildArena(scene,index)
  try {
    let metal = 0, total = 0
    scene.traverse(({ geometry }) => {
      if (!geometry?.hasAttribute('alloy')) return
      const batch = audit(geometry,name)
      metal += batch.metal
      total += batch.triangles
    })
    assert.ok(total, name + ' is missing its textured masonry')
    assert.ok(metal && metal < total, name + ' needs both metal and non-metal surfaces')
    console.log(`${name}: ${metal} metal / ${total} triangles`)
  } finally {
    arena.dispose()
  }
}
