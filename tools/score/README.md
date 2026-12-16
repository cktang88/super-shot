# Last Shot · City score

The ten original pieces run **18 minutes 22 seconds**. Each location keeps its own track across retries. Entering another location starts a 480 ms crossfade once its recording has decoded. Slow motion changes the tone of the mix while the beat stays on the audio clock.

## Listening guide

| Location | Track | BPM | Length | What to listen for |
|---|---|---:|---:|---|
| Rehearsal | [Ink Test](../../src/music/9.mp3) | 96 | 1:33 | A swung piano introduces the Rooftop melody. Flute takes it over before the closing piano phrases die away. |
| Rooftop | [A Thousand Windows](../../src/music/0.mp3) | 132 | 1:58 | Two short notes jump up and fall back. Listen for the strings taking over at 1:27, then the lead reaching higher. |
| Night Mail | [Outrun the Dawn](../../src/music/6.mp3) | 104 | 1:51 | A baritone guitar keeps time with the train. Trumpet answers in the gaps and finally steals the tune. |
| Headquarters | [The Inside Man](../../src/music/3.mp3) | 122 | 1:50 | A brass call, bongos and a reed solo. Listen for the band dropping out under the last high answer. |
| High Line | [Fare Jump](../../src/music/1.mp3) | 118 | 1:56 | Slap bass holds the groove through a flute break and a dialogue between winds and brass. |
| Steam House | [Vapour Trail](../../src/music/7.mp3) | 126 | 1:47 | A plucked theme over rolling drums. The backbeat drops out near 1:16 to expose an accelerating mallet solo. |
| The Works | [Shear](../../src/music/2.mp3) | 152 | 1:55 | Metallic strikes break up the guitar riff. The piano theme from the quiet middle returns high on strings at 1:35. |
| Northbank | [Velvet Rope](../../src/music/4.mp3) | 108 | 1:56 | The piano accents groups of three, three and two. Bowed strings rise into a beat of silence before the final refrain. |
| Canal Street | [Signal Bloom](../../src/music/5.mp3) | 170 | 1:53 | A station chime opens into a wordless synthesized vocal line, a four-bar jungle break and a halftime passage. |
| Backstage | [The Last Bow](../../src/music/8.mp3) | 148 | 1:44 | A tango gives way to a waltz. A marching roll brings the band back a whole step higher. |

### Nine miniboss arrangements

[BossScore](../../src/boss-score.js) performs these pieces live. Each entrance uses two bars in five seconds. Each fight develops a four-note signature at its own tempo. The kit drops away around 12–16 seconds, then a two-bar build leads into an eight-bar answer. The Drummer leaves the last beat open and the Duet swaps sides.

The six sounds in [the shared instrument bank](../../src/music/band.mp3) occupy three seconds each. The game changes their pitch, duration and dynamics on the audio clock. One instrument bank lets each boss keep its own timing without downloading nine extra songs.

## Musical references

- [Jakubowski et al. on melodic recall](https://doi.org/10.1037/aca0000090) found familiar overall contours with unusual changes in slope among frequently recalled songs. Ink Test and A Thousand Windows share a short, easy-to-sing descent after an unusually large upward leap.
- [Witek et al. on syncopation and groove](https://doi.org/10.1371/journal.pone.0094446) found the strongest urge to move at moderate syncopation in their drum-break study. The rhythm sections here pair a clear pulse with displaced accents and rests.
- [Yoko Kanno and the Seatbelts](https://en.wikipedia.org/wiki/Music_of_Cowboy_Bebop), [Ennio Morricone](https://en.wikipedia.org/wiki/The_Good,_the_Bad_and_the_Ugly_(theme)) and [Astor Piazzolla](https://en.wikipedia.org/wiki/Libertango) informed the contrast between rhythm section, soloist and ensemble. [Darren Korb’s Hades score](https://supergiantgames.bandcamp.com/album/hades-original-soundtrack) informed the blend of acoustic and electric colors. All melodies and grooves here were written for Last Shot.

Two independent AI listeners reviewed the first cuts and revisited the revised passages in mono. Their feedback led to a less exposed opening trumpet, more space for the guitar in Shear, a clearer vocal in Signal Bloom and new answers in the final refrains. Browser playback checks covered stereo decoding, continuity and switching. The mix was also checked for channel balance and loudness.

## Rebuild the score

The checked-in MP3s are ready for play. To edit the music, use Python 3, NumPy, SciPy, curl and FFmpeg with libmp3lame. From the repository root run

```sh
python3 -B tools/score/chamber.py
OPENBLAS_NUM_THREADS=1 python3 -B tools/score/album.py /tmp/last-shot-score
OPENBLAS_NUM_THREADS=1 python3 -B tools/score/ensemble.py /tmp/last-shot-score/band.mp3
```

The first command caches and verifies 136 CC0 recordings from [VS Chamber Orchestra 2 Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e) in `~/.cache/last-shot`. Sam Gossner and Simon Dalzell recorded the instruments. Elan Hickler of Soundemote cut the samples. The synths, guitar models, percussion layers, room impulse and effects use local synthesis.

Append map IDs to the album command to render a subset. For example, `0 9` renders Rooftop and Rehearsal. Each session writes a 44.1 kHz stereo WAV before loudness trim and a 160 kbps MP3 with a static gain adjustment targeting −14 LUFS before encoding. The mix keeps the level changes inside each piece. Copy the approved MP3s into `src/music/` before packaging.

The four session files are `skyline.py`, `noir.py`, `rooms.py` and `rehearsal.py`. Each uses sixteenth-note offsets and lengths within a bar. The original five audition compositions remain in `score.py` for reference.
