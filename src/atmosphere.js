import { DataTexture, LinearFilter, LinearMipMapLinearFilter, RepeatWrapping } from 'three/webgpu'
import { Fn, abs, dot, exp, getViewPosition, length, max, min, mix, smoothstep,
  texture, uv, vec2, vec3, vec4 } from 'three/tsl'

// A seamless density field shared across levels. The channels hold broad
// billows, broken pigment, aggregates of fine grit and directional run-off.
let field
export function pigment() {
  if (field) return field
  const size=256
  const data=new Uint8Array(size*size*4)
  let state=57823
  function noise() {
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return state/4294967296
  }
  function layer(scale,stretch=1) {
    const w=size/scale, h=w/stretch
    const grid=Float32Array.from({length:w*h},noise)
    const fade=t=>t*t*(3-2*t)
    const lerp=(a,b,t)=>a+(b-a)*t
    return (x,y)=>{
      x/=scale
      y/=scale*stretch
      const i=x|0, j=y|0, f=fade(x-i)
      const row=k=>lerp(grid[k*w+i],grid[k*w+(i+1)%w],f)
      return lerp(row(j),row((j+1)%h),fade(y-j))
    }
  }
  const [a,b,c,d,e]=[64,32,16,8,4].map(s=>layer(s))
  const leak=layer(2,16), streak=layer(4,16)
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const i=(x+y*size)*4
    const f=e(x,y), g=d(x,y), dust=noise()
    data[i]=255*(a(x,y)*.51+b(x,y)*.27+c(x,y)*.14+g*.06+f*.02)
    data[i+1]=255*(c(x,y)*.33+g*.3+f*.24+dust*.13)
    data[i+2]=255*(dust*.62+f*.26+g*.12)
    data[i+3]=255*(leak(x,y)*.37+streak(x,y)*.38+g*.25)
  }
  field=new DataTexture(data,size,size)
  field.wrapS=field.wrapT=RepeatWrapping
  field.magFilter=LinearFilter
  field.minFilter=LinearMipMapLinearFilter
  field.generateMipmaps=true
  field.needsUpdate=true
  return field
}

// Work on the lit world before adding the foreground rig. The world-space
// pattern is continuous through corners and survives camera roll. Leave
// airborne reds and the painted eclipse alone.
export function atmosphere(scene,depth,data) {
  const map=texture(pigment())
  return Fn(()=>{
    const eye=getViewPosition(uv(),depth.r,data.inverse)
    const p=data.world.mul(vec4(eye,1)).xyz.toVar()
    const distance=length(eye).toVar()
    const paint=scene.toVar()
    const {x:clock,y:rain,z:indoor}=data.weather
    const stone=map.sample(vec2(p.x.add(p.z.mul(.87)),p.y.add(p.z.mul(.22))).mul(.41)).toVar()
    const grit=map.sample(p.xz.add(p.y.mul(vec2(.53,-.63))).mul(.91)).toVar()
    const red=smoothstep(.012,.13,paint.r.sub(max(paint.g,paint.b).mul(1.72)))
    const elevation=abs(p.y)
    const base=smoothstep(.02,1.1,elevation).oneMinus()
    const up=abs(dot(eye.normalize(),data.up))
    const nearGround=smoothstep(.016,.07,elevation).oneMinus()
    const worn=mix(stone.g,grit.g,nearGround)
    const scale=smoothstep(8,23,distance).oneMinus()
    const mask=scale.mul(red.oneMinus()).mul(smoothstep(.42,1.55,distance))
    const grime=smoothstep(.57,.89,worn).mul(base.mul(.21).add(.078))
    const drip=smoothstep(.68,.85,stone.a).mul(smoothstep(.3,.7,stone.r))
      .mul(nearGround.oneMinus()).mul(.17)
    const gritInk=smoothstep(.83,.93,grit.b).mul(.26)
    const scuff=smoothstep(.74,.94,stone.b).mul(smoothstep(.55,.81,grit.g))
    const stain=grime.add(drip).add(gritInk)
    const finish=paint.mul(stain.mul(mask).oneMinus()).add(scuff.mul(.16).mul(mask))

    // Approximate extinction along the first 34 metres of the ray. Move
    // two intersecting layers through the room at different rates, with
    // a denser band of mist at low elevation and in the rain.
    const drift=vec2(clock.mul(-.016),clock.mul(.004))
    const direction=data.world.mul(vec4(eye.normalize(),0)).xyz
    const middle=data.world.element(3).xyz.add(direction.mul(min(distance,34).mul(.55)))
    const fog=map.sample(middle.xz.mul(.079).add(drift)).r
      .add(map.sample(middle.xy.mul(.121).add(drift.mul(1.71))).r).mul(.5)
    const density=fog.mul(.011).add(.0015).add(indoor.mul(.002)).add(rain.mul(.007))
    const path=distance.sub(2.9).clamp(0,34)
    const opacity=exp(density.mul(path).negate()).oneMinus()
      .mul(up.mul(.65).oneMinus()).mul(red.mul(.91).oneMinus())
      .mul(smoothstep(43,90,distance).oneMinus())
    return mix(finish,vec3(.65,.61,.55),opacity)
  })()
}
