// 프레임 순수 함수 캔버스 엔진
// 원칙: 화면은 프레임 번호 f 하나로만 결정된다. Date.now()·Math.random()·누적 상태 금지.
//       그래서 워커 여러 개가 아무 프레임이나 따로 그려도 결과가 같다.
// 파이프라인: 장면(서브프레임 누적 = 모션블러) → 블룸 → 비네트 → 필름 그레인(시드 고정)
// 효과 모음은 fx/*.js (글자 TX, 사진 PH, 전환 TR, 소품·배경 PR)에 있다. 이 파일만으로도 영상은 만들 수 있다.
// 화면 크기는 페이지의 <canvas id="cv" width height>를 따른다(세로 영상 = width 1080 height 1920). 엔진보다 캔버스가 먼저 있어야 한다
const W = (document.getElementById('cv') || {}).width || 1920, H = (document.getElementById('cv') || {}).height || 1080, FPS = 30;      // FPS를 바꾸면 render.mjs의 fps 인자도 같은 값으로 준다(다르면 렌더러가 멈춘다)
const TAU = Math.PI * 2;
const ENGINE_DIR = ((document.currentScript && document.currentScript.src) || '').replace(/[^/]*$/, '');

/* ── 화질 단계 ── 'final'(렌더러 기본) | 'mid' | 'draft'(실시간 미리보기). 미리보기 화면(studio.js)이 바꾼다.
   서브프레임을 여러 번 그리는 곳(모션 블러·피사계 심도)은 표본 수를 q(n)으로 받는다. */
let QUALITY = 'final';
const q = n => QUALITY === 'draft' ? 1 : QUALITY === 'mid' ? Math.min(n, Math.max(2, Math.ceil(n / 4))) : n;

/* ── 수학 ── */
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, p) => a + (b - a) * p;
const seg = (f, a, b) => clamp((f - a) / (b - a));                    // 프레임 a~b 사이 진행률 0~1
const win = (f, a, dur) => clamp((f - a) / dur);                      // 프레임 a에서 dur프레임 동안 0~1
const inout = (f, a, din, b, dout) => win(f, a, din) * (1 - win(f, b, dout));   // 들어왔다(a) 나가는(b) 불투명도
const mix = (a, b, p) => a.map((v, i) => v + (b[i] - v) * p);          // 색 배열 [r,g,b] 섞기
const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const sec = s => s * FPS;                                             // 초 → 프레임
// 시드 고정 난수 0~1. 속성마다 다른 s를 주면 서로 독립이다: rnd(i, 1), rnd(i, 2) …
const rnd = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7 + 74.7) * 43758.5453; return x - Math.floor(x); };

/* ── 이징 ── 모두 p(0~1) → 0~1 근처. 이름: o=나갈 때 감속(등장용), i=가속(퇴장용), io=양쪽 */
const E = {
  lin: p => p,
  o2: p => 1 - (1 - p) * (1 - p), o3: p => 1 - Math.pow(1 - p, 3), o4: p => 1 - Math.pow(1 - p, 4), o5: p => 1 - Math.pow(1 - p, 5),
  i2: p => p * p, i3: p => p * p * p, i4: p => p * p * p * p, i5: p => Math.pow(p, 5),
  io: p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2,
  io2: p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2,
  io5: p => p < .5 ? 16 * Math.pow(p, 5) : 1 - Math.pow(-2 * p + 2, 5) / 2,
  s: p => p * p * (3 - 2 * p),                                        // smoothstep
  s2: p => p * p * p * (p * (p * 6 - 15) + 10),                       // smootherstep
  sine: p => (1 - Math.cos(Math.PI * p)) / 2,
  expo: p => p >= 1 ? 1 : 1 - Math.pow(2, -10 * p),                   // 빠르게 도착해 오래 머문다(등장 기본)
  iexpo: p => p <= 0 ? 0 : Math.pow(2, 10 * p - 10),
  circ: p => Math.sqrt(1 - (p - 1) * (p - 1)),
  // 목표를 살짝 지나쳤다 돌아온다. s가 클수록 많이 지나친다(1.4 약하게, 1.70 보통, 2.2 통통)
  back: (p, s = 1.70158) => 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2),
  iback: (p, s = 1.70158) => (s + 1) * p * p * p - s * p * p,          // 뒤로 살짝 당겼다 출발(퇴장용)
  // 고무줄처럼 떨다 멈춘다. per = 떨림 주기(작을수록 잦다)
  elastic: (p, per = .3) => p <= 0 ? 0 : p >= 1 ? 1 : Math.pow(2, -10 * p) * Math.sin((p - per / 4) * TAU / per) + 1,
  bounce: p => { const n = 7.5625, d = 2.75; return p < 1 / d ? n * p * p : p < 2 / d ? n * (p -= 1.5 / d) * p + .75 : p < 2.5 / d ? n * (p -= 2.25 / d) * p + .9375 : n * (p -= 2.625 / d) * p + .984375; },
  steps: (p, n = 8) => Math.floor(clamp(p) * n) / n,                  // 뚝뚝 끊기는 진행(스톱모션 느낌)
  // 감쇠 스프링(0~1 구간 안에서 끝나도록 다듬은 판). d=감쇠, w=진동수. 카드 (4.3,7.4), 작은 팝 (5,9), 글자 (5,8.5)
  spring: (p, d = 5.5, w = 9) => p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.exp(-d * p) * Math.cos(w * p) * (1 - p * p * p),
  // CSS cubic-bezier와 같은 곡선을 만든다: const ease = E.bez(.16, 1, .3, 1)
  bez: (x1, y1, x2, y2) => p => {
    if (p <= 0) return 0; if (p >= 1) return 1;
    const bx = t => 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
    let lo = 0, hi = 1, t = p; for (let i = 0; i < 24; i++) { t = (lo + hi) / 2; bx(t) < p ? lo = t : hi = t; }
    return 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
  },
};
// 진짜 스프링(닫힌 식): t=시작 뒤 지난 초, zeta=감쇠비(0.4 통통 ~ 0.8 단단, 1 이상은 안 튄다), omega=빠르기(rad/s, 12 느긋 ~ 26 날쌤)
// 길이가 정해져 있지 않으므로 등장 뒤 계속 불러도 된다(멈춘 뒤에는 1).
function spr(t, zeta = .6, omega = 20) {
  if (t <= 0) return 0;
  if (zeta >= 1) return 1 - (1 + omega * t) * Math.exp(-omega * t);
  const wd = omega * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * omega * t) * (Math.cos(wd * t) + zeta * omega / wd * Math.sin(wd * t));
}

/* ── 순서 시차(스태거) ── i번째 요소가 몇 번째로 움직이는지(0부터의 순번, 소수 가능)를 돌려준다. 시작 프레임 = a0 + order(i)·gap
   from: 'first' 앞에서부터 | 'last' 뒤에서부터 | 'center' 가운데에서 바깥으로 | 'edges' 양끝에서 가운데로 | 'random' 섞어서 */
function order(i, n, from = 'first', seed = 0) {
  if (from === 'last') return n - 1 - i;
  if (from === 'center') return Math.abs(i - (n - 1) / 2);
  if (from === 'edges') return (n - 1) / 2 - Math.abs(i - (n - 1) / 2);
  if (from === 'random') { let r = 0; const v = rnd(i, seed + 9); for (let j = 0; j < n; j++) if (rnd(j, seed + 9) < v) r++; return r; }
  return i;
}
// 격자(cols×rows)에서 기준점(fx, fy: 0~1, 기본 가운데)까지의 거리 순번
const gridOrder = (i, cols, rows, fx = .5, fy = .5) => Math.hypot(i % cols - fx * (cols - 1), Math.floor(i / cols) - fy * (rows - 1));

/* ── 박자 격자 ──
   박 k가 울리는 프레임 = (offset + k·60/BPM + drift(k))·FPS
   offset·BPM은 beat-sync-motion 스킬의 beat_grid.py로 측정한다. drift는 곡 후반 박이 밀릴 때만 넣는다. */
function makeGrid({ bpm, offset, fps = FPS, drift = () => 0, beatsPerBar = 4 }) {
  const bt = 60 / bpm;
  const N = k => (offset + k * bt + drift(k)) * fps;                  // 박 k → 프레임(소수)
  const K = f => { let k = (f / fps - offset) / bt; for (let i = 0; i < 3; i++) k = (f / fps - offset - drift(k)) / bt; return k; };  // 프레임 → 박(소수)
  const snap = (f, div = 2) => N(Math.round(K(f) * div) / div);       // 가장 가까운 반 박(div=2) 격자로
  const at = (k, lead = 0) => N(k) - lead;                            // 박 k에 '도착'하려면 lead프레임 먼저 출발한다
  // 가장 최근 박의 세기(1→0 감쇠). 마디 첫 박은 1, 나머지는 weak. 상시 들썩임이 아니라 구석 소품·빛에만 쓴다
  const pulse = (f, decay = 6, weak = .45) => { const k = K(f); if (k < 0) return 0; const q = Math.floor(k); return Math.exp(-(f - N(q)) / decay) * (q % beatsPerBar === 0 ? 1 : weak); };
  // 사건(박 번호 목록)이 일어날 때마다 1로 뛰었다가 식는 값. 빛·배경을 '사건'에 반응시킬 때
  const energy = (f, beats, decay = 8) => { let m = 0; for (const b of beats) { const d = f - N(b); if (d >= 0) m = Math.max(m, Math.exp(-d / decay)); } return m; };
  const g = { bt, N, K, snap, at, pulse, energy, beatLen: bt * fps, bpm, offset, beatsPerBar };
  window.GRID = g;                                                     // 미리보기 화면이 박 눈금을 그릴 때 쓴다(마지막에 만든 격자)
  return g;
}

/* ── 캔버스 ── */
const cv = document.getElementById('cv'), X = cv.getContext('2d');
const mkc = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const SB = mkc(), S = SB.getContext('2d');        // 장면 한 장
const AB = mkc(), A = AB.getContext('2d');        // 서브프레임 누적
const B1 = mkc(W / 4, H / 4), b1 = B1.getContext('2d');
const B2 = mkc(W / 8, H / 8), b2 = B2.getContext('2d');
// 이름으로 돌려 쓰는 임시 캔버스(전환·마스크용). 같은 이름은 같은 캔버스이므로, 한 프레임 안에서 겹쳐 쓰는 것끼리는 이름을 달리한다
const _lay = new Map();
function layer(name, w = W, h = H) {
  let c = _lay.get(name); if (!c || c.width !== w || c.height !== h) { c = mkc(w, h); c.g = c.getContext('2d'); _lay.set(name, c); }
  const g = c.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.shadowColor = 'transparent'; g.clearRect(0, 0, w, h);
  return c;                                        // c.g = 2D 컨텍스트
}

/* ── 공용 그리기 ── */
function rrect(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }
function softDisc(c, x, y, r, col, a = 1) {        // 가장자리가 부드럽게 사라지는 원(빛·먼지·보케)
  if (r <= 0 || a <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
}
// 그림을 (x,y,w,h) 칸에 꽉 차게(넘치는 쪽은 잘라) 그린다. zoom>1이면 확대, px·py(-1~1)는 확대했을 때 보이는 쪽
function cover(c, img, x, y, w, h, zoom = 1, px = 0, py = 0) {
  if (!img) { c.fillStyle = '#cfc8c0'; c.fillRect(x, y, w, h); return; }
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, s = Math.max(w / iw, h / ih) * zoom, dw = iw * s, dh = ih * s;
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.drawImage(img, x + (w - dw) / 2 - px * (dw - w) / 2, y + (h - dh) / 2 - py * (dh - h) / 2, dw, dh); c.restore();
}
/* 2.5D: 기울어진 평면(정사영). 각도는 도. P.pt(x,y,z) = 평면 좌표 → 화면 좌표, P.on(c, z) = 그 평면 위에 그리도록 변환을 건다.
   rx = 앞뒤로 눕힘, ry = 좌우로 돌림, rz = 화면 안에서 회전. 카드 두께·그림자는 z를 달리해 여러 번 그리면 된다. */
function plane(cx, cy, s = 1, rxDeg = 0, ryDeg = 0, rzDeg = 0) {
  const k = Math.PI / 180, sx = Math.sin(rxDeg * k), cxx = Math.cos(rxDeg * k), sy = Math.sin(ryDeg * k), cyy = Math.cos(ryDeg * k), sz = Math.sin(rzDeg * k), cz = Math.cos(rzDeg * k);
  const ex = [cyy * cz - sy * sx * sz, cyy * sz + sy * sx * cz], ey = [-cxx * sz, cxx * cz], ez = [sy * cz + cyy * sx * sz, sy * sz - cyy * sx * cz];
  return {
    s, ex, ey, ez, cx, cy, rx: rxDeg, ry: ryDeg, rz: rzDeg,
    pt: (x, y, z = 0) => [cx + s * (x * ex[0] + y * ey[0] + z * ez[0]), cy + s * (x * ex[1] + y * ey[1] + z * ez[1])],
    on: (c, z = 0) => c.transform(s * ex[0], s * ex[1], s * ey[0], s * ey[1], cx + s * z * ez[0], cy + s * z * ez[1]),
  };
}

/* ── 글자 재기 ── 한글은 음절 단위로 나눈다(Intl.Segmenter: 조합형 자모·이모지도 한 글자로). 결과는 캐시한다.
   glyphs(str, font, track) → { g: [{ch, x, w, wi(낱말 번호), ci(낱말 안 순번)}], w(전체 너비), nw(낱말 수) }
   주의: 웹폰트가 로딩되기 전에 재면 너비가 틀린다. 그래서 READY 전에 clearGlyphs()를 한 번 부른다(아래 ready()가 해 준다). */
const _gl = new Map(), _sg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('ko', { granularity: 'grapheme' }) : null;
const chars = str => _sg ? [..._sg.segment(str.normalize('NFC'))].map(s => s.segment) : [...str.normalize('NFC')];
function glyphs(str, font, track = 0) {
  const key = str + '|' + font + '|' + track; let o = _gl.get(key); if (o) return o;
  S.save(); S.font = font; let x = 0, wi = 0, ci = 0; const g = [];
  for (const ch of chars(str)) { const w = S.measureText(ch).width; if (ch === ' ') { wi++; ci = 0; g.push({ ch, x, w, wi: -1, ci: 0 }); } else g.push({ ch, x, w, wi, ci: ci++ }); x += w + track; }
  S.restore(); o = { g, w: Math.max(0, x - track), nw: wi + 1 }; if (_gl.size > 4000) _gl.clear(); _gl.set(key, o); return o;
}
const clearGlyphs = () => _gl.clear();
// 너비 maxW에 들어갈 때까지 글자 크기를 줄인 font 문자열을 돌려준다. fontOf = px => `900 ${px}px Pretendard`
function fitFont(str, fontOf, maxW, size, min = 16, track = 0) { let px = size; while (px > min && glyphs(str, fontOf(px), track).w > maxW) px -= 2; return { font: fontOf(px), px }; }

/* ── 필름 그레인: 시드 고정이라 워커가 달라도 같은 결과 ── */
const GRAIN = [];
(function () {
  let s = 1234567; const r = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  for (let k = 0; k < 6; k++) {
    const c = mkc(384, 384), g = c.getContext('2d'), im = g.createImageData(384, 384);
    for (let i = 0; i < im.data.length; i += 4) { const v = 128 + ((r() + r() + r() - 1.5) / 1.5) * 110; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0); GRAIN.push(c);
  }
})();

/* ── 샷 목록: {a, b, draw(ctx, f), hud?(ctx, f), name?, o:{samples, shutter, bloom, vig, vigCol, grain}} — 프레임 a 이상 b 미만
   hud: 블러·블룸 뒤에 그려 선명하게 남는 글자·선. name: 미리보기 화면 타임라인에 보이는 샷 이름 ── */
const SHOTS = [];
const IMG = {}, NEED = [];
function loadImages(dir = 'assets/', ext = '.jpg') {
  return Promise.all([...new Set(NEED)].map(id => new Promise(r => {
    const im = new Image(); im.onload = () => { IMG[id] = im; r(); }; im.onerror = () => { console.error('img fail', id); r(); }; im.src = dir + id + ext;
  })));
}

function render(f) {
  const sh = SHOTS.find(x => f >= x.a && f < x.b) || SHOTS[SHOTS.length - 1], o = sh.o || {};
  const n = q(o.samples || 1), shutter = o.shutter ?? .5;
  A.clearRect(0, 0, W, H);
  for (let k = 0; k < n; k++) {                    // 모션블러: 셔터 구간 안 서브프레임 평균
    S.setTransform(1, 0, 0, 1, 0, 0); S.globalAlpha = 1; S.globalCompositeOperation = 'source-over'; S.filter = 'none'; S.shadowColor = 'transparent';
    S.clearRect(0, 0, W, H); S.save(); sh.draw(S, f + (k / n) * shutter); S.restore();
    A.globalAlpha = 1 / (k + 1); A.drawImage(SB, 0, 0);
  }
  A.globalAlpha = 1;
  X.setTransform(1, 0, 0, 1, 0, 0); X.globalAlpha = 1; X.globalCompositeOperation = 'source-over'; X.filter = 'none';
  X.drawImage(AB, 0, 0);
  const bl = o.bloom ?? .5;                        // 블룸: 좁은 번짐 + 넓은 번짐
  if (bl > 0) {
    b1.filter = 'blur(5px) contrast(1.55) brightness(.92)'; b1.drawImage(AB, 0, 0, W / 4, H / 4);
    b2.filter = 'blur(9px) contrast(1.7) brightness(.9)'; b2.drawImage(AB, 0, 0, W / 8, H / 8);
    X.globalCompositeOperation = 'screen';
    X.globalAlpha = bl * .55; X.drawImage(B1, 0, 0, W, H);
    X.globalAlpha = bl * .6; X.drawImage(B2, 0, 0, W, H);
    X.globalCompositeOperation = 'source-over'; X.globalAlpha = 1;
  }
  const vg = o.vig ?? .5;                          // 비네트
  if (vg > 0) { const g = X.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, H * 1.05); g.addColorStop(0, rgba(o.vigCol || [8, 3, 6], 0)); g.addColorStop(1, rgba(o.vigCol || [8, 3, 6], vg)); X.fillStyle = g; X.fillRect(0, 0, W, H); }
  if (sh.hud) { X.save(); sh.hud(X, f); X.restore(); X.globalAlpha = 1; X.globalCompositeOperation = 'source-over'; X.filter = 'none'; }  // 화면 위 글자·선: 모션블러·블룸을 거치지 않아 선명하다
  const gr = o.grain ?? .1, fi = Math.round(f);   // 그레인: 프레임마다 다른 판·위치(결정적)
  if (gr > 0) {
    X.globalCompositeOperation = 'overlay'; X.globalAlpha = gr;
    const p = X.createPattern(GRAIN[fi % GRAIN.length], 'repeat');
    const ox = Math.floor(rnd(fi * 3.1) * 384), oy = Math.floor(rnd(fi * 7.7 + 5) * 384);
    X.translate(-ox, -oy); X.fillStyle = p; X.fillRect(0, 0, W + 384, H + 384); X.setTransform(1, 0, 0, 1, 0, 0);
    X.globalCompositeOperation = 'source-over'; X.globalAlpha = 1;
  }
}

let TOTAL = 0;
const PREP = [];   // 그리기 전에 끝나야 하는 일: fn(f) → Promise (실사 프레임 불러오기 등, fx/footage.js가 넣는다). 렌더러는 seek를 기다린다
function seek(t) { const f = Math.round(t * FPS); return Promise.all(PREP.map(p => p(f))).then(() => { render(f); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(1)))); }); }

// 폰트·이미지 로딩이 끝나면 글자 캐시를 비우고 READY를 올린다. 페이지 맨 끝에서 ready() 한 번만 부르면 된다.
function ready(fonts = []) {
  return Promise.all(fonts.map(f => document.fonts.load(f, '가A1'))).then(() => document.fonts.ready).then(() => loadImages()).then(() => {
    clearGlyphs(); render(0); window.READY = true;
    const qs = new URLSearchParams(location.search);
    if (qs.has('studio')) { const s = document.createElement('script'); s.src = ENGINE_DIR + 'studio.js'; s.onload = () => STUDIO.start(); document.head.appendChild(s); }
    else if (qs.has('preview')) preview();
  });
}

// 미리보기: 브라우저에서 ?preview 로 열면 실시간 재생(렌더러는 seek만 쓴다). &t=12 로 시작 위치, 스페이스 = 멈춤/재생, ←/→ = 1프레임
function preview() {
  let t0 = performance.now() - (+new URLSearchParams(location.search).get('t') || 0) * 1000, paused = null;
  addEventListener('keydown', e => {
    if (e.code === 'Space') { if (paused == null) paused = performance.now() - t0; else { t0 = performance.now() - paused; paused = null; } e.preventDefault(); }
    if (paused != null && (e.code === 'ArrowRight' || e.code === 'ArrowLeft')) paused += (e.code === 'ArrowRight' ? 1 : -1) * 1000 / FPS;
  });
  const loop = () => { const t = (((paused ?? performance.now() - t0) / 1000) % TOTAL + TOTAL) % TOTAL; render(Math.round(t * FPS)); requestAnimationFrame(loop); };
  loop();
}
