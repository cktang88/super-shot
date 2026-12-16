import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { skipOpening } from '../tools/fixture.js'

function launch(kind,{spawns=[[5,4]],boxes=[],pitch=0,target='stream'}={}) {
  const events=[]
  const game=skipOpening(new Game({
    bounds:[14,18], start:[0,8], boxes, items:[], spawns,
    waves:[spawns.map((_,i)=>[i,target,0])],
  },1,1,false,(name,data)=>events.push({name,data})))
  game.item={kind,ammo:1}
  game.pitch=pitch
  game.toss()
  game.release()
  const d=game.drops.find(d=>d.thrown)
  const start=d.pos.clone()
  // Isolate world-time flight. Actors stay fixed except where a test
  // explicitly introduces a second contact on the return path.
  function advance(seconds,hz=144) {
    for(let i=0;i<Math.round(seconds*hz) && !d.remove && !d.ground;i++)
      game.stepDrop(d,1/hz,1/hz)
  }
  return {game,events,d,start,advance}
}

test('both edges finish an armed actor, with one release of the carried item',()=>{
  for(const kind of ['disc','saber']) for(const target of ['stream','maul']) {
    const {game,events,d,advance}=launch(kind,{target,spawns:[[0,3]]})
    advance(1)
    assert.equal(game.kills,1,kind)
    assert.equal(events.filter(e=>e.name==='kill').length,1)
    assert.equal(events.filter(e=>e.name==='disarm').length,0)
    assert.equal(game.drops.filter(drop=>drop.kind===target).length,1)
    if(kind==='saber') {
      advance(1)
      assert.ok(d.ground && !d.remove && !d.thrown)
      const loot=game.drops.find(drop=>drop.kind===target)
      for(let i=0;i<144 && !loot.ground;i++) game.stepDrop(loot,1/144,1/144)
      game.pos.copy(game.enemies[0].pos)
      game.pitch=-1.41
      game.take()
      assert.equal(game.item.kind,'saber')
    }
  }
})

test('one flight cannot count twice against armor, even on the return path',()=>{
  for(const kind of ['disc','saber']) {
    const {game,events,advance,d}=launch(kind,{spawns:[[0,3]]})
    const actor=game.enemies[0]
    actor.armored=true
    // Hold the line below the shirt and isolate the outbound contact.
    d.pos.set(0,1,4)
    d.vel.set(0,0,-6)
    advance(3)
    assert.equal(actor.armored,true)
    assert.equal(actor.life,1)
    assert.equal(actor.kind,'stream')
    assert.equal(events.filter(e=>e.name==='armor').length,1)
    assert.equal(game.kills,0)
  }
})

test('the disc can cross a second actor on return but stops short of the blade range',()=>{
  const {game,d,advance,start,events}=launch('disc',{spawns:[[0,3],[0,-1],[4,4]]})
  advance(.66)
  assert.ok(d.returning && d.turnAt<.65)
  assert.ok(start.z-d.pos.z>3 && start.z-d.pos.z<5)
  assert.equal(game.kills,1)
  game.enemies[2].pos.set(0,0,5.3)
  advance(2)
  assert.equal(game.kills,2)
  assert.equal(game.enemies[1].dead,false)
  assert.equal(events.find(e=>e.name==='kill' && e.data.enemy===game.enemies[2]).data.style,'Return')
  assert.equal(game.item.kind,'disc')
  const blade=launch('saber',{spawns:[[0,-1]]})
  blade.advance(2)
  assert.equal(blade.game.kills,1)
})

test('a wall reverses the disc early without skipping animation or replacing a new item',()=>{
  const {game,d,advance}=launch('disc',{boxes:[[0,5,5,.2,3]],spawns:[[0,4]]})
  game.item={kind:'mug',ammo:1}
  advance(.5)
  assert.ok(d.returning && d.vel.z>0)
  assert.ok(Math.abs(d.age-.5)<1e-8)
  assert.ok(d.pos.z>5)
  advance(2)
  assert.equal(game.kills,0)
  assert.equal(game.item.kind,'mug')
  assert.equal(game.catches,0)
  assert.ok(d.ground && !d.remove)
  assert.ok(game.pos.distanceTo(d.pos)<.65)
})

test('heavy props drop earlier and their arcs remain stable across update rates',()=>{
  const at=(kind,hz,pitch=0)=>{
    const {advance,d}=launch(kind,{pitch})
    advance(.8,hz)
    return d.pos
  }
  const light=at('can',144)
  for(const kind of ['brick','maul','lance','scatter']) {
    const baseline=at(kind,144)
    assert.ok(light.y-baseline.y>.4,kind)
    assert.ok(at(kind,144,.14).y-baseline.y>.5,kind)
    for(const hz of [30,60,120]) assert.ok(baseline.distanceTo(at(kind,hz))<.04,kind)
  }
})

test('disc locks the impact position once, then misses a sidestep or meets a player stepping back',()=>{
  for(const hz of [30,60,144]) for(const stepBack of [false,true]) {
    const {game,d,advance}=launch('disc',{spawns:[[0,3]]})
    game.pos.x=1.2
    while(!d.returning && d.age<1) advance(1/hz,hz)
    assert.ok(d.turnAt<.65 && game.kills===1)
    const point=d.pos.clone(), axis=game.eye.sub(point).normalize()
    game.pos.x=-1.5
    advance(.25,hz)
    assert.ok(d.pos.clone().sub(point).normalize().dot(axis)>.999999)
    if(stepBack) game.pos.x=1.2
    advance(.7,hz)
    assert.equal(game.catches,Number(stepBack))
    assert.equal(game.item.kind,stepBack?'disc':'fists')
    if(!stepBack) {
      assert.ok(d.pos.z>game.pos.z && d.vel.clone().normalize().dot(axis)>.999999)
      advance(4,hz)
      assert.ok(!d.remove && d.ground)
    }
  }
})

test('wall and range returns keep a straight line too',()=>{
  for(const boxes of [[],[[0,5,5,.2,3]]]) {
    const {game,d,advance}=launch('disc',{boxes})
    while(!d.returning && d.age<1) advance(1/144)
    const point=d.pos.clone(), axis=game.eye.sub(point).normalize()
    game.pos.x=3
    advance(1.2)
    assert.ok(d.pos.clone().sub(point).normalize().dot(axis)>.999999)
    assert.ok(!game.catches && d.pos.z>game.pos.z)
  }
})

test('reduced throw gravity preserves the light, medium and heavy arcs',()=>{
  for(const [kind,gravity] of [['can',1.2],['book',1.87],['brick',2.6]]) {
    const {d,start,advance}=launch(kind)
    const vy=d.vel.y
    advance(.5,120)
    assert.ok(Math.abs(d.pos.y-(start.y+vy*.5-gravity*.125))<.003,kind)
  }
})
