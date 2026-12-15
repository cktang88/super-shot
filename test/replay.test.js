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
