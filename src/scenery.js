import { clip, vec, up } from './space.js'

// The renderer keeps the original array indices so a single impact always
// lands on the matching pane, even when several props break in one step.
export class Scenery {
  constructor(game) {
    this.game = game
    this.objects = (game.map.props || []).map(([x,z,w,d,h,kind,y=0],index)=>({
      box:[x,z,w,d,h,y], index, kind, center:vec(x,y+h*.5,z), intact:true,
    }))
  }

  first(pos, delta, r=0, range=1) {
    let pick
    for (const prop of this.objects) {
      if (!prop.intact) continue
      const t = clip(pos,delta.x,delta.y,delta.z,prop.box,r)
      if (t>range) continue
      range=t
      pick=prop
    }
    if (pick) return { prop:pick, point:pos.clone().addScaledVector(delta,range) }
  }

  obstructs(a,b) {
    return !!this.first(a,b.clone().sub(a))
  }

  break(prop,pos,dir) {
    if (!prop.intact) return
    prop.intact=false
    const game=this.game
    const {kind,index,center}=prop
    game.emit('break',{kind,index,pos,dir})
    if (kind!=='core') return
    for (const e of game.enemies) {
      const target=up(e.pos,1)
      if (target.distanceTo(center)<4.5 && game.space.clear(center,target))
        game.hit(e,target.sub(center).normalize(),2,'Cascade')
    }
    if (game.eye.distanceTo(center)<3.15 && game.space.clear(center,game.eye)) game.hurt(center)
    for (const next of this.objects) {
      if (next.intact && next.center.distanceTo(center)<4.2 && game.space.clear(center,next.center))
        this.break(next,next.center,next.center.clone().sub(center).normalize())
    }
  }

  // A dash punches through panes. Other scenery stays solid until a hit.
  resolve(p,r,h,speed,enemy=false) {
    for (const prop of this.objects) {
      if (!prop.intact) continue
      const [x,z,w,d,height,y]=prop.box
      if (p.y+h<=y || p.y>=y+height-.001) continue
      const px=w/2+r-Math.abs(p.x-x), pz=d/2+r-Math.abs(p.z-z)
      if (px<=0 || pz<=0) continue
      if ((speed && prop.kind==='glass') || (enemy && prop.kind!=='core')) {
        const point=vec(p.x,Math.min(y+height, p.y+1.32),p.z)
        this.break(prop,point,speed || prop.center.clone().sub(p).normalize())
      } else if (px<pz) p.x+=Math.sign(p.x-x || 1)*px
      else p.z+=Math.sign(p.z-z || 1)*pz
    }
  }
}
