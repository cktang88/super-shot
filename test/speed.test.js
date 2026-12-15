import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, boltSpeed, gear, warningTime } from '../src/game.js'
import { vec } from '../src/space.js'

const dt = 1/144
const kinds = ['pulse','scatter','stream','lance']

// A single unobstructed lane keeps the tests independent of campaign layouts.
function lane(kind = 'pulse', difficulty = 1, props = []) {
  const game = new Game({
    bounds:[16,16], start:[0,6], spawns:[[0,-6]],
    waves:[[[0,kind,0]]], boxes:[], items:[], props,
  },1,difficulty,false)
  game.update(warningTime,{x:0,z:0})
  return game
}

function checkTravel(b, start, elapsed) {
  assert.equal(b.speed,7.5)
  const distance = b.pos.distanceTo(start)
  assert.ok(Math.abs(distance - elapsed*boltSpeed) < 1e-8,
    `${b.kind} moved ${distance} in ${elapsed} world seconds`)
}

test('every player volley moves at the same speed across changes in time scale', () => {
  for (const kind of kinds) {
    const game = lane()
    game.item = { kind, ammo:gear[kind].ammo }
    game.attack()
    const shots = [...game.bolts]
    assert.equal(shots.length,kind==='scatter' ? 9 : 1)
    for (const input of [{x:0,z:0},{x:1,z:0},{x:0,z:0}]) {
      const starts = shots.map(b=>b.pos.clone())
      const elapsed = game.update(.24,input)
      assert.ok(elapsed>0)
      shots.forEach((b,i)=>checkTravel(b,starts[i],elapsed))
    }
  }
})

test('enemy warnings precede volleys and difficulty never changes travel speed', () => {
  for (const difficulty of [0,1,2]) for (const kind of kinds) {
    const game = lane(kind,difficulty)
    const enemy = game.enemies[0]
    let warning = 0
    for (let i=0; i<4/dt && !game.bolts.length; i++) {
      game.stepEnemy(enemy,dt,dt)
      if (enemy.charge>0) warning += dt
    }
    assert.ok(warning>.5)
    assert.equal(game.bolts.length,kind==='scatter' ? 5 : 1)
    for (const b of game.bolts) {
      assert.ok(b.hostile)
      assert.equal(b.kind,kind)
      for (let i=0; i<72; i++) game.stepBolt(b,dt)
      checkTravel(b,b.source,.5)
    }
    const center = game.bolts[0]
    for (let i=0; i<2/dt && !center.remove; i++) game.stepBolt(center,dt)
    assert.equal(game.life,game.maxLife-1)
    checkTravel(center,center.source,center.age)
  }
})

test('a reflected bolt reverses at full speed even on its first frame', () => {
  for (const ticks of [0,24]) {
    const game = lane()
    const b = game.bolt(vec(0,1.4,4),vec(0,0,1),'pulse',true)
    for (let i=0; i<ticks; i++) game.stepBolt(b,dt)
    assert.equal(game.parry(2.5),1)
    assert.ok(b.reflected && !b.hostile)
    for (let i=0; i<72; i++) game.stepBolt(b,dt)
    checkTravel(b,b.source,.5)
    assert.ok(b.pos.z<b.source.z)
    for (let i=0; i<216 && !b.remove; i++) game.stepBolt(b,dt)
    assert.equal(game.kills,1)
  }
})

test('breakable scenery preserves speed on passage and still stops ordinary bolts', () => {
  for (const kind of ['pulse','lance']) {
    const game = lane('pulse',1,[[0,3,3,.08,2,'glass'],[0,1,3,.4,2,'crate']])
    const b = game.bolt(vec(0,1,5),vec(0,0,-1),kind)
    for (let i=0; i<60; i++) game.stepBolt(b,dt)
    assert.equal(game.scenery.objects[0].intact,false)
    checkTravel(b,b.source,60*dt)
    for (let i=0; i<60 && !b.remove; i++) game.stepBolt(b,dt)
    assert.equal(game.scenery.objects[1].intact,false)
    if (kind==='lance') {
      checkTravel(b,b.source,120*dt)
      for (let i=0; i<120; i++) game.stepBolt(b,dt)
      assert.equal(b.hit.size,1)
      checkTravel(b,b.source,240*dt)
    } else assert.ok(b.remove)
  }
})

test('opposing bolts can still cancel in midair', () => {
  const game = lane()
  game.bolt(vec(0,1,1),vec(0,0,-1),'stream')
  game.bolt(vec(0,1,-1),vec(0,0,1),'pulse',true)
  game.update(.3,{x:1,z:0})
  assert.equal(game.bolts.length,0)
  assert.equal(game.score,40)
  assert.equal(game.life,game.maxLife)
})

test('all player throws and the returning disc stay slower than a shot at full speed',()=>{
  for(const kind of Object.keys(gear).filter(k=>k!=='fists')) {
    const g=lane()
    g.item={kind,ammo:1}
    g.toss()
    g.release()
    const d=g.drops.find(d=>d.thrown)
    const initial=d.pos.clone()
    let returned=false
    for(let i=0;i<360&&d.thrown&&!d.remove;i++){
      const last=d.pos.clone()
      g.stepDrop(d,dt,dt)
      if(d.vel.z>0) returned=true
      assert.ok(d.pos.distanceTo(last)<boltSpeed*dt,kind)
      if(i===71) assert.ok(d.pos.distanceTo(initial)>2.7,kind)
    }
    if(kind==='disc') {
      assert.ok(returned)
      assert.equal(g.item.kind,'disc')
      assert.equal(g.catches,1)
    }
  }
})
