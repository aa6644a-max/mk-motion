// UI 효과(전역 UI): 앱·웹사이트 소개 영상용. 원근이 있는 떠 있는 화면, 노트북·휴대폰 틀, 커서와 클릭, 타자, 말풍선·할 일 카드·진행 막대·알림, 캐릭터 그림(스프라이트).
// engine.js 다음에 <script>로 넣는다. 모두 프레임 f(또는 진행률)만으로 결정된다.
// 쓰는 법: 원테이크는 UI.camAt + plane3d(공간 속 화면) + word3d(공간 속 글자) — SKILL.md와 examples/app-promo. 카메라 없이 화면 하나만 띄울 땐 UI.screen(c, 그림, {...}).
//   화면 안 한 점의 화면 좌표가 필요하면(커서·설명선) UI.screen이 돌려주는 map(x, y)를 쓴다.
const UI = (() => {
  const S = { sans: 'PT', mono: 'MONO', bg: '#0c1118', surface: '#151c26', surface2: '#1c2632', stroke: '#2a3544', fg: '#e8eef5', muted: '#9eafc1', dim: '#6c7c8f', accent: '#78d9bc' };

  /* ── 원근 ──
     quad3d: 가로 w, 세로 h 판을 (rx 앞뒤로 눕힘, ry 좌우로 돌림, rz 화면 안 회전, 도) 돌리고 z만큼 멀리(+) 둔 뒤 (cx, cy)를 중심으로 원근 투영.
     fov = 세로 화각(도). 작을수록 망원(원근이 약함). 반환: [좌상, 우상, 우하, 좌하] 화면 좌표 */
  function quad3d({ cx = W / 2, cy = H / 2, w, h, rx = 0, ry = 0, rz = 0, z = 0, fov = 30 }) {
    const F = H / 2 / Math.tan(fov * Math.PI / 360), k = Math.PI / 180;
    const [sx, cxr, sy, cyr, sz, czr] = [Math.sin(rx * k), Math.cos(rx * k), Math.sin(ry * k), Math.cos(ry * k), Math.sin(rz * k), Math.cos(rz * k)];
    return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => {
      let X1 = x * czr - y * sz, Y1 = x * sz + y * czr, Z1 = 0;                 // rz
      let Y2 = Y1 * cxr - Z1 * sx, Z2 = Y1 * sx + Z1 * cxr;                    // rx
      const X3 = X1 * cyr + Z2 * sy, Z3 = -X1 * sy + Z2 * cyr;                  // ry
      const d = F / (F + Z3 + z); return [cx + X3 * d, cy + Y2 * d];
    });
  }
  // 단위 정사각형 → 사각형 p[4] 원근 변환(호모그래피)
  function homo(p) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p;
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    let a, b, d, e, g = 0, h = 0;
    if (Math.abs(dx3) < 1e-9 && Math.abs(dy3) < 1e-9) { a = x1 - x0; b = x3 - x0; d = y1 - y0; e = y3 - y0; }
    else { const den = dx1 * dy2 - dx2 * dy1; g = (dx3 * dy2 - dx2 * dy3) / den; h = (dx1 * dy3 - dx3 * dy1) / den; a = x1 - x0 + g * x1; b = x3 - x0 + h * x3; d = y1 - y0 + g * y1; e = y3 - y0 + h * y3; }
    return (u, v) => { const w = g * u + h * v + 1; return [(a * u + b * v + x0) / w, (d * u + e * v + y0) / w]; };
  }
  // 그림(캔버스)을 사각형 q에 원근으로 붙인다. 격자 칸마다 평행사변형으로 근사(칸이 작아 이음매·휘어짐이 보이지 않는다)
  function warp(c, img, q, cols = 24, rows = 16) {
    const iw = img.width, ih = img.height, M = homo(q), base = c.getTransform();
    const P = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) P.push(M(i / cols, j / rows));
    const cw = iw / cols, ch = ih / rows;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const p00 = P[j * (cols + 1) + i], p10 = P[j * (cols + 1) + i + 1], p01 = P[(j + 1) * (cols + 1) + i];
      const sw = Math.min(cw + 1, iw - i * cw), sh = Math.min(ch + 1, ih - j * ch);   // 1px 겹쳐 그려 틈을 막는다
      c.setTransform(base.multiply(new DOMMatrix([(p10[0] - p00[0]) / cw, (p10[1] - p00[1]) / cw, (p01[0] - p00[0]) / ch, (p01[1] - p00[1]) / ch, p00[0], p00[1]])));
      c.drawImage(img, i * cw, j * ch, sw, sh, 0, 0, sw, sh);
    }
    c.setTransform(base);
  }
  const quadPath = (c, q) => { c.beginPath(); c.moveTo(...q[0]); for (let i = 1; i < 4; i++) c.lineTo(...q[i]); c.closePath(); };
  // 떠 있는 화면 한 장: 그림자 → 화면 → 가장자리 빛·광택. o = quad3d 인자 + { shadow, glow(강조색 테두리 빛 0~1), sheen(광택 0~1), alpha }
  // 반환: { q(네 모서리), map(x, y) — 화면 그림 좌표(px) → 영상 좌표 }
  function screen(c, img, o) {
    const q = quad3d({ w: img.width * (o.scale ?? 1), h: img.height * (o.scale ?? 1), ...o }), M = homo(q);
    screenQuad(c, img, q, o);
    return { q, map: (x, y) => M(x / img.width, y / img.height) };
  }
  // 이미 구한 네 모서리 q에 화면 한 장을 붙인다(그림자·광택 포함). screen·plane3d가 쓴다
  function screenQuad(c, img, q, o) {
    const a = o.alpha ?? 1; if (a <= 0) return;
    c.save(); c.globalAlpha *= a;
    if (o.shadow !== 0) {                                   // 아래로 떨어지는 부드러운 그림자(보이는 크기에 비례)
      const ed = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) / 1200, sh = (o.shadow ?? 1) * ed;
      c.save(); c.filter = `blur(${Math.max(1, 40 * sh)}px)`; c.globalAlpha *= .55 * (o.shadow ?? 1); c.fillStyle = '#000';
      quadPath(c, q.map(([x, y]) => [x + 10 * sh, y + 40 * sh])); c.fill(); c.restore();
    }
    if (a < 1) {                                            // 반투명이면 칸 겹침이 격자무늬로 보이므로, 불투명하게 따로 붙인 뒤 한 번에 흐리게 얹는다
      const L = layer('ui-warp'); L.g.setTransform(c.getTransform()); warp(L.g, img, q, o.cols, o.rows);
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(L, 0, 0); c.restore();
    } else warp(c, img, q, o.cols, o.rows);
    if (o.glow) { c.save(); c.globalCompositeOperation = 'screen'; c.strokeStyle = S.accent; c.globalAlpha *= o.glow * .6; c.lineWidth = 2; c.filter = 'blur(6px)'; quadPath(c, q); c.stroke(); c.filter = 'none'; c.globalAlpha = a * o.glow * .5; c.lineWidth = 1; quadPath(c, q); c.stroke(); c.restore(); }
    if (o.sheen) {                                          // 위에서 비스듬히 지나가는 얇은 광택
      c.save(); quadPath(c, q); c.clip(); c.globalCompositeOperation = 'screen';
      const g = c.createLinearGradient(q[0][0], q[0][1], q[2][0], q[2][1]), t = o.sheenAt ?? .3;
      g.addColorStop(clamp(t - .12), 'rgba(255,255,255,0)'); g.addColorStop(clamp(t), `rgba(255,255,255,${.07 * o.sheen})`); g.addColorStop(clamp(t + .12), 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
    }
    c.restore();
  }

  /* ── 기기 틀(평면): 화면 안쪽은 draw(g, w, h)로 그린다(잘림 처리됨). 반환: 화면 칸 {x, y, w, h} ── */
  function laptop(c, x, y, w, draw) {                       // x, y = 화면 왼쪽 위, w = 화면 너비(16:10)
    const h = w * .625, bz = w * .018, r = w * .02;
    c.save();
    c.fillStyle = '#0a0d12'; rrect(c, x - bz, y - bz, w + bz * 2, h + bz * 2.4, r); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1.5; c.stroke();
    c.save(); rrect(c, x, y, w, h, r * .3); c.clip(); c.translate(x, y); draw(c, w, h); c.restore();
    const by = y + h + bz * 1.4, g = c.createLinearGradient(0, by, 0, by + w * .035);   // 키보드 쪽 몸체(앞에서 본 얇은 판)
    g.addColorStop(0, '#3a4350'); g.addColorStop(.4, '#232a33'); g.addColorStop(1, '#11151a');
    c.fillStyle = g; c.beginPath(); c.moveTo(x - w * .1, by); c.lineTo(x + w * 1.1, by); c.lineTo(x + w * 1.08, by + w * .03); c.quadraticCurveTo(x + w / 2, by + w * .04, x - w * .08, by + w * .03); c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,.5)'; rrect(c, x + w / 2 - w * .08, by, w * .16, w * .008, w * .004); c.fill();
    c.restore(); return { x, y, w, h };
  }
  function phone(c, x, y, h, draw) {                        // x, y = 화면 왼쪽 위, h = 화면 높이(9:19.5)
    const w = h / 2.1, bz = h * .016, r = h * .07;
    c.save();
    c.fillStyle = '#0a0d12'; rrect(c, x - bz, y - bz, w + bz * 2, h + bz * 2, r + bz); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 1.5; c.stroke();
    c.save(); rrect(c, x, y, w, h, r); c.clip(); c.translate(x, y); draw(c, w, h); c.restore();
    c.fillStyle = '#000'; rrect(c, x + w / 2 - w * .14, y + h * .014, w * .28, h * .032, h * .016); c.fill();   // 카메라 섬
    c.restore(); return { x, y, w, h };
  }
  // 창 틀: 둥근 판 + 위쪽 막대(점 3개, 제목). 반환: 안쪽 칸
  function windowFrame(c, x, y, w, h, title = '', r = 14) {
    c.fillStyle = S.surface; rrect(c, x, y, w, h, r); c.fill(); c.strokeStyle = S.stroke; c.lineWidth = 1; c.stroke();
    c.fillStyle = S.surface2; c.save(); rrect(c, x, y, w, h, r); c.clip(); c.fillRect(x, y, w, 40); c.restore();
    ['#ea777e', '#e5c07b', '#78d9bc'].forEach((col, i) => { c.fillStyle = col; c.globalAlpha = .8; c.beginPath(); c.arc(x + 22 + i * 18, y + 20, 5.5, 0, TAU); c.fill(); }); c.globalAlpha = 1;
    if (title) text(c, title, x + w / 2, y + 26, { size: 14, color: S.dim, align: 'center' });
    return { x, y: y + 40, w, h: h - 40 };
  }

  /* ── 글자 ── */
  function text(c, s, x, y, { size = 16, weight = 400, font = S.sans, color = S.fg, align = 'left', ls = 0, alpha = 1, base = 'alphabetic' } = {}) {
    c.font = `${weight} ${size}px ${font}`; c.letterSpacing = ls + 'px'; c.textAlign = align; c.textBaseline = base;
    const g0 = c.globalAlpha; c.globalAlpha = g0 * alpha; c.fillStyle = color; c.fillText(s, x, y); c.globalAlpha = g0; c.letterSpacing = '0px';
    return c.measureText(s).width;
  }
  // 타자: f0부터 cps(초당 글자)로 친 만큼의 글자. 한글은 음절 단위
  const typed = (s, f, f0, cps = 14) => { const g = chars(s), n = clamp(Math.floor((f - f0) * cps / FPS), 0, g.length); return g.slice(0, n).join(''); };
  const typeEnd = (s, f0, cps = 14) => f0 + chars(s).length * FPS / cps;    // 다 친 프레임
  // 깜빡이는 글자 커서(타자 중에는 늘 켜짐)
  function caret(c, x, y, h, f, typing = false, color = S.accent) { if (!typing && Math.floor(f / 16) % 2) return; c.fillStyle = color; c.fillRect(x + 2, y - h * .8, 2, h); }

  /* ── 커서 ── keys = [{f, x, y, click?}] 사이를 부드럽게(E.io) 이동. 반환 {x, y, press(0~1 눌림), click(클릭한 프레임 | null)} */
  function cursorAt(keys, f) {
    let i = 0; while (i < keys.length - 1 && f >= keys[i + 1].f) i++;
    const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)], p = b === a ? 0 : E.io(seg(f, a.f, b.f));
    // 곧게 가지 않고 살짝 휘어 간다(사람 손)
    const bend = Math.sin(p * Math.PI) * Math.hypot(b.x - a.x, b.y - a.y) * .08;
    const nx = -(b.y - a.y), ny = b.x - a.x, nl = Math.hypot(nx, ny) || 1;
    let click = null; for (const k of keys) if (k.click && f >= k.f) click = k.f;
    const press = click != null ? Math.max(0, 1 - Math.abs(f - click - 2) / 4) : 0;
    return { x: lerp(a.x, b.x, p) + nx / nl * bend, y: lerp(a.y, b.y, p) + ny / nl * bend, press, click };
  }
  function cursor(c, st, f, { scale = 1, alpha = 1 } = {}) {
    if (st.click != null) {                                  // 클릭 물결
      const t = (f - st.click) / 14; if (t >= 0 && t < 1) { c.strokeStyle = S.accent; c.globalAlpha = alpha * (1 - t) * .8; c.lineWidth = 2; c.beginPath(); c.arc(st.x, st.y, 8 + 34 * E.o3(t), 0, TAU); c.stroke(); c.globalAlpha = 1; }
    }
    c.save(); c.translate(st.x, st.y); c.scale(scale * (1 - st.press * .12), scale * (1 - st.press * .12)); c.globalAlpha = alpha;
    c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 26); c.lineTo(6.5, 20); c.lineTo(11, 30); c.lineTo(15, 28.5); c.lineTo(10.5, 18.5); c.lineTo(19, 18.5); c.closePath();
    c.fillStyle = '#fff'; c.fill(); c.shadowColor = 'transparent'; c.strokeStyle = '#111'; c.lineWidth = 1.4; c.stroke();
    c.restore();
  }

  /* ── 작은 부품 ── */
  // 체크 표시가 그려진다(p 0~1). 원 안
  function check(c, x, y, r, p, col = S.accent) {
    if (p <= 0) return; c.fillStyle = col; c.globalAlpha = clamp(p * 3) * .18; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.globalAlpha = 1;
    c.strokeStyle = col; c.lineWidth = r * .18; c.lineCap = 'round'; c.lineJoin = 'round';
    const pts = [[x - r * .42, y + r * .02], [x - r * .1, y + r * .32], [x + r * .45, y - r * .3]], L1 = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]), L2 = Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]);
    const d = E.o3(p) * (L1 + L2); c.beginPath(); c.moveTo(...pts[0]);
    if (d <= L1) c.lineTo(lerp(pts[0][0], pts[1][0], d / L1), lerp(pts[0][1], pts[1][1], d / L1)); else { c.lineTo(...pts[1]); c.lineTo(lerp(pts[1][0], pts[2][0], (d - L1) / L2), lerp(pts[1][1], pts[2][1], (d - L1) / L2)); }
    c.stroke(); c.lineCap = 'butt';
  }
  function spinner(c, x, y, r, f, col = S.accent) { c.strokeStyle = col; c.lineWidth = r * .2; c.lineCap = 'round'; const a = f * .22; c.beginPath(); c.arc(x, y, r, a, a + 4.2); c.stroke(); c.lineCap = 'butt'; }
  // 진행 막대: p 0~1, 채워진 쪽 위로 빛이 훑고 지나간다
  function bar(c, x, y, w, h, p, f) {
    c.fillStyle = S.surface2; rrect(c, x, y, w, h, h / 2); c.fill();
    if (p <= 0) return; const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, S.accent); g.addColorStop(1, '#8fb4f0');
    c.save(); rrect(c, x, y, w * clamp(p), h, h / 2); c.clip(); c.fillStyle = g; c.fillRect(x, y, w, h);
    const sx = x + ((f % 54) / 54) * (w * p + 200) - 100, sg = c.createLinearGradient(sx - 60, 0, sx + 60, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(.5, 'rgba(255,255,255,.5)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sg; c.fillRect(x, y, w, h); c.restore();
  }
  // 둥근 칩(글자 + 선택적 앞 점). 반환: 너비
  function chip(c, x, y, s, { size = 15, pad = 14, h = size * 2.1, fill = S.surface2, stroke = S.stroke, color = S.fg, dot = null, weight = 500, alpha = 1 } = {}) {
    c.font = `${weight} ${size}px ${S.sans}`; const tw = c.measureText(s).width, w = tw + pad * 2 + (dot ? size * .9 : 0);
    const g0 = c.globalAlpha; c.globalAlpha = g0 * alpha;
    c.fillStyle = fill; rrect(c, x, y, w, h, h / 2); c.fill(); if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1; c.stroke(); }
    if (dot) { c.fillStyle = dot; c.beginPath(); c.arc(x + pad + size * .25, y + h / 2, size * .25, 0, TAU); c.fill(); }
    c.globalAlpha = g0; text(c, s, x + pad + (dot ? size * .9 : 0), y + h / 2 + size * .36, { size, weight, color, alpha });
    return w;
  }
  // 말풍선. side 'right' = 사용자(강조색 옅은 바탕), 'left' = 비서. p = 등장(아래에서 떠오름). 반환: 높이
  function bubble(c, x, y, s, { maxW = 560, size = 17, side = 'right', p = 1 } = {}) {
    if (p <= 0) return 0; c.font = `400 ${size}px ${S.sans}`;
    const lines = []; let cur = ''; for (const ch of chars(s)) { if (c.measureText(cur + ch).width > maxW - 40 && cur) { lines.push(cur); cur = ch; } else cur += ch; } lines.push(cur);
    const w = Math.max(...lines.map(l => c.measureText(l).width)) + 40, h = lines.length * size * 1.5 + 26, bx = side === 'right' ? x - w : x;
    c.save(); c.globalAlpha *= E.o3(p); c.translate(0, (1 - E.o3(p)) * 16);
    c.fillStyle = side === 'right' ? 'rgba(120,217,188,.14)' : S.surface2; rrect(c, bx, y, w, h, 20); c.fill();
    c.strokeStyle = side === 'right' ? 'rgba(120,217,188,.35)' : S.stroke; c.lineWidth = 1; c.stroke();
    lines.forEach((l, i) => text(c, l, bx + 20, y + 13 + size * 1.15 + i * size * 1.5, { size }));
    c.restore(); return h;
  }
  // 알림(토스트): 위에서 내려와 머문다
  function toast(c, x, y, s, p, { icon = true } = {}) {
    if (p <= 0) return; c.save(); c.globalAlpha *= clamp(p * 2); c.translate(0, (1 - E.back(clamp(p))) * -40);
    c.font = `600 18px ${S.sans}`; const w = c.measureText(s).width + (icon ? 76 : 44);
    c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 30; c.shadowOffsetY = 12; c.fillStyle = S.surface2; rrect(c, x - w / 2, y, w, 56, 28); c.fill(); c.shadowColor = 'transparent';
    c.strokeStyle = 'rgba(120,217,188,.4)'; c.lineWidth = 1; c.stroke();
    if (icon) check(c, x - w / 2 + 32, y + 28, 13, 1);
    text(c, s, x - w / 2 + (icon ? 56 : 22), y + 34, { size: 18, weight: 600 }); c.restore();
  }

  /* ── 캐릭터 그림(스프라이트) ──
     img를 발 밑 가운데(x, y) 기준으로 그린다. pop(0~1) = 튀어나오며 등장, breathe = 숨쉬기 들썩임(f 기준), flip = 좌우 반전 */
  function sprite(c, img, x, y, { scale = 1, pop = 1, f = 0, breathe = 1, flip = false, alpha = 1, shadow = .35 } = {}) {
    if (!img || pop <= 0) return; const w = img.width * scale, h = img.height * scale, s = E.back(clamp(pop), 2.2);
    const br = 1 + Math.sin(f / FPS * TAU * .45) * .012 * breathe;
    if (shadow) { c.save(); c.globalAlpha *= alpha * shadow * clamp(pop * 2); c.fillStyle = '#000'; c.filter = 'blur(6px)'; c.beginPath(); c.ellipse(x, y - 2, w * .32 * s, 9 * scale, 0, 0, TAU); c.fill(); c.restore(); }
    c.save(); c.globalAlpha *= alpha * clamp(pop * 3); c.translate(x, y); c.scale((flip ? -1 : 1) * s * (2 - br), s * br);
    c.imageSmoothingQuality = 'high'; c.drawImage(img, -w / 2, -h, w, h); c.restore();
  }
  // 걷기 그림 고르기: frames = [img0..], 박 격자에 맞춰 반 박마다 한 장(div=2)
  const cycle = (frames, f, G, div = 2) => frames[((Math.floor(G.K(f) * div) % frames.length) + frames.length) % frames.length];

  /* ── 배경 ── 앱 같은 어두운 바탕 + 크게 흐린 빛 번짐 3개 + 반짝이는 별 */
  function aurora(c, f, { blobs = [['#78d9bc', .08, .06, .38], ['#8fb4f0', .8, .18, .34], ['#d9a687', .45, .95, .4, .12]], alpha = .22, bg = S.bg, drift = 1 } = {}) {
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    blobs.forEach(([col, bx, by, r, a = alpha], i) => {
      const t = f / FPS / 22 * TAU + i * 2.1, x = (bx + Math.sin(t) * .04 * drift) * W, y = (by + Math.cos(t * .8) * .05 * drift) * H, rr = r * W * .62;
      const g = c.createRadialGradient(x + rr * .5, y + rr * .5, 0, x + rr * .5, y + rr * .5, rr);
      const [R, Gc, B] = [1, 3, 5].map(k => parseInt(col.slice(k, k + 2), 16));
      g.addColorStop(0, `rgba(${R},${Gc},${B},${a * 1.4})`); g.addColorStop(.5, `rgba(${R},${Gc},${B},${a * .55})`); g.addColorStop(1, `rgba(${R},${Gc},${B},0)`);
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    });
  }
  function stars(c, f, { n = 70, seed = 0, alpha = 1, par = [0, 0] } = {}) {
    for (let i = 0; i < n; i++) {
      const x = ((rnd(i, seed + 1) * W + par[0] * (rnd(i, seed + 4) + .3)) % W + W) % W, y = ((rnd(i, seed + 2) * H + par[1] * (rnd(i, seed + 4) + .3)) % H + H) % H;
      const tw = .35 + .65 * Math.pow(.5 + .5 * Math.sin(f / FPS * (1 + rnd(i, seed + 3) * 2.5) + i), 3), r = .8 + rnd(i, seed + 5) * 1.6;
      c.globalAlpha = alpha * tw * (.4 + .6 * rnd(i, seed + 6)); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
  }

  /* ── 원테이크용 3D 카메라 ──
     세계 좌표: x 오른쪽, y 아래(캔버스와 같음), z 안쪽(카메라에서 멀어지는 쪽). 앱 화면 1px = 세계 1.
     cam = camAt(keys, f): 키 사이를 하나의 매끄러운 곡선(에르미트·캣멀롬)으로 잇는다 → 키에서 멈추지 않는다.
     키 = { f, tgt:[x,y,z], dist(바라보는 점까지 거리), yaw(좌우 도), pitch(위아래 도, +면 내려다봄), roll(도), fov }
     거리는 로그로 보간한다 → 아주 멀리서 아주 가까이(버튼 속으로) 들어가도 속도가 고르다. */
  function camAt(keys, f) {
    const val = k => [...k.tgt, Math.log(k.dist), k.yaw || 0, k.pitch || 0, k.roll || 0, k.fov || 30];
    const n = keys.length; let i = 0; while (i < n - 2 && f >= keys[i + 1].f) i++;
    const k0 = keys[i], k1 = keys[i + 1] || k0, t0 = k0.f, t1 = k1.f, dt = Math.max(1e-6, t1 - t0), u = clamp((f - t0) / dt);
    const V = keys.map(val), slope = j => { const a = Math.max(0, j - 1), b = Math.min(n - 1, j + 1); return V[j].map((_, d) => (V[b][d] - V[a][d]) / Math.max(1e-6, keys[b].f - keys[a].f)); };
    const m0 = slope(i), m1 = slope(Math.min(n - 1, i + 1)), u2 = u * u, u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
    const v = V[i].map((a, d) => h00 * a + h10 * dt * m0[d] + h01 * V[Math.min(n - 1, i + 1)][d] + h11 * dt * m1[d]);
    return cam3d({ tgt: v.slice(0, 3), dist: Math.exp(v[3]), yaw: v[4], pitch: v[5], roll: v[6], fov: v[7] });
  }
  function cam3d({ tgt, dist, yaw = 0, pitch = 0, roll = 0, fov = 30 }) {
    const k = Math.PI / 180, F = H / 2 / Math.tan(fov * k / 2);
    const fw = [Math.sin(yaw * k) * Math.cos(pitch * k), Math.sin(pitch * k), Math.cos(yaw * k) * Math.cos(pitch * k)];
    const pos = tgt.map((t, d) => t - fw[d] * dist);
    const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nz = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
    let rt = nz(cr([0, 1, 0], fw)), dn = cr(fw, rt);
    const cs = Math.cos(roll * k), sn = Math.sin(roll * k); [rt, dn] = [rt.map((x, d) => x * cs + dn[d] * sn), dn.map((x, d) => x * cs - rt[d] * sn)];
    const near = dist * .02;
    // 세계 점 → [화면 x, 화면 y, 깊이, 배율]. 카메라 뒤(가까운 면 앞)면 null
    const project = p => { const d = [p[0] - pos[0], p[1] - pos[1], p[2] - pos[2]], z = d[0] * fw[0] + d[1] * fw[1] + d[2] * fw[2]; if (z < near) return null; const s = F / z; return [W / 2 + (d[0] * rt[0] + d[1] * rt[1] + d[2] * rt[2]) * s, H / 2 + (d[0] * dn[0] + d[1] * dn[1] + d[2] * dn[2]) * s, z, s]; };
    return { pos, fw, rt, dn, F, dist, near, project };
  }
  // 세계 속 판 한 장(앱 화면·카드). o = { pos:[x,y,z] 가운데, w, h(세계 크기), rot:[rx,ry,rz] 도, alpha, shadow, glow, sheen, clip(c) 화면 잘림 }
  // 반환: map(px, py) — 그림 좌표 → 화면 좌표(설명선·커서용). 카메라 뒤로 넘어가는 판은 그리지 않는다
  function plane3d(c, cam, img, o) {
    const [rx, ry, rz] = (o.rot || [0, 0, 0]).map(a => a * Math.PI / 180), w = o.w ?? img.width, h = o.h ?? img.height;
    const corners = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => {
      let X1 = x * Math.cos(rz) - y * Math.sin(rz), Y1 = x * Math.sin(rz) + y * Math.cos(rz), Z1 = 0;
      const Y2 = Y1 * Math.cos(rx) - Z1 * Math.sin(rx), Z2 = Y1 * Math.sin(rx) + Z1 * Math.cos(rx);
      const X3 = X1 * Math.cos(ry) + Z2 * Math.sin(ry), Z3 = -X1 * Math.sin(ry) + Z2 * Math.cos(ry);
      return cam.project([o.pos[0] + X3, o.pos[1] + Y2, o.pos[2] + Z3]);
    });
    if (corners.some(p => !p)) return null;
    const q = corners.map(p => [p[0], p[1]]), M = homo(q), map = (x, y) => M(x / img.width, y / img.height);
    const xs = q.map(p => p[0]), ys = q.map(p => p[1]);
    if (Math.max(...xs) < -50 || Math.min(...xs) > W + 50 || Math.max(...ys) < -50 || Math.min(...ys) > H + 50 || (o.alpha ?? 1) <= 0) return { q, map };
    const edge = Math.max(Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]));
    const cells = Math.round(clamp(edge / 70, 2, 24));                                  // 작게 보이면 칸 수를 줄여 빠르게
    c.save(); if (o.clip) o.clip(c);
    screenQuad(c, img, q, { ...o, cols: cells, rows: Math.max(2, Math.round(cells * .66)) });
    c.restore(); return { q, map };
  }
  // 세계 속 글자(키네틱 타이포). 판에 붙이지 않고 글자마다 원근 투영해 직접 그린다 → 커져도 선명하다.
  // pos = 글줄 기준점(align에 따라 왼쪽/가운데), size = 세계 크기. anim(i, n) → { p(0~1 등장), dy(세계 단위), scale, blur(px) }
  function word3d(c, cam, str, pos, size, { weight = 700, font = S.sans, color = S.fg, align = 'center', ls = 0, alpha = 1, anim = null } = {}) {
    const fnt = `${weight} 100px ${font}`, G = glyphs(str, fnt, ls), k = size / 100, x0 = align === 'center' ? -G.w / 2 : align === 'right' ? -G.w : 0;
    c.save(); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = color;
    G.g.forEach((g, i) => {
      if (g.ch === ' ') return; const a = anim ? anim(i, G.g.length) : { p: 1 }, p = clamp(a.p ?? 1); if (p <= 0) return;
      const P = cam.project([pos[0] + (x0 + g.x + g.w / 2) * k, pos[1] + (a.dy || 0) * k, pos[2]]); if (!P) return;
      const s = P[3] * k * (a.scale ?? 1); if (s * 100 < 2) return;
      c.globalAlpha = alpha * p; c.font = `${weight} ${100 * s}px ${font}`;
      c.filter = a.blur > .3 ? `blur(${a.blur}px)` : 'none'; c.fillText(g.ch, P[0], P[1]);
    });
    c.filter = 'none'; c.restore();
  }

  return { set: o => Object.assign(S, o), S, quad3d, camAt, cam3d, plane3d, word3d, homo, warp, screen, laptop, phone, windowFrame, text, typed, typeEnd, caret, cursorAt, cursor, check, spinner, bar, chip, bubble, toast, sprite, cycle, aurora, stars };
})();
