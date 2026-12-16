// 소품·입자·그려지는 선·자연 모티프(PR)와 배경(BGX)
// 약속: 모든 함수는 인자만으로 그림이 정해진다(프레임 f, 시작 프레임 a0, 진행률 p, 박 위상 등). Math.random·Date·누적 상태 없음.
//       입자는 "나이 = (f·속도 + 시드) mod 구간"으로 계산하므로 아무 프레임이나 바로 그릴 수 있고, 끝에서 투명해져 튀지 않는다.
//       색은 [r,g,b] 배열, 길이는 px(1920×1080 기준이면 갤러리 수치의 약 두 배), 시드는 o.seed로 바꾼다.
// 참고(기법·수치만, 코드는 새로 씀): mojs의 Burst/Swirl 기본값, every-frame-is-code의 상태 없는 입자·두 겹 빛,
//       motion-design-skills의 배경 주기, 그리고 이 엔진으로 만든 행사 영상의 소품·장 제목 연출을 일반화했다.
(function () {
  const WHT = [255, 255, 255], INKC = [58, 40, 46], WARM = [246, 170, 72], GRN = [72, 160, 110], BRN = [150, 96, 52];
  const PAL = [[232, 96, 62], [246, 190, 60], [38, 120, 200], [72, 160, 110], [236, 112, 150]];
  const pick = (cols, i) => cols[((i % cols.length) + cols.length) % cols.length];
  const colOf = (o, i, d) => o.cols ? pick(o.cols, i) : (o.col || d);
  const dot = (c, x, y, r, col, a = 1) => { if (r <= 0) return; c.fillStyle = rgba(col, a); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const ell = (c, x, y, rx, ry, col, rot = 0, a = 1) => { if (rx <= 0 || ry <= 0) return; c.fillStyle = rgba(col, a); c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fill(); };
  const starPath = (c, r0, r1, n = 5) => { c.beginPath(); for (let k = 0; k < n * 2; k++) { const r = k % 2 ? r1 : r0, an = -Math.PI / 2 + k * Math.PI / n; c.lineTo(Math.cos(an) * r, Math.sin(an) * r); } c.closePath(); };
  const lin = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([t, col, a = 1]) => g.addColorStop(t, rgba(col, a))); return g; };
  const PR = {}, BGX = {};

  /* ═════════ 1. 공(씨앗 공·커서): 장면과 장면을 잇는 길잡이 ═════════ */
  // 반들반들한 공. o: {col, squash(1=원, 0.7=납작. 바닥은 제자리), glow(0~1 빛무리), alpha}
  PR.ball = (c, x, y, r, o = {}) => {
    if (r <= .05) return;
    const col = o.col || WARM, sq = o.squash ?? 1;
    c.save(); c.globalAlpha *= o.alpha ?? 1; c.translate(x, y + r * (1 - sq)); c.scale(1 + (1 - sq) * .6, sq);
    if (o.glow) { c.save(); c.globalCompositeOperation = 'lighter'; softDisc(c, 0, 0, r * 3.2, col, .22 * o.glow); c.restore(); }
    const g = c.createRadialGradient(r * .34, -r * .4, r * .05, r * .1, -r * .1, r * 1.35);
    g.addColorStop(0, rgba(mix(col, WHT, .65))); g.addColorStop(.4, rgba(col)); g.addColorStop(1, rgba(mix(col, [70, 24, 10], .55)));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    softDisc(c, -r * .34, r * .42, r * .42, mix(col, WHT, .5), .45);                       // 빛 반대편의 되비침
    c.save(); c.translate(r * .36, -r * .44); c.rotate(.62); c.scale(1, .55); softDisc(c, 0, 0, r * .34, WHT, .9); c.restore();
    c.restore();
  };
  // 유리 구슬. o: {tint, img(안에 담을 그림), zoom, alpha}
  PR.glassBall = (c, x, y, r, o = {}) => {
    if (r <= .5) return;
    const tint = o.tint || WHT;
    c.save(); c.globalAlpha *= o.alpha ?? 1;
    c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip();
    if (o.img) cover(c, o.img, x - r, y - r, r * 2, r * 2, o.zoom || 1);
    const g = c.createRadialGradient(x + r * .3, y - r * .35, r * .1, x, y, r);
    g.addColorStop(0, rgba(tint, o.img ? .04 : .5)); g.addColorStop(.7, rgba(tint, o.img ? .08 : .22)); g.addColorStop(1, rgba(mix(tint, [60, 70, 110], .5), .45));
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    softDisc(c, x - r * .3, y + r * .45, r * .6, WHT, .35);
    c.restore();
    const lw = Math.max(1.2, r * .035);
    c.strokeStyle = rgba(WHT, .8); c.lineWidth = lw; c.beginPath(); c.arc(x, y, r - lw / 2, 0, TAU); c.stroke();
    c.save(); c.translate(x + r * .38, y - r * .46); c.rotate(.62); c.scale(1, .5); softDisc(c, 0, 0, r * .3, WHT, .95); c.restore();
    c.strokeStyle = rgba(WHT, .4); c.lineWidth = r * .05; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r * .8, TAU * .3, TAU * .43); c.stroke();
    c.restore();
  };
  // 포물선 뜀: a=[x,y]에서 b=[x,y]로, p(0~1), h=가장 높을 때 솟는 높이 → [x, y]
  PR.hop = (a, b, p, h = 120) => [lerp(a[0], b[0], p), lerp(a[1], b[1], p) - h * 4 * p * (1 - p)];
  // 경유지 따라 뛰기. keys = [[도착 프레임, x, y, r], …](프레임 순). 각 키의 프레임에 '도착'하도록 hop프레임 전에 뛴다.
  // → {x, y, r, squash(착지 직후 납작), air(0~1 떠 있는 정도), i(마지막으로 도착한 키), since(도착 뒤 프레임)}
  // o: {hop: 24(뜀 길이), h: 64(기본 높이), hk: .22(거리 비례 높이), sq: 8(착지 납작 프레임), amt: .3}
  PR.waypoints = (keys, f, o = {}) => {
    const hopF = o.hop ?? 24, h0 = o.h ?? 64, hk = o.hk ?? .22, sqF = o.sq ?? 8, amt = o.amt ?? .3;
    let i = 0; while (i < keys.length - 1 && f >= keys[i + 1][0]) i++;
    const K0 = keys[i], K1 = keys[i + 1]; let x = K0[1], y = K0[2], r = K0[3] ?? 20, air = 0;
    if (K1) {
      const p = seg(f, K1[0] - Math.min(hopF, K1[0] - K0[0]), K1[0]);
      if (p > 0) { const e = E.s(p); [x, y] = PR.hop([K0[1], K0[2]], [K1[1], K1[2]], e, h0 + hk * Math.hypot(K1[1] - K0[1], K1[2] - K0[2])); r = lerp(r, K1[3] ?? r, e); air = Math.sin(Math.PI * e); }
    }
    const since = f - K0[0];
    return { x, y, r, air, i, since, squash: i > 0 && since >= 0 && since < sqF ? 1 - amt * (1 - since / sqF) : 1 };
  };
  // 박마다 제자리에서 튀기. phase = 박 위상(G.K(f)의 소수 부분). → {y(위로 음수), squash}. o: {sq: .13(박의 앞 13% 동안 납작), amt: .3}
  PR.beatBounce = (phase, h = 40, o = {}) => {
    const ph = ((phase % 1) + 1) % 1, sq = o.sq ?? .13;
    return { y: -Math.sin(Math.PI * ph) * h, squash: ph < sq ? 1 - (o.amt ?? .3) * (1 - ph / sq) : 1, ph };
  };
  // 바닥 그림자: 공이 높이 뜰수록 넓어지고 옅어진다. gy=바닥 y, height=공이 뜬 높이(px, 양수). o: {col, a: .3, fall: 260}
  PR.groundShadow = (c, x, gy, r, height = 0, o = {}) => {
    const k = clamp(height / (o.fall ?? 260));
    c.save(); c.globalAlpha *= (o.a ?? .3) * (1 - .7 * k); c.translate(x, gy); c.scale(1, .26); softDisc(c, 0, 0, r * 1.5 * (1 + .9 * k), o.col || [60, 40, 30], 1); c.restore();
  };
  // 착지 물결: 퍼지는 고리 n개. p(0~1). o: {r0: 12, r1: 130, n: 2, ry: .35(납작한 정도. 1=정원), col, lw: 4, a: .45}
  PR.ripple = (c, x, y, p, o = {}) => {
    if (p <= 0 || p >= 1) return;
    const n = o.n ?? 2, r0 = o.r0 ?? 12, r1 = o.r1 ?? 130, ry = o.ry ?? .35;
    c.save(); c.strokeStyle = rgba(o.col || WHT);
    for (let k = 0; k < n; k++) {
      const q = clamp((p - k * .22) / (1 - .22 * (n - 1))); if (q <= 0) continue;
      const R = lerp(r0, r1, E.o3(q)); c.globalAlpha *= 1; c.save(); c.globalAlpha *= (o.a ?? .45) * (1 - q);
      c.lineWidth = lerp(o.lw ?? 4, 1, q) / (k + 1) + .5; c.beginPath(); c.ellipse(x, y, R, R * ry, 0, 0, TAU); c.stroke(); c.restore();
    }
    c.restore();
  };
  // 누름 고리: 누른 자리에서 고리가 퍼지며 가늘어진다. o: {r: 34, grow: 1.6, lw: 10, col}
  PR.pressRing = (c, x, y, p, o = {}) => {
    if (p <= 0 || p >= 1) return;
    c.save(); c.globalAlpha *= 1 - p; c.strokeStyle = rgba(o.col || WARM); c.lineWidth = lerp(o.lw ?? 10, 1, p);
    c.beginPath(); c.arc(x, y, (o.r ?? 34) * lerp(1, o.grow ?? 1.6, E.o3(p)), 0, TAU); c.stroke(); c.restore();
  };
  // 공이 문장 마침표가 될 자리. xRight=마지막 글자의 오른쪽 끝, baseline=글자 밑선 y, px=글자 크기 → {x, y, r}
  PR.toPeriod = (xRight, baseline, px) => ({ x: xRight + px * .14, y: baseline - px * .075, r: px * .075 });

  /* ═════════ 2. 터짐·입자 ═════════ */
  // 방사 터짐: 가운데에서 선·점·조각 n개가 r0→r1로 퍼진다. p(0~1).
  // o: {n: 10, r0: 24, r1: 120, kind: 'line'|'dot'|'rect', len: 30, lw: 5, size: 8, col|cols, deg: 360, rot: 0, jitter: 0, vary: 0, ease, seed}
  PR.burst = (c, x, y, p, o = {}) => {
    if (p <= 0 || p >= 1) return;
    const n = o.n ?? 10, r0 = o.r0 ?? 24, r1 = o.r1 ?? 120, e = (o.ease || E.o3)(p), deg = (o.deg ?? 360) * Math.PI / 180, sd = o.seed ?? 0;
    const step = Math.abs(deg - TAU) < 1e-6 ? deg / n : deg / Math.max(1, n - 1), kind = o.kind || 'line';
    c.save(); c.globalAlpha *= 1 - seg(p, .6, 1); c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const a = (o.rot ?? 0) - Math.PI / 2 + i * step + (o.jitter || 0) * (rnd(i, sd) - .5), rr = lerp(r0, r1 * (1 - (o.vary || 0) * rnd(i, sd + 1)), e), col = colOf(o, i, PAL[0]);
      const cx = x + Math.cos(a) * rr, cy = y + Math.sin(a) * rr;
      if (kind === 'line') {
        const len = Math.min(rr - r0 * .5, (o.len ?? 30) * (1 - p * .8)); if (len <= 0) continue;
        c.strokeStyle = rgba(col); c.lineWidth = (o.lw ?? 5) * (1 - p * .5); c.beginPath(); c.moveTo(cx - Math.cos(a) * len, cy - Math.sin(a) * len); c.lineTo(cx, cy); c.stroke();
      } else if (kind === 'dot') dot(c, cx, cy, (o.size ?? 8) * (1 - p * .85), col);
      else { const s = (o.size ?? 10) * (1 - p * .6); c.save(); c.translate(cx, cy); c.rotate(a + p * 3); c.fillStyle = rgba(col); c.fillRect(-s / 2, -s / 2, s, s); c.restore(); }
    }
    c.restore();
  };
  // 소용돌이 입자: 바깥으로 나가며 좌우로 흔들리고 작아진다. o: {n: 8, r: 150, size: 10, swirl: .4(rad), freq: 3, col|cols, seed}
  PR.swirl = (c, x, y, p, o = {}) => {
    if (p <= 0 || p >= 1) return;
    const n = o.n ?? 8, sd = o.seed ?? 0, e = E.o3(p);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + rnd(i, sd) * .6 + (i % 2 ? 1 : -1) * (o.swirl ?? .4) * Math.sin((o.freq ?? 3) * p * 2), R = (o.r ?? 150) * (.55 + .45 * rnd(i, sd + 1)) * e;
      dot(c, x + Math.cos(a) * R, y + Math.sin(a) * R, (o.size ?? 10) * (1 - p), colOf(o, i, PAL[1]));
    }
  };
  // 색종이 터짐. b=터진 뒤 프레임. 처음엔 빠르다가 공기에 잡혀 느려지고(drag), 중력으로 떨어지며, 뒤집힌다(scaleY=cos).
  // o: {n: 80, v: 9(초속), drag: 15, grav: .03, ang: -π/2(위), spread: π·.9, size: 10, life: 130, cols, seed}
  PR.confettiBurst = (c, x, y, b, o = {}) => {
    const n = o.n ?? 80, life = o.life ?? 130; if (b <= 0 || b >= life) return;
    const v = o.v ?? 9, drag = o.drag ?? 15, grav = o.grav ?? .03, ang = o.ang ?? -Math.PI / 2, spread = o.spread ?? Math.PI * .9, sd = o.seed ?? 0, cols = o.cols || PAL;
    for (let i = 0; i < n; i++) {
      const a = ang + (rnd(i, sd) - .5) * spread, d = v * (.45 + .75 * rnd(i, sd + 1)) * drag * (1 - Math.exp(-b / drag)), end = life * (.7 + .3 * rnd(i, sd + 4));
      const al = 1 - seg(b, end * .75, end); if (al <= 0) continue;
      const s = (o.size ?? 10) * (.6 + .8 * rnd(i, sd + 5));
      c.save(); c.globalAlpha *= al;
      c.translate(x + Math.cos(a) * d + Math.sin(b / 14 + i) * 6 * rnd(i, sd + 2), y + Math.sin(a) * d + grav * b * b * (.7 + .6 * rnd(i, sd + 3)));
      c.rotate(i + b * (.05 + .1 * rnd(i, sd + 6)) * (i % 2 ? 1 : -1)); c.scale(1, Math.cos(b / 4 + i));
      c.fillStyle = rgba(pick(cols, i)); c.fillRect(-s / 2, -s / 4, s, s / 2); c.restore();
    }
  };
  // 불꽃: 고리 + 살 + 끝점. b=터진 뒤 프레임. o: {r: 150, n: 16, dur: 34, col}
  PR.firework = (c, x, y, b, o = {}) => {
    const dur = o.dur ?? 34, p = b / dur; if (p <= 0 || p >= 1) return;
    const R = (o.r ?? 150) * E.o3(p), col = o.col || PAL[1], n = o.n ?? 16;
    c.save(); c.globalCompositeOperation = 'lighter'; softDisc(c, x, y, R * .9, col, .25 * (1 - p)); c.restore();
    c.save(); c.globalAlpha *= 1 - seg(p, .5, 1); c.strokeStyle = rgba(mix(col, WHT, .35)); c.lineCap = 'round';
    c.lineWidth = lerp(4, 1, p); c.beginPath(); c.arc(x, y, R, 0, TAU); c.stroke();
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, r0 = R * lerp(.2, .75, p), dx = Math.cos(a), dy = Math.sin(a) + p * p * .25;
      c.lineWidth = 3; c.beginPath(); c.moveTo(x + dx * r0, y + dy * r0); c.lineTo(x + dx * R * .95, y + dy * R * .95); c.stroke();
      dot(c, x + dx * R * 1.12, y + dy * R * 1.12, 4 * (1 - p), mix(col, WHT, .5));
    }
    c.restore();
  };
  // 충격 고리 n개가 차례로 퍼진다. b=프레임. o: {n: 3, gap: 6, dur: 26, r0: 20, r1: 220, lw: 6, col, ry: 1, half: false(위쪽 반원만)}
  PR.shockRings = (c, x, y, b, o = {}) => {
    const n = o.n ?? 3, dur = o.dur ?? 26;
    c.save(); c.strokeStyle = rgba(o.col || WHT);
    for (let k = 0; k < n; k++) {
      const q = win(b, k * (o.gap ?? 6), dur); if (q <= 0 || q >= 1) continue;
      const R = lerp(o.r0 ?? 20, o.r1 ?? 220, E.o3(q)); c.save(); c.globalAlpha *= 1 - q; c.lineWidth = lerp(o.lw ?? 6, 1, q);
      c.beginPath(); c.ellipse(x, y, R, R * (o.ry ?? 1), 0, o.half ? Math.PI : 0, TAU); c.stroke(); c.restore();
    }
    c.restore();
  };
  // 방사선: 선이 뻗어 나간 뒤 꼬리가 따라가며 사라진다. o: {n: 22, r0: 50, r1: 230, lw: 6, col|cols, rot, deg: 360, jitter: .5, seed}
  PR.rays = (c, x, y, p, o = {}) => {
    if (p <= 0 || p >= 1) return;
    const n = o.n ?? 22, r0 = o.r0 ?? 50, r1 = o.r1 ?? 230, sd = o.seed ?? 0, deg = (o.deg ?? 360) * Math.PI / 180;
    c.save(); c.lineCap = 'round'; c.globalAlpha *= 1 - seg(p, .7, 1);
    for (let i = 0; i < n; i++) {
      const a = (o.rot ?? 0) + (i + (rnd(i, sd) - .5) * (o.jitter ?? .5)) / n * deg, len = .55 + .45 * rnd(i, sd + 1);
      const outer = lerp(r0, r0 + (r1 - r0) * len, E.o5(seg(p, 0, .6))), inner = lerp(r0, outer, E.i2(seg(p, .3, 1)));
      c.strokeStyle = rgba(colOf(o, i, PAL[1])); c.lineWidth = (o.lw ?? 6) * (.5 + .5 * rnd(i, sd + 2));
      c.beginPath(); c.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner); c.lineTo(x + Math.cos(a) * outer, y + Math.sin(a) * outer); c.stroke();
    }
    c.restore();
  };
  // 십자 반짝임(빛살 두 줄 + 가운데 빛). len=가로 빛살 반길이, a=세기(0~1)
  PR.sparkle = (c, x, y, len, a = 1, col = [255, 244, 220]) => {
    if (a <= 0 || len <= 0) return;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const [dx, dy, l] of [[1, 0, len], [0, 1, len * .7]]) {
      c.strokeStyle = lin(c, x - dx * l, y - dy * l, x + dx * l, y + dy * l, [[0, col, 0], [.5, col, a], [1, col, 0]]);
      c.lineWidth = Math.max(1.2, len * .03); c.beginPath(); c.moveTo(x - dx * l, y - dy * l); c.lineTo(x + dx * l, y + dy * l); c.stroke();
    }
    softDisc(c, x, y, len * .22, col, a); c.restore();
  };
  // 여기저기서 번갈아 반짝인다(한 번 반짝일 때마다 자리가 바뀐다). o: {area, n: 8, period: 50, len: 26, col, seed}
  PR.sparkles = (c, f, o = {}) => {
    const [x0, y0, x1, y1] = o.area || [0, 0, 960, 540], n = o.n ?? 8, sd = o.seed ?? 0;
    for (let i = 0; i < n; i++) {
      const per = (o.period ?? 50) * (.7 + .6 * rnd(i, sd)), t = f / per + rnd(i, sd + 1), cyc = Math.floor(t), ph = t - cyc, a = Math.pow(Math.sin(Math.PI * ph), 2);
      PR.sparkle(c, lerp(x0, x1, rnd(i * 31 + cyc, sd + 2)), lerp(y0, y1, rnd(i * 17 + cyc, sd + 3)), (o.len ?? 26) * (.5 + .5 * rnd(i, sd + 4)) * (.4 + .6 * a), a, o.col);
    }
  };
  // 불티: 한 점에서 계속 솟는(dir=-1) 또는 떨어지는(dir=1) 빛 알갱이. o: {n: 22, h: 160, spread: 50, life: 40, size: 5, dir: -1, col}
  PR.sparks = (c, x, y, f, o = {}) => {
    const n = o.n ?? 22, life = o.life ?? 40, sd = o.seed ?? 0;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const age = (((f / (life * (.7 + .6 * rnd(i, sd))) + rnd(i, sd + 1)) % 1) + 1) % 1;
      softDisc(c, x + (rnd(i, sd + 2) - .5) * (o.spread ?? 50) * (.3 + age) + Math.sin(f / 9 + i) * 4, y + (o.dir ?? -1) * age * (o.h ?? 160) * (.6 + .4 * rnd(i, sd + 3)),
        (o.size ?? 5) * (1.2 - age), o.col || [255, 200, 120], Math.min(1, age * 6) * (1 - age));
    }
    c.restore();
  };
  /* 범용 입자 밭: 한 방향으로 흘러가며 끝에서 사라지고 반대쪽에서 다시 나온다(상태 없음).
     o: {area: [x0,y0,x1,y1], n: 30, dir: π/2(아래. -π/2 위, 0 오른쪽), speed: 1.5(px/프레임), vary: .5(속도 편차), sway: 18, swayT: 22,
         depth: [.6, 1.4](깊이 z 범위. 속도·흔들림에 곱해진다), margin: 40, fade: 50, seed, a0(이 프레임부터 서서히 등장), fadeIn: 20,
         pass: 'back'|'front'(z가 split 이하/초과만 그림 → 사진 앞뒤 두 겹), split: 1.35,
         draw(c, i, z, f): 원점에 입자 하나를 그린다(위치·투명도는 이미 걸려 있다)} */
  PR.field = (c, f, o) => {
    const [x0, y0, x1, y1] = o.area || [0, 0, 960, 540], n = o.n ?? 30, dir = o.dir ?? Math.PI / 2, sp = o.speed ?? 1.5, vary = o.vary ?? .5;
    const [z0, z1] = o.depth || [.6, 1.4], mg = o.margin ?? 40, fd = o.fade ?? 50, sd = o.seed ?? 0, dx = Math.cos(dir), dy = Math.sin(dir), split = o.split ?? 1.35;
    const w = x1 - x0, h = y1 - y0, L = Math.abs(w * dx) + Math.abs(h * dy) + mg * 2, Lc = Math.abs(w * dy) + Math.abs(h * dx), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const fin = o.a0 == null ? 1 : win(f, o.a0, o.fadeIn ?? 20); if (fin <= 0) return;
    for (let i = 0; i < n; i++) {
      const z = lerp(z0, z1, rnd(i, sd + 1)); if ((o.pass === 'back' && z > split) || (o.pass === 'front' && z <= split)) continue;
      const u = (((f * sp * z * (1 - vary / 2 + vary * rnd(i, sd + 2)) + rnd(i, sd + 3) * L) % L) + L) % L - L / 2;
      const v = (rnd(i, sd + 4) - .5) * Lc + Math.sin(f / (o.swayT ?? 22) + i * 1.7) * (o.sway ?? 18) * z, al = fin * clamp((u + L / 2) / fd) * clamp((L / 2 - u) / fd);
      if (al <= .003) continue;
      c.save(); c.globalAlpha *= al; c.translate(cx + dx * u - dy * v, cy + dy * u + dx * v); o.draw(c, i, z, f); c.restore();
    }
  };
  // 눈: 앞뒤 두 겹으로 쓰려면 사진을 그리기 전에 pass:'back', 그린 뒤에 pass:'front'로 두 번 부른다. o: {area, n: 90, wind: .25, speed, col, pass, split, seed, a0}
  PR.snow = (c, f, o = {}) => PR.field(c, f, {
    area: o.area, n: o.n ?? 90, dir: Math.PI / 2 - (o.wind ?? .25), speed: o.speed ?? 1.3, sway: o.sway ?? 16, depth: [.5, 1.9], seed: o.seed ?? 0, pass: o.pass, split: o.split, a0: o.a0,
    draw: (c, i, z) => { const front = z > (o.split ?? 1.35); softDisc(c, 0, 0, (2.2 + 2.6 * rnd(i, 7)) * z * (front ? 1.7 : 1), o.col || WHT, front ? .5 : .9); },
  });
  // 꽃잎·낙엽: 돌고 뒤집히며 흘러간다. o: {area, n: 24, kind: 'petal'|'leaf', dir, speed: 1.2, size: 12, col|cols, seed, a0, pass}
  PR.petals = (c, f, o = {}) => PR.field(c, f, {
    area: o.area, n: o.n ?? 24, dir: o.dir ?? Math.PI / 2 - .5, speed: o.speed ?? 1.2, sway: o.sway ?? 26, swayT: 26, seed: o.seed ?? 0, a0: o.a0, pass: o.pass, depth: o.depth,
    draw: (c, i, z, ff) => {
      const s = (o.size ?? 12) * z * (.7 + .6 * rnd(i, 8)), col = colOf(o, i, [246, 170, 190]);
      c.rotate(i + ff * (.02 + .03 * rnd(i, 9)) * (i % 2 ? 1 : -1)); c.scale(1, Math.cos(ff / (7 + 5 * rnd(i, 10)) + i));
      if (o.kind === 'leaf') { c.fillStyle = rgba(col); c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * .8, s, 0); c.quadraticCurveTo(0, s * .8, -s, 0); c.fill(); c.strokeStyle = rgba(mix(col, [80, 40, 10], .4)); c.lineWidth = 1.2; c.beginPath(); c.moveTo(-s, 0); c.lineTo(s, 0); c.stroke(); }
      else { ell(c, 0, 0, s, s * .58, col); ell(c, s * .2, 0, s * .5, s * .3, mix(col, WHT, .4)); }
    },
  });
  // 색종이 비: 위에서 계속 내린다. o: {area, n: 50, speed: 2, size: 10, cols, seed, a0}
  PR.confettiRain = (c, f, o = {}) => PR.field(c, f, {
    area: o.area, n: o.n ?? 50, dir: Math.PI / 2, speed: o.speed ?? 2, sway: 22, seed: o.seed ?? 0, a0: o.a0,
    draw: (c, i, z, ff) => { const s = (o.size ?? 10) * z; c.rotate(i + ff * .06 * (i % 2 ? 1 : -1)); c.scale(1, Math.cos(ff / 4 + i)); c.fillStyle = rgba(pick(o.cols || PAL, i)); c.fillRect(-s / 2, -s / 4, s, s / 2); },
  });
  // 떠오르는 빛 먼지. o: {area, n: 24, speed: .5, size: 5, col|cols, a: .55, seed}
  PR.motes = (c, f, o = {}) => PR.field(c, f, {
    area: o.area, n: o.n ?? 24, dir: -Math.PI / 2, speed: o.speed ?? .5, sway: 14, swayT: 30, seed: o.seed ?? 0, a0: o.a0,
    draw: (c, i, z, ff) => softDisc(c, 0, 0, (o.size ?? 5) * z * (.6 + rnd(i, 7)), colOf(o, i, WHT), (o.a ?? .55) * (.6 + .4 * Math.sin(ff / 11 + i))),
  });
  // 물방울: 테두리와 반사광이 있는 원이 흔들리며 오른다. o: {area, n: 14, speed: .9, size: 9, col, seed}
  PR.bubbles = (c, f, o = {}) => PR.field(c, f, {
    area: o.area, n: o.n ?? 14, dir: -Math.PI / 2, speed: o.speed ?? .9, sway: 12, swayT: 16, seed: o.seed ?? 0, a0: o.a0,
    draw: (c, i, z) => { const r = (o.size ?? 9) * z * (.5 + rnd(i, 7)), col = o.col || WHT; dot(c, 0, 0, r, col, .16); c.strokeStyle = rgba(col, .8); c.lineWidth = 1.6; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); dot(c, -r * .35, -r * .35, r * .22, col, .9); },
  });
  // 별 반짝임(자리는 고정, 밝기만 변한다). o: {area, n: 40, col, a: .9, size: 1.6, seed}
  PR.stars = (c, f, o = {}) => {
    const [x0, y0, x1, y1] = o.area || [0, 0, 960, 540], n = o.n ?? 40, sd = o.seed ?? 0;
    for (let i = 0; i < n; i++) dot(c, lerp(x0, x1, rnd(i, sd)), lerp(y0, y1, rnd(i, sd + 1)), (o.size ?? 1.6) * (.6 + rnd(i, sd + 2)), o.col || [255, 244, 220], (o.a ?? .9) * (.3 + .7 * Math.abs(Math.sin(f / (9 + 8 * rnd(i, sd + 3)) + i))));
  };
  // 착지 먼지: 양옆으로 퍼지는 뭉게. b=착지 뒤 프레임. o: {n: 8, r: 46, dur: 18, col}
  PR.dust = (c, x, y, b, o = {}) => {
    const p = b / (o.dur ?? 18); if (p <= 0 || p >= 1) return;
    for (let i = 0; i < (o.n ?? 8); i++) softDisc(c, x + (i % 2 ? 1 : -1) * (o.r ?? 46) * E.o3(p) * (.35 + .65 * rnd(i, 3)), y - rnd(i, 4) * 12 * p, (6 + 8 * rnd(i, 5)) * (1 + p), o.col || [200, 180, 160], .55 * (1 - p));
  };

  /* ═════════ 3. 그려지는 선·표시 ═════════ */
  const pathInfo = (pts, close) => { const P = close ? [...pts, pts[0]] : pts, acc = [0]; for (let i = 1; i < P.length; i++) acc.push(acc[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return { P, acc, L: acc[acc.length - 1] }; };
  const pointAt = ({ P, acc }, d) => {
    let i = 1; while (i < P.length - 1 && acc[i] < d) i++;
    const t = clamp((d - acc[i - 1]) / Math.max(1e-6, acc[i] - acc[i - 1]));
    return [lerp(P[i - 1][0], P[i][0], t), lerp(P[i - 1][1], P[i][1], t), Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0])];
  };
  // 점 목록에서 길이 비율 t(0~1) 지점 → [x, y, 진행 각도]
  PR.along = (pts, t, close = false) => { const I = pathInfo(pts, close); return pointAt(I, I.L * clamp(t)); };
  // 선이 스스로 그려진다. pts=[[x,y],…], p(0~1). → 펜 끝 [x, y, 각도]. o: {col, lw: 5, smooth: true(둥글게 잇기), close: false, cap}
  PR.drawOn = (c, pts, p, o = {}) => {
    p = clamp(p); const I = pathInfo(pts, o.close), P = I.P;
    if (p > 0) {
      c.save(); c.strokeStyle = rgba(o.col || INKC); c.lineWidth = o.lw ?? 5; c.lineCap = o.cap || 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(P[0][0], P[0][1]);
      if (o.smooth === false || P.length < 3) for (let i = 1; i < P.length; i++) c.lineTo(P[i][0], P[i][1]);
      else { for (let i = 1; i < P.length - 1; i++) c.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2); c.lineTo(P[P.length - 1][0], P[P.length - 1][1]); }
      c.setLineDash([I.L * p, I.L * 2]); c.stroke(); c.restore();
    }
    return pointAt(I, I.L * p);
  };
  // 원이 그려진다. → 펜 끝 [x, y]. o: {col, lw: 4, start: -π/2, dir: 1, fill(색. 다 그려지면 채움), fillP(0~1)}
  PR.circleDraw = (c, x, y, r, p, o = {}) => {
    p = clamp(p); const a0 = o.start ?? -Math.PI / 2, a1 = a0 + (o.dir ?? 1) * TAU * p;
    if (o.fill && o.fillP > 0) dot(c, x, y, r, o.fill, o.fillP);
    if (p > 0) { c.save(); c.strokeStyle = rgba(o.col || INKC); c.lineWidth = o.lw ?? 4; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r, a0, a1, (o.dir ?? 1) < 0); c.stroke(); c.restore(); }
    return [x + Math.cos(a1) * r, y + Math.sin(a1) * r];
  };
  // 밑줄 긋기. o: {col, lw: 8, wavy: 0(물결 높이), from: 'left'|'center'|'right'}
  PR.underline = (c, x, y, w, p, o = {}) => {
    p = clamp(p); if (p <= 0) return;
    const x0 = o.from === 'center' ? x + w / 2 * (1 - p) : o.from === 'right' ? x + w * (1 - p) : x, n = 24, pts = [];
    for (let i = 0; i <= n; i++) pts.push([x0 + w * p * i / n, y + (o.wavy ? Math.sin((x0 + w * p * i / n - x) / 22) * o.wavy : 0)]);
    PR.drawOn(c, pts, 1, { col: o.col || PAL[0], lw: o.lw ?? 8, smooth: false });
  };
  // 선택 상자: 네 변이 그려진 뒤 모서리 네모가 톡톡 튀어나온다. t=시작 뒤 프레임. o: {col, lw: 2.5, sq: 10}
  PR.selectBox = (c, x, y, w, h, t, o = {}) => {
    const e = E.o5(win(t, 0, 16)); if (e <= 0) return;
    const col = o.col || PAL[2], s = o.sq ?? 10;
    c.save(); c.strokeStyle = rgba(col); c.lineWidth = o.lw ?? 2.5; c.beginPath();
    c.moveTo(x, y); c.lineTo(x + w * e, y); c.moveTo(x + w, y); c.lineTo(x + w, y + h * e); c.moveTo(x + w, y + h); c.lineTo(x + w - w * e, y + h); c.moveTo(x, y + h); c.lineTo(x, y + h - h * e); c.stroke();
    [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].forEach(([px, py], k) => { const q = E.spring(win(t, 12 + k * 3, 14), 5, 10) * s; c.fillStyle = '#fff'; c.fillRect(px - q / 2, py - q / 2, q, q); c.strokeRect(px - q / 2, py - q / 2, q, q); });
    c.restore();
  };
  // 점선 길 + 따라가는 표식 + 지나가면 꽂히는 깃발. o: {col, lw: 4, dash: 14, gap: 10, flags: [0~1 위치…], flagCols, pop: .06, marker(c, x, y, 각도)}
  PR.route = (c, pts, p, o = {}) => {
    p = clamp(p); const I = pathInfo(pts), col = o.col || INKC, D = o.dash ?? 14, G = o.gap ?? 10, end = I.L * p;
    c.save(); c.strokeStyle = rgba(col, .75); c.lineWidth = o.lw ?? 4; c.lineCap = 'round';
    for (let d = 0; d < end; d += D + G) { const a = pointAt(I, d), b = pointAt(I, Math.min(end, d + D)); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    (o.flags || []).forEach((t, i) => {
      const q = clamp((p - t) / (o.pop ?? .06)); if (q <= 0) return;
      const [fx, fy] = pointAt(I, I.L * t), s = E.back(q, 2.2), fc = pick(o.flagCols || PAL, i);
      c.save(); c.translate(fx, fy); c.scale(s, s); c.strokeStyle = rgba(col); c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -34); c.stroke();
      c.fillStyle = rgba(fc); c.beginPath(); c.moveTo(0, -34); c.lineTo(22, -27); c.lineTo(0, -20); c.closePath(); c.fill(); dot(c, 0, 0, 4, col); c.restore();
    });
    const tip = pointAt(I, end);
    if (o.marker) o.marker(c, tip[0], tip[1], tip[2]); else { dot(c, tip[0], tip[1], 11, WHT); dot(c, tip[0], tip[1], 7, o.markCol || PAL[0]); }
    c.restore(); return tip;
  };
  // 이음선: 두 점 사이에 늘어진 선이 자라고 양 끝 점이 톡. o: {col, lw: 3, sag: 0(아래로 처지는 px), dots: 6}
  PR.connector = (c, x0, y0, x1, y1, p, o = {}) => {
    p = clamp(p); if (p <= 0) return;
    const n = 24, pts = [], col = o.col || INKC;
    for (let i = 0; i <= n; i++) { const t = i / n * p; pts.push([lerp(x0, x1, t), lerp(y0, y1, t) + (o.sag || 0) * 4 * t * (1 - t)]); }
    PR.drawOn(c, pts, 1, { col, lw: o.lw ?? 3, smooth: false });
    if (o.dots !== 0) { dot(c, x0, y0, (o.dots ?? 6) * E.back(clamp(p * 5)), col); dot(c, x1, y1, (o.dots ?? 6) * E.back(seg(p, .85, 1)), col); }
  };
  // 확인 도장: 원이 크게 찍히듯 줄어들며 나오고 체크가 그려진다. s=반지름. o: {col, ring: true}
  PR.check = (c, x, y, s, p, o = {}) => {
    p = clamp(p); if (p <= 0) return;
    const sc = lerp(2.2, 1, E.o5(seg(p, 0, .4)));
    c.save(); c.globalAlpha *= seg(p, 0, .15); c.translate(x, y); c.scale(sc, sc);
    if (o.ring !== false) dot(c, 0, 0, s, o.col || PAL[3]);
    PR.drawOn(c, [[-s * .45, 0], [-s * .12, s * .34], [s * .48, -s * .32]], seg(p, .3, 1), { col: o.ring === false ? (o.col || PAL[3]) : WHT, lw: s * .22, smooth: false });
    c.restore();
  };
  // 수만큼 늘어나는 그림 기호(막 생긴 것은 톡 튄다). count는 소수 가능. o: {per: 10(한 줄 개수), gap: 34, kind: 'dot'|'person'|'heart'|'bar', col|cols, size: 12}
  PR.tally = (c, x, y, count, o = {}) => {
    const per = o.per ?? 10, gap = o.gap ?? 34, s = o.size ?? 12;
    for (let i = 0; i < Math.ceil(count); i++) {
      const q = E.back(clamp(count - i), 2.2), col = colOf(o, i, PAL[0]); if (q <= 0) continue;
      c.save(); c.translate(x + (i % per) * gap, y + Math.floor(i / per) * gap * 1.25); c.scale(q, q);
      if (o.kind === 'person') { dot(c, 0, -s * .8, s * .45, col); c.fillStyle = rgba(col); rrect(c, -s * .55, -s * .25, s * 1.1, s * 1.3, s * .45); c.fill(); }
      else if (o.kind === 'heart') { c.scale(s / 40, s / 40); IC.heart(c, 0, { col }); }
      else if (o.kind === 'bar') { c.fillStyle = rgba(col); rrect(c, -s * .18, -s, s * .36, s * 2, s * .18); c.fill(); }
      else dot(c, 0, 0, s * .7, col);
      c.restore();
    }
  };
  // 진행 막대: 채워지는 끝에 빛. o: {col, bg, r: h/2}
  PR.progress = (c, x, y, w, h, p, o = {}) => {
    p = clamp(p); const col = o.col || PAL[0], r = o.r ?? h / 2;
    c.save(); c.fillStyle = rgba(o.bg || [0, 0, 0], o.bg ? 1 : .1); rrect(c, x, y, w, h, r); c.fill();
    if (p > 0) { c.fillStyle = rgba(col); rrect(c, x, y, Math.max(h, w * p), h, r); c.fill(); c.globalCompositeOperation = 'lighter'; softDisc(c, x + Math.max(h, w * p) - h / 2, y + h / 2, h * 1.6, mix(col, WHT, .6), .7); }
    c.restore();
  };
  // 이퀄라이저 막대(구석에 두는 박자 표시). o: {n: 3, w: 8, gap: 6, h0: 8, h: 30, col, level(i) → 0~1(없으면 사인파)}
  PR.eqBars = (c, x, y, f, o = {}) => {
    const n = o.n ?? 3, w = o.w ?? 8;
    c.save(); c.fillStyle = rgba(o.col || PAL[0]);
    for (let i = 0; i < n; i++) { const lv = o.level ? o.level(i) : Math.abs(Math.sin(f / (5 + i * 1.3) + i * 2)), hh = (o.h0 ?? 8) + (o.h ?? 30) * clamp(lv); rrect(c, x + i * (w + (o.gap ?? 6)), y - hh, w, hh, w / 2); c.fill(); }
    c.restore();
  };
  // 진자: 놓인 뒤 u프레임 지났을 때의 각도(rad). 줄에 매단 것이 흔들리다 멎는다. o: {amp: .34, decay: 24, per: 6.6}
  PR.pendulum = (u, o = {}) => u <= 0 ? (o.amp ?? .34) : (o.amp ?? .34) * Math.exp(-u / (o.decay ?? 24)) * Math.cos(u / (o.per ?? 6.6));
  // 줄에 매달린 꼬리표(사진을 걸어도 된다). o: {x0, x1, y, sag: 30, n: 5, a0: 0, gap: 6, len: 50, col|cols, draw(c, i, f): 매단 점 아래에 그린다}
  PR.hangTags = (c, f, o = {}) => {
    const x0 = o.x0 ?? 80, x1 = o.x1 ?? 880, y = o.y ?? 80, sag = o.sag ?? 30, n = o.n ?? 5, a0 = o.a0 ?? 0, pts = [];
    for (let i = 0; i <= 30; i++) { const t = i / 30; pts.push([lerp(x0, x1, t), y + sag * 4 * t * (1 - t)]); }
    PR.drawOn(c, pts, E.o3(win(f, a0, 20)), { col: o.rope || BRN, lw: 3, smooth: false });
    for (let i = 0; i < n; i++) {
      const t = (i + 1) / (n + 1), ts = a0 + 14 + i * (o.gap ?? 6), g = E.o3(win(f, ts, 12)); if (g <= 0) continue;
      c.save(); c.translate(lerp(x0, x1, t), y + sag * 4 * t * (1 - t)); c.rotate(PR.pendulum(f - ts - 6, o) * (i % 2 ? 1 : -1));
      c.strokeStyle = rgba(o.rope || BRN); c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, (o.len ?? 50) * g); c.stroke(); c.translate(0, (o.len ?? 50) * g); c.globalAlpha *= g;
      if (o.draw) o.draw(c, i, f); else { c.fillStyle = rgba(colOf(o, i, PAL[i % 5])); rrect(c, -34, 0, 68, 44, 8); c.fill(); dot(c, 0, 8, 4, WHT); }
      c.restore();
    }
  };
  // 가랜드(삼각 깃발 줄). 줄이 그려지고 깃발이 하나씩 톡, 그 뒤 살랑거린다. o: {x0, y0, x1, y1, sag: 40, n: 9, a0, gap: 4.4, size: 34, cols, text, font}
  PR.bunting = (c, f, o = {}) => {
    const x0 = o.x0 ?? 60, y0 = o.y0 ?? 80, x1 = o.x1 ?? 900, y1 = o.y1 ?? 80, sag = o.sag ?? 40, n = o.n ?? 9, a0 = o.a0 ?? 0, s = o.size ?? 34, pts = [], ch = o.text ? chars(o.text) : null;
    for (let i = 0; i <= 30; i++) { const t = i / 30; pts.push([lerp(x0, x1, t), lerp(y0, y1, t) + sag * 4 * t * (1 - t)]); }
    for (let i = 0; i < n; i++) {
      const t = (i + .5) / n, q = E.spring(win(f, a0 + 14 + i * (o.gap ?? 4.4), 16), 5, 9); if (q <= 0) continue;
      c.save(); c.translate(lerp(x0, x1, t), lerp(y0, y1, t) + sag * 4 * t * (1 - t)); c.rotate(Math.sin(f / 14 + i) * .08 + Math.atan2(y1 - y0 + sag * 4 * (1 - 2 * t), x1 - x0)); c.scale(1, q);
      c.fillStyle = rgba(pick(o.cols || PAL, i)); c.beginPath(); c.moveTo(-s * .5, 0); c.lineTo(s * .5, 0); c.lineTo(0, s * 1.15); c.closePath(); c.fill();
      if (ch && ch[i]) { c.fillStyle = '#fff'; c.font = o.font || `900 ${s * .5}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch[i], 0, s * .38); }
      c.restore();
    }
    PR.drawOn(c, pts, E.o3(win(f, a0, 20)), { col: o.rope || BRN, lw: 3, smooth: false });
  };
  // 바느질 테두리: 땀이 차례로 놓이고 바늘 점이 앞서 간다. o: {n: 64, col, lw: 4, len: .55(땀 길이 비율)}
  PR.stitch = (c, x, y, w, h, p, o = {}) => {
    p = clamp(p); const I = pathInfo([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true), n = o.n ?? 64, col = o.col || PAL[0], seg1 = I.L / n;
    c.save(); c.strokeStyle = rgba(col); c.lineWidth = o.lw ?? 4; c.lineCap = 'round';
    for (let i = 0; i < n; i++) { const q = clamp(p * n - i); if (q <= 0) break; const a = pointAt(I, i * seg1 + seg1 * .2), b = pointAt(I, i * seg1 + seg1 * (.2 + (o.len ?? .55) * q)); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    if (p > 0 && p < 1) { const t = pointAt(I, I.L * p); dot(c, t[0], t[1], 6, mix(col, [40, 30, 30], .4)); }
    c.restore();
  };
  // 소리 고리: 계속 퍼져 나가는 호. o: {n: 3, period: 36, r0: 16, r1: 130, col, lw: 4, span: τ(호의 각도. 스피커 모양은 1.2), ang: 0(호의 방향)}
  PR.soundRings = (c, x, y, f, o = {}) => {
    const n = o.n ?? 3, span = o.span ?? TAU, ang = o.ang ?? 0;
    c.save(); c.strokeStyle = rgba(o.col || PAL[2]); c.lineCap = 'round'; c.lineWidth = o.lw ?? 4;
    for (let k = 0; k < n; k++) { const q = (((f / (o.period ?? 36) + k / n) % 1) + 1) % 1; c.save(); c.globalAlpha *= Math.min(1, q * 5) * (1 - q); c.beginPath(); c.arc(x, y, lerp(o.r0 ?? 16, o.r1 ?? 130, q), ang - span / 2, ang + span / 2); c.stroke(); c.restore(); }
    c.restore();
  };

  /* ═════════ 4. 자연 모티프(장 제목·계절 연출용) ═════════ */
  // 줄기가 자라며 잎이 번갈아 돋는다. (x,y)=뿌리. → 끝 {x, y, ang}. o: {h: 200, bend: 30, leaves: 3, col, lw: 7, sway: 0(끝이 좌우로 밀리는 px)}
  PR.stem = (c, x, y, p, o = {}) => {
    p = clamp(p); const h = o.h ?? 200, bend = o.bend ?? 30, col = o.col || GRN, sw = o.sway || 0;
    const at = t => [x + bend * t * t + sw * t * t, y - h * t], n = 20, pts = [];
    for (let i = 0; i <= n; i++) pts.push(at(i / n * p));
    if (p > 0) PR.drawOn(c, pts, 1, { col, lw: o.lw ?? 7, smooth: false });
    for (let j = 0; j < (o.leaves ?? 3); j++) {
      const t = (j + 1) / ((o.leaves ?? 3) + 1) * .85, q = E.back(clamp((p - t) / .2), 2); if (q <= 0) continue;
      const [lx, ly] = at(t), side = j % 2 ? 1 : -1, s = h * .13 * q;
      c.save(); c.translate(lx, ly); c.rotate(side * (-.5) + (side > 0 ? 0 : Math.PI) + Math.sin((o.f || 0) / 20 + j) * .06);
      c.fillStyle = rgba(mix(col, WHT, .12 * j)); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(s, -s * .9, s * 2, 0); c.quadraticCurveTo(s, s * .9, 0, 0); c.fill(); c.restore();
    }
    const tip = at(p); return { x: tip[0], y: tip[1], ang: Math.atan2(-h, 2 * (bend + sw) * p) };
  };
  // 꽃이 핀다: 꽃잎이 돌며 차례로 벌어지고 가운데가 톡. o: {r: 50, n: 8, col, ccol, rot: 0, shrink: 0(꽃잎이 도로 오므라드는 정도)}
  PR.flower = (c, x, y, p, o = {}) => {
    p = clamp(p); if (p <= 0) return;
    const r = o.r ?? 50, n = o.n ?? 8, col = o.col || [240, 110, 130];
    c.save(); c.translate(x, y);
    for (let i = 0; i < n; i++) {
      const e = E.back(seg(p, i * .04, .6 + i * .04), 1.4) * (1 - (o.shrink || 0)); if (e <= 0) continue;
      c.save(); c.rotate((o.rot ?? 0) + i / n * TAU + (1 - e) * .8); ell(c, r * .56 * e, 0, r * .46 * e, r * .26 * e, i % 2 ? col : mix(col, WHT, .25)); c.restore();
    }
    dot(c, 0, 0, r * .3 * E.back(seg(p, .3, .8), 2), o.ccol || [250, 206, 90]); c.restore();
  };
  // 줄기가 자라 끝에서 꽃이 핀다(한 번에). f, a0=시작 프레임. o: stem·flower 옵션 + {grow: 38(줄기 프레임), bloom: 30}
  PR.bloom = (c, x, y, f, a0, o = {}) => {
    const tip = PR.stem(c, x, y, E.o3(win(f, a0, o.grow ?? 38)), { ...o, f, sway: Math.sin(f / 30 + x) * (o.swayAmp ?? 6) });
    PR.flower(c, tip.x, tip.y, win(f, a0 + (o.grow ?? 38) * .8, o.bloom ?? 30), { ...o, rot: Math.sin(f / 40 + x) * .1 });
    return tip;
  };
  // 민들레 홀씨 공: 가는 살이 자라고 끝에 점. o: {r: 80, n: 28, col, rot: 0}
  PR.dandelion = (c, x, y, p, o = {}) => {
    p = clamp(p); if (p <= 0) return;
    const r = o.r ?? 80, n = o.n ?? 28, col = o.col || WHT;
    c.save(); c.strokeStyle = rgba(col, .85); c.lineWidth = 1.4;
    for (let i = 0; i < n; i++) {
      const a = (o.rot ?? 0) + i / n * TAU + rnd(i, 3) * .1, L = r * (.78 + .22 * rnd(i, 4)) * E.o3(seg(p, i / n * .3, .7 + i / n * .3)); if (L <= 0) continue;
      const tx = x + Math.cos(a) * L, ty = y + Math.sin(a) * L; c.beginPath(); c.moveTo(x, y); c.lineTo(tx, ty); c.stroke(); softDisc(c, tx, ty, 5, col, .9);
    }
    dot(c, x, y, r * .1, o.ccol || [220, 200, 150]); c.restore();
  };
  // 꽃이 민들레 홀씨로 바뀐다: 꽃잎은 비틀리며 오므라들고(q) 살이 자란다. q(0~1)
  PR.flowerToDandelion = (c, x, y, q, o = {}) => { PR.flower(c, x, y, 1, { ...o, shrink: E.io(clamp(q * 1.4)), rot: q * 1.2 }); PR.dandelion(c, x, y, seg(q, .15, 1), { ...o, r: o.dr ?? (o.r ?? 50) * 1.7, col: o.dcol }); };
  // 홀씨 하나: 아래 매달린 것(씨앗 또는 o.draw로 그린 것) + 대 + 부채꼴 살 13개. s=크기 배율, rot=기울기. o: {col, n: 13, stalk: 46, draw(c)}
  PR.dandelionSeed = (c, x, y, s = 1, rot = 0, o = {}) => {
    const col = o.col || WHT, L = (o.stalk ?? 46) * s, n = o.n ?? 13;
    c.save(); c.translate(x, y); c.rotate(rot); c.strokeStyle = rgba(col, .9); c.lineWidth = 1.5 * s; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -L); c.stroke();
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i / (n - 1) - .5) * 2.2, fx = Math.cos(a) * 26 * s, fy = -L + Math.sin(a) * 26 * s; c.lineWidth = s; c.beginPath(); c.moveTo(0, -L); c.lineTo(fx, fy); c.stroke(); dot(c, fx, fy, 2.2 * s, col, .9); }
    if (o.draw) o.draw(c); else ell(c, 0, 4 * s, 3.5 * s, 7 * s, o.seedCol || BRN);
    c.restore();
  };
  // 나무: 줄기가 자라고 가지가 뻗고 잎 뭉치가 톡톡 달린 뒤 살랑거린다. (x,y)=밑동. o: {h: 300, n: 30, cols, lean: 14, trunk}
  PR.tree = (c, x, y, f, a0 = 0, o = {}) => {
    const h = o.h ?? 300, lean = o.lean ?? 14, tc = o.trunk || [128, 84, 52], g = E.o3(win(f, a0, 40)); if (g <= 0) return;
    const at = t => [x + lean * t * t, y - h * .62 * t], tw = h * .07;
    c.save(); c.fillStyle = rgba(tc); c.beginPath();
    for (let i = 0; i <= 12; i++) { const t = i / 12 * g, [px, py] = at(t); c.lineTo(px - tw * (1 - t * .65), py); }
    for (let i = 12; i >= 0; i--) { const t = i / 12 * g, [px, py] = at(t); c.lineTo(px + tw * (1 - t * .65), py); }
    c.closePath(); c.fill();
    const top = at(1); c.strokeStyle = rgba(tc); c.lineCap = 'round';
    for (let j = 0; j < 5; j++) {
      const q = E.o3(win(f, a0 + 22 + j * 4, 24)); if (q <= 0) continue;
      const [bx, by] = at(.55 + j * .09), a = -Math.PI / 2 + (j - 2) * .52, L = h * (.24 + .05 * (j % 2)) * q;
      c.lineWidth = tw * (.6 - j * .05); c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(bx + Math.cos(a) * L * .6, by + Math.sin(a) * L * .3, bx + Math.cos(a) * L, by + Math.sin(a) * L); c.stroke();
    }
    const cols = o.cols || [[232, 140, 50], [240, 178, 60], [206, 92, 48], [230, 120, 60]], n = o.n ?? 30;
    for (let i = 0; i < n; i++) {
      const q = E.spring(win(f, a0 + 40 + i * 1.6, 16), 4.6, 8); if (q <= 0) continue;
      const a = rnd(i, 1) * TAU, rr = Math.sqrt(rnd(i, 2));
      dot(c, top[0] + Math.cos(a) * rr * h * .36 + Math.sin(f / 26 + i) * 3, top[1] - h * .12 + Math.sin(a) * rr * h * .27, h * (.06 + .06 * rnd(i, 3)) * q, pick(cols, i), .96);
    }
    c.restore();
  };
  // 물결 높이. 띠 k(0=맨 뒤)의 x 자리에서의 y. 떠 있는 것은 이 값으로 띄운다. o: {y: 360, gap: 26, len: 110, amp: 8, speed: .05, rise: 1}
  PR.waveY = (x, f, k = 0, o = {}) => (o.y ?? 360) + k * (o.gap ?? 26) + (1 - (o.rise ?? 1)) * 300 + Math.sin(x * TAU / ((o.len ?? 110) - 16 * k) + f * (o.speed ?? .05) * (1 + k * .3) + k * 1.7) * ((o.amp ?? 8) + 3 * k);
  // 물결 띠 하나(뒤 띠 → 떠 있는 것 → 앞 띠 순서로 그리면 반쯤 잠겨 보인다)
  PR.waveBand = (c, f, k, o = {}) => {
    const x0 = o.x0 ?? 0, x1 = o.x1 ?? 960, cols = o.cols || [[120, 190, 230], [84, 160, 216], [56, 128, 196]];
    c.save(); c.fillStyle = rgba(pick(cols, k), o.a ?? .92); c.beginPath(); c.moveTo(x0, o.bottom ?? 540);
    for (let x = x0; x <= x1; x += 8) c.lineTo(x, PR.waveY(x, f, k, o)); c.lineTo(x1, PR.waveY(x1, f, k, o)); c.lineTo(x1, o.bottom ?? 540); c.closePath(); c.fill(); c.restore();
  };
  // 물결 전체. o.between(k): 띠 k를 그리기 직전에 불린다(k번째 띠 뒤에 놓을 것을 그린다). o: waveY 옵션 + {bands: 3, cols, bottom}
  PR.waves = (c, f, o = {}) => { for (let k = 0; k < (o.bands ?? 3); k++) { if (o.between) o.between(k); PR.waveBand(c, f, k, o); } };
  // 물에 뜬 것의 자세: → {y, rot}(물결 기울기에 따라 까딱인다)
  PR.floatOn = (x, f, k = 0, o = {}) => ({ y: PR.waveY(x, f, k, o), rot: Math.atan2(PR.waveY(x + 20, f, k, o) - PR.waveY(x - 20, f, k, o), 40) * .7 });
  // 해: 빛무리 + 도는 빛살(길고 짧게 번갈아) + 원반. pulse(0~1)를 주면 박에 맞춰 빛살이 길어진다. o: {rays: 14, len: 22, col, spin: .008}
  PR.sun = (c, x, y, r, f, o = {}) => {
    if (r <= 0) return;
    const col = o.col || [255, 196, 72], n = o.rays ?? 14, pu = o.pulse || 0;
    c.save(); c.globalCompositeOperation = 'lighter'; softDisc(c, x, y, r * 3 + pu * 20, col, .3); c.restore();
    c.save(); c.translate(x, y); c.rotate(f * (o.spin ?? .008)); c.strokeStyle = rgba(col); c.lineCap = 'round'; c.lineWidth = r * .12;
    for (let i = 0; i < n; i++) { const a = i / n * TAU, L = (o.len ?? 22) * (i % 2 ? .6 : 1) * (1 + .12 * Math.sin(f / 16 + i)) + pu * 13; c.beginPath(); c.moveTo(Math.cos(a) * r * 1.28, Math.sin(a) * r * 1.28); c.lineTo(Math.cos(a) * (r * 1.28 + L), Math.sin(a) * (r * 1.28 + L)); c.stroke(); }
    c.restore();
    const g = c.createRadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r); g.addColorStop(0, rgba(mix(col, WHT, .6))); g.addColorStop(1, rgba(col)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  };
  // 달: 빛무리 + 원반 + 분화구. o: {col, glow: 1}
  PR.moon = (c, x, y, r, o = {}) => {
    const col = o.col || [252, 226, 130];
    c.save(); c.globalCompositeOperation = 'lighter'; softDisc(c, x, y, r * 2.6, col, .28 * (o.glow ?? 1)); c.restore();
    dot(c, x, y, r, col); const d = mix(col, [150, 120, 40], .25); dot(c, x - r * .3, y - r * .2, r * .18, d); dot(c, x + r * .32, y + r * .28, r * .12, d); dot(c, x + r * .1, y - r * .5, r * .08, d);
  };
  // 구름: 옆으로 흘러가며 가까운 것(par 큼)이 빠르고 크다. o: {area, n: 7, speed: .4, par: [.3, 1], col, a: .9, seed}
  PR.clouds = (c, f, o = {}) => {
    const [x0, y0, x1, y1] = o.area || [0, 0, 960, 260], n = o.n ?? 7, sd = o.seed ?? 0, [p0, p1] = o.par || [.3, 1], L = x1 - x0 + 400;
    for (let i = 0; i < n; i++) {
      const par = lerp(p0, p1, rnd(i, sd)), x = x0 - 200 + ((((f * (o.speed ?? .4) * par + rnd(i, sd + 1) * L) % L) + L) % L), y = lerp(y0, y1, rnd(i, sd + 2)), s = 40 * (.5 + par * .7);
      c.save(); c.globalAlpha *= (o.a ?? .9) * (.5 + .5 * par) * clamp((x - x0 + 200) / 80) * clamp((x1 + 200 - x) / 80); c.fillStyle = rgba(o.col || WHT); c.translate(x, y);
      c.beginPath(); c.arc(-s * .9, 0, s * .55, 0, TAU); c.arc(-s * .2, -s * .35, s * .75, 0, TAU); c.arc(s * .6, -s * .1, s * .6, 0, TAU); c.arc(s * 1.2, s * .1, s * .42, 0, TAU); c.fill(); rrect(c, -s * 1.4, 0, s * 3, s * .55, s * .27); c.fill(); c.restore();
    }
  };
  // 능선: 뒷산부터 차례로 솟고, 겹마다 다른 빠르기로 좌우로 미끄러진다(시차). o: {layers: 4, w: 960, base: 540, h: 220, cols, gap: 13, dur: 46, seed, drift: 26}
  PR.ridges = (c, f, a0 = 0, o = {}) => {
    const NL = o.layers ?? 4, w = o.w ?? 960, base = o.base ?? 540, hh = o.h ?? 220, sd = o.seed ?? 0, cols = o.cols || [[196, 214, 226], [150, 184, 196], [104, 150, 150], [70, 116, 108]];
    for (let k = 0; k < NL; k++) {
      const e = E.spring(win(f, a0 + k * (o.gap ?? 13), o.dur ?? 46), 4.2, 7.2); if (e <= 0) continue;
      const kk = (k + 1) / NL, H = hh * (1 - k * .16), ox = Math.sin(f / 190 + k) * (o.drift ?? 26) * kk, top = base - H * (1 - k * .12);
      c.save(); c.translate(ox, (1 - e) * (H + 60)); c.fillStyle = lin(c, 0, top, 0, base, [[0, pick(cols, k)], [1, mix(pick(cols, k), WHT, .25)]]); c.beginPath(); c.moveTo(-60, base + 4);
      for (let i = 0; i <= 24; i++) { const x = -60 + (w + 120) * i / 24; c.lineTo(x, base - H * (1 - k * .12) * (.42 + .3 * Math.sin(i * (.5 + .12 * k) + rnd(k, sd) * 9) + .28 * Math.sin(i * 1.3 + rnd(k, sd + 1) * 9))); }
      c.lineTo(w + 60, base + 4); c.closePath(); c.fill(); c.restore();
    }
  };
  // 김: 물결치는 줄이 피어오르며 사라진다. (x,y)=김이 나는 자리. o: {n: 3, h: 70, gap: 22, col, lw: 6, period: 40}
  PR.steam = (c, f, x, y, o = {}) => {
    const n = o.n ?? 3, h = o.h ?? 70;
    c.save(); c.lineCap = 'round'; c.lineWidth = o.lw ?? 6;
    for (let k = 0; k < n; k++) {
      const ph = (((f / (o.period ?? 40) + k / n) % 1) + 1) % 1, yy = y - ph * h; c.strokeStyle = rgba(o.col || WHT, Math.sin(ph * Math.PI) * .75); c.beginPath();
      for (let j = 0; j <= 8; j++) { const q = j / 8, px = x + (k - (n - 1) / 2) * (o.gap ?? 22) + Math.sin(q * 5 + f / 9 + k) * 7, py = yy - q * h * .35; j ? c.lineTo(px, py) : c.moveTo(px, py); }
      c.stroke();
    }
    c.restore();
  };
  // 초: 몸통이 자라고(grow) 불이 붙어(lit) 일렁인다. (x,y)=바닥. o: {h: 60, w: 14, col, grow: 1, lit: 1}
  PR.candle = (c, x, y, f, o = {}) => {
    const h = (o.h ?? 60) * clamp(o.grow ?? 1), w = o.w ?? 14, lit = clamp(o.lit ?? 1); if (h <= 0) return;
    c.save(); c.fillStyle = rgba(o.col || [250, 170, 190]); rrect(c, x - w / 2, y - h, w, h, 3); c.fill();
    if (lit > 0) { const fl = (1 + .18 * Math.sin(f / 3 + x)) * lit; c.globalCompositeOperation = 'lighter'; softDisc(c, x, y - h - 12, 30 * lit, [255, 180, 80], .35); c.globalCompositeOperation = 'source-over'; ell(c, x + Math.sin(f / 5 + x) * 1.5, y - h - 11 * fl, 6 * fl, 12 * fl, [255, 190, 60]); ell(c, x, y - h - 8 * fl, 3 * fl, 6 * fl, [255, 245, 200]); }
    c.restore();
  };

  /* ═════════ 5. 납작 그림 아이콘과 '빈자리에서 계속 움직이는' 움직임 ═════════ */
  // 아이콘은 원점 중심, 지름 100쯤. o.col로 주색을 바꾼다.
  const IC = {
    heart(c, f, o) { c.fillStyle = rgba(o.col || [240, 96, 120]); c.beginPath(); c.moveTo(0, 34); c.bezierCurveTo(-56, 0, -32, -44, 0, -18); c.bezierCurveTo(32, -44, 56, 0, 0, 34); c.fill(); ell(c, -15, -15, 6, 9, WHT, -.5, .5); },
    star(c, f, o) { c.fillStyle = rgba(o.col || [246, 190, 60]); starPath(c, 42, 18); c.fill(); },
    balloon(c, f, o) {
      const col = o.col || PAL[0]; c.strokeStyle = 'rgba(120,100,80,.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 44); c.quadraticCurveTo(8 * Math.sin(f / 10), 70, 0, 96); c.stroke();
      ell(c, 0, 0, 34, 42, col); c.fillStyle = rgba(col); c.beginPath(); c.moveTo(-6, 46); c.lineTo(6, 46); c.lineTo(0, 38); c.fill(); ell(c, -12, -14, 7, 12, WHT, -.4, .45);
    },
    note(c, f, o) { const col = o.col || [90, 90, 160]; c.save(); c.rotate(-.2); ell(c, -10, 26, 15, 11, col, -.3); c.fillStyle = rgba(col); c.fillRect(1, -38, 6, 64); c.beginPath(); c.moveTo(1, -38); c.quadraticCurveTo(32, -28, 28, -2); c.quadraticCurveTo(22, -20, 7, -22); c.fill(); c.restore(); },
    leaf(c, f, o) { const col = o.col || [220, 110, 40]; c.fillStyle = rgba(col); c.beginPath(); c.moveTo(0, -42); c.bezierCurveTo(38, -24, 34, 24, 0, 40); c.bezierCurveTo(-34, 24, -38, -24, 0, -42); c.fill(); c.strokeStyle = rgba(mix(col, [80, 40, 10], .45)); c.lineWidth = 3; c.beginPath(); c.moveTo(0, -30); c.lineTo(0, 52); c.stroke(); },
    gift(c, f, o) {
      const col = o.col || PAL[2], rb = o.ribbon || [246, 190, 60]; c.fillStyle = rgba(col); rrect(c, -40, -14, 80, 56, 6); c.fill(); c.fillStyle = rgba(mix(col, WHT, .2)); rrect(c, -46, -28, 92, 20, 5); c.fill();
      c.fillStyle = rgba(rb); c.fillRect(-7, -28, 14, 70); ell(c, -14, -36, 14, 9, rb, .5); ell(c, 14, -36, 14, 9, rb, -.5);
    },
    coin(c, f, o) { dot(c, 0, 0, 34, [232, 180, 50]); dot(c, 0, 0, 26, [250, 210, 90]); c.save(); c.scale(.42, .42); c.fillStyle = rgba([210, 150, 36]); starPath(c, 42, 18); c.fill(); c.restore(); },
    bowl(c, f, o) {
      const col = o.col || [236, 120, 60]; PR.steam(c, f, 0, -26, { h: 70, col: o.steam || [190, 190, 190] });
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-52, -18); c.quadraticCurveTo(-48, 40, 0, 40); c.quadraticCurveTo(48, 40, 52, -18); c.closePath(); c.fill();
      c.fillStyle = rgba(col); c.fillRect(-50, -4, 100, 9); ell(c, 0, -18, 52, 11, o.soup || [246, 214, 160]); ell(c, 0, 42, 22, 5, mix(col, WHT, .3));
    },
    apple(c, f, o) {
      c.fillStyle = rgba(o.col || [222, 62, 56]); c.beginPath(); c.moveTo(0, -24); c.bezierCurveTo(26, -44, 52, -14, 40, 16); c.bezierCurveTo(30, 44, 10, 44, 0, 36); c.bezierCurveTo(-10, 44, -30, 44, -40, 16); c.bezierCurveTo(-52, -14, -26, -44, 0, -24); c.fill();
      ell(c, -18, -8, 8, 13, WHT, 0, .4); c.strokeStyle = rgba(BRN); c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -24); c.lineTo(4, -44); c.stroke(); ell(c, 18, -40, 15, 7, GRN, -.5);
    },
    cake(c, f, o) {
      c.fillStyle = rgba([250, 236, 220]); rrect(c, -50, -6, 100, 46, 10); c.fill(); c.fillStyle = rgba(o.col || [240, 140, 160]); rrect(c, -50, -10, 100, 14, 7); c.fill();
      [-24, 0, 24].forEach((x, k) => PR.candle(c, x, -10, f + k * 9, { h: 28, w: 8, col: k % 2 ? [120, 170, 230] : [250, 170, 230] }));
    },
    flake(c, f, o) { c.save(); c.strokeStyle = rgba(o.col || [150, 200, 240]); c.lineWidth = 5; c.lineCap = 'round'; for (let k = 0; k < 3; k++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-30, 0); c.lineTo(30, 0); c.stroke(); } dot(c, 0, 0, 7, WHT); c.restore(); },
    bird(c, f, o) { const w = Math.sin(f / 4) * 14; c.strokeStyle = rgba(o.col || [90, 80, 70]); c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-32, -w); c.quadraticCurveTo(-14, -12, 0, 4); c.quadraticCurveTo(14, -12, 32, -w); c.stroke(); },
    butterfly(c, f, o) { const w = .35 + .65 * Math.abs(Math.sin(f / 3.2)), col = o.col || [246, 160, 70]; c.save(); c.scale(w, 1); ell(c, -18, -12, 20, 16, col, -.4); ell(c, 18, -12, 20, 16, col, .4); ell(c, -12, 12, 13, 11, mix(col, WHT, .3), .4); ell(c, 12, 12, 13, 11, mix(col, WHT, .3), -.4); c.restore(); ell(c, 0, 0, 4, 18, [80, 60, 50]); },
    bus(c, f, o) { const col = o.col || [246, 190, 60]; c.fillStyle = rgba(col); rrect(c, -60, -34, 120, 60, 14); c.fill(); c.fillStyle = rgba([200, 230, 250]); for (let k = 0; k < 4; k++) { rrect(c, -50 + k * 26, -24, 20, 20, 4); c.fill(); } [-34, 34].forEach(x => { dot(c, x, 28, 13, [60, 60, 70]); dot(c, x, 28, 5, [200, 200, 200]); }); },
  };
  PR.ICONS = IC;
  // 아이콘 하나 그리기. s=크기 배율(1 = 지름 100쯤). o: {col, rot, alpha, …아이콘별 옵션}
  PR.icon = (c, name, x, y, s, f, o = {}) => { if (s <= .02 || !IC[name]) return; c.save(); c.globalAlpha *= o.alpha ?? 1; c.translate(x, y); c.rotate(o.rot || 0); c.scale(s, s); IC[name](c, f, o); c.restore(); };
  /* 움직임: 소품이 박에 맞춰 들어온 뒤 장면이 끝날 때까지 빈자리에서 계속 움직인다. 공통 P: {icon, s: .5, a0: 0(등장 프레임), bf: 15(박 길이, 프레임), col|cols}
     row  — at: [[x,y]…] 자리에 반 박 간격으로 톡 나와 둥실거린다.  amp: 7, rot: .08
     rain — r: [x0,y0,x1,y1] 안에서 계속 내린다.  n: 8, speed: 1.6
     rise — r 안에서 계속 떠오른다.  n: 6, speed: 1.1
     roll — x: [x0,x1] 사이를 굴러 들어와 좌우로 데굴데굴(미끄러지지 않게 회전 = 이동 거리/반지름).  y
     drive — x: [x0,x1]를 왼쪽에서 오른쪽으로 계속 지나간다.  y, speed: 2.2
     fly  — r 안을 8자 꼴로 날아다닌다.  n: 2
     drop — (x, y0)에서 (x, y1)로 계속 떨어져 쌓인다.  n: 5 */
  const popS = (f, t0) => E.spring(win(f, t0, 18), 5, 9);
  PR.move = {
    row(c, f, P) { const bf = P.bf ?? 15; P.at.forEach(([x, y], i) => { const p = popS(f, (P.a0 ?? 0) + i * bf / 2), ph = f / 15 + i * 1.3; PR.icon(c, P.icon, x, y + Math.sin(ph) * (P.amp ?? 7), (P.s ?? .5) * p, f, { ...P, col: colOf(P, i), rot: Math.sin(ph * .7) * (P.rot ?? .08) }); }); },
    rain(c, f, P) { PR.field(c, f, { area: P.r, n: P.n ?? 8, speed: P.speed ?? 1.6, sway: 14, seed: P.seed ?? 0, a0: P.a0 ?? 0, fadeIn: P.bf ?? 15, draw: (c, i, z, ff) => PR.icon(c, P.icon, 0, 0, (P.s ?? .3) * z, ff, { ...P, col: colOf(P, i), rot: ff / 30 + i }) }); },
    rise(c, f, P) { PR.field(c, f, { area: P.r, n: P.n ?? 6, dir: -Math.PI / 2, speed: P.speed ?? 1.1, sway: 18, swayT: 17, seed: P.seed ?? 0, a0: P.a0 ?? 0, fadeIn: P.bf ?? 15, draw: (c, i, z, ff) => PR.icon(c, P.icon, 0, 0, (P.s ?? .35) * z, ff, { ...P, col: colOf(P, i), rot: Math.sin(ff / 20 + i) * .25 }) }); },
    roll(c, f, P) {
      const [x0, x1] = P.x, bf = P.bf ?? 15, t0 = P.a0 ?? 0, p = E.o3(win(f, t0, 2 * bf)), u = (f - t0) / 90, s = P.s ?? .5, x = lerp(P.from ?? x0 - 300, lerp(x0, x1, .5 + .5 * Math.sin(u)), p);
      PR.icon(c, P.icon, x, P.y - Math.abs(Math.sin(u * 3)) * 4 * p, s, f, { ...P, rot: (x - x0) / (42 * s), alpha: clamp(p * 3) });
    },
    drive(c, f, P) { const [x0, x1] = P.x, t0 = P.a0 ?? 0, L = x1 - x0 + 300, x = x0 - 150 + ((((f - t0) * (P.speed ?? 2.2)) % L) + L) % L; PR.icon(c, P.icon, x, P.y - Math.abs(Math.sin(f / 5)) * 3, P.s ?? .5, f, { ...P, alpha: win(f, t0, P.bf ?? 15) * clamp((x - x0 + 150) / 120) * clamp((x1 + 150 - x) / 120) }); },
    fly(c, f, P) { const [x0, y0, x1, y1] = P.r; for (let i = 0; i < (P.n ?? 2); i++) { const p = popS(f, (P.a0 ?? 0) + i * (P.bf ?? 15)), u = f / 60 + i * 2.1; PR.icon(c, P.icon, (x0 + x1) / 2 + (x1 - x0) / 2 * Math.sin(u * .9 + i), (y0 + y1) / 2 + (y1 - y0) / 2 * Math.sin(u * 1.7 + i * 3), (P.s ?? .4) * p, f, { ...P, col: colOf(P, i), rot: Math.cos(u * .9 + i) * .3 }); } },
    drop(c, f, P) { const n = P.n ?? 5, per = 2 * (P.bf ?? 15), t0 = P.a0 ?? 0; for (let i = 0; i < n; i++) { if (f < t0 + i * per / n) continue; const u = ((((f - t0) / per + i / n) % 1) + 1) % 1; PR.icon(c, P.icon, P.x + Math.sin(i * 2) * 10, lerp(P.y0, P.y1, u * u), P.s ?? .4, f, { ...P, rot: u * 6 + i, alpha: clamp(u * 8) * clamp((1 - u) * 10) }); } },
  };

  /* ═════════ 6. 모양으로 모이는 점(글자·하트 …) ═════════ */
  // 모양을 한 번 그려 본 뒤 그 안에서 점 n개쯤을 고르게 뽑는다(결과는 key로 캐시). paint(g, w, h): 불투명하게 칠한 곳이 모양이다.
  // → {pts: [{x, y}…], step(점 간격), n}.  주의: 글자 모양은 폰트 로딩이 끝난 뒤(= draw 안에서) 불러야 한다.
  const _shapes = new Map();
  PR.sampleShape = (key, paint, n = 200, w = 960, h = 540) => {
    if (_shapes.has(key)) return _shapes.get(key);
    const cvs = mkc(w, h), g = cvs.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; paint(g, w, h);
    const d = g.getImageData(0, 0, w, h).data; let pts = [], step = 60;
    for (; step >= 3; step *= .96) { pts = []; for (let y = step / 2; y < h; y += step) for (let x = step / 2; x < w; x += step) if (d[((y | 0) * w + (x | 0)) * 4 + 3] > 128) pts.push({ x, y }); if (pts.length >= n) break; }   // 간격을 4%씩 좁혀 가며 n개가 될 때까지
    if (pts.length > n) pts = Array.from({ length: n }, (_, i) => pts[Math.floor(i * pts.length / n)]);
    const S = { pts, step, n: pts.length }; _shapes.set(key, S); return S;
  };
  PR.textShape = (str, font, n, cx = 480, cy = 270, w = 960, h = 540) => PR.sampleShape(['t', str, font, n, cx, cy, w, h].join('|'), g => { g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, cx, cy); }, n, w, h);
  PR.heartPath = (g, cx, cy, s) => { g.beginPath(); g.moveTo(cx, cy + s * .9); g.bezierCurveTo(cx - s * 1.7, cy - s * .1, cx - s * .9, cy - s * 1.35, cx, cy - s * .45); g.bezierCurveTo(cx + s * .9, cy - s * 1.35, cx + s * 1.7, cy - s * .1, cx, cy + s * .9); g.closePath(); };
  PR.heartShape = (n, cx = 480, cy = 270, s = 150, w = 960, h = 540) => PR.sampleShape(['h', n, cx, cy, s, w, h].join('|'), g => { PR.heartPath(g, cx, cy, s); g.fill(); }, n, w, h);
  // 점(또는 사진 조각)들이 흩어진 곳에서 모양으로 모인다. S=sampleShape 결과.
  // o: {a0: 0, dur: 50, jitter: 30(출발 시차 폭), from: [x,y] | i => [x,y](없으면 화면 밖 타원), arc: 0(가는 길에 솟는 높이), ease, seed}
  // draw(c, i, x, y, p, step): 점 하나를 그린다(p = 그 점의 진행률)
  PR.toShape = (c, f, S, o = {}, draw) => {
    const a0 = o.a0 ?? 0, dur = o.dur ?? 50, sd = o.seed ?? 0, ease = o.ease || E.io;
    S.pts.forEach((pt, i) => {
      const p = ease(win(f, a0 + rnd(i, sd) * (o.jitter ?? 30), dur)), a = rnd(i, sd + 1) * TAU;
      const fr = typeof o.from === 'function' ? o.from(i) : o.from || [480 + Math.cos(a) * 700, 270 + Math.sin(a) * 480];
      (draw || ((c, i, x, y, p, st) => dot(c, x, y, st * .44 * (.4 + .6 * p), pick(PAL, i))))(c, i, lerp(fr[0], pt.x, p), lerp(fr[1], pt.y, p) - Math.sin(Math.PI * p) * (o.arc || 0), p, S.step);
    });
  };

  /* ═════════ 7. 배경(BGX). 공통 인자 (c, f, w, h, …). 배경은 멈춰 있지 않게, 두 겹 이상으로 ═════════ */
  // 크림 종이 + 색 번짐: 큰 색 얼룩이 천천히 떠다니고 작은 점이 오르며, 전체가 아주 느리게 숨 쉰다.
  // o: {cols: [3색 그라데이션], pal(얼룩·점 색들), blobs: 5, dots: 30, a: .2}
  BGX.paper = (c, f, w, h, o = {}) => {
    const cols = o.cols || [[253, 247, 238], [251, 238, 218], [247, 224, 204]], pal = o.pal || [[255, 190, 150], [255, 220, 140], [170, 210, 240], [250, 170, 190], [180, 224, 190]];
    c.save(); c.fillStyle = lin(c, 0, 0, w, h, [[0, cols[0]], [.55, cols[1]], [1, cols[2]]]); c.fillRect(0, 0, w, h);
    const z = 1.015 + .015 * Math.sin(f / 200); c.translate(w / 2, h / 2); c.scale(z, z); c.translate(-w / 2, -h / 2);
    for (let i = 0; i < (o.blobs ?? 5); i++) {
      const R = w * (.2 + .14 * rnd(i, 1)), span = h + R * 2, y = h + R - ((((f * (.1 + .06 * rnd(i, 2)) + rnd(i, 3) * span) % span) + span) % span);
      softDisc(c, w * rnd(i, 4) + Math.sin(f / 80 + i * 2) * 8, y, R, pick(pal, i), (o.a ?? .2) * clamp((y + R) / R) * clamp((h + R - y) / R));
    }
    PR.field(c, f, { area: [0, 0, w, h], n: o.dots ?? 30, dir: -Math.PI / 2, speed: .35, sway: 8, swayT: 40, draw: (c, i, zz, ff) => dot(c, 0, 0, (1.2 + 2 * rnd(i, 6)) * zz, pick(pal, i), .3 + .25 * Math.sin(ff / 11 + i)) });
    c.restore();
  };
  // 메시 그라데이션: 큰 색 덩어리 3~4개가 서로 다른 주기(22·26·30초)로 닫힌 길을 돈다(이음매 없이 반복 가능).
  // o: {base, cols, r: .55(화면 긴 변 대비), a: .55, dark: false(어두운 바탕이면 true → 빛처럼 더해진다)}
  BGX.mesh = (c, f, w, h, o = {}) => {
    const cols = o.cols || [[255, 170, 130], [255, 214, 120], [150, 200, 250], [250, 160, 200]], R = Math.max(w, h) * (o.r ?? .55);
    c.save(); c.fillStyle = rgba(o.base || (o.dark ? [24, 20, 44] : [252, 244, 236])); c.fillRect(0, 0, w, h); if (o.dark) c.globalCompositeOperation = 'screen';
    cols.forEach((col, i) => { const t = f / FPS / (22 + i * 4) * TAU + i * 2.1; softDisc(c, w * (.5 + .34 * Math.cos(t + i)), h * (.5 + .34 * Math.sin(t * (i % 2 ? 1 : -1) + i * 1.7)), R, col, o.a ?? .55); });
    c.restore();
  };
  // 색이 차례로 바뀌는 세로 그라데이션. stops = [[위, 아래], …], t = 진행(0 → stops.length-1; 소수는 사이 색). 예: t = f / 240
  BGX.shift = (c, t, w, h, stops) => {
    const n = stops.length, tt = clamp(t, 0, n - 1), i = Math.min(n - 2, Math.floor(tt)), q = n > 1 ? E.s(tt - i) : 0, A0 = stops[Math.max(0, i)], B0 = stops[Math.min(n - 1, i + 1)];
    c.save(); c.fillStyle = lin(c, 0, 0, 0, h, [[0, mix(A0[0], B0[0], q)], [1, mix(A0[1], B0[1], q)]]); c.fillRect(0, 0, w, h); c.restore();
  };
  // 밤 → 노을 하늘. lift(0 밤 ~ 1 노을)에 따라 색이 밝아지고 별이 옅어진다. o: {stars: 40, night, sunset}
  BGX.sky = (c, f, w, h, lift = 0, o = {}) => {
    const N = o.night || [[30, 20, 56], [84, 44, 88]], Su = o.sunset || [[112, 84, 160], [252, 176, 124]];
    c.save(); c.fillStyle = lin(c, 0, 0, 0, h, [[0, mix(N[0], Su[0], lift)], [1, mix(N[1], Su[1], lift)]]); c.fillRect(0, 0, w, h);
    PR.stars(c, f, { area: [0, 0, w, h * .75], n: o.stars ?? 40, a: .9 * (1 - lift * .85) }); c.restore();
  };
  // 빛기둥(부채꼴 빛). (x,y)=빛이 나오는 점. a=세기(사건이 있을 때 G.energy로 키운다). o: {len: 500, w0: 6, w1: 240, ang: π/2(아래), col}
  BGX.lightCone = (c, x, y, a = 1, o = {}) => {
    if (a <= 0) return;
    const len = o.len ?? 500, w0 = o.w0 ?? 6, w1 = o.w1 ?? 240, col = o.col || [255, 236, 190];
    c.save(); c.globalCompositeOperation = 'lighter'; c.translate(x, y); c.rotate((o.ang ?? Math.PI / 2) - Math.PI / 2);
    for (const [k, cc, al] of [[1, col, .42], [.4, WHT, .3]]) { c.fillStyle = lin(c, 0, 0, 0, len, [[0, cc, al * a], [1, cc, 0]]); c.beginPath(); c.moveTo(-w0 * k, 0); c.lineTo(w0 * k, 0); c.lineTo(w1 * k, len); c.lineTo(-w1 * k, len); c.closePath(); c.fill(); }
    softDisc(c, 0, 0, 40 + 30 * a, col, .6 * a); c.restore();
  };
  // 세로 빛줄기: idx가 바뀔 때마다(예: 반 박마다 floor(k·2)) 굵기·밝기가 새로 뽑힌다. o: {n: 46, spread: .5(화면 너비 대비 반폭), col, a: .5, seed}
  BGX.streaks = (c, w, h, idx = 0, o = {}) => {
    const n = o.n ?? 46, sd = o.seed ?? 0, sp = (o.spread ?? .5) * w, col = o.col || [255, 230, 190];
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const dx = (rnd(i, sd) - .5) * 2 * sp, bw = 2 + 9 * rnd(i, idx * 13 + sd + 1), al = (o.a ?? .5) * (.15 + .85 * rnd(i, idx * 13 + sd + 2)) * (1 - Math.abs(dx) / (sp * 1.05));
      c.fillStyle = lin(c, 0, 0, 0, h, [[0, col, 0], [.5, col, al], [1, col, 0]]); c.fillRect(w / 2 + dx - bw / 2, 0, bw, h);
    }
    c.restore();
  };
  // 빛샘: 따뜻한 빛 덩이가 화면을 가로지른다(장면 바뀜 위에 덮으면 부드럽게 이어진다). p(0~1). o: {col, y: .4, r: .8, a: .9}
  BGX.leak = (c, p, w, h, o = {}) => {
    if (p <= 0 || p >= 1) return;
    const a = Math.sin(Math.PI * p) * (o.a ?? .9), col = o.col || [255, 170, 90];
    c.save(); c.globalCompositeOperation = 'screen'; softDisc(c, lerp(w * .2, w * .8, p), h * (o.y ?? .4), w * (o.r ?? .8), col, a); softDisc(c, lerp(w * .1, w * .7, p), h * ((o.y ?? .4) + .25), w * (o.r ?? .8) * .5, [255, 226, 150], a * .7); c.restore();
  };
  // 파스텔 공간: 따뜻한 그라데이션 + 떠다니는 유리 구슬 + 둥근 흰 조각 + 천천히 도는 큰 호. o: {cols, shards: 12, balls: 2}
  BGX.pastel = (c, f, w, h, o = {}) => {
    const cols = o.cols || [[255, 232, 214], [252, 214, 222], [226, 222, 250]];
    c.save(); c.fillStyle = lin(c, 0, 0, w, h, [[0, cols[0]], [.5, cols[1]], [1, cols[2]]]); c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3; c.beginPath(); c.ellipse(w * .5, h * .55, w * .42, h * .5, -.3, f / 120, f / 120 + 2.2 + Math.sin(f / 70)); c.stroke();
    for (let i = 0; i < (o.shards ?? 12); i++) {
      const z = .5 + rnd(i, 1), x = (((rnd(i, 2) * (w + 200) + f * .25 * z) % (w + 200)) + w + 200) % (w + 200) - 100, y = h * rnd(i, 3) + Math.sin(f / 30 + i) * 10 * z, s = 16 * z;
      c.save(); c.globalAlpha *= .55 * clamp((x + 100) / 80) * clamp((w + 100 - x) / 80); c.translate(x, y); c.rotate(i + f * .006 * z); c.fillStyle = '#fff'; rrect(c, -s, -s * .5, s * 2, s, s * .3); c.fill(); c.restore();
    }
    for (let i = 0; i < (o.balls ?? 2); i++) PR.glassBall(c, w * (.25 + .5 * i) + Math.sin(f / 90 + i * 2) * 40, h * (.4 + .2 * i) + Math.cos(f / 70 + i) * 24, h * (.13 + .05 * i), { tint: pick(cols, i + 1) });
    c.restore();
  };
  // 점 격자: 빈 바탕에서도 카메라 움직임이 읽히게 하는 먼 무늬. cam = {x, y, z(줌)}. o: {gap: 48, par: .35(멀수록 작게), r: 1.4, col, a: .35}
  BGX.lattice = (c, w, h, cam = {}, o = {}) => {
    const gap = o.gap ?? 48, par = o.par ?? .35, z = Math.pow(cam.z ?? 1, par), g = gap * z, ox = ((-(cam.x || 0) * par * z) % g + g) % g, oy = ((-(cam.y || 0) * par * z) % g + g) % g;
    c.save(); c.fillStyle = rgba(o.col || INKC, o.a ?? .35); c.beginPath();
    for (let y = oy - g; y < h + g; y += g) for (let x = ox - g; x < w + g; x += g) { c.moveTo(x + (o.r ?? 1.4) * z, y); c.arc(x, y, (o.r ?? 1.4) * z, 0, TAU); }
    c.fill(); c.restore();
  };
  // 비침 글자: 아주 옅은 큰 글자 줄이 번갈아 반대 방향으로 흐른다. o: {font, col, a: .1, rows: 3, speed: .6, tilt: -.08, gap: 60}
  BGX.ghostText = (c, f, w, h, str, o = {}) => {
    const rows = o.rows ?? 3, font = o.font || `900 ${h / rows * .8}px sans-serif`, L = glyphs(str, font).w + (o.gap ?? 60);
    c.save(); c.globalAlpha *= o.a ?? .1; c.fillStyle = rgba(o.col || INKC); c.font = font; c.textBaseline = 'middle'; c.textAlign = 'left'; c.translate(w / 2, h / 2); c.rotate(o.tilt ?? -.08); c.translate(-w / 2, -h / 2);
    for (let r = 0; r < rows; r++) { const dir = r % 2 ? 1 : -1, off = ((f * (o.speed ?? .6) * dir + r * L * .37) % L + L) % L; for (let x = -L * 2 + off; x < w + L; x += L) c.fillText(str, x, h * (r + .5) / rows); }
    c.restore();
  };
  // 점점 빨라지는 상승 하늘: 구름이 아래로 쓸려 내려가며 늘어나고 속도선이 길어진다. p(0~1). o: {f(끝난 뒤 계속 흐르게), dist: 7000, clouds: 16, lines: 80, sky: [[위,아래] 시작, [위,아래] 끝]}
  BGX.ascent = (c, p, w, h, o = {}) => {
    p = clamp(p); const travel = (o.dist ?? 7000) * E.i3(p) + (o.f || 0) * .5, sky = o.sky || [[[120, 180, 236], [206, 232, 250]], [[250, 196, 150], [255, 236, 200]]];
    c.save(); c.fillStyle = lin(c, 0, 0, 0, h, [[0, mix(sky[0][0], sky[1][0], p)], [1, mix(sky[0][1], sky[1][1], p)]]); c.fillRect(0, 0, w, h);
    for (let i = 0; i < (o.clouds ?? 16); i++) {
      const par = .25 + .75 * rnd(i, 1), span = h + 300, y = (((rnd(i, 2) * span + travel * par) % span) + span) % span - 150, s = 34 * (.5 + par);
      c.save(); c.globalAlpha *= .85 * (.4 + .6 * par); c.translate(w * rnd(i, 3), y); c.scale(1, 1 + 3 * p * par); c.fillStyle = '#fff'; c.beginPath(); c.arc(-s * .8, 0, s * .55, 0, TAU); c.arc(0, -s * .3, s * .75, 0, TAU); c.arc(s * .9, 0, s * .5, 0, TAU); c.fill(); c.restore();
    }
    c.strokeStyle = '#fff'; c.lineCap = 'round';
    for (let i = 0; i < (o.lines ?? 80); i++) {
      const span = h + 600, len = lerp(10, 270, p) * (.4 + .6 * rnd(i, 5)), y = (((rnd(i, 6) * span + travel * (1.2 + rnd(i, 7))) % span) + span) % span - 300;
      c.globalAlpha = p * (.15 + .5 * rnd(i, 8)); c.lineWidth = 1 + 2 * rnd(i, 9); c.beginPath(); c.moveTo(w * rnd(i, 4), y); c.lineTo(w * rnd(i, 4), y + len); c.stroke();
    }
    c.restore();
  };
  // 자막 자리 누르기: 아래(또는 위)에서 올라오는 그라데이션 띠. o: {size: 150, col, a: .7, side: 'bottom'|'top'}
  BGX.scrim = (c, w, h, o = {}) => {
    const s = o.size ?? 150, col = o.col || [30, 20, 26], top = o.side === 'top';
    c.save(); c.fillStyle = top ? lin(c, 0, 0, 0, s, [[0, col, o.a ?? .7], [1, col, 0]]) : lin(c, 0, h - s, 0, h, [[0, col, 0], [1, col, o.a ?? .7]]); c.fillRect(0, top ? 0 : h - s, w, s); c.restore();
  };
  // 위아래 가장자리 흐림(스크롤 명단 등에서 글자가 가장자리에서 스며들게). o: {top: 65, bottom: 75, col}
  BGX.edgeFade = (c, w, h, o = {}) => {
    const col = o.col || [250, 243, 232], t = o.top ?? 65, b = o.bottom ?? 75;
    c.save(); c.fillStyle = lin(c, 0, 0, 0, t, [[0, col, 1], [1, col, 0]]); c.fillRect(0, 0, w, t); c.fillStyle = lin(c, 0, h - b, 0, h, [[0, col, 0], [1, col, 1]]); c.fillRect(0, h - b, w, b); c.restore();
  };
  // 비네트(가장자리 어둡게). 밝은 장면은 a .3~.4. o: {a: .35, col, r0: .35, r1: 1.05}
  BGX.vignette = (c, w, h, o = {}) => {
    const col = o.col || [8, 3, 6], g = c.createRadialGradient(w / 2, h / 2, h * (o.r0 ?? .35), w / 2, h / 2, h * (o.r1 ?? 1.05));
    g.addColorStop(0, rgba(col, 0)); g.addColorStop(1, rgba(col, o.a ?? .35)); c.save(); c.fillStyle = g; c.fillRect(0, 0, w, h); c.restore();
  };

  window.PR = PR; window.BGX = BGX;
})();
