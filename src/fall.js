import { MathUtils, Quaternion } from 'three/webgpu'
import { vec, up } from './space.js'
import { createSentinel } from './sentinels.js'
import { contactShadow } from './contact.js'

const {sin,cos,atan2,PI}=Math
const ease=(x,a,b)=>MathUtils.smoothstep(x,a,b)
const pulse=(x,a,b,c)=>ease(x,a,b)*(1-ease(x,b,c))
export const fallDuration=2.12
export const resetDuration=.66

// CMU 104_13, 90_18 and 90_16. The first step tips the torso before
// the pelvis drops. The shoulders and trailing leg settle independently.
// Time, normalized pelvic drop, torso inclination (degrees).
const contact=[
  [0,0,0],[.10,.04,6],[.20,.14,12],[.25,.23,15],[.30,.35,21],
  [.40,.69,34],[.50,.99,43],[.55,1,60],[.65,.963,76],[.85,.99,86],[1,1,89],
]
function curve(x,column) {
  if (x<=0) return 0
  for(let i=1;i<contact.length;i++) {
    const [t]=contact[i]
    if (x>t) continue
    const a=contact[i-1]
    return MathUtils.lerp(a[column],contact[i][column],(x-a[0])/(t-a[0]))
  }
  return contact.at(-1)[column]
}

// Pick an open strip of floor on the side of the impact. Prefer deflection
// along a wall over putting the head behind it or outside a mezzanine.
function landing(g,base,direction) {
  let best=-Infinity, angle=direction
  for (const d of [0,.42,-.42,.84,-.84,1.38,-1.38,1.9,-1.9,2.6,-2.6,PI]) {
    const a=direction+d
    const offset=vec(sin(a),0,cos(a))
    let score=-.48*Math.abs(d)
    for(const k of [.48,1,1.53,-.38]) {
      const p=base.clone().addScaledVector(offset,k)
      const delta=p.clone().sub(base)
      const from=up(base,.32)
      const ok=g.space.trace(from,delta,.17)>1 && !g.scenery.first(from,delta,.15) &&
        Math.abs(g.space.floor(up(p,.32))-base.y)<.25
      score+=ok ? 1 : -2
    }
    if (score>best) { best=score; angle=a }
    if (!d && score===4) break
  }
  return angle
}

// Choose the side of the pullback once. Clamping a rear view against a
// wall every frame can leave the camera inside the actor's shoulders.
function pullback(g,origin,yaw,side) {
  let best=-1, direction
  const start=up(origin,1.45)
  for (const turn of [.27,-.27,.86,-.86,1.58,-1.58,2.25,-2.25,PI]) {
    const a=yaw+side*turn
    const offset=vec(-sin(a),0,-cos(a)).multiplyScalar(1.9)
    const clear=Math.min(1,g.space.trace(start,offset,.15),g.scenery.first(start,offset,.14)?.t ?? 1)
    if (clear>best) {
      best=clear
      direction=offset.normalize()
    }
    if(clear===1) break
  }
  return direction
}

export class Fall {
  constructor(scene) {
    this.rig=createSentinel('player')
    this.shade=contactShadow(this.rig)
    this.root=this.rig.root
    this.root.add(this.shade.mesh)
    scene.add(this.root)
    this.root.visible=false
    this.pose=this.pose.bind(this)
    this.startRotation=new Quaternion()
  }

  begin(g,camera) {
    const origin=g.pos
    const source=g.impact?.source ?? g.eye
    const hit=g.impact?.point ?? g.eye
    this.startRotation.copy(camera.quaternion)
    this.startEye=camera.position.clone()
    this.base=origin.clone()
    this.base.y=g.space.floor(origin,.2)
    this.height=origin.y-this.base.y
    this.low=1-ease(hit.y-origin.y,.28,1.54)
    this.crouch=g.slide
    const forward=g.yaw+PI
    const away=atan2(origin.x-source.x,origin.z-source.z)
    const heading=landing(g,this.base,away)
    this.sign=cos(heading-forward)>=0 ? 1 : -1
    const targetYaw=heading+(this.sign===1 ? 0 : PI)
    this.delta=atan2(sin(targetYaw-forward),cos(targetYaw-forward))
    this.yaw=forward
    const lateral=(hit.x-origin.x)*cos(forward)-(hit.z-origin.z)*sin(forward)
    this.side=Math.sign(Math.abs(lateral)>.05 ? lateral : sin(away-forward)) || 1
    this.toward=pullback(g,origin,forward,this.side)
    this.axis=vec(sin(heading),0,cos(heading))
    this.root.position.copy(this.base)
    this.root.visible=false
  }

  pose({hip,torso,head,hand,i}) {
    const {t,sign:s,side:k,drop,tip,low,step}=this
    const stagger=pulse(t,.04,.34,.73), land=pulse(t,.91,1.03,1.28)
    const fall=ease(t,.41,1.21)
    if (hip) {
      // Let the hit-side shoulder recoil first. The opposite foot catches
      // weight and the chest turns as the supporting knee gives way.
      const sink=.075*stagger+.072*low*step+this.crouch*.28*(1-step)
      hip.position.set(k*(.053*stagger+.027*fall),
        .914-(.766*drop+sink*(1-drop)),s*(.24*step+.36*drop))
      hip.rotation.set(s*1.34*fall,k*(.08+.25*stagger-.13*fall),k*.09*stagger,'YXZ')
      torso.position.copy(hip.position)
      const pitch=s*(tip+.43*stagger+.17*(1-low)*pulse(t,0,.14,.36)+.05*land)
      torso.rotation.set(pitch,k*(.09-.44*stagger+.09*fall),k*(.19*stagger-.035*fall),'YXZ')
      head.position.set(0,.742,.063-.053*fall).applyQuaternion(torso.quaternion).add(hip.position)
      head.position.y=Math.max(.123,head.position.y)
      head.rotation.set(pitch+.16*stagger-s*.13*land,k*(.15-.28*stagger+.13*fall),k*(.06+.73*fall),'YXZ')
      return
    }
    const side=i ? 1 : -1, reach=side===k
    const brace=pulse(t,reach ? .26 : .12,reach ? .59 : .42,.94)
    const touch=ease(t,reach ? .71 : .63,reach ? 1.01 : .93)
    // A forward fall puts one hand ahead of the face. A backward fall
    // sweeps the wrists out beside the hips, with a late palm rebound.
    const y=this.rig.landmarks.hip.position.y+.31+(reach ? .32 : -.21)*brace
    const z=.32+s*(step*.29+drop*.34)
    hand.position.set(side*(.17+.38*brace),y,z)
    const out=s>0 ? reach ? .42 : .54 : reach ? .67 : .54
    const endZ=s>0 ? reach ? 1.64 : 1.25 : reach ? -.74 : -1.22
    hand.position.lerp(vec(side*out,.085+.085*land,endZ),touch)
    hand.rotation.set(.17+s*1.16*touch,side*(.45-.79*brace),side*(.31+1.02*touch),'YXZ')
  }

  leg(boot,pole,i) {
    const {t,side:k,sign:s,drop}=this
    const side=i ? 1 : -1, lead=side===k
    const slide=ease(t,lead ? .09 : .28,lead ? .38 : .59)
    const lift=pulse(t,lead ? .09 : .28,lead ? .22 : .46,lead ? .38 : .59)
    const settle=ease(t,.54,1.16)
    const flick=pulse(t,.91,1.08,1.29)
    const start=side*.105 + s*slide*(lead ? .39 : -.12)
    const end=s>0 ? -.272 : lead ? .16 : .255
    boot.position.set(side*(.158+.079*slide-.042*settle),
      .104+lift*.15+settle*(s>0 ? .121 : .023)+flick*(lead ? .06 : .135),
      MathUtils.lerp(start,end,settle))
    boot.rotation.set((s>0 ? 1.41 : -1.14)*settle+.56*lift,side*(.18+.28*slide),side*.15*settle,'YXZ')
    pole.set(side*(.26+drop*.36),s>0 ? -.35*settle : settle,1)
  }

  arm(pole,i) {
    const side=i ? 1 : -1
    pole.lerp(vec(side,.02,-.35),ease(this.t,.42,1.06))
  }

  frame(g,camera,seconds) {
    const t=this.t=seconds*.79
    this.step=ease(t,.025,.48)
    this.drop=curve(t-.39,1)
    this.tip=curve(t-.39,2)*PI/180
    this.open=ease(t,.13,.62)
    this.root.rotation.y=this.yaw+this.delta*ease(t,.01,.68)
    this.root.position.y=this.base.y+this.height*(1-ease(t,0,.54))
    this.root.visible=seconds>.145
    this.rig.animate({time:t,armed:false,kind:'fists',pose:this.pose,collapse:this})
    this.shade.update({pos:this.base,death:0},g)
    this.shade.mesh.visible=this.root.position.y-this.base.y<.1
    const pull=ease(seconds,0,.39)
    const rise=ease(seconds,.04,.94)
    const track=this.root.position.clone().addScaledVector(this.axis,.19*this.step+.46*this.drop)
    const target=up(track,1.47-.39*pull-.82*this.drop)
    // Clear the head horizontally before climbing to the overhead view.
    camera.position.copy(this.startEye).lerp(track,pull)
      .addScaledVector(this.toward,1.85*pull-1.31*ease(seconds,.54,2.03))
    camera.position.y=MathUtils.lerp(this.startEye.y,track.y+3.28+.58*ease(seconds,.71,2.1),rise)
    constrain(g,target,camera)
    camera.lookAt(target)
    camera.quaternion.slerp(this.startRotation,1-ease(seconds,0,.235))
    camera.updateMatrixWorld()
  }
}

function constrain(g,target,camera) {
  const offset=camera.position.clone().sub(target)
  const t=g.space.trace(target,offset,.13)
  const obstacle=g.scenery.first(target,offset,.12)
  const fraction=Math.min(1,t,obstacle?.t ?? 1)
  if (fraction<1) camera.position.copy(target).addScaledVector(offset,Math.max(.1,fraction-.016))
}

// The fresh scene is already in memory. Descend into it before the
// simulation starts so the opening group still gets its full warning.
export function resetCamera(g,camera,seconds) {
  const w=1-ease(seconds,0,resetDuration)
  const eye=g.eye
  camera.position.copy(eye).add(vec(.35,2.95,1.05).multiplyScalar(w))
  constrain(g,eye,camera)
  camera.rotation.set(g.pitch-1.34*w,g.yaw+.27*w,-.1*w,'YXZ')
  camera.updateMatrixWorld()
}
