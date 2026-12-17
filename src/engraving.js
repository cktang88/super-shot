// Black plate for the player's clothing and the objects that can be held.
// Values here describe the fraction of the paper to leave exposed. The
// scene compositor supplies the paper colour and a common outer contour.
import {
  Fn, attribute, float, fwidth, mix, normalView, positionGeometry, positionViewDirection,
  sin, smoothstep, uv, vec3,
} from 'three/tsl'

const key = vec3(-.57,.79,.2)
const facing = normalView.dot(positionViewDirection).abs()
const sun = normalView.dot(key)
const reflected = normalView.mul(facing.mul(2)).sub(positionViewDirection)
const stroke = (value, start, end) => smoothstep(start, end, value)
const reverse = (value, start, end) => stroke(value,start,end).oneMinus()

// Vary the width of each cut across the highlight. Below two pixels per
// line, converge to mean coverage to avoid shimmering during catches.
function engrave(phase, coverage) {
  const footprint=fwidth(phase).max(.002)
  const half=footprint.mul(.63)
  const dist=phase.fract().sub(.5).abs().mul(2)
  const cut=reverse(dist,coverage.sub(half),coverage.add(half))
  return mix(cut,coverage,stroke(footprint,.26,.54))
}

// Keep the pen lines in the leather's local coordinates as the hand
// turns. Change density with the projected footprint instead of widening
// the strokes when the wrist passes very close to the camera.
function filaments(phase,width) {
  const size=fwidth(phase)
  const close=mix(engrave(phase.mul(4),width),engrave(phase.mul(2),width),stroke(size,.07,.16))
  const far=mix(engrave(phase,width),engrave(phase.mul(.5),width),stroke(size,.31,.57))
  return mix(close,far,stroke(size,.158,.31))
}

function textile(grade,cloth,boot=false) {
  const p=positionGeometry
  // The main run curves over the volume of each knuckle. Short, oblique
  // return strokes break up the shaded ends of the cuts.
  const bow=p.x.mul(p.x).sub(p.y.mul(p.y).mul(.61)).mul(2370)
  const warp=sin(p.dot(vec3(117,94,68)))
  const phase=p.dot(boot ? vec3(159,-313,302) : vec3(103,-124,437)).add(bow).add(warp.mul(.62))
  // Two incommensurate fold waves, so highlights along a sleeve break into
  // irregular creases instead of a row of evenly spaced beads.
  const ripple=sin(p.dot(vec3(-57,139,151)).add(warp.mul(1.3)))
  const folds=sin(p.dot(vec3(94,53,241)).add(warp.mul(2))).mul(.62).add(ripple.mul(.38)).mul(.024)
  const shine=normalView.dot(vec3(-.49,.72,.49)).add(folds)
  const pool=stroke(shine,.666,1.012)
  const taper=pool.mul(.53).add(.054)
  const cuts=filaments(phase.mul(1.18),taper.mul(.9))
  const cross=engrave(p.dot(vec3(-311,170,212)).add(warp),pool.mul(.34))
  const wash=pool.mul(.407).add(cuts.mul(.211)).add(cross.mul(.058))
  const leather=wash.mul(mix(1,.72,cloth)).mul(stroke(shine,.58,.774))
  // Leave short unprinted flashes at changes of curvature. Interrupt the
  // inner rim on the shadow side, leaving a solid black outside contour.
  const crease=stroke(sun.add(folds.mul(.47)),.967,1.008).mul(mix(.86,.58,cloth))
  const rim=reverse(facing,.085,.202).mul(stroke(sun,-.57,.61))
  const glint=stroke(reflected.y.add(folds),.926,.994).mul(stroke(sun,.04,.47))
  return leather.max(crease).max(rim.mul(.936)).max(glint.mul(.65))
    .mul(grade.mul(.41).add(.65)).add(.018)
}

function plate(grade) {
  const band=reflected.y.sub(reflected.x.mul(.31))
  const line=reverse(band.sub(.28).abs(),.035,.077)
  const rim=reverse(facing,.06,.145).mul(stroke(sun,-.5,.48))
  const polish=stroke(sun,.86,.93).max(line.mul(.78)).max(rim)
  const gloss=stroke(normalView.dot(positionViewDirection.add(key).normalize()),.94,.974)
  const flare=polish.max(gloss)
  const shade=stroke(sun,.18,.72).mul(.26).add(stroke(sun,.71,.82).mul(.085))
  // Long and fine lines on a polished plane, wider cuts across wood inlays.
  const timber=grade.lessThan(-18).and(grade.greaterThan(-27))
  const phase=uv().y.mul(mix(33,19,timber)).add(uv().x.mul(2.5))
  const grain=engrave(phase,shade.mul(1.84).add(.03)).toVar()
  const tone=shade.mul(.68).add(grain.mul(.19))
  const shine=flare.mul(.91).max(tone)
  const body=shine.mul(grade.max(0).min(1.16)).add(grade.mul(.013))
  const edge=stroke(grade,1.9,2.4).mul(.54)
  const bright=tone.mul(.82).add(.56).max(shine)
  const wood=tone.mul(.77).add(grain.mul(.24)).max(flare.mul(.33))
  // A reflected slash moves across the dark circular glass when it turns.
  const pane=uv().y.sub(uv().x.mul(.56)).mul(2.2).add(band.mul(.41))
  const slash=engrave(pane,float(.22)).toVar()
  const glass=slash.mul(.58).max(shine.mul(.86))
  // Separate the bands of the monochrome print even in deep shade. Handles
  // have broad grain, glass carries a dark wash and raised details catch white.
  const inlay=grade.lessThan(-22).select(wood.mul(.62),wood)
  const trim=grade.lessThan(-4).select(bright,bright.add(.25))
  // Gun steel prints as a hatched grey wash that falls to solid ink at
  // the silhouette, so a flank in shade still separates from a black
  // ground shadow. The sheen and highlights print over it.
  const wash=stroke(facing,.04,.34).mul(.46)
  const hatch=engrave(phase.mul(1.7).add(uv().x.mul(9)),wash)
  const steel=shine.max(tone.mul(.72).add(hatch.mul(.44)).add(wash.mul(.1)))
  const blued=grade.greaterThan(-12.5).select(steel,shine)
  const metal=grade.lessThan(-14).select(bright.mul(.73),blued)
  const paint=grade.lessThan(-11).select(metal,trim)
  const finish=grade.lessThan(-18).select(inlay,paint)
  return grade.lessThan(-27).select(glass,grade.lessThan(0).select(finish,body.max(edge)))
}

// Convert the graphic tones back to linear light before compositing.
function expose(value) {
  const v=value.clamp(0,1)
  return vec3(v.mul(v))
}

export const propInk=Fn(([drop])=>{
  const grade=attribute('facet','float')
  const surface=attribute('textile','float')
  const cloth=textile(grade,surface.greaterThan(1.5)).toVar()
  const hard=plate(grade).toVar()
  const tone=surface.greaterThan(.5).select(cloth,hard)
  // A loose prop can land on solid black ink. Reserve a fine paper cut
  // on the upper bevel and a muted wash on upward-facing planes only.
  // The foreground and the actors share the untouched solid ink plate.
  const bevel=reverse(facing,.10,.26).mul(stroke(sun,-.32,.47)).mul(.8)
  const bounce=stroke(normalView.y,.32,.88).mul(.46)
  const edge=float(drop).lessThan(.99).select(bevel.max(bounce),0)
  return expose(tone.mul(drop).max(edge))
})

export const bootInk=Fn(()=>{
  const finish=attribute('finish','vec2')
  const light=textile(finish.x,finish.y.lessThan(.3),true)
  return expose(light.max(stroke(finish.x,1.1,1.46).mul(.75)))
})
