// Run with node tools/duel-check.mjs. Exercise repeatable opening inputs
// on every finale map. Exclude the cut and the victory hold from the clock.
import { Take } from '../src/replay.js'
import { bosses } from '../src/bosses.js'
import { arenas } from '../src/levels.js'
import { up } from '../src/space.js'
import { strict as assert } from 'node:assert'

const idle={x:0,z:0}
const patterns={
  default:{},burst:{kind:'stream'},spread:{kind:'scatter'},
  sprint:{kind:'maul',walk:true,dash:true},cut:{kind:'saber',walk:true,dash:true},
  rush:{kind:'maul',walk:true,dash:true,track:true},
  high:{kind:'maul',walk:true,dash:true,track:true,height:1.7},
  follow:{kind:'stream',track:true,height:1.7},sweep:{kind:'scatter',track:true},
  camp:{close:true},punch:{close:true,punch:true},disarm:{close:true,punch:true,take:true},
}

function scene(level,id) {
  const tape=new Take(level,1,false,false)
  tape.options[0]={...tape.options[0],checkpoints:null,waves:[[],[],[]]}
  tape.seed=2025
  const g=tape.create()
  g.finale=id
  return g
}

// Use the closest ordinary floor position that does not reroute the
// entrance. Keep collision, visibility and the game's automatic turn.
function startSpot(level) {
  const g=scene(level,'tank')
  g.update(.03,idle)
  const {end,side,direction}=g.intro
  for(let d=3.85;d<8;d+=.5) for(const a of [0,.4,-.4,.8,-.8,1.2,-1.2,1.57,-1.57]) {
    const p=end.clone().addScaledVector(side,d*Math.sin(a)).addScaledVector(direction,d*Math.cos(a))
    const from=up(p,1.5), to=up(end,1.5)
    if(g.space.walkable(p,p,.4) && g.space.clear(from,to) && !g.scenery.obstructs(from,to)) return p
  }
  throw Error('No clear start on '+arenas[level])
}

function trial(level,id,spot,pattern) {
  const g=scene(level,id)
  g.pos.copy(spot)
  g.update(.03,idle)
  if(pattern.kind) g.item=g.equip(pattern.kind)
  g.skipIntro()
  assert.equal(g.remaining,bosses[id].cast.length)
  for(let frame=0; frame<450 && !g.finished && g.remaining; frame++) {
    const actor=g.enemies.find(e=>!e.dead)
    const distance=g.pos.distanceTo(actor.pos)
    if((pattern.track || pattern.close) && frame%(pattern.close?4:6)===0) {
      const prone=actor.knockdown?.time
      const height=pattern.close ? (prone>.42 && prone<1.4 ? .34 : 1.22) : (pattern.height ?? 1.3)
      const n=up(actor.pos,height).sub(g.eye).normalize()
      g.look(g.yaw-Math.atan2(-n.x,-n.z),g.pitch-Math.asin(n.y))
    }
    const walk=pattern.close ? distance>1.18 : pattern.walk && distance>1.8
    if(walk && !frame && pattern.dash) g.evade({x:0,z:1})
    if(pattern.take && g.target()?.action==='Disarm') g.take()
    if(pattern.punch && distance<1.72) g.attack(true)
    if(!pattern.close) g.attack()
    g.update(1/30,{x:0,z:walk?1:0,fire:pattern.kind==='stream'})
  }
  return !g.remaining
}

const wins=[]
let attempts=0
for(const level of [3,2,8]) {
  const p=startSpot(level)
  for(const id of Object.keys(bosses)) for(const [name,pattern] of Object.entries(patterns)) {
    if(trial(level,id,p,pattern)) wins.push([arenas[level],id,name])
    attempts++
  }
  console.log(arenas[level],attempts,'cumulative attempts,',wins.length,'early wins')
}
assert.deepEqual(wins,[],'Repeated opening inputs ended a Standard finale within 15 seconds')
