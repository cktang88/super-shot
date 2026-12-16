// Seconds on the player's action clock. The object uses world time only once
// the fingers open, so slow motion cannot stall a windup or a planted kick.
// Share the forward cut and the start of the return with the view rig.
export const bladeCutStart = .033
export const bladeContact = .115
export const bladeLift = .275
export const bladeDuration = .72
export const punchContact = .13
export const punchDuration = .55
export const kickContact = .19
export const kickDuration = .8
export const throwTime = kind => {
  if (['brick','maul','lance','scatter'].includes(kind)) return .164
  if (['disc','can','stapler'].includes(kind)) return .106
  return .128
}

// Exact solution of a critically damped spring for a constant target over
// this frame. Preserve velocity when the player reverses a turn or lets go.
export class Follow {
  constructor(frequency) {
    this.frequency = frequency
    this.reset()
  }
  reset() {
    this.value = this.velocity = 0
  }
  step(target, dt) {
    const rate = this.frequency
    const decay = Math.exp(-rate * dt)
    const distance = this.value - target
    const slope = this.velocity + rate * distance
    this.value = target + (distance + slope * dt) * decay
    this.velocity = (this.velocity - rate * slope * dt) * decay
    return this.value
  }
}
