import { Mesh, MeshBasicNodeMaterial, PlaneGeometry, Vector2 } from 'three/webgpu'
import { Fn, dot, max, mix, positionGeometry, smoothstep, uniform } from 'three/tsl'

// Project the pose onto the deck. One transparent quad combines the shapes,
// so knees and elbows can cross without stacking several layers of ink.
const deck = new PlaneGeometry(4.8,4.8)

export function contactShadow(rig) {
  const {hip, head, knees, shoulders, hands} = rig.landmarks
  const points = [hip,head,...rig.feet,...knees,...shoulders,...hands]
  const projected = points.map(() => uniform(new Vector2()))
  const strength = uniform(1)
  const mat = new MeshBasicNodeMaterial({color:0x0e0c0b,transparent:true,depthWrite:false})
  mat.opacityNode = Fn(()=>{
    const p = positionGeometry.xy
    const [pelvis,skull,...limbs] = projected
    const torso = mix(pelvis,skull,.69)
    const segment = (a,b,radius,soft) => {
      const ab=b.sub(a), ap=p.sub(a)
      const t=dot(ap,ab).div(dot(ab,ab).max(.00001)).clamp(0,1)
      return smoothstep(radius-soft*.19,radius+soft*.19,ap.sub(ab.mul(t)).length()).oneMinus()
    }
    const body = segment(pelvis,torso,.184,.129).toVar()
    body.assign(max(body,segment(torso,skull,.112,.112)))
    for (let i=0;i<2;i++) {
      const foot=limbs[i], knee=limbs[2+i], shoulder=limbs[4+i], hand=limbs[6+i]
      body.assign(max(body,segment(foot,knee,.073,.047)))
      body.assign(max(body,segment(knee,pelvis,.098,.077)))
      body.assign(max(body,segment(shoulder,hand,.077,.109)))
    }
    const ambient=smoothstep(0,.61,p.length()).oneMinus()
    return body.mul(.965).add(ambient.mul(.22)).min(1).mul(strength)
  })()
  const mesh = new Mesh(deck,mat)
  mesh.rotation.x = -Math.PI/2
  mesh.position.y = .014
  const end = rig.root.position.clone()
  return {
    mesh,
    update(e,game) {
      const yaw=rig.root.rotation.y, c=Math.cos(yaw), s=Math.sin(yaw)
      const dx=game.index<3 ? .76 : .33, dz=game.index<3 ? .59 : .31
      const x=c*dx-s*dz, z=s*dx+c*dz
      // Fade beyond the lip of a mezzanine instead of painting in midair.
      end.copy(e.pos)
      end.x+=dx*1.7
      end.z+=dz*1.7
      const sameDeck=Math.abs(game.space.floor(end)-e.pos.y)<.14
      strength.value=(1-e.death)*(sameDeck ? 1 : .15)
      for(let i=0;i<points.length;i++) {
        const q=points[i].position
        projected[i].value.set(q.x+x*q.y,-q.z-z*q.y)
      }
    },
  }
}
