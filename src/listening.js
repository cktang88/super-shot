import { playlist } from './score.js'
import { bossTrack, recordBoss } from './boss-score.js'
import { bosses } from './bosses.js'
import { arenas } from './levels.js'
import { itinerary, tutorial } from './itinerary.js'

// Indexed by map ID. Use the session bar counts for the running times
// before loading audio, then follow the exact decoded duration.
const sessions=[
  ['A Thousand Windows',132,65], ['Fare Jump',118,57], ['Shear',152,73],
  ['The Inside Man',122,56], ['Velvet Rope',108,52], ['Signal Bloom',170,80],
  ['Outrun the Dawn',104,48], ['Vapour Trail',126,56], ['The Last Bow',148,64],
  ['Ink Test',96,37],
]
export const tracks=[
  ...[tutorial,...itinerary].map(map=>{
    const [title,bpm,bars]=sessions[map]
    return {map,title,location:arenas[map] ?? 'Rehearsal',bpm,duration:bars*240/bpm}
  }),
  ...Object.entries(bosses).map(([boss,{name}])=>({
    boss,title:name,location:'Miniboss',...bossTrack(boss),
  })),
]

export class Listening {
  constructor(audio) {
    this.audio=audio
    this.index=0
    this.offset=0
    this.error=''
    this.repeat=false
  }

  get track() { return tracks[this.index] }
  get duration() { return this.buffer?.duration ?? this.track.duration }
  get loading() { return !!this.request }
  get playing() { return this.loading || !!this.node }
  get time() {
    if(!this.node) return this.offset
    const elapsed=this.audio.ctx.currentTime-this.start
    return this.repeat ? elapsed%this.duration : Math.min(elapsed,this.duration)
  }
  get repeat() { return this.loop }
  set repeat(value) {
    if(this.node) {
      const elapsed=this.time
      this.node.loop=value
      this.start=this.audio.ctx.currentTime-elapsed
    }
    this.loop=value
  }

  select(index) {
    this.pause()
    index=((index%tracks.length)+tracks.length)%tracks.length
    if(index!==this.index) this.buffer=null
    this.index=index
    this.offset=0
    return this.play()
  }
  next() { return this.select(this.index+1) }
  previous() { return this.select(this.index-1) }
  toggle() { return this.playing ? this.pause() : this.play() }

  seek(seconds) {
    const restart=!!this.node
    if(restart) this.pause()
    this.offset=Math.max(0,Math.min(seconds,this.duration))
    if(restart) return this.play()
  }

  pause() {
    this.request?.abort()
    this.request=null
    if(!this.node) return
    this.offset=this.time
    const now=this.audio.ctx.currentTime
    this.level.gain.cancelScheduledValues(now)
    this.level.gain.setTargetAtTime(0,now,.004)
    this.node.stop(now+.025)
    this.node=this.level=null
  }
  stop() {
    this.pause()
    this.buffer=null
    this.offset=0
    this.error=''
  }

  async play() {
    if(this.playing) return
    const audio=this.audio, {boss,map}=this.track
    this.error=''
    const request=this.request=new AbortController()
    const {signal}=request
    try {
      audio.unlock()
      const {ctx}=audio
      if(!ctx || ctx.state==='closed') throw Error('Audio unavailable')
      if(!this.buffer) {
        let buffer
        if(boss) {
          // An offline render already submitted to Web Audio cannot be
          // aborted. Let it finish before starting the latest selection.
          await audio.bossScore.prepare()
          await this.rendering?.catch(()=>{})
          if(signal.aborted) return
          this.rendering=recordBoss(audio,boss,signal)
          try { buffer=await this.rendering }
          finally { this.rendering=null }
        } else buffer=await audio.score.load(playlist[map].file,signal)
        if(signal.aborted) return
        this.buffer=buffer
      }

      const node=ctx.createBufferSource(), level=ctx.createGain()
      node.buffer=this.buffer
      node.loop=this.repeat
      const gain=boss ? 1 : playlist[map].gain
      level.gain.value=gain
      node.connect(level)
      level.connect(audio.track)
      node.onended=()=>{
        node.disconnect()
        level.disconnect()
        if(node!==this.node) return
        this.node=null
        this.next()
      }
      if(this.offset>=this.duration) this.offset=0
      const now=ctx.currentTime
      if(this.offset>0) {
        level.gain.setValueAtTime(0,now)
        level.gain.linearRampToValueAtTime(gain,now+.009)
      }
      node.start(now,this.offset)
      this.start=now-this.offset
      this.node=node
      this.level=level
    } catch (error) {
      if(!signal.aborted) {
        this.error='Could not play track. Try again.'
        console.warn('Soundtrack playback failed',error)
      }
    } finally {
      if(!signal.aborted) this.request=null
    }
  }
}
