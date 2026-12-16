# 프레임 폴더 → 검토용 접촉 시트(기본 4열 격자, 프레임 번호 표기, 원본 비율 유지)
# 사용: python sheet.py <프레임폴더> <출력접두어> [--per 24] [--every 1] [--start 초] [--end 초] [--fps 30] [--w 640] [--cols 4]
#   칸 높이는 첫 프레임 비율로 정한다(세로 영상도 눌리지 않는다). 세로 영상은 --w 270 --cols 8 정도
#   --start/--end : 이 구간(초)의 프레임만. 프레임 번호는 파일 이름의 숫자(f00123.jpg → 123)로 읽는다. 바뀐 구간만 볼 때
#   --every N : N장마다 한 장만 뽑는다(예: 30fps에서 30 → 1초 간격)
# 출력: <출력접두어>_1.jpg, _2.jpg ... (출력 폴더는 없으면 만든다)
import sys; sys.stdout.reconfigure(encoding='utf-8', errors='replace')  # 윈도우(cp949) 콘솔·파이프에서 한글·— 출력이 죽지 않게
import argparse, cv2, glob, os, re, numpy as np

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('out')
ap.add_argument('--per', type=int, default=24); ap.add_argument('--every', type=int, default=1)
ap.add_argument('--start', type=float); ap.add_argument('--end', type=float); ap.add_argument('--fps', type=float, default=30)
ap.add_argument('--w', type=int, default=640); ap.add_argument('--cols', type=int, default=4)
a = ap.parse_args()
fs = sorted(glob.glob(a.src + '/*.jpg') + glob.glob(a.src + '/*.png'))
if a.start is not None or a.end is not None:
    num = lambda p: int((re.findall(r'\d+', os.path.basename(p)) or ['0'])[-1])
    lo = (a.start or 0) * a.fps; hi = a.end * a.fps if a.end is not None else float('inf')
    fs = [p for p in fs if lo <= num(p) < hi]
fs = fs[::a.every]
if not fs: raise SystemExit('해당하는 프레임이 없다(폴더·구간 확인)')
os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
rd = lambda p: cv2.imdecode(np.fromfile(p, np.uint8), 1)   # 한글 경로 대응
h0, w0 = rd(fs[0]).shape[:2]; W, cols = a.w, a.cols; H = round(W * h0 / w0)
for n in range(0, len(fs), a.per):
    part = fs[n:n + a.per]; rows = (len(part) + cols - 1) // cols
    sh = np.zeros((rows * H, cols * W, 3), np.uint8)
    for i, p in enumerate(part):
        im = cv2.resize(rd(p), (W, H), interpolation=cv2.INTER_AREA)
        name = p.replace('\\', '/').rsplit('/', 1)[-1].rsplit('.', 1)[0]
        cv2.putText(im, name, (8, 26), cv2.FONT_HERSHEY_SIMPLEX, .8, (0, 0, 200), 2)
        r, c = divmod(i, cols); sh[r * H:(r + 1) * H, c * W:(c + 1) * W] = im
    cv2.imencode('.jpg', sh, [cv2.IMWRITE_JPEG_QUALITY, 85])[1].tofile('%s_%d.jpg' % (a.out, n // a.per + 1))
print(len(fs), 'frames')
