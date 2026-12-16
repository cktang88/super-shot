import { MathUtils } from 'three/webgpu'

const { smoothstep, lerp } = MathUtils

// Copy only the scoring flight. Live bolts can be redirected, removed or
// continue through another actor on the same simulation tick.
export function markKill(game,{pos,enemy,style,projectile:b},frame) {
  const distance=b ? b.source.distanceTo(b.pos) : 0
  const flight=distance>=6 && b.age>0 ? {
    from:b.source.clone(), to:b.pos.clone(), launch:game.time-b.age, distance
  } : null
  return {frame,world:game.time,combo:game.combo,point:pos.clone(),boss:!!enemy.boss,style,flight}
}

// Convert flight time into the compressed edit clock. A stationary player
// and a moving one may record the same flight over very different durations.
function launchTime(frames,hit) {
  let lo=0,hi=hit.frame
  while(lo<hi) {
    const mid=(lo+hi)>>>1
    if(frames[mid].world<=hit.flight.launch) lo=mid+1
    else hi=mid
  }
  return frames[lo].at
}

function candidate(hits,frames) {
  const first=hits[0],last=hits.at(-1)
  const focus=hits.reduce((best,h)=>(h.flight?.distance ?? 0)>(best.flight?.distance ?? 0) ? h : best,last)
  const shot=focus.flight
  const launch=shot ? launchTime(frames,focus) : Infinity
  const special=hits.find(h=>h.boss) || hits.find(h=>h.style)
  const chain=hits.length>1
  const score=(chain ? 4+hits.length*2 : 0)+(shot ? 3+shot.distance*.43 : 0)+
    (special?.boss ? 9 : special ? 4 : 0)
  const label=chain ? hits.length+'× chain' : shot ? 'Long shot' : special?.boss ? 'Final blow' : special?.style
  return {hits,focus,launch,score,label,start:Math.max(0,Math.min(first.at-.48,launch-.16)),end:last.at+.48}
}

export function planHighlights(frames,marks) {
  const groups=[]
  for(const mark of marks) {
    if(!frames[mark.frame]) continue
    const hit={...mark,at:frames[mark.frame].at}
    const group=groups.at(-1)
    if(group && hit.combo>1 && hit.at-group.at(-1).at<1.55 && hit.at-group[0].at<3.6) group.push(hit)
    else groups.push([hit])
  }
  const picks=[]
  for(const cut of groups.map(g=>candidate(g,frames)).sort((a,b)=>b.score-a.score)) {
    if(!cut.score || picks.some(p=>cut.start<p.end+.35 && cut.end>p.start-.35)) continue
    picks.push(cut)
    if(picks.length===3) break
  }
  return picks.sort((a,b)=>a.start-b.start)
}

// Ease through the last impact of a chain. Earlier hits keep their rhythm.
export function editRate(cut,at) {
  if(!cut) return 1
  const last=cut.hits.at(-1)
  const impact=(hit,low)=>lerp(1,low,smoothstep(at,hit.at-.22,hit.at-.035)*(1-smoothstep(at,hit.at+.07,hit.at+.41)))
  let rate=impact(last,.23)
  if(cut.focus.flight) {
    const chase=smoothstep(at,cut.launch-.14,cut.launch+.1)*(1-smoothstep(at,cut.focus.at,cut.focus.at+.23))
    rate=Math.min(rate,1-.3*chase,impact(cut.focus,.32))
  }
  return rate
}
