import { skipOpening } from '../tools/fixture.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector2 } from 'three/webgpu'
import { Game } from '../src/game.js'
import { maps } from '../src/levels.js'
import { createHands } from '../src/relics.js'
import { createSentinel } from '../src/sentinels.js'
import { enemyPose, enemyShot, focusDistance, tips } from '../src/shot.js'
import { vec } from '../src/space.js'
import { verticalFov } from '../src/view.js'

const ranged = ['pulse', 'stream', 'scatter', 'lance']
const screens = [[1920,1080],[1600,1200],[2520,1080],[1080,1920]]
function close(a,b,tolerance=1e-7) {
  assert.ok(Math.abs(a-b) < tolerance, `${a} differs from ${b} by ${Math.abs(a-b)}`)
}

test('rest, upward kick and recovery at the reference aspect', () => {
  const camera = new PerspectiveCamera(verticalFov,16/9,.01,6)
  close(verticalFov,60)
  close(360/Math.PI*Math.atan(Math.tan(verticalFov*Math.PI/360)*camera.aspect),91.49,.01)
  const hands=createHands()
  camera.add(hands.root)
  hands.equip('pulse')
  function sample(dt) {
    hands.update(dt,{depth:5})
    const p=hands.tip.getWorldPosition(vec()).project(camera)
    return new Vector2(.5+.5*p.x,.5-.5*p.y)
  }
  const rest=sample(1)
  close(rest.x,.595,.015)
  close(rest.y,.60,.022)
  hands.play('fire')
  const kick=sample(.052)
  close(kick.x,.68,.045)
  close(kick.y,.35,.045)
  close(rest.distanceTo(sample(.36)),0)
})

test('first-person axis meets the central tracer to within 0.01 screen pixels', () => {
  const hands=createHands()
  for (const [width,height] of screens) {
    const aspect=width/height
    const lens=new PerspectiveCamera(verticalFov,aspect,.01,6)
    lens.add(hands.root)
    const camera=new PerspectiveCamera(verticalFov,aspect,.045,180)
    function pixel(p,cam) {
      p.project(cam)
      return new Vector2((1+p.x)*width/2,(1-p.y)*height/2)
    }
    for (const kind of ranged) {
      let launch
      const game=new Game(maps[0],0,1,false,(name,data)=>{
        if (name==='fire') launch=data.shot
      })
      game.viewport(aspect)
      game.item={kind,ammo:3}
      game.pitch=.14
      game.yaw=.41
      hands.equip(kind)
      hands.update(.7,{depth:focusDistance(game)})
      game.attack()
      // The world camera continues to move between input and render.
      camera.position.copy(game.eye).add(vec(.022,.003,0))
      camera.rotation.set(game.pitch+.012,game.yaw-.015,.017,'YXZ')
      camera.updateMatrixWorld()
      hands.play('fire')
      hands.update(1/60,{launch,camera})
      const tip=hands.tip.getWorldPosition(vec())
      const axis=vec(0,0,-1).transformDirection(hands.tip.matrixWorld)
      close(tip.clone().applyMatrix4(camera.matrixWorld).distanceTo(launch.source),0)
      close(axis.clone().transformDirection(camera.matrixWorld).dot(launch.dir),1)
      const base=pixel(tip.clone().addScaledVector(axis,-.16),lens)
      const line=pixel(tip,lens).sub(base).normalize()
      for (let i=0;i<5;i++) {
        game.stepBolt(launch,1/120)
        const point=pixel(launch.pos.clone(),camera)
        close(line.cross(point.sub(base)),0,.01)
      }
    }
  }
})

test('opponent wrist stays aligned through the transition from aim to release', () => {
  const actor=createSentinel()
  for (const kind of ranged) for (const height of [-3,1.23,4]) {
    const e={kind,pos:vec(5,0,-4)}, target=vec(-2,height,1)
    const offset=target.clone().sub(e.pos)
    const firingPose=enemyPose(kind,offset)
    const {source,axis}=enemyShot(e,target)
    actor.root.position.copy(e.pos)
    actor.root.rotation.y=Math.atan2(offset.x,offset.z)
    for (const attack of [0,1]) {
      actor.animate({charge:1-attack,attack,armed:true,melee:false,firingPose})
      const tip=actor.socket.localToWorld(vec(...tips[kind]))
      close(tip.distanceTo(source),0)
      close(vec(0,0,-1).transformDirection(actor.socket.matrixWorld).dot(axis),1)
      close(target.clone().sub(source).normalize().dot(axis),1)
    }
  }
})

test('catch preserves the pickup transform, settles into the hand and releases without a wrist snap', () => {
  const hands=createHands()
  hands.equip('pulse')
  hands.update(1,{})
  const incoming={
    position:vec(-.65,-.43,-2.08),
    rotation:hands.item.quaternion.clone().setFromAxisAngle(vec(0,1,0),1.2),
    scale:vec(1.2,1.2,1.2),
  }
  const wrist=hands.tip.parent.parent
  const rest=wrist.position.clone()
  hands.equip('saber','catch',incoming)
  hands.play('catch')
  hands.update(0,{})
  close(wrist.position.distanceTo(rest),0)
  close(hands.item.getWorldPosition(vec()).distanceTo(incoming.position),0)
  close(hands.item.getWorldQuaternion(incoming.rotation.clone()).angleTo(incoming.rotation),0)
  close(hands.item.getWorldScale(vec()).distanceTo(incoming.scale),0)
  for (let i=0;i<60;i++) hands.update(1/120,{})
  close(hands.item.position.length(),0)
  close(hands.item.scale.distanceTo(vec(1,1,1)),0)
  const before=wrist.position.clone()
  hands.equip('fists','throw')
  hands.play('throw')
  hands.update(0,{})
  close(wrist.position.distanceTo(before),0)
})

test('close cover and actors shorten the launch without pushing the grip through the camera', () => {
  const hands=createHands()
  const camera=new PerspectiveCamera(verticalFov,16/9,.045,180)
  const lens=new PerspectiveCamera(verticalFov,16/9,.01,6)
  lens.add(hands.root)
  for (const actor of [true,false]) {
    let launch
    const game=new Game(maps[0],0,1,false,(name,data)=>{
      if (name==='fire') launch={...data.shot,scale:data.scale}
    })
    skipOpening(game)
    const p=game.pos.clone().addScaledVector(game.dir,.72)
    if (actor) game.enemies[0].pos.copy(p)
    else game.space.solids=[...game.space.solids,[p.x,p.z,3,.12,3]]
    game.item={kind:'lance',ammo:2}
    camera.position.copy(game.eye)
    camera.updateMatrixWorld()
    hands.equip('lance')
    hands.update(1,{depth:focusDistance(game)})
    const rest=hands.tip.getWorldPosition(vec()).project(lens)
    game.attack()
    hands.play('fire')
    hands.update(1/60,{launch,camera})
    const tip=hands.tip.getWorldPosition(vec())
    const pixel=tip.clone().project(lens)
    close(pixel.x,rest.x)
    close(pixel.y,rest.y)
    close(tip.applyMatrix4(camera.matrixWorld).distanceTo(launch.source),0)
    assert.ok(launch.source.distanceTo(game.eye)<.66)
    for (let i=0;i<6 && !launch.remove;i++) game.stepBolt(launch,1/144)
    if (actor) assert.ok(launch.hit.has(game.enemies[0].id))
    else assert.equal(launch.remove,true)
  }
})

test('turn inertia is independent of input sampling frequency and resets on restart', () => {
  const track = hz => {
    const hands=createHands()
    hands.equip('pulse')
    hands.update(.6,{})
    const palm=hands.root.getObjectByName('right palm')
    const positions=[]
    for (const swayX of [1,-1,0]) {
      for (let i=0;i<hz/5;i++) hands.update(1/hz,{swayX})
      positions.push(palm.position.clone())
    }
    hands.equip('pulse')
    hands.update(.6,{})
    positions.push(palm.position.clone())
    return positions
  }
  const reference=track(60)
  assert.ok(reference[0].x<reference[3].x && reference[1].x>reference[3].x)
  for (const hz of [30,120,240]) {
    track(hz).forEach((p,i)=>close(reference[i].distanceTo(p),0))
  }
})

for (const [dashTime,dt,yaw] of [[.072,.034,0],[.128,.065,0],[0,.024,.53]]) {
  test('hands remain in frame after '+(dashTime ? 'a '+dashTime+' s dash' : 'an abrupt camera turn'), () => {
    const hands=createHands()
    const camera=new PerspectiveCamera(verticalFov,16/9,.045,180)
    const lens=new PerspectiveCamera(verticalFov,16/9,.01,6)
    lens.add(hands.root)
    let launch
    const game = new Game(maps[0],0,1,false,(name,data)=>{
      if (name==='fire') launch={...data.shot,scale:data.scale}
      hands.play(name)
    })
    hands.equip('pulse')
    hands.update(1,{})
    const idle={x:0,z:0}
    if (dashTime) {
      game.evade({x:0,z:1})
      game.update(dashTime,idle)
      hands.update(dashTime,{slide:game.slide})
    }
    game.attack()
    game.look(yaw,0)
    game.update(dt,idle)
    camera.position.copy(game.eye)
    camera.rotation.set(game.pitch,game.yaw,0,'YXZ')
    camera.updateMatrixWorld()
    const source=launch.source.clone()
    for (let i=0;i<8;i++) {
      hands.update(i ? 1/60 : dt,{camera,slide:game.slide,launch:i ? undefined : launch})
      const pixel=hands.tip.getWorldPosition(vec()).project(lens)
      assert.ok(Math.abs(pixel.x)<1 && Math.abs(pixel.y)<1 && Math.abs(pixel.z)<1,
        'frame '+i+' out of bounds '+pixel.toArray())
    }
    close(launch.source.distanceTo(source),0)
  })
}

test('the opening near miss starts on the posed character and travels its entire route', () => {
  const g=new Game(maps[0],0,1,false)
  g.update(5,{x:0,z:0})
  const [shot]=g.bolts, e=g.enemies.find(e=>e.flyby)
  const actor=createSentinel(e.type)
  actor.root.position.copy(e.pos)
  actor.root.rotation.y=e.gait.yaw
  actor.animate({...e,armed:true,melee:false,firingPose:enemyPose(e.kind,e.flyby.clone().sub(e.pos))})
  const tip=actor.socket.localToWorld(vec(...tips[e.kind]))
  close(shot.age,0)
  close(shot.pos.distanceTo(tip),0)
  close(vec(0,0,-1).transformDirection(actor.socket.matrixWorld).dot(shot.dir),1)
})
