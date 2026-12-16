// 전환(TR)과 카메라(CAM) 모음 — engine.js 다음에 불러 쓴다. Canvas 2D만 쓴다(셰이더 없음).
//
// 전환 부르는 법:  TR.iris(c, p, drawPrev, drawNext, { w, h, ... })
//   p         진행률 0~1 (예: seg(f, 시작프레임, 끝프레임)). p<=0이면 앞 장면만, p>=1이면 다음 장면만 정확히 그린다
//   drawPrev  c => { 앞 장면 한 장을 (0,0)~(w,h)에 그린다 }      drawNext도 같다
//   o.w, o.h  장면 크기. 기본 W×H(1920×1080). 갤러리 칸처럼 작은 틀에서는 그 크기를 준다
//   o.ease    진행 곡선을 바꾸고 싶을 때(E.io, E.o3 …). 전환마다 기본값이 다르다
// 이름으로 부르기: TR.run('iris', c, p, a, b, o)   /   전체 이름: TR.list
// 장면을 통째로 옮기거나 자르는 전환은 layer('tr-a'), layer('tr-b')에 한 번 그려 놓고 쓴다(반투명이 겹쳐 비치지 않게).
//   → drawPrev/drawNext 안에서 다시 TR을 부르면(전환 속 전환) 같은 임시 캔버스를 덮어쓰니 피한다.
// 참고한 기법(코드는 새로 씀): gl-transitions·HyperFrames·Motion Canvas의 전환 분류, every-frame-is-code의 전환 수치,
//   그리고 행사 영상 작업에서 쓴 원테이크 이음(확대 통과, 카메라 따라가기, 물체로 덮기, 필름 띠, 타일 뒤집기).
(function () {
  const T = {}, list = [];
  const DARK = [22, 17, 21], WHITE = [255, 252, 246], OV = 2;   // OV: 맞닿은 조각끼리 겹쳐 그리는 폭(실금 방지)
  const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  const frame = (c, fn) => { c.save(); fn(c); c.restore(); };
  // 장면을 임시 캔버스에 한 장 그려 돌려준다
  const grab = (name, fn, w, h) => { const L = layer(name, w, h); L.g.save(); fn(L.g); L.g.restore(); return L; };
  // 장면을 (x,y)로 옮겨 제 틀 안에만 그린다
  const put = (c, fn, x, y, w, h) => { c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); fn(c); c.restore(); };
  // 화면 픽셀 경계에 맞춘 값(두 장면이 맞닿는 선에 실금이 생기지 않게). ax: 0 = 가로, 1 = 세로
  const sn = (c, v, ax = 0) => { const m = c.getTransform(), k = Math.abs(ax ? m.d : m.a); return k > 1e-6 && !m.b && !m.c ? Math.round(v * k) / k : v; };
  const far = (x, y, w, h) => Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y));
  const late = (p, d, st) => clamp(p * (1 + st) - d * st);        // d(0~1)만큼 늦게 출발하는 진행률. st = 시차의 크기
  function def(name, fn) {
    list.push(name);
    T[name] = (c, p, a, b, o = {}) => {
      const w = o.w || W, h = o.h || H;
      if (!(p > 0)) return frame(c, a); if (p >= 1) return frame(c, b);
      c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip(); fn(c, p, a, b, o, w, h); c.restore();
    };
  }
  // 반평면 경로: deg 방향으로 나아가는 직선의 '지나온 쪽'. q = 0~1(지나온 비율). beginPath()와 clip()은 부르는 쪽에서
  function half(c, w, h, deg, q) {
    const an = deg * Math.PI / 180, ext = (Math.abs(Math.cos(an)) * w + Math.abs(Math.sin(an)) * h) / 2, R = Math.hypot(w, h);
    const m = c.getTransform(); c.translate(w / 2, h / 2); c.rotate(an); c.rect(-R, -R, R - ext + q * 2 * ext, 2 * R); c.setTransform(m);
  }

  /* ───────── 기본 ───────── */
  // fade: 겹쳐 넘어가기. 가장 무난하지만 이것만 쓰면 슬라이드 쇼가 된다
  def('fade', (c, p, a, b, o, w, h) => { frame(c, a); const B = grab('tr-b', b, w, h); c.globalAlpha *= (o.ease || E.s)(p); c.drawImage(B, 0, 0); });
  // dip: 한 색으로 잠겼다가 나온다. o.col(기본 어두운 색), o.hold = 색만 보이는 비율(0.1). 장(章)이 바뀔 때
  def('dip', (c, p, a, b, o, w, h) => {
    const hold = o.hold ?? .1, q = p < .5 ? seg(p, 0, .5 - hold / 2) : 1 - seg(p, .5 + hold / 2, 1);
    frame(c, p < .5 ? a : b); c.globalAlpha *= E.s(q); c.fillStyle = rgba(o.col || DARK); c.fillRect(0, 0, w, h);
  });
  // flashCut: 짧게 번쩍하고 바뀐다. o.cut = 바뀌는 시점(0.3), o.amt = 가장 밝을 때 세기(0.9), o.col. 남발 금지(1초에 3번 이하)
  def('flashCut', (c, p, a, b, o, w, h) => {
    const cut = o.cut ?? .3, al = p < cut ? E.i2(p / cut) : 1 - E.o2((p - cut) / (1 - cut));
    frame(c, p < cut ? a : b); c.globalAlpha *= al * (o.amt ?? .9); c.fillStyle = rgba(o.col || WHITE); c.fillRect(0, 0, w, h);
  });
  // push: 다음 장면이 앞 장면을 밀어낸다. o.dir = 'left'(기본)|'right'|'up'|'down'(움직이는 방향), o.tilt = 기울기(rad, 예 .03), o.bg
  def('push', (c, p, a, b, o, w, h) => {
    const [dx, dy] = DIRS[o.dir || 'left'], e = (o.ease || E.io5)(p), tilt = (o.tilt || 0) * Math.sin(Math.PI * p);
    if (tilt) {
      c.fillStyle = rgba(o.bg || DARK); c.fillRect(0, 0, w, h);
      c.translate(w / 2, h / 2); c.rotate(tilt * (dx || dy)); c.scale(1 - Math.abs(tilt) * 1.2, 1 - Math.abs(tilt) * 1.2); c.translate(-w / 2, -h / 2);
    }
    const ox = sn(c, dx * e * w, 0), oy = sn(c, dy * e * h, 1);
    put(c, a, ox, oy, w, h); put(c, b, ox - dx * w, oy - dy * h, w, h);
  });
  // slideOver: 다음 장면이 위로 덮으며 들어온다(앞 장면은 조금만 밀리고 어두워진다). o.dir, o.shift = 앞 장면이 밀리는 비율(0.25)
  def('slideOver', (c, p, a, b, o, w, h) => {
    const [dx, dy] = DIRS[o.dir || 'left'], e = (o.ease || E.o5)(p), sh = o.shift ?? .25;
    put(c, a, dx * e * w * sh, dy * e * h * sh, w, h);
    c.fillStyle = rgba(DARK, .4 * e); c.fillRect(0, 0, w, h);
    const bx = sn(c, -dx * (1 - e) * w, 0), by = sn(c, -dy * (1 - e) * h, 1), S = 60 * (w / 1920 + .5);
    const g = dx ? c.createLinearGradient(dx < 0 ? bx : bx + w, 0, dx < 0 ? bx - S : bx + w + S, 0) : c.createLinearGradient(0, dy < 0 ? by : by + h, 0, dy < 0 ? by - S : by + h + S);
    g.addColorStop(0, rgba(DARK, .35 * (1 - e * e))); g.addColorStop(1, rgba(DARK, 0)); c.fillStyle = g; c.fillRect(0, 0, w, h);
    put(c, b, bx, by, w, h);
  });
  // elasticPush: 밀고 들어온 장면이 살짝 지나쳤다 돌아온다(늘어났다 줄어드는 것으로 표현). o.dir, o.over = 지나침(1.4)
  def('elasticPush', (c, p, a, b, o, w, h) => {
    const [dx, dy] = DIRS[o.dir || 'left'], e = E.back(E.io2(p), o.over ?? 1.4), ec = Math.min(e, 1), ov = Math.max(0, e - 1);
    const ox = sn(c, dx * ec * w, 0), oy = sn(c, dy * ec * h, 1);
    if (ec < 1) put(c, a, ox, oy, w, h);
    c.save(); const ax = dx < 0 ? w : 0, ay = dy < 0 ? h : 0;
    c.translate(ax, ay); c.scale(1 + ov * Math.abs(dx), 1 + ov * Math.abs(dy)); c.translate(-ax, -ay);
    put(c, b, ox - dx * w, oy - dy * h, w, h); c.restore();
  });
  // squeeze: 앞 장면이 한쪽으로 눌려 사라지고 다음 장면이 펴진다. o.vertical
  def('squeeze', (c, p, a, b, o, w, h) => {
    const e = (o.ease || E.io5)(p), v = !!o.vertical, L = v ? h : w, m = sn(c, (1 - e) * L, v ? 1 : 0);
    if (m > .01) { c.save(); c.scale(v ? 1 : m / L, v ? m / L : 1); a(c); c.restore(); }
    if (L - m > .01) { c.save(); c.translate(v ? 0 : m, v ? m : 0); c.scale(v ? 1 : (L - m) / L, v ? (L - m) / L : 1); b(c); c.restore(); }
  });
  // whip: 휙 돌리는 팬(잔상으로 번진다). o.dir, o.samples = 잔상 수(12), o.spread = 번지는 폭(0.25)
  def('whip', (c, p, a, b, o, w, h) => {
    const [dx, dy] = DIRS[o.dir || 'left'], e = (o.ease || E.io5)(p), n = o.samples || 12, sp = (o.spread ?? .25) * Math.sin(Math.PI * p);
    const A = grab('tr-a', a, w, h), B = grab('tr-b', b, w, h), g0 = c.globalAlpha;
    for (let k = 0; k < n; k++) {
      const q = clamp(e + (k / (n - 1) - .5) * sp); c.globalAlpha = g0 / (k + 1);
      c.drawImage(A, dx * q * w, dy * q * h); c.drawImage(B, dx * (q - 1) * w, dy * (q - 1) * h);
    }
  });
  // blurThrough: 흐려지며 넘어갔다가 다시 또렷해진다(초점 이동 느낌). o.blur = 가장 흐릴 때 px(14)
  def('blurThrough', (c, p, a, b, o, w, h) => {
    const bl = o.blur ?? 14, A = grab('tr-a', a, w, h), B = grab('tr-b', b, w, h);
    const one = (im, blur, sc, al) => {
      c.save(); c.globalAlpha *= al; if (blur > .3) c.filter = `blur(${blur.toFixed(2)}px)`;
      c.translate(w / 2, h / 2); c.scale(sc, sc); c.drawImage(im, -w / 2, -h / 2); c.restore();
    };
    const qa = seg(p, 0, .6), qb = seg(p, .4, 1);
    one(A, bl * qa, 1 + .08 * qa, 1); one(B, bl * (1 - qb), 1.08 - .08 * qb, E.s(seg(p, .25, .75)));
  });

  /* ───────── 닦아내기·가리개 ───────── */
  // wipe: 직선이 지나가며 바뀐다. o.angle = 진행 방향(도, 0 = 왼→오, 90 = 위→아래, 20 = 비스듬히), o.feather = 경계 번짐 px(0 = 또렷)
  def('wipe', (c, p, a, b, o, w, h) => {
    const deg = o.angle ?? 0, fe = o.feather ?? 0, e = (o.ease || E.io)(p); frame(c, a);
    if (!fe) { c.beginPath(); half(c, w, h, deg, e); c.clip(); frame(c, b); return; }
    const B = grab('tr-b', b, w, h), g = B.g, an = deg * Math.PI / 180, dx = Math.cos(an), dy = Math.sin(an);
    const ext = (Math.abs(dx) * w + Math.abs(dy) * h) / 2, s = lerp(-ext - fe, ext, e);
    const gr = g.createLinearGradient(w / 2 + dx * s, h / 2 + dy * s, w / 2 + dx * (s + fe), h / 2 + dy * (s + fe));
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = gr; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
    c.drawImage(B, 0, 0);
  });
  // panelWipe: 색 띠가 먼저 지나가고 다음 장면이 뒤따른다. o.cols = 띠 색 배열, o.angle(기본 -14), o.lag = 띠 사이 시차(0.12)
  def('panelWipe', (c, p, a, b, o, w, h) => {
    const cols = o.cols || [[232, 96, 62], [246, 190, 60]], n = cols.length, lag = o.lag ?? .12, deg = o.angle ?? -14; frame(c, a);
    for (let j = 0; j <= n; j++) {
      const q = E.io5(clamp((p - j * lag) / (1 - n * lag))); if (q <= 0) continue;
      c.save(); c.beginPath(); half(c, w, h, deg, q); c.clip();
      if (j < n) { c.fillStyle = rgba(cols[j]); c.fillRect(0, 0, w, h); } else frame(c, b);
      c.restore();
    }
  });
  // blinds: 블라인드 살이 차례로 열린다. o.n = 살 수(8), o.vertical, o.stagger = 시차(0.4)
  def('blinds', (c, p, a, b, o, w, h) => {
    const n = o.n || 8, v = !!o.vertical, st = o.stagger ?? .4, s = (v ? w : h) / n; frame(c, a); c.beginPath();
    for (let i = 0; i < n; i++) {
      const q = E.io(late(p, i / Math.max(1, n - 1), st)); if (q <= 0) continue; const z = s * q + (q >= 1 ? OV : 0);
      v ? c.rect(i * s, 0, z, h) : c.rect(0, i * s, w, z);
    }
    c.clip(); frame(c, b);
  });
  // comb: 빗살처럼 줄마다 반대 방향으로 밀려 나간다. o.n = 줄 수(10), o.vertical
  def('comb', (c, p, a, b, o, w, h) => {
    const n = o.n || 10, v = !!o.vertical, e = (o.ease || E.io5)(p), A = grab('tr-a', a, w, h), B = grab('tr-b', b, w, h), L = v ? w : h;
    for (let i = 0; i < n; i++) {
      const d = i % 2 ? 1 : -1, s0 = Math.round(i * L / n), s1 = Math.round((i + 1) * L / n), z = s1 - s0, zz = Math.min(z + OV, L - s0);
      if (v) { c.drawImage(A, s0, 0, zz, h, s0, d * e * h, zz, h); c.drawImage(B, s0, 0, zz, h, s0, d * (e - 1) * h, zz, h); }
      else { c.drawImage(A, 0, s0, w, zz, d * e * w, s0, w, zz); c.drawImage(B, 0, s0, w, zz, d * (e - 1) * w, s0, w, zz); }
    }
  });
  // doors: 앞 장면이 가운데에서 갈라져 양쪽으로 열린다. o.vertical = 위아래로, o.zoom = 다음 장면이 들어올 때 확대(1.08)
  def('doors', (c, p, a, b, o, w, h) => {
    const e = (o.ease || E.io5)(p), v = !!o.vertical, z = lerp(o.zoom ?? 1.08, 1, E.o3(p)), A = grab('tr-a', a, w, h);
    c.save(); c.translate(w / 2, h / 2); c.scale(z, z); c.translate(-w / 2, -h / 2); b(c); c.restore();
    c.fillStyle = rgba(DARK, .3 * (1 - e)); c.fillRect(0, 0, w, h);
    if (v) { c.drawImage(A, 0, 0, w, h / 2, 0, -e * h / 2, w, h / 2); c.drawImage(A, 0, h / 2, w, h / 2, 0, h / 2 + e * h / 2, w, h / 2); }
    else { c.drawImage(A, 0, 0, w / 2, h, -e * w / 2, 0, w / 2, h); c.drawImage(A, w / 2, 0, w / 2, h, w / 2 + e * w / 2, 0, w / 2, h); }
  });
  // shutter: 위아래 판이 닫혔다 열린다(닫힌 순간 바뀜). o.col, o.vertical = 좌우에서
  def('shutter', (c, p, a, b, o, w, h) => {
    const q = p < .5 ? E.i3(clamp(p / .45)) : 1 - E.o3(clamp((p - .55) / .45)), v = !!o.vertical;
    frame(c, p < .5 ? a : b); c.fillStyle = rgba(o.col || DARK);
    if (v) { c.fillRect(0, 0, w / 2 * q, h); c.fillRect(w - w / 2 * q, 0, w / 2 * q + 1, h); }
    else { c.fillRect(0, 0, w, h / 2 * q); c.fillRect(0, h - h / 2 * q, w, h / 2 * q + 1); }
  });
  // clock: 시곗바늘처럼 돌며 닦는다. o.x, o.y = 중심, o.start = 시작 각(도, 기본 -90 = 12시), o.ccw
  def('clock', (c, p, a, b, o, w, h) => {
    const x = o.x ?? w / 2, y = o.y ?? h / 2, s0 = (o.start ?? -90) * Math.PI / 180, e = (o.ease || E.io)(p), R = far(x, y, w, h) + 2;
    frame(c, a); c.beginPath(); c.moveTo(x, y); c.arc(x, y, R, s0, s0 + (o.ccw ? -1 : 1) * e * TAU, !!o.ccw); c.closePath(); c.clip(); frame(c, b);
  });
  // iris: 한 점에서 원이 열리며 다음 장면이 나온다. o.x, o.y = 원의 중심(앞 장면의 물체 자리에 두면 이어진다), o.ring = 테두리 굵기 px, o.ringCol
  def('iris', (c, p, a, b, o, w, h) => {
    const x = o.x ?? w / 2, y = o.y ?? h / 2, r = (far(x, y, w, h) + 2) * (o.ease || E.io)(p);
    frame(c, a); c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); frame(c, b); c.restore();
    if (o.ring) { c.strokeStyle = rgba(o.ringCol || WHITE); c.lineWidth = o.ring * (1 - p) + .01; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); }
  });
  // irisClose: 원이 한 점으로 닫혔다가 다른 점에서 열린다. o.x,o.y = 닫히는 점, o.x2,o.y2 = 열리는 점, o.col = 바깥 색, o.dot = 닫혔을 때 남는 점 반지름
  def('irisClose', (c, p, a, b, o, w, h) => {
    const x = o.x ?? w / 2, y = o.y ?? h / 2, x2 = o.x2 ?? x, y2 = o.y2 ?? y, dot = o.dot || 0;
    c.fillStyle = rgba(o.col || DARK); c.fillRect(0, 0, w, h); c.beginPath();
    if (p < .5) { c.arc(x, y, lerp(far(x, y, w, h) + 2, dot, E.io(p * 2)), 0, TAU); c.clip(); frame(c, a); }
    else { c.arc(x2, y2, lerp(dot, far(x2, y2, w, h) + 2, E.io(p * 2 - 1)), 0, TAU); c.clip(); frame(c, b); }
  });
  // diamond: 마름모가 열린다. o.x, o.y
  def('diamond', (c, p, a, b, o, w, h) => {
    const x = o.x ?? w / 2, y = o.y ?? h / 2, d = (Math.max(x, w - x) + Math.max(y, h - y) + 2) * (o.ease || E.io)(p);
    frame(c, a); c.beginPath(); c.moveTo(x, y - d); c.lineTo(x + d, y); c.lineTo(x, y + d); c.lineTo(x - d, y); c.closePath(); c.clip(); frame(c, b);
  });
  // shape: 별·하트 모양이 커지며 열린다. o.shape = 'star'(기본)|'heart', o.x, o.y, o.rot = 돌아가는 양(rad)
  def('shape', (c, p, a, b, o, w, h) => {
    const x = o.x ?? w / 2, y = o.y ?? h / 2, e = (o.ease || E.io)(p), R = far(x, y, w, h) + 2;
    frame(c, a); c.beginPath();
    if (o.shape === 'heart') {
      const u = R / 7.5 * e;
      for (let i = 0; i <= 60; i++) { const t = i / 60 * TAU, s = Math.sin(t); c.lineTo(x + 16 * s * s * s * u, y - (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 3) * u); }
    } else {
      const r = R / .44 * e, rot = -Math.PI / 2 + (o.rot ?? .6) * (1 - e);
      for (let i = 0; i < 10; i++) { const an = rot + i * Math.PI / 5, rr = i % 2 ? r * .5 : r; c.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); }
    }
    c.closePath(); c.clip(); frame(c, b);
  });
  // 칸 단위 전환의 공통 몸통. dly(i, cols, rows) = 칸 i가 바뀌는 순서(클수록 늦다), mode = 'fade' 서서히 | 'grow' 칸 가운데서 커짐
  function cells(c, p, a, b, o, w, h, dly, mode, defCols, defDur) {
    const cols = o.cols || defCols, rows = o.rows || Math.max(1, Math.round(cols * h / w)), n = cols * rows, dur = o.dur ?? defDur, d = [];
    let mx = 1e-9; for (let i = 0; i < n; i++) { d[i] = dly(i, cols, rows); if (d[i] > mx) mx = d[i]; }
    const X0 = k => Math.round(k * w / cols), Y0 = k => Math.round(k * h / rows);
    frame(c, a);
    if (mode === 'grow') {
      c.beginPath();
      for (let i = 0; i < n; i++) {
        const q = E.o3(clamp((p - d[i] / mx * (1 - dur)) / dur)); if (q <= 0) continue;
        const cx = i % cols, cy = Math.floor(i / cols), x = X0(cx), y = Y0(cy), ov = q >= 1 ? OV : 0, cw = X0(cx + 1) - x + ov, ch = Y0(cy + 1) - y + ov;
        c.rect(x + cw * (1 - q) / 2, y + ch * (1 - q) / 2, cw * q, ch * q);
      }
      c.clip(); frame(c, b); return;
    }
    const B = grab('tr-b', b, w, h), g0 = c.globalAlpha;
    for (let i = 0; i < n; i++) {
      const q = clamp((p - d[i] / mx * (1 - dur)) / dur); if (q <= 0) continue;
      const cx = i % cols, cy = Math.floor(i / cols), x = X0(cx), y = Y0(cy), ov = q >= 1 ? OV : 0;
      const cw = Math.min(X0(cx + 1) - x + ov, w - x), ch = Math.min(Y0(cy + 1) - y + ov, h - y);
      c.globalAlpha = g0 * E.s(q); c.drawImage(B, x, y, cw, ch, x, y, cw, ch);
    }
  }
  // gridDissolve: 기준점에서 가까운 칸부터 서서히 바뀐다. o.cols(8), o.rows, o.fx, o.fy = 기준점(0~1, 기본 가운데), o.dur = 칸 하나가 바뀌는 비율(0.35)
  def('gridDissolve', (c, p, a, b, o, w, h) => cells(c, p, a, b, o, w, h, (i, cl, rw) => gridOrder(i, cl, rw, o.fx ?? .5, o.fy ?? .5), 'fade', 8, .35));
  // randomSquares: 칸이 무작위 순서로 바뀐다. o.cols(12), o.seed, o.dur(0.25)
  def('randomSquares', (c, p, a, b, o, w, h) => cells(c, p, a, b, o, w, h, i => rnd(i, (o.seed || 0) + 3), 'fade', 12, .25));
  // squaresWipe: 한쪽에서부터 칸마다 네모가 커지며 채운다. o.cols(10), o.dir = [dx, dy] 진행 방향(기본 [1, .5]), o.dur(0.5)
  def('squaresWipe', (c, p, a, b, o, w, h) => {
    const [dx, dy] = o.dir || [1, .5];
    cells(c, p, a, b, o, w, h, (i, cl, rw) => { const x = i % cl / cl, y = Math.floor(i / cl) / rw; return (dx < 0 ? 1 - x : x) * Math.abs(dx) + (dy < 0 ? 1 - y : y) * Math.abs(dy); }, 'grow', 10, .5);
  });
  const _sp = new Map();
  function spiralIdx(cols, rows) {                                 // 바깥에서 안으로 도는 순번표(모양만으로 정해지므로 캐시해도 된다)
    const key = cols + 'x' + rows; if (_sp.has(key)) return _sp.get(key);
    const idx = new Array(cols * rows); let x0 = 0, y0 = 0, x1 = cols - 1, y1 = rows - 1, k = 0;
    while (x0 <= x1 && y0 <= y1) {
      for (let x = x0; x <= x1; x++) idx[y0 * cols + x] = k++;
      for (let y = y0 + 1; y <= y1; y++) idx[y * cols + x1] = k++;
      if (y1 > y0) for (let x = x1 - 1; x >= x0; x--) idx[y1 * cols + x] = k++;
      if (x1 > x0) for (let y = y1 - 1; y > y0; y--) idx[y * cols + x0] = k++;
      x0++; y0++; x1--; y1--;
    }
    _sp.set(key, idx); return idx;
  }
  // spiral: 칸이 소용돌이 순서로 바뀐다. o.cols(8), o.inward = false면 안에서 바깥으로, o.dur(0.12)
  def('spiral', (c, p, a, b, o, w, h) => cells(c, p, a, b, o, w, h, (i, cl, rw) => { const k = spiralIdx(cl, rw)[i]; return o.inward === false ? cl * rw - 1 - k : k; }, 'grow', 8, .12));
  // snake: 칸이 지그재그(ㄹ자) 순서로 바뀐다. o.cols(8), o.dur(0.12)
  def('snake', (c, p, a, b, o, w, h) => cells(c, p, a, b, o, w, h, (i, cl) => { const r = Math.floor(i / cl), x = i % cl; return r * cl + (r % 2 ? cl - 1 - x : x); }, 'grow', 8, .12));
  // polka: 물방울무늬가 커지며 채운다. o.cols(12), o.fx, o.fy = 먼저 커지는 쪽(0~1), o.dur(0.55)
  def('polka', (c, p, a, b, o, w, h) => {
    const cols = o.cols || 12, rows = o.rows || Math.max(1, Math.round(cols * h / w)), cw = w / cols, ch = h / rows, dur = o.dur ?? .55;
    const fx = o.fx ?? .5, fy = o.fy ?? .5, mx = Math.max(gridOrder(0, cols, rows, fx, fy), gridOrder(cols * rows - 1, cols, rows, fx, fy),
      gridOrder(cols - 1, cols, rows, fx, fy), gridOrder(cols * (rows - 1), cols, rows, fx, fy), 1e-9);
    frame(c, a); c.beginPath();
    for (let i = 0; i < cols * rows; i++) {
      const q = E.o2(clamp((p - gridOrder(i, cols, rows, fx, fy) / mx * (1 - dur)) / dur)); if (q <= 0) continue;
      const x = (i % cols + .5) * cw, y = (Math.floor(i / cols) + .5) * ch, r = q * Math.hypot(cw, ch) * .65; c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU);
    }
    c.clip(); frame(c, b);
  });
  // bands: 가로 띠들이 시차를 두고 닦는다. o.n(8), o.stagger(0.5), o.alt = 띠마다 방향을 번갈아, o.vertical
  def('bands', (c, p, a, b, o, w, h) => {
    const n = o.n || 8, st = o.stagger ?? .5, v = !!o.vertical, s = (v ? w : h) / n, L = v ? h : w; frame(c, a); c.beginPath();
    for (let i = 0; i < n; i++) {
      const q = E.io5(late(p, i / Math.max(1, n - 1), st)); if (q <= 0) continue; const z = L * q, s0 = o.alt && i % 2 ? L - z : 0;
      v ? c.rect(i * s, s0, s + (q >= 1 ? OV : .6), z) : c.rect(s0, i * s, z, s + (q >= 1 ? OV : .6));
    }
    c.clip(); frame(c, b);
  });
  // filmStrip: 줄마다 필름 띠가 지나가며 장면이 바뀐다. o.rows(6), o.len = 띠 길이(화면 너비의 0.9), o.seed, o.col = 필름 색
  def('filmStrip', (c, p, a, b, o, w, h) => {
    const rows = o.rows || 6, L = (o.len ?? .9) * w, sh = h / rows, col = o.col || [28, 22, 26], lead = [];
    for (let i = 0; i < rows; i++) lead[i] = (w + L) * E.io(clamp((p - rnd(i, (o.seed || 0) + 5) * .25) / .75));
    frame(c, b); c.save(); c.beginPath();
    for (let i = 0; i < rows; i++) if (lead[i] < w) c.rect(lead[i], i * sh, w - lead[i], sh + .6);
    c.clip(); frame(c, a); c.restore();
    for (let i = 0; i < rows; i++) {
      const x1 = lead[i], x0 = x1 - L, y = i * sh; if (x1 <= 0 || x0 >= w) continue;
      c.fillStyle = rgba(col); c.fillRect(x0, y, L, sh + .6);
      const hole = sh * .07, fw = sh * 1.15, pad = sh * .2;
      c.fillStyle = rgba(WHITE, .1); for (let x = x0 + pad; x + fw < x1; x += fw + pad * .5) { rrect(c, x, y + pad, fw, sh - pad * 2, sh * .04); c.fill(); }
      c.fillStyle = rgba(WHITE, .55);
      for (let x = x0 + hole; x + hole < x1; x += hole * 2.6) { rrect(c, x, y + hole * .6, hole, hole, hole * .25); c.fill(); rrect(c, x, y + sh - hole * 1.6, hole, hole, hole * .25); c.fill(); }
    }
  });

  /* ───────── 물체처럼 다루기(입체 흉내) ───────── */
  // hinge: 앞 장면이 종이처럼 한 모서리를 축으로 돌아 나간다. o.corner = 'tl'(기본)|'tr'|'bl'|'br', o.fall = true면 가속하며 떨어진다
  def('hinge', (c, p, a, b, o, w, h) => {
    const cn = o.corner || 'tl', px = cn[1] === 'l' ? 0 : w, py = cn[0] === 't' ? 0 : h, sg = cn === 'tl' || cn === 'br' ? 1 : -1;
    const ang = o.fall ? 1.75 * E.i2(p) : Math.PI / 2 * E.io(p), A = grab('tr-a', a, w, h);
    frame(c, b); c.fillStyle = rgba(DARK, .25 * (1 - p)); c.fillRect(0, 0, w, h);
    c.translate(px, py); c.rotate(sg * ang); c.translate(-px, -py); c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 40; c.drawImage(A, 0, 0);
  });
  // cardToss: 앞 장면이 테두리 있는 카드로 줄어든 뒤 아래로 떨어진다. o.scale = 줄어든 크기(0.3), o.border(14), o.radius(24), o.dir = 기우는 쪽(1|-1)
  def('cardToss', (c, p, a, b, o, w, h) => {
    const A = grab('tr-a', a, w, h), s = lerp(1, o.scale ?? .3, E.o3(seg(p, 0, .5))), q = seg(p, .45, 1), k = seg(p, 0, .2);
    const bw = (o.border ?? 14) * k / s, rr = (o.radius ?? 24) * k / s;
    frame(c, b); c.translate(w / 2, h / 2 + E.i2(q) * h * 1.3); c.rotate(E.i2(q) * .35 * (o.dir ?? 1)); c.scale(s, s);
    c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 36; c.shadowOffsetY = 14; c.fillStyle = '#fff';
    rrect(c, -w / 2 - bw, -h / 2 - bw, w + bw * 2, h + bw * 2, rr + bw); c.fill(); c.restore();
    rrect(c, -w / 2, -h / 2, w, h, rr); c.clip(); c.drawImage(A, -w / 2, -h / 2);
  });
  // pageFlip: 책장을 넘기듯 왼쪽 가장자리를 축으로 접혀 넘어간다. o.dark = 넘어가며 어두워지는 정도(0.45)
  def('pageFlip', (c, p, a, b, o, w, h) => {
    const e = (o.ease || E.io)(p), sx = Math.cos(e * Math.PI / 2), A = grab('tr-a', a, w, h);
    frame(c, b); c.fillStyle = rgba(DARK, .3 * (1 - e)); c.fillRect(0, 0, w, h);
    if (sx < .002) return;
    c.transform(sx, -.1 * Math.sin(e * Math.PI / 2), 0, 1, 0, 0); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 30; c.drawImage(A, 0, 0);
    c.shadowColor = 'transparent'; c.fillStyle = rgba(DARK, (o.dark ?? .45) * e); c.fillRect(0, 0, w, h);
  });
  // flip: 카드처럼 뒤집히면 뒷면이 다음 장면. o.vertical = 위아래로 뒤집기, o.bg
  def('flip', (c, p, a, b, o, w, h) => {
    const ang = (o.ease || E.io)(p) * Math.PI, sx = Math.cos(ang), lift = Math.sin(ang), s = 1 - .14 * lift, k = Math.max(Math.abs(sx), .002);
    c.fillStyle = rgba(o.bg || DARK); c.fillRect(0, 0, w, h);
    c.translate(w / 2, h / 2); c.scale(o.vertical ? s : k * s, o.vertical ? k * s : s); c.translate(-w / 2, -h / 2);
    put(c, sx >= 0 ? a : b, 0, 0, w, h); c.fillStyle = rgba(DARK, .4 * lift); c.fillRect(0, 0, w, h);
  });
  // tileFlip: 타일이 도미노처럼 뒤집히며 다음 장면이 된다(대각선으로 번짐). o.cols(8), o.rows, o.dur = 타일 하나가 뒤집히는 비율(0.3), o.bg·o.bgAlpha = 뒤집히는 타일 뒤의 그늘(0.6)
  def('tileFlip', (c, p, a, b, o, w, h) => {
    const cols = o.cols || 8, rows = o.rows || Math.max(1, Math.round(cols * h / w)), dur = o.dur ?? .3, mx = cols - 1 + .7 * (rows - 1) || 1;
    const A = grab('tr-a', a, w, h), B = grab('tr-b', b, w, h); c.drawImage(A, 0, 0);
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const q = clamp((p - (k + .7 * r) / mx * (1 - dur)) / dur); if (q <= 0) continue;
      const x = Math.round(k * w / cols), y = Math.round(r * h / rows), tw = Math.round((k + 1) * w / cols) - x, th = Math.round((r + 1) * h / rows) - y;
      if (q >= 1) { const ww = Math.min(tw + OV, w - x), hh = Math.min(th + OV, h - y); c.drawImage(B, x, y, ww, hh, x, y, ww, hh); continue; }
      const ang = q * Math.PI, sx = Math.cos(ang), lift = Math.sin(ang);
      c.fillStyle = rgba(o.bg || DARK, o.bgAlpha ?? .6); c.fillRect(x, y, tw, th);
      c.save(); c.translate(x + tw / 2, y + th / 2 - lift * th * .06); c.scale(Math.max(Math.abs(sx), .002) * (1 + .1 * lift), 1 + .1 * lift);
      c.drawImage(sx >= 0 ? A : B, x, y, tw, th, -tw / 2, -th / 2, tw, th); c.fillStyle = rgba(DARK, .3 * lift); c.fillRect(-tw / 2, -th / 2, tw, th); c.restore();
    }
  });
  // stripTurn: 세로 기둥들이 상자 옆면처럼 돌아 다음 장면이 된다. o.n = 기둥 수(8), o.stagger(0.5)
  def('stripTurn', (c, p, a, b, o, w, h) => {
    const n = o.n || 8, st = o.stagger ?? .5, A = grab('tr-a', a, w, h), B = grab('tr-b', b, w, h); c.drawImage(A, 0, 0);
    for (let i = 0; i < n; i++) {
      const q = E.io(late(p, i / Math.max(1, n - 1), st)); if (q <= 0) continue;
      const x = Math.round(i * w / n), sw = Math.round((i + 1) * w / n) - x, th = q * Math.PI / 2, ca = Math.cos(th), sa = Math.sin(th), wa = sw * ca / (ca + sa);
      if (wa > .05) { c.drawImage(A, x, 0, sw, h, x, 0, wa + .6, h); c.fillStyle = rgba(DARK, .55 * sa); c.fillRect(x, 0, wa + .6, h); }
      c.drawImage(B, x, 0, sw, h, x + wa, 0, sw - wa + .6, h); c.fillStyle = rgba(DARK, .55 * ca * (1 - q)); c.fillRect(x + wa, 0, sw - wa + .6, h);
    }
  });
  // doorway: 앞 장면이 양쪽 문처럼 접혀 열리고, 그 사이로 다음 장면에 들어간다. o.zoom = 다음 장면 시작 확대(1.12)
  def('doorway', (c, p, a, b, o, w, h) => {
    const e = (o.ease || E.io5)(p), z = lerp(o.zoom ?? 1.12, 1, E.o3(p)), A = grab('tr-a', a, w, h), dw = w / 2 * (1 - e);
    c.save(); c.translate(w / 2, h / 2); c.scale(z, z); c.translate(-w / 2, -h / 2); b(c); c.restore();
    c.fillStyle = rgba(DARK, .45 * (1 - E.o2(p))); c.fillRect(0, 0, w, h);
    if (dw < .05) return;
    c.drawImage(A, 0, 0, w / 2, h, 0, 0, dw, h); c.drawImage(A, w / 2, 0, w / 2, h, w - dw, 0, dw, h);
    c.fillStyle = rgba(DARK, .5 * e); c.fillRect(0, 0, dw, h); c.fillRect(w - dw, 0, dw, h);
  });
  // melt: 세로 줄마다 다른 때에 녹아 흘러내린다. o.n = 줄 수(32), o.seed, o.amp = 줄 사이 시차(1.2)
  def('melt', (c, p, a, b, o, w, h) => {
    const n = o.n || 32, amp = o.amp ?? 1.2, sd = (o.seed || 0) + 7, A = grab('tr-a', a, w, h); frame(c, b);
    for (let i = 0; i < n; i++) {
      const d = rnd(Math.floor(i / 3), sd) * .6 + rnd(i, sd + 1) * .4, off = h * 1.05 * E.i2(late(p, d, amp));
      const x = Math.round(i * w / n), cw = Math.min(Math.round((i + 1) * w / n) - x + OV, w - x); if (off < h) c.drawImage(A, x, 0, cw, h, x, off, cw, h);
    }
  });
  // shatter: 앞 장면이 조각나 흩어진다. o.cols(6), o.rows(4), o.x, o.y = 깨지는 중심, o.force = 튀는 거리(너비의 0.35), o.gravity(높이의 0.9), o.seed
  def('shatter', (c, p, a, b, o, w, h) => {
    const cols = o.cols || 6, rows = o.rows || 4, sd = (o.seed || 0) + 11, x0 = o.x ?? w / 2, y0 = o.y ?? h / 2, R = far(x0, y0, w, h);
    const F = (o.force ?? .35) * w, G = (o.gravity ?? .9) * h, A = grab('tr-a', a, w, h), P = [];
    for (let r = 0; r <= rows; r++) for (let k = 0; k <= cols; k++) {
      const i = r * (cols + 1) + k, jx = k > 0 && k < cols ? (rnd(i, sd) - .5) * .6 : 0, jy = r > 0 && r < rows ? (rnd(i, sd + 1) - .5) * .6 : 0;
      P.push([(k + jx) * w / cols, (r + jy) * h / rows]);
    }
    const tris = [];
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const p0 = P[r * (cols + 1) + k], p1 = P[r * (cols + 1) + k + 1], p2 = P[(r + 1) * (cols + 1) + k + 1], p3 = P[(r + 1) * (cols + 1) + k];
      (r + k) % 2 ? tris.push([p0, p1, p2], [p0, p2, p3]) : tris.push([p0, p1, p3], [p1, p2, p3]);
    }
    const B0 = lerp(.94, 1, E.o3(p)); c.save(); c.translate(w / 2, h / 2); c.scale(2 - B0, 2 - B0); c.translate(-w / 2, -h / 2); b(c); c.restore();
    const still = [];
    tris.forEach((t, i) => {
      const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3, d = Math.hypot(cx - x0, cy - y0), q = late(p, d / R, .6);
      if (q <= 0) { still.push([t, cx, cy]); return; }
      const ux = d > 1 ? (cx - x0) / d : 0, uy = d > 1 ? (cy - y0) / d : -1, k = .6 + .8 * rnd(i, sd + 2);
      c.save(); c.globalAlpha *= 1 - seg(q, .7, 1);
      c.translate(cx + ux * F * q * k, cy + uy * F * q * k + G * q * q); c.rotate((rnd(i, sd + 3) - .5) * 3.2 * q); c.scale(1 - .25 * q, 1 - .25 * q); c.translate(-cx, -cy);
      c.beginPath(); c.moveTo(t[0][0], t[0][1]); c.lineTo(t[1][0], t[1][1]); c.lineTo(t[2][0], t[2][1]); c.closePath(); c.clip(); c.drawImage(A, 0, 0); c.restore();
    });
    if (still.length) {                                             // 아직 안 움직인 조각은 한 번에(조각 사이 실금 방지로 조금 부풀려서)
      c.save(); c.beginPath();
      for (const [t, cx, cy] of still) { t.forEach((q, j) => { const dx = q[0] - cx, dy = q[1] - cy, L = Math.hypot(dx, dy) || 1, x = q[0] + dx / L * 1.5, y = q[1] + dy / L * 1.5; j ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); }
      c.clip(); c.drawImage(A, 0, 0); c.restore();
    }
  });
  // pixelize: 모자이크가 굵어졌다가 다시 고와지며 바뀐다. o.max = 가장 굵을 때 칸 크기 px(48)
  def('pixelize', (c, p, a, b, o, w, h) => {
    const blk = Math.max(1, Math.round(lerp(1, o.max || 48, E.s(1 - Math.abs(2 * p - 1))))), sw = Math.ceil(w / blk), sh = Math.ceil(h / blk);
    const A = grab('tr-a', a, w, h), B = grab('tr-b', b, w, h), Pm = layer('tr-px', w, h), g = Pm.g;
    g.drawImage(A, 0, 0, sw * blk, sh * blk, 0, 0, sw, sh); g.globalAlpha = E.s(seg(p, .35, .65)); g.drawImage(B, 0, 0, sw * blk, sh * blk, 0, 0, sw, sh); g.globalAlpha = 1;
    c.imageSmoothingEnabled = false; c.drawImage(Pm, 0, 0, sw, sh, 0, 0, sw * blk, sh * blk); c.imageSmoothingEnabled = true;
  });

  /* ───────── 원테이크 이음(끊지 않고 이어 가기) ───────── */
  // zoomThrough: 앞 장면의 한 점(o.x, o.y) 속으로 빨려 들어가면 그 안이 다음 장면이다. o.k = 확대 배율(10), o.from = 다음 장면 시작 크기(0.82)
  //   앞 장면의 물체(해·열매·구멍) 자리를 o.x, o.y로 주고, 다음 장면은 그 물체 색으로 시작하면 한 번에 찍은 것처럼 이어진다
  def('zoomThrough', (c, p, a, b, o, w, h) => {
    const x = o.x ?? w / 2, y = o.y ?? h / 2, e = (o.ease || E.io)(p), s = Math.pow(o.k || 10, e), sb = lerp(o.from ?? .82, 1, E.o3(seg(p, .3, 1)));
    frame(c, b); c.save(); c.translate(w / 2, h / 2); c.scale(sb, sb); c.translate(-w / 2, -h / 2); b(c); c.restore();
    const A = grab('tr-a', a, w, h); c.globalAlpha *= 1 - E.s(seg(p, .5, .95));
    c.translate(lerp(x, w / 2, e), lerp(y, h / 2, e)); c.scale(s, s); c.translate(-x, -y); c.drawImage(A, 0, 0);
  });
  // pushThrough: 앞 장면으로 밀고 들어가다 컷, 다음 장면은 크게 시작해 물러나며 자리 잡는다(컷이 크기 변화에 숨는다)
  //   o.x,o.y / o.x2,o.y2 = 각 장면의 확대 중심, o.s1 = 앞 장면 끝 배율(2), o.s2 = 다음 장면 시작 배율(1.5), o.cut = 컷 시점(0.42)
  def('pushThrough', (c, p, a, b, o, w, h) => {
    const cut = o.cut ?? .42, x = o.x ?? w / 2, y = o.y ?? h / 2, x2 = o.x2 ?? x, y2 = o.y2 ?? y;
    if (p < cut) { const s = lerp(1, o.s1 || 2, E.i3(p / cut)); c.translate(x, y); c.scale(s, s); c.translate(-x, -y); a(c); }
    else { const s = lerp(o.s2 || 1.5, 1, E.o3((p - cut) / (1 - cut))); c.translate(x2, y2); c.scale(s, s); c.translate(-x2, -y2); b(c); }
  });
  // coverByObject: 물체(공·해·구슬)가 커져 화면을 덮고, 그 색이 걷히며 다음 장면이 나온다
  //   o.x, o.y, o.r0 = 물체의 처음 자리와 반지름, o.col = 덮는 색, o.draw = (c, x, y, r, q) => 물체를 직접 그릴 때, o.cut = 다 덮는 시점(0.55)
  def('coverByObject', (c, p, a, b, o, w, h) => {
    const cut = o.cut ?? .55, col = o.col || [246, 170, 72], x = o.x ?? w / 2, y = o.y ?? h / 2, r0 = o.r0 ?? 20, R = Math.hypot(w, h) / 2 * 1.05;
    if (p < cut) {
      const q = p / cut, cx = lerp(x, w / 2, E.io(q)), cy = lerp(y, h / 2, E.io(q)), r = r0 + (R - r0) * E.i3(q); frame(c, a);
      if (o.draw) frame(c, g => o.draw(g, cx, cy, r, q)); else { c.fillStyle = rgba(col); c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fill(); }
      c.globalAlpha *= E.i2(seg(q, .75, 1)); c.fillStyle = rgba(col); c.fillRect(0, 0, w, h);
    } else { frame(c, b); c.globalAlpha *= 1 - E.o2((p - cut) / (1 - cut)); c.fillStyle = rgba(col); c.fillRect(0, 0, w, h); }
  });
  // flare: 한 점의 빛이 번져 화면을 하얗게 덮었다가 걷힌다. o.x, o.y, o.col = 빛 색, o.warm = 번지는 빛의 색
  def('flare', (c, p, a, b, o, w, h) => {
    const cut = o.cut ?? .5, col = o.col || WHITE, x = o.x ?? w / 2, y = o.y ?? h / 2, D = Math.hypot(w, h);
    if (p < cut) {
      const q = p / cut; frame(c, a); c.save(); c.globalCompositeOperation = 'lighter';
      softDisc(c, x, y, 40 + D * .5 * q, o.warm || [255, 200, 120], .8 * q); softDisc(c, x, y, 20 + D * .12 * q, col, 1);
      const len = lerp(.03, .5, E.o2(q)) * D, g1 = c.createLinearGradient(x - len, y, x + len, y);
      g1.addColorStop(0, rgba(col, 0)); g1.addColorStop(.5, rgba(col, q)); g1.addColorStop(1, rgba(col, 0));
      c.fillStyle = g1; c.fillRect(x - len, y - 2 - 6 * q, len * 2, 4 + 12 * q); c.restore();
      const Rr = 30 + 1.7 * D * E.i3(q), g = c.createRadialGradient(x, y, 0, x, y, Rr);
      g.addColorStop(0, rgba(col, 1)); g.addColorStop(.55, rgba(col, 1)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.globalAlpha *= E.i2(seg(q, .8, 1)); c.fillStyle = rgba(col); c.fillRect(0, 0, w, h);
    } else { frame(c, b); c.globalAlpha *= 1 - E.o2((p - cut) / (1 - cut)); c.fillStyle = rgba(col); c.fillRect(0, 0, w, h); }
  });
  // flood: 색이 한쪽에서 밀려와 화면을 채운 뒤, 다음 장면의 한 요소(o.rect) 자리로 줄어든다
  //   o.from = 'left'(기본)|'right'|'top'|'bottom', o.col, o.rect = [x, y, w, h, 모서리] (다음 장면이 같은 색 네모를 그 자리에 그리면 이어진다), o.cut(0.4)
  def('flood', (c, p, a, b, o, w, h) => {
    const cut = o.cut ?? .4, col = o.col || [232, 96, 62], to = o.rect || [w * .35, h * .42, w * .3, h * .16, h * .08];
    if (p < cut) {
      frame(c, a); c.beginPath(); half(c, w, h, { left: 0, top: 90, right: 180, bottom: 270 }[o.from || 'left'], E.o5(p / cut));
      c.fillStyle = rgba(col); c.fill();
    } else { const R = T.handoff([0, 0, w, h, 0], to, (p - cut) / (1 - cut), E.io5); frame(c, b); c.fillStyle = rgba(col); rrect(c, R[0], R[1], R[2], R[3], R[4]); c.fill(); }
  });
  // ripple: 한 점에서 물결 고리가 퍼지고, 가장 안쪽 고리 안이 다음 장면이다. o.x, o.y, o.n = 고리 수(3), o.lag(0.13), o.cols = 고리 색
  def('ripple', (c, p, a, b, o, w, h) => {
    const x = o.x ?? w / 2, y = o.y ?? h / 2, n = o.n || 3, lag = o.lag ?? .13, R = far(x, y, w, h) + 2, cols = o.cols || [[255, 252, 246], [255, 214, 150], [246, 170, 72]];
    frame(c, a);
    for (let k = 0; k < n; k++) {
      const r = R * E.s2(clamp((p - k * lag) / (1 - (n - 1) * lag))); if (r <= 0) continue;
      c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip();
      if (k < n - 1) { c.fillStyle = rgba(cols[k % cols.length], .6); c.fillRect(0, 0, w, h); } else frame(c, b);
      c.restore();
    }
  });
  // cameraFollow: 카메라가 물체를 따라 올라가면(내려가면) 앞 장면이 밀려 나가고 다음 장면에 닿는다
  //   o.dir = 카메라가 가는 방향 'up'(기본)|'down'|'left'|'right', o.dist = 이동 거리(화면의 1.5배), o.band = [앞 세계 색, 다음 세계 색] 사이를 잇는 띠,
  //   o.obj = (c, p, e) => 따라가는 물체를 화면 좌표로 그린다(공은 화면 가운데 근처에 머문다)
  def('cameraFollow', (c, p, a, b, o, w, h) => {
    const dir = o.dir || 'up', [dx, dy] = DIRS[dir], L = dx ? w : h, dist = Math.max(o.dist ?? L * 1.5, L), e = (o.ease || E.io)(p);
    const mx = sn(c, -dx * e * dist, 0), my = sn(c, -dy * e * dist, 1), gap = dist - L, band = o.band || [[250, 243, 232], [32, 50, 78]];
    c.save(); c.translate(mx, my);
    if (gap > 0) {
      const r = dir === 'up' ? [0, -gap, w, gap, 0, 0, 0, -gap] : dir === 'down' ? [0, h, w, gap, 0, h, 0, h + gap] : dir === 'left' ? [-gap, 0, gap, h, 0, 0, -gap, 0] : [w, 0, gap, h, w, 0, w + gap, 0];
      const g = c.createLinearGradient(r[4], r[5], r[6], r[7]); g.addColorStop(0, rgba(band[0])); g.addColorStop(1, rgba(band[1]));
      c.fillStyle = g; c.fillRect(r[0] - 1, r[1] - 1, r[2] + 2, r[3] + 2);
    }
    put(c, a, 0, 0, w, h); put(c, b, dx * dist, dy * dist, w, h); c.restore();
    if (o.obj) frame(c, g => o.obj(g, p, e));
  });
  // carryFrame: 앞 장면의 마지막 화면이 종이 한 장처럼 그대로 위로 밀려 올라간다(엔딩 크레딧의 첫 쪽으로 쓰기 좋다)
  //   o.dist = 올라가는 거리(기본 h), o.fade = 아래쪽을 녹이는 높이 px(h의 0.16). 기본 진행은 등속(스크롤)
  def('carryFrame', (c, p, a, b, o, w, h) => {
    const fd = o.fade ?? h * .16, A = grab('tr-a', a, w, h), g = A.g, gr = g.createLinearGradient(0, h - fd, 0, h);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = gr; g.fillRect(0, h - fd, w, fd); g.globalCompositeOperation = 'source-over';
    frame(c, b); c.drawImage(A, 0, -(o.ease || E.lin)(p) * (o.dist ?? h));
  });
  // rotate90: 화면이 한 점을 축으로 90도 돌면서 다음 장면이 된다(세로 줄기가 가로 선이 되는 식). o.x, o.y = 축(기본 왼쪽 아래), o.dir(1|-1), o.bg
  def('rotate90', (c, p, a, b, o, w, h) => {
    const x = o.x ?? 0, y = o.y ?? h, d = o.dir ?? 1, e = (o.ease || E.io)(p);
    c.fillStyle = rgba(o.bg || DARK); c.fillRect(0, 0, w, h);
    c.save(); c.translate(x, y); c.rotate(-d * e * Math.PI / 2); c.translate(-x, -y); put(c, a, 0, 0, w, h); c.restore();
    c.save(); c.translate(x, y); c.rotate(d * (1 - e) * Math.PI / 2); c.translate(-x, -y); put(c, b, 0, 0, w, h); c.restore();
  });
  // morphRect: 앞 장면의 네모(버튼·카드·사진)가 커져 다음 장면 전체가 된다. o.from = [x, y, w, h, 모서리], o.to(기본 화면 전체), o.col = 네모 색
  def('morphRect', (c, p, a, b, o, w, h) => {
    const R = T.handoff(o.from || [w * .4, h * .4, w * .2, h * .2, 20], o.to || [0, 0, w, h, 0], p, o.ease || E.io5), B = grab('tr-b', b, w, h);
    frame(c, a); c.save(); c.shadowColor = 'rgba(0,0,0,.3)'; c.shadowBlur = 30; c.shadowOffsetY = 10 * (1 - p); c.fillStyle = rgba(o.col || WHITE);
    rrect(c, R[0], R[1], R[2], R[3], R[4]); c.fill(); c.restore();
    rrect(c, R[0], R[1], R[2], R[3], R[4]); c.clip(); const s = Math.max(R[2] / w, R[3] / h);
    c.globalAlpha *= E.s(seg(p, .3, .8)); c.translate(R[0] + R[2] / 2, R[1] + R[3] / 2); c.scale(s, s); c.drawImage(B, -w / 2, -h / 2);
  });
  // lightLeak: 따뜻한 빛이 화면을 가로지르는 사이 겹쳐 넘어간다. o.col = 빛 색, o.amt = 빛 세기(0.5)
  def('lightLeak', (c, p, a, b, o, w, h) => {
    frame(c, a); const B = grab('tr-b', b, w, h); c.save(); c.globalAlpha *= E.s(seg(p, .25, .75)); c.drawImage(B, 0, 0); c.restore();
    const al = Math.sin(Math.PI * p), x = lerp(.15, .85, p) * w; c.globalCompositeOperation = 'lighter';
    softDisc(c, x, h * .4, w * .8, o.col || [255, 150, 60], (o.amt ?? .5) * al); softDisc(c, x + w * .05, h * .45, w * .28, [255, 236, 200], (o.amt ?? .5) * .6 * al);
  });
  // glitch: 가로 줄이 어긋나고 색이 번쩍이며 바뀐다. o.n = 줄 수(14), o.steps = 전환 동안 무늬가 바뀌는 횟수(14), o.seed
  def('glitch', (c, p, a, b, o, w, h) => {
    const n = o.n || 14, sd = Math.floor(p * (o.steps || 14)) * 17 + (o.seed || 0) * 131, amt = Math.sin(Math.PI * p);
    const A = grab('tr-a', a, w, h), B = grab('tr-b', b, w, h), main = p < .5 ? A : B, other = p < .5 ? B : A; c.drawImage(main, 0, 0);
    for (let k = 0; k < n; k++) {
      const y = Math.floor(rnd(k, sd) * h), sh = Math.max(2, Math.floor(h * (.008 + .07 * rnd(k, sd + 1)))), hh = Math.min(sh, h - y);
      const dx = (rnd(k, sd + 2) * 2 - 1) * w * .1 * amt, src = rnd(k, sd + 3) < amt * .45 ? other : main;
      c.drawImage(src, 0, y, w, hh, dx, y, w, hh);
      if (rnd(k, sd + 4) < .4) { c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = rgba(k % 2 ? [255, 40, 120] : [40, 220, 255], .22 * amt); c.fillRect(0, y, w, hh); c.restore(); }
    }
  });

  /* ───────── 도우미 ───────── */
  // 이어 주기(매치 컷) 계약: 앞 장면이 물체를 from 자리에서 to 자리로 옮겨 놓고, 다음 장면은 그 물체를 to 자리에 '가만히' 그린 채 시작한다.
  //   handoff([x, y, w, h, r], [x, y, w, h, r], p, ease) → 그 사이의 [x, y, w, h, r]
  T.handoff = (from, to, p, ease = E.io) => { const e = ease(clamp(p)); return [0, 1, 2, 3, 4].map(i => lerp(from[i] || 0, to[i] || 0, e)); };
  T.list = list;
  T.run = (name, c, p, a, b, o) => { if (!T[name] || !list.includes(name)) throw new Error('없는 전환: ' + name); return T[name](c, p, a, b, o); };

  /* ───────── 카메라 ─────────
     카메라 = { z(확대), x, y(화면 가운데에 올 세계 좌표), rot(rad, 선택) }.  CAM.apply(c, cam) 뒤에 그리면 그 카메라로 본 그림이 된다. */
  const C = {};
  // 키를 부드럽게 지나는 카메라 길. keys = [[t, zoom, x, y], …] (t는 초든 박이든 프레임이든 한 가지 단위로). 확대는 로그로 보간해 속도가 고르게 느껴진다
  C.path = keys => {
    const K = keys.map(k => [k[0], Math.log(k[1]), k[2], k[3]]).sort((p, q) => p[0] - q[0]), n = K.length, out = k => ({ z: Math.exp(k[1]), x: k[2], y: k[3] });
    return t => {
      if (t <= K[0][0]) return out(K[0]); if (t >= K[n - 1][0]) return out(K[n - 1]);
      let i = 0; while (K[i + 1][0] < t) i++;
      const d = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / d, u2 = u * u, u3 = u2 * u, v = [0];
      for (let j = 1; j < 4; j++) {
        const m0 = i > 0 ? (K[i + 1][j] - K[i - 1][j]) / (K[i + 1][0] - K[i - 1][0]) : 0, m1 = i + 2 < n ? (K[i + 2][j] - K[i][j]) / (K[i + 2][0] - K[i][0]) : 0;
        v[j] = (2 * u3 - 3 * u2 + 1) * K[i][j] + (u3 - 2 * u2 + u) * d * m0 + (-2 * u3 + 3 * u2) * K[i + 1][j] + (u3 - u2) * d * m1;
      }
      return out(v);
    };
  };
  C.apply = (c, cam, w = W, h = H) => { c.translate(w / 2, h / 2); c.scale(cam.z, cam.z); if (cam.rot) c.rotate(cam.rot); c.translate(-cam.x, -cam.y); };
  C.toScreen = (cam, x, y, w = W, h = H) => [(x - cam.x) * cam.z + w / 2, (y - cam.y) * cam.z + h / 2];   // 세계 좌표 → 화면 좌표(rot 없음 기준)
  C.zoomAt = (c, s, x, y) => { c.translate(x, y); c.scale(s, s); c.translate(-x, -y); };                  // (x, y)를 중심으로 s배
  // 쿵 하고 흔들림: t = 충돌 뒤 지난 초(음수면 0). amp px, decay = 잦아드는 빠르기, freq = 떨림 Hz → [dx, dy]
  C.shake = (t, { amp = 12, decay = 9, freq = 19, seed = 0 } = {}) => {
    if (t < 0) return [0, 0]; const e = amp * Math.exp(-decay * t);
    return [e * Math.sin(TAU * freq * t + seed * 2.1), e * Math.cos(TAU * freq * .83 * t + seed * 1.3)];
  };
  // 숨쉬듯 느린 확대·축소(정지 구간 방지). amt = 변화 폭(0.04 = 4%), period = 한 번 오가는 프레임 수 → 배율
  C.breathe = (f, { amt = .04, period = 6 * FPS, phase = 0 } = {}) => 1 + amt * (.5 - .5 * Math.cos(TAU * (f / period + phase)));
  // 밀고 들어가기 / 물러나기: p 0~1 → 배율(로그 보간). 한 박자에 한 가지 움직임만
  C.pushIn = (p, from = 1, to = 1.12, ease = E.io) => Math.exp(lerp(Math.log(from), Math.log(to), ease(clamp(p))));
  C.pullOut = (p, from = 1.15, to = 1, ease = E.io) => C.pushIn(p, from, to, ease);
  // 시차(패럴랙스): layers = [{ d: 깊이 배수(배경 0.2, 중간 0.6, 앞 1.2~1.6), draw: c => … }] 를 뒤에서부터 그린다
  C.parallax = (c, camX, camY, layers) => { for (const L of layers) { c.save(); c.translate(-camX * L.d, -camY * L.d); L.draw(c); c.restore(); } };
  // 따라가기: 물체 위치 함수 fn(t) → [x, y] 를 lag만큼 늦게, 부드럽게 따라간 카메라 중심
  C.follow = (fn, t, { lag = .12, n = 6 } = {}) => {
    let x = 0, y = 0; for (let k = 0; k < n; k++) { const q = fn(t - lag * 2 * k / (n - 1)); x += q[0]; y += q[1]; } return [x / n, y / n];
  };
  // 손으로 든 듯한 미세한 떨림(사인 여러 개의 합이라 결정적). amp px → { x, y, rot }
  C.handheld = (f, { amp = 4, seed = 0, speed = 1 } = {}) => {
    const t = f / FPS * speed, s = seed * 7.3;
    return {
      x: amp * (Math.sin(t * 1.31 + s) + .5 * Math.sin(t * 2.87 + s * 1.7) + .25 * Math.sin(t * 5.1 + s * .6)) / 1.75,
      y: amp * (Math.sin(t * 1.07 + s * 2.3 + 1) + .5 * Math.sin(t * 2.39 + s + 2) + .25 * Math.sin(t * 4.3 + s * 1.1)) / 1.75,
      rot: amp * .0006 * (Math.sin(t * .83 + s * .9) + .4 * Math.sin(t * 2.1 + s)),
    };
  };
  // 속도 늦추기: 시각 at(초) 근처에서 재생 속도가 floor(0.25 = 4분의 1)까지 느려졌다 돌아온다. t → 고친 시각(장면에는 이 값을 넣는다)
  const erf = x => { const s = x < 0 ? -1 : 1, u = 1 / (1 + .3275911 * Math.abs(x)); return s * (1 - ((((1.061405429 * u - 1.453152027) * u + 1.421413741) * u - .284496736) * u + .254829592) * u * Math.exp(-x * x)); };
  C.speedRamp = (t, { at = 1, width = .4, floor = .25 } = {}) => {
    const k = (1 - floor) * width * Math.sqrt(Math.PI / 2), q = v => erf((v - at) / (width * Math.SQRT2)); return t - k * (q(t) - q(0));
  };
  // 번쩍임 세기: t = 사건 뒤 지난 초 → 덮을 흰색의 불투명도. 1초에 3번 넘게 쓰지 않는다
  C.flash = (t, { dur = .4, amt = .9 } = {}) => t < 0 ? 0 : amt * Math.exp(-4 * t / dur);

  window.TR = T; window.CAM = C;
})();
