// Two-scale intaglio. The packed tile carries tangent-space normal XY,
// engraved height and roughness. All marks are locked to the prop's UVs.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three/webgpu'
import { Fn, attribute, cameraWorldMatrix, float, fwidth, mix, normalMap, parallaxDirection,
  positionViewDirection, reflect, smoothstep, texture, uv, vec2, vec3 } from 'three/tsl'

let master
export function foilTile() {
  if (master) return master
  const size=256, mask=size-1
  const data=new Uint8Array(size*size*4)
  const heights=new Float32Array(size*size)
  let seed=77
  const dust=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5
  const clamp=x=>Math.max(0,Math.min(1,x))
  const line=(d,w)=>clamp(1-Math.abs(d)/w)
  for(let y=0;y<size;y++) {
    const grain=dust()
    for(let x=0;x<size;x++) {
      // Nested scallops cut across the longitudinal brushing. Alternate
      // rows share the same seam so every mip can repeat without a border.
      const i=y*size+x
      const u=(x%128-64)/64, v=(y%64)/64
      const curve=v+.48*Math.sqrt(1.06-u*u)
      const cut=line(curve-Math.round(curve),.052)
      const echo=line(curve-Math.round(curve-.12)-.12,.03)
      const brush=grain*.026+dust()*.023
      heights[i]=clamp(.73+brush-.49*cut-.24*echo)
      data[i*4+3]=Math.round(255*clamp(.26+.094*grain+.062*dust()+.43*cut+.23*echo))
    }
  }
  const at=(x,y)=>heights[(y&mask)*size+(x&mask)]
  for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
    const i=(y*size+x)*4
    const dx=at(x-1,y)-at(x+1,y), dy=at(x,y-1)-at(x,y+1)
    const scale=127/Math.hypot(dx,dy,.64)
    data[i]=Math.round(128+dx*scale)
    data[i+1]=Math.round(128+dy*scale)
    data[i+2]=Math.round(255*at(x,y))
  }
  const map=new DataTexture(data,size,size)
  map.name='Arcade • scalloped gold'
  map.wrapS=map.wrapT=RepeatWrapping
  map.magFilter=LinearFilter
  map.minFilter=LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.anisotropy=4
  map.needsUpdate=true
  return master=map
}

// The independent foreground lens has no rotation of its own. Supply
// the world camera basis there so the highlights travel during a turn.
export function gildedInk(ink,basis=cameraWorldMatrix) {
  return Fn(()=>{
    const grade=attribute('facet','float')
    const ao=attribute('cavity','float').clamp(0,1)
    // The facet tag interpolates with perspective. Exact equality can
    // alternate between metal grades inside a single sloping triangle.
    // Steel (-12) and alloy (-13) share the plain, non-trim finish.
    const trim=grade.lessThan(-3.5).and(grade.add(12.5).abs().greaterThan(1)).or(grade.greaterThan(2))
    const coord=uv().mul(vec2(.94,.98))
    const detail=float(1).sub(smoothstep(.022,.079,fwidth(coord).length()))
    const map=foilTile()
    const h=texture(map,coord).b
    const shift=parallaxDirection.xy.mul(h.sub(.70).mul(.008).mul(detail))
    const tile=texture(map,coord.add(shift)).toVar()
    const depth=float(.71).sub(tile.b).max(0).mul(detail)
    const bevel=tile.rg.mul(2).sub(1)
    const z=bevel.dot(bevel).oneMinus().max(.001).sqrt()
    const n=normalMap(vec3(tile.rg,z.mul(.5).add(.5)),vec2(trim.select(.075,.245).mul(detail))).toVar()
    const eye=positionViewDirection
    const ray=reflect(eye.negate(),n).transformDirection(basis).toVar()
    const facing=n.dot(eye).abs().saturate()
    const rough=mix(float(.36),tile.a,detail).mul(trim.select(.52,1)).toVar()

    // A stylized light rig reflected in the metal. A warm floor, a dark
    // horizon and two long window strips give the curved edges definition.
    const tilt=ray.y.add(ray.x.mul(.29)).sub(ray.z.mul(.16))
    const blur=rough.mul(.145).add(.012)
    const strip=(d,w)=>smoothstep(float(w).sub(blur),blur.add(w),d.abs()).oneMinus()
    const sky=smoothstep(-.1,.54,tilt)
    const floor=smoothstep(.22,1,tilt.negate())
    const key=strip(tilt.sub(.56),.117)
    const rim=strip(tilt.add(.265),.035)
    const pane=strip(ray.x.add(ray.z.mul(.49)).sub(.22),.055)
    const glare=key.max(rim.mul(.83)).max(pane.mul(.74)).mul(rough.mul(.62).oneMinus())
    const fresnel=facing.oneMinus().pow(4)
    const base=sky.mul(.36).add(floor.mul(.235)).add(.178)
    const shine=base.add(glare.mul(.79)).add(fresnel.mul(.48))
      .add(trim.select(.225,0)).mul(depth.mul(.96).oneMinus().max(.17))
    const tone=shine.mul(ao.mul(.66).add(.34)).clamp(.035,1)
    // The print pass reads a green plate, independent of the red and
    // cobalt suit inks. Genuine black outlines and glass stay monochrome.
    const gilt=vec3(.24,1,.005).mul(tone.pow2())
    const panel=grade.lessThan(-3.5).and(grade.greaterThan(-18))
      .or(grade.greaterThan(.66).and(grade.lessThan(1.2))).or(grade.greaterThan(2))
      .and(attribute('textile','float').lessThan(.5))
    const dark=grade.lessThan(.21).and(grade.greaterThanEqual(0))
    const enamel=dark.select(vec3(.002),ink.mul(ao.mul(.52).add(.48)))
    return panel.select(gilt,enamel)
  })()
}
