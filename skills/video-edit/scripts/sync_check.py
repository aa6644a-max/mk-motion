"""소리·그림 싱크 검사: 흰 번쩍 프레임과 삑 소리의 시각을 재서 짝지어 어긋남을 잰다.

  python -I scripts/sync_check.py out.mp4            # 1프레임(30fps 33ms)보다 크게 어긋나면 실패(종료 코드 1)
  python -I scripts/sync_check.py out.mp4 --tol 20   # 허용 ms

test_media.py의 sync_*.mp4를 편집해(자르기·속도·디졸브) 결과물에 돌리면 편집 도구가 싱크를 지키는지 숫자로 나온다.
번쩍 시각(원본): 1.0·2.4·4.0·5.6·7.0·8.4초(3프레임씩). 편집에서 이 시각들이 본 줄기에 남게 자른다.
B롤로 쓸 때는 번쩍 사이 구간(예 1.2~2.3, 2.6~3.9, 4.2~5.5초)을 써야 거짓 번쩍이 생기지 않는다(B롤 소리는 기본 0이라 재지 않는다).
J/L컷은 소리를 옮기지 않으므로(그림만 옮김) 이 검사로 그대로 확인된다.
"""
import sys, subprocess, json, argparse
sys.stdout.reconfigure(encoding='utf-8'); sys.stderr.reconfigure(encoding='utf-8')
import numpy as np


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); ap.add_argument('video'); ap.add_argument('--tol', type=float, default=None); a = ap.parse_args()
    import os
    if not os.path.isfile(a.video): raise SystemExit(f'파일 없음: {a.video}')
    p = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=avg_frame_rate', '-of', 'json', a.video], capture_output=True, text=True).stdout)
    if not p.get('streams'): raise SystemExit(f'영상 스트림을 읽지 못함: {a.video}')
    n, d = map(int, p['streams'][0]['avg_frame_rate'].split('/')); fps = n / d; tol = a.tol or 1000 / fps
    # 그림: 프레임별 평균 밝기(작게 줄여서). pts를 같이 받아 가변 프레임도 정확히
    r = subprocess.run(['ffprobe', '-v', 'error', '-f', 'lavfi', '-i', f"movie='{a.video.replace(chr(92), '/').replace(':', chr(92) + ':')}',scale=64:36,signalstats",
                        '-show_entries', 'frame=pts_time:frame_tags=lavfi.signalstats.YAVG', '-of', 'csv=p=0'], capture_output=True, text=True)
    rows = [[x for x in l.split(',') if x] for l in r.stdout.split()]; rows = [x for x in rows if len(x) == 2]
    t = np.array([float(x[0]) for x in rows]); y = np.array([float(x[1]) for x in rows])
    flashes = [t[i] for i in range(1, len(y)) if y[i] > 200 and y[i] - y[i - 1] > 35]
    # 소리: 1ms 단위 크기에서 켜지는 순간
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', a.video, '-vn', '-ac', '1', '-ar', '48000', '-f', 'f32le', '-'], capture_output=True).stdout
    s = np.abs(np.frombuffer(raw, np.float32)); env = s[:len(s) // 48 * 48].reshape(-1, 48).max(1)
    th = env.max() * .5; on = np.where((env[1:] > th) & (env[:-1] <= th))[0] + 1; beeps = []
    for i in on:
        if not beeps or i / 1000 - beeps[-1] > .2: beeps.append(i / 1000)
    print(f'{a.video}: {fps:.3f}fps, 번쩍 {len(flashes)}개, 삑 {len(beeps)}개')
    worst = 0; bad = 0
    for ft in flashes:
        if not beeps: break
        b = min(beeps, key=lambda x: abs(x - ft)); dms = (b - ft) * 1000; worst = max(worst, abs(dms)); bad += abs(dms) > tol
        print(f'  번쩍 {ft:7.3f}s  삑 {b:7.3f}s  소리가 {dms:+6.1f}ms' + ('  ← 어긋남' if abs(dms) > tol else ''))
    ok = flashes and beeps and not bad
    print(('통과' if ok else '실패') + f': 가장 큰 어긋남 {worst:.1f}ms (허용 {tol:.1f}ms)')
    sys.exit(0 if ok else 1)


if __name__ == '__main__': main()
