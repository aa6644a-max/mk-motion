"""받아쓰기 → 자막. 단어마다 시각이 있어 글자가 말에 맞춰 켜지는 자막(카라오케·팝)도 만든다.

  python -I scripts/transcribe.py work/dialog.wav captions --timeline work/timeline.json [--fix fix.json] [--ref 원문.txt]
  python -I scripts/transcribe.py 원본.mp4 captions --chars 22 --lines 2       # 편집 없이 원본 그대로

  입력은 edit.py build가 만든 dialog.wav(말만, 편집된 시간) — 음악이 섞인 mix.wav보다 정확하고 시간이 결과물과 같다
  --timeline  컷 위치를 읽어 자막 한 줄이 컷을 넘지 않게 나눈다(넘으면 그림이 바뀌는데 글이 남아 어색하다)
  --chars     한 줄 최대 글자(기본: 세로 영상 14, 가로 22), --lines 한 번에 보일 줄 수(기본 세로 1, 가로 2)
  --fix       {"틀린 말": "바른 말"} 고유명사·제품명 바로잡기(받아쓰기가 가장 자주 틀리는 곳)
  --ref       말한 원문이 있으면 글자 오류율(CER)을 잰다
  --model     medium(기본, GPU) | small | large-v3 …  --device cuda|cpu
결과: <이름>.json(단어·자막 줄), <이름>.srt, <이름>.vtt(유튜브 등에 따로 올리는 자막), <이름>.js(window.CAPS, 캔버스 자막용)
고칠 때: <이름>.json의 words[].t(글자)·s·e(시각)를 고치고 json을 입력으로 다시 돌리면 받아쓰기 없이 줄만 다시 나눈다:
  python -I scripts/transcribe.py work/captions.json work/captions --from-json --timeline work/timeline.json
--fix는 단어 안의 글자를 바꾼다(받아쓰기가 '12만 9천원이고'처럼 붙여 쓰면 '9천 원'은 안 맞는다 → 짧게 '9천원' 쪽으로 적는다).
GPU: cuBLAS 12가 없으면 CPU로 바꿔서 한다(한 줄 알림). 받아쓰기는 22초 음성에 CPU 약 40초.
"""
import sys, os, json, argparse, re
sys.stdout.reconfigure(encoding='utf-8'); sys.stderr.reconfigure(encoding='utf-8')

PUNCT_END = tuple('.?!。…')
PUNCT_MID = tuple(',、;:')


def transcribe(path, model, device):
    from faster_whisper import WhisperModel
    tries = [(device, 'int8_float16'), (device, 'int8'), ('cpu', 'int8')] if device == 'cuda' else [('cpu', 'int8')]
    last = None
    for dev, ct in tries:
        try:
            m = WhisperModel(model, device=dev, compute_type=ct)
            segs, info = m.transcribe(path, language='ko', word_timestamps=True, vad_filter=True, vad_parameters={'min_silence_duration_ms': 300}, beam_size=5,
                                      condition_on_previous_text=False)
            words = []
            for s in segs:
                for w in s.words: words.append({'t': w.word.strip(), 's': round(w.start, 3), 'e': round(w.end, 3)})
            print(f'받아쓰기: {model} {dev}/{ct}' + (' (GPU를 쓸 수 없어 CPU)' if device == 'cuda' and dev == 'cpu' else '') + f', 단어 {len(words)}개'); return words
        except Exception as e: last = e
    raise SystemExit(f'받아쓰기 실패: {last}')


def cues_from(words, chars, lines, cuts, fps, min_d=.8, max_d=6.0, gap_break=.45):
    """단어 → 줄 → 자막 묶음. 줄 끊기: 문장 끝 > 쉼 > 쉼표 > 글자 수. 컷을 넘지 않는다."""
    cut_t = [c / fps for c in cuts]
    def crosses(a, b): return any(a < t - .02 and b > t + .02 for t in cut_t)
    # 1) 구절: 문장 끝·쉼·컷에서 끊는다(쉼표는 구절이 길 때만)
    phrases, cur = [], []
    for i, w in enumerate(words):
        if cur:
            prev = words[cur[-1]]; n = len(' '.join(words[j]['t'] for j in cur))
            if (w['s'] - prev['e'] > gap_break or prev['t'].endswith(PUNCT_END) or crosses(words[cur[0]]['s'], w['e'])
                    or (prev['t'].endswith(PUNCT_MID) and n >= chars * .6)):
                phrases.append(cur); cur = []
        cur.append(i)
    if cur: phrases.append(cur)
    # 2) 긴 구절은 줄 수를 정하고 길이를 고르게 나눈다(한 줄에 한두 단어만 남는 '꼬리' 방지). 가장 긴 줄이 가장 짧아지게
    out_lines = []
    for ph in phrases:
        L = lambda a, b: len(' '.join(words[j]['t'] for j in ph[a:b]))
        n = max(1, -(-L(0, len(ph)) // chars)); m = len(ph)
        if n == 1 or m == 1: out_lines.append(ph); continue
        n = min(n, m); best = {}
        def go(i, k):                                   # ph[i:]를 k줄로: (가장 긴 줄, 나눔)
            if (i, k) in best: return best[(i, k)]
            if k == 1: r = (L(i, m), [m], L(i, m) ** 2)
            else:
                r = (1e9, None, 1e18)
                for j in range(i + 1, m - k + 2):
                    sub = go(j, k - 1); cand = (max(L(i, j), sub[0]), [j] + sub[1], L(i, j) ** 2 + sub[2])
                    if (cand[0], cand[2]) < (r[0], r[2]): r = cand     # 가장 긴 줄이 같으면 더 고른 쪽
            best[(i, k)] = r; return r
        while n < m and go(0, n)[0] > chars: n += 1         # 고르게 나눠도 넘치면 줄을 하나 더
        a = 0
        for b in go(0, n)[1]: out_lines.append(ph[a:b]); a = b
    # 3) 문장 끝 꼬리(4자 이하 한 줄)는 앞 줄에 붙인다(조금 넘쳐도 2자까지)
    merged = []
    for ln in out_lines:
        txt = ' '.join(words[j]['t'] for j in ln)
        if merged and len(txt) <= 4:
            pv = merged[-1]; both = ' '.join(words[j]['t'] for j in pv + ln)
            if (len(both) <= chars + 2 and not words[pv[-1]]['t'].endswith(PUNCT_END) and words[ln[0]]['s'] - words[pv[-1]]['e'] < .6
                    and not crosses(words[pv[0]]['s'], words[ln[-1]]['e'])):
                merged[-1] = pv + ln; continue
        merged.append(ln)
    out_lines = merged
    cues, grp = [], []
    for ln in out_lines:                                   # 줄 묶기: lines 줄까지, 문장이 끝나거나 쉼·컷이면 새 묶음
        if grp:
            last = words[grp[-1][-1]]; first = words[ln[0]]
            if len(grp) >= lines or last['t'].endswith(PUNCT_END) or first['s'] - last['e'] > gap_break or crosses(words[grp[0][0]]['s'], words[ln[-1]]['e']):
                cues.append(grp); grp = []
        grp.append(ln)
    if grp: cues.append(grp)
    res = []
    for k, g in enumerate(cues):
        s = words[g[0][0]]['s']; e = words[g[-1][-1]]['e']
        nxt = words[cues[k + 1][0][0]]['s'] if k + 1 < len(cues) else e + 2
        lim = min([nxt - .05] + [t for t in cut_t if t > e - .02])       # 다음 자막·다음 컷 전까지만 늘린다
        e = min(max(e + .15, s + min_d), lim, s + max_d) if lim > e else e
        res.append({'s': round(s, 3), 'e': round(e, 3), 'lines': g, 'text': '\n'.join(' '.join(words[j]['t'] for j in ln) for ln in g)})
    return res


def ts(t, sep=','):
    h, r = divmod(max(0, t), 3600); m, s = divmod(r, 60); return f'{int(h):02d}:{int(m):02d}:{int(s):02d}{sep}{int(round((s - int(s)) * 1000)) % 1000:03d}'


def cer(hyp, ref):
    clean = lambda s: re.sub(r'[\s\.,\?!·…\'"]', '', s)
    a, b = clean(hyp), clean(ref); d = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        p, d[0] = d[0], i
        for j in range(1, len(b) + 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] != b[j - 1]))
    return d[len(b)] / max(1, len(b))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); ap.add_argument('input'); ap.add_argument('out')
    ap.add_argument('--timeline'); ap.add_argument('--fix'); ap.add_argument('--ref'); ap.add_argument('--from-json', action='store_true')
    ap.add_argument('--chars', type=int); ap.add_argument('--lines', type=int); ap.add_argument('--model', default='medium'); ap.add_argument('--device', default='cuda')
    a = ap.parse_args()
    tl = json.load(open(a.timeline, encoding='utf-8')) if a.timeline else {'w': 1920, 'h': 1080, 'fps': 30, 'cuts': []}
    vert = tl['h'] > tl['w']; chars = a.chars or (14 if vert else 22); lines = a.lines or (1 if vert else 2)
    words = json.load(open(a.input, encoding='utf-8'))['words'] if a.from_json else transcribe(a.input, a.model, a.device)
    joined = []                                          # '129' + ',000원' 처럼 문장부호로 시작하는 조각은 앞 단어에 붙인다
    for w in words:
        if joined and re.match(r'^[,.\-%)\]]', w['t']): joined[-1]['t'] += w['t']; joined[-1]['e'] = w['e']
        else: joined.append(dict(w))
    words = joined
    if a.fix:
        fx = json.load(open(a.fix, encoding='utf-8'))
        for w in words:
            for k, v in fx.items(): w['t'] = w['t'].replace(k, v)
    fps = tl.get('fps', 30)
    for t in [c / fps for c in tl.get('acuts', tl.get('cuts', []))]:   # 받아쓰기 단어 끝은 컷 뒤로 0.1~0.4초 넘치곤 한다 → 소리 경계에 맞춘다
        for w in words:
            if w['s'] < t < w['e']:
                if t - w['s'] >= .1: w['e'] = round(t, 3)
                else: w['s'] = round(t, 3)
    cues = cues_from(words, chars, lines, tl.get('capcuts', tl.get('cuts', [])), fps)   # J/L컷은 말이 일부러 컷을 넘으니 자막도 넘어도 된다
    data = {'words': words, 'cues': cues, 'chars': chars, 'lines': lines}
    json.dump(data, open(a.out + '.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    open(a.out + '.js', 'w', encoding='utf-8').write('window.CAPS = ' + json.dumps(data, ensure_ascii=False) + ';\n')
    open(a.out + '.srt', 'w', encoding='utf-8').write(''.join(f"{i + 1}\n{ts(c['s'])} --> {ts(c['e'])}\n{c['text']}\n\n" for i, c in enumerate(cues)))
    open(a.out + '.vtt', 'w', encoding='utf-8').write('WEBVTT\n\n' + ''.join(f"{ts(c['s'], '.')} --> {ts(c['e'], '.')}\n{c['text']}\n\n" for c in cues))
    print(f'자막 {len(cues)}개 (한 줄 {chars}자, {lines}줄) → {a.out}.json/.srt/.vtt/.js')
    for c in cues[:6]: print(f"  {c['s']:6.2f}–{c['e']:6.2f}  {c['text'].replace(chr(10), ' / ')}")
    if a.ref:
        r = cer(' '.join(w['t'] for w in words), open(a.ref, encoding='utf-8').read()); print(f'글자 오류율(CER) {r * 100:.1f}%')


if __name__ == '__main__': main()
