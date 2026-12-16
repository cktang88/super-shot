import { Uint8BufferAttribute } from 'three/webgpu'
import {
  Fn, If, attribute, varying, positionGeometry, cameraPosition, positionWorld,
  negateOnBackSide, vec3, mix, smoothstep, sRGBTransferEOTF,
} from 'three/tsl'

// Display values for the black, midtone and sunlit areas of each surface.
// The final print pass supplies the paper tint. Only the suit carries a spot color.
const inks = [
  [0x0b0807,0x9b0e05,0xfc2810], // vermilion
  [0x111111,0x242424,0x505050],
  [0x1b1712,0xafa8a0,0xd7d1cb], // skin
  [0x080808,0x141414,0x303030], // black
  [0x6a6a6a,0xe4e4e4,0xffffff], // linen
  [0x0b0b0b,0x212121,0x434343], // satin
  [0x0e0909,0x710d06,0xbe1307], // lining
  [0x242424,0xa8a8a8,0xffffff], // metal
  [0x6b1307,0xe9200b,0xff4520], // piping
  [0x101010,0x393939,0x626262], // player's jacket
  [0x484848,0xb8b8b8,0xffffff], // piping on player
  [0x080808,0x0b0b0b,0x111111], // pen strokes
  [0x0b0b0b,0x191919,0x343434], // reserved for crease marks
  [0x9c0d07,0xe81b09,0xff3820], // scarlet trim
  [0x8c8986,0xeaeaea,0xffffff], // bone
  [0x083588,0x0956dc,0x1a73ff], // cobalt trim
]
export function paintSwatches(geometry, ids, markings) {
  // Pack lapel, armband and crease masks alongside the swatches. Four channels
  // per attribute also avoid vertex padding on WebGPU.
  for (const [k,name] of ['shade','baseInk','lightInk'].entries()) {
    const bytes = new Uint8Array(ids.length*4)
    ids.forEach((id,i)=>{
      const ink = inks[id][k]
      bytes[i*4] = ink>>16
      bytes[i*4+1] = ink>>8
      bytes[i*4+2] = ink
      bytes[i*4+3] = markings[i]===k+1 ? 255 : 0
    })
    geometry.setAttribute(name,new Uint8BufferAttribute(bytes,4,true))
  }
}

export function suitColor(worldNormal,impact,reach,guardState) {
  return Fn(()=>{
    const n = negateOnBackSide(worldNormal.normalize()).toVar()
    const sight = cameraPosition.sub(positionWorld)
    const eye = sight.normalize()
    const sun = vec3(-.56,.73,.405).normalize()
    // A high, camera-side bounce reveals the features in backlit doorways.
    // Keep the same two ink thresholds on the face and suit during a cut.
    const bounce = n.dot(eye.add(vec3(.28,.67,0)).normalize()).sub(.52)
    const key = mix(n.dot(sun),n.dot(sun).max(bounce),guardState.w)
    const costume = attribute('costume','vec4')
    // Ink and joint IDs are discrete per triangle. Perspective interpolation can
    // drift a fraction off the integer on long cloth strips.
    const id = costume.w.round()
    const joint = costume.x.round()
    const cloth = id.lessThan(.5).or(id.equal(6)).or(id.equal(8))
    const satin = id.equal(5).or(id.equal(3))
    const metal = id.equal(7)
    const glove = joint.equal(5).or(joint.equal(11))
    const p = varying(positionGeometry)
    const close = smoothstep(1.6,4.6,sight.length()).oneMinus()
    // The fine scratches stay on the garment as the actor turns. Only the
    // boundary of a painted shadow gets the second layer of nib marks.
    const rake = p.dot(vec3(51,113,-38)).sin().mul(p.dot(vec3(-73,87,13)).sin())
    const grain = p.dot(vec3(227,633,-122)).add(rake.mul(1.32)).sin()
    // The advancing leg comes through the jacket's cast shadow. The
    // retreating knee picks up the pool of black that sits below the belt.
    const leg = joint.equal(6).or(joint.equal(7))
      .or(joint.equal(12)).or(joint.equal(13))
    const shadeLeg = smoothstep(-.03,.21,reach).oneMinus().mul(.52)
    const underArm = smoothstep(.12,.34,p.y).oneMinus()
      .mul(smoothstep(.026,.29,p.y)).mul(.36)
    const shadow = leg.select(shadeLeg,joint.equal(1).select(underArm,0))
    const tone = key.add(rake.mul(.048)).sub(shadow.mul(cloth.select(1,0))).toVar()
    const terminator = cloth.select(-.105,id.equal(2).select(-.33,-.29))
    const fill = smoothstep(terminator,terminator.add(.072),tone)
    const light = smoothstep(.095,.19,tone)
    const shade = attribute('shade','vec4')
    const base = attribute('baseInk','vec4')
    const lit = attribute('lightInk','vec4')
    const color = mix(mix(shade.rgb,base.rgb,fill),lit.rgb,light).toVar()
    const facing = n.dot(eye).abs()
    const reflected = n.mul(n.dot(eye).mul(2)).sub(eye)
    If(impact.w.greaterThan(.5),()=>{
      // The print pass crushes greys below .29. Break up the dark silhouette
      // with broad graphite planes, then sweep a silver strip across the
      // crests of the folds. The reflection follows the camera and garment.
      const graphite=mix(vec3(.076),vec3(.31),fill)
      const sky=reflected.dot(vec3(-.36,.89,.28)).add(rake.mul(.032))
      const broad=smoothstep(.16,.38,sky)
      const strip=smoothstep(.43,.5,sky).mul(smoothstep(.585,.665,sky).oneMinus())
      const spill=smoothstep(.34,.62,facing).oneMinus()
      const panels=mix(graphite,vec3(.46),light)
      const steel=panels.max(broad.mul(.54)).max(spill.mul(.56))
      // Keep long flat panels ink-black under the waist. A broad
      // reflection across the entire vent would look like white linen.
      const vent=joint.equal(1).select(smoothstep(.21,.33,p.y).oneMinus(),0)
      const polish=mix(steel,vec3(.728),strip).mul(vent.mul(.205).oneMinus())
      color.assign(mix(color,polish,cloth.select(1,0)))
      // Brushed facings are narrower and darker than the exposed linen.
      const lapel=mix(vec3(.235),vec3(.486),fill).add(strip.mul(.147))
      color.assign(mix(color,lapel,shade.a))
      color.assign(mix(color,mix(vec3(.58,.036,.01),vec3(1,.105,.035),fill),base.a))
      color.assign(mix(color,vec3(.68),lit.a))
    })
    // Blue suits keep the same garment shadows, hatching and rim light.
    // Ivory chevrons wrap both upper sleeves and fade to navy during
    // recovery. The lapels stay pale for recognition between blocks.
    const cobalt=mix(vec3(.019,.065,.23),vec3(.026,.238,.735),fill)
    const blue=mix(cobalt,vec3(.098,.433,1),light)
    const lining=id.equal(6).select(.75,1)
    const sleeve=joint.equal(3).or(joint.equal(9))
    const cut=p.y.add(p.z.abs().mul(.51))
    const stripe=smoothstep(.018,.026,cut.add(.094).abs())
      .min(smoothstep(.018,.026,cut.add(.162).abs())).oneMinus()
    const ivory=mix(vec3(.68),vec3(1),fill)
    const bands=sleeve.select(stripe,base.a)
    const facingColor=mix(blue.mul(lining),ivory.mul(.94),shade.a)
    const trim=mix(vec3(.03,.074,.196),ivory,guardState.y)
    const jacket=mix(facingColor,trim,bands)
    // The King keeps his dark coat. Only the raised sleeves carry the
    // cobalt guard and the recovery chevrons over his armor.
    const arms=sleeve.or(joint.equal(4)).or(joint.equal(10))
    const defend=guardState.x.mul(arms.select(1,impact.w.oneMinus()))
    color.assign(mix(color,jacket,cloth.or(shade.a.greaterThan(.5)).select(defend,0)))
    color.mulAssign(costume.z)
    const hatch = smoothstep(.37,.74,grain).mul(close)
    const penumbra = smoothstep(.01,.31,tone.sub(terminator).abs()).oneMinus()
    color.mulAssign(hatch.mul(penumbra).mul(.81).oneMinus())
    // Retain a high paper value in shadow. The moving tie, collar
    // points and pen strokes remain independent layers over the panel.
    const linen=joint.equal(1).and(id.equal(4))
    const skin=joint.equal(2).and(id.equal(2))
    const paper=mix(vec3(.8),vec3(1),fill)
    color.assign(mix(color,paper,linen.select(impact.w,0)))
    color.assign(mix(color,mix(vec3(.54),vec3(1),fill),skin.select(impact.w.mul(.72),0)))
    const glint = n.dot(eye.add(sun).normalize())
    const gleam = smoothstep(.963,.977,glint.add(rake.mul(.012)))
    const sheen = metal.or(glove).select(1,satin.select(.62,.018))
    color.addAssign(vec3(1).mul(sheen.mul(gleam)))
    const window = smoothstep(.23,.25,reflected.y).mul(smoothstep(.33,.38,reflected.y).oneMinus())
    color.addAssign(vec3(.51).mul(window).mul(satin.select(1,0)))
    // A strip of paper just inside the inked silhouette suggests bounced
    // light along the shoulder, top of the head and crests of the sleeves.
    const rim = joint.equal(2).and(satin).select(.45,.31)
    const edge = smoothstep(rim.sub(.07),rim,facing).oneMinus()
    const backlight = cloth.select(impact.w.mul(.78),0)
    const highlight = smoothstep(.1,.23,key).max(backlight)
    color.assign(mix(color,vec3(.98),edge.mul(highlight).mul(.93)))
    color.mulAssign(smoothstep(.085,.155,facing).mul(.94).add(.06))
    return sRGBTransferEOTF(mix(color,vec3(1,.96,.9),impact.x))
  })()
}
