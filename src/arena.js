import { reliefSource } from './relief.js'
import { pigment } from './atmosphere.js'
import { varnish } from './highlights.js'
import { deckWear, exterior, furniture } from './exteriors.js'
import { drawTrain } from './maps/railcar.js'
import { printSky, spire } from './skyline.js'
import * as THREE from 'three/webgpu'
import { attribute, cameraPosition, float, materialColor, mix, output, positionWorld, texture, uv, vec2, vec3, vec4 } from 'three/tsl'

// Screens meet existing cover. Each footprint also drives the deck
// shadows, the movement graph, and the visible trim on both faces.
const terraces = [
  // A windbreak turns the east entrance around the condenser.
  [2.81, 5.46, 3.38, .46, 2.16], [4.78, 5.69, .56, 1.82, 2.16],
  // Split the rear court into a service walk and a planting terrace.
  [-5.6, -6.66, .86, 2.48, 2.31], [-7.55, -8.8, 2.1, .84, 2.31],
  [-6.96, 4, .62, 5.2, 2.16],
]
const stationWalls = [
  // Ticket machines grouped under the entrance canopy. Room on
  // either end of the glass for a passenger to change platforms.
  [-2.88, 6.3, 3.86, 1.7, 2.57],
  [5.81, -2.59, .48, 4.18, 2.24], [7.2, -2.59, 2.3, .46, 2.24],
  // Shuttered newsstand divides the island platform lengthwise.
  [.34, -7.23, 3.98, 2.32, 2.81],
  [-4.07, -12.25, .46, 3.1, 2.24],
  [4.64, 10.4, .48, 3.1, 2.24],
]
const formwork = [
  // Staggered pours leave a dogleg through the unfinished core.
  [2.73, 4.24, 2.04, .46, 2.36], [3.52, 1.98, .46, 4.06, 2.36],
  [-1.48, -4.08, 4.64, .46, 2.67], [-3.57, -3.575, .46, .55, 2.67],
  // Walk around the west service bay or break through the glazing.
  [-5.85, -.43, 3.7, .52, 2.67],
  [-4.11, -1.395, .62, 1.41, 2.67],
  [8.14, -3.46, .5, 3.32, 2.36], [6.73, -4.87, 2.32, .5, 2.36],
  [-8.69, -8.34, 3.58, .46, 2.36],
]
const screens = new Set([...terraces, ...stationWalls, ...formwork])

// Furniture footprints double as the actual top surfaces. A cart,
// a transit bench and a timber delivery leave the opening path clear.
const carts = [[-1.95,6.79,1.81,.72,.64], [6.34,3.02,1.45,.71,.84]]
const benches = [[-2.31,8.97,2.48,.69,.54], [-9.34,-3.93,.69,2.48,.54]]
const boards = [[-1.94,5.82,1.56,.8,.74], [-11.1,-3.29,1.83,.79,.74]]
const worktops = new Set([...carts, ...benches, ...boards])

// Each bay leaves its posts and lintels in place when a pane breaks.
// Runs share end posts at corners. The central station bay already has
// two load-bearing piers. Post footprints participate in pathfinding.
function glazing(runs) {
  const panes=[], posts=[]
  for(const [x,z,X,Z,n,height,piers,detail] of runs) {
    const dx=(X-x)/n, dz=(Z-z)/n
    for(let j=0;j<=n;j++) {
      const u=x+j*dx,v=z+j*dz
      if (!piers && !posts.some(([a,b])=>Math.hypot(a-u,b-v)<.01))
        posts.push(detail==='wind' ? [u,v,.027,.027,height] : [u,v,.104,.104,height])
      if (j<n) panes.push([u+dx/2,v+dz/2,Math.abs(dx)||.08,Math.abs(dz)||.08,height,'glass',0,detail])
    }
  }
  return {panes, posts}
}
const gardenHouse=glazing([
  [-3.76,-5.5,3.76,-5.5,4,2.02],
  ...[-1,1].map(s=>[s*3.76,-5.5,s*3.76,-8.9,2,2.02]),
  [-3.16,5.49,-3.16,7.75,1,2.15,false,'wind'],
])
const ticketHall=glazing([
  [-1.7,-3,1.7,-3,1,3.08,true],
  ...[-1,1].map(s=>[s*1.5,4,s*5.1,4,2,3.08]),
])
const lobby=glazing([-1,1].flatMap(s=>[
  [s*1.14,-5.8,s*3.8,-5.8,1,3.07],
  [s*3.8,-5.8,s*3.8,-10.2,2,3.07],
]))
const jambs=new Set([...gardenHouse.posts,...ticketHall.posts,...lobby.posts])

// World coordinates in metres. Cover dimensions are measured at the base.
export const maps = [
  {
    bounds: [11, 13],
    boxes: [
      [-5.6, 6.6, 2.1, 1.5, 1.05], [5.4, 7.5, 1.8, 1.8, 3.9],
      [-7.5, 0.4, 2, 2, 4.6], [7.5, 0.4, 2, 2, 4.6],
      [-3.6, -2.2, 2.5, 1.6, 1.05], [3.7, -2.2, 2.5, 1.6, 1.05],
      [-5.6, -8.8, 1.8, 1.8, 3.9], [6.5, -8.6, 2.4, 1.4, 1.05],
      [-.82, -2.2, 3.06, 1.6, 2.14], ...terraces, ...carts, ...gardenHouse.posts,
    ],
    props: [
      ...gardenHouse.panes,
      [6.25,-2.6,.64,.64,.92,'core'],[-7.8,-5.2,1.16,1.16,1.1,'crate'],
      [-3.05,-2.2,.65,.65,1.07,'vase',1.05],[8.1,9.1,.65,.65,1.07,'vase'],
    ],
    waves: [
      [[10,'pulse',0],[11,'saber',0],[12,'pulse',0]],
      [[4,'scatter',0],[5,'pulse',0],[1,'saber',1.78],[8,'stream',2.4]],
      [[3,'maul',0],[0,'stream',0],[8,'saber',.73],[7,'pulse',2.21]],
    ],
    spawns: [[0, -10], [-9, -7], [9, -6], [-4, 2], [4, 2], [-2, -7], [3, -9], [-9, 5], [9, 6], [0, 11], [0,6.46],[-3.56,3.32],[3.46,2.46]],
    items: [
      [-1.86,6.84,'saber',.64,.64,-1.42], [6.51,3.14,'stream',.84,.84,1.2],
      [-6.83,-4.51,'scatter',0,0,-.92], [1.09,-9.77,'pulse',0,0,.68],
      [7.08,-8.21,'disc',1.05,1.074,.45], [-8.7,8.2,'shard',0,0,1.28],
    ],
  },
  {
    bounds: [10, 15],
    boxes: [
      [-4.4, 8, 1.7, 1.7, 4.4], [4.4, 8, 1.7, 1.7, 4.4],
      [-6, 1.1, 1.5, 3.2, 1.05], [6, 1.1, 1.5, 3.2, 1.05],
      [-2.4, -3, 1.4, 1.4, 3.4], [2.4, -3, 1.4, 1.4, 3.4],
      [5.8, -9.8, 3, 1.8, 1.05], [-5.8, -9.8, 3, 1.8, 1.05],
      ...stationWalls, ...benches, ...ticketHall.posts,
    ],
    props: [
      ...ticketHall.panes,
      [7.8,-4.7,.64,.64,.92,'core'],[-8,7.6,.64,.64,.92,'core'],
      [5.9,1.75,1.1,1.1,1.1,'crate',1.05],[-6.2,1.9,.67,.67,1.15,'vase',1.05],
    ],
    waves: [
      [[10,'stream',0],[11,'saber',0],[12,'scatter',0],[0,'pulse',2.18]],
      [[0,'lance',0],[7,'maul',0],[2,'saber',1.34],[6,'stream',2.87],[3,'saber',3.1]],
      [[4,'scatter',0],[1,'maul',0],[6,'pulse',0],[8,'saber',1.77],[0,'lance',2.8]],
    ],
    spawns: [[0, -12], [-7, -6], [7, -6], [-8, 5], [8, 5], [3, -7], [-3, -7], [8, 12], [-8, 12], [0, 13], [0,7.15],[-4.35,2.83],[3.46,2.46]],
    items: [
      [-1.72,9.03,'lance',.54,.54,-1.48], [6.46,5.61,'maul',0,0,.82],
      [-5.48,5.63,'pulse',0,0,2.28], [-9.24,-4.29,'stream',.54,.54,-.29],
      [-.45,-8.98,'disc',0,0,.4], [6.17,-9.21,'saber',1.05,1.074,1.76],
    ],
  },
  {
    bounds: [13, 12],
    boxes: [
      [-8.9, 7.4, 2.4, 1.8, 1.05], [8.9, 7.4, 2.4, 1.8, 1.05],
      [4.7, 4.2, 1.9, 1.9, 4.6], [-4.7, 4.2, 1.9, 1.9, 4.6],
      [-9, -0.5, 2.6, 2.6, 5.2], [9, -0.5, 2.6, 2.6, 5.2],
      [2.8, -2.7, 2, 1.2, 1.05], [-2.8, -2.7, 2, 1.2, 1.05],
      [5.9, -8.2, 2, 2, 3.6], [-5.9, -8.2, 2, 2, 3.6],
      ...formwork, ...boards, ...lobby.posts,
    ],
    props: [
      ...lobby.panes,
      [7.2,.2,.64,.64,.92,'core'],[-7,-3.15,.64,.64,.92,'core'],
      [-10.8,-9.2,1.2,1.2,1.2,'crate'],[8.5,7.73,.68,.68,1.04,'crate',1.05],
    ],
    waves: [
      [[10,'scatter',0],[11,'stream',0],[12,'maul',0],[5,'saber',1.8],[7,'pulse',2.95]],
      [[0,'saber',0],[4,'lance',0],[1,'maul',0],[2,'stream',1.88],[9,'saber',2.41],[6,'pulse',3.91]],
      [[3,'maul',0],[5,'stream',0],[1,'saber',0],[8,'scatter',1.72],[0,'maul',2.63],[2,'lance',4.5],[7,'saber',4.77]],
    ],
    spawns: [[0, -10], [-10, -6], [10, -6], [-7, 2], [7, 2], [-3, -9], [3, -9], [-11, 5], [11, 5], [0, 10], [-1.85,4.36],[1.96,1.6],[5.92,.56]],
    items: [
      [-1.51,5.96,'disc',.74,.74,-.25], [8.88,6.73,'lance',1.05,1.05,1.52],
      [-8.68,6.78,'scatter',1.05,1.05,-1.58], [-11.03,-3.14,'saber',.74,.74,-1.55],
      [.76,-7.07,'stream',0,0,-1.22], [9.32,-6.49,'maul',0,0,1.96],
    ],
  },
]

const PI = Math.PI
const TAU = 2 * PI
const { sin, cos } = Math
const palettes = [
  {
    sky: ['#8da7bf','#aecadc','#d8e4eb','#fff5e9','#f5ecea'],
    cloud: '#fffbef', shade: '#aaa8bf', mist: '#e5e9e8',
    floor: ['#aebcc8','#bac6d0','#b6c4d0','#b8c2cc'],
    cloth:'#8596a7', trim:'#f7e8c9', light:'#efe6d2', upper:'#ffddb4',
    shadow:'#39384f', stone:'#8494a7', ridge:'#d3d7dd', city:'#99a7b3',
  },
  {
    sky: ['#9293b5','#a7b9d9','#d4dce7','#faf1ec','#e9e0ee'],
    cloud:'#fff8f3', shade:'#9b9dba', mist:'#dce2ed',
    floor:['#a6b5ca','#a9b9ce','#b2bfd1','#afbfce'],
    cloth:'#9092ab', trim:'#eddee2', light:'#daeefe', upper:'#ffcec5',
    shadow:'#353852', stone:'#7c8ca9', ridge:'#c5d3e4', city:'#94a2bc',
  },
  {
    sky: ['#9693b2','#bcbacf','#d9d8d9','#fff0d9','#f5d9cc'],
    cloud:'#fff5e8', shade:'#bcaebb', mist:'#eae2e2',
    floor:['#b2b5c2','#b8b9c4','#b7b6c0','#bfbdc8'],
    cloth:'#948994', trim:'#f4d7ba', light:'#ffe6c8', upper:'#ffcb9e',
    shadow:'#3c334c', stone:'#8e8b9d', ridge:'#d8d4d7', city:'#b4aab6',
  },
]

function randomGenerator(seed) {
  let state = seed
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function paper(w, h = w) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas.getContext('2d')
}

function paint(ctx) {
  const tex = new THREE.CanvasTexture(ctx.canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function wash(ctx, stops, x = 0, y = 0, w = 0, h = ctx.canvas.height) {
  const g = ctx.createLinearGradient(x, y, w, h)
  stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color))
  return g
}

function smear(ctx, x, y, radius, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius)
  g.addColorStop(0, color)
  g.addColorStop(1, color + '00')
  ctx.globalAlpha = alpha
  ctx.fillStyle = g
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  ctx.globalAlpha = 1
}

function stroke(ctx, color, width, ...pts) {
  ctx.beginPath()
  for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1])
  ctx.lineWidth = width
  ctx.strokeStyle = color
  ctx.stroke()
}


// Ragged bristles and the occasional trailing hair. The same brush is used
// in metre space on the floor and in texture space on the vertical panels.
function brush(ctx, x, y, w, h, slope, color, rand) {
  ctx.save()
  ctx.translate(x,y)
  ctx.transform(w,slope*w,0,h,0,0)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0,0)
  ctx.lineTo(.46,-.13)
  ctx.lineTo(1,-.27)
  for (let j=0; j<8; j++) {
    ctx.lineTo(.71+.24*rand(),j*.11)
    ctx.lineTo(.94+.12*rand(),j*.11+.04)
  }
  ctx.lineTo(.16,.85)
  ctx.lineTo(-.09,.74)
  ctx.lineTo(.19,.65)
  ctx.lineTo(.04,.48)
  ctx.fill()
  ctx.fillRect(.26,.94,.51,.046)
  ctx.fillRect(.02,1,.45,.035)
  ctx.restore()
}

// Brush textures are projected in metres with a different offset per surface.
function patina() {
  const ctx = paper(512)
  const random = randomGenerator(43887)
  ctx.fillStyle = '#d2cfc7'
  ctx.fillRect(0, 0, 512, 512)
  for (let i=0;i<310;i++) {
    const x = random()*512-36, y = random()*512, w = 11+random()*115
    const tone = ['#75667820','#fffcd939','#59688b37','#f4fdff38'][i%4]
    brush(ctx,x,y,w,2+random()**2*25,-.41+random()*.22,tone,random)
  }
  for (let i=0;i<7800;i++) {
    const x = random()*512, y = random()*512
    if (i<167) {
      const w = random()**4*93
      const c = random()>.5 ? '#f0ecb977' : '#3e354570'
      stroke(ctx,c,random()*.79+.24,x,y,x+w*.35,y-w*.3,x+w*.52,y-w*.33,x+w,y-w*.71)
    } else {
      ctx.fillStyle = i%3 ? '#61506866' : '#ffffd999'
      ctx.fillRect(x,y,.56+random()**4*2,.74+random()**6*2.7)
    }
  }
  const texture = new THREE.CanvasTexture(ctx.canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 2
  return texture
}

// Vite embeds the CC0 surface scans as data URLs, including in the offline
// build. The simulation also imports this module in Node without a DOM.
const finishUrls = import.meta.env?.MODE ? import.meta.glob('./textures/*.webp', {
  eager: true, query: '?inline', import: 'default',
}) : {}

// Each scan repeats at its measured width in metres. Decode shared sources
// once and release per-level GPU storage with the material which owns it.
const surfaces = {
  enamel: ['painted_concrete_02', 4, 768],
  block: ['concrete_wall_004', 2, 512],
  stone: ['marble_01', 1.5, 640],
  slab: ['smooth_concrete_floor', 2, 640],
}
export const brushScale = .343
const scans = new Map()
for (const [path,url] of Object.entries(finishUrls)) {
  const source = new Image()
  source.src = url
  scans.set(path,source)
}

function surfaceMap(key,size,channel) {
  const source = scans.get('./textures/'+key+'.webp')
  const pixels=()=>channel===undefined ? source : reliefSource(source,channel)
  let map
  if (source.complete && source.naturalWidth) {
    map = new THREE.Texture(pixels())
    map.needsUpdate = true
  } else {
    // Neutral data keeps the first frame lit while the browser decodes.
    const ctx = paper(size)
    ctx.fillStyle = '#808080'
    ctx.fillRect(0,0,size,size)
    map = new THREE.CanvasTexture(ctx.canvas)
    source.addEventListener('load', () => {
      ctx.drawImage(pixels(),0,0,size,size)
      map.needsUpdate = true
    }, {once:true})
  }
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 4
  return map
}

// Retain painted details and contact shadows beneath the scanned finish.
// The shared batch tags metal per polygon, keeping draw calls independent
// of the number of fixtures. Read scalar maps without an sRGB conversion.
function finish(base, id, indoor, floor = false, hasTimber = false) {
  const material = new THREE.MeshBasicNodeMaterial({
    map:base.map, side:base.side, vertexColors:base.vertexColors,
  })
  material.color.copy(base.color)
  const [key,width,size] = surfaces[id]
  const detail=surfaceMap(key,size), relief=surfaceMap(key+'_height',512,0)
  const metres=floor ? positionWorld.xz : uv().div(brushScale)
  const coord=metres.div(width)
  const scan=texture(detail,coord).rgb.sub(.502)
  const depth=texture(relief,coord).rgb.sub(128/255)
  const slope=depth.rg.mul(512*(floor ? .004 : .009)/width)
  const alloy=floor ? float(0) : attribute('alloy','float')
  const steel=floor ? null : surfaceMap('metal',512)
  const brush=steel ? texture(steel,metres.div(2.5)).rgb.sub(.502) : vec3(0)
  const steelRelief=floor ? null : surfaceMap('metal',512,2)
  // Repeat wear independently of the survey tile. The same mipmapped
  // field gives irregular polish on stone, exposed fines on concrete and
  // long horizontal brush marks across the steel.
  const wear=texture(pigment(),metres.yx.mul(1.37)).sub(.5)
  const stone=id==='stone'
  const grit=wear.g.mul(.16).add(wear.b.mul(.13))
  const grain=wear.a.mul(.34)
  const mineral=scan.add(vec3(stone ? wear.r.mul(.13) : grit,wear.r.mul(.52),0))
  let gradient=steelRelief ? mix(slope,texture(steelRelief,metres.div(2.5)).rg
    .sub(128/255).mul(512*.002/2.5).add(vec2(0,grain.mul(.41))),alloy) : slope
  let data=mix(mineral,vec3(brush.r.add(grain),brush.g.sub(grain),0),alloy)
  let rough=mix(data.g.mul(.61).add(floor ? (stone ? .29 : .38) : .49),data.g.mul(.72).add(.31),alloy)
  // Keep the hand-painted strokes in the plaster. Across a metal door
  // only a little paper tooth should show through the brushed finish.
  let paint=mix(materialColor.rgb,vec3(.99,1,1.03),alloy.mul(.86))
  let wood, woodRelief
  if (hasTimber) {
    // Keep the vertical rays and pores of each board clear of the
    // diagonal brush strokes used for stucco and sheet metal.
    const timber=attribute('timber','float')
    wood=surfaceMap('oak_veneer_01',512)
    woodRelief=surfaceMap('oak_veneer_01',512,2)
    const at=metres.div(1.83)
    const oak=texture(wood,at).rgb.sub(.502)
    const fibres=texture(woodRelief,at).rg.sub(128/255).mul(512*.003/1.83)
    gradient=mix(gradient,fibres,timber)
    data=mix(data,vec3(oak.r.mul(1.66),oak.g,0),timber)
    rough=mix(rough,oak.g.mul(.83).add(.59),timber)
    paint=mix(paint,vec3(1.01,1.01,1.02),timber)
  }
  rough=rough.clamp(.19,.83)
  const light=varnish(data,gradient,metres,rough,alloy,floor,indoor)
  material.colorNode=paint.mul(light.x).add(light.y)
  // Opaque HDR alpha is spare. Above one denotes metal reflectivity for
  // the screen-space ray pass. Glass and ordinary geometry stay at <= 1.
  if (steel) material.outputNode=vec4(output.rgb,alloy.mul(rough.oneMinus()).add(1))
  material.addEventListener('dispose', () => {
    detail.dispose()
    relief.dispose()
    steel?.dispose()
    steelRelief?.dispose()
    wood?.dispose()
    woodRelief?.dispose()
  })
  base.dispose()
  return material
}

// Gallery decks may be a horizontal PlaneGeometry or a batch of flat
// quads already expressed in world coordinates (the station footbridge).
export function deckSurface(mesh) {
  const {geometry,material,rotation}=mesh
  if (!mesh.isMesh || !material.map || material.transparent || material.alphaTest ||
    material.isNodeMaterial || rotation.z !== 0) return false
  if (geometry.type==='PlaneGeometry') return rotation.x===-PI/2
  if (rotation.x!==0 || !geometry.index || !geometry.attributes.uv) return false
  const p=geometry.attributes.position
  for (let i=1;i<p.count;i++) if (p.getY(i)!==p.getY(0)) return false
  return true
}

function architecturalFinish(parent, geom, base) {
  const stone = parent.name === 'Northbank' || parent.name === 'Headquarters'
  const industrial = parent.name === 'The Works'
  const indoor = stone || parent.name === 'Subway'
  const floors=new Map()
  for (const ground of parent.children.filter(deckSurface)) {
    if (!ground.geometry.attributes.normal) ground.geometry.computeVertexNormals()
    const paint=ground.material
    if (!floors.has(paint)) floors.set(paint,finish(paint,stone ? 'stone' : 'slab',indoor,true))
    ground.material=floors.get(paint)
  }
  geom.computeVertexNormals()
  return finish(base, industrial || parent.name === 'Subway' ? 'block' : 'enamel',indoor,false,geom.hasAttribute('timber'))
}

// Static shapes are combined as they're drawn. Corner bevels, soft occlusion,
// the warm sky light and the cold bounce are painted directly into vertices.
class Masonry {
  // The metal view inherits this batch's current transform and writes to
  // the same buffers. Only the per-face finish differs, never the pigment.
  metalness = 0
  metal = Object.create(this, {metalness:{value:1}})
  wood = Object.create(this, {timber:{value:true}})
  woodenVertices = []
  alloy = []
  p = []
  uv = []
  c = []
  indices = []
  frame = [0, 0, 0, 1, 0]
  swatches = new Map()

  at(x, y, z, yaw, draw) {
    const old = this.frame
    const [, , , c, s] = old
    this.frame = [...this.world([x, y, z]), c * cos(yaw) - s * sin(yaw), c * sin(yaw) + s * cos(yaw)]
    draw()
    this.frame = old
  }

  world([x, y, z]) {
    const [u, v, w, c, s] = this.frame
    return [u + c * x + s * z, v + y, w + c * z - s * x]
  }

  face(points, color, lum = 1, shade = 1) {
    let rgb = this.swatches.get(color)
    if (!rgb) {
      rgb = new THREE.Color(color)
      this.swatches.set(color, rgb)
    }
    // Each planar polygon gets a continuous local projection. Avoid visible
    // distortion on bevels and tapered faces.
    const [a,b,c] = points
    const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2]
    const vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2]
    const nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx
    // Project onto an orthonormal pair in the face, keeping the grain
    // upright on walls. A horizontal cap instead uses the XZ plane.
    const run = Math.hypot(nx,nz)
    const length = Math.hypot(run,ny) || 1
    const tx = run ? nz/run : 1, tz = run ? -nx/run : 0
    const bx = tz*ny/length, by = run/length, bz = run ? -tx*ny/length : 1
    const start = this.p.length / 3
    for (let i = 0; i < points.length; i++) {
      const f = lum * (i < 2 ? shade : 1)
      this.p.push(...this.world(points[i]))
      let [x,y,z] = points[i]
      if (i===3 && points.length===4) {
        // A folded quad (e.g. a leaf) has a second plane. Unfold its
        // outer corner about the shared AC edge before projection so
        // the second triangle also retains its real edge lengths.
        const lift=((x-a[0])*nx+(y-a[1])*ny+(z-a[2])*nz)/length
        if (Math.abs(lift)>.000001) {
          const scale=1/(Math.hypot(vx,vy,vz)*length)
          const px=(ny*vz-nz*vy)*scale, py=(nz*vx-nx*vz)*scale, pz=(nx*vy-ny*vx)*scale
          const width=(x-a[0])*px+(y-a[1])*py+(z-a[2])*pz
          const correction=(width<0 ? -1 : 1)*Math.hypot(width,lift)-width
          x+=px*correction
          y+=py*correction
          z+=pz*correction
        }
      }
      this.uv.push((x*tx+z*tz)*brushScale+this.frame[0]*.47,
        (x*bx+y*by+z*bz)*brushScale+this.frame[2]*.33)
      this.alloy.push(this.metalness)
      if (this.timber) this.woodenVertices.push(start+i)
      this.c.push(rgb.r*f*(.81+.19*f), rgb.g*f, rgb.b*f*(1.17-.17*f))
      if (i >= 2) this.indices.push(start, start + i - 1, start + i)
    }
  }

  // Draw a box or a tapered, chamfered plinth. Top faces catch the sun.
  box(x, y, z, w, h, d, color, bevel = 0, topScale = 1, shade = .69) {
    const hw = w / 2, hd = d / 2, b = Math.min(bevel, hw * .95, hd * .95)
    const corners = b > 0 ?
      [[-hw+b,hd],[hw-b,hd],[hw,hd-b],[hw,-hd+b],[hw-b,-hd],[-hw+b,-hd],[-hw,-hd+b],[-hw,hd-b]] :
      [[-hw,hd],[hw,hd],[hw,-hd],[-hw,-hd]]
    const bottom = corners.map(([u,v]) => [x+u, y-h/2, z+v])
    const top = corners.map(([u,v]) => [x+u*topScale, y+h/2, z+v*topScale])
    const [, , , c, s] = this.frame
    for (let i = 0; i < corners.length; i++) {
      const j = (i + 1) % corners.length
      const angle = i * TAU / corners.length
      const fx = s * cos(angle) + c * sin(angle)
      const fz = c * cos(angle) - s * sin(angle)
      const brightness = .84 + .68 * Math.max(-fx - .39 * fz, 0) - .29 * fx
      this.face([bottom[i], bottom[j], top[j], top[i]], color, brightness, shade)
    }
    this.face(top, color, 1.79)
    this.face(bottom, color, .35)
  }

  panel(x, y, z, w, h, color, shade = 1) {
    const l = x - w/2, r = x + w/2, u = y + h/2, b = y - h/2
    this.face([[l,b,z],[r,b,z],[r,u,z],[l,u,z]], color, 1, shade)
  }

  // Rectangular strut in the local XY plane.
  bar(x, y, X, Y, z, width, d, color) {
    const a = Math.atan2(Y - y, X - x)
    const u = .5 * width * sin(a), v = .5 * width * cos(a)
    const front = [[x+u,y-v,z],[X+u,Y-v,z],[X-u,Y+v,z],[x-u,y+v,z]]
    this.face(front, color, 1, .75)
    if (!d) return
    const back = front.map(([x,y]) => [x, y, z - d])
    this.face(back, color, .62)
    for (let i = 0; i < 4; i++) {
      const j = (i+1) % 4
      this.face([front[i],front[j],back[j],back[i]],color,[.42,.67,1.7,.9][i])
    }
  }

  ring(x, y, z, r, width, color, count = 72, start = 0, end = TAU) {
    const pos = (a, radius) => [x+cos(a)*radius, y+sin(a)*radius, z]
    for (let i = 0; i < count; i++) {
      const a = start + (end-start)*i/count, b = start + (end-start)*(i+1)/count
      const wedge = [pos(a,r),pos(b,r),pos(b,r-width)]
      if (width !== r) wedge.push(pos(a,r-width))
      this.face(wedge, color, 1+.25*sin(3*a+1), .7)
    }
  }

  // Compress local colour into a narrow value range at each depth. This
  // separates play space from skyline without washing out moving actors.
  wash(palette, layer) {
    const start = this.end ?? 0
    const low = new THREE.Color(palette.shadow)
    const high = new THREE.Color(palette.ridge)
    const tint = new THREE.Color(palette.city)
    const fog = new THREE.Color(palette.mist)
    const glint = new THREE.Color(palette.trim)
    const color = new THREE.Color()
    const body = new THREE.Color(palette.stone)
    for (let i = start; i < this.c.length; i += 3) {
      const r = this.c[i], g = this.c[i+1], b = this.c[i+2]
      const v = Math.min(1, Math.sqrt(.25*r+.6*g+.15*b))
      const y = this.p[i+1]
      if (layer === 'court') {
        if (v < .48) color.copy(low).lerp(body,1.73*v)
        else color.copy(body).lerp(high,Math.min(1,(v-.48)*2))
        if (r > .78 && g > .17 && b < .35) color.lerp(glint,.81)
      } else if (layer === 'rail') {
        color.copy(low).lerp(high,.43+v*.39)
      } else {
        const landmark = layer==='tower'
        const haze = landmark ? -.04 : .20
        const below = .42*Math.max(0, 1-Math.max(0,y)/8)
        const light = .085*Math.cos(.26*this.p[i]+.17*y)
        color.copy(tint).lerp(fog,haze+below+.29*v+light)
        if (r > .78 && g > .18 && b < .35) color.lerp(glint,.32)
      }
      color.toArray(this.c,i)
    }
    this.end = this.c.length
  }

  mesh(parent, texture = null) {
    const geom = new THREE.BufferGeometry()
    geom.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv,2))
    if (texture) geom.setAttribute('alloy', new THREE.Float32BufferAttribute(this.alloy,1))
    if (texture && this.woodenVertices.length) {
      const timber=new Float32Array(this.alloy.length)
      for (const i of this.woodenVertices) timber[i]=1
      geom.setAttribute('timber',new THREE.BufferAttribute(timber,1))
    }
    geom.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3))
    geom.setIndex(this.indices)
    const material = new THREE.MeshBasicMaterial({vertexColors:true, map:texture, side:THREE.DoubleSide})
    if (texture) material.color.setRGB(1.24, 1.27, 1.36)
    const finish = texture && scans.size ? architecturalFinish(parent,geom,material) : material
    const mesh = new THREE.Mesh(geom, finish)
    parent.add(mesh)
    return mesh
  }
}

// A wrapped skyline stays behind the nearer, fully modelled towers.
function panorama(parent, palette, index, rand, composition) {
  const ctx = paper(4096,2048)
  printSky(ctx,index,rand,composition)
  const geom = new THREE.SphereGeometry(102,112,56)
  const mesh = new THREE.Mesh(geom,new THREE.MeshBasicMaterial({
    map:paint(ctx),side:THREE.BackSide,fog:false,depthWrite:false,
  }))
  mesh.rotation.y=PI/2
  if (!composition) mesh.position.set(0,1.62,maps[index].bounds[1]-3.2)
  mesh.renderOrder=-10
  parent.add(mesh)
  return mesh
}

// Broad stone tiles, edge wear and softly projected shadows baked on the deck.
function deck(parent, map, pal, index, rand) {
  const [X,Z] = map.bounds
  const ctx = paper(2048)
  const W = X*2, H = Z*2
  ctx.scale(2048/W,2048/H)
  ctx.translate(X,Z)
  ctx.fillStyle = '#343434'
  ctx.fillRect(-X,-Z,W,H)
  const u = W/7,v = H/8
  for (let j=0; j<8; j++) {
    for (let i=0; i<7; i++) {
      const x = i*u-X,z = j*v-Z
      ctx.fillStyle = pal.floor[Math.floor(rand()*4)]
      ctx.fillRect(x+.011,z+.011,u-.022,v-.022)
      stroke(ctx,'#f5f7efad',.018,x+.025,z+v-.035,x+.025,z+.025,x+u-.03,z+.025)
    }
  }

  // Sun-bleached safety lines and recessed drains run outside the lanes.
  const chalk = '#f0eee2a3', amber = index===1 ? '#ffd262db' : '#ebc67da8'
  for (const side of [-1,1]) {
    const x = side*(X-1.05)
    stroke(ctx,'#657585',.176,x,-Z,x,Z)
    for (let z=-Z;z<Z;z+=.19) {
      stroke(ctx,'#acc4cc',.071,x-.08,z,x+.08,z)
    }
    stroke(ctx,amber,index===1 ? .26 : .096,x-side*.34,-Z,x-side*.34,Z)
    if (index===0) {
      const u=side*4.02
      stroke(ctx,chalk,.071,u,Z,u,6.42)
      stroke(ctx,chalk,.071,u,-Z,u,-6.38)
      for (const s of [-1,1]) {
        const v=s*5.73
        stroke(ctx,chalk,.071,u,v,u-side*1.17,v)
      }
    } else if (index===1) {
      for(let z=-Z; z<Z; z+=.61) {
        ctx.fillStyle='#f8ebdfa8'
        ctx.fillRect(side*2.65,z,.085,.32)
      }
    } else {
      for (let z=-Z; z<Z; z+=.58) {
        stroke(ctx,amber,.129,x+side*.56,z,x+side*.85,z+.25)
      }
    }
  }
  const dryInk = randomGenerator(72)
  for (let i=0;i<120;i++) {
    const x=(dryInk()-.5)*W, z=(dryInk()-.5)*H
    brush(ctx,x,z,dryInk()*2.3,.13+dryInk()*.39,-.47+dryInk()*.07,
      i%3 ? '#fcfdfe20' : '#48577a10',dryInk)
  }
  for (let i=0;i<1650;i++) {
    const x = rand()*W-X, z = rand()*H-Z
    const w = .04+rand()**5*1.54
    ctx.fillStyle = i%3 ? '#43537a11' : '#f1f4ee32'
    ctx.beginPath()
    ctx.moveTo(x,z)
    ctx.lineTo(x+w,z-w*.45)
    ctx.lineTo(x+w*.48,z-w*.12)
    ctx.lineTo(x+w*.78,z-w*.23)
    ctx.lineTo(x-.025,z+.022)
    ctx.fill()
  }
  const dry = randomGenerator(125)
  for (let i=0;i<280;i++) {
    const x = dry()*W-X, z = dry()*H-Z
    const w = .24+dry()*1.85
    brush(ctx,x,z,w,.032+dry()*.16,-.41+dry()*.22,i%3 ? '#344b7414' : '#fff4d832',dry)
  }
  ctx.fillStyle = wash(ctx,['#36355849','#677c9d02','#fff8e72e','#52568d35'],-X,Z,X,-Z)
  ctx.fillRect(-X,-Z,W,H)

  deckWear(ctx,index,randomGenerator(5543+index))
  const solids = [...map.boxes, [0,-Z,W,.1,1],[-X,0,.12,H,1],[0,Z,W,.1,1],[X,0,.12,H,1]]
  for (const [x,z,w,d,h] of solids) {
    const l=x-w*.5, r=x+w*.5, t=z-d*.5, b=z+d*.5
    // Light from the open platform breaks up the otherwise continuous
    // black silhouette below the ticket canopy.
    const dx=(index===1 ? .31 : .76)*h, dz=.59*h
    const stops=index===0 && (w<.2 || x===-7.5) ? ['#241d152d','#241d1509'] : index===1 ? ['#282524ab','#43403892'] : ['#100e0be8','#181411de']
    ctx.fillStyle = wash(ctx,stops,x,z,x+dx+.6,z+dz+.6)
    ctx.beginPath()
    for (const [a,c] of [[l,t],[r,t],[r+dx,t+dz],[r+dx,b+dz],[l+dx,b+dz],[l,b]]) ctx.lineTo(a,c)
    ctx.fill()
    if (w < 4 && d < 4) {
      for (let j=0;j<6;j++) {
        const px = r+dx*(.25+dry()*.74)
        const pz = b+(px-r)*(dz/dx)+.062*dry()
        brush(ctx,px,pz,-(.04+dry()*.34),.025,.44,j%3 ? '#41365628' : '#f9efe134',dry)
      }
    }
    for (let j=1; j<=18; j++) {
      const f = .021*j
      ctx.fillStyle = '#211d4010'
      ctx.fillRect(l-f,t-f,w+2*f,d+2*f)
    }
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W,H),new THREE.MeshBasicMaterial({map:paint(ctx)}))
  mesh.rotation.x = -PI/2
  parent.add(mesh)
}

const ink='#293646', steel='#5e7283', silver='#a1b1bc', ice='#dfe8ec'
const orange='#e9a456', beforeDawn='#76889e'

// All the repeating grilles, seams and structural ribs share the same
// geometry batch. A small number of planes carry the hand-lettered signs.
function decal(parent,canvas,x,y,z,w,h,yaw=0) {
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({
    map:paint(canvas),alphaTest:.24,side:THREE.DoubleSide,
  }))
  panel.position.set(x,y,z)
  panel.rotation.y=yaw
  parent.add(panel)
  return panel
}

function label(parent, b, text, x,y,z,w,h,yaw=0, light=false) {
  const ctx=paper(384,136)
  ctx.fillStyle=light ? '#eeeeda' : '#334359'
  ctx.font='900 126px sans-serif'
  ctx.textAlign='center'
  ctx.fillText(text,192,115,376)
  decal(parent,ctx,...b.world([x,y,z]),w,h,yaw)
}

// Directional sunlight on pale metal with cooler shadows on the lee side.
function daylight(b, tint, amount) {
  const fog = new THREE.Color(tint)
  const c = new THREE.Color()
  for (let i=0;i<b.c.length;i+=3) {
    const v = b.c[i]*.25+b.c[i+1]*.65+b.c[i+2]*.1
    c.fromArray(b.c,i)
    if (v>.76) c.multiplyScalar((.76+.19*(v-.76))/v)
    c.lerp(fog,amount)
    c.toArray(b.c,i)
  }
}

function louvres(b,x,y,z,w,h,count) {
  b.panel(x,y,z,w,h,ink,.65)
  const spacing=h/count
  for (let i=0;i<count;i++) {
    const v=y+h*.5-(i+.5)*spacing
    b.metal.panel(x,v,z+.005,w-.025,.63*spacing,steel,.44)
    b.metal.panel(x,v+.27*spacing,z+.012,w-.025,.12*spacing,silver)
  }
  for (const s of [-1,1]) b.metal.box(x+s*w*.5,y,z,.032,h+.057,.056,steel)
}

function cooler(b,w,d,h,tall,serviceDoor=false) {
  b.metal.box(0,.078,0,w,.156,d,steel,.024)
  b.metal.box(0,.14+(h-.23)*.5,0,w-.026,h-.23,d-.026,silver,.037,1,.68)
  b.metal.box(0,h-.091,0,w,.065,d,steel,.025)
  b.metal.box(0,h-.035,0,w,.07,d,ice,.018)
  const lip=d*.5
  for (let i=0;i<4;i++) b.at(0,0,0,i*PI*.5,()=>{
    const width=i%2 ? d : w, edge=(i%2 ? w : d)*.5
    if (tall) {
      const ht=h*.32
      // A quiet sheet-metal access door frames the first arrival against
      // the nursery. The intake vents continue around the three other faces.
      if (serviceDoor && i===0) {
        b.metal.panel(0,h-ht/2-.194,edge-.007,width-.22,ht,ice)
        for(const side of [-1,1]) {
          b.metal.panel(side*(width/2-.18),h-.57,edge,.04,.18,ink)
        }
      } else louvres(b,0,h-ht/2-.194,edge-.007,width-.22,ht,11)
      b.metal.box(0,h-ht-.293,edge-.01,width-.053,.105,.044,steel)
      b.metal.panel(0,.3,edge-.005,width-.11,.032,steel)
      b.metal.panel(-width*.12,(h-ht)*.5,edge-.007,.019,h-ht-.36,steel)
      b.metal.panel(-width*.203,1.23,edge-.005,.061,.204,ink)
      b.panel(width*.291,.784,edge-.004,.209,.114,ice)
      b.panel(width*.291,.813,edge,.209,.055,orange)
    } else {
      louvres(b,-width*.092,.556,edge-.006,width*.666,.563,6)
      b.metal.panel(width*.311,.555,edge-.007,.016,.68,steel)
      b.panel(width*.376,.697,edge-.006,.099,.087,ink)
      b.panel(width*.376,.604,edge-.002,.099,.025,orange)
    }
  })
  if (tall) {
    for (const x of [-w*.417,-w*.354]) {
      b.metal.box(x,.94,lip,.058,1.74,.07,steel,.02)
      for (let i=0;i<3;i++) b.metal.box(x,.3+i*.62,lip,.069,.046,.096,ice)
    }
  } else {
    b.metal.box(0,h+.003,0,w*.83,.007,d*.61,steel)
    for (let k=0;k<12;k++) b.metal.box((k-5.5)*w*.067,h+.008,0,.045,.009,d*.62,silver)
  }
}

// Station kiosks, louvred garden screens and temporary timber shuttering
// are deep enough to take cover behind. Build in the architecture batch.
function screen(b,[x,z,w,d,h],index,parent) {
  const long=Math.max(w,d), depth=Math.min(w,d), yaw=w>d ? 0 : PI/2
  const green='#426c6c', timber='#be9d80'
  const frame=[ink,green,'#827365'][index]
  const kiosk=index===1 && depth>1
  b.at(x,0,z,yaw,()=>{
    b.box(0,h/2,0,long-.022,h-.176,depth-.066,[ink,'#85969f','#c6b497'][index],.016)
    b.metal.box(0,.076,0,long,.152,depth,frame,.014)
    b.metal.box(0,h-.056,0,long,.064,depth,frame,.012)
    b.metal.box(0,h-.012,0,long,.024,depth,ice,.009)
    for(const s of [-1,1]) b.metal.box(s*(long*.5-.045),h*.5+.032,0,.09,h-.24,depth,frame)
    // Service panels on both ends of each kiosk. Housing vents and
    // exposed conduit finish the narrow elevations down the side aisles.
    if(kiosk) for(const end of [-1,1]) b.at(end*long/2,0,0,end*PI/2,()=>{
      b.metal.box(0,1.13,.008,depth*.73,1.82,.041,steel,.013)
      b.metal.panel(0,1.13,.034,depth*.68,1.74,silver)
      louvres(b,0,1.61,.04,depth*.49,.48,6)
      b.metal.panel(0,.579,.041,depth*.65,.023,steel)
      b.metal.box(-depth*.281,1.074,.066,.044,.284,.059,ink,.009)
      b.metal.box(depth*.412,1.072,.041,.063,2.03,.073,green)
      for(const y of [.453,1.703]) b.metal.box(depth*.412,y,.075,.091,.044,.048,silver)
    })
    for(const side of [0,PI]) b.at(0,0,0,side,()=>{
      const face=depth*.5, width=long-.18
      if(index===0) {
        // Oak slats over an opaque acoustic barrier. The grain varies
        // with each board and stays on the face of its own plank.
        const count=Math.ceil(width/.196), step=width/count
        const rings=randomGenerator(481+Math.floor((x+21)*222+z*351))
        for(let i=0;i<count;i++) {
          const u=(i+.5)*step-width*.5
          b.wood.box(u,h*.5,face-.018,step-.016,h-.22,.031,['#af9481','#b9a28d',timber,'#baa08a'][i%4])
          // Long tapered fibres, with short ivory cuts and dry brush ends.
          for(let j=0;j<3;j++){
            const t=u+step*(rings()-.5)*.67, a=.17+rings()*.7*h
            const length=Math.min(h-.15-a,rings()*.86+.08)
            const inkWidth=.008+rings()*.014
            const taper=(rings()-.5)*.008
            b.wood.face([[t,a,face],[t+inkWidth,a+length*.26,face],
              [t+taper,a+length,face]],j%3 ? '#8b684f' : '#d2b28e')
          }
        }
        for(const v of [.38,h-.25]) b.metal.panel(0,v,face+.002,width,.057,ink)
      } else if(kiosk && side===PI) {
        for(const sign of [-1,1]) {
          const x=sign*width*.25
          b.metal.box(x,h*.5,face-.024,width*.49,h-.21,.037,steel,.023)
          louvres(b,x,.55,face-.001,width*.35,.41,5)
          b.metal.box(sign*.12,1.12,face+.008,.048,.26,.056,silver,.011)
        }
      } else if(kiosk) {
        b.metal.panel(0,h-.325,face-.02,width,.474,ink)
        b.panel(0,h-.56,face-.017,width,.051,orange)
        if(z<0) {
          louvres(b,0,1.452,face-.016,width-.23,1.27,17)
          b.metal.box(0,.779,face-.015,width-.08,.103,.058,green)
          for(let j=-7;j<=7;j++) b.metal.panel(j*.235,.46,face-.021,.015,.57,steel)
        } else {
          // Three ticket dispensers, staggered blue screens and receipt slots.
          for(let j=-1;j<=1;j++){
            const u=j*1.16
            b.metal.box(u,1.032,face-.024,1.088,1.821,.035,'#587a8c',.015)
            b.metal.panel(u,1.386,face-.005,.959,.936,ink)
            b.panel(u-.119,1.46,face,.551,.481,j ? '#87adbc' : '#7a92a6')
            b.panel(u-.119,1.601,face+.003,.455,.096,ice)
            for(let k=0;k<3;k++) b.panel(u-.113,1.28+k*.066,face+.003,.42,.031,steel)
            b.panel(u+.302,1.45,face,.179,.068,orange)
            b.panel(u,.641,face,.741,.175,ink)
            b.metal.panel(u,.575,face+.004,.741,.041,silver)
          }
        }
        if(parent && side===0) label(parent,b,z<0?'NEWS':'Tickets',0,h-.327,face,1.27,.329,yaw+side,true)
      } else if(index===1) {
        b.metal.panel(0,1.64,face-.019,width,.32,green)
        b.metal.panel(0,1.44,face-.016,width,.034,ice)
        for(let u=-width*.5+.23;u<width*.5;u+=.23) b.metal.panel(u,h/2,face-.012,.015,h-.22,steel)
        b.metal.box(0,.27,face-.019,width,.116,.046,green)
      } else {
        const count=Math.ceil(width/1.27)
        for(let j=0;j<count;j++) {
          const u=(j+.5)*width/count-width*.5
          const offset=(j%2 ? -1 : 1)*width/count*.43
          b.bar(u-offset,.27,u+offset,h-.23,face-.011,.079,.024,timber)
          b.panel(u-width/count*.5,h*.5,face-.017,.028,h-.19,frame)
        }
        for(const v of [.24,1.15,h-.21]) {
          b.metal.box(0,v,face-.013,width,.105,.037,steel)
          for(let j=0;j<count;j++) b.panel((j+.5)*width/count-width*.5,v,face+.01,.102,.134,orange)
        }
      }
    })
  })
}

function cover(b,map,pal,index,parent) {
  let id=0
  const trim=['#557671','#3d6869','#6f7682'][index]
  for (const [x,z,w,d,h,kind,,detail] of map.props) if (kind==='glass') {
    const span=Math.max(w,d)
    b.at(x,0,z,d>w?PI/2:0,()=>{
      // Cushion strip and brushed threshold sit below the open path.
      b.metal.box(0,.019,0,span,.038,.126,trim,.008)
      b.metal.box(0,.045,0,span,.016,.083,silver)
      if (detail==='wind') {
        b.metal.box(0,h,0,span+.02,.018,.058,steel)
        return
      }
      b.metal.box(0,h+.015,0,span+.08,.164,.158,trim,.012)
      b.metal.box(0,h-.063,0,span,.025,.174,steel)
      for (const s of [-1,1]) {
        b.metal.box((span*.5-.123)*s,.083,0,.118,.067,.089,steel)
        b.metal.box((span*.5-.123)*s,h-.102,0,.118,.092,.089,silver)
      }
    })
  }
  for (const box of map.boxes) {
    if (jambs.has(box)) {
      const [x,z,w,d,h]=box
      b.metal.box(x,h/2,z,w,h,d,trim,.009)
      if (w<.04) continue
      b.metal.box(x,.13,z,.144,.26,.144,steel,.017)
      b.metal.box(x,.265,z,.154,.029,.154,silver)
      b.metal.box(x,h-.113,z,.141,.188,.141,trim,.01)
      continue
    }
    if (worktops.has(box)) {
      furniture(b,box,index)
      continue
    }
    if (screens.has(box)) {
      screen(b,box,index,parent)
      continue
    }
    const [x,z,w,d,h] = box
    b.at(x,0,z,0,()=>{
      const tall=h>1.5
      if (index===0 || (index===1 && !tall)) {
        cooler(b,w,d,h,tall,index===0 && tall && w>3)
        if (tall && parent && w<3) label(parent,b,'0'+(++id),w*.21,1.68,d*.5+.001,.67,.347)
      } else if (index===1) {
        // Box-section steel support with bolted flange plates.
        b.metal.box(0,.285,0,w,.57,d,steel,.035)
        b.metal.box(0,h*.5+.102,0,w-.27,h-.936,d-.25,steel,.014)
        for(const s of [-1,1]) {
          b.metal.box(0,h*.5+.102,s*(d*.5-.063),w-.046,h-.936,.096,silver)
          for (const t of [-1,1]) b.metal.box(t*(w*.5-.086),h*.5+.102,s*(d*.5-.08),.112,h-.936,.13,steel)
        }
        b.metal.box(0,h-.183,0,w,.366,d,silver)
        b.metal.box(0,2.008,0,w+.012,.91,d+.012,ink)
        b.box(0,2.485,0,w+.016,.069,d+.016,orange)
        // A single station identifier facing the entrance. The slimmer
        // inner supports carry enamel bands and bolt heads instead.
        if (parent && x<0 && z>0) label(parent,b,'23 St',0,2.02,d*.5+.017,1.04,.39,0,true)
        else for(const s of [-1,1]) {
          b.metal.panel(s*(w*.5-.075),2.008,d*.5+.012,.073,.834,steel)
          for(const y of [1.721,2.008,2.295]) b.metal.box(s*(w*.5-.075),y,d*.5+.019,.047,.047,.033,silver,.01)
        }
      } else {
        // Unfinished reinforced concrete, with formwork seams and tie holes.
        b.box(0,h*.5,0,w,h,d,'#acadb2',.031)
        for (let i=0;i<4;i++) b.at(0,0,0,i*PI*.5,()=>{
          const width=i%2 ? d : w, edge=(i%2 ? w : d)*.5+.004
          const rows=tall ? 4 : 1
          for (let j=0;j<rows;j++) {
            const v=h*(j+.5)/rows
            for (const s of [-1,1]) b.panel(s*width*.329,v,edge,.042,.042,steel)
            if (j>0) b.panel(0,j*h/rows,edge,width-.07,.017,beforeDawn)
          }
          b.panel(width*.14,h/2,edge,.011,h,steel)
          if (tall) {
            b.panel(0,1.18,edge+.003,width-.048,.207,'#d69549')
            b.panel(0,1.035,edge+.003,width-.048,.048,ice)
          } else {
            b.panel(0,.71,edge+.003,width-.064,.115,'#d69549')
            for (let j=-2;j<3;j++) b.bar(j*.203-.061,.653,j*.203+.039,.764,edge+.01,.071,0,ink)
          }
        })
        if (tall && parent && z<1) label(parent,b,'B'+(++id),-w*.185,1.746,d*.5+.015,.75,.32)
      }
    })
  }
}

function balustrade(b,map,glows,index=0) {
  const [X,Z]=map.bounds
  for(let i=0;i<4;i++) {
    const outer=i%2 ? X : Z
    const half=i%2 ? Z : X
    const run=(start,end)=>{
      const count=Math.ceil((end-start)/2.71),length=end-start
      const mid=(end+start)/2
      b.box(mid,-.27,0,length,1.09,.37,steel)
      b.metal.box(mid,.271,0,length+.022,.098,.42,silver)
      b.metal.box(mid,.687,0,length,.061,.063,steel)
      b.metal.box(mid,1.107,0,length,.086,.091,index===2 ? orange : steel)
      for(let j=0;j<=count;j++) {
        const x=start+.05+j*(length-.1)/count
        b.metal.box(x,.734,0,.08,.846,.081,index===2 ? orange : steel)
        if (j%4===2) {
          b.metal.box(x,.349,0,.283,.274,.228,steel)
          b.panel(x,.36,.119,.18,.078,ice)
        }
      }
    }
    b.at(0,0,0,i*PI/2,()=>b.at(0,0,-outer-.15,0,()=>{
      if (i===2) {
        // Door centre at world X=3. The short landing meets the apron.
        run(-half-.34,-4.41)
        run(-1.59,half+.34)
        b.metal.box(-3,-.061,-.092,2.82,.122,.3,steel)
        for(let k=0;k<4;k++) b.metal.box(-3,.007,k*.054-.108,2.76,.013,.021,silver)
      } else if (index===1 && i===1) {
        // Integrated seat backs enclose the west side of the platform.
        run(-half,-12.82)
        run(-5.42,half)
      } else run(-half-(i%2 ? 0 : .34),half+(i%2 ? 0 : .34))
    }))
  }
}
function cable(b, width, h1, h2, sag, z, thickness) {
  let last = h1
  for (let j=1; j<=16; j++) {
    const t = j/16
    const y = h1+(h2-h1)*t-4*t*(1-t)*sag
    b.bar((j-1)*width/16,last,t*width,y,z,thickness,thickness,ink)
    last=y
  }
}

// Each block gets a different slice of the curtain-wall atlas. Reflected
// neighbouring towers sit beneath the mullions and the drawn office blinds.
function officeAtlas(style,random) {
  const c=paper(1024,1536)
  const concrete=style===1
  const row=64,col=32
  c.fillStyle=wash(c,concrete ? ['#bcbcbc','#969696','#cacaca'] : ['#dddddd','#848484','#bcbcbc'])
  c.fillRect(0,0,1024,1536)
  for (let i=0;i<9;i++) {
    const x=random()*1024, w=56+random()*173, y=176+random()*870
    c.fillStyle=i%2 ? '#52688744' : '#35445d39'
    c.fillRect(x,y,w,1536-y)
    c.fillStyle='#59638548'
    c.fillRect(x+w*.23,y-76,w*.66,76)
    c.fillRect(x+w*.74,y-172,4,121)
  }
  for(let i=0;i<360;i++){
    brush(c,random()*1324-294,random()*1636,54+random()*388,random()*33,
      -.58+random()*.11,i%2 ? '#fffaee23' : '#41517612',random)
  }
  for(let j=0;j<24;j++) {
    const y=j*row
    for(let i=0;i<32;i++) {
      const x=i*col
      const r=random()
      c.fillStyle=r<.11 ? '#ffffffda' : r<.51 ? '#16161678' : '#dedede55'
      c.fillRect(x,y,col,row)
      if (r>.74) {
        c.fillStyle='#f2e6d755'
        c.fillRect(x+1,y+6,col-3,random()*36)
      } else if (r<.24) {
        c.fillStyle='#faf7e688'
        c.fillRect(x+4,y+35,col-9,2.5)
      }
      c.fillStyle=concrete ? '#292929bc' : '#171717de'
      c.fillRect(x,y,3,row)
      c.fillStyle=concrete ? '#e5e5e5' : '#ffffffbc'
      c.fillRect(x+2,y,concrete ? 7 : 1.3,row)
    }
    c.fillStyle=concrete ? '#b2b2b2' : '#161616cf'
    c.fillRect(0,y,1024,concrete ? 21 : 6)
    c.fillStyle='#48536d96'
    c.fillRect(0,y+5,1024,2)
    c.fillStyle='#e5edf5bd'
    c.fillRect(0,y,1024,1.7)
  }
  // Thin the ink on the skyline layer and reduce contrast toward street
  // level. Openings in the foreground retain the stronger black borders.
  c.fillStyle=wash(c,['#94949469','#aeaeae9b','#d5d5d5bd'])
  c.fillRect(0,0,1024,1536)
  const map=paint(c)
  map.wrapS=map.wrapT=THREE.RepeatWrapping
  return map
}

class Facades {
  positions=[]
  uv=[]
  values=[]
  paint(b,w,d,h,offset,tint) {
    for(let i=0;i<4;i++) b.at(0,0,0,i*PI*.5,()=>{
      const width=i%2 ? d : w, z=(i%2 ? w : d)*.5
      const [,,,c,s]=b.frame
      const brightness=.84-.21*s+.04*c
      for(const k of [0,1,2,0,2,3]) {
        const u=k===1||k===2 ? 1 : 0, v=k<2 ? 0 : 1
        const pt=b.world([(u-.5)*width,v*h,z])
        this.positions.push(...pt)
        this.uv.push(offset+u*Math.round(width/.73)/32,1+(v-1)*Math.round(h/1.56)/24)
        const fade=brightness*(v ? .96 : 1.52)
        this.values.push(tint.r*fade,tint.g*fade,tint.b*fade)
      }
    })
  }
  add(parent,style,rand) {
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.values,3))
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2))
    const mat=new THREE.MeshBasicMaterial({map:officeAtlas(style,rand),vertexColors:true,side:THREE.DoubleSide,fog:false})
    parent.add(new THREE.Mesh(g,mat))
  }
}

function tank(b,x,y,z) {
  b.at(x,y,z,0,()=>{
    for(const s of [-1,1]) {
      for(const t of [-1,1]) b.box(s*1.42,1.55,t*1.42,.19,3.1,.19,steel)
      for(const v of [-1,1]) b.bar(v*1.42,.15,-v*1.42,2.84,s*1.42,.091,.094,steel)
    }
    b.box(0,3.02,0,4.05,.3,4.05,steel)
    const seg=20
    for(let i=0;i<seg;i++) {
      const a=i*TAU/seg, u=(i+1)*TAU/seg
      const p=(angle,h,r=2.06)=>[cos(angle)*r,h,sin(angle)*r]
      const shade=.94-.21*cos(a)
      b.face([p(a,3.12),p(u,3.12),p(u,7.62),p(a,7.62)],'#998f88',shade,.59)
      for (const h of [3.42,4.02,5.61,7.2]) {
        b.face([p(a,h,2.08),p(u,h,2.08),p(u,h+.078,2.08),p(a,h+.078,2.08)],steel)
      }
      b.face([p(a,7.62,2.26),p(u,7.62,2.26),[0,8.76,0]],'#697885',shade)
    }
    for(const s of [-1,1]) b.box(s*.37,4.04,2.18,.072,8.08,.073,steel)
    for(let i=0;i<19;i++) b.box(0,.36+i*.41,2.18,.78,.062,.063,steel)
  })
}

function rooftops(b,pal,index,rand,glows,parent) {
  const cladding=[new Facades(),new Facades()]
  const [X,Z]=maps[index].bounds
  // Streets under the viaduct and roof edges, visible when looking
  // over the parapet. Extend every facade down to the same datum.
  b.box(0,-28.24,0,162,.52,164,'#838f96')
  for (const side of [-1,1]) {
    b.box(0,-27.89,side*(Z+1),2*X+6,.2,2,silver)
    for(let j=-6;j<=6;j++) {
      b.box(side*(X+3.82),-27.944,j*3.77,.11,.07,1.76,ice)
      b.box(j*3.77,-27.941,side*(Z+4.06),1.76,.07,.11,ice)
    }
  }
  // A perimeter foundation leaves the mirror camera under the centre
  // of the playable deck free to see the reflected characters.
  for (const side of [-1,1]) {
    b.box(side*(X+.151),-14.18,0,.33,27.8,2*Z+.33,steel)
    b.box(0,-14.18,side*(Z+.151),2*X,27.8,.33,steel)
  }
  b.box(3,-14.5,Z+3,13.1,27.3,5.62,steel)
  if(index===0) {
    b.box(0,-.21,-Z-1.127,2*X+.88,1.034,2.04,steel)
    b.box(0,-14.27,-Z-.59,2*X,27.52,.74,steel)
  }
  if(index===2) {
    b.box(0,-.21,-Z-.86,2*X+.76,1.046,1.54,steel)
    for (const s of [-1,1]) b.box(s*(X+.79),-.336,0,1.28,1.238,2*Z,steel)
  }
  for(const s of [-1,1]){
    if(index===0) b.box(s*(X+.486),-.277,0,.938,1.21,2*Z,steel)
    if(index===1) b.box(s*(X+.395),-.424,0,.762,.848,2*Z,steel)
    for(let j=-2;j<=2;j++) b.box(s*(X+.45),-14.07,j*5.25,.49,27.66,.62,silver)
  }

  const tower=(x,z,w,d,h,a,style,top=0)=>{
    const tint=new THREE.Color(['#e3e7f0','#eff4f8','#f6f0f0','#ccd6e4'][Math.floor(rand()*4)])
    if (index===1) {
      const clearance=(Math.abs(cos(a))*d+Math.abs(sin(a))*w)/2+3.45
      if (Math.abs(z+20.61)<clearance) z=-20.61+(z<-20.61 ? -clearance : clearance)
    }
    b.at(x,h,z,a,()=>{
      const section=(u,v,height,y)=>{
        if (parent) b.at(0,y-height,0,0,()=>cladding[style].paint(b,u,v,height,rand(),tint))
        else b.box(0,y-height*.5,0,u,height,v,pal.city)
        b.box(0,y,0,u+.13,.18,v+.13,silver)
        // Keep the corners solid without blanking an entire side of
        // the neighbouring building. All four facades have window bays.
        for (const side of [-1,1]) for(const end of [-1,1]) {
          b.box(side*(u/2-.056),y-height/2,end*(v/2-.043),.15,height,.159,'#8d9eb0')
        }
      }
      section(w,d,h+28,0)
      b.box(0,.65,0,w*.44,1.3,d*.55,'#9aadb9')
      if (top===2) tank(b,-w*.19,0,0)
      else {
        b.box(0,1.49,0,w*.41,.38,d*.46,steel)
        for(let i=0;i<4;i++) b.box(w*(-.27+.14*i),.474,d*.36,w*.115,.87,.79,'#8796a4')
        if (rand()>.43) {
          b.box(w*.29,2.61,0,.092,5.22,.092,steel)
          b.box(w*.29,4.22,0,.88,.091,.083,steel)
        }
      }
    })
  }
  // Keep this crown in front of the eclipse at the three entrances.
  const landmark=parent ? new Masonry() : b
  const crownX=[10.2,20.8,-11][index],crownY=[16.28,14.1,12.42][index]
  landmark.at(crownX,crownY,-55,.17,()=>spire(landmark))
  // The spire used to stop just below eye height, showing sky below
  // its plinth when viewed from a jump or the rail.
  b.at(crownX,0,-55,.17,()=>{
    b.box(0,(crownY-48)/2,0,8.5,crownY+8,8.5,pal.city)
  })
  if(parent) landmark.mesh(parent).material.fog=false
  tower(30.5,-30,8.23,9.04,12.6,-.42,0)
  tower(35.45,index===1 ? -32 : -18,11.7,14.8,33.8,-.16,1)
  tower(-29.5,-31.8,5.3,9.7,6.1,.31,0,2)
  tower(-37.9,-32,8.8,9.3,18.8,.28,0)
  tower(-9,-42,5.6,9.05,9.3,.42,1)
  tower(3.8,-32,7.2,8,3.8,.3,0)
  tower(-8.6,-66.6,3.7,6,22.61,.14,0)
  tower(-18.35,-53.5,4.9,6.3,13.26,.24,1)
  tower(37.4,-49.4,6.82,9.52,22.48,-.3,0)
  tower(15.3,-46.1,9.2,10,8.6,.21,1)
  for(let side of [-1,1]) {
    for(let i=-1;i<=2;i++) {
      const x=side*(22.7+rand()*6.15)
      tower(x,i*10.2+2,8.9+rand()*2,7.7+rand()*.52,4+rand()*18,rand()*.31,+(i%2===0),i===2 ? 2 : 0)
    }
    for(let j=0;j<8;j++) {
      tower(side*(37+rand()*12),j*9.4-(index===1 ? 10 : 17),8+rand()*7,8+rand()*5,8+rand()*28,.35*rand(),j%2)
    }
  }
  for(let j=-2;j<=2;j++) {
    tower(j*10.36,31+rand()*9,9.4,10,rand()*18,.21,j%2===0 ? 0 : 1,j===1 ? 2 : 0)
    tower(j*12.12,48.81+rand()*10,11.7,12,8+rand()*35,-.11,j%2===0 ? 1 : 0)
  }
  if (parent) cladding.forEach((f,i)=>f.add(parent,i,rand))
}

// Off the traversable roof, an enclosed platform and a transit poster
// catch the daylight at opposite sides of the station.
function platform(parent,b,X) {
  const ad=paper(1024,460)
  ad.fillStyle=wash(ad,['#9eacc0','#697a8c','#5d6787'])
  ad.fillRect(0,0,1024,460)
  ad.fillStyle='#f5ddac'
  ad.beginPath()
  ad.arc(262,181,129,0,TAU)
  ad.fill()
  for (let j=0;j<3;j++) {
    ad.fillStyle=['#9baebe','#6f829f','#374861'][j]
    ad.beginPath()
    ad.moveTo(0,156+j*78)
    for(let i=0;i<=14;i++) ad.lineTo(81*i,154+64*j+58*sin(i*.76+j*.82))
    ad.lineTo(1124,476)
    ad.lineTo(0,476)
    ad.fill()
  }
  ad.fillStyle='#fbf8f0'
  ad.font='bold 89px sans-serif'
  ad.fillText('MORROW',498,183)
  ad.font='bold 29px sans-serif'
  ad.fillText('H O T E L S    &    S P A',512,229)
  b.at(-X-3.17,0,-2.3,PI/2,()=>{
    b.box(0,3.26,0,8.35,3.91,.36,steel)
    for(const s of [-1,1]) b.box(s*2.96,.3,0,.22,2.05,.39,steel)
    decal(parent,ad,...b.world([0,3.26,.194]),8.15,3.66,PI/2)
  })
  b.at(X+1.85,0,-2.3,-PI/2,()=>{
    b.box(0,4.43,0,17.44,.36,3.52,silver)
    b.box(0,4.21,0,17.4,.148,3.5,steel)
    b.box(0,4.11,1.32,16.91,.069,.168,ice)
    for(let i=-2;i<=2;i++) {
      b.box(i*4.1,2.1,-1.57,.27,4.21,.43,steel)
      b.box(i*4.1,3.84,0,.26,.5,3.32,steel)
    }
    for(let i=-1;i<=1;i++) b.at(i*4.54,.53,0,0,()=>{
      b.box(0,.02,0,3.84,.14,.66,steel)
      b.box(0,.47,-.29,3.84,.74,.115,steel)
      for (let k=-2;k<=2;k++) {
        b.box(k*.75,.47,-.19,.706,.64,.18,'#7496b4',.092)
        b.box(k*.75,.15,.039,.713,.139,.59,'#7496b4',.095)
      }
      for (const s of [-1,1]) b.box(s*1.42,-.114,0,.129,.164,.45,steel)
    })
  })
}

function stockpile(b,X) {
  for (const s of [-1,1]) b.at(s*(X+1.73),0,-3,-s*PI/2,()=>{
    for (let i=0;i<3;i++) {
      const y=i*.37+.48
      for (const x of [-2.84,2.84]) b.box(x,y-.184,0,.29,.08,1.76,'#997e6f')
      b.box(0,y,0,8.8,.293,1.62,silver)
      b.panel(0,y,.827,8.8,.152,steel)
    }
    for(const x of [-2.66,2.66]) b.box(x,.86,0,.137,1.16,1.71,orange)
    b.box(-5.23,1.28,0,1.17,2.1,1.38,'#8793a1')
    b.box(-5.23,2.33,0,1.2,.12,1.37,steel)
    b.panel(-5.23,1.77,.699,.65,.39,steel)
    b.panel(-5.23,1.79,.704,.55,.26,orange)
  })
}

function utilityRoom(parent,b,map,index) {
  const [X,Z]=map.bounds
  b.at(3,0,Z+3,PI,()=>{
    b.box(0,2.21,0,13.1,6.55,5.62,silver)
    b.box(0,5.55,0,13.3,.195,5.74,steel)
    b.box(-1,5.91,0,7.54,.71,3.82,steel)
    b.box(0,3.36,2.87,13.11,.18,.32,steel)
    b.box(0,3.46,2.89,13.16,.056,.39,ice)
    for(let j=-3;j<=3;j++) b.panel(1.89*j,2.41,2.816,.024,5.75,steel)
    b.box(0,1.31,2.833,2.55,2.62,.086,ink)
    for (const s of [-1,1]) {
      b.panel(s*.612,1.29,2.887,1.166,2.52,steel)
      b.panel(s*.62,1.87,2.902,.46,.82,ink)
      b.box(s*.186,1.3,2.93,.049,.44,.058,silver)
    }
    b.panel(0,2.86,2.84,.77,.24,steel)
    label(parent,b,'EXIT',0,2.87,2.858,.66,.22,PI,true)
    if (index===0) {
      label(parent,b,'47',2.66,1.85,2.844,1.42,.89,PI)
      for (const x of [1.87,3.5]) b.box(x,1.068,2.866,.054,2.12,.071,steel)
    } else if(index===1) {
      // Two inset illuminated strips at the exit.
      for(const s of [-1,1]) {
        b.box(s*1.47,1.89,2.88,.116,1.048,.123,steel)
        b.panel(s*1.47,1.89,2.954,.085,.926,ice)
      }
    } else {
      b.box(2.6,1.49,2.878,1.73,1.22,.132,steel)
      b.panel(2.6,1.49,2.951,1.659,1.146,'#b39c82')
      for(let i=0;i<3;i++) {
        b.panel(2.13+i*.483,1.553,2.973,.408,.73,ice)
        b.panel(2.13+i*.483,1.804,2.984,.337,.136,i===0 ? orange : ink)
        for(let j=0;j<6;j++) b.panel(2.13+i*.483,1.65-j*.071,2.985,j===5 ? .169 : .337,.024,steel)
      }
    }
    louvres(b,-3.77,1.64,2.842,2.28,1.71,9)
    b.box(-4,3.87,2.93,.12,7.75,.12,steel)
  })
  if (index===1) {
    platform(parent,b,X)
    // The station sits over a solid podium. The waiting area and the
    // billboard share that structure, with continuous fascia and piers.
    b.box(-X-1.84,-1,-2.3,3.32,2.56,10.14,steel)
    b.box(-X-1.77,-14.982,-2.3,2.94,26.17,9.93,steel)
    b.box(X+1.77,-14.982,-2.3,2.94,26.17,17.31,steel)
    for(let j=0;j<5;j++) {
      b.box(X+1.88,-14.2,-10.5+j*4.1,3.46,27.69,.43,ink)
      b.box(X+1.88,-.211,-10.5+j*4.1,3.5,.458,.454,silver)
    }
    // Dark paving and the seat plinths break up the pale slab under
    // the canopy. Joint lines run between the structural bays.
    b.box(X+1.84,-1,-2.3,3.32,2.56,17.44,steel)
    for(let k=-8;k<=8;k++) b.box(X+1.84,.291,-2.3+k*1.022,3.31,.026,.996,k%2?'#666e70':'#575e62')
    for(let i=-1;i<=1;i++) b.box(X+1.852,.323,-2.3+i*4.54,.71,.051,3.36,ink)
    for(const y of [.92,1.38]) b.box(X+3.377,y,-2.3,.082,.073,16.39,steel)
    for(let k=-7;k<=7;k+=2) b.box(X+3.377,.836,-2.3+k*1.025,.076,1.102,.084,steel)
    return
  }
  if (index===2) {
    stockpile(b,X)
    for (const s of [-1,1]) {
      b.box(s*(X+1.69),-1,-3,2.93,2.55,12,steel)
      for(const z of [-8,-3,2]) b.box(s*(X+2.13),-14.5,z,.83,27.36,.83,steel)
    }
    return
  }
  for(const s of [-1,1]) b.at(s*(X+1.11),0,-3,-s*PI/2,()=>{
    b.box(0,-1,0,12,2.55,1.78,'#9ea9b3')
    for(const x of [-3.2,0,3.2]) {
      b.box(x,.944,0,2.96,1.54,1.61,silver)
      louvres(b,x,.94,.819,2.52,1.14,6)
      b.box(x,1.71,0,3,.08,1.66,steel)
    }
  })
}
// A civilian traffic helicopter banks in a wide circuit beyond the roof.
function flyover(parent,animate) {
  const heli=new THREE.Group()
  parent.add(heli)
  const b=new Masonry()
  const paint='#141414', ink='#050505'
  const contour=[
    [-2,.38,.33,.29],[-1.42,.18,.69,.75],[-.7,0,.99,1.02],
    [.76,-.045,1,.93],[1.49,-.1,.87,.79],[2.13,-.26,.49,.54],[2.37,-.37,.18,.18],
  ]
  const point=(i,k)=>{
    const [x,y,h,d]=contour[i],a=(k+.5)*TAU/10
    return [x,y+h*sin(a),d*cos(a)]
  }
  for (let i=1;i<contour.length;i++) {
    for (let k=0;k<10;k++) {
      const glass=i>=3 && (k<4 || k===9)
      b.face([point(i-1,k),point(i,k),point(i,k+1),point(i-1,k+1)],
        glass ? '#484848' : paint,.83+.24*sin((k+1)*TAU/10))
    }
  }
  b.box(-.56,.87,0,2.29,.62,1.32,paint,.23,.77)
  b.box(-.32,1.38,0,.14,.73,.157,ink)
  b.box(-.32,1.73,0,.61,.13,.24,ink)
  b.bar(-6.49,.94,-1,.12,.193,.36,.38,paint)
  b.face([[-6.5,.52,.02],[-5.8,.97,.02],[-6.43,2.05,.02],[-6.87,2.05,.02]],paint)
  b.box(-5.65,.96,0,.65,.094,2.18,paint)
  for (const s of [-1,1]) {
    b.bar(-1.51,-1.547,1.49,-1.547,s*.9,.076,.08,ink)
    b.bar(1.49,-1.547,1.76,-1.39,s*.9,.076,.08,ink)
    for(const i of [-1,1]) b.bar(.78*i,-1.54,.64*i,-.68,s*.88,.087,.092,ink)
    b.bar(-1.09,-.55,1.41,-.55,s*.91,.035,.04,'#909090')
    b.bar(-1.33,.09,-1.28,.61,s*.79,.035,.024,'#888888')
    b.bar(.51,.68,1.24,.62,s*.83,.028,.022,'#949494')
    b.bar(1.26,.62,1.65,.21,s*.786,.034,.022,'#9a9a9a')
    b.bar(-1.74,.83,-1.02,1.03,s*.55,.084,.11,paint)
    b.bar(.62,-.47,.53,.74,s*.938,.087,.06,paint)
  }
  b.mesh(heli).material.fog=false
  const rotor=new Masonry()
  rotor.box(0,0,0,10.85,.045,.19,ink)
  rotor.box(0,0,0,.19,.045,10.85,ink)
  const main=rotor.mesh(heli)
  main.material.fog=false
  main.position.set(-.32,1.81,0)
  // Short exposure arcs taper with angle around each moving blade. Keep
  // them as children, so the translucent trails never project on the floor.
  const trails=paper(512)
  trails.translate(256,256)
  trails.fillStyle=trails.strokeStyle='#090909'
  for(let i=0;i<4;i++) {
    for(let j=-2;j<=10;j++) {
      trails.save()
      trails.rotate(-j*.017)
      trails.globalAlpha=.135*(1-Math.abs(j/11))
      trails.fillRect(11,-4,238,8)
      trails.restore()
    }
    for(let j=0;j<4;j++) {
      trails.lineWidth=1.52-j*.25
      trails.globalAlpha=.45-j*.07
      trails.beginPath()
      trails.arc(0,0,248-j*4,-.86+j*.11,.35-j*.09)
      trails.stroke()
    }
    trails.rotate(PI/2)
  }
  const film=new THREE.Mesh(new THREE.PlaneGeometry(11.14,11.14),
    new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(trails.canvas),
      transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide,forceSinglePass:true}))
  film.rotation.x=PI/2
  main.add(film)
  const tail=new Masonry()
  tail.bar(-.82,0,.82,0,0,.086,.068,ink)
  tail.bar(0,-.82,0,.82,0,.086,.068,ink)
  const rudder=tail.mesh(heli)
  rudder.position.set(-6.31,1.01,.26)
  heli.scale.setScalar(1.04)
  // Reuse the actual hull and rotor meshes as a moving ink silhouette.
  // The deck clips the projection at its parapets and hides it from the
  // reflected camera below. A small thickness keeps normal matrices valid.
  const projection=new THREE.Matrix4().set(
    1,.53,0,0,
    0,.0001,0,.006,
    0,1.58,1,0,
    0,0,0,1,
  )
  // Compress the shadow around the aircraft origin, leaving the entry
  // lane and moving actor silhouettes readable as the blades sweep by.
  const cast=new THREE.Matrix4()
  const footprint=new THREE.Vector3(.56,.48,.56)
  const mask=new THREE.MeshBasicNodeMaterial({color:0x555555,side:THREE.DoubleSide,alphaTest:.5})
  mask.opacityNode=positionWorld.x.abs().lessThan(maps[0].bounds[0])
    .and(positionWorld.z.abs().lessThan(maps[0].bounds[1])).and(cameraPosition.y.greaterThan(0)).select(1,0)
  const shadows=heli.children.map(part=>{
    const mark=new THREE.Mesh(part.geometry,mask)
    mark.matrixAutoUpdate=false
    parent.add(mark)
    return mark
  })
  animate.push(time=>{
    const a=time*.213-.653
    heli.position.set(15*sin(a)+.29,13.19+.75*sin(a*2.5)+.063*sin(time*4),-20.44+2*cos(a))
    heli.rotation.set(.039*sin(a),Math.atan2(2*sin(a),15*cos(a))+.12,-.043)
    // Foreshorten the rotor disc against the high horizon.
    main.rotation.set(.276,time*27,-.065,'ZXY')
    rudder.rotation.z=time*43
    heli.updateMatrix()
    cast.multiplyMatrices(projection,heli.matrix).scale(footprint)
    shadows.forEach((mark,i)=>{
      const part=heli.children[i]
      part.updateMatrix()
      mark.matrix.multiplyMatrices(cast,part.matrix)
      mark.matrixWorldNeedsUpdate=true
    })
  })
}

function viaduct(b,x,y,z,yaw,length) {
  b.at(x,y,z,yaw,()=>{
    b.box(0,0,0,length,.82,4.72,steel)
    b.box(0,.4,0,length,.12,5,ink)
    for (const s of [-1,1]) {
      b.box(0,.57,s*.82,length,.22,.16,steel)
      b.box(0,.1,s*2.44,length,.04,.17,ink)
    }
  })
}

// The elevated local passes behind the playable roof. The bays, girders,
// safety rails and cable supports are static, the consist moves as one mesh.
function elevatedRail(parent,b,animate) {
  const z=-20.61
  viaduct(b,0,4,z,0,184)
  b.at(0,4,z,0,()=>{
    for (let i=-6;i<=5;i++) {
      const x=(i+.5)*15
      for(const s of [-1,1]) {
        b.box(x+s*.48,-16.17,0,.53,31.86,3.78,steel)
        b.bar(x,-3.64,x+3*s,-.54,2.09,.33,4.13,steel)
        b.bar(x,-3.78,x+3*s,-.68,2.14,.09,.078,silver)
        b.box(x,-.48,s*1.87,7.24,.28,.58,ink)
      }
      b.box(x,-.98,0,3.29,.76,4.77,silver)
      b.box(x,2.99,-2.14,.181,6.14,.223,steel)
      b.box(x,5.81,-1.07,.074,.141,3.64,steel)
      if (i<5) b.at(x,0,0,0,()=>{
        cable(b,15,5.94,5.94,.51,-2.14,.054)
        cable(b,15,5.57,5.57,.72,-2.14,.029)
      })
    }
    b.box(0,-.273,2.44,145,.103,.183,silver)
    b.box(0,.637,2.21,145,.067,.081,silver)
    b.box(0,1.145,2.21,145,.049,.064,silver)
    for(let i=-48;i<=48;i++) {
      b.box(i*1.5,.733,2.21,.052,.83,.064,steel)
      b.box(i*1.5,0,2.48,.099,.71,.093,steel)
    }
  })

  const ctx=paper(1024,204)
  ctx.fillStyle='#293446'
  ctx.fillRect(0,0,1024,204)
  ctx.fillStyle='#e6ebef'
  ctx.fillRect(0,0,1024,12)
  ctx.font='bold 111px sans-serif'
  ctx.fillText('23 Street',50,147)
  ctx.fillStyle='#79a6cc'
  ctx.beginPath()
  ctx.arc(634,110,62,0,TAU)
  ctx.fill()
  ctx.fillStyle='#273243'
  ctx.fillText('C',593,149)
  stroke(ctx,'#f2f6fa',16,807,112,956,112,907,63)
  stroke(ctx,'#f2f6fa',16,956,112,907,161)
  decal(parent,ctx,0,3.72,z+2.68,4.82,.96)
  b.box(0,3.72,z+2.606,4.86,1,.124,ink)

  // A flight from the side concourse climbs to the boarding platform.
  // Keep the stair, side screens and footings beyond the playable rail.
  b.at(11.82,.28,-8.045,PI/2,()=>{
    const rise=5.2/29,run=.266
    for(let i=0;i<29;i++) {
      const height=rise*(i+1),x=(i+.5)*run
      b.box(x,height-.125,0,run,.25,2.36,steel)
      b.box(x-.107,height,0,.058,.027,2.352,ice)
    }
    for(const sign of [-1,1]) {
      const side=sign*1.184
      b.bar(0,-.022,7.72,5.185,side,.352,.156,steel)
      b.bar(0,1.112,7.72,6.293,side,.09,.111,silver)
      b.bar(0,.68,7.72,5.861,side,.052,.071,steel)
      for(let i=0;i<8;i++) b.box(i*1.085,i*.728+.568,side,.058,1.171,.064,steel)
    }
    for(let j=1;j<=2;j++) b.box(j*2.52,-14.24+j*.832,0,.47,28.48+j*1.675,2.24,steel)
  })
  // Offset the platform east of the concourse so the passing local
  // stays visible from the western and central bays below.
  b.box(17.28,5.26,z+3.24,17.44,.43,3.248,steel)
  b.box(17.28,5.478,z+1.96,17.43,.044,.63,orange)
  for(const [a,end] of [[8.56,10.57],[13.07,26]]){
    for(const y of [5.98,6.47]) b.box((a+end)/2,y,z+4.79,end-a,.065,.079,silver)
    const count=Math.ceil((end-a)/1.63)
    for(let k=0;k<=count;k++) b.box(a+k*(end-a)/count,5.962,z+4.79,.073,1.04,.081,steel)
  }
  for(const x of [8.56,26]) for(const y of [5.98,6.47]) b.box(x,y,z+3.5,.067,.069,2.58,silver)
  for(let i=0;i<5;i++) {
    const x=9.5+i*3.94
    b.box(x,4.856,z+3.18,.311,.411,3.44,steel)
    b.at(x,0,z,PI/2,()=>b.bar(-2.03,3.82,-4.31,4.784,.159,.3,.318,steel))
  }

  const cars=new Masonry()
  drawTrain(cars,4)
  daylight(cars,'#b8c8dd',.15)
  const train=cars.mesh(parent)
  train.position.set(11.1,4.68,z)
  animate.push(t=>{ train.position.x=(t*10.4+111.1)%272-100 })
}

// Exposed slabs and temporary safety rails sit beyond the finished deck.
// The lift pivots at the trolley, so it keeps both cables under tension.
function construction(parent,b,animate) {
  const ochre='#d49956', yellow='#ecb862'
  const z=-20.8
  b.at(-16.25,0,-20.2,.21,()=>{
    for(let i=-1;i<=3;i++) {
      const y=i*3.7+.62
      b.box(0,y,0,11.11,.45,8.8,silver)
      b.box(0,y-.31,0,10.95,.23,8.6,steel)
      b.box(0,y+.78,4.32,11.12,.079,.088,orange)
      b.box(0,y+1.31,4.32,11.12,.069,.089,orange)
      for (const s of [-1,1]) {
        for(let j=-1;j<=1;j++) {
          const x=j*4.96
          if (i!==3) b.box(x,y+1.85,s*3.7,.63,3.7,.72,silver)
          else for(const t of [-1,1]) b.box(x+t*.19,y+.94,s*3.7,.046,1.77,.049,steel)
          b.box(x+s*.381,y+.73,4.29,.069,1.24,.079,orange)
        }
        b.box(s*5.51,y+1.31,0,.08,.08,8.68,orange)
        b.box(s*5.51,y+.76,0,.08,.08,8.68,orange)
        for(let j=-1;j<=1;j++) b.box(s*5.51,y+.78,j*3.94,.11,1.19,.081,orange)
      }
    }
    b.box(-1.5,-6.74,0,4.22,42.84,4.8,'#b4b7be')
    for(const s of [-1,1]) for (let j=-1;j<=1;j++) b.box(j*4.96,-15.52,s*3.7,.63,25.1,.72,silver)
    for (let i=0;i<11;i++) b.box(-3.29+.31*i,14.91,2.33,.061,1.49,.057,steel)
    b.box(1.94,5.24,-1.52,2.85,1.38,2.96,steel)
  })

  // Lattice tower crane, with stays, enclosed cab and concrete ballast.
  b.at(10,0,z,0,()=>{
    b.box(0,-18.05,0,2.44,20.06,2.44,steel)
    const level=14.4
    for(let i=0;i<4;i++) b.at(0,0,0,i*PI/2,()=>{
      b.box(-.92,level-11.4,.92,.204,22.8,.204,ochre)
      for (let j=0;j<12;j++) {
        const y=level-j*1.9
        b.box(0,y,.92,2,.136,.166,yellow)
        const x=j%2 ? .92 : -.92
        b.bar(x,y,-x,y-1.89,.981,.137,.127,ochre)
      }
    })
    b.box(0,level,0,3.16,.48,2.86,steel)
    for (let i=0;i<2;i++) {
      const end=i===0 ? -.77 : .77
      b.box(-12,level+.53,end,39.73,.264,.23,yellow)
      b.box(-12,level+1.99,end,39.73,.179,.168,ochre)
      for(let j=0;j<27;j++) {
        const x=7.81-1.467*j
        const low=level+.52,high=level+1.93
        b.bar(x,j%2 ? high : low,x-1.467,j%2 ? low : high,end+.087,.124,.129,ochre)
      }
    }
    b.box(-1.9,level-.39,.79,1.52,2.26,1.33,ice,.06)
    b.box(-1.9,level-.184,.79,1.568,1.47,1.39,ink,.06)
    b.box(4.5,level+1.25,0,6.24,1.38,1.63,ochre)
    for (let j=0;j<4;j++) b.box(7.22-.52*j,level+.07,0,.48,2.7,2.1,steel)
    for(const s of [-1,1]) {
      b.bar(s*1.14,level+2.01,0,level+6.64,.31,.25,.56,ochre)
      for(const x of [-29,-17,7.33]) b.bar(0,level+6.64,x,level+2.01,s*.699,.068,.055,ink)
    }
  })
  const rig=new Masonry()
  rig.box(0,0,0,1.89,.54,1.88,steel)
  rig.box(0,-3.75,0,.61,.74,.45,ochre)
  for (const s of [-1,1]) {
    rig.bar(s*.42,0,s*.2,-3.72,.06,.095,.114,ink)
    rig.bar(s*.42,0,s*.2,-3.72,.125,.027,.027,ice)
    rig.bar(0,-3.98,s*2.87,-6.1,.11,.117,.109,ink)
    rig.bar(0,-3.98,s*2.87,-6.1,.181,.033,.028,ice)
    rig.box(0,-6.43+s*.314,0,8.41,.14,.78,steel)
    rig.box(s*2.87,-6.43,0,.14,.8,.83,ochre)
  }
  rig.box(0,-6.43,0,8.38,.51,.14,ink)
  for (let j=-4;j<=4;j++) {
    rig.box(j*.871,-6.43,0,.065,.517,.75,steel)
    for (const side of [-1,1]) rig.box(j*.871,-6.43,side*.391,.06,.516,.032,yellow)
  }
  const sling=rig.mesh(parent)
  sling.position.set(-3.8,14.84,z)
  animate.push(time=>{
    sling.position.x=-3.8+3.7*sin(time*.25)
    sling.rotation.z=.06*sin(time*1.32)
    sling.rotation.y=.25*sin(time*.44)
  })
}

function haze(parent, glows, pal, rand, animate) {
  if (glows.length) {
    const ctx = paper(128)
    smear(ctx,64,64,64,'#fff0c8',.185)
    smear(ctx,64,64,29,'#f4e4c7',.13)
    const material = new THREE.SpriteMaterial({
      map:paint(ctx), blending:THREE.AdditiveBlending, transparent:true, depthWrite:false,
    })
    for (const loc of glows) {
      const halo = new THREE.Sprite(material)
      halo.position.set(...loc)
      const size = loc[2]<-18 ? 7 : 2.6
      halo.scale.set(size,size,1)
      parent.add(halo)
    }
  }
  const sparks = []
  for (let i=0; i<265;i++) sparks.push((rand()-.5)*34, rand()*11, (rand()-.5)*32)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(sparks,3))
  const dust = new THREE.Points(geo,new THREE.PointsMaterial({
    color:pal.trim,size:.044,depthWrite:false,transparent:true,opacity:.65,
    blending:THREE.AdditiveBlending,
  }))
  parent.add(dust)
  animate.push(t => {
    const pos = geo.attributes.position
    for (let j=0; j<sparks.length; j+=3) {
      pos.array[j] = sparks[j]+sin(j+t*.4)*.4
      pos.array[j+1] = (sparks[j+1]+t*(.055+j*.00021))%11
    }
    pos.needsUpdate = true
  })
}

export function createArena(scene, index = 0) {
  const map = maps[index], pal = palettes[index]
  const rand = randomGenerator(8423+index*317)
  const parent = new THREE.Group()
  parent.name = ['Rooftop','High Line','The Works'][index]
  scene.add(parent)
  const background = scene.background, fog = scene.fog
  scene.background = new THREE.Color(pal.mist)
  scene.fog = new THREE.Fog(pal.mist,18,87)
  const key = new THREE.DirectionalLight(pal.upper,2.3)
  key.position.set(-12,15,-5)
  const fill = new THREE.DirectionalLight('#9bdbff',.72)
  fill.position.set(8,4,10)
  parent.add(key, fill, new THREE.HemisphereLight('#d9f5ff','#8b7288',1.55))
  const animate = [], glows = []
  let b = new Masonry()
  panorama(parent,pal,index,rand)
  deck(parent,map,pal,index,rand)
  cover(b,map,pal,index,parent)
  balustrade(b,map,glows,index)
  daylight(b,pal.city,.1)
  b.mesh(parent,patina())
  b = new Masonry()
  exterior(parent,b,index,randomGenerator(582+index),animate,decal,Masonry)
  b.mesh(parent)
  b = new Masonry()
  rooftops(b,pal,index,rand,glows,parent)
  utilityRoom(parent,b,map,index)
  if (index===0) flyover(parent,animate)
  if (index===1) elevatedRail(parent,b,animate)
  if (index===2) construction(parent,b,animate)
  daylight(b,pal.city,.24)
  b.mesh(parent)
  haze(parent,glows,pal,rand,animate)
  return {
    update(time) { for (const f of animate) f(time) },
    dispose() {
      scene.remove(parent)
      scene.background = background
      scene.fog = fog
      const assets = new Set()
      parent.traverse(obj => {
        if (obj.geometry && !obj.isSprite) assets.add(obj.geometry)
        if (obj.material) assets.add(obj.material)
        if (obj.material?.map) assets.add(obj.material.map)
      })
      assets.forEach(asset => asset.dispose())
    },
  }
}

export { palettes, randomGenerator, paper, paint, wash, smear, stroke, brush, patina, Masonry, panorama, deck, cover, balustrade, cable, rooftops, viaduct, haze }
