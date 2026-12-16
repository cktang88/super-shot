import { Euler, Matrix4, Quaternion, Vector3 } from 'three/webgpu'

export const fallTime=.74
export const riseTime=1.04
export const knockdownTime=fallTime+riseTime

const {sin,cos,atan2,max}=Math
const ease=(t,a,b)=>{
  const k=Math.min(1,max(0,(t-a)/(b-a)))
  return k*k*(3-2*k)
}
// Ease out of hit-stop on the struck actor only. A kick leaves .74s to
// the earliest follow-up, a punch .55s. Use that extra time for a slower
// fall. Root, pose and hit volume advance by the same amount throughout.
export function reactionStep(e,world,elapsed) {
  const fall=e.knockdown
  if(!fall && !e.reel?.melee) return world
  const motion=fall || e.reel
  motion.elapsed=(motion.elapsed ?? 0)+elapsed
  const rate=fall
    ? mix(fall.kind==='kick' ? .9 : 1.2,.38,ease(fall.time,fallTime-.3,fallTime+.32))
    : mix(.58,.36,ease(1-e.stun,.12,.88))
  return mix(world,max(world,elapsed*rate),ease(motion.elapsed,0,.10))
}

const pulse=(t,a,b,c)=>ease(t,a,b)*(1-ease(t,b,c))
const point=new Vector3(), rotation=new Quaternion(), angles=new Euler()
const vertical=new Vector3(0,1,0)
const axis=new Vector3(), outward=new Vector3(), lift=new Vector3()
const palmFrame=new Matrix4(), forward=new Vector3(), right=new Vector3(), across=new Vector3()
const local=new Quaternion()
const mix=(a,b,t)=>a+(b-a)*t
const saved=j=>({p:j.position.clone(),q:j.quaternion.clone()})

// A temporary pose layer for the same skeleton and two-link limb solves
// used in locomotion. Save the interrupted stumble at the transition.
// All following motion uses absolute simulation time, including recovery.
export class Knockdown {
  constructor(state,hip,torso,head,boots,hands,elbows) {
    this.state=state
    this.initial=[hip,torso,head,...boots,...hands].map(saved)
    this.elbows=elbows.map(elbow=>elbow.position.clone())
    this.travel=new Vector3()
    this.pose=this.pose.bind(this)
    // A glancing impact loads the shoulder on the downhill side.
    // Contact offset only breaks ties on a nearly head-on fall.
    this.oblique=Math.abs(state.lateral)
    this.side=Math.sign(this.oblique>.15 ? state.lateral : state.turn) || 1
    this.front=state.back<0
    this.sign=this.front ? 1 : -1
    this.heading=atan2(state.lateral*this.sign,-state.back*this.sign)
  }

  sample(pos,yaw) {
    const {time:t,compact=0}=this.state
    // Use the actual translation, including any truncation by cover,
    // to keep the last supporting ankle planted until it lifts off.
    if(pos) {
      this.origin ??= pos.clone()
      this.travel.subVectors(pos,this.origin).applyAxisAngle(vertical,-yaw)
      this.travel.y=0
    }
    const r=this.rise=t-fallTime
    this.dt=t-(this.t ?? 0)
    this.t=t
    this.curl=compact
    this.release=ease(r,.69,riseTime)
    this.open=ease(t,0,.21)*(1-ease(r,.56,.88))
    this.yaw=this.heading*ease(t,.01,this.front ? .376 : .446)*(1-ease(r,.46,.94))
    this.s=sin(this.yaw)
    this.c=cos(this.yaw)
    this.plant=ease(r,.21,.58)
    this.pivot=pulse(r,0,.31,.71)
    this.stand=ease(r,.54,1)
    this.rebound=pulse(t,.48,.55,.72)
  }

  // Targets are expressed along the landing direction. Only the first
  // and last fractions blend to the actual interrupted and live poses.
  target(j,index,x,y,z,pitch,yaw,roll,start=0,end=.16) {
    const entry=ease(this.t,start,end), {p,q}=this.initial[index]
    point.set(this.c*x+this.s*z,y,this.c*z-this.s*x)
    rotation.setFromEuler(angles.set(pitch,this.yaw+yaw,roll,'YXZ'))
    point.lerp(p,1-entry)
    if(index===3 || index===4) point.addScaledVector(this.travel,entry-1)
    rotation.slerp(q,1-entry)
    j.position.lerp(point,1-this.release)
    if(index<5) j.quaternion.slerp(rotation,1-this.release)
  }

  pose({hip,torso,head,hand,i}) {
    const {t,rise:r,front,side:k,sign:s,plant,pivot,stand,rebound,curl}=this
    if (hand) {
      const side=i ? 1 : -1
      const support=side===k
      // CMU 90_16 and 90_17. Land the downhill palm first. Keep the
      // second hand up longer as the shoulder line rolls sideways.
      const delay=support ? 0 : .058+.068*this.oblique
      const contact=(front ? .36 : .438)+delay
      const land=ease(t,.106+delay,contact)
      const settle=ease(t,contact+.04,.728)
      const tuck=ease(r,.025,.212)
      const off=ease(r,support ? (front ? .44 : .345) : .233,support ? .72 : .54)
      const width=front ? .36 : .46
      const restX=front ? .365 : (support ? .36 : .406)-.055*curl
      const restZ=front ? (support ? .765 : .735) : support ? .103 : .077
      const groundX=mix(mix(width,restX,settle),front ? .4 : .36,tuck)
      const groundZ=mix(mix(front ? .747 : -.088,restZ,settle),front ? .781 : -.145,tuck)
      const swing=front ? .61 : .44
      // Lead the rising torso with the free forearm. The trailing
      // palm stays fixed through the weight transfer, then releases.
      const x=mix(mix(.48,groundX,land),.28,off)
      const z=mix(mix(swing,groundZ,land),.49+(front ? .16 : .07)*(1-stand),off)
      const y=mix(mix(this.height+(support ? .32 : .52),.056+(front ? 0 : .026*pulse(t,contact+.055,contact+.119,contact+.205)),land),
        this.height+.17+.16*stand,off)
      this.target(hand,5+i,side*x,y,z,0,0,0)
      return
    }
    // CMU 90_18: hips absorb the first landing before the shoulders
    // roll down. In 90_16 the prone landing starts at the hands.
    const drop=.21*ease(t,.055,.345)+.79*ease(t,.196,.485)
    const tip=front ? 1.54*ease(t,.04,.455) :
      .67*ease(t,.015,.46)+.94*ease(t,.39,.67)
    const twist=k*(.14*pulse(t,0,.17,.49)+.032*drop+.12*pivot)
    const sideRoll=(.1+(front ? .56 : .66)*this.oblique)*pulse(t,.145,front ? .345 : .43,.705)
    const bank=sideRoll+.255*pivot
    const list=-k*this.oblique*(front ? .37 : .61)*pulse(t,.09,.36,.6)
    const breathe=.006*sin(6*t)*ease(t,.61,.81)*(1-plant)
    const h=this.height=mix(this.initial[0].p.y,.902,drop)-.738*drop+.043*rebound+.22*plant+.52*stand+.084*sideRoll
    const x=k*(.095*pivot+.084*sideRoll)
    const z=(front ? .07 : -.095)*pivot
    const prop=ease(r,.014,.545)
    const pitch=mix(s*tip,front ? 1.06 : .15,prop)+
      (front ? -.11 : .55)*pulse(r,.41,.61,.9)-(front ? .93 : .09)*stand
    this.target(hip,0,x,h,z,s*1.37*drop*(1-plant),.3*twist,.12*k*pivot)
    this.target(torso,1,x,h+breathe,z,pitch,twist,list+.086*k*pulse(t,.02,.24,.49),0,.12)
    // The roll is about the spine, after pitching, so one shoulder
    // descends while the opposite arm reaches across for balance.
    const roll=-k*s*bank
    torso.rotateY(roll)
    hip.rotateY(.56*roll)
    point.set(0,.747,.064-.058*drop).applyQuaternion(torso.quaternion).add(torso.position)
    const headPoint=point.applyAxisAngle(vertical,-this.yaw)
    this.target(head,2,headPoint.x,max(front ? .165 : .129,headPoint.y),headPoint.z,
      pitch+.14*pulse(t,0,.19,.4)+.21*pivot,twist*.81,
      k*.14*pivot,.014,.16)
    // Turn about the neck axis rather than the vertical room axis.
    head.rotateY(roll)
    head.quaternion.multiply(rotation.setFromAxisAngle(vertical,
      k*.86*ease(t,.29,.64)*(1-prop)))
  }

  leg(boot,pole,i) {
    const {t,rise:r,side:k,sign:s,front,curl}=this
    const side=i ? 1 : -1, lead=side===k
    const delay=lead ? 0 : .081
    const slide=ease(t,.12+delay,.453+delay)
    const lift=pulse(t,.075+delay,.3+delay,.53+delay)
    const bounce=pulse(t,.405+delay,.51+delay,.694+delay)
    const tuck=ease(r,lead ? .09 : .17,lead ? .53 : .58)
    const align=ease(r,.49,.79)
    const fold=slide*(1-tuck)
    const pitch=(front ? 1.26 : -1.17)*fold+.34*lift
    const sole=.101*cos(pitch)+(pitch>0 ? .218 : -.086)*sin(pitch)
    const reach=(lead ? .828 : .72)-.29*curl
    const z=mix(-s*reach,lead ? .23 : -.205,tuck)
    this.target(boot,3+i,side*(.18+.077*fold+.18*pulse(r,.16,.36,.59)),max(.104,sole)+
      .154*lift+.102*bounce+.044*pulse(r,.1,.21,.44),
      mix(z,lead ? .14 : -.14,align),pitch,side*(.15+.18*fold),side*.056*fold,.02+delay,.44+delay)
    pole.lerp(point.set(side*(.55+.35*fold),front ? .23*fold : fold,1-.9*fold)
      .applyAxisAngle(vertical,this.yaw),ease(t,.02,.18)*(1-this.release))
  }

  arm(pole,i,shoulder,hand,torso) {
    const side=i ? 1 : -1
    const w=this.armBlend=ease(this.t,0,.16)*(1-this.release)
    if(!w) return
    const a=shoulder.position, tip=hand.position
    axis.subVectors(tip,a)
    const d=axis.length()
    axis.normalize()
    // Keep the two-link reach in the anatomical range. Use a soft
    // shoulder limit at full reach rather than locking the elbow.
    const reach=mix(d,Math.min(.645,Math.max(.255,d)),w)
    tip.copy(a).addScaledVector(axis,reach)
    local.copy(torso.quaternion).invert()
    point.copy(axis).applyQuaternion(local)
    // Rotate the bend plane with the ribs. For a forward reach the
    // elbow hangs below the wrist. At the hip it swings behind.
    const flat=ease(this.t,.35,.56)*(1-ease(this.rise,.15,.52))
    outward.set(side,0,0).applyQuaternion(torso.quaternion)
    point.set(side*(.54+.65*flat),-point.z,point.y).applyQuaternion(torso.quaternion)
    point.y-=.41*flat
    if(this.front) {
      // Open the elbows sideways before the palms plant. A pole
      // tracking the rolling chest alone would point below the floor.
      const open=ease(this.t,.17,.36)*(1-ease(this.rise,.06,.3))
      const flare=lift.set(side,-.24,-.34).applyAxisAngle(vertical,this.yaw)
      point.lerp(flare,open)
    }
    // Capture the previous elbow as well as the hand. Otherwise
    // the elbow plane can snap when an interrupted step changes yaw.
    if(this.t<.16) pole.subVectors(this.elbows[i],a).normalize()
    pole.lerp(point,w)
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    // Intersect the elbow's circle around the shoulder-wrist line
    // with the floor. Rotate along that circle to keep both lengths.
    const along=(reach*reach+.313**2-.349**2)/(2*reach)
    const radius=Math.sqrt(Math.max(.00001,.313**2-along**2))
    const center=a.y+along*axis.y
    lift.copy(vertical).addScaledVector(axis,-axis.y)
    const span=lift.length()
    if(span>.001 && center+radius*pole.y<.068) {
      lift.divideScalar(span)
      const height=Math.min(1,(.068-center)/(radius*span))
      across.crossVectors(axis,lift)
      if(across.dot(outward)<0) across.negate()
      pole.copy(lift).multiplyScalar(height).addScaledVector(across,Math.sqrt(1-height*height))
    }
  }

  palm(i,elbow,hand) {
    if(!this.armBlend) return
    // Hand +Z points down the fingers. Bend at the wrist as the
    // palm takes load, and return to a neutral forearm on release.
    const side=i ? 1 : -1
    forward.subVectors(hand.position,elbow.position).normalize()
    const load=1-ease(hand.position.y,.075,.29)
    point.set(.42*side,0,1).applyAxisAngle(vertical,this.yaw).normalize()
    const tilt=forward.angleTo(point)
    rotation.setFromUnitVectors(forward,point)
    local.identity().slerp(rotation,load*Math.min(1,1.13/Math.max(.001,tilt)))
    forward.applyQuaternion(local)
    right.set(side*.18,1,0).applyAxisAngle(vertical,this.yaw).multiplyScalar(side)
    across.crossVectors(forward,right).normalize()
    right.crossVectors(across,forward)
    rotation.setFromRotationMatrix(palmFrame.makeBasis(right,across,forward))
    // Transport the wrist from the interrupted pose. Keep twist
    // continuous even when the two orientations are half a turn apart.
    const saved=this.initial[5+i]
    const previous=saved.last ??= saved.q.clone()
    if(this.release) rotation.slerp(hand.quaternion,this.release)
    previous.rotateTowards(rotation,Math.max(0,this.dt)*18)
    hand.quaternion.copy(previous)
  }
}
