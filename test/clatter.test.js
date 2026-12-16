import test from 'node:test'
import assert from 'node:assert/strict'
import { Soundscape } from '../src/audio.js'

// Capture scheduling and spatial mix without opening a system audio device.
function fixture() {
  const sound = new Soundscape()
  const levels = [], pans = [], tones = []
  sound.ctx = {
    currentTime: 0,
    createGain() {
      const gain = {}
      levels.push(gain)
      return { gain, connect() {} }
    },
    createStereoPanner() {
      const pan = {}
      pans.push(pan)
      return { pan, connect() {} }
    },
  }
  sound.fx = { context:sound.ctx }
  sound.tone = (out, at, start, end, duration) => tones.push({ at, start, duration })
  sound.rush = () => {}
  const listener = { eye:{x:0, y:1.62, z:0}, yaw:0, scale:1 }
  const hit = { kind:'mug', pos:{x:2, y:0, z:0}, normal:{y:1}, speed:6 }
  return { sound, levels, pans, tones, listener, hit }
}

test('clatter gets quieter with distance and rebounds, and pans with the camera', () => {
  const {sound, hit, listener, levels, pans} = fixture()
  for (const speed of [6, 1.8, .56]) {
    sound.ctx.currentTime += .12
    sound.clatter({...hit,speed}, listener)
  }
  listener.yaw = Math.PI
  sound.ctx.currentTime += .12
  sound.clatter({...hit,pos:{x:10,y:0,z:0}}, listener)
  assert.equal(levels.length, 4)
  const [first, second, last, distant] = levels.map(g => g.value)
  assert.ok(first > second && second > last && last > 0)
  assert.ok(first > distant && distant > 0)
  assert.ok(pans[0].value > 0 && pans[3].value < 0)
})

test('slow time lengthens tones without delaying contact, replay uses normal speed', () => {
  const {sound, hit, listener, tones} = fixture()
  listener.scale = .07
  sound.clatter(hit, listener)
  const slow = tones[0]
  tones.length = 0
  sound.ctx.currentTime = .25
  sound.clatter(hit, listener, 1)
  const replay = tones[0]
  assert.equal(slow.at, 0)
  assert.equal(replay.at, .25)
  assert.ok(slow.duration > replay.duration && slow.start < replay.start)
})

test('a burst of quiet contacts leaves room for a nearby landing', () => {
  const {sound, hit, listener, levels} = fixture()
  for(let i=0;i<20;i++) sound.clatter({...hit,speed:.75}, listener)
  for(let i=0;i<20;i++) sound.clatter(hit, listener)
  assert.equal(levels.length, 2)
  assert.ok(levels[0].value < levels[1].value)
  sound.ctx.currentTime = .1
  sound.clatter({...hit,speed:.5,pos:{x:22,y:0,z:0}}, listener)
  sound.master = 0
  sound.clatter(hit, listener)
  assert.equal(levels.length, 2)
})

test('live and replay route swings, cancellations and clatter through the active listener',()=>{
  const {sound,hit,listener,tones,pans}=fixture()
  listener.pos={x:0,z:0}
  listener.scale=.07
  sound.event('clatter',hit,listener)
  const slow=tones[0].duration
  sound.ctx.currentTime+=.4
  tones.length=0
  sound.event('clatter',hit,listener,1)
  assert.ok(tones[0].duration<slow)
  for(const rate of [undefined,1]) {
    sound.ctx.currentTime+=.5
    tones.length=pans.length=0
    listener.yaw=0
    sound.event('enemySwing',{...hit,kind:'maul'},listener,rate)
    assert.ok(tones.length>0)
    tones.length=0
    listener.yaw=Math.PI
    sound.event('cancel',hit,listener,rate)
    assert.ok(tones.length>0)
    assert.deepEqual(pans.map(p=>p.value),[.25,-.25])
  }
})

test('startup events tolerate locked audio and an unassigned game',()=>{
  const sound=new Soundscape()
  sound.event('wave')
  sound.event('clatter')
  const {sound:ready,hit,tones,pans}=fixture()
  ready.event('clatter',hit)
  assert.equal(tones.length,0)
  ready.event('enemySwing',{...hit,kind:'maul'})
  assert.ok(tones.length)
  assert.equal(pans.length,0)
})
