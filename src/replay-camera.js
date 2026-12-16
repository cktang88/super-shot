import { MathUtils } from 'three/webgpu'
import { clamp, clip, up, vec } from './space.js'

const { sin, cos }=Math
const { smoothstep, lerp }=MathUtils
const wrap=yaw=>Math.atan2(sin(yaw),cos(yaw))
function room(g,start,offset) {
  // Use the fractional distance for the boom. Breakable scenery returns
  // a world point, while the solid map already returns a fraction.
  const solid=g.space.trace(start,offset,.15)
  const obstacle=g.scenery.first(start,offset,.15)
  let limit=obstacle ? Math.min(solid,obstacle.point.distanceTo(start)/Math.max(.001,offset.length())) : solid
  for(const box of g.map.cameraObstacles ?? []) {
    const t=clip(start,offset.x,offset.y,offset.z,box,.15)
    if(t>0) limit=Math.min(limit,t)
  }
  return clamp(limit)
}

// Pick one camera rail for the whole flight. Testing only the current
// frame can slam the lens into a balcony as a shot passes over its lip.
function flightRail(g,{from,to,distance},portrait) {
  const axis=to.clone().sub(from).normalize()
  const right=vec(-axis.z,0,axis.x).normalize()
  let best=-1,rail
  for(const width of [1,-1,.45,-.45,.12]) {
    const side=right.clone().multiplyScalar(portrait*width)
    side.y=.28*Math.abs(width)
    const arm=t=>axis.clone().multiplyScalar(-2.88+.39*t).addScaledVector(side,1.55-.67*t)
    const n=Math.ceil(distance*4),samples=[]
    for(let i=0;i<=n;i++) {
      const point=from.clone().lerp(to,i/n)
      samples.push(clamp(g.space.trace(point,arm(smoothstep(i/n,.18,1)),.09)))
    }
    // A launch against a wall has little room behind it. Let the rail
    // extend gradually as the shot clears it, braking ahead of obstacles.
    const step=distance/n*.28
    for(let i=1;i<=n;i++) samples[i]=Math.min(samples[i],samples[i-1]+step)
    for(let i=n-1;i>=0;i--) samples[i]=Math.min(samples[i],samples[i+1]+step)
    const clearance=t=>{
      const i=Math.min(n-1,Math.floor(t*n))
      return lerp(samples[i],samples[i+1],t*n-i)
    }
    const score=Math.min(...samples)+.4*samples[n]+.12*Math.abs(width)
    if(score>best) {
      best=score
      rail={axis,arm,clearance}
    }
    if(score>1.51) break
  }
  return rail
}

// Pan across a chain between impacts, even if the recorded player has
// already turned away from the first opponent while the shot is in flight.
function subject(cut,at) {
  let prev=cut.hits[0]
  for(const next of cut.hits.slice(1)) {
    if(at<next.at) {
      const gap=next.at-prev.at
      return prev.point.clone().lerp(next.point,smoothstep(at,prev.at+gap*.18,next.at-gap*.18))
    }
    prev=next
  }
  return prev.point
}

function boom(g,chest,yaw,angle,length,height,target,previous) {
  let best=-Infinity,choice
  for(const [a,h] of [[angle,height],[angle*.7,height+1.5],[angle*.38,height],[-angle,height],
    [-angle*.7,height+1.5],[1.38,1.65],[-1.38,1.65],[angle*.8,3.2],[2.2,1],[-2.2,1]]) {
    const arm=vec(sin(yaw+a)*length,h,cos(yaw+a)*length)
    const t=room(g,chest,arm)
    const eye=chest.clone().addScaledVector(arm,t)
    const visible=!target || g.space.clear(eye,target,.04) && !g.scenery.obstructs(eye,target)
    const score=t-(visible ? 0 : .65)-.16*Math.abs(a-angle)-.1*Math.abs(h-height)-
      (previous ? .35*Math.abs(a-previous) : 0)
    if(score>best) {
      best=score
      choice={a,h}
    }
    if(score>.91) break
  }
  return choice
}

export class ReplayCamera {
  constructor(reduced) {
    this.reduced=reduced
    this.reset()
  }

  reset() {
    this.yaw=this.lastChase=this.reframed=null
  }

  update(game,camera,clip,dt) {
    const {cut,at}=clip
    const focus=cut?.focus
    const chase=focus?.flight && at>=cut.launch && at<focus.at+.36 ? focus : null
    const portrait=clamp(camera.aspect,.45,1)
    if(chase) {
      if(this.lastChase!==chase) this.rail=flightRail(game,chase.flight,portrait)
      const {axis,arm}=this.rail
      const {from,to,launch}=chase.flight
      const t=clamp((game.time-launch)/(chase.world-launch))
      const clearance=this.rail.clearance(t)
      const point=from.clone().lerp(to,t)
      const close=smoothstep(t,.18,1)
      const hold=smoothstep(at,chase.at,chase.at+.4)
      const offset=arm(close).addScaledVector(axis,.18*hold)
      camera.position.copy(point).addScaledVector(offset,Math.min(clearance,game.space.trace(point,offset,.065)))
      const look=point.clone().addScaledVector(axis,Math.min(1.22,point.distanceTo(to)))
      look.lerp(up(chase.point,.16),.9*close)
      camera.lookAt(look)
      camera.fov=57-18*close-2*hold+10*(1-portrait)+14*(1-clearance)
    } else {
      const snap=this.lastChase || this.yaw===null
      const blend=snap ? 1 : 1-Math.exp(-dt*(this.reduced ? 6 : 10))
      const chest=up(game.pos,1.18-game.slide*.51)
      let yaw=game.yaw,angle=.45*portrait,height=.85,length=3.24,fov=54
      const aim=game.dir.multiplyScalar(3.2)
      aim.y=clamp(aim.y,-.78,.9)
      let target
      if(cut) {
        const phase=smoothstep(at,cut.start,cut.end)
        const weight=smoothstep(at,cut.start,cut.start+.32)*(1-smoothstep(at,cut.end-.27,cut.end))
        target=subject(cut,at)
        const line=target.clone().sub(chest)
        const close=1-smoothstep(line.length(),2,6)
        yaw+=wrap(Math.atan2(-line.x,-line.z)-yaw)*weight
        aim.lerp(line,weight)
        angle+=weight*(.21+close*(.44+.34*phase))*portrait
        height-=weight*(.43+.54*close)
        length-=weight*.42
        fov-=weight*(5+phase*2)
      }
      const turn=wrap(yaw-(this.yaw ?? yaw))
      this.yaw=snap ? yaw : this.yaw+clamp(turn*blend,-dt*5,dt*5)
      const {a,h}=boom(game,chest,this.yaw,angle,length,height,target,snap ? 0 : this.angle)
      // Glide toward the chosen shoulder. If that arc would intersect
      // cover, slide along its edge instead of telescoping into the actor.
      const orbit=this.yaw+a
      const desired=vec(sin(orbit)*length,h,cos(orbit)*length)
      const goal=chest.clone().addScaledVector(desired,room(game,chest,desired))
      const travel=goal.clone().sub(camera.position).multiplyScalar(blend).clampLength(0,dt*16)
      const offset=camera.position.clone().add(travel).sub(chest)
      const limit=room(game,chest,offset)
      if(snap) camera.position.copy(goal)
      else if(limit>.97) camera.position.copy(chest).addScaledVector(offset,limit)
      else {
        const old=camera.position.clone().sub(chest)
        const options=[vec(travel.x,travel.y,0),vec(0,travel.y,travel.z),vec(0,dt*6,0),vec()]
        let best=Infinity
        for(const slide of options) {
          const arm=slide.add(old)
          const t=room(game,chest,arm)
          const p=chest.clone().addScaledVector(arm,t)
          const cost=p.distanceTo(goal)+4*(1-t)
          if(cost<best) {
            camera.position.copy(p)
            best=cost
          }
        }
      }
      // A wall can separate the previous viewpoint from the new room.
      // Cut straight to a clear angle instead of crossing the hero's head.
      const beat=cut?.hits.find(hit=>hit.at>=at && hit.at-at<.24)
      if(beat && beat!==this.reframed && !this.reduced) {
        const open=p=>game.space.clear(p,beat.point,.04) && !game.scenery.obstructs(p,beat.point)
        const spread=p=>chest.clone().sub(p).angleTo(beat.point.clone().sub(p))
        const separation=spread(camera.position)
        if((!open(camera.position) || separation<.19 || separation>1.3) && open(goal) &&
            spread(goal)>.22 && spread(goal)<1.3 && goal.distanceTo(chest)>1.8) {
          camera.position.copy(goal)
          this.reframed=beat
        }
      }
      if(camera.position.distanceTo(chest)<1.5 && goal.distanceTo(chest)>1.9) camera.position.copy(goal)
      this.angle=wrap(Math.atan2(camera.position.x-chest.x,camera.position.z-chest.z)-this.yaw)
      const extension=clamp(camera.position.distanceTo(chest)/length)
      // Frame both subjects in angular space. A sudden reversal should
      // never pan the player out of view or pull the lens through them.
      if(snap) this.aim=aim
      else this.aim.lerp(aim,blend)
      const hero=chest.clone().sub(camera.position).normalize()
      const action=chest.clone().add(this.aim).sub(camera.position).normalize()
      const separation=hero.angleTo(action)
      const pan=Math.min(.55*portrait,.35*portrait/Math.max(.01,separation))
      camera.lookAt(hero.lerp(action,pan).add(camera.position))
      camera.fov=fov+8*(1-portrait)+12*(1-extension)
    }
    this.lastChase=chase
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
}
