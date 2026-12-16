import { Euler, Quaternion, Vector3 } from 'three/webgpu'
import { createSentinel } from './sentinels.js'
import { Gait } from './gait.js'
import { contactShadow } from './contact.js'
import { exposure, fabricClock } from './drape.js'
import { makeRelic } from './relics.js'
import { boltSprite } from './bolt.js'
import { enemyPose, tips } from './shot.js'
import { gear } from './game.js'
import { bladeContact, kickContact, kickDuration, punchContact, punchDuration, throwTime } from './motion.js'
import { clamp } from './space.js'

const ramp=x=>{const t=clamp(x); return t*t*(3-2*t)}
const beat=(age,peak,end)=>ramp(age/peak)*(1-ramp((age-peak)/(end-peak)))

// The replay runs in recorded substeps. The same clock that winds up a
// strike drives its visible contact, even during a slow camera move.
export class ReplayActor {
  constructor(scene) {
    this.rig=createSentinel('player')
    this.root=this.rig.root
    this.root.visible=false
    this.shade=contactShadow(this.rig)
    this.root.add(this.shade.mesh)
    this.flash=boltSprite(false)
    this.flash.visible=false
    this.rig.socket.add(this.flash)
    scene.add(this.root)
    this.time=this.air=0
    this.cues={}
    this.position=new Vector3()
    this.rotation=new Quaternion()
    this.angles=new Euler()
    this.pose=this.pose.bind(this)
  }

  dispose() {
    this.root.removeFromParent()
    // Costume and contact uniforms belong to this actor. The relic meshes
    // and flash share their materials with the other figures in the scene.
    this.root.children[0].material.dispose()
    this.shade.mesh.material.dispose()
  }

  event(name,data,game) {
    if (name==='disarm' && !data.thrown && !data.punched) name='punch'
    switch(name) {
      case 'catch':
        this.ground=data.ground
        this.cues.throw=-Infinity
        break
      case 'fire':
      case 'swing':
        this.cues.catch=-Infinity
        break
      case 'kick': case 'punch': case 'land': case 'throw': case 'hurt':
        break
      default: return
    }
    this.cues[name]=this.time
    // A release can occur between recorded steps. Let the world prop
    // inherit the exact palm transform, even on a sparse recording.
    if (name==='throw' && game) this.animate(game,0,data)
  }

  age(key) { return this.time-(this.cues[key] ?? -Infinity) }

  update(game,dt) {
    this.time+=dt
    this.animate(game,dt,game.throwing?.item ?? game.item)
  }

  animate(game,dt,{kind,gold}) {
    const {pos,pitch,throwing}=game
    const armed=kind!=='fists'
    const ranged=!!gear[kind].speed
    const blade=armed && !!gear[kind].range
    this.prop=armed && !ranged && !blade
    this.pitch=pitch
    if (armed && (this.item?.name!==kind || this.item.userData.gold!==!!gold)) {
      this.item?.removeFromParent()
      this.item=makeRelic(kind,false,false,gold)
      this.rig.socket.add(this.item)
    }
    if (this.item) this.item.visible=armed

    // Lock heading to the recorded view, including when walking backwards.
    // Foot contacts still follow the actual path and sample stair heights.
    const target=game.dir.multiplyScalar(5).add(pos)
    const body={id:0,type:'player',pos,charge:1,attack:0,death:0}
    this.gait ??= new Gait(body,target)
    // Both boots leave the ground during a leap or dash. Carry their
    // anchors with the root so a planted step cannot drag the hips down
    // to the launch surface or stretch a leg back across the entire dash.
    if (game.air || game.dash || this.air>.5 || this.dash) {
      const dx=pos.x-this.gait.x, dy=pos.y-this.gait.y, dz=pos.z-this.gait.z
      for (const point of [this.gait,...this.gait.contacts]) {
        point.x+=dx
        point.y+=dy
        point.z+=dz
      }
    }
    this.gait.update(body,target,dt,game.space)
    this.root.position.copy(pos)
    this.root.rotation.y=this.gait.yaw

    const kick=this.age('kick'), punch=this.age('punch')
    this.lift=beat(kick,kickContact*.66,kickDuration*.68)
    this.extend=beat(kick-kickContact*.48,kickContact*.52,kickDuration*.39)
    this.jab=beat(punch,punchContact,punchDuration*.74)
    this.flinch=beat(this.age('hurt'),.085,.38)
    this.air+=(game.air-this.air)*(1-Math.exp(-dt*21))
    this.land=beat(this.age('land'),.082,.35)
    this.dash=game.dash ? ramp(game.dash/.07)*ramp((.185-game.dash)/.05) : 0
    this.crouch=game.slide+game.entry*(1-game.slide)/.75
    this.catch=beat(this.age('catch'),.075,.32)
    this.sink=.48*this.crouch+(.155*this.land+(this.ground ? .21*this.catch : 0))*(1-.87*this.crouch)
    this.wind=throwing ? clamp(1-throwing.left/throwTime(kind)) : 0
    this.follow=1-ramp(this.age('throw')/.32)
    this.release=throwing ? ramp((this.wind-.32)/.68) : this.follow
    this.draw=beat(this.wind,.47,1)
    this.open=.79*this.follow

    let charge=ranged ? 1 : .42, attack=0
    if (ranged) {
      const duration=kind==='stream' ? .12 : .265
      attack=clamp(1-this.age('fire')/duration)
      this.flash.visible=this.age('fire')<.072
      if (this.flash.visible) {
        this.flash.position.fromArray(tips[kind])
        this.flash.scale.setScalar(1.12*(1-ramp(this.age('fire')/.072)))
      }
    } else this.flash.visible=false
    if (blade) {
      // The rig's charge and attack curves meet at full extension.
      const age=this.age('swing')
      const peak=kind==='saber' ? bladeContact : .095
      const end=gear[kind].delay
      if (age<peak) charge+=.58*ramp(age/peak)
      else if (age<end) {
        attack=1-(age-peak)/(end-peak)
        charge*=ramp(1-attack)
      }
    }
    const firingPose=ranged ? enemyPose(kind,this.position.set(0,1.5+14*Math.sin(pitch),14*Math.cos(pitch))) : null
    // The shared solver supplies a standing pose. Carry both grips down
    // and forward with the shoulders when the player ducks or lands.
    if (firingPose) {
      firingPose.position.y-=this.sink+.151*this.crouch
      firingPose.position.z+=.165*this.crouch-.26*this.extend
    }
    const legs=this.lift || this.air>.001 || this.dash || this.open
    this.rig.animate({time:this.time,clothTime:fabricClock(game.time,game.real),windStrength:exposure[game.index],
      pos,gait:this.gait,kind,armed,melee:!ranged,charge,attack,aim:pitch,firingPose,
      pose:this.pose,collapse:legs ? this : null})
    this.shade.mesh.visible=!game.air
    if (!game.air) this.shade.update(body,game)
  }

  pose({hip,torso,head,hand,i}) {
    const {position:p,rotation:q,angles,draw,release,extend,jab}=this
    if (hip) {
      hip.position.x+=.105*this.lift
      hip.position.y-=this.sink
      hip.position.z+=.093*extend+.082*jab-.098*this.crouch
      hip.rotation.y+=.23*extend-.19*jab
      torso.position.copy(hip.position)
      torso.rotation.x+=.38*this.crouch+.17*this.land+.18*this.dash+.2*jab-.42*extend-.2*this.flinch
      torso.rotation.y+=.21*extend-.39*jab-.36*draw+.42*release
      torso.rotation.z+=.14*this.flinch-.16*this.lift
      head.position.set(0,.764,.074).applyQuaternion(torso.quaternion).add(torso.position)
      head.rotation.x+=.094*this.land-.089*this.flinch
      this.chest=torso.position
      return
    }
    const move=(weight,x,y,z,rx,ry,rz)=>{
      if (!weight) return
      hand.position.lerp(p.set(x,y,z).add(this.chest),weight)
      hand.quaternion.slerp(q.setFromEuler(angles.set(rx,ry,rz,'YXZ')),weight)
    }
    // Strike with the free hand, carrying the prop clear of the return.
    if (i===1) {
      move(jab,.07,.55+.43*Math.sin(this.pitch),.81,-this.pitch,-.12,1.23)
      move(draw+release*(1-draw),.32,.35,.29,-.5,-.3,-.36)
      return
    }
    move(Number(this.prop),-.289,.323,.379,-.36,-.23,-.14)
    move(this.catch,-.186,this.ground ? .053 : .55,.59,.25,-.13,.28)
    move(jab,-.36,.24,.31,.51,-.32,-.25)
    move(draw,-.405,.803,-.06,-1.1,-.58,-.45)
    move(release,-.052+.176*(1-release),.64+.5*Math.sin(this.pitch)-.49*(1-release),
      .59*Math.cos(this.pitch),-.24-this.pitch+.76*(1-release),.19,-.22)
  }

  leg(boot,pole,i) {
    const side=i*2-1, p=this.position
    const tuck=Math.max(this.air,this.dash)
    if (tuck) {
      boot.position.lerp(p.set(side*.196,i ? .46 : .31,i ? .32 : -.47),tuck)
      boot.rotation.x+=((i ? .19 : .98)-boot.rotation.x)*tuck
    }
    if (i===0 && this.lift) {
      boot.position.lerp(p.set(-.14,.48,.205),this.lift)
      boot.position.lerp(p.set(-.056,1.025+.36*Math.sin(this.pitch),.96),this.extend)
      boot.rotation.x+=.48*this.lift-1.62*this.extend
      pole.lerp(p.set(-.23,1,.26),this.lift)
    }
  }

  arm(pole,i) {
    if (i===0 && this.draw) pole.lerp(this.position.set(-1,-.23,-.61),this.draw)
  }
}
