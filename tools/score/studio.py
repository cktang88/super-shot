"""Offline instruments for Last Shot. Layered synthesis and chamber recordings."""
from functools import lru_cache
from pathlib import Path
import subprocess

import numpy as np
from numpy import pi, sin, exp, tanh
from scipy import signal
import chamber

SR = 44100
tau = 2*pi


def clock(s):
    return np.arange(round(s*SR))/SR


def filter_audio(w, edge, mode="lowpass", poles=2):
    sos = signal.butter(poles, edge, btype=mode, fs=SR, output="sos")
    return signal.sosfilt(sos, w, axis=0).astype(np.float32)


def high(w, edge):
    return filter_audio(w, edge, "highpass")


def band(w, lo, hi):
    return filter_audio(w, [lo, hi], "bandpass")


def unit(w):
    return (w / max(.00001, np.max(abs(w)))).astype(np.float32)


def noise(t, seed=1):
    return np.random.default_rng(seed).normal(size=len(t))


def swell(t, attack=.004, release=.04):
    return np.minimum(1, t / attack) * np.minimum(1, (t[-1] - t) / release)


def pitch(t, f, span=80, duration=.02):
    return tau*(t*f + span*duration*(1-exp(-t/duration)))


@lru_cache(None)
def drum(name, kit):
    # Kits share a few drum models with different shell sizes, room and tuning.
    t = clock(.85)
    n = noise(t, kit*3)
    if name == 'k':
        f = [49, 53, 56, 58, 47][kit]
        p = pitch(t, f, 165, .018) + 2.6*(1-exp(-t/.001))
        beater = (.53*band(n, 1100, 4800)+.36*sin(pitch(t, 670, 2900, .002)))*exp(-300*t)
        body = sin(p) + .11*sin(p*2-.65)*exp(-t*9)
        w = tanh((body*exp(-t*[9, 11, 13, 14, 9][kit]) + beater)*2.7)
        w += .2*band(n, 1200, 6200)*exp(-115*t)
    elif name in ('s', 'c'):
        f = [176, 188, 222, 166, 186][kit]
        p = pitch(t, f, 150, .009)
        wire = band(n, 1200, 12000) + .6*band(n, 550, 2300)
        body = sin(p)*exp(-23*t) + .54*sin(p*1.72-.8)*exp(-34*t)
        w = wire*exp(-15*t) + 1.7*body
        if name == 'c':
            w = band(n, 860, 4800)*(exp(-14*t)+3*exp(-180*(t%.009))*(t<.03))
        w = tanh(w*1.36) + .24*band(n, 1900, 5800)*exp(-10*t)
    elif name == 'r':
        w = sin(tau*520*t)*exp(-69*t) + sin(tau*1300*t)*exp(-128*t) + .65*n*exp(-260*t)
    elif name == 't':
        w = tanh(1.7*sin(pitch(t, 93, 68, .032))*exp(-t*7)) + band(n, 680, 3000)*exp(-65*t)
    elif name in ('h', 'o', 'x'):
        decay = {'h': 46, 'o': 11, 'x': 28}[name]
        metal = sum(np.sign(sin(tau*f*t)) for f in [203, 323, 476, 528, 627, 756])
        w = band(n+.34*metal, 5600 if name=='h' else 6500, 13900)*exp(-t*decay)
        if name == 'x':
            w *= np.minimum(1, t*41)
        w = tanh(1.2*w)
    elif name == 'crash':
        t = clock(2.8)
        w = band(noise(t), 4700, 14400)+.42*band(noise(t, 9), 2150, 6700)
        w *= exp(-2.2*t)
    elif name == 'air':
        t = clock(3.1)
        w = (band(noise(t), 2000, 7500)+1.4*band(noise(t, 2), 200, 3800))*exp(-1.6*t)
    else:
        raise KeyError(name)
    return unit(w*swell(t, .00025, .025))


def saw(x):
    return (x/pi + 1) % 2 - 1


@lru_cache(1152)
def voice(instr, midi, seconds, detune):
    release = {'str': .45, 'pad': .31, 'horn': .22, 'bell': .52, 'keys': .46,
               'echo': .16, 'brass': .09, 'lead': .15, 'pluck': .13}.get(instr, .047)
    t = clock(seconds + release)
    off = exp(-5*np.maximum(0, t-seconds)/release)
    f = 440*2**((midi-69+detune*.04)/12)
    p = tau*f*t
    air = noise(t, 30+midi+detune)
    attack = .002
    if instr in ('sub', 'acid', 'pluckbass', 'reese'):
        p = pitch(t, f, f*.46, .012)
        if instr == 'sub':
            x = tanh(1.6*sin(p)+.3*sin(2*p))
        elif instr == 'acid':
            osc = sin(p*2+.55*sin(p)+3.4*sin(2*p)*exp(-17*t))
            x = filter_audio(tanh(2*osc+.64*sin(p*3)), 1420)
        elif instr == 'pluckbass':
            x = sin(2*p+(2.8*exp(-20*t)+.39)*sin(p)) + .46*sin(p*3)
            x = tanh(1.6*x)*(.56+.48*exp(-t*7))
        else:
            osc = saw(p*1.991)+saw(p*2.011)+.53*saw(3*p-.7)+.35*saw(4*p+.7)
            x = .7*filter_audio(osc, 410)+.6*filter_audio(osc, 1650)*(.54+.46*sin(20*t+.8))
            x = tanh(x*2.7)
        w = .85*sin(p)+.63*x
    elif instr in ('mute', 'gtr'):
        # Two strings through a nonlinear preamp, then a dark cabinet resonance.
        attack = .001
        bend = p + f*.01*(1-exp(-115*t))
        xx = sum((sin(bend*k+.18*sin(bend*k*2))+.46*saw(bend*k)) for k in [1, 1.498, 2])
        xx += band(air, 880, 6400)*exp(-120*t)*.51
        xx = tanh(xx*5*(.36+.64*exp(-8*t)))
        xx = band(xx, 134, 3650)
        xx = tanh(xx*1.4 + .67*band(xx, 1400, 2300))
        w = band(xx, 92, 3880)+.52*band(xx, 115, 234)
        if instr == 'mute':
            w = w*exp(-8*t)+.48*band(xx, 75, 180)*exp(-7*t)
    elif instr in ('pad', 'str', 'horn', 'brass', 'lead', 'echo'):
        p += .09*sin(32*t+detune) + .24*sin(6*t)
        if instr in ('lead', 'horn'):
            p -= .021*f*(1-exp(-47*t))
        stack = sum(saw(p*(1+j*.0032)+j*.9) for j in (-3, -1, 0, 1, 3))*.38
        stack += .36*sin(p) + .29*saw(p*2.001)
        if instr in ('horn', 'brass'):
            attack = .043 if instr=='horn' else .014
            core = tanh(1.6*(stack + .26*sin(p*2)))
            w = filter_audio(core, 940)+band(core, 570, 2600)*.51*exp(-5*t)
        elif instr in ('lead', 'echo'):
            attack = .012
            w = tanh(stack+.46*sin(p-.4)+.21*sin(3*p))
            w = filter_audio(w, 2600 if instr=='lead' else 1300)
        else:
            attack = .09 if instr == 'str' else .23
            w = filter_audio(stack+.047*air, 3100 if instr=='str' else 1010)
    elif instr == 'bell':
        w = sin(p)+.42*sin(p*2.002)*exp(-3*t)+.43*sin(p*3.98)*exp(-7*t)
        w += .22*sin(6.56*p)*exp(-14*t)+.5*band(air, 1600, 5800)*exp(-177*t)
        w *= exp(-2.6*t)
    elif instr == 'keys':
        w = sin(p+(.15+1.5*exp(-8*t))*sin(2*p*1.001))
        w += .18*sin(p*2.008)+.12*sin(p*3.01)
        w = tanh(1.3*w)*exp(-2.2*t)
    elif instr == 'pluck':
        w = sin(p+(.53+2.2*exp(-19*t))*sin(p*2)) + .46*sin(2*p)
        w = filter_audio(w, 2800)*exp(-6*t)
    else:
        raise KeyError(instr)
    return unit(w*swell(t, min(attack, seconds*.53), .015)*off)


class Studio:
    def __init__(self, kit, bpm, bars):
        self.kit = kit
        self.step = 15/bpm
        self.size = round(self.step*bars*16*SR)
        self.rng = np.random.default_rng(18+kit)
        self.drums, self.low, self.instruments, self.wet, self.echo = (
            np.zeros((self.size, 2), np.float32) for _ in range(5))
        self.duck = np.ones(self.size, np.float32)
        self.index = 0
        self.backbeat = 0

    def put(self, buf, at, sample, amp, pan, send=0, echo=0):
        start = round((self.index*16 + at)*self.step * SR)
        a, b = max(0, start), min(self.size, start+len(sample))
        if b <= a:
            return
        dry = sample[a-start:b-start, None]*np.sqrt([1-pan, 1+pan]).astype(np.float32)*amp
        buf[a:b] += dry
        if send:
            self.wet[a:b] += dry*send
        if echo:
            self.echo[a:b] += dry*echo

    def hit(self, voice, steps, level=1, pan=0):
        for at in steps:
            vol = level
            if isinstance(at, tuple):
                at, vel = at
                vol *= vel
            if voice == 'k':
                at_sample = round((self.index*16+at)*self.step*SR)
                t = clock(.29)
                env = 1-.69*min(1, vol)*exp(-14*t)
                d = self.duck[at_sample:at_sample+len(t)]
                np.minimum(d, env[:len(d)], out=d)
            else:
                vol *= self.rng.uniform(.9, 1.03)
                at += self.rng.uniform(.008, .035)
            send = {'k': 0, 's': .19, 't': .27, 'crash': .14, 'c': .22}.get(voice, .095)
            if voice == 's':
                # Alternate two sticks; quieter grace notes get a different take.
                family = [2, 1, 3, 2, 1][self.kit]
                take = self.backbeat % 2 if vol > .34 else 2 if vol > .19 else 3
                self.backbeat += 1
                snare = chamber.play('snare'+str(family), take, .25, SR)
                blend = [.49, .64, .52, .74, .84][self.kit]
                self.put(self.drums, at, snare, vol*blend*.63, pan, send)
                vol *= 1 - .78*blend
            self.put(self.drums, at, drum(voice, self.kit), vol, pan, send)

    def note(self, kind, at, pitch, length, level, pan=0, echo=0):
        bass = kind in ('reese', 'acid', 'sub', 'pluckbass')
        wide = kind in ('str', 'pad', 'gtr', 'mute', 'lead', 'horn')
        target = self.low if bass else self.instruments
        send = 0 if bass else {'gtr': .09, 'mute': .055, 'lead': .19, 'bell': .33,
                               'pad': .2, 'keys': .23}.get(kind, .17)
        if kind in chamber.BANK:
            sound = chamber.play(kind, pitch, round(self.step*length, 4), SR)
            self.put(target, at, sound, level, pan, .21, echo)
        elif wide:
            for i in (-1, 1):
                w = voice(kind, pitch, round(self.step*length, 4), i)
                self.put(target, at+.062*(i==1), w, level*.73,
                         i*(.88 if kind in ('gtr', 'mute') else .62), send, echo)
        else:
            w = voice(kind, pitch, round(self.step*length, 4), 0)
            self.put(target, at, w, level, pan, send, echo)

    def sweep(self, up):
        w = drum('air', self.kit)
        if up:
            self.put(self.wet, 16-len(w)/SR/self.step, w[::-1], .4, 0)
            self.put(self.instruments, 16-len(w)/SR/self.step, w[::-1], .24, 0)
        else:
            self.put(self.instruments, 0, w, .19, -.17)
            self.hit('crash', [0], .23, .18)

    def mix(self):
        echo = band(self.echo, 295, 3100)
        for i in range(1, 5):
            j = round(3*i*self.step*SR)
            tap = echo[:-j, ::-1 if i%2 else 1] * (.58**(i-1))
            self.instruments[j:] += tap
            self.wet[j:] += tap*.3
        t = clock(2.24)
        for ch in range(2):
            impulse = band(noise(t, ch+77)*exp(-4*t)*swell(t, .043), 205, 6800)
            impulse /= np.linalg.norm(impulse)
            wet = self.wet[:, ch]+.27*self.wet[:, 1-ch]
            self.instruments[:, ch] += signal.oaconvolve(wet, impulse)[:self.size]
        premix = self.drums + self.low*self.duck[:, None]
        premix += self.instruments*(.41+.59*self.duck[:, None])
        w = high(premix, 31)
        # Gentle tape saturation, lift air then tame peaks with shared stereo gain.
        w = tanh(1.48*w + .26*high(w, 5400))
        w *= np.interp(np.arange(self.size), [0, 180, self.size-SR*.42, self.size],
                       [0, 1, 1, 0])[:, None]
        return w*.82

    def save(self, folder):
        path = Path(folder) / str(self.kit+1)
        path.parent.mkdir(parents=True, exist_ok=True)
        w = self.mix()
        from scipy.io.wavfile import write
        write(path.with_suffix('.master.wav'), SR, (w*32767).astype(np.int16))
        # Measure integrated loudness once, then apply only a static gain trim.
        src = ['ffmpeg', '-nostdin', '-y', '-hide_banner', '-i', str(path.with_suffix('.master.wav'))]
        measured = subprocess.run(src+['-filter:a', 'ebur128', '-f', 'null', '-'], capture_output=True)
        lufs = float(measured.stderr.split(b'Integrated loudness:')[-1].split()[1])
        gain = min(0, -13.5-lufs)
        print(f'{path}   {self.size/SR:.2f} s   {lufs:.1f} LUFS   {gain:+.1f} dB master trim', flush=True)
        subprocess.run(src+['-loglevel','error','-af', f'volume={gain}dB',
                            '-b:a','128k', str(path.with_suffix('.mp3'))], check=True)
        subprocess.run(['ffmpeg', '-nostdin', '-y', '-loglevel', 'error', '-ss', str(8*16*self.step),
                        '-i', str(path.with_suffix('.mp3')), '-t', '16', '-ac', '1', '-ar', '24000',
                        str(path.with_suffix('.wav'))], check=True)
