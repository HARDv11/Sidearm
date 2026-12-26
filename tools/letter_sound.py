"""Makes ui/sounds/letter.wav, the sound of a new Raven letter: a wax seal pressed down, then a tap on glass so it's
heard over a game. Both recordings are CC0 (THIRD-PARTY-NOTICES.txt).  letter_sound.py <wax-seal.mp3> <glass-tap.mp3> <out.wav>"""
import subprocess, sys, wave
import numpy as np
RATE = 22050  # Sounds.Rate

def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(RATE), '-f', 's16le', '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.int16) / 32768.0
    a = a[np.argmax(np.abs(a) > 0.02):]
    return a / np.abs(a).max()

seal, glass = load(sys.argv[1]), load(sys.argv[2])
out = np.zeros(int(0.29 * RATE))
def put(a, at, gain):
    i = int(at * RATE); a = a[:len(out) - i]; out[i:i + len(a)] += a * gain
put(seal, 0, 1.0)
put(glass, 0.085, 0.75)
out *= 0.19 / np.abs(out).max()              # at volume 60 a little under the timer's chime (0.23)
fade = int(0.03 * RATE); out[-fade:] *= np.linspace(1, 0, fade)
with wave.open(sys.argv[3], 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE); w.writeframes((out * 32767).astype('<i2').tobytes())
