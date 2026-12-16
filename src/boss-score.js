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
const hz=note=>440*2**((note-69)/12)

export class BossScore {
  constructor(sound,bed) {
    this.sound=sound
    this.bed=bed
  }

  cue(name,id) {
    const now=this.sound.ctx.currentTime
    this.silence(now)
    this.paused=null
    this.theme=name==='bossClear' ? null : themes[id]
    this.bed.gain.setTargetAtTime(this.theme ? 0 : 1,now,this.theme ? .05 : .25)
    if(!this.theme) return
    this.id=id
    this.intro=name==='bossIntro'
    this.interval=this.intro ? 5/32 : 15/this.theme.bpm
    this.step=0
    this.start=now
    this.update('play')
  }

  // Each section gets its own bus so an interrupted cut can fade all
  // sounding notes and future scheduled beats together, even on a skip.
  silence(now) {
    if(this.bus) this.bus.gain.setTargetAtTime(0,now,.012)
    this.bus=null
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
    const {root,hook,drums}=this.theme
    const step=i%16, bar=Math.floor(i/16)
    const low=hz(root), ghost=this.id==='ghost'
    const kick=()=>{
      a.tone(out,t,146,low,.29,.34)
      a.tone(out,t+.025,low,low*.93,.63,.28)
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
      const note=root+hook[index]+(ghost ? 48 : 36)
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
    if(this.id==='drummer' && step>=12) return
    if(drums.includes(step)) kick()
    if(ghost ? step===8 : step%8===4) {
      a.tone(out,t,216,145,.31,.16,'triangle')
      a.rush(out,t,3800,740,.31,.47)
      a.rush(out,t+.021,5300,1510,.41,.21)
    }
    if(i%2 || step%4===2) a.rush(this.stereo[i%2],t,8700,4500,.098,i%2 ? .1 : .22)
    switch(this.id) {
      case 'vault':
        // A rising arpeggio crests just before the second downbeat.
        if(step===0) {
          stab(bar%2 ? 3 : 0,1.4)
          a.rush(out,t,320,3700,1.25,.13,.79)
        }
        if(step<8 && step%2===0) bell(step/2,.096)
        if(step===8) a.tone(out,t,low*4,low,1.08,.32,'triangle')
        return
      case 'breaker':
        // Sliding bass with a quieter octave echo on the far side.
        if(step%8===0) stab(bar%2 ? -2 : 0,1.45)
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
        if(step===0) stab(hook[bar%4],1.03)
        a.rush(this.stereo[step%2],t,3600,1260,.14,step%3 ? .17 : .34)
        a.tone(out,t,step%3 ? 190 : 251,118,.17,step%3 ? .095 : .17,'triangle')
        if(step>=8) a.rush(out,t+.5*this.interval,5100,610,.079,.22)
        return
    }
    const index=[0,3,6,11].indexOf(step)
    if(index>=0) {
      const degree=hook[(index+bar)%4]
      if(index===0 || (bar%2 && index===2)) stab(degree,1.16)
      else a.tone(out,t,hz(root+degree),low,.51,.25,'triangle')
      if(ghost || this.id==='twins' || bar%4>=2) bell(index,.1)
    }
  }
}
