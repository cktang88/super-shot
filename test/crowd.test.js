import { skipOpening } from '../tools/fixture.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { maps } from '../src/levels.js'
import { playerRadius, actorRadius } from '../src/crowd.js'

const contact = playerRadius + actorRadius
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const forward = { x:0, z:1 }
const idle = { x:0, z:0 }

// Keep the player alive so the assertions follow movement, not a defeat.
function rooftop() {
  const game = skipOpening(new Game(maps[0],0,0,false))
  return { game, enemy: game.enemies[0] }
}

test('the player cannot walk through a standing opponent', () => {
  const { game, enemy } = rooftop()
  // The first suit starts on the player's line, straight ahead.
  assert.ok(game.pos.z > enemy.pos.z)
  let closest = Infinity
  for (let i = 0; i < 150; i++) {
    game.invuln = 1
    game.update(1/60,forward)
    closest = Math.min(closest,flat(game.pos,enemy.pos))
  }
  assert.ok(closest > contact - 1e-6, 'closest approach ' + closest)
})

test('a dash stops at an opponent instead of passing through', () => {
  const { game, enemy } = rooftop()
  game.evade(forward)
  for (let i = 0; i < 30; i++) {
    game.invuln = 1
    game.update(1/60,forward)
    assert.ok(flat(game.pos,enemy.pos) > contact - 1e-6)
  }
  assert.ok(game.pos.z > enemy.pos.z)
})

test('a figure materializing at a marker is solid for the whole warning', () => {
  const game = new Game(maps[0],0,0,false)
  const [w] = game.warnings
  assert.ok(!w.cue && w.left > 4.9)
  game.pos.set(w.pos.x + .05,w.pos.y,w.pos.z)
  game.update(1/60,idle)
  assert.ok(flat(game.pos,w.pos) > contact - 1e-6)
  // Pressing into the figure only slides around it.
  for (let i = 0; i < 60; i++) {
    const toward = Math.atan2(game.pos.x - w.pos.x,game.pos.z - w.pos.z)
    game.look(game.yaw - toward,0)
    game.update(1/60,forward)
    assert.ok(flat(game.pos,w.pos) > contact - 1e-6)
  }
  assert.ok(game.warnings.includes(w) && w.left < 4)
})

test('an actor walking in through an entrance shoulders the player aside', () => {
  const map = maps[0]
  const game = new Game({...map,waves:[[[map.spawns.length-1,'pulse',0]]]},0,0,false)
  const [w] = game.warnings
  const walker = w.cue.actor
  // Let the walk across the floor start, then stand on the actor's route.
  for (let i = 0; i < 240 && walker.pos.distanceTo(w.cue.start) < .5; i++) game.update(1/60,idle)
  const ahead = w.pos.clone().sub(walker.pos).setY(0).normalize()
  game.pos.copy(walker.pos).addScaledVector(ahead,.9)
  const start = game.pos.clone()
  let closest = Infinity
  for (let i = 0; i < 90 && !w.cancelled; i++) {
    game.update(1/60,idle)
    closest = Math.min(closest,flat(game.pos,walker.pos))
  }
  // The walker moves after the player settles, so allow one substep.
  assert.ok(closest > contact - .03, 'closest approach ' + closest)
  assert.ok(game.pos.distanceTo(start) > .2)
})

test('opponents keep their own space while they crowd the player', () => {
  const { game } = rooftop()
  for (let i = 0; i < 300; i++) {
    game.invuln = 1
    game.update(1/60,idle)
    const standing = game.enemies.filter(e => !e.dead && !e.knockdown)
    for (const [n,a] of standing.entries()) {
      assert.ok(flat(a.pos,game.pos) > contact - .02)
      for (const b of standing.slice(n+1)) assert.ok(flat(a.pos,b.pos) > 2*actorRadius - .02)
    }
  }
  assert.ok(game.enemies.length >= 2)
})
