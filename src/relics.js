import * as THREE from 'three/webgpu'
import { attribute, texture, normalView, positionViewDirection, vec3, smoothstep, mix } from 'three/tsl'

const { sin, cos, PI } = Math
const half = PI / 2, tau = PI * 2
const V = THREE.Vector3
// Small streaks of pigment break up the solid colour on broad faces. The same
// repeating texture serves the gloves, sleeves, and all eight props.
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
// A warm graphic rim over charcoal shadows, with broad, stepped glints
// that travel along painted edges when a prop turns in the light.
function surfaceMaterial(drop) {
  const mat = new THREE.MeshBasicNodeMaterial({ toneMapped: false, fog: !drop })
  const finish = attribute('finish', 'float')
  const col = attribute('color', 'vec3')
  const grain = texture(strokes).rgb
  const reflective = finish.greaterThan(1.5)
  const trim = finish.greaterThan(2.5)
  const face = finish.greaterThan(.5)
  const facing = normalView.dot(positionViewDirection).abs()
  const rim = smoothstep(.065, .285, facing).oneMinus()
  if (drop) {
    const body = mix(vec3(.002,.003,.007), vec3(.024,.041,.061), col.r)
    const edge = vec3(.015,1.53,1.36).mul(rim.mul(.9))
    const outline = vec3(.004,.29,.31).add(edge.mul(.5))
    mat.colorNode = mix(outline, mix(body.add(edge), vec3(.024,1.72,1.6), trim), face)
  } else {
    const halfVector = positionViewDirection.add(vec3(-.53,.83,.32)).normalize()
    const gloss = smoothstep(.933,.947,normalView.dot(halfVector))
    const sun = smoothstep(.15,.6,normalView.y.sub(normalView.x.mul(.42)))
    const rimLight = rim.mul(sun).mul(vec3(.62,.6,.55)).mul(mix(.27,1,reflective))
    const shine = vec3(.61,.64,.69).mul(gloss).mul(mix(.035,1,reflective))
    const shaded = col.mul(grain).add(rimLight).add(shine)
    mat.colorNode = mix(col, shaded, face)
  }
  return mat
}
const material = surfaceMaterial(false)
const dropMaterial = surfaceMaterial(true)
const cache = new Map()
const palettes = {
  ink: ['03040a', '060810', '0c1019', '141b25', '293241'],
  steel: ['070811', '101624', '202737', '363e4c', '8794a3'],
  graphite: ['05070d', '0d1018', '161b25', '222b3b', '485669'],
  satin: ['0b0c17', '232b3d', '515e6c', '717f8b', 'b6c6cb'],
  silver: ['171b25', '29394d', '6b8292', 'afbec1', 'e2e2cd'],
  ivory: ['6c757e', 'b7bdba', 'e2ded0', 'fff4da', 'fff9e9'],
  paper: ['372f35', '7d7065', 'b4a694', 'dacfb5', 'fcf2d6'],
  red: ['340e1b', '751522', 'ac1f26', 'e6352c', 'ff7a53'],
  leather: ['04050b', '090a11', '16171e', '242633', '434353'],
  seam: ['10111c', '262936', '3a414c', '535b67', '8b98a2'],
  skin: ['4e2331', '8f4439', 'b86848', 'df8f63', 'ffca97'],
  wood: ['301522', '673029', '95502f', 'b37048', 'dbb286'],
  grain: ['20121d', '482329', '67322a', '965135', 'b67f5a'],
  glass: ['040c13', '041714', '0f2d26', '246144', '698c6c'],
}
for (const [key, ramp] of Object.entries(palettes)) palettes[key] = ramp.map(hex => new THREE.Color('#' + hex))

// Small faceted shapes are batched in model space. Baked stepped lighting keeps the
// item readable across different arenas. Each silhouette has a reversed ink shell.
const corners = [[1,.80],[.78,1],[-.78,1],[-1,.80],[-1,-.8],[-.78,-1],[.78,-1],[1,-.80]]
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
    const finish = !paint ? 0 : paint === 'ivory' ? 3 :
      ['satin','steel','silver','glass'].includes(paint) ? 2 : 1
    const emit = v => {
      this.finish.push(finish)
      this.positions.push(v.x / 1000, v.y / 1000, v.z / 1000)
      this.uvs.push((projection === 'z' ? v.x : v.z) / 102, (projection === 'y' ? v.x : v.y) / 77)
      const glint = 1.11 + .22*sin(v.x*.1 + v.y*.073 - v.z*.033)
      this.colors.push(tint.r*glint, tint.g*glint, tint.b*glint)
    }
    emit(a); emit(b); emit(c)
    if (d) { emit(c); emit(d); emit(a) }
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
        const su = sides === 4 && angle ? Math.SQRT2 : 1
        for (let i = 0; i < sides; i++) {
          if (bevel) {
            const [u,v] = corners[i]
            next.push(vertex(x+u*(w+extra),y+v*(h+extra),depth))
            continue
          }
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

// The props are solid silhouette models. Shallow panels, printed marks
// and strokes of edge light give each one a distinct profile in motion.
function sideMarks(m, side, x, y, z, count, size) {
  m.at(side*x, y, z, .33, 0, 0, () => {
    for (let i = 0; i < count; i++) {
      m.band('ink', 4, i*6, 1.4, size, 3.4)
      m.band('satin', 4, i*6-1.4, 1.5, size-1, 1)
    }
  })
}
function frame(m, kind) {
  const compact = kind === 'stream', wide = kind === 'scatter'
  const small = kind === 'pulse', long = kind === 'lance'
  const width = small ? 24 : wide ? 39 : 33
  const front = small ? -222 : compact ? -237 : -196
  const rear = small ? 38 : compact ? 56 : 70
  const mid = small ? 78 : 81
  const h = small ? 23 : compact ? 32 : 29
  m.at(0,0,0,1.34,0,0, () => {
    m.loft('ink', 8, [[-60,18,28], [-18,20,29], [56,20,32], [85,22,34]], 1.4)
    m.band('graphite', 8, 81, 23, 34, 16)
    m.band('ink', 8, 91, 22, 34, 6)
  })
  m.at(0,mid,0,0,0,0, () => {
    m.shell('ink', [[front+14, width-7, 8, 0, -10],
      [front+36,width-4,16,0,-14], [-126,width-4,18,0,-18],
      [-78,width-1,19,0,-18], [18,width-2,19,0,-25],
      [rear-8,width-7,15,0,-20]], 1.6)
    m.shell(compact ? 'graphite' : 'steel', [
      [front,width-4,h-4], [front+8,width,h], [front+61,width,h],
      [-58,width,h], [rear-9,width,h], [rear,width-4,h-4]], 1.7)
    m.shell('ink', [[rear-7,width-4,h-4], [rear+1,width-5,h-5], [rear+4,width-8,h-8]], .6)
    m.band('graphite',4,rear+4,width-11,h-11,2)
    for (const side of [-1,1]) {
      // Asymmetrical illustration cues catch the light over the long panels.
      m.loft('satin', 4, [[front+8,1,.3,side*(width-3),h-2],
        [front+26,1.8,1.1,side*(width-2),h-2], [-31,1,1.1,side*(width-2),h-2],
        [rear-9,.6,.4,side*(width-3),h-2]])
      m.loft('ivory', 4, [[front+15,.2,.2,side*(width-3),h],
        [front+45,.7,.8,side*(width-3),h], [-92,.7,.6,side*(width-3),h],
        [-47,.16,.15,side*(width-3),h]])
      m.band('ink',4,(front+rear)*.5,1,2,rear-front-20,side*width,-h+5)
      m.band('graphite',4,-81,1,h*.47,80,side*width,-1)
      m.band('ink',4,-68,1.3,2.5,49,side*(width+.2),1)
      m.band('satin',4,-86,1.4,.55,20,side*(width+.4),1)
      for (let i=0;i<4;i++) m.band('seam',4,-68+i*2.8,1.4,.9,1.7,side*(width+.4),1)
      sideMarks(m,side,width+.3,0,rear-44,6,h*.62)
      // Small, hand-painted bands break the symmetry of the charcoal flats.
      m.at(side*(width+.4),0,-127,-.29,0,0, () => {
        m.band('ink',4,0,1,h*.73,18)
        m.band('ivory',4,-5,1.3,h*.7,3)
        m.band('red',4,2,1.4,h*.7,7)
      })
      m.at(side*width,-9,-30,0,side*half,0, () => {
        m.disk('ink',1,5,2,8)
        m.disk('satin',2,3.4,1,8)
        m.disk('graphite',3,2,1,8)
      })
      m.band('ink',4,rear+.2,3.5,h-7,4,side*(width-8),0)
      m.band('satin',4,rear+2,1,h-10,1,side*(width-5),1)
    }
    m.band('graphite',4,-45,width*.46,1.7,86,0,h)
    m.band('ink',4,-52,width*.31,2,53,0,h+.1)
    m.band('satin',4,-52,width*.24,2,47,0,h+.3)
    m.shell('ink', [[rear-34,width*.74,2,0,h+2],[rear-27,width*.78,7,0,h+5],
      [rear-10,width*.76,7,0,h+5],[rear-6,width*.67,6,0,h+5]], .9)
    for (const s of [-1,1]) {
      m.band('steel',4,rear-14,4.7,5.6,16,s*width*.47,h+9,.6)
      m.band('ivory',4,rear-5,2,2,2,s*width*.47,h+9)
    }
    m.band('red',4,rear+6,5,1.4,1.5,0,h-9)
    if (small) {
      m.shell('graphite', [[front-5,18,15],[front+4,21,20]],1)
      m.shell('ink', [[front+5,3,2,0,h+1],[front+10,4,5,0,h+4],[front+18,4,5,0,h+4]],.7)
      m.band('ivory',4,front+18,2,2.7,1,0,h+5)
      for(const s of [-1,1]) sideMarks(m,s,width,2,front+29,6,12)
      return
    }
    if (compact) {
      m.shell('ink', [[-318,19,18],[-305,24,22],[-240,24,22],[-227,35,25]],1.8)
      m.band('satin',8,-292,25,23,4)
      m.band('steel',8,-263,26,23,22)
      m.shell('graphite', [[-238,29,21,0,-15],[-220,33,22,0,-16],[-146,32,24,0,-17]],1.4)
      m.shell('steel', [[-230,16,11,0,h+5],[-220,17,12,0,h+6],[-163,18,5,0,h+1]], 1)
      for(const side of [-1,1]) {
        sideMarks(m,side,33,4,-210,9,17)
        m.band('satin',4,-180,1,1,34,side*33,-29)
      }
      m.at(0,-67,-106,1.84,0,0, () => {
        m.shell('ink',[[-41,18,29],[56,18,29],[103,19,31,0,6]],1.3)
        m.band('red',4,76,20,32,19,0,4)
        m.band('graphite',4,96,20,33,17,0,5)
      })
      return
    }
    if (wide) {
      for (const side of [-1,1]) {
        m.at(18*side,6,0,0,0,0, () => {
          m.loft('steel',12,[[-565,16],[-559,19],[-334,19],[-188,21]],1.6)
          m.band('graphite',12,-546,21,21,26)
          m.band('satin',12,-531,20,20,4)
          m.loft('ivory',4,[[-528,.4,.3,0,19],[-412,1,.6,0,19],[-355,.4,.2,0,19]])
        })
      }
      m.shell('ink',[[-388,35,20,0,-14],[-350,42,22,0,-14],[-175,40,22,0,-14]],1.4)
      m.shell('grain',[[-352,37,17,0,-18],[-333,43,21,0,-17],[-213,43,21,0,-17],[-200,35,18,0,-18]],1.4)
      for(let i=0;i<8;i++) m.band('ink',8,-323+i*14,48,24,5,0,-17)
      m.band('graphite',4,-201,40,29,17)
      m.band('satin',4,-192,40.5,29.4,4)
      m.band('graphite',4,-354,3,2,306,0,23)
    }
    if (long) {
      m.shell('graphite',[[-416,22,21],[-237,31,23],[-179,34,28]],1.7)
      m.loft('steel',12,[[-768,14],[-742,15],[-407,17],[-359,23]],1.4)
      m.disk('ink',-720,21,73,10,1)
      m.disk('satin',-687,22,6,10)
      m.disk('steel',-450,24,43,10,1)
      for (let i=0;i<8;i++) m.band('ink',8,-376+20*i,34,24,9)
      m.shell('ink',[[-183,20,18,0,31],[-23,20,18,0,31]],1.4)
      m.at(0,66,0,0,0,0, () => {
        m.loft('steel',16,[[-248,32],[-190,30],[-149,18],[-65,18],[-42,26],[22,26]],1.8)
        for(const z of [-227,-196,-38,12]) m.disk('ink',z,z<-100?34:28,16)
        m.disk('graphite',23,27,6)
        m.disk('satin',27,24,2)
        m.disk('ink',29,22,3)
        m.disk('steel',31,18,2)
        m.loft('silver',4,[[32,2,4,6,6],[33,3,4,5,7]],0,0)
      })
    }
    if (wide || long) {
      m.shell('graphite',[[55,28,21,0,-6],[109,27,20,0,-21],[193,23,38,0,-43]],1.5)
      m.shell('ink',[[184,23,37,0,-42],[201,24,39,0,-44]],1)
    }
  })
}


function blade(m) {
  m.loft('ink',10,[[-102,16,24],[38,20,25],[90,18,21]],1.6)
  for(let i=0;i<9;i++) m.band('leather',8,-78+i*19,21,26,14)
  m.band('graphite',8,94,21,29,23,0,0,1)
  m.band('silver',8,96,22,30,4)
  m.band('ink',8,-94,19,32,26,0,0,.7)
  m.band('graphite',8,-112,24,69,14,0,-7,1.7)
  m.band('satin',8,-119,23,68,4,0,-7)
  m.loft('steel',4,[[-776,1,1,0,33],[-702,5,23,0,12],
    [-635,7,33,0,3],[-185,11,37],[-111,13,35]],1.5,0)
  m.loft('silver',4,[[-778,1,1,0,34],[-700,4,7,0,31],
    [-640,6,11,0,28],[-182,9,13,0,29],[-131,7,7,0,23]],0,0)
  m.loft('ivory',4,[[-784,1,1,0,35],[-667,3,3,0,37],
    [-187,3,3,0,41],[-162,2,2,0,38]],0,0)
  m.loft('graphite',4,[[-677,5,1,0,-9],[-575,8,5,0,-12],[-170,12,6,0,-13]],0,0)
  m.loft('satin',4,[[-656,4,1,0,-3],[-551,9,1,0,-6],[-174,12,1,0,-6]],0,0)
  m.band('ink',8,-132,14,37,29)
  m.band('silver',8,-120,18,41,6)
}
function bat(m) {
  m.loft('wood',16,[[-765,26],[-758,35],[-735,43],[-540,42],[-390,36],
    [-245,25],[-169,20],[-110,18],[90,18]],1.7)
  for (let i = 0; i < 14; i++) {
    m.at(0,0,0,0,0,i * tau/14, () => {
      const length = 110 + 70*cos(i*1.5), z = -542+71*sin(i*.88)
      m.loft(i%3 ? 'grain' : 'paper',4,[[z-length,.1,1,0,41],
        [z,1.1,.7,0,41+Math.min(0,(-540-z)*.044)], [z+length,.1,.5,0,35]],0,0)
    })
  }
  m.disk('ink',-671,44,20,16)
  m.disk('red',-669,45,12,16)
  m.disk('paper',-650,44,5,16)
  m.disk('ink',-638,44,8,16)
  m.disk('grain',-435,40,16,16)
  m.disk('ink',-231,25,16,16)
  m.disk('leather',-70,22,290,14,1)
  for (let i = 0; i < 15; i++) {
    m.at(0,0,-207+i*19,.18,0,0, () => m.disk(i===0||i===1?'red':'graphite',0,23,14,14))
  }
  m.loft('grain',14,[[64,19],[83,23],[92,32],[108,31],[112,26]],1.7)
}
function bottle(m) {
  m.loft('glass',16,[[-243,14],[-176,15],[-142,19],[-110,34],
    [-93,39],[-68,40],[56,40],[66,39],[74,31]],1.4)
  m.disk('glass',-232,18,18,16,.8)
  m.disk('red',-246,19,12,16,1)
  m.disk('ink',-239,18,3,16)
  m.disk('paper',-175,16,25,16)
  m.disk('red',-180,17,8,16)
  m.disk('paper',-34,41,74,16)
  m.disk('red',-63,42,8,16)
  m.disk('grain',-1,42,3,16)
  for (let i=0; i<3; i++) m.at(0,0,0,0,0,i*tau/3, () => {
    m.loft('red',4,[[-57,1,1,0,41],[-36,15,2,0,40],[-16,1,1,0,41]],0,0)
    m.band('ink',4,-37,15,1,9,0,42)
    m.band('paper',4,-36,10,.6,2,0,43)
    m.loft('ivory',4,[[-141,.5,.5,0,19],[-106,3,1,0,36],[-78,2,1,0,40]])
    m.loft('silver',4,[[-229,.5,.5,0,14],[-197,1.5,.5,0,15],[-156,.5,.5,0,18]])
  })
}
function ring(m) {
  // A hollow centre and alternating steel facets keep the profile clear
  // both edge-on in flight and face-on on the floor.
  const count=24
  function point(i,r,z) {
    return new V(r*cos(tau*i/count),r*sin(tau*i/count),z)
  }
  for (let i=0; i<count; i++) {
    m.face(point(i,49,-7),point(i,49,7),point(i+1,49,7),'ink',point(i+1,49,-7))
    m.face(point(i,126,-4),point(i+1,126,-4),point(i+1,126,4),'ink',point(i,126,4))
    for (const side of [-1,1]) {
      const a = side>0 ? i : i+1, b = side>0 ? i+1 : i
      const strip = (paint,r,h,s,k) =>
        m.face(point(a,r,h*side),point(a,s,k*side),point(b,s,k*side),paint,point(b,r,h*side))
      strip('satin',49,7,58,10)
      strip('graphite',58,10,72,10)
      strip('red',72,10,77,11)
      strip('steel',77,11,106,8)
      strip('ink',106,8,111,8)
      strip('silver',111,8,126,4)
      m.face(point(a,123,4*side), point(i+.87,144,0), point(b,123,4*side),'satin')
      if (!(i%3)) strip('ivory',93,9,99,10)
    }
  }
}
const tips = {
  pulse: [0,.078,-.226], stream: [0,.081,-.318], scatter: [0,.087,-.565],
  lance: [0,.081,-.768], saber: [0,0,-.784], maul: [0,0,-.765],
  disc: [0,0,0], shard: [0,0,-.252], fists: [0,0,-.055],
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

function glove(m) {
  m.loft('leather',10,[[-36,18,40,17,-5],[-12,24,55,22],[34,29,50,12,-4],[66,31,38,5,-6]],1.6)
  m.loft('ink',8,[[-18,14,45,32],[5,16,49,31,1],[37,14,42,25,-5]],1.2)
  m.loft('seam',8,[[-10,9,36,42],[4,11,41,40],[29,8,30,35,-4]],.9)
  m.loft('leather',6,[[-11,8,30,45],[10,9,34,43],[28,5,24,39]],.8)
  m.loft('graphite',6,[[-16,6,6,30,45],[9,8,7,27,47],[30,6,4,20,42]],.7)
  for (let i=0;i<4;i++) {
    const y=34-i*23
    m.loft('ink',8,[[-38,8,8,33,y],[-23,14,12,35,y],[-8,7,8,40,y]],1.3)
    m.loft('leather',8,[[-35,7,6,36,y+1],[-22,13,9,38,y+1],[-12,8,6,41,y+1]])
  }
  m.loft('leather',9,[[-4,10,13,-13,25],[19,17,23,-14,20],[48,15,23,-4,13]],1)
  m.loft('ink',10,[[36,34,46,9,-5],[48,35,45,9,-6],[68,36,42,5,-6]],1)
  m.band('seam',10,45,37,48,3,9,-6)
}
function thumb(m) {
  m.loft('leather',9,[[-33,14,14,-13,7],[-9,18,17,-11,1],[10,12,14,0,-3]],1.1)
  m.band('seam',9,-21,17,16,3,-13,5)
  m.loft('graphite',9,[[-69,7,6,-3,13],[-62,12,12,-5,15],[-45,14,13,-11,12],
    [-30,13,13,-13,8],[-23,12,13,-13,6]],1.1)
  m.loft('leather',6,[[-62,6,4,-13,17],[-57,8,5,-14,18],[-49,6,4,-16,16]])
}
function fingers(m, segment) {
  for (let i=0;i<4;i++) {
    const y=34-i*23, x=i===3?-2:0
    if (segment===0) {
      m.loft('leather',8,[[-35,12,11,x,y],[-17,14,12,x,y],[9,14,11,x,y]],.8)
      m.band('ink',8,-25,14,12,5,x,y)
    } else if (segment===1) {
      m.loft('graphite',9,[[-28,11,10,x,y],[-19,12,11,x,y],[-4,13,11,x,y],[5,11,10,x,y]],.9)
      m.band('seam',8,-9,13,11.5,2,x,y)
    } else {
      const z=[-22,-26,-24,-17][i]
      m.loft('leather',9,[[z,6,6,x,y],[z+6,11,10,x,y],[3,11,10,x,y]],.8)
      m.loft('seam',6,[[z+2,1,1,x+7,y],[z+9,1,4,x+10,y],[0,1,1,x+10,y]])
    }
  }
}
function sleeve(m,side) {
  m.loft('skin',14,[[-20,32,35],[28,38,39],[72,40,42],[110,48,48,1,-1],
    [158,53,51,1,-5],[219,59,58],[312,60,58]],1.1)
  m.loft('ink',10,[[-22,34,38],[4,41,43],[28,42,44],[45,40,42]],1.3)
  m.band('leather',10,21,44,46,31,0,0,.9)
  m.band('seam',10,9,45,47,2)
  m.band('seam',10,32,45,47,2)
  m.at(-3*side,42,21,0,0,0,()=>{
    m.band('graphite',4,0,17,3,21,0,0,.6)
    for(let i=0;i<5;i++) m.band('seam',4,8,1.5,.8,1.5,i*6-12,3)
  })
  // Uneven folds around the rolled cuff and a soft overlap at the elbow.
  m.loft('ink',12,[[142,52,52],[151,64,65],[180,65,63,3,2],[213,60,62],[238,77,74],
    [282,82,78,3,2],[321,73,73],[386,78,76]],1.6)
  for(let i=0;i<3;i++){
    m.at(0,0,151+i*25,(i-1)*.12,.09*side,0,()=>{
      m.loft(i===1?'ink':'leather',11,[[-13,61,62],[-4,67+i*2,66+i*2],[13,64+i*2,63+i*2]],1.2)
    })
  }
  for (const i of [-1,1]) {
    m.loft('graphite',5,[[194,12,5,37*i,43],[253,12,10,32*i,63],[294,10,6,15*i,70]],.7)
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
  let kind, relic, raised = 1, step = 0, punchSide = -1, kickSide = -1
  let yaw = 0, pitch = 0, run = 0, strafe = 0, bounce = 0
  function equip(next) {
    kind = tips[next] ? next : 'fists'
    if (relic) mount.remove(relic)
    if (!models.has(kind)) models.set(kind, makeRelic(kind))
    relic = models.get(kind)
    mount.add(relic)
    for (const id in actions) actions[id] = 10
    raised = 0
    tip.position.set(...tips[kind])
    update(0, {})
  }
  function play(action) {
    if (!(action in actions)) return
    actions[action] = 0
    if (action === 'punch') punchSide = kind === 'fists' ? -punchSide : -1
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
    const both = isRanged(kind) && kind !== 'pulse'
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
      if (kind === 'disc') {
        place(r,1,.246,-.196,-.464,.04,.37,-.54)
        mount.position.set(-.059,.073,-.031)
        mount.rotation.set(-.55, -.83, -.26)
        open = .19
      } else {
        place(r,1,.246,-.183,-.421,-.37,.25,-.06)
        mount.rotation.x = half
        mount.position.x = -.012
        open = .18
      }
    } else {
      if (kind === 'pulse') place(r, 1, .263, -.208, -.392, -.057, .285, -.052)
      else place(r, 1, .256, -.225, -.462, -.074, .202, .031)
      r.position.y += recoil*.019 + charge*.006
      r.position.z += recoil*.036
      r.position.x += kickSide*recoil*.012 - charge*.03
      r.rotation.x += recoil*.23
      r.rotation.z += kickSide*recoil*.059 - charge*.08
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
      const grip = leftTarget.set(-.041, .018, kind === 'stream' ? -.21 : -.278).applyQuaternion(r.quaternion).add(r.position)
      place(l, 1 - Math.max(guard, punch, sprint), grip.x, grip.y, grip.z, .25 + r.rotation.x, -.87 + r.rotation.y, .27 + r.rotation.z)
      support = .20 + guard*.61
    }
    right.update(open, melee ? 1.06 : 0)
    left.update(Math.min(1, support))
  }
  const leftTarget = new V()
  equip('fists')
  return { root, equip, play, update, tip }
}
