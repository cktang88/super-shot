// Locomotion runs on simulation time. The game owns the actor's position.
// This controller only reads it and supplies a pose in the actor's +Z frame.
import { Stride } from './stride.js'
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
    // The runner settles into a broad, low stop. A ranger arrives in
    // mid-stride with weight on the front leg and one toe trailing.
    const runner=type==='runner', ranger=type==='ranger'
    this.cycle=new Stride()
    this.width=runner ? .287 : ranger ? .071 : .188
    this.stagger=runner ? .088 : ranger ? -.247 : .15
    this.opening=ranger ? .035 : runner ? .31 : .19
    this.height=runner ? .866 : ranger ? .936 : .927
    this.hip={x:0,y:this.height,z:0,yaw:-.13,roll:0}
    this.feet=[-1,1].map(s=>boot(s*this.width,s*this.stagger,s*this.opening))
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
    const gaze=clamp(wrap(bearing-this.yaw),-1.16,1.16)
    // At a threshold the target changes from the exit axis to the
    // player. Let the eyes lead the turn without snapping the neck.
    this.look=actor.arrived ? this.look+clamp(gaze-this.look,-6*dt,6*dt) : gaze
    this.turn+=(clamp(change/(5*dt),-1,1)-this.turn)*damp(14,dt)
  }

  // A loss of balance needs a base of support beyond the moving hips.
  // Free the foot trailing the shove. During a sprint the visible boot
  // can be airborne ahead of its nominal ground contact. Begin from its
  // actual pose and let it sink to the ground as the other leg unloads.
  beginRecovery({back,lateral}) {
    const [l,r]=this.feet
    this.next=abs(lateral)>.68 ? Number(lateral>0) :
      Number((r.x-l.x)*lateral-(r.z-l.z)*back<0)
    const c=cos(this.yaw), s=sin(this.yaw)
    for(const [i,foot] of this.feet.entries()) {
      const anchor=this.contacts[i]
      anchor.x=this.x+c*foot.x+s*foot.z
      anchor.z=this.z+c*foot.z-s*foot.x
      anchor.toe=0
      anchor.startHeight=foot.y
      anchor.startPitch=foot.pitch
    }
    this.progress=0
    this.moving=false
    this.vx=this.vz=0
    // Keep the new lead foot after recovery instead of shuffling back
    // into the original idle pose. Widen a narrow walking stance.
    this.stagger=(1-2*this.next)*back*.17
    this.width=clamp(this.width,.158,.215)
    this.opening=.17
    this.steps=0
    this.firstRate=0
  }

  update(actor,target,dt,space) {
    if (dt<=0 || actor.dead) return
    const p=actor.pos, dx=p.x-this.x, dz=p.z-this.z, dy=p.y-this.y
    const dist=sqrt(dx*dx+dz*dz)
    if (dist>.8 || abs(dy)>.8) {
      Object.assign(this,new Gait(actor,target))
      return
    }
    const recovery=actor.reel?.melee ? actor.reel : null
    if (recovery && recovery!==this.recovery) this.beginRecovery(recovery)
    this.recovery=recovery
    const elapsed=recovery ? (1-actor.stun)*recovery.duration : 0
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

    // Narrow the track on forward strides. A sidestep advances the
    // outside foot first and closes the other foot without crossing it.
    const travel=ramp(v/1.22), sideStep=abs(this.strafe)
    const run=ramp((v-1.72)/1.48)*ramp(forward)*(1-this.slope)
    const track=actor.type==='warden' ? .098 : .069
    const stanceWidth=this.width+(min(.152,this.width)-this.width)*sideStep
    const width=recovery ? this.width : stanceWidth+(track-stanceWidth)*ramp(abs(forward)*v/.96)+.016*sideStep
    const stagger=recovery ? this.stagger : this.stagger*(1-ramp(abs(forward)*v/.86)*(1-sideStep))
    const footAngle=recovery ? this.opening : this.opening+(.069-this.opening)*travel
    const stepLength=(.34+.31*sqrt(v)+.166*run)*(1-.665*sideStep)*(1-.32*this.slope)
    let cadence=max(2.24-.44*travel+abs(this.turn)*2.58,v/stepLength)
    // Move the pair at least as fast as the lateral displacement.
    cadence=max(cadence,v*sideStep/.211)
    // Take a quick bracing step and a slower adjustment with the other
    // boot. Preserve any swing already in progress when contact occurs.
    if (actor.reel) cadence=max(cadence,2.8+1.95*actor.stun)
    const contacts=this.contacts
    if (recovery) {
      // A short unloading phase, a quick arrest, then a slower adjustment
      // only when the other ankle is still outside the new stance.
      if(!this.moving && this.steps<2) {
        const f=this.feet[this.next], sign=2*this.next-1
        const error=Math.hypot(f.x-sign*width,f.z-sign*stagger)
        const ready=this.steps===0 ? elapsed>=.04 : elapsed>=.29 && error>.12
        this.moving=ready && (v>.13 || error>.12)
      }
    } else if (!this.moving) {
      // On take-off, lift the trailing foot first. On a turn, move whichever
      // boot is furthest from its new stance. Finish that step even if the
      // path becomes blocked halfway through it.
      let worst=0
      for (let i=0;i<2;i++) {
        const f=contacts[i], side=2*i-1
        const x=p.x+side*(c*width+s*stagger)-f.x
        const z=p.z+side*(c*stagger-s*width)-f.z
        const angle=abs(wrap(this.yaw+side*footAngle-f.yaw))
        const error=max(sqrt(x*x+z*z),.31*angle)
        if (error>worst) {
          worst=error
          this.next=i
        }
      }
      if (v>.13 || worst>.123) {
        if (v>.13) {
          // From a wide stance pull the inside leg in first, instead of
          // dragging the trailing ankle behind the body's center of mass.
          const wide=this.width>.25
          const trailing=this.feet[0].z<this.feet[1].z ? 0 : 1
          this.next=abs(lateral)>.8 ? Number(wide ? lateral<0 : lateral>0) :
            forward<0 ? 1-trailing : trailing
          // There is less room behind the body on the first stride. Use
          // measured speed to establish the cadence before the blend settles.
          this.firstRate=min(6.2,dist/(dt*.56))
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
      const hurry=ramp((behind-.30-.23*run)/.23)*(1-ramp((prev-.81)/.19))*(1-.75*run)
      cadence=max(this.firstRate,cadence*(1+hurry*.82))
      if (recovery) cadence=this.steps ? 3.9 : 4.65+.86*recovery.force
      this.progress=min(1,prev+dt*cadence)
      const t=this.progress
      // Predict the landing from actual velocity. Incremental smoothstep
      // keeps the trajectory continuous even if the target changes mid-step.
      const remaining=1-t
      const lead=min(.328/max(v,.1),(.46-.25*run)/cadence)
      // The retreat decelerates rapidly. Lead by the remaining travel
      // under drag, not a constant-speed walking stride.
      const horizon=recovery ? .13 : remaining/cadence + lead
      const turn=this.turn*min(.4,remaining*1.3)
      const a=this.yaw+turn
      let tx=p.x+side*(cos(a)*width+sin(a)*stagger)+this.vx*horizon
      let tz=p.z+side*(cos(a)*stagger-sin(a)*width)+this.vz*horizon
      // Check the landing against the other boot in the new facing
      // direction. Shorten the reach across a turn, leaving room for
      // the inside foot to pass without swapping left and right.
      const span=side*((tx-stance.x)*cos(a)-(tz-stance.z)*sin(a))
      const fix=side*(clamp(span,.132+.029*sideStep,.633)-span)
      tx+=fix*cos(a)
      tz-=fix*sin(a)
      const gain=(ease(t)-ease(prev))/max(1e-9,1-ease(prev))
      swing.x+=(tx-swing.x)*gain
      swing.z+=(tz-swing.z)*gain
      swing.yaw+=wrap(a+side*footAngle-swing.yaw)*gain
      const floor=tread(space,tx,tz,p)
      swing.y+=(floor-swing.y)*gain
      this.phase=(moving+t)*PI
    }

    const t=this.progress
    const arc=sin(PI*t)
    const cycle=this.cycle
    // As speed falls, blend the cycle into the standing pose over the
    // last planted step. Backpedalling reverses the transfer of weight.
    const weight=cycle.weight+(ramp(v/1.24)-cycle.weight)*damp(11,dt)
    const drive=weight*forward
    cycle.sample(this.phase,cycle.run+(run-cycle.run)*damp(19,dt),weight)
    const hip=this.hip
    hip.x=cycle.x*weight+.012*arc*(1-2*moving)-.016*this.strafe
    hip.z=.016*forward*this.speed
    hip.yaw=-.12*(1-weight)+cycle.yaw*drive+.076*this.strafe+.05*this.turn
    hip.roll=.72*cycle.roll*weight-.038*this.turn
    let height=this.height+.013*weight-.041*cycle.run+cycle.y*weight-.023*sideStep
    for (let i=0;i<2;i++) {
      const f=this.feet[i], anchor=contacts[i]
      const dx=anchor.x-p.x, dz=anchor.z-p.z
      const lifting=this.moving && i===moving
      const lift=lifting ? arc*arc : 0
      const sample=cycle.limbs[i]
      f.x=c*dx-s*dz+(2*i-1)*.014*lift
      f.z=s*dx+c*dz
      f.yaw=wrap(anchor.yaw-this.yaw)
      // Pivot the support ankle around the ball of the foot on toe-off,
      // carrying that rotation smoothly into the next swing. The forefoot
      // is 21 cm ahead of the ankle and the heel is 8 cm behind it.
      if (!lifting && !recovery) anchor.toe=(.22+.56*run+.19*this.slope)*max(0,forward)*ramp((t-.66+.20*run)/.34)
      // Lift the heel on a long first stride as the back boot pushes off.
      const driveToe=lifting ? .39*ramp(t/.126)*ramp((-f.z-.14)/.11)*ramp((.5-t)/.37)*max(0,forward) : 0
      const toe=max(driveToe,anchor.toe*(lifting ? 1-ramp(t/.52) : 1))
      const push=.1*sin(toe)+.21*(1-cos(toe))
      f.x+=push*sin(f.yaw)
      f.z+=push*cos(f.yaw)
      // A running leg leaves the ground before the other lands. Track
      // captured ankle depth through flight, then return to a fixed plant.
      const flight=recovery ? 0 : cycle.run*(lifting ? 1-ramp((t-.58)/.42) : ramp((t-.52)/.48))
      f.z+=(sample.depth-f.z)*flight
      // Recover backwards over the heel, putting down the forefoot
      // first. Keep a visible arc even after the body has slowed down.
      const pitch=toe+lift*(recovery ? (.32*cos(PI*t)-.13)*-recovery.back :
        (.14+.33*run+.68*cos(PI*t))*forward)
      f.pitch=pitch
      f.roll=-lift*.06*this.strafe
      const sole=.1*cos(pitch)+(pitch>0 ? .215 : -.085)*sin(pitch)
      const captured=sample.lift*(lifting ? ramp(t/.18)*(1-ramp((t-.8)/.2)) : 0)
      const cross=weight*max(0,forward)*(1-sideStep)
      const clearance=lift*(.068+.062*this.speed-.038*sideStep+.13*this.slope)*(1-cross)+
        cross*captured+.10*lift*this.slope
      const rise=max(clearance,sample.lift*flight,recovery ? lift*(this.steps ? .087 : .14) : 0)
      f.planted=(!lifting && toe===0 && !rise) || (lifting && t===1)
      f.y=anchor.y-p.y+max(sole,.1+rise)
      if(recovery && elapsed<.085 && anchor.startHeight>.101) {
        const settle=1-ramp(elapsed/.085)
        f.y+=(anchor.startHeight-f.y)*settle
        f.pitch+=(anchor.startPitch-f.pitch)*settle
        f.planted=false
      }
      if (actor.vy<-.1) {
        f.y=.13+lift*.15
        f.planted=false
        anchor.y=p.y
      }
      // The same two rigid leg lengths are used by the IK solve. Lower the
      // pelvis at extension rather than pulling a planted ankle off the ground.
      const lateral=f.x-hip.x-(2*i-1)*.104*cos(hip.yaw)
      const depth=f.z-hip.z+(2*i-1)*.104*sin(hip.yaw)
      height=min(height,f.y+sqrt(max(.20,.888**2-lateral*lateral-depth*depth)))
    }
    hip.y=min(height,hip.y+(height-hip.y)*damp(26,dt))
    if (this.progress===1) {
      this.progress=0
      this.firstRate=0
      this.next=1-moving
      if (recovery) this.steps++
      this.moving=!recovery && v>.13
    }
  }
}
