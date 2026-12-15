import { frame } from './collection.js'
import * as THREE from 'three/webgpu'
import { Follow } from './motion.js'
import { createKick } from './kick.js'
import { objectProfiles } from './objects.js'
import { neutralPose, tips } from './shot.js'
import { attribute, normalView, positionViewDirection, vec3, texture, smoothstep, mix } from 'three/tsl'

const { sin, cos, PI } = Math
const half = PI / 2, tau = PI * 2
const V = THREE.Vector3

// A single tile contains pebbled leather, twill and fine satin streaks.
// Mipmaps let the weave fade away smoothly on the distant silhouettes.
function surfaceTile() {
  const n = 128, data = new Uint8Array(n*n*4)
  let seed = 1337
  const random = () => (seed = Math.imul(seed,16807) >>> 0) / 4294967296
  for (let i=0; i<n; i++) {
    const line = random()
    for (let j=0; j<n; j++) {
      const k = (n*i+j)*4
      const grit = random()
      const pebble = cos(i*PI/4+sin(j*PI/8))*cos(j*PI/4+sin(i*PI/16))
      data[k] = 45+grit*158+pebble*44
      data[k+1] = 101+52*cos((j-i)*PI/2)+41*cos((j+i)*PI/4)+grit*55
      data[k+2] = line*136 + grit*117
      data[k+3] = 255
    }
  }
  const tile = new THREE.DataTexture(data,n,n)
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping
  tile.magFilter = THREE.LinearFilter
  tile.minFilter = THREE.LinearMipmapLinearFilter
  tile.generateMipmaps = true
  tile.needsUpdate = true
  return tile
}
const grain = surfaceTile()
function surfaceMaterial(drop) {
  const mat = new THREE.MeshBasicNodeMaterial({ toneMapped: false, fog: !drop })
  const reflectance = attribute('facet','float')
  const textile = attribute('textile','float')
  const soft = textile.greaterThan(.5), woven = textile.greaterThan(1.5)
  const sample = texture(grain)
  const fleck = mix(sample.b,mix(sample.r,sample.g,woven),soft).sub(.5)
  const tooth = fleck.mul(mix(.34,.58,soft)).add(1)
  const key = vec3(-.49,.84,.23)
  const sun = normalView.dot(key)
  const facing = normalView.dot(positionViewDirection).abs()
  const edge = smoothstep(.025,.36,facing).oneMinus()
  const diffuse = smoothstep(-.44,.52,sun).mul(.012)
    .add(smoothstep(.35,.85,sun).mul(.027))
    .add(smoothstep(.79,1,sun).mul(.032)).add(.0015)
  const matte = vec3(.82,.86,.96).mul(diffuse).mul(tooth)

  // Two elongated reflected light sources wrap the silhouette. The silk
  // and leather break up these reflections more than the polished bevels.
  const reflection = normalView.mul(facing.mul(2)).sub(positionViewDirection)
  const slope = reflection.y.sub(reflection.x.mul(.4)).add(fleck.mul(.018))
  const band = (lo,hi,width) => smoothstep(lo-width,lo,slope)
    .mul(smoothstep(hi,hi+width,slope).oneMinus())
  const gleam = band(.31,.4,.13).mul(.041).add(band(.34,.355,.022).mul(.1))
    .add(band(-.49,-.39,.11).mul(.022))
  const rim = edge.mul(smoothstep(-.16,.76,sun)).mul(mix(.13,.08,soft))
  const cool = vec3(.61,.79,1).mul(gleam.mul(mix(1,.14,soft)).add(rim))
  const halfVector = positionViewDirection.add(key).normalize()
  const highlight = normalView.dot(halfVector).add(fleck.mul(.029))
  const gloss = smoothstep(.86,.99,highlight).mul(.09)
    .add(smoothstep(.971,.998,highlight).mul(.31))
    .mul(mix(1,mix(.33,.12,woven),soft))
  const warm = vec3(1,.81,.64).mul(gloss.add(band(.1,.19,.1).mul(.016)))
  const light = matte.add(cool).add(warm)
  const finish = light.mul(reflectance).mul(drop ? .56 : 1)
  const brass = vec3(1,.51,.12).mul(light.mul(3.35).add(.17))
    .add(vec3(.92,.72,.45).mul(smoothstep(.15,.33,gloss)))
  const nickel = vec3(.49,.54,.61).mul(light.mul(2.4).add(.15))
  const pearl = vec3(.74,.68,.56).mul(light.mul(2).add(.45))
  const enamel = vec3(.13,.97,.78).mul(light.mul(3).add(.64))
  const silver = reflectance.lessThan(-4).select(nickel,
    reflectance.lessThan(-2).select(pearl,reflectance.lessThan(0).select(enamel,finish)))
  // Bluing, smoked glass and a brushed warm inlay have independent
  // highlight widths. Keep a dark body even under the roof skylight.
  const satin = vec3(.47,.6,.73).mul(light.mul(1.45).add(.047)).add(cool.mul(.41))
  const bronze = vec3(.94,.54,.23).mul(light.mul(2.23).add(.113))
  const streak = sample.g.sub(.5).mul(.36).add(1)
  const timber = vec3(.54,.165,.062).mul(matte.mul(3.2).add(.193)).mul(streak).add(warm.mul(.45))
  const lens = mix(vec3(.013,.046,.054), vec3(.085,.39,.41), smoothstep(.17,.85,reflection.y))
    .add(cool.mul(1.25)).add(warm.mul(.42))
  const base = reflectance.lessThan(-8).select(brass,silver)
  mat.colorNode = reflectance.lessThan(-27).select(lens,
    reflectance.lessThan(-22).select(timber.mul(.43),
      reflectance.lessThan(-18).select(timber,reflectance.lessThan(-14).select(bronze,
        reflectance.lessThan(-11).select(satin,base)))))
  return mat
}
const material = surfaceMaterial(false)
const dropMaterial = surfaceMaterial(true)
const cache = new Map()
const values = {
  alloy:-13, bronze:-16, umber:-20, walnut:-24, iris:-30, brass: -10, nickel: -6, pearl: -3, mint: -1, ink: .16, carbon: .43, graphite: .87, glass: 1.46,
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
      this.cuts.push({point:p,normal,textile})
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
            continue
          }
          const a = i * tau / sides + angle
          next.push(vertex(x + (w + extra) * cos(a), y + (h + extra) * sin(a), depth))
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
  mesh() {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geo.scale(.001, .001, .001)
    geo.setAttribute('facet', new THREE.Float32BufferAttribute(this.facets, 1))
    geo.setAttribute('textile', new THREE.Float32BufferAttribute(this.textiles, 1))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    const normals = [], mean = new V()
    for(const {point,normal,textile} of this.cuts){
      mean.set(0,0,0)
      for(const n of point.normals) if (n.dot(normal) > .55) mean.add(n)
      mean.normalize().lerp(normal,textile ? .055 : .44).normalize()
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

function blade(m) {
  m.loft('carbon',16,[[-111,18,26],[-47,21,26],[65,18,23],[94,23,30],[105,20,27]],1)
  m.loft('graphite',16,[[-123,20,65,0,-8],[-110,25,72,0,-7],[-96,20,62,0,-5]],1)
  m.loft('carbon',4,[[-780,1,1,0,34],[-695,6,25,0,10],[-635,8,34,0,3],
    [-208,11,37],[-111,14,36]],.8,0)
  m.loft('glass',4,[[-784,1,1,0,35],[-691,4,9,0,31],[-594,6,11,0,28],
    [-210,9,14,0,29],[-119,7,10,0,26]],0,0)
}
function bat(m) {
  m.loft('graphite',16,[[-765,27],[-752,39],[-725,44],[-545,42],[-387,36],
    [-245,24],[-125,18],[73,19],[95,32],[111,28]],1.1)
}
function bottle(m) {
  m.loft('glass',16,[[-246,15],[-159,16],[-139,21],[-104,38],
    [-74,41],[53,41],[68,37],[74,32]],.9)
  m.loft('carbon',16,[[-252,17],[-248,20],[-232,20],[-223,15]],.7)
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
      strip('carbon',61,12,104,10)
      strip('graphite',104,10,123,4)
      m.face(point(a,123,4*side),point(i+.84,144,0),point(b,123,4*side),'carbon')
    }
  }
}
const isRanged = kind => kind === 'pulse' || kind === 'scatter' || kind === 'stream' || kind === 'lance'

export function makeRelic(kind, isDrop = false, animated = false) {
  const root = new THREE.Group()
  root.name = kind
  if ((!tips[kind] && !objectProfiles[kind]) || kind === 'fists') return root
  if (animated && isRanged(kind)) {
    const keys = ['body','jacket','inset'].map(id=>kind+'-'+id)
    if (!cache.has(keys[0])) {
      const layers = keys.map(()=>new Shape())
      frame(layers[0],kind,layers[1],layers[2])
      layers.forEach((layer,i)=>cache.set(keys[i],layer.mesh()))
    }
    for (const key of keys) {
      const panel = new THREE.Mesh(cache.get(key),material)
      panel.name = key
      root.add(panel)
    }
    return root
  }
  const model = part(kind, m => {
    if (objectProfiles[kind]) objectProfiles[kind].build(m)
    else if (isRanged(kind)) frame(m,kind)
    else if (kind === 'shard') bottle(m)
    else if (kind === 'disc') ring(m)
    else if (kind === 'saber') blade(m)
    else bat(m)
  })
  if (isDrop) model.material = dropMaterial
  root.add(model)
  return root
}

// Adult gloved proportions. The middle knuckle is slightly forward and
// the little finger tucks in toward the palm as the fingers close.
const fingerY = [33,10,-13,-34]
function glove(m) {
  m.loft('hide',14,[[-39,13,38,19,-3],[-26,21,46,23],[-10,23,49,22],
    [12,25,47,17,-1],[34,27,44,12,-4],[53,27,39,8,-5],[69,25,34,6,-6]],.75)
  for (let i=0;i<4;i++) {
    const y = fingerY[i], x = [34,36,35,31][i], z=[-1,-4,0,5][i]
    m.loft('hide',11,[[-39+z,6,7,x-3,y],[-28+z,11,10,x,y],
      [-20+z,12,11,x,y],[-8,9,10,x+1,y],[13,4,5,x,y*.9]],.42)
    m.loft('suede',8,[[-15,2,3,x+8,y],[2,3,6,x+5,y*.94],[29,2,2,x+1,y*.75]])
  }
  m.loft('suede',13,[[-5,10,13,-12,25],[12,16,20,-13,19],
    [30,17,23,-10,17],[50,13,17,-4,9]],.5)
  m.loft('suede',14,[[35,28,42,10,-4],[42,30,43,9,-5],[65,26,35,6,-6]],.5)
}
function thumb(m) {
  m.loft('hide',13,[[-70,4,5,-3,13],[-67,9,9,-5,14],[-61,12,12,-7,15],
    [-48,13,13,-11,12],[-39,12,12,-12,11],[-30,14,14,-13,7],
    [-17,16,15,-12,3],[-5,16,16,-9,1],[11,10,12,0,-3]],.55)
  m.loft('suede',14,[[-69,6,6,-6,13],[-63,10,11,-10,15],[-56,12,12,-10,14],
    [-51,12,12,-12,13],[-48,11,11,-12,13]])
  m.loft('seam',12,[[-39,12,13,-12,11],[-37,13,13,-12,10],[-36,12,12,-12,10]])
  m.loft('suede',10,[[-28,4,9,-24,7],[-20,6,10,-23,5],[-7,5,9,-19,2],[4,2,5,-13,-1]])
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
  // A sliver of ivory shirt between fitted leather and charcoal tailoring.
  m.loft('pearl',24,[[20,31,36],[22,34,39],[35,36,40],[47,36,40]],.45)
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
  pulse:hold([-.046,-.003,-.012],[.19,-.33,-.34],.12,
    [.14,.045,-.04,-.08],[-.02,.33,-.28],[-.009,-.013,.055]),
  stream:hold([-.017,.046,-.197],[.24,-.32,.89],.21,
    [.025,-.04,-.06,-.04],[-.36,.21,-.29],[-.012,-.008,.054]),
  scatter:hold([-.018,.041,-.266],[.24,-.21,1.14],.22,
    [.075,.01,-.04,-.06],[-.48,.28,-.14],[-.012,-.007,.055]),
  lance:hold([-.016,.033,-.285],[.25,-.27,.99],.16,
    [.095,.03,-.04,-.06],[-.35,.26,-.19],[-.011,-.005,.055]),
}
function hand(root, side) {
  const pivot = new THREE.Group(), body = part('glove', glove)
  pivot.add(body)
  body.scale.x = side
  const thumbBone = part('thumb', thumb)
  body.add(thumbBone)
  thumbBone.position.set(-.021, .018, .024)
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
  const arm = part('sleeve' + side, m => sleeve(m, side))
  pivot.name = side===1 ? 'right palm' : 'left palm'
  arm.name = side===1 ? 'right sleeve' : 'left sleeve'
  root.add(pivot, arm)
  const elbow = new V(.396*side, -.492, -.023)
  const wrist = new V(.005*side, -.006, .06)
  const direction = new V(), axis = new V(0, 0, 1)
  const joints=[body,thumbBone,...digits.flat()]
  return {
    pivot,
    snapshot() {
      return {joints:joints.map(j=>j.quaternion.clone()), position:arm.position.clone(),
        rotation:arm.quaternion.clone(), scale:arm.scale.clone()}
    },
    blend(previous,weight) {
      joints.forEach((j,i)=>j.quaternion.slerp(previous.joints[i],weight))
      arm.position.lerp(previous.position,weight)
      arm.quaternion.slerp(previous.rotation,weight)
      arm.scale.lerp(previous.scale,weight)
    },
    update(spread, twist = 0, brace = 0, hold) {
      body.rotation.y = twist
      for (let i=0;i<4;i++) {
        const [proximal, middle, distal]=digits[i]
        const reach = THREE.MathUtils.clamp(spread * (1.12-i*.072)
          + (hold ? hold.fingers[i]*brace : 0),0,1)
        const [a,b,c]=closed[i]
        proximal.rotation.set(fan[i]*reach, a+(.075-a)*reach, -.035*i, 'YXZ')
        middle.rotation.y=b+(.095-b)*reach
        distal.rotation.y=c+(.11-c)*reach
      }
      thumbBone.rotation.y = -.11 + .96*spread
      thumbBone.rotation.x = -.24 + .66*spread
      thumbBone.rotation.z = -.12 + .53*spread
      arm.position.copy(wrist)
      if (hold) {
        const {thumb,cuff}=hold
        thumbBone.rotation.x += (thumb[0]-thumbBone.rotation.x)*brace
        thumbBone.rotation.y += (thumb[1]-thumbBone.rotation.y)*brace
        thumbBone.rotation.z += (thumb[2]-thumbBone.rotation.z)*brace
        arm.position.lerp(direction.fromArray(cuff),brace)
      }
      arm.position.applyQuaternion(body.quaternion).applyQuaternion(pivot.quaternion).add(pivot.position)
      elbow.x = .396*side + (hold===holds.pulse ? .056 : -.023)*brace + pivot.position.x*.14
      elbow.y = -.48 + brace*.083 + (pivot.position.y+.18)*.24
      elbow.z = -.023 + brace*.036
      direction.subVectors(elbow, arm.position)
      arm.scale.z = Math.max(.88, direction.length()/.378)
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
  function equip(next, action, incoming) {
    transition = action ? {
      action, incoming,
      gloves:[right.snapshot(), left.snapshot()],
      wrists:[r,l].map(h=>({position:h.position.clone(),rotation:h.quaternion.clone()})),
    } : null
    kind = tips[next] || objectProfiles[next] ? next : 'fists'
    if (relic) mount.remove(relic)
    if (!models.has(kind)) models.set(kind, makeRelic(kind,false,true))
    relic = models.get(kind)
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
    const kick = beat(a.kick,.157,.486)
    leg.update(a.kick,root.parent?.aspect)
    const reach = (1 - ease((a.catch-.065)/.174))*catchWeight
    const gather = beat(a.catch-.084,.094,.245)*catchWeight
    // The initial compression, upward arc, and settling roll peak on
    // different frames. Shorten the whole arc for uninterrupted repeats.
    const fast = kind === 'stream'
    const cycle = fast ? .096 : kind==='pulse' ? .274 : .367
    const strength = { pulse: 1, stream: .46, scatter: 1.47, lance: 1.28 }[kind] || .4
    const t = a.fire/cycle
    const compress = strength * beat(t,.105,.63)
    const rebound = beat(t-.58,.205,.42)
    const recoil = strength * (beat(t,.196,.776) - .092*rebound) + .13*beat(a.dry,.025,.14)
    const roll = strength * (beat(t,.29,.81) - .14*beat(t-.67,.177,.33))
    const profile = objectProfiles[kind]
    const melee = kind === 'saber' || kind === 'maul', throwing = profile || kind === 'shard' || kind === 'disc'
    const swing = a.swing/(kind === 'maul' ? 1.35 : 1)
    const bracing = beat(swing, .065, .128)
    const slash = beat(swing, .196, .51)
    const extend = beat(swing, .145, .31)
    const sway = isRanged(kind) ? .48 : 1
    const drift = sin(time*2.7)*.0025, bob = run*sin(step)*.009*sway, stride = run*cos(step*.5)*.012*sway
    let open = 0, support = .05, brace = 0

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
      if (kind === 'maul') place(r, 1, .26, -.196, -.397, -.85, .19, -.39)
      else place(r, 1, .328, -.213, -.425, -.392, -.08, -.235)
      place(r, bracing, .352, -.136, -.398, -.35, -.14, -.85)
      place(r, slash, -.135, -.202, -.422, -1.41, .24, 1.43)
      r.position.y += extend*.18
      r.position.z -= extend*.22
      r.rotation.x -= extend*.29
      r.rotation.y += extend*.36
      place(l, extend, -.357, -.16, -.51, .03, -.48, .23)
      support += extend*.8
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
      const travel = kind==='pulse' ? .043 : kind==='stream' ? .022 : kind==='scatter' ? .029 : .017
      const panelTime = a.fire/(fast ? .094 : .154)
      const pass = beat(panelTime,.24,.78)
      const delay = beat(panelTime-.05,.32,.94)
      relic.children[1].position.z = travel * (pass-.045*beat(panelTime-.78,.09,.22))
      relic.children[2].position.z = travel * (.69*pass+.31*delay)
      const rest = neutralPose(kind,1/focus,root.parent?.aspect)
      r.position.copy(rest.position)
      r.rotation.setFromQuaternion(rest.rotation,'YXZ')
      const compact = kind === 'pulse'
      r.position.x += compact ? .044*roll + kickSide*.005*recoil : kickSide*.008*roll
      r.position.y += (compact ? .09 : .018)*recoil
      r.position.z += (compact ? .041 : .031)*compress - .004*rebound
      r.rotation.x += (compact ? .39 : .142)*recoil
      r.rotation.y -= kickSide*.012*roll
      r.rotation.z -= (compact ? .078+kickSide*.027 : kickSide*.043)*roll
    }

    const punch = beat(a.punch,.087,.264)
    const twistPunch = beat(a.punch,.108,.27)
    const fist = punchSide === 1 ? r : l
    const backup = punchSide === 1 ? l : r
    place(fist, punch, .027*punchSide, -.018, -.635, .61, .38*punchSide, -.91*punchSide)
    place(backup, punch, -.275*punchSide, -.13, -.337, .24,
      (kind === 'fists' ? -1.21 : -.38)*punchSide, .18*punchSide)
    fist.rotation.z -= punchSide*twistPunch*.24
    fist.position.y += .036*(twistPunch-punch)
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
        .sub(aim.fromArray(tips[kind]).applyQuaternion(atRelease))
      // A dash or a flick may have put the previous event behind the
      // viewer. Ease out that old transform instead of taking the wrists
      // across the near plane. The world event stays at its original pose.
      const shift = aim.fromArray(tips[kind]).applyQuaternion(r.quaternion).add(r.position)
        .distanceTo(launchPoint.copy(source).applyMatrix4(inv).divideScalar(scale))
      const blend = 1-THREE.MathUtils.smoothstep(shift,.054,.138)
      root.scale.setScalar(1 + (scale-1)*blend)
      r.position.lerp(handoff,blend)
      r.quaternion.slerp(atRelease,blend)
    }
    const hold=holds[kind]
    if (hold) {
      const grip=leftTarget.fromArray(hold.offset).applyQuaternion(r.quaternion).add(r.position)
      brace = 1 - Math.max(guard, punch, bank, liftBack, kick, reach)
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
    right.update(open,twist*(1-wrist))
    left.update(Math.min(1, support), 0, brace, hold)
    if (transition) {
      right.blend(transition.gloves[0],remaining)
      left.blend(transition.gloves[1],remaining)
    }
  }
  const relative = new THREE.Quaternion()
  const atRelease = new THREE.Quaternion(), handoff = new V(), launchPoint = new V()
  const castEnd = new V(.10,-.05,-.648)
  const leftTarget = new V(), axis = new V(0,0,-1), aim = new V()
  equip('fists')
  return { root, equip, play, update, tip, get item() { return relic } }
}
