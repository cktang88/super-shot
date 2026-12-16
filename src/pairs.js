// Keep partners in the same section when possible. Prefer the wave's
// floor because two stacked rooms may be a long walk apart.
function partnerSpot(slots,spawns,lead) {
  const used=slots.map(s=>spawns[s.spot])
  let best, score=Infinity
  for(const [spot,p] of spawns.entries()) {
    if(p.distanceTo(spawns[lead.spot])<=1.2) continue
    const distances=used.map(q=>p.distanceTo(q))
    const nearest=Math.min(...distances)
    // Avoid an occupied position even if it has multiple entrance IDs.
    // Reuse an earlier pair's mark only when every other one is taken.
    const average=used.reduce((sum,q,i)=>sum+distances[i]+4*Math.abs(p.y-q.y),0)/used.length
    const cost=nearest<=1.2 ? Infinity : nearest+average
    if(best===undefined || cost<score) {
      best=spot
      score=cost
    }
  }
  return best
}

export function groupPairs(slots,spawns) {
  const result=slots.map(s=>({...s}))
  for(let i=0;i<result.length;i+=2) {
    const a=result[i]
    if(!result[i+1]) {
      const spot=partnerSpot(result,spawns,a)
      const kind=a.kind==='maul' || a.kind==='saber' ? 'pulse' : 'saber'
      const j=Math.max(...result.map(s=>s.j))+1
      result.push({spot,kind,j,armored:false})
    }
    const b=result[i+1]
    // Shuffle can place a lift exit and a landing at the same position.
    if(spawns[a.spot].distanceTo(spawns[b.spot])<=1.2)
      b.spot=partnerSpot(result,spawns,a)
    // The wave clock starts when the first pair arrives. Later pairs keep
    // the lead's scripted delay with at least 1.25 world seconds between.
    const at=i===0 ? 0 : Math.max(a.at,result[i-2].at+1.25)
    // Both partners must satisfy the gate without counting each other.
    const down=Math.min(i,Math.max(a.down ?? 0,b.down ?? 0))
    a.at=b.at=at
    a.down=b.down=down
  }
  return result
}
