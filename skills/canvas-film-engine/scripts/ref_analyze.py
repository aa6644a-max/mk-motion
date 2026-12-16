"""레퍼런스 영상 분석: 연출을 '프레임 단위로' 따라 하기 위한 재료를 한 번에 만든다.

  python -I scripts/ref_analyze.py ref.mp4 out/ref            # 영상 파일(사용자가 준 것)
  python -I scripts/ref_analyze.py ref.mp4 out/ref --per 48 --w 160

만드는 것(out 폴더):
  report.md     길이·크기·fps, 템포(BPM)·첫 박, 컷 시각 표(몇 번째 박인지, 박에서 몇 ms 어긋났는지), 단색 번쩍 프레임
  sheet_00.jpg  모든 프레임을 번호와 함께 늘어놓은 시트(48장씩). 박 위 프레임은 위에 금색 띠 + 박 번호
  frames.json   프레임별 밝기·채도·단색 여부, 박 번호(소수)
  audio.wav     분석에 쓴 소리(모노)

읽는 법(references/follow-cam.md): 시트를 처음부터 끝까지 보며 ① 주인공이 화면 어디에 있나(카메라가 따라가나)
② 장면이 어떻게 넘어가나(컷·번쩍·접힘·하양·이어 달리기) ③ 그것이 박의 어디에 있나(report의 표)를 적는다.
필요: ffmpeg, ffprobe, numpy, Pillow, librosa(없으면 템포 분석만 건너뛴다).
"""
import sys, os, json, subprocess, argparse, re
sys.stdout.reconfigure(encoding='utf-8')
import numpy as np
from PIL import Image, ImageDraw


def run(cmd): return subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('video'); ap.add_argument('out')
    ap.add_argument('--per', type=int, default=48, help='시트 한 장의 프레임 수')
    ap.add_argument('--cols', type=int, default=12)
    ap.add_argument('--w', type=int, default=160, help='시트 칸 폭(px)')
    ap.add_argument('--scene', type=float, default=.25, help='컷 감지 문턱(0~1, 낮을수록 많이 잡는다)')
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)

    p = json.loads(run(['ffprobe', '-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', a.video]).stdout)
    vs = next(s for s in p['streams'] if s['codec_type'] == 'video'); has_audio = any(s['codec_type'] == 'audio' for s in p['streams'])
    num, den = map(int, vs['r_frame_rate'].split('/')); fps = num / den; Wv, Hv = int(vs['width']), int(vs['height']); dur = float(p['format']['duration'])

    # 프레임 전부(작게)
    fdir = os.path.join(a.out, 'frames'); os.makedirs(fdir, exist_ok=True)
    cw = a.w; ch = round(cw * Hv / Wv)
    run(['ffmpeg', '-loglevel', 'error', '-y', '-i', a.video, '-vf', f'scale={cw}:{ch}', os.path.join(fdir, '%05d.png')])
    files = sorted(os.listdir(fdir)); n = len(files)

    # 템포
    bpm = off = None; beats = []
    if has_audio:
        wav = os.path.join(a.out, 'audio.wav'); run(['ffmpeg', '-loglevel', 'error', '-y', '-i', a.video, '-vn', '-ac', '1', '-ar', '22050', wav])
        try:
            import librosa
            y, sr = librosa.load(wav, sr=22050)
            _, bt = librosa.beat.beat_track(y=y, sr=sr, units='time')
            if len(bt) >= 4:
                k = np.arange(len(bt)); A = np.vstack([k, np.ones_like(k)]).T; step, off = np.linalg.lstsq(A, bt, rcond=None)[0]
                bpm = 60 / step; off = off % step; beats = list(bt)
        except Exception as e: print('템포 분석 건너뜀:', e)
    bt_len = 60 / bpm if bpm else None
    beat_of = (lambda t: (t - off) / bt_len) if bpm else (lambda t: None)

    # 컷
    info = run(['ffmpeg', '-i', a.video, '-vf', f"select='gt(scene,{a.scene})',showinfo", '-f', 'null', '-']).stderr
    cuts = [float(x) for x in re.findall(r'pts_time:([0-9.]+)', info)]

    # 프레임별 밝기·채도·단색(번쩍) 판정
    rows = []
    for i, f in enumerate(files):
        im = np.asarray(Image.open(os.path.join(fdir, f)).convert('RGB')).astype(float)
        mx, mn = im.max(2), im.min(2); sat = ((mx - mn) / np.maximum(mx, 1)).mean(); lum = im.mean()
        flat = bool(im.reshape(-1, 3).std(0).mean() < 28 and lum > 60)          # 거의 한 색으로 칠한 밝은 프레임
        t = i / fps; rows.append({'f': i, 't': round(t, 3), 'beat': None if not bpm else round(beat_of(t), 2), 'lum': round(lum, 1), 'sat': round(float(sat), 3), 'flat': flat})
    json.dump({'fps': fps, 'w': Wv, 'h': Hv, 'bpm': bpm, 'offset': off, 'cuts': cuts, 'frames': rows}, open(os.path.join(a.out, 'frames.json'), 'w', encoding='utf-8'), ensure_ascii=False)

    # 시트: 번호 + 박 표시
    on_beat = set()
    if bpm:
        k = 0
        while off + k * bt_len < dur: on_beat.add(round((off + k * bt_len) * fps)); k += 1
    for s in range(0, n, a.per):
        part = files[s:s + a.per]; rws = (len(part) + a.cols - 1) // a.cols
        sh = Image.new('RGB', (a.cols * cw, rws * ch), (0, 0, 0)); d = ImageDraw.Draw(sh)
        for j, f in enumerate(part):
            i = s + j; x, y = (j % a.cols) * cw, (j // a.cols) * ch; sh.paste(Image.open(os.path.join(fdir, f)), (x, y))
            lab = f'{i}' + (f' b{rows[i]["beat"]:.1f}' if bpm else '') + (' FLAT' if rows[i]['flat'] else '')
            if i in on_beat: d.rectangle([x, y, x + cw - 1, y + 3], fill=(255, 200, 60))
            d.rectangle([x, y + 4, x + 7 * len(lab), y + 17], fill=(0, 0, 0)); d.text((x + 2, y + 5), lab, fill=(80, 255, 120) if i not in on_beat else (255, 210, 80))
        sh.save(os.path.join(a.out, f'sheet_{s // a.per:02d}.jpg'), quality=85)

    # 보고서
    L = [f'# 레퍼런스 분석: {os.path.basename(a.video)}', '',
         f'- 크기 {Wv}×{Hv}, {fps:.3f}fps, {dur:.2f}초, {n}프레임' + ('' if has_audio else ', 소리 없음'),
         f'- 템포 **{bpm:.2f} BPM**, 첫 박 {off:.3f}s, 박 길이 {bt_len:.3f}s = {bt_len * fps:.2f}프레임' if bpm else '- 템포: 측정 못 함',
         f'- 엔진에서: `makeGrid({{ bpm: {bpm:.2f}, offset: {off:.3f} }})`' if bpm else '', '',
         f'## 컷 {len(cuts)}개 (ffmpeg scene > {a.scene})', '', '| 시각 | 프레임 | 박 | 가장 가까운 반 박과 차이 |', '|---|---|---|---|']
    for t in cuts:
        b = beat_of(t); L.append(f'| {t:.3f}s | {round(t * fps)} | ' + (f'{b:.2f} | {(b - round(b * 2) / 2) * bt_len * 1000:+.0f}ms (반 박 {round(b * 2) / 2:g})' if bpm else '- | -') + ' |')
    if bpm and cuts:
        ds = [abs(beat_of(t) - round(beat_of(t) * 2) / 2) * bt_len * 1000 for t in cuts]
        L += ['', f'반 박에서 50ms 안에 있는 컷: {sum(d < 50 for d in ds)}/{len(cuts)}']
    # 이어진 컷(2프레임 안) = 장면 넘김 하나. 넘김이 박보다 몇 프레임 먼저 시작해 박에서 끝나는지 본다
    groups = []
    for t in cuts:
        fr = round(t * fps)
        if groups and fr - groups[-1][-1] <= 2: groups[-1].append(fr)
        else: groups.append([fr])
    L += ['', f'## 장면 넘김 {len(groups)}개 (이어진 컷을 하나로)', '', '| 프레임 | 길이 | 끝 프레임의 박 | 박까지 남은 프레임 |', '|---|---|---|---|']
    for g in groups:
        b = beat_of(g[-1] / fps); L.append(f'| {g[0]}–{g[-1]} | {len(g)}프레임 | ' + (f'{b:.2f} | {(round(b) - b) * bt_len * fps:+.1f}' if bpm else '- | -') + ' |')
    fl = [r['f'] for r in rows if r['flat']]
    L += ['', f'## 단색(번쩍) 프레임 {len(fl)}개', '', ', '.join(f'{f}' + (f'(b{rows[f]["beat"]:.2f})' if bpm else '') for f in fl) or '없음',
          '', '## 시트', '', '금색 띠 = 박 위 프레임. FLAT = 거의 한 색으로 칠한 프레임(장면 사이 번쩍).',
          '컷 감지는 큰 변화만 잡는다 → 이어지는 변형(카메라 이동·확대·접힘)은 시트를 직접 보고 적는다.']
    open(os.path.join(a.out, 'report.md'), 'w', encoding='utf-8').write('\n'.join(L) + '\n')
    print('\n'.join(l for l in L if l and not l.startswith('|'))); print(f'→ {a.out}/report.md(표 포함), sheet_00..{(n - 1) // a.per:02d}.jpg')


if __name__ == '__main__': main()
