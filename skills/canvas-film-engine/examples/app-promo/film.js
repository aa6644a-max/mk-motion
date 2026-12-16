// 예제: 앱 소개 원테이크 12초 — 가상의 할 일 앱 'TIDYO'(실제 제품과 관계없다). 연출·구조 설명은 BRIEF.md.
// 컷이 없다: 카메라 하나(UI.camAt)가 한 세계를 계속 날고, 장면은 '앞 물체가 다음 장면의 입구'로 이어진다.
//   글자 사이를 지나감 → 로고 → 물러나면 그 로고가 앱 화면 위 로고 → 입력창 타자 → 보내기 버튼 속으로 → 결과 목록 + 키네틱 글자
// 새 앱 영상은 이 파일을 복사해 ① 앱 화면 그리기(homeScreen·doneScreen) ② KEYS(카메라 키) ③ 글자만 바꾼다.
const G = makeGrid({ bpm: 120, offset: 0 }), N = G.N;
const C = { bg: '#0d1117', surf: '#161b24', stroke: '#2a3240', fg: '#eef1f6', muted: '#9aa6b8', dim: '#677386', acc: '#ffb86b' };
UI.set({ bg: C.bg, surface: C.surf, surface2: '#1d2430', stroke: C.stroke, fg: C.fg, muted: C.muted, dim: C.dim, accent: C.acc });
const T = UI.text;
TOTAL = 12;

/* ── 앱 화면(평면 1280×800). 화면 1px = 세계 1 ── */
const SW = 1280, SH = 800, ASK = '내일 회의 준비 정리해줘';
function logo(c, x, y, size, a = 1) {                 // TIDY(흰색) + O(강조색). 반환 없음
  c.save(); c.globalAlpha *= a; c.font = `800 ${size}px PT`; c.letterSpacing = `${-size * .03}px`; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  const w1 = c.measureText('TIDY').width, w = w1 + c.measureText('O').width;
  c.fillStyle = C.fg; c.fillText('TIDY', x - w / 2, y); c.fillStyle = C.acc; c.fillText('O', x - w / 2 + w1, y); c.restore();
}
function bg(g, w, h) {
  g.fillStyle = C.bg; g.fillRect(0, 0, w, h);
  const r = g.createRadialGradient(w * .2, h * .1, 0, w * .2, h * .1, w * .6); r.addColorStop(0, 'rgba(255,184,107,.10)'); r.addColorStop(1, 'rgba(255,184,107,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h);
}
function homeScreen(f, st = {}) {
  const L = layer('home', SW, SH), g = L.g; bg(g, SW, SH);
  logo(g, SW / 2, 290, 78);
  T(g, '무엇을 정리할까요?', SW / 2, 342, { size: 22, color: C.muted, align: 'center' });
  const bx = 300, by = 390, bw = 680, bh = 104;
  g.fillStyle = C.surf; rrect(g, bx, by, bw, bh, 26); g.fill(); g.strokeStyle = st.glow ? `rgba(255,184,107,${.3 + .4 * st.glow})` : C.stroke; g.lineWidth = 1.3; g.stroke();
  if (st.text) { const tw = T(g, st.text, bx + 28, by + 60, { size: 22 }); UI.caret(g, bx + 28 + tw, by + 60, 25, f, st.typing); }
  else T(g, '할 일을 말해 주세요', bx + 28, by + 60, { size: 22, color: C.dim });
  g.fillStyle = C.acc; g.beginPath(); g.arc(SEND_X, SEND_Y, 24 * (1 - (st.press || 0) * .15), 0, TAU); g.fill();
  g.strokeStyle = C.bg; g.lineWidth = 3; g.beginPath(); g.moveTo(SEND_X, SEND_Y + 9); g.lineTo(SEND_X, SEND_Y - 9); g.moveTo(SEND_X - 7, SEND_Y - 2); g.lineTo(SEND_X, SEND_Y - 9); g.lineTo(SEND_X + 7, SEND_Y - 2); g.stroke();
  ['오늘', '이번 주', '메모'].forEach((s, i) => UI.chip(g, 420 + i * 150, 560, s, { size: 16, color: C.muted }));
  return L;
}
const SEND_X = 930, SEND_Y = 442;
const ITEMS = ['안건 3개 뽑기', '지난 회의록 요약', '자료 링크 모으기', '참석자에게 알림'];
const ITEM_AT = i => N(16) + i * 12;
function doneScreen(f) {
  const L = layer('done', SW, SH), g = L.g; bg(g, SW, SH);
  logo(g, 90, 70, 30); T(g, ASK, SW - 80, 70, { size: 18, color: C.muted, align: 'right' });
  const x = 360, y = 150, w = 720;
  g.fillStyle = C.surf; rrect(g, x, y, w, 520, 22); g.fill(); g.strokeStyle = C.stroke; g.lineWidth = 1; g.stroke();
  T(g, '내일 회의 준비', x + 36, y + 58, { size: 26, weight: 700 });
  ITEMS.forEach((s, i) => {
    const t0 = ITEM_AT(i), a = E.o3(win(f, t0 - 6, 8)); if (a <= 0) return;
    g.save(); g.globalAlpha = a; g.translate((1 - a) * -14, 0); const yy = y + 130 + i * 84;
    if (f < t0 + 12) UI.spinner(g, x + 52, yy, 13, f); else UI.check(g, x + 52, yy, 16, win(f, t0 + 12, 8));
    T(g, s, x + 88, yy + 8, { size: 22, weight: 600, color: f >= t0 + 12 ? C.fg : C.muted }); g.restore();
  });
  UI.bar(g, x + 36, y + 470, w - 72, 10, clamp((f - ITEM_AT(0)) / (ITEM_AT(3) + 12 - ITEM_AT(0))), f);
  return L;
}

/* ── 세계 좌표: 홈 화면이 원점. 결과 화면은 보내기 버튼 안에 아주 작게 들어 있다(높이 = 버튼 지름) ── */
const HOME = (x, y, z = 0) => [x - SW / 2, y - SH / 2, z];
const SEND = HOME(SEND_X, SEND_Y), K = 48 / SH;
const DONE = (x, y, z = 0) => [SEND[0] + (x - SW / 2) * K, SEND[1] + (y - SH / 2) * K, -.4 + z];
const LOGO = HOME(SW / 2, 290);

// 카메라 키. 키 사이는 하나의 매끄러운 곡선이라 멈추지 않는다. 거리는 로그로 보간 → 아주 멀리에서 버튼 속까지 고르게
const KEYS = [
  { f: 0, tgt: [40, -120, -2400], dist: 2100, yaw: 5, pitch: -2, roll: -2 },
  { f: 50, tgt: [0, -110, -2000], dist: 1550, yaw: 2, roll: -1 },
  { f: 82, tgt: [LOGO[0], LOGO[1], 0], dist: 640 },
  { f: 116, tgt: [0, -90, 0], dist: 560, yaw: -2, pitch: 1 },
  { f: 156, tgt: [0, 0, 0], dist: 1400, yaw: -12, pitch: 4, roll: .8 },
  { f: 196, tgt: HOME(640, 445), dist: 800, yaw: -6, pitch: 2 },
  { f: 222, tgt: SEND, dist: 230 },
  { f: 244, tgt: DONE(560, 410), dist: 104, yaw: -2 },
  { f: 300, tgt: DONE(470, 420), dist: 96, yaw: -7, pitch: 2, roll: .5 },
  { f: 360, tgt: DONE(430, 450), dist: 78, yaw: -14, pitch: 4, roll: 1.2 },
];
// 글자마다 크게·흐리게 시작해 박에 내려앉는다(키네틱 타이포)
let FR = 0, HOMEMAP = null;
const slam = t0 => i => { const p = E.o4(win(FR, t0 + i * 2.5, 11)); return { p: clamp(p * 2), scale: lerp(1.9, 1, p), blur: (1 - p) * 16, dy: (1 - p) * -30 }; };
const DUST = [...Array(160)].map((_, i) => [(rnd(i, 1) - .5) * 5200, (rnd(i, 2) - .5) * 3000, -4600 + rnd(i, 3) * 5400]);

function world(c, f) {
  FR = f; const cam = UI.camAt(KEYS, f);
  UI.aurora(c, f, { blobs: [['#ffb86b', .1, .05, .36, .12], ['#6b8cff', .8, .2, .34]], bg: C.bg }); UI.stars(c, f, { n: 60, par: [-cam.pos[0] * .04, -cam.pos[1] * .04] });
  for (const p of DUST) { const P = cam.project(p); if (!P) continue; const r = Math.min(4, 1.3 * P[3]); if (r < .4) continue; c.globalAlpha = clamp(r / 3) * .5 * (1 - win(f, 250, 30)); c.fillStyle = '#fff'; c.beginPath(); c.arc(P[0], P[1], r, 0, TAU); c.fill(); }
  c.globalAlpha = 1;
  // 1) 카메라가 지나가는 글자. 가까워지면 흐려지며 사라진다
  [['적기만', [-330, -100, -2300], 700, N(1)], ['하세요.', [-60, 90, -2450], 100, N(2)]].forEach(([s, pos, wt, t0]) => {
    const P = cam.project(pos); UI.word3d(c, cam, s, pos, 190, { weight: wt, align: 'left', alpha: P ? clamp((P[2] - 320) / 520) : 0, anim: slam(t0) });
  });
  // 2) 홈 화면. 처음엔 로고만 따로 그리고, 화면이 드러나면 화면 쪽 로고로 넘겨준다(같은 자리·크기)
  if (f < 250) {
    const typeStart = N(10.5), homeA = E.o2(win(f, 110, 34)) * (1 - E.i2(win(f, 224, 14)));
    const home = homeScreen(f, { text: UI.typed(ASK, f, typeStart, 10), typing: f < UI.typeEnd(ASK, typeStart, 10), glow: E.o3(win(f, N(10), 8)), press: Math.max(0, 1 - Math.abs(f - N(14) - 2) / 4) });
    const hm = UI.plane3d(c, cam, home, { pos: [0, 0, 0], w: SW, h: SH, alpha: homeA, sheen: 1, sheenAt: seg(f, 110, 224), shadow: .8 });
    HOMEMAP = hm && hm.map;                               // 커서(hud)가 화면 속 좌표를 영상 좌표로 바꿀 때 쓴다
    const lp = cam.project(LOGO), p = E.o4(win(f, N(4.4), 18));
    if (lp && homeA < 1 && f < 150 && p > 0) { c.save(); c.globalAlpha = 1 - homeA; c.translate(0, (1 - p) * 60); logo(c, lp[0], lp[1], 78 * lp[3], p); c.restore(); }
  } else HOMEMAP = null;
  // 3) 보내기 버튼 속 결과 화면: 버튼 자리에서 원으로 열린다
  const iris = E.io(win(f, N(14) + 4, 22));
  if (iris > 0) {
    const sp = cam.project(SEND), r = sp ? 50 * iris * sp[3] : 0;
    UI.plane3d(c, cam, doneScreen(f), { pos: DONE(SW / 2, SH / 2), w: SW * K, h: SH * K, shadow: 0, clip: iris < 1 && sp ? g => { g.beginPath(); g.arc(sp[0], sp[1], r, 0, TAU); g.clip(); } : null });
    if (iris < 1 && sp) { c.strokeStyle = `rgba(255,184,107,${.8 * (1 - iris)})`; c.lineWidth = 3; c.beginPath(); c.arc(sp[0], sp[1], r, 0, TAU); c.stroke(); }
  }
  // 4) 결과 옆 공간에 박히는 글자(화면보다 조금 앞 → 카메라가 돌면 시차가 생긴다)
  if (f > 240) {
    UI.word3d(c, cam, '알아서', DONE(-240, 380, -5), 7, { weight: 700, align: 'left', anim: slam(N(18)) });
    UI.word3d(c, cam, '정리돼요', DONE(-240, 545, -5), 7, { weight: 100, align: 'left', anim: slam(N(19)) });
  }
  const out = E.i2(win(f, 336, 24)); if (out > 0) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = `rgba(0,0,0,${out})`; c.fillRect(0, 0, W, H); }
}
// 커서는 hud 단계(선명). 화면 속 좌표를 그 순간의 화면 위치로 바꿔 그린다
function hud(c, f) {
  if (!HOMEMAP || f < N(9) || f > N(15)) return;
  const st = UI.cursorAt([{ f: N(9), x: 1100, y: 760 }, { f: N(10), x: 520, y: 440, click: true }, { f: N(13), x: 560, y: 450 }, { f: N(14), x: SEND_X, y: SEND_Y, click: true }, { f: N(15), x: SEND_X + 15, y: SEND_Y + 15 }], f);
  const [x, y] = HOMEMAP(st.x, st.y); UI.cursor(c, { ...st, x, y }, f, { scale: 1.2, alpha: E.o3(win(f, N(9), 6)) * (1 - win(f, N(14.6), 6)) });
}
// 이름 붙은 구간: 모두 같은 world·같은 후처리라 경계에서 아무것도 바뀌지 않는다. 빠르게 나는 구간만 블러 표본을 늘린다
const O = { samples: 3, bloom: .28, vig: .45, vigCol: [0, 0, 0], grain: .05 };
[[0, 110, '01 적기만 하세요 → 로고', 6], [110, 214, '02 홈 · 타자', 3], [214, 250, '03 버튼 속으로', 10], [250, 360, '04 알아서 정리돼요', 3]]
  .forEach(([a, b, name, n]) => SHOTS.push({ a, b, name, draw: world, hud, o: { ...O, samples: n } }));
ready(['800 100px PT', '100 66px PT', '300 24px PT', '600 20px PT']);
