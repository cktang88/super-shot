import {
  Fn, If, Loop, dot, float, interleavedGradientNoise, max, min, mix,
  screenCoordinate, smoothstep, uv, vec2, vec3, vec4,
} from 'three/tsl'

// The eclipse is a black disc on the sky plate. The key is separate,
// coming from above the opposite roofline even when its origin is offscreen.
export function daylight(color,depth,data,target,high) {
  const rays=Fn(()=>{
    const key=vec3(-.52,.78,-1)
    const view=vec3(...[0,1,2].map(i=>dot(data.world.element(i).xyz,key))).toVar()
    const facing=smoothstep(.05,.59,view.z.negate())
    const enabled=data.optics.mul(data.weather.z.oneMinus()).mul(facing)
    const light=float(0).toVar()

    // This branch is uniform for the whole frame. Explicit LOD keeps
    // depth and colour samples aligned through the quarter-scale pass.
    If(enabled.greaterThan(.001),()=>{
      const source=view.xy.div(view.z.negate().max(.05)).div(data.frustum).mul(vec2(.5,-.5))
      const from=uv().sub(.5)
      const ray=source.sub(from).toVar()
      const edge=vec2(.5).sub(from.mul(ray.sign())).div(ray.abs().max(.0001))
      const reach=min(.96,min(edge.x,edge.y)).toVar()
      const jitter=interleavedGradientNoise(screenCoordinate)
      const steps=high ? 21 : 13
      const sum=float(0).toVar()
      Loop(steps,({i})=>{
        const t=float(i).add(jitter).div(steps)
        const at=uv().add(ray.mul(reach.mul(t))).toVar()
        const gap=smoothstep(.99996,.999995,depth.sample(at).level(0).r)
        // Exclude the disc, dry brush marks and shaded distant towers.
        const paper=smoothstep(.28,.71,color.sample(at).level(0).g)
        sum.addAssign(gap.mul(paper).mul(t.add(.48)))
      })
      const visibility=sum.div(steps).mul(reach).toVar()
      const distance=ray.mul(data.frustum).length()
      const scatter=smoothstep(.21,1.58,distance).oneMinus().mul(.14)
      // The internal ghost travels opposite the light across the image.
      const ghost=from.add(source.mul(.36)).mul(data.frustum)
      const streak=ghost.mul(vec2(4,78)).length().add(1).pow(-2).mul(.089)
      const dry=mix(1,.56,data.weather.y)
      light.assign(visibility.mul(scatter.add(streak)).mul(enabled).mul(dry))
    })
    return vec4(vec3(1,.94,.82).mul(light),1)
  })()
  const shafts=target(rays,.25,'Daylight')
  // Protect sky, solid ink and vermilion at native resolution. The hand
  // pass composites later and therefore never sees the scattering field.
  const mid=smoothstep(.024,.16,color.g).mul(smoothstep(.42,.81,color.g).oneMinus())
  const neutral=smoothstep(.024,.17,color.r.sub(max(color.g,color.b).mul(1.57))).oneMinus()
  const solid=smoothstep(.99994,.999985,depth.r).oneMinus()
  return shafts.rgb.mul(mid).mul(neutral).mul(solid)
}
