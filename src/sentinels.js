import { homburg, flatCap, scarf, stormCollar, ivory, vermilion } from './boss-clothes.js'
import { Knockdown } from './knockdown.js'
import { Drape } from './drape.js'
import { graspTime, standTime } from './rearm.js'
import { creases } from './creases.js'
import { portrait } from './portrait.js'
import { suiting, seamDepth } from './suiting.js'
import { paintSwatches, suitColor } from './fabric.js'
import * as THREE from 'three/webgpu'
import {
  Fn, attribute, uniformArray, uniform, uint, vec3, vec4, mix, smoothstep,
  positionGeometry, normalGeometry, modelWorldMatrix, modelViewMatrix, varying,
  negateOnBackSide,
} from 'three/tsl'

// Each rigid part is authored around its pivot in mm. One shared geometry per
// silhouette, one set of joint transforms (and one draw call) per actor.
const { sin, cos, PI, max, min, sqrt } = Math
const V = THREE.Vector3
const HIP = 0, CHEST = 1, FACE = 2
const ARM = 3, WRIST = 4, HAND = 5, THIGH = 6, SHIN = 7, BOOT = 8
const SIDE = 6, CAP = 15, COUNT = 17
const cache = new Map()
// Each joint is cut from angular cross-sections in millimetres. Successive
// rings turn slightly, giving each plane its own direction instead of forming
// long vertical strips. The silhouette and material are shared across poses.
function sculpt(kind,armored,boss,twin) {
  const heavy = kind === 'warden', fast = kind === 'runner'
  const neighbours = new Map()
  const pos = [], joint = [], flow = [], chips = [], tint = [], codes = [], markings = []
  let pivot = HIP, finger = 0, underHat=false
  const darkArm=twin ? 0 : SIDE
  function tri(a,b,c,value=1,lapel=false) {
    if (a===b || b===c || a===c) return
    const seed = (pos.length * .468232739) % 1
    const mid = [0,1,2].map(i => (a[i]+b[i]+c[i])/3000)
    // A sharp lapel seam and scarlet bands give the black suit a second cue
    // beyond its hue. Use whole strips so the trim deforms with the arm.
    const upper = pivot===ARM || pivot===ARM+SIDE
    const cuff = pivot===WRIST || pivot===WRIST+SIDE
    const trim = (upper && boss!=='tank' && mid[1] < -.105 && mid[1] > -.207 && value<1.5) ||
      (cuff && mid[1] < -.274 && value === (heavy ? 5 : 6))
    let code=value<1.5 ? 0 : value===12 ? 11 : Math.round(value)
    if (boss==='ghost' && code===0) code=ivory
    if (code===0) {
      const sleeve=upper || cuff || pivot>=CAP
      if (boss==='duet' && (sleeve ? pivot===ARM || pivot===WRIST || pivot===CAP : mid[0]<0)) code=ivory
      if (boss==='breaker' && sleeve) code=3
      if (boss==='drummer' && sleeve) code=ivory
      if (boss==='vault' && (pivot===HIP || pivot===THIGH || pivot===THIGH+SIDE || pivot===SHIN || pivot===SHIN+SIDE)) code=3
    }
    // Opposite black sleeves, from shoulder cap to wrist.
    if (boss==='twins' && code===0 &&
        (pivot===ARM+darkArm || pivot===WRIST+darkArm || pivot===CAP+1-twin)) code=3
    if (kind==='player') code=({0:9,6:3,8:10}[code] ?? code)
    for (const point of [a,b,c]) {
      markings.push(lapel ? 1 : trim ? 2 : value===12 ? 3 : 0)
      const [x,y,z,t=0] = point
      if (!neighbours.has(point)) neighbours.set(point,[])
      neighbours.get(point).push(joint.length)
      chips.push(...mid,seed)
      joint.push(pivot)
      // Tuck the tall quiff inside the felt crown. Leave the brow and
      // temples below the brim at their original widths.
      const hair=underHat ? 1-.32*min(1,max(0,(y-38)/34)) : 1
      const crown=underHat && boss==='breaker' ? y-.47*max(0,y-54) : y
      pos.push(x*hair/1000,crown/1000,z*hair/1000)
      flow.push(finger ? -finger : t)
      codes.push(code)
      // Broad contact shadows at the armholes and inside the cuffs keep
      // the two overlapping red sleeves legible from across the floor.
      let shade=1
      if (value<1.5) {
        if (pivot===CHEST && y>216 && y<578) {
          const seam=max(0,min(1,(Math.abs(x)-width*.59)/(width*.29)))
          shade-=.36*seam*min(1,(y-216)/90,(578-y)/77)
        }
        if (pivot===ARM || pivot===ARM+SIDE) shade=.94-.18*max(0,1-Math.abs(y+266)/49)
        if (pivot===WRIST || pivot===WRIST+SIDE) shade=.97-.21*max(0,1-Math.abs(y+33)/54)
      }
      tint.push((value<1.5 ? value : 1)*(.985+.029*seed)*shade)
    }
  }
  const span = (u,v) => (u[0]-v[0])**2+(u[1]-v[1])**2+(u[2]-v[2])**2
  function ribbon(a,b,value,wrap=true,lapel=false) {
    const end = wrap ? a.length : a.length-1
    for (let j=0;j<end;j++) {
      const k = (j+1)%a.length
      if (span(a[j],b[k]) < span(a[k],b[j])) {
        tri(a[j],a[k],b[k],value,lapel)
        tri(a[j],b[k],b[j],value,lapel)
      } else {
        tri(a[j],a[k],b[j],value,lapel)
        tri(a[k],b[k],b[j],value,lapel)
      }
    }
  }
  // Rows give height, half-width, half-depth and optional translations;
  // the final parameter sets the local twist in fractions of a facet.
  function cut(rows, count=9, value=1, roughness=1) {
    let prev
    rows.forEach(([y,rx,rz,z=0,x=0,turn], i)=>{
      const band = []
      for (let j=0; j<count; j++) {
        const a = (j + (turn ?? (i % 2 ? .4 : 0))) * PI*2/count
        const k = Math.sin(1.1*j + i*8 + pivot*1.77)
        const flare = 1 + .04*roughness*k
        const tilt = (i===0 || i===rows.length-1 ? .024 : .16) * rx * roughness
        band.push([x + rx*flare*sin(a), y+tilt*cos(a*2+i+1), z+rz*flare*cos(a)])
      }
      if (prev) ribbon(prev,band,value)
      if (!prev || i===rows.length-1) {
        const cap = prev ? band : band.slice().reverse()
        for(let j=0;j<count;j++) tri(cap[j],cap[(j+1)%count],[x,y,z],value)
      }
      prev = band
    })
  }
  const width = heavy ? 233 : fast ? 178 : 198
  const neck = heavy ? 74 : fast ? 58 : 62
  const bulk = heavy ? 1.21 : fast ? .94 : 1
  const waist = heavy ? 194 : fast ? 153 : 166

  // Sections in mm around a 1.80 m figure. Widths follow adult proportions
  // with extra ease at the shoulders, seat, cuffs and trouser hems.
  cut([[-85,90,74],[-64,136,99],[-29,waist+11,114],[44,waist+9,117],
    [81,waist,109],[112,waist-6,103]],16,.87)
  pivot = CHEST
  const contours = heavy
    ? [[-54,209,144],[-22,201,141],[97,193,140],[200,190,142],[312,204,144]]
    : fast
      ? [[17,149,102],[50,156,117],[78,154,112],[101,169,122],[163,164,118],[249,150,111],[310,155,112]]
      : [[14,waist+5,113],[115,waist,116],[209,waist-6,114],[278,waist,112,-3],[324,166,119]]
  cut([...contours,[381,width-9,128*bulk,4],[433,width,136*bulk,6],
    [486,width+7,133*bulk,4],[529,width+12,119*bulk,-3],[559,width-1,103,-7],
    [581,width-28,90,-12],[595,width-53,83,-16],[610,neck+32,76,-15],
    [626,neck+5,70,-3]],20,1,.32)
  cut([[575,neck+29,78,-9],[611,neck+12,74,4],[641,neck-2,68,16],
    [681,neck-7,62,27],[712,neck-4,61,39],[747,neck+1,62,47]],18,2,.16)
  suiting({kind,cut,tri,ribbon,waist,width,bulk,neck,armored,boss,twin})
  if(boss==='tank') stormCollar({ribbon})
  if(boss==='ghost' || boss==='vault') scarf({ribbon},boss==='vault' ? ivory : vermilion)

  pivot = FACE
  underHat=boss==='king' || boss==='breaker'
  portrait({kind,cut,ribbon,tri})
  underHat=false
  if(boss==='king') homburg({tri,ribbon})
  if(boss==='breaker') flatCap({tri,ribbon})

  for(const s of [-1,1]) {
    const j=s===-1?0:SIDE
    const sleeve = rows=>{
      // Give the fabric enough slack to bunch around the elbow. Keep
      // the narrow white cuff fitted to the gloved wrist.
      const sections=rows.map(([y,x,z,u=0,v=0])=>{
        const fullness=pivot===WRIST+j ? .04+.31*min(1,max(0,(y+292)/128)) : .175
        const scale=bulk*(1+fullness)
        return [y,x*scale,z*scale,u,v]
      })
      cut(sections,14,1,.47)
      if(pivot===ARM+j) creases(sections,'sleeve',s,ribbon)
      if(pivot===WRIST+j) creases(sections,'cuff',s,ribbon)
    }
    pivot = ARM+j
    sleeve([[-354,28,35],[-338,45,49],[-312,52,54],[-289,57,54,3],[-267,53,53,4],
      [-244,55,58,4],[-194,63,67,7],[-149,65,70,7],[-112,65,70,5],
      [-68,68,71,4],[-38,71,76,1],[-4,75,80],[23,72,74],[46,60,62,0,-4*s],[63,40,46,0,-11*s],[73,22,26,0,-22*s]])
    if(boss==='tank' || boss==='twins') {
      const tank=boss==='tank'
      // The stripes lie on the outside of the sleeves with a rolled lip.
      for(const y of tank ? [-224,-180,-136] : [-172,-132]) {
        const r=(y===-224 ? 76 : 84)*bulk
        cut([[y-10,r-3,r,4],[y-8,r+1,r+4,4],[y+9,r+1,r+4,4],[y+11,r-3,r,4]],
          18,tank ? vermilion : ivory,.05)
      }
    }
    if (boss==='breaker') {
      // Wide, pleated shoulder yoke with a double red piping.
      for (const y of [-124,-101]) cut([[y,85,90,5],[y+12,86,91,5]],18,vermilion,.04)
      cut([[-89,86,93,4],[-78,91,97,4],[-6,99,106],[35,89,84],[66,56,58],[76,28,34]],18,ivory,.08)
    }
    pivot = CAP+(s===-1?0:1)
    // The inner seam holds the top of the jacket against the clavicle
    // while the continuous sleeve turns around it.
    sleeve([[-44,27,32,-2,-23*s],[-7,47,57,-3,-19*s],[26,49,61,-4,-19*s],
      [49,43,55,-6,-24*s],[65,32,47,-7,-32*s],[71,22,32,-8,-42*s]])
    pivot = WRIST+j
    sleeve([[-318,34,33],[-299,36,37],[-295,40,40],[-264,41,43],[-234,40,42],
      [-188,46,50],[-121,55,57],[-77,61,62],[-42,60,59],[-30,55,53],[-17,57,55],[21,48,49],[39,32,35]])
    if(boss==='drummer' || boss==='duet') {
      const trim=boss==='drummer' ? vermilion : 11
      cut([[-282,48,52],[-267,53,56],[-217,61,66],[-210,60,65]],16,trim,.05)
      cut([[-232,61,66],[-223,62,67]],16,boss==='drummer' ? 11 : s<0 ? vermilion : ivory,.05)
    }
    if(boss==='counter') {
      // Extra long folded shirt cuffs, dark satin edging and woven stripe.
      cut([[-276,47,49],[-270,51,53],[-208,55,56],[-177,54,55]],16,ivory,.04)
      cut([[-262,53,55],[-255,54,56]],16,11,.04)
      cut([[-188,56,58],[-178,56,58]],16,11,.04)
    }
    // Overlapping cuff and ivory shirt stay visible during elbow flexion.
    cut([[-321,34,34],[-308,39,39],[-293,41,41]],16,fast?3:4,.1)
    cut([[-299,42,42],[-294,43,43],[-274,44,45]],16,heavy?5:6,.1)
    for (const y of [-287,-272,-257]) {
      cut([[y-4,4,5,0,42*s],[y,6,6,0,42*s],[y+4,4,4,0,42*s]],8,7,.01)
    }
    pivot = HAND+j
    cut([[-45,27,29],[-34,40,41],[8,47,46],[35,46,45],[47,31,39]],12,3,.27)
    for(let i=0;i<4;i++) {
      finger = (i+1)+(s===1 ? 4 : 0)
      const y=i*21-43, r=37+i*1.8, d=i===0?36:40
      cut([[y,r-7,10,d],[y+4,r,15,d],[y+10,r+2,18,d],[y+17,r,17,d],[y+22,r-6,12,d]],10,5,.24)
    }
    finger = 0
    cut([[-16,11,15,20,-39*s],[5,18,23,25,-38*s],[28,19,23,26,-35*s],
      [40,15,26,15,-29*s],[47,9,19,4,-25*s]],10,3,.26)
    const leg = rows=>{
      const sections=rows.map(([y,x,z,a=0,b=0])=>{
        const thigh=pivot===THIGH+j
        const fullness=thigh ? .02+.26*min(1,max(0,(-y-39)/278)) : .29
        const scale=(1+fullness)*(heavy?1.11:1)
        return [y,x*scale,z*scale,a,b*s]
      })
      cut(sections,15,.973,.44)
      creases(sections,pivot===THIGH+j?'thigh':'calf',s,ribbon)
    }
    pivot = THIGH+j
    leg([[-501,31,37],[-476,51,63,4],[-451,60,71,6],[-423,61,67,4],[-397,65,69],
      [-362,64,73,5],[-301,72,81,6],[-232,80,91,8],[-156,91,101,7],
      [-101,97,106,2,-5],[-48,102,109,-6,-12],[17,97,104,-10,-13],[65,79,84,-8,-10]])
    pivot = SHIN+j
    leg([[-415,53,59],[-398,57,65],[-374,52,60],[-344,49,57,-5],[-259,51,62,-9],
      [-199,57,68,-13],[-145,64,72,-14],[-106,64,72,-12],[-61,58,63,-7],[-39,61,69,1],
      [-14,57,66,5],[22,50,56,4],[43,39,45,2]])
    cut([[-411,71,80],[-400,77,87],[-386,75,83]],16,6,.18)
    if(boss==='vault') {
      cut([[-402,84,95],[-388,86,96],[-332,80,88,-5]],18,vermilion,.07)
      cut([[-372,87,97],[-359,86,96]],18,ivory,.04)
    }
    pivot = BOOT+j
    cut([[-99,58,144,64],[-94,62,147,65],[-82,62,147,65],[-78,59,144,64],
      [-62,60,142,64],[-47,58,133,56],[-37,56,110,37],[-16,53,85,20],
      [10,48,69,9],[37,45,57],[63,38,47]],18,3,.12)
    cut([[-99,59,145,64],[-93,64,150,65],[-82,63,149,65]],18,5,.06)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos,3))
  // Keep the rigid joint, hem weight, tint and ink ID in one stream.
  // Including the three palette attributes this uses seven vertex buffers.
  const costume=new Float32Array(joint.length*4)
  for(let i=0;i<joint.length;i++) {
    costume[i*4]=joint[i]
    costume[i*4+1]=flow[i]
    costume[i*4+2]=tint[i]
    costume[i*4+3]=codes[i]
  }
  geometry.setAttribute('costume',new THREE.BufferAttribute(costume,4))
  geometry.setAttribute('chip', new THREE.Float32BufferAttribute(chips,4))
  paintSwatches(geometry,codes,markings)
  geometry.computeVertexNormals()
  // A partially polished facet still has its own plane. Average the normals
  // across neighbouring cuts but stop at a sharp lip or a fold in the cloth.
  const normals = geometry.attributes.normal
  const orig = normals.clone()
  const n = new V(), other = new V(), sum = new V()
  for (const incident of neighbours.values()) {
    for (const i of incident) {
      n.fromBufferAttribute(orig,i)
      sum.set(0,0,0)
      for (const k of incident) {
        other.fromBufferAttribute(orig,k)
        if (n.dot(other) > .48) sum.add(other)
      }
      n.lerp(sum.normalize(),joint[i]===FACE ? .79 : .88).normalize()
      // Blend out the rounded cut at the top of a shin and bottom of a
      // thigh. A band of shadow there would read as a horizontal gap.
      if (codes[i]===0 || codes[i]===9) {
        const j=joint[i], y=pos[3*i+1]
        const thigh=j===THIGH || j===THIGH+SIDE
        const shin=j===SHIN || j===SHIN+SIDE
        if ((thigh && y<-.42) || (shin && y>-.055)) {
          n.y*=.28
          n.normalize()
        }
      }
      normals.setXYZ(i,n.x,n.y,n.z)
    }
  }
  geometry.boundingSphere = new THREE.Sphere(new V(0,1,0),2)
  return geometry
}

// Paint is specified in display space for art direction. The key tracks the
// arena sun, with stepped shadows and a thin warm reflection on grazing edges.
function tailoring(joints, drape, impact, guardState) {
  const material = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })
  const bones = uniformArray(joints.map(j => j.matrix), 'mat4')
  const air=uniform(drape.air), drive=uniform(drape.drive)
  const tail=uniformArray(drape.tail,'vec4')
  const bone = bones.element(uint(attribute('costume','vec4').x))
  const weight=attribute('costume','vec4').y
  const t=weight.greaterThan(1).select(0,weight.max(0))
  // Travel from belt to lower edge. Opposite panels catch the gust at
  // different times. Use the same wave for the rotating highlight.
  const x=positionGeometry.x, z=positionGeometry.z
  const wave=air.x.mul(1.61).sub(t.mul(4.8)).add(x.mul(5.6)).add(z.mul(6))
  const crease=wave.mul(1.76).add(x.mul(11)).sin()
  const billow=wave.sin().mul(.74).add(crease.mul(.26))
  const twist=vec3(wave.cos(),billow,crease).mul(t.mul(air.y).mul(.38))
  const localNormal = bone.mul(vec4(normalGeometry.add(twist).normalize(), 0))
  const worldNormal = varying(modelWorldMatrix.mul(localNormal).xyz)
  const viewNormal = varying(modelViewMatrix.mul(localNormal).xyz)
  material.normalNode = negateOnBackSide(viewNormal.normalize())
  material.positionNode = Fn(() => {
    // The same vertex channel weights coat hems and the curled fingers.
    // On release the knuckles stay fixed while the tips peel away in a fan.
    const digit = weight.negate().max(0)
    const palm = digit.greaterThan(4).select(1,-1)
    const index = digit.sub(1).mod(4)
    const curl = digit.greaterThan(0).select(impact.z,0)
    const reach = curl.mul(positionGeometry.x.mul(palm).mul(-12).add(.52).clamp(0,1))
    const fingers = vec3(palm.mul(.044),index.sub(1.5).mul(.011),index.mul(.003).add(.054)).mul(reach)
    const pulse=air.y.mul(billow)
    const lag=drive.y.mul(-.092).add(air.z.mul(.032))
    const hem=vec3(
      drive.z.mul(.049).add(lag).add(pulse.mul(.041)).add(x.mul(drive.x).mul(.11)),
      pulse.mul(.084).add(wave.cos().mul(air.y).mul(.024)).add(drive.x.mul(.039)),
      drive.w.mul(.058).sub(drive.x.mul(.087)).sub(air.w.mul(.053))
        .add(wave.cos().mul(air.y).mul(.067)).sub(x.mul(lag).mul(1.6)),
    ).mul(t)
    const silk=tail.element(uint(weight.sub(2).clamp(0,10)))
    const loose=silk.xyz.add(vec3(0,silk.w.mul(-.014),silk.w.mul(.032)))
    const drop=weight.sub(20).clamp(0,1)
    const sway=air.x.mul(2.1).sub(drop.mul(4)).sin().mul(air.y)
    const blade=vec3(sway.mul(.041).add(drive.z.mul(.032)).add(lag.mul(.58)),
      sway.mul(.014),sway.add(1.5).mul(.023).add(drive.x.mul(.016))).mul(drop.pow2())
    const part=vec3(x.sign(),0,-seamDepth).mul(weight.sub(13).mul(guardState.z))
    const flap=weight.greaterThanEqual(20).select(blade,
      weight.greaterThanEqual(13).select(part,weight.greaterThanEqual(2).select(loose,hem)))
    // Every triangle retains a center and seed. During the final fraction
    // of a fall the shapes fly apart, then contract into the debris burst.
    const chip = attribute('chip', 'vec4')
    const split = smoothstep(chip.w.mul(.34).add(.22), .995, impact.y)
    const p = mix(positionGeometry.add(flap).add(fingers), chip.xyz, split.mul(split))
    const local = bone.mul(vec4(p, 1)).xyz
    const drift = localNormal.xyz.mul(chip.w.mul(.29)).add(vec3(0, .12, -.16))
    return local.add(drift.mul(split))
  })()

  const reach = varying(bone.mul(vec4(positionGeometry,1)).z)
  material.colorNode = suitColor(worldNormal,impact,reach,guardState)
  return material
}

// Two-segment inverse kinematics. The projected bend pole sets the elbow/knee
// plane, and reach is clamped to prevent effectors from detaching at full stride.
const dir = new V(), xAxis = new V(), yAxis = new V(), zAxis = new V()
const frame = new THREE.Matrix4()
function pointDown(bone, to) {
  yAxis.subVectors(bone.position, to).normalize()
  zAxis.crossVectors(xAxis, yAxis)
  bone.quaternion.setFromRotationMatrix(frame.makeBasis(xAxis, yAxis, zAxis))
}
function solve(upper, lower, tip, bend, leg, cuff=0) {
  const a = leg ? .451 : .313, b = leg ? .447 : .349-cuff
  dir.subVectors(tip.position, upper.position)
  const dist = dir.length()
  dir.normalize()
  const length = THREE.MathUtils.clamp(dist, .085, a + b - .002)
  const along = (length * length + a * a - b * b) / (2 * length)
  bend.addScaledVector(dir, -dir.dot(bend)).normalize()
  xAxis.crossVectors(dir, bend)
  if (leg) xAxis.negate()
  lower.position.copy(upper.position).addScaledVector(dir, along)
    .addScaledVector(bend, sqrt(max(.00001, a * a - along * along)))
  tip.position.copy(upper.position).addScaledVector(dir, length)
  pointDown(upper, lower.position)
  pointDown(lower, tip.position)
  // During a block, solve to the cuff and extend the hand along the
  // forearm. The wrist stays a full segment length from the elbow.
  if(cuff) tip.position.addScaledVector(dir.subVectors(tip.position,lower.position).normalize(),cuff)
}

const pole = new V(), offset = new V()
const ease = x => x * x * (3 - 2 * x)
const ramp = x => ease(min(1,max(0,x)))
export function createSentinel(kind = 'ranger',poseOnly=false) {
  const fast = kind === 'runner', heavy = kind === 'warden'
  const root = new THREE.Group()
  const joints = Array.from({ length: COUNT }, () => new THREE.Object3D())
  const [hip, torso, head] = joints
  const socket = new THREE.Group(), secondSocket = new THREE.Group()
  socket.rotation.y = secondSocket.rotation.y = PI
  joints[HAND].add(socket)
  joints[HAND+SIDE].add(secondSocket)
  // The simulation samples these same joints without a material or a
  // separate copy of the sculpt, cloth state or GPU uniform arrays.
  const pair = index => [joints[index],joints[index+SIDE]]
  const shins=pair(SHIN)
  const landmarks = {hip,torso,head,knees:shins,thighs:pair(THIGH),shins,boots:pair(BOOT),
    shoulders:pair(ARM),elbows:pair(WRIST),hands:pair(HAND),opening:0}
  root.name = kind
  const feet = [new THREE.Object3D(),new THREE.Object3D()]
  let mesh, drape, impact, guardState, dressedAs, partner=0
  const costume=(armored,boss,twin)=>{
    const key=kind+(armored ? '-black' : '')+(boss ? '-'+boss+(boss==='twins' ? twin : '') : '')
    if(!cache.has(key)) cache.set(key,sculpt(kind,armored,boss,twin))
    return cache.get(key)
  }
  if(!poseOnly) {
    drape = new Drape(kind)
    impact = uniform(new THREE.Vector4())
    guardState = uniform(new THREE.Vector4())
    mesh = new THREE.Mesh(costume(false),tailoring(joints,drape,impact,guardState))
    root.add(mesh)
  }
  root.add(joints[HAND],...feet,joints[HAND+SIDE])

  const grip = new THREE.Quaternion(), rollPose = new THREE.Euler()
  const carryOffset = new V()
  const carried = {position:new V(), quaternion:new THREE.Quaternion()}
  const localYaw = new THREE.Quaternion(), upAxis = new V(0,1,0)

  // Disarming changes the animation set immediately. Capture the previous
  // body and end effectors, then blend those targets before solving the limbs.
  // A fatal hit also has its own clock during slow motion and hit-stop.
  let down
  let prepared=0, reaction, wasDead=false, previousStun=0, previousGuard=0, previousFocus=0, previousStrafe=0
  const controls = [HIP,CHEST,FACE,HAND,HAND+SIDE,BOOT,BOOT+SIDE]
  function animate({
    id = 0, time = 0, clothTime=time, windStrength=1, phase = 0, speed = 0, charge = 0, attack = 0,
    stun = 0, armed = true, armored = false, aim = 0, death = 0, strafe = 0, melee = fast || heavy, pose, collapse,
    kind: item = 'pulse', gait, reel, pickup, pos, dead = death>0, firingPose,
    leap, recovery = 0, offhand = false,
    boss, twin = 0, approaching = false, deflector = false, guard = 0, guardPrep = 0, guardPoint, guardBrace, knockdown, entryPose,
  } = {}) {
    if(dead && down && knockdown) {
      // Break the ink silhouette apart exactly where it was struck.
      // Keep the last joint matrices, including a partially raised hand.
      if(poseOnly) return
      impact.value.x=.31+.52*death
      impact.value.y=death
      return
    }
    if(knockdown) {
      if(down?.state!==knockdown) down=new Knockdown(knockdown,hip,torso,head,
        [joints[BOOT],joints[BOOT+SIDE]],[joints[HAND],joints[HAND+SIDE]],
        [joints[WRIST],joints[WRIST+SIDE]])
      down.sample(pos,gait?.yaw ?? root.rotation.y)
      pose=down.pose
      collapse=down
    } else down=null
    if (gait) {
      speed=gait.speed
      phase=gait.phase
      strafe=gait.strafe
    }
    const cycle=gait?.cycle
    const stride = gait?.forward ?? sqrt(max(0,1-strafe*strafe))
    const turn = gait?.turn ?? 0, look = gait?.look ?? 0
    // A parry interrupts a charge instantly in the simulation. Preserve
    // its last visual pose so the wrists never jump back to idle first.
    const blocking=deflector && !dead && !stun && !guardPoint && guard>previousGuard
    previousGuard=guard
    if (blocking || (dead && !wasDead) || stun>previousStun) {
      reaction={focus:previousFocus,strafe:previousStrafe,blocking}
      for(const key of controls) {
        const j=joints[key]
        reaction[key]={ p:j.position.clone(), q:j.quaternion.clone() }
      }
    }
    previousStun=stun
    wasDead=dead
    const progress=1-stun
    const elapsed=1-guard
    const blend=dead ? ramp(death/.66) : reaction?.blocking ? ramp(elapsed/.075)
      : ramp(progress/(reel ? .095 : .235))
    if(blend===1) reaction=undefined
    function react(index) {
      if(!reaction) return
      const j=joints[index]
      j.position.lerp(reaction[index].p,1-blend)
      j.quaternion.slerp(reaction[index].q,1-blend)
    }
    // The guard clock is normalized to one on impact and zero at ready.
    // Twist into the raised sleeve, sweep out and settle well before
    // the cuff markings return. Stagger and falls override the gesture.
    const block = !deflector || dead || stun || pickup ? 0 : guardPoint ? guardPrep : guard>0 ? 1-ramp((elapsed-.112)/.159) : guardPrep
    // Cross the chest at impact. Finish the arc as the spent trail
    // leaves the hand, including when a close hit skips anticipation.
    if (!guard) prepared=ramp((guardPrep-.4)/.6)
    const sweep=guard>0 ? (1-prepared)*ramp((elapsed-.063)/.091)+
      prepared*(.36+.64*ramp(elapsed/.105)) : .36*prepared
    const tracked=guardPoint && block
    const low=tracked ? 1-ramp((guardPoint.y-.05)/1.27) : 0
    const high=tracked ? ramp((guardPoint.y-1.56)/.56) : 0
    // A sustained block keeps the cuff on the original intercept. Sweep
    // it outward only as the pose begins releasing the brace.
    const followGuard=tracked && guard ? (guardBrace ? ramp((1-block)*2) : ramp((elapsed-.021)/.094)) : 0
    const move = speed * (1 - stun) * (1 - death)
    const close = melee || !armed
    const maul = item==='maul' && armed
    const compact = !close && item==='pulse'
    const dual = boss==='duet' && !close && (compact || item==='stream') && !pickup
    // The world moves the root along its arc. Anticipation and impact
    // compress the legs here without adding any height to that arc.
    const jumping = leap && !dead && !stun && !knockdown
    const sinceLaunch = jumping ? leap.time-leap.windup : 0
    const sinceLanding = jumping ? sinceLaunch-leap.air : 0
    const tuck = jumping ? sin(PI*min(1,max(0,sinceLaunch/leap.air))) : 0
    const coil = jumping ? ramp(leap.time/(.69*leap.windup))*(1-ramp(1+sinceLaunch/(.31*leap.windup))) : 0
    const land = jumping ? ramp(sinceLanding/.135)*(1-ramp((sinceLanding-.14)/(leap.recover-.14))) : 0
    const spring = jumping ? ramp(leap.time/.22)*(1-ramp(sinceLanding/leap.recover)) : 0
    const sag = boss==='drummer' && !close && !dead && !stun && !pickup ?
      ramp((2.8-recovery)/.46)*ramp(recovery/.68) : 0
    // Lower the hips before reaching, keep both hands continuous through
    // the grip change, then bring the item up ahead of the shoulders.
    // A prop on a counter needs a forward reach with a shallow dip.
    const surface=pickup?.height ?? 0
    const dip=pickup ? (1-.9*ramp(surface/1.27))* ramp(pickup.time/(graspTime-.04))*
      (1-ramp((pickup.time-graspTime)/(standTime-graspTime))) : 0
    const scoop=pickup ? ramp((pickup.time-.045)/.26)*
      (1-ramp((pickup.time-graspTime)/.28)) : 0
    const leading = id%2 ? 1 : -1
    // Charge ends in exactly the pose attack starts in. Keep the stance
    // through consecutive flashes while the wrists kick and settle.
    const swing = close ? ramp((charge - .61) / .39) : 0
    const ready = close ? charge/.61 : max(ramp((charge-.055)/.805),attack/.55)
    const focus = ramp(ready) * (1 - stun) * (1 - swing)
    const kick = close ? 0 : ramp((1-attack)/.135) * ramp((attack-.58)/.285)
    const lunge = close ? max(swing, ease(attack)) : 0
    const arc = 4 * swing * (1 - swing)
    const follow = close ? sin(PI * ease(attack)) : 0
    // Chest and shoulders trail the weight transfer. Looking, breathing
    // and shifting balance each have a different period and phase.
    const sway = cos(phase-.32) * move
    const travel = (cycle?.weight ?? move)*(1-stun)*(1-death)
    const carry = travel*(1-max(focus,lunge))
    const twistStep = cycle ? cycle.chest*stride*carry : .13*sway
    const shoulderDip = cycle ? cycle.tilt*carry : -.049*sway
    const free = (1-max(focus,lunge))*(1-stun)*(1-death)
    const idle = free*(1-move)
    const breath = sin(time*(heavy?2.72:3.36) + id*2.4)*idle
    const balance = sin(time*1.73 + id*3.28)*idle
    const glance = sin(time*2.1+id)*cos(time*.93+id*2)*idle
    // A sharp shoulder recoil leads the head. The knees give later,
    // then the torso pitches over the supporting foot and rises to guard.
    const stagger = reel ? 0 : sin(stun * PI) * .74 + stun * .36
    const recoil = reel ? (1-ramp((progress-.105)/.32))*reel.force : 0
    const plant = reel ? ramp((progress-.06)/.31)*(1-ramp((progress-.42)/.58)) : 0
    const brace = reel ? ramp((progress-.19)/.32)*(1-ramp((progress-.55)/.45)) : 0
    const twist = reel ? reel.turn*(recoil+.39*plant-.21*brace) : 0
    const back = reel ? reel.back*recoil : 0
    const swayHit = reel ? reel.lateral*recoil : 0
    const fall = ease(death)
    const roll = -.37*swayHit + .21*twist + shoulderDip - .056*strafe - .24*stagger - .44*fall +
      (close ? 0 : .021) + .012*balance - .071*turn - .052*kick
    const bendFocus = reaction ? reaction.focus*(1-blend)+focus*blend : focus
    const bendStrafe = reaction ? reaction.strafe*(1-blend)+strafe*blend : strafe
    previousFocus=bendFocus
    previousStrafe=bendStrafe
    const crouch = .144*plant + .046*brace + (close ? .09 : .026) * focus + .046 * lunge + .16 * stagger + .12 * fall
    const base = gait?.hip
    const rest = .915 - .023*move - (fast ? .061 : 0) - move*.025*cos(phase*2)
    const h = (base?.y ?? rest) - crouch + breath*.004 - (fast?.372:.431)*dip
    hip.position.set((base?.x ?? .026*sway) + .011*balance + .06*stagger + .04*swayHit,
      h, (base?.z ?? 0) + .115*lunge - .24*fall - .037*back - .089*dip)
    hip.rotation.set(.065, (base?.yaw ?? .22*sway-.13) + .025*balance + .26*twist,
      (base?.roll ?? .06*sway) - .14*fall)
    if(tracked) {
      // Bend the knees for a low block. The stance and gaze return
      // to locomotion together as the deflecting cuff follows through.
      offset.set(guardPoint.x*.48,.916-.553*low+.059*high,-.16*low+.074*high)
      hip.position.lerp(offset,block)
    }
    const rope=entryPose?.hold!=null ? entryPose : null
    if (rope) {
      const {hang,sit,land}=rope
      hip.position.y+=hang*(.83-hip.position.y)-.234*land
      hip.position.z-=.115*land
      hip.rotation.y*=1-hang
      hip.rotation.x-=.22*hang-.22*sit
    }
    hip.position.y-=.273*coil+.318*land+.053*tuck+.092*sag
    hip.position.z-=.135*coil+.136*land+.051*sag
    torso.position.copy(hip.position)
    // Keep the walking cycle centered on its original jacket angle.
    // Ease the shoulders square as the stride settles or the arms rise.
    const wind = !armed ? leading*(.27*focus-.42*lunge) :
      maul ? -.16-.12*focus+.41*lunge : close ? .06-.46*focus+.41*lunge :
      compact ? -.066+.051*focus-.144*carry : -.21-.09*focus
    torso.rotation.set(
      .068 + (close ? .156 : .081)*move + .122*focus + .19*lunge - .018*breath -
      .074*kick - (reel ? .47*back-.38*brace : .6*stun) + .35*stagger - 1.05*fall,
      1.07*twistStep + .71*twist + wind + look*.48 + turn*.068 + .042*balance + .5*stagger + .78*fall,
      roll,'YXZ')
    torso.rotation.x+=.44*coil+.52*land+.186*tuck+sag*(.245+.034*sin(recovery*8))
    torso.rotation.y+=.28*tuck+.13*land+.19*sag
    if(dual) torso.rotation.y*=1-.93*focus
    if(tracked) {
      torso.rotation.x+=block*(.12+.97*low+.22*high-torso.rotation.x)
      torso.rotation.y+=block*(-.32+.48*followGuard-torso.rotation.y)
      torso.rotation.z+=block*(.16*high-.08*low-torso.rotation.z)
    } else if (block) {
      torso.rotation.x-=.118*block
      torso.rotation.y+=(.47-.81*sweep)*block
      torso.rotation.z+=.14*block
    }
    if (pickup) {
      torso.rotation.x+=(.99-torso.rotation.x)*dip
      torso.rotation.y+=(.24-torso.rotation.y)*dip
      torso.rotation.z+=(-.1-torso.rotation.z)*dip
    }
    if (rope) {
      // Let the pelvis lead the shoulders under suspension. On contact
      // the hips sink back while the shoulders travel over the feet.
      torso.rotation.x+=(-.245+.462*rope.sit-torso.rotation.x)*rope.hang+.495*rope.land
      torso.rotation.z-=.078*rope.sway
      torso.rotation.y*=1-rope.hang
    }
    head.position.set(.006*balance, .764+.003*breath, .074+.015*carry).applyQuaternion(torso.quaternion).add(torso.position)
    const whiplash=reel ? ramp((progress-.025)/.14)*(1-ramp((progress-.17)/.27)) : 0
    head.rotation.set(.108 + .057*carry - .88*aim + .02*breath + .019*sway - (reel ? .63*reel.back*whiplash-.52*brace : .23*stun) + .47*stagger - 1.6*fall,
      look + .77*twist + .092*glance - .115*focus*Number(close) + .7*fall,
      roll*.39 - (close ? .061*focus : .052+.038*focus) - .095*kick + .032*turn,'YXZ')

    if(tracked) {
      head.rotation.x+=block*(.61*low-.32*high-head.rotation.x)
      head.rotation.y+=block*(.62*guardPoint.x-head.rotation.y)
    }
    if(pickup) head.rotation.x+=(.92-head.rotation.x)*dip
    if (rope) head.rotation.x+=.29*rope.hang+.15*rope.land
    head.rotation.x+=.17*coil+.29*land+.32*sag
    react(HIP)
    react(CHEST)
    react(FACE)
    pose?.({hip, torso, head})
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1, j = i * SIDE
      const thigh = joints[THIGH + j], shin = joints[SHIN + j], boot = joints[BOOT + j]
      const step = side * sway
      const lift = move * max(0, -side * sin(phase)) ** 2
      const travel = side * cos(phase) * sqrt(move)
      const width = (heavy ? .252 : .21) - .12 * move + .15 * Math.abs(strafe)
      thigh.position.set(.104 * side, 0, 0).applyQuaternion(hip.quaternion).add(hip.position)
      const foot = gait?.feet[i]
      if (foot) {
        boot.position.set(foot.x,foot.y,foot.z)
        boot.rotation.set(foot.pitch,foot.yaw,foot.roll,'YXZ')
        // Keep the knee over the second toe on a forward stride. Let it
        // open toward the outside boot on a lateral transfer.
        const spread=close ? .17 : -.041+.18*Math.abs(strafe)-.03*travel
        pole.set(sin(foot.yaw)*.6+side*spread,0,1)
      } else {
        // Isolated pose studies have no path or floor contacts.
        boot.position.set(side*width + travel*.18*strafe, .1 + lift*(.224-.094*step),
          side*(.17*(1-sqrt(move))+.06*(focus+lunge)*Number(close))+travel*.35*stride)
        boot.rotation.set(lift*(.62-.52*step),side*(.23-.15*move)+.45*strafe,0)
        pole.set(side*(.26+.18*bendFocus)+bendStrafe*.54,0,1)
      }
      if (!reel || dead) react(BOOT+j)
      collapse?.leg(boot,pole,i)
      if (rope) {
        const {hang,sit,sway}=rope
        const lowered=i===0 ? .15+.17*sit : .26+.092*sit+.07*sway
        const y=lowered+(.836-lowered)*rope.tuck
        boot.position.lerp(offset.set(side*.231,y,(i===0?.36:.213)+.14*sit),hang)
        boot.rotation.x+=.32*hang*(1-rope.tuck)
        pole.lerp(offset.set(side*.31,0,1),hang)
      }
      if(jumping) {
        // One knee leads over the obstacle. The trailing toe folds
        // under, then swings clear just before both shoes touch down.
        const front=i===1
        boot.position.lerp(offset.set(side*.225,.1+(front ? .425 : .324)*tuck,
          side*.162+(front ? .091 : -.254)*tuck),spring)
        boot.rotation.set(boot.rotation.x*(1-spring)+(front ? .24 : .94)*tuck,
          boot.rotation.y*(1-spring)+side*.19*spring,boot.rotation.z*(1-spring))
        pole.lerp(offset.set(side*.31,0,1),spring)
      }
      solve(thigh,shin,boot,pole,true)
      feet[i].position.set(0,-.099,.064).applyQuaternion(boot.quaternion).add(boot.position)
      feet[i].quaternion.copy(boot.quaternion)

      const arm = joints[ARM + j], wrist = joints[WRIST + j], hand = joints[HAND + j]
      const path=cycle?.limbs[i]
      const leadStep=path ? path.wristZ*stride*carry : -.18*step
      const heightStep=path ? path.wristY*carry : -.09*step
      // The second wrist follows the animated item through every phase
      // including turns, cross-body carry and settling after contact.
      if (dual) {
        // Each hand traces its own arc to the shared focus beat. On
        // alternating flashes only the active wrist snaps upward.
        const active=i===Number(offhand) ? kick : 0
        const target=i===0 ? firingPose : firingPose?.second
        offset.set(side*(.288+.052*carry),.142+.038*side+.09*step+.017*breath,
          .364+.39*leadStep+.027*side)
        hand.rotation.set(.82-.21*side-.37*heightStep,-.14*side,.22*side,'YXZ')
        if(target) {
          hand.position.copy(offset).add(torso.position).lerp(target.position,focus)
          offset.copy(hand.position).sub(torso.position)
          hand.quaternion.slerp(target.rotation,focus)
        }
        offset.z+=.085*sin(PI*focus)-.066*active
        offset.y+=.074*active
        hand.rotateX(-.235*active)
        hand.rotateZ(side*.083*active)
      } else if (!close) {
        if (i===0) {
          const angle = (compact?.036:.47) + .08*move + .057*balance + .13*strafe-.26*leadStep
          const dip = (compact?.678:.33) + .1*move - aim*.54-.46*heightStep
          offset.set((compact?-.034:-.064)+.011*sway+.011*balance+.022*strafe,
            (compact ? .149 : .365)+.012*breath-.019*move+.26*heightStep-.011*sway,
            (compact ? .555 : .383)+.09*leadStep-.019*move+.012*breath)
          localYaw.setFromAxisAngle(upAxis,look*.62+turn*.061)
          offset.applyQuaternion(localYaw)
          hand.rotation.set(dip,angle,-.137+.105*strafe+.07*sway,'YXZ')
          hand.quaternion.premultiply(localYaw)
          if (firingPose) {
            hand.position.copy(offset).add(torso.position).lerp(firingPose.position,focus)
            offset.copy(hand.position).sub(torso.position)
            hand.quaternion.slerp(firingPose.rotation,focus)
          }
          // Carry the wrists around the arc between poses, keeping a
          // little give in the elbow on the upward beat and the return.
          if(compact) offset.z+=.039*sin(PI*focus)
          offset.y+=(compact?.074:.049)*kick
          offset.z-=(compact?.039:.083)*kick
          hand.rotateX(-.24*kick)
          hand.rotateZ(-.056*kick)
        } else {
          const lead=block ? carried : joints[HAND]
          if (compact) carryOffset.set(.061,-.019,.018)
          else carryOffset.set(.027,.028,item==='stream'?.168:.235)
          offset.copy(carryOffset).applyQuaternion(lead.quaternion)
            .add(lead.position).sub(torso.position)
          rollPose.set(compact?.18:.33,compact?-.29:-.14,compact?.32:1.28,'YXZ')
          hand.quaternion.copy(lead.quaternion).multiply(grip.setFromEuler(rollPose))
        }
      } else if (!armed) {
        // Hands return to a loose staggered guard after a disarm. Vary the
        // lead between actors and let the other elbow fold on the reach.
        const lead = side===leading
        const curl = lead ? lunge : 0
        const oppose = lead ? focus : lunge
        offset.set(side*(.177+.086*carry-.16*curl+.063*oppose-.056*follow-.19*leadStep),
          .398+(lead?.035:0)+.066*focus+.09*curl+.045*oppose-.286*carry+heightStep+.016*breath,
          .31+(lead?.075:0)+.349*curl-.11*oppose-.185*carry+leadStep)
        hand.rotation.set(-.35+.46*curl,-side*(.57-.39*curl),side*(.31+.96*curl),'YXZ')
      } else if (maul) {
        // For the heavy overhead arc, the off-hand rides the moving shaft.
        if (i === 0) {
          offset.set(-.128 + .225 * focus + .094 * lunge + .047 * sway,
            .227 + .421 * focus + .19 * lunge - .165 * follow + .46 * heightStep,
            .424 + .093 * lunge + .041 * arc + .33*leadStep)
          hand.rotation.set(-.51 - .96 * focus + .55 * lunge + .72 * follow - .53*heightStep,
            1.09 - .91 * focus - 1.02 * lunge + .10*sway, .88 + .14 * sway, 'YXZ')
        } else {
          const right = block ? carried : joints[HAND]
          offset.set(0, 0, .214).applyQuaternion(right.quaternion).add(right.position).sub(torso.position)
          hand.quaternion.copy(right.quaternion)
          hand.rotateZ(PI)
        }
      } else if (i === 0) {
        offset.set(-.274 - .143*focus + .23*lunge - .095*arc + .22*follow+.092*leadStep,
          .18 + .52*heightStep + .51*focus + .231*lunge - .091*follow + .014*breath,
          .316 + .65*leadStep - .104*carry - .196*focus + .403*lunge + .16*arc)
        hand.rotation.set(-.51 - .82*focus + .49*lunge + .53*follow - .66*leadStep,
          -.42 - .94 * focus + .46 * lunge + .83 * follow, .04 - .6 * focus, 'YXZ')
      } else {
        offset.set(.232+.024*carry-.27*leadStep+.086*focus+.12*lunge,
          .306+1.15*heightStep-.158*carry+.116*focus+.013*breath,
          .339+1.13*leadStep-.136*carry+.13*focus-.32*lunge)
        hand.rotation.set(-.38-.96*leadStep,-.33+.14*step,-.55-.72*leadStep)
      }
      // Modify the lead wrist before solving its partner so the second
      // grip travels with it through a landing or a labored breath.
      if(i===0 && spring) {
        offset.lerp(carryOffset.set(-.274+.119*tuck,.31+.184*tuck-.1*land,.48+.062*land),spring)
        rollPose.set((maul ? -.72 : .52)-.33*tuck+.24*land,.83-.47*tuck,.78,'YXZ')
        hand.quaternion.slerp(grip.setFromEuler(rollPose),spring)
      }
      if(i===0 && sag) {
        offset.lerp(carryOffset.set(-.217,.114+.018*sin(recovery*8),.431),sag)
        rollPose.set(.934,.66,-.19,'YXZ')
        hand.quaternion.slerp(grip.setFromEuler(rollPose),sag)
      }
      hand.position.copy(offset).add(torso.position)
      if (block) {
        // Clear the supporting hand from the carried item, then bring
        // the contrasting cuff across the face in a short hooked arc.
        if(i===0) {
          // Retain the unmodified carry pose as the other hand's
          // starting point. Using the displaced hand doubles the turn.
          carried.position.copy(hand.position)
          carried.quaternion.copy(hand.quaternion)
          offset.set(-.296,hip.position.y+.253,.349)
          rollPose.set(.52,-.19,-.19,'YXZ')
        } else if(tracked) {
          // Place the end of the sleeve just across the impact point.
          // Sweep outward only after the contact frame.
          offset.copy(guardPoint)
          offset.x+=.33*followGuard
          offset.y=max(.076,offset.y-.09*followGuard)
          offset.z+=.04*followGuard
          rollPose.set(-.84+.68*low,-.75+.54*followGuard,.16,'YXZ')
        } else {
          offset.set(-.097+.568*sweep,h+.685-.107*sweep,.398+.116*sin(sweep*PI))
          rollPose.set(-1.19+.42*sweep,-.85+1.33*sweep,-.71+.86*sweep,'YXZ')
        }
        hand.position.lerp(offset,block)
        hand.quaternion.slerp(grip.setFromEuler(rollPose),block)
      }
      if (dead) {
        hand.position.set((.455+.12*fall)*side,h+.23+.27*fall+side*.11,.31-.28*fall)
        hand.rotation.set(-.32+.6*fall,-.48*side,.75*side)
      } else if (reel) {
        // The released hand flicks open and trails the dropped item.
        // The free arm reaches for balance before folding across the chest.
        const lead=i===0
        const open=1-ramp((progress-(lead?.15:.25))/.39)
        const fold=brace*(lead ? .78 : 1)
        offset.set(side*((lead?.42:.49)+.048*open)+.105*swayHit,
          h+(lead?.58:.29)+.074*recoil,.24+.09*back)
        hand.position.lerp(offset,open)
        hand.position.lerp(offset.set(side*(lead?.236:.102),h+(lead?.22:.427),
          lead?.375:.455),fold)
        rollPose.set(-.49*open+.34*fold,-side*(.41+.44*fold),side*(1.07*open+.64*fold),'YXZ')
        hand.quaternion.slerp(grip.setFromEuler(rollPose),max(open,fold))
      } else if (stun) {
        const loose = ramp((stun-.04)*1.94)
        const rise = i===0 ? .455*stun : .225*stun
        hand.position.lerp(offset.set(side*(i===0?.481:.355),
          h+.1+rise+.079*sin(stun*PI),i===0?.193:.281),loose)
        rollPose.set(.34-.72*stun,-.49*side,side*(.25+.69*stun),'YXZ')
        hand.quaternion.slerp(grip.setFromEuler(rollPose),loose)
      }
      if (pickup) {
        if(i===0) {
          const dx=pickup.drop.pos.x-pos.x, dz=pickup.drop.pos.z-pos.z
          const c=cos(gait.yaw), s=sin(gait.yaw)
          offset.set(c*dx-s*dz,surface+.119,s*dx+c*dz)
          rollPose.set(.16,.94,-1.28,'YXZ')
        } else {
          offset.set(.424,h+.207,.159)
          rollPose.set(.43,-.71,.36,'YXZ')
        }
        hand.position.lerp(offset,scoop)
        hand.quaternion.slerp(grip.setFromEuler(rollPose),scoop)
      }
      react(HAND+j)
      pose?.({hand, i})
      if (rope) {
        if (i===1) {
          offset.set(rope.palmX,hip.position.y+.899-.182*rope.sit,rope.palmZ+.143*rope.sit)
          rollPose.set(-.87,-.26,.73,'YXZ')
          hand.position.lerp(offset,rope.hold)
          // Sweep away from the line on release instead of folding the
          // forearm through the pitched-forward shoulder at touchdown.
          const away=4*rope.hold*(1-rope.hold)
          hand.position.z+=.24*away
          hand.position.x+=.112*away
          hand.quaternion.slerp(grip.setFromEuler(rollPose),rope.hold)
        } else {
          offset.set(-.431+.14*rope.tuck,hip.position.y+.227+.115*rope.tuck,.318-.064*rope.tuck)
          rollPose.set(.72-.61*rope.tuck,-.32,.12,'YXZ')
          hand.position.lerp(offset,rope.reach)
          hand.quaternion.slerp(grip.setFromEuler(rollPose),rope.reach)
        }
      }
      // Move the shoulder blade with reach. The collar stays anchored
      // while the sleeve can slide forward, drop or shrug independently.
      const reach=offset.subVectors(hand.position,torso.position)
      const reachUp=ramp((reach.y-.35)/.39)
      const reachOut=ramp((reach.z-.17)/.39)
      const swingBack=path ? path.elbowZ*stride*carry : 0
      arm.position.set(side*((heavy ? .239 : fast ? .186 : .205)-.012*reachOut),
        .499+.024*reachUp+.018*reachOut-.006*side*balance+
          side*(.008*carry*sway+(close ? 0 : .012*(1-focus))),
        -.006+.041*reachOut+.107*swingBack)
        .applyQuaternion(torso.quaternion).add(torso.position)
      if(compact && !pose && !reel && !dead && !stun) {
        // Allow the shoulder girdle to travel with the hands above the
        // jacket. A small margin short of the IK limit keeps a soft bend.
        const axis=offset.subVectors(hand.position,arm.position)
        const length=axis.length()
        const extension=.636+.014*focus-.047*kick-.046*carry
        const glide=max(-.064,min(.091,length-extension))
        const weight=1-max(block,scoop,rope?.reach ?? 0)
        arm.position.addScaledVector(axis,weight*glide/max(length,.001))
      }
      // Construct the bend plane in chest space. Swing the elbow back
      // when the hand drops and out as it rises above the shoulder.
      localYaw.copy(torso.quaternion).invert()
      offset.subVectors(hand.position,arm.position).applyQuaternion(localYaw)
      const out=(close ? (maul ? .197 : .112) : i===0 ? .296 : .24)+
        .108*bendFocus+.385*reachUp+.12*dip
      pole.set(side*out,-max(.21,offset.z),min(-.06,offset.y))
      pole.applyQuaternion(torso.quaternion)
      collapse?.arm(pole,i,arm,hand,torso)
      const cuff=tracked && i===1 ? .047*block*(1-high)*ramp((guardPoint.y-.076)/.1) : 0
      if(tracked && i===1) arm.position.y+=.064*high*block
      solve(arm,wrist,hand,pole,false,cuff)
      down?.palm(i,wrist,hand)
      if(tracked && i===1) {
        // Preserve the forearm axis through the changing block height.
        offset.subVectors(hand.position,wrist.position).normalize()
        grip.setFromUnitVectors(pole.set(0,0,1),offset)
        hand.quaternion.slerp(grip,block)
      }
      // The sleeve head follows the shoulder but not the axial twist of
      // the arm, preventing it from rolling over during the support gesture.
      const cap = joints[CAP + i]
      cap.position.copy(arm.position)
      offset.subVectors(wrist.position, arm.position)
      const sleeveRoll = reaction ? torso.rotation.z : roll
      cap.rotation.set(-.82 * offset.z, .64 * torso.rotation.y, sleeveRoll * .47 + 1.5 * offset.x, 'YXZ')
    }
    if (collapse) for(let i=0;i<2;i++) joints[CAP+i].quaternion.copy(torso.quaternion)
    for (const j of joints) j.updateMatrix()
    // The lapels pull apart on each footfall. Derive this from the
    // gait, not the render clock, so the exposed panel and the hit
    // surface travel together through slow motion and replay.
    landmarks.opening=armored ? ramp(.11+.06*breath+move*(.56+.25*sin(2*phase-.8))+.31*stun+.14*focus) : 0
    if(poseOnly) return
    if(!!impact.value.w!==armored || dressedAs!==boss || partner!==twin) {
      mesh.geometry=costume(armored,boss,twin)
      dressedAs=boss
      partner=twin
    }
    guardState.value.set(Number(deflector),1-ramp(guard/.12),landmarks.opening,Number(!!boss && approaching))
    drape.update(clothTime,id,windStrength,root.rotation.y+torso.rotation.y,pos,move,strafe,turn,stun)
    const openHand = pickup && !pickup.held ? .6*scoop : blend*(dead ? 1 : ramp(stun*1.86))
    // The longer recovery must not extend the white contact flash.
    const flash=knockdown ? max(0,1-knockdown.time/.64) : stun
    impact.value.set(max(flash ** 12 * .62, death ? .31 + .52 * death : 0),
      death, collapse?.open ?? openHand, armored ? 1 : 0)
  }
  animate()
  return { root, socket, secondSocket, animate, feet, landmarks, body:mesh, joints }
}
