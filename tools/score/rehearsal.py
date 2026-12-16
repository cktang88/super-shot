"""Ink Test — Rehearsal. The D minor Rooftop motif, heard through swung keys."""
from studio import Studio


def ink_test():
    s = Studio(4, 96, 37)
    # Start with Rooftop's A-A-F-E-D. Answer its big leap in smaller steps,
    # then invert the contour across the bridge to set up the octave return.
    a = [
        [(0,69,1.4),(2,69,.8),(3.24,77,3),(7.18,76,1.7),(10,74,5.4)],
        [(1.2,72,2),(4,69,4.2),(10,65,1.7),(13.2,67,1.4)],
        [(0,69,1.4),(2,69,.8),(3.2,77,4),(9.2,76,1.7),(12,74,2.6)],
        [(0,71,5.8),(8,67,1.5),(10,65,1.6),(13.2,64,2.6)],
        [(0,65,1.4),(2,69,1),(3.18,76,4),(8,74,2.6),(12,72,3.5)],
        [(2,69,2),(5.2,70,2.4),(8,74,3),(14,69,1.8)],
        [(0,67,3),(4,65,1.4),(6,67,1.4),(9.2,72,2.7),(13.2,70,2.3)],
        [(0,69,4.4),(6,67,2.8),(10,64,2),(13.2,61,1.8)]]
    b = [
        [(0,74,5),(6,70,1.7),(8,65,4),(14,67,1.6)],
        [(0,72,6),(7.2,69,1),(10,67,3.2)],
        [(0,70,2),(3.2,67,2.5),(6,62,2),(10,65,1.4),(12,67,3)],
        [(1.2,69,2),(4,64,4),(10,61,3.6)]]
    changes = [
        (38,[53,57,60,64]), (36,[52,57,60,64]),
        (34,[53,57,62,65]), (31,[53,59,62,65]),
        (29,[52,57,60,65]), (34,[53,57,62,65]),
        (31,[53,58,62,69]), (33,[52,58,61,67])]
    for i in range(37):
        s.index = i
        j = i%8
        root, chord = changes[j]
        bridge = 16<=i<24
        final = 24<=i<32
        if bridge:
            root, chord = [changes[2],changes[4], changes[6],changes[7]][i%4]
        if i == 36:
            s.note('piano', 0, 50, 13, .095, -.08, .22)
            s.note('harp', .08, 69, 9, .105, .19)
            break
        for k,n in enumerate(chord):
            s.note('keys', .075*k, n, 11 if bridge else 6, .091, -.35+k*.17, .07)
            if 4<=i<16 or final:
                s.note('keys', 9.2+k*.04, n, 2, .067, -.29+k*.2)
        s.note('sub', 0, root, 10 if bridge else 5.6, .214)
        if not bridge and i<32:
            for at,n,length in [(6,root+12,1.5),(9.18,root,3),(14,root+7,1.7)]:
                s.note('pluckbass', at, n, length, .178)
        if 2<=i<16 or 20<=i<32:
            fill = i in (7,15,23,31)
            s.hit('k', [0, (3.21,.44), 6, 10] if i%2==0 else [0,7.18,10,(14,.68)], .62)
            s.hit('r', [(2,.47), (6,.36), 12.04], .13, -.36)
            s.hit('s', [4.12, 12.14] if not fill else [4, 10, (11.2,.3), 12, (14,.61)], .405)
            s.hit('x', [(t+.21*(t%2), [.66,.24,1,.36][t%4]) for t in range(16)], .098, .45)
            if i>=8:
                s.hit('h', [2, 6, (7.22,.51), 10, 14], .11, -.48)
        if i==23:
            s.hit('t', [8,11,13], .28)
        if i==24:
            s.hit('crash', [0], .135)
        phrase = b[i%4] if bridge else a[j]
        if i==35:
            phrase = [(0,72,3), (4,69,2), (7.2,65,1.8), (10,62,5.8)]
        for k,(at,n,length) in enumerate(phrase):
            lead = 'piano' if i<8 or i>=28 or 20<=i<24 else 'flute' if not bridge else 'harp'
            gain = .193 if k%2 else .225
            if lead == 'piano' and (i < 8 or i >= 32):
                gain *= .79 if k != 1 else .61
                if i >= 34:
                    gain *= 1 - .34*(i-34+at/16)/2
            s.note(lead, at, n, length, gain, -.07, .19)
            if final:
                s.note('violin', at+.06, n, length, .116, .31)
        if 8<=i<16 or final:
            for at,slot in [(5.26,1),(7.2,2),(11.2,0),(14,2)]:
                s.note('harp', at, chord[slot]+(12 if final else 0), 1.9, .119, -.33, .22)
        if 12<=i<16 or final:
            s.note('cello', 0, root+12, 9, .098, -.25)
            s.note('cello', 10, chord[1]-12, 5.7, .11, -.22)
    return s
