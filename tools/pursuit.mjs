// Stress the movement used in live encounters without input or rendering.
// A single runner approaches a stationary player with the scenery intact.
import { Game } from '../src/game.js'
import { maps, arenas } from '../src/levels.js'
import { vec, up } from '../src/space.js'
import { skipOpening } from './fixture.js'

const dt = 1/30
let routes=0, walls=0, failures=0, reversals=0

for(const [i,map] of maps.entries()) {
  const g=skipOpening(new Game(map,i,1,false))
  const origin=g.pos.clone(), template=g.enemies[0]
  const starts=map.spawns.map(([x,z,y=0])=>vec(x,y,z)).concat(origin)

  function approach(a,b,limit,wall) {
    g.pos.copy(b)
    g.time=0
    const e={...template,kind:'saber',type:'runner',pos:a.clone(),wait:100}
    g.enemies=[e]
    for (const object of g.scenery.objects) object.intact=true
    let previous=null
    for (;g.time<limit;g.time+=dt) {
      const before=e.pos.clone()
      g.stepEnemy(e,dt,dt)
      const direction=e.pos.clone().sub(before).setY(0).normalize()
      if (previous && previous.dot(direction)<-.5) reversals++
      previous=direction
      if (e.pos.distanceTo(b)<(wall?1.8:1.7) &&
          g.space.clear(up(e.pos,wall?1.35:1),up(b,wall?1.62:1))) return
    }
    failures++
    console.error(arenas[i],a.toArray(),'to',b.toArray(),'stopped at',e.pos.toArray())
  }

  for (const a of starts) for (const b of starts) {
    if (a===b) continue
    routes++
    const distance=g.space.route(a,b).distance
    approach(a,b,Math.min(30,4+distance*2/(3.5*g.threat)),false)
  }
  // The player can touch a wall more closely than the wider runner can.
  for (const [x,z,w,,,y=0] of map.boxes) for (const side of [1,-1]) {
    const b=vec(x+side*(w/2+.33),y,z)
    if (!g.space.walkable(b,b,.329) || Math.abs(b.x)>map.bounds[0]-.33 ||
        Math.abs(b.z)>map.bounds[1]-.33) continue
    walls++
    approach(origin,b,18,true)
  }
}
console.log({routes,walls,failures,reversals})
if (failures) process.exitCode=1
