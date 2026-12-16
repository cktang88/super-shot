// Pitch offsets for the four-note signature, kick accents within a bar
// and fight tempo. The cutscene always plays two bars in five seconds.
const themes={
  tank:    {root:29, hook:[0,0,-2,0], drums:[0,3,6,10,12], bpm:114},
  counter: {root:31, hook:[0,7,8,3], drums:[0,7,10,13], bpm:168},
  twins:   {root:33, hook:[0,3,7,10], drums:[0,3,8,11], bpm:132},
  ghost:   {root:32, hook:[12,7,11,0], drums:[0,6,11], bpm:152},
  king:    {root:26, hook:[0,7,12,11], drums:[0,4,8,12,15], bpm:144},
  vault:   {root:28, hook:[0,3,10,15], drums:[0,3,8,14], bpm:126},
  breaker: {root:30, hook:[7,6,3,0], drums:[0,5,6,10,13], bpm:108},
  duet:    {root:34, hook:[0,12,3,7], drums:[0,3,6,8,11,14], bpm:138},
  drummer: {root:27, hook:[0,7,5,2], drums:[0,2,5,8,10], bpm:162},
}
// The progression moves the bass and motif together. The two halves of
// each row are the opening ostinato and its answer after the break.
const changes={
  tank:    [0,0,-2,0,  3,5,1,0],
  counter: [0,1,0,5,  8,7,5,1],
  twins:   [0,3,5,7,  3,5,8,7],
  ghost:   [0,-1,0,3, 5,3,0,-1],
  king:    [0,5,3,7,  8,5,3,7],
  vault:   [0,3,5,3,  8,10,7,5],
  breaker: [0,-2,1,0, 5,3,1,-2],
  duet:    [0,0,3,5,  3,0,5,7],
  drummer: [0,7,5,2,  3,5,7,2],
}
// Break after an even number of bars near fourteen seconds. One full
// performance has a four-bar break and an eight-bar return after that.
const openingBars=bpm=>2*Math.round(7*bpm/240)
export function bossTrack(id) {
  const {bpm}=themes[id]
  return {bpm,duration:5+(openingBars(bpm)+12)*240/bpm}
}
const hz=note=>440*2**((note-69)/12)

// One small bank travels with the game. Decode during the entrance, keeping
// the synth performance playable if the browser refuses a decode.
const recording=import.meta.env?.MODE && import.meta.glob('./music/band.mp3', {
  eager:true, query:'?inline', import:'default',
})['./music/band.mp3']
const [strings,bows,keys,guitar,snare,horns]=[0,1,2,3,4,5]

export class BossScore {
  constructor(sound,bed) {
    this.sound=sound
    this.bed=bed
  }

  prepare() {
    if (!recording || this.band) return
    return this.pending ??= this.decode()
  }

  async decode() {
    try {
      const data=await fetch(recording)
      this.band=await this.sound.ctx.decodeAudioData(await data.arrayBuffer())
    } catch (error) {
      console.warn('Chamber instruments unavailable',error)
    } finally { this.pending=null }
  }

  // The recorded slots are three seconds apart in source time. End the
  // envelope before the next slot even on a fast upward transposition.
  sample(slot,t,transpose,beats,volume) {
    if (!this.band) return
    const {ctx}=this.sound
    const player=ctx.createBufferSource()
    player.buffer=this.band
    const speed=2**(transpose/12)
    player.playbackRate.value=speed
    const length=Math.min(2.94/speed,beats*this.interval)
    const env=ctx.createGain()
    env.gain.setValueAtTime(volume,t)
    // Ease even the last sixteenth into the Drummer’s beat of rest.
    const release=Math.min(length*.62,Math.max(.052,length*.32))
    env.gain.setValueAtTime(volume,t+length-release)
    env.gain.linearRampToValueAtTime(0,t+length)
    player.connect(env)
    env.connect(this.bus)
    player.onended=()=>{player.disconnect();env.disconnect()}
    player.start(t,slot*3)
    player.stop(t+length)
  }

  cue(name,id) {
    const now=this.sound.ctx.currentTime
    this.silence(now)
    this.paused=null
    this.section(name==='bossClear' ? null : id,name==='bossIntro')
    this.bed.gain.setTargetAtTime(this.theme ? 0 : 1,now,this.theme ? .05 : .25)
    if(!this.theme) return
    this.prepare()
    this.step=0
    this.start=now
    this.update('play')
  }

  section(id,intro) {
    this.id=id
    this.theme=themes[id] ?? null
    if(!this.theme) return
    this.intro=intro
    this.interval=intro ? 5/32 : 15/this.theme.bpm
  }

  // Each section gets its own bus so an interrupted cut can fade all
  // sounding notes and future scheduled beats together, even on a skip.
  silence(now) {
    if(this.bus) this.bus.gain.setTargetAtTime(0,now,.012)
    this.bus=null
  }

  connect(filter) {
    const {ctx}=this.sound
    this.bus=ctx.createGain()
    // Match the playlist’s mastered level while giving the reveal
    // a little extra weight before the fight begins.
    this.bus.gain.value=this.intro ? .8 : .7
    this.bus.connect(filter)
    this.stereo=[-.54,.54].map(pan=>{
      if(!ctx.createStereoPanner) return this.bus
      const channel=ctx.createStereoPanner()
      channel.pan.value=pan
      channel.connect(this.bus)
      return channel
    })
  }

  update(mode) {
    if(!this.theme) return
    const {ctx,filter,master,music}=this.sound
    const now=ctx.currentTime
    if(mode==='pause') {
      this.paused ??= now
      this.silence(now)
      return
    }
    if(mode!=='play') return this.cue('bossClear')
    if(this.paused!=null) {
      this.start+=now-this.paused
      this.paused=null
    }
    const elapsed=now-this.start
    if(!master || !music) return this.silence(now)
    if(!this.bus) {
      this.connect(filter)
      this.step=Math.ceil(elapsed/this.interval)
    }
    // Drop missed beats after a slow frame. Keep the motif on the audio
    // clock even if game time slows almost to a stop.
    this.step=Math.max(this.step,Math.floor(elapsed/this.interval))
    while(this.step*this.interval<elapsed+.48 && (!this.intro || this.step<32)) {
      const t=this.start+this.step*this.interval
      if(t>=now-.025) this.beat(Math.max(now,t),this.step)
      this.step++
    }
  }

  beat(t,i) {
    const a=this.sound, out=this.bus
    const {hook,drums,bpm}=this.theme
    const step=i%16
    const opening=openingBars(bpm)
    const bar=Math.floor(i/16)%(opening+12)
    const phrase=bar-opening
    const peak=phrase>=4
    const row=changes[this.id]
    const shift=this.intro ? 0 : phrase<0 ? row[bar%4] :
      peak ? row[phrase%8] : row[4+phrase]
    const root=this.theme.root+shift
    const low=hz(root), ghost=this.id==='ghost'
    const kick=()=>{
      a.tone(out,t,146,low,.29,.34)
      a.tone(out,t+.025,low,low*.93,this.intro ? .63 : .35,this.intro ? .28 : .19)
      a.rush(out,t,2600,240,.083,.26)
    }
    const stab=(degree,length)=>{
      const bass=hz(root+degree)
      a.tone(out,t,bass,bass,length,.28,'sine',.016)
      for(const [side,detune] of [[0,.991],[1,1.009]]) {
        const f=bass*detune
        a.tone(this.stereo[side],t,f*1.91,f*2,length,.18,'triangle',.026)
        a.tone(this.stereo[side],t,f*3,f*3,length*.8,.105,'sawtooth',.032)
      }
    }
    const bell=(index,level)=>{
      const side=index%2
      const note=root+hook[index]+(this.intro && ghost ? 48 : 36)
      a.chime(this.stereo[side],t,note,level,1.3)
      a.chime(this.stereo[1-side],t+3*this.interval,note,.28*level,.88)
    }
    if(this.intro) {
      // Second downbeat coincides with the name card at 2.5 seconds.
      if(step===0) {
        kick()
        stab(0,3.4)
        a.rush(out,t,2700,110,1.5,.29)
      }
      if(step%4===0) bell(step/4,bar ? .14 : .074)
      if(!bar && step===9) a.rush(out,t,220,5300,1.6,.25,1.08)
      if(bar && [6,10,12,13,14].includes(step)) kick()
      return
    }
    // A full beat of silence after each snare roll. Keep it clear
    // even when a scheduled update straddles the start of the rest.
    const drummer=this.id==='drummer'
    if(drummer && step>=12) return
    const side=bar%2
    const room=(drummer ? 12 : phrase===11 ? 8 : 16)-step
    const play=(slot,note,beats,volume)=>{
      if(room>0) this.sample(slot,t,note,Math.min(room,beats),volume)
    }
    // Double the root in the cello register. Lift a second bow line by
    // a fifth for the second half of the return.
    if(!step) play(strings,root-24,16,peak ? .235 : .174)
    if(step===8 && phrase>=8) play(strings,root-29,8,.156)
    // Strip the kit away. Let the same four notes ring out over a moving
    // open fifth, then tighten the response into a two-bar snare pickup.
    if(phrase>=0 && !peak) {
      if(!step) {
        a.tone(out,t,low,low,12*this.interval,.25,'sine',.033)
        a.tone(this.stereo[side],t,low*3,low*3,10*this.interval,.13,'triangle',.058)
      }
      const index=[0,3,7,10].indexOf(step)
      if(index>=0) {
        const f=hz(root+hook[(index+phrase)%4]+24)
        play(keys,root+hook[(index+phrase)%4]-36,5,.205)
        const length=(drummer ? 2 : 5)*this.interval
        a.tone(this.stereo[index%2],t,f*1.02,f,length,.16,'triangle',.015)
        a.tone(out,t,f*2,f*2,length*.6,.064,'sine')
      }
      if(phrase>=2) {
        if(step%8===0) kick()
        if(step%2===0 || (phrase===3 && step>7)) {
          const v=.06+.011*step
          a.rush(this.stereo[step%2],t,3100,1130,.14,v)
          a.tone(out,t,205,128,.14,v*.6,'triangle')
        }
      }
      return
    }

    // The return answers the hook in contrary motion. Preserve the
    // drummer's rest and leave the last two beats open for the next cycle.
    if(phrase===11 && step>=8) return
    const accent=[0,3,6,11].indexOf(step)
    if(accent>=0) {
      const degree=hook[(accent+(side ? 1 : 0))%4]
      if(ghost || this.id==='duet') {
        play(keys,root+degree-24,4,.16)
      } else if(this.id==='tank' || this.id==='breaker') {
        if(accent%2===0) play(guitar,root-36,5,.245)
        else play(bows,root+degree-24,2,.22)
      } else {
        play(bows,root+degree-36,2.8,.244)
      }
    }
    if(peak) {
      if(step===0 || (side && step===10)) play(horns,root-24,4,.23)
      const answer=[0,5,9,14].indexOf(step)
      if(answer>=0) {
        const f=hz(root+hook[(3-answer+side)%4]+24)
        const length=(drummer ? 2 : answer%2 ? 3 : 5)*this.interval
        a.tone(this.stereo[1-side],t,f*.975,f,length,.161,'triangle',.017)
        a.tone(this.stereo[side],t,f*2,f*2.003,length,.058,'sine',.032)
      }
      if(!step && phrase%4===0) a.rush(out,t,5500,1600,.81,.22)
    }
    if(drums.includes(step) || (peak && step===14 && side)) kick()
    if(ghost ? step===8 : step%8===4) {
      a.tone(out,t,216,145,.31,.16,'triangle')
      play(snare,0,3,.275)
      a.rush(out,t,3800,740,.31,.185)
      a.rush(out,t+.021,5300,1510,.41,.094)
    }
    if(step%4===2 || (i%2 && (bar%4>=2 || peak))) {
      a.rush(this.stereo[i%2],t,7400,3950,.09,i%2 ? .083 : .18)
    }
    switch(this.id) {
      case 'vault':
        // A rising arpeggio crests just before the second downbeat.
        if(step===0) {
          stab(0,1.4)
          if(bar%4===3) a.rush(out,t,320,3700,1.25,.057,.79)
        }
        if(step<8 && step%2===0) bell(step/2,.096)
        if(step===8) a.tone(out,t,low*4,low,1.08,.32,'triangle')
        return
      case 'breaker':
        // Sliding bass with a quieter octave echo on the far side.
        if(step%8===0) stab(0,1.45)
        if(step%4===2) {
          const f=hz(root+hook[(step-2)/4])
          a.tone(out,t,f*2,low,.66,.24,'triangle')
          a.tone(this.stereo[bar%2],t+this.interval,f*4,f,.46,.07,'sawtooth')
        }
        return
      case 'duet':
        // Two voices trade eighth notes and swap sides every bar.
        if(step%2===0) {
          const index=step/2, side=(index+bar)%2
          const degree=hook[(index+Math.floor(index/4))%4]
          a.chime(this.stereo[side],t,root+degree+24+side*12,.102,.82)
          if(step%4===0) a.tone(out,t,low,low,.79,.255,'triangle')
        }
        return
      case 'drummer':
        if(step===0) stab(0,1.03)
        a.rush(this.stereo[step%2],t,3600,1260,.14,step%3 ? .17 : .34)
        a.tone(out,t,step%3 ? 190 : 251,118,.17,step%3 ? .095 : .17,'triangle')
        if(step>=8) a.rush(out,t+.5*this.interval,5100,610,.079,.22)
        return
    }
    const index=[0,3,6,11].indexOf(step)
    if(index>=0) {
      const degree=hook[(index+(peak ? 2 : 0))%4]
      if(index===0 || (bar%2 && index===2)) stab(degree,1.16)
      else a.tone(out,t,hz(root+degree),low,.51,.25,'triangle')
      if(ghost || this.id==='twins' || bar%4>=2 || peak) bell(index,.084)
    }
  }
}

// For the music room, perform the same score into a seekable stereo buffer.
// No simulation ticks, active encounter, or foreground tab are required.
export async function recordBoss(sound,id,signal) {
  const {duration,bpm}=bossTrack(id)
  const rate=Math.min(sound.ctx.sampleRate,48000)
  const Offline=globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext
  const ctx=new Offline(2,Math.round(rate*duration),rate)
  const score=new BossScore(Object.assign(Object.create(sound),{ctx}))
  score.band=sound.bossScore.band
  let result
  for (const intro of [true,false]) {
    score.section(id,intro)
    score.connect(ctx.destination)
    const steps=intro ? 32 : (openingBars(bpm)+12)*16
    for(let i=0;i<steps;i++) {
      const t=(intro ? 0 : 5)+i*score.interval
      // Schedule just one bar at a time. Otherwise every future voice
      // costs work on every audio block from the beginning of the track.
      if(t && i%16===0 && ctx.suspend) {
        const boundary=ctx.suspend(t-.02)
        if(!result) result=ctx.startRendering()
        else await ctx.resume()
        await Promise.race([boundary,result])
        if(signal.aborted) {
          await ctx.resume()
          return result
        }
      }
      score.beat(t,i)
    }
    score.silence(intro ? 5 : duration-.1)
  }
  if(!result) return ctx.startRendering()
  await ctx.resume()
  return result
}
