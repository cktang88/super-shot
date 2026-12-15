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
  const pos = [], joint = [], flow = [], chips = [], tint = []
  let pivot = HIP
  function tri(a,b,c,value=1) {
    const seed = (pos.length * .468232739) % 1
    const mid = [0,1,2].map(i => (a[i]+b[i]+c[i])/3000)
    for (const [x,y,z,t=0] of [a,b,c]) {
      chips.push(...mid,seed)
      joint.push(pivot)
      pos.push(x/1000,y/1000,z/1000)
      flow.push(t)
      tint.push(value*(.94+.11*seed))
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
  const width = heavy ? 248 : fast ? 177 : 200
  const neck = heavy ? 86 : 66
  const bulk = heavy ? 1.23 : fast ? .905 : .98
  const waist = heavy ? 193 : fast ? 147 : 157

  cut([[-84,104,89],[-27,waist+10,117],[75,waist,113],[112,waist,104]],10,.89)
  pivot = CHEST
  // The broad straight cut of the heavy and the gathered waist of the runner
  // use separate lower contours, with a common upper back and shoulders.
  const contours = heavy
    ? [[-52,217,152],[92,211,146],[264,213,151],[428,245,175],[501,246,150]]
    : fast
      ? [[27,145,103],[102,172,130],[163,168,117],[249,150,114],[416,width,138,8]]
      : [[14,waist+5,113],[172,waist,123],[271,waist+11,120,-6],[416,width,138,8]]
  cut([...contours,[532,width+18,122],[579,width-8,103,-9],
    [618,neck+30,89]],12)
  cut([[535,neck+39,88],[621,neck+13,73,15],[687,neck,70,31],[749,neck,71,54]],10,.87)
  if (!heavy && !fast) {
    // Two quiet lapel folds and a split hem identify the fitted jacket.
    for(const side of [-1,1]) {
      const low=[side*5,213,135], lapel=[side*149,486,117]
      const notch=[side*99,515,150], collar=[side*80,609,76]
      tri(low,lapel,notch,.89)
      tri(low,notch,[side*42,469,162],1.06)
      tri(notch,collar,[side*42,469,162],.94)
      tri(collar,[side*151,539,106],notch)
      let prev
      for (let i=0; i<3; i++) {
        const t=i/2, band=[]
        for(let j=0;j<=6;j++) {
          const u = j/6
          const a = .05 + (PI-.05)*u + .26*t*(1-u) - .13*(i%2)*sin(PI*u)
          const x = side*sin(a)*(171+58*t)
          const y = 219-335*t+39*t*t*cos(2*a)
          const z = cos(a)*(140+39*t)
          band.push([x,y,z,t*t])
        }
        if (prev) ribbon(band,prev,.96,false)
        prev=band
      }
    }
  } else if (fast) {
    // High, soft fold of a track jacket behind the jaw.
    cut([[493,99,74,-60],[561,153,112,-58],[638,135,101,-50],[705,98,81,-59]],9,.93)
  } else {
    cut([[523,120,119],[577,135,124],[673,105,95,-19]],9,.92)
  }

  // The whole front of the head is an uninterrupted plane from brow to jaw.
  // A staggered cheek line gives the planes a slight asymmetry in close-up.
  pivot = FACE
  const scale = heavy ? 1.08 : fast ? .96 : 1
  const skull = [
    [[-34,-135,86],[28,-138,87],[65,-109,41],[48,-91,-41],[-29,-88,-50],[-61,-111,37]],
    [[-34,-91,115],[47,-84,112],[81,-65,57],[76,-48,-62],[-52,-43,-81],[-88,-68,40]],
    [[-51,25,112],[48,-1,122],[94,5,48],[91,2,-56],[-74,11,-73],[-93,-9,63]],
    [[-49,83,87],[61,64,96],[94,62,16],[65,69,-85],[-57,76,-95],[-95,51,9]],
    [[-29,128,50],[42,120,54],[68,103,3],[38,114,-62],[-37,121,-65],[-69,94,-8]],
  ]
  const back = [[-3,-104,-34],[7,-83,-91],[-1,12,-117],[3,69,-109],[4,108,-79]]
  let prev
  for(let i=0;i<skull.length;i++) {
    skull[i].splice(4,0,back[i])
    const row=skull[i].map(v=>v.map(a=>a*scale))
    if(prev) ribbon(prev,row,1)
    if(!prev || i===skull.length-1) {
      const band=prev ? row : row.slice().reverse()
      const center=(prev ? [5,141,-14] : [0,-128,47]).map(a=>a*scale)
      for(let j=0;j<band.length;j++) tri(band[j],band[(j+1)%band.length],center)
    }
    prev=row
  }

  for(const s of [-1,1]) {
    const j=s===-1?0:SIDE
    const sleeve = rows=>cut(rows.map(([y,x,z,u=0,v=0])=>[y,x*bulk,z*bulk,u,v]))
    pivot = ARM+j
    sleeve([[-357,45,48],[-310,63,66],[-257,64,58,4],[-156,78,78,11],[-62,85,77],[46,69,71]])
    pivot = CAP+(s===-1?0:1)
    sleeve([[-118,66,72],[-39,85,91],[12,88,94],[52,70,75,-4,-8*s],[79,47,64,-6,-36*s]])
    pivot = WRIST+j
    sleeve([[-321,37,42],[-264,48,51],[-155,65,63],[-71,71,77],[-24,76,71],[43,52,53]])
    pivot = HAND+j
    cut([[-57,33,38],[-43,49,51],[29,52,54],[57,38,45]],8,.96)
    for(let i=0;i<4;i++) {
      const y=i*24-49
      cut([[y,37,15,43],[y+9,44,22,45,3*s],[y+24,39,18,42,3*s]],8,.96,.27)
    }
    cut([[-21,17,22,18,-42*s],[14,24,26,34,-41*s],[44,18,20,22,-37*s]],7)
    const leg = rows=>cut(rows.map(([y,x,z,a=0])=>[y,x*(heavy?1.18:1),z*(heavy?1.18:1),a]),10,.97)
    pivot = THIGH+j
    leg([[-502,44,57],[-449,71,78,7],[-361,73,78,8],[-228,87,94,6],[-74,105,101],[62,87,90]])
    pivot = SHIN+j
    leg([[-422,59,62],[-386,64,76],[-287,57,71,-7],[-173,73,80,-12],[-89,73,74,-7],[-25,70,76,6],[51,60,65]])
    pivot = BOOT+j
    cut([[-99,67,146,65],[-75,75,156,62],[-46,74,147,59],[-21,66,119,36],[33,58,68],[76,53,61]],10,.87,.51)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos,3))
  geometry.setAttribute('part', new THREE.Float32BufferAttribute(joint,1))
  geometry.setAttribute('sway', new THREE.Float32BufferAttribute(flow,1))
  geometry.setAttribute('cutValue', new THREE.Float32BufferAttribute(tint,1))
  geometry.setAttribute('chip', new THREE.Float32BufferAttribute(chips,4))
  geometry.computeVertexNormals()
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
    const dark = vec3(.335,.004,.062)
    const mid = vec3(.831,.012,.041)
    const high = vec3(1.025,.164,.11)
    const value = attribute('cutValue','float')
    const c = mix(dark,mid,smoothstep(-.68,.155,key)).toVar()
    c.assign(mix(c,high,smoothstep(.12,.745,key)))
    c.mulAssign(value)
    // A broad reflected window on the key side and ruby bounce on the other.
    c.addAssign(vec3(.23,.29,.24).mul(smoothstep(.90,.995,glint)))
    c.addAssign(vec3(.59,.08,.025).mul(smoothstep(.075,.35,face).oneMinus()))
    c.addAssign(vec3(.35,.065,.028).mul(motion.w).mul(smoothstep(.07,.41,face).oneMinus()))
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
  root.add(mesh, joints[HAND])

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
  return { root, socket, animate }
}
