import * as THREE from 'three/webgpu'
import {
  Fn, attribute, uniformArray, uniform, uint, vec3, vec4, mix, smoothstep,
  positionGeometry, normalGeometry, modelWorldMatrix, modelViewMatrix, varying,
  negateOnBackSide, cameraPosition, positionWorld, sRGBTransferEOTF,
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
function sculpt(kind) {
  const heavy = kind === 'warden', fast = kind === 'runner'
  const neighbours = new Map()
  const pos = [], joint = [], flow = [], chips = [], tint = []
  let pivot = HIP
  function tri(a,b,c,value=1) {
    if (a===b || b===c || a===c) return
    const seed = (pos.length * .468232739) % 1
    const mid = [0,1,2].map(i => (a[i]+b[i]+c[i])/3000)
    for (const point of [a,b,c]) {
      const [x,y,z,t=0] = point
      if (!neighbours.has(point)) neighbours.set(point,[])
      neighbours.get(point).push(joint.length)
      chips.push(...mid,seed)
      joint.push(pivot)
      pos.push(x/1000,y/1000,z/1000)
      flow.push(t)
      tint.push(value*(.968+.058*seed))
    }
  }
  const span = (u,v) => (u[0]-v[0])**2+(u[1]-v[1])**2+(u[2]-v[2])**2
  function ribbon(a,b,value,wrap=true) {
    const end = wrap ? a.length : a.length-1
    for (let j=0;j<end;j++) {
      const k = (j+1)%a.length
      if (span(a[j],b[k]) < span(a[k],b[j])) {
        tri(a[j],a[k],b[k],value)
        tri(a[j],b[k],b[j],value)
      } else {
        tri(a[j],a[k],b[j],value)
        tri(a[k],b[k],b[j],value)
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
  const width = heavy ? 225 : fast ? 167 : 185
  const neck = heavy ? 74 : fast ? 58 : 62
  const bulk = heavy ? 1.21 : fast ? .94 : 1
  const waist = heavy ? 187 : fast ? 148 : 162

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
    [486,width+7,133*bulk,4],[529,width+20,119*bulk,-3],[559,width+15,103,-7],
    [581,width-5,90,-12],[595,width-37,83,-16],[610,neck+32,76,-15],
    [626,neck+5,70,-3]],20,1,.32)
  cut([[575,neck+29,78,-9],[611,neck+12,74,4],[641,neck-2,68,16],
    [681,neck-7,62,27],[712,neck-4,61,39],[747,neck+1,62,47]],18,.83,.16)
  if (!heavy && !fast) {
    for(const side of [-1,1]) {
      // A folded shirt collar wraps under the neck. Keep its V in relief
      // under the lapel so the suit still reads entirely in one pigment.
      const top=[], bottom=[], edge=[]
      for (let j=0;j<=12;j++) {
        const a=j*PI/12, k=Math.exp(-a*a*2)
        top.push([side*72*sin(a),650-59*k,14+83*cos(a)])
        bottom.push([side*96*sin(a),587-34*k,5+(84+23*k)*cos(a)])
        edge.push([side*76*sin(a),642-59*k,15+85*cos(a)])
      }
      bottom[1]=[side*45,512,135]
      bottom[0]=[side*3,561,116]
      ribbon(top,edge,1.06,false)
      ribbon(edge,bottom,.86,false)
      // Turned notched lapel follows the chest up to the nape.
      const section = (x,y,z) => [side*x,y,z]
      const seam = [section(3,229,120),section(18,348,132),section(37,433,147),
        section(48,486,145),section(57,539,124),section(65,578,82),section(68,612,46)]
      const fold = [seam[0],section(69,344,121),section(111,427,122),
        section(138,490,109),section(92,508,132),section(124,538,101),section(92,600,51)]
      const ridge = [seam[0],section(26,345,139),section(52,434,154),
        section(62,486,151),section(70,534,133),section(76,577,91),section(72,613,50)]
      ribbon(seam,ridge,.94,false)
      ribbon(ridge,fold,1.02,false)
      let prev
      for (let i=0; i<=4; i++) {
        const t=i/4, band=[]
        for(let j=0;j<=11;j++) {
          const u = j/11
          const a = .013+(PI-.013)*u+.31*t*t*(1-u)-.04*sin(t*PI)*sin(PI*u)
          const x = side*sin(a)*(164+46*t)
          const y = 232-349*t+38*t*t*cos(2*a)
          const z = cos(a)*(122+44*t)+sin(7*a)*t*6
          band.push([x,y,z,t*t])
        }
        if (prev) ribbon(band,prev,.94,false)
        prev=band
      }
    }
  } else if (fast) {
    cut([[481,92,62,-62],[538,132,88,-59],[576,146,101,-54],
      [623,134,104,-52],[652,140,96,-49],[687,105,81,-57],[696,84,70,-62]],16,.91)
  } else {
    cut([[527,123,113],[578,121,105],[628,106,94,-8],[660,98,87,-22],[672,92,84,-23]],15,.92)
  }

  // Continuous mask. Spine down the centre, short planes at the brow,
  // zygomatic arch and chin, then a longer curve behind the temple.
  pivot = FACE
  const scale = heavy ? 1.045 : fast ? .975 : 1
  const skull = [
    // y, front, bridge, inner cheek, cheekbone, temple, ear, back, jaw rise
    [-119, 77, 74, 69, 65, 60, 27,  43,  9],
    [-113, 91, 89, 80, 66, 46, 44,   5, 13],
    [-102, 96, 94, 83, 65, 36, 57, -22, 20],
    [ -84, 96, 95, 87, 67, 26, 65, -44, 19],
    [ -65,100, 98, 88, 68, 26, 65, -68, 14],
    [ -48,101, 98, 87, 68, 31, 66, -83,  9],
    [ -32,109,100, 90, 74, 39, 70, -93,  6],
    [ -17,108, 99, 94, 80, 47, 74,-100,  2],
    [   0,104, 99, 93, 80, 47, 75,-104,  0],
    [  15,105,103, 97, 82, 50, 76,-105,  0],
    [  27,104,103, 98, 83, 52, 78,-103,  0],
    [  47,100, 99, 95, 81, 51, 79,-100,  0],
    [  65, 94, 93, 87, 76, 46, 78, -94,  0],
    [  82, 84, 83, 77, 66, 42, 74, -87,  0],
    [ 100, 68, 67, 62, 53, 33, 65, -75,  0],
    [ 116, 46, 45, 42, 33, 20, 48, -56,  0],
    [ 125, 26, 25, 23, 16, 10, 29, -36,  0],
    [ 129,  8,  8,  7,  5,  2, 12, -18,  0],
  ]
  let prev
  for (const [y,front,bridge,cheek,arch,temple,r,back,rise] of skull) {
    const mid = y < -90 ? (temple+back)*.54 : -4
    const half = [[0,front],[.18,bridge],[.42,cheek],[.71,arch],[.92,temple],
      [1,mid],[.965,mid+(back-mid)*.36],[.81,mid+(back-mid)*.65],
      [.61,mid+(back-mid)*.83],[.33,mid+(back-mid)*.956],[0,back]]
    const band = [...half,...half.slice(1,-1).reverse().map(([u,z])=>[-u,z])].map(([u,z])=>
      [u*r*scale,(y+rise*Math.abs(u)**2)*scale,z*scale])
    if(prev) ribbon(prev,band)
    if(!prev || y===129) {
      const cap=prev ? band : band.slice().reverse()
      const centre=(prev ? [0,130,-6] : [0,-120,59]).map(v=>v*scale)
      for(let j=0;j<cap.length;j++) tri(cap[j],cap[(j+1)%cap.length],centre)
    }
    prev=band
  }
  for(const s of [-1,1]) {
    // Low relief at the ear, leaving the broad front surface uninterrupted.
    cut([[-43,4,6,-3,69*s*scale],[-34,8,11,-5,72*s*scale],[-6,9,16,-8,75*s*scale],
      [12,8,14,-10,76*s*scale],[18,4,9,-11,74*s*scale]],10,.95,.3)
  }

  for(const s of [-1,1]) {
    const j=s===-1?0:SIDE
    const sleeve = rows=>cut(rows.map(([y,x,z,u=0,v=0])=>[y,x*bulk,z*bulk,u,v]),14,1,.47)
    pivot = ARM+j
    sleeve([[-354,28,35],[-338,45,49],[-312,52,54],[-289,57,54,3],[-267,53,53,4],
      [-244,55,58,4],[-194,63,67,7],[-149,65,70,7],[-112,65,70,5],
      [-68,68,71,4],[-38,71,76,1],[-4,75,80],[23,72,74],[46,61,64],[64,42,46],[75,22,26]])
    pivot = CAP+(s===-1?0:1)
    // The inner seam holds the top of the jacket against the clavicle
    // while the continuous sleeve turns around it.
    sleeve([[-44,27,32,-2,-23*s],[-7,47,57,-3,-19*s],[26,49,61,-4,-19*s],
      [49,43,55,-6,-24*s],[65,32,47,-7,-32*s],[71,22,32,-8,-42*s]])
    pivot = WRIST+j
    sleeve([[-318,34,33],[-299,36,37],[-295,40,40],[-264,41,43],[-234,40,42],
      [-188,46,50],[-121,55,57],[-77,61,62],[-42,60,59],[-30,55,53],[-17,57,55],[21,48,49],[39,32,35]])
    pivot = HAND+j
    cut([[-45,27,29],[-34,40,41],[8,47,46],[35,46,45],[47,31,39]],12,.95,.27)
    for(let i=0;i<4;i++) {
      const y=i*21-43, r=37+i*1.8, d=i===0?36:40
      cut([[y,r-7,10,d],[y+4,r,15,d],[y+10,r+2,18,d],[y+17,r,17,d],[y+22,r-6,12,d]],10,.98,.24)
    }
    cut([[-16,11,15,20,-39*s],[5,18,23,25,-38*s],[28,19,23,26,-35*s],
      [40,15,26,15,-29*s],[47,9,19,4,-25*s]],10,.98,.26)
    const leg = rows=>cut(rows.map(([y,x,z,a=0,b=0])=>[y,x*(heavy?1.15:1),z*(heavy?1.13:1),a,b*s]),15,.973,.44)
    pivot = THIGH+j
    leg([[-496,34,40],[-476,49,60,4],[-451,58,67,5],[-423,59,65,3],[-397,64,64],
      [-362,64,73,5],[-301,72,81,6],[-232,80,91,8],[-156,91,101,7],
      [-101,97,106,2,-5],[-48,102,109,-6,-12],[17,97,104,-10,-13],[65,79,84,-8,-10]])
    pivot = SHIN+j
    leg([[-415,53,59],[-398,57,65],[-374,52,60],[-344,49,57,-5],[-259,51,62,-9],
      [-199,57,68,-13],[-145,64,72,-14],[-106,64,72,-12],[-61,58,63,-7],[-39,61,69,1],
      [-14,57,68,6],[22,52,59,5],[43,42,49,2]])
    pivot = BOOT+j
    cut([[-99,58,144,64],[-94,62,147,65],[-82,62,147,65],[-78,59,144,64],
      [-62,60,142,64],[-47,58,133,56],[-37,56,110,37],[-16,53,85,20],
      [10,48,69,9],[37,45,57],[63,38,47]],16,.88,.21)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos,3))
  geometry.setAttribute('part', new THREE.Float32BufferAttribute(joint,1))
  geometry.setAttribute('sway', new THREE.Float32BufferAttribute(flow,1))
  geometry.setAttribute('cutValue', new THREE.Float32BufferAttribute(tint,1))
  geometry.setAttribute('chip', new THREE.Float32BufferAttribute(chips,4))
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
      n.lerp(sum.normalize(),joint[i]===FACE ? .66 : .63).normalize()
      normals.setXYZ(i,n.x,n.y,n.z)
    }
  }
  geometry.boundingSphere = new THREE.Sphere(new V(0,1,0),2)
  return geometry
}

// Paint is specified in display space for art direction. The key tracks the
// arena sun, with stepped shadows and a thin warm reflection on grazing edges.
function tailoring(joints, motion, impact) {
  const material = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })
  const bones = uniformArray(joints.map(j => j.matrix), 'mat4')
  const bone = bones.element(uint(attribute('part', 'float')))
  const localNormal = bone.mul(vec4(normalGeometry, 0))
  const worldNormal = varying(modelWorldMatrix.mul(localNormal).xyz)
  const viewNormal = varying(modelViewMatrix.mul(localNormal).xyz)
  material.normalNode = negateOnBackSide(viewNormal.normalize())
  material.positionNode = Fn(() => {
    // Flutter is evaluated in the upper-body frame, so the hem responds
    // immediately even when a moving character leans or twists.
    const t = attribute('sway', 'float')
    const wind = motion.x.mul(5).sub(t.mul(8))
    const flap = vec3(
      wind.sin().mul(.024).sub(motion.z.mul(.093)),
      wind.cos().mul(.021).add(motion.y.mul(.08)),
      wind.mul(1.45).sin().mul(-.022).sub(motion.y.mul(.078)),
    )
    // Every triangle retains a center and seed. During the final fraction
    // of a fall the shapes fly apart, then contract into the debris burst.
    const chip = attribute('chip', 'vec4')
    const split = smoothstep(chip.w.mul(.34).add(.22), .995, impact.y)
    const p = mix(positionGeometry.add(flap.mul(t)), chip.xyz, split.mul(split))
    const local = bone.mul(vec4(p, 1)).xyz
    const drift = localNormal.xyz.mul(chip.w.mul(.29)).add(vec3(0, .12, -.16))
    return local.add(drift.mul(split))
  })()

  material.colorNode = Fn(() => {
    const n = negateOnBackSide(worldNormal.normalize())
    const eye = cameraPosition.sub(positionWorld).normalize()
    const sun = vec3(-.66,.72,.28).normalize()
    const key = n.dot(sun)
    const face = n.dot(eye).abs()
    const glint = n.dot(eye.add(sun).normalize())
    const dark = vec3(.275,.003,.055)
    const mid = vec3(.853,.011,.034)
    const high = vec3(1.028,.155,.066)
    const c = mix(dark,mid,smoothstep(-.67,.177,key)).toVar()
    c.assign(mix(c,high,smoothstep(.097,.746,key)))
    c.mulAssign(attribute('cutValue','float'))
    // Faint grain in each sculpted piece. Keep it in local space while the
    // figure moves and fade it at a distance to avoid sparkling in motion.
    const p = varying(positionGeometry)
    const grain = p.dot(vec3(107,1747,238)).sin().mul(p.dot(vec3(685,-84,73)).sin())
    const detail = smoothstep(1.1,3.2,cameraPosition.sub(positionWorld).length()).oneMinus()
    c.mulAssign(grain.mul(.027).mul(detail).add(1))
    // Broad warm bounce under a tight white gloss. The second, colder rim
    // picks out the jaw, collar and knuckles on the shadowed side.
    const reflected = n.mul(n.dot(eye).mul(2)).sub(eye)
    c.addAssign(vec3(.19,.19,.16).mul(smoothstep(.887,.994,glint)))
    const pane = smoothstep(.27,.44,reflected.y).mul(smoothstep(.62,.71,reflected.y).oneMinus())
    c.addAssign(vec3(.49,.456,.389).mul(smoothstep(.952,.991,glint)).mul(pane))
    const edge = smoothstep(.04,.419,face).oneMinus()
    const sky = smoothstep(-.13,.37,reflected.y)
    c.addAssign(vec3(.48,.21,.203).mul(edge).mul(sky.add(.23)))
    const strip = smoothstep(.84,.993,reflected.dot(vec3(.72,.45,-.53).normalize()))
    c.addAssign(vec3(.36,.28,.29).mul(strip))
    c.addAssign(vec3(.31,.071,.028).mul(motion.w).mul(edge))
    return sRGBTransferEOTF(mix(c, vec3(1,.76,.58), impact.x))
  })()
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
function solve(upper, lower, tip, bend, leg) {
  const a = leg ? .451 : .313, b = leg ? .447 : .349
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
}

const pole = new V(), offset = new V()
const ease = x => x * x * (3 - 2 * x)
const ramp = x => ease(min(1,max(0,x)))
export function createSentinel(kind = 'ranger') {
  const fast = kind === 'runner', heavy = kind === 'warden'
  const root = new THREE.Group()
  const joints = Array.from({ length: COUNT }, () => new THREE.Object3D())
  const [hip, torso, head] = joints
  const socket = new THREE.Group()
  socket.rotation.y = PI
  joints[HAND].add(socket)
  if (!cache.has(kind)) cache.set(kind, sculpt(kind))
  const motion = uniform(new THREE.Vector4())
  const impact = uniform(new THREE.Vector2())
  const finish = tailoring(joints, motion, impact)
  const mesh = new THREE.Mesh(cache.get(kind), finish)
  root.name = kind
  const feet = [new THREE.Object3D(),new THREE.Object3D()]
  root.add(mesh, joints[HAND], ...feet)

  // Use the distance actually travelled to pace the feet. A sidestep,
  // retreat or stop against a wall should not look like running forwards.
  // Sampling a flash twice at the same simulation time never advances a step.
  let lastTime, lastX, lastZ, pace = 0, cycle = 0, across = 0, forward = 1
  function walk(time,pos,phase,speed,strafe) {
    const dt = time-lastTime
    if (dt===0) return
    if (lastTime===undefined || dt<0 || dt>.3) {
      cycle=phase
      pace=speed
      across=strafe
      forward=sqrt(max(0,1-strafe*strafe))
    } else {
      const dx=pos.x-lastX, dz=pos.z-lastZ
      const distance=Math.hypot(dx,dz)
      const blend=1-Math.exp(-18*dt)
      const velocity=min(1,distance/(3.1*dt))
      pace+=(velocity-pace)*blend
      if (distance>1e-7) {
        const yaw=root.rotation.y
        const lateral=(dx*cos(yaw)-dz*sin(yaw))/distance
        const longitudinal=(dx*sin(yaw)+dz*cos(yaw))/distance
        const turn=pace<.04 ? 1 : blend
        across+=(lateral-across)*turn
        forward+=(longitudinal-forward)*turn
        cycle+=distance / max(.093,.277*sqrt(pace)*(1-.38*Math.abs(across)))
      }
    }
    lastX=pos.x
    lastZ=pos.z
    lastTime=time
  }

  // Disarming changes the animation set immediately. Capture the previous
  // body and end effectors, then blend those targets before solving the limbs.
  // A fatal hit also has its own clock during slow motion and hit-stop.
  let reaction, wasDead=false, previousStun=0
  const controls = [HIP,CHEST,FACE,HAND,HAND+SIDE,BOOT,BOOT+SIDE]
  function animate({
    id = 0, time = 0, phase = 0, speed = 0, charge = 0, attack = 0,
    stun = 0, armed = true, aim = 0, death = 0, strafe = 0, melee = fast || heavy, pose,
    pos, dead = death>0, firingPose,
  } = {}) {
    let stride = sqrt(max(0,1-strafe*strafe))
    if (pos && !pose) {
      walk(time,pos,phase,speed,strafe)
      speed=pace
      phase=cycle
      strafe=across*min(1,pace*3)
      stride=forward
    }
    if ((dead && !wasDead) || stun>previousStun) {
      reaction={ motion:motion.value.clone() }
      for(const key of controls) {
        const j=joints[key]
        reaction[key]={ p:j.position.clone(), q:j.quaternion.clone() }
      }
    }
    previousStun=stun
    wasDead=dead
    const blend=dead ? ramp(death/.66) : ramp((1-stun)/.235)
    if(blend===1) reaction=undefined
    function react(index) {
      if(!reaction) return
      const j=joints[index]
      j.position.lerp(reaction[index].p,1-blend)
      j.quaternion.slerp(reaction[index].q,1-blend)
    }
    const move = speed * (1 - stun) * (1 - death)
    const close = melee || !armed
    const maul = heavy && armed && melee
    // Charge ends in exactly the pose attack starts in. Keep the stance
    // through consecutive flashes while the wrists kick and settle.
    const swing = close ? ramp((charge - .70) / .30) : 0
    const ready = close ? charge/.70 : max(charge,attack/.53)
    const focus = ramp(ready) * (1 - stun) * (1 - swing)
    const kick = close ? 0 : ramp((1-attack)/.135) * ramp((attack-.58)/.285)
    const lunge = close ? max(swing, ease(attack)) : 0
    const arc = 4 * swing * (1 - swing)
    const follow = close ? sin(PI * ease(attack)) : 0
    const sway = cos(phase) * move
    const breath = sin(time * 3.5 + id * 2.4) * (1 - max(charge,attack)) * (1 - move)
    const stagger = sin(stun * PI) * .74 + stun * .36
    const fall = ease(death)
    const roll = -.07 * sway - .12 * strafe - .24 * stagger - .44 * fall + (close ? 0 : .076)
    const bendFocus = reaction ? reaction.motion.w*(1-blend)+focus*blend : focus
    const bendStrafe = reaction ? reaction.motion.z*(1-blend)+strafe*blend : strafe
    const crouch = (close ? .09 : .026) * focus + .046 * lunge + .16 * stagger + .12 * fall
    const h = .915 - .023 * move - (fast ? .061 : 0) - crouch -
      move * .025 * cos(phase * 2) + breath * .007
    hip.position.set(.026 * sway + .06 * stagger, h, .15 * lunge - .24 * fall)
    hip.rotation.set(.065, .22 * sway - .13, .06 * sway - .14 * fall)
    torso.position.copy(hip.position)
    torso.rotation.set(
      .175 + (close ? .20 : .09) * move + .18 * lunge -
      .046 * kick - .6 * stun + .35 * stagger - 1.05 * fall,
      -.16 * sway + (maul ? -.23 - .16 * focus : close ? .10 - .73 * focus + .53 * lunge : -.16 - .13 * focus) +
      .5 * stagger + .78 * fall,
      roll, 'YXZ',
    )
    head.position.set(0, .767, .062).applyQuaternion(torso.quaternion).add(torso.position)
    head.rotation.set(.152 - aim - .23 * stun + .47 * stagger - 1.6 * fall,
      .026 * breath - .14 * focus * Number(close) + .7 * fall,
      roll * .56 - .085 * focus - .12 * kick, 'YXZ')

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
      boot.position.set(
        side * width + travel * .18 * strafe,
        .1 + lift * (.224 - .094 * step),
        side * (.216 * (1 - sqrt(move)) + .08 * (focus + lunge) * Number(close)) + travel * .35 * stride,
      )
      boot.rotation.set(lift * (.62 - .52 * step), side * (.23 - .15 * move) + .45 * strafe, 0)
      react(BOOT+j)
      solve(thigh, shin, boot, pole.set(side * (.26 + .18 * bendFocus) + bendStrafe * .54, 0, 1), true)
      feet[i].position.set(0,-.099,.064).applyQuaternion(boot.quaternion).add(boot.position)
      feet[i].quaternion.copy(boot.quaternion)

      const arm = joints[ARM + j], wrist = joints[WRIST + j], hand = joints[HAND + j]
      arm.position.set(side * (heavy ? .249 : fast ? .19 : .207), .516, 0)
        .applyQuaternion(torso.quaternion).add(torso.position)
      // Off-hand supports the front grip. In close combat the two arms move
      // opposite the feet before the raised wind-up and cross-body follow-through.
      if (!close) {
        const pitch = aim - .19 * (1 - focus) + .31 * kick
        const brace = i ? .115 : 0
        offset.set(-.12 + .057 * focus + .033 * i,
          .31 - .003 * i + .152 * focus + .064 * kick + .39 * sin(aim) + brace * sin(pitch) - .017 * sway,
          .416 + brace + .067 * focus - .119 * kick - .075 * move - .04 * sway)
        hand.rotation.set(-pitch, .025, -.16 + i * 1.27, 'YXZ')
        if (!i && firingPose) {
          const weight = focus*(1-kick)
          hand.position.copy(offset).add(torso.position).lerp(firingPose.position,weight)
          offset.copy(hand.position).sub(torso.position)
          hand.quaternion.slerp(firingPose.rotation,weight)
        }
      } else if (maul) {
        // For the heavy overhead arc, the off-hand rides the moving shaft.
        if (i === 0) {
          offset.set(-.163 + .354 * focus + .094 * lunge + .05 * sway,
            .144 + .456 * focus + .26 * lunge - .187 * follow + .026 * sway,
            .377 + .093 * lunge + .041 * arc)
          hand.rotation.set(-.58 - .90 * focus + .61 * lunge + .72 * follow,
            1.16 - 1.0 * focus - 1.06 * lunge, .88 + .14 * sway, 'YXZ')
        } else {
          const right = joints[HAND]
          offset.set(0, 0, .214).applyQuaternion(right.quaternion).add(right.position).sub(torso.position)
          hand.quaternion.copy(right.quaternion)
          hand.rotateZ(PI)
        }
      } else if (i === 0) {
        offset.set(-.344 - .17 * focus + .31 * lunge - .15 * arc + .28 * follow,
          .12 - .195 * step + .773 * focus + .31 * lunge - .116 * follow,
          .168 - .34 * step - .257 * focus + .58 * lunge + .19 * arc)
        hand.rotation.set(armed ? -1.03 - .49 * focus + 1.01 * lunge + .58 * follow : -.35,
          -.8 - .56 * focus + .83 * lunge + .93 * follow, .04 - .6 * focus, 'YXZ')
      } else {
        offset.set(.35 + .18 * focus + .16 * lunge, .14 - .193 * step + .31 * focus,
          .19 - .36 * step + .28 * focus - .39 * lunge)
        hand.rotation.set(-.46, -.2, -.58)
      }
      hand.position.copy(offset).add(torso.position)
      if (dead) {
        hand.position.set(.78 * side, h + .48 + .23 * fall + side*.12, .26 - .34 * fall)
      } else if (stun) {
        hand.position.lerp(offset.set(.79 * side, h + .69 * stun - .08 * stagger,
          -.09), ramp(stun + stagger))
      }
      react(HAND+j)
      pose?.({hand, i})
      solve(arm, wrist, hand, pole.set(side * (.39 + .28 * bendFocus + .26 * fall), -.89, -.6), false)
      // The sleeve head follows the shoulder but not the axial twist of
      // the arm, preventing it from rolling over during the support gesture.
      const cap = joints[CAP + i]
      cap.position.copy(arm.position)
      offset.subVectors(wrist.position, arm.position)
      const sleeveRoll = reaction ? torso.rotation.z : roll
      cap.rotation.set(-.82 * offset.z, .64 * torso.rotation.y, sleeveRoll * .47 + 1.5 * offset.x, 'YXZ')
    }
    for (const j of joints) j.updateMatrix()
    motion.value.set(time + id * .36, move, strafe, focus)
    if(reaction) motion.value.lerp(reaction.motion,1-blend)
    impact.value.set(max(stun ** 12 * .62, death ? .31 + .52 * death : 0), death)
  }
  animate()
  const pair = index => [joints[index],joints[index+SIDE]]
  const landmarks = {hip,head,knees:pair(SHIN),shoulders:pair(ARM),hands:pair(HAND)}
  return { root, socket, animate, feet, landmarks }
}
