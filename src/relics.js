import { gildedInk } from './gilding.js'
import { bakeFoilAO } from './foil-ao.js'
import { ornament } from './ornament.js'
import { frame } from './collection.js'
import * as THREE from 'three/webgpu'
import { Follow, bladeCutStart, bladeContact, bladeLift, bladeDuration, punchContact, punchDuration, kickContact, kickDuration } from './motion.js'
import { createKick } from './kick.js'
import { objectProfiles } from './objects.js'
import { cant, neutralPose, presence, tips } from './shot.js'
import { propInk } from './engraving.js'

const { sin, cos, PI } = Math
const half = PI / 2, tau = PI * 2
const V = THREE.Vector3

function surfaceMaterial(drop,gold=false) {
  const mat = new THREE.MeshBasicNodeMaterial({ toneMapped: false, fog: !drop })
  const ink=propInk(drop ? .84 : 1)
  mat.colorNode=gold ? gildedInk(ink) : ink
  mat.userData.gilded=gold
  return mat
}
const material = surfaceMaterial(false)
const dropMaterial = surfaceMaterial(true)
const foilMaterial=surfaceMaterial(false,true), foilDrop=surfaceMaterial(true,true)
const cache = new Map()
const values = {
  steel:-12, alloy:-13, bronze:-16, umber:-20, walnut:-24, iris:-30, brass: -10, nickel: -6, pearl: -3, mint: -1, ink: .16, carbon: .43, graphite: .87, glass: 1.46,
  polish: 2.7, hide: .86, suede: .39, twill: .58, seam: 1.15,
}
const corners = [[1,.69],[.96,.79],[.8,.96],[.68,1],[-.68,1],[-.8,.96],[-.96,.79],[-1,.69],
  [-1,-.75],[-.96,-.84],[-.85,-.97],[-.75,-1],[.75,-1],[.85,-.97],[.96,-.84],[1,-.75]]

// Each ring shares a shading normal across the curved faces. Caps and
// abrupt changes in profile keep a defined edge, with a thin reflected line.
class Shape {
  constructor() {
    this.positions = []
    this.facets = []
    this.textiles = []
    this.uv = []
    this.cuts = []
    this.frame = new THREE.Matrix4()
    // Leans each lofted vertex's shading normal outward from the centre of
    // its section. Flat flanks then roll like a slightly crowned surface
    // and carry the reflected highlight, while the silhouette is unchanged.
    this.bend = 0
  }
  at(x, y, z, rx, ry, rz, build) {
    const saved = this.frame
    const local = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'))
    this.frame = saved.clone().multiply(local.setPosition(x, y, z))
    build(this)
    this.frame = saved
  }
  face(a,b,c,paint,d) {
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    const textile = paint==='twill' ? 2 : (paint==='hide' || paint==='suede' || paint==='seam') ? 1 : 0
    const side = Math.abs(normal.x) > Math.abs(normal.y)
    const cap = Math.abs(normal.z) > .73
    for (const p of d ? [a,b,c,c,d,a] : [a,b,c]) {
      this.facets.push(paint ? values[paint] * (values[paint]<0 ? 1 : .95+.075*sin(p.x*.049+p.y*.05+p.z*.024)) : 0)
      this.textiles.push(textile)
      this.positions.push(p.x,p.y,p.z)
      this.uv.push((cap ? p.x : p.z)/78, (side || cap ? p.y : p.x)/65)
      if (!p.normals) p.normals = []
      p.normals.push(normal)
      this.cuts.push({point:p,normal,textile,radial:p.radial})
    }
  }
  // Cross sections ordered along local +Z.
  // [z, radiusX, radiusY, centerX, centerY]
  shell(paint, rings, outline = 0) {
    this.loft(paint,corners.length,rings,outline,0,corners)
  }
  loft(paint, sides, rings, outline = 0, angle = PI / sides, crossSection = null) {
    const vertex = (x, y, z) => new V(x, y, z).applyMatrix4(this.frame)
    const make = extra => {
      let previous
      for (let j = 0; j < rings.length; j++) {
        const [z, w, h = w, x = 0, y = 0] = rings[j]
        const depth = z + extra * (j === 0 ? -1 : j === rings.length - 1 ? 1 : 0)
        const next = []
        const center = vertex(x, y, depth)
        for (let i = 0; i < sides; i++) {
          if (crossSection) {
            const [u,v] = crossSection[i]
            next.push(vertex(x+u*(w+extra),y+v*(h+extra),depth))
          } else {
            const a = i * tau / sides + angle
            next.push(vertex(x + (w + extra) * cos(a), y + (h + extra) * sin(a), depth))
          }
          if (this.bend && !extra) {
            const p = next[i], out = p.clone().sub(center)
            if (out.lengthSq() > 1e-9) p.radial = out.normalize().multiplyScalar(this.bend)
          }
        }
        for (let i = 0; i < sides; i++) {
          const k = (i + 1) % sides
          const u = extra ? k : i, v = extra ? i : k
          const col = extra ? null : paint
          if (previous) this.face(previous[u], previous[v], next[v], col, next[u])
          if (!j) this.face(center, next[v], next[u], col)
          if (j === rings.length - 1) this.face(center, next[u], next[v], col)
        }
        previous = next
      }
    }
    make(0)
    if (outline) make(outline * 1.32)
  }
  // A hollow tube along +Z, open at z0. The bore is lined in ink and stops
  // at a dark plug at z1, unless the tube is open at both ends like a hood.
  tube(paint, sides, z0, z1, outer, inner, x = 0, y = 0, through = false) {
    const vertex = (u, v, z) => new V(x + u, y + v, z).applyMatrix4(this.frame)
    const ring = (r, z) => Array.from({ length: sides }, (_, i) => {
      const a = i * tau / sides + PI / sides
      return vertex(r * cos(a), r * sin(a), z)
    })
    const rim = ring(outer, z0), back = ring(outer, z1)
    const lip = ring(inner, z0), deep = ring(inner, z1)
    const plug = vertex(0, 0, z1)
    for (let i = 0; i < sides; i++) {
      const k = (i + 1) % sides
      this.face(rim[i], rim[k], back[k], paint, back[i])
      this.face(rim[k], rim[i], lip[i], paint, lip[k])
      this.face(lip[k], lip[i], deep[i], 'ink', deep[k])
      this.face(back[i], back[k], deep[k], paint, deep[i])
      if (!through) {
        this.face(plug, deep[k], deep[i], 'ink')
        this.face(plug, deep[i], deep[k], paint)
      }
    }
  }
  mesh() {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geo.scale(.001, .001, .001)
    geo.setAttribute('facet', new THREE.Float32BufferAttribute(this.facets, 1))
    geo.setAttribute('textile', new THREE.Float32BufferAttribute(this.textiles, 1))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    const normals = [], mean = new V()
    for(const {point,normal,textile,radial} of this.cuts){
      mean.set(0,0,0)
      for(const n of point.normals) if (n.dot(normal) > .55) mean.add(n)
      mean.normalize().lerp(normal,textile ? .055 : .44).normalize()
      if (radial) mean.add(radial).normalize()
      normals.push(mean.x,mean.y,mean.z)
    }
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals,3))
    geo.computeBoundingSphere()
    return geo
  }
}
function part(id, build) {
  if (!cache.has(id)) {
    const shape = new Shape()
    build(shape)
    cache.set(id, shape.mesh())
  }
  return new THREE.Mesh(cache.get(id), material)
}

// Graphic brass accent with a shadowed end cap and a thin rim highlight.
export function makeBrass() {
  return part('brass',m=>{
    m.loft('brass',14,[[-19,7],[-17,9],[14,9],[18,8]],.6)
    m.loft('ink',14,[[17,6],[18.3,6]])
    m.loft('pearl',14,[[-16,9.1],[-14,9.1]])
    m.loft('carbon',14,[[-19.4,4],[-18.9,5]])
  })
}

function blade(m,gold) {
  m.loft('carbon',16,[[-111,18,26],[-47,21,26],[65,18,23],[94,23,30],[105,20,27]],1)
  m.loft('graphite',16,[[-123,20,65,0,-8],[-110,25,72,0,-7],[-96,20,62,0,-5]],1)
  m.loft(gold?'graphite':'carbon',4,[[-780,1,1,0,34],[-695,6,25,0,10],[-635,8,34,0,3],
    ...(gold ? [] : [[-208,11,37]]),[-111,14,36]],.8,0)
  m.loft('nickel',4,[[-784,1,1,0,35],[-691,4,9,0,31],[-594,6,11,0,28],
    [-210,9,14,0,29],[-119,7,10,0,26]],0,0)
}
function bat(m) {
  m.loft('graphite',16,[[-765,27],[-752,39],[-725,44],[-545,42],[-387,36],
    [-245,24],[-125,18],[73,19],[95,32],[111,28]],1.1)
  // Double pinstripe on the club echoes the two bars on the soda can.
  m.loft('pearl',16,[[-613,43.3],[-591,43]])
  m.loft('pearl',16,[[-579,43],[-573,43]])
}
function bottle(m) {
  m.loft('glass',16,[[-246,15],[-159,16],[-139,21],[-104,38],
    [-74,41],[53,41],[68,37],[74,32]],.9)
  m.loft('carbon',16,[[-252,17],[-248,20],[-232,20],[-223,15]],.7)
  m.loft('nickel',16,[[-228,19],[-224,19]])
  m.loft('pearl',16,[[-82,41],[-69,41.6],[-56,41.6]])
  m.loft('pearl',16,[[-50,41.6],[-46,41.6]])
}
function ring(m) {
  const count = 16
  function point(i,r,z) {
    return new V(r*cos(tau*i/count),r*sin(tau*i/count),z)
  }
  for (let i=0; i<count; i++) {
    m.face(point(i,49,-7),point(i,49,7),point(i+1,49,7),'ink',point(i+1,49,-7))
    m.face(point(i,123,-4),point(i+1,123,-4),point(i+1,123,4),'ink',point(i,123,4))
    for (const side of [-1,1]) {
      const a = side>0 ? i : i+1, b = side>0 ? i+1 : i
      const strip = (paint,r,h,s,k) =>
        m.face(point(a,r,h*side),point(a,s,k*side),point(b,s,k*side),paint,point(b,r,h*side))
      strip('graphite',49,7,61,12)
      strip('carbon',61,12,89,10.7)
      strip(i%4 ? 'pearl' : 'ink',89,10.7,95,10.4)
      strip('carbon',95,10.4,104,10)
      strip('graphite',104,10,123,4)
      m.face(point(a,123,4*side),point(i+.84,144,0),point(b,123,4*side),'carbon')
    }
  }
}
const isRanged = kind => kind === 'pulse' || kind === 'scatter' || kind === 'stream' || kind === 'lance'

export function makeRelic(kind, isDrop = false, animated = false, gold=false) {
  const root = new THREE.Group()
  root.name = kind
  root.userData.gold=!!gold
  if ((!tips[kind] && !objectProfiles[kind]) || kind === 'fists') return root
  if ((animated || gold) && isRanged(kind)) {
    const keys = ['body','jacket','inset'].map(id=>kind+'-'+id+(gold ? '-foil' : ''))
    if (!cache.has(keys[0])) {
      const layers = keys.map(()=>new Shape())
      frame(layers[0],kind,layers[1],layers[2])
      if(gold) ornament(kind,...layers)
      const meshes=layers.map(layer=>layer.mesh())
      if(gold) bakeFoilAO(meshes)
      meshes.forEach((mesh,i)=>cache.set(keys[i],mesh))
    }
    for (const key of keys) {
      const panel = new THREE.Mesh(cache.get(key),gold ? (isDrop ? foilDrop : foilMaterial) : material)
      panel.name = key
      root.add(panel)
    }
    return root
  }
  const model = part(gold ? kind+'-foil' : kind, m => {
    if (objectProfiles[kind]) objectProfiles[kind].build(m)
    else if (isRanged(kind)) frame(m,kind)
    else if (kind === 'shard') bottle(m)
    else if (kind === 'disc') ring(m)
    else if (kind === 'saber') blade(m,gold)
    else bat(m)
    if(gold) ornament(kind,m)
  })
  if(gold) {
    if(!model.geometry.hasAttribute('cavity')) bakeFoilAO([model.geometry])
    model.material=isDrop ? foilDrop : foilMaterial
  }
  else if (isDrop) model.material = dropMaterial
  root.add(model)
  return root
}

// Adult gloved proportions. The middle knuckle is slightly forward and
// the little finger tucks in toward the palm as the fingers close.
const fingerY = [33,10,-13,-34]
function glove(m) {
  // Keep the palm continuous into the wrist, with just one projecting thumb.
  m.loft('hide',14,[[-39,13,38,19,-3],[-26,21,46,23],[-10,23,49,22],
    [8,27,46,15,-1],[21,31,45,11,-2],[34,32,43,8,-3],[48,31,41,6,-5],[61,29,36,5,-6],[69,25,33,5,-6]],.75)
  for (let i=0;i<4;i++) {
    const y = fingerY[i], x = [34,36,35,31][i], z=[-1,-4,0,5][i]
    m.loft('hide',11,[[-39+z,6,7,x-3,y],[-28+z,11,10,x,y],
      [-20+z,12,11,x,y],[-8,9,10,x+1,y],[13,4,5,x,y*.9]],.42)
    m.loft('suede',8,[[-15,2,3,x+8,y],[2,3,6,x+5,y*.94],[29,2,2,x+1,y*.75]])
  }
}
// The folded leather at the base of the thumb fans out as the palm
// turns up. Taper into the web rather than exposing a hole behind it.
function thenar(m) {
  m.loft('hide',14,[[-39,14,13,2,9],[-32,21,19,-8,9],[-21,29,18,-12,9],
    [-8,28,19,-15,7],[5,23,19,-14,6],[16,18,18,-10,5],
    [28,10,15,-6,1],[34,6,9,-3,0]],.45)
  m.loft('suede',9,[[-23,2,3,-4,20],[-15,5,4,-12,21],
    [-2,11,4,-21,21],[12,7,2,-18,20],[22,3,2,-10,16]])
}
function thumb(m,segment) {
  // Three overlapping cuts cover the saddle, first knuckle and terminal
  // pad. Round both ends at each pivot so flexing the thumb exposes a
  // continuous seam across the glove.
  if (segment===0) {
    m.loft('hide',16,[[-34,5,6,-12,5],[-31,11,11,-12,5],[-25,14,14,-12,5],
      [-17,15,16,-11,3],[-7,17,17,-7,1],[3,15,16,-3,-2],[13,9,11,2,-4]],.44)
    m.loft('suede',12,[[-27,2,4,-23,7],[-19,5,9,-22,5],[-8,5,9,-19,2],[3,2,4,-14,-1]])
  } else if (segment===1) {
    m.loft('hide',14,[[-31,5,6,0,4],[-28,10,10,0,4],[-24,12,12,0,4],
      [-18,12,12,-1,4],[-8,13,13,-1,2],[1,13,13,0,0],[9,8,8,0,-1]],.42)
    m.loft('seam',14,[[-21,11,11,-1,4],[-19,12.6,12.5,-1,4],[-18,12,12,-1,4]])
  } else {
    m.loft('hide',14,[[-25,3,4,2,2],[-23,7,8,2,2],[-18,10,11,1,2],
      [-9,11,12,0,1],[-2,11,11,0,0],[6,8,8,0,0]],.38)
    m.loft('suede',12,[[-22,3,4,-3,3],[-17,5,8,-5,3],[-10,6,9,-6,2],[-4,3,6,-7,1]])
  }
}
function digit(m, segment, i) {
    const y=0, x=i===3?-2:0, w=[11,11.3,10.7,9.5][i]
    if (segment===0) {
      m.loft('hide',12,[[-38,w*.72,w*.72,x,y],[-32,w,w*.94,x,y],[-22,w*1.08,w,x,y],
        [-10,w*1.12,w,x,y],[-2,w*1.14,w,x,y],[10,w,w*.83,x,y]],.55)
      m.loft('suede',10,[[-29,w*.9,w*.95,x,y],[-25,w*1.13,w*1.02,x,y],[-14,w*1.14,w*1.02,x,y],[-10,w*.98,w,x,y]])
    } else if (segment===1) {
      m.loft('hide',12,[[-30,w*.8,w*.69,x,y],[-25,w,w*.87,x,y],[-18,w*1.05,w*.94,x,y],
        [-9,w*1.07,w*.94,x,y],[-2,w*1.1,w*.98,x,y],[7,w*.87,w*.8,x,y]],.46)
      m.loft('suede',10,[[-23,w*.94,w*.9,x,y],[-21,w*1.09,w*.96,x,y],[-19,w,w*.89,x,y]])
    } else {
      const z = [-22,-26,-23,-15][i]
      m.loft('hide',12,[[z,4,5,x,y],[z+3,w*.78,w*.75,x,y],[z+7,w*.96,w*.92,x,y],[-3,w,w*.89,x,y],[5,w*.84,w*.78,x,y]],.4)
      m.loft('suede',10,[[z+1,3,5,x-4,y],[z+6,5,w*.84,x-6,y],[-3,4,w*.76,x-7,y],[1,2,3,x-6,y]])
    }
}
function sleeve(m,side) {
  // A ribbed cuff overlaps the wrist. Folds roll across the forearm on
  // different axes so the silhouette changes through each hand-off.
  m.loft('suede',16,[[-21,26,32],[-10,29,35],[12,31,36],[36,32,37],[49,33,38]],.65)
  m.loft('hide',16,[[-2,30,36],[2,32,38],[19,33,39],[24,31,37]],.55)
  for(const z of [4,17]) m.loft('seam',16,[[z-1,32,38],[z,33,39],[z+1,32,38]])
  // A rolled seam joins the leather to the charcoal sleeve.
  m.loft('suede',24,[[20,31,36],[22,34,39],[35,36,40],[47,36,40]],.45)
  m.loft('ink',24,[[33,36,40],[35,38,43],[39,39,44],[52,38,43]],.4)
  m.loft('twill',24,[[37,39,44],[39,40,45],[45,40,44],[60,39,43],[90,42,43,1,-1],
    [127,46,47,1,-2],[160,51,50,2,-3],[216,55,54],[278,62,59],
    [314,59,61,4*side],[366,67,67],[387,66,64]],.9)
  for(const [z,r,angle,cant] of [[62,41,-.12,.11],[105,46,.32,.11],
    [143,50,-.28,-.19],[218,56,.26,.28],[249,61,-.29,-.14],[306,63,.37,.19]]){
    m.at(0,0,z,angle,cant*side,0,()=>{
      m.loft('twill',15,[[-15,r-7,r-5],[-8,r-1,r+1],[-4,r+3,r+4,1,-1],
        [1,r+3,r+4,1,-1],[9,r-1,r+1],[18,r-5,r-4]],.36)
    })
  }
}
// Independent metacarpal spread and three phalanges per finger. The
// silhouette stays asymmetrical even when the two palms overlap.
const fan = [.155,.047,-.056,-.207]
const closed = [
  [1.00,1.22,1.08], [1.19,1.22,1.10], [1.25,1.14,1.17], [1.30,1.09,1.21],
]
// The second hand can clasp the other glove or cradle a broad object.
// Keep the pose in the item's space, including the thumb and cuff contact.
function hold(offset, angles, spread, fingers, thumb, cuff) {
  return { offset, rotation:new THREE.Quaternion().setFromEuler(new THREE.Euler(...angles,'ZXY')),
    spread, fingers, thumb, cuff }
}
const holds = {
  pulse:hold([-.021,-.017,-.012],[.31,-.13,-.22],.12,
    [.14,.045,-.04,-.08],[-.5,-.58,-.14],[-.009,-.013,.055]),
  stream:hold([-.023,.027,-.204],[-1.36,-.17,1.78],.21,
    [.025,-.04,-.06,-.04],[.12,.39,.32],[.005,-.006,.06]),
  scatter:hold([-.022,.020,-.28],[-1.35,-.17,1.76],.22,
    [.075,.01,-.04,-.06],[.39,.65,.29],[.005,-.006,.06]),
  lance:hold([-.025,.013,-.306],[-1.31,-.19,1.78],.16,
    [.095,.03,-.04,-.06],[.18,.32,.34],[.005,-.006,.06]),
}
// In a cupped hand each joint follows a separate arc. The distal
// pads turn across the palm later than the first row of knuckles.
const cradle={
  stream:[[.16,.86,.76],[.21,.85,.86],[.26,.89,.88],[.30,.85,.85]],
  scatter:[[.13,.65,.71],[.15,.63,.82],[.2,.66,.91],[.22,.73,.79]],
  lance:[[.12,.82,.66],[.2,.89,.86],[.23,.91,.9],[.26,.9,.8]],
}
function hand(root, side) {
  const pivot = new THREE.Group(), body = part('glove', glove)
  pivot.add(body)
  body.scale.x = side
  const thumbBones=['metacarpal','proximal','distal'].map((name,i)=>{
    const bone=part('thumb'+i,m=>thumb(m,i))
    bone.name=(side===1 ? 'right' : 'left')+' thumb '+name
    return bone
  })
  const [saddle,knuckle,pad]=thumbBones
  body.add(saddle)
  saddle.add(knuckle)
  knuckle.add(pad)
  saddle.position.set(-.017,.020,.027)
  knuckle.position.set(-.012,.005,-.025)
  pad.position.set(0,.004,-.024)
  const digits = fingerY.map((y,i)=>{
    const chain = [0,1,2].map(j=>part('digit'+i+j, m=>digit(m,j,i)))
    body.add(chain[0])
    chain[0].position.set(i===3?.022:.026,y*.001,[-.028,-.032,-.028,-.021][i])
    chain[0].add(chain[1])
    chain[1].position.z = i===3 ? -.029 : -.034
    chain[1].add(chain[2])
    chain[2].position.z = i===3 ? -.021 : -.025
    return chain
  })
  const web=side<0 ? part('thenar',thenar) : null
  if(web) {
    web.name='left thumb web'
    web.position.set(-.009,.012,.01)
    web.scale.setScalar(0)
    web.visible=false
    body.add(web)
  }
  function contour(weight) {
    saddle.position.set(-.017+.004*weight,.020-.003*weight,.027-.011*weight)
    web.visible=weight>.001
    web.scale.setScalar(weight)
  }
  const arm = part('sleeve' + side, m => sleeve(m, side))
  pivot.name = side===1 ? 'right palm' : 'left palm'
  arm.name = side===1 ? 'right sleeve' : 'left sleeve'
  root.add(pivot, arm)
  const elbow = new V(.396*side, -.492, -.023)
  const wrist = new V(.005*side, -.006, .06)
  const direction = new V(), axis = new V(0, 0, 1)
  const joints=[body,...thumbBones,...digits.flat()]
  return {
    pivot,
    snapshot() {
      return {joints:joints.map(j=>j.quaternion.clone()), offset:body.position.clone(), position:arm.position.clone(),
        rotation:arm.quaternion.clone(), scale:arm.scale.clone(), web:web?.scale.x}
    },
    blend(previous,weight) {
      joints.forEach((j,i)=>j.quaternion.slerp(previous.joints[i],weight))
      body.position.lerp(previous.offset,weight)
      arm.position.lerp(previous.position,weight)
      arm.quaternion.slerp(previous.rotation,weight)
      arm.scale.lerp(previous.scale,weight)
      if(web) contour(THREE.MathUtils.lerp(web.scale.x,previous.web,weight))
    },
    update(spread, twist = 0, brace = 0, hold, kind, extension = 0) {
      const arcs=hold && cradle[kind]
      if(web) contour(arcs ? ease(brace) : 0)
      body.rotation.y = twist
      // Lift the near glove within its animation pivot without moving
      // the prop. Carry the same displacement through the cuff and sleeve.
      const close=kind==='pulse' && side===1 ? 1-ease(spread/.68) : 0
      body.position.set(-.005*close,.017*close,.002*close)
      for (let i=0;i<4;i++) {
        const [proximal, middle, distal]=digits[i]
        const reach = THREE.MathUtils.clamp(spread * (1.12-i*.072)
          + (hold ? hold.fingers[i]*brace : 0),0,1)
        const [a,b,c]=closed[i]
        proximal.rotation.set(fan[i]*reach, a+(.075-a)*reach, -.035*i, 'YXZ')
        middle.rotation.y=b+(.095-b)*reach
        distal.rotation.y=c+(.11-c)*reach
        if (arcs) {
          const [a,b,c]=arcs[i]
          proximal.rotation.y+=brace*(a-proximal.rotation.y)
          middle.rotation.y+=brace*(b-middle.rotation.y)
          distal.rotation.y+=brace*(c-distal.rotation.y)
        }
        if (!i && close) {
          // The curled index tip previously appeared beside the thumb
          // as a second lit oval from the game camera.
          proximal.rotation.y+=.27*close
          proximal.rotation.z+=.24*close
          middle.rotation.y+=.32*close
          distal.rotation.y+=.13*close
        }
      }
      // Opposition starts in the web of the palm. The two smaller joints
      // unfold on offset curves, keeping a soft hook at the tip until the
      // last part of a release. All three joints participate in handoffs.
      const unfold=ease(spread/.9)
      const flex=ease((spread-.06)/.72)
      const uncurl=ease((spread-.13)/.72)
      const fist=kind==='fists' || side<0
      const broad=kind==='brick' || kind==='book' || kind==='disc'
      const fold=fist ? .54 : broad ? .16 : .29
      saddle.rotation.set(
        THREE.MathUtils.lerp(fist ? -.37 : kind==='pulse' ? 0 : -.13,.39,unfold),
        THREE.MathUtils.lerp(fist ? .07 : .13,.8,unfold),
        -.13+.52*unfold,'YXZ')
      knuckle.rotation.set(-fold*(1-flex),-.08-.15*(1-flex),.06*flex,'YXZ')
      pad.rotation.set(-.06-.16*(1-uncurl),-.08-fold*(1-uncurl),-.1*(1-uncurl),'YXZ')
      arm.position.copy(wrist)
      if (hold) {
        const {thumb,cuff}=hold
        const tucked=hold===holds.pulse
        const blend=ease(brace)
        const [x,y,z]=thumb
        saddle.rotation.x+=(x-saddle.rotation.x)*blend
        saddle.rotation.y+=(y-saddle.rotation.y)*blend
        saddle.rotation.z+=(z-saddle.rotation.z)*blend
        knuckle.rotation.x+=((tucked ? -.06 : .17)-knuckle.rotation.x)*blend
        knuckle.rotation.y+=((tucked ? -.14 : .31)-knuckle.rotation.y)*blend
        pad.rotation.y+=((tucked ? .28 : -.23)-pad.rotation.y)*blend
        arm.position.lerp(direction.fromArray(cuff),brace)
      }
      arm.position.applyQuaternion(body.quaternion).add(body.position).multiply(pivot.scale)
        .applyQuaternion(pivot.quaternion).add(pivot.position)
      elbow.x = .396*side + (hold===holds.pulse ? .056 : -.023)*brace + pivot.position.x*.14
      elbow.y = -.48 + brace*.083 + (pivot.position.y+.18)*.24
      elbow.z = -.023 + brace*.036
      // Keep the second forearm low, tucked under the nearer glove.
      // Release this overlap continuously for the hand-off and counter-swing.
      if (hold===holds.pulse) {
        elbow.lerp(direction.set(-.086,-.57,.009),brace)
      }
      // Carry the forearm along the heel of the palm. Keep the elbow
      // below the crop without stretching the leather at the wrist.
      if (arcs) {
        const target=direction.set(0,0,.49).applyQuaternion(pivot.quaternion).add(arm.position)
        target.z=Math.max(-.31,target.z)
        target.y=Math.min(-.49,target.y)
        elbow.lerp(target,brace)
      }
      // Follow the wrist forward at extension. Keeping the elbow in
      // its idle position would stretch the cuff to double its length.
      if (extension) elbow.lerp(direction.set(.31*side,-.335,-.245),extension)
      direction.subVectors(elbow, arm.position)
      arm.scale.x = arm.scale.y = pivot.scale.x
      arm.scale.z = Math.max(.88, direction.length()/.378)
      if (arcs) arm.scale.z=THREE.MathUtils.lerp(arm.scale.z,1.14,brace)
      arm.quaternion.setFromUnitVectors(axis, direction.normalize())
      arm.rotateZ(.38*side + pivot.rotation.z*.39)
    },
  }
}

function ease(x) {
  x = THREE.MathUtils.clamp(x, 0, 1)
  return x*x*(3 - 2*x)
}
function beat(t, peak, end) {
  return ease(t/peak) * (1 - ease((t - peak)/(end - peak)))
}
function place(node, w, x, y, z, rx, ry, rz) {
  const pos = node.position, rot = node.rotation
  pos.x += w*(x-pos.x)
  pos.y += w*(y-pos.y)
  pos.z += w*(z-pos.z)
  rot.set(rot.x + w*(rx-rot.x), rot.y + w*(ry-rot.y), rot.z + w*(rz-rot.z), 'YXZ')
}

export function createHands() {
  const root = new THREE.Group()
  const right = hand(root, 1), left = hand(root, -1)
  const r = right.pivot, l = left.pivot
  const mount = new THREE.Group(), tip = new THREE.Object3D()
  mount.add(tip)
  r.add(mount)
  const leg = createKick()
  root.add(leg.root)
  const actions = { kick: 10, fire: 10, dry: 10, punch: 10, swing: 10, dash: 10, throw: 10, catch: 10, parry: 10 }
  const models = new Map()
  let kind, relic, raised = 1, step = 0, punchSide = -1, kickSide = -1
  const turnX = new Follow(27), turnY = new Follow(25), lean = new Follow(19)
  const gait = new Follow(21), height = new Follow(23)
  let focus = 1/5
  let transition
  function equip(next, action, incoming, gold=false) {
    transition = action ? {
      action, incoming,
      gloves:[right.snapshot(), left.snapshot()],
      wrists:[r,l].map(h=>({position:h.position.clone(),rotation:h.quaternion.clone(),scale:h.scale.clone()})),
    } : null
    kind = tips[next] || objectProfiles[next] ? next : 'fists'
    if (relic) mount.remove(relic)
    const key=gold ? kind+'-gold' : kind
    if (!models.has(key)) models.set(key, makeRelic(kind,false,true,gold))
    relic = models.get(key)
    relic.position.set(0,0,0)
    relic.quaternion.identity()
    relic.scale.setScalar(1)
    mount.add(relic)
    for (const id in actions) if (!action || id!=='kick') actions[id] = 10
    raised = 0
    tip.position.set(...(tips[kind] ?? [0,0,-.08]))
    if (!transition) {
      for (const spring of [turnX,turnY,lean,gait,height]) spring.reset()
      focus = 1/5
      step = 0
      punchSide = kickSide = -1
      update(0, {})
    }
  }
  function play(action) {
    if (!(action in actions)) return
    actions[action] = 0
    if (action === 'punch') punchSide = kind === 'fists' ? -punchSide : -1
    if (action === 'fire') {
      kickSide *= -1
      raised = 1
    }
    if (action === 'throw' || action === 'catch') raised = 1
  }
  function update(dt, pose) {
    const { time = 0, speed = 0, side = 0, swayX = 0, swayY = 0, air = 0, slide = 0 } = pose
    for (const key in actions) actions[key] += dt
    if (pose.launch) actions.fire = 0
    const smooth = 1 - Math.exp(-dt*14)
    const yaw = turnX.step(swayX,dt), pitch = turnY.step(swayY,dt)
    const run = gait.step(speed,dt), strafe = lean.step(side,dt)
    const bounce = height.step(air,dt)
    step += dt * (7.5 + speed*4.5)
    raised += dt
    // Blend inverse depth, so a focus change from a distant skyline to a
    // nearby figure doesn't jump visibly in one frame.
    focus += (1/Math.max(2.4,pose.depth ?? 5) - focus)*smooth
    const a = actions
    const lift = 1 - ease(raised/.29)
    const land = beat(raised, .27, .46)
    // Preserve the outgoing silhouette on an interruption. Let the
    // existing motion unwind into the new one over the next few frames.
    const tail = 1-ease(a.fire/.084)
    const dashWeight = a.fire<a.dash ? tail : 1
    const catchWeight = a.fire<a.catch ? tail : 1
    const sprint = beat(a.dash,.092,.346)*dashWeight
    const bank = beat(a.dash,.138,.395)*dashWeight
    const recover = beat(a.dash-.244,.112,.215)*dashWeight
    const guard = beat(a.parry, .076, .405)
    const grab = 1-ease((a.throw-.036)/.31)
    const kick = beat(a.kick,kickContact-.022,kickDuration*.91)
    leg.update(a.kick,root.parent?.aspect)
    const reach = (1 - ease((a.catch-.065)/.174))*catchWeight
    const gather = beat(a.catch-.084,.094,.245)*catchWeight
    // The initial compression, upward arc, and settling roll peak on
    // different frames. Shorten the whole arc for uninterrupted repeats.
    const fast = kind === 'stream'
    const cycle = fast ? .096 : kind==='pulse' ? .274 : .367
    const strength = { pulse: 1, stream: .46, scatter: 1.82, lance: 1.46 }[kind] || .4
    const t = a.fire/cycle
    const compress = strength * beat(t,.105,.63)
    const rebound = beat(t-.58,.205,.42)
    const recoil = strength * (beat(t,.196,.776) - .092*rebound) + .13*beat(a.dry,.025,.14)
    const roll = strength * (beat(t,.29,.81) - .14*beat(t-.67,.177,.33))
    const profile = objectProfiles[kind]
    const melee = kind === 'saber' || kind === 'maul', throwing = profile || kind === 'shard' || kind === 'disc'
    const sway = isRanged(kind) ? .48 : 1
    const drift = sin(time*2.7)*.0025, bob = run*sin(step)*.009*sway, stride = run*cos(step*.5)*.012*sway
    let open = 0, support = .05, brace = 0

    // A long gun and both gloves draw larger, grown about the muzzle.
    const size = presence[kind] ?? 1
    r.scale.setScalar(size)
    l.scale.setScalar(size)
    // The mount converts a palm-space grip to the item's long axis.
    mount.position.set(0, 0, 0)
    mount.rotation.set(0, 0, 0)
    place(l, 1, -.236, -.355, -.386, .24, -.38, .18)
    if (kind === 'fists') {
      place(r, 1, .231, -.152, -.379, .29, 1.61, -.35)
      place(l, 1, -.211, -.143, -.441, .26, -1.49, .39)
      l.position.z -= stride
      l.position.y += stride*.45
      r.position.z += stride
      r.position.y -= stride*.45
    } else if (melee) {
      mount.rotation.x = half
      mount.rotation.z = kind === 'maul' ? 1.85 : -.42
      if(kind==='saber') {
        // Lead with the wrist. Pass through the reticle at contact,
        // carry the hand down and across, then lift on a separate arc.
        const t=a.swing
        const draw=beat(t,.052,.133)
        const reach=beat(t,bladeContact,.277)
        const cut=ease((t-bladeCutStart)/.151)
        const low=cut*(1-ease((t-bladeLift)/.365))
        const wrist=cut*(1-ease((t-.347)/(bladeDuration-.347)))
        const rollBack=beat(t-.245,.194,bladeDuration-.245)
        place(r,1,.328+.035*draw-.405*low, -.213+.068*draw+.073*reach-.037*low-.058*rollBack,
          -.425-.133*reach-.065*low+.053*rollBack,
          -.392-.079*draw-1.448*wrist, -.08+.12*low-.29*rollBack,
          -.235-.14*draw+.99*wrist-.41*rollBack)
        const balance=beat(t,.149,.495)
        place(l,balance,-.382,-.076,-.449,.34,-.77,.18)
        support+=balance*.33
      } else {
        const swing=a.swing/1.35
        const extend=beat(swing,.145,.31)
        place(r,1,.26,-.196,-.397,-.85,.19,-.39)
        place(r,beat(swing,.065,.128),.352,-.136,-.398,-.35,-.14,-.85)
        place(r,beat(swing,.196,.51),-.135,-.202,-.422,-1.41,.24,1.43)
        r.position.y+=extend*.18
        r.position.z-=extend*.22
        r.rotation.x-=extend*.29
        r.rotation.y+=extend*.36
        place(l,extend,-.357,-.16,-.51,.03,-.48,.23)
        support+=extend*.8
      }
      place(r, guard, .217, -.113, -.47, -.31, -.25, 1.14)
      place(l, guard, -.165, -.15, -.50, .09, -.04, -.31)
      support += guard*.65
    } else if (throwing) {
      if (profile) {
        place(r,1,.235,-.161,-.406,-.26,.32,-.12)
        mount.position.fromArray(profile.position)
        mount.rotation.set(...profile.rotation)
        open = profile.open
      } else if (kind === 'disc') {
        place(r,1,.246,-.196,-.464,.04,.37,-.54)
        mount.position.set(-.059,.073,-.031)
        mount.rotation.set(-.55, -.83, -.26)
        open = .19
      } else {
        place(r,1,.246,-.183,-.421,-.37,.25,-.06)
        mount.rotation.x = half
        mount.position.set(-.011,.016,-.012)
        open = .26
      }
    } else {
      // Short asymmetric strokes read as two distinct highlights at speed.
      // Cosmetic layers stay local to the prop, separate from the palm.
      // The shotgun racks its pump after the kick has peaked, the full
      // stroke of a real slide, so each shot reads as a separate action.
      const travel = kind==='pulse' ? .043 : kind==='stream' ? .022 : kind==='scatter' ? .066 : .017
      const panelTime = a.fire/(fast ? .094 : kind==='scatter' ? .3 : .154)
      const pass = beat(panelTime,.24,.78)
      const delay = beat(panelTime-.05,.32,.94)
      relic.children[1].position.z = travel * (pass-.045*beat(panelTime-.78,.09,.22))
      relic.children[2].position.z = travel * (.69*pass+.31*delay)
      const rest = neutralPose(kind,1/focus,root.parent?.aspect)
      // Move the palm back along the gun so the enlarged muzzle stays on
      // the life-size launch point.
      r.position.copy(rest.position)
        .addScaledVector(aim.fromArray(tips[kind]).applyQuaternion(rest.rotation),1-size)
      canted(r.position,rest.rotation,kind,size)
      r.rotation.setFromQuaternion(rest.rotation,'YXZ')
      const compact = kind === 'pulse'
      r.position.x += compact ? .044*roll + kickSide*.005*recoil : kickSide*.008*roll
      r.position.y += (compact ? .09 : .018)*recoil
      r.position.z += (compact ? .041 : .031)*compress - .004*rebound
      r.rotation.x += (compact ? .39 : .142)*recoil
      r.rotation.y -= kickSide*.012*roll
      r.rotation.z -= (compact ? .078+kickSide*.027 : kickSide*.043)*roll
    }

    // A small pullback reads before the quick extension. Unfold the
    // opposite arm a little earlier, then let the wrist unwind last.
    const age = a.punch
    const release = ease(age/.048)
    const load = release * (1-ease((age-.095)/.07))
    const free = release * (1-ease((age-.183)/.297))
    const punch = beat(age-.042,punchContact-.042,.34)
    const twistPunch = beat(age-.06,punchContact-.043,.336)
    const returnArc = beat(age-.196,.138,punchDuration-.196)
    const counter = beat(age,punchContact-.013,punchDuration-.072)
    const fist = punchSide === 1 ? r : l
    const backup = punchSide === 1 ? l : r
    place(fist,load,.26*punchSide,-.131,-.333,.23,1.56*punchSide,-.42*punchSide)
    place(fist,punch,.037*punchSide,-.021,-.635,.61,.38*punchSide,-.91*punchSide)
    place(backup,counter,-.256*punchSide,-.117,-.368,.24,
      (kind === 'fists' ? -1.21 : -.38)*punchSide, .18*punchSide)
    fist.rotation.z -= punchSide*(twistPunch*.24-.086*returnArc)
    fist.position.y += .023*(twistPunch-punch)-.041*returnArc
    fist.position.x += .035*punchSide*returnArc
    fist.position.z += .036*returnArc
    const activeTip = punchSide === -1 && kind === 'fists' ? l : mount
    if (tip.parent !== activeTip) activeTip.add(tip)
    if (!melee) {
      place(l, guard, -.064, -.027, -.534, .35, -.49, 1.13)
      support += guard*.9
    }
    // The palm travels beyond the release, then rolls inward and drops.
    const sweep = ease(a.throw/.102)
    place(r,grab,.10-.208*sweep,-.05-.138*sweep,-.648+.106*sweep,
      .08-.48*sweep,.42+.37*sweep,-.68-.78*sweep)
    place(l,grab,-.30,-.24,-.354,.18,-.22,.22)
    place(r, reach, .058, -.056, -.708, .31, .43, -.33)
    r.position.x += .038*gather
    r.position.y += .016*gather
    r.position.z += .053*gather
    r.rotation.z -= .37*gather
    r.rotation.x += .19*gather
    open = Math.max(open, reach*.72, grab*(.82+.18*sweep))
    // Stagger the two hands through the dash and roll back into the pose.
    place(r, sprint, .288, -.232, -.418, .01, .68, -.35)
    r.position.y += .019*recover - .036*bank
    r.rotation.z += .095*recover - .62*bank
    place(l, bank, -.213, -.213, -.589, .16, -.42, .86)
    support += .69*bank
    place(r,kick,.345,-.17,-.325,.65,.12,-.49)
    place(l,kick,-.28,-.069,-.435,.32,-.7,.92)
    support+=kick*.58
    // Windup pulls the elbow back. The wrist turns last, then the fingers
    // uncurl around the release. Keep the opposite hand in counterbalance.
    const phase=pose.windup ?? 0
    const liftBack=ease(phase/.56), drive=ease((phase-.46)/.54)
    const wrist=ease((phase-.64)/.36)
    if (phase>0) {
      place(r,liftBack,.338,.048,-.337,.72,-.31,-.53)
      r.position.y+=.052*Math.sin(drive*PI)
      r.position.lerp(castEnd,drive)
      r.rotation.x+=(.08-r.rotation.x)*wrist
      r.rotation.y+=(.42-r.rotation.y)*wrist
      r.rotation.z+=(-.68-r.rotation.z)*wrist
      place(l,liftBack,-.206,-.106,-.553,.45,-.46,.68)
      place(l,drive,-.30,-.24,-.354,.18,-.22,.22)
      support+=liftBack*.66
      open=Math.max(open,.78*ease((phase-.89)/.11))
    }
    for (const h of [l, r]) {
      if (phase===1) continue
      const sign = h === r ? 1 : -1
      h.position.x += drift + stride - (yaw*.031 + strafe*.019)*sway
      h.position.y += bob + drift*1.6 + (pitch*.027 - bounce*.046)*sway - lift*.23 + land*.017 - slide*.052
      h.position.z += lift*.07 + slide*.021
      h.rotation.y += yaw*.105*sway + lift*.43*sign - stride*1.1
      h.rotation.x += bob*.78 - lift*.73 - pitch*.066*sway + drift*1.5
      h.rotation.z -= strafe*.084 + yaw*.067 + sign*(slide*.48 + lift*.62 - .09*land)
    }
    // Compress the stance and lower both arms on phones, retaining a single
    // grip transform so the leading palm stays connected to the casing.
    const aspect = root.parent?.aspect
    if (aspect && aspect < 1.35 && !isRanged(kind)) {
      const factor = aspect / 1.35
      for (const h of [r, l]) {
        h.position.x *= factor
        h.position.z -= .155*(1 - factor)
        h.position.y -= .124*(1 - factor)
        h.rotation.y *= factor
      }
      if (melee) {
        r.rotation.z += .52*(1 - factor)
        if (kind === 'maul') mount.rotation.z -= .7*(1 - factor)
      }
    }
    // Sample the actual world-space launch before the wrist recoils. This
    // also accounts for camera movement between input and the first frame.
    root.scale.setScalar(1)
    if (pose.launch && kind===pose.launch.kind) {
      const {source,dir,scale=1}=pose.launch
      const inv=pose.camera.matrixWorldInverse
      atRelease.setFromUnitVectors(axis,aim.copy(dir).transformDirection(inv))
      handoff.copy(source).applyMatrix4(inv).divideScalar(scale)
        .sub(aim.fromArray(tips[kind]).multiplyScalar(size).applyQuaternion(atRelease))
      canted(handoff,atRelease,kind,size)
      // A dash or a flick may have put the previous event behind the
      // viewer. Ease out that old transform instead of taking the wrists
      // across the near plane. The world event stays at its original pose.
      const shift = aim.fromArray(tips[kind]).multiplyScalar(size).applyQuaternion(r.quaternion).add(r.position)
        .distanceTo(launchPoint.copy(source).applyMatrix4(inv).divideScalar(scale))
      const blend = 1-THREE.MathUtils.smoothstep(shift,.054,.138)
      root.scale.setScalar(1 + (scale-1)*blend)
      r.position.lerp(handoff,blend)
      r.quaternion.slerp(atRelease,blend)
    }
    const hold=holds[kind]
    if (hold) {
      const grip=leftTarget.fromArray(hold.offset).multiplyScalar(size).applyQuaternion(r.quaternion).add(r.position)
      brace = 1 - Math.max(guard, free, bank, liftBack, kick, reach)
      l.position.lerp(grip,brace)
      relative.multiplyQuaternions(r.quaternion,hold.rotation)
      l.quaternion.slerp(relative,brace)
      support = THREE.MathUtils.lerp(support,hold.spread,brace)
    }
    let remaining=0
    if (transition) {
      const {action,wrists,incoming}=transition
      const blendTime = action==='throw' ? .034 : .094
      remaining=pose.launch || phase===1 ? 0 : 1-ease(a[action]/blendTime)
      for (const [i,h] of [r,l].entries()) {
        h.position.lerp(wrists[i].position,remaining)
        h.quaternion.slerp(wrists[i].rotation,remaining)
        h.scale.lerp(wrists[i].scale,remaining)
      }
      // Travel from the last rendered pickup to the new palm. Interpolate
      // in camera space so a turning wrist doesn't whip the item in an arc.
      if (incoming) {
        mount.updateWorldMatrix(true,false)
        const target=new THREE.Matrix4().copy(mount.matrixWorld)
        target.decompose(relic.position,relic.quaternion,relic.scale)
        relic.position.lerp(incoming.position,remaining)
        relic.quaternion.slerp(incoming.rotation,remaining)
        relic.scale.lerp(incoming.scale,remaining)
        relic.applyMatrix4(target.invert())
      }
      if (!remaining) transition=null
    }
    const twist = profile?.twist ?? (melee || kind==='shard' ? 1.06 : 0)
    right.update(open,twist*(1-wrist),0,null,kind,fist===r ? punch : 0)
    left.update(Math.min(1, support), 0, brace, hold,kind,fist===l ? punch : 0)
    if (transition) {
      right.blend(transition.gloves[0],remaining)
      left.blend(transition.gloves[1],remaining)
    }
  }
  const relative = new THREE.Quaternion()
  const atRelease = new THREE.Quaternion(), handoff = new V(), launchPoint = new V()
  const castEnd = new V(.10,-.05,-.648)
  const leftTarget = new V(), axis = new V(0,0,-1), aim = new V()
  // Turn a drawn gun about its own bore. The muzzle and the line of fire stay.
  const spin = new THREE.Quaternion(), bore = new V(0,0,1), muzzle = new V(), turned = new V()
  function canted(position,rotation,kind,size) {
    const angle = cant[kind]
    if (!angle) return
    muzzle.fromArray(tips[kind]).multiplyScalar(size)
    position.add(turned.copy(muzzle).applyQuaternion(rotation))
    rotation.multiply(spin.setFromAxisAngle(bore,angle))
    position.sub(muzzle.applyQuaternion(rotation))
  }
  equip('fists')
  return { root, equip, play, update, tip, get item() { return relic } }
}
