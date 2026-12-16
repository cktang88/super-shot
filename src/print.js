// Process the complete spread in display space, including the separately
// projected hands. The fourth channel carries log distance in both passes.
import { Fn, dot, float, interleavedGradientNoise, max, min, mix,
  screenCoordinate, sin, smoothstep, uv, vec2, vec3, vec4 } from 'three/tsl'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'

export function logDistance(z,near,far) {
  return mix(1/near,1/far,z).log2().mul(-1/12).add(.36).saturate()
}

const ink=vec3(.064,.055,.047)
const stock=vec3(1,.921,.807)
const luma=c=>dot(c,vec3(.25,.63,.12))
const grain=interleavedGradientNoise(screenCoordinate).sub(.5)

export function print(display,high,data,effects=high) {
  const p=uv().mul(2).sub(1)
  const field=smoothstep(.53,2,dot(p,p)).mul(data.optics)
  const coord=uv().sub(p.mul(field).mul(.009))
  const base=high ? fxaa(display.sample(coord)) : display.sample(coord)
  return Fn(()=>{
    const px=screenCoordinate
    const center=display.sample(coord).toVar()
    const c=base.rgb.toVar()
    const value=luma(c).toVar()
    // Find occluding strokes on the nearer side of depth discontinuities.
    // Thin, bright cuts face the key light on the opposite side of the form.
    const nib=data.pixel.mul(float(.94).add(grain.mul(.26)))
    const left=display.sample(coord.sub(vec2(nib.x,0))).toVar()
    const right=display.sample(coord.add(vec2(nib.x,0))).toVar()
    const above=display.sample(coord.sub(vec2(0,nib.y))).toVar()
    const below=display.sample(coord.add(vec2(0,nib.y))).toVar()
    const far=max(max(above.a,left.a),max(right.a,below.a))
    const outer=smoothstep(.005,.024,far.sub(center.a))
    const relief=max(luma(above.rgb),luma(left.rgb)).sub(value)
    const fall=value.sub(min(luma(below.rgb),luma(right.rgb)))
    const pressure=smoothstep(.145,.48,relief).mul(.78)
    const cut=smoothstep(.14,.45,fall).mul(.37)
    const farWash=smoothstep(.695,.88,center.a)
    const edge=max(outer.mul(.94),pressure).mul(farWash.mul(.84).oneMinus()).toVar()

    // Flat pools of black and ivory with a narrower range of wash tones.
    const v=value.add(grain.mul(.021)).toVar()
    const wash=smoothstep(.29,.81,v).mul(.68)
      .add(smoothstep(.4,.455,v).mul(.13))
      .add(smoothstep(.581,.643,v).mul(.15))
      .add(smoothstep(.69,.91,v).mul(.04)).toVar()
    const tone=wash.add(cut.mul(wash.oneMinus())).mul(edge.oneMinus()).toVar()
    const strength=c.r.sub(max(c.g,c.b).mul(1.53))
    const plate=smoothstep(.032,.26,strength).mul(smoothstep(.2,.43,c.r)).toVar()
    const vermilion=mix(ink,vec3(.655,.041,.008),smoothstep(.21,.68,c.r))
      .add(vec3(.302,.119,.046).mul(smoothstep(.69,1,c.r)))
    const red=mix(vermilion,ink,edge.mul(.94))
    // Keep a separate spot plate for the deflector suit. Neutral blue
    // shadows remain on the paper plate, including after lens effects.
    const blue=c.b.sub(max(c.r,c.g).mul(1.33))
    const cobalt=smoothstep(.055,.29,blue).mul(smoothstep(.23,.52,c.b))
    const indigo=mix(ink,vec3(.021,.151,.62),smoothstep(.2,.69,c.b))
      .add(vec3(.074,.282,.35).mul(smoothstep(.68,1,c.b)))
    const spot=mix(indigo,ink,edge.mul(.94))
    const print=mix(mix(mix(ink,stock,tone),red,plate),spot,cobalt).toVar()

    // Only collectible surfaces encode this green signature. Keep
    // yellow paint on hoists and scaffolding on the paper plate.
    const gold=smoothstep(.068,.185,c.g.sub(c.b)).mul(smoothstep(.021,.090,c.g.sub(c.r)))
    const bronze=mix(vec3(.14,.075,.029),vec3(.785,.479,.106),smoothstep(.19,.56,c.g))
    const honey=mix(bronze,vec3(1,.816,.365),smoothstep(.48,.78,c.g))
    const foil=mix(honey,vec3(1,.987,.844),smoothstep(.80,.986,c.g))
    print.assign(mix(print,mix(foil,ink,edge),gold))
    plate.assign(plate.max(cobalt).max(gold))

    // Fine screen tone on the washes, coarser broken fibres in the stock.
    // Screen-locked dots keep their spacing as the camera changes distance.
    const u=dot(px,vec2(1.39,.67)), w=dot(px,vec2(-.67,1.39))
    const middle=wash.mul(wash.oneMinus()).mul(4)
    const screen=smoothstep(.64,1.81,sin(u).add(sin(w)))
    const speckle=interleavedGradientNoise(px.div(2.5).floor()).sub(.5)
    const pulp=grain.mul(.039).add(speckle.mul(.018))
    const stipple=screen.mul(.085).sub(.012).mul(middle.pow2()).mul(plate.oneMinus())
    const texture=pulp.mul(wash.mul(.67).add(.33)).sub(stipple)
    if(effects) {
      // A fraction of a pixel of red/blue misregistration near the edge.
      // Reuse the nib samples. Protect ink, both suit colors and the hand pass.
      const slope=vec2(luma(right.rgb).sub(luma(left.rgb)),luma(below.rgb).sub(luma(above.rgb)))
      const distant=smoothstep(.38,.47,center.a).mul(smoothstep(.84,.94,center.a).oneMinus())
      const weight=field.mul(distant).mul(middle).mul(plate.oneMinus())
      print.addAssign(vec3(.081,.005,-.055).mul(dot(p,slope)).mul(weight))
    }
    return vec4(print.add(texture.mul(data.optics)),1)
  })()
}
