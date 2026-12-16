"""촬영 원본 → 편집용 표준 파일. 휴대폰·카메라 영상이 조용히 망가뜨리는 것을 먼저 고친다.

  python -I scripts/ingest.py 원본.mp4 [원본2.mov …] --out work/media [--fps 30]

고치는 것(각각 싱크나 색을 소리 없이 망가뜨린다):
  - 가변 프레임(VFR, 휴대폰 대부분) → 고정 30fps. 소리는 aresample async로 그림에 맞춘다
  - 회전 표시(세로 촬영) → 실제로 돌린 그림(이후 도구는 회전 표시를 신경 쓰지 않는다)
  - HDR(HLG·PQ, 아이폰 기본) → SDR(BT.709)로 톤 맵. 안 하면 색이 바래고 어둡다
  - 10비트·HEVC → 8비트 H.264(키프레임 15마다: 구간 추출이 빠르고 정확)
  - 소리 → 48kHz 스테레오. 소리가 없으면 무음 트랙을 넣는다(편집 도구가 늘 소리가 있다고 볼 수 있게)
결과: <out>/<이름>.mp4 + <이름>.json(크기·길이·원래 fps·VFR·회전·HDR 여부)
"""
import sys, os, json, subprocess, argparse
sys.stdout.reconfigure(encoding='utf-8'); sys.stderr.reconfigure(encoding='utf-8')


def probe(f):
    r = subprocess.run(['ffprobe', '-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', f], capture_output=True, text=True, encoding='utf-8')
    return json.loads(r.stdout)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); ap.add_argument('files', nargs='+'); ap.add_argument('--out', required=True)
    ap.add_argument('--fps', type=int, default=30); ap.add_argument('--crf', type=int, default=14)
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    for f in a.files:
        p = probe(f); v = next(s for s in p['streams'] if s['codec_type'] == 'video'); has_a = any(s['codec_type'] == 'audio' for s in p['streams'])
        rot = 0
        for sd in v.get('side_data_list', []):
            if 'rotation' in sd: rot = int(sd['rotation'])
        rot = int(v.get('tags', {}).get('rotate', rot))
        num, den = map(int, v['avg_frame_rate'].split('/')) if v.get('avg_frame_rate', '0/0') != '0/0' else (0, 1)
        rn, rd = map(int, v['r_frame_rate'].split('/')); avg = num / den if den else 0; rfr = rn / rd
        vfr = abs(avg - rfr) > .01
        trc = v.get('color_transfer', ''); hdr = trc in ('smpte2084', 'arib-std-b67')
        ten = '10' in v.get('pix_fmt', '')
        name = os.path.splitext(os.path.basename(f))[0]; out = os.path.join(a.out, name + '.mp4')
        vf = []
        if hdr: vf.append('zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv')
        vf += [f'fps={a.fps}', 'format=yuv420p']
        cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', f]
        if not has_a: cmd += ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo']
        cmd += ['-map', '0:v:0', '-map', '0:a:0' if has_a else '1:a', '-vf', ','.join(vf), '-fps_mode', 'cfr',
                '-c:v', 'libx264', '-crf', str(a.crf), '-preset', 'medium', '-g', '15', '-bf', '0', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
                '-af', 'aresample=48000:async=1:first_pts=0', '-ac', '2', '-c:a', 'aac', '-b:a', '256k', '-shortest' if not has_a else '-dn', out]
        r = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace')
        if r.returncode: raise SystemExit(f'{f}: {r.stderr[-1500:]}')
        q = probe(out); qv = next(s for s in q['streams'] if s['codec_type'] == 'video')
        meta = {'src': os.path.abspath(f), 'file': os.path.abspath(out), 'w': int(qv['width']), 'h': int(qv['height']), 'fps': a.fps,
                'dur': float(q['format']['duration']), 'orig_fps': round(avg, 3), 'vfr': vfr, 'rotation': rot, 'hdr': hdr, 'ten_bit': ten, 'audio': has_a}
        json.dump(meta, open(os.path.join(a.out, name + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        notes = [x for x, on in [('가변 프레임→30fps', vfr), (f'회전 {rot}° 적용', rot), ('HDR→SDR', hdr), ('10비트→8비트', ten), ('소리 없음→무음 트랙', not has_a)] if on]
        print(f'{name}: {meta["w"]}×{meta["h"]} {meta["dur"]:.2f}s' + (' (' + ', '.join(notes) + ')' if notes else ''))


if __name__ == '__main__': main()
