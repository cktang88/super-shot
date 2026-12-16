import { bossFor, bosses } from './bosses.js'
import { itinerary, nextStop } from './itinerary.js'

const ids=Object.keys(bosses)
const levels=3
const mission=(level,stage)=>itinerary.indexOf(level)+stage*itinerary.length
const validStop=n=>Number.isInteger(n) && n>=0 && n<levels*itinerary.length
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
  const beaten=Array.isArray(s.run.beaten) ? s.run.beaten : []
  s.run.beaten=[...new Set(beaten.filter(id=>ids.includes(id)))]
  const prizes=Object.entries(s.gold ?? {})
  s.gold=Object.fromEntries(prizes.filter(([id,n])=>ids.includes(id) && validStop(n) && (n+1)%3===0))

  // Pre-collection saves only have per-mode clear badges. Merge those
  // wins into replay history without awarding any of the new bosses.
  const visited=new Set(Array.isArray(s.visited) ? s.visited.filter(validStop) : [])
  for(const [key,won] of Object.entries(s.clears ?? {})) {
    const match=/^(\d+)\.[02]\.[012](?:\.([12]))?$/.exec(key)
    if(won===true && match && itinerary.includes(+match[1]))
      visited.add(mission(+match[1],Number(match[2] ?? 0)))
  }
  s.visited=[...visited]
}

export function recordWin(s,g) {
  const stage=g.map.stage ?? 0
  const stop=mission(g.index,stage)
  if(g.endless || !itinerary.includes(g.index) || !validStop(stop)) return false
  if(!s.visited.includes(stop)) s.visited.push(stop)
  const id=bossFor(g.index,stage,s.run.order)
  if(!id || g.boss?.id!==id || s.run.beaten.includes(id)) return false
  s.run.beaten.push(id)
  return s.run.beaten.length===ids.length
}

export function nextMission(level,stage,run,complete) {
  if(complete) return null
  const next=nextStop(level,stage,levels)
  if(next) return next
  // Direct level selection can leave earlier bosses undefeated.
  for(let n=0;n<levels;n++) for(const id of itinerary) {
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
  // An explicit support height is also present on floor pickups. When
  // the map lacks this edition's base item, use a comparable footprint
  // and retain the original support height, position and orientation.
  const alternate={maul:'saber',saber:'maul',lance:'scatter',pulse:'stream'}
  const spots=g.drops.filter(d=>!d.stock && !d.restricted && d.ground)
  const spot=spots.find(d=>d.kind===kind) ?? spots.find(d=>d.kind===alternate[kind])
  if(!spot) return
  Object.assign(spot,g.equip(kind),{gold:id})
  g.prize=id
}
