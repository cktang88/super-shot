import { Gait } from './gait.js'
import { vec, clamp } from './space.js'

export const warningTime=5
const exitTime=8
const point=([x,z,y=0])=>vec(x,y,z)

// The end of a physical entrance is a normal navigation node. Keep every
// role, reinforcement delay, defeat gate and armor flag from the script.
// The head and tail slots both survive Easy's thinning of the cast.
export function stageEntrances(map,entries,index) {
  const first=map.spawns.length
  const waves=map.waves.map((wave,n)=>{
    // Preserve the tutorial's choreographed opening and near miss.
    if(n===0 && (map.checkpoints || (index===0 && !map.stage))) return wave
    const route=n===1 ? 0 : 1
    const slot=n===0 ? wave.length-1 : 0
    const end=point(entries[route].to)
    return wave.map(([spot,...cast],i)=>{
      if(i===slot) return [first+route,...cast]
      // The Northbank lift opens onto an existing gallery mark. Put
      // that mark's occupant in the slot vacated by the new arrival.
      if(point(map.spawns[spot]).distanceTo(end)<1.2) spot=wave[slot][0]
      return [spot,...cast]
    })
  })
  return {...map,entries,waves,spawns:[...map.spawns,...entries.map(e=>e.to)],
    boxes:[...map.boxes,...entries.flatMap(e=>e.boxes || [])]}
}

// Trapezoidal speed profile. A constant-speed middle section keeps the
// walking cadence even, with a short acceleration and a longer braking step.
function distance(t,duration) {
  const a=.29, b=.42
  const d=t<a ? .5*t*t/a : t>duration-b ?
    duration-(a+b)*.5-.5*(duration-t)**2/b : t-a*.5
  return clamp(d/(duration-(a+b)*.5))
}

export function beginEntrance(game,w,entry,lane) {
  const start=point(entry.from)
  if(lane) start.add(lane)
  const delta=w.pos.clone().sub(start)
  const facing=w.pos.clone().add(delta)
  const actor={approaching:true,age:0,pos:start.clone(),id:w.id,type:w.type,kind:w.kind,armored:w.armored,
    deflector:w.deflector,attack:0,charge:0,death:0,stun:0,guard:0,strafe:0}
  actor.gait=new Gait(actor,facing)
  const cue={entry,age:0,id:w.id,actor,start,delta,facing}
  w.entry=entry
  w.cue=cue
  game.entryCues.push(cue)
  sample(cue,0,game.space)
}

function sample(cue,age,space) {
  const {entry,actor,start,delta,facing}=cue
  const t=entry.walkStart
  if(t===undefined || age<t) {
    const pose=actor.entryPose=entry.sample?.(age)
    if(pose) {
      actor.pos.copy(pose)
      actor.gait.yaw=pose.yaw
    }
    return
  }
  // The carrier's displacement isn't a stride. Establish both foot
  // contacts on the sill once the car is stationary.
  if(cue.age<t) {
    actor.pos.copy(start)
    actor.gait=new Gait(actor,facing)
    actor.entryPose=undefined
  }
  let at=Math.max(cue.age,t)
  while(at<age) {
    const next=Math.min(age,at+1/90)
    actor.pos.copy(start).addScaledVector(delta,distance(next-t,warningTime-t))
    actor.gait.update(actor,facing,next-at,space)
    at=next
  }
}

// Active seconds drive the whole cue, including the doors closing behind
// the suit. Keep running after the last pending slot joins the fight.
export function advanceEntrances(game,dt) {
  for(let i=game.entryCues.length-1;i>=0;i--) {
    const cue=game.entryCues[i], {age,entry}=cue
    const next=Math.abs(age+dt-warningTime)<1e-9 ? warningTime : age+dt
    if(age<warningTime) sample(cue,Math.min(next,warningTime),game.space)
    const at=(entry.walkStart ?? 2)-.96
    if(age<at && next>=at) game.emit('entry',{cueId:cue.id,kind:entry.key,pos:cue.actor.pos.clone()})
    if(entry.key==='heli' && Math.floor(age*4)!==Math.floor(next*4))
      game.emit('rotor',{cueId:cue.id,pos:cue.actor.pos.clone(),kind:Math.min(1,next/2,(exitTime-next)/2)})
    cue.actor.age=cue.age=next
    if(next>=exitTime) game.entryCues.splice(i,1)
  }
}
