"""Render complete performances with a single static mastering trim per location."""
from pathlib import Path
import subprocess
import sys
from scipy.io.wavfile import write
from studio import SR

titles = ['A Thousand Windows', 'Fare Jump', 'Shear', 'The Inside Man',
          'Velvet Rope', 'Signal Bloom', 'Outrun the Dawn', 'Vapour Trail',
          'The Last Bow', 'Ink Test']


def render(folder, index, compose):
    folder.mkdir(exist_ok=True, parents=True)
    song = compose()
    master = folder / f'{index}.wav'
    audio = song.mix()
    write(master, SR, (audio*32767).astype('int16'))
    src = ['ffmpeg', '-nostdin', '-y', '-hide_banner', '-i', str(master)]
    info = subprocess.run(src+['-af', 'ebur128', '-f', 'null', '-'],
                          check=True, capture_output=True)
    lufs = float(info.stderr.split(b'Integrated loudness:')[-1].split()[1])
    gain = min(0, -14-lufs)
    print(f'{index} {titles[index]}  {song.size/SR:.2f}s  {lufs:.1f} LUFS  trim {gain:+.1f}dB', flush=True)
    subprocess.run(src+['-loglevel', 'error', '-af', f'volume={gain}dB',
                        '-metadata', 'title='+titles[index], '-metadata', 'album=Last Shot',
                        '-metadata', f'track={index+1}', '-b:a', '160k',
                        str(folder / f'{index}.mp3')], check=True)


if __name__ == '__main__':
    import skyline, noir, rooms, rehearsal
    tracks = {**skyline.tracks, **noir.tracks, **rooms.tracks, 9: rehearsal.ink_test}
    for index in map(int, sys.argv[2:] or range(len(titles))):
        render(Path(sys.argv[1]), index, tracks[index])
