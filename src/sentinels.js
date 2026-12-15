import * as THREE from 'three/webgpu'
import {
  Fn, attribute, uniformArray, uniform, uint, vec3, vec4, mix, smoothstep, fwidth,
  positionGeometry, normalGeometry, modelWorldMatrix, modelViewMatrix, varying,
  negateOnBackSide, cameraPosition, positionWorld, sRGBTransferEOTF,
} from 'three/tsl'

// Each rigid part is authored around its pivot in mm. One shared geometry per
// silhouette, one set of joint transforms (and one draw call) per automaton.
const { sin, cos, PI, max, min, sqrt } = Math
const V = THREE.Vector3
const HIP = 0, CHEST = 1, FACE = 2
const ARM = 3, WRIST = 4, HAND = 5, THIGH = 6, SHIN = 7, BOOT = 8
const SIDE = 6, CAP = 15, COUNT = 17
const cache = new Map()
const INK = 0x161329, STEEL = 0x353048, BLUE = 0x6f6580
const WINE = 0x951734, RUBY = 0xcc1f2d, RED = 0xff4026, EDGE = 0xff8950
const GOLD = 0xf9aa45, BRASS = 0xad5c29, IVORY = 0xffea9d
const LIGHT = 0xfffaaf, EMBER = 0xff6921

function sculpt(kind) {
  const heavy = kind === 'warden', fast = kind === 'runner'
  const pos = [], paint = [], joint = [], flow = [], border = [], chips = []
  let pivot = 0
  function vertex([x, y, z, t = 0], color) {
    pos.push(x / 1000, y / 1000, z / 1000)
    joint.push(pivot)
    flow.push(t)
    paint.push(color >> 16, (color >> 8) & 255, color & 255,
      color === LIGHT || color === EMBER ? 255 : 0)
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
  function bridge(color, a, b) {
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length
      tri(color, a[j], a[k], b[k], 2)
      tri(color, a[j], b[k], b[j], 0)
    }
  }
  // Stack cross-sections, from bottom to top. A sixth value on each row
  // raises/lowers the foremost corner to make the folded breastplate shapes.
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
      if (prev) bridge(tint, prev, band)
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
  function seal(x, y, z, r, colors) {
    let prev
    const n = 12
    colors.forEach(([color, size], i) => {
      const ring = []
      for (let j = 0; j < n; j++) {
        const a = 2 * PI * j / n
        ring.push([x + r * size * cos(a), y + r * size * sin(a), z + i * 3])
      }
      if (prev) bridge(color, prev, ring)
      prev = ring
    })
    for (let j = 0; j < n; j++) tri(colors[0][0], prev[j], prev[(j + 1) % n], [x, y, z + 3 * colors.length])
  }
  // A scarf cut into two independently fluttering, pointed streamers.
  function streamer(side, length, width, color) {
    const count = 20
    let a, b, c
    for (let i = 0; i <= count; i++) {
      const t = i / count
      const x = side * (105 + t * length * .71 + 44 * sin(6 * t))
      const y = 630 - length * (.85 * t + .09 * sin(t * 5))
      const z = -112 - t * length * .52
      const w = width * (1 - .6 * t) * (i === count ? .03 : 1)
      const u = [x - w, y - side * w, z - 15, t]
      const v = [x, y, z + sin(t * 10) * 27, t]
      const h = [x + w, y + side * w, z + 15, t]
      if (i) {
        tri(color, a, b, v)
        tri(color, a, v, u)
        tri(color === GOLD ? EDGE : WINE, b, c, h)
        tri(color === GOLD ? EDGE : WINE, b, h, v)
      }
      a = u
      b = v
      c = h
    }
  }

  // Hip and belt, floating side skirts and the concentric escapement.
  shells([INK, STEEL, INK], [[-95, 95, 75], [-25, 180, 111], [49, 158, 106], [97, 144, 98]])
  shells([BRASS, INK, GOLD], [[31, 161, 110], [39, 175, 116], [81, 169, 112], [89, 157, 105]])
  seal(0, 58, 114, 42, [[LIGHT, 1], [GOLD, .82], [INK, .45]])
  for (const s of [-1, 1]) {
    plate(INK, [[56, 34, 126], [167, 44, 101], [231, -92, 106], [119, -142, 151]], s, 16, 170)
    plate(RUBY, [[64, 29, 133], [162, 44, 105], [223, -80, 112], [124, -122, 157]], s, 18)
    plate(GOLD, [[72, 21, 136], [93, 8, 144], [145, -97, 168], [125, -111, 164]], s)
  }

  pivot = CHEST
  const span = heavy ? 266 : fast ? 193 : 220
  shells([INK, STEEL, INK, STEEL], [[31, 135, 95], [142, 133, 83], [284, 164, 109], [505, span, 119], [594, 116, 97]])
  for (let i = 0; i < 3; i++) {
    const y = 116 + 62 * i, w = 147 + 14 * i
    shells([INK, i === 0 ? STEEL : WINE, i === 0 ? BLUE : RUBY], [[y, w - 13, 99, 0, 0, -20], [y + 14, w, 113, 0, 0, -21], [y + 48, w + 3, 117, 0, 0, -11], [y + 56, w - 11, 100]])
  }
  shells([INK, RUBY, RED, EDGE], [[272, 164, 112], [310, span - 9, 147], [469, span + 14, 151], [544, span - 15, 130], [566, 132, 101]], 12)
  for (const s of [-1, 1]) {
    plate(WINE, [[0, 259, 136], [span, 393, 83], [span, 526, 63], [0, 501, 158]], s, 39)
    plate(RED, [[3, 323, 172], [span - 7, 408, 101], [span + 4, 537, 54], [60, 518, 156], [4, 454, 179]], s, 22, 41)
    plate(heavy ? GOLD : EDGE, [[8, 353, 183], [span - 16, 434, 121], [span - 9, 461, 118], [46, 395, 181]], s, 16)
    plate(heavy ? IVORY : GOLD, [[11, 294, 163], [span - 12, 395, 95], [span - 12, 406, 104], [11, 306, 171]], s)
    plate(heavy ? GOLD : WINE, [[70, 525, 161], [span - 14, 536, 73], [span - 29, 507, 96], [80, 483, 176]], s, 13, 30)
  }
  seal(0, 451, 175, heavy ? 88 : 62, [[LIGHT, 1], [BRASS, .94], [GOLD, .83], [INK, .65], [EMBER, .49]])
  plate(INK, [[0, 492, 197], [28, 451, 197], [0, 410, 197], [-28, 451, 197]])
  plate(LIGHT, [[0, 477, 199], [13, 451, 199], [0, 425, 199], [-13, 451, 199]])
  shells([STEEL, INK, BRASS], [[555, 83, 80], [628, 66, 65], [688, 69, 65], [717, 79, 73]])
  shells([WINE, fast ? BRASS : RUBY, fast ? GOLD : RED, fast ? IVORY : EDGE], [[529, 132, 132, 0, 0, -7], [568, 181, 141, 0, 0, -36], [616, 177, 149, 0, 0, -41], [693, 161, 119, 0, 0, -65], [708, 141, 116, 0, 0, -62]], 12)
  streamer(1, fast ? 912 : 640, fast ? 70 : 86, fast ? GOLD : RED)
  streamer(heavy ? -1 : 1, heavy ? 650 : 427, 45, heavy ? RED : GOLD)

  // Armored, sharply raked mask. Each silhouette gets a different crown.
  pivot = FACE
  shells([INK, STEEL, INK, RUBY, RED], [[-132, 49, 76, 12], [-84, 91, 104], [-29, 111, 118], [63, 111, 121], [124, 78, 93, -12], [143, 40, 62, -18]], 12)
  for (const s of [-1, 1]) {
    shells([WINE, RED, GOLD], [[-59, 12, 45, -19, 102 * s], [-19, 24, 66, -12, 106 * s], [53, 23, 63, -13, 106 * s], [77, 12, 35, -34, 104 * s]], 8)
    plate(heavy ? GOLD : RED, [[0, 148, 32], [81, 116, 49], [117, 51, 61], [97, 23, 112], [0, -6, 168]], s, 31, 28)
    plate(IVORY, [[0, 3, 167], [99, 32, 112], [96, 22, 115], [0, -9, 169]], s)
    plate(INK, [[0, -4, 162], [105, 23, 104], [100, -38, 102], [0, -73, 151]], s, 6, 36)
    plate(EMBER, [[0, -11, 169], [99, 18, 111], [72, -22, 134], [0, -59, 165]], s, 3)
    plate(LIGHT, [[0, -20, 171], [94, 10, 118], [61, -17, 144], [0, -45, 170]], s, 2)
    plate(RED, [[0, -65, 166], [96, -16, 119], [85, -94, 87], [0, -158, 132]], s, 8, 37)
    plate(WINE, [[0, -72, 171], [64, -42, 138], [16, -130, 151]], s)
    if (fast || heavy) {
      const tip = heavy ? 193 : 91
      plate(heavy ? GOLD : RED, [[62, 56, 106], [157, tip, -130], [117, -26, 24]], s, 19, 45)
    }
  }
  plate(GOLD, [[0, 158, 43], [17, 92, 127], [0, 4, 174], [-17, 92, 127]], 1, 23)
  plate(GOLD, [[0, -62, 175], [9, -78, 172], [0, -151, 140], [-9, -78, 172]])
  if (fast) {
    shells([WINE, RED, EDGE], [[90, 49, 115, -24], [145, 35, 139, -60], [181, 20, 121, -132], [198, 4, 20, -265]], 6)
  }

  for (const s of [-1, 1]) {
    const j = s === -1 ? 0 : SIDE
    const mass = heavy ? 1.23 : fast ? .89 : 1
    pivot = ARM + j
    shells([INK, STEEL, INK], [[-342, 55, 53], [-271, 59, 56], [-99, 76, 70], [42, 81, 80]])
    shells([BRASS, RED, WINE], [[-260, 66, 71], [-244, 77, 78], [-136, 91, 91], [-87, 82, 79]])
    shells(GOLD, [[-287, 64, 61], [-278, 66, 62]])
    // Overlapping pauldrons terminate in a swept-back fin on the wardens.
    pivot = CAP + (s === -1 ? 0 : 1)
    const w = 141 * mass, off = s * (heavy ? 48 : 24)
    shells([INK, heavy ? GOLD : BRASS, WINE, RED, EDGE], [[-124, w - 12, w - 19, 0, off, 25], [-102, w + 14, w + 4, 0, off, 25], [-85, w + 11, w + 3, 0, off, 25], [-56, w, w, 0, off, 25], [82, w - 35, w - 23, 0, off], [107, w - 85, w - 51, 0, off]], 12)
    plate(heavy ? GOLD : RED, [[4, 36, w], [91, 87, w - 47], [145, 56, w - 61], [149, -17, w - 44], [76, -96, w + 19], [10, -44, w + 16]], s, 25, 47)
    plate(heavy ? IVORY : GOLD, [[37, 31, w + 20], [73, 66, w + 8], [109, 39, w - 2], [78, -46, w + 20]], s, 8)
    plate(heavy ? RED : WINE, [[48, 32, w + 25], [74, 54, w + 15], [98, 36, w + 12], [79, -14, w + 29]], s, 3)
    if (heavy) {
      plate(RED, [[116, 31, 104], [145, 178, -48], [247, 104, -57], [236, -82, 21]], s, 29, 111)
      plate(GOLD, [[146, 185, -40], [247, 108, -54], [236, 76, -22], [143, 162, 3]], s, 4, 8)
    }
    pivot = WRIST + j
    shells([STEEL, INK, BLUE], [[-300, 47, 46], [-158, 62, 63], [-41, 73, 70], [26, 63, 57]])
    shells([BRASS, GOLD, RUBY, RED, INK], [[-258, 60, 60], [-248, 68, 65], [-227, 66, 68], [-103, 86 * mass, 80 * mass], [-54, 82 * mass, 80 * mass], [-37, 73, 68]])
    plate(RED, [[0, -236, 69], [71 * mass, -110, 56], [48, -21, 61], [-48, -21, 61], [-71 * mass, -110, 56]], s, 58, 27)
    plate(GOLD, [[0, -221, 86], [15, -132, 118], [0, -51, 79], [-15, -132, 118]], s, 19)
    pivot = HAND + j
    shells([INK, STEEL, INK], [[-68, 40, 50], [-54, 56, 64], [35, 56, 59], [64, 45, 51]], 8)
    for (let i = 0; i < 4; i++) {
      const y = i * 28 - 58
      shells([WINE, RED], [[y, 35, 19, 52, 8 * s], [y + 8, 49, 23, 51, s * 7], [y + 24, 44, 21, 51, s * 6]], 6)
    }
    shells(STEEL, [[-28, 17, 23, 18, -45 * s], [22, 25, 26, 24, -47 * s], [43, 16, 22, 25, -43 * s]], 6)

    pivot = THIGH + j
    shells([STEEL, INK, STEEL, INK], [[-482, 57, 59], [-406, 77, 78], [-239, 86, 87], [-91, 94, 89], [30, 79, 82]])
    shells([WINE, heavy ? RUBY : WINE, RED], [[-330, 92, 84, 0, 8 * s, -20], [-317, 99, 99, 0, 9 * s, -18], [-119, 111, 111, 0, 6 * s], [-102, 95, 97, 0, 6 * s]])
    plate(RED, [[6, -363, 99], [105, -279, 45], [117, -101, 32], [-49, -98, 114]], s, 39, 38)
    plate(heavy ? GOLD : EDGE, [[12, -335, 112], [40, -279, 124], [68, -134, 103], [44, -151, 116]], s, 9)
    shells(GOLD, [[-381, 87, 83], [-368, 90, 85]])
    pivot = SHIN + j
    shells([INK, STEEL, INK], [[-453, 63, 63], [-231, 75, 80, -20], [-72, 78, 77], [39, 65, 71]])
    shells([BRASS, RED, RUBY, WINE], [[-376, 64, 76], [-354, 74, 83], [-135, 93, 105, -17], [-88, 86, 96, -12], [-62, 77, 78]])
    plate(RED, [[-42, -337, 70], [0, -404, 91], [47, -318, 70], [80, -106, 62], [0, -44, 111], [-73, -105, 72]], s, 47, 35)
    plate(GOLD, [[0, -341, 114], [17, -157, 148], [0, -116, 141], [-16, -157, 148]], s, 8)
    plate(heavy ? GOLD : RED, [[0, -146, 147], [93, -51, 85], [72, 62, 79], [0, 89, 102], [-72, 62, 79], [-93, -51, 85]], s, 51, 54)
    plate(heavy ? IVORY : EDGE, [[-66, 55, 95], [0, 86, 109], [66, 55, 95], [0, 62, 123]], s, 8)
    pivot = BOOT + j
    shells([INK, STEEL, INK, RUBY, STEEL], [[-99, 78, 151, 62], [-77, 87, 159, 61], [-64, 85, 155, 60], [-30, 79, 146, 55], [16, 69, 79, 0], [57, 61, 61]], 10)
    shells([WINE, RED], [[-68, 74, 74, 144], [-28, 76, 63, 144], [-7, 61, 45, 119]], 8)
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

// Paint is specified in display space for art direction. The key tracks the
// arena sun, with stepped shadows and a thin warm reflection on grazing edges.
function lacquer(joints, motion, impact) {
  const material = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })
  const bones = uniformArray(joints.map(j => j.matrix), 'mat4')
  const bone = bones.element(uint(attribute('part', 'float')))
  const localNormal = bone.mul(vec4(normalGeometry, 0))
  const worldNormal = varying(modelWorldMatrix.mul(localNormal).xyz)
  const viewNormal = varying(modelViewMatrix.mul(localNormal).xyz)
  material.normalNode = negateOnBackSide(viewNormal.normalize())
  material.positionNode = Fn(() => {
    // Flutter is evaluated in the upper-body frame, so the ribbon responds
    // immediately even when a moving character leans or twists.
    const t = attribute('sway', 'float')
    const wind = motion.x.mul(5).sub(t.mul(8))
    const flap = vec3(
      wind.sin().mul(.09).sub(motion.z.mul(.25)),
      wind.cos().mul(.12).add(motion.y.mul(.56)),
      wind.mul(1.45).sin().mul(-.09).sub(motion.y.mul(.35)),
    )
    // Every triangle retains a center and seed. During the final fraction
    // of a fall the plates fly apart, then contract into the debris burst.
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
    const sun = vec3(-12, 15, -5).normalize()
    const key = n.dot(sun)
    const face = n.dot(eye).abs()
    const glint = n.dot(eye.add(sun).normalize())
    const tint = attribute('tint', 'vec4')
    const shadow = tint.rgb.mul(vec3(.58, .37, .61)).add(vec3(.044, .019, .096))
    const shade = smoothstep(-.8, .3, key).mul(.16)
      .add(smoothstep(-.37, -.32, key).mul(.35))
      .add(smoothstep(.22, .27, key).mul(.49))
    const c = mix(shadow, tint.rgb, shade).toVar()
    c.addAssign(vec3(.30, .24, .19).mul(smoothstep(.935, .94, glint)))
    c.addAssign(vec3(.57, .39, .24).mul(smoothstep(.04, .51, face).oneMinus()).mul(smoothstep(-.05, .45, key)))
    c.addAssign(vec3(.17, .10, .16).mul(smoothstep(.1, .28, face).oneMinus()).mul(smoothstep(.12, .68, n.x)))
    const border = attribute('border', 'float')
    const edge = border.div(fwidth(border).max(.0001))
    const width = smoothstep(2, 12, sight.length()).oneMinus()
    c.addAssign(vec3(.24, .18, .13).mul(smoothstep(.85, 1.6, edge).oneMinus()).mul(smoothstep(.05, .4, key)).mul(width))
    c.assign(mix(c, vec3(.068, .04, .105), smoothstep(.15, 1, edge).oneMinus().mul(.84).mul(width)))
    c.mulAssign(smoothstep(.065, .105, face).mul(.42).add(.58))
    c.addAssign(vec3(.65, .31, .12).mul(motion.w).mul(smoothstep(.09, .59, face).oneMinus()))
    c.assign(mix(c, tint.rgb.add(vec3(.61, .45, .32).mul(motion.w)), tint.a))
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
  const finish = lacquer(joints, motion, impact)
  const mesh = new THREE.Mesh(cache.get(kind), finish)
  root.name = kind
  root.add(mesh, joints[HAND])

  function animate({
    time = 0, phase = 0, speed = 0, charge = 0, attack = 0,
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
    const breath = sin(time * 3.5) * (1 - charge) * (1 - move)
    const stagger = sin(stun * PI) * .74 + stun * .36
    const fall = ease(death)
    const roll = -.07 * sway - .12 * strafe - .24 * stagger - .44 * fall
    const crouch = (close ? .09 : .026) * focus + .046 * lunge + .16 * stagger + .12 * fall
    const h = .965 - .056 * move - (fast ? .046 : 0) - crouch +
      move * .026 * cos(phase * 2) + breath * .007
    hip.position.set(.026 * sway + .06 * stagger, h, .15 * lunge - .24 * fall)
    hip.rotation.set(.065, .22 * sway - .13, .06 * sway - .14 * fall)
    torso.position.copy(hip.position)
    torso.rotation.set(
      .072 + (close ? .29 : .12) * move + .18 * lunge -
      .046 * kick - .6 * stun + .35 * stagger - 1.05 * fall,
      -.16 * sway + (maul ? -.23 - .16 * focus : close ? .10 - .73 * focus + .53 * lunge : -.16 - .13 * focus) +
      .5 * stagger + .78 * fall,
      roll, 'YXZ',
    )
    head.position.set(0, .824, .052).applyQuaternion(torso.quaternion).add(torso.position)
    head.rotation.set(-aim - .23 * stun + .47 * stagger - 1.6 * fall,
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
        side * ((heavy ? .24 : .204) - .077 * move) + step * .37 * strafe,
        .1 + lift * (.224 - .094 * step),
        side * (.159 * (1 - move) + .1 * (focus + lunge) * Number(close)) + step * .35 * stride,
      )
      boot.rotation.set(lift * (.62 - .52 * step), side * (.23 - .15 * move) + .45 * strafe, 0)
      solve(thigh, shin, boot, pole.set(side * (.26 + .18 * focus) + strafe * .54, 0, 1), true)

      const arm = joints[ARM + j], wrist = joints[WRIST + j], hand = joints[HAND + j]
      arm.position.set(side * (heavy ? .304 : fast ? .222 : .25), .516, 0)
        .applyQuaternion(torso.quaternion).add(torso.position)
      // Off-hand braces a ranged relic. In close combat the two arms move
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
      // The floating shell follows the shoulder but not the axial twist of
      // the arm, preventing it from rolling over during the support gesture.
      const cap = joints[CAP + i]
      cap.position.copy(arm.position)
      offset.subVectors(wrist.position, arm.position)
      cap.rotation.set(-.82 * offset.z, .64 * torso.rotation.y, roll * .47 + 1.5 * offset.x, 'YXZ')
    }
    for (const j of joints) j.updateMatrix()
    motion.value.set(time, move, strafe, focus)
    impact.value.set(max(stun ** 12 * .62, death ? .31 + .52 * death : 0), death)
  }
  animate()
  return { root, socket, animate }
}
