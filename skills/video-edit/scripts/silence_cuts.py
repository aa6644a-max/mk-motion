"""말하는 영상의 침묵을 잘라 내는 컷 편집(점프 컷) → edit.json 초안.

  python -I scripts/silence_cuts.py work/media/talk.mp4 edit.json [--vertical] [--db -35] [--min 0.35] [--keep 0.15]

  --db    이보다 조용하면 침묵(dB). 잡음 많은 곳은 -30, 조용한 방은 -40
  --min   이보다 긴 침묵만 자른다(초)
  --keep  말 앞뒤로 남기는 여유(초). 너무 짧으면 첫 자음·끝 숨이 잘린다(0.1~0.2)
  --vertical  1080×1920 세로(가로 원본은 가운데를 잘라 쓴다 → edit.json의 x·keys로 고친다)
              없으면 1920×1080 가로
  --name      edit.json에서 이 원본을 부를 이름(기본 main)
  --punch     컷마다 번갈아 zoom 1.0/1.12(점프 컷이 덜 튄다)
결과 edit.json은 시작점: 말 실수·반복은 clips에서 지우고, 강조하고 싶은 곳은 zoom 1.15 정도로 '펀치 인'(점프 컷이 덜 튄다).
"""
import sys, os, json, subprocess, argparse, re
sys.stdout.reconfigure(encoding='utf-8'); sys.stderr.reconfigure(encoding='utf-8')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); ap.add_argument('video'); ap.add_argument('edit')
    ap.add_argument('--db', type=float, default=-35); ap.add_argument('--min', type=float, default=.35); ap.add_argument('--keep', type=float, default=.15)
    ap.add_argument('--vertical', action='store_true'); ap.add_argument('--name', default=None); ap.add_argument('--punch', action='store_true', help='컷마다 번갈아 1.0/1.12 확대')
    a = ap.parse_args()
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', a.video], capture_output=True, text=True).stdout)
    err = subprocess.run(['ffmpeg', '-hide_banner', '-i', a.video, '-af', f'silencedetect=noise={a.db}dB:d={a.min}', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf-8', errors='replace').stderr
    ss = [float(x) for x in re.findall(r'silence_start: ([0-9.]+)', err)]; se = [float(x) for x in re.findall(r'silence_end: ([0-9.]+)', err)]
    if len(se) < len(ss): se.append(dur)
    speech, t = [], 0.0
    for s0, s1 in zip(ss, se):
        if s0 > t: speech.append([t, s0])
        t = s1
    if t < dur: speech.append([t, dur])
    clips = []
    for s0, s1 in speech:
        a0, a1 = max(0, s0 - a.keep), min(dur, s1 + a.keep)
        if clips and a0 - clips[-1]['out'] < .1: clips[-1]['out'] = round(a1, 3)
        elif a1 - a0 > .25: clips.append({'src': a.name or 'main', 'in': round(a0, 3), 'out': round(a1, 3)})
    if a.punch:
        for i, c in enumerate(clips): c['zoom'] = 1.12 if i % 2 else 1.0
    rel = os.path.relpath(os.path.abspath(a.video), os.path.dirname(os.path.abspath(a.edit))).replace('\\', '/')
    e = {'w': 1080 if a.vertical else 1920, 'h': 1920 if a.vertical else 1080, 'fps': 30, 'sources': {a.name or 'main': rel}, 'clips': clips, 'loudness': -14}
    json.dump(e, open(a.edit, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    kept = sum(c['out'] - c['in'] for c in clips)
    print(f'{len(clips)}개 구간, {dur:.1f}s → {kept:.1f}s ({dur - kept:.1f}s 침묵 제거) → {a.edit}')


if __name__ == '__main__': main()
