// Reconstruct the surface gradient of the height field in world units.
// Screen derivatives follow the UV projection around corners without a
// per-vertex tangent basis. Limit the slope of nearly edge-on faces.
import { Fn, dot, float, max, min, mix, normalWorldGeometry, normalize,
  positionWorld, cameraPosition, smoothstep, uv, vec2, vec3, vec4 } from 'three/tsl'

export function varnish(scan, gradient, metres, rough, metal, floor, indoor) {
  return Fn(()=>{
    const v=normalize(cameraPosition.sub(positionWorld)).toVar()
    const normal=normalWorldGeometry.mul(dot(normalWorldGeometry,v).sign()).toVar()
    const dx=positionWorld.dFdx(), dy=positionWorld.dFdy()
    const a=dy.cross(normal), b=normal.cross(dx)
    const det=dot(dx,a)
    // Derive only the smooth UV basis in screen space. Differencing a
    // sampled height directly changes the normal each time a pixel crosses
    // a derivative quad. Mipmapped slopes remain attached to the surface.
    const slope=floor ? vec3(gradient.x,0,gradient.y) :
      a.mul(dot(gradient,metres.dFdx())).add(b.mul(dot(gradient,metres.dFdy())))
        .mul(det.sign()).div(det.abs().max(.0000001)).clamp(-.32,.32)
    const n=normalize(normal.sub(slope)).toVar()
    const key=normalize(vec3(-.47,.76,-.57))
    const h=normalize(v.add(key))
    const nh=dot(n,h).saturate(), nv=dot(n,v).saturate(), nl=dot(n,key).saturate()
    // Smith visibility, GGX distribution and Schlick Fresnel. Preserve the
    // artist's broad ink shadows while returning HDR energy to the glare pass.
    const footprint=max(dx.length(),dy.length())
    const filtered=rough.max(smoothstep(.008,.16,footprint).mul(.24).add(.19))
    const a2=filtered.pow2().pow2()
    const distribution=a2.div(nh.pow2().mul(a2.sub(1)).add(1).pow2().mul(Math.PI))
    const f0=mix(.04,.61,metal)
    const fresnel=mix(f0,1,dot(v,h).saturate().oneMinus().pow(5))
    const smith=x=>x.pow2().mul(a2.oneMinus()).add(a2).sqrt()
    const visibility=float(.5).div(nl.mul(smith(nv)).add(nv.mul(smith(nl))).max(.001))
    const specular=min(3.6,distribution.mul(visibility).mul(fresnel).mul(nl).mul(mix(3.2,1.26,metal)))
    const relief=dot(n.sub(normal),key).mul(.83)
    const sheen=nv.oneMinus().pow2().mul(scan.g.mul(floor ? -.315 : -.42).add(.045))
    const diffuse=scan.r.mul(floor ? .4125 : .71).add(1)
    const value=diffuse.add(relief).add(sheen).add(scan.b.mul(floor ? .23 : .41))
    // A broad skyline or ceiling strip is visible in polished edges even
    // when the reflected part of the room lies outside the screen.
    const ray=n.mul(nv.mul(2)).sub(v)
    const band=ray.y.sub(indoor ? .78 : .26).abs()
    const strip=smoothstep(.018,rough.mul(.43).add(.065),band).oneMinus()
    const fill=strip.mul(.23).add(smoothstep(-.4,.55,ray.y).mul(.064)).mul(rough.oneMinus())
    return vec2(value.mul(metal.mul(-.22).add(1)),specular.add(fill.mul(metal)))
  })()
}

// Extract over-white light *before* display conversion. The narrow tap
// spacing near the centre holds small filament highlights. A second,
// longer, tilted streak echoes the diagonal strokes in the sky.
export function glare(source,pixel,target,high) {
  const hot=at=>{
    const c=source.sample(at).rgb
    const peak=max(c.r,max(c.g,c.b))
    return min(c,5).mul(smoothstep(1.03,1.84,peak))
  }
  const offset=pixel.mul(.7)
  const a=offset.mul(vec2(-1,1))
  const bright=target(hot(uv().add(offset)).add(hot(uv().sub(offset)))
    .add(hot(uv().add(a))).add(hot(uv().sub(a))).mul(.25),.5,'Overexposure')
  function blur(input,dir,streak,name) {
    const take=t=>input.sample(uv().add(dir.mul(t))).rgb
    let energy=take(0).mul(.24)
    for(const sign of [-1,1]) {
      energy=energy.add(take(sign*1.46).mul(.23)).add(take(sign*3.35).mul(.12))
        .add(take(sign*5.41).mul(.03))
      if (streak) energy=energy.add(take(sign*9.65).mul(.063)).add(take(sign*15.1).mul(.036))
    }
    return target(vec4(energy,1),.25,name)
  }
  const pitch=vec2(pixel.x.div(pixel.y),1).mul(.0048)
  const down=blur(bright,pitch.mul(vec2(.1,1)),false,'Halation')
  const across=blur(down,pitch.mul(vec2(1,-.1)),high,'Veil')
  return mix(across.rgb,down.rgb,.16).mul(.21)
}
