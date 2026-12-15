import * as THREE from 'three/webgpu'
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
  for(let i=0; i<n; i++){
    const line = random()
    for(let j=0; j<n; j++){
      const k = (n*i+j)*4
      const grit = random()
      data[k] = grit*245
      data[k+1] = 101 + 59*cos((j-i)*PI/2) + 35*cos((j+i)*PI/4) + grit*50
      data[k+2] = line*97 + grit*153
      data[k+3] = 255
    }
  }
  const tile = new THREE.DataTexture(data,n,n)
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping
  tile.magFilter = THREE.LinearFilter
  tile.minFilter = THREE.LinearMipmapLinearFilter
  tile.generateMipmaps = tile.needsUpdate = true
  return tile
}
const grain = surfaceTile()
function surfaceMaterial(drop) {
  const mat = new THREE.MeshBasicNodeMaterial({ toneMapped: false, fog: !drop })
  const reflectance = attribute('facet', 'float')
  const textile = attribute('textile','float')
  const soft = textile.greaterThan(.5)
  const sample = texture(grain)
  const grainValue = mix(sample.b, mix(sample.r,sample.g,textile.greaterThan(1.5)),soft)
  const tooth = grainValue.sub(.5).mul(mix(.42,.50,soft))
  const key = vec3(-.49, .84, .23)
  const sun = normalView.dot(key)
  const halfVector = positionViewDirection.add(key).normalize()
  const highlight = normalView.dot(halfVector)
  const facing = normalView.dot(positionViewDirection).abs()
  const edge = smoothstep(.025,.32,facing).oneMinus()
  const diffuse = smoothstep(-.42,.46,sun).mul(.015)
    .add(smoothstep(.34,.83,sun).mul(.038))
    .add(smoothstep(.75,.99,sun).mul(.043))
  const rim = edge.mul(smoothstep(-.12,.75,sun)).mul(mix(.19,.074,soft))
  const gloss = smoothstep(.85,.99,highlight).mul(.08)
    .add(smoothstep(.971,.998,highlight).mul(.29)).mul(mix(1,.25,soft))
  const light = diffuse.add(rim).add(gloss).add(.0014).mul(tooth.add(1))
  mat.colorNode = reflectance.lessThan(0).select(
    vec3(.13,.97,.78).mul(light.mul(3).add(.64)),
    vec3(light.mul(reflectance).mul(drop ? .56 : 1)))
  return mat
}
const material = surfaceMaterial(false)
const dropMaterial = surfaceMaterial(true)
const cache = new Map()
const values = { mint: -1, ink: .19, carbon: .54, graphite: .89, glass: 1.56, polish: 2.4, hide: .82, suede: .48, twill: .63, seam: 1.15 }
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
      this.facets.push(paint ? values[paint] * (.95+.075*sin(p.x*.049+p.y*.05+p.z*.024)) : 0)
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
    this.loft(paint,corners.length,rings,outline,0,true)
  }
  loft(paint, sides, rings, outline = 0, angle = PI / sides, bevel = false) {
    const vertex = (x, y, z) => new V(x, y, z).applyMatrix4(this.frame)
    const make = extra => {
      let previous
      for (let j = 0; j < rings.length; j++) {
        const [z, w, h = w, x = 0, y = 0] = rings[j]
        const depth = z + extra * (j === 0 ? -1 : j === rings.length - 1 ? 1 : 0)
        const next = []
        const center = vertex(x, y, depth)
        for (let i = 0; i < sides; i++) {
          if (bevel) {
            const [u,v] = corners[i]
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

// Keep the large silhouette changes that distinguish the four profiles.
// A long sloped face and a small raised plane catch the key light.
function frame(m, kind) {
  const compact = kind === 'stream', wide = kind === 'scatter'
  const small = kind === 'pulse', long = kind === 'lance'
  const w = small ? 24 : wide ? 39 : 33
  const front = small ? -226 : compact ? -237 : -196
  const rear = small ? 41 : compact ? 56 : 70
  const mid = small ? 78 : 81
  const h = small ? 25 : compact ? 34 : 30
  m.at(0,0,0,1.32,0,0, () => {
    m.shell('carbon', [[-60,18,27],[-20,22,32],[17,19,29],[82,22,34],[94,21,32]], 1)
  })
  m.at(0,mid,0,0,0,0, () => {
    m.shell('ink', [[front+8,w-8,9,0,-11],[front+34,w-3,17,0,-15],
      [-85,w-2,18,0,-20],[16,w-3,21,0,-25],[rear-11,w-8,13,0,-18]], 1)
    m.shell('graphite', [[front,w-5,h-5],[front+11,w,h],[-75,w-1,h-2],
      [rear-15,w+1,h+1],[rear,w-5,h-6]], 1.4)
    // A tapered polished arris gives the long bevel a single moving glint.
    for (const side of [-1,1]) {
      m.loft('polish',8,[[front+13,.28,.26,side*w*.8,h*.96],
        [-105,.89,.93,side*(w-.7)*.8,(h-1.5)*.96],[-75,.88,.95,side*(w-1)*.8,(h-2)*.96],
        [rear-19,.68,.76,side*(w+.9)*.8,(h+.8)*.96],[rear-15,.16,.12,side*(w+1)*.8,(h+1)*.96]])
    }
    m.shell('carbon',[[rear-9,w-5,h-3],[rear+3,w-6,h-8]],.75)
    m.shell('graphite',[[rear+2,w-8,h-10],[rear+4,w-9,h-11]])
    m.shell('ink',[[rear+3,w-10,h-12],[rear+4.5,w-11,h-13]])
    if (!long) {
      m.shell('carbon', [[rear-47,w*.63,1,0,h],[rear-31,w*.7,6,0,h+4],
        [rear-11,w*.65,6,0,h+4],[rear-7,w*.58,5,0,h+3]], .65)
    }
    if (small) {
      m.shell('carbon', [[front+6,4,1,0,h-1],[front+15,5,5,0,h+2],[front+22,4,4,0,h+2]],.4)
    } else if (compact) {
      m.shell('carbon', [[-318,18,18],[-304,24,22],[-252,24,21],[-225,31,26]],1.2)
      m.shell('ink', [[-238,27,19,0,-15],[-220,33,23,0,-18],[-146,30,24,0,-17]],.9)
      m.shell('graphite', [[-230,16,10,0,h+3],[-217,19,14,0,h+4],[-159,16,6,0,h]],.7)
      m.at(0,-67,-106,1.84,0,0, () => {
        m.shell('carbon',[[-41,17,28],[52,18,29],[94,19,31,0,6],[105,16,29,0,8]],1.1)
      })
    } else if (wide) {
      for (const side of [-1,1]) {
        m.at(18*side,6,0,0,0,0, () => {
          m.loft('graphite',16,[[-565,15],[-554,20],[-353,19],[-188,21]],1)
        })
      }
      m.shell('carbon',[[-384,30,16,0,-14],[-354,42,22,0,-14],
        [-232,45,24,0,-15],[-190,38,18,0,-14]],1.1)
      m.shell('ink',[[-222,36,27],[-199,41,31],[-180,38,28]],.5)
    } else if (long) {
      m.shell('carbon',[[-416,22,21],[-273,32,25],[-179,36,28]],.9)
      m.loft('graphite',16,[[-768,14],[-754,20],[-692,20],[-680,15],[-409,17],[-366,22]],.8)
      m.shell('ink',[[-183,20,18,0,31],[-33,19,22,0,29]],.9)
      m.at(0,66,0,0,0,0, () => {
        m.loft('graphite',16,[[-248,29],[-236,34],[-190,31],[-149,18],
          [-65,18],[-43,27],[15,28],[26,24]],1.2)
        m.loft('ink',16,[[25,22],[29,22]])
      })
    }
    if (wide || long) {
      m.shell('carbon',[[49,28,22,0,-6],[111,25,19,0,-23],
        [189,25,37,0,-43],[201,21,34,0,-44]],1)
    }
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

export function makeRelic(kind, isDrop = false) {
  const root = new THREE.Group()
  root.name = kind
  if ((!tips[kind] && !objectProfiles[kind]) || kind === 'fists') return root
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
function fingers(m, segment) {
  for (let i=0;i<4;i++) {
    const y=fingerY[i], x=i===3?-2:0, w=[11,11.3,10.7,9.5][i]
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
}
function sleeve(m,side) {
  // A ribbed cuff overlaps the wrist. Folds roll across the forearm on
  // different axes so the silhouette changes through each hand-off.
  m.loft('suede',16,[[-21,26,32],[-10,29,35],[12,31,36],[36,32,37],[49,33,38]],.65)
  m.loft('hide',16,[[-2,30,36],[2,32,38],[19,33,39],[24,31,37]],.55)
  for(const z of [4,17]) m.loft('seam',16,[[z-1,32,38],[z,33,39],[z+1,32,38]])
  m.loft('twill',16,[[24,32,37],[34,37,41],[60,39,43],[90,42,43,1,-1],
    [127,46,47,1,-2],[160,51,50,2,-3],[216,55,54],[278,62,59],
    [314,59,61,4*side],[366,67,67],[387,66,64]],.9)
  for(const [z,r,angle,cant] of [[36,40,.16,-.15],[58,42,-.19,.19],[105,46,.32,.11],
    [143,50,-.28,-.19],[218,56,.26,.28],[249,61,-.29,-.14],[306,63,.37,.19]]){
    m.at(0,0,z,angle,cant*side,0,()=>{
      m.loft('twill',15,[[-15,r-7,r-5],[-8,r-1,r+1],[-4,r+3,r+4,1,-1],
        [1,r+3,r+4,1,-1],[9,r-1,r+1],[18,r-5,r-4]],.36)
    })
  }
}
function hand(root, side) {
  const pivot = new THREE.Group(), body = part('glove', glove)
  pivot.add(body)
  body.scale.x = side
  const thumbBone = part('thumb', thumb)
  body.add(thumbBone)
  thumbBone.position.set(-.021, .018, .024)
  const bones = [0, 1, 2].map(i => part('fingers' + i, m => fingers(m, i)))
  body.add(bones[0])
  bones[0].position.set(.025, 0, -.029)
  bones[0].add(bones[1])
  bones[1].position.z = -.034
  bones[1].add(bones[2])
  bones[2].position.z = -.025
  const arm = part('sleeve' + side, m => sleeve(m, side))
  root.add(pivot, arm)
  const elbow = new V(.396*side, -.492, -.023)
  const wrist = new V(.005*side, -.006, .06)
  const direction = new V(), axis = new V(0, 0, 1)
  return {
    pivot,
    update(spread, twist = 0, brace = 0) {
      body.rotation.y = twist
      const curl = 1 - spread
      bones[0].rotation.y = .12 + 1.05*curl
      bones[1].rotation.y = .07 + 1.13*curl
      bones[2].rotation.y = .14 + .98*curl
      thumbBone.rotation.y = -.08 + .96*spread
      thumbBone.rotation.x = -.22 + .66*spread
      arm.position.copy(wrist).applyQuaternion(body.quaternion).applyQuaternion(pivot.quaternion).add(pivot.position)
      elbow.x = .396*side + .46*brace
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
  let yaw = 0, pitch = 0, run = 0, strafe = 0, bounce = 0, focus = 1/5
  let transition
  function equip(next, action, incoming) {
    transition = action ? {
      action, incoming,
      wrists:[r,l].map(h=>({position:h.position.clone(),rotation:h.quaternion.clone()})),
    } : null
    kind = tips[next] || objectProfiles[next] ? next : 'fists'
    if (relic) mount.remove(relic)
    if (!models.has(kind)) models.set(kind, makeRelic(kind))
    relic = models.get(kind)
    relic.position.set(0,0,0)
    relic.quaternion.identity()
    relic.scale.setScalar(1)
    mount.add(relic)
    for (const id in actions) if (!action || id!=='kick') actions[id] = 10
    raised = 0
    tip.position.set(...(tips[kind] ?? [0,0,-.08]))
    if (!transition) update(0, {})
  }
  function play(action) {
    if (!(action in actions)) return
    actions[action] = 0
    if (action === 'punch') punchSide = kind === 'fists' ? -punchSide : -1
    if (action === 'fire') {
      kickSide *= -1
      // A new release takes priority over drawing or reaching for an item.
      raised = 1
      actions.dash = actions.catch = 10
    }
    if (action === 'throw' || action === 'catch') raised = 1
  }
  function update(dt, pose) {
    const { time = 0, speed = 0, side = 0, swayX = 0, swayY = 0, air = 0, slide = 0 } = pose
    for (const key in actions) actions[key] += dt
    if (pose.launch) actions.fire = 0
    const smooth = 1 - Math.exp(-dt*14)
    yaw += (swayX-yaw)*smooth
    pitch += (swayY-pitch)*smooth
    run += (speed-run)*smooth
    strafe += (side-strafe)*smooth
    bounce += (air-bounce)*smooth
    step += dt * (6 + run*5)
    raised += dt
    // Blend inverse depth, so a focus change from a distant skyline to a
    // nearby figure doesn't jump visibly in one frame.
    focus += (1/Math.max(2.4,pose.depth ?? 5) - focus)*smooth
    const a = actions
    const lift = 1 - ease(raised/.29)
    const land = beat(raised, .27, .46)
    const sprint = beat(a.dash, .07, .34)
    const guard = beat(a.parry, .076, .405)
    const grab = 1-ease((a.throw-.036)/.31)
    const kick = beat(a.kick,.157,.486)
    leg.update(a.kick,root.parent?.aspect)
    const reach = 1 - ease((a.catch-.082)/.24)
    const recoilTime = kind === 'stream' ? .109 : kind === 'pulse' ? .275 : .35
    const strength = { pulse: 1, stream: .43, scatter: 1.52, lance: 1.34 }[kind] || .4
    const recoil = strength * (beat(a.fire, .052, recoilTime) - .075*beat(a.fire, recoilTime, recoilTime*1.28)) + .13*beat(a.dry, .025, .14)
    const profile = objectProfiles[kind]
    const melee = kind === 'saber' || kind === 'maul', throwing = profile || kind === 'shard' || kind === 'disc'
    const both = isRanged(kind) && kind !== 'pulse'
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
      const rest = neutralPose(kind,1/focus,root.parent?.aspect)
      r.position.copy(rest.position)
      r.rotation.setFromQuaternion(rest.rotation,'YXZ')
      if (kind === 'pulse') {
        r.position.x += (.052 + kickSide*.004)*recoil
        r.position.y += .112*recoil
        r.position.z += .036*recoil
        r.rotation.x += .41*recoil
        r.rotation.z -= (.007 + kickSide*.02)*recoil
      } else {
        r.position.y += recoil*.019
        r.position.z += recoil*.036
        r.position.x += kickSide*recoil*.012
        r.rotation.x += recoil*.18
        r.rotation.z += kickSide*recoil*.059
      }
    }

    const punch = beat(a.punch, .105, .323)
    const fist = punchSide === 1 ? r : l
    const backup = punchSide === 1 ? l : r
    place(fist, punch, .027*punchSide, -.018, -.635, .61, .38*punchSide, -.91*punchSide)
    place(backup, punch, -.275*punchSide, -.13, -.337, .24,
      (kind === 'fists' ? -1.21 : -.38)*punchSide, .18*punchSide)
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
    r.position.y += .035*beat(a.catch, .22, .45)
    r.rotation.x += .24*beat(a.catch, .23, .41)
    open = Math.max(open, reach*.72, grab*(.82+.18*sweep))
    place(r, sprint, .334, -.288, -.39, -.30, .78, -.67)
    place(l, sprint, -.236, -.194, -.677, -.04, -.18, 1.21)
    support += sprint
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
      h.rotation.y += yaw*.084*sway + lift*.43*sign - stride*1.1
      h.rotation.x += bob*.78 - lift*.73 - pitch*.066*sway + drift*1.5
      h.rotation.z -= strafe*.09 + sign*(slide*.48 + lift*.62 - .09*land)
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
      root.scale.setScalar(scale)
      const inv=pose.camera.matrixWorldInverse
      r.quaternion.setFromUnitVectors(axis, aim.copy(dir).transformDirection(inv))
      r.position.copy(source).applyMatrix4(inv).divideScalar(scale).sub(aim.fromArray(tips[kind]).applyQuaternion(r.quaternion))
    }
    if (both) {
      const grip = leftTarget.set(-.033, kind === 'lance' ? .048 : .038, kind === 'stream' ? -.21 : -.278)
        .applyQuaternion(r.quaternion).add(r.position)
      brace = 1 - Math.max(guard, punch, sprint, liftBack, kick)
      place(l, brace, grip.x, grip.y, grip.z,
        1.23 + r.rotation.x, -.19 + r.rotation.y, .39 + r.rotation.z)
      support = .20 + guard*.61 + liftBack*.49
    }
    if (transition) {
      const {action,wrists,incoming}=transition
      const remaining=pose.launch || phase===1 ? 0 : 1-ease(a[action]/.098)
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
    left.update(Math.min(1, support), 0, brace)
  }
  const castEnd = new V(.10,-.05,-.648)
  const leftTarget = new V(), axis = new V(0,0,-1), aim = new V()
  equip('fists')
  return { root, equip, play, update, tip, get item() { return relic } }
}
