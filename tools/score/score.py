"""Last Shot • five original cues. All timing below is in sixteenth notes."""
import sys
from studio import Studio


def riff(song, kind, pattern, root, level, echo=0):
    for at, offset, length in pattern:
        song.note(kind, at, root+offset, length, level, echo=echo)


def chord(song, instrument, notes, level, at=0, length=15.9):
    for n in notes:
        song.note(instrument, at, n, length, level)


def hats(s, swing=0, extra=True):
    s.hit('h', [(i + (swing if i%2 else 0),
                 (1, .39, .78, .52)[i%4]) for i in range(16) if extra or not i%2], .122, -.26)
    s.hit('x', [(1, .46), 3, (6, .52), 7, 9, (11, .42), 13, 15], .058, .55)


def transition(s, i, entries):
    if i in entries:
        s.sweep(False)
    if i+1 in entries:
        s.sweep(True)


def blacktop():
    """F minor. A lurching 3+3+2 riff against a straight four-on-the-floor kick."""
    s = Studio(0, 128, 36)
    harmony = [
        (29, [53, 60, 68]), (29, [53, 63, 68]),
        (25, [53, 61, 68]), (27, [55, 63, 70]),
        (29, [53, 60, 68]), (32, [56, 63, 72]),
        (25, [53, 61, 68]), (24, [52, 60, 67])]
    lead = [
        [(0, 12, 2), (3, 12, 1.4), (6, 10, 1.7), (8, 7, 4.6), (14, 3, 1)],
        [(0, 5, 2), (3, 3, 2), (6, 0, 5.3), (12, 7, 1.4), (14, 10, 1.5)],
        [(0, 12, 2), (3, 12, 1.5), (6, 15, 1.7), (8, 12, 3.5), (14, 7, 1)],
        [(0, 10, 4.5), (6, 7, 2.6), (10, 5, 3), (14, 3, 1)],
        [(0, 12, 2), (3, 12, 1.5), (6, 10, 2), (8, 7, 1.4), (11, 7, 2), (14, 3, 1)],
        [(0, 5, 2), (3, 3, 2), (6, 0, 4), (11, 3, 1.8), (14, 10, 2)],
        [(0, 12, 2), (3, 12, 1.5), (6, 15, 3), (10, 19, 1.3), (12, 15, 3)],
        [(0, 14, 5.6), (6, 11, 4.4), (12, 7, 1), (14, 11, 1)]]
    for i in range(36):
        s.index = i
        root, notes = harmony[i%8]
        drop = 8<=i<16 or 24<=i<32
        transition(s, i, [0, 4, 8, 16, 20, 24, 32])
        if i not in range(16, 20):
            fill = i in (7, 15, 23, 31, 35)
            s.hit('k', [0, 4, 8] if fill else [0, 4, 8, 12], .85)
            s.hit('s', [4, 12], .48)
            s.hit('c', [4.08, 12.08], .36, .16)
            hats(s, .08, drop)
            s.hit('o', [2, 6, 10, 14], .18, -.15)
            if fill:
                s.hit('t', [10, 13, 14], .48)
                s.hit('s', [(11, .48), 13.5, 14.5, 15], .36)
            bass = [(0, 0, 2.5), (3, 12, 1), (5, 0, 2), (8, 0, 2.8),
                    (11, 0, 1.5), (14, 12 if not i%2 else 7, 1.6)]
            riff(s, 'acid', bass[:4] if fill else bass, root, .38)
            if i>=4:
                for at in [2, 6, 10, 14]:
                    s.note('pluck', at, notes[(at//4+i)%3], 1.3, .12, -.21, .23)
        else:
            s.hit('k', [0], .62)
            s.note('sub', 0, root, 13.5, .28)
            riff(s, 'bell', lead[i%8], 53, .18, .42)
        if i>=4:
            chord(s, 'str' if drop else 'pad', notes, .064)
        if drop:
            riff(s, 'lead', lead[i%8], 53, .198, .235)
            if i>=24:
                riff(s, 'brass', lead[i%8], 41, .124)
        else:
            for at in [0, 3, 6] if i%2==0 else [3, 6, 11, 14]:
                chord(s, 'brass', [notes[0]-12, notes[1]-12, notes[0]], .118, at, 1.7)
    return s


def wet_asphalt():
    """D minor. Swung breaks and electric keys with a brass reply."""
    s = Studio(1, 101, 32)
    harmony = [(26, [53, 57, 60, 64]), (26, [53, 57, 60, 65]),
               (34, [53, 57, 62, 65]), (33, [52, 55, 61, 64]),
               (26, [53, 57, 60, 64]), (29, [53, 57, 60, 67]),
               (31, [53, 58, 62, 65]), (33, [52, 58, 61, 67])]
    theme = [
        [(0, 7, 1.5), (2, 12, 3), (5.17, 10, 1), (7.17, 7, 2.3), (10, 5, 3)],
        [(2, 3, 2), (5.17, 5, 1), (7.17, 7, 4), (14, 10, 1)],
        [(0, 7, 1.3), (2, 12, 3), (5.17, 10, 1), (7.17, 7, 1.8), (10, 5, 3.6)],
        [(0, 3, 3), (3.17, 2, 3), (7.17, -1, 4), (13.17, 2, 1), (15.17, 5, .8)]]
    for i in range(32):
        s.index = i
        root, notes = harmony[i%8]
        hook = 8<=i<16 or i>=24
        transition(s, i, [0, 4, 8, 16, 20, 24])
        if 16<=i<20:
            s.hit('r', [4, 12], .26, -.24)
            chord(s, 'keys', notes, .11, 0, 11)
            s.note('sub', 0, root, 14, .28)
        else:
            kicks = [0, 3.13, 6, 10, 14] if i%2==0 else [0, 2, 7.16, 10, (11.17, .66)]
            s.hit('k', kicks, .83)
            s.hit('s', [4.08, 12.08, (9.13, .26), (15.2, .3)], .64)
            s.hit('c', [4.1, 12.14], .37, .11)
            if i%4==3:
                s.hit('s', [(10, .43), (11.17, .55), (13.17, .67), 14, (14.66, .74), 15.33], .51)
            hats(s, .16, hook)
            s.hit('o', [6, 13.17], .135, .18)
            s.hit('r', [2, (5.17, .7), 8, (11.17, .62), 14], .106, -.43)
            bass = [(0, 0, 3.5), (6, 12, 1.13), (7.17, 0, 2.1), (10, 0, 2.9),
                    (14, 7 if i%2==0 else -1, 1.65)]
            riff(s, 'pluckbass', bass, root, .385)
            stabs = [(0, 3.1), (6, 1), (10, 1.65), (13.17, 1.55)] if not i%2 else [(2, 2), (7.17, 4.4)]
            for at, length in stabs:
                chord(s, 'keys', notes, .115, at, length)
        if i>=4:
            chord(s, 'pad', [notes[1], notes[2]], .074)
        if hook:
            riff(s, 'horn', theme[i%4], 50, .20, .25)
            riff(s, 'bell', theme[i%4], 62, .079, .19)
            if i>=24:
                riff(s, 'brass', theme[i%4], 38, .105)
        elif i%2:
            riff(s, 'bell', theme[i%4], 62, .138, .4)
        else:
            riff(s, 'pluck', theme[i%4][:3], 50, .18, .45)
    return s


def deadline():
    """G minor, rolling breakbeat and half-time strings over a detuned bass."""
    s = Studio(2, 174, 48)
    harmony = [(31, [55, 58, 62]), (31, [55, 62, 65]), (27, [55, 58, 63]),
               (27, [55, 62, 63]), (34, [53, 58, 62]), (34, [53, 58, 65]),
               (29, [53, 57, 60]), (26, [54, 57, 62])]
    melody = [
        [(0, 12, 5.6), (6, 10, 3), (10, 7, 4), (14, 3, 2)],
        [(0, 5, 6), (8, 7, 7)],
        [(0, 8, 4), (6, 7, 3.5), (10, 3, 4.8)],
        [(0, 0, 5), (6, 5, 3), (10, 7, 4), (14, 10, 2)],
        [(0, 15, 5), (6, 14, 3), (10, 12, 5.7)],
        [(0, 10, 5.5), (6, 7, 7)],
        [(0, 5, 6), (6, 10, 6), (12, 5, 3)],
        [(0, 6, 6), (6, 7, 3.4), (10, 9, 4.8)]]
    for i in range(48):
        s.index = i
        root, chord_notes = harmony[i%8]
        drop = 8<=i<24 or 32<=i<48
        transition(s, i, [0, 8, 16, 24, 32, 40])
        if drop or i<4:
            s.hit('k', [0, 10, (15, .52)] if i%2 else [0, 10], .9)
            s.hit('s', [4, 12, (7, .28), (9, .18), (14, .17)], .73)
            s.hit('c', [4, 12], .29, .15)
            hats(s, 0, drop)
            s.hit('o', [2, 6, 8, 14], .16, -.24)
            if i%4==3:
                s.hit('k', [6, 8, 13], .66)
                s.hit('s', [(5, .4), 7, (11, .48), (13, .53), 14, 15], .48)
            if i%2:
                bass = [(0, 0, 3), (6, 0, 3.7), (10, 12, 1.7), (12, 0, 3.6)]
            else:
                bass = [(0, 0, 7.8), (8, 7, 1.6), (10, 0, 5.3)]
            riff(s, 'reese', bass, root, .41)
        else:
            s.hit('k', [0, 10], .71)
            s.hit('s', [8], .48)
            if i%8==7:
                s.hit('s', [(m, .39+.55*(m-8)/8) for m in range(8, 16)], .46)
            s.note('sub', 0, root, 14, .32)
        chord(s, 'str' if drop else 'pad', chord_notes, .072)
        for j, n in enumerate([0, 1, 2, 0, 2, 1, 0, 1]):
            s.note('pluck', j*2, chord_notes[n]+12, 1.3, .098, (-1)**j*.25, .215)
        if i<16 or 24<=i<32 or i>=40:
            riff(s, 'lead' if drop else 'bell', melody[i%8], 55, .184, .26)
            if i>=40:
                riff(s, 'horn', melody[i%8], 43, .119)
        else:
            for j in (0, 3, 6, 10, 12):
                s.note('horn', j, root+12, 2.45, .196)
    return s


def underpass():
    """Drop C, kick and palm mutes move together. Half-time middle eight."""
    s = Studio(3, 143, 40)
    # The top voice is a four-note call in C phrygian.
    turns = [(24, [51, 55, 60]), (24, [51, 55, 60]), (25, [53, 56, 61]),
             (27, [55, 58, 63]), (24, [51, 55, 60]), (24, [51, 55, 60]),
             (32, [51, 56, 60]), (25, [53, 56, 61])]
    hook = [
        [(0, 7, 4), (6, 8, 3), (10, 7, 3), (14, 3, 1.8)],
        [(0, 0, 7), (8, 3, 3.8), (12, 7, 3)],
        [(0, 8, 4), (6, 12, 3), (10, 13, 5.6)],
        [(0, 10, 4), (6, 7, 4), (12, 3, 3)]]
    for i in range(40):
        s.index = i
        root, harmony = turns[i%8]
        transition(s, i, [0, 8, 16, 24, 32])
        rest = 16<=i<20
        chorus = 8<=i<16 or i>=32
        if rest:
            s.hit('k', [0, 10], .78)
            s.hit('c', [8], .44)
            s.note('sub', 0, root, 15, .33)
            riff(s, 'bell', hook[i%4], 60, .14, .41)
        else:
            beats = [[0, 1, 3, 6, 8, 9, 11, 14], [0, 3, 6, 7, 10, 13, 14],
                     [0, 2, 3, 6, 8, 11, 14], [0, 3, 5, 6, 8, 10, 12, 14]][i%4]
            if chorus:
                beats = [0, 3, 6, 8, 10, 14]
            s.hit('k', [(at, .74 if at%2 else 1) for at in beats], .87)
            s.hit('s', [8] if 20<=i<24 else [4, 12], .76)
            s.hit('c', [4.08, 12.08], .27)
            s.hit('o', [0, 2, 4, 6, 8, 10, 12, 14], .156, .28)
            s.hit('h', [1, 5, 7, 9, 11, 13, 15], .084, -.3)
            if i%4==3:
                s.hit('t', [10, 11, 14, 15], .43, -.3)
                s.hit('s', [9, 12, 13, 13.5], .4)
            for at, end in zip(beats, beats[1:]+[16]):
                note = root
                if at>=13 and not chorus:
                    note = [27, 25, 28, 25][i%4]
                sustained = chorus or at in [3, 11]
                length = end-at-.1
                s.note('gtr' if sustained else 'mute', at, note+12, length, .187 if sustained else .24)
                s.note('pluckbass', at, note, length, .38)
            if chorus:
                riff(s, 'horn', hook[i%4], 48, .187, .23)
                riff(s, 'bell', hook[i%4], 60, .105, .32)
            elif i%2:
                riff(s, 'echo', [(0, 12, 4.8), (6, 13, 2.2), (10, 12, 3)], 48, .122, .38)
        if i>=4:
            chord(s, 'pad', harmony, .073)
    return s


def first_light():
    """E minor. Octave bass pulse under a delayed, harmonized rising melody."""
    s = Studio(4, 118, 32)
    chords = [(28, [55, 59, 62]), (24, [52, 55, 59]), (31, [55, 59, 62]),
              (26, [54, 57, 62]), (28, [55, 59, 62]), (24, [52, 55, 59]),
              (33, [52, 57, 60]), (26, [54, 57, 62])]
    melody = [
        [(0, 0, 2.6), (3, 7, 2.7), (6, 10, 4.9), (12, 7, 2), (14, 3, 2)],
        [(0, 8, 5.3), (6, 7, 2.7), (9, 3, 4.4), (14, 0, 1.7)],
        [(0, 3, 2.5), (3, 7, 2.4), (6, 10, 4.7), (12, 12, 3.6)],
        [(0, 10, 4), (6, 5, 4.6), (12, 2, 3)],
        [(0, 0, 2.6), (3, 7, 2.7), (6, 10, 4.9), (12, 7, 2), (14, 3, 2)],
        [(0, 8, 5.3), (6, 7, 2.7), (9, 3, 4.4), (14, 7, 1.7)],
        [(0, 8, 2.5), (3, 12, 2.4), (6, 15, 5.2), (12, 12, 3.5)],
        [(0, 14, 5.6), (6, 10, 4.6), (12, 7, 3.4)]]
    for i in range(32):
        s.index = i
        root, harmony = chords[i%8]
        hook = 8<=i<16 or i>=24
        transition(s, i, [0, 4, 8, 16, 20, 24])
        if 16<=i<20:
            s.hit('k', [0, 8], .54)
            s.hit('r', [4, 12], .18)
            s.note('sub', 0, root, 15, .26)
        else:
            s.hit('k', [0, 4, 8, 12] if hook else [0, 6, 8, 10], .85)
            s.hit('s', [4, 12], .54)
            s.hit('c', [4.06, 12.06], .47, .07)
            hats(s, .03, hook)
            s.hit('o', [2, 6, 10, 14], .13, .22)
            if i%4==3:
                s.hit('s', [(11, .63), 13, 14, 14.5, 15], .36)
                s.hit('t', [10, 12, 14], .42)
            for j, offset in enumerate([0, 12, 0, 7, 0, 12, 0, 12]):
                s.note('pluckbass', 2*j, root+offset, 1.82, .35 if not j%2 else .24)
        chord(s, 'pad', harmony, .113)
        for j, n in enumerate([0, 2, 1, 0, 2, 1, 2, 1]):
            s.note('pluck', 2*j, harmony[n]+12, 1.56, .074 if hook else .116, (-1)**j*.32, .33)
        if hook:
            riff(s, 'lead', melody[i%8], 52, .208, .26)
            if i>=24:
                riff(s, 'echo', melody[i%8], 64, .084, .24)
        else:
            riff(s, 'keys', melody[i%8], 52, .195, .34)
    return s


if __name__ == '__main__':
    cues = [blacktop, wet_asphalt, deadline, underpass, first_light]
    for number in sys.argv[2:] or range(1, 6):
        cues[int(number)-1]().save(sys.argv[1])
