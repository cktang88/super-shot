import test from 'node:test'
import assert from 'node:assert/strict'
import { BossScore } from '../src/boss-score.js'
import { bosses } from '../src/bosses.js'
import { itinerary, tutorial } from '../src/itinerary.js'
import { Listening, tracks } from '../src/listening.js'

const connection=()=>({
  connect(target){this.target=target},
  disconnect(){this.target=null},
})
const createGain=()=>({...connection(), gain:{
  setTargetAtTime(){}, cancelScheduledValues(){}, setValueAtTime(){}, linearRampToValueAtTime(){},
}})

function studio(load=async file=>({duration:30,file})) {
  const ctx={currentTime:0, state:'running', sampleRate:44100, createGain,
    createBufferSource:()=>({...connection(),
      start(t,offset){this.offset=offset},
      stop(t){this.stopTime=t},
    }),
  }
  return new Listening({ctx,unlock(){},track:{},score:{load},bossScore:{prepare(){}}})
}

test('the music room covers every map and every miniboss',()=>{
  assert.deepEqual(tracks.filter(t=>!t.boss).map(t=>t.map),[tutorial,...itinerary])
  assert.deepEqual(tracks.filter(t=>t.boss).map(t=>t.boss),Object.keys(bosses))
  assert.ok(tracks.every(t=>t.duration>5 && t.bpm>0 && t.title && t.location))
})

test('seek, pause, resume and repeat follow the shared audio clock and music bus',async()=>{
  const p=studio(), {ctx}=p.audio
  await p.play()
  const first=p.node
  assert.equal(first.target.target,p.audio.track)
  ctx.currentTime=6
  p.pause()
  assert.ok(first.stopTime>6)
  ctx.currentTime=12
  assert.equal(p.time,6)
  p.seek(9)
  await p.toggle()
  assert.equal(p.node.offset,9)
  assert.equal(p.node.buffer,first.buffer)
  first.onended()
  assert.equal(first.target,null)
  assert.equal(p.index,0)
  p.repeat=true
  await p.seek(29)
  ctx.currentTime=15
  assert.equal(p.time,2)
  assert.equal(p.node.loop,true)
  p.repeat=false
  assert.equal(p.time,2)
  p.node.onended()
  await Promise.resolve()
  assert.equal(p.index,1)
  assert.equal(p.node.buffer.file,String(itinerary[0]))
  p.stop()
  assert.equal(p.playing,false)
  assert.equal(p.time,0)
  assert.equal(p.buffer,null)
})

test('superseded requests cannot restart playback or replace a new selection',async()=>{
  const pending=[]
  const p=studio((file,signal)=>new Promise(resolve=>pending.push({signal,resolve})))
  const old=p.play(), current=p.next()
  assert.equal(p.loading,true)
  assert.equal(pending[0].signal.aborted,true)
  p.seek(4)
  pending[1].resolve({duration:60})
  await current
  pending[0].resolve({duration:90})
  await old
  assert.equal(p.time,4)
  assert.equal(p.duration,60)
  const last=p.next()
  p.stop()
  pending[2].resolve({duration:60})
  await last
  assert.equal(p.playing,false)
  assert.equal(p.buffer,null)
})

test('track failure can be retried',async t=>{
  t.mock.method(console,'warn',()=>{})
  const p=studio(async()=>{throw Error('offline')})
  await p.play()
  assert.ok(p.error)
  assert.equal(p.playing,false)
  p.audio.score.load=async()=>({duration:40})
  await p.play()
  assert.equal(p.error,'')
  assert.equal(p.playing,true)
})

test('boss playback joins the entrance and one complete arrangement, then wraps to Rehearsal',async t=>{
  const events=[]
  t.mock.method(BossScore.prototype,'beat',function(time,step){events.push([this.intro,time,step])})
  const previous=globalThis.OfflineAudioContext
  t.after(()=>{globalThis.OfflineAudioContext=previous})
  globalThis.OfflineAudioContext=class {
    constructor(channels,length,rate){this.duration=length/rate; this.createGain=createGain}
    async startRendering(){return {duration:this.duration}}
  }
  const p=studio()
  await p.previous()
  assert.equal(p.index,tracks.length-1)
  assert.deepEqual(events[0],[true,0,0])
  assert.deepEqual(events[32],[false,5,0])
  assert.ok(Math.abs(events.at(-1)[1]+15/p.track.bpm-p.duration)<.0001)
  assert.equal(p.audio.bossScore.theme,undefined)
  p.node.onended()
  await Promise.resolve()
  assert.equal(p.index,0)
  assert.equal(p.node.buffer.file,String(tutorial))
})
