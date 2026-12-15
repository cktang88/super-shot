import { Vector3 } from 'three/webgpu'

export const vec = (x, y, z) => new Vector3(x, y, z)
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const flat = v => vec(v.x, 0, v.z)
export const up = (v, y) => vec(v.x, v.y + y, v.z)

const HEIGHT = 1.84, ROOF = 16, STEP = .25, EPS = 1e-6
const ramp = box => typeof box[5] === 'string'
const base = box => (ramp(box) ? box[6] : box[5]) ?? 0
const alongX = box => box[5] === 'x' || box[5] === '-x'
const sign = box => box[5][0] === '-' ? -1 : 1

// Stairs use a continuous wedge for locomotion. Sample partway toward
// the uphill foot, so the feet clear the nosing and the lip of the landing.
function surface(box, x, z, r) {
  if (!ramp(box)) return base(box) + box[4]
  const axis = alongX(box)
  const distance = (axis ? x - box[0] : z - box[1]) * sign(box)
  return base(box) + box[4] * clamp(.5 + (distance + .5*r) / box[axis ? 2 : 3])
}

function overlaps(p, box, r) {
  return Math.abs(p.x - box[0]) < box[2]*.5 + r - EPS &&
    Math.abs(p.z - box[1]) < box[3]*.5 + r - EPS
}

// Clip a finite segment against all six faces, including the underside of
// a suspended floor. Return the first fraction of travel, or Infinity.
export function clip(a, dx, dy, dz, box, r = 0) {
  const [x, z, w, d, h] = box
  const halfW = w*.5 + r, halfD = d*.5 + r
  const ix = 1 / (dx || 1e-10), iz = 1 / (dz || 1e-10)
  const tx = (x - a.x) * ix, tz = (z - a.z) * iz
  const wx = Math.abs(ix * halfW), wz = Math.abs(iz * halfD)
  let enter = Math.max(0, tx - wx, tz - wz)
  let exit = Math.min(1, tx + wx, tz + wz)
  if (enter > exit) return Infinity

  const bottom = base(box)
  if (dy === 0) {
    if (a.y < bottom - r || a.y > bottom + h + r) return Infinity
  } else {
    const low = (bottom - r - a.y) / dy, high = (bottom + h + r - a.y) / dy
    enter = Math.max(enter, dy > 0 ? low : high)
    exit = Math.min(exit, dy > 0 ? high : low)
  }
  if (enter > exit) return Infinity
  if (ramp(box)) {
    // The seventh half-space removes the open volume above the steps.
    const axis = alongX(box), slope = sign(box) * h / (axis ? w : d)
    const plane = bottom + .5*h + slope*(axis ? a.x - x : a.z - z)
    const gap = a.y - plane - r*Math.sqrt(1 + slope*slope)
    const rate = dy - slope*(axis ? dx : dz)
    if (rate < 0) enter = Math.max(enter, -gap / rate)
    else if (rate > 0) exit = Math.min(exit, -gap / rate)
    else if (gap > 0) return Infinity
  }
  return enter <= exit ? enter : Infinity
}

export class Space {
  constructor({ bounds, boxes, stairs = [] }) {
    this.bounds = bounds
    this.boxes = boxes
    this.stairs = stairs
    this.solids = boxes.concat(stairs)
    this.layered = stairs.length > 0 || boxes.some(b => base(b) > 0)
    this.nodes = []
    if (this.layered) this.addLandings()
    else for (const [x, z, w, d] of boxes) {
      for (const i of [-1, 1]) for (const j of [-1, 1]) {
        this.nodes.push(vec(x + (w / 2 + .54) * i, 0, z + (d / 2 + .54) * j))
      }
    }

    // A small visibility graph shared by all sentinels. Floyd-Warshall runs
    // only once, avoiding per-frame path searches for stationary obstacles.
    this.dist = this.nodes.map(a => this.nodes.map(b =>
      this.walkable(a, b, .39) ? a.distanceTo(b) : Infinity))
    for (const [k, row] of this.dist.entries()) {
      for (const other of this.dist) for (let j = 0; j < row.length; j++) {
        other[j] = Math.min(other[j], other[k] + row[j])
      }
    }
  }

  addLandings() {
    // Each navigation probe sees only the solids in its 2 m column, with
    // enough padding for a sentinel's radius, including through the ceiling.
    const [halfX, halfZ] = this.bounds
    this.columns = Math.ceil(halfX)
    this.cells = Array.from({ length: this.columns * Math.ceil(halfZ) }, () => [])
    for (const box of this.solids) {
      const [x,z,w,d] = box
      const left = Math.max(0, Math.floor((halfX + x - w*.5 - .4)*.5))
      const near = Math.max(0, Math.floor((halfZ + z - d*.5 - .4)*.5))
      for (let j = near; j < Math.ceil(halfZ) && j*2 <= halfZ + z + d*.5 + .4; j++) {
        for (let i = left; i < this.columns && i*2 <= halfX + x + w*.5 + .4; i++) {
          this.cells[j*this.columns+i].push(box)
        }
      }
    }
    const add = (x, y, z) => {
      if (Math.abs(x) > this.bounds[0] - .39 || Math.abs(z) > this.bounds[1] - .39) return
      const p = vec(x,y,z)
      if (!this.walkable(p,p,.39)) return
      if (this.nodes.every(n => n.distanceToSquared(p) > .025)) this.nodes.push(p)
    }
    const levels = new Set([0])
    for (const stair of this.stairs) {
      const [x, z, w, d, rise] = stair
      const axis = alongX(stair), bottom = base(stair)
      levels.add(bottom)
      levels.add(bottom + rise)
      for (const side of [-1,1]) {
        const end = sign(stair)*side*((axis ? w : d)*.5 + .52)
        for (const lane of [-1,0,1]) {
          const across = lane*((axis ? d : w)*.5 - .56)
          add(x + (axis ? end : across), bottom + (side > 0 ? rise : 0), z + (axis ? across : end))
        }
      }
    }
    for (const box of this.solids) {
      const [x,z,w,d,h] = box
      for (const i of [-1,1]) for (const j of [-1,1]) {
        // Outer corners route around supports. Inner corners let paths
        // bend around the edge of a balcony without walking into empty air.
        if (levels.has(base(box))) add(x+i*(w*.5+.56), base(box), z+j*(d*.5+.56))
        if (!ramp(box) && levels.has(base(box)+h)) add(x+i*(w*.5-.56), base(box)+h, z+j*(d*.5-.56))
      }
    }
  }

  clear(a, b, r = 0) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z
    for (const box of this.solids) if (clip(a,dx,dy,dz,box,r) <= 1) return false
    return true
  }

  // A clear line of sight does not guarantee a supported path. Follow the
  // walking surface at intervals shorter than a footstep, rejecting gaps,
  // steep side entries onto a flight, and routes through low ceilings.
  walkable(a, b, r) {
    if (!this.layered) return this.clear(a,b,r)
    const dx = b.x - a.x, dz = b.z - a.z
    const length = Math.hypot(dx,dz)
    if (Math.abs(b.y-a.y) > .75*length + STEP) return false
    const steps = Math.max(1, Math.ceil(length / .21))
    const p = { x:a.x, y:a.y, z:a.z }
    for (let i = 0; i <= steps; i++) {
      p.x = a.x + dx*i/steps
      p.z = a.z + dz*i/steps
      // Leave support beneath the centre of a stride. Using the full
      // body radius here would cut diagonally across open balcony corners.
      const support = Math.max(.06, r - Math.min(i, steps-i)*length/steps)
      let floor = 0, ceiling = ROOF
      const cell = Math.floor((this.bounds[0]+p.x)*.5) + this.columns * Math.floor((this.bounds[1]+p.z)*.5)
      for (const box of this.cells[cell] ?? this.solids) {
        if (!overlaps(p,box,r)) continue
        const top = surface(box,p.x,p.z,r)
        if (top > p.y + STEP) ceiling = Math.min(ceiling,base(box))
        else if (overlaps(p,box,support)) floor = Math.max(floor,top)
      }
      if (floor < p.y - STEP || floor + HEIGHT > ceiling + EPS) return false
      p.y = floor
    }
    return Math.abs(p.y - b.y) <= STEP
  }

  waypoint(a, b) {
    // Project a jumping player's destination onto its support level.
    if (this.layered) b = vec(b.x,this.floor(b,.33),b.z)
    return this.route(a,b).next
  }

  route(a,b) {
    if (this.walkable(a, b, .37)) return {next:b,distance:a.distanceTo(b)}
    // Straight-line lengths are lower bounds. Only check an endpoint's
    // visibility when its route could actually improve on the best so far.
    const tail = this.nodes.map(n => n.distanceTo(b))
    const checked = []
    let min = Infinity, goal = b
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i], start = a.distanceTo(n)
      if (start < .12 || start + n.distanceTo(b) > min || !this.walkable(a, n, .355)) continue
      for (let j = 0; j < tail.length; j++) {
        const length = start + this.dist[i][j] + tail[j]
        if (length < min - .001) {
          if (!checked[j]) {
            checked[j] = true
            if (!this.walkable(this.nodes[j], b, .31)) { tail[j] = Infinity; continue }
          }
          min = length
          goal = n
        }
      }
    }
    return {next:goal,distance:min}
  }

  trace(a, offset, r = 0) {
    let t = Infinity
    for (const box of this.solids) t = Math.min(t, clip(a, offset.x, offset.y, offset.z, box, r))
    for (const [key, edge] of [['x', this.bounds[0]], ['z', this.bounds[1]], ['y', ROOF]]) {
      if (offset[key] === 0) continue
      const limit = offset[key] > 0 ? edge - r : key === 'y' ? r : r - edge
      t = Math.min(t, (limit - a[key]) / offset[key])
    }
    return Math.max(0, t)
  }

  floor(p, r = 0) {
    let floor = 0
    for (const box of this.solids) {
      if (!overlaps(p,box,r)) continue
      const top = surface(box,p.x,p.z,r)
      if (top <= p.y + STEP) floor = Math.max(floor,top)
    }
    return floor
  }

  ceiling(p, r = 0) {
    let ceiling = ROOF
    for (const box of this.solids) {
      const y = base(box)
      if (y > p.y + EPS && y < ceiling && overlaps(p,box,r)) ceiling = y
    }
    return ceiling
  }

  move(p, delta, r, height = HEIGHT) {
    p.x = clamp(p.x + delta.x, r - this.bounds[0], this.bounds[0] - r)
    p.z = clamp(p.z + delta.z, r - this.bounds[1], this.bounds[1] - r)
    for (const box of this.solids) {
      const [x,z,w,d] = box
      const dx = p.x - x, dz = p.z - z
      const px = w / 2 + r - Math.abs(dx), pz = d / 2 + r - Math.abs(dz)
      if (px <= 0 || pz <= 0 || p.y + height <= base(box) + EPS) continue
      if (p.y + (this.layered ? STEP : .001) >= surface(box,p.x,p.z,r)) continue
      if (px < pz) p.x += Math.sign(dx || 1) * px
      else p.z += Math.sign(dz || 1) * pz
    }
    return this.floor(p,r)
  }
}
