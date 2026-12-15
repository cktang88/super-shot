import { Uint8BufferAttribute } from 'three/webgpu'
import {
  Fn, attribute, varying, positionGeometry, cameraPosition, positionWorld,
  negateOnBackSide, vec3, mix, smoothstep, sRGBTransferEOTF,
} from 'three/tsl'

// Display-space inks. Each surface has its own shadow, half tone and light.
// A cool key on the face and warm reflected light on the suit separate
// the silhouette from both the sunlit sky and dim interiors.
const inks = [
  [0x660c26,0xd41528,0xff4230], // jacket
  [0x301c2e,0x986070,0xf59e91],
  [0x332735,0x8c8790,0xe6e1da], // porcelain gray
  [0x080811,0x181726,0x363545], // ink
  [0x675570,0xceced6,0xfff7e5], // linen
  [0x110f21,0x353144,0x5b6174], // satin
  [0x390b23,0x89122c,0xe02b34], // oxblood
  [0x693332,0xeaa752,0xffefb9], // brass
  [0x770923,0xfe2027,0xff6746], // piping
  [0x050b19,0x182735,0x43566a], // midnight
  [0x575664,0xcbd7d8,0xffffeb], // lining
]
export function paintSwatches(geometry, ids, gilded) {
  // One palette lookup per vertex at build time. Use four channels for
  // the byte attributes so WebGPU doesn't have to pad the triples.
  // Store the armor trim mask in the spare alpha channel.
  for (const [k,name] of ['shade','baseInk','lightInk'].entries()) {
    const bytes = new Uint8Array(ids.length*4)
    ids.forEach((id,i)=>{
      const ink = inks[id][k]
      bytes[i*4] = ink>>16
      bytes[i*4+1] = ink>>8
      bytes[i*4+2] = ink
      bytes[i*4+3] = gilded[i] ? 255 : 0
    })
    geometry.setAttribute(name,new Uint8BufferAttribute(bytes,4,true))
  }
}

export function suitColor(worldNormal,motion,impact) {
  return Fn(()=>{
    const n = negateOnBackSide(worldNormal.normalize()).toVar()
    const sight = cameraPosition.sub(positionWorld)
    const eye = sight.normalize()
    const sun = vec3(-.56,.73,.405).normalize()
    const key = n.dot(sun)
    const id = attribute('costume','vec4').w
    const cloth = id.lessThan(.5).or(id.equal(6))
    const silk = id.equal(5).or(id.equal(3))
    const skin = id.equal(2)
    const metal = id.equal(7)
    const p = varying(positionGeometry)
    // Place brushwork in each panel's local space. Broad diagonal strokes
    // survive at medium range. Fine threads die out before aliasing.
    const near = smoothstep(1.05,3.5,sight.length()).oneMinus()
    const middle = smoothstep(3.2,7.5,sight.length()).oneMinus()
    const chalk = p.dot(vec3(84,45,64)).sin().mul(p.dot(vec3(-35,139,23)).sin())
    const thread = p.dot(vec3(1217,1541,-796)).sin().mul(p.dot(vec3(-772,887,617)).sin())
    const stroke = p.dot(vec3(167,286,49)).add(chalk.mul(1.55)).sin()
    const hatch = smoothstep(.51,.93,stroke).mul(middle)
    const panel = p.x.add(p.z.mul(.53)).mul(306).add(p.y.mul(8))
    const stripe = smoothstep(.86,.99,panel.sin()).mul(near)
    const tone = key.add(chalk.mul(.052)).add(hatch.mul(.043))
    const fill = smoothstep(-.64,.51,tone).mul(.52).add(smoothstep(-.33,-.23,tone).mul(.48))
    const light = smoothstep(.15,.89,tone).mul(.72).add(smoothstep(.49,.55,tone).mul(.28))
    const color = mix(mix(attribute('shade','vec4').rgb,attribute('baseInk','vec4').rgb,fill),
      attribute('lightInk','vec4').rgb,light).toVar()
    // Restore the normal suit on the frame that armor breaks. Each actor
    // owns the impact uniform even when two suits share a geometry.
    const trim = attribute('shade','vec4').a
    const amber = mix(mix(vec3(.50,.10,.06),vec3(.97,.37,.07),fill),vec3(1,.67,.16),light)
    const gold = mix(mix(vec3(.36,.15,.06),vec3(.89,.62,.19),fill),vec3(1,.96,.66),light)
    const intact = impact.w.mul(id.lessThan(.5).select(1,trim))
    color.assign(mix(color,mix(amber,gold,trim),intact))
    color.mulAssign(attribute('costume','vec4').z)
    const crosshatch = hatch.mul(smoothstep(-.65,.52,tone).oneMinus())
    color.mulAssign(thread.mul(near).mul(.061).add(1).sub(crosshatch.mul(.17)))
    color.addAssign(vec3(.114,.064,.057).mul(stripe).mul(cloth.select(1,0)))
    const face = n.dot(eye).abs()
    const edge = smoothstep(.07,.39,face).oneMinus()
    const reflected = n.mul(n.dot(eye).mul(2)).sub(eye)
    const glint = n.dot(eye.add(sun).normalize())
    const gleam = smoothstep(.89,.98,glint).mul(.2).add(smoothstep(.982,.994,glint))
    const sheen = metal.select(.77,silk.select(.245,skin.select(.11,.062))).max(trim.mul(impact.w).mul(.8))
    color.addAssign(vec3(1,.89,.75).mul(sheen.mul(gleam)))
    const windowLight = smoothstep(.28,.35,reflected.y).mul(smoothstep(.5,.58,reflected.y).oneMinus())
    color.addAssign(vec3(.16,.2,.23).mul(windowLight).mul(silk.select(.53,.09)))
    const bounce = smoothstep(-.18,.66,n.y)
    color.addAssign(vec3(.33,.28,.32).mul(edge.mul(bounce)))
    color.addAssign(vec3(.32,.072,.04).mul(edge).mul(motion.w))
    color.mulAssign(smoothstep(.008,.13,face).mul(.42).add(.58))
    return sRGBTransferEOTF(mix(color,vec3(1,.76,.58),impact.x))
  })()
}
