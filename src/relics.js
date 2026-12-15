import * as THREE from 'three/webgpu'
import { attribute, texture, normalView, positionViewDirection, vec3, smoothstep, mix } from 'three/tsl'

const { sin, cos, PI } = Math
const half = PI / 2, tau = PI * 2
const V = THREE.Vector3
// Small streaks of pigment break up the solid colour on broad faces. The same
// repeating texture serves the hands, bracers, and all eight relics.
function pigment() {
  const dim = 128
  const pixels = new Uint8Array(dim * dim * 4).fill(255)
  let seed = 81
  function random() {
    seed = Math.imul(seed, 16807) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < 1650; i++) {
    const x = random()*dim, y = random()*dim
    const length = 3+random()*31, width = random()*3.1+.3
    const value = random() * 115 + 133, slope = random()*.5 - .18
    for (let j = 0; j < length; j++) {
      for (let k = 0; k < width*(1-j/length); k++) {
        const u = (x + j) & 127, v = (y + k + j*slope) & 127
        const p = (u + v*dim)*4
        pixels[p] = pixels[p+1] = pixels[p+2] = (pixels[p]+value)/2
      }
    }
  }
  const map = new THREE.DataTexture(pixels, dim, dim)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}
const strokes = pigment()
// Glints travel across bevels as the hand rolls. Use a separate treatment for
// loose relics so their broad black profiles read through mist at a distance.
function lacquer(drop) {
  const mat = new THREE.MeshBasicNodeMaterial({ toneMapped: false, fog: !drop })
  const finish = attribute('finish', 'float')
  const color = attribute('color', 'vec3')
  const grain = texture(strokes).rgb
  const brass = finish.greaterThan(1.5).and(finish.lessThan(2.5))
  const luminous = finish.greaterThan(2.5)
  const surface = finish.greaterThan(.5)
  const facing = normalView.dot(positionViewDirection).abs()
  const rim = smoothstep(.07, .34, facing).oneMinus()
  if (drop) {
    const metal = mix(vec3(.003,.006,.019), vec3(.012,.06,.096), color.r)
    const face = mix(metal, vec3(.008,.062,.084), brass)
    const edge = vec3(.015,1.65,1.42).mul(rim.mul(.82))
    mat.colorNode = mix(vec3(.001,.002,.005), mix(face.add(edge), vec3(.04,3.1,2.7), luminous), surface)
  } else {
    const reflected = positionViewDirection.add(vec3(-.5,.78,.32)).normalize()
    const gloss = smoothstep(.941,.954,normalView.dot(reflected))
    const sun = smoothstep(.12,.62,normalView.y.sub(normalView.x.mul(.47)))
    const edge = rim.mul(sun).mul(vec3(.38,.3,.19))
    const gleam = vec3(.7,.51,.28).mul(gloss).mul(mix(.08,1,brass))
    const base = color.mul(grain).add(edge).add(gleam)
    mat.colorNode = mix(color, mix(base, color.mul(1.6), luminous), surface)
  }
  return mat
}
const material = lacquer(false)
const dropMaterial = lacquer(true)
const cache = new Map()
const palettes = {
  ink: ['03040c', '050815', '080f20', '131d32', '243350'],
  steel: ['050711', '0b1328', '192843', '304665', '80a5b3'],
  azure: ['132540', '114263', '14647a', '239ca1', '65e8d5'],
  bronze: ['130f17', '42202a', '74402b', 'b46737', 'e79f52'],
  gold: ['2b1923', '69372b', 'bc7333', 'eaa84d', 'fff1ab'],
  light: ['efb257', 'ffca76', 'fff0bf', 'ffffd8', 'ffffff'],
  glow: ['00767d', '009b9c', '05d6ce', '35f5dd', '88fff5'],
  glass: ['0b314e', '035777', '008e9a', '1de9d7', 'b1fffd'],
  red: ['50172c', '9d1f27', 'e43e21', 'ff6532', 'ff9351'],
  leather: ['030309', '080817', '111222', '1d2133', '383747'],
  skin: ['612738', 'a54637', 'cf6944', 'f99a63', 'ffcb8b'],
}
for (const [key, ramp] of Object.entries(palettes)) palettes[key] = ramp.map(hex => new THREE.Color('#' + hex))

// Small faceted shapes are batched in model space. Baked stepped lighting keeps the
// item readable across different arenas. Each silhouette has a reversed ink shell.
class Shape {
  constructor() {
    this.positions = []
    this.colors = []
    this.uvs = []
    this.finish = []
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
    let tint = palettes.ink[0], projection = 'y'
    if (paint) {
      const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
      projection = Math.abs(normal.z) > .74 ? 'z' : Math.abs(normal.y) > .65 ? 'y' : 'x'
      const light = -.54 * normal.x + .8 * normal.y + .26 * normal.z
      const tone = light > .86 ? 4 : light > .48 ? 3 : light > -.01 ? 2 : light > -.55 ? 1 : 0
      tint = palettes[paint][tone]
    }
    const finish = !paint ? 0 : paint === 'glow' ? 3 :
      paint === 'gold' || paint === 'bronze' || paint === 'light' ? 2 : 1
    const emit = v => {
      this.finish.push(finish)
      this.positions.push(v.x / 1000, v.y / 1000, v.z / 1000)
      this.uvs.push((projection === 'z' ? v.x : v.z) / 102, (projection === 'y' ? v.x : v.y) / 77)
      const glint = paint === 'glow' ? 1.4 : 1.08 + .19*sin(v.x*.1 + v.y*.073 - v.z*.033)
      this.colors.push(tint.r*glint, tint.g*glint, tint.b*glint)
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
    if (outline) make(outline * 1.32)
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
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2))
    geo.setAttribute('finish', new THREE.Float32BufferAttribute(this.finish, 1))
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

function dial(m, size = 1, moving = false) {
  const s = size
  m.disk('ink', 0, 38*s, 12*s, 16, 2*s)
  m.loft('gold', 16, [[3*s, 38*s], [6*s, 36*s], [8*s, 33*s]])
  m.disk('ink', 8*s, 32*s, 3*s)
  m.disk('glow', 10*s, 22*s, 2*s, 28)
  m.disk('glass', 11*s, 19*s, 2*s, 24)
  m.disk('ink', 12*s, 17*s, 1*s, 24)
  for (let i = 0; i < 24; i++) {
    m.at(0, 0, 0, 0, 0, i * PI / 12, () => {
      const major = i % 6 === 0
      if (major) {
        m.band('ink', 4, 12*s, 5*s, 6*s, 2*s, 0, 22*s)
        m.band('glow', 4, 13*s, 2*s, 6*s, 2*s, 0, 25*s)
      } else {
        m.band(i % 2 ? 'gold' : 'light', 4, 10*s, .9*s, (i % 2 ? 1.4 : 3.2)*s, 2*s, 0, 27*s)
      }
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
  const main = scatter ? 'red' : stream ? 'azure' : lance ? 'steel' : 'ink'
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
    m.band('bronze', 8, -32, 49, 53, 6)
    m.band('bronze', 8, -115, 50, 51, 15)
    m.band('gold', 8, -110, 51, 52, 4)
    m.band('ink', 8, -144, 48, 50, 9)
    m.band('azure', 8, -143, 49, 51, 6)
    m.band('gold', 8, 8, 46, 48, 7)
    m.band('ink', 8, 18, 47, 49, 12)
    m.band('glow', 8, 20, 48, 50, 4)
    m.band('steel', 8, 31, 44, 46, 16)
    m.at(0, 49, -69, 0, 0, 0, () => {
      m.band('ink', 4, 0, 15, 1.1, 59)
      crest(m)
    })
    for (const side of [-1, 1]) {
      // Each side has a long tapered light split by a castellated rim.
      m.loft(main, 6, [[-173, 3, 8, side*35, 11], [-96, 9, 24, side*44, 4], [-4, 12, 35, side*43, 2], [38, 8, 26, side*40, 4]], 1.7)
      m.loft('ink', 4, [[-163, 1, 1, side*42, 16], [-97, 6, 10, side*49, 8], [-26, 7, 12, side*51, 6]], 1)
      m.loft('azure', 4, [[-154, 1, 1, side*44, 16], [-97, 6, 8, side*50, 8], [-28, 7, 9, side*52, 6]])
      m.loft('glow', 4, [[-152, 1, 1, side*45, 16], [-97, 6, 5, side*51, 9], [-28, 7, 6, side*53, 7]])
      for (let i = 0; i < 3; i++) {
        m.at(46*side, -11, -38 - i*16, .38, 0, 0, () => {
          m.band('ink', 4, 0, 8, 11, 6, 0, 0, .5)
          m.band('gold', 4, 0, 9, 7, 3)
        })
      }
      m.band('gold', 6, 25, 10, 26, 5, side*40, 8)
      m.loft('gold', 4, [[-135, 1, 1, side*28, 36], [-50, 8, 7, side*29, 41], [8, 9, 10, side*33, 43], [27, 6, 8, side*33, 39]], 1.1)
      m.loft('ink', 4, [[-115, 1, 1, side*29, 38], [-44, 6, 6, side*33, 41], [15, 7, 7, side*36, 42], [29, 5, 6, side*35, 39]])
      m.loft('steel', 4, [[-92, 1, 1, side*28, 45], [-19, 5, 4, side*32, 49], [15, 6, 3, side*33, 51]])
      m.band('glow', 4, 30, 3, 5, 4, side*35, 40)
      m.at(54*side, 8, 0, 0, side*half, 0, () => {
        m.loft('ink', 8, [[-6, 22], [3, 21], [6, 19]], 1.2)
        m.disk('gold', 7, 16, 4, 8)
        m.disk('ink', 10, 14, 3, 8)
        m.loft('glass', 4, [[12, 13, 13], [16, 7, 7]], 0, 0)
        m.loft('glow', 4, [[16, 7, 7], [18, 5, 5]], 0, 0)
      })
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
        m.loft('ink', 6, [[-654, 1, 1, side*25], [-512, 10, 30, side*34], [-252, 18, 37, side*32], [-140, 8, 22, side*31]], 2)
        m.loft('gold', 4, [[-606, 1, 1, side*25, 15], [-490, 8, 6, side*35, 29], [-213, 10, 10, side*29, 32]], 1)
      }
      for (const z of [-209, -292, -513]) {
        m.disk('gold', z, 55, 10, 12, 1)
        m.disk('ink', z-12, 57, 11, 12)
        m.disk('glow', z-20, 54, 10, 12)
      }
    } else {
      m.disk('glass', -235, 25, 151, 10)
      for (const side of [-1, 1]) {
        m.loft('ink', 6, [[-334, 1, 2, side*28, 22], [-270, 11, 34, side*25, 8], [-168, 19, 39, side*24, 0], [-120, 12, 30, side*21, 0]], 1)
      }
      m.disk('ink', -191, 46, 45, 10, 1)
      m.disk('gold', -181, 48, 7, 10)
      m.disk('glow', -203, 47, 9, 10)
      m.disk('bronze', -273, 39, 10, 10, 1)
      for (const side of [-1, 1]) {
        m.loft('gold', 6, [[-338, 1, 2, side*28, 25], [-254, 9, 8, side*31, 34], [-171, 12, 5, side*25, 37]], 1)
        m.loft('steel', 6, [[-340, 1, 1, side*28, 27], [-245, 10, 9, side*31, 38], [-161, 13, 7, side*26, 41]], .9)
        m.loft('glow', 6, [[-308, 1, 1, side*31, 17], [-225, 6, 6, side*39, 9], [-174, 2, 4, side*41, 7]])
      }
    }
    m.loft('glow', 8, [[-length, 5], [-length+26, 15], [-length+50, 9]])
  })
}

function melee(m, saber) {
  m.loft('leather', 10, [[saber ? -138 : -515, 19], [-130, 19], [97, 17]], 1.5)
  for (let i = -5; i < 5; i++) m.disk(i % 2 ? 'ink' : 'bronze', i*17, 19, 7, 10)
  m.loft('gold', 8, [[82, 20], [95, 29], [110, 24]], 1.2)
  m.loft('glass', 6, [[110, 21], [129, 5]], 1.5)
  if (saber) {
    m.disk('gold', -101, 28, 18, 8, 1.2)
    for (const side of [-1, 1]) {
      m.loft('gold', 6, [[-225, 2, 2, 0, side*95], [-145, 29, 35, 0, side*52], [-107, 25, 32, 0, side*25]], 1.7)
      m.loft('ink', 4, [[-201, 1, 1, 0, side*84], [-144, 31, 26, 0, side*51], [-119, 25, 17, 0, side*31]])
      m.loft('glow', 4, [[-182, 24, 1, 0, side*66], [-147, 33, 8, 0, side*54], [-120, 22, 1, 0, side*34]], 0, 0)
      m.at(23*side, 0, -141, 0, half*side, 0, () => {
        m.disk('ink', 0, 27, 15, 8, 1)
        m.disk('gold', 9, 23, 6, 8)
        m.loft('glass', 4, [[11, 20], [17, 14]], 0, 0)
        m.loft('glow', 4, [[17, 14], [20, 8]], 0, 0)
      })
      for (let i = 0; i < 3; i++) {
        m.loft('glow', 4, [[-300-i*53, 2, 1, side*14, -6],
          [-278-i*53, 2, 8-i, side*14, -6], [-256-i*53, 2, 1, side*14, -6]], 0, 0)
      }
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
    m.disk('ink', -558, 69, 191, 8, 2)
    m.disk('gold', -461, 64, 10, 12)
    m.at(0, 0, -455, 0, 0, 0, () => dial(m, 1.6))
  }
}

function prism(m) {
  m.loft('glass', 6, [[-240, 1], [-118, 56], [-86, 50], [24, 2]], 1.8)
  for (let i = 0; i < 3; i++) {
    m.at(0, 0, 0, 0, 0, i*tau/3 + PI/6, () => {
      m.loft('ink', 4, [[-223, 1, 1, 11], [-118, 9, 20, 56], [-83, 8, 13, 53], [-10, 2, 3, 19]], 1, 0)
      m.loft('glow', 4, [[-220, 1, 1, 14], [-119, 7, 13, 60], [-85, 6, 8, 56], [-42, 1, 2, 49]], 0, 0)
      m.loft('gold', 4, [[-139, 1, 1, 75], [-80, 9, 14, 69], [-31, 7, 12, 27]], .8, 0)
      m.loft('glow', 4, [[-187, 1, 1, 69], [-162, 8, 11, 72], [-147, 1, 1, 74]], 1, 0)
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
      m.loft('glow', 6, [[-151, 1, 1, 65], [-98, 21, 11, -31], [-62, 16, 10, -48]], 1.2)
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

export function makeRelic(kind, isDrop = false) {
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
      m.loft('glow', 4, [[0, 3, 17, 0, 6], [1, 1, 18, 0, 7]], 0, 0)
      m.at(0, 0, 0, 0, 0, 2.18, () => m.band('gold', 4, 0, 2, 9, 1.7, 0, 5))
      m.loft('gold', 8, [[0, 9], [2, 8]])
      m.loft('glow', 6, [[2, 6], [6, 4]])
    })
    needle.position.set(0, .088, .057)
    needle.rotation.z = -.55
    needle.name = 'needle'
    root.add(needle)
  }
  if (isDrop) for (const mesh of root.children) mesh.material = dropMaterial
  return root
}

function glove(m) {
  m.loft('leather', 10, [[-36, 18, 40, 17, -5], [-12, 24, 55, 22], [34, 29, 50, 12, -4], [66, 31, 38, 5, -6]], 1.6)
  m.loft('ink', 8, [[-18, 14, 45, 32], [5, 16, 49, 31, 1], [37, 14, 42, 25, -5]], 1.2)
  m.loft('steel', 8, [[-10, 9, 36, 42], [4, 11, 41, 40], [29, 8, 30, 35, -4]], .9)
  m.loft('ink', 6, [[-11, 8, 30, 45], [10, 9, 34, 43], [28, 5, 24, 39]], .8)
  m.loft('gold', 6, [[-16, 6, 6, 30, 45], [9, 8, 7, 27, 47], [30, 6, 4, 20, 42]], .7)
  for (let i = 0; i < 4; i++) {
    const y = 34 - i*23
    m.loft('bronze', 6, [[-38, 8, 8, 33, y], [-23, 14, 12, 35, y], [-8, 7, 8, 40, y]], 1.3)
    m.loft('gold', 6, [[-35, 7, 6, 36, y+1], [-22, 13, 9, 38, y+1], [-12, 8, 6, 41, y+1]])
    m.loft('glow', 6, [[-28, 3, 3, 46, y+2], [-20, 4, 4, 48, y+2], [-14, 2, 2, 46, y+2]])
  }
  m.loft('leather', 9, [[-4, 10, 13, -13, 25], [19, 17, 23, -14, 20], [48, 15, 23, -4, 13]], 1)
  m.loft('ink', 10, [[36, 34, 46, 9, -5], [48, 35, 45, 9, -6], [68, 36, 42, 5, -6]], 1)
  m.band('gold', 10, 45, 37, 48, 6, 9, -6)
}
function thumb(m) {
  m.loft('leather', 8, [[-29, 13, 14, -13, 7], [-9, 17, 17, -11, 1], [10, 12, 14, 0, -3]], 1.1)
  m.band('gold', 8, -20, 15, 16, 5, -13, 5)
  m.loft('skin', 8, [[-69, 7, 6, -3, 13], [-62, 12, 12, -5, 15], [-45, 14, 13, -11, 12], [-30, 13, 13, -13, 8], [-23, 12, 13, -13, 6]], 1.1)
  m.loft('skin', 6, [[-62, 6, 4, -13, 17], [-57, 8, 5, -14, 18], [-49, 6, 4, -16, 16]])
}
function fingers(m, segment) {
  for (let i = 0; i < 4; i++) {
    const y = 34-i*23, x = i === 3 ? -2 : 0
    if (segment === 0) {
      m.loft('leather', 8, [[-35, 12, 11, x, y], [-17, 14, 12, x, y], [9, 14, 11, x, y]], .8)
      m.band(i === 0 ? 'gold' : 'steel', 8, -25, 14, 12, 5, x, y)
    } else if (segment === 1) {
      m.loft('skin', 8, [[-28, 10, 9, x, y], [-19, 11, 10, x, y], [-4, 12, 11, x, y], [5, 11, 10, x, y]], .9)
    } else {
      const z = [-22,-26,-24,-17][i]
      m.loft('skin', 8, [[z, 6, 6, x, y], [z+6, 10, 9, x, y], [3, 10, 9, x, y]], .8)
    }
  }
}
function sleeve(m, side) {
  m.loft('ink', 10, [[-23, 36, 39], [16, 42, 43], [76, 44, 43], [165, 50, 50], [357, 60, 60]], 1.7)
  // One clock on the left bracer. Asymmetric cuffs make the two arms distinct.
  m.band('gold', 10, 1, 42, 44, 7, 0, 0, .8)
  m.band('glow', 10, 7, 42, 44, 4)
  m.loft('steel', 10, [[13, 42, 42], [26, 44, 45], [90, 49, 49], [100, 47, 47]], 1.3)
  m.band('gold', 10, 20, 45, 46, 6)
  m.loft('ink', 10, [[25, 46, 47], [75, 50, 50], [88, 50, 51]], .8)
  m.band('bronze', 10, 91, 51, 52, 12)
  m.band('gold', 10, 89, 53, 54, 4)
  if (side === -1) m.at(0, 45, 55, -1.25, 0, 0, () => dial(m, .94))
  else m.at(0, 47, 55, 0, 0, 0, () => crest(m))
  for (const i of [-1, 1]) {
    m.at(0, 0, 0, 0, 0, .97*i, () => {
      m.loft('bronze', 4, [[22, 11, 5, 0, 43], [76, 10, 6, 0, 47], [91, 15, 6, 0, 48]], .9, 0)
      m.loft('gold', 4, [[18, 4, 4, 0, 45], [83, 6, 5, 0, 51], [96, 3, 5, 0, 49]], .5, 0)
      m.band('glow', 4, 65, 2, 3, 18, 0, 53)
    })
  }
  m.loft('skin', 12, [[89, 42, 45], [112, 50, 51], [180, 56, 54], [220, 54, 51]], 1.2)
  m.loft('ink', 10, [[153, 53, 53], [165, 66, 64, 1, 2], [182, 66, 63], [197, 58, 62], [224, 72, 67, -4, -2], [253, 69, 69], [302, 77, 74], [384, 79, 81]], 1.8)
  m.band('bronze', 10, 174, 69, 66, 13, 1, 1, .9)
  m.band('gold', 10, 171, 70, 67, 5, 1, 1)
  m.band('red', 10, 210, 69, 67, 14, 0, 0, 1)
  m.band('red', 10, 224, 73, 69, 16, 0, 0, 1)
  for (const i of [-1, 1]) {
    m.loft('steel', 5, [[185, 14, 5, 38*i, 42], [235, 13, 11, 33*i, 56], [294, 17, 9, 17*i, 66]], .8)
    m.loft('gold', 4, [[193, 3, 5, 38*i, 44], [235, 5, 5, 33*i, 63], [294, 4, 3, 17*i, 74]], .6)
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
    update(spread, twist = 0) {
      body.rotation.y = twist
      const curl = 1 - spread
      bones[0].rotation.y = .12 + 1.05*curl
      bones[1].rotation.y = .07 + 1.13*curl
      bones[2].rotation.y = .14 + .98*curl
      thumbBone.rotation.y = -.08 + .96*spread
      thumbBone.rotation.x = -.22 + .66*spread
      arm.position.copy(wrist).applyQuaternion(body.quaternion).applyQuaternion(pivot.quaternion).add(pivot.position)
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
  let kind, relic, needle, raised = 1, step = 0, punchSide = -1, kickSide = -1
  let yaw = 0, pitch = 0, run = 0, strafe = 0, bounce = 0
  function equip(next) {
    kind = tips[next] ? next : 'fists'
    if (relic) mount.remove(relic)
    if (!models.has(kind)) models.set(kind, makeRelic(kind))
    relic = models.get(kind)
    mount.add(relic)
    needle = relic.getObjectByName('needle')
    for (const id in actions) actions[id] = 10
    raised = 0
    tip.position.set(...tips[kind])
    update(0, {})
  }
  function play(action) {
    if (!(action in actions)) return
    actions[action] = 0
    if (action === 'punch') punchSide *= -1
    if (action === 'fire') kickSide *= -1
    if (action === 'throw' || action === 'catch') raised = 1
  }
  function update(dt, pose) {
    const { time = 0, speed = 0, side = 0, swayX = 0, swayY = 0, air = 0, slide = 0, charge = 0 } = pose
    for (const key in actions) actions[key] += dt
    const smooth = 1 - Math.exp(-dt*14)
    yaw += (swayX-yaw)*smooth
    pitch += (swayY-pitch)*smooth
    run += (speed-run)*smooth
    strafe += (side-strafe)*smooth
    bounce += (air-bounce)*smooth
    step += dt * (6 + run*5)
    raised += dt
    const a = actions
    const lift = 1 - ease(raised/.29)
    const land = beat(raised, .27, .46)
    const sprint = beat(a.dash, .07, .34)
    const guard = beat(a.parry, .076, .405)
    const grab = beat(a.throw, .092, .34)
    const reach = 1 - ease(a.catch/.31)
    const recoilTime = kind === 'stream' ? .109 : kind === 'pulse' ? .215 : .35
    const strength = { pulse: 1, stream: .43, scatter: 1.52, lance: 1.34 }[kind] || .4
    const recoil = strength * (beat(a.fire, .033, recoilTime) - .12*beat(a.fire, recoilTime, recoilTime*1.35)) + .13*beat(a.dry, .025, .14)
    const melee = kind === 'saber' || kind === 'maul', throwing = kind === 'shard' || kind === 'disc'
    const both = isCaster(kind) && kind !== 'pulse'
    const swing = a.swing/(kind === 'maul' ? 1.35 : 1)
    const bracing = beat(swing, .065, .128)
    const slash = beat(swing, .196, .51)
    const extend = beat(swing, .145, .31)
    const drift = sin(time*2.7)*.0025, bob = run*sin(step)*.009, stride = run*cos(step*.5)*.012
    let open = 0, support = .05

    // The mount converts a palm-space grip to the item's long axis.
    mount.position.set(0, 0, 0)
    mount.rotation.set(0, 0, 0)
    place(l, 1, -.236, -.355, -.386, .24, -.38, .18)
    if (kind === 'fists') {
      place(r, 1, .231, -.154, -.379, .39, .81, -.44)
      place(l, 1, -.211, -.148, -.441, .33, -.72, .45)
      l.position.z -= stride
      l.position.y += stride*.45
      r.position.z += stride
      r.position.y -= stride*.45
    } else if (melee) {
      mount.rotation.x = half
      mount.rotation.z = kind === 'maul' ? 1.85 : -.42
      place(r, 1, .26, -.196, -.397, kind === 'maul' ? -.85 : -.892, .19, -.39)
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
      place(r, 1, .244, -.20, -.492, -.13, .36, -1.31)
      mount.position.set(-.062, 0, -.025)
      mount.rotation.set(0, kind === 'disc' ? 1.83 : 1.38, 0, 'YXZ')
      mount.rotation.z = time*(kind === 'disc' ? 2.4 : 1.7)
      mount.position.x += .006*sin(time*3)
      open = .79
    } else {
      place(r, 1, .284, -.247, -.462, -.035, .235, .065)
      r.position.y += recoil*.022 + charge*.012
      r.position.z += recoil*.048
      r.position.x += kickSide*recoil*.012 - charge*.03
      r.rotation.x += recoil*.25
      r.rotation.z += kickSide*recoil*.093 - charge*.22
      if (needle) needle.rotation.z = -.56 - charge*tau - 2*recoil - time*.34
    }

    const punch = beat(a.punch, .105, .323)
    const fist = punchSide === 1 ? r : l
    const backup = punchSide === 1 ? l : r
    place(fist, punch, .021*punchSide, -.03, -.74, .38, .064*punchSide, -.95*punchSide)
    place(backup, punch, -.275*punchSide, -.13, -.337, .24, -.38*punchSide, .18*punchSide)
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
      h.position.x += drift + stride - yaw*.031 - strafe*.019
      h.position.y += bob + drift*1.6 + pitch*.027 - bounce*.046 - lift*.23 + land*.017 - slide*.052
      h.position.z += lift*.07 + slide*.021
      h.rotation.y += yaw*.084 + lift*.43*sign - stride*1.1
      h.rotation.x += bob*.78 - lift*.73 - pitch*.066 + drift*1.5
      h.rotation.z -= strafe*.09 + sign*(slide*.48 + lift*.62 - .09*land)
    }
    // Compress the stance and lower both arms on phones, retaining a single
    // grip transform so the leading palm stays connected to the casing.
    const aspect = root.parent?.aspect
    if (aspect && aspect < 1.35) {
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
    if (both) {
      const grip = leftTarget.set(-.057, .022, -.194).applyQuaternion(r.quaternion).add(r.position)
      place(l, 1, grip.x, grip.y, grip.z, .25 + r.rotation.x, -.87 + r.rotation.y, .27 + r.rotation.z)
      support = .30
    }
    right.update(open, melee ? 1.06 : 0)
    left.update(Math.min(1, support))
  }
  const leftTarget = new V()
  equip('fists')
  return { root, equip, play, update, tip }
}
