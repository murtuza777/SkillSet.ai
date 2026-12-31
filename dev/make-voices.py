"""
Records what make-voices.ts found. Do not start it by hand, use `npm run voices`.

  make-voices.py <lines.json> <kokoro folder> <work folder> [--list] [--check]

The kokoro folder needs kokoro.onnx and voices.bin (https://github.com/thewh1teagle/kokoro-onnx/releases) and
a Python 3.12 `venv` with: kokoro-onnx soundfile scipy spacy num2words regex addict misaki (misaki with --no-deps)
and the spaCy model en_core_web_sm. For --check also sherpa-onnx and `listen/parakeet` with the files of
sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8 from the sherpa-onnx releases. ffmpeg makes the mp3 files.

A recording is called <key><take>.mp3. The key says who says what (see keyOf in ui/sound/spoken.ts), the take
changes when the casting changes. So the folder itself tells what is missing and what nobody needs any more.
"""
import hashlib
import json
import os
import re
import subprocess
import sys
import warnings
from pathlib import Path

warnings.filterwarnings('ignore')
import numpy as np

RATE = 24000
LOUD = -18.0
PEAK = 10 ** (-1.5 / 20)
KBITS = 40
OUT = Path('public/voice')
BOOK = Path('ui/sound/recorded.json')

# Who has which voice. `mix` is one or more Kokoro voices, `speed` how fast they talk, `pitch` how big the
# body is that talks (over 1 is smaller), `gb` British English, `through` what the voice goes through.
CAST = {
    'scout': dict(mix={'af_aoede': 1}, speed=1.06, pitch=1.13, through='small'),
    'quill': dict(mix={'am_puck': 1}, speed=1.12, pitch=1.06, through='small'),
    'ledger': dict(mix={'am_michael': 0.5, 'bm_daniel': 0.5}, speed=0.88, pitch=0.87, gb=True, through='big'),
    'sana': dict(mix={'af_sarah': 0.6, 'af_nicole': 0.4}, speed=1.0, pitch=1.0, through='radio'),
    'speaker': dict(mix={'bf_isabella': 0.6, 'af_nova': 0.4}, speed=1.02, pitch=1.0, gb=True, through='small'),
    'rosa': dict(mix={'af_heart': 1}, speed=0.95, pitch=0.95),
    'theo': dict(mix={'am_michael': 0.7, 'am_fenrir': 0.3}, speed=1.0, pitch=0.98),
    'mina': dict(mix={'bf_emma': 1}, speed=1.0, pitch=1.02, gb=True),
    'june': dict(mix={'af_bella': 1}, speed=1.05, pitch=1.05),
    'walt': dict(mix={'bm_george': 0.7, 'bm_fable': 0.3}, speed=0.87, pitch=0.92, gb=True),
    'ines': dict(mix={'af_kore': 1}, speed=1.05, pitch=1.02),
    'omar': dict(mix={'am_onyx': 0.5, 'am_eric': 0.5}, speed=0.96, pitch=0.93),
    'kofi': dict(mix={'bm_fable': 0.5, 'am_adam': 0.5}, speed=1.04, pitch=0.97),
    'bug': dict(mix={'af_jessica': 1}, speed=1.04, pitch=1.38),
}

# How odd words are said. Between slashes: the sounds themselves.
SAID = {
    'Ines': '[Ines](/ɪnˈɛs/)', 'Close on': '[Close](/klˈOz/) on',
    'They read in': 'They [read](/ɹˈid/) in', 'On Wednesdays I read': 'On Wednesdays I [read](/ɹˈid/)', 'I only read': 'I only [read](/ɹˈid/)',
}
HOURS = 'twelve one two three four five six seven eight nine ten eleven'.split()


def clock(match):
    """21:40 on the screen, "nine forty in the evening" in the mouth."""
    hour, minute = int(match[1]), int(match[2])
    if match[3]:
        return match[0]
    when = 'at night' if hour >= 22 or hour < 4 else 'in the evening' if hour >= 18 else ''
    name = HOURS[hour % 12]
    if minute == 0:
        return f"{name} {when or "o'clock"}"
    return f"{name} {'oh ' if minute < 10 else ''}{minute}" + (f' {when}' if when else '')


def aloud(text):
    """What is on the screen, written the way it is said."""
    text = re.sub(r'\b(\w+)\.js\b', r'\1 dot jay ess', text)
    text = re.sub(r'\b(\d{1,2}):(\d\d)(:\d\d)?\b', clock, text)
    text = re.sub(r'\b(\d{1,3}) (?=000\b)', r'\1', text)
    text = re.sub(r'(?<![\d/])0?(\d{1,2})/0?(\d{1,2})(?![\d/])', r'\1 slash \2', text)
    # A zero in front is part of a code, and often the whole point: 0123 is "zero one two three".
    text = re.sub(r'(?<![\d.,/])(?<!\d )0\d+\b(?![.,/]\d)', lambda match: ' '.join('zero one two three four five six seven eight nine'.split()[int(n)] for n in match[0]), text)
    text = text.replace(' & ', ' and ').replace('...', '…').replace('“', '"').replace('”', '"')
    text = re.sub(r'\b([A-Z]{3,})\b', lambda match: match[1].capitalize(), text)
    for word, sound in SAID.items():
        text = re.sub(rf'\b{word}\b', sound, text)
    return text


def take_of(who, text):
    recipe = json.dumps([CAST[who], aloud(text), LOUD, KBITS, 2], sort_keys=True)
    n = int(hashlib.sha1(recipe.encode()).hexdigest()[:8], 16) % 1296
    letters = '0123456789abcdefghijklmnopqrstuvwxyz'
    return letters[n // 36] + letters[n % 36]


class Studio:
    def __init__(self, home, work, threads=0):
        from kokoro_onnx import Kokoro
        from misaki import en, espeak
        import onnxruntime
        how = onnxruntime.SessionOptions()
        how.intra_op_num_threads = threads
        self.kokoro = Kokoro.from_session(onnxruntime.InferenceSession(str(home / 'kokoro.onnx'), how, providers=['CPUExecutionProvider']), str(home / 'voices.bin'))
        self.reads = {gb: en.G2P(trf=False, british=gb, fallback=espeak.EspeakFallback(british=gb)) for gb in (False, True)}
        self.raw = work / 'raw'
        self.raw.mkdir(parents=True, exist_ok=True)

    def read(self, who, text):
        """The sounds, sentence by sentence. In one go short sentences run into each other."""
        sounds = self.reads[bool(CAST[who].get('gb'))](aloud(text))[0]
        # The dictionary has no vowel for these two, and then the voice makes up a word.
        sounds = re.sub(r'\bhm+\b', 'hˈʌm', sounds)
        # `SAID` is written for American voices. British ones have another long o.
        if CAST[who].get('gb'):
            sounds = sounds.replace('klˈOz', 'klˈQz')
        return [part.strip() for part in re.findall(r'.+?[.!?…]+["”]?(?=\s|$)|.+$', sounds)]

    def say(self, who, text, hurry=1.0):
        cast = CAST[who]
        speed = round(cast['speed'] / cast['pitch'] * hurry, 4)
        parts = self.read(who, text)
        all = []
        for n, sounds in enumerate(parts):
            all.append(bare(self.voice(cast['mix'], sounds, speed)))
            if n < len(parts) - 1:
                rest = 0.34 if '…' in sounds[-2:] else 0.2 if '?' in sounds[-2:] else 0.17
                all.append(np.zeros(int(rest / speed * RATE), np.float32))
        return np.concatenate(all)

    def voice(self, mix, sounds, speed):
        name = hashlib.sha1(json.dumps([mix, sounds, speed], sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:20]
        path = self.raw / f'{name}.npy'
        if path.exists():
            return np.load(path)
        voice = sum(self.kokoro.get_voice_style(one) * part for one, part in mix.items()).astype(np.float32)
        audio, _ = self.kokoro.create(sounds, voice=voice, speed=speed, is_phonemes=True, trim=False)
        np.save(path, audio.astype(np.float32))
        return audio


def bare(audio, before=0.01, after=0.05):
    """Without the empty ends."""
    heard = np.flatnonzero(np.abs(audio) > 0.012 * np.abs(audio).max())
    return audio[max(0, heard[0] - int(before * RATE)):heard[-1] + int(after * RATE)]


def held(audio):
    """Without the breath some voices let go after the last word. It can sound like one more word."""
    size = int(0.02 * RATE)
    level = np.array([np.sqrt(np.mean(audio[at:at + size] ** 2)) for at in range(0, len(audio) - size, size)])
    end = (np.flatnonzero(level > 0.33 * np.percentile(level, 90))[-1] + 1) * size + int(0.14 * RATE)
    if end >= len(audio):
        return audio
    audio, fade = audio[:end].copy(), int(0.06 * RATE)
    audio[-fade:] *= np.linspace(1, 0, fade)
    return audio


def weigh(audio):
    """How loud it is for an ear, in LUFS (ITU BS.1770)."""
    from scipy.signal import lfilter
    k = np.tan(np.pi * 1681.974450955533 / RATE)
    q, high = 0.7071752369554196, 10 ** (3.999843853973347 / 20)
    low, a0 = high ** 0.4996667741545416, 1 + k / q + k * k
    audio = lfilter([(high + low * k / q + k * k) / a0, 2 * (k * k - high) / a0, (high - low * k / q + k * k) / a0], [1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0], audio)
    k, q = np.tan(np.pi * 38.13547087602444 / RATE), 0.5003270373238773
    a0 = 1 + k / q + k * k
    audio = lfilter([1, -2, 1], [1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0], audio)
    size, hop = int(0.4 * RATE), int(0.1 * RATE)
    parts = np.array([np.mean(audio[at:at + size] ** 2) for at in range(0, max(1, len(audio) - size + 1), hop)])
    level = lambda power: -0.691 + 10 * np.log10(np.mean(power) + 1e-12)
    parts = parts[-0.691 + 10 * np.log10(parts + 1e-12) > -70]
    return level(parts[-0.691 + 10 * np.log10(parts + 1e-12) > level(parts) - 10]) if len(parts) else -70


def finish(who, audio, seed, hold=False):
    """From the raw voice to the recording: size of the body, the box it comes out of, no empty ends, even loudness."""
    from fractions import Fraction
    from scipy.signal import butter, resample_poly, sosfilt
    cast = CAST[who]
    if cast['pitch'] != 1:
        ratio = Fraction(1 / cast['pitch']).limit_denominator(100)
        audio = resample_poly(audio, ratio.numerator, ratio.denominator)
    audio = bare(audio, 0.02, 0.07).astype(np.float64)
    if hold:
        audio = held(audio)
    through = cast.get('through')
    if through in ('small', 'big'):
        # A light touch of tin: the voice once more, a few thousandths of a second later.
        late, much = (0.0062, 0.26) if through == 'small' else (0.0095, 0.24)
        pad = np.concatenate([audio, np.zeros(int(0.03 * RATE))])
        shift = int(late * RATE)
        for n, part in ((1, much), (2, much * 0.35)):
            pad[shift * n:len(audio) + shift * n] += audio * part
        audio = pad
    if through == 'radio':
        rand = np.random.default_rng(seed)
        audio = np.concatenate([np.zeros(int(0.05 * RATE)), audio, np.zeros(int(0.09 * RATE))])
        audio = np.tanh(audio / np.abs(audio).max() * 2.1)
        hiss = rand.normal(0, 0.012, len(audio))
        edge = int(0.04 * RATE)
        hiss[:edge] *= np.linspace(7, 1, edge)
        hiss[-edge:] *= np.linspace(1, 6, edge)
        audio = sosfilt(butter(3, [340, 3300], 'bandpass', fs=RATE, output='sos'), audio + hiss)
    fade = int(0.006 * RATE)
    audio[:fade] *= np.linspace(0, 1, fade)
    audio[-fade * 4:] *= np.linspace(1, 0, fade * 4)
    for _ in range(3):
        audio = audio * 10 ** ((LOUD - weigh(audio)) / 20)
        # Single high peaks bend, so that quiet and sharp voices end up equally loud.
        size = np.abs(audio)
        knee = PEAK * 0.72
        audio = np.where(size > knee, np.sign(audio) * (knee + (PEAK - knee) * np.tanh((size - knee) / (PEAK - knee))), audio)
    return audio


class Ear:
    """Listens again and writes down what it heard."""
    def __init__(self, home, threads=3):
        import sherpa_onnx
        model = str(home / 'listen/parakeet')
        self.ear = sherpa_onnx.OfflineRecognizer.from_transducer(encoder=f'{model}/encoder.int8.onnx', decoder=f'{model}/decoder.int8.onnx', joiner=f'{model}/joiner.int8.onnx', tokens=f'{model}/tokens.txt', num_threads=threads, model_type='nemo_transducer')

    def hear(self, audio):
        from scipy.signal import resample_poly
        stream = self.ear.create_stream()
        stream.accept_waveform(16000, np.concatenate([np.zeros(4800), resample_poly(audio, 2, 3), np.zeros(8000)]).astype(np.float32))
        self.ear.decode_stream(stream)
        return stream.result.text.strip()


def plain(text):
    """Only the words, numbers spelled out, so that two ways to write the same thing are equal."""
    from num2words import num2words
    text = text.lower().replace('…', ' ').replace('dot jay ess', 'js').replace('.js', ' js').replace('dot js', 'js').replace('&', ' and ')
    text = re.sub(r'\[(\w+)\]\([^)]*\)', r'\1', text)
    text = re.sub(r'\$(\d+)\.(\d\d)', r'\1 dollars and \2 cents', text)
    text = re.sub(r'(\d+)(?:st|nd|rd|th)\b', lambda m: num2words(int(m[1]), to='ordinal'), text)
    text = re.sub(r'(\d+):00', r'\1', text)
    text = re.sub(r'\d+', lambda m: f' {num2words(int(m[0]))} ', text)
    text = text.replace("'", '').replace('’', '').replace('wi-fi', 'wifi').replace('check-up', 'checkup').replace('favourite', 'favorite')
    text = re.sub(r'\b(hm+|mm+|hum|um|uh|ah)\b', ' ', re.sub(r'\bok\b', 'okay', text))
    return re.sub(r'[^a-z ]', ' ', text).split()


def far(a, b):
    """How many words are different, as a part of all words."""
    a, b = plain(a), plain(b)
    if ''.join(a) == ''.join(b):
        return 0
    row = list(range(len(b) + 1))
    for i, one in enumerate(a, 1):
        last, row[0] = row[0], i
        for j, two in enumerate(b, 1):
            last, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, last + (one != two))
    return row[-1] / max(1, len(a))


def write(audio, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = (np.clip(audio, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{KBITS}k', '-map_metadata', '-1', str(path)], input=pcm, check=True)


def length(path):
    """In hundredths of a second."""
    found = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-'], capture_output=True, check=True)
    return round(len(found.stdout) / 2 / RATE * 100)


def main():
    lines = json.loads(Path(sys.argv[1]).read_text())
    home, work, flags = Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4:]
    book = json.loads(BOOK.read_text()) if BOOK.exists() else {}
    new = {}
    todo = []
    for line in lines:
        who = line['by']
        if who not in CAST:
            print(f"Nobody has cast {who}: \"{line['text']}\" ({line['from']})")
            continue
        take = take_of(who, line['text'])
        path = OUT / who / f"{line['key']}{take}.mp3"
        old = book.get(line['key'], '')
        if path.exists():
            new[line['key']] = old if old.startswith(take) else f'{take}{length(path)}'
        else:
            todo.append((line, take, path))
    wanted = {OUT / line['by'] / f"{line['key']}{take_of(line['by'], line['text'])}.mp3" for line in lines if line['by'] in CAST}
    gone = [path for path in OUT.glob('*/*.mp3') if path not in wanted]
    print(f'{len(new)} recorded, {len(todo)} to record, {len(gone)} nobody says any more.')
    if '--list' in flags:
        for line, _, _ in todo:
            print(f"  {line['by']}: {line['text']}   ({line['from']})")
        return
    # Many at once: this same script, once for every part of the work. They only write files, and are counted afterwards.
    part = [int(n) for n in flags[flags.index('--part') + 1].split('/')] if '--part' in flags else None
    if part:
        todo = todo[part[0]::part[1]]
    elif len(todo) > 40:
        cores = os.cpu_count() or 1
        several = [subprocess.Popen([sys.executable, *sys.argv, '--part', f'{n}/{cores}']) for n in range(cores)]
        if any([one.wait() for one in several]):
            sys.exit('A part of the work stopped. Start again: what is recorded stays.')
        return main()
    if todo:
        studio = Studio(home, work, 1 if part else 0)
        ear = Ear(home, 1 if part else 3) if '--check' in flags else None
        for n, (line, take, path) in enumerate(todo, 1):
            who, text = line['by'], line['text']
            best = None
            # When the ear does not understand it, the same sentence is said a little slower or faster.
            for hurry, hold in ((1, False), (1, True), (0.93, True), (1.05, True), (0.88, True)) if ear else ((1, True),):
                audio = finish(who, studio.say(who, text, hurry), int(line['key'], 36) % 2**32, hold)
                heard = ear.hear(audio) if ear else ''
                miss = far(aloud(text), heard) if ear else 0
                if best is None or miss < best[0]:
                    best = (miss, audio, heard)
                if miss == 0:
                    break
            miss, audio, heard = best
            write(audio, path)
            new[line['key']] = f'{take}{round(len(audio) / RATE * 100)}'
            note = f'   HEARD: {heard}' if miss else ''
            print(f"{n}/{len(todo)} {who} {len(audio) / RATE:.1f}s {text}{note}", flush=True)
            if n % 25 == 0 and not part:
                save({**book, **new})
    if part:
        return
    for path in gone:
        path.unlink()
    save(new)
    files = list(OUT.glob('*/*.mp3'))
    print(f'{len(files)} recordings, {sum(path.stat().st_size for path in files) / 1e6:.1f} MB, {sum(int(one[2:]) for one in new.values()) / 6000:.0f} minutes.')


def save(book):
    BOOK.write_text(json.dumps(dict(sorted(book.items())), separators=(',', ':')) + '\n')


if __name__ == '__main__':
    main()
