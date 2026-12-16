"""편집 목록(edit.json) 하나로 그림과 소리를 함께 만든다 — 둘이 따로 계산되면 싱크가 어긋나기 때문.

  python -I scripts/edit.py build edit.json            # 쓸 프레임만 뽑기 + timeline.js(캔버스용) + dialog.wav·mix.wav
  python -I scripts/edit.py mux edit.json out/f out.mp4 # 캔버스로 렌더한 프레임 + mix.wav → 완성 mp4
  python -I scripts/edit.py plain edit.json out.mp4     # 그래픽 없이 자르기·속도·화면 맞춤만: Chrome 없이 ffmpeg로 바로
  python -I scripts/edit.py plain edit.json out.mp4 --subs work/captions.srt [--sub-style "Fontsize=14"]   # + 자막 굽기(libass)

edit.json (경로는 edit.json 폴더 기준, 시간은 초):
{
  "w": 1080, "h": 1920, "fps": 30,
  "sources": { "talk": "work/media/talk.mp4" },          // ingest.py를 거친 파일
  "grid": { "bpm": 120, "offset": 0.05 },                 // 있으면 clip.beats로 길이를 박에 맞춘다(컷이 박 위에)
  "clips": [
    { "src": "talk", "in": 0.4, "out": 4.1 },             // 원본 구간
    { "src": "talk", "in": 6.0, "beats": 4,               // out 대신 박 수로 길이(그림 길이 = 4박)
      "speed": 1.5,                                       // 고정 속도(소리는 atempo로 음 높이 유지, 0.5~4)
      "ramp": [[0, 1], [0.4, 0.25], [1, 2]],              // 또는 속도 곡선 [원본 구간 진행 0~1, 속도] → 소리는 끈다
      "join": "dissolve", "jdur": 0.4,                    // 앞 클립과 잇기: cut(기본) | dissolve | dip(검정 거쳐) — 겹치는 만큼 둘 다 짧아진다
      "x": 0.5, "y": 0.4, "zoom": 1.2,                    // 화면 맞춤(cover): 원본에서 볼 중심(0~1)과 확대. 가로→세로 바꿀 때 핵심
      "keys": [[0, 0.3, 0.5, 1], [2.5, 0.7, 0.5, 1.3]],   // 시간(클립 안 초)별 [x, y, zoom] — 움직이는 피사체 따라가기
      "fit": "cover",                                     // cover(꽉 채움) | contain(전체 보이기, 남는 곳 흐린 배경)
      "audio": 1,                                         // 소리 크기(0 = 끔)
      "vf": "eq=saturation=1.15:contrast=1.05",           // 색 보정 ffmpeg 필터(lut3d=file=look.cube 등)
      "stab": true }                                      // 흔들림 보정(vidstab 2회) — 가장자리가 잘리니 zoom을 조금 올린다
  ],
  "overlays": [                                           // B롤·화면 속 화면: 본 줄기 위에 얹는다. 본 줄기 소리는 계속(기본 audio 0)
    { "src": "broll", "in": 2.0, "at": 5.5, "dur": 2.5, "fade": 0.15,   // at = 타임라인 시각, dur 또는 out
      "rect": [600, 300, 420, 740], "r": 24 }             // rect 있으면 그 사각형에(화면 속 화면), 없으면 화면 가득
  ],
  // J컷·L컷(본 줄기, cut 잇기): 소리는 그대로, 그림이 바뀌는 순간만 옮긴다 → 말이 잘리지 않는다
  //   "jcut": 0.4 (들어오는 클립에) 이 클립 말이 먼저 들리고 그림은 0.4초 뒤에 바뀜. 앞 클립 원본이 out 뒤로 0.4초 더 있어야 한다
  //   "lcut": 0.4 (나가는 클립에) 다음 그림이 0.4초 먼저 나오고 이 클립 말이 그 위로 이어짐. 다음 클립 원본이 in 앞으로 0.4초 있어야 한다
  "music": { "file": "song.mp3", "gain_db": -6, "start": 0, "duck": true, "fade_out": 1.5 },
  "denoise": false, "loudness": -14                      // 대화 잡음 제거(afftdn), 최종 음량(LUFS, 유튜브·쇼츠 -14)
}
결과(work/ 아래, --work로 바꿈): frames/<클립>/000001.jpg, timeline.js(window.TL), timeline.json, dialog.wav(말만), mix.wav(최종 소리)
  timeline: cuts(그림 컷 프레임), acuts(소리 경계), capcuts(자막이 넘지 않을 컷 = J/L컷 제외), clips, frames(프레임마다 층)
  --page-dir: timeline.js를 부를 페이지가 edit.json과 다른 폴더일 때(프레임 경로 기준)
캔버스 쪽: canvas-film-engine/template/fx/footage.js가 timeline.js를 읽어 그린다(FT.draw).
"""
import sys, os, json, subprocess, argparse, hashlib, math, shutil
sys.stdout.reconfigure(encoding='utf-8'); sys.stderr.reconfigure(encoding='utf-8')


def ff(*a, cwd=None):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *a], capture_output=True, text=True, encoding='utf-8', errors='replace', cwd=cwd)
    if r.returncode: raise SystemExit('ffmpeg 오류: ' + r.stderr[-2000:])
    return r


def probe(f):
    r = subprocess.run(['ffprobe', '-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', f], capture_output=True, text=True, encoding='utf-8')
    return json.loads(r.stdout)


def atempo(sp):
    """속도 → atempo 사슬(한 번에 0.5~2)."""
    out = []
    while sp > 2: out.append(2.0); sp /= 2
    while sp < .5: out.append(.5); sp /= .5
    out.append(sp); return ','.join(f'atempo={x:.6f}' for x in out if abs(x - 1) > 1e-6) or 'anull'


class Edit:
    def __init__(self, path, work=None):
        self.path = os.path.abspath(path); self.dir = os.path.dirname(self.path)
        self.e = json.load(open(path, encoding='utf-8'))
        self.W, self.H, self.fps = self.e.get('w', 1920), self.e.get('h', 1080), self.e.get('fps', 30)
        self.work = os.path.abspath(work or os.path.join(self.dir, 'work'))
        self.src = {}
        for k, f in self.e['sources'].items():
            fp = f if os.path.isabs(f) else os.path.join(self.dir, f)
            p = probe(fp); v = next(s for s in p['streams'] if s['codec_type'] == 'video')
            n, d = map(int, v['avg_frame_rate'].split('/'))
            if abs(n / d - self.fps) > .01: print(f'경고: {k} 는 {n / d:.3f}fps — ingest.py로 {self.fps}fps 표준 파일을 먼저 만든다(싱크·프레임 정확도)')
            self.src[k] = {'file': fp, 'w': int(v['width']), 'h': int(v['height']), 'dur': float(p['format']['duration']),
                           'audio': any(s['codec_type'] == 'audio' for s in p['streams'])}
        self.layout()

    def N(self, beat):
        g = self.e['grid']; return round((g.get('offset', 0) + beat * 60 / g['bpm']) * self.fps)

    def layout(self):
        """클립마다 타임라인 시작 프레임·길이·원본 시각 함수를 정한다(그림·소리가 모두 이 값만 쓴다)."""
        fps = self.fps; self.clips = []; t = 0; beat = 0
        for i, c in enumerate(self.e['clips']):
            c = dict(c); s = self.src[c['src']]
            join = c.get('join', 'cut') if i else 'cut'; ov = round(c.get('jdur', .4) * fps) if join != 'cut' else 0
            start = t - ov
            ramp = c.get('ramp'); sp = c.get('speed', 1)
            if 'beats' in c:                                   # 길이를 박으로: 끝 프레임 = 박 격자 위
                beat += c['beats']; L = self.N(beat) - start
                if not ramp: c['out'] = c['in'] + L / fps * sp
            if ramp:
                assert 'out' in c, f'클립 {i}: ramp는 in·out(원본 구간)이 있어야 한다'
                xs = [k[0] for k in ramp]; vs = [k[1] for k in ramp]; span = c['out'] - c['in']; n = 4000
                spd = lambda u: next((vs[j] + (vs[j + 1] - vs[j]) * (u - xs[j]) / (xs[j + 1] - xs[j]) for j in range(len(xs) - 1) if xs[j] <= u <= xs[j + 1]), vs[-1])
                T = [0.0]
                for j in range(n): u = (j + .5) / n; T.append(T[-1] + span / n / max(.02, spd(u)))
                if 'beats' not in c: L = round(T[-1] * fps)
                scale = T[-1] * fps / L                         # 박에 맞춘 길이면 곡선 전체를 늘려 맞춘다
                def srcT(k, T=T, n=n, c=c, span=span, scale=scale):
                    tt = k / fps * scale; lo, hi = 0, n
                    while hi - lo > 1:
                        m = (lo + hi) // 2
                        if T[m] <= tt: lo = m
                        else: hi = m
                    u = (lo + (tt - T[lo]) / max(1e-9, T[hi] - T[lo])) / n; return c['in'] + min(1, u) * span
                c['_audio_ok'] = False
            else:
                if 'beats' not in c: L = round((c['out'] - c['in']) / sp * fps)
                srcT = (lambda k, c=c, sp=sp: c['in'] + k / fps * sp); c['_audio_ok'] = True
            if c['out'] > s['dur'] + 1e-3: print(f"경고: 클립 {i} out {c['out']:.2f}s 가 원본 길이 {s['dur']:.2f}s 를 넘는다(마지막 프레임 반복)")
            c.update(_i=i, _join=join, _ov=ov, _start=start, _L=L, _srcT=srcT); self.clips.append(c); t = start + L
        self.total = t; self.main = len(self.clips)
        # J컷·L컷 = 소리는 그대로 두고 '그림이 바뀌는 순간'만 옮긴다(말이 잘리지 않는다)
        #   J컷(들어오는 클립의 jcut): 다음 말이 먼저 들리고 그림은 jcut초 뒤에 바뀐다 → 앞 클립 그림이 out 뒤로 이어짐(원본에 여유 필요)
        #   L컷(나가는 클립의 lcut): 다음 그림이 lcut초 먼저 나오고 말은 이어진다 → 다음 클립 그림이 in 앞부터(원본에 여유 필요)
        for c in self.clips: c['_ph'] = c['_pt'] = 0
        for i in range(1, self.main):
            a, b = self.clips[i - 1], self.clips[i]; sh = round((b.get('jcut', 0) - a.get('lcut', 0)) * fps)
            if not sh: continue
            if b['_join'] != 'cut' or a.get('ramp') or b.get('ramp'): print(f'경고: 클립 {i} J/L컷은 cut 잇기·고정 속도에서만 → 무시'); continue
            b['_ph'] = sh; a['_pt'] = sh
            need = a['out'] + sh / fps * a.get('speed', 1) if sh > 0 else b['in'] + sh / fps * b.get('speed', 1)
            src = self.src[(a if sh > 0 else b)['src']]
            if need > src['dur'] + 1e-3 or need < 0: print(f'경고: 클립 {i} J/L컷에 필요한 원본 여유가 없다({need:.2f}s) → 끝 프레임 반복')
        for o in self.e.get('overlays', []):                  # B롤·화면 속 화면: 본 줄기 위에 얹는다(본 줄기 소리는 그대로)
            c = dict(o); sp = c.get('speed', 1); start = round(c['at'] * fps)
            L = round(c['dur'] * fps) if 'dur' in c else round((c['out'] - c['in']) / sp * fps); c['out'] = c['in'] + L / fps * sp
            L = min(L, self.total - start)
            c.update(_i=len(self.clips), _join='overlay', _ov=0, _start=start, _L=L, _srcT=(lambda k, c=c, sp=sp: c['in'] + k / fps * sp), _audio_ok=True,
                     _fade=round(c.get('fade', .15) * fps)); self.clips.append(c)

    def key(self, c):
        s = self.src[c['src']]; zmax = max([c.get('zoom', 1)] + [k[3] for k in c.get('keys', [])])
        cover = max(self.W / s['w'], self.H / s['h']); sc = min(1, cover * zmax * (1.08 if c.get('stab') else 1))
        ew, eh = max(2, round(s['w'] * sc / 2) * 2), max(2, round(s['h'] * sc / 2) * 2)
        i0 = max(0, round(c['_srcT'](c['_ph']) * self.fps)); i1 = max(i0, round(c['_srcT'](c['_L'] + c['_pt'] - 1) * self.fps))
        h = hashlib.md5(json.dumps([s['file'], i0, i1, ew, eh, c.get('vf', ''), bool(c.get('stab'))]).encode()).hexdigest()[:10]
        return f"{c['src']}_{h}", i0, i1, ew, eh

    def extract(self):
        fdir = os.path.join(self.work, 'frames'); os.makedirs(fdir, exist_ok=True)
        for c in self.clips:
            k, i0, i1, ew, eh = self.key(c); d = os.path.join(fdir, k); n = i1 - i0 + 1
            c.update(_dir=d, _i0=i0, _n=n, _ew=ew, _eh=eh)
            if os.path.isfile(os.path.join(d, f'{n:06d}.jpg')): continue          # 이미 뽑음(같은 구간·설정)
            os.makedirs(d, exist_ok=True); s = self.src[c['src']]; ss = max(0, (i0 - .4) / self.fps)
            vf = [c['vf']] if c.get('vf') else []
            if c.get('stab'):                                   # 흔들림 보정 1회차: 움직임 측정(같은 구간만)
                ff('-ss', f'{ss:.4f}', '-i', s['file'], '-frames:v', str(n), '-vf', 'vidstabdetect=shakiness=6:accuracy=12:result=stab.trf', '-f', 'null', '-', cwd=d)
                vf.insert(0, 'vidstabtransform=input=stab.trf:smoothing=20:zoom=0:optzoom=1:interpol=bicubic,unsharp=5:5:0.6:3:3:0.3')
            vf.append(f'scale={ew}:{eh}:flags=lanczos')
            ff('-ss', f'{ss:.4f}', '-i', s['file'], '-frames:v', str(n), '-vf', ','.join(vf), '-q:v', '3', '-start_number', '1', '%06d.jpg', cwd=d)
            got = len([x for x in os.listdir(d) if x.endswith('.jpg')])
            if got < n: print(f"경고: 클립 {c['_i']} 프레임 {got}/{n}장(원본 끝) — 모자란 곳은 마지막 프레임"); c['_n'] = got
            print(f"  클립 {c['_i']}: {c['src']} {i0}~{i1} → {got}장 {ew}×{eh}")

    def frame_map(self):
        """타임라인 프레임마다 그릴 층 [[클립 번호, 뽑은 프레임 번호(1부터), 불투명도], …] (아래부터)."""
        fm = [[] for _ in range(self.total)]
        for ci, c in enumerate(self.clips):
            nxt = self.clips[ci + 1] if ci + 1 < self.main else None
            for k in range(c['_ph'], c['_L'] + c['_pt']):
                f = c['_start'] + k
                if f < 0 or f >= self.total: continue
                idx = min(c['_n'], max(1, round(c['_srcT'](k) * self.fps) - c['_i0'] + 1)); a = 1.0
                if c['_ov'] and k < c['_ov']:                   # 이 클립이 들어오는 겹침
                    p = (k + 1) / (c['_ov'] + 1); a = p if c['_join'] == 'dissolve' else max(0, 2 * p - 1)
                if nxt and nxt['_ov'] and nxt['_join'] == 'dip' and k >= c['_L'] - nxt['_ov']:
                    p = (k - (c['_L'] - nxt['_ov']) + 1) / (nxt['_ov'] + 1); a = min(a, max(0, 1 - 2 * p))
                if c['_join'] == 'overlay' and c['_fade']:        # 얹는 영상: 들어오고 나갈 때 페이드
                    a = min(1, (k + 1) / (c['_fade'] + 1), (c['_L'] - k) / (c['_fade'] + 1))
                fm[f].append([ci, idx, round(a, 4)])
        return fm

    def cuts(self):
        """그림이 바뀌는 프레임(본 줄기). J/L컷이면 소리 경계와 다르다."""
        return [c['_start'] + c['_ph'] for c in self.clips[1:self.main]]

    def acuts(self):
        """소리 경계(클립이 바뀌는 프레임). 받아쓰기 단어 시각을 여기에 맞춘다."""
        return [c['_start'] for c in self.clips[1:self.main]]

    def capcuts(self):
        """자막이 넘지 말아야 할 컷: J/L컷(말이 일부러 컷을 넘는다)은 뺀다."""
        return [c['_start'] for c in self.clips[1:self.main] if not c['_ph']]

    def write_timeline(self, page_dir=None):
        base = page_dir or self.dir; fm = self.frame_map()
        clips = [{'src': c['src'], 'dir': os.path.relpath(c['_dir'], base).replace('\\', '/'), 'n': c['_n'], 'w': c['_ew'], 'h': c['_eh'],
                  'start': c['_start'], 'len': c['_L'], 'x': c.get('x', .5), 'y': c.get('y', .5), 'zoom': c.get('zoom', 1), 'keys': c.get('keys', []),
                  'fit': c.get('fit', 'cover'), 'join': c['_join'], 'rect': c.get('rect'), 'r': c.get('r', 0)} for c in self.clips]
        tl = {'fps': self.fps, 'w': self.W, 'h': self.H, 'total': self.total, 'cuts': self.cuts(), 'acuts': self.acuts(), 'capcuts': self.capcuts(), 'clips': clips, 'frames': fm}
        os.makedirs(self.work, exist_ok=True)
        json.dump(tl, open(os.path.join(self.work, 'timeline.json'), 'w', encoding='utf-8'))
        open(os.path.join(self.work, 'timeline.js'), 'w', encoding='utf-8').write('window.TL = ' + json.dumps(tl, separators=(',', ':')) + ';\n')

    def audio(self):
        fps, T = self.fps, self.total / self.fps; ins, fl, labs, srcidx = [], [], [], {}
        for c in self.clips:
            ovl = c['_join'] == 'overlay'; g = c.get('audio', 0 if ovl else 1); s = self.src[c['src']]
            if not g or not s['audio']: continue
            if not c['_audio_ok']: print(f"  클립 {c['_i']}: 속도 곡선(ramp) → 소리 끔"); continue
            if c['src'] not in srcidx: srcidx[c['src']] = len(ins) // 2; ins += ['-i', s['file']]
            nxt = self.clips[c['_i'] + 1] if not ovl and c['_i'] + 1 < self.main else None
            sp = c.get('speed', 1); a0 = c['in']; dur = c['_L'] / fps; a1 = a0 + dur * sp   # 소리는 클립 구간 그대로(J/L컷은 그림만 옮긴다)
            fi = c['_ov'] / fps if c['_ov'] else .012; fo = nxt['_ov'] / fps if nxt and nxt['_ov'] else .012
            if c['_join'] == 'dip': fi = c['_ov'] / fps / 2
            if nxt and nxt['_join'] == 'dip': fo = nxt['_ov'] / fps / 2
            d = round(c['_start'] / fps * 1000, 3); lab = f"c{c['_i']}"
            fl.append(f"[{srcidx[c['src']]}:a]atrim=start={a0:.5f}:end={a1:.5f},asetpts=PTS-STARTPTS,{atempo(sp)},volume={g},"
                      f"afade=t=in:d={fi:.4f},afade=t=out:st={max(0, dur - fo):.4f}:d={fo:.4f},adelay={d}|{d}[{lab}]"); labs.append(f'[{lab}]')
        out_d = os.path.join(self.work, 'dialog.wav')
        if labs:
            mix = ''.join(labs) + f"amix=inputs={len(labs)}:normalize=0:dropout_transition=0"
            post = ',afftdn=nf=-25' if self.e.get('denoise') else ''
            fl.append(f"{mix}{post},apad,atrim=0:{T:.5f}[d]")
            ff(*ins, '-filter_complex', ';'.join(fl), '-map', '[d]', '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', out_d)
        else:
            ff('-f', 'lavfi', '-i', f'anullsrc=r=48000:cl=stereo', '-t', f'{T:.5f}', '-c:a', 'pcm_s16le', out_d)
        m = self.e.get('music'); pre = os.path.join(self.work, '_pre.wav')
        if m:
            mf = m['file'] if os.path.isabs(m['file']) else os.path.join(self.dir, m['file']); fo = m.get('fade_out', 1.5)
            chain = (f"[1:a]atrim=start={m.get('start', 0)},asetpts=PTS-STARTPTS,aresample=48000,volume={m.get('gain_db', -6)}dB,apad,atrim=0:{T:.5f},"
                     f"afade=t=out:st={max(0, T - fo):.4f}:d={fo}[m0]")
            if m.get('duck', True):
                chain += (";[0:a]asplit[d1][d2];[m0][d2]sidechaincompress=threshold=0.02:ratio=8:attack=15:release=450:makeup=1[m1];"
                          "[d1][m1]amix=inputs=2:normalize=0[x]")
            else: chain += ";[0:a][m0]amix=inputs=2:normalize=0[x]"
            ff('-i', out_d, '-i', mf, '-filter_complex', chain, '-map', '[x]', '-ar', '48000', '-c:a', 'pcm_s16le', pre)
        else: shutil.copy(out_d, pre)
        # 음량 맞추기 2회(재고 → 맞춤). 조용한 영상은 1회로 하면 과하게 올라간다
        L = self.e.get('loudness', -14)
        r = subprocess.run(['ffmpeg', '-hide_banner', '-i', pre, '-af', f'loudnorm=I={L}:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf-8', errors='replace').stderr
        j = json.loads(r[r.rindex('{'):r.rindex('}') + 1]); mix = os.path.join(self.work, 'mix.wav')
        if float(j['input_i']) < -70: shutil.copy(pre, mix)
        else:
            ff('-i', pre, '-af', f"loudnorm=I={L}:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true",
               '-ar', '48000', '-c:a', 'pcm_s16le', mix)
        os.remove(pre); print(f'  소리: dialog.wav, mix.wav ({T:.2f}s, 원래 {j["input_i"]} LUFS → {L})')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); ap.add_argument('cmd', choices=['build', 'mux', 'plain']); ap.add_argument('edit'); ap.add_argument('args', nargs='*')
    ap.add_argument('--work'); ap.add_argument('--page-dir', help='timeline.js를 부를 페이지 폴더(기본: edit.json 폴더)'); ap.add_argument('--crf', type=int, default=18)
    ap.add_argument('--subs', help='plain: 이 SRT를 화면에 굽는다'); ap.add_argument('--sub-style', default='')
    a = ap.parse_args(); E = Edit(a.edit, a.work); os.makedirs(E.work, exist_ok=True)
    if a.cmd == 'build':
        print(f'타임라인 {E.total}프레임 = {E.total / E.fps:.2f}s, 클립 {len(E.clips)}개, 컷 프레임 {E.cuts()}')
        E.extract(); E.write_timeline(os.path.abspath(a.page_dir) if a.page_dir else None); E.audio()
        print(f'→ {E.work}/timeline.js · mix.wav. 페이지에서 <script src="work/timeline.js"> + fx/footage.js, TOTAL = TL.total / FPS')
    elif a.cmd == 'mux':
        frames, out = a.args; mix = os.path.join(E.work, 'mix.wav')
        ff('-framerate', str(E.fps), '-i', os.path.join(frames, 'f%05d.jpg'), '-i', mix, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-crf', str(a.crf), '-pix_fmt', 'yuv420p',
           '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', out); print('→', out)
    else:
        out, = a.args
        bad = [f"클립 {c['_i']}: " + ', '.join(k for k, on in [(f"join {c['_join']}", c['_join'] != 'cut'), ('ramp', c.get('ramp')), ('keys', c.get('keys')),
                                                                ('fit contain', c.get('fit', 'cover') != 'cover'), ('stab', c.get('stab'))] if on) for c in E.clips
               if c['_join'] != 'cut' or c.get('ramp') or c.get('keys') or c.get('fit', 'cover') != 'cover' or c.get('stab')]
        if bad: raise SystemExit('plain은 cut·고정 속도(speed)·고정 화면 맞춤(x·y·zoom)·vf·J/L컷만 된다. 안 되는 것: ' + ' / '.join(bad) + ' → build → 캔버스 렌더 → mux')
        E.audio(); fl, ins, idx = [], [], {}
        for c in E.clips:
            s = E.src[c['src']]
            if c['src'] not in idx: idx[c['src']] = len(ins) // 2; ins += ['-i', s['file']]
            z = c.get('zoom', 1); sc = max(E.W / s['w'], E.H / s['h']) * z; sw, sh = math.ceil(s['w'] * sc / 2) * 2, math.ceil(s['h'] * sc / 2) * 2
            cx = round((sw - E.W) * c.get('x', .5)); cy = round((sh - E.H) * c.get('y', .5)); sp = c.get('speed', 1); i0 = round((c['in'] + c['_ph'] / E.fps * sp) * E.fps); n = c['_L'] + c['_pt'] - c['_ph']
            pre = f"{c['vf']}," if c.get('vf') else ''
            fl.append(f"[{idx[c['src']]}:v]trim=start_frame={i0},setpts=(PTS-STARTPTS)/{sp},fps={E.fps}:round=down,trim=end_frame={n},{pre}scale={sw}:{sh},crop={E.W}:{E.H}:{cx}:{cy},setsar=1[v{c['_i']}]")
        sub = ''
        if a.subs:                                        # libass: 글꼴은 canvas-film-engine 글꼴 폴더(Pretendard). 경로 문제를 피하려 work 폴더에서 상대 경로로
            shutil.copy(a.subs, os.path.join(E.work, '_subs.srt')); fdir = os.path.join(os.path.dirname(__file__), '..', '..', 'canvas-film-engine', 'template', 'fonts', 'files')
            vert = E.H > E.W; st = f"FontName=Pretendard Variable,Bold=1,Fontsize={11 if vert else 20},PrimaryColour=&H00FFFFFF,OutlineColour=&H00101010,BorderStyle=1,Outline=1.6,Shadow=0.6,MarginV={int(E.H * (.27 if vert else .06) * 288 / E.H)}"
            st += (',' + a.sub_style) if a.sub_style else ''
            fd = os.path.relpath(os.path.abspath(fdir), E.work).replace(os.sep, '/')
            sub = f",subtitles=_subs.srt:fontsdir='{fd}':force_style='{st}'"
        fl.append(''.join(f"[v{c['_i']}]" for c in E.clips) + f"concat=n={len(E.clips)}:v=1:a=0{sub}[v]")
        ins = [x if x == '-i' else os.path.abspath(x) for x in ins]; out = os.path.abspath(out)
        ff(*ins, '-i', os.path.join(E.work, 'mix.wav'), '-filter_complex', ';'.join(fl), '-map', '[v]', '-map', f'{len(ins) // 2}:a', '-c:v', 'libx264', '-crf', str(a.crf),
           '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out, cwd=E.work); print('→', out)


if __name__ == '__main__': main()
