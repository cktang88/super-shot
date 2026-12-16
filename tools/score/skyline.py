"""The exterior scenes. Times and gates are sixteenth notes, pitches absolute."""
from functools import lru_cache

import numpy as np

from studio import (Studio, clock, exp, sin, tanh, tau, unit, filter_audio, band,
                    noise, saw, swell)


@lru_cache(160)
def solo(pitch, duration, scoop, grit):
    """Gliding mono soloist. Delay the vibrato so ornaments play straight."""
    t = clock(duration + .14)
    hz = 440 * 2 ** ((pitch - 69) / 12)
    p = tau * hz * (t + .033 * (2**(scoop/12) - 1) * (1-exp(-t/.033)))
    p += .001*hz*np.clip((t-.09)*4, 0, 1)*sin(34*t)
    if grit:
        w = tanh(3*(sin(p+.32*sin(2*p))+.3*sin(p*2.005)+.22*saw(p*.499)))
        w = band(w, 170, 3400) + .8*band(w, 710, 1510)
    else:
        w = .7*sin(p)+.6*saw(p*1.994-.68)+.33*saw(p*1.004)
        w += .31*saw(p*.996-.49)+.21*sin(3*p)
        w = filter_audio(tanh(w*1.7), 3600)
    return unit(w*swell(t, .008)*exp(-37*np.maximum(0, t-duration)))


def sing(s, line, vol=.23, transpose=0, grit=False):
    for n, (a, p, d, *bend) in enumerate(line):
        bend = bend[0] if bend else -.25
        w = solo(p+transpose, round(d*s.step, 4), bend, grit)
        s.put(s.instruments, a, w, vol*(.84 if d<1.5 else 1), .03, .25, .28)


def chords(s, key, shape, vol, at=0, length=15.6):
    for n, p in enumerate(shape):
        s.note(key, at+.039*n, p, length, vol, -.41+.23*n)


def edge(s, bar, changes):
    if bar in changes:
        s.sweep(False)
    if bar+1 in changes:
        s.sweep(True)


def skyline():
    """A Thousand Windows / D minor / 132. The same falling sigh over three basses."""
    s = Studio(0, 132, 65)
    dm = 26, (53, 57, 62, 64)
    bb = 34, (53, 57, 62, 65)
    f = 29, (53, 57, 60, 67)
    c = 24, (52, 55, 60, 62)
    gm = 31, (53, 58, 62, 69)
    a = 33, (52, 57, 61, 67)
    am = 33, (52, 57, 60, 64)
    # Two clipped notes and a long falling third. Extend it across the
    # barline, then reach *up* on the fourth try.
    cry = [
        [(0,69,1.45,-5),(2,69,.8),(3,77,3.7,-1),(7,76,2),(10,74,5.65)],
        [(2,69,1.4),(5,72,3.7,-3),(9,70,1.5),(11,69,5.8)],
        [(2,69,.7),(3,77,3.7,-1),(7,76,2),(10,72,6.4)],
        [(2,67,1.8),(5,69,3.5,-2),(9,67,2),(11,64,1.5),(14,65,1.4)],
        [(0,69,1.45,-4),(2,69,.8),(3,77,3.7,-1),(7,76,2),(10,74,4.4)],
        [(0,69,1.3),(3,70,1.3),(6,74,3.7,-4),(10,77,5.5)],
        [(0,76,1.5),(2,76,.8),(3,79,4,-3),(7,77,2),(10,76,4.7),(15,74,.9)],
        [(0,73,5.5),(6,69,3.8,-4),(10,67,1.7),(12,64,1.6),(14,61,1.2)]]
    climb = [
        [(0,62,5),(6,65,1.7),(9,69,6,-3)],
        [(2,67,2),(5,65,4),(11,64,5)],
        [(0,62,8),(9,65,1.5),(11,70,4,-5)],
        [(0,69,8),(10,67,1.5),(12,64,2.4)],
        [(0,65,5),(6,69,1.7),(9,72,6.5,-3)],
        [(1,76,3,-2),(5,74,4.4),(11,72,4.7)],
        [(0,70,6.8),(8,74,2,-4),(11,79,4.5)],
        [(0,76,6),(7,73,3.5),(12,69,2.8)]]
    for i in range(65):
        s.index = i
        j = i % 8
        b = 16 <= i < 24 or 40 <= i < 48
        big = 8 <= i < 16 or 24 <= i < 32 or 48 <= i < 60
        quiet = 32 <= i < 40
        root, chord = ([bb, f, gm, am, f, c, gm, a] if b else
                       [gm, bb, f, c, dm, bb, c, a] if 32 <= i < 40 or i >= 56 else
                       [dm, bb, f, c, dm, gm, c, a])[j]
        edge(s, i, [0,8,16,24,32,40,56])
        if i==47:
            for t,p in [(11,52),(12,57),(13,61),(14,64),(15,67)]:
                s.note('spicc',t,p,1.4,.185,-.23,.14)
        if i in (48,49):
            # The rhythm section drops out, leaving the hook in conversation
            # with the low solo from the coda. The strings pick up its tail.
            chords(s,'str',chord,.069)
            s.note('cello',0,root+12,12,.12,-.24)
            sing(s,cry[j][:4] if j==0 else cry[j][:2],.202)
            line=[(10,62,2.5),(13,65,2),(15,69,2)] if j==0 else [
                (9,58,1.8),(11,57,1.9),(13,53,2.7)]
            sing(s,line,.191)
            for t,p,d in line:
                s.note('violin',t,p,d,.171,.35,.2)
            if i==49:
                s.hit('t',[13,14.5],.41,-.21)
                s.hit('s',[15.32],.33)
            continue
        if i == 64:
            chords(s,'keys',dm[1],.117,0,4)
            s.note('sub',0,26,5,.32)
            break
        if quiet:
            s.note('sub',0,root,13,.17)
            chords(s,'pad',chord,.07)
            for k,(t,p,d,*_) in enumerate(cry[j]):
                s.note('piano',t,p-12,d,.182,-.13,.34)
                if k%2==0:
                    s.note('bell',t+.09,p,d,.063,.26,.46)
            s.note('cello',0,root+12,12,.084,-.22)
            if j >= 4:
                s.hit('r',[4,12],.19,-.26)
                s.hit('x',[2,6,10,14],.088,.39)
            continue
        if i>=60:
            chords(s,'str',chord,.072)
            s.note('reese',0,root,8,.19)
            s.hit('k',[0,3,6][:min(3,64-i)],.74)
            sing(s,cry[j],.19,-12)
            continue
        fill = j == 7 or i in (3,19,43,51)
        half = b and j<4
        stop = i in (7,23,47)
        if i>=50:
            s.hit('k',[0,3,6,10] if j%2==0 else [0,2,7,9,14],.85)
            s.hit('s',[4,(7.4,.31),12] if j%2==0 else [4,(9.1,.35),11],.51)
            s.hit('x',[3,7,11,15],.128,.35)
        else:
            s.hit('k', [0,6,11] if half else [0,4,8] if fill else [0,4,8,12], .86)
            back = [8] if half else [4] if stop else [4,12]
            s.hit('s',back,.46)
            s.hit('c',[x+.11 for x in back],.36,.18)
        if i>=4:
            s.hit('h',[(x,(.98,.35,.65,.43)[x%4]) for x in range(12 if stop else 16)
                       if big or x%2==0],.123,-.35)
            s.hit('o',[2,6,10] if fill else [2,6,10,14],.162,-.08)
        if fill:
            s.hit('t',[8.5,10,11],.4,-.35)
            if not stop:
                s.hit('s',[(13,.52),14,15],.38)
            else:
                s.hit('r',[12,13.33,14.66],.25,.31)
        # Vary the octave pickup and anticipation with each pass.
        run = [(0,0,2.8),(3,12,.78),(4,0,1.65),(6,0,2.6),
               (9,7,.78),(10,0,1.8),(12,12,1.5),(14,7 if j%2 else 12,1.65)]
        if half:
            run = [(0,0,5.5),(6,0,4.4),(11,7,1.5),(13,12,2.5)]
        elif (j+i//8)%3 == 1:
            run[4:] = [(9,12,2),(11,7,.82),(12,0,2.85),(15,12,.85)]
        for t,o,d in run:
            if t < (11 if stop else 16):
                s.note('reese' if big else 'acid',t,root+o,d,.365 if o==0 else .24)
        chords(s, 'str' if big else 'pad', chord,.067 if big else .054,0,10 if stop else 15.8)
        if big or (b and i>=40):
            for k,t in enumerate([0,3,6,8,11,14]):
                s.note('pluck',t,chord[(k+i)%4],1.65,.119,(-1)**k*.54,.27)
            for t in [0,6] if j%2 else [0,3,6]:
                chords(s,'brass',[root+12,root+19],.098,t,1.65)
        if big:
            for k,t in enumerate([0,3,6,10,14]):
                s.note('spicc',t,chord[(k+1)%4],1.7,.094,(-1)**k*.38,.09)
        if i < 4 or big:
            if i<48:
                sing(s,cry[j],.232)
                if i>=24:
                    sing(s,cry[j],.116,-12)
            elif i<58:
                sing(s,[x for x in cry[j] if x[0]<10],.218)
                response = [(10,2,1.85),(12,1,1.8),(14,0,2.4)] if j%2==0 else [
                    (10,0,1.85),(12,1,1.8),(14,2,2.4)]
                riposte = [(t,chord[n],d) for t,n,d in response]
                sing(s,riposte,.192)
                for t,p,d in riposte:
                    s.note('violin',t,p+12,d,.18,.28,.17)
            else:
                # The third ascent breaks through the former ceiling.
                leap = [(0,72,1.4),(2,72,.82),(3,81,4.4,-2),(8,79,3),(11,77,4)] if i==58 else [
                    (0,76,3.8),(5,72,2.45),(8,67,2.4),(11,69,5.9,-2)]
                sing(s,leap,.189)
                sing(s,leap,.126,-12)
                s.note('violin',0,72 if i==58 else 67,12,.14,.32,.18)
        elif b:
            sing(s,climb[j],.2,0,i>=40)
            if j>=4:
                for k in range(2*(j-3)):
                    s.hit('s',[k*2],.085+.029*k)
        else:
            sing(s,cry[j][:3],.154,-12)
            for k,t in enumerate([8,10,12,14]):
                s.note('pluck',t,chord[(k+j)%4]+12,1.75,.116,.23,.35)
    return s


@lru_cache(80)
def slap(note, seconds, pop):
    """Bright popped octave or fingered low string into a gritty compressor."""
    t = clock(seconds+.028)
    hz = 440*2**((note-69)/12)
    p = tau*hz*(t+.0015*(1-exp(-41*t)))
    top = sin(2.004*p+.27*sin(p))+.66*sin(3.009*p)+.36*sin(5.02*p)
    core = sin(p) + (1.4 if pop else .85)*top*(.26+.8*exp(-17*t))
    core += .39*band(noise(t,note),620,4200)*exp(-95*t)
    return unit((.42*sin(p)+tanh(2*core))*swell(t,.001,.029)*(.6+.5*exp(-8*t)))


def fare_jump():
    """Fare Jump / B minor / 118. A little late on the odd sixteenths."""
    s = Studio(1,118,57)
    bm = 35,(50,57,61,66)
    e = 28,(50,56,61,66)
    g = 31,(54,59,62,69)
    fs = 30,(52,58,62,68)
    d = 26,(54,57,61,64)
    acs = 25,(52,57,61,66)
    em = 28,(50,55,59,66)
    ga = 33,(50,55,59,62)
    # The last two notes on the previous bar often lead the next chord.
    calls = [
        [(0,66,1),(1,66,.7),(3,69,2.3),(6,71,1.3),(9,74,2),(12,71,2.7)],
        [(2,68,1.6),(5,66,1.45),(7,64,3.4),(14,62,.84),(15,64,.73)],
        [(0,66,1),(1,66,.7),(3,69,2.3),(6,71,1.3),(9,74,1),(11,73,1.3),(14,71,1)],
        [(2,70,2.4),(6,66,3.8),(12,61,1),(14,64,1)],
        [(0,66,1),(1,66,.7),(3,69,2.3),(6,71,1.3),(9,74,2),(12,71,2.7)],
        [(2,68,1.6),(5,66,1.45),(7,64,3.4),(12,62,1.3),(14,64,1)],
        [(0,66,2),(3,67,2.4),(6,71,2),(9,74,4.8)],
        [(2,73,1.6),(5,70,1.8),(8,66,2),(11,64,1),(13,61,1)]]
    bridge = [
        [(0,69,7.8),(9,66,1.3),(11,64,3)],
        [(1,61,3),(5,64,4),(10,69,4.2)],
        [(0,67,2),(3,64,5.6),(11,62,3.6)],
        [(0,59,4.7),(6,62,2.7),(10,64,5)],
        [(0,66,4.4),(6,69,2.7),(10,76,4,-5)],
        [(2,73,2),(5,71,2),(7,69,5)],
        [(0,67,2),(3,71,2),(6,74,5),(12,71,2.6)],
        [(0,70,5),(6,66,3),(10,64,1),(12,62,1),(14,61,1)]]

    def late(t):
        return t + (.15 if t%2 else 0)

    for i in range(57):
        s.index=i
        j=i%8
        lift=16<=i<24 or 32<=i<40
        hook=i<4 or 8<=i<16 or 24<=i<32 or 40<=i<52
        cut=32<=i<36
        edge(s,i,[0,8,32,40])
        if i==15:
            s.hit('t',[12,13.33,14.66],.45,-.21)
        if i in (23,39):
            for t,p in [(11,58),(12,61),(14,64),(15,66)]:
                s.note('stab',late(t),p,1,.18,.2)
                s.note('trombone',late(t),p-12,1,.152,-.2)
        harmony=([d,acs,em,ga,d,acs,g,fs] if lift else [bm,e,bm,fs,bm,e,g,fs])
        root, chord=harmony[j]
        if i == 56:
            s.hit('k',[0],.8)
            s.note('pluckbass',0,35,4,.34)
            chords(s,'stab',[59,66,74],.155,0,2)
            break
        if i==47:
            # Leave the second half to the thumb, including its pickup.
            s.hit('k',[0],.8)
            s.hit('c',[4],.42)
            for t,p in [(0,73),(1,72),(2,71),(3,70),(4,66)]:
                s.note('stab',late(t),p,1.18,.218,-.19)
                s.note('trombone',late(t)+.07,p-12,1.37,.193,.23)
            for t,p,dur in [(0,30,2),(6,30,1.45),(8,42,.81),(9,42,.79),
                            (11,30,1.55),(13,33,.8),(14,34,.93),(15,47,.66)]:
                s.put(s.low,late(t),slap(p,round(s.step*dur,4),p>40),.46,0)
            continue
        if 16<=i<20:
            # Let the dancers hear the pocket without the four-on-the-floor.
            for t,p,dur,*_ in bridge[j]:
                s.note('flute',late(t),p,dur,.21,-.22,.17)
            for t in [2,7,11]:
                chords(s,'piano',chord[:3],.091,late(t),1.66)
            s.hit('r',[4,12],.173,-.24)
            s.hit('x',[late(t) for t in [3,7,11,13,15]],.093,.37)
            for t,p,dur in [(0,root,4.3),(6,root+12,1.44),(11,root,2.55)]:
                s.put(s.low,t,slap(p,round(s.step*dur,4),p>root),.264,0)
            if i==19:
                s.hit('s',[(13,.37),(14,.61),15],.29)
            continue
        if cut:
            # Keep the backbeat implied by the right hand of the piano.
            chords(s,'piano',chord,.13,0,9)
            s.note('keys',4,chord[2]+12,2,.14,.46,.45)
            s.note('keys',12,chord[1]+12,2,.14,.46,.45)
            s.note('sub',0,root,13,.145)
            for t,p,l,*_ in bridge[j]:
                s.note('flute',late(t),p,l,.176,-.19,.25)
            continue
        freeze=i in (7,23,39,55)
        build=i in (6,22,37,38,46)
        horizon=10 if freeze else 16
        if i not in (0,36):
            s.hit('k',[0,4,8] if freeze else [0,4,8,12],.805)
            s.hit('c',[4] if freeze else [4,12],.42,.05)
            s.hit('s',[4.055] if freeze else [4.055,12.055],.36,-.05)
        else:
            s.hit('k',[0,6,late(11)],.77)
            s.hit('r',[4,12],.28,.22)
        if j==3 or j==7:
            s.hit('s',[(late(7),.35),(late(9),.24)],.33,-.31)
            s.hit('t',[9.2,10.1,11.21] if freeze else [13.22,15.21],.3,-.37)
        if build:
            s.hit('c',[(late(t),.2+.05*(t-8)) for t in range(8,16)],.38,.33)
        s.hit('o',list(range(2,horizon,4)),.153,-.24)
        s.hit('h',[(late(t),[.87,.53,.43,.66][t%4]) for t in range(horizon)],.129,-.19)
        if i>=8:
            s.hit('x',[(late(t),1 if t%4==3 else .54) for t in range(1,horizon,2)],.099,.45)
        # Alternate octaves with chromatic approaches into each downbeat.
        walk = harmony[(j+1)%8][0]
        if i in (15,31):
            walk=d[0]
        if walk < 29:
            walk+=12
        answer = [(0,root,2.6),(3,root+12,.68),(5,root,.74),(6,root+7,1.5),
                  (8,root,1.7),(10,root+12,1.1),(11,root+12,.75),(14,walk-2,.8),(15,walk-1,.79)]
        if (j+i//8)%2:
            answer=[(0,root,1.7),(2,root+12,1.6),(5,root,.72),(6,root+12,1.75),
                    (9,root,1.68),(11,root+7,1.75),(14,walk+1,1.5)]
        if lift:
            answer=[(0,root,3.8),(6,root,1.8),(8,root+7,2.8),(11,root+12,2.4),(14,walk-1,1.5)]
        for t,p,dur in answer:
            if t>=horizon:
                continue
            pop=p>=root+9
            w=slap(p,round(s.step*dur,4),pop)
            s.put(s.low,late(t),w,.34 if pop else .454,0)
        if lift:
            chords(s,'str',chord,.063)
            for t,p,dur,*_ in bridge[j]:
                s.note('flute',late(t),p,dur,.236,-.22,.17)
            for t in [2,7,11]:
                chords(s,'piano',chord[:3],.1,late(t),1.66)
            if i>=36:
                sing(s,bridge[j],.14,-12)
            s.note('violin',0,chord[2]+12,12,.093,-.22,.12)
        else:
            # Chopped chords answered across the stereo field.
            for k,t in enumerate([0,3,6,10,13] if j%2 else [2,5,7,11,14]):
                if t>=horizon:
                    continue
                for n,p in enumerate(chord[:3]):
                    timbre='pluck' if k%2 else 'keys'
                    s.note(timbre,late(t)+.042*n,p,1.11 if k%2 else .83,
                           .082 if n==0 else .067, .45 if k%2 else -.4,.059)
        if i in (42,43,48,49):
            for t,p,dur in calls[j]:
                s.note('flute',late(t),p+12 if i==49 else p,dur,.251,-.18,.21)
                s.note('piano',late(t),p-12,dur,.124,.32)
            chords(s,'stab',chord[:3],.119,12,1.22)
            continue
        if i in (44,45,46):
            for t,p,dur in [
                [(1,69,4.45),(6,71,2.6),(11,74,6.2)],
                [(2,73,3.7),(7,71,3.5),(12,68,3.6)],
                [(0,67,2),(3,71,4.55),(9,74,5.3)]][i-44]:
                s.note('trumpet',late(t),p,dur,.218,-.17,.155)
                s.note('trombone',late(t)+.07,p-12,dur,.168,.2)
            s.note('violin',1,chord[-1]+12,12,.116,.39)
            continue
        if hook:
            for t,p,dur in calls[j]:
                s.note('stab' if dur<1.6 else 'trumpet',late(t),p,dur,.19,-.13,.18)
                if t in (0,3,6,7,9,12) or i>=40:
                    s.note('trombone',late(t)+.08,p-12,dur,.146,.23,.089)
                if i>=24 and not freeze:
                    s.note('echo',late(t),p,dur,.128,.16,.21)
            if i>=40:
                for t,n,dur in [(0,3,5.7),(6,2,4.5),(11,1,4.4)]:
                    s.note('violin',t,chord[n]+12,dur,.098,-.28)
        if not hook and not lift:
            for k,t in enumerate([0,3,6,9,12,14]):
                note=chord[(k+j)%4]
                s.note('pizz',late(t),note,1.9,.155,(-1)**k*.31,.27)
            s.note('brass',0,root+12,3,.128,-.09)
            if j%2:
                sing(s,calls[j][0:3],.173)
    return s


@lru_cache(4)
def girder(n):
    """Metal struts/rails at four lengths. Inharmonic modes decay independently."""
    t = clock(1.02)
    hz = [137, 165, 226, 274][n]
    ring = sum(sin(tau*hz*f*t)*exp(-d*t)*a
               for f,d,a in [(1,8,1),(2.67,6,.45),(4.28,18,.35),(7.46,12,.29),(12.31,36,.42)])
    contact = band(noise(t,n+20),830,7800)*exp(-48*t)
    return unit(tanh((ring+2*contact)*1.5)*swell(t,.00042))


@lru_cache(100)
def splinter(pitch, duration, choke):
    """A rasping octave fuzz, hard picked harmonics through a small cabinet."""
    t = clock(duration+.037)
    hz = 440*2**((pitch-69)/12)
    p = tau * hz * (t + .0012*(1-exp(-41*t)))
    pick = band(noise(t,pitch),1400,6700)*exp(-83*t)
    # Asymmetric clipping into a second stage, opening into long chords.
    drive = tanh(3.2*(saw(p)+.58*saw(1.497*p)+.24*sin(2.01*p)+.42*pick))
    drive += .62*band(drive,840,2100)
    amp = tanh(3.7*drive*(.32+.91*exp(-19*t))+.23)
    cab = band(amp,188,4220)+.72*band(amp,1080,2470)
    return unit(cab*swell(t,.0017,.037)*(exp(-7*t) if choke else 1))


def shear():
    """Shear / 152. A skipping 3+3+2 pattern that trips over the barline."""
    s=Studio(3,152,73)
    # Low riff played against the same strut over the first six bars.
    anchor=[(0,0,1.72),(3,0,.91),(6,0,1.72),(8,1,1.65),
            (11,0,1.3),(13,0,.8),(14,7,1.85)]
    drop=[(0,0,.8),(1,0,.8),(3,0,1.8),(6,12,1.2),(9,1,1.65),
          (11,0,1.8),(14,3,.8),(15,1,.8)]
    riff=[
        anchor, drop,
        anchor[:4]+[(11,0,.82),(12,0,.82),(14,1,1.7)],
        [(0,3,3.8),(6,1,2.6),(10,7,3.3),(14,6,1.35)],
        anchor, drop[:4]+[(9,3,2.3),(12,1,1.56),(14,0,1.6)],
        [(0,8,5),(6,8,1.7),(9,5,1.7),(12,5,3.3)],
        [(0,7,2.65),(3,6,1.9),(6,3,3),(10,1,2.38),(13,0,.85),(14,0,.85),(15,0,.85)]]
    # Rising solo answers the low riff, leaving its accents exposed.
    wail=[
        [(6,68,3.5,-7),(10,69,2.1,-1),(13,68,4)],
        [(2,64,4,-2),(6,61,4.9),(12,59,1.6),(14,61,2.9)],
        [(6,68,3.5,-7),(10,69,2.1,-1),(13,71,4)],
        [(1,76,4,-3),(6,74,2.7),(10,71,3.3),(14,66,2)],
        [(0,68,1.65),(3,68,.81),(6,68,2,-3),(8,69,2.3),(11,68,4.4)],
        [(2,64,3,-2),(6,73,6,-2),(14,71,2)],
        [(0,69,5,-2),(6,68,2),(9,66,5.6,-3)],
        [(0,71,2.7,-3),(3,66,2.8),(6,64,4),(10,62,3.6,-2)]]
    # Open section. Walk up through A B C#m E, then back through A F#m
    # to the flat second and major V.
    changes=[(33,[52,57,61,68]),(35,[54,59,63,66]),(25,[52,56,61,63]),(28,[52,59,64,68]),
             (33,[52,57,61,68]),(30,[52,57,61,66]),(26,[54,57,62,64]),(32,[51,56,60,66])]
    hymn=[
        [(0,61,6),(7,64,3.5),(12,68,5,-2)],
        [(2,66,4),(7,63,7,-2)],
        [(0,61,6),(7,64,3.5),(12,68,4.3,-2)],
        [(1,71,5,-3),(7,68,6.5)],
        [(0,69,4.5,-4),(6,68,3),(10,64,5)],
        [(0,66,2),(3,69,4.5),(9,73,6,-4)],
        [(0,74,7,-1),(9,69,6.5)],
        [(0,68,4),(5,66,3.5),(9,63,5)]]
    for i in range(73):
        s.index=i
        j=i%8
        chorus=8<=i<16 or 24<=i<32 or 56<=i<64
        change=16<=i<24 or 32<=i<48
        quiet=32<=i<40
        stomp=48<=i<56
        sparse=i<4 or i>=68
        edge(s,i,[0,16,40,56])
        if i in (4,8,24,32,48,64):
            s.put(s.drums,0,girder(i//4%4),.32,-.23,.53)
        if i in (7,31,47):
            for t,k in [(11,3),(12,2),(14,1)]:
                s.put(s.drums,t,girder(k),.205,(-1)**k*.44,.32)
        if i==72:
            s.put(s.drums,0,girder(0),.29,-.5,.4)
            s.note('gtr',0,37,4,.2)
            s.note('sub',0,25,7,.32)
            s.hit('k',[0],.79)
            break
        if change:
            root,chord=changes[j]
            chords(s,'pad' if quiet else 'str',chord,.062)
            if quiet:
                chords(s,'piano',chord[:3],.087)
                s.note('cello',0,root+12,14,.143,-.34,.17)
                for t,p,d,*_ in hymn[j]:
                    s.note('piano',t,p,d,.23,.23,.36)
                if j>=4:
                    for t in [0,3,6,8,11,14]:
                        s.note('spicc',t,chord[(t//3)%4],1.67,.111,.09)
                    s.put(s.drums,8,girder(1),.117,-.49,.68)
                continue
            sing(s,hymn[j],.215,0,i>=40)
            if i>=40:
                s.note('violin',0,chord[-1],10,.121,-.47,.13)
                chords(s,'brass',chord[:2],.108,6,3.5)
            for t,d in [(0,5.6),(6,1.46),(8,2.6),(11,4.1)]:
                s.note('reese',t,root,d,.31)
                s.note('gtr',t,root+12,d,.176)
        else:
            figure=riff[j]
            if stomp:
                # Riff in augmentation with a stop before the return.
                figure=[(t*2,p,min(d*1.65,4.5)) for t,p,d in riff[j//2] if t<8] if not j%2 else [
                    ((t-8)*2,p,d*1.8) for t,p,d in riff[j//2] if t>=8]
            for t,off,dur in figure:
                if (i==55 or i==71) and t>7:
                    continue
                opened=off>0 or dur>=2.4
                v='gtr' if opened else 'mute'
                s.note(v,t,37+off,dur,.338 if opened else .392)
                bite = splinter(37+off, round(s.step*dur,4),not opened)
                s.put(s.instruments,t+.028,bite,.247 if chorus else .154,-.04,.12)
                s.note('acid' if i<8 else 'reese',t,25+off,dur,.388)
                if stomp and off<8 and t in (0,3,6,8,11):
                    s.note('brass',t,49+off,dur,.136,-.15)
                if t in (3,6,8,14) and (sparse or stomp or j==7):
                    k=(t+i)%4
                    s.put(s.drums,t+.05,girder(k),.152 if sparse else .097,
                          (-1)**k*.56,.31)
            if chorus and i<56:
                # Squeal only into alternate gaps, then harmonize an octave
                # of the same riff on the second pass.
                if j in (1,3,7):
                    sing(s,wail[j][1:],.183,-12,True)
                if i>=24:
                    for t,off,dur in figure:
                        if off>0:
                            s.note('gtr',t,49+off,dur,.17)
            if 60<=i<64:
                # Answer the exposed piano from the bridge an octave higher.
                # Adjust the cadence for the guitar's descending flattened II.
                reprise = [hymn[0], [(2,66,4),(7,64,7,-2)],
                           hymn[2], [(1,71,5,-3),(7,64,3),(10,62,3),(13,61,3)]]
                for t,p,d,*_ in reprise[i-60]:
                    s.note('violin',t,p+12,d,.209,-.11,.199)
                    s.note('spicc',t,p,1.88,.146,.31)
            if 56<=i<64 and j%2==1:
                s.put(s.drums,14,girder(j%4),.169,.32,.46)
            if stomp or (4<=i<8) or 64<=i<68:
                for t in [0,3,6]:
                    s.note('brass',t,49+figure[0][1],1.6,.17,.27,.41)
                if j%2 and i!=55:
                    sing(s,wail[j][1:],.159,0,True)
        # Breaks. Make the same swung fill cross the beat against both
        # half-time and full-time backbeats.
        fill=j in (3,7)
        if i in (7,31,47,55,71):
            s.hit('k',[0,4],.835)
            s.hit('s',[8],.44)
            if i in (55,71):
                s.put(s.drums,14,girder(2),.194,.28,.27)
            continue
        if sparse:
            kicks=[0,3,6,11] if j%2==0 else [0,6,9,11]
            back=[8] if i>0 else []
        elif stomp or 16<=i<20:
            kicks=[0,6,12] if j%2==0 else [0,4,11,14]
            back=[8]
        else:
            kicks=[[0,3,6,10],[0,2,7,10,14],[0,3,8,11],[0,6,10]][(j+i//8)%4]
            back=[4,12]
        s.hit('k',kicks,.914)
        s.hit('s',back,.595)
        s.hit('c',[t+.057 for t in back],.344,.23)
        if not sparse:
            s.hit('h',[(t,[1,.49,.79,.34][t%4]) for t in range(16) if t%2==0 or chorus],.153,-.31)
            s.hit('o',[2,6,10,14] if chorus else [6,14],.169,-.12)
            s.hit('s',[(3.06,.41),(7.12,.62),(9.04,.39),(15.11,.53)],.192,-.2)
        if fill:
            s.hit('t',[10,13,14],.42,-.44)
            s.hit('s',[(11,.57),13.37,14.69] if j==7 else [9,14,15],.344,.29)
    s.drums *= .766
    return s


tracks = {0: skyline, 1: fare_jump, 2: shear}
