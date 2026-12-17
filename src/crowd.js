// Everyone standing on the floor is solid. The player, live opponents,
// figures materializing at a marker and actors walking in through an
// entrance each occupy an upright cylinder. Movement still runs through
// the space and scenery first, so a body that is pushed out of another
// body still slides along walls instead of being forced through them.
import { vec } from './space.js'

export const playerRadius=.33
export const actorRadius=.365
export const actorHeight=1.84

// A fallen or airborne opponent is not a standing obstacle: the player
// steps over a body and a vaulting boss passes overhead until it lands.
const standing=e=>!e.dead && !e.knockdown && !e.leap

// List every upright body except the one being resolved. Scripted
// entrances move on their own track, so their walkers push but are
// never pushed. A cancelled arrival is dissolving and no longer solid.
export function bodies(game,self) {
  const list=[]
  if(self!==game) list.push({id:0,pos:game.pos,radius:playerRadius,height:game.height})
  for(const e of game.enemies) if(e!==self && standing(e))
    list.push({id:e.id,pos:e.pos,radius:actorRadius,height:actorHeight})
  for(const w of game.warnings) {
    const pos=w.cue ? (w.cue.cancelled ? null : w.cue.actor.pos) : w.pos
    if(pos) list.push({id:w.id,pos,radius:actorRadius,height:actorHeight})
  }
  return list
}

// Return the horizontal shift that clears pos from every overlapping
// body, or null when it already stands clear. Bodies on either side of
// a wall never touch, and exactly coincident bodies part on a fixed axis.
export function overlap(game,pos,radius,height,others,id=0) {
  let shift=null
  for(const o of others) {
    if(pos.y>=o.pos.y+o.height || o.pos.y>=pos.y+height) continue
    const dx=pos.x-o.pos.x, dz=pos.z-o.pos.z
    const reach=radius+o.radius, gap=Math.hypot(dx,dz)
    if(gap>=reach) continue
    const waist=Math.min(height,o.height)*.5
    if(!game.space.clear(vec(pos.x,pos.y+waist,pos.z),vec(o.pos.x,o.pos.y+waist,o.pos.z))) continue
    shift??=vec()
    if(gap>1e-6) shift.add(vec(dx,0,dz).multiplyScalar((reach-gap)/gap))
    else shift.x+=id<o.id ? reach : -reach
  }
  return shift
}

// Push the player out of every standing body. Returns the new floor
// height when the player moved, otherwise undefined.
export function settlePlayer(game) {
  const shift=overlap(game,game.pos,playerRadius,game.height,bodies(game,game))
  if(!shift) return
  const floor=game.space.move(game.pos,shift,playerRadius,game.height)
  game.scenery.resolve(game.pos,playerRadius,game.height,null)
  return floor
}

// Push an opponent out of the player and every other standing body.
// Opponents resolve one after another, so a crowd settles over a few
// substeps without any of them stepping through the scenery.
export function settleActor(game,e) {
  if(!standing(e)) return
  const shift=overlap(game,e.pos,actorRadius,actorHeight,bodies(game,e),e.id)
  if(!shift) return
  const floor=game.space.move(e.pos,shift,actorRadius)
  game.scenery.resolve(e.pos,actorRadius,actorHeight,null,true)
  if(e.pos.y-floor<.2) e.pos.y=floor
}
