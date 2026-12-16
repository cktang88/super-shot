import { tutorial } from './itinerary.js'

// Map IDs, including Rehearsal, are stable even when campaign order changes.
// The glob collects URLs only. Fetch and decode just the current location.
const sources = import.meta.env?.MODE ? import.meta.glob('./music/[0-9].mp3', {
  eager:true, query:'?url', import:'default',
}) : {}

export const playlist = Array.from({length:tutorial+1}, (_,id)=>({
  file:String(id), gain:.57,
}))

const fade = .48

export class Score {
  constructor(ctx, out, load = async (file, signal) => {
    const data=await fetch(sources['./music/'+file+'.mp3'],{signal})
    if (!data.ok) throw Error('Music request failed ('+data.status+')')
    return ctx.decodeAudioData(await data.arrayBuffer())
  }) {
    this.ctx=ctx
    this.out=out
    this.load=load
    this.index=null
    this.retry=0
  }

  update(audible, index=this.index) {
    if (index!==this.index) {
      this.index=index
      this.retry=0
      this.request?.abort()
      this.request=null
      if (index===null || !audible) this.fadeOut()
    }
    // An already playing cue keeps its phase under the master and music
    // faders. Replays, retries and pauses all continue the same performance.
    if (!audible || !playlist[index] || this.current?.index===index ||
        this.request || this.ctx.currentTime<this.retry) return
    this.request=new AbortController()
    return this.open(index,this.request.signal)
  }

  fadeOut() {
    if (!this.current) return
    const {node,level}=this.current
    const now=this.ctx.currentTime
    // The previous track might itself be partway through a fade-in.
    const gain=level.gain
    const value=gain.value
    gain.cancelScheduledValues(now)
    gain.setValueAtTime(value,now)
    gain.linearRampToValueAtTime(0,now+fade)
    node.stop(now+fade)
    this.current=null
  }

  async open(index,signal) {
    const cue=playlist[index]
    try {
      const buffer=await this.load(cue.file,signal)
      // decodeAudioData can finish even after the fetch was cancelled.
      if (signal.aborted) return
      const node=this.ctx.createBufferSource()
      node.buffer=buffer
      node.loop=true
      const level=this.ctx.createGain()
      node.connect(level)
      level.connect(this.out)
      node.onended=()=>{node.disconnect();level.disconnect()}

      // Let the old cue play through loading and crossfade on the hardware
      // clock. Keep the very first downbeat intact when starting from silence.
      const now=this.ctx.currentTime
      if (this.current) {
        this.fadeOut()
        level.gain.setValueAtTime(0,now)
        level.gain.linearRampToValueAtTime(cue.gain,now+fade)
      } else level.gain.value=cue.gain
      node.start(now)
      this.current={index,node,level}
    } catch (error) {
      if (!signal.aborted) {
        console.warn('Unavailable music cue',cue.file,error)
        this.fadeOut()
        this.retry=this.ctx.currentTime+8
      }
    } finally {
      if (!signal.aborted) this.request=null
    }
  }
}
