"""Music for the three winding interiors. One line of each tune equals a bar.
Positions and held lengths are in sixteenths, pitches in MIDI semitones.
"""
from functools import lru_cache

import numpy as np
from studio import Studio, SR, clock, noise, pitch, unit, band, swell, exp, sin, tau, tanh


@lru_cache(192)
def solo(kind, midi, seconds):
    """Baritone surf guitar, breath whistle, electric shamisen and free reeds."""
    t = clock(seconds+.13)
    f = 440*2**((midi-69)/12)
    n = noise(t, midi)
    vib = (.13*sin(32*t)+.03*sin(43*t))*np.minimum(1, 4*t)
    fall = np.maximum(0, t-seconds)
    p = pitch(t, f, -f*.074, .024)+vib
    if kind == 'twang':
        p = pitch(t, f, f*.029, .058)+vib
        x = sum(sin(p*j*(1+.00014*j*j))*exp(-(2+j*.8)*t)*np.sin(.51*j)
                for j in range(1, 13))
        x += .32*band(n, 1300, 4800)*exp(-96*t)
        x = band(tanh(1.9*x), 108, 3900)
        x += .45*band(x, 760, 1600)
    elif kind == 'whistle':
        x = sin(p)+.13*sin(2*p)+.06*sin(3*p)
        x += band(n, 760, 5000)*(.13+.5*exp(-36*t))
        x *= (1+.033*sin(30*t))*(1-exp(-66*t))
    elif kind == 'skin':
        x = sin(p+.8*sin(2.019*p)*exp(-8*t))
        x += .48*sin(3.032*p)+.33*sin(5.07*p)*exp(-5*t)
        x += (band(n, 420, 3500)+sin(2*tau*190*t))*exp(-58*t)
        x = tanh(x*1.8)*exp(-4.45*t)
    else:  # Choral free reeds, with opposite drift between the two banks.
        x = sum(sin(j*(p*ratio-.08))*amp for ratio in [1.003, .997] for j, amp
                in [(1, .56), (2, .46), (3, .25), (4, .09), (6, .11)])
        x = (tanh(x)+.37*band(x, 910, 1680))*(1-exp(-95*t))*(1+.085*sin(19*t))
    return unit(x*exp(-30*fall)*swell(t, .003))


class Band(Studio):
    def line(self, kind, phrase, level, transpose=0, pan=0, echo=.07):
        for at, n, hold in phrase:
            vol = level*self.rng.uniform(.94, 1.04)*(.86 if hold < 1.2 else 1)
            offset = self.rng.uniform(-.023, .032)
            if kind in ('twang', 'whistle', 'skin', 'reed'):
                a = solo(kind, n+transpose, round(hold*self.step, 4))
                self.put(self.instruments, at+offset, a, vol, pan, .26, echo)
            else:
                self.note(kind, at+offset, n+transpose, hold, vol, pan, echo)

    def stack(self, kind, chord, level, hold=15, steps=(0,), pan=0):
        for at in steps:
            for j, n in enumerate(chord):
                self.note(kind, at+.043*j, n, hold, level, pan)

    def change(self, bars):
        if self.index in bars:
            self.sweep(False)
        elif self.index+1 in bars:
            self.sweep(True)


def night_mail():
    """Outrun the Dawn. D minor, swung rail joints, baritone call / whistle answer."""
    s = Band(1, 104, 48)
    d, bb = (26, [53,57,62,64]), (34, [53,57,58,62])
    g, a = (31, [53,58,62,67]), (33, [52,55,61,64])
    f, c = (29, [53,57,60,65]), (24, [52,55,60,62])
    verse = [d, bb, g, a, d, f, bb, a]
    chase = [f, c, g, d, bb, g, a, a]
    motif = [
        [(0,62,1.6),(2,65,1),(3.24,69,2.5),(6,69,1),(7.22,67,2.4),(10,65,4)],
        [(1.2,62,1.3),(3.2,65,1.8),(6,62,3.1),(10,60,1.7),(12,58,1.6),(14,57,1.4)],
        [(0,58,1.7),(2,62,1),(3.24,67,2.4),(6,67,1),(7.22,65,2.3),(10,62,4)],
        [(0,64,2.7),(3.2,65,1.6),(6,64,1.3),(8,61,4),(14,57,1),(15.24,60,.7)],
        [(0,62,1.6),(2,65,1),(3.24,69,2.5),(6,69,1),(7.22,67,2.4),(10,65,2),(13.2,67,.8),(14,69,1.5)],
        [(0,72,5.5),(6,69,2.4),(9.22,67,1.6),(12,65,3)],
        [(0,70,3),(3.2,69,2),(6,65,3),(10,62,2),(12,65,2.8)],
        [(0,64,2.5),(3.2,65,2),(6,64,1.6),(8,61,4.5),(14,60,.8),(15.25,61,.65)]]
    vista = [
        [(0,69,7),(8,72,2.7),(11.2,76,4)],
        [(0,74,6),(7.2,72,1.6),(10,67,4)],
        [(0,70,6),(6,69,1.9),(8,67,4),(13.2,65,1),(14.3,67,1.4)],
        [(0,69,8.7),(10,65,1),(11.2,62,3)],
        [(0,65,4),(6,69,1.5),(8,70,6)],
        [(0,74,6),(6,72,1.6),(8,70,3),(12,67,3)],
        [(0,69,3),(3.2,73,2.6),(6,76,5),(12,77,3)],
        [(0,76,3.9),(6,73,4),(11.2,69,1.4),(14,64,1.5)]]
    # A new brass answer opens as the surf guitar chokes its repeated pitch.
    # After eight bars it takes the call while the guitar answers down below.
    brass = [
        [(6,77,1.8),(8,76,1.8),(10,74,2),(13.2,69,2.1)],
        [(0,70,5.5),(8,72,2),(10,74,3.7)],
        [(6,74,1.8),(8,72,1.8),(10,70,2),(13.2,67,2.1)],
        [(0,69,6),(8,73,2.4),(11.2,76,4)],
        [(6,77,3.6),(10,76,1.8),(12,74,3.6)],
        [(0,72,2.7),(3.2,69,1.7),(6,72,3.6),(10,77,5.5)],
        [(0,77,2.6),(3.2,74,1.8),(6,70,3.7),(10,74,4.4)],
        [(0,73,6.2),(7.2,69,2),(10,64,1.4),(12,67,3.2)]]
    for i in range(48):
        s.index = i
        j = i%8
        b = 16<=i<24
        big = 8<=i<24 or 32<=i<44
        rest = 24<=i<28
        root, ch = (chase if b else verse)[j]
        if i>=44:
            root, ch = [g,a,d,d][i-44]
        s.change([8,16,32,40])
        if i==46:
            s.hit('k',[0],.78)
            s.stack('piano', [38,50,53,57,62],.16)
            s.line('twang',[(0,50,14)],.27,echo=.36)
            s.line('trumpet',[(0,74,10)],.206,echo=.18)
            continue
        if i==47:
            s.hit('x',[0,(1.27,.62),6,(7.27,.46),8,(9.27,.35)],.095,.44)
            s.hit('r',[0,(1.27,.46),8,(9.27,.32)],.089,-.4)
            s.line('twang',[(6,45,2.3),(9.25,49,1.5),(12,50,2)],.124,pan=-.43)
            break
        if not rest:
            ghost = [(2,.27),(10,.38)] if i%4==2 else [(11.3,.22)]
            kicks = [[0,3.24,8,10,14],[0,6,7.24,10,13.25],[0,3.24,6,10,14],[0,6,8,11.24]][i%4]
            s.hit('k', kicks if i>=4 else [0,8],.83)
            s.hit('s' if i>=4 else 'r',[4.08,12.08]+ghost,.56)
            s.hit('x',[(t+.24*(t%2),[.65,.41,1,.42][t%4]) for t in range(16)],.112,.45)
            s.hit('r',[0,(1.28,.42),6,(7.28,.4),8,(9.28,.44),14],.12,-.43)
            if big:
                s.hit('o',[2,10,14] if j%2 else [2,6,14],.113,-.3)
                s.hit('c',[4.11,12.09],.26,.2)
            if j in (3,7) and i>=4:
                s.hit('s',[(12.8,.48),13.24,(14,.64),15.23] if j==7 else [14,15.26],.32)
            bass = [(0,0,2.7),(3.24,12,1.2),(6,7,1.8),(8,0,1.6),(10,12,2.4),(13.24,7,1.6)]
            if j%2:
                bass = [(0,0,4.6),(6,12,1),(7.25,7,1.8),(10,0,2.8),(14,11,1.6)]
            s.line('pluckbass',bass, .39,root,echo=0)
            s.stack('keys', ch,.112,1.6,[2,7.25,10,14] if j%2 else [1.26,6,11.3],-.24)
            if big:
                s.stack('violin',ch[1:3],.068,13)
                s.stack('stab',ch[:3],.085,1.5,[6,11.22] if j%2 else [3.2,14],.33)
        else:
            s.stack('piano',ch,.13,12)
            s.line('whistle',motif[j][:-1],.11,12,.21,.46)
            s.hit('x',[2,6,10,14],.095,-.3)
            continue
        if b:
            s.line('trumpet',vista[j],.22,pan=.1,echo=.14)
            s.line('twang',[(10,ch[2],1.6),(12,ch[0],2.6)],.16,-12,-.4,.21)
        else:
            part = motif[j if i<44 else i-42]
            if i>=40:
                s.line('trumpet',part,.236,12,pan=.09,echo=.11)
                reply = brass[j if i<44 else i-42]
                s.line('twang',reply,.25,-24,-.34,.23)
            elif i>=32:
                notes = [(at,n,.47 if at==6 and hold==1 else hold) for at,n,hold in part[:4]]
                if j%2:
                    notes = part[-3:]
                s.line('twang',notes,.26,-12,-.22,.13)
                s.line('trumpet',brass[j],.243,pan=.17,echo=.18)
                if j in (4,6):
                    s.line('whistle',notes[:2],.154,12,-.08,.19)
            else:
                s.line('twang',part,.27,-12,-.13,.18)
                if i<8 and j%2 or 8<=i<16 and j%2==0:
                    s.line('whistle',part,.143,12,.08,.18)
    return s


@lru_cache(12)
def barrel(size, stroke):
    """A pair of heads with an inharmonic shell. Alternate hand colour."""
    t = clock(1.14)
    n = noise(t, size+stroke)
    p = pitch(t, size+stroke, 49, .019)
    shell = sin(p)*exp(-5.7*t)+.66*sin(1.59*p)*exp(-7*t)+.35*sin(2.13*p)*exp(-9*t)
    thwack = (1.1*band(n,133,1100)+.33*band(n,1800,5500))*exp(-41*t)
    return unit(tanh(1.7*shell+thwack)*swell(t,.001))


def steam_house():
    """Vapour Trail. C# minor in compound time.
    Each quarter has three pulses. A 2+2+3+2+3 pattern rotates over the feet.
    """
    s = Band(3,126,56)
    cs, a = (25,[52,56,61,63]), (33,[52,56,59,61])
    b, fs = (35,[54,59,61,63]), (30,[52,57,61,68])
    e, gs = (28,[52,56,59,66]), (32,[51,56,60,63])
    home = [cs, a, b, fs, cs, e, a, gs]
    sky = [e, b, fs, a, e, b, a, gs]
    # The plectrum plays the jagged figure, while air sustains the high tones.
    hook = [
        [(0,68,1),(1,73,2.7),(4,71,1),(5,68,2),(8,64,2.6)],
        [(0,64,.87),(1,68,2.5),(4,66,1),(5,64,1.7),(8,61,3)],
        [(0,66,1),(1,71,2.7),(4,68,1),(5,66,2),(8,63,1.7),(10,61,1.8)],
        [(0,64,2),(2,61,2.6),(5,57,2.4),(9,61,.87),(10,64,.84),(11,66,.9)],
        [(0,68,1),(1,73,2.7),(4,71,1),(5,68,2),(8,64,1.7),(10,68,1.6)],
        [(0,71,3.7),(4,68,2),(6,66,1),(7,64,2.7),(10,66,1.6)],
        [(0,69,1),(1,73,2.7),(4,76,2),(6,73,1),(7,71,1),(8,68,3)],
        [(0,68,2.8),(3,66,1),(4,63,3),(7,60,2.8),(10,61,1),(11,63,.85)]]
    hymn = [
        [(0,71,6.7),(7,73,1),(8,76,3.8)],
        [(0,75,4.2),(5,71,3),(8,66,3.6)],
        [(0,69,4.2),(5,66,1),(6,68,3.5),(10,69,1.8)],
        [(0,73,6),(6,71,1.8),(8,68,3)],
        [(0,76,6),(6,78,1),(7,80,4)],
        [(0,78,6.5),(7,75,1.6),(9,71,2.3)],
        [(0,73,4.3),(5,69,1),(6,68,3),(9,64,2.7)],
        [(0,63,4),(4,68,3),(7,72,4)]]
    def trip(notes):
        return [(at*4/3,p,d*4/3) for at,p,d in notes]

    for i in range(55):
        s.index = i
        j = i%8
        bpart = 16<=i<24 or 40<=i<48
        low = 24<=i<32
        peak = 8<=i<24 or 36<=i<52
        solo_drums = 40<=i<44
        root, ch = (sky if bpart else home)[j]
        if i==53:
            root, ch = gs
        if i==54:
            s.hit('k',[0],.76)
            s.stack('harp',[49,56,61,64,68,73],.146)
            s.line('flute',[(0,73,8)],.21,echo=.32)
            break
        s.change([8,16,32,40,48])
        # Two drum sizes interlock across the stereo field. They trade the
        # accent from front to back at phrase ends.
        if not low:
            pulse = ([0,2,4,7,9],[0,3,5,8,10],[0,2,4,7,9,11],[0,4,6,7,9,10,11])[j%4]
            for idx, beat in enumerate(pulse):
                n = 78 if idx%2==0 else 126
                vol = (.54 if solo_drums else .41 if peak else .31)*[1,.65,.78,.93,.65,.83,.51][idx]
                s.put(s.drums, beat*4/3+s.rng.uniform(0,.031), barrel(n,(idx+i)%3),
                      vol, -.27 if n==78 else .3, .39)
            if solo_drums:
                # High barrel answers in the gaps, then a two-hand roll.
                answer = ([3,6,10,11],[1,2,6,7,9,11],[1,3,5,6,7.5,8,10],
                          [1,2,3,5,7.5,8,8.5,9.5,10.5,11.5])[j]
                for k, beat in enumerate(answer):
                    s.put(s.drums, beat*4/3+.043, barrel(169,k%3),
                          .22+.16*(k%2), .48 if k%2 else -.42, .34)
                    s.hit('h',[beat*4/3],.131, -.33 if k%2 else .27)
                s.hit('k',[0],.68)
            else:
                s.hit('k',[0,8] if i<4 or i>51 else [0,16/3,8,40/3] if j%2 else [0,20/3,8,12],.81)
                if i==44:
                    s.hit('crash',[0],.31,-.2)
            s.hit('x',[(p*4/3, [1,.44,.78][p%3]) for p in range(12)],.146,.37)
            if i>=4 and not solo_drums:
                s.hit('s',[4.05,12.06],.49)
                s.hit('r',[8/3,20/3,32/3,44/3],.18,-.3)
            if peak and not solo_drums:
                s.hit('o',[8/3,32/3],.122,-.12)
                s.hit('c',[4.09,12.1],.31,.24)
                if j%4==3:
                    s.hit('s',[(32/3,.5),(34/3,.44),13.33,14,14.67,15.33],.33)
            bass = [(0,0,4.3),(5,7,.9),(6,12,2.8),(9,7,2.4)] if j%2==0 else [
                (0,0,2.8),(3,12,1.6),(5,7,1.7),(7,0,2.4),(10,12,1.7)]
            s.line('sub',trip(bass),.31,root,echo=0)
            if peak:
                s.line('reese',trip(bass),.16,root,echo=0)
                s.stack('cello',[ch[0]-12,ch[1]-12],.084)
            if i>=4:
                s.stack('pad',ch,.061)
        else:
            s.stack('harp',ch,.15,14,pan=-.21)
            s.note('sub',0,root,12,.18)
            if j>=4:
                for k in range((j-3)*3):
                    s.put(s.drums,16-(k+1)*4/3,barrel(126,k%3),.28-.016*k,-.2,.41)
            s.line('flute',trip(hook[j][:3]),.20,pan=.14,echo=.46)
            continue
        theme = trip((hymn if bpart else hook)[7 if i==53 else j])
        if i==46:
            theme = trip([(0,73,2.8),(3,76,1.8),(5,80,3.4),(9,81,2.7)])
        elif i==47:
            theme = trip([(0,80,2.8),(3,78,1),(4,75,1.8),(6,72,1.9),(8,75,.9),(9,80,2.4)])
        if bpart:
            s.line('violin',theme,.185,echo=.16)
            s.line('flute',theme,.157,pan=.19)
            s.line('skin',trip([(p,ch[k],1.5) for p,k in zip([0,2,4,7,9],[0,1,2,1,3])]),.16,pan=-.29)
        else:
            s.line('skin',theme,.28,pan=-.1,echo=.136)
            if peak or not j%2:
                s.line('flute',theme,.215,pan=.17,echo=.21)
            if i>=32:
                s.line('marimba',trip([(1,ch[2],1.5),(5,ch[0],2),(9,ch[1],2)]),.161,pan=.37)
        if 44<=i<52:
            s.line('horn',[(0,ch[2],6),(8,ch[3],4),(13.33,ch[1],2)],.139)
            s.stack('spicc',ch[1:3],.093,1.3,[8/3,20/3,32/3,44/3],-.36)
    return s


def backstage():
    """The Last Bow. C minor. Habanera, full band, a waltz, then D minor."""
    s = Band(2,148,64)
    cm, fm = (24,[51,55,60,63]), (29,[53,56,60,65])
    ab, g = (32,[51,56,60,63]), (31,[50,55,59,65])
    eb, bb = (27,[51,55,58,63]), (34,[53,56,58,62])
    dm, a = (26,[53,57,62,65]), (33,[52,55,61,64])
    march = [cm, cm, fm, g, cm, ab, fm, g]
    lift = [eb, bb, fm, cm, ab, eb, fm, g]
    call = [
        [(0,67,2),(3,67,.9),(4,68,.8),(5,67,1),(6,63,3.8),(10,60,1.8),(13,63,2)],
        [(0,62,1.8),(3,63,.8),(4,62,1),(5,60,4.5),(11,55,1),(12,59,1),(13,60,2.7)],
        [(0,68,2),(3,68,.9),(4,70,.8),(5,68,1),(6,65,3.8),(10,60,1.8),(13,65,2)],
        [(0,63,1.8),(3,65,.8),(4,63,1),(5,62,4),(10,59,1.6),(13,62,1.7),(15,65,.8)],
        [(0,67,2),(3,67,.9),(4,68,.8),(5,67,1),(6,63,2.8),(9,60,1),(10,63,2),(13,67,2.6)],
        [(0,72,5.8),(6,70,1.8),(8,68,1.6),(10,67,1.7),(13,63,2.5)],
        [(0,65,2),(3,68,2),(6,72,2),(9,77,2),(12,75,1.7),(14,72,1.6)],
        [(0,74,4.5),(6,71,3.5),(10,67,2),(13,62,1),(14,63,.8),(15,65,.9)]]
    aria = [
        [(0,75,6),(6,74,2),(8,70,3),(11,67,4)],
        [(0,65,5),(6,70,1),(7,72,1),(8,74,6)],
        [(0,72,5.6),(6,68,5),(11,65,3),(14,68,1.7)],
        [(0,67,8),(10,63,2),(13,67,2)],
        [(0,72,5.6),(6,75,2),(8,80,7)],
        [(0,79,5.6),(6,77,2),(8,75,4.6),(13,74,2)],
        [(0,72,5),(6,68,2.6),(9,65,3.5),(13,68,2)],
        [(0,67,3),(3,71,2.7),(6,74,4.5),(11,77,4)]]
    i = 0
    while i<63:
        s.index = i
        # Eight waltz measures occupy six 4/4 bars on the render timeline.
        if i==32:
            for j, (root,ch) in enumerate([cm,fm,bb,eb,ab,fm,dm,a]):
                at = j*12
                s.note('piano',at,root+12,9,.21,-.12)
                s.stack('pizz',ch[:3],.093,2,[at+4,at+8],.21)
                top = [75,77,74,70,72,68,65,64][j]
                s.line('violin',[(at,top,7),(at+8,ch[2]+12,3.7)],.181,pan=-.11,echo=.19)
                s.line('piano',[(at+2,ch[1],2),(at+6,ch[2],2),(at+10,ch[3],2)],.14,pan=.1)
                if j>=4:
                    s.hit('t',[at],.27)
                    # One marching crescendo over the last four measures. Flams
                    # grow closer as the right stick's accents get stronger.
                    march_beats = [
                        [(4,.72),(7,.26),(8,.76),(10,.44)],
                        [(0,.86),(3,.23),(4,.72),(6,.52),(8,.9),(10,.46),(11,.33)],
                        [(0,.83),(1,.27),(2,.57),(3.76,.26),(4,.98),(6,.58),(8,.93),(9,.44),(10,.62),(11,.36)],
                        [(0,1),(1,.45),(2,.68),(3,.39),(3.86,.28),(4,.98),(5,.43),(6,.81),(7,.41),
                         (8,.95),(8.5,.46),(9,.74),(9.5,.42),(10,1)]]
                    s.hit('s',[(at+k,v) for k,v in march_beats[j-4]],.18+.098*(j-4))
            i = 38
            continue
        j = (i-38)%8 if i>=38 else i%8
        b = 16<=i<24 or 46<=i<54
        climax = 38<=i<62
        big = 8<=i<24 or climax
        shift = 2 if climax or i==62 else 0
        if i==62:
            s.hit('k',[0,3,6],.89)
            s.hit('s',[6],.6)
            s.hit('crash',[6],.24)
            s.stack('stab',[53,57,62],.17,1.6,[0,3])
            s.stack('piano',[38,50,53,57,62,74],.162,15,[6])
            s.note('gtr',6,38,13,.16)
            break
        root,ch = (lift if b else march)[j]
        root += shift
        ch = [k+shift for k in ch]
        s.change([8,16,38])
        if i in (46,54):
            s.hit('crash',[0],.18,-.32)
        kicks = [[0,6,8,12],[0,3,8,11,14],[0,6,8,12],[0,4,8,10,14]][j%4]
        if b:
            kicks = [0,4,8,12] if j%2==0 else [0,4,7,10,12]
        s.hit('k',kicks if i>=4 else [0,8],.84)
        s.hit('s' if i>=4 else 'r',[4.03,12.02],.55)
        s.hit('r',[3,6,11,14],.132,-.23)
        s.hit('h',[(k,[.77,.36,1,.49][k%4]) for k in range(0,16,1 if big else 2)],.126,.3)
        if big:
            s.hit('c',[4.09,12.07],.32,-.23)
            s.hit('o',[2,6,10,14],.148,-.13)
        if j==3:
            s.hit('t',[10,11,14.5],.31)
            s.hit('s',[(9,.45),13,(14,.7)],.24)
        elif j==7 and i!=53:
            s.hit('t',[8,11,13,14,15],.36)
            s.hit('s',[(9,.61),11.5,13,14,15.5],.32)
        bass = [(0,0,2.5),(3,12,1),(4,7,1.5),(6,0,1.6),(8,0,2),(11,12,1),(12,7,1.4),(14,12,1.5)]
        if b:
            bass = [(0,0,3.6),(4,7,1.9),(6,12,1.6),(8,0,2.5),(11,7,1.7),(14,12,1.5)]
        elif j in (3,7):
            bass = [(0,0,2),(3,0,2),(6,7,2),(8,0,2),(11,6,1),(12,7,2),(14,11,1.8)]
        s.line('pluckbass' if not big else 'acid',bass,.37,root,echo=0)
        s.stack('piano',ch[:3],.113,1.3,[3,6,11,14] if j%2 else [0,6,12],-.32)
        s.stack('spicc',ch[1:3],.108,1.8,[2,5,10,13] if b else [3,6,11,14],.33)
        if big:
            s.stack('str',ch,.062,13)
            s.line('mute',[(t,root+12,1.3) for t in [0,2,6,7,8,10,12,14]],.128)
        if b:
            s.line('violin',aria[j],.206,shift,pan=-.11,echo=.13)
            s.line('trumpet',aria[j],.157,shift-12,pan=.16)
        elif 24<=i<32:
            s.line('piano',call[j],.182,shift,pan=.1)
            s.line('cello',call[j],.142,shift-12,pan=-.13)
        else:
            s.line('reed',call[j],.226,shift,pan=-.04)
            if big:
                s.line('violin',call[j],.177,shift+12,pan=.14)
            if i>=54:
                s.line('trumpet',[(0,ch[2],5),(6,ch[1],3.6),(11,ch[3],4)],.16,pan=-.3)
        if climax:
            s.line('gtr',[(0,root+12,3),(6,root+12,1.7),(8,root+12,4.6)],.122)
            s.line('harp',[(t,ch[n]+12,2.7) for t,n in zip([1,5,9,13],[0,2,1,3])],.094,pan=.45)
        if i==53:
            # Let the room ring alone for a dotted eighth before the last hit.
            start = round((16*i+12.8)*s.step*SR)
            end = round((16*i+13.2)*s.step*SR)
            for bus in [s.drums, s.low, s.instruments, s.wet, s.echo]:
                bus[start:end] *= np.linspace(1,0,end-start)[:,None]
                bus[end:end+2*SR] = 0
        i += 1
    return s


tracks = {6: night_mail, 7: steam_house, 8: backstage}
