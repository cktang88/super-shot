"""Small offline sampler for CC0 VSCO 2 CE. Run this file to fetch the session."""
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path
from urllib.parse import quote
import hashlib
import json
import subprocess

import numpy as np
from scipy import signal
from scipy.io import wavfile
import warnings

ROOT = 'https://raw.githubusercontent.com/sgossner/VSCO-2-CE/440300901dfe9275fd84e0b7763af1f8443ae62e/'
CACHE = Path.home() / '.cache' / 'last-shot'
SESSION = json.loads(Path(__file__).with_name('samples.json').read_text())
BANK = {}
for key, (kind, midi, _, _) in SESSION.items():
    BANK.setdefault(kind, {})[midi] = key


def download(key):
    _, _, path, sha = SESSION[key]
    dest = CACHE / (key+'.wav')
    if not dest.exists():
        data = subprocess.check_output(['curl', '-fsSL', '--retry', '3', ROOT+quote(path)])
    else:
        data = dest.read_bytes()
    # Git identifies each recording by its blob hash, including the length prefix.
    header = f'blob {len(data)}\0'.encode()
    if hashlib.sha1(header+data).hexdigest() != sha:
        raise ValueError('Invalid sample: '+path)
    if not dest.exists():
        dest.write_bytes(data)


@lru_cache(64)
def take(key, rate):
    # Some recordings include instrument and loop metadata. Use the raw take.
    with warnings.catch_warnings():
        warnings.filterwarnings("ignore", r"Chunk \(non-data\)", wavfile.WavFileWarning)
        sr, frames = wavfile.read(CACHE / (key+'.wav'))
    x = frames.astype(np.float32)
    if x.ndim == 2:
        x = x.mean(axis=1)
    # Remove recording pre-roll but preserve breath, bow and pick attacks.
    start = np.argmax(abs(x) > .10*np.max(abs(x))) - int(.009*sr)
    x = x[max(0, start):][:7*sr]
    if sr != rate:
        x = signal.resample_poly(x, rate, sr)
    x = signal.sosfilt(signal.butter(2, 48, 'highpass', fs=rate, output='sos'), x)
    windows = x[:len(x)//1024*1024].reshape(-1, 1024)
    peak = np.max(np.sqrt(np.mean(windows**2, axis=1)))
    return (x / peak).astype(np.float32)


@lru_cache(768)
def play(kind, midi, duration, rate):
    bank = BANK[kind]
    root = min(bank, key=lambda k: abs(k-midi))
    recording = take(bank[root], rate)
    tuned = {'harp': .085, 'stab': .10, 'spicc': .055}.get(kind, 0)
    step = 2**((midi-root+tuned)/12)
    release = {'piano': .39, 'harp': .54, 'flute': .17, 'spicc': .09,
               'pizz': .25, 'stab': .10, 'marimba': .34}.get(kind, .23)
    frames = min(round((duration+release)*rate), int(len(recording)/step))
    pos = np.arange(frames)
    t = pos/rate
    sample = np.interp(pos*step, np.arange(len(recording)), recording)
    # Shorten the sustain, preserving the recorded articulation on short notes.
    env = np.minimum(1, t/.002) * np.minimum(1, (frames-1-pos)/(.013*rate))
    env *= np.exp(-4.4*np.maximum(0, t-duration)/release)
    weight = {'violin': .84, 'cello': .77, 'stab': .66, 'trumpet': .64,
              'trombone': .73, 'piano': .83, 'marimba': .69, 'flute': .68}.get(kind, .85)
    return (sample*env*weight).astype(np.float32)


if __name__ == '__main__':
    CACHE.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(download, SESSION))
    print(f'Checked {len(SESSION)} chamber samples in {CACHE}')
