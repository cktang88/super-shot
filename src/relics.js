import * as THREE from 'three'

const { sin, cos, PI } = Math
const half = PI / 2, tau = PI * 2
const V = THREE.Vector3
const material = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
const cache = new Map()
const palettes = {
  ink: ['080913', '0d1021', '12162b', '22243a', '353c54'],
  steel: ['101428', '1d2541', '344362', '556881', 'a3b4c0'],
  azure: ['132540', '114263', '14647a', '239ca1', '65e8d5'],
  ivory: ['594555', 'a18175', 'd7bb99', 'f3dfb9', 'fff5d8'],
  bronze: ['37172b', '783534', 'ae583a', 'dd874d', 'ffc26f'],
  gold: ['612534', 'a14830', 'd27c39', 'ffc565', 'fff3bd'],
  light: ['efb257', 'ffca76', 'fff0bf', 'ffffd8', 'ffffff'],
  glow: ['028c9d', '01d8d2', '2effea', '87fff6', 'dcffff'],
  glass: ['0b314e', '035777', '008e9a', '1de9d7', 'b1fffd'],
  red: ['50172c', '9d1f27', 'e43e21', 'ff6532', 'ff9351'],
  leather: ['100f20', '1d1928', '302435', '483240', '694846'],
  skin: ['612738', 'a54637', 'cf6944', 'f99a63', 'ffcb8b'],
}
for (const [key, ramp] of Object.entries(palettes)) palettes[key] = ramp.map(hex => new THREE.Color('#' + hex))

// Small faceted shapes are batched in model space. Baked stepped lighting keeps the
// item readable across different arenas. Each silhouette has a reversed ink shell.
class Shape {
  constructor() {
    this.positions = []
    this.colors = []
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
    let tint = palettes.ink[0]
    if (paint) {
      const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
      const light = -.54 * normal.x + .8 * normal.y + .26 * normal.z
      const tone = light > .86 ? 4 : light > .48 ? 3 : light > -.01 ? 2 : light > -.55 ? 1 : 0
      tint = palettes[paint][tone]
    }
    const emit = v => {
      this.positions.push(v.x / 1000, v.y / 1000, v.z / 1000)
      this.colors.push(tint.r, tint.g, tint.b)
    }
    emit(a); emit(b); emit(c)
    if (d) { emit(c); emit(d); emit(a) }
  }
  // Cross sections in millimetres, ordered along local +Z.
  // [z, radiusX, radiusY, centerX, centerY]
  loft(paint, sides, rings, outline = 0, angle = PI / sides) {
    const vertex = (x, y, z) => new V(x, y, z).applyMatrix4(this.frame)
    const make = extra => {
      let previous
      for (let j = 0; j < rings.length; j++) {
        const [z, w, h = w, x = 0, y = 0] = rings[j]
        const depth = z + extra * (j === 0 ? -1 : j === rings.length - 1 ? 1 : 0)
        const next = []
        const center = vertex(x, y, depth)
        const su = sides === 4 && angle ? Math.SQRT2 : 1
        for (let i = 0; i < sides; i++) {
          const a = i * tau / sides + angle
          next.push(vertex(x + (w + extra) * su * cos(a), y + (h + extra) * su * sin(a), depth))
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
    if (outline) make(outline)
  }
  band(paint, n, z, w, h, depth, x = 0, y = 0, ink = 0) {
    this.loft(paint, n, [[z - depth / 2, w, h, x, y], [z + depth / 2, w, h, x, y]], ink)
  }
  disk(paint, z, radius, depth, n = 16, ink = 0) {
    this.band(paint, n, z, radius, radius, depth, 0, 0, ink)
  }
  mesh() {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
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

function dial(m, size = 1, moving = false) {
  const s = size
  m.disk('bronze', 0, 36*s, 12*s, 16, 1.4*s)
  m.loft('gold', 16, [[4*s, 36*s], [8*s, 32*s]])
  m.disk('ink', 8*s, 29*s, 3*s)
  m.disk('azure', 10*s, 20*s, 2*s, 16)
  m.disk('ink', 11*s, 18*s, 2*s, 16)
  for (let i = 0; i < 16; i++) {
    m.at(0, 0, 0, 0, 0, i * PI / 8, () => {
      const major = i % 4 === 0
      m.band(major ? 'glow' : 'gold', 4, 10*s, (major ? 2 : 1)*s, (major ? 4 : 2)*s, 2*s, 0, 24*s)
    })
  }
  if (!moving) {
    m.at(0, 0, 13*s, 0, 0, -.52, () => m.band('light', 4, 0, 1.5*s, 11*s, s, 0, 6*s))
    m.at(0, 0, 13*s, 0, 0, 1.14, () => m.band('gold', 4, 0, 2*s, 8*s, s, 0, 5*s))
    m.loft('glow', 6, [[13*s, 6*s], [18*s, 3*s]])
  }
}

function crest(m) {
  // Broken hourglass emblem inlaid into the enamel ridge.
  for (const i of [-1, 1]) {
    m.band('gold', 4, i*17, 10, 1.4, 2.2)
    m.at(0, 0, 0, 0, i*.48, 0, () => m.band('gold', 4, 0, 1.3, 1.4, 35))
  }
  m.loft('glow', 4, [[-6, 1, 1], [0, 4, 3], [6, 1, 1]], 0, 0)
}

function caster(m, kind) {
  const scatter = kind === 'scatter', stream = kind === 'stream', lance = kind === 'lance'
  const main = scatter ? 'red' : stream ? 'azure' : lance ? 'steel' : 'ivory'
  const length = -tips[kind][2] * 1000
  m.at(0, 0, 0, 1.36, 0, 0, () => {
    m.loft('leather', 8, [[-61, 18, 23], [15, 18, 25], [68, 20, 28]], 1.7)
    m.band('gold', 8, 62, 22, 29, 6)
    m.band('ink', 8, 70, 23, 31, 11, 0, 0, 1)
    m.band('glow', 8, 77, 14, 23, 4)
  })
  m.at(0, 86, 0, 0, 0, 0, () => {
    m.loft('ink', 8, [[-length + 45, 29, 28], [-95, 41, 38], [-12, 44, 47], [43, 34, 38]], 2)
    m.loft('steel', 8, [[-203, 30, 30], [-137, 42, 43], [-91, 44, 44], [16, 44, 47], [38, 40, 42]], 1)
    m.loft(main, 8, [[-165, 46, 45], [-131, 48, 50], [-26, 48, 52], [1, 43, 47]], 1)
    m.band('gold', 8, -32, 49, 53, 7)
    m.band('bronze', 8, -115, 50, 51, 15)
    m.band('gold', 8, -110, 51, 52, 6)
    m.band('ink', 8, -144, 48, 50, 9)
    m.band('glow', 8, -143, 49, 51, 4)
    m.band('gold', 8, 8, 46, 48, 11)
    m.band('ink', 8, 18, 47, 49, 12)
    m.band('glow', 8, 20, 48, 50, 4)
    m.band('bronze', 8, 31, 44, 46, 16)
    m.at(0, 47, -69, 0, 0, 0, () => {
      m.band('ink', 4, 0, 14, 2, 59)
      crest(m)
    })
    for (const side of [-1, 1]) {
      m.at(38*side, 12, -66, 0, 0, -side * .45, () => {
        m.band('ink', 6, 0, 9, 11, 67)
        m.band('gold', 6, 0, 10, 8, 63)
        m.band('glow', 6, 0, 11, 4, 52)
      })
      m.at(40*side, -13, -67, 0, side*half, 0, () => {
        for (let i = 0; i < 3; i++) {
          m.at(i*15-15, 0, 4, 0, 0, side*.43, () => m.band('ink', 4, 0, 3, 7, 4))
        }
      })
      m.loft(main, 6, [[-100, 4, 10, side*38, 2], [-2, 11, 29, side*41, 5], [34, 8, 23, side*39, 9]], 1.4)
      m.band('gold', 6, 25, 10, 26, 7, side*40, 8)
      m.loft('gold', 4, [[-59, 5, 6, side*32, 33], [8, 8, 10, side*32, 41], [20, 6, 8, side*32, 39]], 1)
      m.band('glow', 4, 22, 3, 4, 4, side*32, 39)
    }
    m.at(0, 2, 41, 0, 0, 0, () => dial(m, 1, true))

    // Distinct outlines for the four forms of the resonator.
    if (scatter) {
      for (const side of [-1, 1]) {
        m.at(26*side, 0, -120, 0, -.3*side, 0, () => {
          m.loft('ink', 6, [[-230, 27, 35], [-140, 36, 45], [-30, 29, 35], [0, 17, 23]], 2)
          m.loft('red', 6, [[-234, 23, 34], [-144, 36, 49], [-43, 30, 40]], 1)
          for (let i = 0; i < 3; i++) {
            m.band('gold', 6, -128-i*29, 37-i*2, 51-i*2, 10)
            m.band('glow', 6, -121-i*29, 37-i*2, 51-i*2, 5)
          }
          m.loft('gold', 6, [[-271, 2, 3, side*13, 45], [-212, 23, 17, 0, 30], [-120, 19, 14, 0, 35]], 1)
        })
      }
      m.loft('glass', 6, [[-390, 1], [-291, 32], [-155, 28]], 1)
    } else if (stream) {
      m.disk('glow', -275, 25, 210, 10)
      for (let i = 0; i < 3; i++) m.at(0, 0, -135, 0, 0, i*tau/3, () => {
        m.loft('steel', 6, [[-291, 9, 4, 0, 31], [-235, 24, 14, 0, 44], [-54, 24, 19, 0, 46], [14, 15, 10, 0, 33]], 2)
        m.band('ink', 4, -145, 11, 5, 155, 0, 58)
        m.band('glow', 4, -145, 5, 5, 146, 0, 59)
      })
      for (let i = 0; i < 3; i++) {
        m.disk('gold', -220-i*54, 69-i*2, 13, 12, 1)
        m.disk('ink', -229-i*54, 69-i*2, 9, 12)
      }
    } else if (lance) {
      m.loft('glass', 8, [[-671, 1], [-590, 20], [-340, 19], [-230, 33], [-155, 25]], 1.3)
      for (const side of [-1, 1]) {
        m.loft('ivory', 6, [[-654, 1, 1, side*25], [-512, 10, 30, side*34], [-252, 18, 37, side*32], [-140, 8, 22, side*31]], 2)
        m.loft('gold', 4, [[-606, 1, 1, side*25, 15], [-490, 8, 6, side*35, 29], [-213, 10, 10, side*29, 32]], 1)
      }
      for (const z of [-209, -292, -513]) {
        m.disk('gold', z, 55, 14, 12, 1)
        m.disk('ink', z-12, 57, 11, 12)
        m.disk('glow', z-20, 54, 6, 12)
      }
    } else {
      m.disk('glass', -235, 25, 151, 10)
      for (const side of [-1, 1]) {
        m.loft('ivory', 6, [[-334, 1, 2, side*28, 22], [-270, 11, 34, side*25, 8], [-168, 19, 39, side*24, 0], [-120, 12, 30, side*21, 0]], 1)
      }
      m.disk('ink', -191, 46, 45, 10, 1)
      m.disk('gold', -181, 48, 14, 10)
      m.disk('glow', -203, 48, 6, 10)
      m.disk('gold', -273, 39, 18, 10, 1)
    }
    m.loft('glow', 8, [[-length, 5], [-length+26, 15], [-length+50, 9]])
  })
}

function melee(m, saber) {
  m.loft('leather', 10, [[saber ? -126 : -515, 19], [-130, 19], [97, 17]], 1.5)
  for (let i = -5; i < 5; i++) m.disk(i % 2 ? 'ink' : 'bronze', i*17, 19, 7, 10)
  m.loft('gold', 8, [[82, 20], [95, 29], [110, 24]], 1.2)
  m.loft('glass', 6, [[110, 21], [129, 5]], 1.5)
  if (saber) {
    m.disk('gold', -101, 28, 18, 8, 1.2)
    for (const side of [-1, 1]) {
      m.loft('gold', 6, [[-225, 2, 2, 0, side*95], [-145, 29, 35, 0, side*52], [-107, 25, 32, 0, side*25]], 1.7)
      m.loft('ink', 4, [[-201, 1, 1, 0, side*84], [-144, 31, 26, 0, side*51], [-119, 25, 17, 0, side*31]])
      m.band('glow', 6, -148, 31, 8, 16, 0, side*55)
    }
    // A broad, asymmetric crystal edge and a thinner luminous bevel.
    m.loft('steel', 4, [[-977, 1, 1, 0, 50], [-860, 9, 31, 0, 3], [-566, 10, 38, 0, -4], [-213, 15, 42], [-134, 20, 30]], 1.7, 0)
    m.loft('glow', 4, [[-980, 1, 1, 0, 51], [-862, 6, 11, 0, 31], [-566, 7, 11, 0, 30], [-213, 10, 15, 0, 37], [-134, 4, 4, 0, 25]], 0, 0)
    m.loft('glass', 4, [[-890, 9, 1, 0, 7], [-565, 12, 6, 0, -8], [-180, 17, 9, 0, -7]], 0, 0)
    m.loft('gold', 4, [[-403, 8, 1, 0, -26], [-204, 17, 23, 0, -13], [-132, 22, 24]], 1, 0)
  } else {
    for (const z of [-154, -182, -426]) m.disk('gold', z, 26, 17, 10, 1)
    m.disk('ink', -297, 22, 211, 10)
    m.disk('glow', -299, 23, 36, 10)
    m.at(0, 0, -559, -half, 0, 0, () => {
      m.disk('steel', 0, 92, 251, 8, 2)
      for (const i of [-1, 1]) {
        m.disk('gold', i*82, 106, 24, 8, 1.4)
        m.disk('glow', i*105, 98, 19, 8)
        m.disk('ink', i*134, 108, 44, 8, 2)
        m.disk('bronze', i*153, 110, 16, 8)
        m.at(i*87, 0, 0, 0, half*i, 0, () => dial(m, 1.45))
      }
    })
    m.disk('red', -558, 65, 191, 8)
  }
}

function prism(m) {
  m.loft('glass', 6, [[-240, 1], [-118, 56], [-86, 50], [24, 2]], 1.8)
  for (let i = 0; i < 3; i++) {
    m.at(0, 0, 0, 0, 0, i*tau/3 + PI/6, () => {
      m.loft('glow', 4, [[-221, 1, 1, 11], [-118, 5, 6, 56], [-89, 3, 3, 51], [-10, 2, 3, 19]], 0, 0)
      m.loft('gold', 4, [[-118, 3, 5, 56], [-33, 14, 21, 33], [18, 12, 9, 5]], 1)
    })
  }
  m.disk('bronze', -46, 42, 17, 6, 1)
  m.disk('gold', -56, 41, 7, 6)
}

function wheel(m) {
  m.disk('ink', 0, 76, 32, 12, 1.7)
  for (const i of [-1, 1]) m.at(0, 0, 19*i, i > 0 ? 0 : PI, 0, 0, () => dial(m, 1.5))
  for (let i = 0; i < 6; i++) m.at(0, 0, 0, 0, 0, tau*i/6, () => {
    m.at(0, 0, 0, half, 0, 0, () => {
      m.loft('gold', 6, [[-138, 1, 1, 52], [-92, 44, 12, -3], [-58, 29, 14, -9]], 1.5)
      m.loft('glow', 6, [[-151, 1, 1, 65], [-98, 17, 6, -31], [-62, 14, 5, -48]], 1.2)
      m.loft('steel', 6, [[-115, 2, 2, 27], [-84, 23, 15, 1], [-48, 14, 16, 0]])
    })
  })
}
const tips = {
  pulse: [0,.086,-.335], stream: [0,.086,-.43], scatter: [0,.086,-.39],
  lance: [0,.086,-.68], saber: [0,0,-.98], maul: [0,0,-.56],
  disc: [0,0,0], shard: [0,0,-.24], fists: [0,0,-.055],
}
const isCaster = kind => kind === 'pulse' || kind === 'scatter' || kind === 'stream' || kind === 'lance'

export function makeRelic(kind) {
  const root = new THREE.Group()
  root.name = kind
  if (!tips[kind] || kind === 'fists') return root
  root.add(part(kind, m => {
    if (isCaster(kind)) caster(m, kind)
    else if (kind === 'shard') prism(m)
    else if (kind === 'disc') wheel(m)
    else melee(m, kind === 'saber')
  }))
  if (isCaster(kind)) {
    const needle = part('needle', m => {
      m.band('glow', 4, 0, 1.7, 13, 1.8, 0, 7)
      m.at(0, 0, 0, 0, 0, 2.18, () => m.band('gold', 4, 0, 2, 9, 1.7, 0, 5))
      m.loft('gold', 8, [[0, 7], [2, 6]])
      m.loft('glow', 6, [[2, 5], [6, 3]])
    })
    needle.position.set(0, .088, .055)
    needle.rotation.z = -.55
    needle.name = 'needle'
    root.add(needle)
  }
  return root
}
