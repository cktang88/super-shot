import * as THREE from 'three/webgpu'

// World coordinates in metres. Cover dimensions are measured at the base.
export const maps = [
  {
    bounds: [11, 13],
    boxes: [
      [-5.6, 6.6, 2.1, 1.5, 1.05], [5.4, 7.5, 1.8, 1.8, 3.9],
      [-7.5, 0.4, 2, 2, 4.6], [7.5, 0.4, 2, 2, 4.6],
      [-3.6, -2.2, 2.5, 1.6, 1.05], [3.7, -2.2, 2.5, 1.6, 1.05],
      [-5.6, -8.8, 1.8, 1.8, 3.9], [6.5, -8.6, 2.4, 1.4, 1.05],
    ],
    props: [
      [-4.95,1.75,.08,3.3,2.52,'glass'],[4.95,1.75,.08,3.3,2.52,'glass'],
      [-1.9,-5.5,3.72,.08,2.7,'glass'],[1.9,-5.5,3.72,.08,2.7,'glass'],
      [6.25,-2.6,.85,.85,1.26,'core'],[-7.8,-5.2,1.16,1.16,1.1,'crate'],
      [-3.05,-2.2,.65,.65,1.07,'vase',1.05],[8.1,9.1,.65,.65,1.07,'vase'],
    ],
    waves: [
      [[10,'pulse',0],[11,'saber',0],[12,'pulse',0]],
      [[4,'scatter',0],[5,'pulse',0],[1,'saber',1.78],[8,'stream',2.4]],
      [[3,'maul',0],[0,'stream',0],[8,'saber',.73],[7,'pulse',2.21]],
    ],
    spawns: [[0, -10], [-9, -7], [9, -6], [-4, 2], [4, 2], [-2, -7], [3, -9], [-9, 5], [9, 6], [0, 11], [0,5.15],[-3.52,2.83],[3.46,2.46]],
    items: [[-1.82, 7.25, 'saber'], [5.8, 3.8, 'stream'], [-6, -4, 'scatter'], [1.2, -9.5, 'pulse'], [8.6, -9.7, 'disc'], [-8.7, 8.2, 'shard']],
  },
  {
    bounds: [10, 15],
    boxes: [
      [-4.4, 8, 1.7, 1.7, 4.4], [4.4, 8, 1.7, 1.7, 4.4],
      [-6, 1.1, 1.5, 3.2, 1.05], [6, 1.1, 1.5, 3.2, 1.05],
      [-2.4, -3, 1.4, 1.4, 3.4], [2.4, -3, 1.4, 1.4, 3.4],
      [5.8, -9.8, 3, 1.8, 1.05], [-5.8, -9.8, 3, 1.8, 1.05],
    ],
    props: [
      [-3.3,4,3.6,.08,2.5,'glass'],[3.3,4,3.6,.08,2.5,'glass'],
      [0,-3,3.4,.08,2.55,'glass'],[-5.3,-5.7,.08,4,2.55,'glass'],
      [7.8,-4.7,.85,.85,1.22,'core'],[-8,7.6,.85,.85,1.22,'core'],
      [5.9,1.75,1.1,1.1,1.1,'crate',1.05],[-6.2,1.9,.67,.67,1.15,'vase',1.05],
    ],
    waves: [
      [[10,'stream',0],[11,'saber',0],[12,'scatter',0],[0,'pulse',2.18]],
      [[0,'lance',0],[7,'maul',0],[2,'saber',1.34],[6,'stream',2.87],[3,'saber',3.1]],
      [[4,'scatter',0],[1,'maul',0],[6,'pulse',0],[8,'saber',1.77],[0,'lance',2.8]],
    ],
    spawns: [[0, -12], [-7, -6], [7, -6], [-8, 5], [8, 5], [3, -7], [-3, -7], [8, 12], [-8, 12], [0, 13], [0,7.15],[-4.35,2.83],[3.46,2.46]],
    items: [[-1.92, 9.25, 'lance'], [6.4, 5.5, 'maul'], [-5.5, 5.5, 'pulse'], [-8, -4, 'stream'], [0, -10, 'disc'], [5.6, -7.6, 'saber']],
  },
  {
    bounds: [13, 12],
    boxes: [
      [-8.9, 7.4, 2.4, 1.8, 1.05], [8.9, 7.4, 2.4, 1.8, 1.05],
      [4.7, 4.2, 1.9, 1.9, 4.6], [-4.7, 4.2, 1.9, 1.9, 4.6],
      [-9, -0.5, 2.6, 2.6, 5.2], [9, -0.5, 2.6, 2.6, 5.2],
      [2.8, -2.7, 2, 1.2, 1.05], [-2.8, -2.7, 2, 1.2, 1.05],
      [5.9, -8.2, 2, 2, 3.6], [-5.9, -8.2, 2, 2, 3.6],
    ],
    props: [
      [-7,3.5,2.6,.08,2.55,'glass'],[7,3.5,2.6,.08,2.55,'glass'],
      [0,-5.8,5.2,.08,2.55,'glass'],[-3.8,-8,.08,4.5,2.55,'glass'],[3.8,-8,.08,4.5,2.55,'glass'],
      [7.2,.2,.85,.85,1.22,'core'],[-7,-3.15,.85,.85,1.22,'core'],
      [-10.8,-9.2,1.2,1.2,1.2,'crate'],[8.5,7.4,.68,.68,1.04,'vase',1.05],
    ],
    waves: [
      [[10,'scatter',0],[11,'stream',0],[12,'maul',0],[5,'saber',1.8],[7,'pulse',2.95]],
      [[0,'saber',0],[4,'lance',0],[1,'maul',0],[2,'stream',1.88],[9,'saber',2.41],[6,'pulse',3.91]],
      [[3,'maul',0],[5,'stream',0],[1,'saber',0],[8,'scatter',1.72],[0,'maul',2.63],[2,'lance',4.5],[7,'saber',4.77]],
    ],
    spawns: [[0, -10], [-10, -6], [10, -6], [-7, 2], [7, 2], [-3, -9], [3, -9], [-11, 5], [11, 5], [0, 10], [0,4.15],[-6,.8],[6,.8]],
    items: [[-1.86, 6.26, 'disc'], [8.8, 4.8, 'lance'], [-8, 5.8, 'scatter'], [-11.2, -4, 'saber'], [0, -7, 'stream'], [10, -8, 'maul']],
  },
]

const PI = Math.PI
const TAU = 2 * PI
const { sin, cos } = Math
const palettes = [
  {
    sky: ['#8da7bf','#aecadc','#d8e4eb','#fff5e9','#f5ecea'],
    cloud: '#fffbef', shade: '#aaa8bf', mist: '#e5e9e8',
    floor: ['#aebcc8','#bac6d0','#b6c4d0','#b8c2cc'],
    cloth:'#8596a7', trim:'#f7e8c9', light:'#efe6d2', upper:'#ffddb4',
    shadow:'#39384f', stone:'#8494a7', ridge:'#d3d7dd', city:'#99a7b3',
  },
  {
    sky: ['#9293b5','#a7b9d9','#d4dce7','#faf1ec','#e9e0ee'],
    cloud:'#fff8f3', shade:'#9b9dba', mist:'#dce2ed',
    floor:['#a6b5ca','#a9b9ce','#b2bfd1','#afbfce'],
    cloth:'#9092ab', trim:'#eddee2', light:'#daeefe', upper:'#ffcec5',
    shadow:'#353852', stone:'#7c8ca9', ridge:'#c5d3e4', city:'#94a2bc',
  },
  {
    sky: ['#9693b2','#bcbacf','#d9d8d9','#fff0d9','#f5d9cc'],
    cloud:'#fff5e8', shade:'#bcaebb', mist:'#eae2e2',
    floor:['#b2b5c2','#b8b9c4','#b7b6c0','#bfbdc8'],
    cloth:'#948994', trim:'#f4d7ba', light:'#ffe6c8', upper:'#ffcb9e',
    shadow:'#3c334c', stone:'#8e8b9d', ridge:'#d8d4d7', city:'#b4aab6',
  },
]

function randomGenerator(seed) {
  let state = seed
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function paper(w, h = w) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas.getContext('2d')
}

function paint(ctx) {
  const tex = new THREE.CanvasTexture(ctx.canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function wash(ctx, stops, x = 0, y = 0, w = 0, h = ctx.canvas.height) {
  const g = ctx.createLinearGradient(x, y, w, h)
  stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color))
  return g
}

function smear(ctx, x, y, radius, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius)
  g.addColorStop(0, color)
  g.addColorStop(1, color + '00')
  ctx.globalAlpha = alpha
  ctx.fillStyle = g
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  ctx.globalAlpha = 1
}

function stroke(ctx, color, width, ...pts) {
  ctx.beginPath()
  for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1])
  ctx.lineWidth = width
  ctx.strokeStyle = color
  ctx.stroke()
}


// Ragged bristles and the occasional trailing hair. The same brush is used
// in metre space on the floor and in texture space on the vertical panels.
function brush(ctx, x, y, w, h, slope, color, rand) {
  ctx.save()
  ctx.translate(x,y)
  ctx.transform(w,slope*w,0,h,0,0)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0,0)
  ctx.lineTo(.46,-.13)
  ctx.lineTo(1,-.27)
  for (let j=0; j<8; j++) {
    ctx.lineTo(.71+.24*rand(),j*.11)
    ctx.lineTo(.94+.12*rand(),j*.11+.04)
  }
  ctx.lineTo(.16,.85)
  ctx.lineTo(-.09,.74)
  ctx.lineTo(.19,.65)
  ctx.lineTo(.04,.48)
  ctx.fill()
  ctx.fillRect(.26,.94,.51,.046)
  ctx.fillRect(.02,1,.45,.035)
  ctx.restore()
}

// Brush textures are projected in metres with a different offset per surface.
function patina() {
  const ctx = paper(512)
  const random = randomGenerator(43887)
  ctx.fillStyle = '#d2cfc7'
  ctx.fillRect(0, 0, 512, 512)
  for (let i=0;i<310;i++) {
    const x = random()*512-36, y = random()*512, w = 11+random()*115
    const tone = ['#75667820','#fffcd939','#59688b37','#f4fdff38'][i%4]
    brush(ctx,x,y,w,2+random()**2*25,-.41+random()*.22,tone,random)
  }
  for (let i=0;i<7800;i++) {
    const x = random()*512, y = random()*512
    if (i<167) {
      const w = random()**4*93
      const c = random()>.5 ? '#f0ecb977' : '#3e354570'
      stroke(ctx,c,random()*.79+.24,x,y,x+w*.35,y-w*.3,x+w*.52,y-w*.33,x+w,y-w*.71)
    } else {
      ctx.fillStyle = i%3 ? '#61506866' : '#ffffd999'
      ctx.fillRect(x,y,.56+random()**4*2,.74+random()**6*2.7)
    }
  }
  const texture = new THREE.CanvasTexture(ctx.canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 2
  return texture
}

// Static shapes are combined as they're drawn. Corner bevels, soft occlusion,
// the warm sky light and the cold bounce are painted directly into vertices.
class Masonry {
  p = []
  uv = []
  c = []
  indices = []
  frame = [0, 0, 0, 1, 0]
  swatches = new Map()

  at(x, y, z, yaw, draw) {
    const old = this.frame
    const [, , , c, s] = old
    this.frame = [...this.world([x, y, z]), c * cos(yaw) - s * sin(yaw), c * sin(yaw) + s * cos(yaw)]
    draw()
    this.frame = old
  }

  world([x, y, z]) {
    const [u, v, w, c, s] = this.frame
    return [u + c * x + s * z, v + y, w + c * z - s * x]
  }

  face(points, color, lum = 1, shade = 1) {
    let rgb = this.swatches.get(color)
    if (!rgb) {
      rgb = new THREE.Color(color)
      this.swatches.set(color, rgb)
    }
    // Each planar polygon gets a continuous local projection. Avoid visible
    // distortion on bevels and the tapered crown of each spire.
    const [a,b,c] = points
    const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2]
    const vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2]
    const nx = Math.abs(uy*vz-uz*vy), ny = Math.abs(uz*vx-ux*vz), nz = Math.abs(ux*vy-uy*vx)
    const horizontal = nx > Math.max(ny,nz) ? 2 : 0
    const vertical = ny > Math.max(nx,nz) ? 2 : 1
    const start = this.p.length / 3
    for (let i = 0; i < points.length; i++) {
      const f = lum * (i < 2 ? shade : 1)
      this.p.push(...this.world(points[i]))
      this.uv.push(points[i][horizontal]*.343+this.frame[0]*.47,points[i][vertical]*.343+this.frame[2]*.33)
      this.c.push(rgb.r*f*(.81+.19*f), rgb.g*f, rgb.b*f*(1.17-.17*f))
      if (i >= 2) this.indices.push(start, start + i - 1, start + i)
    }
  }

  // Draw a box or a tapered, chamfered plinth. Top faces catch the sun.
  box(x, y, z, w, h, d, color, bevel = 0, topScale = 1, shade = .69) {
    const hw = w / 2, hd = d / 2, b = Math.min(bevel, hw * .95, hd * .95)
    const corners = b > 0 ?
      [[-hw+b,hd],[hw-b,hd],[hw,hd-b],[hw,-hd+b],[hw-b,-hd],[-hw+b,-hd],[-hw,-hd+b],[-hw,hd-b]] :
      [[-hw,hd],[hw,hd],[hw,-hd],[-hw,-hd]]
    const bottom = corners.map(([u,v]) => [x+u, y-h/2, z+v])
    const top = corners.map(([u,v]) => [x+u*topScale, y+h/2, z+v*topScale])
    const [, , , c, s] = this.frame
    for (let i = 0; i < corners.length; i++) {
      const j = (i + 1) % corners.length
      const angle = i * TAU / corners.length
      const fx = s * cos(angle) + c * sin(angle)
      const fz = c * cos(angle) - s * sin(angle)
      const brightness = .84 + .68 * Math.max(-fx - .39 * fz, 0) - .29 * fx
      this.face([bottom[i], bottom[j], top[j], top[i]], color, brightness, shade)
    }
    this.face(top, color, 1.79)
    this.face(bottom, color, .35)
  }

  panel(x, y, z, w, h, color, shade = 1) {
    const l = x - w/2, r = x + w/2, u = y + h/2, b = y - h/2
    this.face([[l,b,z],[r,b,z],[r,u,z],[l,u,z]], color, 1, shade)
  }

  // Rectangular strut in the local XY plane.
  bar(x, y, X, Y, z, width, d, color) {
    const a = Math.atan2(Y - y, X - x)
    const u = .5 * width * sin(a), v = .5 * width * cos(a)
    const front = [[x+u,y-v,z],[X+u,Y-v,z],[X-u,Y+v,z],[x-u,y+v,z]]
    this.face(front, color, 1, .75)
    if (!d) return
    const back = front.map(([x,y]) => [x, y, z - d])
    this.face(back, color, .62)
    for (let i = 0; i < 4; i++) {
      const j = (i+1) % 4
      this.face([front[i],front[j],back[j],back[i]],color,[.42,.67,1.7,.9][i])
    }
  }

  ring(x, y, z, r, width, color, count = 72, start = 0, end = TAU) {
    const pos = (a, radius) => [x+cos(a)*radius, y+sin(a)*radius, z]
    for (let i = 0; i < count; i++) {
      const a = start + (end-start)*i/count, b = start + (end-start)*(i+1)/count
      this.face([pos(a,r),pos(b,r),pos(b,r-width),pos(a,r-width)], color, 1+.25*sin(3*a+1), .7)
    }
  }

  // Compress local colour into a narrow value range at each depth. This
  // separates play space from skyline without washing out moving actors.
  wash(palette, layer) {
    const start = this.end ?? 0
    const low = new THREE.Color(palette.shadow)
    const high = new THREE.Color(palette.ridge)
    const tint = new THREE.Color(palette.city)
    const fog = new THREE.Color(palette.mist)
    const glint = new THREE.Color(palette.trim)
    const color = new THREE.Color()
    const body = new THREE.Color(palette.stone)
    for (let i = start; i < this.c.length; i += 3) {
      const r = this.c[i], g = this.c[i+1], b = this.c[i+2]
      const v = Math.min(1, Math.sqrt(.25*r+.6*g+.15*b))
      const y = this.p[i+1]
      if (layer === 'court') {
        if (v < .48) color.copy(low).lerp(body,1.73*v)
        else color.copy(body).lerp(high,Math.min(1,(v-.48)*2))
        if (r > .78 && g > .17 && b < .35) color.lerp(glint,.81)
      } else if (layer === 'rail') {
        color.copy(low).lerp(high,.43+v*.39)
      } else {
        const landmark = layer==='tower'
        const haze = landmark ? -.04 : .20
        const below = .42*Math.max(0, 1-Math.max(0,y)/8)
        const light = .085*Math.cos(.26*this.p[i]+.17*y)
        color.copy(tint).lerp(fog,haze+below+.29*v+light)
        if (r > .78 && g > .18 && b < .35) color.lerp(glint,.32)
      }
      color.toArray(this.c,i)
    }
    this.end = this.c.length
  }

  mesh(parent, texture = null) {
    const geom = new THREE.BufferGeometry()
    geom.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv,2))
    geom.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3))
    geom.setIndex(this.indices)
    const material = new THREE.MeshBasicMaterial({vertexColors:true, map:texture, side:THREE.DoubleSide})
    if (texture) material.color.setRGB(1.24, 1.27, 1.36)
    const mesh = new THREE.Mesh(geom, material)
    parent.add(mesh)
    return mesh
  }
}

// A hand-coloured panorama keeps the fine, distant city silhouette cheap.
function panorama(parent, palette, index, rand) {
  const W = 4096, H = 2048
  const ctx = paper(W, H)
  ctx.fillStyle = wash(ctx, palette.sky, 0, 440, 0, 1190)
  ctx.fillRect(0, 0, W, H)

  const sunX = W * [.573, .399, .589][index]
  const sunY = [756, 787, 782][index]
  parent.userData.sunPosition = new THREE.Vector3().setFromSphericalCoords(102, Math.PI * sunY / H, Math.PI * 2 * sunX / W)
  const sun = index === 1 ? '#fff4ec' : '#fff8e0'
  smear(ctx, sunX, sunY, 440, sun, .56)

  // Angular, dry-brushed banks of cloud lit along one edge.
  for (let i = 0; i < 175; i++) {
    const x = rand() * W, y = 400 + rand()*590, w = 95 + rand()*420
    const h = (10 + rand()*53) * (.45 + (1000-y)/560)
    const left = sunX < x
    const shape = []
    for (let j = 0; j < 17; j++) {
      shape.push([w * j/16, -h * Math.sqrt(sin(PI * j/16)) * (.63+rand()*.32)])
    }
    const bright = i % 3 === 0
    for (const offset of [0, x+w > W ? -W : W]) {
      ctx.save()
      ctx.translate(x+offset,y)
      ctx.globalAlpha = .14+rand()*.33
      ctx.beginPath()
      ctx.moveTo(0,0)
      for (let k=0;k<shape.length-1;k++) {
        const [u,v]=shape[k], [u1,v1]=shape[k+1]
        ctx.quadraticCurveTo(u,v,(u+u1)/2,(v+v1)/2)
      }
      ctx.lineTo(w,0)
      ctx.lineTo(w*.66, h*.12)
      ctx.lineTo(w*.18, h*.24)
      ctx.fillStyle = wash(ctx, [palette.cloud, bright ? palette.cloud : palette.shade], 0, -h, 0, 0)
      ctx.fill()
      ctx.globalAlpha = .12
      for (let j = 0; j < 8; j++) {
        const l = (.04+rand()*.55)*w
        const start = (left ? -.15 : .48)*w + rand()*w*.35
        ctx.fillStyle = palette.cloud
        ctx.fillRect(start,rand()*h*.49, l, 1.5 + rand()*3)
      }
      ctx.restore()
    }
  }
  smear(ctx, sunX, sunY, 205, sun, .78)
  ctx.fillStyle = '#fff9dc'
  ctx.beginPath()
  ctx.arc(sunX, sunY, [48,38,63][index], 0, TAU)
  ctx.fill()

  // Distant roofscapes and aerials, painted at three depths.
  for (let layer = 0; layer < 3; layer++) {
    ctx.globalAlpha = .19 + layer*.085
    ctx.fillStyle = wash(ctx, [palette.shade, '#315665', palette.mist], 0,670,0,1110)
    let x = 0
    ctx.beginPath()
    while (x < W) {
      const w = 13 + rand()*45
      const h = 80 + rand() * 84 + rand()**6 * 155 - layer*27
      const y = 1055-h
      ctx.rect(x, y, w, h+180)
      ctx.rect(x+w*.13, y-11, w*.74, 11)
      if (rand() > .46) {
        ctx.rect(x+w*.36,y-20,w*.28,11)
        ctx.rect(x+w*.49,y-53,1.7,50)
      } else {
        ctx.rect(x+w*.11,y-21,w*.53,20)
        ctx.rect(x+w*.19,y-33,w*.39,19)
      }
      x += w+rand()*9
    }
    ctx.fill()
  }
  ctx.globalAlpha = 1
  ctx.fillStyle = wash(ctx, [palette.mist+'00', palette.mist], 0, 884, 0, 1100)
  ctx.fillRect(0, 884, W, H-884)
  if (index === 1) {
    ctx.fillStyle = '#fff7ce'
    for (let i = 0; i < 650; i++) ctx.fillRect(rand()*W,rand()*733,1+rand(),1+rand())
  }

  const geom = new THREE.SphereGeometry(102, 80, 42)
  const mesh = new THREE.Mesh(geom, new THREE.MeshBasicMaterial({
    map: paint(ctx), side: THREE.BackSide, fog: false, depthWrite: false,
  }))
  mesh.rotation.y = PI/2
  mesh.renderOrder = -10
  parent.add(mesh)
}

// Broad stone tiles, edge wear and softly projected shadows baked on the deck.
function deck(parent, map, pal, index, rand) {
  const [X,Z] = map.bounds
  const ctx = paper(2048)
  const W = X*2, H = Z*2
  ctx.scale(2048/W,2048/H)
  ctx.translate(X,Z)
  ctx.fillStyle = pal.stone
  ctx.fillRect(-X,-Z,W,H)
  const u = W/7,v = H/8
  for (let j=0; j<8; j++) {
    for (let i=0; i<7; i++) {
      const x = i*u-X,z = j*v-Z
      ctx.fillStyle = pal.floor[Math.floor(rand()*4)]
      ctx.fillRect(x+.011,z+.011,u-.022,v-.022)
      stroke(ctx,'#f5f7efad',.018,x+.025,z+v-.035,x+.025,z+.025,x+u-.03,z+.025)
    }
  }

  // Sun-bleached safety lines and recessed drains run outside the lanes.
  const chalk = '#f0eee2a3', amber = index===1 ? '#ffd262db' : '#ebc67da8'
  for (const side of [-1,1]) {
    const x = side*(X-1.05)
    stroke(ctx,'#657585',.176,x,-Z,x,Z)
    for (let z=-Z;z<Z;z+=.19) {
      stroke(ctx,'#acc4cc',.071,x-.08,z,x+.08,z)
    }
    stroke(ctx,amber,index===1 ? .26 : .096,x-side*.34,-Z,x-side*.34,Z)
    if (index===0) {
      const u=side*4.02
      stroke(ctx,chalk,.071,u,Z,u,6.42)
      stroke(ctx,chalk,.071,u,-Z,u,-6.38)
      for (const s of [-1,1]) {
        const v=s*5.73
        stroke(ctx,chalk,.071,u,v,u-side*1.17,v)
      }
    } else if (index===1) {
      for(let z=-Z; z<Z; z+=.61) {
        ctx.fillStyle='#f8ebdfa8'
        ctx.fillRect(side*2.65,z,.085,.32)
      }
    } else {
      for (let z=-Z; z<Z; z+=.58) {
        stroke(ctx,amber,.129,x+side*.56,z,x+side*.85,z+.25)
      }
    }
  }
  const dryInk = randomGenerator(72)
  for (let i=0;i<120;i++) {
    const x=(dryInk()-.5)*W, z=(dryInk()-.5)*H
    brush(ctx,x,z,dryInk()*2.3,.13+dryInk()*.39,-.47+dryInk()*.07,
      i%3 ? '#fcfdfe20' : '#48577a10',dryInk)
  }
  for (let i=0;i<1650;i++) {
    const x = rand()*W-X, z = rand()*H-Z
    const w = .04+rand()**5*1.54
    ctx.fillStyle = i%3 ? '#43537a11' : '#f1f4ee32'
    ctx.beginPath()
    ctx.moveTo(x,z)
    ctx.lineTo(x+w,z-w*.45)
    ctx.lineTo(x+w*.48,z-w*.12)
    ctx.lineTo(x+w*.78,z-w*.23)
    ctx.lineTo(x-.025,z+.022)
    ctx.fill()
  }
  const dry = randomGenerator(125)
  for (let i=0;i<280;i++) {
    const x = dry()*W-X, z = dry()*H-Z
    const w = .24+dry()*1.85
    brush(ctx,x,z,w,.032+dry()*.16,-.41+dry()*.22,i%3 ? '#344b7414' : '#fff4d832',dry)
  }
  ctx.fillStyle = wash(ctx,['#36355849','#677c9d02','#fff8e72e','#52568d35'],-X,Z,X,-Z)
  ctx.fillRect(-X,-Z,W,H)

  const solids = [...map.boxes, [0,-Z,W,.1,1],[-X,0,.12,H,1],[0,Z,W,.1,1],[X,0,.12,H,1]]
  for (const [x,z,w,d,h] of solids) {
    const l=x-w*.5, r=x+w*.5, t=z-d*.5, b=z+d*.5
    const dx=.82*h, dz=.37*h
    ctx.fillStyle = wash(ctx,['#2e2b5087','#48487550'],x,z,x+dx+.6,z+dz+.6)
    ctx.beginPath()
    for (const [a,c] of [[l,t],[r,t],[r+dx,t+dz],[r+dx,b+dz],[l+dx,b+dz],[l,b]]) ctx.lineTo(a,c)
    ctx.fill()
    if (w < 4 && d < 4) {
      for (let j=0;j<6;j++) {
        const px = r+dx*(.25+dry()*.74)
        const pz = b+(px-r)*(dz/dx)+.062*dry()
        brush(ctx,px,pz,-(.04+dry()*.34),.025,.44,j%3 ? '#41365628' : '#f9efe134',dry)
      }
    }
    for (let j=1; j<=18; j++) {
      const f = .021*j
      ctx.fillStyle = '#211d4010'
      ctx.fillRect(l-f,t-f,w+2*f,d+2*f)
    }
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W,H),new THREE.MeshBasicMaterial({map:paint(ctx)}))
  mesh.rotation.x = -PI/2
  parent.add(mesh)
}

const ink='#293646', steel='#5e7283', silver='#a1b1bc', ice='#dfe8ec'
const orange='#e9a456', beforeDawn='#76889e'

// All the repeating grilles, seams and structural ribs share the same
// geometry batch. A small number of planes carry the hand-lettered signs.
function decal(parent,canvas,x,y,z,w,h,yaw=0) {
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({
    map:paint(canvas),alphaTest:.24,side:THREE.DoubleSide,
  }))
  panel.position.set(x,y,z)
  panel.rotation.y=yaw
  parent.add(panel)
  return panel
}

function label(parent, b, text, x,y,z,w,h,yaw=0, light=false) {
  const ctx=paper(384,136)
  ctx.fillStyle=light ? '#eeeeda' : '#334359'
  ctx.font='900 126px sans-serif'
  ctx.textAlign='center'
  ctx.fillText(text,192,115,376)
  decal(parent,ctx,...b.world([x,y,z]),w,h,yaw)
}

// Directional sunlight on pale metal with cooler shadows on the lee side.
function daylight(b, tint, amount) {
  const fog = new THREE.Color(tint)
  const c = new THREE.Color()
  for (let i=0;i<b.c.length;i+=3) {
    const v = b.c[i]*.25+b.c[i+1]*.65+b.c[i+2]*.1
    c.fromArray(b.c,i)
    if (v>.76) c.multiplyScalar((.76+.19*(v-.76))/v)
    c.lerp(fog,amount)
    c.toArray(b.c,i)
  }
}

function louvres(b,x,y,z,w,h,count) {
  b.panel(x,y,z,w,h,ink,.65)
  const spacing=h/count
  for (let i=0;i<count;i++) {
    const v=y+h*.5-(i+.5)*spacing
    b.panel(x,v,z+.005,w-.025,.63*spacing,steel,.44)
    b.panel(x,v+.27*spacing,z+.012,w-.025,.12*spacing,silver)
  }
  for (const s of [-1,1]) b.box(x+s*w*.5,y,z,.032,h+.057,.056,steel)
}

function cooler(b,w,d,h,tall) {
  b.box(0,.078,0,w,.156,d,steel,.024)
  b.box(0,.14+(h-.23)*.5,0,w-.026,h-.23,d-.026,silver,.037,1,.68)
  b.box(0,h-.091,0,w,.065,d,steel,.025)
  b.box(0,h-.035,0,w,.07,d,ice,.018)
  const lip=d*.5
  for (let i=0;i<4;i++) b.at(0,0,0,i*PI*.5,()=>{
    const width=i%2 ? d : w, edge=(i%2 ? w : d)*.5
    if (tall) {
      const ht=h*.32
      louvres(b,0,h-ht/2-.194,edge-.007,width-.22,ht,11)
      b.box(0,h-ht-.293,edge-.01,width-.053,.105,.044,steel)
      b.panel(0,.3,edge-.005,width-.11,.032,steel)
      b.panel(-width*.12,(h-ht)*.5,edge-.007,.019,h-ht-.36,steel)
      b.panel(-width*.203,1.23,edge-.005,.061,.204,ink)
      b.panel(width*.291,.784,edge-.004,.209,.114,ice)
      b.panel(width*.291,.813,edge,.209,.055,orange)
    } else {
      louvres(b,-width*.092,.556,edge-.006,width*.666,.563,6)
      b.panel(width*.311,.555,edge-.007,.016,.68,steel)
      b.panel(width*.376,.697,edge-.006,.099,.087,ink)
      b.panel(width*.376,.604,edge-.002,.099,.025,orange)
    }
  })
  if (tall) {
    for (const x of [-w*.417,-w*.354]) {
      b.box(x,.94,lip,.058,1.74,.07,steel,.02)
      for (let i=0;i<3;i++) b.box(x,.3+i*.62,lip,.069,.046,.096,ice)
    }
  } else {
    b.box(0,h+.003,0,w*.83,.007,d*.61,steel)
    for (let k=0;k<12;k++) b.box((k-5.5)*w*.067,h+.008,0,.045,.009,d*.62,silver)
  }
}

function cover(b,map,pal,index,parent) {
  let id=0
  for (const [x,z,w,d,h] of map.boxes) {
    b.at(x,0,z,0,()=>{
      const tall=h>1.5
      if (index===0 || (index===1 && !tall)) {
        cooler(b,w,d,h,tall)
        if (tall && parent) label(parent,b,'0'+(++id),w*.21,1.68,d*.5+.001,.67,.347)
      } else if (index===1) {
        // Box-section steel support with bolted flange plates.
        b.box(0,.285,0,w,.57,d,steel,.035)
        b.box(0,h*.5,0,w-.27,h,d-.25,steel,.014)
        for(const s of [-1,1]) {
          b.box(0,h*.5,s*(d*.5-.063),w-.046,h,.096,silver)
          for (const t of [-1,1]) b.box(t*(w*.5-.086),h*.5,s*(d*.5-.08),.112,h,.13,steel)
        }
        b.box(0,h-.183,0,w,.366,d,silver)
        b.box(0,2.008,0,w+.012,.91,d+.012,ink)
        b.box(0,2.485,0,w+.016,.069,d+.016,orange)
        if (parent) {
          const ctx=paper(512,256)
          ctx.fillStyle='#f5f6ed'
          ctx.font='bold 141px sans-serif'
          ctx.fillText('23 St',45,179)
          decal(parent,ctx,x,2.02,z+d*.5+.017,w*.85,.7)
        }
      } else {
        // Unfinished reinforced concrete, with formwork seams and tie holes.
        b.box(0,h*.5,0,w,h,d,'#acadb2',.031)
        for (let i=0;i<4;i++) b.at(0,0,0,i*PI*.5,()=>{
          const width=i%2 ? d : w, edge=(i%2 ? w : d)*.5+.004
          const rows=tall ? 4 : 1
          for (let j=0;j<rows;j++) {
            const v=h*(j+.5)/rows
            for (const s of [-1,1]) b.panel(s*width*.329,v,edge,.042,.042,steel)
            if (j>0) b.panel(0,j*h/rows,edge,width-.07,.017,beforeDawn)
          }
          b.panel(width*.14,h/2,edge,.011,h,steel)
          if (tall) {
            b.panel(0,1.18,edge+.003,width-.048,.207,'#d69549')
            b.panel(0,1.035,edge+.003,width-.048,.048,ice)
          } else {
            b.panel(0,.71,edge+.003,width-.064,.115,'#d69549')
            for (let j=-2;j<3;j++) b.bar(j*.203-.061,.653,j*.203+.039,.764,edge+.01,.071,0,ink)
          }
        })
        if (tall && parent) label(parent,b,'B'+(++id),-w*.185,1.746,d*.5+.015,.75,.32)
      }
    })
  }
}

function balustrade(b,map,glows,index=0) {
  const [X,Z]=map.bounds
  for(let i=0;i<4;i++) {
    const outer=i%2 ? X : Z
    const half=i%2 ? Z : X
    const count=Math.ceil(.72*half)
    b.at(0,0,0,i*PI/2,()=>b.at(0,0,-outer-.15,0,()=>{
      b.box(0,-.27,0,half*2+.4,1.09,.37,steel)
      b.box(0,.271,0,half*2+.5,.098,.42,silver)
      b.box(0,.687,0,half*2+.42,.061,.063,steel)
      b.box(0,1.107,0,half*2+.42,.086,.091,index===2 ? orange : steel)
      for(let j=0;j<count;j++) {
        const x=-half+j*half*2/count
        b.box(x,.734,0,.08,.846,.081,index===2 ? orange : steel)
        if (j%4===2) {
          b.box(x,.349,0,.283,.274,.228,steel)
          b.panel(x,.36,.119,.18,.078,ice)
        }
      }
    }))
  }
}
function cable(b, width, h1, h2, sag, z, thickness) {
  let last = h1
  for (let j=1; j<=16; j++) {
    const t = j/16
    const y = h1+(h2-h1)*t-4*t*(1-t)*sag
    b.bar((j-1)*width/16,last,t*width,y,z,thickness,thickness,ink)
    last=y
  }
}

// Each block gets a different slice of the curtain-wall atlas. Reflected
// neighbouring towers sit beneath the mullions and the drawn office blinds.
function officeAtlas(style,random) {
  const c=paper(1024,1536)
  const concrete=style===1
  const row=64,col=32
  c.fillStyle=wash(c,concrete ? ['#dae0e4','#a5b1be','#848c9c'] : ['#dbe2ec','#abbfd0','#788a9f'])
  c.fillRect(0,0,1024,1536)
  for (let i=0;i<9;i++) {
    const x=random()*1024, w=56+random()*173, y=176+random()*870
    c.fillStyle=i%2 ? '#52688744' : '#35445d39'
    c.fillRect(x,y,w,1536-y)
    c.fillStyle='#59638548'
    c.fillRect(x+w*.23,y-76,w*.66,76)
    c.fillRect(x+w*.74,y-172,4,121)
  }
  for(let i=0;i<360;i++){
    brush(c,random()*1324-294,random()*1636,54+random()*388,random()*33,
      -.58+random()*.11,i%2 ? '#fffaee23' : '#41517612',random)
  }
  for(let j=0;j<24;j++) {
    const y=j*row
    for(let i=0;i<32;i++) {
      const x=i*col
      const r=random()
      c.fillStyle=r<.11 ? '#ffebc3aa' : r<.51 ? '#3c465c24' : '#f1f4f226'
      c.fillRect(x,y,col,row)
      if (r>.74) {
        c.fillStyle='#f2e6d755'
        c.fillRect(x+1,y+6,col-3,random()*36)
      } else if (r<.24) {
        c.fillStyle='#faf7e688'
        c.fillRect(x+4,y+35,col-9,2.5)
      }
      c.fillStyle=concrete ? '#4759726a' : '#51638296'
      c.fillRect(x,y,3,row)
      c.fillStyle=concrete ? '#c8c9cd' : '#f9fbf3aa'
      c.fillRect(x+2,y,concrete ? 7 : 1.3,row)
    }
    c.fillStyle=concrete ? '#c0c7ce' : '#485c7787'
    c.fillRect(0,y,1024,concrete ? 21 : 6)
    c.fillStyle='#48536d96'
    c.fillRect(0,y+5,1024,2)
    c.fillStyle='#e5edf5bd'
    c.fillRect(0,y,1024,1.7)
  }
  const map=paint(c)
  map.wrapS=map.wrapT=THREE.RepeatWrapping
  return map
}

class Facades {
  positions=[]
  uv=[]
  values=[]
  paint(b,w,d,h,offset,tint) {
    for(let i=0;i<4;i++) b.at(0,0,0,i*PI*.5,()=>{
      const width=i%2 ? d : w, z=(i%2 ? w : d)*.5
      const [,, , c,s]=b.frame
      const brightness=.84-.26*s+.12*c
      for(const k of [0,1,2,0,2,3]) {
        const u=k===1||k===2 ? 1 : 0, v=k<2 ? 0 : 1
        const pt=b.world([(u-.5)*width,v*h,z])
        this.positions.push(...pt)
        this.uv.push(offset+u*Math.round(width/.98)/32,1+(v-1)*Math.round(h/2.65)/24)
        const fade=brightness*(v ? 1 : .65)
        this.values.push(tint.r*fade,tint.g*fade,tint.b*fade)
      }
    })
  }
  add(parent,style,rand) {
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.values,3))
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2))
    const mat=new THREE.MeshBasicMaterial({map:officeAtlas(style,rand),vertexColors:true,side:THREE.DoubleSide})
    parent.add(new THREE.Mesh(g,mat))
  }
}

function tank(b,x,y,z) {
  b.at(x,y,z,0,()=>{
    for(const s of [-1,1]) {
      for(const t of [-1,1]) b.box(s*1.42,1.55,t*1.42,.19,3.1,.19,steel)
      for(const v of [-1,1]) b.bar(v*1.42,.15,-v*1.42,2.84,s*1.42,.091,.094,steel)
    }
    b.box(0,3.02,0,4.05,.3,4.05,steel)
    const seg=20
    for(let i=0;i<seg;i++) {
      const a=i*TAU/seg, u=(i+1)*TAU/seg
      const p=(angle,h,r=2.06)=>[cos(angle)*r,h,sin(angle)*r]
      const shade=.94-.21*cos(a)
      b.face([p(a,3.12),p(u,3.12),p(u,7.62),p(a,7.62)],'#998f88',shade,.59)
      for (const h of [3.42,4.02,5.61,7.2]) {
        b.face([p(a,h,2.08),p(u,h,2.08),p(u,h+.078,2.08),p(a,h+.078,2.08)],steel)
      }
      b.face([p(a,7.62,2.26),p(u,7.62,2.26),[0,8.76,0]],'#697885',shade)
    }
    for(const s of [-1,1]) b.box(s*.37,4.04,2.18,.072,8.08,.073,steel)
    for(let i=0;i<19;i++) b.box(0,.36+i*.41,2.18,.78,.062,.063,steel)
  })
}

function rooftops(b,pal,index,rand,glows,parent) {
  const cladding=[new Facades(),new Facades()]
  const tower=(x,z,w,d,h,a,style,top=0)=>{
    const tint=new THREE.Color(['#e3e7f0','#eff4f8','#f6f0f0','#ccd6e4'][Math.floor(rand()*4)])
    b.at(x,h,z,a,()=>{
      const section=(u,v,height,y)=>{
        b.at(0,y-height,0,0,()=>cladding[style].paint(b,u,v,height,rand(),tint))
        b.box(0,y,0,u+.13,.18,v+.13,silver)
        for (const side of [-1,1]) {
          b.box(side*(u/2-.081),y-height/2,0,.15,height,v+.078,'#8d9eb0')
        }
      }
      section(w,d,h+28,0)
      if (top===1) {
        // Tapered Manhattan office tower with a communications mast.
        section(w*.78,d*.77,3.3,3.3)
        section(w*.59,d*.6,3.21,6.51)
        section(w*.42,d*.41,2.74,9.25)
        b.box(0,10.4,0,w*.276,2.31,d*.28,silver)
        b.box(0,13.27,0,1.05,4.35,1.02,steel)
        b.box(0,17.88,0,.217,7.9,.221,steel)
        b.box(0,21.67,0,.26,.26,.26,'#fff7df')
      } else {
        b.box(0,.65,0,w*.44,1.3,d*.55,'#9aadb9')
        if (top===2) tank(b,-w*.19,0,0)
        else {
          b.box(0,1.49,0,w*.41,.38,d*.46,steel)
          for(let i=0;i<4;i++) b.box(w*(-.27+.14*i),.474,d*.36,w*.115,.87,.79,'#8796a4')
          if (rand()>.43) {
            b.box(w*.29,2.61,0,.092,5.22,.092,steel)
            b.box(w*.29,4.22,0,.88,.091,.083,steel)
          }
        }
      }
    })
  }
  // Deliberate setbacks leave an open patch of sky behind the first encounter.
  tower(6.7,-55,11.5,9.7,14.6,.24,1,1)
  tower(23.5,-30,12.23,10.04,21.6,-.42,0)
  tower(35.45,-18,11.7,14.8,33.8,-.16,1)
  tower(-24.6,-27,11.2,11.7,9.4,.31,0,2)
  tower(-34.9,-32,8.8,9.3,24,.28,0)
  tower(-9,-42,8.6,11.05,6.3,.42,1)
  tower(3.8,-30,13.2,10,3.8,.3,0)
  tower(-3,-58.6,5.6,9,22.51,.14,0)
  tower(-18.35,-53.5,12,14,13.4,.24,1)
  tower(32.4,-49.4,13.82,11.52,26.48,-.3,0)
  tower(15.3,-46.1,9.2,10,8.6,.21,1)
  for(let side of [-1,1]) {
    for(let i=-1;i<=2;i++) {
      const x=side*(22.7+rand()*6.15)
      tower(x,i*10.2+2,8.9+rand()*2,7.7+rand()*.52,4+rand()*18,rand()*.31,+(i%2===0),i===2 ? 2 : 0)
    }
    for(let j=0;j<8;j++) {
      tower(side*(37+rand()*12),j*9.4-17,8+rand()*7,8+rand()*5,8+rand()*28,.35*rand(),j%2)
    }
  }
  for(let j=-2;j<=2;j++) {
    tower(j*10.36,31+rand()*9,9.4,10,rand()*18,.21,j%2===0 ? 0 : 1,j===1 ? 2 : 0)
    tower(j*12.12,48.81+rand()*10,11.7,12,8+rand()*35,-.11,j%2===0 ? 1 : 0)
  }
  cladding.forEach((f,i)=>f.add(parent,i,rand))
}

function utilityRoom(parent,b,map,index) {
  const [X,Z]=map.bounds
  b.at(3,0,Z+3,PI,()=>{
    b.box(0,2.21,0,13.1,6.55,5.62,silver)
    b.box(0,5.55,0,13.3,.195,5.74,steel)
    b.box(-1,5.91,0,7.54,.71,3.82,steel)
    b.box(0,3.36,2.87,13.11,.18,.32,steel)
    b.box(0,3.46,2.89,13.16,.056,.39,ice)
    for(let j=-3;j<=3;j++) b.panel(1.89*j,2.41,2.816,.024,5.75,steel)
    b.box(0,1.31,2.833,2.55,2.62,.086,ink)
    for (const s of [-1,1]) {
      b.panel(s*.612,1.29,2.887,1.166,2.52,steel)
      b.panel(s*.62,1.87,2.902,.46,.82,ink)
      b.box(s*.186,1.3,2.93,.049,.44,.058,silver)
    }
    b.panel(0,2.86,2.84,.77,.24,steel)
    label(parent,b,'EXIT',0,2.87,2.858,.66,.22,PI,true)
    label(parent,b,['47','23','09'][index],2.66,1.85,2.844,1.42,.89,PI)
    louvres(b,-3.77,1.64,2.842,2.28,1.71,9)
    b.box(-4,3.87,2.93,.12,7.75,.12,steel)
  })
  for(const s of [-1,1]) b.at(s*(X+1.11),0,-3,-s*PI/2,()=>{
    b.box(0,-1,0,12,2.55,1.78,'#9ea9b3')
    for(const x of [-3.2,0,3.2]) {
      b.box(x,.944,0,2.96,1.54,1.61,silver)
      louvres(b,x,.94,.819,2.52,1.14,6)
      b.box(x,1.71,0,3,.08,1.66,steel)
    }
  })
}
// A civilian traffic helicopter banks in a wide circuit beyond the roof.
function flyover(parent,animate) {
  const heli=new THREE.Group()
  parent.add(heli)
  const b=new Masonry()
  const paint='#5f7187'
  const contour=[
    [-2,.38,.33,.29],[-1.42,.18,.69,.75],[-.7,0,.99,1.02],
    [.76,-.045,1,.93],[1.49,-.1,.87,.79],[2.13,-.26,.49,.54],[2.37,-.37,.18,.18],
  ]
  const point=(i,k)=>{
    const [x,y,h,d]=contour[i],a=(k+.5)*TAU/10
    return [x,y+h*sin(a),d*cos(a)]
  }
  for (let i=1;i<contour.length;i++) {
    for (let k=0;k<10;k++) {
      const glass=i>=3 && (k<4 || k===9)
      b.face([point(i-1,k),point(i,k),point(i,k+1),point(i-1,k+1)],
        glass ? '#39485e' : paint,.83+.24*sin((k+1)*TAU/10))
    }
  }
  b.box(-.56,.87,0,2.29,.62,1.32,paint,.23,.77)
  b.box(-.32,1.38,0,.14,.73,.157,ink)
  b.box(-.32,1.73,0,.61,.13,.24,ink)
  b.bar(-6.49,.94,-1,.12,.193,.36,.38,paint)
  b.face([[-6.5,.52,.02],[-5.8,.97,.02],[-6.43,2.05,.02],[-6.87,2.05,.02]],paint)
  b.box(-5.65,.96,0,.65,.094,2.18,paint)
  for (const s of [-1,1]) {
    b.bar(-1.51,-1.547,1.49,-1.547,s*.9,.076,.08,ink)
    b.bar(1.49,-1.547,1.76,-1.39,s*.9,.076,.08,ink)
    for(const i of [-1,1]) b.bar(.78*i,-1.54,.64*i,-.68,s*.88,.087,.092,ink)
    b.bar(-1.09,-.55,1.41,-.55,s*.91,.133,.04,ice)
    b.bar(.62,-.47,.53,.74,s*.938,.087,.06,paint)
  }
  b.mesh(heli)
  const rotor=new Masonry()
  rotor.box(0,0,0,10.85,.045,.125,ink)
  rotor.box(0,0,0,.131,.045,10.85,ink)
  const main=rotor.mesh(heli)
  main.position.set(-.32,1.81,0)
  const tail=new Masonry()
  tail.bar(-.82,0,.82,0,0,.086,.068,ink)
  tail.bar(0,-.82,0,.82,0,.086,.068,ink)
  const rudder=tail.mesh(heli)
  rudder.position.set(-6.31,1.01,.26)
  heli.scale.setScalar(.77)
  animate.push(time=>{
    const a=time*.213-.59
    heli.position.set(15*sin(a),10.8+.75*sin(a*2.5)+.063*sin(time*4),-20.44+2*cos(a))
    heli.rotation.set(.039*sin(a),Math.atan2(2*sin(a),15*cos(a))+.12,-.043)
    main.rotation.y=time*27
    rudder.rotation.z=time*43
  })
}

function viaduct(b,x,y,z,yaw,length) {
  b.at(x,y,z,yaw,()=>{
    b.box(0,0,0,length,.82,4.72,steel)
    b.box(0,.4,0,length,.12,5,ink)
    for (const s of [-1,1]) {
      b.box(0,.57,s*.82,length,.22,.16,steel)
      b.box(0,.1,s*2.44,length,.04,.17,ink)
    }
  })
}

function elevatedRail(parent,b,animate) {
  viaduct(b,0,4,-22,0,100)
}

function construction(parent,b,animate) {
  b.box(0,0,-18,12,1,5,steel)
}

function haze(parent, glows, pal, rand, animate) {
  const ctx = paper(128)
  smear(ctx,64,64,64,'#fff0c8',.185)
  smear(ctx,64,64,29,'#f4e4c7',.13)
  const material = new THREE.SpriteMaterial({
    map:paint(ctx), blending:THREE.AdditiveBlending, transparent:true, depthWrite:false,
  })
  for (const loc of glows) {
    const halo = new THREE.Sprite(material)
    halo.position.set(...loc)
    const size = loc[2]<-18 ? 7 : 2.6
    halo.scale.set(size,size,1)
    parent.add(halo)
  }
  const sparks = []
  for (let i=0; i<265;i++) sparks.push((rand()-.5)*34, rand()*11, (rand()-.5)*32)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(sparks,3))
  const dust = new THREE.Points(geo,new THREE.PointsMaterial({
    color:pal.trim,size:.044,depthWrite:false,transparent:true,opacity:.65,
    blending:THREE.AdditiveBlending,
  }))
  parent.add(dust)
  animate.push(t => {
    const pos = geo.attributes.position
    for (let j=0; j<sparks.length; j+=3) {
      pos.array[j] = sparks[j]+sin(j+t*.4)*.4
      pos.array[j+1] = (sparks[j+1]+t*(.055+j*.00021))%11
    }
    pos.needsUpdate = true
  })
}

export function createArena(scene, index = 0) {
  const map = maps[index], pal = palettes[index]
  const rand = randomGenerator(8423+index*317)
  const parent = new THREE.Group()
  parent.name = ['Rooftop','High Line','The Works'][index]
  scene.add(parent)
  const background = scene.background, fog = scene.fog
  scene.background = new THREE.Color(pal.mist)
  scene.fog = new THREE.Fog(pal.mist,18,87)
  const key = new THREE.DirectionalLight(pal.upper,2.3)
  key.position.set(-12,15,-5)
  const fill = new THREE.DirectionalLight('#9bdbff',.72)
  fill.position.set(8,4,10)
  parent.add(key, fill, new THREE.HemisphereLight('#d9f5ff','#8b7288',1.55))
  const animate = [], glows = []
  let b = new Masonry()
  panorama(parent,pal,index,rand)
  deck(parent,map,pal,index,rand)
  cover(b,map,pal,index,parent)
  balustrade(b,map,glows,index)
  daylight(b,pal.city,.1)
  b.mesh(parent,patina())
  b = new Masonry()
  rooftops(b,pal,index,rand,glows,parent)
  utilityRoom(parent,b,map,index)
  if (index===0) flyover(parent,animate)
  if (index===1) elevatedRail(parent,b,animate)
  if (index===2) construction(parent,b,animate)
  daylight(b,pal.city,.24)
  b.mesh(parent)
  haze(parent,glows,pal,rand,animate)
  return {
    update(time) { for (const f of animate) f(time) },
    dispose() {
      scene.remove(parent)
      scene.background = background
      scene.fog = fog
      const assets = new Set()
      parent.traverse(obj => {
        if (obj.geometry && !obj.isSprite) assets.add(obj.geometry)
        if (obj.material) assets.add(obj.material)
        if (obj.material?.map) assets.add(obj.material.map)
      })
      assets.forEach(asset => asset.dispose())
    },
  }
}

export { palettes, randomGenerator, paper, paint, wash, smear, stroke, brush, patina, Masonry, panorama, deck, cover, balustrade, cable, rooftops, viaduct, haze }
