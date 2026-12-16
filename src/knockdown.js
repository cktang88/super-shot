import { Euler, Quaternion, Vector3 } from 'three/webgpu'

export const fallTime=.74
export const floorTime=1.3
export const riseTime=1.04
export const knockdownTime=fallTime+floorTime+riseTime

const {sin,cos,atan2,max}=Math
const ease=(t,a,b)=>{
  const k=Math.min(1,max(0,(t-a)/(b-a)))
  return k*k*(3-2*k)
}
const pulse=(t,a,b,c)=>ease(t,a,b)*(1-ease(t,b,c))
const point=new Vector3(), rotation=new Quaternion(), angles=new Euler()
const vertical=new Vector3(0,1,0)
const mix=(a,b,t)=>a+(b-a)*t
const saved=j=>({p:j.position.clone(),q:j.quaternion.clone()})

// A temporary pose layer for the same skeleton and two-link limb solves
// used in locomotion. Save the interrupted stumble at the transition.
// All following motion uses absolute simulation time, including recovery.
export class Knockdown {
  constructor(state,hip,torso,head,boots,hands) {
    this.state=state
    this.initial=[hip,torso,head,...boots,...hands].map(saved)
    this.travel=new Vector3()
    this.pose=this.pose.bind(this)
    this.side=Math.sign(state.turn || state.lateral) || 1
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
    const r=this.rise=t-fallTime-floorTime
    this.t=t
    this.curl=compact
    this.release=ease(r,.69,riseTime)
    this.open=ease(t,0,.21)*(1-ease(r,.56,.88))
    this.yaw=this.heading*ease(t,.01,.46)*(1-ease(r,.42,.88))
    this.s=sin(this.yaw)
    this.c=cos(this.yaw)
    this.plant=ease(r,.1,.48)
    this.pivot=pulse(r,0,.31,.71)
    this.stand=ease(r,.46,1)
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
    j.quaternion.slerp(rotation,1-this.release)
  }

  pose({hip,torso,head,hand,i}) {
    const {t,rise:r,front,side:k,sign:s,plant,pivot,stand,rebound,curl}=this
    if (hand) {
      const side=i ? 1 : -1
      const support=side===k
      // The near hand arrives first. During recovery the other arm
      // folds in, freeing the support palm to push the shoulder up.
      const lead=support ? .035 : 0
      const land=ease(t,.135+lead,.458+lead)
      const tuck=ease(r,support ? .03 : .12,support ? .28 : .42)
      const off=ease(r,support ? .45 : .28,support ? .74 : .57)
      const spread=(front ? .32 : .49)-.12*curl
      const wide=mix(.49,spread,land)
      const reach=front ? support ? .81 : .68 : support ? -.23 : -.69
      const z=mix(.28,reach,land)
      const y=mix(this.height+.38+.12*side*k,.078+.053*rebound,land)
      this.target(hand,5+i,
        side*mix(mix(wide,.33,tuck),.225,off),
        mix(y,this.height+.30+.15*stand,off),
        mix(mix(z,front ? .42 : support ? -.11 : .23,tuck),.37,off),
        .33+s*.92*land*(1-off),side*(.31-.5*tuck),side*(.5+.82*land-.78*off))
      return
    }
    // CMU 90_18: hips absorb the first landing before the shoulders
    // roll down. In 90_16 the prone landing starts at the hands.
    const drop=.21*ease(t,.055,.345)+.79*ease(t,.196,.485)
    const tip=front ? 1.54*ease(t,.04,.455) :
      .67*ease(t,.015,.46)+.94*ease(t,.39,.67)
    const twist=k*(.26*pulse(t,0,.17,.49)+.095*drop+.41*pivot)
    const breathe=.006*sin(6*t)*ease(t,.61,.81)*(1-plant)
    const h=this.height=mix(this.initial[0].p.y,.902,drop)-.738*drop+.043*rebound+.22*plant+.52*stand
    const x=k*(.065*pivot+.04*pulse(t,.025,.245,.49))
    const z=(front ? .07 : -.095)*pivot
    const prop=ease(r,0,.42)
    const pitch=mix(s*tip,front ? .87 : .24,prop)+
      (front ? -.11 : .55)*pulse(r,.41,.61,.9)-(front ? .74 : .18)*stand
    this.target(hip,0,x,h,z,s*1.37*drop*(1-plant),.3*twist,.12*k*pivot)
    this.target(torso,1,x,h+breathe,z,pitch,twist,.086*k*pulse(t,.02,.24,.49),0,.12)
    point.set(0,.747,.064-.058*drop).applyQuaternion(torso.quaternion).add(torso.position)
    const headPoint=point.applyAxisAngle(vertical,-this.yaw)
    this.target(head,2,headPoint.x,max(front ? .165 : .129,headPoint.y),headPoint.z,
      pitch+.14*pulse(t,0,.19,.4)+.21*pivot,twist*.81,
      k*.14*pivot,.014,.16)
    // Turn about the neck axis rather than the vertical room axis.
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

  arm(pole,i) {
    const side=i ? 1 : -1
    pole.lerp(point.set(side,.32,-.48).applyAxisAngle(vertical,this.yaw),
      ease(this.t,.01,.265)*(1-ease(this.rise,.48,.77)))
  }
}
