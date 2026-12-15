// All instruments, the stereo room and the effects are synthesized locally.
const clamp = n => Math.min(1, Math.max(0, n))
const hz = note => 440 * 2 ** ((note - 69) / 12)
const vary = () => .97 + Math.random() * .06

// Bass and three upper voices. The second pass answers the first an octave down.
const score = [
  [38, 53, 57, 64], [34, 53, 57, 62], [31, 53, 58, 62], [33, 52, 55, 62],
  [29, 52, 57, 60], [36, 52, 55, 62], [34, 53, 57, 62], [33, 52, 56, 61],
]
const melody = [
  [76, 0, 0, 77, 0, 72, 0, 0], [69, 0, 0, 0, 0, 0, 65, 0],
  [0, 0, 67, 0, 69, 0, 70, 0], [69, 0, 0, 0, 0, 0, 0, 0],
  [72, 0, 0, 0, 76, 0, 0, 77], [74, 0, 0, 0, 0, 0, 67, 0],
  [69, 0, 0, 65, 0, 62, 0, 0], [64, 0, 0, 0, 0, 0, 73, 0],
]

function noiseBuffer(ctx, stereo) {
  const buffer = ctx.createBuffer(stereo ? 2 : 1, ctx.sampleRate * (stereo ? 1.8 : 2), ctx.sampleRate)
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel)
    let low = 0
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate - .019 - .006 * channel
      const white = Math.random() * 2 - 1
      low += (white - low) * .36
      data[i] = stereo ? (t < 0 ? 0 : low * Math.exp(-4.1 * t)) : white
    }
  }
  return buffer
}

function gain(ctx, out, level) {
  const node = ctx.createGain()
  node.gain.value = level
  if (out) node.connect(out)
  return node
}

function panTo(out, pan) {
  if (!pan || !out.context.createStereoPanner) return out
  const node = out.context.createStereoPanner()
  node.pan.value = Math.min(1, Math.max(-1, pan))
  node.connect(out)
  return node
}

function envelope(out, at, duration, peak, attack) {
  const node = gain(out.context, out, 0)
  node.gain.setValueAtTime(0, at)
  node.gain.linearRampToValueAtTime(peak, at + attack)
  node.gain.exponentialRampToValueAtTime(.00001, at + duration)
  return node
}

export class Soundscape {
  constructor() {
    this.master = .84
    this.music = .58
    this.mode = 'menu'
    this.motion = 0
    this.last = {}
  }

  unlock() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!Context) return
    if (!this.ctx) {
      try {
        this.ctx = new Context()
      } catch {
        // A browser may disable audio or run out of available audio contexts.
        return
      }
      const ctx = this.ctx
      this.output = gain(ctx, ctx.destination, this.master)
      // Keep closely stacked impacts below full scale, leaving the score untouched.
      const limiter = ctx.createWaveShaper()
      limiter.curve = Float32Array.from({ length: 2049 }, (_, i) => {
        const x = i / 1024 - 1
        if (Math.abs(x) <= .75) return x
        return Math.sign(x) * (.75 + .25 * Math.tanh((Math.abs(x) - .75) * 4))
      })
      limiter.connect(this.output)
      const compressor = ctx.createDynamicsCompressor()
      compressor.threshold.value = -13
      compressor.knee.value = 9
      compressor.ratio.value = 5
      compressor.attack.value = .002
      compressor.release.value = .16
      compressor.connect(limiter)
      const mix = ctx.createBiquadFilter()
      mix.type = 'highpass'
      mix.frequency.value = 28
      mix.connect(compressor)

      this.fx = gain(ctx, mix, 1)
      this.track = gain(ctx, mix, this.music)
      this.orchestra = gain(ctx, this.track, 1)
      this.noise = noiseBuffer(ctx, false)
      const hall = ctx.createConvolver()
      hall.buffer = noiseBuffer(ctx, true)
      hall.connect(mix)
      this.fx.connect(gain(ctx, hall, .18))
      this.track.connect(gain(ctx, hall, .47))
      this.strings = ctx.createPeriodicWave(
        new Float32Array(11),
        Float32Array.of(0, 1, .39, .26, .24, .14, .11, .06, .05, .03, .02)
      )
      this.next = ctx.currentTime + .04
      this.step = 0
      this.then = ctx.currentTime
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
  }

  volume(master, music) {
    this.master = clamp(master)
    this.music = clamp(music)
    if (!this.ctx) return
    this.output.gain.setTargetAtTime(this.master, this.ctx.currentTime, .018)
    this.track.gain.setTargetAtTime(this.music, this.ctx.currentTime, .05)
  }

  tone(out, t, start, end, duration, peak, type = 'sine', attack = .003) {
    const osc = this.ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(start, t)
    if (start !== end) osc.frequency.exponentialRampToValueAtTime(end, t + duration * .55)
    osc.connect(envelope(out, t, duration, peak, attack))
    osc.start(t)
    osc.stop(t + duration)
  }

  rush(out, t, start, end, duration, peak, attack = .002, q = .75) {
    const source = this.ctx.createBufferSource()
    source.buffer = this.noise
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = q
    filter.frequency.setValueAtTime(start, t)
    filter.frequency.exponentialRampToValueAtTime(end, t + duration * .6)
    source.connect(filter)
    filter.connect(envelope(out, t, duration, peak, attack))
    source.start(t, Math.random() * .6, duration)
  }

  chime(out, t, note, volume, duration) {
    const f = hz(note)
    this.tone(out, t, f, f, duration, volume, 'sine', .006)
    this.tone(out, t, f * 2.005, f * 2.01, duration * .65, volume * .32)
    this.tone(out, t, f * 3.13, f * 3.11, duration * .31, volume * .17)
  }

  chord(t, notes, beat, energy) {
    const duration = 8 * beat
    const bus = this.ctx.createBiquadFilter()
    bus.type = 'lowpass'
    bus.frequency.setValueAtTime(280, t)
    bus.frequency.exponentialRampToValueAtTime(800 + 1400 * energy, t + duration * .64)
    bus.frequency.exponentialRampToValueAtTime(340, t + duration * 1.3)
    bus.connect(this.orchestra)
    notes.forEach((n, i) => {
      const channel = panTo(bus, [0, -.54, .48, -.14][i])
      const amp = gain(this.ctx, channel, 0)
      const peak = i === 0 ? .09 : .036
      amp.gain.setValueAtTime(0, t)
      amp.gain.linearRampToValueAtTime(peak, t + duration * .27)
      amp.gain.linearRampToValueAtTime(peak * .8, t + duration * .83)
      amp.gain.linearRampToValueAtTime(0, t + duration * 1.31)
      for (const detune of [-5, 5]) {
        const osc = this.ctx.createOscillator()
        osc.setPeriodicWave(this.strings)
        osc.frequency.value = hz(n)
        osc.detune.value = detune
        osc.connect(amp)
        osc.start(t)
        osc.stop(t + duration * 1.31)
      }
    })
  }

  // Only schedule just ahead of the audio clock so the tempo can follow the player.
  update(mode, timeScale) {
    if (!this.ctx || this.ctx.state !== 'running') return
    const now = this.ctx.currentTime
    if (mode !== this.mode) {
      this.mode = mode
      const level = mode === 'pause' ? .27 : mode === 'play' ? .83 : mode === 'menu' ? 1 : .52
      this.orchestra.gain.setTargetAtTime(level, now, .18)
    }
    const target = mode === 'play' ? clamp(timeScale) : 0
    this.motion += (target - this.motion) * (1 - Math.exp((this.then - now) * 2.8))
    this.then = now
    this.next = Math.max(now + .005, this.next)
    while (this.next < now + .14) {
      const beat = 30 / (80 + 38 * this.motion)
      if (this.music * this.master > 0) this.beat(this.next, beat, this.motion)
      this.next += beat
      this.step = (this.step + 1) % 128
    }
  }

  beat(t, beat, energy) {
    const bar = Math.floor(this.step / 8) % 8
    const pos = this.step % 8
    const notes = score[bar]
    const out = this.orchestra
    if (!pos) this.chord(t, notes, beat, energy)
    const lead = melody[bar][pos]
    if (lead && this.mode !== 'pause') {
      const f = lead - (this.step >= 64 ? 12 : 0)
      const level = .078 * (1 - energy * .62)
      this.chime(panTo(out, -.18), t, f, level, 2.6)
      this.chime(panTo(out, .52), t + beat * 1.5, f, level * .29, 1.4)
    }
    // A soft alternating clock escapement dissolves into metallic percussion.
    if (pos % 2 === 0) {
      const tick = pos % 4 === 0
      const channel = panTo(out, tick ? -.34 : .37)
      this.rush(channel, t, tick ? 3400 : 2600, 1450, .08, .047)
      this.tone(channel, t + .012, tick ? 1380 : 970, 730, .052, .018)
    }
    if (this.mode !== 'play') return
    if (!pos || (energy > .26 && pos === 3) || (energy > .62 && pos === 6)) {
      this.tone(out, t, 117, 43, .45, .11 + .18 * energy)
      this.rush(out, t, 760, 110, .25, .19 * energy)
    }
    if (energy > .2) {
      const note = hz(notes[[0, 1, 2, 1, 0, 2, 3, 1][pos]])
      this.tone(out, t, note, note, beat * 1.8, energy * .098, 'triangle', .018)
      if (pos === 4) this.rush(out, t, 1950, 410, .5, .16 * energy)
      if (pos % 2) this.rush(out, t, 7000, 3900, .095, energy * .043)
    }
  }

  play(name, kind, pan = 0) {
    if (!this.ctx || !this.master) return
    const now = this.ctx.currentTime
    // Multi-hit volleys should land as a single accent.
    if (now - this.last[name] < (name === 'hover' || name === 'dry' ? .085 : .035)) return
    this.last[name] = now
    const out = panTo(this.fx, pan)
    const pitch = vary()
    const tone = (f, to, seconds, amp, offset = 0, type = 'sine', attack) =>
      this.tone(out, now + offset, f * pitch, to * pitch, seconds, amp, type, attack)
    const rush = (f, to, seconds, amp, offset = 0, attack, q) =>
      this.rush(out, now + offset, f * pitch, to * pitch, seconds, amp, attack, q)
    const ring = (note, amp, offset = 0, seconds = 1) => this.chime(out, now + offset, note, amp, seconds)
    const slam = (amp, offset = 0) => {
      tone(172, 48, .39, amp, offset)
      rush(1420, 160, .21, amp, offset)
    }
    switch (name) {
      case 'hover':
        tone(960, 1140, .072, .044)
        rush(3700, 2400, .045, .06)
        break
      case 'click':
        ring(74, .092, .018, .34)
        tone(292, 128, .13, .15)
        break
      case 'start':
      case 'wave':
        rush(220, 2600, .74, .29, 0, .24)
        slam(.4, .22)
        ring(50, .24, .22, 1.9)
        ring(69, .12, .32, 1.3)
        break
      case 'fire': {
        const speed = kind === 'stream'
        const wide = kind === 'scatter'
        const heavy = kind === 'lance'
        const scale = speed ? .65 : wide ? 1.2 : 1
        tone(speed ? 248 : 172, speed ? 68 : 43, .36 * scale, .47 * scale)
        rush(speed ? 3900 : 5200, 680, .084 * scale, .39)
        rush(1480, 135, .14 * scale, .31, .017)
        rush(wide ? 3900 : 2350, 180, .42 * scale, .56 * scale)
        rush(5300, 2100, .09, .27)
        if (wide) rush(1300, 88, .71, .46, .047)
        if (heavy) {
          slam(.27,.061)
          rush(680, 90, .55, .24, .13)
        }
        break
      }
      case 'enemyFire':
        tone(330, 115, .34, .19, 0, 'triangle')
        rush(3100, 730, .106, .26)
        rush(1560, 360, .34, .31)
        break
      case 'break':
        slam(kind==='core' ? .52 : .16)
        rush(4400, 640, .45, .38)
        if (kind==='glass' || kind==='vase') {
          for (let i=0;i<9;i++) {
            const f=1330+Math.random()*2300
            tone(f,f*.93,.09+Math.random()*.35,.049,Math.random()*.23)
          }
        }
        break
      case 'hit':
        slam(.25)
        tone(690, 550, .125, .12, .012, 'triangle')
        break
      case 'kill':
        slam(.42)
        rush(4900, 850, .62, .34)
        for (let i = 0; i < 8; i++) {
          const f = 810 + Math.random() * 2100
          const offset = Math.random() * .24
          tone(f, f * .84, .13 + Math.random() * .29, .055, offset)
          rush(5300, 2600, .12, .094, offset)
        }
        ring(86, .082, .024, .76)
        break
      case 'hurt':
        slam(.55)
        tone(194, 39, .73, .28, 0, 'triangle')
        tone(133, 47, .56, .27, .145)
        rush(850, 95, .82, .6)
        break
      case 'near':
        rush(2800, 280, .35, .33, 0, .055, 2.2)
        tone(720, 230, .32, .085, 0, 'sine', .046)
        break
      case 'parry':
        rush(4700, 620, .29, .38)
        ring(81, .21)
        ring(88, .11, .052)
        tone(168, 880, .32, .24, 0, 'triangle')
        break
      case 'dash':
        rush(180, 3100, .45, .57, 0, .11)
        rush(1340, 145, .52, .38, .105)
        tone(88, 44, .38, .29, .085)
        break
      case 'throw':
      case 'swing':
        rush(2420, 120, .37, .47, 0, .061)
        if (kind === 'saber' || kind === 'disc') tone(625, 170, .37, .18, 0, 'triangle', .05)
        if (kind === 'maul') slam(.39, .12)
        break
      case 'catch':
      case 'disarm':
        tone(174, 480, .16, .123, 0, 'triangle')
        rush(3310, 1430, .13, .32)
        ring(name === 'catch' ? 81 : 74, .116, .052, .56)
        slam(.23, .049)
        break
      case 'dry':
        rush(4700, 1430, .081, .18)
        tone(270, 204, .094, .097, .009, 'triangle')
        break
      case 'punch':
        rush(970, 120, .25, .37, 0, .052)
        tone(126, 66, .23, .23, .048)
        break
      case 'jump':
        rush(185, 920, .32, .22, 0, .034)
        break
      case 'land':
        slam(.25)
        break
      case 'win': {
        slam(.41)
        const finale = [62, 69, 74, 77, 81]
        finale.forEach((n, i) => ring(n, .17, i * .114, 2.5))
        rush(180, 2800, 1.2, .29, 0, .4)
        break
      }
      case 'lose':
        slam(.48)
        tone(148, 36, 1.6, .34, 0, 'triangle')
        ring(69, .17, .12, 1.5)
        ring(61, .17, .46, 1.8)
        break
    }
  }
}
