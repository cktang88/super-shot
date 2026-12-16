import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { Soundscape } from '../src/audio.js'
import { itinerary, tutorial } from '../src/itinerary.js'
import { playlist, Score } from '../src/score.js'

function studio(load=async file=>({file,duration:100})) {
  const calls=[], nodes=[]
  const connection=()=>({
    connect(target){this.target=target},
    disconnect(){this.target=null},
  })
  const ctx={currentTime:0,state:'running',
    createBufferSource(){
      const node={...connection(),start(t){this.startTime=t},stop(t){this.stopTime=t}}
      nodes.push(node)
      return node
    },
    createGain:()=>({...connection(),gain:{
      value:1,
      setValueAtTime(v,t){this.value=v;this.start=t},
      linearRampToValueAtTime(v,t){this.ramp=[v,t]},
      cancelScheduledValues(){delete this.ramp},
      setTargetAtTime(v){this.value=v},
    }}),
  }
  const score=new Score(ctx,{},(file,signal)=>{
    calls.push({file,signal})
    return load(file,signal)
  })
  return {score,ctx,nodes,calls}
}

test('the tutorial and every campaign location select a distinct local recording',async()=>{
  const {score,calls}=studio()
  const locations=[tutorial,...itinerary]
  for (const index of locations) await score.update(true,index)
  assert.deepEqual(calls.map(x=>x.file),locations.map(String))
  const masters=new Set()
  for (const {file} of calls) {
    const data=readFileSync(new URL('../src/music/'+file+'.mp3',import.meta.url))
    assert.equal(data.toString('ascii',0,3),'ID3')
    masters.add(createHash('sha256').update(data).digest('hex'))
  }
  assert.equal(masters.size,locations.length)
})

test('a single audio-clock loop continues through pause, mute, retry and replay',async()=>{
  const {score,ctx,nodes,calls}=studio()
  const sound=new Soundscape()
  sound.ctx=ctx
  sound.track=sound.output=sound.orchestra=ctx.createGain()
  sound.filter={frequency:{setTargetAtTime(){}}}
  sound.score=score
  sound.bossScore={update(){}}
  sound.update('menu',0,false,0)
  for (const [master,music] of [[0,1],[1,0]]) {
    sound.volume(master,music)
    sound.update('play',1,false,6)
  }
  assert.equal(calls.length,0)
  sound.volume(1,1)
  sound.update('play',.07,false,6)
  await Promise.resolve()
  for (const mode of ['pause','play','falling','lost','loading','resetting','play','won','play']) {
    ctx.currentTime+=103
    sound.volume(1,mode==='lost'?0:1)
    sound.update(mode,1,false,mode==='pause'?undefined:6)
  }
  assert.deepEqual(calls.map(x=>x.file),['6'])
  assert.equal(nodes.length,1)
  assert.equal(nodes[0].loop,true)
  assert.equal(nodes[0].stopTime,undefined)
  sound.update('menu',0,false,0)
  assert.ok(nodes[0].stopTime>ctx.currentTime)
  assert.equal(nodes[0].target.gain.ramp[0],0)
  nodes[0].onended()
  assert.equal(nodes[0].target,null)
})

test('crossfade starts only when the next cue is ready and releases the old buffer',async()=>{
  const {score,nodes,ctx}=studio()
  await score.update(true,2)
  const first=nodes[0].target
  assert.equal(first.gain.value,playlist[2].gain)
  const loaded=score.update(true,1)
  assert.equal(nodes[0].stopTime,undefined)
  ctx.currentTime=3
  await loaded
  const incoming=nodes[1].target.gain
  assert.equal(nodes[1].startTime,3)
  assert.equal(incoming.value,0)
  assert.ok(nodes[0].stopTime>3)
  assert.deepEqual(first.gain.ramp,[0,nodes[0].stopTime])
  assert.deepEqual(incoming.ramp,[playlist[1].gain,nodes[0].stopTime])
  nodes[0].onended()
  assert.equal(first.target,null)
  assert.equal(nodes[0].target,null)
})

test('an obsolete decode cannot replace a newer selection, even after returning to the same map',async()=>{
  const waiting=[]
  const {score,nodes,calls}=studio(()=>new Promise(resolve=>waiting.push(resolve)))
  const first=score.update(true,0)
  score.update(true,0)
  const second=score.update(true,6)
  const last=score.update(true,0)
  assert.equal(calls.length,3)
  assert.ok(calls[0].signal.aborted && calls[1].signal.aborted)
  waiting[0]({})
  await first
  score.update(true,0)
  assert.equal(calls.length,3)
  waiting[2]({version:3})
  await last
  waiting[1]({})
  await second
  assert.deepEqual(nodes.map(node=>node.buffer.version),[3])
  const cancelled=score.update(true,4)
  score.update(true,null)
  waiting[3]({})
  await cancelled
  assert.equal(nodes.length,1)
  assert.ok(nodes[0].stopTime)
})

test('failed requests back off, retry and never mask a different location',async t=>{
  t.mock.method(console,'warn',()=>{})
  const {score,nodes,calls,ctx}=studio(async file=>{
    if (file==='5' || calls.length===1) throw Error('offline')
    return {file}
  })
  await score.update(true,1)
  ctx.currentTime=3
  await score.update(true,1)
  assert.equal(calls.length,1)
  ctx.currentTime=12
  await score.update(true,1)
  await score.update(true,5)
  await score.update(true,0)
  assert.deepEqual(nodes.map(node=>node.buffer.file),['1','0'])
})
