import { Vector3 } from 'three/webgpu'

export const vec = (x, y, z) => new Vector3(x, y, z)
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const flat = v => vec(v.x, 0, v.z)
export const up = (v, y) => vec(v.x, v.y + y, v.z)

// Clip a segment against expanded cover. Return the fraction at first contact.
function clip(a, dx, dy, dz, [x, z, w, d, h], r) {
  const halfW = w * .5 + r, halfD = d * .5 + r
  const ix = 1 / (dx || 1e-10), iz = 1 / (dz || 1e-10), iy = 1 / (dy || 1e-10)
  const tx = (x - a.x) * ix, tz = (z - a.z) * iz
  const wx = Math.abs(ix * halfW), wz = Math.abs(iz * halfD)
  const ty = (h + r - a.y) * iy
  const enter = Math.max(0, tx - wx, tz - wz, dy < 0 ? ty : 0)
  const exit = Math.min(1, tx + wx, tz + wz, dy < 0 ? 1 : ty)
  return enter <= exit ? enter : Infinity
}

export class Space {
  constructor({ bounds, boxes }) {
    this.bounds = bounds
    this.boxes = boxes
    // A small visibility graph shared by all sentinels. Floyd-Warshall runs
    // only once, avoiding per-frame path searches for stationary obstacles.
    this.nodes = []
    for (const [x, z, w, d] of boxes) {
      for (const i of [-1, 1]) for (const j of [-1, 1]) {
        this.nodes.push(vec(x + (w / 2 + .54) * i, 0, z + (d / 2 + .54) * j))
      }
    }
    this.dist = this.nodes.map(a => this.nodes.map(b =>
      this.clear(a, b, .39) ? a.distanceTo(b) : Infinity))
    for (const [k, row] of this.dist.entries()) {
      for (const other of this.dist) for (let j = 0; j < row.length; j++) {
        other[j] = Math.min(other[j], other[k] + row[j])
      }
    }
  }

  clear(a, b, r = 0) {
    for (const box of this.boxes) {
      if (clip(a, b.x - a.x, b.y - a.y, b.z - a.z, box, r) <= 1) return false
    }
    return true
  }

  waypoint(a, b) {
    if (this.clear(a, b, .37)) return b
    const tail = this.nodes.map(n => this.clear(n, b, .31) ? n.distanceTo(b) : Infinity)
    let min = Infinity, goal = b
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i], start = a.distanceTo(n)
      if (start < .12 || start > min || !this.clear(a, n, .355)) continue
      for (let j = 0; j < tail.length; j++) {
        const length = start + this.dist[i][j] + tail[j]
        if (length < min - .001) {
          min = length
          goal = n
        }
      }
    }
    return goal
  }

  trace(a, offset, r) {
    let t = Infinity
    for (const box of this.boxes) t = Math.min(t, clip(a, offset.x, offset.y, offset.z, box, r))
    for (const [key, edge] of [['x', this.bounds[0]], ['z', this.bounds[1]], ['y', 16]]) {
      if (offset[key] === 0) continue
      const limit = offset[key] > 0 ? edge - r : key === 'y' ? r : r - edge
      t = Math.min(t, (limit - a[key]) / offset[key])
    }
    return Math.max(0, t)
  }

  move(p, delta, r) {
    p.x = clamp(p.x + delta.x, r - this.bounds[0], this.bounds[0] - r)
    p.z = clamp(p.z + delta.z, r - this.bounds[1], this.bounds[1] - r)
    let floor = 0
    for (const [x, z, w, d, h] of this.boxes) {
      const dx = p.x - x, dz = p.z - z
      const px = w / 2 + r - Math.abs(dx), pz = d / 2 + r - Math.abs(dz)
      if (px <= 0 || pz <= 0) continue
      if (p.y >= h - .001) floor = Math.max(floor, h)
      else if (px < pz) p.x += Math.sign(dx || 1) * px
      else p.z += Math.sign(dz || 1) * pz
    }
    return floor
  }
}
