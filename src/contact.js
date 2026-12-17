import {
  Box3, BufferAttribute, BufferGeometry, Color, DoubleSide, Frustum, Matrix4, Mesh,
  MeshBasicNodeMaterial, OrthographicCamera, PlaneGeometry, RenderTarget, UnsignedByteType,
  Vector2, Vector3, Vector4,
} from 'three/webgpu'
import { Fn, dot, float, positionGeometry, positionWorld, smoothstep, texture, uniform, vec2, vec3, vec4 } from 'three/tsl'

// Sun travel per metre of height, read from the box shadows painted into
// each floor. Locations without a directional floor shadow keep a short,
// steep fall from the skylights.
const sunlight = [[.76,.59],[.31,.59],[.76,.59],[.72,.35],[.33,.31],[-.58,.32]]
export const sunOffset = index => sunlight[index] ?? [.33,.31]
// The same prints' ink and density, deepened because a figure's shadow is
// small and has to hold its weight on the floor.
const inks = [[0x100e0b,.94],[0x262322,.84],[0x100e0b,.94],[0x27304c,.74],[0x0e0c0b,.94],[0x283a5c,.68]]
const ink = index => inks[index] ?? [0x0e0c0b,.94]

// The fitted view of a standing figure is about 1.4 by 1.8 m. Software
// rasterizers pay mostly per triangle, so low quality also redraws each
// figure on alternate frames and carries the print with the body between.
export const castSize = { low:112, medium:160, high:256 }
const castEvery = { low:2, medium:1, high:1 }
const casterLayer = 5
const deck = new PlaneGeometry(4.8,4.8)
const lens = new OrthographicCamera()
lens.layers.set(casterLayer)
const flat = new MeshBasicNodeMaterial({ side:DoubleSide, depthTest:false, depthWrite:false, fog:false })
flat.colorNode = vec3(1)
const pending = new Set()
const reach = new WeakMap(), stands = new WeakMap()
const corner = new Vector3(), to = new Matrix4(), axis = new Vector4(), sky = new Color()
const frustum = new Frustum(), screen = new Matrix4()
const grid = .125, margin = .2
let tick = 0, slots = 0

// Each joint's share of the costume in its own frame. Hair, hats and coat
// tails are in the sculpt. Only the loose hem, tie and fingers move past it.
function jointBounds(geometry) {
  let list = reach.get(geometry)
  if (list) return list
  const position = geometry.attributes.position, costume = geometry.attributes.costume
  list = []
  for (let i=0; i<position.count; i++) {
    const j = costume.getX(i)
    list[j] ??= new Box3()
    list[j].expandByPoint(corner.fromBufferAttribute(position,i))
  }
  reach.set(geometry,list)
  return list
}

// A coarse copy of the costume for the sun's view. Weld points within a few
// centimetres on each joint, keeping the cloth and finger weights apart.
export function standIn(geometry,cell=.04) {
  let copy = stands.get(geometry)
  if (copy) return copy
  const names = ['position','normal','costume','chip']
  const source = names.map(name => geometry.attributes[name])
  const [position,,costume] = source
  const data = source.map(() => [])
  const welded = new Map(), index = [], seen = new Set(), remap = new Uint32Array(position.count)
  const place = v => Math.floor(v/cell)+512 & 1023
  for (let i=0; i<position.count; i++) {
    // Joint, weight class and cell packed into one exact integer.
    const w = costume.getY(i)
    const weight = (w<0 ? Math.round(w) : Math.round(w*4))+64 & 255
    const key = ((((costume.getX(i)&127)*256+weight)*1024+place(position.getX(i)))*1024
      +place(position.getY(i)))*1024+place(position.getZ(i))
    let v = welded.get(key)
    if (v===undefined) {
      v = welded.size
      welded.set(key,v)
      source.forEach((a,n) => { for (let k=0; k<a.itemSize; k++) data[n].push(a.getComponent(i,k)) })
    }
    remap[i] = v
  }
  const n = welded.size
  for (let i=0; i<position.count; i+=3) {
    const a = remap[i], b = remap[i+1], c = remap[i+2]
    if (a===b || b===c || a===c) continue
    const low = Math.min(a,b,c), high = Math.max(a,b,c)
    const key = (low*n+a+b+c-low-high)*n+high
    if (seen.has(key)) continue
    seen.add(key)
    index.push(a,b,c)
  }
  copy = new BufferGeometry()
  names.forEach((name,n) => copy.setAttribute(name,new BufferAttribute(new Float32Array(data[n]),source[n].itemSize)))
  copy.setIndex(index)
  copy.boundingSphere = geometry.boundingSphere.clone()
  stands.set(geometry,copy)
  return copy
}

function orient(index) {
  const [dx,dz] = sunOffset(index)
  lens.position.set(0,0,0)
  lens.lookAt(dx,-1,dz)
  lens.updateMatrixWorld()
}

function frame({left,right,top,bottom,near,far}) {
  Object.assign(lens,{left,right,top,bottom,near,far})
  lens.updateProjectionMatrix()
}

function expand(bounds,box,matrix) {
  for (let i=0; i<8; i++) {
    corner.set(i&1 ? box.max.x : box.min.x, i&2 ? box.max.y : box.min.y, i&4 ? box.max.z : box.min.z)
      .applyMatrix4(matrix)
    bounds.expandByPoint(corner)
  }
}

// Draw the actor's real meshes from the sun into a small coverage map,
// then print that map on the deck beneath it. The coat, hair, hands and
// held weapon keep their outline, and the cast follows the painted shadows.
export function contactShadow(rig) {
  const { root, body, joints, socket, secondSocket } = rig
  const target = new RenderTarget(1,1,{ type:UnsignedByteType, depthBuffer:false, generateMipmaps:false })
  const coverage = texture(target.texture)
  const projection = uniform(new Matrix4())
  const alongX = uniform(new Vector2()), alongZ = uniform(new Vector2())
  const origin = uniform(new Vector2()), fall = uniform(new Vector3())
  const strength = uniform(1), density = uniform(.94)
  const bounds = new Box3()
  const owned = new Map()
  // The frame fitted on this update and the one the map was last drawn with.
  const next = { left:0, right:0, top:0, bottom:0, near:0, far:0, index:0, matrix:new Matrix4(), at:new Vector3() }
  const drawn = { matrix:new Matrix4(), at:new Vector3(), tick:-Infinity }
  const slot = slots++
  const mat = new MeshBasicNodeMaterial({ color:0x0e0c0b, transparent:true, depthWrite:false })
  mat.opacityNode = Fn(()=>{
    const clip = projection.mul(vec4(positionWorld,1))
    const center = vec2(clip.x.mul(.5).add(.5), clip.y.mul(-.5).add(.5)).toVar()
    // Edges near the boots stay crisp. The head and a raised weapon fall
    // farther from the deck and soften like the painted box shadows.
    const height = dot(positionWorld.xz.sub(origin), fall.xy).mul(fall.z).clamp(0,2.6)
    const radius = height.mul(.017).add(.009).toVar()
    const sum = float(0).toVar()
    const taps = 9
    for (let i=0; i<taps; i++) {
      const a = i*2.39996+.5, k = Math.sqrt((i+.5)/taps)
      const offset = alongX.mul(Math.cos(a)*k).add(alongZ.mul(Math.sin(a)*k)).mul(radius)
      sum.addAssign(coverage.sample(center.add(offset)).r)
    }
    const shape = smoothstep(.06,.94,sum.div(taps))
    const ambient = smoothstep(0,.61,positionGeometry.xy.length()).oneMinus()
    return shape.mul(density).add(ambient.mul(.22)).min(1).mul(strength)
  })()
  const mesh = new Mesh(deck,mat)
  mesh.rotation.x = -Math.PI/2
  mesh.position.y = .014
  // Only the sun's camera sees the stand-in. It shares the body's joints.
  const stand = new Mesh(undefined,flat)
  stand.layers.set(casterLayer)
  stand.visible = false
  root.add(stand)
  const end = new Vector3()
  const self = {
    mesh,
    view:next.matrix,
    update(e,game) {
      const [dx,dz] = sunOffset(game.index)
      // Fade beyond the lip of a mezzanine instead of painting in midair.
      end.copy(e.pos)
      end.x+=dx*1.7
      end.z+=dz*1.7
      const sameDeck=Math.abs(game.space.floor(end)-e.pos.y)<.14
      strength.value=(1-e.death)*(sameDeck ? 1 : .15)
      if (strength.value<=0) return
      const [color,weight] = ink(game.index)
      mat.color.setHex(color)
      density.value = weight
      // Fit the sun's view to the posed costume and the held items. Snap
      // the frame so a standing figure keeps the same texel grid.
      orient(game.index)
      root.updateMatrixWorld(true)
      bounds.makeEmpty()
      const boxes = jointBounds(body.geometry)
      for (let j=0; j<boxes.length; j++) {
        if (!boxes[j]) continue
        to.multiplyMatrices(root.matrixWorld,joints[j].matrix).premultiply(lens.matrixWorldInverse)
        expand(bounds,boxes[j],to)
      }
      for (const holder of [socket,secondSocket]) holder.traverseVisible(m => {
        if (!m.isMesh) return
        m.geometry.boundingBox ?? m.geometry.computeBoundingBox()
        expand(bounds,m.geometry.boundingBox,to.multiplyMatrices(lens.matrixWorldInverse,m.matrixWorld))
      })
      next.left = Math.floor((bounds.min.x-margin)/grid)*grid
      next.right = Math.ceil((bounds.max.x+margin)/grid)*grid
      next.bottom = Math.floor((bounds.min.y-margin)/grid)*grid
      next.top = Math.ceil((bounds.max.y+margin)/grid)*grid
      next.near = -bounds.max.z-4
      next.far = -bounds.min.z+4
      next.index = game.index
      frame(next)
      next.matrix.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse)
      next.at.setFromMatrixPosition(root.matrixWorld)
      const length = Math.hypot(dx,dz)
      fall.value.set(dx/length,dz/length,1/length)
      origin.value.set(e.pos.x,e.pos.z)
      pending.add(self)
    },
    cast(renderer,size,every) {
      const resized = target.width!==size
      if (!resized && tick-drawn.tick<every && (tick+slot)%every) {
        // Carry the last silhouette with the body until the next redraw.
        corner.subVectors(drawn.at,next.at)
        projection.value.makeTranslation(corner).premultiply(drawn.matrix)
        return
      }
      if (resized) target.setSize(size,size)
      orient(next.index)
      frame(next)
      const swaps = []
      const swap = m => {
        if (!m.isMesh) return
        m.layers.enable(casterLayer)
        swaps.push(m,m.material)
        m.material = silhouette(m.material,owned)
      }
      stand.geometry = standIn(body.geometry)
      stand.material = silhouette(body.material,owned)
      stand.visible = body.visible
      socket.traverseVisible(swap)
      secondSocket.traverseVisible(swap)
      try {
        renderer.setRenderTarget(target)
        renderer.render(root,lens)
      } finally {
        for (let i=0; i<swaps.length; i+=2) swaps[i].material = swaps[i+1]
        stand.visible = false
      }
      drawn.matrix.copy(next.matrix)
      drawn.at.copy(next.at)
      drawn.tick = tick
      projection.value.copy(drawn.matrix)
      // Texture offsets for one metre of deck along world X and Z.
      axis.set(1,0,0,0).applyMatrix4(drawn.matrix)
      alongX.value.set(axis.x*.5,-axis.y*.5)
      axis.set(0,0,1,0).applyMatrix4(drawn.matrix)
      alongZ.value.set(axis.x*.5,-axis.y*.5)
    },
    dispose() {
      pending.delete(self)
      stand.removeFromParent()
      target.dispose()
      mat.dispose()
      for (const m of owned.values()) m.dispose()
    },
  }
  return self
}

// Keep any skinning, cloth or dissolve the source material applies.
function silhouette(material,owned) {
  if (!material.positionNode && !material.maskNode) return flat
  let s = owned.get(material)
  if (!s) {
    s = new MeshBasicNodeMaterial({ side:DoubleSide, depthTest:false, depthWrite:false, fog:false })
    s.colorNode = vec3(1)
    owned.set(material,s)
  }
  if (s.positionNode!==material.positionNode || s.maskNode!==material.maskNode) {
    s.positionNode = material.positionNode
    s.maskNode = material.maskNode
    s.needsUpdate = true
  }
  return s
}

const visible = object => {
  for (let o=object; o; o=o.parent) if (!o.visible) return false
  return true
}

// Draw the silhouettes for the shadows updated this frame, just before the
// scene pass that samples them. Skip prints outside the camera's view.
export function castShadows(renderer,quality,camera) {
  if (!pending.size) return
  tick++
  const size = castSize[quality] ?? castSize.medium
  const every = castEvery[quality] ?? 1
  camera.updateMatrixWorld()
  screen.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  frustum.setFromProjectionMatrix(screen,camera.coordinateSystem)
  const previous = renderer.getRenderTarget()
  const alpha = renderer.getClearAlpha(), auto = renderer.autoClear
  renderer.getClearColor(sky)
  renderer.setClearColor(0,0)
  renderer.autoClear = true
  try {
    for (const shade of pending) {
      if (visible(shade.mesh) && frustum.intersectsObject(shade.mesh)) shade.cast(renderer,size,every)
    }
  } finally {
    pending.clear()
    renderer.setRenderTarget(previous)
    renderer.setClearColor(sky,alpha)
    renderer.autoClear = auto
  }
}
