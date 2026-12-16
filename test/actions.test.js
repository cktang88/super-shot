import { skipOpening } from '../tools/fixture.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { arenas, maps } from '../src/levels.js'
import { kickContact, kickDuration, punchContact, punchDuration, throwTime } from '../src/motion.js'
import { objectProfiles } from '../src/objects.js'
import { Take } from '../src/replay.js'

const idle = { x:0, z:0 }
function rooftop(map = maps[0]) {
  const events = []
  const game = new Game(map,0,1,false,name => events.push(name))
  skipOpening(game)
  return { game, events, enemy:game.enemies[0] }
}

test('each opening offers at least three extra props selectable by looking at them', () => {
  for (const [index,map] of maps.entries()) {
    const g = new Game(map,index,1,false)
    const props = g.drops.filter(d => d.stock && d.pos.distanceTo(g.eye)<=3.6)
    assert.ok(props.length >= 3,arenas[index])
    for (const d of props) {
      const ray = d.pos.clone().sub(g.eye).normalize()
      g.look(g.yaw + Math.atan2(ray.x,-ray.z),g.pitch - Math.asin(ray.y))
      assert.equal(g.target()?.obj.id,d.id,arenas[index]+' '+d.kind)
    }
  }
})

for (const kind of Object.keys(objectProfiles)) {
  test(kind+' stays in hand through windup and disarms on impact', () => {
    const { game, events, enemy } = rooftop()
    game.item = { kind, ammo:1 }
    // The first suit starts centered and steps straight toward the player.
    assert.equal(enemy.pos.x,game.pos.x)
    game.attack()
    game.take()
    game.kick()
    game.update(throwTime(kind)-.001,idle)
    assert.equal(game.throwing.item.kind,kind)
    assert.deepEqual(events,['windup'])
    game.update(.001,idle)
    const prop = game.drops.find(d=>d.thrown)
    assert.equal(prop.kind,kind)
    assert.equal(game.item.kind,'fists')
    game.update(.45,idle)
    assert.ok(prop.thrown)
    for(let i=0;i<600 && prop.thrown;i++) game.update(1/60,idle)
    assert.equal(enemy.kind,'fists')
    assert.equal(enemy.dead,false)
    assert.ok(events.includes('objectHit'))
    assert.equal(game.drops.includes(prop),kind!=='mug')
    assert.notEqual(game.target()?.action,'Catch')
    game.update(.30,{x:0,z:1})
    assert.equal(game.target()?.action,'Catch')
    assert.equal(game.target().obj.kind,'pulse')
    assert.ok(game.target().obj.pos.distanceTo(game.eye)<=1.5)
    game.take()
    assert.equal(game.item.kind,'pulse')
    assert.equal(game.catches,1)
  })
}

test('kick connects at extension, knocks back and cannot finish a staggered opponent', () => {
  const { game, events, enemy } = rooftop()
  enemy.pos.z = game.pos.z - 1.45
  const held = game.item
  game.kick()
  game.take()
  game.update(kickContact-.001,idle)
  assert.equal(enemy.kind,'pulse')
  game.update(.001,idle)
  assert.equal(enemy.kind,'fists')
  const z = enemy.pos.z
  game.update(.35,idle)
  assert.ok(enemy.pos.z < z)
  game.kick()
  game.attack(true)
  assert.equal(game.kicking+game.punching,0)
  // Close the gap created by the first kick.
  game.update(kickDuration-kickContact-.35,{x:0,z:.3})
  game.kick()
  game.update(kickContact,idle)
  assert.ok(!enemy.dead && enemy.knockdown)
  assert.equal(game.score,50)
  assert.equal(game.item,held)
  assert.equal(events.filter(e=>e==='kickHit').length,2)
})

test('a kick shatters the intervening glass without hitting the figure behind it', () => {
  const { game, enemy } = rooftop({ ...maps[0], props:[[0,8.7,3,.07,2.6,'glass']] })
  enemy.pos.z = game.pos.z - 1.85
  game.kick()
  game.update(.2,idle)
  assert.equal(game.scenery.objects[0].intact,false)
  assert.equal(enemy.kind,'pulse')
})

test('an empty item stays empty through idle time and can still be thrown', () => {
  const { game, events } = rooftop()
  game.item.ammo = 0
  game.attack()
  game.update(2,idle)
  game.attack()
  assert.equal(events.filter(e=>e==='dry').length,2)
  game.toss()
  game.update(.16,idle)
  assert.equal(game.item.kind,'fists')
  assert.equal(game.drops.find(d=>d.thrown).ammo,0)
})

test('replay reproduces the rooftop mug throw, midair catch and nonlethal kick', () => {
  const tape = new Take(0,1,false,false)
  const events = [], replayed = []
  const g = tape.create(name=>events.push(name))
  tape.record(g,5,idle)
  const mug = g.drops.find(d=>d.kind==='mug')
  const ray = mug.pos.clone().sub(g.eye).normalize()
  tape.apply(g,'look',Math.atan2(ray.x,-ray.z),-Math.asin(ray.y))
  tape.apply(g,'take')
  tape.record(g,.15,idle)
  tape.apply(g,'look',g.yaw,g.pitch)
  tape.record(g,.33,idle)
  tape.apply(g,'toss')
  for(let i=0;i<600 && !events.includes('disarm');i++) tape.record(g,1/60,idle)
  // Catch on the way past the lead, then turn back for the kick. The
  // lead is solid, so the dash angles past its shoulder.
  assert.ok(events.includes('disarm'))
  tape.apply(g,'evade',{x:.3,z:1})
  tape.record(g,.1,idle)
  assert.equal(g.target()?.action,'Catch')
  tape.apply(g,'take')
  tape.record(g,.15,idle)
  assert.equal(g.item.kind,'pulse')
  const lead=g.enemies[0].pos.clone().sub(g.pos)
  assert.ok(lead.z>0)
  tape.apply(g,'look',g.yaw+Math.atan2(lead.x,-lead.z),g.pitch)
  tape.apply(g,'kick')
  tape.record(g,.45,idle)
  assert.ok(events.includes('kickHit'))
  assert.equal(g.kills,0)
  assert.equal(g.catches,1)
  const replay = tape.playback(name=>replayed.push(name))
  let complete=false
  for(let i=0;i<50 && !complete;i++) complete=replay.advance(.5).complete
  assert.ok(complete)
  assert.deepEqual(replayed,events)
  assert.equal(replay.game.score,g.score)
})

test('a punch checks the target at extension and shared recovery survives swaps',()=>{
  const {game,enemy,events}=rooftop()
  enemy.pos.z=game.pos.z-1.25
  game.attack(true)
  game.kick()
  game.toss()
  game.take()
  game.update(punchContact-.001,idle)
  assert.equal(enemy.kind,'pulse')
  assert.equal(game.item.kind,'pulse')
  game.update(.001,idle)
  assert.ok(enemy.reel.melee && enemy.kind==='fists')
  const z=enemy.pos.z
  // Take a close item before recovery ends. The low equip time must
  // not bypass the shared punch/kick timer.
  const nearby=game.drop({kind:'book',ammo:1},game.eye.addScaledVector(game.dir,.4),game.dir)
  game.take()
  assert.ok(nearby.remove)
  game.update(punchDuration-punchContact-.01,idle)
  game.attack(true)
  game.kick()
  assert.equal(game.punching+game.kicking,0)
  assert.ok(enemy.pos.z<z)
  game.update(.01,idle)
  game.attack(true)
  game.look(Math.PI,0)
  game.update(punchContact,idle)
  assert.equal(events.filter(e=>e==='punch').length,2)
  assert.equal(events.filter(e=>e==='punchHit').length,1)
  assert.equal(enemy.life,1)
})
