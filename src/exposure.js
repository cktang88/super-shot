// The foreground uses an independent lens. Probe the corresponding places
// in the arena rather than sampling the backdrop behind the player's hands.
import { attribute, mix, normalView, positionView, smoothstep, uniform } from 'three/tsl'
import { clamp, clip, vec } from './space.js'
import { Matrix3 } from 'three/webgpu'
import { gildedInk } from './gilding.js'
import { propInk } from './engraving.js'
import { roofs } from './rain.js'

function visible(game,p,x,y,z) {
  for (const box of game.space.solids) if (clip(p,x,y,z,box)<=1) return false
  for (const box of roofs[game.index] ?? []) if (clip(p,x,y,z,box)<=1) return false
  for (const o of game.scenery.objects) {
    if (o.intact && o.kind!=='glass' && clip(p,x,y,z,o.box)<=1) return false
  }
  return true
}

// Match the projected deck shadows and the apertures used for light shafts.
// A floor above the player cuts out the ceiling bounce as well as the key.
function sample(game,p) {
  const i=game.index
  const above=visible(game,p,0,10,0)
  if (i===5) {
    // Station ceiling strips run parallel to the platforms.
    const x=Math.abs(p.x)
    const offset=Math.min(Math.abs(x-3.35),Math.abs(x-11.85),Math.abs(x-18.44))
    return above ? .38+.25*clamp(1-offset/4) : .19
  }
  if (i===4) {
    // Sun enters Northbank from the west, below the ceiling grid.
    const reach=13.88+p.x
    const west=p.y+reach*.545<9 && visible(game,p,-reach,reach*.545,-reach*.203)
    return .16+(above ? .31 : 0)+(west ? .34 : 0)
  }
  const dx=i===1 ? .31 : i===3 ? .72 : .76
  const dz=i===3 ? .35 : .59
  const h=i===3 ? 9.45-p.y : 10
  if (i===3 && (Math.abs(p.x-h*dx)>8 || Math.abs(p.z-h*dz)>9)) return above ? .46 : .17
  const sun=visible(game,p,-h*dx,h,-h*dz)
  const fill=above ? .24 : .14
  const key=i===3 ? .59 : game.raining ? .49 : .76
  // Under the edge of a canopy a narrow grazing ray can get in from
  // the side. Keep it a reflected accent while the overhead sky is cut off.
  return fill + (sun ? key*(above ? 1 : .27) : 0)
}

// A short penumbra softens narrow rail and pillar edges. A lower tap ties
// the transition to the painted footprint even beside waist-high cover.
export function illumination(game,p) {
  const center=sample(game,p)
  const left=sample(game,vec(p.x-.14,p.y-.09,p.z+.12))
  const right=sample(game,vec(p.x+.14,p.y+.09,p.z-.12))
  const floor=sample(game,vec(p.x,game.pos.y+.12,p.z))
  return center*.4 + left*.2 + right*.2 + floor*.2
}

// The least light a held prop receives, as a share of full sun.
const held=.58

export class ForegroundLight {
  constructor(hands) {
    this.basis=uniform(new Matrix3())
    this.light=uniform(vec(1,1,0))
    this.key=uniform(vec(0,1,0))
    this.surfaces=new Map()
    this.bound=new WeakSet()
    this.bind(hands.root)
  }

  // Glove and prop templates are shared with world drops and the title.
  // Give only the foreground copies a receiver. Emissive effects stay
  // independent, while a nearby flash can briefly lift the reflected light.
  bind(root) {
    if (this.bound.has(root)) return
    this.bound.add(root)
    root.traverse(mesh=>{
      if (!mesh.isMesh || !mesh.material.colorNode) return
      const source=mesh.material
      if (!this.surfaces.has(source)) {
        const mat=source.clone()
        const t=smoothstep(.14,.65,positionView.z.negate())
        const light=mix(this.light.x,this.light.y,t)
        const face=normalView.dot(this.key).saturate()
        // Keep reflected fill in the leather hatching. Suppress the broad
        // white cut on polished surfaces when direct light is blocked.
        const pigment=source.userData.gilded ? gildedInk(propInk(1),this.basis) : source.colorNode
        const white=smoothstep(.06,.55,pigment.r)
        const gain=mix(light.sqrt(),light,white)
        // A held gun or object keeps a working light in shade, so its steel
        // still separates from the dark floor and sleeves around it. The
        // gloves follow the room.
        const hard=attribute('textile','float').lessThan(.5)
        const kept=hard.select(gain.max(held),gain)
        const reflected=kept.mul(face.mul(.12).add(.88))
        mat.colorNode=pigment.mul(mix(reflected,1,this.light.z))
        this.surfaces.set(source,mat)
      }
      mesh.material=this.surfaces.get(source)
    })
  }

  update(game,camera,item,dt,flash) {
    this.bind(item)
    this.basis.value.setFromMatrix4(camera.matrixWorld)
    const p=camera.position.clone()
    const player=illumination(game,p)
    // A virtual sleeve can reach through a close wall. Stop the second
    // sample just before that wall, keeping it on the player's side.
    const reach=vec(.14,-.17,-.55).applyQuaternion(camera.quaternion)
    let t=1
    for (const box of game.space.solids) t=Math.min(t,clip(p,reach.x,reach.y,reach.z,box))
    const palm=illumination(game,p.addScaledVector(reach,Math.max(0,t-.04)))
    // At the edge of an awning the wrist should still read as shaded when
    // the tip just clears the lip. Include the bounce from the visible deck
    // below and just beyond the hand. Stop before crossing a nearby wall.
    let hand=palm*.33+Math.min(palm,player)*.67
    if (game.index<3 && hand>.3 && t===1) {
      const floor=vec(camera.position.x,game.pos.y+.08,camera.position.z)
      const forward=vec(0,0,-.55).applyQuaternion(camera.quaternion)
      const side=vec(.16,0,0).applyQuaternion(camera.quaternion)
      forward.set(p.x+forward.x-floor.x,0,p.z+forward.z-floor.z)
      let span=1
      for (const box of game.space.solids) span=Math.min(span,clip(floor,forward.x,0,forward.z,box))
      floor.addScaledVector(forward,Math.max(0,span-.03))
      const a=sample(game,floor.clone().add(side))
      const b=sample(game,floor.sub(side))
      const bounce=(a+b)*.5
      hand-=Math.max(0,hand-bounce)*.79
    }
    const weight=this.game===game ? 1-Math.exp(-dt*19) : 1
    this.game=game
    const light=this.light.value
    light.x+=(player-light.x)*weight
    light.y+=(hand-light.y)*weight
    light.z=clamp(flash/.045)
    const k=this.key.value
    if (game.index===5) k.set(0,1,0)
    else if (game.index===4) k.set(-1,.545,-.203)
    else k.set(game.index===1 ? -.31 : -.76,1,game.index===3 ? -.35 : -.59)
    k.transformDirection(camera.matrixWorldInverse)
  }
}
