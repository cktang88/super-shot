import { Score } from './score.js'
import { BossScore } from './boss-score.js'
const clamp = n => Math.min(1, Math.max(0, n))
const hz = note => 440 * 2 ** ((note - 69) / 12)
const vary = () => .97 + Math.random() * .06

// Body pitch, rim pitch, decay in seconds and rim level. The short, dry
// profiles make paper, wood and stone distinct from glass and metal.
const dropSounds = {
  book:    [126,  510, .072, .017],
  brick:   [184,  790, .095, .031],
  maul:    [163,  461, .163, .072],
  phone:   [398, 1910, .114, .062],
  can:     [413, 1290, .212, .094],
  stapler: [317, 1600, .159, .073],
  mug:     [506,  885, .336, .121],
  shard:   [592, 1570, .352, .103],
  saber:   [326, 1830, .374, .097],
  disc:    [265,  718, .198, .081],
  pulse:   [257, 1230, .176, .074],
  stream:  [221, 1080, .184, .078],
  scatter: [143,  765, .154, .058],
  lance:   [168,  918, .203, .069],
}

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

// Keep the first tap short enough to layer over a hit or break. The decay
// gives each material its identity, even when several objects land together.
function objectContact(kind, tone, rush) {
  switch (kind) {
    case 'mug':
      rush(3300, 670, .11, .26)
      tone(860, 851, .31, .133)
      tone(2112, 2093, .19, .064)
      tone(1240, 1200, .16, .069, .086)
      break
    case 'can':
      tone(463, 302, .23, .122, 0, 'triangle')
      tone(1344, 1252, .16, .071)
      rush(4100, 940, .19, .27, 0, .002, 1.9)
      rush(2200, 4660, .104, .143, .076)
      break
    case 'stapler':
      // The spring snaps back after the heavier base hits.
      rush(3200, 910, .079, .32)
      tone(372, 204, .125, .148, 0, 'triangle')
      rush(5080, 1750, .086, .225, .041)
      tone(1630, 1470, .19, .065, .044)
      break
    case 'book':
      tone(147, 62, .31, .235)
      rush(810, 228, .228, .32)
      for (const t of [.029, .065, .113]) rush(1960, 810, .117, .125, t, .013)
      break
    case 'phone':
      tone(533, 331, .145, .119, 0, 'triangle')
      tone(2285, 2285, .108, .052)
      rush(2830, 510, .126, .31)
      tone(513, 351, .114, .076, .084, 'triangle')
      rush(2120, 610, .098, .17, .085)
      break
    case 'brick':
      tone(202, 76, .273, .25, 0, 'triangle')
      rush(1340, 175, .26, .409)
      rush(3550, 540, .283, .175, .041)
      break
    case 'shard':
      rush(4650, 1260, .286, .308)
      tone(1150, 1114, .168, .086)
      for (let i=0; i<5; i++) {
        const f = 1650 + Math.random()*1980
        tone(f, f*.974, .18 + .16*Math.random(), .063 - i*.009, i*.041 + .025*Math.random())
      }
      break
    default:
      rush(2110, 420, .168, .26)
      tone(256, 112, .181, .164, 0, 'triangle')
  }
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
      this.filter = ctx.createBiquadFilter()
      this.filter.type = 'lowpass'
      this.filter.frequency.value = 12500
      this.filter.Q.value = .2
      this.filter.connect(this.orchestra)
      const bed=gain(ctx,this.filter,1)
      this.score = new Score(ctx,bed)
      this.bossScore = new BossScore(this,bed)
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

  weather(active,now) {
    if (active && !this.rain) {
      // Two independent pans of filtered spray. Keep the short, louder
      // close splashes on their own clock so there is no audible loop.
      const volume=gain(this.ctx,this.fx,0)
      const layers=[-.62,.62].map((pan,i)=>{
        const noise=this.ctx.createBufferSource()
        noise.buffer=this.noise
        noise.loop=true
        noise.playbackRate.value=i ? .73 : .87
        const filter=this.ctx.createBiquadFilter()
        filter.type='bandpass'
        filter.frequency.value=i ? 2150 : 1360
        filter.Q.value=.42
        noise.connect(filter)
        filter.connect(panTo(volume,pan))
        noise.start(now,i*.81)
        return noise
      })
      volume.gain.setTargetAtTime(.031,now,.26)
      this.rain={volume,layers,next:now+.15}
    }
    if (!this.rain) return
    if (!active) {
      this.rain.volume.gain.setTargetAtTime(0,now,.063)
      for (const source of this.rain.layers) source.stop(now+.42)
      this.rain=null
    } else if (now>=this.rain.next) {
      const channel=panTo(this.rain.volume,Math.random()*1.8-.9)
      const pitch=1600+Math.random()*2300
      this.rush(channel,now,pitch,pitch*.72,.034+Math.random()*.044,.58,.002,1.9)
      this.rain.next=now+.046+Math.random()**2*.27
    }
  }

  update(mode, timeScale, raining=false, location) {
    if (!this.ctx || this.ctx.state !== 'running') return
    const now = this.ctx.currentTime
    if (mode !== this.mode) {
      this.mode = mode
      const level = mode === 'pause' ? .28 : mode === 'play' ? 1 : mode === 'menu' ? .83 : .58
      this.orchestra.gain.setTargetAtTime(level, now, .15)
    }
    // Open the top of the mix as the player moves. Even when the scene
    // stands still the backbeat stays clear and the track keeps its pitch.
    const target = mode === 'play' ? clamp(timeScale) : 0
    this.motion += (target - this.motion) * (1 - Math.exp((this.then - now) * 3.7))
    this.then = now
    const cutoff=mode==='pause' ? 1350 : mode==='play' ? 8250+11600*this.motion : 12500
    this.filter.frequency.setTargetAtTime(cutoff,now,.07)
    this.score.update(this.master*this.music>0,mode==='menu' ? null : location)
    this.bossScore.update(mode)
    this.weather(raining && mode==='play' && this.master>0,now)
  }

  // Live play and the input tape use the same listener-relative stereo
  // field and alias the same game events to their sound effects.
  event(name,data,listener,timeScale) {
    if(!this.ctx) return
    if(name==='clatter') {
      if(listener && data) this.clatter(data,listener,timeScale)
      return
    }
    const source=data?.pos
    let pan=0
    if(source && listener?.pos) {
      const {pos,yaw}=listener
      pan=((source.x-pos.x)*Math.cos(yaw)-(source.z-pos.z)*Math.sin(yaw))/8
    }
    const effect=name==='cancel' ? 'parry' : name==='enemySwing' ? 'swing' : name
    this.play(effect,data?.kind,pan)
  }

  clatter({ kind, pos, speed, normal }, listener, timeScale = listener.scale) {
    if (!this.ctx || !this.master || !(speed > 0)) return
    const { eye, yaw } = listener
    const dx = pos.x - eye.x, dy = pos.y - eye.y, dz = pos.z - eye.z
    const distance = Math.hypot(dx, dy, dz)
    const energy = clamp(speed / 6) ** .77
    const level = energy / (1 + .035 * distance ** 2)
    if (level < .042) return

    // Limit quiet rebounds separately so a nearby landing can still cut
    // through. The simulation supplies every bounce, including in replay.
    const now = this.ctx.currentTime
    const quiet = level < .28
    const key = quiet ? 'tap' : 'clatter'
    if (now - this.last[key] < (quiet ? .062 : .031)) return
    this.last[key] = now
    const side = dx * Math.cos(yaw) - dz * Math.sin(yaw)
    const pan = .84 * side / Math.max(1.8, distance)
    const out = gain(this.ctx, panTo(this.fx, pan), level)

    // Slow time stretches the ringing tail while keeping the attack sharp.
    const rate = .63 + .37 * Math.sqrt(clamp(timeScale))
    const [low, high, decay, ring] = dropSounds[kind] ?? dropSounds.pulse
    const pitch = vary() * rate
    const floor = Math.abs(normal.y)
    const body = low * pitch
    const rim = high * pitch
    const length = decay * (.63 + .37 * energy) / rate
    this.tone(out, now, body, body * .57, .135 / rate, .099 + .058 * floor, 'triangle', .001)
    this.rush(out, now, (high * 1.56 + 880) * pitch, body, .119 / rate, .21, .001)
    this.tone(out, now, rim, rim * .997, length, ring, 'sine', .001)
    if (!quiet) {
      this.tone(out, now, rim * 2.37, rim * 2.34, length * .58, ring * .47)
      if (kind === 'book') this.rush(out, now + .014, 1870, 860, .192 / rate, .13, .028)
      if (kind === 'stapler') this.rush(out, now + .019, 3970, 1220, .067 / rate, .17)
    }
  }

  play(name, kind, pan = 0) {
    if (!this.ctx) return
    if (name==='bossIntro' || name==='bossFight' || name==='bossClear')
      return this.bossScore.cue(name,kind)
    if ((name==='start' || name==='win' || name==='lose') && this.bossScore?.theme)
      this.bossScore.cue('bossClear')
    if (!this.master) return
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
      case 'rotor':
        // Short packets stay tied to the aircraft through pauses and retries.
        for(let n=0;n<4;n++) {
          const at=n/16, level=.083*clamp(kind)
          tone(78,39,.121,level,at)
          rush(290,129,.12,level,at,.02)
        }
        break
      case 'entry':
        if(kind==='heli') break
        if(kind==='express' || kind==='local') {
          ring(73,.074,0,.49)
          ring(69,.071,.27,.42)
          rush(2320,455,.73,.082,.29,.073)
        } else if(kind==='gallery' || kind==='executive' || kind==='stationLift') {
          ring(79,.088,0,.92)
          rush(470,910,.64,.051,.18,.11)
        } else {
          tone(216,127,.18,.078)
          rush(1620,350,.63,.064,.09,.13)
        }
        slam(.069,.88)
        break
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
        // A short click is audible through the low thump. During rapid
        // repeats only an occasional fleck gets a separate metallic bounce.
        rush(4650, 1480, .042, speed ? .082 : .158, .035, .001)
        if (now - (this.last.fleck ?? -1) >= .255) {
          this.last.fleck = now
          const contact = .124 + Math.random() * .029
          const f = 1510 + Math.random() * 425
          const level = speed ? .027 : .048
          tone(f, f * .992, .196, level, contact, 'sine', .001)
          tone(f * 1.73, f * 1.71, .107, level * .45, contact)
          tone(f * 1.062, f * 1.045, .124, level * .48, contact + .073)
        }
        break
      }
      case 'rearm':
        rush(1180,310,.16,.16)
        tone(371,205,.087,.094,.033,'triangle')
        tone(732,518,.095,.067,.106,'triangle')
        break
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
      case 'armor':
        rush(5900,2100,.058,.19)
        tone(882,755,.082,.12,0,'triangle')
        tone(2130,2110,.18,.065,.005)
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
      case 'deflect':
        // Falling metallic doublet, distinct from the player's rising parry.
        rush(6100, 1800, .093, .33)
        tone(1220, 330, .118, .135, 0, 'triangle')
        ring(92, .16, 0, .44)
        ring(85, .12, .061, .47)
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
      case 'windup':
        // Sleeve movement and the grip tightening precede the release.
        rush(501, 1850, .195, .213, 0, .038)
        rush(1980, 930, .113, .141, .053, .012)
        tone(97, 146, .159, .086, .012, 'sine', .026)
        break
      case 'throw': {
        const heavy = kind === 'brick' || kind === 'book' || kind === 'maul'
        rush(heavy ? 860 : 1780, 127, .32, .478, 0, .019)
        rush(3710, 1230, .115, .195, 0, .006)
        if (heavy) tone(138, 62, .227, .158, 0, 'sine', .024)
        break
      }
      case 'kick':
        rush(1640, 600, .157, .183, 0, .024)
        rush(630, 131, .324, .482, .018, .079)
        tone(137, 71, .238, .123, .032, 'sine', .07)
        break
      case 'punchHit':
        tone(217, 64, .196, .29)
        rush(1350, 240, .118, .31)
        rush(460, 118, .158, .25, .009)
        break
      case 'kickHit':
        tone(159, 45, .432, .389)
        tone(319, 84, .162, .157, 0, 'triangle')
        rush(1950, 390, .129, .409)
        rush(570, 143, .296, .35, .022)
        break
      case 'objectHit':
        objectContact(kind, tone, rush)
        break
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
      case 'trophy':
        // A short bright arpeggio and a thin ringing coin edge.
        ring(76,.126,0,.68)
        ring(83,.114,.058,.7)
        ring(88,.116,.116,.94)
        tone(3950,3850,.19,.043,.12)
        break
      case 'leap':
        rush(290,3260,.54,.29,0,.11)
        tone(96,444,.48,.177,0,'triangle',.038)
        tone(268,886,.32,.062,.074)
        break
      case 'slam':
        slam(.56)
        rush(570,72,.81,.4,.05,.048)
        tone(79,36,1.13,.35,.032)
        for(const at of [.08,.123,.19,.28]) rush(2390,210,.21,.16,at)
        break
      case 'inkBurst':
        // Low, wet thump followed by a scatter of short droplets.
        tone(248,68,.34,.237,0,'triangle')
        rush(1240,165,.27,.43,0,.009)
        for(let i=0;i<6;i++) {
          const f=360+Math.random()*680
          tone(f*.6,f,.087,.073,.016+i*.025)
          rush(f*2.8,f,.069,.125,.02+i*.025)
        }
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
