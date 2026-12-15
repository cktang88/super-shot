import * as THREE from 'three/webgpu'
import { neutralPose, tips } from './shot.js'
import { attribute, normalView, positionViewDirection, vec3, smoothstep } from 'three/tsl'

const { sin, cos, PI } = Math
const half = PI / 2, tau = PI * 2
const V = THREE.Vector3

// One neutral material for every silhouette. Broad planes face a fixed studio
// light while the narrow edge reflection follows the eye during a turn.
function surfaceMaterial(drop) {
  const mat = new THREE.MeshBasicNodeMaterial({ toneMapped: false, fog: !drop })
  const reflectance = attribute('facet', 'float')
  const key = vec3(-.49, .84, .23)
  const sun = normalView.dot(key)
  const halfVector = positionViewDirection.add(key).normalize()
  const glossy = smoothstep(.92, .982, normalView.dot(halfVector))
  const facing = normalView.dot(positionViewDirection).abs()
  const edge = smoothstep(.025, .29, facing).oneMinus()
  const diffuse = smoothstep(-.3,.52,sun).mul(.011)
    .add(smoothstep(.39,.81,sun).mul(.038))
    .add(smoothstep(.78,.96,sun).mul(.052))
  const rim = edge.mul(smoothstep(.05,.8,sun)).mul(.18)
  const light = diffuse.add(rim).add(glossy.mul(.075)).add(.00075)
  mat.colorNode = vec3(light.mul(reflectance).mul(drop ? .56 : 1))
  return mat
}
const material = surfaceMaterial(false)
const dropMaterial = surfaceMaterial(true)
const cache = new Map()
const values = { ink: .19, carbon: .54, graphite: .95, glass: 1.56 }
const corners = [[1,.68],[.63,1],[-.62,1],[-1,.67],[-1,-.76],[-.73,-1],[.76,-1],[1,-.74]]

// Model-space triangles share one draw call per rigid part. Each cut gets
// its own reflectance, so even the larger flat surfaces show distinct facets.
class Shape {
  constructor() {
    this.positions = []
    this.facets = []
    this.frame = new THREE.Matrix4()
  }
  at(x, y, z, rx, ry, rz, build) {
    const saved = this.frame
    const local = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'))
    this.frame = saved.clone().multiply(local.setPosition(x, y, z))
    build(this)
    this.frame = saved
  }
  face(a, b, c, paint, d) {
    const triangle = (u,v,w) => {
      const center = (u.x+v.x+w.x)*.014 + (u.y+v.y+w.y)*.021 + (u.z+v.z+w.z)*.009
      const value = paint ? values[paint] * (.75+.43*sin(center)) : 0
      this.facets.push(value, value, value)
      this.positions.push(u.x,u.y,u.z, v.x,v.y,v.z, w.x,w.y,w.z)
    }
    triangle(a, b, c)
    if (d) triangle(c, d, a)
  }
  // Cross sections ordered along local +Z.
  // [z, radiusX, radiusY, centerX, centerY]
  shell(paint, rings, outline = 0) {
    this.loft(paint,8,rings,outline,0,true)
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
    geo.computeVertexNormals()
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
    m.shell('carbon',[[rear-9,w-5,h-3],[rear+3,w-6,h-8]],.75)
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
          m.loft('graphite',8,[[-565,15],[-554,20],[-353,19],[-188,21]],1)
        })
      }
      m.shell('carbon',[[-384,30,16,0,-14],[-354,42,22,0,-14],
        [-232,45,24,0,-15],[-190,38,18,0,-14]],1.1)
      m.shell('ink',[[-222,36,27],[-199,41,31],[-180,38,28]],.5)
    } else if (long) {
      m.shell('carbon',[[-416,22,21],[-273,32,25],[-179,36,28]],.9)
      m.loft('graphite',8,[[-768,14],[-754,20],[-692,20],[-680,15],[-409,17],[-366,22]],.8)
      m.shell('ink',[[-183,20,18,0,31],[-33,19,22,0,29]],.9)
      m.at(0,66,0,0,0,0, () => {
        m.loft('graphite',10,[[-248,29],[-236,34],[-190,31],[-149,18],
          [-65,18],[-43,27],[15,28],[26,24]],1.2)
        m.loft('ink',10,[[25,22],[29,22]])
      })
    }
    if (wide || long) {
      m.shell('carbon',[[49,28,22,0,-6],[111,25,19,0,-23],
        [189,25,37,0,-43],[201,21,34,0,-44]],1)
    }
  })
}

function blade(m) {
  m.loft('carbon',8,[[-111,18,26],[-47,21,26],[65,18,23],[94,23,30],[105,20,27]],1)
  m.loft('graphite',8,[[-123,20,65,0,-8],[-110,25,72,0,-7],[-96,20,62,0,-5]],1)
  m.loft('carbon',4,[[-780,1,1,0,34],[-695,6,25,0,10],[-635,8,34,0,3],
    [-208,11,37],[-111,14,36]],.8,0)
  m.loft('glass',4,[[-784,1,1,0,35],[-691,4,9,0,31],[-594,6,11,0,28],
    [-210,9,14,0,29],[-119,7,10,0,26]],0,0)
}
function bat(m) {
  m.loft('graphite',9,[[-765,27],[-752,39],[-725,44],[-545,42],[-387,36],
    [-245,24],[-125,18],[73,19],[95,32],[111,28]],1.1)
}
function bottle(m) {
  m.loft('glass',9,[[-246,15],[-159,16],[-139,21],[-104,38],
    [-74,41],[53,41],[68,37],[74,32]],.9)
  m.loft('carbon',9,[[-252,17],[-248,20],[-232,20],[-223,15]],.7)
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
  if (!tips[kind] || kind === 'fists') return root
  const model = part(kind, m => {
    if (isRanged(kind)) frame(m,kind)
    else if (kind === 'shard') bottle(m)
    else if (kind === 'disc') ring(m)
    else if (kind === 'saber') blade(m)
    else bat(m)
  })
  if (isDrop) model.material = dropMaterial
  root.add(model)
  return root
}

// The palm tapers to a narrow wrist. Separate knuckle ridges, varying
// fingertip lengths and a bent thumb keep the closed fist readable in profile.
function glove(m) {
  m.loft('graphite',8,[[-38,16,41,19,-5],[-15,24,56,22],
    [15,28,53,17,-2],[43,30,46,11,-4],[66,30,36,6,-6]],1)
  for (let i=0;i<4;i++) {
    const y = 35-i*24, x = i === 3 ? 31 : 35
    m.loft('graphite',6,[[-38+i*2,7,8,x-3,y],[-22+i*2,14,13,x,y],
      [-5,11,11,x+1,y],[15,4,6,x,y]],.6)
  }
  m.loft('carbon',7,[[-5,11,14,-12,25],[19,18,23,-14,19],[52,15,22,-2,11]],.6)
}
function thumb(m) {
  m.loft('graphite',7,[[-70,7,7,-3,13],[-62,12,12,-6,15],[-45,15,14,-11,12],
    [-31,14,14,-14,7],[-10,18,17,-11,1],[10,12,14,0,-3]],.9)
}
function fingers(m, segment) {
  for (let i=0;i<4;i++) {
    const y = 35-i*24, x = i === 3 ? -2 : 0
    if (segment===0) {
      m.loft('graphite',7,[[-37,10,9,x,y],[-23,14,11.8,x,y],
        [-5,14,11.5,x,y],[9,12,10,x,y]],.75)
    } else if (segment===1) {
      m.loft('graphite',7,[[-29,10,8,x,y],[-19,13,11,x,y],
        [-6,13,11.4,x,y],[6,10,9,x,y]],.6)
    } else {
      const z = [-22,-27,-24,-16][i]
      m.loft('graphite',7,[[z,6,6,x,y],[z+7,11,10.4,x,y],[4,10,9.4,x,y]],.6)
    }
  }
}
function sleeve(m,side) {
  m.loft('carbon',8,[[-23,32,36],[12,38,41],[59,41,42],[114,48,49,1,-1],
    [164,56,53,1,-5],[216,60,60],[278,62,59]],1)
  m.loft('carbon',8,[[131,54,54],[148,65,66],[197,65,63,3*side,2],
    [241,75,74],[281,81,78,6*side,-1],[329,72,75],[387,78,75]],1)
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
  const actions = { fire: 10, dry: 10, punch: 10, swing: 10, dash: 10, throw: 10, catch: 10, parry: 10 }
  const models = new Map()
  let kind, relic, raised = 1, step = 0, punchSide = -1, kickSide = -1
  let yaw = 0, pitch = 0, run = 0, strafe = 0, bounce = 0, focus = 1/5
  let transition
  function equip(next, action, incoming) {
    transition = action ? {
      action, incoming,
      wrists:[r,l].map(h=>({position:h.position.clone(),rotation:h.quaternion.clone()})),
    } : null
    kind = tips[next] ? next : 'fists'
    if (relic) mount.remove(relic)
    if (!models.has(kind)) models.set(kind, makeRelic(kind))
    relic = models.get(kind)
    relic.position.set(0,0,0)
    relic.quaternion.identity()
    relic.scale.setScalar(1)
    mount.add(relic)
    for (const id in actions) actions[id] = 10
    raised = 0
    tip.position.set(...tips[kind])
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
    const grab = beat(a.throw, .092, .34)
    const reach = 1 - ease((a.catch-.082)/.24)
    const recoilTime = kind === 'stream' ? .109 : kind === 'pulse' ? .275 : .35
    const strength = { pulse: 1, stream: .43, scatter: 1.52, lance: 1.34 }[kind] || .4
    const recoil = strength * (beat(a.fire, .052, recoilTime) - .075*beat(a.fire, recoilTime, recoilTime*1.28)) + .13*beat(a.dry, .025, .14)
    const melee = kind === 'saber' || kind === 'maul', throwing = kind === 'shard' || kind === 'disc'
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
      else place(r, 1, .263, -.213, -.425, -.392, -.08, -.235)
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
      if (kind === 'disc') {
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
    place(r, grab, .044, -.027, -.683, .56, .68, -1.53)
    place(r, reach, .058, -.056, -.708, .31, .43, -.33)
    r.position.y += .035*beat(a.catch, .22, .45)
    r.rotation.x += .24*beat(a.catch, .23, .41)
    open = Math.max(open, reach*.72, grab)
    place(r, sprint, .334, -.288, -.39, -.30, .78, -.67)
    place(l, sprint, -.236, -.194, -.677, -.04, -.18, 1.21)
    support += sprint
    for (const h of [l, r]) {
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
      brace = 1 - Math.max(guard, punch, sprint)
      place(l, brace, grip.x, grip.y, grip.z,
        1.23 + r.rotation.x, -.19 + r.rotation.y, .39 + r.rotation.z)
      support = .20 + guard*.61
    }
    if (transition) {
      const {action,wrists,incoming}=transition
      const remaining=pose.launch ? 0 : 1-ease(a[action]/.098)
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
    right.update(open, melee || kind === 'shard' ? 1.06 : 0)
    left.update(Math.min(1, support), 0, brace)
  }
  const leftTarget = new V(), axis = new V(0,0,-1), aim = new V()
  equip('fists')
  return { root, equip, play, update, tip, get item() { return relic } }
}
