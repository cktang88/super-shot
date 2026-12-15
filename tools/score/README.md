# Last Shot recording sessions

All five cues are original compositions. The percussion, basses, guitars,
synths, keys, brass, strings and stereo room impulse are generated from
oscillators and seeded noise. No sample packs, soundfonts or licensed tracks
are required.

| ID | Cue | BPM | Bars | Arrangement |
|---|---|---:|---:|---|
| 1 | Blacktop | 128 | 36 | Industrial dance, syncopated bass and brass stabs |
| 2 | Wet Asphalt | 101 | 32 | Swung breakbeat, electric piano and a brass hook |
| 3 | Deadline | 174 | 48 | Drum and bass, detuned bass and string ostinato |
| 4 | Underpass | 143 | 40 | Palm-muted double-tracked guitars, half-time bridge |
| 5 | First Light | 118 | 32 | Synthwave, octave bass and harmonized lead |

## Render

The tools run offline and are independent of the game build. Install Python
3, NumPy, SciPy, and FFmpeg with libmp3lame. From the repository root run

```sh
OPENBLAS_NUM_THREADS=1 python3 -B tools/score/score.py /tmp/music
```

Append one or more IDs to render a subset. Each ID produces a 44.1 kHz
stereo `.master.wav`, a 128 kbps stereo `.mp3` trimmed to approximately
−13.5 LUFS, and a 16-second mono `.wav` audition taken from bar 9 of the
encoded track. The master is before the loudness trim. The auditions use
the same arrangement point to compare hooks without lead-in time.

In `score.py`, note starts and lengths are measured in sixteenths within the
current bar. Each riff is a sequence of (start, semitone offset, length).
The room, delay, bass ducking and final mix are in `studio.py`.
