import test from 'node:test'
import assert from 'node:assert/strict'
import { Soundscape } from '../src/audio.js'
import { BossScore } from '../src/boss-score.js'

// Drive Web Audio's scheduling clock without a device or real-time delays.
function studio() {
  const sound=new Soundscape()
  const notes=[]
  const ctx=sound.ctx={currentTime:0,state:'running',createGain:()=>({
    gain:{value:1,setTargetAtTime(v){this.value=v}},connect(){},
  })}
  sound.fx={context:ctx}
  sound.track=sound.output=sound.orchestra=ctx.createGain()
  sound.filter={frequency:{setTargetAtTime(){}}}
  sound.score={update(){}}
  sound.tone=(out,t,hz)=>notes.push({out,t,hz})
  sound.rush=()=>{}
  const bed=ctx.createGain()
  const cue=sound.bossScore=new BossScore(sound,bed)
  const at=(t,mode='play')=>{
    ctx.currentTime=t
    sound.update(mode,.07)
  }
  return {sound,cue,bed,notes,at}
}

test('the reveal lands at 2.5 seconds and each boss has a different fight tempo',()=>{
  const tempos=new Set()
  for(const boss of ['tank','counter','twins','ghost','king']){
    const {sound,cue,bed,notes,at}=studio()
    sound.play('bossIntro',boss)
    assert.equal(bed.gain.value,0)
    for(let i=0;i<50;i++)at(i*.1)
    assert.deepEqual(notes.filter(n=>n.hz===146).slice(0,2).map(n=>n.t),[0,2.5])
    const intro=cue.bus
    at(5)
    sound.play('bossFight',boss)
    tempos.add(cue.interval)
    assert.equal(intro.gain.value,0)
    assert.ok(notes.some(n=>n.out===cue.bus && n.t===5))
    sound.play('bossClear',boss)
    at(5.2)
    assert.equal(cue.bus,null)
    assert.equal(bed.gain.value,1)
  }
  assert.equal(tempos.size,5)
})

test('pause holds the entrance, skip discards its tail, and leaving play restores the score',()=>{
  const {sound,notes,cue,at,bed}=studio()
  sound.play('bossIntro','twins')
  at(.5,'pause')
  const count=notes.length
  at(8,'pause')
  assert.equal(notes.length,count)
  at(8.5)
  assert.equal(cue.start,8)
  const old=cue.bus
  sound.play('bossFight','twins')
  assert.equal(old.gain.value,0)
  assert.equal(cue.start,8.5)
  at(9,'menu')
  assert.equal(cue.bus,null)
  assert.equal(bed.gain.value,1)
  sound.play('bossIntro','ghost')
  sound.play('start')
  assert.equal(cue.bus,null)
  assert.equal(bed.gain.value,1)
})

test('music and master mute suppress notes but preserve the phase without a backlog',()=>{
  for(const volumes of [[1,0],[0,1]]) {
    const {sound,cue,at,notes}=studio()
    sound.volume(...volumes)
    sound.play('bossFight','tank')
    at(12)
    assert.equal(notes.length,0)
    sound.volume(1,1)
    at(13)
    assert.ok(notes.length>0 && notes.every(n=>n.t>=13))
    sound.volume(...volumes)
    at(14)
    assert.equal(cue.bus,null)
  }
})
