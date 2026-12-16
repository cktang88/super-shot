"""One compact sound bank for the real-time boss arrangements.

Each three-second slot begins on an exact second. The short lead-in and
final silence protect transients and decays at compressed frame boundaries.
"""
from pathlib import Path
import subprocess
import tempfile
import sys
import numpy as np
from scipy.io.wavfile import write
from studio import Studio, SR, high


def session():
    # One bar at 80 BPM is one three-second slot. All pitched samples
    # use C as their reference. Keep room tails inside the slot.
    s = Studio(2, 80, 6)
    s.note('cello', .04, 48, 10, .24, -.34)
    s.note('violin', .13, 67, 10, .14, .53)
    s.note('str', 0, 60, 10, .095)
    s.index = 1
    s.note('spicc', .04, 60, 1.73, .39, .25)
    s.note('spicc', .08, 48, 1.73, .43, -.37)
    s.note('piano', .08, 72, 1.5, .14, .12)
    s.index = 2
    s.note('piano', .04, 60, 6, .35, .12)
    s.note('harp', .07, 72, 5, .225, -.34)
    s.note('keys', .12, 60, 5, .16, .3)
    s.index = 3
    s.note('gtr', .04, 36, 3.68, .29)
    s.note('mute', .1, 36, 2.1, .33)
    s.note('cello', .025, 48, 3.41, .17, .23)
    s.index = 4
    s.hit('s', [0], .71)
    s.hit('c', [.048], .19, .16)
    s.index = 5
    s.note('trombone', .02, 48, 2.39, .31, -.32)
    s.note('stab', .08, 60, 1.69, .23, .25)
    s.note('brass', .07, 48, 2.73, .31, .29)
    mix = high(s.mix(), 94)
    for slot in mix.reshape(6, 3*SR, 2):
        slot[-SR//2:] *= np.linspace(1, 0, SR//2)[:,None]
        slot *= .83/np.max(abs(slot))
    return mix


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / 'band.wav'
        write(path, SR, (session()*32767).astype('int16'))
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(path),
                        '-b:a', '160k', sys.argv[1]], check=True)
