import { bossFor, bosses } from './bosses.js'
import { itinerary, nextStop } from './itinerary.js'

const ids=Object.keys(bosses)
const mission=(level,stage)=>itinerary.indexOf(level)+stage*itinerary.length
const validOrder=a=>Array.isArray(a) && new Set(a).size===ids.length &&
  a.length===ids.length && ids.every(id=>a.includes(id))

export function newRun(random=Math.random) {
  const order=ids.slice()
  for(let i=order.length-1;i>0;i--) {
    const j=Math.floor(random()*(i+1))
    ;[order[i],order[j]]=[order[j],order[i]]
  }
  return {order,beaten:[]}
}

export function restoreCampaign(s) {
  if(!validOrder(s.run?.order)) s.run=newRun()
  s.run.beaten=ids.filter(id=>s.run.beaten?.includes(id))
  // The collection and level history survive starting a fresh run.
  s.gold ??= {}
  s.visited ??= []
}

export function recordWin(s,g) {
  const stop=mission(g.index,g.map.stage ?? 0)
  if(!s.visited.includes(stop)) s.visited.push(stop)
  if(!g.boss || s.run.beaten.includes(g.boss.id)) return false
  s.run.beaten.push(g.boss.id)
  return s.run.beaten.length===ids.length
}

export function nextMission(level,stage,run,complete) {
  if(complete) return null
  const next=nextStop(level,stage,3)
  if(next) return next
  // Direct level selection can leave earlier bosses undefeated.
  for(let n=0;n<3;n++) for(const id of itinerary) {
    const boss=bossFor(id,n,run.order)
    if(boss && !run.beaten.includes(boss)) return {level:id,stage:n}
  }
  return null
}

export function collect(s,id,level,stage) {
  const stop=mission(level,stage)
  if(!s.run.beaten.includes(id) || bossFor(level,stage,s.run.order)!==id) return
  s.gold[id]=Math.max(s.gold[id] ?? -1,stop)
}

// Snapshot eligible prizes when a take starts. Retry and playback use
// the same draw even after the player adds something to the collection.
export function rewards(s,level,stage) {
  const stop=mission(level,stage)
  if(!s.visited.includes(stop)) return []
  return ids.filter(id=>s.gold[id]>=stop)
}

export function placeGold(g,pool,seed) {
  if(!pool?.length || g.endless || g.map.tutorial || g.rules.handsOff) return
  const draw=(Math.imul(seed^0x6d2b79f5,1664525)+1013904223)>>>0
  if(draw/4294967296>=.12) return
  const eligible=pool.filter(id=>g.canTake(bosses[id].cast[0]))
  if(!eligible.length) return
  const id=eligible[draw%eligible.length], kind=bosses[id].cast[0]
  // Use an authored equipment spot. Don't put a large prop on a tiny shelf.
  const spots=g.drops.filter(d=>!d.stock && !d.restricted && d.ground && d.kind!=='shard')
  const spot=spots.find(d=>d.kind===kind) ?? spots.find(d=>d.surfaceOffset==null)
  if(!spot) return
  Object.assign(spot,g.equip(kind),{gold:id})
  g.prize=id
}
