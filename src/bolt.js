import { AdditiveBlending, Sprite, SpriteNodeMaterial, Group, LatheGeometry, Mesh, MeshBasicNodeMaterial, Vector2, Vector3 } from 'three/webgpu'
import {
  Fn, atan, cross, exp, float, fract, fwidth, length, materialColor, mix, positionView,
  sin, smoothstep, uniform, uv, vec3, vec4, normalFlat, positionGeometry, modelViewMatrix, step,
} from 'three/tsl'

// The projectile clock follows simulation time, including slow motion and pauses.
const clock = uniform(0)
const tau = Math.PI * 2

const boltLight = Fn(() => {
  const p = uv().mul(2).sub(1)
  const radius = length(p)
  const angle = atan(p.y, p.x.add(.00001))
  const pixel = fwidth(radius).mul(.55).max(.002)
  const beat = sin(clock.mul(9))

  // Coverage falls with projected width so distant marks merge into the glow.
  const stroke = (distance, halfWidth) => {
    const h = float(halfWidth)
    return smoothstep(h.sub(pixel), h.add(pixel), distance.abs())
      .oneMinus().mul(h.div(pixel).min(1))
  }

  // Two sharp, broken glints cross a soft halo. Their spread is measured
  // in sprite UVs, with the edge width kept at least one screen pixel.
  const streak = p.y.add(p.x.mul(.192))
  const streak2 = p.x.sub(p.y.mul(.3))
  const rim = stroke(streak, .008).mul(p.x.abs().oneMinus())
  const edge = stroke(streak2, .008).mul(smoothstep(.06,.34,radius).oneMinus())
  const corona = rim.mul(.75).add(edge.mul(.45))

  // Seven alternating sparks follow a spiral away from the core.
  const sector = angle.sub(clock.mul(.85)).mul(7 / tau)
  const seed = sin(sector.floor().mul(3 * tau / 7))
  const age = fract(clock.mul(1.35).add(seed))
  const radial = radius.sub(age.mul(.44).add(.43))
  const lateral = fract(sector).sub(.5).abs().mul(radius)
  const sparks = stroke(lateral.add(radial.abs().mul(.29)), .014).mul(sin(age.mul(Math.PI)))

  const haze = exp(radius.mul(-5.9)).mul(beat.mul(.11).add(1.6))

  const flare = p.x.abs().mul(1.25).add(p.y.abs().mul(14)).oneMinus().max(0).pow(2)
  const core = smoothstep(.069, pixel.add(.148), radius).oneMinus().mul(2.1)
  const tint = materialColor.rgb
  return tint.mul(haze.add(corona).add(sparks)).add(mix(tint, vec3(1), .48).mul(flare.add(core)))
})

function material(color) {
  const nodes = new SpriteNodeMaterial({
    color, alphaTest: .001, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false,
  })
  nodes.colorNode = boltLight()
  // Clip the unused corners by coverage, even if an intermediate pass
  // stores alpha separately from the glow's additive radiance.
  const circle = smoothstep(.62,.96,length(uv().mul(2).sub(1))).oneMinus()
  nodes.opacityNode = circle.mul(smoothstep(.13, .58, positionView.z.negate()))
  return nodes
}

const hostileLight = material(0xff1505)
const friendlyLight = material(0xffede4)

export function boltSprite(hostile) {
  const sprite = new Sprite(hostile ? hostileLight : friendlyLight)
  sprite.scale.setScalar(.65)
  sprite.renderOrder = 4
  return sprite
}

export function tickBolts(time) {
  clock.value = time
}

// Local +Y follows the flight vector. Keep the silhouette, accent and
// reflected highlight on one surface so there's no overlapping bright cap.
const along = new Vector3(0,1,0)
const lathe = (rows, sides) => new LatheGeometry(rows.map(([r,y])=>new Vector2(r,y)), sides)
const silhouette = lathe([
  [0,-2], [.88,-2], [.99,-1.86], [.99,-1.68], [.935,-1.57],
  [1,-1.46], [1,-1.25], [.98,-1.19], [.97,.63], [.93,1.04],
  [.80,1.62], [.60,2.10], [.35,2.50], [.15,2.69], [0,2.73],
],12)
const wake = lathe([[.007,-1],[.54,-.43],[.95,-.05],[1,0]],16)
// Shade a single tapered stroke. Its transverse coordinate measures the
// projected radius in the plane perpendicular to both view and travel.
// This also works for a near miss at an oblique angle to the camera.
const coverage = Fn(()=>{
  const axis = modelViewMatrix.element(1).xyz.normalize()
  const sideways = cross(axis,positionView)
  const radial = modelViewMatrix.mul(vec4(positionGeometry.x,0,positionGeometry.z,0)).xyz
  const width = length(sideways).mul(length(radial)).max(.000001)
  const across = sideways.dot(radial).abs().div(width)
  const soft = smoothstep(.41,.96,across).oneMinus()
  const core = smoothstep(.26,.55,across).oneMinus()
  return soft.mul(.38).add(core.mul(.62))
})()
const fade = smoothstep(.095,.495,positionView.z.negate())
const backlight = normalFlat.dot(vec3(-.56,.82,.13))
const sidelight = smoothstep(.54,.77,backlight)
const dark = mix(vec3(.009,.005,.011),vec3(.084,.034,.042),backlight.mul(.5).add(.5))
const copper = mix(dark,vec3(.91,.34,.14),sidelight.mul(.88))
const glint = step(.89,backlight).mul(vec3(.51,.48,.35))
const stripe = positionGeometry.y.add(1.37).abs().lessThan(.13)
const rim = smoothstep(.05,.27,normalFlat.dot(positionView.normalize()).abs()).oneMinus()

function boltPaint(hostile) {
  const accent = hostile ? vec3(1.32,.003,.001) : vec3(.002)
  const options = { transparent:true, depthWrite:false, fog:false }
  const body = new MeshBasicNodeMaterial(options)
  body.colorNode = stripe.select(accent, copper.add(glint).add(accent.mul(rim.mul(.41))))
  body.opacityNode = fade
  const trail = new MeshBasicNodeMaterial({...options,alphaTest:.001})
  const intensity = positionGeometry.y.add(1).saturate()
  trail.colorNode = accent.add(vec3(.62,.37,.24).mul(intensity.pow(30)))
  trail.opacityNode = fade.mul(smoothstep(0,.22,intensity)).mul(coverage)
  return {body,trail,light:hostile ? hostileLight : friendlyLight}
}

const paints = [boltPaint(false),boltPaint(true)]

export function makeBolt(b) {
  const root = new Group()
  const paint = paints[+b.hostile]
  const head = new Mesh(silhouette,paint.body)
  const trail = new Mesh(wake,paint.trail)
  const light = boltSprite(b.hostile)
  root.add(head,trail,light)
  trail.renderOrder = 1
  head.renderOrder = 3
  return {root, update(time,target,game,flight) {
    const palette = paints[+b.hostile]
    if (palette.body !== head.material) {
      head.material = palette.body
      trail.material = palette.trail
      light.material = palette.light
    }
    root.position.copy(b.pos)
    root.quaternion.setFromUnitVectors(along,b.dir)
    // A cut can follow one pellet in a spread. Enlarge just that mark
    // and its ink wake for the long lens without changing the simulation.
    const featured=flight && !b.hostile && b.source.distanceToSquared(flight.from)<1e-6 &&
      b.dir.dot(flight.to.clone().sub(flight.from).normalize())>.999999
    const r = b.hostile ? (b.kind==='lance' ? .046 : .038) : featured ? .059 : .016
    const len = Math.max(.0001, Math.min(b.hostile ? 3.4 : 2.25,b.pos.distanceTo(b.source)) - r*1.85)
    head.scale.setScalar(r)
    light.scale.setScalar(r * 5.6)
    light.position.y = -r * 2.04
    trail.scale.set(1.18*r,len,1.18*r)
    trail.position.y = -r * 1.85
  }}
}
