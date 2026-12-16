import { vec, up } from './space.js'

// These are the six sets of carry and attack animations available to the
// cast. Bottles, discs and office supplies remain available to the player.
const usable = new Set(['pulse','stream','lance','scatter','maul','saber'])
const surfaceHeight = d => d.pos.y-.24+(d.surfaceOffset ?? 0)
const reach = (p,d) => surfaceHeight(d)-p.y>.27 ? .74 : .54
export const graspTime = .32
export const standTime = .67

function reachable(game,p,drop) {
  if (!drop.ground || drop.remove || Math.hypot(drop.pos.x-p.x,drop.pos.z-p.z)>reach(p,drop)) return false
  const height=surfaceHeight(drop)-p.y
  const hand=up(p,Math.max(.68,height+.27))
  return height>-.27 && height<1.23 &&
    game.space.clear(hand,drop.pos,.035) && !game.scenery.obstructs(hand,drop.pos)
}

// A loose item may rest closer to a wall than a walking character can get.
// In that case route to the closest reachable edge of its pickup area.
function approach(game,from,d) {
  const floor=up(d.pos,-.24)
  const elevated=game.space.floor(floor,.01)>.27
  // On single-floor maps the path graph is planar, so a table top
  // must never become a walking destination.
  if(!elevated || game.space.layered) {
    const direct=game.space.route(from,floor)
    if (Number.isFinite(direct.distance)) return direct
  }
  let best={distance:Infinity}
  // On an upper floor, an item beside a wall is at foot height even
  // though its world elevation is high. Check both counter and floor reach.
  const probes=elevated ? 16 : 8
  for(const radius of elevated ? [.719,.49] : [.49]) for(let i=0;i<probes;i++) {
    const a=i*Math.PI*2/probes
    const p=vec(floor.x+radius*Math.sin(a),floor.y,floor.z+radius*Math.cos(a))
    p.y=game.space.floor(p,.33)
    if (Math.abs(p.x)>game.map.bounds[0]-.37 || Math.abs(p.z)>game.map.bounds[1]-.37 ||
        !reachable(game,p,d) || !game.space.walkable(p,p,.37) ||
        p.distanceTo(from)>=best.distance) continue
    const route=game.space.route(from,p)
    if(route.distance<best.distance) best=route
  }
  return best
}

function closest(game,e) {
  let distance=Infinity, target, goal
  const choices=game.drops.filter(d=>d.ground && !d.remove && d.ammo>0 && usable.has(d.kind) &&
    !game.enemies.some(other=>other!==e && !other.dead && other.seek===d))
  choices.sort((a,b)=>e.pos.distanceToSquared(a.pos)-e.pos.distanceToSquared(b.pos))
  for(const d of choices) {
    if(e.pos.distanceTo(d.pos)>distance+.82) break
    if(e.blocked===d && game.time<e.retryAt) continue
    const route=approach(game,e.pos,d)
    if(route.distance<distance) {
      distance=route.distance
      target=d
      goal=route.next
    }
  }
  if(!target) return
  e.seek=target
  e.goal=goal
  e.path=.28
  e.anchor=e.pos.clone()
  e.checkAt=game.time+.8
}

function forget(e) {
  e.seek=e.pickup=null
  e.path=0
}

// Only claim the item at hand contact. A player can take it during the
// approach or the crouch, and two actors can never both remove the same item.
export function recoverItem(game,e,dt) {
  const p=e.pickup
  if(p) {
    e.speed=e.strafe=0
    if(!p.held && !reachable(game,e.pos,p.drop)) p.cancelled=true
    if(p.cancelled) {
      p.time-=dt
      if(p.time<=0) forget(e)
      return true
    }
    p.time+=dt
    if(!p.held && p.time>=graspTime) {
      p.held=true
      p.drop.remove=true
      e.kind=p.drop.kind
      e.lootAmmo=p.drop.ammo
      e.gold=p.drop.gold
      e.seek=null
      game.emit('rearm',{pos:e.pos,kind:e.kind,enemy:e,drop:p.drop})
    }
    if(p.time>=standTime) {
      forget(e)
      e.wait=.36
    }
    return true
  }
  if(e.kind!=='fists' || e.stun || e.attack || e.charge) return false
  if(e.seek && (e.seek.remove || !e.seek.ground)) forget(e)
  if(e.seek && game.time>=e.checkAt) {
    if(e.anchor.distanceTo(e.pos)<.24) {
      e.blocked=e.seek
      e.retryAt=game.time+2.5
      forget(e)
    } else {
      // A closer item may have landed while the actor was moving.
      closest(game,e)
    }
  }
  if(!e.seek && game.time>=(e.searchAt??0)) {
    closest(game,e)
    e.searchAt=game.time+.32
  }
  const item=e.seek
  if(!item) return false
  const dx=item.pos.x-e.pos.x,dz=item.pos.z-e.pos.z
  if(reachable(game,e.pos,item)) {
    e.goal=item.pos
    e.speed=e.strafe=0
    // Turn on the spot before bending for an item behind the actor.
    if(dx*Math.sin(e.gait.yaw)+dz*Math.cos(e.gait.yaw)<.75*Math.hypot(dx,dz)) return true
    e.pickup={drop:item,time:0,held:false,height:surfaceHeight(item)-e.pos.y}
    return true
  }
  if(e.path<=0 || e.goal.distanceToSquared(e.pos)<.025) {
    const route=approach(game,e.pos,item)
    if(!Number.isFinite(route.distance)) { forget(e); return false }
    e.goal=route.next
    e.path=.28
  }
  return false
}
