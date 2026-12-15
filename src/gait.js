// Locomotion runs on simulation time. The game owns the actor's position.
// This controller only reads it and supplies a pose in the actor's +Z frame.
import { clamp } from './space.js'

const { PI, abs, sin, cos, atan2, min, max, sqrt, exp } = Math
const wrap = a => atan2(sin(a),cos(a))
const ease = t => t*t*(3-2*t)
const ramp = t => ease(clamp(t))
const damp = (rate,dt) => 1-exp(-rate*dt)

function boot(x,z,yaw) {
  return { x, y:.1, z, pitch:0, yaw, roll:0, planted:true }
}

// The navigation ramp is continuous. Each visible staircase has 21 treads.
// Use that actual surface for a landing and keep the height until toe-off.
function tread(space,x,z,p) {
  for (const stair of space.stairs) {
    const [cx,cz,w,d,rise,axis,base=0] = stair
    const crossing=abs(p.x-cx)<=w*.5 && abs(p.z-cz)<=d*.5
    if (!crossing && (abs(x-cx)>w*.5 || abs(z-cz)>d*.5)) continue
    const along = axis.endsWith('x') ? (x-cx)/w : (z-cz)/d
    const t = .5 + (axis[0]==='-' ? -along : along)
    const y=base+rise*Math.ceil(clamp(t)*21)/21
    if (abs(y-p.y)<.75) return y
  }
  return p.y
}

export class Gait {
  constructor(actor,target) {
    const {pos,type,id} = actor
    this.x=pos.x
    this.y=pos.y
    this.z=pos.z
    this.yaw=atan2(target.x-pos.x,target.z-pos.z)
    this.look=this.turn=this.speed=this.strafe=0
    this.forward=1
    this.vx=this.vz=this.slope=0
    this.next=id%2
    this.phase=this.next*PI
    this.progress=0
    this.firstRate=0
    this.moving=false
    const wide=type==='warden'
    this.width=wide ? .24 : .191
    this.height=type==='runner' ? .854 : .915
    this.hip={x:0,y:this.height,z:0,yaw:-.13,roll:0}
    this.feet=[-1,1].map(s=>boot(s*this.width,s*.151,s*.19))
    const c=cos(this.yaw), s=sin(this.yaw)
    // Store contact points independently of the rotating and translating
    // body. A planted boot must never inherit the actor's horizontal drift.
    this.contacts=this.feet.map(f=>({
      x:pos.x+c*f.x+s*f.z, z:pos.z+c*f.z-s*f.x, y:pos.y, yaw:this.yaw+f.yaw, toe:0,
    }))
  }

  steer(actor,target,dt,v) {
    const dx=target.x-this.x, dz=target.z-this.z
    const bearing=dx*dx+dz*dz>.0001 ? atan2(dx,dz) : this.yaw
    const lock=ramp((max(actor.charge,actor.attack)-.16)/.69)
    // Open the stance for sidesteps. Keep facing the opponent in retreat,
    // but let the legs lead the gaze while running around a corner.
    const lateral=(this.vx*cos(bearing)-this.vz*sin(bearing))/max(.16,v)
    const routing=actor.goal && !actor.strafe && actor.goal!==target &&
      abs(actor.goal.x-target.x)+abs(actor.goal.z-target.z)>.5
    const lead=routing ? clamp(wrap(atan2(this.vx,this.vz)-bearing),-1.15,1.15) :
      .31*lateral
    const facing=bearing+lead*ramp(v/1.5)*(1-lock)
    const delta=wrap(facing-this.yaw)
    const limit=(actor.type==='warden'?5.2:7.2)*dt
    const step=clamp(delta*damp(10,dt),-limit,limit)
    // At contact the animated frame and simulation share exactly one axis.
    const change=step+(delta-step)*(1-(1-lock)**(30*dt))
    this.yaw+=change
    this.look=clamp(wrap(bearing-this.yaw),-1.16,1.16)
    this.turn+=(clamp(change/(5*dt),-1,1)-this.turn)*damp(14,dt)
  }

  update(actor,target,dt,space) {
    if (dt<=0 || actor.dead) return
    const p=actor.pos, dx=p.x-this.x, dz=p.z-this.z, dy=p.y-this.y
    const dist=sqrt(dx*dx+dz*dz)
    if (dist>.8 || abs(dy)>.8) {
      Object.assign(this,new Gait(actor,target))
      return
    }
    this.x=p.x
    this.y=p.y
    this.z=p.z
    const blend=damp(25,dt)
    const rate=min(1/dt,5.4/max(dist,.000001))
    this.vx+=(dx*rate-this.vx)*blend
    this.vz+=(dz*rate-this.vz)*blend
    const v=sqrt(this.vx*this.vx+this.vz*this.vz)
    this.slope+=(clamp(abs(dy)*2/max(.00001,dist))-this.slope)*blend
    // Absorb the shove in the current stance. Reacquire the player as
    // balance returns, without swivelling the planted foot during recoil.
    if (actor.reel && actor.stun>.34) {
      this.turn*=exp(-12*dt)
      this.look*=exp(-8*dt)
    } else this.steer(actor,target,dt,v)
    const c=cos(this.yaw), s=sin(this.yaw)
    const lateral=(c*this.vx-s*this.vz)/max(.12,v)
    const forward=(s*this.vx+c*this.vz)/max(.12,v)
    this.speed+=(min(1,v/3.1)-this.speed)*damp(18,dt)
    this.strafe=lateral*min(1,v*1.65)
    this.forward=forward

    const run=ramp((v-1.55)/1.95)
    const width=this.width-.076*run+.049*abs(this.strafe)
    const stagger=.151*(1-ramp(abs(forward)*v/.86))
    const stepLength=(.25+.267*sqrt(v))*(1-.34*abs(lateral))*(1-.35*this.slope)
    let cadence=max(1.92+abs(this.turn)*2.8,v/stepLength)
    // Take a quick bracing step and a slower adjustment with the other
    // boot. Preserve any swing already in progress when contact occurs.
    if (actor.reel) cadence=max(cadence,2.8+1.95*actor.stun)
    const contacts=this.contacts
    if (!this.moving) {
      // On take-off, lift the trailing foot first. On a turn, move whichever
      // boot is furthest from its new stance. Finish that step even if the
      // path becomes blocked halfway through it.
      let worst=0
      for (let i=0;i<2;i++) {
        const f=contacts[i], side=2*i-1
        const x=p.x+side*(c*width+s*stagger)-f.x
        const z=p.z+side*(c*stagger-s*width)-f.z
        const angle=abs(wrap(this.yaw+side*.19-f.yaw))
        const error=max(sqrt(x*x+z*z),.31*angle)
        if (error>worst) {
          worst=error
          this.next=i
        }
      }
      if (v>.13 || worst>.123) {
        if (v>.13) {
          this.next=abs(lateral)>.8 ? Number(lateral>0) : Number(forward<0)
          // There is less room behind the body on the first stride. Use
          // measured speed to establish the cadence before the blend settles.
          this.firstRate=min(9,dist/(dt*.53))
        }
        this.phase=this.next*PI
        this.moving=true
      }
    }
    const moving=this.next, side=2*moving-1
    const swing=contacts[moving], stance=contacts[1-moving]
    const prev=this.progress
    if (this.moving) {
      // Shorten the first step under sudden acceleration, before the support
      // leg reaches full extension. The next footfall restores normal cadence.
      const behind=((p.x-stance.x)*this.vx+(p.z-stance.z)*this.vz)/max(v,.1)
      const hurry=ramp((behind-.18)/.20)*(1-ramp((prev-.78)/.22))
      cadence=max(this.firstRate,cadence*(1+hurry*.82))
      this.progress=min(1,prev+dt*cadence)
      const t=this.progress
      // Predict the landing from actual velocity. Incremental smoothstep
      // keeps the trajectory continuous even if the target changes mid-step.
      const remaining=1-t
      const lead=min(.37/max(v,.1),.45/cadence)
      const horizon=remaining/cadence + lead
      const turn=this.turn*min(.4,remaining*1.3)
      const a=this.yaw+turn
      const tx=p.x+side*(cos(a)*width+sin(a)*stagger)+this.vx*horizon
      const tz=p.z+side*(cos(a)*stagger-sin(a)*width)+this.vz*horizon
      const gain=(ease(t)-ease(prev))/max(1e-9,1-ease(prev))
      swing.x+=(tx-swing.x)*gain
      swing.z+=(tz-swing.z)*gain
      swing.yaw+=wrap(a+side*(.19-.12*run)-swing.yaw)*gain
      const floor=tread(space,tx,tz,p)
      swing.y+=(floor-swing.y)*gain
      this.phase=(moving+t)*PI
    }

    const t=this.progress
    const arc=sin(PI*t)
    const shift=cos(this.phase)*this.speed
    const hip=this.hip
    hip.x=.034*arc*(1-2*moving)-.025*this.strafe
    hip.z=.021*forward*this.speed
    hip.yaw=-.13-.17*shift+.115*this.strafe+.056*this.turn
    hip.roll=.046*shift-.043*this.turn
    let height=this.height-.036*this.speed-.023*this.speed*cos(this.phase*2)
    for (let i=0;i<2;i++) {
      const f=this.feet[i], anchor=contacts[i]
      const dx=anchor.x-p.x, dz=anchor.z-p.z
      const lifting=this.moving && i===moving
      const lift=lifting ? arc*arc : 0
      f.x=c*dx-s*dz+(2*i-1)*.031*lift
      f.z=s*dx+c*dz
      f.yaw=wrap(anchor.yaw-this.yaw)
      // Pivot the support ankle around the ball of the foot on toe-off,
      // carrying that rotation smoothly into the next swing. The forefoot
      // is 21 cm ahead of the ankle and the heel is 8 cm behind it.
      if (!lifting) anchor.toe=(.13+.47*run+.29*this.slope)*max(0,forward)*ramp((t-.64)/.36)
      const toe=anchor.toe*(lifting ? 1-ramp(t/.35) : 1)
      const push=.1*sin(toe)+.21*(1-cos(toe))
      f.x+=push*sin(f.yaw)
      f.z+=push*cos(f.yaw)
      f.planted=(!lifting && toe===0) || (lifting && t===1)
      f.pitch=toe+lift*(.29+.48*run+.57*cos(PI*t))*forward
      f.roll=-lift*.08*this.strafe
      const sole=.1*cos(f.pitch)+(f.pitch>0 ? .212 : -.08)*sin(f.pitch)
      const clearance=lift*(.084+.1*this.speed+.094*run+.13*this.slope)
      f.y=anchor.y-p.y+max(sole,.1*cos(toe)+.21*sin(toe)+clearance)
      if (actor.vy<-.1) {
        f.y=.13+lift*.15
        f.planted=false
        anchor.y=p.y
      }
      // The same two rigid leg lengths are used by the IK solve. Lower the
      // pelvis at extension rather than pulling a planted ankle off the ground.
      const lateral=f.x-hip.x-(2*i-1)*.104*cos(hip.yaw)
      const depth=f.z-hip.z+(2*i-1)*.104*sin(hip.yaw)
      height=min(height,f.y+sqrt(max(.26,.882**2-lateral*lateral-depth*depth)))
    }
    hip.y=min(height,hip.y+(height-hip.y)*damp(26,dt))
    if (this.progress===1) {
      this.progress=0
      this.firstRate=0
      this.next=1-moving
      this.moving=v>.13
    }
  }
}
