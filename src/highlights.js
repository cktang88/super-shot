// The diffuse plate contains the painted key and occlusion. A dielectric
// GGX lobe above it responds to the real view vector, local slope, and
// measured roughness. Allow radiance above paper white into the HDR pass.
import { cameraPosition, dot, float, max, min, mix, normalWorldGeometry,
  normalize, positionWorld, smoothstep, uv, vec2, vec3, vec4 } from 'three/tsl'

export function varnish(scan, floor) {
  const key=normalize(vec3(-.47,.76,-.57))
  const v=normalize(cameraPosition.sub(positionWorld))
  const n=normalize(normalWorldGeometry.add(key.mul(scan.b.mul(.36))))
  const h=normalize(v.add(key))
  const nh=dot(n,h).saturate(), nv=dot(n,v).saturate(), nl=dot(n,key).saturate()
  const rough=scan.g.mul(.57).add(floor ? .33 : .46).clamp(.22,.76)
  const a2=rough.pow2().pow2()
  const distribution=a2.div(nh.pow2().mul(a2.sub(1)).add(1).pow2().mul(Math.PI))
  const fresnel=dot(v,h).saturate().oneMinus().pow(5).mul(.96).add(.04)
  const smith=x=>x.pow2().mul(a2.oneMinus()).add(a2).sqrt()
  const visibility=float(.5).div(nl.mul(smith(nv)).add(nv.mul(smith(nl))).max(.001))
  return min(2.8,distribution.mul(visibility).mul(fresnel).mul(nl).mul(3.2))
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
