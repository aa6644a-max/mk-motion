"""효과음: 코드로 합성하고(저작권 없음, 매번 같은 소리) 영상 프레임에 정확히 놓는다.

  python -I scripts/sfx.py sheet out/sfx_sheet.wav                 # 모든 효과음을 차례로 들어 보기(이름 안내 없이 1.5초 간격, 순서는 TYPES)
  python -I scripts/sfx.py render cues.json sfx.wav --dur 20       # 큐 목록 → 효과음 줄기(stem)
  python -I scripts/sfx.py render cues.json mix.wav --dur 20 --music song.wav --music-db -3 --duck   # 음악 + 효과음 → 최종(-14 LUFS)
  python -I scripts/sfx.py beat temp.wav --bpm 120 --beats 40 [--parts "0:intro,8:build,16:drop,32:outro"]    # 박자 확인용 임시 비트

큐(cues.json): [{ "t": 초 | "f": 프레임(30fps), "type": "whoosh", "gain": -6(dB), "pan": -1~1, "dur": 초, "pitch": 1, "seed": 0, "verb": .25 }, …]
  캔버스 영상이면 film.js에서 window.CUES = [...]를 만들면 render.mjs가 렌더 폴더에 cues.json으로 저장한다(그림과 같은 프레임 값).
  기준점(anchor)이 종류마다 다르다 — 큐 시각 = 그 소리의 '맞춰야 할 순간':
    whoosh·swoosh  가장 센 순간(물체가 화면을 지나는 순간)     riser·swell·reverse  끝(이어지는 impact·컷과 같은 시각)
    impact·boom·hit·drop·pop·tick·click·ding·chime·shutter·glitch·type  시작(닿는 순간)     sparkle  시작(반짝임이 dur 동안 흩어짐)
종류(TYPES): whoosh swoosh riser swell reverse impact boom hit drop pop tick click ding chime sparkle shutter glitch type sub
연출 규칙(references 없이 여기 적어 둠):
  - 모든 움직임에 소리를 붙이지 않는다. 장면 전환·큰 등장·박 강세에만(1~2초에 1개 안팎). 많으면 싸 보인다.
  - 큰 등장 = riser(끝) + impact(같은 시각) + sparkle(조금 뒤). 지나감 = whoosh(가장 가까울 때). 글자·숫자 = tick·pop 작게(-14dB 이하).
  - 효과음은 음악보다 3~6dB 작게. 음악의 큰 박(킥)과 겹치는 impact는 음악을 이기지 말고 '두껍게' 만든다.
"""
import sys, os, json, argparse, subprocess
sys.stdout.reconfigure(encoding='utf-8'); sys.stderr.reconfigure(encoding='utf-8')
import numpy as np
from scipy import signal
import soundfile as sf

SR = 48000
TYPES = ['whoosh', 'swoosh', 'riser', 'swell', 'reverse', 'impact', 'boom', 'hit', 'drop', 'pop', 'tick', 'click', 'ding', 'chime', 'sparkle', 'shutter', 'glitch', 'type', 'sub']
ANCHOR_PEAK = {'whoosh', 'swoosh'}
ANCHOR_END = {'riser', 'swell', 'reverse'}


def env_ad(n, a, d_curve=4.0):
    """앞 a 비율까지 오르고 지수로 떨어지는 모양."""
    t = np.linspace(0, 1, n); a = max(1e-3, a)
    up = np.clip(t / a, 0, 1) ** 2; dn = np.exp(-d_curve * np.clip((t - a) / (1 - a + 1e-9), 0, 1))
    return np.where(t < a, up, dn)


def sweep_bp(x, f0, f1, q=1.2, block=256):
    """중심 주파수가 f0→f1로 움직이는 대역 필터(블록마다 계수 갱신)."""
    y = np.zeros_like(x); zi = None; n = len(x)
    for i in range(0, n, block):
        p = i / max(1, n - 1); fc = f0 * (f1 / f0) ** p
        lo, hi = max(30, fc / (1 + 1 / q)), min(SR / 2 - 100, fc * (1 + 1 / q))
        sos = signal.butter(2, [lo, hi], 'bandpass', fs=SR, output='sos')
        if zi is None: zi = np.zeros((sos.shape[0], 2))
        y[i:i + block], zi = signal.sosfilt(sos, x[i:i + block], zi=zi)
    return y


def tone(f, n, phase=0):
    """f: 숫자 또는 길이 n 배열(음높이 미끄러짐)."""
    f = np.broadcast_to(np.asarray(f, float), (n,)); return np.sin(2 * np.pi * np.cumsum(f) / SR + phase)


def bell(freq, dur, rng, partials=(1, 2.76, 5.4, 8.93), decay=3.0):
    n = int(dur * SR); t = np.arange(n) / SR; y = np.zeros(n)
    for k, p in enumerate(partials): y += np.sin(2 * np.pi * freq * p * t + rng.random() * 6) * np.exp(-t * decay * (1 + k * .9)) / (k + 1)
    return y * np.clip(t / .002, 0, 1)


def make(kind, dur=None, pitch=1.0, seed=0):
    """모노 소리와 기준점(표본 위치)을 돌려준다."""
    rng = np.random.default_rng(seed + 17 * TYPES.index(kind)); P = pitch
    if kind in ('whoosh', 'swoosh'):
        d = dur or (.7 if kind == 'whoosh' else .35); n = int(d * SR); x = rng.standard_normal(n)
        y = sweep_bp(x, 250 * P, (3500 if kind == 'whoosh' else 6000) * P, q=1.5) * env_ad(n, .55, 6)
        y += .25 * sweep_bp(rng.standard_normal(n), 120 * P, 600 * P, q=.8) * env_ad(n, .5, 8)
        return y, int(n * .55)
    if kind == 'riser':
        d = dur or 2.0; n = int(d * SR); t = np.linspace(0, 1, n)
        y = sweep_bp(rng.standard_normal(n), 300 * P, 7000 * P, q=1.0) * t ** 2.2
        f = 180 * P * (12 ** t); saw = signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) * .25 * t ** 2
        y = y + signal.sosfilt(signal.butter(2, 4000, 'low', fs=SR, output='sos'), saw)
        y[-int(.01 * SR):] *= np.linspace(1, 0, int(.01 * SR)); return y, n
    if kind in ('swell', 'reverse'):
        d = dur or 1.2; n = int(d * SR); t = np.linspace(0, 1, n)
        y = signal.sosfilt(signal.butter(2, 2500 * P, 'high', fs=SR, output='sos'), rng.standard_normal(n)) * t ** 3
        if kind == 'reverse': y = y * .6 + bell(520 * P, d, rng, decay=2.2)[::-1] * .8 * t
        y[-int(.005 * SR):] *= np.linspace(1, 0, int(.005 * SR)); return y, n
    if kind in ('impact', 'boom'):
        d = dur or (1.6 if kind == 'impact' else 2.5); n = int(d * SR); t = np.arange(n) / SR
        f = (60 if kind == 'impact' else 48) * P * (1 + 1.6 * np.exp(-t * 18)); sub = tone(f, n) * np.exp(-t * (2.6 if kind == 'impact' else 1.6))
        nz = signal.sosfilt(signal.butter(2, 1800, 'low', fs=SR, output='sos'), rng.standard_normal(n)) * np.exp(-t * 14) * .9
        click = rng.standard_normal(n) * np.exp(-t * 400) * .5
        return np.tanh((sub * 1.1 + nz + click) * 1.4), 0
    if kind == 'hit':
        n = int((dur or .45) * SR); t = np.arange(n) / SR
        y = tone(85 * P * (1 + 2 * np.exp(-t * 40)), n) * np.exp(-t * 9) + rng.standard_normal(n) * np.exp(-t * 60) * .5
        return np.tanh(y * 1.5), 0
    if kind == 'drop':
        n = int((dur or 1.2) * SR); t = np.linspace(0, 1, n); return tone(90 * P * (1 - .65 * t), n) * (1 - t) ** 1.5 * np.clip(t / .01, 0, 1), 0
    if kind == 'sub':
        n = int((dur or 1.0) * SR); t = np.arange(n) / SR; return tone(42 * P, n) * np.exp(-t * 2.2) * np.clip(t / .01, 0, 1), 0
    if kind == 'pop':
        n = int((dur or .12) * SR); t = np.arange(n) / SR; return tone(900 * P * np.exp(-t * 18), n) * np.exp(-t * 35), 0
    if kind in ('tick', 'click'):
        n = int((dur or .04) * SR); t = np.arange(n) / SR; f = (2600 if kind == 'tick' else 1400) * P
        return (tone(f, n) * .7 + rng.standard_normal(n) * .4) * np.exp(-t * (180 if kind == 'tick' else 120)), 0
    if kind == 'ding':
        return bell(1320 * P, dur or 1.8, rng, decay=2.4), 0
    if kind == 'chime':
        d = dur or 2.2; n = int(d * SR); y = np.zeros(n)
        for k, f in enumerate([1047, 1319, 1568, 2093]):
            s = int(k * .07 * SR); b = bell(f * P, d - k * .07, rng, decay=2.0); y[s:s + len(b)] += b * .6
        return y, 0
    if kind == 'sparkle':
        d = dur or 1.2; n = int(d * SR); y = np.zeros(n)
        for k in range(int(14 * d)):
            s = int(rng.random() ** 1.6 * (n - SR * .3)); b = bell((2500 + rng.random() * 4500) * P, .5, rng, partials=(1, 2.4), decay=9)
            y[s:s + len(b)] += b[:n - s] * (.25 + rng.random() * .4) * (1 - s / n)
        return y, 0
    if kind == 'shutter':
        n = int(.16 * SR); y = np.zeros(n)
        for s0 in (0, int(.07 * SR)):
            m = int(.03 * SR); t = np.arange(m) / SR; y[s0:s0 + m] += signal.sosfilt(signal.butter(2, [1500, 6000], 'band', fs=SR, output='sos'), rng.standard_normal(m)) * np.exp(-t * 120)
        return y, 0
    if kind == 'glitch':
        d = dur or .35; n = int(d * SR); y = np.zeros(n); i = 0
        while i < n:
            m = int((.01 + rng.random() * .04) * SR)
            if rng.random() < .65: seg = np.round(rng.standard_normal(m) * 3) / 3 * (tone(rng.integers(200, 3000), m) > 0); y[i:i + m] = seg[:n - i] * .6
            i += m
        return y, 0
    if kind == 'type':
        d = dur or .8; n = int(d * SR); y = np.zeros(n); i = 0
        while i < n - 2000:
            c, _ = make('click', pitch=P * (.8 + rng.random() * .5), seed=int(rng.integers(1e6))); y[i:i + len(c)] += c[:n - i] * (.5 + rng.random() * .5)
            i += int((.05 + rng.random() * .07) * SR)
        return y, 0
    raise SystemExit(f'모르는 종류: {kind} (가능: {" ".join(TYPES)})')


def reverb(x, amt, seed=1, decay=1.4):
    """짧은 합성 잔향(스테레오). amt 0~1."""
    if amt <= 0: return np.stack([x, x], 1)
    rng = np.random.default_rng(seed); n = int(decay * SR); t = np.arange(n) / SR
    out = []
    for ch in range(2):
        ir = rng.standard_normal(n) * np.exp(-t * 6.9 / decay); ir[:int(.012 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum())
        ir = signal.sosfilt(signal.butter(1, 5000, 'low', fs=SR, output='sos'), ir)
        out.append(x + amt * signal.fftconvolve(x, ir)[:len(x)] * .5)
    return np.stack(out, 1)


def place(cues, dur, fps=30):
    n = int(dur * SR); bus = np.zeros((n + SR * 3, 2))
    for q in cues:
        kind = q['type']; t = q['t'] if 't' in q else q['f'] / q.get('fps', fps)
        y, anc = make(kind, q.get('dur'), q.get('pitch', 1.0), q.get('seed', 0))
        if kind in ANCHOR_END: anc = len(y)
        y = y / (np.abs(y).max() + 1e-9) * 10 ** (q.get('gain', -6) / 20)
        tail = int(SR * 1.5); y = np.concatenate([y, np.zeros(tail)])
        st = reverb(y, q.get('verb', .25), seed=q.get('seed', 0) + 3)
        pan = q.get('pan', 0); st[:, 0] *= np.sqrt((1 - pan) / 2) * 1.414; st[:, 1] *= np.sqrt((1 + pan) / 2) * 1.414
        s = int(round(t * SR)) - anc
        a, b = max(0, s), min(len(bus), s + len(st))
        if b > a: bus[a:b] += st[a - s:b - s]
    return bus[:n]


def write(path, x):
    peak = np.abs(x).max()
    if peak > .98: x = np.tanh(x / peak * 1.2) * .98 / np.tanh(1.2)       # 넘치면 부드럽게 누른다
    sf.write(path, x.astype(np.float32), SR, subtype='PCM_24')


def ff(*a):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *a], capture_output=True, text=True, encoding='utf-8', errors='replace')
    if r.returncode: raise SystemExit(r.stderr[-1500:])


def beat(bpm, beats, parts, seed=0):
    """박자 확인용 임시 비트(킥·스네어·하이햇·베이스·패드). 최종 음악 아님."""
    bl = 60 / bpm; n = int((beats * bl + 2) * SR); out = np.zeros((n, 2)); rng = np.random.default_rng(seed)
    sec = sorted(parts.items()); part = lambda b: [p for k, p in sec if k <= b][-1] if sec else 'drop'
    chords = [[220, 261.6, 329.6], [174.6, 220, 261.6], [261.6, 329.6, 392], [196, 246.9, 293.7]]
    def add(y, t, g=1.0, pan=0):
        s = int(t * SR); e = min(n, s + len(y)); out[s:e, 0] += y[:e - s] * g * (1 - pan) ** .5; out[s:e, 1] += y[:e - s] * g * (1 + pan) ** .5
    for b in range(beats):
        p = part(b); t = b * bl
        if p in ('build', 'drop'): add(make('hit', pitch=.8)[0], t, .9)
        if p == 'drop' and b % 2 == 1: add(np.tanh(rng.standard_normal(int(.18 * SR)) * np.exp(-np.arange(int(.18 * SR)) / SR * 22) * 2), t, .35)
        if p in ('build', 'drop'):
            for h in (0, .5): add(signal.sosfilt(signal.butter(2, 8000, 'high', fs=SR, output='sos'), rng.standard_normal(int(.05 * SR))) * np.exp(-np.arange(int(.05 * SR)) / SR * 90), t + h * bl, .18, .3)
        ch = chords[(b // 4) % 4]; m = int(bl * SR); tt = np.arange(m) / SR
        pad = sum(signal.sawtooth(2 * np.pi * f * tt * k) for f in ch for k in (1, 1.005)) / 6
        pad = signal.sosfilt(signal.butter(2, 900 if p == 'intro' else 1800, 'low', fs=SR, output='sos'), pad) * (.25 if p != 'outro' else .15)
        add(pad * np.clip(tt / .02, 0, 1) * np.clip((bl - tt) / .02, 0, 1), t)
        if p in ('drop', 'build'): add(tone(ch[0] / 2, m) * .35 * np.exp(-tt * 3), t)
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('cmd', choices=['sheet', 'render', 'beat']); ap.add_argument('args', nargs='+')
    ap.add_argument('--dur', type=float); ap.add_argument('--fps', type=float, default=30)
    ap.add_argument('--music'); ap.add_argument('--music-db', type=float, default=-3); ap.add_argument('--duck', action='store_true'); ap.add_argument('--lufs', type=float, default=-14)
    ap.add_argument('--bpm', type=float, default=120); ap.add_argument('--beats', type=int, default=32); ap.add_argument('--parts', default='')
    a = ap.parse_args()
    if a.cmd == 'sheet':
        out = a.args[0]; cues = [{'t': .8 + i * 1.6 + (1.2 if t in ANCHOR_END else 0), 'type': t, 'gain': -4} for i, t in enumerate(TYPES)]
        write(out, place(cues, len(TYPES) * 1.6 + 2.5)); print(f'→ {out}: ' + ', '.join(f"{c['t'] - (1.2 if c['type'] in ANCHOR_END else 0):.1f}s {c['type']}" for c in cues))
    elif a.cmd == 'beat':
        out = a.args[0]; parts = {int(k): v for k, v in (x.split(':') for x in a.parts.split(',') if x)} if a.parts else {}
        write(out, beat(a.bpm, a.beats, parts)); print(f'→ {out} ({a.bpm}BPM {a.beats}박, 임시 비트)')
    else:
        cues_path, out = a.args; cues = json.load(open(cues_path, encoding='utf-8'))
        dur = a.dur or max((q['t'] if 't' in q else q['f'] / a.fps) for q in cues) + 2
        bus = place(cues, dur, a.fps)
        if not a.music: write(out, bus); print(f'→ {out}: 효과음 {len(cues)}개, {dur:.2f}s'); return
        stem = out + '.sfx.wav'; write(stem, bus)
        duck = (";[m][s2]sidechaincompress=threshold=0.05:ratio=4:attack=5:release=250[md];[md][s1]amix=inputs=2:normalize=0[x]" if a.duck
                else ";[m][s1]amix=inputs=2:normalize=0[x]")
        ff('-i', a.music, '-i', stem, '-filter_complex', f"[0:a]aresample={SR},volume={a.music_db}dB,apad,atrim=0:{dur:.4f}[m];[1:a]asplit[s1][s2]" + duck,
           '-map', '[x]', '-ar', str(SR), out + '.pre.wav')
        r = subprocess.run(['ffmpeg', '-hide_banner', '-i', out + '.pre.wav', '-af', f'loudnorm=I={a.lufs}:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf-8', errors='replace').stderr
        j = json.loads(r[r.rindex('{'):r.rindex('}') + 1])
        ff('-i', out + '.pre.wav', '-af', f"loudnorm=I={a.lufs}:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true",
           '-ar', str(SR), '-c:a', 'pcm_s16le', out)
        os.remove(out + '.pre.wav'); print(f'→ {out}: 음악 + 효과음 {len(cues)}개, {dur:.2f}s, {a.lufs} LUFS (효과음만: {stem})')


if __name__ == '__main__': main()
