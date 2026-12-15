// Seconds on the player's action clock. The object uses world time only once
// the fingers open, so slow motion cannot stall a windup or a planted kick.
export const kickContact = .165
export const throwTime = kind => {
  if (['brick','maul','lance','scatter'].includes(kind)) return .164
  if (['disc','can','stapler'].includes(kind)) return .106
  return .128
}
