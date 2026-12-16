import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, gear } from '../src/game.js'
import { createSentinel } from '../src/sentinels.js'
import { vec } from '../src/space.js'
import { skipOpening } from '../tools/fixture.js'

const idle={x:0,z:0}
const dt=1/144

function scene(kind='stream',boxes=[],spawns=[[0,0]]) {
  const events=[]
  const game=skipOpening(new Game({
    bounds:[12,12], start:[0,5], boxes, items:[], spawns,
    waves:[spawns.map((_,n)=>[n,kind,0])],
  },1,1,false,(name,data)=>events.push({name,data})))
  return {game,events,e:game.enemies[0]}
}

function collide(game,kind='mug',x=0) {
  const d=game.drop({kind,ammo:gear[kind].ammo},vec(x,1.25,.56),vec(0,0,-16),true)
  game.stepDrop(d,dt,dt)
  return d
}

test('blunt throws interrupt an armed actor and produce one catchable drop',()=>{
  for(const kind of Object.keys(gear).filter(k=>!['fists','saber','disc'].includes(k))) {
    const {game,e,events}=scene()
    Object.assign(e,{attack:.7,charge:.98,burst:2,stun:.23})
    game.item={kind,ammo:gear[kind].ammo}
    game.toss()
    // Feed the exact contact during an interrupted animation.
    game.release()
    const prop=game.drops.find(d=>d.thrown)
    prop.pos.set(0,1.35,.56)
    game.update(dt,idle)
    const hits=events.filter(({name})=>name==='disarm')
    assert.equal(hits.length,1,kind)
    assert.equal(e.kind,'fists')
    assert.equal(e.attack+e.charge+e.burst,0)
    assert.equal(e.dead,false)
    assert.equal(e.stun,1)
    const {loose}=hits[0].data
    assert.ok(loose.vel.y>0)
    assert.equal(game.target(),undefined)
    game.take()
    assert.equal(game.item.kind,'fists')
    game.evade({x:0,z:1})
    game.update(.18,idle)
    assert.equal(game.target()?.obj,loose)
    game.take()
    assert.equal(game.item.kind,'stream')
    assert.equal(game.catches,1)
    assert.equal(game.score,125)
  }
})

test('the stagger interrupts movement and attacks until recovery on world time',()=>{
  for (const hz of [30,60,120]) {
    const {game,e,events}=scene()
    collide(game)
    const duration=e.reel.duration
    for (let i=0;i<hz;i++) game.update(1/hz,idle)
    assert.ok(Math.abs(e.stun-(1-game.time/duration))<1e-8)
    assert.ok(e.pos.z<-.2)
    while (game.time<duration-.02) game.update(1/hz,{x:1,z:0})
    assert.ok(e.pos.z<-.43)
    assert.equal(e.charge+e.attack,0)
    assert.equal(events.some(({name})=>name==='enemyFire' || name==='enemySwing'),false)
    game.update(.18,{x:1,z:0})
    assert.equal(e.stun,0)
    assert.ok(!e.reel && e.speed>0)
  }
})

test('a heavy hit carries a ranger farther than a can and stops at solid cover',()=>{
  const distance=(kind,role,boxes)=>{
    const {game,e}=scene(role,boxes)
    collide(game,kind)
    game.update(.45,{x:1,z:0})
    return -e.pos.z
  }
  const full=distance('brick')
  assert.ok(full>distance('can')+.14)
  assert.ok(full>distance('brick','maul')+.07)
  const stopped=distance('brick','pulse',[[0,-.81,3,.3,2]])
  assert.ok(stopped>.25 && stopped<.30)
})

test('a bottle staggers visible neighbours, with cover blocking the burst',()=>{
  const {game}=scene('pulse',[[-1.1,0,.24,2,2]],[[0,0],[2.2,0],[-2.2,0],[4,0]])
  collide(game,'shard')
  assert.deepEqual(game.enemies.map(e=>e.kind),['fists','fists','pulse','pulse'])
  assert.ok(game.enemies[1].push.x>0)
  assert.equal(game.kills,0)
})

test('a second blunt throw staggers a disarmed actor without awarding a duplicate drop',()=>{
  const {game,e,events}=scene('maul')
  collide(game)
  assert.equal(e.life,2)
  const first=e.reel
  collide(game,'book')
  assert.ok(!e.dead && e.reel!==first && e.stun===1)
  assert.equal(e.life,2)
  assert.equal(game.kills,0)
  assert.equal(game.drops.filter(d=>d.kind==='maul').length,1)
  assert.equal(events.filter(ev=>ev.name==='disarm').length,1)
})

test('the head and shoulders recoil before the knee bend, with a bracing step and no foot slide',()=>{
  for (const kind of ['pulse','maul','saber']) {
    const {game,e}=scene(kind)
    const rig=createSentinel(e.type)
    const render=()=>{
      rig.root.position.copy(e.pos)
      rig.root.rotation.y=e.gait.yaw
      rig.animate({...e,armed:e.kind!=='fists',melee:!!gear[e.kind].range})
    }
    render()
    const {head,hip,hands}=rig.landmarks
    const rest=hip.position.y, lead=hands[0].position.clone()
    collide(game,'brick',.18)
    render()
    assert.ok(hands[0].position.distanceTo(lead)<1e-6)
    let headMin=Infinity,hipMin=Infinity,peak=0,low=0,lift=0
    const last=[]
    for(let i=1;e.reel && i<160;i++) {
      game.update(dt,{x:1,z:0})
      render()
      if(head.position.z<headMin) { headMin=head.position.z;peak=i }
      if(hip.position.y<hipMin) { hipMin=hip.position.y;low=i }
      for(const [j,foot] of e.gait.feet.entries()) {
        const pos=rig.feet[j].getWorldPosition(vec())
        lift=Math.max(lift,pos.y)
        if (foot.planted && last[j]) assert.ok(last[j].distanceTo(pos)<.002,kind+' boot '+j+' at '+i)
        last[j]=foot.planted ? pos : null
      }
    }
    assert.ok(headMin<-.135 && peak<low && low>24,kind)
    assert.ok(hipMin<rest-.135 && hip.position.y>hipMin+.12)
    assert.ok(lift>.065)
  }
})

test('the catch prompt appears only after moving into reach and stays clear after pickup',()=>{
  const {game,e}=scene()
  game.look(.15,0)
  game.toss()
  game.update(.24,idle)
  const outgoing=game.drops.find(d=>d.playerThrown)
  assert.ok(outgoing.thrown && !outgoing.grace)
  assert.equal(game.target(),undefined)
  game.take()
  assert.equal(game.item.kind,'fists')
  for(let i=0;i<600 && e.kind!=='fists';i++) game.update(1/60,idle)
  game.update(.38,idle) // Let the rebound and the rising item diverge.
  assert.equal(e.kind,'fists')
  assert.equal(game.target(),undefined)
  game.evade({x:0,z:1})
  game.update(.18,idle)
  const target=game.target()
  assert.equal(target.action,'Catch')
  assert.equal(target.obj.kind,'stream')
  assert.ok(Math.abs(target.obj.pos.x-outgoing.pos.x)>.25)
  assert.equal(target.obj.playerThrown,false)
  assert.ok(target.obj.vel.y>0 && outgoing.vel.y<0)
  game.take()
  assert.equal(game.catches,1)
  assert.equal(game.target(),undefined)
  assert.equal(game.item.kind,'stream')
})

test('E checks current 3D catch range again even after a prompt was shown',()=>{
  const {game}=scene()
  const held=game.item
  const d=game.drop({kind:'pulse',ammo:2},game.eye.add(vec(0,0,-1.5)),vec())
  assert.equal(game.target()?.obj,d)
  d.pos.z-=.01
  game.take()
  assert.equal(game.target(),undefined)
  assert.equal(game.item,held)
  assert.equal(game.catches,0)
  d.pos.copy(game.eye).add(vec(0,1.3,-1))
  assert.equal(game.target(),undefined)
  d.pos.y-=.4
  assert.equal(game.target()?.action,'Catch')
  game.take()
  assert.equal(game.item.kind,'pulse')
  assert.equal(game.catches,1)
})

test('a nearby item cannot be caught through intact cover',()=>{
  const {game}=scene('stream',[[0,4.4,3,.1,2.4]])
  game.drop({kind:'pulse',ammo:2},game.eye.add(vec(0,0,-1.25)),vec())
  assert.equal(game.target(),undefined)
  game.take()
  assert.equal(game.catches,0)
})

test('a stagger over the edge of a raised floor keeps falling after the horizontal push fades',()=>{
  const {game,e}=scene('pulse',[[0,1,6,2,3.5]],[[0,0,3.5]])
  const d=game.drop({kind:'brick',ammo:1},vec(0,4.85,.56),vec(0,0,-16),true)
  game.stepDrop(d,dt,dt)
  assert.ok(e.reel)
  for (let i=0;i<118;i++) game.stepEnemy(e,dt,dt)
  assert.equal(e.pos.y,0)
  assert.equal(e.vy,0)
  assert.ok(e.stun>0)
})
