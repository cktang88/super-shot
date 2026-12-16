import * as T from 'three/webgpu'
import { Gait } from './gait.js'
import { clamp, up, vec } from './space.js'

const windup=.48, air=.64, recover=.69, impact=windup+air, radius=2
const lift=(h,t)=>4*h*t*(1-t)

// Sweep the full silhouette, including overhead beams and intact scenery.
// The chords bound the feet from below. At 14 subdivisions the actual
// crest is less than 6 mm higher, included in the headroom allowance.
function clearArc(g,from,to,h) {
  const a=from.clone(), b=vec()
  for(let i=1;i<=14;i++) {
    const t=i/14
    b.lerpVectors(from,to,t)
    b.y+=lift(h,t)
    const step=b.clone().sub(a)
    for(const y of [.37,.98,1.60]) {
      const origin=up(a,y)
      if(!g.space.clear(origin,up(b,y),.365) || g.scenery.first(origin,step,.365)) return false
    }
    a.copy(b)
  }
  return true
}

function prepare(g,e) {
  const from=e.pos.clone(), to=g.pos.clone()
  to.y=g.space.floor(to,.33)
  const distance=to.distanceTo(from)
  if(distance<2.25 || distance>8 || Math.abs(to.y-from.y)>.12 ||
     Math.abs(to.x)>g.space.bounds[0]-.37 || Math.abs(to.z)>g.space.bounds[1]-.37 ||
     !g.space.walkable(to,to,.365) || Math.abs(g.space.floor(to,.04)-to.y)>.05) return
  // Duck under a low ceiling, otherwise keep a high enough arc to read
  // the silhouette. Do not start the move unless the entire arc fits.
  const height=[1.12,.8,.55].find(h=>clearArc(g,from,to,h))
  if(!height) return
  e.leap={from,to,time:0,windup,air,recover,duration:impact+recover,height,lift:0}
  e.speed=e.strafe=e.aim=e.vy=0
  e.goal=null
  g.emit('leap',{pos:to.clone(),kind:'vault'})
}

export function cancelVault(e) {
  e.leap=null
  e.leapWait=2.4
}

// The attack point stays fixed. If the player still occupies that point,
// plant the boots just short of it so the camera stays outside the coat.
// The chosen trajectory is final at takeoff and never tracks a dodge.
function footfall(g,jump) {
  const {from,to,height}=jump
  if(to.distanceTo(g.pos)>.78) return to
  const end=to.clone().lerp(from,.83/from.distanceTo(to))
  end.y=g.space.floor(end,.365)
  return Math.abs(end.y-to.y)<.1 && g.space.walkable(to,end,.365) &&
    clearArc(g,from,end,height) ? end : to
}

function land(g,e,jump) {
  const {to,from,feet}=jump
  g.emit('slam',{kind:'vault',pos:to.clone()})
  const delta=feet.clone().sub(g.pos)
  delta.y=0
  const range=delta.length()
  const a=up(to,.36), b=up(g.pos,.36)
  if(Math.hypot(to.x-g.pos.x,to.z-g.pos.z)<=radius && Math.abs(to.y-g.pos.y)<.55 && g.space.clear(a,b) && !g.scenery.obstructs(a,b))
    g.hurt(from,b)
  // A late step into the landing stance still warrants a small recoil.
  if(range<.78 && Math.abs(to.y-g.pos.y)<1.84) {
    if(range<.1) delta.subVectors(from,to).setY(0)
    const end=feet.clone().addScaledVector(delta.normalize(),.8-range)
    if(Math.abs(end.x)<g.space.bounds[0]-.365 && Math.abs(end.z)<g.space.bounds[1]-.365 &&
       g.space.walkable(feet,end,.365) && !g.scenery.first(up(feet,.37),end.clone().sub(feet),.365))
      jump.recoil=end
  }
  e.gait=new Gait(e,to.clone().add(to).sub(from))
}

export function stepVault(g,e,dt) {
  if(!e.leap) {
    e.leapWait=Math.max(0,(e.leapWait ?? .38)-dt)
    // Starting a jump clears the movement goal. Finish any committed
    // pickup route first so it cannot resume without a waypoint.
    if(e.leapWait || e.attack || e.charge || e.stun || e.vy || e.seek || e.pickup || e.burst) return false
    e.leapWait=.16
    prepare(g,e)
    if(!e.leap) return false
  }
  const jump=e.leap, before=jump.time
  jump.time+=dt
  const t=clamp((jump.time-windup)/air)
  jump.lift=lift(jump.height,t)
  if(t>0) jump.feet ??= footfall(g,jump)
  e.pos.lerpVectors(jump.from,jump.feet ?? jump.to,t)
  e.pos.y+=jump.lift
  if(jump.time<windup) {
    e.gait.update(e,jump.to,dt,g.space)
  } else if(jump.time>=impact) {
    if(before<impact) land(g,e,jump)
    const age=jump.time-impact
    if(jump.recoil) e.pos.lerp(jump.recoil,1-(1-clamp(age/.23))**2)
    if(age>.22) e.gait.update(e,g.pos,dt,g.space)
  }
  if(jump.time>=jump.duration) {
    cancelVault(e)
    e.wait=.36
    e.path=0
  }
  return true
}

// A stationary vermilion boundary and a contracting brush circle. The
// upright strokes rise into the lower edge of a level first-person view
// even when the player is directly on the mark.
export function vaultMarker(e) {
  const jump=e.leap, root=new T.Group()
  root.position.copy(jump.to)
  root.position.y+=.025
  function brush(teeth) {
    const points=[], colors=[]
    const ink=[.006,.003,.002], fire=[1.6,.016,.004], white=[1.65,1.44,1.18]
    const dot=(angle,r,y=0)=>[r*Math.sin(angle),y,r*Math.cos(angle)]
    function triangle(a,b,c,color) {
      points.push(...a,...b,...c)
      colors.push(...color,...color,...color)
    }
    for(let i=0;i<24;i++) {
      const a=i*Math.PI/12
      const seed=.5+.5*Math.sin(127*i)
      if(teeth) {
        const high=.68+.62*seed
        const apex=dot(a+.095,1.92,high)
        triangle(dot(a,1.98),dot(a+.12,1.98),apex,ink)
        triangle(dot(a+.012,1.98),dot(a+.09,1.98),apex,fire)
        triangle(dot(a-.06,2.04),dot(a-.038,2.04),dot(a+.01,2.01,high*.66),white)
      } else {
        const w=.08+seed*.12
        const end=dot(a+.25,radius)
        triangle(dot(a,radius-w),dot(a,radius+.035),end,ink)
        triangle(dot(a+.013,radius-w*.86,.005),dot(a+.013,radius,.005),dot(a+.25,radius,.005),fire)
        triangle(dot(a-.05,radius-w-.025),dot(a-.05,radius-w-.06),dot(a+.1,radius-w),white)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    const mat=new T.MeshBasicNodeMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,
      depthWrite:false,forceSinglePass:true,fog:false})
    const mesh=new T.Mesh(geo,mat)
    root.add(mesh)
    return mesh
  }
  const edge=brush(false), strokes=brush(true), sweep=edge.clone()
  root.add(sweep)
  return {root,update() {
    const t=clamp(jump.time/impact)
    const burst=clamp((jump.time-impact)/.42)
    const fade=1-burst**2
    edge.material.opacity=strokes.material.opacity=fade
    sweep.rotation.y=-t*2.8
    sweep.scale.setScalar(burst ? 1.5*burst : .91-.77*t)
    edge.scale.setScalar(1+.38*burst)
    strokes.scale.set(edge.scale.x,.9+.24*t+.67*Math.sin(Math.PI*burst),edge.scale.x)
    strokes.rotation.y=.33*t
    root.visible=fade>0 && !e.dead && !!e.leap
  },dispose() {
    for(const mesh of [edge,strokes]) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
  }}
}
