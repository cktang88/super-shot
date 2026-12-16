import { bosses } from './bosses.js'
import { itinerary, tutorial } from './itinerary.js'
import { objectProfiles } from './objects.js'

export const sections = {
  Enemies: ['ranger','runner','warden','armored','deflector'],
  Minibosses: Object.keys(bosses),
  Weapons: ['pulse','stream','scatter','lance','saber','maul'],
  Throwables: ['disc','shard',...Object.keys(objectProfiles)],
}
export const entries = Object.values(sections).flat()
const known = new Set([...entries, ...sections.Weapons.map(id=>'gold-'+id)])

function record(book, level, id) {
  if (!known.has(id) || book[id]) return false
  book[id] = {level, read:false}
  return true
}

export function restoreDiscoveries(settings) {
  const book = {}
  for (const id of known) {
    const entry = settings.discoveries?.[id]
    if (typeof entry?.read !== 'boolean') continue
    const level = entry.level
    book[id] = {level:itinerary.includes(level) || level===tutorial ? level : null, read:entry.read}
    if (entry.held===true) book[id].held=true
    if (id.startsWith('gold-')) record(book,book[id].level,id.slice(5))
  }
  // Older saves prove boss encounters but don't store the event loadout
  // or the location of the first encounter.
  for (const id of [...settings.run.beaten, ...Object.keys(settings.gold)]) record(book,null,id)
  settings.discoveries = book
}

// Only live play calls this. Warning actors, map inventories and replays
// never contribute to the book. Use the actual gear after event overrides.
export function encounter(book, level, actor, held=false, notify) {
  let changed = false
  const enemy = actor.boss || (actor.armored ? 'armored' : actor.deflector ? 'deflector' : actor.type)
  if (enemy && record(book,level,enemy)) {
    changed = true
    notify?.(enemy)
  }
  if (record(book,level,actor.kind)) changed = true
  if (actor.gold && record(book,level,'gold-'+actor.kind)) changed = true
  // A weapon can be identified on an opponent well before the first
  // chance to carry it. Reserve the pickup animation for that moment.
  const item = actor.gold ? 'gold-'+actor.kind : actor.kind
  if (held && known.has(item) && !book[item].held) {
    book[item].held=true
    changed=true
    notify?.(item)
  }
  return changed
}
