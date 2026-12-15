import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { Space, vec } from '../src/space.js'
import { maps, arenas } from '../src/levels.js'

const idle = {x:0,z:0}
const forward = {x:0,z:1}

test('each scripted opening uses the authored entrances and timed arrivals', () => {
  for (const [i,map] of maps.entries()) {
    const g = new Game(map,i,1,false)
    for (const [wave, slots] of map.waves.entries()) {
      if (wave) { g.enemies=[];g.spawnWave() }
      assert.equal(g.enemies.length,slots.filter(s=>!s[2]).length)
      for (const [entry,kind,time] of slots) {
        const [x,z,y=0] = map.spawns[entry]
        assert.ok(kind && time>=0 && [x,y,z].every(Number.isFinite))
      }
      for (const at of new Set(slots.map(s=>s[2]))) {
        g.time=g.waveStart+at+1e-6
        g.reinforce()
        assert.deepEqual(g.enemies.map(e=>e.kind),slots.filter(s=>s[2]<=at).map(s=>s[1]))
      }
    }
  }
})

test('Shuffle varies arrivals and roles while retaining encounter size and safe spacing', () => {
  const plan = n => {
    const g = new Game(maps[5],5,1,false,()=>{},true,()=>n)
    const cast = g.enemies.map(e=>[e.kind,e.pos.toArray()])
    assert.equal(cast.length + g.pending.length,maps[5].waves[0].length)
    assert.ok(g.enemies.every(e=>e.pos.distanceTo(g.pos)>3.3))
    return [cast,g.pending]
  }
  const [a,b]=plan(.18), [c,d]=plan(.84)
  assert.notDeepEqual(a,c)
  assert.notEqual(b[0].at,d[0].at)
})

test('reinforcements wait on the world clock and prevent an early wave clear', () => {
  const g = new Game(maps[3],3,1,false)
  g.update(4,idle)
  assert.equal(g.remaining,3)
  for (const e of g.enemies) g.hit(e,g.dir,2)
  g.update(1.45,idle)
  assert.equal(g.wave,1)
  assert.equal(g.remaining,0)
  g.update(1.4,idle)
  assert.equal(g.wave,1)
  assert.equal(g.remaining,2)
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
  const g = new Game(map,0,1,false,n=>events.push(n))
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
  const g = new Game(map,0,1,false)
  g.attack()
  g.update(.35,idle)
  assert.ok(g.scenery.objects.every(s=>!s.intact))
  assert.equal(g.kills,0)
  g.attack()
  g.update(.35,idle)
  assert.equal(g.kills,1)
})

test('a core cascade breaks nearby scenery, hurts nearby sentinels and respects blast radius',()=>{
  const map = {...maps[0],props:[[0,6,.8,.8,1.8,'core'],[1,6,.7,.7,1.1,'vase'],[8,5,.7,.7,1.1,'vase']]}
  const g = new Game(map,0,1,false)
  g.attack()
  g.update(.26,idle)
  assert.deepEqual(g.scenery.objects.map(p=>p.intact),[false,false,true])
  assert.equal(g.life,g.maxLife)
  assert.ok(g.enemies[0].dead || g.kills>=1)
})
