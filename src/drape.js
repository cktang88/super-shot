import { Vector4 } from 'three/webgpu'

const {sin,cos,exp,max}=Math
const sections=[[36,593,-62,23],[93,606,-82,15],[142,620,-95,9],
  [190,647,-113,6],[242,639,-138,12],[286,639,-161,19],
  [326,653,-172,29],[373,682,-193,34],[415,703,-213,27],
  [456,718,-230,14],[507,725,-241,0]]

export function tiePattern(kind) {
  const scale=kind==='runner' ? .86 : kind==='warden' ? .88 : 1
  return sections.map(([x,y,z,w])=>[x*scale,y,z,w])
}

// Wind moves more slowly during a time stop, with enough drift to read
// against a still body. Each location shelters its cast to a different degree.
export const exposure=[1,.77,.89,.32,.27,.54,.43,.24,.38,.22]
export const fabricClock=(time,real)=>.56*time+.44*real

// Store offsets per cross-section, shared by both edges. The knot stays
// fixed. Rotating each span before accumulating it preserves the length
// of the silk even while a gust travels all the way to the free end.
export class Drape {
  constructor(kind) {
    this.path=tiePattern(kind)
    this.tail=this.path.map(()=>new Vector4(0,0,0,0))
    this.air=new Vector4(0,0,0,0)
    this.drive=new Vector4(0,0,0,0)
    this.heft=kind==='warden' ? .72 : kind==='runner' ? 1.15 : kind==='player' ? .25 : 1
  }
  update(clock,id,wind,yaw,pos,move,strafe,turn,stun) {
    const dt=max(0,clock-(this.last??clock))
    const reset=this.last===undefined || clock<this.last || this.id!==id || dt>.45
    this.last=clock
    this.id=id
    // Nearby outfits receive the same broad gust with a spatial delay.
    // Shoulder turns and stops trail through the heavier lining.
    const phase=clock*4.1-(pos?.x??0)*.52-(pos?.z??0)*.17
    const gust=.77+.21*sin(phase*.58)+.14*sin(phase*.91+.7)
    const force=gust*wind*this.heft
    const lateral=cos(yaw+.27)*force
    const draft=sin(yaw+.27)*force
    const pull=.96*strafe+.74*turn-.65*stun
    const ease=reset ? 1 : 1-exp(-dt*6.1/this.heft)
    const d=this.drive
    d.x+=(move-d.x)*ease
    d.y+=(pull-d.y)*ease
    d.z+=(lateral-d.z)*ease
    d.w+=(draft-d.w)*ease
    this.air.set(phase+id*.83,force,d.y-pull,move-d.x)
    let x=0,y=0,z=0
    const wave=phase*1.84+id*.95
    for(let i=1;i<this.path.length;i++) {
      const a=this.path[i-1], b=this.path[i]
      const u=i/(this.path.length-1)
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
      const ripple=wave-6.3*u
      // The narrow tip can whip back as the body of the tie is still
      // billowing. Confine most of the twist to the exposed outer half.
      const swing=(.22+.78*u)*(.46*force*sin(ripple)+.23*wind*sin(phase*1.23-3*u)
        +.26*d.x+.19*stun-.27*(1-wind))
      const roll=(.24+.76*u)*(.39*force*cos(.88*ripple)+.3*d.y+.22*(pull-d.y))
      const arc=dx*cos(swing)-dy*sin(swing)
      x+=arc*cos(roll)-dz*sin(roll)-dx
      y+=dx*sin(swing)+dy*cos(swing)-dy
      z+=dz*cos(roll)+arc*sin(roll)-dz
      this.tail[i].set(x*.001,y*.001,z*.001,(.34*sin(ripple)+.2*cos(wave*1.47-u*9))*u*force)
    }
  }
}
