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
    spawns: [[0, -10], [-9, -7], [9, -6], [-4, 2], [4, 2], [-2, -7], [3, -9], [-9, 5], [9, 6], [0, 11]],
    items: [[-1.45, 8.25, 'saber'], [5.8, 3.8, 'stream'], [-6, -4, 'scatter'], [1.2, -9.5, 'pulse'], [8.6, -9.7, 'disc'], [-8.7, 8.2, 'shard']],
  },
  {
    bounds: [10, 15],
    boxes: [
      [-4.4, 8, 1.7, 1.7, 4.4], [4.4, 8, 1.7, 1.7, 4.4],
      [-6, 1.1, 1.5, 3.2, 1.05], [6, 1.1, 1.5, 3.2, 1.05],
      [-2.4, -3, 1.4, 1.4, 3.4], [2.4, -3, 1.4, 1.4, 3.4],
      [5.8, -9.8, 3, 1.8, 1.05], [-5.8, -9.8, 3, 1.8, 1.05],
    ],
    spawns: [[0, -12], [-7, -6], [7, -6], [-8, 5], [8, 5], [3, -7], [-3, -7], [8, 12], [-8, 12], [0, 13]],
    items: [[1.5, 10.2, 'lance'], [6.4, 5.5, 'maul'], [-5.5, 5.5, 'pulse'], [-8, -4, 'stream'], [0, -10, 'disc'], [5.6, -7.6, 'saber']],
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
    spawns: [[0, -10], [-10, -6], [10, -6], [-7, 2], [7, 2], [-3, -9], [3, -9], [-11, 5], [11, 5], [0, 10]],
    items: [[-1.6, 7.3, 'disc'], [8.8, 4.8, 'lance'], [-8, 5.8, 'scatter'], [-11.2, -4, 'saber'], [0, -7, 'stream'], [10, -8, 'maul']],
  },
]

const PI = Math.PI
const TAU = 2 * PI
const { sin, cos } = Math
const palettes = [
  {
    sky: ['#104059', '#42899d', '#91cecb', '#ffdc99', '#ea9b81'],
    cloud: '#ffe4ac', shade: '#765e80', mist: '#eac7a9',
    floor: ['#4d7378', '#54777a', '#4a6c73', '#5b7d7f'],
    cloth: '#146365', trim: '#ffc66b', light: '#9fffee', upper: '#ffddb4',
  },
  {
    sky: ['#151635', '#33457d', '#7ba4ca', '#ffc1a2', '#dd8e9d'],
    cloud: '#ffc4b8', shade: '#60548b', mist: '#c2b6cb',
    floor: ['#455979', '#4b6281', '#3d5675', '#516587'],
    cloth: '#392f62', trim: '#ffad81', light: '#72faff', upper: '#ffbcb8',
  },
  {
    sky: ['#342743', '#80425c', '#cf6a64', '#ffc278', '#fa9168'],
    cloud: '#ffc376', shade: '#352f51', mist: '#eda68c',
    floor: ['#57495c', '#665867', '#584e5f', '#6a5961'],
    cloth: '#792d44', trim: '#ffbe68', light: '#ff964a', upper: '#ffbd81',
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


// Weathered metal is mapped in metres so the scratches stay the same size
// across a column, a chipped brass corner, and the trusses behind them.
function patina() {
  const ctx = paper(512)
  const random = randomGenerator(43887)
  ctx.fillStyle = '#cecbc2'
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 320; i++) {
    const x = random()*512, y = random()*512, w = 13+random()*75
    ctx.fillStyle = ['#7566781e','#fffcd938','#59688b29','#f4fdff35'][i%4]
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.lineTo(x+w,y-w*.55)
    ctx.lineTo(x+w*.57,y-w*.18)
    ctx.lineTo(x+w*.78,y-w*.21)
    ctx.lineTo(x+4,y+random()*24)
    ctx.fill()
  }
  for (let i=0;i<7800;i++) {
    const x = random()*512, y = random()*512
    if (i<167) {
      const w = random()**4*54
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
      this.uv.push(points[i][horizontal]*.384,points[i][vertical]*.384)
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

  const sunX = W * [.606, .39, .577][index]
  const sunY = [815, 795, 782][index]
  parent.userData.sunPosition = new THREE.Vector3().setFromSphericalCoords(102, Math.PI * sunY / H, Math.PI * 2 * sunX / W)
  const sun = index === 1 ? '#ffede4' : '#fff1b6'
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

  // Distant roofscapes and needles, painted at three depths.
  for (let layer = 0; layer < 3; layer++) {
    ctx.globalAlpha = .19 + layer*.085
    ctx.fillStyle = wash(ctx, [palette.shade, '#315665', palette.mist], 0,670,0,1110)
    let x = 0
    ctx.beginPath()
    while (x < W) {
      const w = 10 + rand()*34
      const h = 80 + rand() * 84 + rand()**6 * 155 - layer*27
      const y = 1055-h
      ctx.rect(x, y, w, h+180)
      ctx.rect(x+w*.13, y-11, w*.74, 11)
      if (rand() > .46) {
        ctx.rect(x+w*.36,y-20,w*.28,11)
        ctx.rect(x+w*.49,y-53,1.7,50)
      } else {
        ctx.moveTo(x+w*.1,y-10)
        ctx.lineTo(x+w*.52,y-w*.84-12)
        ctx.lineTo(x+w*.9,y-10)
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

// Deck paint includes tile wear, engraved brass and baked directional shadows.
function deck(parent, map, pal, index, rand) {
  const [X,Z] = map.bounds
  const ctx = paper(2048)
  const W = X*2, H = Z*2
  ctx.scale(2048/W,2048/H)
  ctx.translate(X,Z)
  ctx.fillStyle = '#172c38'
  ctx.fillRect(-X,-Z,W,H)
  const cols = index === 1 ? 10 : index === 0 ? 11 : 13
  const rows = index === 1 ? 10 : index === 0 ? 13 : 12
  const u = W/cols,v = H/rows
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = i*u-X,z = j*v-Z
      ctx.fillStyle = pal.floor[Math.floor(rand()*4)]
      ctx.fillRect(x+.012,z+.012,u-.024,v-.024)
      stroke(ctx,'#fff8ce55',.017,x+.025,z+v-.035,x+.025,z+.025,x+u-.03,z+.025)
      stroke(ctx,'#10182b77',.024,x+.05,z+v-.03,x+u-.03,z+v-.03,x+u-.03,z+.04)
      for (const sign of [-1,1]) {
        const px = x+u/2+sign*(u/2-.1), pz = z+v/2+sign*(v/2-.1)
        ctx.fillStyle = '#162639ac'
        ctx.fillRect(px,pz,.045,.05)
        ctx.fillStyle = '#d7cec3aa'
        ctx.fillRect(px,pz,.045,.016)
      }
      for (let k = 0; k < 8; k++) {
        const a = x+rand()*u, b = z+rand()*v
        const width = .14+rand()*.94
        ctx.fillStyle = k%2 ? '#1e253e10' : '#afd3d413'
        ctx.beginPath()
        ctx.moveTo(a,b)
        ctx.lineTo(a+width,b-width*.46)
        ctx.lineTo(a+width*.48,b-width*.14)
        ctx.fill()
      }
    }
  }

  // Brass separators and long zones of slatted ventilation.
  const ink = '#20313b', gold = '#d7aa66'
  for (const s of [-1,1]) {
    ctx.save()
    ctx.scale(s,1)
    const offset = index === 0 ? 7.5 : index === 1 ? 3.1 : 7
    const width = index === 2 ? 1 : .42
    for (const x of [offset,X-1.2]) {
      ctx.fillStyle = ink
      ctx.fillRect(x-width/2,-Z,width,H)
      ctx.fillStyle = '#101a23'
      ctx.fillRect(x-width*.37,-Z,width*.74,H)
      for (let z=-Z; z < Z; z+=.16) {
        ctx.fillStyle = '#51616b'
        ctx.fillRect(x-width*.43,z,width*.86,.079)
        ctx.fillStyle = index === 2 ? '#d97749' : '#9d9c8d'
        ctx.fillRect(x-width*.43,z,width*.86,.018)
      }
      for (const a of [-1,1]) {
        const dx = x+(width*.5+.03)*a
        stroke(ctx,ink,.105,dx,-Z,dx,Z)
        stroke(ctx,gold,.049,dx,-Z,dx,Z)
        stroke(ctx,'#f0dda2',.012,dx-.013,-Z,dx-.013,Z)
      }
    }
    if (index === 1) {
      for (let i=-Z+1; i < Z; i+=1) {
        ctx.fillStyle = '#f8ba69'
        ctx.fillRect(2.45,i,.15,.7)
      }
      stroke(ctx,'#fff2bc',.028,2.27,-Z,2.27,Z)
    }
    ctx.restore()
  }

  if (index !== 1) {
    const r = index === 0 ? 6.42 : 5.8
    const arc = (rad, width, color) => {
      ctx.lineWidth = width
      ctx.strokeStyle = color
      ctx.beginPath()
      ctx.arc(0,0,rad,0,TAU)
      ctx.stroke()
    }
    arc(r,.58, ink)
    arc(r,.52, '#314b54')
    arc(r+.22,.07,gold)
    arc(r-.22,.07,gold)
    arc(r-.42,.035,gold)
    arc(r+.32,.025,'#fde8b7')
    arc(2,.32,ink)
    arc(2,.21,'#956c46')
    arc(2,.12,gold)
    arc(1.73,.03,gold)
    arc(.57,.055,gold)
    ctx.save()
    for (let i=0; i < 120; i++) {
      ctx.rotate(TAU/120)
      stroke(ctx,i%5 ? '#ba955d' : '#ffedab',i%5 ? .023 : .075,0,r+.12,0,r-(i%5 ? .03 : .12))
      if (i % 10 === 0) {
        stroke(ctx,gold,.026,-.22,r-.42,0,r-.85,.22,r-.42)
        if (index === 0) stroke(ctx,'#ac8c57',.034,-.26,2.08,0,i%30 ? 3.55 : 5.5,.26,2.08)
      }
    }
    ctx.restore()
  }
  if (index !== 0) {
    ctx.textAlign = 'center'
    ctx.font = 'bold 1.45px sans-serif'
    ctx.fillStyle = '#fff0bbab'
    for (let z of [Z-5,-Z+5]) {
      ctx.fillText(index === 1 ? '02' : '03', 0, z)
      stroke(ctx, '#ffdf92aa', .069, -1.2,z+.19,1.2,z+.19)
      if (index===2) {
        ctx.fillStyle = '#1a1e31'
        ctx.fillRect(-X,z+1.12,W,.49)
        for (let x=-X;x<X;x+=.47) stroke(ctx,'#efb35c',.19,x,z+1.52,x+.26,z+1.21)
        ctx.fillStyle = '#fff0bbab'
      }
    }
  }

  // Weathering, reflected sky and warm sunlight over the stonework.
  for (let i = 0; i < 8500; i++) {
    const x = rand()*W-X, z = rand()*H-Z
    ctx.fillStyle = i%3 ? '#18203658' : '#fff7c04d'
    ctx.fillRect(x,z,.011+rand()**7*.16,.009+rand()*.024)
  }
  ctx.fillStyle = wash(ctx,['#16193488','#86c2ca16','#fbeab236','#16193478'],-X,Z,X,-Z)
  ctx.fillRect(-X,-Z,W,H)
  for (const x of [-X-3,-2,X-4]) {
    ctx.beginPath()
    ctx.moveTo(x-3,-Z)
    ctx.lineTo(x+1,-Z)
    ctx.lineTo(x+16,Z)
    ctx.lineTo(x+12,Z)
    ctx.fillStyle = '#15233828'
    ctx.fill()
  }

  const solids = [...map.boxes, [0,-Z,W,.1,1],[-X,0,.12,H,1],[0,Z,W,.1,1],[X,0,.12,H,1]]
  for (const [x,z,w,d,h] of solids) {
    const l=x-w*.5, r=x+w*.5, t=z-d*.5, b=z+d*.5
    const dx=.82*h, dz=.37*h
    ctx.fillStyle = '#121e3686'
    ctx.beginPath()
    for (const [a,c] of [[l,t],[r,t],[r+dx,t+dz],[r+dx,b+dz],[l+dx,b+dz],[l,b]]) ctx.lineTo(a,c)
    ctx.fill()
    for (let j=1; j<=18; j++) {
      const f = .021*j
      ctx.fillStyle = '#060f2213'
      ctx.fillRect(l-f,t-f,w+2*f,d+2*f)
    }
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W,H),new THREE.MeshBasicMaterial({map:paint(ctx)}))
  mesh.rotation.x = -PI/2
  parent.add(mesh)
}

const ink = '#152536', steel = '#364f5a', brass = '#b4844b', gold = '#f6c574'
const copper = '#7e4e3c', teal = '#22535a'

function cover(b, map, pal, index) {
  const stone = ['#476a71','#475678','#5b4654'][index]
  const paint = [teal,'#293959','#512b38'][index]
  for (const [x,z,w,d,h] of map.boxes) {
    b.at(x,0,z,0,() => {
      const tall = h > 1.3
      const band = (y,height,scale,color,taper=1) => {
        b.box(0,y+height*.5,0,w*scale,height,d*scale,color,.13*scale,taper)
      }
      band(0,.14,1,ink)
      band(.14,.07,.99,brass)
      if (tall) {
        band(.2,.36,.99,stone,.88)
        band(.56,h-1.07,.864,paint,.9)
        band(.55,.11,.92,ink)
        band(.66,.046,.92,gold)
        band(h-.72,.23,.882,stone,1.06)
        band(h-.56,.09,.96,brass)
        band(h-.48,.17,.93,ink)
        band(h-.34,.24,.89,stone,1.12)
        band(h-.11,.1,1,brass)
        band(h-.01,.048,.91,ink)
      } else {
        band(.205,h-.39,.95,stone)
        band(h-.22,.072,.98,ink)
        band(h-.16,.11,1,brass)
        band(h-.05,.055,.96,paint)
        band(h,.015,.78,steel)
        b.box(0,h+.019,0,.3,.04,.3,brass,.085)
      }
      for (let i=0; i<4; i++) {
        const faceW = i%2 ? d : w, faceD = i%2 ? w : d
        b.at(0,0,0,i*PI/2, () => {
          if (tall) {
            const z0 = faceD*.425
            const center = h*.5
            const height = h-1.47
            b.box(0,center,z0,faceW*.56,height,.064,steel,.012)
            b.panel(0,center,z0+.034,.42*faceW,height-.18,ink,.42)
            b.panel(0,center,z0+.039,.31*faceW,height-.32,paint,.4)
            for (const s of [-1,1]) {
              b.box(s*faceW*.305,center,z0,.063,height+.1,.09,brass)
              b.box(s*faceW*.317,.84,z0,.115,.33,.115,brass)
              b.box(s*faceW*.317,h-.86,z0,.115,.27,.115,brass)
              b.box(s*faceW*.14,center,z0+.044,.026,height-.46,.033,copper)
              if (index === 0) {
                b.bar(.26*s,center,0,center+.49,z0+.095,.043,.038,brass)
                b.bar(.26*s,center,0,center-.49,z0+.095,.043,.038,gold)
              } else if (index === 1) {
                for (let j=-1; j<=1; j++) {
                  const y = center+.21*j
                  b.bar(.21*s,y,0,y+.13,z0+.095,.052,.038,j===0 ? gold : pal.light)
                }
                b.panel(.094*s,center,z0+.047,.036,height-.39,pal.light,.29)
              } else {
                b.box(s*.213,center,z0+.089,.15,height-.17,.14,copper,.04)
                for (const k of [-1,1]) b.box(s*.213,center+k*(height*.5-.29),z0+.1,.21,.083,.19,brass,.052)
              }
            }
            if (index === 0) {
              b.panel(0,center,z0+.052,.07,height-.5,brass)
              b.box(0,center,z0+.078,.075,.5,.053,pal.light)
            } else if (index === 2) {
              b.panel(0,center,z0+.065,.18,height-.41,ink)
              for (let j=-6; j<=6; j++) b.panel(0,center+j*.134,z0+.078,.12,.05,pal.light,.39)
              b.ring(0,center,z0+.21,.41,.396,ink,24)
              b.ring(0,center,z0+.22,.395,.079,brass,24)
              b.ring(0,center,z0+.23,.249,.043,pal.light,24)
              b.ring(0,center,z0+.24,.176,.18,copper,8)
              b.bar(-.187,center-.19,.187,center+.19,z0+.25,.045,0,gold)
            }
            b.panel(0,h-.397,faceD*.471,.39,.05,pal.light)
          } else {
            const z0 = faceD*.483
            b.box(0,.53,z0-.02,faceW*.7,.53,.06,ink)
            b.panel(0,.52,z0+.012,faceW*.64,.44,paint,.54)
            for (const s of [-1,1]) {
              b.box(s*faceW*.362,.523,z0,.105,.7,.094,brass)
              b.bar(s*faceW*.309,.33,s*faceW*.169,.73,z0+.025,.052,.025,brass)
              b.panel(s*faceW*.362,.315,z0+.048,.044,.044,ink)
              b.panel(s*faceW*.362,.747,z0+.048,.044,.044,ink)
            }
            for (let j=-2; j<3; j++) {
              if (index===2) b.bar(j*.083-.031,.36,j*.083+.034,.57,z0+.024,.045,0,gold)
              else b.panel(j*.077,.51,z0+.02,.042,.18,ink)
            }
            b.panel(0,.66,z0+.021,.33,.027,pal.light)
          }
        })
      }
    })
  }
}

function balustrade(b, map, pal, index, glows) {
  const [X,Z] = map.bounds
  const arch = index === 0
  for (let face=0; face<4; face++) {
    const half = face%2 ? Z : X
    const outer = face%2 ? X : Z
    const spans = Math.round(half*.6)
    const gap = half*2/spans
    b.at(0,0,0,face*PI/2,() => b.at(0,0,-outer-.09,0,() => {
      b.box(0,-.33,0,half*2+.48,1,.44,ink)
      b.box(0,.18,0,half*2+.46,.08,.44,steel)
      b.box(0,.22,0,half*2+.46,.035,.45,brass)
      b.box(0,.94,0,half*2,.11,.13,ink)
      b.box(0,1,0,half*2,.047,.14,brass)
      b.box(0,.79,0,half*2,.045,.084,brass)
      for (let j=0; j<spans; j++) {
        const x = -half+j*gap
        const lamp = j%3===0
        b.box(x,.59,0,.32,1.07,.32,steel,.049)
        b.box(x,.38,0,.42,.32,.42,ink,.055,.77)
        b.box(x,1.03,0,.41,.1,.41,brass,.055)
        if (lamp) {
          b.box(x,1.24,0,.24,.35,.24,'#ffdb80',.052)
          b.box(x,1.47,0,.37,.15,.37,ink,.08,.49)
          glows.push(b.world([x,1.21,.17]))
        }
        for (let k=1;k<6;k++) b.box(x+gap*k/6,.545,0,.043,.643,.059,ink)
        for (const s of [-1,1]) {
          const mid = x+gap*.5
          if (arch) {
            b.bar(mid,.26,mid+s*.27,.523,.055,.035,.043,brass)
            b.bar(mid+s*.27,.523,mid,.796,.055,.035,.043,brass)
            b.bar(mid+s*.27,.523,mid+s*(gap/2-.08),.523,.029,.034,.05,ink)
          } else {
            b.bar(mid,.25,mid+s*(gap/2-.1),.754,.047,.06,.042,steel)
          }
        }
      }
    }))
  }
}

function garlands(b, map, pal, index, glows) {
  const [X,Z] = map.bounds
  const positions = [-Z+.5,.3,Z-.5]
  for (const s of [-1,1]) {
    for (const z of positions) {
      const x = (X+1.3)*s
      const height = z===.3 ? 10.7 : 8
      b.at(x,0,z,0,() => {
        b.box(0,2,0,.88,6,.88,steel,.15,.69)
        b.box(0,height/2,0,.37,height,.37,ink,.074)
        for (let i=0;i<3;i++) b.box(0,4.72+i*.21,0,.81-i*.14,.12,.81-i*.14,brass,.073)
        b.box(0,height,0,.43,.41,.43,pal.light,.07)
        b.box(0,height+.22,0,.57,.3,.57,brass,.075,.32)
        b.box(0,height-.31,0,2.65,.085,.16,brass)
        b.bar(0,height-1.39,-1.25*s,height-.31,0,.112,.082,steel)
        b.box(-1.2*s,height-.69,0,.038,.73,.038,ink)
        b.box(-1.2*s,height-1.37,0,.29,.61,.29,'#ffdf88',.065)
        b.box(-1.2*s,height-1,0,.45,.18,.45,ink,.06,.51)
        b.box(-1.2*s,height-1.7,0,.32,.06,.32,brass)
        glows.push(b.world([-1.2*s,height-1.31,z>0 ? -.21 : .21]))
      })
    }
    for (const i of [0,1]) {
      const a = positions[i], c = positions[i+1]
      b.at((X+1.3)*s,0,a,-PI/2,() => {
        cable(b,c-a, i===0 ? 8 : 10.7, i===0 ? 10.7 : 8,1.8,0,.046)
        cable(b,c-a, i===0 ? 7.6 : 9.6, i===0 ? 9.6 : 7.6,2.24,.3,.033)
      })
    }
    if (s>0) b.at(-X-1.3,0,s*(Z-.5),0,() => {
      cable(b,X*2+2.6,7.8,7.8,.85,.036,.071)
      cable(b,X*2+2.6,7.8,7.8,1.94,0,.033)
    })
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

function rooftops(b, pal, index, rand, glows) {
  // Two staggered rings. Keep a clear view of the sun over a lower roofline.
  const sunDir = [-.68,.68,-.5][index]
  for (let layer=0; layer<=1; layer++) {
    const count = layer ? 39 : 24
    for (let i=0; i<count; i++) {
      const a = (i+.38)*TAU/count
      const radius = layer ? 42+rand()*14 : 23+rand()*11
      const x = sin(a) * radius, z = -cos(a) * radius
      if (!layer && Math.abs(x)<13 && z<0) continue
      const style = Math.floor(rand()*4)
      const w = 3.5+rand()*4.2
      const d = 4+rand()*2
      let h = (layer ? 3+rand()*16 : -1+rand()*12)
      if (cos(a-sunDir)>.91) h *= .34
      if (cos(a)<-.99) h += 4
      const wall = [steel,teal,'#304650','#423c50'][style]
      const roof = style%2 ? '#263649' : '#265057'
      const windowTint = [pal.trim,'#ffe4a4',pal.light][i%3]
      b.at(x,h,z,-a-.14*rand(), () => {
        b.box(0,-16,0,w,32,d,wall,.37)
        b.box(0,-.52,0,w+.3,.57,d+.29,ink,.36)
        b.box(0,-.22,0,w+.42,.125,d+.39,brass,.36)
        b.box(0,.04,0,w+.25,.5,d+.23,steel,.36,.9)
        if (style === 0 || style === 3) {
          b.box(0,w*.39+.2,0,w*.9,w*.78,d*.9,roof,.4,.84)
          for (let j=-2;j<=2;j++) {
            const top = w*(1.18-.23*Math.abs(j))
            b.box(w*.173*j,top*.5+.23,d*.446,w*.131,top,.64,wall,.071,.82)
            b.panel(w*.173*j,top*.51+.21,d*.446+.332,.14,top*.82,windowTint,.39)
          }
          b.box(0,w*.78+.34,0,w*.49,.32,d*.44,brass,.18)
          b.box(0,w*.78+1.15,0,w*.3,1.64,d*.3,ink,.14)
          b.panel(0,w*.78+1.28,d*.151,.28*w,.86,windowTint,.6)
          b.box(0,w*1.06+1.81,0,w*.56,w*.58,d*.54,roof,.3,style===0 ? .07 : .48)
          b.box(0,w*1.36+3,0,.1,4,.1,brass)
          b.box(0,w*1.36+5,0,.19,.22,.19,windowTint)
        } else {
          b.box(0,.55,0,w*.74,.6,d*.74,roof)
          if (style===1) {
            b.box(0,.92,0,w*.69,.13,d*.66,ink)
            for (const side of [-1,1]) b.box(w*.27*side,2.2,0,.13,3,.13,steel)
            b.box(0,3.58,0,w*.65,.105,.105,ink)
          } else {
            for (const side of [-1,1]) {
              const height = 1.3+rand()*4
              b.box(w*.21*side,height/2,0,.92,height,.94,ink,.21,.62)
              b.box(w*.21*side,height,0,.73,.3,.73,copper,.24)
            }
          }
        }
        const bays = w > 5.8 ? 4 : 3
        for (let k=0;k<bays;k++) {
          const dx = (k-(bays-1)/2)*w*.8/bays
          const pane = w*.48/bays
          b.panel(dx,-9.3,d/2+.02,pane+.24,16.3,ink)
          for (let j=0; j<Math.min(7,Math.ceil((h+4)/2)); j++) {
            const y = -1.9-j*2
            const color = rand() > .58 ? windowTint : steel
            b.panel(dx,y,d/2+.026,pane,1.27,color,.36)
            b.panel(dx,y+.31,d/2+.039,pane,.08,ink)
            if (!layer) b.panel(dx,y,d/2+.036,.062,1.27,ink)
          }
        }
        for (const side of [-1,1]) {
          b.box(w*.423*side,-8,d*.49,.28,15,.32,steel)
          b.box(w*.423*side,-1,d*.49,.35,1,.38,brass,.053,.4)
        }
        if (!layer && h>8) glows.push(b.world([0,-1.9,d/2+.1]))
      })
    }
  }
}

function viaduct(b, x, y, z, yaw, length) {
  b.at(x,y,z,yaw,() => {
    b.box(0,0,0,length,.6,2.7,ink)
    b.box(0,.25,0,length,.12,2.83,brass)
    b.box(0,1,1.21,length,.08,.07,steel)
    const count = Math.ceil(length/11)
    const size = length/count
    for (let i=0;i<count;i++) {
      const center = -length*.5+size*(i+.5)
      b.box(center-size*.5,-4.8,0,1.6,10,2.4,steel,.23,.78)
      b.box(center-size*.5,-.75,0,2,1.1,2.79,steel,.21,1.2)
      b.ring(center,-size*.49,1.25,size*.492,.48,steel,24,0,PI)
      for (let j=0; j<8; j++) {
        const dx=(j/8-.5)*size
        const h=size*.5-Math.sqrt((size*.5)**2-dx*dx)
        b.box(center+dx,.63,1.22,.08,.76,.08,ink)
        if (h>.3) b.box(center+dx,-h/2,1.12,.17,h,.12,steel)
      }
    }
  })
}

function clockPaint() {
  const ctx = paper(1024)
  ctx.translate(512,512)
  const glass = ctx.createRadialGradient(0,-80,0,0,0,512)
  glass.addColorStop(0,'#fffbe1')
  glass.addColorStop(.43,'#fff1ab')
  glass.addColorStop(.74,'#ffbd56')
  glass.addColorStop(.86,'#ffdf78')
  glass.addColorStop(1,'#bc5023')
  ctx.fillStyle = glass
  ctx.beginPath()
  ctx.arc(0,0,510,0,TAU)
  ctx.fill()
  const line = '#241e2b'
  for (const [r,width] of [[501,26],[478,6],[440,2],[427,4],[321,7],[303,5],[279,14],[266,2],[176,4],[115,17],[94,4],[74,6]]) {
    ctx.beginPath()
    ctx.arc(0,0,r,0,TAU)
    ctx.lineWidth=width
    ctx.strokeStyle=line
    ctx.stroke()
  }
  const numerals = ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']
  ctx.fillStyle=line
  ctx.textAlign='center'
  ctx.font='bold 86px serif'
  for (let i=0;i<60;i++) {
    stroke(ctx,line,i%5===0 ? 11 : 4,0,-477,0,i%5===0 ? -437 : -452)
    if (!(i%5)) {
      ctx.fillText(numerals[i/5],0,-349,131)
      stroke(ctx,line,4,-70,-263,0,-149,70,-263)
      stroke(ctx,line,6,0,-304,0,-214)
      stroke(ctx,line,4,0,-200,32,-143,0,-110,-32,-143,0,-200)
      stroke(ctx,line,6,0,-96,0,-18)
    } else stroke(ctx,'#ad652d',2.2,0,-303,0,-286)
    ctx.rotate(TAU/60)
  }
  return paint(ctx)
}

function clocktower(parent, b, animate, glows) {
  const cy = 8.8, cz = -20.8
  b.at(0,cy,cz,0,() => {
    b.box(0,-8,-4.5,13.72,30,9,ink,.71)
    b.box(0,7.13,-4.5,14.8,.56,9.85,brass,.81)
    b.box(0,7.75,-4.5,14.6,.8,9.62,steel,.85,.87)
    b.box(0,11,-4.5,12.7,6.17,8.9,teal,1.24,.68)
    for (let i=-5;i<=5;i++) {
      const top=8.1-.86*Math.abs(i)
      b.box(i,7.89+top*.5,-.54,.94,top,2.14,ink,.12,.84)
      b.panel(i,7.89+top*.5,.56,.22,top-.46,'#ffdf88',.45)
    }
    b.box(0,14.12,-4.5,5.9,.3,4.14,brass,.52)
    b.box(0,15.6,-4.5,5.47,2.87,4.03,ink,.57)
    b.box(0,22,-4.5,6.48,10,5.08,teal,.76,.05)
    for (let i=-3; i<=3;i++) b.panel(i*.59,15.55,-2.46,.31,1.97,'#ffe4a2')

    // The casing is layered behind and in front of the dial.
    for (const [r,d,depth,color] of [
      [7.1,2,.18,steel],[6.75,1,.24,ink],[6.56,.1,.3,copper],
      [6.25,.15,.33,brass],[6,.12,.39,brass],[5.8,.3,.45,ink],[5.61,.21,.54,gold],
      [5.48,.27,.6,copper],[5.38,.078,.75,gold],
    ]) b.ring(0,0,depth,r,d,color,96)
    for (let i=0; i<60;i++) {
      const a=i*TAU/60
      b.bar(cos(a)*5.76,sin(a)*5.76,cos(a)*6.27,sin(a)*6.27,.51,i%5===0 ? .24 : .052,.22,brass)
      if (!(i%5)) b.ring(cos(a)*6.42,sin(a)*6.42,.52,.12,.11,'#ffe08d',12)
    }
    for (const s of [-1,1]) {
      for (let i=0; i<5; i++) {
        const dx = (1.2+.88*i)*s
        b.box(dx,-11.64,.31,.64,10,.88,steel,.12)
        b.panel(dx,-9.75,.765,.23,5.61,'#ffbe60',.21)
      }
      b.at(7.22*s,0,-1.28,0,() => {
        b.box(0,-5.2,0,1.84,26,3.2,steel,.28)
        b.box(0,3.4,0,1.92,5.6,3.37,teal,.34,.69)
        b.box(0,6.31,0,1.94,.26,3.29,brass,.34)
        b.box(0,7.59,0,1.48,2.42,2.37,ink,.33)
        b.panel(0,7.51,1.202,.77,1.68,'#ffde89')
        b.box(0,11.46,0,2.32,5.7,3.37,teal,.23,.51)
        b.box(0,11,1.37,.42,4.23,.74,ink,.06)
        b.panel(0,11.14,1.76,.12,3.87,'#ffe78a')
        b.box(0,14,0,.11,3.9,.11,brass)
        b.box(0,-1.64,.7,1.94,.3,2.52,brass,.18)
        b.box(0,2.54,1.28,.82,7.74,.91,ink,.09)
        b.panel(0,2.38,1.77,.24,6.98,'#ffdb88',.29)
        b.box(0,-2.09,.7,2.07,.54,2.66,ink,.15)
        b.box(0,-2.41,.7,2.26,.18,2.85,brass,.12)
      })
    }
    b.box(0,-6.98,.42,14.32,.43,2.37,ink)
    b.box(0,-6.67,.42,14.52,.12,2.57,brass)
    b.ring(0,0,1.03,.43,.44,brass,36)
    b.ring(0,0,1.04,.176,.18,ink,24)
    for (const s of [-1,1]) glows.push(b.world([s*3,3.24,1.1]))
  })

  const face = new THREE.Mesh(new THREE.PlaneGeometry(10.88,10.88),new THREE.MeshBasicMaterial({map:clockPaint(),alphaTest:.5}))
  face.position.set(0,cy,cz+.41)
  parent.add(face)

  for (let i=0; i<3; i++) {
    const hand = new Masonry()
    const length = [2.99,4.05,4.94][i]
    const w = [.31,.19,.057][i]
    const color = i === 2 ? '#b23624' : ink
    hand.bar(0,-.88,0,length,0,w,.07,color)
    hand.face([[-w,length-.58,0],[0,length+.25,0],[w,length-.58,0]],color)
    hand.ring(0,-.86,0,w*1.2,w*.65,color,24)
    const pointer = hand.mesh(parent)
    pointer.position.set(0,cy,cz+.71+i*.12)
    animate.push(t=>{ pointer.rotation.z = [.89,-1.13,1.86][i] - t*[.00015,.00175,.105][i] })
  }
}

function haze(parent, glows, pal, rand, animate) {
  const ctx = paper(128)
  smear(ctx,64,64,64,'#ffab48',.29)
  smear(ctx,64,64,29,'#ffda81',.15)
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
  parent.name = ['Clocktower','Skyrail','The Foundry'][index]
  scene.add(parent)
  const background = scene.background, fog = scene.fog
  scene.background = new THREE.Color(pal.mist)
  scene.fog = new THREE.Fog(['#91b4b1','#ada4c9','#d29283'][index],16,86)
  const key = new THREE.DirectionalLight(pal.upper,2.3)
  key.position.set(-12,15,-5)
  const fill = new THREE.DirectionalLight('#9bdbff',.72)
  fill.position.set(8,4,10)
  parent.add(key, fill, new THREE.HemisphereLight('#d9f5ff','#8b7288',1.55))
  const animate = [], glows = []
  const b = new Masonry()
  panorama(parent,pal,index,rand)
  deck(parent,map,pal,index,rand)
  cover(b,map,pal,index)
  balustrade(b,map,pal,index,glows)
  garlands(b,map,pal,index,glows)
  rooftops(b,pal,index,rand,glows)
  viaduct(b,0,1.6,-26,0,81)
  viaduct(b,0,2,24,PI,82)
  for (const s of [-1,1]) viaduct(b,s*21,1.5,0,-s*PI/2,68)
  if (index===0) {
    clocktower(parent,b,animate,glows)
    for (const s of [-1,1]) {
      viaduct(b,29*s,8.21,-24,0,44)
      viaduct(b,33*s,12.4,0,PI/2,57)
    }
  }
  if (index===1) skyrail(parent,b,animate,glows)
  if (index===2) foundry(parent,b,animate,glows)
  if (index===2) chimneys(parent,animate,rand)
  banners(parent,b,pal,index,map,animate)
  b.mesh(parent, patina())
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

// Viaduct and the moving suspended express.
function skyrail(parent,b,animate,glows) {
  const blue = '#2a4162', lightning = '#7affff'
  const deckY=5.61, railZ=-21
  b.at(0,deckY,railZ,0,() => {
    b.box(0,-.4,0,118,.8,2.7,ink)
    b.box(0,-.1,0,118,.12,2.8,brass)
    b.box(0,-.67,0,118,.095,2.86,lightning)
    b.box(0,0,0,118,.28,1.1,steel)
    for (let j=-2;j<=2;j++) {
      b.at(j*18,0,0,0,() => {
        for (const s of [-1,1]) {
          b.box(s*9,-3,0,1.54,19.9,4.74,blue,.23,.74)
          b.box(s*9,6.85,0,1.65,.3,4.21,brass,.31)
          b.box(s*9,7.43,0,1.46,1.04,4,ink,.33,.75)
          b.box(s*9,8.22,0,.53,1.22,.56,lightning,.16,.4)
          b.box(s*9,.13,0,1.95,1.37,4.79,ink,.28)
          b.box(s*9,-.87,0,1.89,.19,5.19,brass)
          b.panel(s*9,-5,2.44,.26,7.2,lightning)
          b.panel(s*9,3.64,2.137,.22,4.93,lightning)
          b.bar(s*9,-5.7,s*3,-.87,1.74,.68,3.48,steel)
          b.bar(s*9,-5.7,s*3,-.87,1.77,.065,.064,lightning)
        }
        for (const z of [-2.1,2.12]) {
          b.at(-9,0,z,0,() => {
            cable(b,18,6.2,6.2,2.1,0,.12)
            for (let i=1;i<=17;i++) {
              const t=i/18
              const h=6.2-8.4*t*(1-t)
              b.box(i,h/2,0,.036,h,.036,ink)
              if (i%2) b.panel(i,h,.069,.108,.16,'#f8d178')
            }
          })
        }
      })
    }
    b.box(0,-1.84,.72,8.19,1.94,2.6,brass,.2)
    b.box(0,-1.84,.93,8.07,1.81,2.54,ink,.19)
    b.box(0,-2.87,.96,8.54,.106,2.72,brass,.14)
    for (const s of [-1,1]) glows.push(b.world([s*8.95,8.37,.53]))
  })

  const ctx=paper(1024,216)
  ctx.fillStyle='#122339'
  ctx.fillRect(0,0,1024,216)
  ctx.fillStyle='#a5fcff'
  ctx.font='900 112px sans-serif'
  ctx.textAlign='center'
  ctx.fillText('S K Y R A I L',512,146)
  for (const s of [-1,1]) {
    for (let i=0;i<3;i++) {
      const x=512+s*(345+43*i)
      stroke(ctx,'#dbbc80',18,x,63,x+s*28,108,x,153)
    }
  }
  const board = new THREE.Mesh(new THREE.PlaneGeometry(7.72,1.62),new THREE.MeshBasicMaterial({map:paint(ctx)}))
  board.position.set(0,deckY-1.84,railZ+2.22)
  parent.add(board)

  const convoy=new Masonry()
  for (let i=0;i<4;i++) {
    convoy.at(-8.55*i,0,0,0,() => {
      const body='#285070'
      convoy.box(0,.33,0,7.68,.55,2,ink,.43)
      convoy.box(0,1.02,0,8.24,.84,2.39,body,.36)
      convoy.box(0,1.52,0,8.31,.18,2.44,brass,.32)
      convoy.box(0,2.2,0,8.26,1.21,2.42,ink,.32)
      convoy.box(0,2.9,0,8.32,.26,2.49,body,.4,.96)
      convoy.box(0,3.13,0,7.91,.26,2.3,steel,.47,.89)
      convoy.box(0,3.35,0,3.83,.24,1.39,blue,.23)
      convoy.panel(0,.89,1.213,7.56,.11,lightning)
      for (let j=-3;j<=3;j++) {
        const color=j%3 ? '#ffd77c' : '#acbbbd'
        convoy.panel(1.02*j,2.17,1.223,.86,.9,color,.49)
        convoy.panel(1.02*j,2.39,1.23,.86,.05,ink)
      }
      if (i===0) {
        convoy.box(4.22,1.28,0,.87,1.56,2.15,blue,.33,.42)
        convoy.box(4.71,1.32,0,.14,.61,1.26,'#f7ebbe')
        convoy.box(4.17,2.08,0,.8,.97,1.97,'#9bfeea',.18,.55)
      } else {
        convoy.box(4.27,1.73,0,.44,2.32,1.88,ink)
      }
    })
  }
  const carriage=convoy.mesh(parent)
  carriage.position.set(9,deckY+.07,railZ)
  animate.push(t=>{carriage.position.x=(t*8.61+76)%157-67})
}

function cog(parent,x,y,z,radius,teeth,hue,speed,animate) {
  const b=new Masonry()
  b.ring(0,0,0,radius,radius*.23,ink)
  b.ring(0,0,.089,radius*.96,.119,hue)
  b.ring(0,0,.113,radius*.79,.075,brass)
  b.ring(0,0,.09,radius*.29,radius*.19,ink,36)
  b.ring(0,0,.11,radius*.223,.12,hue,36)
  for (let i=0;i<teeth;i++) {
    const a=i*TAU/teeth
    const bar = (r1,r2,w,c,depth)=>b.bar(r1*cos(a),r1*sin(a),r2*cos(a),r2*sin(a),depth,w,.22,c)
    bar(radius*.98,radius*1.112,radius*2.52/teeth,steel,.08)
    if (i%4===0) {
      bar(radius*.24,radius*.84,radius*.17,ink,.06)
      bar(radius*.39,radius*.73,.076,hue,.083)
    }
  }
  const mesh=b.mesh(parent)
  mesh.position.set(x,y,z)
  animate.push(t=>{mesh.rotation.z=t*speed})
}

function foundry(parent,b,animate,glows) {
  const furnace='#392837', molten='#ff9d3f'
  b.at(0,7,-20,0,() => {
    b.box(0,-6,-6,17.91,26,11,furnace,.92)
    b.box(0,6.7,-6,18.71,.39,11.84,ink,.66)
    b.box(0,7.27,-6,16.68,.79,10.44,copper,.84,.93)
    b.box(0,7.79,-6,16.1,.31,9.39,ink,.6)
    for (let j=-9;j<=9;j++) {
      b.box(j*.86,8.96,-5,.34,3.61,6.76,steel,.06,.7)
      b.panel(j*.86,8.88,-1.61,.16,1.69,molten,.3)
    }
    for (let j=0; j<12; j++) {
      b.ring(0,0,-.29+j*.014,6.6-j*.55,.56,['#711d1b','#f55019','#ef451c','#ff601d','#ff8a20','#ffb346','#ffe87c','#fff198','#fff2aa','#fff1c3','#fff6d0','#fffed6'][j])
    }
    b.ring(0,0,-.07,7.27,.79,ink)
    b.ring(0,0,-.05,7.08,.24,brass)
    b.ring(0,0,-.03,6.62,.17,'#ffe17d')
    for (const s of [-1,1]) {
      for (const i of [0,1,2]) {
        const x = (10.9+i*2.55)*s, y=6+i*3.82
        b.box(x,y*.5-5,-3,2.78,y+10,3.2,furnace,.68,.69)
        b.box(x,y,-3,2.62,.59,2.89,ink,.44)
        b.box(x,y+.33,-3,2.24,.16,2.53,molten,.41)
        b.box(x,y+.71,-3,2.43,.61,2.71,ink,.48,.88)
        b.box(x,y+1.13,-3,2.47,.22,2.81,brass,.45)
        b.panel(x,y*.5-3,-1.03,.19,y+4,molten)
        glows.push(b.world([x,y+.61,-1.37]))
      }
      for (let j=0;j<6;j++) {
        b.box(s*(5.44+j*.91),-9,.4,.63,9,.68,copper,.204)
        b.box(s*(5.44+j*.91),-5.22,.4,.77,.27,.81,brass,.19)
      }
      b.box(7.73*s,-.78,.24,.62,16,1.36,ink,.17)
      b.panel(7.73*s,-.98,.93,.17,13.8,molten,.5)
      glows.push(b.world([1.21*s,0,2.1]))
    }
  })
  cog(parent,0,7,-19.8,5.46,32,brass,.21,animate)
  for (const s of [-1,1]) cog(parent,7.38*s,4,-18.87,2.17,16,copper,-.42,animate)
}

// Banners bend from a fixed brass crossbar. The UVs stay locked to the cloth
// as neighbouring folds catch the light at different phases.
function banners(parent,b,pal,index,map,animate) {
  const ctx = paper(256,768)
  ctx.beginPath()
  ctx.moveTo(0,0)
  ctx.lineTo(256,0)
  ctx.lineTo(256,674)
  ctx.lineTo(128,768)
  ctx.lineTo(0,674)
  ctx.fillStyle = wash(ctx,[ink,pal.cloth,pal.cloth,ink])
  ctx.fill()
  const trim = pal.trim
  for (let i=0;i<2;i++) {
    const k=9+i*12
    stroke(ctx,trim,4-i*2,k,0,k,670-k*.5,128,762-k,256-k,670-k*.5,256-k,0)
  }
  for (let i=-1;i<=1;i++) {
    const x=128+i*33
    stroke(ctx,trim,5,x,0,x,175-37*Math.abs(i))
    stroke(ctx,trim,3,x,417+43*Math.abs(i),x,666-41*Math.abs(i))
  }
  ctx.strokeStyle=trim
  for (const r of [71,82]) {
    ctx.lineWidth=r===71 ? 7 : 3
    ctx.beginPath()
    ctx.arc(128,295,r,0,TAU)
    ctx.stroke()
  }
  stroke(ctx,trim,11,128,159,128,210)
  stroke(ctx,trim,11,128,380,128,432)
  stroke(ctx,trim,8,93,255,163,255,93,335,163,335,93,255)
  stroke(ctx,trim,4,84,241,172,241)
  stroke(ctx,trim,4,84,349,172,349)
  stroke(ctx,trim,4,28,569,128,702,228,569)
  const cloth = new THREE.MeshBasicMaterial({map:paint(ctx),side:THREE.DoubleSide,vertexColors:true,alphaTest:.38})
  const [X,Z]=map.bounds
  const anchors=[]
  for (const s of [-1,1]) {
    anchors.push([s*(X+2.79),8.6,0,-s*PI/2])
    anchors.push([s*6.81,7.34,Z+3.7,PI])
    if (index===0) anchors.push([s*8.23,13.1,-19.12,0])
    if (index===1) anchors.push([s*9,10.8,-18.28,0])
  }
  const flies = []
  for (const [x,y,z,yaw] of anchors) {
    b.at(x,y,z,yaw,() => {
      b.box(0,0,0,2.4,.108,.12,brass)
      b.box(0,-6.1,-.39,.21,12.29,.25,ink)
      for (const s of [-1,1]) {
        b.box(1.17*s,0,0,.15,.22,.21,gold)
        b.bar(0,-1.24,1.03*s,0,-.22,.1,.08,brass)
      }
    })
    const g = new THREE.PlaneGeometry(1.87,5.42,9,18)
    const p = g.attributes.position
    const colors = new Float32Array(p.count*3).fill(1)
    g.setAttribute('color',new THREE.BufferAttribute(colors,3))
    const flag = new THREE.Mesh(g,cloth)
    flag.position.set(x,y-2.71,z)
    flag.rotation.y = yaw
    parent.add(flag)
    flies.push(g)
  }
  animate.push(t=>{
    for (let i=0; i<flies.length;i++) {
      const {position,color,uv} = flies[i].attributes
      for (let j=0; j<position.count; j++) {
        const u=uv.getX(j), v=1-uv.getY(j)
        const a=i+u*11+v*3+t*1.33
        const shade=.74+.28*cos(a)+.14*cos(a*2)
        position.setX(j,(u-.5)*1.87+v*v*(.48+.32*sin(v*6-t*2+i)))
        position.setZ(j,v*(.28+.22*sin(a)+.19*cos(v*7-t*2)))
        color.setXYZ(j,shade,shade,shade+.07)
      }
      position.needsUpdate=true
      color.needsUpdate=true
    }
  })
}

function chimneys(parent,animate,rand) {
  const ctx = paper(256,512)
  for (let i=0;i<280;i++) {
    const t = rand()
    const x = 123+sin(t*8)*12+(rand()-.5)*(22+t*89)
    const y = 518-t*506
    const r = 16+rand()*21+t*21
    const color=i%4===0 ? '#ac6962' : '#4b3045'
    smear(ctx,x,y,r,color,(1-t)*.76)
  }
  const vapor = new THREE.MeshBasicMaterial({
    map:paint(ctx),transparent:true,depthWrite:false,opacity:.79,side:THREE.DoubleSide,
  })
  const plumes = []
  for (const s of [-1,1]) {
    for (let j=0; j<3; j++) {
      const g = new THREE.PlaneGeometry(6.61,12.7,1,23)
      const plume = new THREE.Mesh(g,vapor)
      plume.position.set(s*(10.9+j*2.55),20.34+j*3.82,-22.79)
      parent.add(plume)
      plumes.push(g)
    }
  }
  animate.push(t=>{
    for (let i=0; i<plumes.length;i++) {
      const {position,uv} = plumes[i].attributes
      for (let j=0; j<position.count; j++) {
        const u=uv.getX(j), v=uv.getY(j)
        const a=v*8-t*1.61+i
        position.setX(j,(u-.5)*(6.61+sin(2*a)) + v*(2.84+.76*sin(a)))
      }
      position.needsUpdate=true
    }
  })
}
