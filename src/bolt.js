import { AdditiveBlending, Sprite, SpriteNodeMaterial } from 'three/webgpu'
import {
  Fn, atan, exp, float, fract, fwidth, length, materialColor, mix, positionView,
  sin, smoothstep, uniform, uv, vec3,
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
  const light = tint.mul(haze.add(corona).add(sparks)).add(mix(tint, vec3(1), .48).mul(flare.add(core)))
  return light.mul(smoothstep(.64, 1, radius).oneMinus())
})

function material(color) {
  const nodes = new SpriteNodeMaterial({
    color, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false,
  })
  nodes.colorNode = boltLight()
  nodes.opacityNode = smoothstep(.13, .58, positionView.z.negate())
  return nodes
}

const hostileLight = material(0xff3b12)
const friendlyLight = material(0xffbc62)

export function boltSprite(hostile) {
  const sprite = new Sprite(hostile ? hostileLight : friendlyLight)
  sprite.scale.setScalar(.65)
  sprite.renderOrder = 4
  return sprite
}

export function tickBolts(time) {
  clock.value = time
}
