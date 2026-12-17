import { skipOpening } from '../tools/fixture.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { maps, arenas } from '../src/levels.js'
import { Game, gear, waveSize, bladeReach } from '../src/game.js'
import { suitPose } from '../src/armor.js'
import { bosses } from '../src/bosses.js'
import { up, vec } from '../src/space.js'
import { bodies } from '../src/crowd.js'

const idle = { x: 0, z: 0 }
const forward = { x: 0, z: 1 }
const back = { x: 0, z: -1 }
const right = { x: 1, z: 0 }

function start(index = 0, difficulty = 1, endless = false) {
  const events = []
  const game = new Game(maps[index], index, difficulty, endless, type => events.push(type))
  skipOpening(game)
  return { game, events }
}

test('all arena starts, spawn locations and pickups are outside solid cover', () => {
  for (const [index, map] of maps.entries()) {
    const { game } = start(index)
    const check = (p, r) => {
      const where = arenas[index] + ' at ' + p.toArray().join(', ')
      assert.ok(game.space.clear(up(p,.45), up(p,1.41), r), where)
      assert.ok(Math.abs(p.x) + r <= map.bounds[0] && Math.abs(p.z) + r <= map.bounds[1], where)
    }
    check(game.pos, .33)
    for (const enemy of game.enemies) check(enemy.pos, .365)
    for (const [x, z, y=0] of map.spawns) check(vec(x, y, z), .365)
    for (const item of game.drops) {
      assert.ok(gear[item.kind])
      check(up(item.pos,-.24), .19)
    }
  }
})

test('a live bolt almost freezes at rest, then resumes when the player moves', () => {
  const { game } = start()
  game.look(0, -.35) // Above the first sentinel to measure a continuous flight.
  game.attack()
  game.update(.38, idle)
  const bolt = game.bolts.find(b => !b.hostile)
  const position = bolt.pos.clone()
  const slowTime = game.update(.4, idle)
  const slowDistance = bolt.pos.distanceTo(position)
  assert.ok(slowDistance > 0 && Math.abs(slowTime - .028) < .001)
  position.copy(bolt.pos)
  const movingTime = game.update(.12, right)
  assert.ok(movingTime > .064)
  assert.ok(bolt.pos.distanceTo(position) > slowDistance * 2)
})

test('a crate blocks walking, but supports a landing after a jump', () => {
  const { game } = start()
  game.update(1.05, { x: -1, z: 0 })
  game.update(.55, forward)
  const [, z, , depth, height] = maps[0].boxes[0]
  assert.ok(game.pos.z > z + depth / 2)
  assert.equal(game.pos.y, 0)
  game.jump()
  game.update(.37, forward)
  assert.ok(game.pos.y > height)
  game.update(.30, idle)
  assert.equal(game.pos.y, height)
  assert.equal(game.air, 0)
})

test('cooldowns limit fire and only the SMG repeats while held', () => {
  for (const index of maps.keys()) {
    const { game } = start(index)
    const { kind, ammo } = game.item
    game.attack()
    game.attack()
    assert.equal(game.item.ammo, ammo - 1)
    assert.equal(game.bolts.filter(b => !b.hostile).length, kind === 'scatter' ? 9 : 1)
    game.update(.33, { ...idle, fire: true })
    assert.equal(game.item.ammo, ammo - (kind === 'stream' ? 4 : 1))
  }
})

test('repeated grabs cannot farm catch points by swapping with a ground pickup', () => {
  const { game } = start()
  game.take()
  assert.equal(game.item.kind, 'saber')
  for (let i = 0; i < 10; i++) {
    game.update(.4, idle)
    game.take()
  }
  assert.equal(game.score, 0)
  assert.equal(game.catches, 0)
})

test('a hand-thrown relic stays ineligible for points after hitting a wall', () => {
  const { game, events } = start()
  game.look(Math.PI, 0)
  game.toss()
  game.update(3.3, idle)
  assert.ok(events.includes('wall'))
  assert.equal(game.target(), undefined)
  game.update(.33, forward)
  assert.equal(game.target().action, 'Catch')
  game.take()
  assert.equal(game.item.kind, 'pulse')
  assert.equal(game.score, 0)
  assert.equal(game.catches, 0)
})

test('dash, disarm a sentinel, catch the tumbling relic and finish the encounter', () => {
  const { game, events } = start()
  // A short analog dash stops in front of the nearer opening suit.
  game.evade({x:0,z:.62})
  game.evade(forward)
  game.update(.19, idle)
  assert.deepEqual(events.filter(e => e !== 'near'), ['dash'])
  const disarm = game.target()
  assert.equal(disarm.action, 'Disarm')
  const kind = disarm.obj.kind
  game.take()
  game.update(.1, idle)
  assert.equal(disarm.obj.kind, 'fists')
  assert.ok(disarm.obj.stun > 0)
  assert.equal(game.kills, 0)
  const pickup = game.target()
  assert.equal(pickup.action, 'Catch')
  assert.equal(pickup.obj.kind, kind)
  assert.ok(pickup.obj.vel.y > 0)
  game.take()
  game.update(.12, idle)
  assert.equal(game.catches, 1)
  assert.ok(!game.drops.includes(pickup.obj))
  game.attack()
  game.update(.42, idle)
  assert.ok(disarm.obj.dead)
  assert.equal(game.item.ammo, gear[kind].ammo - 1)
  assert.equal(game.kills, 1)
  assert.deepEqual(events.filter(e => e !== 'near'), ['dash', 'disarm', 'catch', 'fire', 'kill'])
})

test('throwing a held weapon disarms the opponent and leaves the player unarmed', () => {
  const { game, events } = start()
  game.look(.14,0)
  game.toss()
  assert.equal(game.item.kind, 'fists')
  game.update(.35, { x:-1,z:0 })
  assert.ok(game.drops.some(d=>d.thrown))
  game.update(.72, { x:-1,z:0 })
  assert.deepEqual(events, ['windup', 'throw', 'disarm'])
  assert.equal(game.kills, 0)
  assert.equal(game.enemies[0].kind, 'fists')
})

test('the bottle bursts, staggers the runner and is consumed', () => {
  const { game, events } = start()
  game.update(1.44, { x: -1, z: 0 })
  game.take()
  game.update(.14, idle)
  assert.equal(game.item.kind, 'shard')
  const runner = game.enemies.find(e => e.type === 'runner')
  const yaw = Math.atan2(game.pos.x - runner.pos.x, game.pos.z - runner.pos.z)
  game.look(game.yaw - yaw + .12, 0) // Lead the runner coming off the service lane.
  game.attack()
  game.update(.83, forward)
  assert.equal(runner.dead,false)
  assert.equal(runner.kind,'fists')
  assert.ok(runner.stun>0 && runner.reel)
  assert.ok(events.includes('disarm'))
  assert.ok(events.includes('cancel'))
  assert.equal(game.item.kind, 'fists')
  assert.ok(!game.drops.some(d => d.kind === 'shard'))
})

test('a moving target can leave the line of flight before a shot arrives', () => {
  const run = angle => {
    const { game } = start(1)
    game.take()
    game.update(.15, idle)
    assert.equal(game.item.kind, 'lance')
    game.look(angle,0)
    game.attack()
    game.update(.25,forward)
    assert.equal(game.kills,0)
    game.update(.54,forward)
    return game
  }
  assert.equal(run(0).kills,0)
  const led = run(.095)
  assert.equal(led.kills,1)
  assert.ok(led.bolts.some(b=>b.kind==='lance' && b.hit.size===1))
})

test('the disc finishes the first target and misses a player who keeps moving sideways', () => {
  const { game } = start(2)
  game.take()
  game.update(.15, idle)
  assert.equal(game.item.kind, 'disc')
  game.look(-.28,0)
  game.attack()
  assert.equal(game.item.kind, 'fists')
  const strafe={x:.2,z:0}
  game.update(1.06, strafe)
  assert.equal(game.kills, 1)
  game.update(2.4, strafe)
  assert.equal(game.item.kind, 'fists')
  assert.equal(game.catches, 0)
  assert.equal(game.kills, 1)
})

test('parrying an incoming volley reverses a live bolt without spending ammo', () => {
  const { game, events } = start()
  let incoming
  for (let i = 0; i < 200 && !incoming; i++) {
    game.update(1/60, back)
    incoming = game.bolts.find(b => b.hostile && b.pos.distanceTo(game.eye) < 2.5)
  }
  assert.ok(incoming)
  game.attack(true)
  assert.equal(incoming.hostile,true)
  game.update(.13,idle)
  assert.equal(incoming.hostile, false)
  assert.ok(incoming.reflected)
  assert.equal(game.parries, 1)
  game.update(1.1, back)
  assert.equal(game.kills, 1)
  assert.equal(game.life, game.maxLife)
  assert.equal(game.item.ammo, gear.pulse.ammo)
  assert.ok(events.includes('parry'))
})

test('without a defense the player loses and simulation stops', () => {
  const { game, events } = start()
  game.update(15, forward)
  assert.equal(game.finished, 'lost')
  assert.equal(game.life, 0)
  assert.equal(events.filter(e => e === 'hurt').length, game.maxLife)
  assert.equal(game.update(1, forward), 0)
})

function wrap(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle))
}

// Everyone on the floor is solid. A lane is crowded when a standing actor
// or a materializing figure sits across it.
function crowded(game, move, length, skip) {
  return bodies(game, game).some(b => {
    if (b.id === skip?.id || Math.abs(b.pos.y - game.pos.y) > 1.6) return false
    const t = Math.max(0, Math.min(1, b.pos.clone().sub(game.pos).dot(move) / length))
    const p = game.pos.clone().addScaledVector(move, length * t)
    return Math.hypot(p.x - b.pos.x, p.z - b.pos.z) < .33 + b.radius + .05
  })
}
const lane = (game, move, length, skip) => !crowded(game, move, length, skip) &&
  game.space.walkable(game.pos, game.pos.clone().addScaledVector(move, length), .33)

// How far a dash along move would carry the player past the scenery.
function travel(game, move, length) {
  const p = game.pos.clone(), step = move.clone().multiplyScalar(.1)
  for (let d = 0; d < length; d += .1) game.space.move(p, step, .33, game.height)
  return Math.hypot(p.x - game.pos.x, p.z - game.pos.z)
}

// Turn a stride that would press into another body toward the nearer open
// side. Walls are left to the navigation graph.
function around(game, input, length, skip) {
  if (!input.x && !input.z) return input
  if (!crowded(game, game.moveDir(input), length, skip)) return input
  for (const turn of [.5, -.5, 1, -1, 1.57, -1.57]) {
    const c = Math.cos(turn), s = Math.sin(turn)
    const option = { x: input.x * c - input.z * s, z: input.x * s + input.z * c }
    if (lane(game, game.moveDir(option), .6, skip) && !crowded(game, game.moveDir(option), length, skip)) return option
  }
  return input
}

// Input-only campaign driver. Approach the closest exposed sentinel using the
// room's navigation graph and turn at a bounded rate. All damage, inventory,
// cooldowns, time dilation and wave transitions go through normal gameplay.
function playFrame(game, dt) {
  if(game.intro) return game.update(dt,idle)
  const distance = e => e.pos.distanceTo(game.pos)
  const active = game.enemies.filter(e => !e.dead).sort((a, b) => distance(a) - distance(b))
  if(game.destination) {
    const p=game.routePoint()
    const angle=game.yaw-Math.atan2(game.pos.x-p.x,game.pos.z-p.z)
    return game.update(dt,{x:Math.sin(angle),z:Math.cos(angle)})
  }
  if (!active.length) {
    // A shot can outlive its owner while reinforcements are pending.
    if (game.bolts.some(b => b.hostile && b.pos.distanceTo(game.eye) < 2.1)) game.attack(true)
    return game.update(dt, idle)
  }
  const eye = game.eye
  const enemy = active.find(e => game.space.clear(eye, up(e.pos, 1.3))) ?? active[0]
  // Follow the visible face through a stagger. A fixed chest-height
  // point gets covered by the sleeves as the Tank raises his arms.
  const target = enemy.boss && enemy.armored
    ? suitPose(game,enemy).head.position.clone().applyAxisAngle(vec(0,1,0),enemy.shieldYaw ?? enemy.gait.yaw).add(enemy.pos)
    : up(enemy.pos, 1.32)
  const range = distance(enemy)
  // Estimate screen motion for the test player. Slow bolts give a
  // sidestepping character time to leave the original line of sight.
  const speed = gear[game.item.kind].speed
  const lead = speed ? Math.min(.6, Math.max(0,range-.9)/speed) : 0
  const yaw = Math.atan2(eye.x - target.x - enemy.gait.vx*lead, eye.z - target.z - enemy.gait.vz*lead)
  const depth=enemy.boss && enemy.armored ? Math.hypot(target.x-eye.x,target.z-eye.z) : range
  const pitch = Math.atan2(target.y - eye.y, depth)
  const turn = angle => Math.max(-dt * 9, Math.min(dt * 9, angle))
  const item = game.item
  const reach = gear[item.kind].range
  // Only turn once per frame. Tracking an opponent and a floor pickup
  // at the same time can leave the camera stuck between the two.
  const needSpare=game.boss && (!reach || item.kind==='fists')
  // A nearby drop can be underneath the stairs. Prefer spares the
  // navigation graph can approach at their actual height.
  const spare=needSpare && game.drops.filter(d=>d.ground && gear[d.kind].range &&
    game.space.walkable(d.pos,d.pos,.365))
    .sort((a,b)=>distance(a)-distance(b))[0]
  if(!spare) game.look(turn(wrap(game.yaw - yaw)), turn(game.pitch - pitch))

  const ranged = item.ammo && !reach
  const clear = game.space.clear(eye, target, .03)
  const aligned = Math.abs(wrap(game.yaw - yaw)) < .03
  // Allow for the windup at speed. A distant incoming bolt should
  // trigger a sidestep instead of spending a blade swing too early.
  const blade = item.kind==='saber'
  const intercept = blade ? bladeReach+.34 : (reach || 2.15)+.58
  const approaching = game.bolts.some(b => {
    if (!b.hostile || b.pos.distanceTo(eye) >= intercept) return false
    const direction = b.pos.clone().sub(eye).normalize()
    return !game.scenery.obstructs(eye,b.pos) && game.dir.dot(direction) > (blade ? .58 : .2) && b.dir.dot(direction) < -.86
  })
  // Avoid starting a windup just before a parry opportunity.
  const incoming = game.bolts.some(b => b.hostile && b.pos.distanceTo(eye) < 4)
  const barrier = reach && game.scenery.first(eye,target.clone().sub(eye))
  if (aligned && barrier?.prop.kind==='glass' && eye.distanceTo(barrier.point)<reach) game.attack()
  else if (approaching && range > 1.82) game.attack(!reach)
  else if (!game.boss) {
    if (!item.ammo || ((item.kind === 'maul' || blade) && aligned && clear && range > 4 && range < 9)) game.toss()
    else if (item.kind === 'fists' && game.target() && !incoming) game.take()
    else if (aligned && clear && (ranged || range < reach - .2) && (!incoming || gear[item.kind].speed || reach)) game.attack()
  }

  // Let the input player step out of danger when a shot approaches from
  // the side, from behind, or during an action cooldown.
  for(const b of game.bolts) {
    if (!b.hostile || (!game.cool && approaching)) continue
    const toPlayer=up(game.pos,1).sub(b.pos)
    const depth=toPlayer.dot(b.dir)
    if (depth<0 || depth>3) continue
    const off=toPlayer.addScaledVector(b.dir,-depth)
    if (Math.hypot(off.x,off.z)>.47 || Math.abs(off.y)>1) continue
    const side=off.x*b.dir.z-off.z*b.dir.x<0 ? -1 : 1
    const theta=game.yaw-Math.atan2(b.dir.x,b.dir.z)
    const dodge={x:side*Math.cos(theta),z:-side*Math.sin(theta)}
    // A closing volley can pin the player against a railing. Use the
    // available dash when a sidestep no longer has enough time.
    if (depth<1.8 && !game.dashWait) game.evade(dodge)
    return game.update(dt,dodge)
  }
  if (game.boss) {
    // Keep a reusable strike for the duel. Route to a spare when the
    // last regular wave left us with too few shots to break the guard.
    const advance = pos => {
      const p=game.space.waypoint(game.pos,pos)
      const a=game.yaw-Math.atan2(game.pos.x-p.x,game.pos.z-p.z)
      return game.update(dt,{x:Math.sin(a),z:Math.cos(a)})
    }
    if(spare) {
      const p=spare.pos.clone().sub(eye)
      const angle=Math.atan2(-p.x,-p.z)
      game.look(turn(wrap(game.yaw-angle)),turn(game.pitch-Math.asin(p.y/p.length())))
      if(gear[game.target()?.obj.kind]?.range) game.take()
      return advance(spare.pos)
    }
    const closed=game.boss.counter>0
    const gap=reach ? reach-.22 : 5
    if(!closed && !(enemy.deflector && enemy.charge>.25) && aligned && clear && range<gap && item.ammo) game.attack()
    // Move out of a committed line while the guard recovers. Dash at
    // the glint rather than spending the escape on the approach.
    if(active.some(e=>e.check && e.charge>.68)) game.evade(back)
    if(gear[enemy.kind].range && enemy.charge>.3 && !game.dashWait) {
      // When pinned in a corner, try the diagonals. Even without a
      // full lane the dash can carry the player through the swing.
      // The opponent is solid, so a lane through the suit is closed.
      // In a tight corner take the longest dash that slips past it.
      const options=[back,right,{x:-1,z:0},forward,{x:-1,z:-1},{x:1,z:-1},{x:1,z:1},{x:-1,z:1}]
      const escape=options.find(dir=>lane(game,game.moveDir(dir),3.8)) ??
        options.find(dir=>lane(game,game.moveDir(dir),1.6)) ??
        options.filter(dir=>!crowded(game,game.moveDir(dir),3.8))
          .map(dir=>({dir,travel:travel(game,game.moveDir(dir),3.8)}))
          .sort((a,b)=>b.travel-a.travel)[0]?.dir
      game.evade(escape ?? forward)
    }
    if(!clear || range>Math.max(5,gap)) return advance(enemy.pos)
    const desired=closed ? 4 : gap-.15
    // Give ground faster when outranged by a melee suit. Keep moving
    // across the lane at full speed when tracking a ranged threat.
    const strafe=reach < gear[enemy.kind].range ? .5 : 1
    const stride={x:closed?-strafe:0,z:range>desired?1:range<desired-.4?-1:0}
    // Under crossfire a retreat into a wall leaves the second lane
    // exposed. Reverse the sidestep before the next volley arrives.
    if(active.length>1 && stride.x) {
      const probe=game.pos.clone().addScaledVector(game.moveDir(stride),1.4)
      if(!game.space.walkable(game.pos,probe,.33)) stride.x*=-1
    }
    // Backed against a wall, slide along it instead of pressing into it.
    return game.update(dt,around(game,stride,1,enemy))
  }
  const keepDistance = ranged ? 6 : item.kind === 'fists' ? 1.6 : reach - .45
  if (clear && range <= keepDistance) return game.update(dt, idle)
  const path = game.space.waypoint(game.pos, enemy.pos)
  const theta = game.yaw - Math.atan2(game.pos.x - path.x, game.pos.z - path.z)
  // Step around other actors and arriving figures on the way.
  const input = around(game, { x: Math.sin(theta), z: Math.cos(theta) }, 1.2, enemy)
  if (game.pos.distanceTo(path) > 4.2 && !approaching && !crowded(game, game.moveDir(input), 3.8, enemy)) game.evade(input)
  game.update(dt, input)
}

for (const [index, name] of arenas.entries()) {
  for (const difficulty of [0, 1, 2]) {
    const lives = [4, 2, 1][difficulty]
    test(name + ' can be cleared using player inputs at ' + lives + ' HP', () => {
      const events = []
      const game = new Game(maps[index], index, difficulty, false, type => events.push(type))
      assert.equal(game.maxLife, lives)
      for (let i = 0; i < 45 * (game.finale ? 155 : 105) && !game.finished; i++) playFrame(game, 1/45)
      assert.equal(game.finished, 'won', 'ended in wave ' + game.wave + ' after ' + game.kills + ' kills')
      assert.ok(game.life > 0)
      assert.equal(game.remaining, 0)
      const extra=game.finale ? bosses[game.finale].cast.length : 0
      assert.equal(game.kills, maps[index].waves.reduce((n,w)=>n+waveSize(w.length,difficulty),0)+extra)
      assert.equal(events.filter(type=>type==='bossClear').length,extra ? 1 : 0)
      assert.equal(events.filter(type => type === 'clear').length, 3)
      assert.ok(game.score > 0)
    })
  }
}

test('endless mode continues into a new wave after clearing the third', () => {
  const game = new Game(maps[0], 0, 1, true)
  for (let i = 0; i < 45 * 105 && (game.wave < 4 || !game.remaining) && !game.finished; i++) playFrame(game, 1/45)
  assert.equal(game.wave, 4)
  assert.equal(game.finished, '')
  assert.ok(game.remaining > 0)
  assert.ok(game.life <= game.maxLife)
})
