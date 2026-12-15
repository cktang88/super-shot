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
const INK = 0x08030c, STEEL = 0x190714, BLUE = 0x400817
const WINE = 0x810219, RUBY = 0xd30715, RED = 0xff160e, EDGE = 0xff5244
const LIGHT = 0xfffbe8, EMBER = 0xff5824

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
  // Asymmetric, folded mantle. The front face is lacquer red, cut back to
  // deep burgundy in the folds. Each pointed hem follows the moving back.
  function mantle(side, width, drop, sweep, high) {
    const panels = 8
    let last
    for (let j = 0; j <= 14; j++) {
      const t = j / 14
      const row = []
      for (let i = 0; i <= panels; i++) {
        const f = i / panels
        const scallop = (i % 2 ? -1 : 1)
        const x = 76 + 226 * f + t * (sweep + f * width) + 54 * sin(t * 6)
        const y = 616 + 98 * f - drop * t + high * sin(t * 4.6) +
          t ** 3 * (78 * scallop + 150 * sin(f * 9)) + 29 * sin(4 * f + t * 12)
        const z = -134 - t * (414 + 98 * f) + (46 + 45 * t) * scallop
        row.push([x * side, y, z, t])
        if (i && last) {
          const shade = i === 8 ? RED : i % 2 ? WINE : i % 4 ? RUBY : RED
          tri(shade, last[i-1], last[i], row[i-1])
          tri(shade, last[i], row[i], row[i-1])
        }
      }
      last = row
    }
  }
  // Split wind-whipped tails behind the high collar.
  function scarf(side, length, width, height) {
    let a, b, c
    for (let i = 0; i <= 24; i++) {
      const t = i / 24
      const x = side * (104 + length * t)
      const y = 646 + height * t + 80 * sin(6 * t + .5) + 34 * sin(t * 12)
      const z = -96 - t * length * .63
      const w = width * (1 - .25 * t) * min(1, (1 - t) * 4)
      const u = [x - side * w, y + w, z, t]
      const v = [x, y, z + cos(t * 10) * 36, t]
      const h = [x + side * w, y - w, z - 35, t]
      if (i) {
        tri(RED, a, b, v)
        tri(RED, a, v, u)
        tri(RUBY, b, c, h)
        tri(RUBY, b, h, v)
      }
      a = u
      b = v
      c = h
    }
  }

  // Layered high-waisted coat.
  shells([INK, STEEL, INK], [[-95, 95, 75], [-25, 180, 111], [49, 158, 106], [97, 144, 98]])
  shells([WINE, INK, WINE], [[31, 161, 110], [39, 175, 116], [81, 169, 112], [89, 157, 105]])
  for (const s of [-1, 1]) {
    plate(INK, [[56, 34, 126], [167, 44, 101], [239, -92, 106], [119, -142, 151]], s, 16, 170)
    plate(RUBY, [[64, 29, 133], [162, 44, 105], [263, -174, 112], [134, -122, 157]], s, 18)
  }

  pivot = CHEST
  const span = heavy ? 308 : fast ? 212 : 255
  shells([INK, STEEL, INK, STEEL], [[31, 135, 95], [142, 146, 94], [284, 181, 119], [505, span, 119], [594, 116, 97]])
  shells([RUBY, WINE, STEEL], [[89, 136, 99], [157, 162, 130, 0, 0, -41], [269, 187, 151, 0, 0, -54], [305, 169, 134]],12)
  shells([INK, RUBY, RED, EDGE], [[237, 172, 124], [297, span - 9, 147], [469, span + 14, 151], [544, span - 15, 130], [566, 132, 101]], 12)
  for (const s of [-1, 1]) {
    plate(WINE, [[0, 201, 162], [span, 393, 83], [span, 526, 63], [0, 501, 158]], s, 39)
    plate(RED, [[3, 274, 187], [span - 7, 408, 109], [span + 4, 537, 54], [60, 518, 156], [4, 454, 179]], s, 23, 41)
    plate(INK, [[0, 342, 226], [span - 16, 479, 116], [63, 399, 209]], s)
  }
  shells(INK, [[555, 83, 80], [737, 79, 73]])
  shells([WINE, RUBY, RED, EDGE], [[462, 177, 163, 0, 0, -11], [512, 252, 185, 0, 0, -81], [641, 219, 196, 0, 0, -69], [754, 197, 182, 0, 0, -112], [763, 162, 147, 0, 0, -109]], 12)
  for (const s of [-1, 1]) {
    plate(s === 1 ? RED : RUBY, [[-71, 453, 196], [216, 657, 118], [221, 742, 84], [3, 615, 206]],s,36,36)
  }
  if (heavy) {
    mantle(-1, 292, 979, 11, 25)
    mantle(1, 294, 1073, 13, 11)
  } else if (fast) {
    scarf(-1, 721, 65, -525)
    scarf(-1, 999, 98, -275)
  } else {
    mantle(1, 135, 836, 252, 80)
    scarf(1, 825, 98, -173)
  }

  // The angular hood frames an unbroken dark mask with two luminous slits.
  pivot = FACE
  shells([INK, STEEL, INK, RUBY, RED], [[-147, 59, 86, 12], [-84, 104, 115], [-27, 128, 140], [88, 135, 139], [157, 89, 99, -12], [180, 40, 69, -18]], 12)
  for (const s of [-1, 1]) {
    plate(INK, [[0, 81, 186], [139, 84, 105], [122, -62, 121], [0, -147, 163]],s,9,123)
    plate(RED, [[0, 186, 34], [111, 137, 56], [150, 57, 109], [0, 4, 215]], s, 43, 163)
    plate(RUBY, [[113, 134, 61], [177, -43, 51], [89, -161, 112], [118, 44, 147]],s,16,144)
    plate(EMBER, [[8, -23, 200], [128, 34, 138], [74, -33, 173], [14, -57, 199]],s,5)
    plate(LIGHT, [[10, -25, 207], [125, 32, 145], [61, -31, 188], [15, -47, 203]],s,2)
    plate(WINE, [[1, -91, 191], [117, -37, 140], [95, -126, 126], [0, -159, 169]],s,12,16)
    if (fast || heavy) {
      const tip = heavy ? 262 : 142
      plate(RED, [[69, 82, 135], [heavy ? 168 : 235, tip, -154], [136, -34, 39]],s,21,61)
    }
  }
  if (fast) {
    shells([WINE, RED, EDGE], [[120, 55, 115, -24], [156, 35, 139, -60], [215, 20, 121, -132], [249, 4, 20, -265]], 6)
  }

  for (const s of [-1, 1]) {
    const j = s === -1 ? 0 : SIDE
    const mass = heavy ? 1.37 : fast ? .98 : 1.13
    pivot = ARM + j
    shells([INK, STEEL, INK], [[-342, 55, 53], [-271, 59, 56], [-99, 76, 70], [42, 81, 80]])
    shells([WINE, RED, WINE], [[-260, 66, 71], [-244, 77, 78], [-136, 91, 91], [-87, 82, 79]])
    // Overlapping pauldrons terminate in a swept-back fin on the wardens.
    pivot = CAP + (s === -1 ? 0 : 1)
    const w = 149 * mass, off = s * (heavy ? 45 : 30)
    shells([INK, WINE, RUBY, RED, EDGE], [[-172, w + 9, w - 18, 0, off, 37], [-126, w + 33, w + 4, 0, off, 35], [-69, w + 17, w + 3, 0, off, 27], [36, w, w, 0, off, 25], [109, w - 36, w - 26, 0, off], [128, w - 89, w - 53, 0, off]], 8)
    plate(RED, [[-70, 46, w - 22], [99, 137, w - 47], [w + 53, -116, w - 114], [45, -71, w + 37]], s, 26, 97)
    if (heavy) {
      plate(RED, [[-15, 48, 161], [153, 237, -36], [303, 117, -29], [257, -83, 46]], s, 43, 139)
    }
    pivot = WRIST + j
    shells([STEEL, INK, BLUE], [[-300, 47, 46], [-158, 62, 63], [-41, 73, 70], [26, 63, 57]])
    shells([WINE, RUBY, RUBY, RED, INK], [[-258, 60, 60], [-248, 68, 65], [-227, 66, 68], [-103, 86 * mass, 80 * mass], [-54, 82 * mass, 80 * mass], [-37, 73, 68]])
    plate(RED, [[0, -236, 69], [71 * mass, -110, 56], [48, -21, 61], [-48, -21, 61], [-71 * mass, -110, 56]], s, 58, 27)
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
    pivot = SHIN + j
    shells([INK, STEEL, INK], [[-453, 63, 63], [-231, 75, 80, -20], [-72, 78, 77], [39, 65, 71]])
    shells([WINE, RED, RUBY, WINE], [[-376, 64, 76], [-354, 74, 83], [-135, 93, 105, -17], [-88, 86, 96, -12], [-62, 77, 78]])
    plate(RED, [[-42, -337, 70], [0, -404, 91], [47, -318, 70], [80, -106, 62], [0, -44, 111], [-73, -105, 72]], s, 47, 35)
    plate(heavy ? RED : RUBY, [[0, -135, 126], [78, -51, 89], [65, 57, 76], [0, 87, 109], [-65, 57, 76], [-78, -51, 89]], s, 39, 55)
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
      wind.cos().mul(.082).add(motion.y.mul(.33)),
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
    const sun = vec3(-.55, .72, .45).normalize()
    const key = n.dot(sun)
    const face = n.dot(eye).abs()
    const glint = n.dot(eye.add(sun).normalize())
    const tint = attribute('tint', 'vec4')
    const shadow = tint.rgb.mul(vec3(.245, .079, .15)).add(vec3(.017,.002,.033))
    const shade = smoothstep(-.23, -.205, key).mul(.51)
      .add(smoothstep(.11, .135, key).mul(.49))
    const c = mix(shadow, tint.rgb, shade).toVar()
    c.addAssign(vec3(.44, .23, .17).mul(smoothstep(.964, .972, glint)))
    c.addAssign(vec3(.6,.15,.09).mul(smoothstep(.06,.21,face).oneMinus()).mul(smoothstep(-.05,.45,key)))
    c.addAssign(vec3(.96,.065,.04).mul(smoothstep(.11,.27,face).oneMinus()).mul(smoothstep(.17,.72,n.x)))
    const border = attribute('border', 'float')
    const edge = border.div(fwidth(border).max(.0001))
    const width = smoothstep(2, 12, sight.length()).oneMinus()
    c.addAssign(vec3(.43, .07, .035).mul(smoothstep(.85, 1.6, edge).oneMinus()).mul(smoothstep(.05, .4, key)).mul(width))
    c.assign(mix(c, vec3(.047, .002, .022), smoothstep(.15, 1, edge).oneMinus().mul(.84).mul(width)))
    c.mulAssign(smoothstep(.065, .105, face).mul(.42).add(.58))
    c.addAssign(vec3(.69, .11, .04).mul(motion.w).mul(smoothstep(.09, .59, face).oneMinus()))
    c.assign(mix(c, tint.rgb.add(vec3(.65, .52, .25).mul(motion.w.add(1))), tint.a))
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
    const roll = -.07 * sway - .12 * strafe - .24 * stagger - .44 * fall
    const crouch = (close ? .09 : .026) * focus + .046 * lunge + .16 * stagger + .12 * fall
    const h = .915 - .033 * move - (fast ? .061 : 0) - crouch +
      move * .026 * cos(phase * 2) + breath * .007
    hip.position.set(.026 * sway + .06 * stagger, h, .15 * lunge - .24 * fall)
    hip.rotation.set(.065, .22 * sway - .13, .06 * sway - .14 * fall)
    torso.position.copy(hip.position)
    torso.rotation.set(
      .143 + (close ? .23 : .09) * move + .18 * lunge -
      .046 * kick - .6 * stun + .35 * stagger - 1.05 * fall,
      -.16 * sway + (maul ? -.23 - .16 * focus : close ? .10 - .73 * focus + .53 * lunge : -.16 - .13 * focus) +
      .5 * stagger + .78 * fall,
      roll, 'YXZ',
    )
    head.position.set(0, .824, .092).applyQuaternion(torso.quaternion).add(torso.position)
    head.rotation.set(.047 - aim - .23 * stun + .47 * stagger - 1.6 * fall,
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
        side * ((heavy ? .291 : .263) - .12 * move) + step * .37 * strafe,
        .1 + lift * (.224 - .094 * step),
        side * (.216 * (1 - move) + .08 * (focus + lunge) * Number(close)) + step * .35 * stride,
      )
      boot.rotation.set(lift * (.62 - .52 * step), side * (.23 - .15 * move) + .45 * strafe, 0)
      solve(thigh, shin, boot, pole.set(side * (.26 + .18 * focus) + strafe * .54, 0, 1), true)

      const arm = joints[ARM + j], wrist = joints[WRIST + j], hand = joints[HAND + j]
      arm.position.set(side * (heavy ? .339 : fast ? .237 : .28), .516, 0)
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
    motion.value.set(time + id * .36, move, strafe, focus)
    impact.value.set(max(stun ** 12 * .62, death ? .31 + .52 * death : 0), death)
  }
  animate()
  return { root, socket, animate }
}
