import test from 'node:test'
import assert from 'node:assert/strict'
import { Take } from '../src/replay.js'

for (const shuffle of [false,true]) test('replaying a '+(shuffle?'shuffled':'scripted')+' run preserves events and scores',()=>{
  const tape=new Take(0,1,false,shuffle)
  tape.seed=58204
  const live=[],replayed=[]
  const game=tape.create(event=>live.push(event))
  const input={ x:0,z:0,fire:false,crouch:false }
  for (let i=0;i<300;i++) tape.record(game,1/60,input)
  assert.ok(game.enemies.length)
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
    const warnings=game.warnings.map(w=>w.pos.clone())
    assert.equal(game.enemies.length,0)
    assert.equal(game.bolts.length,0)
    for (let frame=0;frame<5*hz-1;frame++) tape.record(game,1/hz,idle)
    assert.equal(game.enemies.length,0)
    assert.equal(game.bolts.length,0)
    tape.record(game,1/hz,idle)
    assert.deepEqual(game.enemies.map(e=>e.pos),warnings)
    assert.equal(game.warnings.length,0)
    const shot = game.bolts[0]
    const runner = game.enemies.find(e => e.type==='runner')
    const start = shot.pos.clone(), feet = runner.pos.clone()
    for (let frame=0; frame<2*hz; frame++) tape.record(game, 1/hz, idle)

    assert.ok(Math.abs(game.time - .49) < 1e-8)
    assert.ok(Math.abs(start.distanceTo(shot.pos) - shot.speed * (game.time-game.waveStart)) < 1e-8)
    assert.ok(Math.abs(feet.distanceTo(runner.pos) - .49) < 1e-8)
    const replay = tape.playback()
    let done = false
    for (let i=0; i<7*hz && !done; i++) done = replay.advance(1/60).complete
    assert.ok(done)
    assert.equal(replay.game.time, game.time)
    assert.deepEqual(replay.game.bolts[0].pos, shot.pos)
    assert.deepEqual(replay.game.enemies.map(e=>e.pos), game.enemies.map(e=>e.pos))
  }
})

test('entrance countdown uses active seconds even when long frames cap the physics clock', () => {
  const tape=new Take(0,1,false,false)
  const game=tape.create()
  for (let i=0; i<24; i++) tape.record(game,.085,{x:0,z:0,activeSeconds:.2})
  assert.equal(game.enemies.length,0)
  assert.ok(Math.abs(game.warnings[0].left-.2)<1e-8)
  tape.record(game,.085,{x:0,z:0,activeSeconds:.2})
  assert.equal(game.enemies.length,3)
  const replay=tape.playback()
  while (!replay.advance(1/30).complete) {}
  assert.deepEqual(replay.game.enemies.map(e=>e.pos),game.enemies.map(e=>e.pos))
})

function finale() {
  const tape=new Take(3,1,false,false)
  tape.options[0]={...tape.options[0],checkpoints:null,waves:[[],[],[]]}
  return tape
}

test('a slow recording replays the five-second reveal in sync with its music',()=>{
  const tape=finale(), game=tape.create()
  const idle={x:0,z:0,activeSeconds:.2}
  for(let i=0;i<27;i++) tape.record(game,.085,idle)
  assert.ok(game.boss && !game.intro)
  const copy=tape.playback()
  for(let i=0;i<25;i++) copy.advance(.1)
  assert.ok(copy.game.intro)
  assert.ok(Math.abs(copy.game.intro.age-2.5)<.21)
  for(let i=0;i<28;i++) copy.advance(.1)
  assert.equal(copy.game.intro,null)
  assert.deepEqual(copy.game.enemies.map(e=>e.pos),game.enemies.map(e=>e.pos))
})

test('an input pressed during the reveal cannot leak into the first post-cut replay substep',()=>{
  const tape=finale()
  const input={x:0,z:0,fire:false,crouch:false}
  const game=tape.create(event=>{
    // Live controls release their held state on the handoff.
    if(event==='bossFight') Object.assign(input,{x:0,z:0,fire:false,crouch:false})
  })
  tape.record(game,.02,input)
  const start=game.pos.clone()
  input.z=1
  input.crouch=true
  for(let i=0;i<60;i++) tape.record(game,.085,input)
  assert.equal(game.intro,null)
  assert.deepEqual(game.pos,start)
  const copy=tape.playback()
  while(!copy.advance(.1).complete) {}
  assert.deepEqual(copy.game.pos,game.pos)
  assert.equal(copy.game.slide,game.slide)
  assert.equal(copy.game.time,game.time)
})

test('a replay frame limit does not carry planning-time debt into the reveal',()=>{
  const tape=finale(), game=tape.create()
  const idle={x:0,z:0}
  for(let i=0;i<180;i++) tape.record(game,1/120,idle)
  const copy=tape.playback()
  copy.advance(1)
  const before=copy.game.intro.age
  copy.advance(1/60)
  assert.ok(copy.game.intro.age-before<.03)
})
