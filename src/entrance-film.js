import { MathUtils } from 'three/webgpu'
import { beginEntrance, advanceEntrances, warningTime } from './entrances.js'
import { clamp, flat, up, vec } from './space.js'

const {smoothstep,lerp}=MathUtils
const names={
  heli:'Rooftop drop',stairwell:'Stairwell',stationLift:'Station lift',concourse:'Concourse',
  hoist:'Freight lift',loading:'Loading bay',executive:'Executive lift',studio:'Studio',
  gallery:'Gallery lift',private:'Private office',local:'Local train',express:'Express train',
  cabin:'Passenger cabin',postal:'Mail car',laundry:'Laundry',boiler:'Boiler room',
  sceneDock:'Scene dock',flyLift:'Stage lift'
}
const lead=.96

// The preview has its own clock and gait. The live five-second warning,
// including the original foot contacts used in combat, never advances
// while the camera is away. Afterward the two poses meet at the sill exit.
function preview(game,cue,emit) {
  const stage={entryCues:[],space:game.space,emit:()=>{}}
  const end=cue.start.clone().add(cue.delta)
  beginEntrance(stage,{...cue.actor,pos:end},cue.entry)
  advanceEntrances(stage,cue.age)
  if(emit) stage.emit=emit
  return {cue,stage,copy:stage.entryCues[0],start:cue.age}
}

export class EntranceFilm {
  constructor(reduced=false) {
    this.reduced=reduced
    this.seen=new WeakSet()
    this.copies=new Map()
    this.queue=[]
  }

  get playing() { return this.queue.length>0 }
  get current() { return this.queue[this.index] }
  display(cue) { return this.copies.get(cue.id)?.copy ?? cue }

  scan(game,emit) {
    // A short lead lets doors start to move before the establishing shot.
    for(const [id,p] of this.copies) {
      if(!game.entryCues.includes(p.cue) || p.cue.age>=warningTime || p.cue.cancelled) {
        this.copies.delete(id)
        continue
      }
      const age=lerp(p.shown,warningTime,clamp((p.cue.age-p.start)/(warningTime-p.start)))
      if(age>p.copy.age) advanceEntrances(p.stage,age-p.copy.age)
      p.copy.actor.inkAge=p.cue.age
    }
    if(game.finished || game.intro || this.playing) return
    const batch=game.entryCues.filter(c=>!c.cancelled && c.age>=lead && c.age<warningTime && !this.seen.has(c))
    if(!batch.length) return
    for(const cue of batch) this.seen.add(cue)
    this.queue=batch
    this.index=this.age=0
    this.step(game,0,emit)
  }

  skip() {
    if(this.shot) this.shot.copy.actor.inkAge=this.shot.cue.age
    this.queue=[]
    this.shot=null
  }

  step(game,dt,emit) {
    if(!this.playing) return
    const cue=this.current
    const heli=cue.entry.key==='heli'
    const duration=heli ? 2.28 : 1.76
    if(!this.shot) {
      const p=this.shot=preview(game,cue,emit)
      this.copies.set(cue.id,p)
      p.copy.actor.inkAge=warningTime
      p.shown=p.start
      const walk=cue.entry.walkStart
      const progress=lerp(.43,.68,smoothstep(cue.delta.length(),3.12,4.6))
      p.finish=Math.max(p.start,heli ? 4.57 : walk+(warningTime-walk)*progress)
    }
    const p=this.shot
    this.age=Math.min(duration,this.age+dt)
    this.progress=clamp((this.age-.14)/(duration-.28))
    p.shown=lerp(p.start,p.finish,this.progress)
    if(p.shown>p.copy.age) advanceEntrances(p.stage,p.shown-p.copy.age)
    this.enter=this.index===0 ? smoothstep(this.age,0,.29) : 1
    this.leave=this.index===this.queue.length-1 ? smoothstep(this.age,duration-.29,duration) : 0
    this.fade=Math.max(1-smoothstep(this.age,0,.15),smoothstep(this.age,duration-.15,duration))
    if(this.age>=duration) {
      p.copy.actor.inkAge=cue.age
      this.shot=null
      this.age=0
      if(++this.index===this.queue.length) this.skip()
      else this.step(game,0,emit)
    }
  }

  // At each end zoom in the player's own view, matching the motion on
  // the far side of a short ink wipe. Never fly through intervening rooms.
  camera(game,camera) {
    const cue=this.display(this.current)
    const heli=cue.entry.key==='heli'
    const k=this.reduced ? .55 : smoothstep(this.progress ?? 0,0,1)
    const portrait=clamp(1-camera.aspect)
    const eye=camera.position
    const focus=up(cue.actor.pos,1.04)
    if(heli) {
      const drop=smoothstep(cue.age,2.72,4.54)
      const approach=1-smoothstep(cue.age,1.4,2.22)
      eye.set(-.42-1.95*k,3.45-2.26*drop,6.2-2.3*k)
      focus.y+=1.1*approach
      focus.z-=2*approach
      camera.fov=54-15*k+12*portrait
    } else {
      const axis=flat(cue.delta).normalize()
      const side=vec(-axis.z,0,axis.x)
      const landing=up(cue.start.clone().add(cue.delta),1.15)
      const offset=axis.multiplyScalar(2.68-1.27*k)
        .addScaledVector(side,(1.12-.84*k)*(1-.65*portrait))
      offset.y=.48-.66*k
      const clear=clamp(game.space.trace(landing,offset,.19))
      eye.copy(landing).addScaledVector(offset,clear)
      focus.y+=.13*(1-k)
      // Tight cabins have little room beyond the sill. Keep space
      // above the head and under the leading foot inside the ink bars.
      const fullBody=2*Math.atan(1.34/Math.max(.5,eye.distanceTo(focus)))*180/Math.PI
      camera.fov=Math.max(44-6*k+7*portrait+12*(1-clear),Math.min(68,fullBody))
    }
    camera.lookAt(focus)
    const transition=this.reduced ? 0 : Math.max(1-this.enter,this.leave)
    if(transition>.5) {
      const yaw=game.yaw,pitch=game.pitch
      eye.copy(game.eye)
      camera.rotation.set(pitch,yaw,0,'YXZ')
      const home=camera.quaternion.clone()
      camera.lookAt(focus)
      camera.quaternion.slerp(home,1-.4*(1-transition))
      camera.fov=60-43*(1-transition)
    } else if(!this.reduced) camera.fov+=29*transition
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  draw(el,touch) {
    el.hidden=!this.playing
    if(!this.playing) return
    const key=this.current.entry.key
    const number=this.queue.length>1 ? ' · '+(this.index+1)+' / '+this.queue.length : ''
    el.querySelector('b').textContent=(names[key] ?? 'Reinforcements')+number
    el.querySelector('button').textContent=touch?'Skip ››':'Space  /  Skip ››'
    const travel=Math.max(1-this.enter,this.leave)
    const wipe=travel>0 ? 1-Math.abs(2*travel-1) : this.fade
    el.style.setProperty('--wipe',this.reduced ? 0 : wipe)
  }
}
