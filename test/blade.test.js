import assert from 'node:assert/strict'
import test from 'node:test'
import { Game, bladeReach, boltSpeed, gear } from '../src/game.js'
import { bladeContact, bladeDuration } from '../src/motion.js'
import { vec } from '../src/space.js'
import { skipOpening } from '../tools/fixture.js'

const idle={x:0,z:0}
const rad=degrees=>degrees*Math.PI/180
function lane(props=[]) {
  const events=[]
  const g=skipOpening(new Game({start:[0,4],bounds:[10,10],boxes:[],props,items:[],
    spawns:[[0,-5]],waves:Array(3).fill([[0,'pulse',0]])},1,1,false,
    (name,data)=>events.push({name,data})))
  const [e]=g.enemies
  e.wait=10
  g.item={kind:'saber',ammo:Infinity}
  const incoming=(z=1.24,x=0)=>g.bolt(g.eye.add(vec(x,-.23,-z)),vec(0,0,1),'pulse',true,e.id)
  return {g,e,incoming,events}
}

test('blade contact samples the live camera and approaching bolts at extension',()=>{
  const {g,incoming,events}=lane()
  const near=incoming(1.3), far=incoming(2.5)
  const leaving=incoming(1)
  leaving.dir.negate()
  const behind=incoming(-.8)
  const flank=incoming(.1,1)
  g.yaw=rad(30)
  g.attack()
  g.update(bladeContact-.001,idle)
  assert.ok(near.hostile && !g.parries)
  const point=near.pos.clone()
  g.yaw=0
  g.update(.001,idle)
  assert.ok(near.reflected && !near.hostile && near.dir.z===-1)
  assert.equal(near.speed,boltSpeed)
  assert.ok(near.source.distanceTo(point)<.01)
  assert.equal(g.parries,1)
  assert.deepEqual(events.map(e=>e.name).filter(n=>n!=='near'),['swing','parry'])
  assert.deepEqual(events.at(-1).data.pos,near.source)
  for(const other of [far,leaving,behind,flank]) assert.ok(other.hostile)
})

test('the blade cannot reach beyond the radius or through cover',()=>{
  const {g,incoming}=lane()
  for(const distance of [bladeReach+.001,bladeReach-.001]) {
    const b=incoming(distance)
    b.pos.y=g.eye.y
    assert.equal(g.parry(3.5),Number(distance<bladeReach))
  }
  const blocked=lane([[0,3.55,4,.07,3,'glass']])
  const b=blocked.incoming(1)
  assert.equal(blocked.g.parry(3.5),0)
  assert.ok(b.hostile)
})

test('a tight return retraces the trajectory, wider yaw or pitch yields a harmless glance',()=>{
  for(const angle of [-30,-8,-5,0,5,8,30]) for(const axis of ['yaw','pitch']) {
    const {g,incoming,events}=lane()
    const b=incoming()
    g.attack()
    g[axis]=rad(angle)
    g.update(bladeContact,idle)
    const returned=Math.abs(angle)<=5
    assert.equal(!!b.reflected,returned,axis+' '+angle)
    assert.equal(events.at(-1).data.returned,Number(returned))
    assert.ok(!b.hostile)
    if(returned) {
      assert.ok(b.dir.distanceTo(vec(0,0,-1))<1e-8)
    } else {
      assert.ok(b.deflected && Math.abs(b.dir.x)>.6)
      for(let i=0;i<60 && !b.remove;i++) g.stepBolt(b,1/120)
      assert.ok(b.remove && g.kills===0 && g.life===g.maxLife)
    }
  }
})

test('each incoming volley retains its owner, including when the owner moves off-axis',()=>{
  const {g,e}=lane()
  g.volley(g.eye.add(vec(0,-.2,-1.2)),vec(0,0,1),'scatter',true,e.id)
  assert.ok(g.bolts.every(b=>b.attackerId===e.id))
  e.pos.x=5
  g.attack()
  g.update(bladeContact,idle)
  assert.equal(g.parries,5)
  assert.ok(g.bolts.every(b=>b.deflected && !b.reflected))
})

test('hits and misses spend the whole swing and a swap cannot reset recovery',()=>{
  for(const hit of [false,true]) {
    const {g,events,incoming}=lane()
    if(hit) incoming()
    g.attack()
    g.toss()
    assert.ok(!g.throwing && g.item.kind==='saber')
    g.update(bladeContact,idle)
    assert.equal(g.parries,Number(hit))
    const other=g.drop({kind:'saber',ammo:Infinity},g.eye.addScaledVector(g.dir,.55),vec())
    g.take()
    assert.ok(other.remove)
    g.update(bladeDuration-bladeContact-.002,idle)
    const late=incoming()
    g.attack()
    g.attack(true)
    g.kick()
    assert.ok(late.hostile && !g.punching && !g.kicking && !g.slicing)
    g.update(.002,idle)
    g.attack()
    assert.equal(events.filter(e=>e.name==='swing').length,2)
    assert.equal(g.slicing,bladeContact)
    assert.equal(gear.saber.delay,bladeDuration)
  }
})

test('at idle a level chest-high shot gives about one second to start a swing',()=>{
  for(const hz of [30,60,144]){
    // Sample start times along a shot's undisturbed 7% flight. The swing
    // itself advances the world faster, even without movement.
    const hits=[]
    for(let i=0;i<3*hz;i++){
      const {g:trial,incoming:shoot}=lane()
      const b=shoot(2-i*boltSpeed*.07/hz)
      b.pos.y=trial.eye.y-.39
      trial.attack()
      for(let j=0;j<Math.ceil(bladeContact*hz);j++)trial.update(1/hz,idle)
      if (b.reflected) hits.push(i)
    }
    assert.ok(hits.length/hz>=.95 && hits.length/hz<=1.18,hz+' Hz: '+hits.length/hz)
    assert.equal(hits.at(-1)-hits[0]+1,hits.length)
  }
})
