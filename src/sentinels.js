import * as THREE from 'three/webgpu'
import {
  Fn, attribute, uniformArray, uniform, uint, vec2, vec3, vec4, mix, smoothstep, fwidth, texture,
  positionGeometry, normalGeometry, modelWorldMatrix, modelViewMatrix, varying,
  negateOnBackSide, cameraPosition, positionWorld, sRGBTransferEOTF,
} from 'three/tsl'

// Each rigid part is authored around its pivot in mm. One shared geometry per
// silhouette, one set of joint transforms (and one draw call) per actor.
const { sin, cos, PI, max, min, sqrt } = Math
const V = THREE.Vector3
const HIP = 0, CHEST = 1, FACE = 2
const ARM = 3, WRIST = 4, HAND = 5, THIGH = 6, SHIN = 7, BOOT = 8
const SIDE = 6, CAP = 15, COUNT = 17
const cache = new Map()
const INK = 0x090812, CHARCOAL = 0x272532, SLATE = 0x747087, SHIRT = 0xfff7e8
const WINE = 0x73011a, RUBY = 0xcc071b, RED = 0xff1b12, EDGE = 0xff5742

function sculpt(kind) {
  const heavy = kind === 'warden', fast = kind === 'runner'
  const pos = [], paint = [], joint = [], flow = [], border = [], chips = []
  let pivot = 0
  function vertex([x, y, z, t = 0], color) {
    pos.push(x / 1000, y / 1000, z / 1000)
    joint.push(pivot)
    flow.push(t)
    paint.push(color >> 16, (color >> 8) & 255, color & 255,
      color === RED || color === RUBY ? 255 : 0)
  }
  // Barycentric distance from the inked edge. Only actual seams are marked,
  // never the internal diagonals introduced by triangulation.
  function tri(color, a, b, c, seam = -1) {
    const seed = (pos.length * .468232739) % 1
    for (let i = 0; i < 3; i++) {
      for (let k = 0; k < 3; k++) chips.push((a[k] + b[k] + c[k]) / 3000)
      chips.push(seed)
    }
    vertex(a, color)
    vertex(b, color)
    vertex(c, color)
    border.push(seam < 0 || seam === 0 ? 1 : 0, seam < 0 || seam === 1 ? 1 : 0, seam < 0 || seam === 2 ? 1 : 0)
  }
  function bridge(color, a, b, seam = true) {
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length
      tri(color, a[j], a[k], b[k], seam ? 2 : -1)
      tri(color, a[j], b[k], b[j], seam ? 0 : -1)
    }
  }
  // Stack cross-sections, from bottom to top. A sixth value on each row
  // raises/lowers the foremost corner to make the angled hems.
  function shells(color, rows, sides = 10) {
    let prev
    rows.forEach(([y, rx, rz, z = 0, x = 0, peak = 0], i) => {
      const band = []
      for (let j = 0; j < sides; j++) {
        const angle = j * PI * 2 / sides
        const c = cos(angle)
        band.push([x + rx * sin(angle), y + peak * max(0, c), z + rz * c])
      }
      const tint = Array.isArray(color) ? color[max(i - 1, 0)] : color
      if (prev) bridge(tint, prev, band, false)
      if (i === 0 || i === rows.length - 1) {
        const cap = i === 0 ? band.slice().reverse() : band
        for (let j = 0; j < sides; j++) tri(tint, [x, y, z], cap[j], cap[(j + 1) % sides])
      }
      prev = band
    })
  }
  // A creased convex plate, mirrored when s = -1.
  function plate(color, points, s = 1, ridge = 0, depth = 0) {
    const ring = points.map(([x, y, z]) => [s * x, y, z])
    let area = 0
    const mid = [0, 0, ridge]
    ring.forEach(([x, y, z], i) => {
      const b = ring[(i + 1) % ring.length]
      area += x * b[1] - b[0] * y
      mid[0] += x / ring.length
      mid[1] += y / ring.length
      mid[2] += z / ring.length
    })
    if (area < 0) ring.reverse()
    ring.forEach((p, i) => tri(color, p, ring[(i + 1) % ring.length], mid, 2))
    if (depth) {
      const back = ring.map(([x, y, z]) => [x, y, z - depth])
      bridge(color, back, ring)
      for (let j = 1; j + 1 < back.length; j++) tri(color, back[0], back[j + 1], back[j])
    }
  }
  // The split coat opens below the button. Pin the back and side panels at
  // the waist, giving the loose lower corners progressively more freedom.
  function coatTail(side) {
    let prev
    for (let i=0; i<=5; i++) {
      const row = [], t = i/5
      for (let j=0; j<=10; j++) {
        const angle = .05 + t*.28 + j*(PI-.05-t*.36)/10
        const pleat = sin(angle*7) * t*t
        const x = side * sin(angle) * (175 + 68*t + 22*pleat)
        const z = cos(angle) * (137 + 61*t + 14*pleat)
        const y = 210 - 362*t + 72*t*t*max(0,cos(angle*1.55))
        row.push([x,y,z,t*t*(1-.19*cos(angle))])
        if (j && i) {
          const ink = (j === 8 || j === 2) ? RUBY : RED
          tri(ink,prev[j-1],prev[j],row[j])
          tri(ink,prev[j-1],row[j],row[j-1],i===5 ? 0 : -1)
        }
      }
      prev = row
    }
  }

  const suit = !heavy && !fast
  const span = heavy ? 256 : fast ? 198 : 221
  const neck = heavy ? 86 : 65
  const bulk = heavy ? 1.29 : fast ? .97 : 1
  const pants = fast ? CHARCOAL : RUBY
  shells(pants,[[-86,95,77],[-39,174,112],[57,165,115],[119,157,110]],14)
  shells(INK,[[55,169,121],[101,161,115]],14)
  plate(CHARCOAL,[[-33,63,124],[33,63,124],[33,96,122],[-33,96,122]])

  pivot = CHEST
  // Broad sloping shoulders, a high armhole, and a pinched waist.
  shells(RED,[[66,161,111],[180,174,128],[244,175,131],[361,span-13,145],
    [461,span,146],[537,span+4,123],[569,span-9,97],[601,116,89],[610,88,79]],16)
  shells(RUBY,[[523,neck,68],[608,neck+4,71],[685,neck,75,21],[746,neck,81,40]],12)
  if (suit) {
    for (const s of [-1,1]) {
      coatTail(s)
      // Folded white shirt, notched lapel, and narrow shadow along the seam.
      plate(SHIRT,[[0,215,156],[108,549,139],[73,603,99],[0,578,134]],s,13,36)
      plate(WINE,[[0,202,163],[143,422,134],[179,504,114],[113,524,135]],s,18,19)
      plate(RED,[[0,218,166],[147,440,139],[172,494,127],[91,517,171]],s,24,21)
      plate(RUBY,[[42,407,168],[76,622,82],[171,524,123],[102,511,157]],s,15,28)
      plate(WINE,[[7,214,170],[128,395,166],[93,325,161]],s,8,8)
      plate(SHIRT,[[0,567,151],[74,623,82],[87,509,152]],s,19,16)
      plate(RUBY,[[101,166,148],[176,179,44],[183,151,41],[103,142,147]],s,9,14)
    }
    plate(INK,[[0,177,185],[-26,234,184],[-12,530,177],[14,530,177],[29,232,184]],1,7,12)
    plate(CHARCOAL,[[-27,571,166],[28,571,166],[14,528,183],[-14,528,183]],1,12,15)
    plate(SHIRT,[[118,452,163],[146,464,144],[184,451,112],[120,442,161]],1,6)
    plate(WINE,[[-180,455,95],[-96,327,161],[-131,353,144]],1,9,13)
    plate(RUBY,[[-134,204,113],[-69,239,150],[-169,291,86]],1,17,12)
    plate(INK,[[-9,169,164],[1,179,168],[11,170,163],[1,159,167]],1,6,21)
  } else if (fast) {
    // Cropped track jacket. The round hood is raised behind the jaw.
    shells([RUBY,RED,RED],[[47,172,126],[85,175,129],[119,195,138],[223,179,131]],14)
    shells([RUBY,RED,WINE],[[501,101,101,-60],[594,149,132,-55],[686,143,126,-55],[740,117,112,-25]],12)
    plate(INK,[[-4,68,144],[4,68,144],[4,559,158],[-4,559,158]],1,6,14)
    plate(RUBY,[[-166,280,68],[-79,198,156],[76,173,139]],1,6,9)
    for(const s of [-1,1]) {
      plate(RUBY,[[0,469,167],[51,678,112],[143,667,54],[92,579,143]],s,28,37)
      plate(SHIRT,[[39,547,184],[46,547,184],[54,361+s*22,171],[45,361+s*22,171]],s)
      plate(WINE,[[64,126,142],[151,251,90],[148,221,99]],s,7)
    }
  } else {
    // Padded black bodyguard waistcoat over a red work shirt.
    shells([INK,CHARCOAL,INK,CHARCOAL],[[115,203,144],[154,211,148],[381,248,167],[419,253,167],[490,236,152]],14)
    plate(CHARCOAL,[[-173,204,152],[173,204,152],[180,441,147],[105,518,149],[-105,518,149],[-180,441,147]],1,48,42)
    for(const s of [-1,1]) {
      plate(INK,[[98,467,172],[92,609,85],[183,583,71],[186,414,148]],s,16,114)
      plate(SLATE,[[105,489,175],[102,511,168],[181,492,154],[181,475,156]],s,5,12)
      plate(INK,[[0,267,199],[181,267,157],[181,385,156],[0,385,201]],s,8,12)
      plate(CHARCOAL,[[0,334,215],[171,334,169],[171,372,166],[0,372,215]],s,4,10)
    }
    shells([WINE, RED],[[61,186,131],[94,211,149],[141,197,125]])
  }

  // Cloth balaclava on a faceted human head. The cloth follows the cheek,
  // bridge of the nose and jaw. The two lenses are cut separately.
  pivot = FACE
  const size = heavy ? 1.09 : 1
  shells([WINE,RUBY,RED,RED,RED,RED,RED,RED,RUBY],
    [[-138,47,53,43],[-123,69,76,34],[-87,86,99,19],[-46,96,111,7],
      [5,99,110,1],[55,99,113,-4],[86,89,97,-7],[113,72,79,-11],[129,48,56,-11],[135,24,27,-10]]
      .map(row=>row.map(v=>v*size)),16)
  plate(RED,[[0,2,127],[-24,-51,120],[0,-65,132],[24,-51,120]],1,23,19)
  for(const s of [-1,1]) {
    shells(RUBY,[[-39,8,12,0,98*s],[-24,13,22,0,98*s],[14,11,18,0,98*s],[23,6,16,0,98*s]],7)
    plate(RUBY,[[2,-55,137],[78,-46,94],[45,-69,116]],s,2,11)
    plate(WINE,[[9,-89,128],[64,-77,102],[39,-86,118]],s,2)
    plate(INK,[[5,18,132],[96,18,76],[91,-24,81],[70,-40,106],[27,-40,131],[10,-29,137]],s,7,12)
    plate(CHARCOAL,[[12,9,137],[88,10,88],[84,-19,93],[65,-32,115],[33,-32,135],[17,-25,141]],s,5)
    plate(SLATE,[[21,8,137],[43,8,132],[75,-24,111],[59,-27,123]],s,6)
    plate(INK,[[87,18,82],[107,15,6],[107,1,4],[86,2,87]],s,1,6)
  }
  plate(INK,[[-18,18,140],[18,18,140],[16,5,144],[-16,5,144]],1,1,12)
  if(fast) {
    // Fold the hood around the sides without obscuring the front of the face.
    shells([RUBY,RED,RED,RED], [[-122,100,68,-34],[-10,123,91,-40],[79,115,103,-35],[145,71,89,-14],[156,32,53,-28]],14)
    for(const s of [-1,1]) {
      plate(RED,[[124,-131,35],[92,65,78],[126,63,-12],[141,-98,-69]],s,11,61)
      plate(RUBY,[[0,153,0],[97,112,19],[126,64,-11],[0,91,118]],s,35,67)
    }
  }

  for(const s of [-1,1]) {
    const j = s === -1 ? 0 : SIDE
    const sleeve = (rows,colors=RED) => shells(colors,rows.map(([y,x,z,a=0,b=0])=>[y,x*bulk,z*bulk,a,b]),12)
    pivot = ARM+j
    sleeve([[-359,42,44],[-323,59,65],[-283,61,57],[-268,69,71,5],
      [-227,65,63],[-165,75,79,13],[-94,81,79],[-37,83,84],[39,65,66]])
    plate(RUBY,[[-36,-277,61],[63,-205,49],[16,-260,79]],s,9,12)
    plate(WINE,[[4,-281,74],[40,-257,68],[58,-249,52]],s,6,6)
    pivot = CAP+(s===-1?0:1)
    sleeve([[-98,74,87],[-39,88,98],[12,91,97],[46,78,89],[69,59,69,0,-18*s],[82,37,39,0,-33*s]])
    if (fast) {
      for (const y of [-67,-31]) sleeve([[y,94,103],[y+15,94,103]],SHIRT)
    }
    pivot = WRIST+j
    sleeve([[-299,42,45],[-248,45,49],[-204,54,56],[-139,65,68],
      [-84,73,74],[-51,63,69],[-26,68,72],[10,62,59],[43,49,43]])
    sleeve([[-301,46,46],[-270,49,53]],suit ? SHIRT : INK)
    sleeve([[-269,56,58],[-232,57,61]],fast ? RUBY : RED)
    plate(RUBY,[[0,-84,77],[47,-9,58],[-11,-42,76]],s,10)
    plate(WINE,[[-29,-96,68],[17,-144,70],[8,-108,78]],s,6,9)
    plate(RUBY,[[3,-215,59],[-38,-117,57],[-9,-163,71]],s,9,8)
    pivot = HAND+j
    shells([INK,CHARCOAL,INK],[[-64,36,46],[-49,51,54],[33,49,52],[55,39,43]],10)
    for(let i=0;i<4;i++) {
      const y = i*25-52
      shells([INK,CHARCOAL],[[y,34,17,43,s*4],[y+9,43,20,43,s*4],[y+24,37,18,43,s*5]],7)
    }
    shells(CHARCOAL,[[-17,13,18,19,-44*s],[16,23,25,28,-41*s],[46,14,21,23,-38*s]],8)
    pivot = THIGH+j
    const leg = (rows,colors=pants) => shells(colors,rows.map(([y,x,z,a=0])=>[y,x*(heavy?1.11:1),z*(heavy?1.16:1),a]),14)
    leg([[-502,49,58],[-477,65,71,8],[-444,74,76,6],[-393,72,79,10],[-342,77,79,13],
      [-284,82,89,12],[-132,93,102,8],[-47,104,105],[31,94,95],[86,79,73]])
    if (fast) plate(RED,[[67,-457,38],[91,-93,61],[59,-83,92],[49,-457,66]],s,8,29)
    else {
      plate(RED,[[16,-427,96],[64,-87,95],[-12,-83,114]],s,11,13)
      plate(WINE,[[-26,-340,95],[68,-221,80],[20,-309,111]],s,9,13)
      plate(WINE,[[-61,-221,99],[17,-183,127],[-33,-229,105]],s,6,16)
      plate(EDGE,[[31,-381,102],[47,-341,103],[27,-370,105]],s,2,9)
    }
    pivot = SHIN+j
    leg([[-416,62,69],[-389,64,74],[-365,69,71,-7],[-344,59,69],[-271,66,78,-8],
      [-172,74,84,-17],[-97,72,77,-12],[-58,65,68],[-22,72,77,7],[34,65,71],[62,57,66]])
    plate(fast ? RED : WINE,[[0,-73,72],[57,-32,55],[23,-57,81]],s,8,11)
    if(fast) {
      leg([[-410,66,69],[-362,67,75]],INK)
      plate(RED,[[57,-373,29],[71,-49,48],[46,-17,68],[42,-373,52]],s,8,24)
    } else {
      plate(RED,[[3,-344,76],[28,-129,77],[-19,-80,72]],s,7,14)
      plate(WINE,[[52,-307,52],[12,-341,82],[-21,-347,75]],s,9,12)
      plate(WINE,[[-46,-385,61],[45,-366,61],[-16,-393,80]],s,5,14)
    }
    pivot=BOOT+j
    shells([fast ? SHIRT : INK,CHARCOAL,INK,CHARCOAL,INK],
      [[-99,69,147,64],[-76,73,149,62],[-52,70,143,60],[-37,69,136,54],[9,58,88,17],[64,57,63]],14)
    if(fast) plate(RED,[[2,-45,202],[68,-52,97],[43,-21,116]],s,8,23)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('tint', new THREE.Uint8BufferAttribute(paint, 4, true))
  geometry.setAttribute('part', new THREE.Float32BufferAttribute(joint, 1))
  geometry.setAttribute('sway', new THREE.Float32BufferAttribute(flow, 1))
  geometry.setAttribute('border', new THREE.Float32BufferAttribute(border, 1))
  geometry.setAttribute('chip', new THREE.Float32BufferAttribute(chips, 4))
  geometry.computeVertexNormals()
  geometry.boundingSphere = new THREE.Sphere(new V(0, 1, 0), 2)
  return geometry
}

// Dry brush marks baked once. Projection follows each joint so the hatching
// stays on the cloth even while the character moves in extreme slow motion.
function makeBrush() {
  const size = 128
  const data = new Uint8Array(size*size).fill(128)
  let state = 67241
  const rand = () => (state = (Math.imul(1664525,state) + 1013904223) >>> 0) / 4294967296
  for (let i=0; i<980; i++) {
    const x = rand()*size, y = rand()*size
    const length = 2+rand()*37, width = 1+rand()**3*6
    const ink = (rand()-.52)*134
    for (let j=0; j<width; j++) {
      const end = length * (.47+rand()*.53)
      for (let k=0; k<end; k++) {
        const index = ((x+k)&127) + size*((y+j+.36*k)&127)
        data[index] = min(255,max(0,data[index]+ink*(1-k/length)))
      }
    }
  }
  const tex = new THREE.DataTexture(data,size,size,THREE.RedFormat)
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.generateMipmaps = tex.needsUpdate = true
  return tex
}
const brush = makeBrush()

// Paint is specified in display space for art direction. The key tracks the
// arena sun, with stepped shadows and a thin warm reflection on grazing edges.
function tailoring(joints, motion, impact) {
  const material = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })
  const bones = uniformArray(joints.map(j => j.matrix), 'mat4')
  const bone = bones.element(uint(attribute('part', 'float')))
  const localNormal = bone.mul(vec4(normalGeometry, 0))
  const worldNormal = varying(modelWorldMatrix.mul(localNormal).xyz)
  const viewNormal = varying(modelViewMatrix.mul(localNormal).xyz)
  material.normalNode = negateOnBackSide(viewNormal.normalize())
  material.positionNode = Fn(() => {
    // Flutter is evaluated in the upper-body frame, so the hem responds
    // immediately even when a moving character leans or twists.
    const t = attribute('sway', 'float')
    const wind = motion.x.mul(5).sub(t.mul(8))
    const flap = vec3(
      wind.sin().mul(.024).sub(motion.z.mul(.093)),
      wind.cos().mul(.021).add(motion.y.mul(.08)),
      wind.mul(1.45).sin().mul(-.022).sub(motion.y.mul(.078)),
    )
    // Every triangle retains a center and seed. During the final fraction
    // of a fall the shapes fly apart, then contract into the debris burst.
    const chip = attribute('chip', 'vec4')
    const split = smoothstep(chip.w.mul(.34).add(.22), .995, impact.y)
    const p = mix(positionGeometry.add(flap.mul(t)), chip.xyz, split.mul(split))
    const local = bone.mul(vec4(p, 1)).xyz
    const drift = localNormal.xyz.mul(chip.w.mul(.29)).add(vec3(0, .12, -.16))
    return local.add(drift.mul(split))
  })()

  material.colorNode = Fn(() => {
    const n = negateOnBackSide(worldNormal.normalize())
    const sight = cameraPosition.sub(positionWorld)
    const eye = sight.normalize()
    const sun = vec3(-.64, .71, .29).normalize()
    const key = n.dot(sun)
    const face = n.dot(eye).abs()
    const glint = n.dot(eye.add(sun).normalize())
    const tint = attribute('tint', 'vec4')
    const shadow = tint.rgb.mul(vec3(.29, .23, .34)).add(vec3(.017,.002,.033))
    const shade = smoothstep(-.22, -.2, key).mul(.51)
      .add(smoothstep(.145, .166, key).mul(.49))
    const c = mix(shadow, tint.rgb, shade).toVar()
    const p = varying(positionGeometry)
    const uv = vec2(p.x.add(p.z.mul(.63)),p.y.sub(p.z.mul(.47))).mul(2.65)
    const tintVariation = texture(brush,uv).r.sub(.5)
    c.mulAssign(tintVariation.mul(.35).add(1))
    c.addAssign(vec3(.069,.05,.045).mul(tintVariation))
    c.addAssign(vec3(.17, .08, .07).mul(smoothstep(.929, .94, glint)))
    c.addAssign(vec3(.6,.15,.09).mul(smoothstep(.06,.21,face).oneMinus()).mul(smoothstep(-.05,.45,key)))
    c.addAssign(vec3(.58,.045,.03).mul(smoothstep(.11,.27,face).oneMinus()).mul(smoothstep(.17,.72,n.x)))
    const border = attribute('border', 'float')
    const edge = border.div(fwidth(border).max(.0001))
    const width = smoothstep(2, 12, sight.length()).oneMinus()
    c.addAssign(vec3(.25, .04, .025).mul(smoothstep(.85, 1.6, edge).oneMinus()).mul(smoothstep(.05, .4, key)).mul(width))
    c.assign(mix(c, vec3(.047, .002, .022), smoothstep(.15, 1, edge).oneMinus().mul(.48).mul(width)))
    c.mulAssign(smoothstep(.065, .105, face).mul(.42).add(.58))
    c.addAssign(vec3(.69, .11, .04).mul(motion.w).mul(smoothstep(.09, .59, face).oneMinus()))
    c.addAssign(vec3(.058,.004,.006).mul(tint.a))
    return sRGBTransferEOTF(mix(c, vec3(1, .92, .63), impact.x))
  })()
  return material
}

// Two-segment inverse kinematics. The projected bend pole sets the elbow/knee
// plane, and reach is clamped to prevent effectors from detaching at full stride.
const dir = new V(), xAxis = new V(), yAxis = new V(), zAxis = new V()
const frame = new THREE.Matrix4()
function pointDown(bone, to) {
  yAxis.subVectors(bone.position, to).normalize()
  zAxis.crossVectors(xAxis, yAxis)
  bone.quaternion.setFromRotationMatrix(frame.makeBasis(xAxis, yAxis, zAxis))
}
function solve(upper, lower, tip, bend, leg) {
  const a = leg ? .451 : .313, b = leg ? .447 : .349
  dir.subVectors(tip.position, upper.position)
  const dist = dir.length()
  dir.normalize()
  const length = THREE.MathUtils.clamp(dist, .085, a + b - .002)
  const along = (length * length + a * a - b * b) / (2 * length)
  bend.addScaledVector(dir, -dir.dot(bend)).normalize()
  xAxis.crossVectors(dir, bend)
  if (leg) xAxis.negate()
  lower.position.copy(upper.position).addScaledVector(dir, along)
    .addScaledVector(bend, sqrt(max(.00001, a * a - along * along)))
  tip.position.copy(upper.position).addScaledVector(dir, length)
  pointDown(upper, lower.position)
  pointDown(lower, tip.position)
}

const pole = new V(), offset = new V()
const ease = x => x * x * (3 - 2 * x)
export function createSentinel(kind = 'ranger') {
  const fast = kind === 'runner', heavy = kind === 'warden'
  const root = new THREE.Group()
  const joints = Array.from({ length: COUNT }, () => new THREE.Object3D())
  const [hip, torso, head] = joints
  const socket = new THREE.Group()
  socket.rotation.y = PI
  joints[HAND].add(socket)
  if (!cache.has(kind)) cache.set(kind, sculpt(kind))
  const motion = uniform(new THREE.Vector4())
  const impact = uniform(new THREE.Vector2())
  const finish = tailoring(joints, motion, impact)
  const mesh = new THREE.Mesh(cache.get(kind), finish)
  root.name = kind
  root.add(mesh, joints[HAND])

  function animate({
    id = 0, time = 0, phase = 0, speed = 0, charge = 0, attack = 0,
    stun = 0, armed = true, aim = 0, death = 0, strafe = 0, melee = fast || heavy,
  } = {}) {
    const move = speed * (1 - stun) * (1 - death)
    const close = melee || !armed
    const maul = heavy && armed && melee
    // The last fifth of the wind-up is the forward swing, so first contact
    // coincides with attack = 1. The arm then follows through and returns.
    const swing = close ? ease(max(0, (charge - .78) / .22)) : 0
    const focus = ease(close ? min(1, charge / .78) : max(charge, attack)) * (1 - stun) * (1 - swing)
    const kick = close ? 0 : attack * attack
    const lunge = close ? max(swing, ease(attack)) : 0
    const arc = 4 * swing * (1 - swing)
    const follow = close ? sin(PI * attack) : 0
    const sway = cos(phase) * move
    const breath = sin(time * 3.5 + id * 2.4) * (1 - charge) * (1 - move)
    const stagger = sin(stun * PI) * .74 + stun * .36
    const fall = ease(death)
    const roll = -.07 * sway - .12 * strafe - .24 * stagger - .44 * fall + (close ? 0 : .076)
    const crouch = (close ? .09 : .026) * focus + .046 * lunge + .16 * stagger + .12 * fall
    const h = .915 - .033 * move - (fast ? .061 : 0) - crouch +
      move * .026 * cos(phase * 2) + breath * .007
    hip.position.set(.026 * sway + .06 * stagger, h, .15 * lunge - .24 * fall)
    hip.rotation.set(.065, .22 * sway - .13, .06 * sway - .14 * fall)
    torso.position.copy(hip.position)
    torso.rotation.set(
      .175 + (close ? .20 : .09) * move + .18 * lunge -
      .046 * kick - .6 * stun + .35 * stagger - 1.05 * fall,
      -.16 * sway + (maul ? -.23 - .16 * focus : close ? .10 - .73 * focus + .53 * lunge : -.16 - .13 * focus) +
      .5 * stagger + .78 * fall,
      roll, 'YXZ',
    )
    head.position.set(0, .767, .062).applyQuaternion(torso.quaternion).add(torso.position)
    head.rotation.set(.152 - aim - .23 * stun + .47 * stagger - 1.6 * fall,
      .026 * breath - .14 * focus * Number(close) + .7 * fall,
      roll * .56 - .085 * focus - .12 * kick, 'YXZ')

    const stride = sqrt(max(0, 1 - strafe * strafe))
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1, j = i * SIDE
      const thigh = joints[THIGH + j], shin = joints[SHIN + j], boot = joints[BOOT + j]
      const step = side * sway
      const lift = move * max(0, -side * sin(phase))
      thigh.position.set(.104 * side, 0, 0).applyQuaternion(hip.quaternion).add(hip.position)
      boot.position.set(
        side * ((heavy ? .252 : .21) - .12 * move) + step * .37 * strafe,
        .1 + lift * (.224 - .094 * step),
        side * (.216 * (1 - move) + .08 * (focus + lunge) * Number(close)) + step * .35 * stride,
      )
      boot.rotation.set(lift * (.62 - .52 * step), side * (.23 - .15 * move) + .45 * strafe, 0)
      solve(thigh, shin, boot, pole.set(side * (.26 + .18 * focus) + strafe * .54, 0, 1), true)

      const arm = joints[ARM + j], wrist = joints[WRIST + j], hand = joints[HAND + j]
      arm.position.set(side * (heavy ? .259 : fast ? .201 : .218), .516, 0)
        .applyQuaternion(torso.quaternion).add(torso.position)
      // Off-hand supports the front grip. In close combat the two arms move
      // opposite the feet before the raised wind-up and cross-body follow-through.
      if (!close) {
        const pitch = aim - .19 * (1 - focus) + .31 * kick
        const brace = i ? .115 : 0
        offset.set(-.12 + .057 * focus + .033 * i,
          .31 - .003 * i + .152 * focus + .064 * kick + .39 * sin(aim) + brace * sin(pitch) - .017 * sway,
          .416 + brace + .067 * focus - .119 * kick - .075 * move - .04 * sway)
        hand.rotation.set(-pitch, .025, -.16 + i * 1.27, 'YXZ')
      } else if (maul) {
        // For the heavy overhead arc, the off-hand rides the moving shaft.
        if (i === 0) {
          offset.set(-.163 + .354 * focus + .094 * lunge + .05 * sway,
            .144 + .456 * focus + .26 * lunge - .187 * follow + .026 * sway,
            .377 + .093 * lunge + .041 * arc)
          hand.rotation.set(-.58 - .90 * focus + .61 * lunge + .72 * follow,
            1.16 - 1.0 * focus - 1.06 * lunge, .88 + .14 * sway, 'YXZ')
        } else {
          const right = joints[HAND]
          offset.set(0, 0, .214).applyQuaternion(right.quaternion).add(right.position).sub(torso.position)
          hand.quaternion.copy(right.quaternion)
          hand.rotateZ(PI)
        }
      } else if (i === 0) {
        offset.set(-.344 - .17 * focus + .31 * lunge - .15 * arc + .28 * follow,
          .12 - .195 * step + .773 * focus + .31 * lunge - .116 * follow,
          .168 - .34 * step - .257 * focus + .58 * lunge + .19 * arc)
        hand.rotation.set(armed ? -1.03 - .49 * focus + 1.01 * lunge + .58 * follow : -.35,
          -.8 - .56 * focus + .83 * lunge + .93 * follow, .04 - .6 * focus, 'YXZ')
      } else {
        offset.set(.35 + .18 * focus + .16 * lunge, .14 - .193 * step + .31 * focus,
          .19 - .36 * step + .28 * focus - .39 * lunge)
        hand.rotation.set(-.46, -.2, -.58)
      }
      hand.position.copy(offset).add(torso.position)
      if (stun || fall) {
        hand.position.lerp(offset.set(.84 * side, h + .69 * stun - .08 * stagger + .92 * fall,
          -.09 + .37 * fall), min(1, stun + stagger + fall))
      }
      solve(arm, wrist, hand, pole.set(side * (.39 + .28 * focus + .26 * fall), -.89, -.6), false)
      // The sleeve head follows the shoulder but not the axial twist of
      // the arm, preventing it from rolling over during the support gesture.
      const cap = joints[CAP + i]
      cap.position.copy(arm.position)
      offset.subVectors(wrist.position, arm.position)
      cap.rotation.set(-.82 * offset.z, .64 * torso.rotation.y, roll * .47 + 1.5 * offset.x, 'YXZ')
    }
    for (const j of joints) j.updateMatrix()
    motion.value.set(time + id * .36, move, strafe, focus)
    impact.value.set(max(stun ** 12 * .62, death ? .31 + .52 * death : 0), death)
  }
  animate()
  return { root, socket, animate }
}
