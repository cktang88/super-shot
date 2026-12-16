// Run with node tools/coplanar.mjs and @napi-rs/canvas installed, as for
// tools/materials.mjs. Test the final static meshes, including the deck art.
// A top-down depth grid finds overlapping horizontal surfaces on both storeys.
// The scan deliberately excludes hidden joins, vertical faces and small trim.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { Scene, Triangle, Vector3 } from 'three/webgpu'
import { arenas, buildArena, maps, studio } from '../src/levels.js'

const { createCanvas, Path2D } = createRequire(import.meta.url)('@napi-rs/canvas')
globalThis.Path2D = Path2D
globalThis.document = {
  createElement(tag) {
    assert.equal(tag,'canvas')
    return createCanvas(1,1)
  },
}

const step = .077
const epsilon = .00005
const maxOverlap = .25 // square metres at any one height, ignoring small joints

function survey(scene, map, cap=6.6) {
  const [xMax,zMax] = map.bounds
  const width = Math.ceil(2*xMax/step), depth = Math.ceil(2*zMax/step)
  // Use an asymmetric offset so sample points miss shared triangle edges.
  const x0 = -xMax + .371*step, z0 = -zMax + .637*step
  const stairs = map.stairs ?? []
  const split = 3.05
  const floors = stairs.length ? [[0,split],[split,6.6]] : [[0,cap]]
  const layers = floors.map(([bottom,top])=>({
    bottom, top,
    height:new Float32Array(width*depth).fill(-Infinity),
    duplicate:new Uint8Array(width*depth),
  }))
  // A stair flight crosses the split. Check its full footprint from above
  // so a probe cannot land on the underside of the next tread.
  const inFlight = new Uint8Array(width*depth)
  for (const [u,v,w,d] of stairs) {
    for (let j=0;j<depth;j++) {
      if (Math.abs(z0+j*step-v)>d/2) continue
      for (let k=0;k<width;k++) {
        if (Math.abs(x0+k*step-u)<=w/2) inFlight[j*width+k]=1
      }
    }
  }
  const t = new Triangle(), p = new Vector3()
  scene.updateMatrixWorld()
  scene.traverseVisible(mesh=>{
    if (!mesh.isMesh || mesh.material.transparent || !mesh.material.depthWrite) return
    // Projected helicopter shadows have the full aircraft geometry flattened
    // to a single ink mask. Their overlapping triangles are intentional.
    const m=mesh.matrixWorld.elements
    if (mesh.material.opacityNode && Math.hypot(m[1],m[5],m[9])<.001) return
    const {index,attributes:{position}} = mesh.geometry
    const vertex = (v,i)=>v.fromBufferAttribute(position,index ? index.getX(i) : i)
      .applyMatrix4(mesh.matrixWorld)
    for(let i=0; i<(index?.count ?? position.count); i+=3) {
      vertex(t.a,i)
      vertex(t.b,i+1)
      vertex(t.c,i+2)
      const {a,b,c} = t
      if (Math.abs(b.y-a.y)>epsilon || Math.abs(c.y-a.y)>epsilon) continue
      const layer = layers.find(l=>a.y>=l.bottom-epsilon && a.y<l.top-epsilon)
      if (!layer) continue
      const left = Math.max(0, Math.ceil((Math.min(a.x,b.x,c.x)-x0)/step))
      const right = Math.min(width-1, (Math.max(a.x,b.x,c.x)-x0)/step)
      const near = Math.max(0, Math.ceil((Math.min(a.z,b.z,c.z)-z0)/step))
      const far = Math.min(depth-1, (Math.max(a.z,b.z,c.z)-z0)/step)
      for(let j=near;j<=far;j++) for(let k=left;k<=right;k++) {
        const n = j*width+k
        const {height,duplicate} = inFlight[n] ? layers[1] : layer
        if (height[n]>a.y+epsilon) continue
        p.set(x0+k*step,a.y,z0+j*step)
        if (!t.containsPoint(p)) continue
        duplicate[n] = Number(Math.abs(height[n]-a.y)<=epsilon)
        height[n] = a.y
      }
    }
  })

  // An enclosed carriage, bathhouse or studio may have a solid roof below
  // the initial probes. Peel only full overhead layers from single-storey
  // rooms. Gaps, obstructions below head height and missing decks still fail.
  if (!layers[0].height.some(y=>Math.abs(y)<epsilon)) {
    const ceiling=layers[0].height.reduce((a,b)=>Math.min(a,b), Infinity)
    assert.ok(!stairs.length && ceiling>2 && ceiling<cap-epsilon,'Missing base floor')
    return survey(scene,map,ceiling)
  }
  const areas = new Map()
  for(const {height,duplicate,top} of layers) {
    // A probe starting inside a pillar or full-height wall would see the
    // underside of that solid touching its floor. Omit those probes.
    const blockers = map.boxes.filter(([,,,,h,y=0])=>y<top && y+h>=top)
    for(let n=0;n<duplicate.length;n++) {
      if (!duplicate[n]) continue
      const x=x0+n%width*step, z=z0+Math.floor(n/width)*step
      // Leave a narrow border for facade footings beyond the playable area.
      if (Math.abs(x)>xMax-.24 || Math.abs(z)>zMax-.24) continue
      if (blockers.some(([u,v,w,d])=>Math.abs(x-u)<=w/2 && Math.abs(z-v)<=d/2)) continue
      const key = (Math.round(height[n]*1e3)/1e3).toFixed(3)
      if (!areas.has(key)) areas.set(key,{x,z,y:height[n],area:0})
      areas.get(key).area+=step*step
    }
  }
  return [...areas.values()].sort((a,b)=>b.area-a.area)
}

for (const [index,name] of [...arenas,'Rehearsal'].entries()) {
  const scene = new Scene()
  const arena = buildArena(scene,index)
  try {
    // Put moving meshes at their opening positions before casting probes.
    arena.update(0,[])
    const areas = survey(scene,maps[index] ?? studio)
    const conflicts = areas.filter(a=>a.area>maxOverlap)
    console.log(name, 'largest sampled overlap', (areas[0]?.area ?? 0).toFixed(3), 'm²')
    for(const {x,y,z,area} of conflicts) {
      console.error('  '+area.toFixed(2)+' m² near ['+[x,y,z].map(n=>n.toFixed(3)).join(', ')+']')
      process.exitCode = 1
    }
  } finally {
    arena.dispose()
  }
}
