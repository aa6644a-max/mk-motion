"""글자 모양 뽑기: 글꼴에서 쓸 글자만 외곽선을 꺼내 브라우저가 <script>로 읽는 JS 파일로 만든다(글자 만들기 도구 GL의 재료).

  python -I scripts/make_glyphs.py HAHM 700 "봄이 오는 소리" out.js
  python -I scripts/make_glyphs.py PT 100,900 "MOTION 2026" out.js      # 굵기 여러 개 → 같은 파일에 PT-100, PT-900
  python -I scripts/make_glyphs.py path/to/any.ttf 400 @text.txt out.js   # @파일 = 그 파일의 글자 전부
  옵션: --slant 12 (기울임, 도) --width 0.9 (가로 폭 배율) --ttf out.ttf (같은 변형을 글꼴 파일로도 저장)

- 글꼴 이름은 template/fonts/fonts.json의 별칭(먼저 node scripts/get_fonts.mjs) 또는 .ttf/.otf 경로.
- 가변 글꼴은 그 굵기로 고정(instancer)하고, 굵기별 파일이 따로 있는 글꼴은 가장 가까운 파일을 고른다.
- 결과: GLYPHS['별칭-굵기'] = { upm, asc, desc, chars: { '봄': { adv, parts: [ { c: [윤곽…], b: [x0,y0,x1,y1] } ] } } }
  좌표는 1em = 1000, y는 아래로(+). 윤곽 = 명령 배열 ['M',x,y,'L',x,y,'Q',x1,y1,x,y,'C',…,'Z'].
  part = 바깥 윤곽 하나 + 그 안의 구멍들(ㅇ·ㅁ·o·0의 속). 따로 움직여도 구멍이 메워지지 않는다.
- 같은 가변 글꼴의 두 굵기는 점 구조가 같다 → 브라우저에서 GL.mix로 굵기를 움직일 수 있다.
- 글꼴 라이선스(OFL)는 뽑은 모양에도 따른다. 파일 머리에 출처를 적는다. 변형한 .ttf를 배포할 땐 원래 이름(예약 이름)을 쓰지 않는다.
"""
import sys, os, json, math, argparse
sys.stdout.reconfigure(encoding='utf-8')
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
from fontTools.pens.transformPen import TransformPen
from fontTools.varLib import instancer
from fontTools import subset

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(HERE, '..', 'template', 'fonts')


class Rec(BasePen):
    """곡선을 M/L/Q/C/Z로 풀어 적는다(BasePen이 TrueType 연속 2차 곡선을 하나씩 나눠 준다)"""
    def __init__(s, gs, k, tf):
        super().__init__(gs); s.k, s.tf, s.out, s.cur = k, tf, [], None
    def P(s, p):
        x, y = s.tf(p); return [round(x * s.k, 1), round(-y * s.k, 1)]
    def _moveTo(s, p): s.cur = ['M', *s.P(p)]; s.out.append(s.cur)
    def _lineTo(s, p): s.cur += ['L', *s.P(p)]
    def _qCurveToOne(s, a, p): s.cur += ['Q', *s.P(a), *s.P(p)]
    def _curveToOne(s, a, b, p): s.cur += ['C', *s.P(a), *s.P(b), *s.P(p)]
    def _closePath(s): s.cur.append('Z')
    _endPath = _closePath


def flat(c):
    """윤곽을 꺾은선으로(곡선은 8조각) — 넓이·포함 판정용"""
    pts, i, last = [], 0, (0, 0)
    while i < len(c):
        op = c[i]
        if op in 'ML': last = (c[i + 1], c[i + 2]); pts.append(last); i += 3
        elif op == 'Q':
            a, p = (c[i + 1], c[i + 2]), (c[i + 3], c[i + 4])
            for t in [j / 8 for j in range(1, 9)]:
                u = 1 - t; pts.append((u * u * last[0] + 2 * u * t * a[0] + t * t * p[0], u * u * last[1] + 2 * u * t * a[1] + t * t * p[1]))
            last = p; i += 5
        elif op == 'C':
            a, b, p = (c[i + 1], c[i + 2]), (c[i + 3], c[i + 4]), (c[i + 5], c[i + 6])
            for t in [j / 8 for j in range(1, 9)]:
                u = 1 - t; pts.append(tuple(u**3 * last[d] + 3 * u * u * t * a[d] + 3 * u * t * t * b[d] + t**3 * p[d] for d in (0, 1)))
            last = p; i += 7
        else: i += 1
    return pts


def area(P): return sum(P[i][0] * P[i - 1][1] - P[i - 1][0] * P[i][1] for i in range(len(P))) / 2


def inside(pt, P):
    x, y, r = pt[0], pt[1], False
    for i in range(len(P)):
        (x1, y1), (x2, y2) = P[i - 1], P[i]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: r = not r
    return r


def parts(contours, groups=None):
    """바깥 윤곽마다 그 안의 구멍을 묶는다. 깊이(나를 감싼 윤곽 수)가 짝수면 바깥, 홀수면 구멍.
    groups를 주면(같은 가변 글꼴의 다른 굵기) 그 묶음을 그대로 쓴다 → 굵기 사이 섞기(GL.mix)에 필요한 같은 구조"""
    F = [flat(c) for c in contours]; A = [abs(area(p)) for p in F]; n = len(F)
    if groups: return [mk(contours, F, idx) for idx in groups], groups
    probe = [p[0] if p else (0, 0) for p in F]
    enc = [[j for j in range(n) if j != i and A[j] > A[i] and F[j] and inside(probe[i], F[j])] for i in range(n)]
    out = {}
    for i in range(n):
        if len(enc[i]) % 2 == 0: out[i] = [i]
    for i in range(n):
        if len(enc[i]) % 2 == 1:
            host = min((j for j in enc[i] if j in out), key=lambda j: A[j], default=None)
            if host is None: out[i] = [i]                   # 감싼 바깥을 못 찾으면 혼자 한 조각
            else: out[host].append(i)
    gs = [out[k] for k in sorted(out)]
    return [mk(contours, F, idx) for idx in gs], gs


def mk(contours, F, idx):
    P = [q for j in idx for q in F[j]] or [(0, 0)]
    xs, ys = [q[0] for q in P], [q[1] for q in P]
    return {'c': [contours[j] for j in idx], 'b': [round(min(xs)), round(min(ys)), round(max(xs)), round(max(ys))]}


def pick(name, wght):
    """별칭 → (TTFont, 출처 설명). 가변이면 굵기 고정, 아니면 가장 가까운 굵기 파일"""
    if os.path.exists(name): f = TTFont(name); src = os.path.basename(name); alias = os.path.splitext(src)[0]
    else:
        M = json.load(open(os.path.join(FONTS, 'fonts.json'), encoding='utf-8'))
        F = next((x for x in M['fonts'] if x['alias'] == name.upper()), None)
        if not F: sys.exit(f'모르는 글꼴: {name}. fonts.json 별칭 또는 파일 경로')
        files = [x for x in F['files'] if len(x) < 3 or x[2] != 'italic']
        best = min(files, key=lambda x: abs((x[2] if len(x) > 2 else wght) - wght))
        path = os.path.join(FONTS, 'files', best[0])
        if not os.path.exists(path): sys.exit(f'글꼴 파일 없음: {path}\n먼저: node scripts/get_fonts.mjs {F["alias"]}')
        f = TTFont(path); src = f'{F["name"]} ({best[0]}, SIL OFL 1.1)'; alias = F['alias']
    if 'fvar' in f:
        ax = next((a for a in f['fvar'].axes if a.axisTag == 'wght'), None)
        loc = {a.axisTag: a.defaultValue for a in f['fvar'].axes}
        if ax: loc['wght'] = max(ax.minValue, min(ax.maxValue, wght))
        f = instancer.instantiateVariableFont(f, loc)
    return f, src, alias


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('font'); ap.add_argument('weights'); ap.add_argument('text'); ap.add_argument('out')
    ap.add_argument('--slant', type=float, default=0); ap.add_argument('--width', type=float, default=1); ap.add_argument('--ttf')
    a = ap.parse_args()
    text = open(a.text[1:], encoding='utf-8').read() if a.text.startswith('@') else a.text
    chars = sorted(set(ch for ch in text if not ch.isspace()) | {' '})
    sh = math.tan(math.radians(a.slant)); tfm = (a.width, 0, sh, 1, 0, 0)
    first = {}                                               # 글자 → (윤곽 수, 묶음): 첫 굵기 기준
    js = [f'// make_glyphs.py가 만든 글자 모양. 글자: {"".join(chars).strip()}', 'var GLYPHS = window.GLYPHS || (window.GLYPHS = {});']
    for w in [int(x) for x in a.weights.split(',')]:
        f, src, alias = pick(a.font, w)
        upm = f['head'].unitsPerEm; k = 1000 / upm; cmap = f.getBestCmap(); gs = f.getGlyphSet(); hm = f['hmtx']
        tf = lambda p: (tfm[0] * p[0] + tfm[2] * p[1], p[1])
        out, miss = {}, []
        for ch in chars:
            g = cmap.get(ord(ch))
            if not g: miss.append(ch); continue
            pen = Rec(gs, k, tf); gs[g].draw(pen)
            same = ch in first and first[ch][0] == len(pen.out) and all(len(x) == len(y) for x, y in zip(first[ch][2], pen.out))
            if ch in first and not same: print(f'  주의: {ch} 의 윤곽 구조가 첫 굵기와 달라 굵기 섞기(mix)가 안 된다')
            ps, grp = parts(pen.out, first[ch][1] if same else None)
            first.setdefault(ch, (len(pen.out), grp, pen.out))
            out[ch] = {'adv': round(hm[g][0] * k * a.width, 1), 'parts': ps}
        hh = f['hhea']; key = f'{alias}-{w}' + (f'-s{a.slant:g}w{a.width:g}' if a.slant or a.width != 1 else '')   # 변형이면 이름이 달라진다(브라우저 글자 재기 안 씀)
        js.append(f'// {key}: {src}' + (f' · 기울임 {a.slant}° 폭 {a.width}' if a.slant or a.width != 1 else ''))
        js.append(f'GLYPHS[{json.dumps(key)}] = ' + json.dumps({'upm': 1000, 'asc': round(hh.ascent * k), 'desc': round(-hh.descent * k), 'chars': out}, ensure_ascii=False, separators=(',', ':')) + ';')
        print(f'{key}: {len(out)}자' + (f', 없는 글자 {"".join(miss)}' if miss else ''))
        if a.ttf:                                            # 같은 글자·변형으로 글꼴 파일
            opt = subset.Options(); opt.layout_features = ['*']; opt.name_IDs = ['*']
            s = subset.Subsetter(opt); s.populate(text=''.join(chars)); s.subset(f)
            if a.slant or a.width != 1:
                if 'glyf' not in f: sys.exit('--slant/--width 글꼴 파일 저장은 TrueType(glyf) 글꼴만')
                from fontTools.pens.ttGlyphPen import TTGlyphPen
                from fontTools.pens.recordingPen import DecomposingRecordingPen
                gs2 = f.getGlyphSet(); new = {}
                for gn in f.getGlyphOrder():                 # 부품(합성 글자)을 먼저 풀어야 변형이 두 번 걸리지 않는다
                    r = DecomposingRecordingPen(gs2); gs2[gn].draw(r); p = TTGlyphPen(None); r.replay(TransformPen(p, tfm)); new[gn] = p.glyph()
                G = f['glyf']
                for gn, gl in new.items(): G[gn] = gl
                for gn in f['hmtx'].metrics:
                    gl = G[gn]; gl.recalcBounds(G); adv = f['hmtx'][gn][0]
                    f['hmtx'][gn] = (round(adv * a.width), getattr(gl, 'xMin', 0) if gl.numberOfContours else 0)
            fam = os.path.splitext(os.path.basename(a.ttf))[0]
            for rec in f['name'].names:
                if rec.nameID in (1, 4, 6, 16, 17): rec.string = fam if rec.nameID != 6 else fam.replace(' ', '')
            p = a.ttf if len(a.weights.split(',')) == 1 else a.ttf.replace('.ttf', f'-{w}.ttf'); f.save(p); print('글꼴 파일:', p)
    open(a.out, 'w', encoding='utf-8').write('\n'.join(js) + '\n'); print('→', a.out, f'{os.path.getsize(a.out) // 1024}KB')


if __name__ == '__main__': main()
