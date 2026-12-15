// Use the audio clock, so a time stop or a missed visual frame can't change
// the rhythm. Decode one cue ahead. Web Audio releases the outgoing buffer
// after its fade, including when the document is running entirely offline.
const sources = import.meta.env?.MODE ? import.meta.glob('./music/*.mp3', {
  eager:true, query:'?inline', import:'default',
}) : {}

export const playlist = [
  {title:'Blacktop', file:'blacktop', gain:.57},
  {title:'Deadline', file:'deadline', gain:.49},
  {title:'First Light', file:'first-light', gain:.56},
]

export class Score {
  constructor(ctx, out, load = async file => {
    const data=await fetch(sources['./music/'+file+'.mp3'])
    return ctx.decodeAudioData(await data.arrayBuffer())
  }) {
    this.ctx=ctx
    this.out=out
    this.load=load
    this.index=0
    this.end=0
    this.retry=0
    this.pending=false
  }

  async update(active) {
    const ctx=this.ctx
    if (!active || this.pending || ctx.currentTime<this.retry || ctx.currentTime<this.end-10) return
    this.pending=true
    const cue=playlist[this.index]
    try {
      const buffer=await this.load(cue.file)
      const start=Math.max(ctx.currentTime+.03,this.end-1.2)
      const end=start+buffer.duration
      const node=ctx.createBufferSource()
      node.buffer=buffer
      const level=ctx.createGain()
      const fade=Math.max(.012,this.end-start)
      level.gain.setValueAtTime(0,start)
      level.gain.linearRampToValueAtTime(cue.gain,start+fade)
      level.gain.setValueAtTime(cue.gain,end-1.2)
      level.gain.linearRampToValueAtTime(0,end)
      node.connect(level)
      level.connect(this.out)
      node.onended=()=>{node.disconnect();level.disconnect()}
      node.start(start)
      this.end=end
    } catch (error) {
      console.warn('Skipping unavailable music cue',cue.title,error)
      this.retry=ctx.currentTime+2
    } finally {
      this.index=(this.index+1)%playlist.length
      this.pending=false
    }
  }
}
