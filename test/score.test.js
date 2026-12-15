import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { playlist, Score } from '../src/score.js'

test('music cycles through three distinct local masters with scheduled crossfades',async()=>{
  const calls=[],starts=[],envelopes=[]
  const ctx={currentTime:0,
    createBufferSource:()=>({connect(){},start:t=>starts.push(t)}),
    createGain:()=>{
      const points=[]
      envelopes.push(points)
      return {connect(){},gain:{
        setValueAtTime:(v,t)=>points.push([t,v]),
        linearRampToValueAtTime:(v,t)=>points.push([t,v]),
      }}
    },
  }
  const score=new Score(ctx,{},async name=>{
    calls.push(name)
    const file=readFileSync(new URL('../src/music/'+name+'.mp3',import.meta.url))
    assert.equal(file.toString('ascii',0,3),'ID3')
    return {duration:68}
  })
  await score.update(false)
  assert.equal(calls.length,0)
  for (let i=0;i<4;i++) {
    await Promise.all([score.update(true),score.update(true)])
    ctx.currentTime=score.end-6
  }
  assert.equal(new Set(playlist.map(c=>c.file)).size,3)
  assert.deepEqual(calls,['blacktop','deadline','first-light','blacktop'])
  for(let i=1;i<starts.length;i++){
    assert.ok(Math.abs(starts[i]-starts[i-1]-66.8)<1e-6)
    assert.deepEqual(envelopes[i][0],[envelopes[i-1][2][0],0])
    assert.deepEqual(envelopes[i-1][3],[envelopes[i][1][0],0])
  }
})
