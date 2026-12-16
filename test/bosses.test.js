import test from 'node:test'
import assert from 'node:assert/strict'
import { bossFor, bosses, counterTime } from '../src/bosses.js'
import { itinerary, tutorial } from '../src/itinerary.js'
import { guardCooldown } from '../src/game.js'
import { Take } from '../src/replay.js'
import { up, vec } from '../src/space.js'

const idle={x:0,z:0}
function shortTake(index,stage=0,last=[]) {
  const tape=new Take(index,1,false,false,stage)
  tape.options[0]={...tape.options[0],checkpoints:null,waves:[[],[],last]}
  return tape
}
function arrive(index,stage=0,skip=true) {
  const events=[]
  const g=shortTake(index,stage).create(name=>events.push(name))
  g.update(.03,idle)
  assert.ok(g.intro)
  if(skip) g.skipIntro()
  return {g,events}
}

test('every third campaign stop has a finale including direct selection and Shuffle',()=>{
  const schedule=[]
  for(let stage=0;stage<3;stage++) for(const [n,map] of itinerary.entries()) {
    const id=bossFor(map,stage)
    assert.equal(!!id,n%3===2)
    if(id) {
      schedule.push(id)
      assert.equal(new Take(map,0,false,true,stage).create().finale,id)
    }
  }
  assert.deepEqual(schedule,['tank','counter','twins','ghost','breaker','vault','drummer','duet','king'])
  assert.equal(bossFor(tutorial,1),undefined)
  for(const t of [new Take(tutorial),new Take(3,1,true,false)]) assert.equal(t.create().finale,undefined)
})

test('pending and live regulars hold the cut, then the last fracture plays before the reveal',()=>{
  const events=[]
  const g=shortTake(3,0,[[0,'pulse',0]]).create(n=>events.push(n))
  g.update(2,idle)
  assert.equal(g.pending.length,1)
  assert.ok(!g.boss)
  g.update(3.1,idle)
  assert.equal(g.remaining,1)
  assert.ok(!g.boss)
  g.hit(g.enemies[0],g.dir)
  g.update(.14,idle)
  assert.ok(!g.intro)
  g.update(.35,idle)
  assert.equal(g.intro.id,'tank')
  assert.equal(g.next,null)
  assert.deepEqual(events.filter(n=>['kill','clear','bossIntro'].includes(n)),['clear','clear','kill','clear','bossIntro'])
})

test('intro locks inputs, carries health and inventory, and hands off the same two actors',()=>{
  const {g,events}=arrive(8,0,false)
  const actors=g.intro.actors.slice(), origin=g.pos.clone(), yaw=g.yaw
  const held={...g.item}
  g.life=1
  g.attack()
  g.kick()
  g.toss()
  g.jump()
  g.look(2,1)
  g.evade({x:1,z:0})
  g.hurt(g.pos)
  g.update(4.8,{x:1,z:1,fire:true})
  assert.deepEqual(g.item,held)
  assert.deepEqual(g.pos,origin)
  assert.equal(g.yaw,yaw)
  assert.equal(g.life,1)
  assert.equal(g.remaining,0)
  assert.equal(g.bolts.length,0)
  assert.equal(g.next,null)
  g.update(.2,idle)
  assert.equal(g.intro,null)
  assert.ok(g.invuln>0)
  assert.equal(g.remaining,2)
  for(const [i,a] of actors.entries()) assert.equal(g.enemies[i],a)
  assert.ok(actors[0].pos.distanceTo(actors[1].pos)>1)
  g.hit(actors[0],g.dir)
  g.hit(actors[1],g.dir)
  assert.equal(g.remaining,2)
  assert.equal(g.boss.marks,2)
  // Exercise the original post-guard handoff and clear independently.
  g.boss.marks=g.boss.counter=0
  g.hit(actors[0],g.dir)
  g.update(1.4,idle)
  assert.equal(g.remaining,1)
  assert.equal(g.next,null)
  g.hit(actors[1],g.dir)
  g.update(1.4,idle)
  assert.equal(g.finished,'won')
  assert.deepEqual(events.filter(n=>n.startsWith('boss')),['bossIntro','bossFight','bossClear'])
})

test('skipping an entrance is replayable and cannot duplicate the cast',()=>{
  const tape=shortTake(8,0)
  const g=tape.create()
  tape.record(g,2.3,idle)
  assert.ok(g.intro)
  tape.apply(g,'skipIntro')
  tape.apply(g,'skipIntro')
  tape.record(g,.15,idle)
  const reader=tape.playback()
  assert.ok(reader.advance(6).complete)
  assert.equal(g.remaining,2)
  assert.deepEqual(reader.game.enemies.map(e=>e.pos),g.enemies.map(e=>e.pos))
  assert.equal(reader.game.yaw,g.yaw)
  assert.equal(reader.game.intro,null)
})

test('all nine reveals can move to the alternate door if the player is in the way',()=>{
  for(const index of [3,2,8]) for(let stage=0;stage<3;stage++) {
    const {g}=arrive(index,stage,false)
    const other=shortTake(index,stage).create()
    other.pos.copy(g.intro.end)
    other.update(.03,idle)
    assert.notEqual(other.intro.entry.key,g.intro.entry.key)
    other.skipIntro()
    assert.equal(other.remaining,bosses[g.finale].cast.length)
    for(const actor of other.enemies) {
      assert.ok(other.pos.distanceTo(actor.pos)>3)
      assert.ok(other.space.clear(up(actor.pos,.38),up(actor.pos,1.5),.32))
    }
  }
})

test('Tank armor stays intact and one volley removes at most one of three segments',()=>{
  const {g}=arrive(3)
  const [e]=g.enemies
  g.boss.marks=0 // isolate the permanent armor beneath the gold guard
  for(const life of [3,2,1]) {
    g.hit(e,g.dir,5,'',{zone:'coat'})
    assert.equal(e.life,life)
    g.hit(e,g.dir,5,'',{zone:'shirt'})
    g.hit(e,g.dir,5,'',{zone:'head'})
    assert.equal(e.life,life-1)
    assert.equal(e.dead,life===1)
    g.time+=.25
  }
})

test('Counter recovers early while King has both a tracked guard and permanent armor',()=>{
  for(const [index,stage,king] of [[2,0,false],[8,2,true]]) {
    const {g}=arrive(index,stage)
    const [e]=g.enemies
    const contact=up(e.pos,1.3).add(vec(.12,0,.32))
    assert.equal(g.deflect(e,contact,g.dir,true),true)
    assert.equal(g.deflect(e,contact,g.dir,true),false)
    assert.equal(e.armored,king)
    assert.ok(king ? e.guard===guardCooldown : e.guard<guardCooldown*.5)
    g.update(.05,idle)
    if(king) {
      assert.ok(e.shield.weight>.9 && Number.isFinite(e.shieldYaw))
      g.boss.marks=0 // isolate the permanent armor beneath the gold guard
      g.hit(e,g.dir,1,'',{zone:'coat'})
      assert.equal(e.life,1)
      g.hit(e,g.dir,1,'',{zone:'head'})
      assert.equal(e.dead,true)
    } else {
      g.stepEnemy(e,.7,.7)
      assert.equal(g.deflect(e,contact,g.dir,true),true)
    }
  }
})

test('Ghost advances on double time at rest without accelerating the rest of the world',()=>{
  const {g}=arrive(3,1)
  const [e]=g.enemies
  const before=e.wait
  const elapsed=g.update(.25,idle)
  assert.ok(Math.abs(elapsed-.25*g.restRate)<1e-7)
  assert.ok(Math.abs(before-e.wait-2*elapsed)<1e-7)
})

test('gold guard protects every finale from an opening sweep, disarms and contact chains',()=>{
  for(const id of Object.keys(bosses)) {
    const g=shortTake(2).create()
    g.finale=id
    g.update(.03,idle)
    g.skipIntro()
    const e=g.enemies[0], kind=e.kind
    g.pos.copy(e.pos).add(vec(0,0,1.3))
    g.yaw=0
    assert.notEqual(g.target()?.action,'Disarm')
    if(e.armored) {
      g.hit(e,g.dir,1,'',{zone:'coat'})
      assert.equal(g.boss.marks,3)
    }
    for(const actor of g.enemies) {
      const point=up(actor.pos,1.3)
      g.hit(actor,g.dir,5,'Cleave',{zone:'shirt',pos:point})
      g.stagger(actor,g.dir,'kick',point)
      g.thrownHit(actor,{kind:'brick',pos:point},g.dir)
      assert.ok(!actor.dead && !actor.knockdown && !actor.stun,id)
    }
    assert.equal(e.kind,kind)
    assert.equal(g.boss.marks,2)
    assert.equal(g.boss.counter,counterTime)
    const elapsed=g.update(.3,idle)
    assert.ok(Math.abs(g.boss.counter-(counterTime-elapsed))<1e-6)
  }
})

test('one opening per guard mark, with a separate reward for a timed reversal',()=>{
  const {g}=arrive(2)
  const e=g.enemies[0]
  g.hit(e,g.dir)
  g.hit(e,g.dir,2,'Reversal')
  assert.equal(g.boss.marks,2)
  g.update(1.65,{x:1,z:0})
  assert.ok(g.boss.counter>0)
  g.hit(e,g.dir)
  assert.equal(g.boss.marks,2)
  g.hit(e,g.dir,2,'Reversal')
  assert.equal(g.boss.marks,1)
})

test('camping in a ranged boss’s personal space draws a visible, avoidable response',()=>{
  for (const dodge of [false,true]) {
    const {g}=arrive(2)
    const e=g.enemies[0]
    g.pos.copy(e.pos)
    g.pos.z+=.8
    e.wait=0
    g.invuln=0
    g.stepEnemy(e,.3,.3)
    assert.ok(e.check && e.charge>0)
    assert.equal(g.life,2)
    if(dodge) g.pos.z+=3
    g.stepEnemy(e,.4,.4)
    assert.equal(g.life,dodge?2:1)
  }
})

test('every living miniboss keeps its gear after guard break and drops it exactly once on defeat',()=>{
  for(const id of Object.keys(bosses)) {
    const g=shortTake(2).create()
    g.finale=id
    g.update(.03,idle)
    g.skipIntro()
    g.boss.marks=0
    // Isolate the actors from regular pickups and test each Twin separately.
    g.drops=[]
    for (const actor of g.boss.actors) {
      const kind=actor.kind
      g.pos.copy(actor.pos).add(vec(0,0,1.3))
      g.yaw=g.pitch=0
      assert.notEqual(g.target()?.action,'Disarm',id)
      g.take()
      assert.equal(actor.kind,kind)
      const point=up(actor.pos,1.2)
      g.thrownHit(actor,{kind:'brick',pos:point},g.dir)
      assert.ok(actor.reel && actor.stun,id)
      g.stagger(actor,g.dir,'punch',point)
      assert.ok(actor.knockdown,id)
      assert.equal(actor.kind,kind)
      assert.equal(actor.gold,id)
      assert.equal(g.drops.length,0)
      assert.equal(g.score,0)
      for(let n=0;n<4;n++) {
        g.hit(actor,g.dir,1,'',{zone:'shirt'})
        g.time+=.3
      }
      assert.ok(actor.dead,id)
      assert.equal(g.drops.length,1)
      assert.equal(g.drops[0].kind,kind)
      assert.equal(g.drops[0].gold,id)
      g.drops=[]
      g.score=0
    }
  }
})
