import test from 'node:test'
import assert from 'node:assert/strict'
import { Take } from '../src/replay.js'

for (const shuffle of [false,true]) test('replaying a '+(shuffle?'shuffled':'scripted')+' run preserves events and scores',()=>{
  const tape=new Take(0,1,false,shuffle)
  const live=[],replayed=[]
  const game=tape.create(event=>live.push(event))
  const input={ x:0,z:0,fire:false,crouch:false }
  tape.apply(game,'attack')
  for (let i=0;i<1800 && !game.finished;i++) {
    input.z=i<32?0:1
    if (i===13) tape.apply(game,'take')
    if (i===34) tape.apply(game,'toss')
    if (i===78) tape.apply(game,'evade',{x:1,z:0})
    if (i===102) tape.apply(game,'jump')
    if (i===124) tape.apply(game,'look',.37,-.12)
    tape.record(game,1/60,input)
  }
  assert.ok(game.finished)
  const copy=tape.playback(event=>replayed.push(event))
  let done=false
  for(let i=0;i<1500 && !done;i++) done=copy.advance(1/42).complete
  assert.ok(done)
  assert.deepEqual(replayed,live)
  for (const field of ['score','life','item','kills','catches','finished','pos','wave'])
    assert.deepEqual(copy.game[field],game[field])
})

test('the opening keeps moving before any input and replays the same idle interval', () => {
  const idle = { x:0, z:0 }
  for (const hz of [30, 60, 120]) {
    const tape = new Take(0, 1, false, false)
    const game = tape.create()
    const shot = game.bolts[0]
    const runner = game.enemies.find(e => e.type==='runner')
    const start = shot.pos.clone(), feet = runner.pos.clone()
    for (let frame=0; frame<2*hz; frame++) tape.record(game, 1/hz, idle)

    assert.ok(Math.abs(game.time - .036) < 1e-8)
    assert.ok(Math.abs(start.distanceTo(shot.pos) - shot.speed * game.time) < 1e-8)
    assert.ok(Math.abs(feet.distanceTo(runner.pos) - .126) < 1e-8)
    const replay = tape.playback()
    let done = false
    for (let i=0; i<2*hz && !done; i++) done = replay.advance(1/60).complete
    assert.ok(done)
    assert.equal(replay.game.time, game.time)
    assert.deepEqual(replay.game.bolts[0].pos, shot.pos)
    assert.deepEqual(replay.game.enemies.map(e=>e.pos), game.enemies.map(e=>e.pos))
  }
})
