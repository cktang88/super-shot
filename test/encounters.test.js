import assert from 'node:assert/strict'
import test from 'node:test'
import { Game, gear, movingRate, idleRate } from '../src/game.js'
import { campaign, arenas } from '../src/levels.js'
import { Take } from '../src/replay.js'
import { vec } from '../src/space.js'
import { skipOpening } from '../tools/fixture.js'

const idle={x:0,z:0}
const map={bounds:[15,15],boxes:[],items:[],start:[0,6],
  spawns:[[0,0],[4,0],[6,2],[8,2],[-7,2],[-1,-8]],
  waves:[[[0,'pulse',0,true]]]}
function trial() {
  const g=skipOpening(new Game(map,0,1,false))
  const [e]=g.enemies
  e.pos.z=4.5
  return {g,e}
}

test('the three levels in each location escalate across valid scripted entrances',()=>{
  assert.equal(campaign.length,arenas.length)
  for(const levels of campaign) {
    assert.equal(levels.length,3)
    let last=0,previousArmor=-1
    for(const level of levels) {
      assert.equal(level.waves.length,3)
      const total=level.waves.flat()
      assert.ok(total.length>last)
      last=total.length
      const armor=total.filter(slot=>slot[3]).length
      assert.ok(armor>previousArmor)
      previousArmor=armor
      for(const wave of level.waves) {
        assert.equal(wave[0][2],0)
        let previous=0
        for(const [i,[spot,kind,at,,down=0]] of wave.entries()) {
          assert.ok(level.spawns[spot] && gear[kind])
          assert.ok(at>=previous && down<=i)
          previous=at
        }
      }
      for(const [from,route] of Object.entries(level.patrols))
        assert.ok(level.spawns[from] && route.every(to=>level.spawns[to]))
    }
  }
})

test('delayed groups wait for both the clock and the earlier group, then get all five seconds',()=>{
  const g=skipOpening(new Game({...map,waves:[[[0,'pulse',0],[1,'pulse',1,false,1]]]},0,1,false))
  g.time=2
  g.reinforce(3)
  assert.equal(g.warnings.length,0)
  assert.equal(g.pending.length,1)
  g.hit(g.enemies[0],g.dir)
  g.reinforce(2)
  assert.equal(g.warnings[0].left,5)
  g.reinforce(4.999)
  assert.equal(g.remaining,0)
  g.reinforce(.001)
  assert.equal(g.remaining,1)
  assert.deepEqual(g.enemies[1].pos,vec(4,0,0))
})

test('armored suits break on the first impact without staggering or surrendering their item',()=>{
  for (const action of ['throw','kick','punch','pierce']) {
    const {g,e}=trial()
    e.charge=.47
    assert.equal(g.target(),undefined)
    g.take()
    if(action==='throw') g.thrownHit(e,{kind:'mug',pos:e.pos},g.dir)
    if(action==='kick') g.strikeImpact('kick')
    if(action==='punch') g.strikeImpact('punch')
    if(action==='pierce') g.hit(e,g.dir,2)
    assert.equal(e.armored,false,action)
    assert.equal(e.life,1)
    assert.equal(e.kind,'pulse')
    assert.equal(e.charge,.47)
    assert.equal(e.stun,0)
    assert.equal(g.target().action,'Disarm')
    g.hit(e,g.dir)
    assert.equal(g.kills,1)
  }
})

test('a single spread cannot break armor and eliminate the same enemy',()=>{
  const {g,e}=trial()
  g.item={kind:'scatter',ammo:2}
  g.attack()
  g.update(.4,{x:1,z:0})
  assert.equal(e.armored,false)
  assert.equal(e.life,1)
  assert.equal(g.kills,0)
})

test('a scripted crossing faces its route, turns a corner and then acquires the player',()=>{
  const arena={...map,patrols:{0:[1,2]},spawns:[[0,0],[1,0],[1,-2]]}
  const g=new Game(arena,0,1,false)
  assert.deepEqual(g.warnings[0].facing,vec(1,0,0))
  skipOpening(g)
  const [e]=g.enemies
  for(let i=0;i<45;i++) g.stepEnemy(e,1/60,1/60)
  assert.ok(e.pos.x>.7 && e.pos.z<0)
  assert.equal(e.charge,0)
  for(let i=0;i<140;i++) g.stepEnemy(e,1/60,1/60)
  assert.ok(!e.patrol && g.bolts.some(b=>b.hostile))
})

test('replay retains the level, armored suits and seeded reinforcements',()=>{
  const tape=new Take(3,1,false,true,2)
  const g=tape.create()
  for(let i=0;i<180;i++) tape.record(g,1/30,idle)
  const replay=tape.playback()
  while(!replay.advance(1/30).complete) {}
  assert.equal(g.map,campaign[3][2])
  assert.equal(replay.game.map,g.map)
  assert.ok(g.enemies.some(e=>e.armored))
  const cast=g=>g.enemies.map(({pos,kind,armored})=>[pos,kind,armored])
  assert.deepEqual(cast(replay.game),cast(g))
  assert.deepEqual(replay.game.pending,g.pending)
})

test('idle and running keep the world slower than player movement',()=>{
  const g=new Game(map,0,1,false)
  assert.equal(idleRate,.07)
  assert.equal(movingRate,.74)
  assert.ok(Math.abs(g.update(1,idle)-idleRate)<1e-8)
  g.update(1,{x:1,z:0})
  const x=g.pos.x
  assert.ok(Math.abs(g.update(1,{x:1,z:0})-movingRate)<1e-8)
  assert.ok(g.pos.x-x>5)
})
