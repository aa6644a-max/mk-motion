// HUD 효과(전역 HUD): 제품·기술 영상의 화면 그래픽. 가는 선, 작은 고정폭 글자, 크고 얇은 숫자, 물체에 붙는 설명선·치수선.
// 엔진의 샷 hud(c, f) 단계에서 그리면 모션 블러·블룸을 거치지 않아 선명하다. engine.js 다음에 <script>로 넣는다.
// 글꼴·색은 HUD.set({ mono, sans, ink, accent })로 바꾼다. ink는 'rgba(r,g,b,' 꼴(투명도를 뒤에 붙인다).
// 3D 물체 위치는 film3d.js의 pj(물체, 로컬점)로 화면 좌표를 얻어 넘긴다.
const HUD = (() => {
  const S = { mono: 'MONO', sans: 'PT', ink: 'rgba(240,240,236,', accent: 'rgb(255,140,50)' };
  const MONO = px => `${px}px ${S.mono}`, SANS = (w, px) => `${w} ${px}px ${S.sans}`;
  const ink = a => S.ink + a + ')';

  // 글자 한 줄. a = 불투명도(바깥에서 준 globalAlpha와 곱해진다), ls = 자간(px)
  function txt(c, s, x, y, font, a = 1, align = 'left', ls = 0, col = null) {
    c.font = font; c.letterSpacing = ls + 'px'; c.textAlign = align; c.textBaseline = 'alphabetic';
    const g0 = c.globalAlpha;
    if (col) { c.fillStyle = col; c.globalAlpha = g0 * a; } else c.fillStyle = ink(a);
    c.fillText(s, x, y); c.globalAlpha = g0; c.letterSpacing = '0px';
  }
  const width = (c, s, font, ls = 0) => { c.font = font; c.letterSpacing = ls + 'px'; const w = c.measureText(s).width; c.letterSpacing = '0px'; return w; };
  // 왼쪽에서 닦아 나타나는 글자 + 끝의 작은 커서(진행률 p 0~1). px = 글자 크기(가림 높이용)
  function wipe(c, s, x, y, font, p, a = 1, ls = 0, px = 20) {
    if (p <= 0) return; const w = width(c, s, font, ls);
    c.save(); c.beginPath(); c.rect(x - 4, y - px * 1.3, (w + 8) * clamp(p), px * 1.9); c.clip(); txt(c, s, x, y, font, a, 'left', ls); c.restore();
    if (p < 1) { c.fillStyle = ink(a * .9); c.fillRect(x + w * p, y - px * .85, Math.max(2, px * .45), px); }
  }
  // 꺾은선 pts=[{x,y},…]을 길이 비율 p만큼 그린다
  function line(c, pts, p, a = .7, w = 1) {
    if (p <= 0) return; let tot = 0; const L = [];
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); L.push(l); tot += l; }
    let left = tot * clamp(p); c.strokeStyle = ink(a); c.lineWidth = w; c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length && left > 0; i++) { const k = Math.min(1, left / L[i - 1]); c.lineTo(lerp(pts[i - 1].x, pts[i].x, k), lerp(pts[i - 1].y, pts[i].y, k)); left -= L[i - 1]; }
    c.stroke();
  }
  // 대상 점: 채운 점 + 퍼지며 나타나는 고리
  function dot(c, p, a, r = 3) {
    const g0 = c.globalAlpha; c.globalAlpha = g0 * a; c.fillStyle = ink(1); c.beginPath(); c.arc(p.x, p.y, r, 0, TAU); c.fill();
    c.strokeStyle = ink(.5); c.lineWidth = 1; c.beginPath(); c.arc(p.x, p.y, r + 5 * a, 0, TAU); c.stroke(); c.globalAlpha = g0;
  }
  // 설명선: 대상 점 A → 꺾임 → 이름표 자리 L(화면 좌표). f0 프레임부터 12프레임에 걸쳐 그려지고 글자가 닦여 나온다.
  // 이름표는 물체를 덮지 않게 빈 곳에 정해 둔다. sub = 아래 작은 한글 설명
  function tag(c, f, f0, A, L, title, sub) {
    const p = E.o4(win(f, f0, 12)); if (p <= 0) return;
    const side = L.x >= A.x ? 1 : -1, B = { x: L.x - side * 70, y: L.y };
    dot(c, A, p); line(c, [A, B, L], p, .6);
    const tx = L.x + side * 12, tp = E.o3(win(f, f0 + 7, 12));
    if (side > 0) wipe(c, title, tx, L.y + 5, MONO(15), tp, .92, 2.5, 15); else txt(c, title, tx, L.y + 5, MONO(15), .92 * tp, 'right', 2.5);
    if (sub) txt(c, sub, tx, L.y + 34, SANS(300, 21), .62 * E.o3(win(f, f0 + 12, 12)), side > 0 ? 'left' : 'right');
  }
  // 작은 라벨: 강조색 점 + 고정폭 대문자
  function label(c, s, x, y, a = .7) { const g0 = c.globalAlpha; c.globalAlpha = g0 * a / .7; c.fillStyle = S.accent; c.beginPath(); c.arc(x + 4, y - 5, 3.5, 0, TAU); c.fill(); c.globalAlpha = g0; txt(c, s, x + 16, y, MONO(14), a, 'left', 3); }
  // 크고 얇은 숫자 + 작은 단위 + 위 라벨. f0부터 14프레임에 떠오르며 나타난다
  function big(c, f, f0, x, y, num, unit, lab, size = 170) {
    const p = E.o4(win(f, f0, 14)); if (p <= 0) return;
    c.save(); c.globalAlpha *= p; c.translate(0, (1 - p) * 24);
    if (lab) label(c, lab, x, y - size * .86);
    txt(c, num, x, y, SANS(100, size), 1, 'left', -4);
    if (unit) txt(c, unit, x + width(c, num, SANS(100, size), -4) + 14, y, MONO(26), .85, 'left', 1);
    c.restore();
  }
  // 값이 times[i] 프레임마다 vals[i]로 바뀌며 위로 밀려 올라가는 숫자(6프레임)
  function roll(c, f, vals, times, x, y, size = 170, unit = '') {
    let i = 0; for (let j = 0; j < times.length; j++) if (f >= times[j]) i = j;
    const p = E.o4(win(f, times[i], 6)), prev = vals[Math.max(0, i - 1)], cur = vals[i];
    c.save(); c.beginPath(); c.rect(x - 10, y - size * 1.02, 2000, size * 1.24); c.clip();
    if (i > 0 && p < 1) txt(c, prev, x, y - p * size * .9, SANS(100, size), 1 - p, 'left', -4);
    txt(c, cur, x, y + (i > 0 ? (1 - p) * size * .9 : 0), SANS(100, size), i > 0 ? p : 1, 'left', -4);
    c.restore();
    if (unit) txt(c, unit, x + width(c, cur, SANS(100, size), -4) + 14, y, MONO(26), .85, 'left', 1);
  }
  // 치수선: A~B 사이 선 + 양끝 눈금 + 가운데(또는 옆) 값. p = 그려진 정도, tp = 글자 진행
  function dim(c, A, B, text, p, tp = p, side = 'above') {
    line(c, [A, B], p, .7);
    const nx = -(B.y - A.y), ny = B.x - A.x, nl = Math.hypot(nx, ny) || 1, ux = nx / nl * 8, uy = ny / nl * 8;
    [A, B].forEach(q => { c.strokeStyle = ink(.7 * clamp(p * 2)); c.beginPath(); c.moveTo(q.x - ux, q.y - uy); c.lineTo(q.x + ux, q.y + uy); c.stroke(); });
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, w = width(c, text, MONO(15), 2.5);
    if (side === 'above') wipe(c, text, mx - w / 2, my - 18, MONO(15), tp, .9, 2.5, 15); else wipe(c, text, mx + 16, my + 5, MONO(15), tp, .9, 2.5, 15);
  }
  // 화면 테두리 정보(모든 샷 공통으로 두면 한 세계처럼 이어진다): 모서리 눈금 + 네 귀퉁이 글자 + 타임코드
  function frame(c, f, { tl = '', bl = '', br = '', timecode = true } = {}, a = 1) {
    const m = 52, L = 18; c.strokeStyle = ink(.38 * a); c.lineWidth = 1; c.beginPath();
    [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(([x, y, sx, sy]) => { c.moveTo(x, y + sy * L); c.lineTo(x, y); c.lineTo(x + sx * L, y); });
    c.stroke();
    const fr = Math.round(f), pad = n => String(n).padStart(2, '0');
    if (tl) txt(c, tl, m + 30, m + 24, MONO(13), .55 * a, 'left', 3);
    if (timecode) txt(c, `00:00:${pad(Math.floor(fr / FPS))}:${pad(fr % FPS)}`, W - m - 30, m + 24, MONO(13), .55 * a, 'right', 3);
    if (bl) txt(c, bl, m + 30, H - m - 18, MONO(13), .55 * a, 'left', 3);
    if (br) txt(c, br, W - m - 30, H - m - 18, MONO(13), .4 * a, 'right', 3);
  }
  return { set: o => Object.assign(S, o), MONO, SANS, ink, txt, width, wipe, line, dot, tag, label, big, roll, dim, frame, get accent() { return S.accent; } };
})();
