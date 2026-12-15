import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { skipOpening } from '../tools/fixture.js'
import { Space, vec } from '../src/space.js'
import { maps, arenas } from '../src/levels.js'

const idle = {x:0,z:0}
const forward = {x:0,z:1}

const entrance = ({id,pos,kind,type}) => [id,...pos.toArray(),kind,type]

test('each scripted wave marks every entrance at its authored offset after the first arrival', () => {
  for (const [i,map] of maps.entries()) {
    const g = new Game(map,i,1,false)
    for (const [wave, slots] of map.waves.entries()) {
      if (wave) { g.enemies=[]; g.spawnWave() }
      assert.equal(g.pending.length,slots.length)
      assert.equal(g.remaining,0)
      assert.equal(g.warnings.length,slots.filter(s=>!s[2]).length)
      for (const at of new Set(slots.map(s=>s[2]))) {
        if (at) {
          g.time=g.waveStart+at-.001
          g.reinforce()
          assert.equal(g.warnings.length,0)
          g.time=g.waveStart+at
          g.reinforce()
        }
        const due=slots.filter(s=>s[2]===at)
        assert.deepEqual(g.warnings.map(w=>w.kind),due.map(s=>s[1]))
        const positions=g.warnings.map(entrance)
        for (const [n,[entry]] of due.entries()) {
          const [x,z,y=0] = map.spawns[entry]
          const w=g.warnings[n]
          assert.ok([x,z,y].every(Number.isFinite))
          assert.equal(w.left,5)
          assert.ok(w.pos.distanceTo(g.pos)>3.3)
          assert.ok(map.spawns.some(([a,b,c=0])=>w.pos.equals(vec(a,c,b))))
          if (vec(x,y,z).distanceTo(g.pos)>3.3 &&
              g.enemies.every(e=>e.pos.distanceTo(vec(x,y,z))>1.2))
            assert.deepEqual(w.pos.toArray(),[x,y,z])
        }
        g.reinforce(4.999)
        assert.deepEqual(g.warnings.map(entrance),positions)
        assert.equal(g.remaining,slots.filter(s=>s[2]<at).length)
        g.reinforce(.001)
        assert.deepEqual(g.enemies.slice(-due.length).map(entrance),positions)
        assert.deepEqual(g.enemies.map(e=>e.kind),slots.filter(s=>s[2]<=at).map(s=>s[1]))
      }
      assert.equal(g.pending.length,0)
    }
  }
})

test('Shuffle and Endless preserve random roles, spacing and complete warnings', () => {
  const plan = (n,endless) => {
    const g = new Game(maps[5],5,1,endless,()=>{},!endless,()=>n)
    if (endless) {
      g.wave=3
      g.spawnWave()
    }
    const cast=g.warnings.map(entrance)
    const size=endless ? 8 : maps[5].waves[0].length
    assert.equal(g.pending.length,size)
    assert.equal(new Set(cast.map(e=>e.slice(1,4).join())).size,cast.length)
    assert.ok(g.warnings.every(w=>w.pos.distanceTo(g.pos)>3.3))
    g.reinforce(4.999)
    assert.equal(g.remaining,0)
    g.reinforce(.001)
    assert.deepEqual(g.enemies.map(entrance),cast)
    assert.equal(g.remaining+g.pending.length,size)
    const firstOffset=g.pending[0].at
    while (g.pending.length) {
      g.time=g.waveStart+g.pending[0].at
      g.reinforce()
      const next=g.warnings.map(entrance)
      assert.ok(next.length)
      assert.ok(g.warnings.every(w=>w.left===5))
      g.reinforce(4.999)
      assert.deepEqual(g.warnings.map(entrance),next)
      g.reinforce(.001)
      assert.deepEqual(g.enemies.slice(-next.length).map(entrance),next)
    }
    assert.equal(g.remaining,size)
    return [cast,firstOffset]
  }
  for (const endless of [false,true]) {
    const [a,b]=plan(.18,endless), [c,d]=plan(.84,endless)
    assert.notDeepEqual(a,c)
    assert.notEqual(b,d)
  }
})

test('active play advances warnings independently from world time and blocks an early clear', () => {
  const g = new Game(maps[3],3,1,false)
  g.update(4,idle)
  assert.equal(g.remaining,0)
  assert.ok(g.warnings.every(w=>Math.abs(w.left-1)<1e-8))
  g.update(1,idle)
  assert.equal(g.remaining,3)
  g.update(4,idle)
  assert.equal(g.warnings.length,0)
  assert.ok(Math.abs(g.time-g.waveStart-.28)<1e-8)
  for (const e of g.enemies) g.hit(e,g.dir,2)
  g.update(1.45,idle)
  assert.equal(g.wave,1)
  assert.equal(g.remaining,0)
  assert.equal(g.warnings.length,0)
  g.update(.93,idle)
  assert.equal(g.warnings.length,2)
  g.update(4.96,idle)
  assert.equal(g.remaining,0)
  assert.equal(g.wave,1)
  g.update(.05,idle)
  assert.equal(g.remaining,2)
  assert.equal(g.wave,1)
})

test('camping an arrival requires a fresh full warning at an open entrance',()=>{
  const g=new Game(maps[0],0,1,false)
  const camp=g.warnings[0]
  const original=camp.pos.clone()
  g.update(4.9,idle)
  g.pos.copy(original)
  g.update(.1,idle)
  assert.equal(g.remaining,2)
  assert.equal(g.bolts.length,0)
  assert.ok(camp.pos.equals(original))
  const [replacement]=g.warnings
  assert.equal(replacement.left,5)
  assert.notEqual(replacement.id,camp.id)
  assert.ok(replacement.pos.distanceTo(original)>3.3)
  g.update(4.999,idle)
  assert.equal(g.remaining,2)
  g.update(.001,idle)
  assert.equal(g.remaining,3)
  assert.deepEqual(entrance(g.enemies.at(-1)),entrance(replacement))
})

test('the next wave uses its warning interval as the intermission',()=>{
  const g=skipOpening(new Game(maps[0],0,1,false))
  for (const e of g.enemies) g.hit(e,g.dir,2)
  g.update(.005,idle)
  assert.equal(g.wave,2)
  assert.equal(g.remaining,0)
  const announced=g.warnings.map(entrance)
  assert.equal(announced.length,2)
  g.update(4.999,idle)
  assert.equal(g.remaining,0)
  g.update(.001,idle)
  assert.deepEqual(g.enemies.filter(e=>!e.dead).map(entrance),announced)
})

for (const map of maps.filter(m=>m.stairs)) {
  test(arenas[maps.indexOf(map)]+' supports every staircase in both directions', () => {
    const space = new Space(map)
    for (const [x,z,w,d,rise,axis,base=0] of map.stairs) {
      const sign = axis.startsWith('-')?-1:1
      const alongX = axis.endsWith('x')
      const step = alongX ? vec(sign,0,0) : vec(0,0,sign)
      const run = (alongX?w:d) + .88
      const p = vec(x,base,z).addScaledVector(step,-run/2)
      const delta = step.multiplyScalar(run/100)
      for (let j=0;j<100;j++) p.y=space.move(p,delta,.33)
      assert.ok(Math.abs(p.y-base-rise)<1e-4)
      delta.negate()
      for (let j=0;j<100;j++) p.y=space.move(p,delta,.33)
      assert.ok(Math.abs(p.y-base)<1e-4)
    }
  })
}

test('glass blocks a walk and a reach, shatters on dash, and resets on retry',()=>{
  const prop = [0,8.7,3,.07,2.6,'glass']
  const map = { ...maps[0], props:[prop], items:[[0,8,'stream']] }
  const events = []
  const g = skipOpening(new Game(map,0,1,false,n=>events.push(n)))
  assert.equal(g.target(),undefined)
  g.update(.25,forward)
  assert.ok(g.pos.z>9)
  g.evade(forward)
  g.update(.2,idle)
  assert.ok(g.pos.z<8)
  assert.equal(events.filter(n=>n==='break').length,1)
  assert.equal(new Game(map,0,1,false).scenery.objects[0].intact,true)
})

test('a cast pierces glass and breaks solid cover that absorbs the bolt',()=>{
  const map = {...maps[0],props:[[0,8,3,.08,1.75,'glass'],[0,7,2,1,1.75,'crate']]}
  const g = skipOpening(new Game(map,0,1,false))
  // Keep the target in the line of fire through both shots.
  g.enemies[0].stun=1
  g.attack()
  g.update(2.4,idle)
  assert.ok(g.scenery.objects.every(s=>!s.intact))
  assert.equal(g.kills,0)
  g.attack()
  g.update(.76,forward)
  assert.equal(g.kills,1)
})

test('a core cascade breaks nearby scenery, hurts nearby sentinels and respects blast radius',()=>{
  // Keep the core visible to the left of the opening suit. A direct hit
  // on the suit would stop the projectile before the cascade can start.
  const map = {...maps[0],props:[[-1.2,6,.8,.8,1.8,'core'],[1,6,.7,.7,1.1,'vase'],[8,5,.7,.7,1.1,'vase']]}
  const g = skipOpening(new Game(map,0,1,false))
  const core=g.scenery.objects[0].center
  g.look(Math.atan2(core.x-g.pos.x,g.pos.z-core.z),0)
  g.attack()
  g.update(4,idle)
  assert.deepEqual(g.scenery.objects.map(p=>p.intact),[false,false,true])
  assert.equal(g.life,g.maxLife)
  assert.ok(g.enemies[0].dead || g.kills>=1)
})
