import test from 'node:test'
import assert from 'node:assert/strict'
import {events,rollEvents,compatible,eventOdds} from '../src/events.js'
import {Game,boltSpeed,dashCooldown,gear} from '../src/game.js'
import {Take} from '../src/replay.js'
import {tutorial} from '../src/itinerary.js'
import {vec} from '../src/space.js'

const idle={x:0,z:0}
const fixture={
  bounds:[12,12], boxes:[], start:[0,9],
  spawns:[[0,-4],[-3,0],[5,-6],[8,0]],
  items:[[0,7,'pulse'],[5,2,'saber'],[6,4,'mug']],
  waves:Array.from({length:3},()=>[[0,'pulse',0],[1,'saber',2,true,1]]),
}
const play=(...ids)=>new Game(fixture,1,1,false,undefined,false,undefined,ids)

test('90,000 rolls honor odds and risk limits, with no duplicate or contradictory pairs',()=>{
  const seen=new Set()
  for(let difficulty=0;difficulty<3;difficulty++) {
    let previous=-1
    for(let stage=0;stage<3;stage++) {
      let any=0,two=0,severity=0
      for(let seed=0;seed<10000;seed++) {
        const ids=rollEvents(seed,stage,difficulty)
        assert.ok(ids.length<=2)
        if(ids.length) any++
        if(ids.length===2) {
          two++
          assert.ok(compatible(...ids))
          assert.notEqual(events[ids[0]].group,events[ids[1]].group)
          assert.ok(events[ids[0]].risk+events[ids[1]].risk<=4)
        }
        for(const id of ids) {
          seen.add(id)
          severity+=events[id].risk
          if(difficulty===0) assert.ok(events[id].risk<3)
          if(difficulty===2) assert.notEqual(id,'echo')
        }
      }
      const [first,second]=eventOdds(stage,difficulty)
      assert.ok(Math.abs(any/100-first)<1.6)
      assert.ok(Math.abs(100*two/any-second)<2)
      assert.ok(severity>previous)
      previous=severity
    }
  }
  assert.deepEqual(seen,new Set(Object.keys(events)))
  assert.ok(seen.size>=15)
})

test('replay holds run modifiers and shuffled cast. Disabling events and rehearsal both suppress rolls',()=>{
  const take=new Take(6,2,false,true,2,true)
  take.seed=5
  const game=take.create()
  assert.deepEqual(game.events,['handsOff','pairs'])
  take.record(game,.04,idle)
  const playback=take.playback()
  playback.advance(.05)
  assert.deepEqual(playback.game.events,game.events)
  assert.deepEqual(playback.game.pending,game.pending)
  take.eventsEnabled=false
  assert.deepEqual(take.create().events,[])
  const lesson=new Take(tutorial,2,false,true,2,true)
  assert.ok(!lesson.eventsEnabled && !lesson.shuffle)
  assert.deepEqual(lesson.create().events,[])
})

test('exclusive equipment replaces starting, floor and incoming gear in all waves without changing the map',()=>{
  const original=structuredClone(fixture)
  for(const [id,kind] of [['scatter','scatter'],['pistols','pulse']]) {
    const g=play(id)
    assert.equal(g.item.kind,kind)
    assert.ok(g.drops.length && g.drops.every(d=>d.kind===kind))
    for(let wave=1;wave<=3;wave++){
      if(wave>1) g.startSection()
      assert.ok(g.pending.every(s=>s.kind===kind))
    }
  }
  assert.deepEqual(fixture,original)
  assert.deepEqual(play('brawl').pending.map(s=>s.kind),['saber','maul'])
})

test('restrictions cover secondary inputs, swaps and dry hands',()=>{
  const blade=play('blades')
  assert.equal(blade.item.kind,'saber')
  assert.ok(!blade.target())
  assert.ok(!blade.canTake('pulse') && blade.canTake('mug'))
  const hands=play('handsOff')
  hands.attack(true)
  hands.kick()
  hands.toss()
  assert.ok(!hands.punching && !hands.kicking && !hands.throwing)
  hands.attack()
  assert.equal(hands.bolts.length,1)
  assert.equal(hands.item.ammo,Infinity)
  const travel=play('guns')
  assert.ok(!travel.canTake('mug') && !travel.canTake('disc'))
  travel.item=travel.equip('saber')
  travel.toss()
  assert.equal(travel.throwing,null)
  travel.item=travel.equip('pulse')
  travel.toss()
  assert.equal(travel.throwing.item.kind,'pulse')
  const bottomless=play('bottomless')
  bottomless.take()
  assert.equal(bottomless.item.kind,'pulse')
  bottomless.attack()
  assert.equal(bottomless.item.ammo,Infinity)
})

test('uniforms override both ordinary and armored actors, and cold open respects gates',()=>{
  for(const id of ['blue','blackout']) {
    const g=play(id)
    assert.ok(g.pending.every(s=>s.armored===(id==='blackout') && s.deflector===(id==='blue')))
    g.reinforce(5)
    const e=g.enemies[0]
    assert.equal(e.life,1)
    assert.equal(e.armored,id==='blackout')
    assert.equal(e.deflector,id==='blue')
  }
  const g=play('sudden')
  g.update(.01,idle)
  assert.equal(g.remaining,1)
  assert.equal(g.pending.length,1)
  assert.equal(g.warnings.length,0)
  g.time+=3
  g.reinforce(.02)
  assert.equal(g.remaining,1)
  g.kills=1
  g.reinforce(.02)
  assert.equal(g.remaining,2)
})

test('clock, mobility and life rules alter the simulation',()=>{
  assert.equal(play('still').scale,.01)
  assert.equal(play('unrest').scale,.24)
  const shots=play('drifter')
  for(const hostile of [true,false])
    assert.equal(shots.bolt(vec(),vec(0,0,1),'pulse',hostile).speed,.65*boltSpeed)
  const rush=play('rush'),walk=play('noDash'),jump=play('jump')
  for(const g of [rush,walk]) g.evade(idle)
  assert.equal(rush.dashWait,dashCooldown/2)
  assert.equal(walk.dash,0)
  jump.jump()
  assert.ok(jump.vy>9)
  assert.equal(play('reserve').life,3)
  const echo=play('echo')
  echo.life=1
  echo.pending=echo.warnings=[]
  echo.update(.01,idle)
  assert.equal(echo.life,2)
  const normal=play(),fast=play('hurry')
  for(const g of [fast,normal]) {
    g.reinforce(5)
    g.stepEnemy(g.enemies[0],.01,.01)
  }
  assert.ok(fast.enemies[0].speed>normal.enemies[0].speed)
  const arc=g=>{
    const d=g.drop({kind:'brick',ammo:gear.brick.ammo},vec(0,2,0),vec(0,0,2),true)
    g.advanceDrop(d,.1,.1)
    return d.vel.y
  }
  assert.ok(Math.abs(arc(play('pitch'))/arc(normal)-.2)<1e-8)
})
