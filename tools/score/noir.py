"""The Inside Man, Velvet Rope and Signal Bloom. Timing in sixteenths."""
from functools import lru_cache
import numpy as np
from studio import (Studio, band, clock, noise, pitch, sin, exp, tau,
                    swell, unit, saw, tanh)


@lru_cache(256)
def vowel(midi, seconds, reed):
    """Pitch scoop into the attack, slow vibrato and an evolving open vowel."""
    t = clock(seconds + .17)
    f = 440*2**((midi-69)/12)
    bend = (.09 if reed else .18)*exp(-36*t)
    vibrato = .009*sin(34*t)*np.minimum(1, 2.5*t)
    p = tau*f*t + tau*f*t[-1]*np.cumsum(vibrato-bend)/(len(t)-1)
    air = noise(t, midi)
    if reed:
        x = tanh(1.6*sin(p)+.57*sin(2*p+.3)+.17*sin(3*p))
        x = x + .19*saw(p) + .07*air
        w = x*.4 + band(x, 670, 1140) + .66*band(x, 1250, 2900)
        w *= .82 + .18*exp(-9*t)
    else:
        x = sin(p) + .28*sin(2*p) + .25*saw(p) + .035*air
        oo = band(x, 370, 635) + .9*band(x, 800, 1130)
        aa = band(x, 620, 915) + 1.22*band(x, 1030, 1480)
        u = .76*exp(-3*t)
        w = x*.35 + u*aa + (1-u)*oo + .57*band(x, 2550, 3370)
    return unit(w*swell(t, .021 if reed else .038)*exp(-27*np.maximum(0, t-seconds)))


def play(s, timbre, line, amp, shift=0, pan=0, delay=.1):
    for at, note, length in line:
        vol = amp*(1 if length >= 1.5 else .79)*s.rng.uniform(.95, 1.04)
        onset = at + s.rng.uniform(-.024, .034)
        if timbre in ('reed', 'voice'):
            w = vowel(note+shift, round(length*s.step, 3), timbre=='reed')
            s.put(s.instruments, onset, w, vol, pan, .27, delay)
        else:
            s.note(timbre, onset, note+shift, length, vol, pan, delay)


def chord(s, instrument, harmony, volume, at=0, length=15.6, pan=0):
    for i, n in enumerate(harmony):
        s.note(instrument, at+.038*i, n, length, volume, pan+.14*i-.18)


@lru_cache(2)
def skin(small):
    t = clock(.3)
    p = pitch(t, 364 if small else 234, 133, .012)
    w = sin(p) + .57*sin(p*1.56) + .31*sin(p*2.09)
    return unit((w+band(noise(t, 94), 960, 5530)*exp(-58*t))*exp(-19*t)*swell(t,.0008))


def inside_man():
    """C Dorian. Half-bar brass calls, bass vamps, then a reed solo in Eb."""
    s = Studio(1, 122, 56)
    hook = [
        [(0,67,1.3),(1.17,70,.84),(3.17,72,3.7),(9.17,75,1.6),(12,74,2.5)],
        [(1.17,72,1.5),(4,69,4.2),(10,67,1.5),(13.17,63,1.4)],
        [(0,67,1.3),(1.17,70,.84),(3.17,72,3.7),(8,79,2.6),(12,77,2)],
        [(0,75,2.8),(3.17,74,2.3),(6,71,1.4),(9.17,67,4.4)],
        [(0,67,1.3),(1.17,70,.84),(3.17,72,3.7),(9.17,75,1.6),(12,74,2.5)],
        [(1.17,72,1.5),(4,69,2.2),(7.17,72,1.6),(10,77,2.3),(13.17,75,1.4)],
        [(0,70,2.7),(4,72,2),(7.17,75,1.7),(10,74,2.5),(14,70,1.7)],
        [(1.17,71,5),(8,68,1.5),(10,67,1.7),(13.17,62,2.4)]]
    solo = [
        [(0,74,5),(6,70,1),(7.17,72,1.5),(10,74,1.5),(12,75,3.2)],
        [(0,74,1.8),(3,72,1.8),(6,70,1.8),(9,67,4)],
        [(1,65,1),(2,68,2),(5,72,5),(12,70,2),(14,72,1)],
        [(0,74,3),(3,75,2),(6,74,1),(8,70,1),(9,68,1),(10,65,3)],
        [(0,67,4.7),(6,70,1),(7,74,2),(10,75,1.4),(12,79,3.9)],
        [(0,77,3),(3,75,1),(4,74,1),(5,72,1),(6,67,4),(12,63,3)],
        [(1,65,1),(2,68,1),(3,72,1),(4,75,3),(8,80,1.5),(10,79,2),(12,77,3)],
        [(0,74,1),(1,71,1),(2,67,1),(4,62,2),(7,65,1),(9,68,1),(10,71,2)]]
    # The final chorus trades a two-bar brass call for a high unaccompanied
    # answer and breaks off the rhythm section for a downwards run.
    tag = [
        hook[0], [(0,72,2.7),(3.17,69,2.3),(6,67,1.8)],
        [(1.17,75,1.6),(4,79,5.5),(10,82,2.5),(13.17,79,2.7)],
        [(0,77,3),(3.17,74,3.6),(7.17,71,4.6)],
        [(0,72,1.2),(1.17,75,1.3),(3.17,79,4.1),(9.17,75,1.6),(12,74,2.5)],
        [(0,72,2.7),(3.17,69,2.3),(6,67,2.5),(10,72,2.5),(13.17,77,2.6)],
        [(0,75,2.9),(3.17,74,1.5),(5.17,72,1.6),(7.17,67,2.6),
         (10,63,1.3),(12,60,1.6),(14,59,1.95)]]
    vamp = [(36,[51,58,62]),(29,[51,57,60]),(36,[51,58,62]),(31,[53,59,62]),
            (36,[51,58,62]),(29,[51,57,60]),(32,[51,55,60]),(31,[53,59,63])]
    change = [(27,[55,58,62]),(36,[51,55,58]),(29,[53,56,60]),(34,[50,56,60])]*2
    change[-1] = vamp[-1]
    for i in range(56):
        s.index = i
        j = i%8
        if i in (8,16,24,40,48):
            s.sweep(False)
        if i==55:
            chord(s,'brass',[48,55,63,74],.14,0,5)
            s.hit('k',[0],.9)
            break
        quiet = 32<=i<36
        root, harmony = (change if 16<=i<24 else vamp)[j]
        if i in (50,51,54):
            play(s,'trumpet',tag[j],.212,delay=.31)
            s.hit('r',[4,12],.237)
            for a in [2,5,7,8,11,14]:
                s.put(s.drums,a+.16*(a%2),skin(a%3!=0),.125,.46,.08)
            if i==54:
                s.hit('t',[0,3.17,7.17],.31)
                s.hit('s',[(12,.4),13.17,15.17],.372)
            continue
        if i<4 or quiet:
            s.hit('r',[4,12],.26)
            s.note('pluckbass',0,root,8,.27)
            chord(s,'keys',harmony,.13,1,7)
        else:
            fill = i in (7,15,23,31,39,47,49,53)
            s.hit('k',([0,3.16,6,10,14],[0,2,7.15,10,11.16],[0,3.14,6,9.16,14],
                       [0,6,10])[i%4],.8)
            s.hit('s',[4.06,12.05,(7.16,.19),(11.2,.23)],.57)
            s.hit('c',[12.13],.34,.2)
            s.hit('h',[(n+.15*(n%2),[.77,.38,1,.34][n%4]) for n in range(16)],.135,-.35)
            s.hit('o',[6,14] if j%2 else [2,10],.15,.17)
            if fill:
                s.hit('s',[(13.2,.5),14,15.18],.42)
                s.hit('t',[10,14.6],.3,.4)
            walk = [(0,0,2.3),(3.15,12,1.1),(6,7,1.8),(8,0,1.4),
                    (10,10,1.9),(13.16,7,1),(14.16,6,1)]
            if j%2:
                walk = [(0,0,3),(4,7,1),(6,12,2.7),(10,0,1.2),(12,7,1.5),(15,-1,.8)]
            play(s,'pluckbass',walk,.43,root,0,0)
            chord(s,'keys',harmony,.115,2,2.5,-.35)
            # Bright tutti stabs answer only the ends of brass phrases.
            if i in (5,9,13,37,41,45):
                chord(s,'stab',harmony,.119,11.18,1.1,.27)
            if i in (7,15,31,39,47):
                chord(s,'stab',harmony,.106,7.18,.93,.27)
                chord(s,'stab',harmony,.091,10,1.3,.27)
        for a in ([2,5,7,8,11,14] if i%2 else [1,3,6,9,11,13]):
            s.put(s.drums,a+.16*(a%2),skin(a%3!=0),.09 if a%2 else .16,.46,.08)
        if i>=48:
            play(s,'trumpet',tag[j],.225,delay=.147)
            play(s,'trombone',tag[j],.154,-12,-.2)
            if i==49:
                play(s,'piano',[(9,57,1.25),(11,60,1.25),(13,63,1.25),(15,67,1)],.198)
        elif 16<=i<24:
            play(s,'reed',solo[j],.256,delay=.18)
            chord(s,'str',harmony,.062)
        elif 4<=i<8 or 36<=i<40:
            for n in ([0,3.17,6] if i%2==0 else [6,9.18,12]):
                chord(s,'brass',harmony,.18,n,1.32)
            play(s,'reed',hook[j][-2:] if i%2==0 else hook[j][:2],.21,-12)
        else:
            lead = 'keys' if quiet else ('trumpet' if i<16 or i>=40 else 'reed')
            gain = (.205 if i<4 else .229) if lead=='trumpet' else .265
            play(s,lead,hook[j],gain,-12 if quiet else 0,delay=.19)
            if i<4:
                play(s,'pizz',hook[j],.104,-12,-.15)
                s.hit('x',[2,6,10,14],.064,-.33)
            if 8<=i<16 or 24<=i<32 or i>=40:
                play(s,'trombone',hook[j],.142,-12,-.2)
            if 24<=i<32:
                play(s,'pluck',[(2*k,harmony[(k+j)%3],1.1) for k in range(8)],
                     .104,12,.46,.28)
            if i>=40:
                chord(s,'str',harmony,.064)
                play(s,'horn',[(0,harmony[1],5),(6,harmony[0],3.5),(11,harmony[2],4.8)],.125)
    return s


def velvet_rope():
    """A minor with an F major interlude. A waltzing treble figure over 4/4."""
    s = Studio(3, 108, 52)
    # Three descending sighs. The answer turns the second sigh upwards.
    theme = [
        [(0,76,4.7),(5,77,1),(6,76,3.5),(10,72,1.8),(12,71,3.9)],
        [(0,69,6),(6,64,2.6),(9,69,2.5),(12,72,3)],
        [(0,76,4.7),(5,77,1),(6,76,3.5),(10,79,1.8),(12,77,3.9)],
        [(0,76,4),(4,74,3),(7,71,2.5),(10,68,5.9)],
        [(0,76,4.7),(5,77,1),(6,76,3.5),(10,72,1.8),(12,71,3.9)],
        [(0,69,6),(6,72,2.6),(9,76,2.5),(12,79,3)],
        [(0,81,5.7),(6,79,2.9),(9,77,5),(14,76,1.85)],
        [(0,76,3.5),(4,74,2.9),(7,71,2.5),(10,68,3.5),(14,71,1.9)]]
    bridge = [
        [(0,69,5.8),(6,72,4),(10,76,5.5)],[(0,74,4),(4,72,2),(6,67,8)],
        [(0,67,5.8),(6,71,4),(10,74,5.5)],[(0,72,4),(4,71,2),(6,64,8)],
        [(0,65,5.8),(6,69,4),(10,72,5.5)],[(0,74,3),(3,72,2.5),(6,69,6),(12,65,4)],
        [(0,68,3),(3,71,3),(6,74,3),(9,77,3),(12,80,3)],
        [(0,83,4),(4,81,1.8),(6,80,3.8),(10,77,3),(13,76,2.8)]]
    home = [(33,[57,60,64]),(29,[53,57,60]),(36,[55,60,64]),(28,[56,59,64]),
            (33,[57,60,64]),(36,[55,60,64]),(26,[53,57,62]),(28,[56,59,64])]
    far = [(29,[53,57,60]),(31,[55,59,62]),(28,[55,59,62]),(33,[52,57,60]),
           (29,[53,57,60]),(26,[53,57,62]),(28,[56,59,62]),(28,[56,59,64])]
    for i in range(52):
        s.index = i
        if i==35:
            # Let the bow attacks climb out of the kick. Only the room tail
            # crosses the final quarter rest before the strings return.
            s.hit('k',[0,4,8],.72)
            for k,n in enumerate((68,71,74,77,80,83)):
                s.note('violin',2*k,n,1.95,.12+.035*k,.18)
                s.note('cello',2*k,n-12,1.95,.108+.016*k,-.32)
            continue
        if i in (8,24,44):
            s.sweep(False)
        if i in (7,23):
            s.sweep(True)
        if i>=48:
            if i<51:
                play(s,'piano',theme[i-48][:3],.199)
                chord(s,'pizz',home[i-48][1],.135)
                s.hit('r',[6,12],.15)
            else:
                chord(s,'piano',[45,52,60,64,69],.165,0,6)
                s.note('cello',0,45,6,.173)
            continue
        j = (i if i<36 else i-36)%8
        foreign = 16<=i<24
        root, notes = far[j] if foreign else home[j]
        melody = bridge[j] if foreign else theme[j]
        bare = i<4 or 28<=i<32
        full = 8<=i<16 or 24<=i<28 or i>=36
        # The repeating 3+3+2 figure shifts voice and direction, throwing
        # the downbeat to a different pitch on alternating bars.
        sweep = [0,1,2,0,1,2,1,0] if i%2==0 else [0,2,1,0,1,2,1,2]
        for k,index in enumerate(sweep):
            n = notes[index]
            level = .148 if k in (0,3,6) else .098
            if not 28<=i<32:
                s.note('spicc' if full else 'pizz',2*k,n,1.7,level,-.42)
            if full or bare:
                s.note('harp',2*k+.04,n+(12 if i>=28 else 0),3,level*.79,.33,.22)
        if bare:
            s.note('cello',0,root+12,13,.13,-.27)
            play(s,'piano',melody,.248,delay=.24)
            if i>=28:
                play(s,'flute',melody[:2],.132,pan=-.21,delay=.31)
            continue
        if i in (7,15,23,43):
            s.hit('t',[8,9,10,12,15],.38,.2)
            s.hit('s',[(10,.5),(11,.67),12,14.5,15.44],.33)
        if foreign:
            s.hit('k',[0,6,10],.74)
            s.hit('c',[8],.5)
            s.hit('r',[2,5.09,11.09,14],.17,.4)
        elif 32<=i<36:
            s.hit('k',[0,4,8,12][:i-31],.73)
            s.hit('h',list(range(0,16,2)),.09)
        else:
            s.hit('k',[[0,3.062,6,10,14],[0,2,6,9.062,14],
                       [0,3.062,7.062,10,11.062],[0,6,10]][i%4],.83)
            s.hit('s',[4.035,12.035,(7,.18),(14.04,.22)],.55)
            s.hit('c',[4.096,12.096],.32,-.17)
            s.hit('x',[(n+.06*(n%2),[.8,.46,1,.33][n%4]) for n in range(16)],.123,.37)
            s.hit('o',[2,10,14] if i%2 else [6,14],.148,-.31)
        for t,length in [(0,5.1),(6,3.2),(10,1.5),(12,3.6)]:
            n = root + (7 if t==10 and i%2 else 0)
            s.note('sub',t,n,length,.31)
            s.note('cello',t,n+12,length,.165,-.33)
        if full:
            play(s,'violin',[(t,n,d+.19) for t,n,d in melody],.239,pan=-.08)
            play(s,'piano',melody,.179,-12,.17)
            if i>=36:
                # Inner line answers the held notes, later climbing into thirds.
                contour = [0,2,1,0] if i%2 else [2,0,1,2]
                answer = [(at,notes[k],length) for at,k,length in
                          zip([0,4,8,11],contour,[3.7,3.7,2.5,4.6])]
                play(s,'horn',answer,.135)
                if i>=44:
                    reply = [
                        [(1,81,1.8),(3,84,1.8),(6,83,1.8),(8,81,3.4)],
                        [(1,79,1.8),(3,76,1.8),(5,72,2.6),(12,76,3)],
                        [(1,77,1.8),(3,81,1.8),(5,86,2.8),(10,84,1.8),(12,81,2.8)],
                        [(1,83,1.8),(3,80,1.8),(5,76,1.8),(7,74,3.9)]]
                    play(s,'piano',reply[j],.193,pan=.32,delay=.177)
                elif i>=40:
                    play(s,'flute',answer,.178,12,.3,.21)
        elif foreign:
            play(s,'flute',melody,.196,pan=-.18)
            chord(s,'violin',notes,.071)
            play(s,'piano',melody,.174,pan=.32)
        else:
            play(s,'cello',melody,.19,-12,.26,.15)
            chord(s,'piano',notes,.134,0,6)
            chord(s,'piano',notes,.104,9,2.6)
    return s


def breakbeat(s, phrase, rush):
    """Cut an original four-bar break into different takes for each drop."""
    slices = [
        ([0,7.05,10], [4,12], [2.9,6,9,13.05]),
        ([0,3.07,10,11], [4,12], [6.1,7.05,14,15]),
        ([0,2,7.05,10], [4,13], [6,9,11,15]),
        ([1,6,9.04], [4,8,11.04], [3,7,10,14]),
        ([0,8,10], [4,6,12], [2,7.05,9,14,15]),
        ([0,2,6.9,9.93], [4,12,14], [6,9,11,15]),
        ([0,5,10], [2,4,9,12], [3,6,7.05,11]),
        ([0,2,6,10], [4,7,9,12,14.5], [5,8,11,13.5,15.5])]
    j = s.index%8
    order = [[0,1,0,2,0,1,2,3],[0,2,1,3,4,2,5,7],[4,5,0,1,6,5,2,7]][phrase]
    kicks, snares, ghosts = slices[order[j]]
    s.hit('k',kicks,.827)
    s.hit('s',[(t,1 if t in (4,12,13) else .76) for t in snares],.517)
    s.hit('s',[(t,s.rng.uniform(.135,.31)) for t in ghosts],.53,.18)
    s.hit('c',[t-.026 for t in snares if t in (4,12,13)],.26,-.23)
    s.hit('h',[(n+.04*(n%2),[1,.39,.73,.33][n%4]) for n in range(16)],.138,-.23)
    s.hit('o',[6,14] if j%2==0 else [2,10],.143,.27)
    if rush:
        s.hit('x',[1.1,3.1,5.1,7.1,9.1,11.1,13.1,15.1],.112,.47)
        if j in (3,7):
            s.hit('t',[10,13,14],.234,.36)
            s.hit('crash',[14],.174,-.33)


def signal_bloom():
    """F# minor to A major. Chime, then wordless call and response."""
    s = Studio(2, 170, 80)
    changes = [
        (30,[57,61,64,68]),(30,[57,61,64,68]),(26,[54,57,61,64]),(26,[54,57,61,64]),
        (33,[56,59,61,64]),(33,[56,59,61,64]),(28,[56,59,62,66]),(28,[56,59,62,66])]
    lift = [(26,[54,57,61,64]),(28,[56,59,62,66]),(33,[56,59,61,64]),(30,[57,61,64,68]),
            (35,[54,57,61,62]),(26,[54,57,61,64]),(25,[56,59,61,66]),(25,[56,59,61,65])]
    call = [
        [(0,73,4.9),(5,71,1.9),(7,69,4.4),(12,66,3.9)],
        [(0,68,2.9),(3,69,6.7),(12,64,2.5)],
        [(0,73,4.9),(5,71,1.9),(7,69,4.4),(12,66,3.9)],
        [(0,64,3.4),(4,66,3.9),(8,69,4.8),(14,71,1.8)],
        [(0,73,4.9),(5,71,1.9),(7,69,4.4),(12,76,3.9)],
        [(0,73,3.4),(4,71,3.5),(8,69,4.8)],
        [(0,68,2.9),(3,71,5.8),(10,69,1.9),(12,68,3.5)],
        [(0,64,7),(9,66,2.7),(12,71,3.4)]]
    answer = [
        [(0,66,2.8),(3,69,3.7),(7,73,4.5),(12,76,3.9)],
        [(0,78,7),(8,76,3.7),(12,71,3.8)],
        [(0,73,6.7),(7,71,2.8),(10,69,5.7)],
        [(0,68,3.9),(4,69,6.7),(11,64,3.4)],
        [(0,66,2.8),(3,69,3.7),(7,73,4.5),(12,74,3.9)],
        [(0,73,3.8),(4,69,3.8),(8,66,5.7)],
        [(0,68,2.8),(3,71,3.7),(7,73,4.5),(12,78,3.9)],
        [(0,77,7),(8,73,2.8),(11,71,3.4)]]
    for i in range(80):
        s.index = i
        if i in (8,16,32,56,64,72):
            s.sweep(False)
        if i in (7,15,31,55,63):
            s.sweep(True)
        j = i%8
        alternate = 24<=i<32 or 48<=i<56 or 64<=i<72
        root, notes = (lift if alternate else changes)[j]
        part = answer[j] if alternate else call[j]
        thin = i<4 or 40<=i<48 or i>=76
        full = 8<=i<24 or 32<=i<40 or 56<=i<76
        if i==79:
            chord(s,'keys',changes[0][1],.103,0,6)
            s.note('bell',0,78,4,.135,0,.31)
            break
        chord(s,'pad',notes,.06 if thin else .073)
        chord(s,'keys',notes,.11,0,6,.24)
        if i%2==0:
            chord(s,'keys',notes,.063,10,3,-.26)
        if thin:
            play(s,'bell',part,.229,delay=.34)
            if 40<=i<48:
                play(s,'voice',part,.175,-12,-.22,.28)
                s.hit('r',[4,12],.109,-.24)
            continue
        if full or 24<=i<32:
            breakbeat(s,2 if i>=56 else int(i>=24),i>=16)
        elif i!=55:
            s.hit('k',[0,7] if i%2 else [0,10],.74)
            s.hit('s',[8],.44)
            s.hit('x',list(range(0,16,2)),.118,.22)
        else:
            s.hit('s',[(t,.3+t*.045) for t in range(10)],.4)
        # The sub leaves a pocket for both kicks. High octave echoes only
        # appear after the first statement of the chorus.
        pattern = [
            [(0,0,6.8),(7,0,2.5),(10,0,4.9)],
            [(0,0,6),(6,12,1.6),(9,0,3.9),(13,7,2.5)],
            [(0,0,3.5),(4,0,5),(10,0,5.5)],
            [(0,0,6.5),(7,7,1.7),(10,0,2.9),(14,12,1.9)]][i%4]
        if full:
            play(s,'reese',pattern,.35,root,0,0)
        else:
            s.note('sub',0,root,14,.337)
        if i<8 or 32<=i<40:
            for at in [2,6,11,14]:
                chord(s,'pluck',notes,.085,at,1.3)
            play(s,'flute',part[-2:],.189,pan=.25,delay=.37)
        else:
            # Use the full vowels above the breakbeat. Back off once
            # piano and flute join the same line.
            if alternate:
                play(s,'voice',part,.295,delay=.27)
            else:
                play(s,'voice',part[:-1],.388,delay=.235)
                play(s,'voice',part[-1:],.417,delay=.28)
            if alternate:
                play(s,'piano',part,.172,-12,-.24,.16)
            if 16<=i<24 or i>=56:
                # The station chime becomes the descant, answering on the
                # short phrases. A new sustained inner voice enters late.
                play(s,'bell',[(a,notes[k],d) for a,k,d in
                               [(3,0,3.3),(7,2,2),(10,1,3.2),(14,3,1.9)]],.134,12,.3,.26)
                if i>=64:
                    s.note('violin',0,notes[2],8,.13,-.26)
                    s.note('violin',8,notes[3],8,.14,-.23)
                    play(s,'flute',part,.116,pan=-.19)
    return s


tracks = {3: inside_man, 4: velvet_rope, 5: signal_bloom}
