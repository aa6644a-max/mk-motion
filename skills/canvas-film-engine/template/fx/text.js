// 글자 효과 모음 TX — engine.js 다음에 불러온다. 모든 함수는 인자(프레임 f, 시작 프레임 a0 …)의 순수 함수다.
// 공통 규칙
//   · y는 글자 밑줄(baseline) 높이, x는 align('center' 기본 | 'left' | 'right') 기준점
//   · font는 CSS font 문자열(`900 96px Pretendard`). 글자 크기(px)는 여기서 읽어 움직임 크기의 기준으로 쓴다
//   · 색은 [r,g,b] 배열이나 CSS 문자열 둘 다 된다
//   · 한글은 음절 단위로 나뉜다(engine.js glyphs). 줄바꿈은 자동으로 하지 않는다. 미리 나눈 줄을 넘긴다
// 참고(기법·수치만 참고, 코드는 새로 씀): 행사 영상 제작 엔진의 kline/gtext, bang-motion, kinetic-typography-skills,
//   every-frame-is-code, apple-motion, opus-motion-library, vocaloid-style-mv-pipeline, glitched-writer, textillate(animate.css), anime.js 스태거
(function () {
  const css = v => Array.isArray(v) ? rgba(v) : v;
  const pxOf = font => { const m = /(\d+(?:\.\d+)?)px/.exec(font); return m ? +m[1] : 40; };
  const INKC = [40, 30, 34];

  /* ── 글자 하나 찍기 ── t = {a 불투명도, dx, dy, s 배율, sx, sy, rot(rad), blur(px), px 회전·확대 중심의 가로 이동, oy 세로 이동} */
  function put(c, ch, gx, y, t, col, o) {
    const a = t.a ?? 1; if (a <= .003) return;
    const px = t.px || 0, oy = t.oy || 0, s = t.s ?? 1, sx = (t.sx ?? 1) * s, sy = (t.sy ?? 1) * s;
    c.save(); c.globalAlpha *= clamp(a);
    c.translate(gx + px + (t.dx || 0), y + oy + (t.dy || 0));
    if (t.rot) c.rotate(t.rot);
    if (sx !== 1 || sy !== 1) c.scale(Math.abs(sx) < 1e-4 ? 1e-4 : sx, Math.abs(sy) < 1e-4 ? 1e-4 : sy);
    c.translate(-px, -oy);
    if (t.blur > .3) c.filter = `blur(${t.blur.toFixed(1)}px)`;
    if (o.glow && !t.ghost) { c.shadowColor = css(o.glow); c.shadowBlur = o.glowBlur ?? 24; }
    if (o.stroke) { c.lineWidth = o.lw ?? 2; c.lineJoin = 'round'; c.strokeStyle = css(o.stroke); c.strokeText(ch, 0, 0); }
    if (o.fill !== false) { c.fillStyle = css(col); c.fillText(ch, 0, 0); }
    c.restore();
  }

  /* gtext: 글자마다 fx(i, n, g, L)가 돌려준 변형으로 한 줄을 그린다. 모든 글자 효과의 바탕.
     o = { font, track 자간(0), align('center'), col, colAt(i, g) → 색 또는 null, fx, stroke 외곽선 색, lw, fill(false면 외곽선만), glow }
     fx가 null을 돌려주면 그 글자는 그리지 않는다. fx가 없으면 가만히 있는 한 줄. 돌려주는 값 = 줄 너비 */
  function gtext(c, str, x, y, o = {}) {
    const L = glyphs(str, o.font, o.track || 0), n = L.g.length, x0 = x - (o.align === 'left' ? 0 : o.align === 'right' ? L.w : L.w / 2);
    c.save(); c.font = o.font; c.textBaseline = 'alphabetic'; c.textAlign = 'center';
    for (let i = 0; i < n; i++) {
      const g = L.g[i]; if (g.ch === ' ') continue;
      const t = o.fx ? o.fx(i, n, g, L) : {}; if (!t) continue;
      put(c, g.ch, x0 + g.x + g.w / 2, y, t, (o.colAt && o.colAt(i, g)) || o.col || INKC, o);
    }
    c.restore(); return L.w;
  }

  /* ── 등장 프리셋 ── fn(p, u) → 변형. p = 0~1(직선 진행), u = { i 순번, t 시작 뒤 프레임, size 글자 px, off 줄 가운데에서의 거리, sign ±1, seed }
     gap = 글자 사이 시차(프레임), dur = 글자 하나의 길이(프레임), by:'word'면 낱말이 한 덩어리로 움직인다 */
  const IN = {
    // 스프링으로 솟고, 흐림에서 선명해지고, 잔상이 따라온다(기본값. 제목·큰 문구)
    kinetic: { gap: 2, dur: 20, ghost: true, fn: (p, u) => ({ a: clamp(u.t / 7), dy: (1 - E.spring(p, 5, 8.5)) * u.size * .55, blur: (1 - E.o3(clamp(u.t / 11))) * 9, s: lerp(1.18, 1, E.o3(p)) }) },
    rise: { gap: 1.2, dur: 15, fn: (p, u) => ({ a: clamp(p * 3), dy: (1 - E.o5(p)) * u.size * .6 }) },
    // 아래에서 길게 늘어난 채 올라오며 선명해진다(움직이는 방향으로만 번진 느낌)
    riseBlur: { gap: .8, dur: 22, fn: (p, u) => ({ a: clamp(p * 2.5), dy: (1 - E.o4(p)) * u.size * .6, sy: lerp(1.45, 1, E.o4(p)), blur: (1 - E.o3(p)) * 9 }) },
    slideLeft: { gap: .6, dur: 20, fn: (p, u) => ({ a: clamp(p * 2.5), dx: -(1 - E.o4(p)) * u.size * .7, sx: lerp(1.35, 1, E.o4(p)), blur: (1 - E.o3(p)) * 8 }) },
    // 위에서 떨어져 두어 번 튄다
    drop: { gap: 1.6, dur: 22, fn: (p, u) => ({ a: clamp(p * 5), dy: -Math.abs(Math.cos(2.5 * Math.PI * p)) * (1 - p) * (1 - p) * 1.7 * u.size, rot: u.sign * .3 * (1 - p) * (1 - p) }) },
    // 밑줄에서 위로 자라난다
    grow: { gap: 1.4, dur: 18, fn: (p, u) => ({ a: clamp(p * 6), sy: E.spring(p, 5, 8.5), sx: lerp(.7, 1, E.o3(p)) }) },
    // 가로축으로 눕혀 있다가 일어선다
    flip: { gap: 1.5, dur: 16, fn: (p, u) => ({ a: clamp(p * 4), sy: Math.sin(E.back(p, 1.3) * Math.PI / 2), oy: -u.size * .36 }) },
    // 크게 있다가 쾅 내려앉는다
    slam: { gap: 1.3, dur: 12, fn: (p, u) => ({ a: clamp(p * 4), s: lerp(2.4, 1, E.o5(p)), oy: -u.size * .36 }) },
    // 낱말 단위 도장: 크게 비뚤게 나타나 제자리에 찍힌다
    stamp: { gap: 2, wgap: 8, dur: 9, by: 'word', fn: (p, u) => ({ a: clamp(p * 5), s: lerp(2.3, 1, E.o5(p)), rot: u.sign * .14 * (1 - E.o5(p)), oy: -u.size * .36 }) },
    elasticPop: { gap: 3, dur: 26, fn: (p, u) => ({ a: clamp(p * 4), s: E.elastic(p, .38), dy: (1 - E.o3(p)) * u.size * .45, rot: u.sign * .4 * (1 - E.o3(p)), oy: -u.size * .36 }) },
    wobblePop: { gap: 3, dur: 22, fn: (p, u) => ({ a: clamp(p * 5), s: E.o2(p) * (1 + .4 * Math.sin(3 * Math.PI * p) * (1 - p)), dy: (1 - E.o2(p)) * u.size * .4, rot: u.sign * .6 * (1 - p) * (1 - p), oy: -u.size * .36 }) },
    // 위에서 쏟아져 내린다
    pour: { gap: 1.5, dur: 26, fn: (p, u) => { const e = E.back(p, 1.1); return { a: clamp(p * 3), dy: -(1 - e) * u.size * 3, s: lerp(.3, 1, E.o3(p)), rot: -u.sign * .5 * (1 - E.o3(p)), oy: -u.size * .36 }; } },
    // 줄 가운데에서 소용돌이치며 풀려나와 제자리로
    vortex: { gap: 1, dur: 34, fn: (p, u) => { const e = E.o3(p), an = (1 - e) * 3 * Math.PI + u.i * .9, r = (1 - e) * u.size * 2.2; return { a: clamp(e * 2), dx: -u.off * (1 - e) + Math.cos(an) * r, dy: Math.sin(an) * r, s: lerp(.1, 1, e), rot: u.sign * (1 - e) * TAU, oy: -u.size * .36 }; } },
    // 넓게 흩어져 있다가 모여든다(모든 글자가 함께)
    gather: { gap: 0, dur: 32, fn: (p, u) => { const e = E.io(p); return { a: clamp(p * 3), dx: u.off * 1.1 * (1 - e), dy: Math.sin(2.1 * u.i) * u.size * .5 * (1 - e) }; } },
    // 가운데에 뭉쳐 번져 있다가 퍼지며 또렷해진다
    infuse: { gap: 0, dur: 26, fn: (p, u) => { const e = E.o3(p); return { a: e, dx: -.45 * u.off * (1 - e), blur: 16 * (1 - e) }; } },
    // 김처럼 흔들리며 피어오른다
    steam: { gap: 1.1, dur: 16, fn: (p, u) => { const e = E.o3(p); return { a: clamp(p * 2.5), dy: .8 * u.size * (1 - e), dx: Math.sin(5 * p + u.i) * 12 * (1 - p), blur: 8 * (1 - e) }; } },
    // 제자리에서 흐림 → 선명, 순서는 무작위
    blurIn: { gap: 1, dur: 24, from: 'random', fn: (p, u) => ({ a: E.o2(p), blur: 12 * (1 - E.o3(p)) }) },
    cutOn: { gap: 1, dur: 1, fn: () => ({}) },                                 // 움직임 없이 한 글자씩 켜진다
    typePop: { gap: 1.7, dur: 5, fn: (p, u) => ({ s: lerp(1.3, 1, E.o3(p)), oy: -u.size * .36 }) },   // 타자처럼 톡톡
    fade: { gap: 1, dur: 12, fn: p => ({ a: p }) },
  };
  /* ── 퇴장 프리셋 ── fn(q, u). 퇴장은 등장의 절반 길이로 빠르게 */
  const OUT = {
    fadeRev: { gap: 1.2, dur: 12, from: 'last', fn: (q, u) => ({ a: 1 - E.s(q), dy: -E.i2(q) * u.size * .3, blur: q * 6 }) },   // 뒤 글자부터 위로 사라진다
    blurUp: { gap: .4, dur: 10, fn: (q, u) => ({ a: 1 - E.s(q), dy: -E.i2(q) * u.size * .7, sy: 1 + q * .4, blur: q * 10 }) },
    sink: { gap: 2, dur: 8, fn: (q, u) => ({ a: 1 - q, dy: E.i2(q) * u.size * .5 }) },                                       // 읽는 순서대로 가라앉는다
    fall: { gap: 1, dur: 16, fn: (q, u) => ({ a: 1 - E.i3(q), dy: E.i3(q) * u.size * 4, rot: u.sign * q * .8 }) },
    explode: { gap: 0, dur: 18, fn: (q, u) => { const an = rnd(u.i, u.seed + 3) * TAU, r = u.size * (2.2 + 1.6 * rnd(u.i, u.seed + 4)) * E.o3(q); return { a: 1 - E.i2(q), dx: Math.cos(an) * r, dy: Math.sin(an) * r, s: 1 + .5 * q, rot: u.sign * 3 * q * rnd(u.i, u.seed + 5), oy: -u.size * .36 }; } },
    liftOut: { gap: 0, dur: 7, fn: (q, u) => ({ a: 1 - q, dy: -q * u.size * .6, s: 1 + .03 * q, blur: 10 * q }) },
    fade: { gap: 0, dur: 8, fn: q => ({ a: 1 - q }) },
  };
  /* ── 머무는 동안의 작은 움직임 ── fn(f, u). 읽어야 하는 본문에는 쓰지 않는다(제목·짧은 낱말만) */
  const LOOP = {
    wave: (f, u) => ({ dy: Math.sin(f / 8 + .7 * u.i) * u.size * .1 }),
    wiggle: (f, u) => ({ rot: Math.sin(f * TAU * 1.15 / FPS + u.i * 1.3) * .032, oy: -u.size * .36 }),
    bob: (f, u) => ({ dy: Math.sin(f * TAU * .9 / FPS + u.i) * u.size * .035 }),
    breathe: (f, u) => ({ s: 1 + .015 * Math.sin(f * TAU * .6 / FPS + u.i * .5), oy: -u.size * .36 }),
    drift: (f, u) => ({ dx: Math.sin(f * .04 + 1.3 * u.i) * 2, dy: Math.cos(f * .035 + .9 * u.i) * 2 }),
  };
  const merge = (T, B, k = 1) => {
    if (!B) return T;
    if (B.a != null) T.a = (T.a ?? 1) * lerp(1, B.a, k);
    for (const key of ['dx', 'dy', 'rot', 'blur']) if (B[key]) T[key] = (T[key] || 0) + B[key] * k;
    for (const key of ['s', 'sx', 'sy']) if (B[key] != null) T[key] = (T[key] ?? 1) * lerp(1, B[key], k);
    if (B.oy != null && T.oy == null) T.oy = B.oy;
    return T;
  };
  const pick = (table, v, name) => { const r = typeof v === 'function' ? { gap: 1.5, dur: 18, fn: v } : table[v]; if (!r) throw new Error(name + ' 프리셋 없음: ' + v); return r; };

  /* line: 한 줄을 프리셋으로 등장·머묾·퇴장시킨다. 돌려주는 값 = 줄 너비
     o = { font, a0 시작 프레임(0), preset 등장('kinetic' | 이름 | 함수), gap 시차, dur 길이, by 'char'|'word',
           wordGap 낱말 사이 시차(주면 '낱말 순번·wordGap + 낱말 안 순번·gap'), starts [낱말별 시작 프레임](박자에 맞출 때),
           from 순서('first'|'last'|'center'|'edges'|'random'), seed,
           out 퇴장 시작 프레임, outPreset('fadeRev'), outGap, outDur, loop 머무는 움직임(이름|함수),
           col, colAt, track, align, stroke, lw, fill, glow } */
  function line(c, f, str, x, y, o = {}) {
    const font = o.font, size = pxOf(font), L = glyphs(str, font, o.track || 0), P = pick(IN, o.preset || 'kinetic', '등장');
    const Q = o.out != null ? pick(OUT, o.outPreset || 'fadeRev', '퇴장') : null, LP = o.loop ? (typeof o.loop === 'function' ? o.loop : LOOP[o.loop]) : null;
    const byW = (o.by || P.by) === 'word', gap = o.gap ?? (byW ? P.wgap ?? P.gap * 4 : P.gap), dur = o.dur ?? P.dur, a0 = o.a0 ?? 0, seed = o.seed ?? 0;
    const from = o.from || P.from || 'first', ogap = Q ? o.outGap ?? (byW ? Q.gap * 3 : Q.gap) : 0, odur = Q ? o.outDur ?? Q.dur : 1, ofrom = Q ? o.outFrom || Q.from || 'first' : 0;
    const vi = [], ws = []; let nv = 0;
    L.g.forEach(g => { if (g.ch === ' ') { vi.push(-1); return; } vi.push(nv++); const w = ws[g.wi] || (ws[g.wi] = { x0: g.x, x1: g.x + g.w }); w.x1 = g.x + g.w; });
    const startOf = (g, k) => o.starts ? (o.starts[Math.min(g.wi, o.starts.length - 1)] + (byW ? 0 : g.ci * gap))
      : byW ? a0 + order(g.wi, L.nw, from, seed) * gap : o.wordGap != null ? a0 + g.wi * o.wordGap + g.ci * gap : a0 + order(k, nv, from, seed) * gap;
    const mk = (ff, ghostMul) => (i, n, g) => {
      const k = vi[i], st = startOf(g, k), t = ff - st; if (t < 0) return null;
      const p = clamp(t / dur), ui = byW ? g.wi : k, u = { i: ui, n: nv, g, size, f: ff, t, seed, off: g.x + g.w / 2 - L.w / 2, sign: ui % 2 ? -1 : 1 };
      const T = merge({}, P.fn(p, u));
      if (ghostMul != null) { const p0 = clamp((f - st) / dur); if (!(p0 > 0 && p0 < 1)) return null; T.a = (T.a ?? 1) * ghostMul * (1 - p0); T.ghost = 1; }
      if (LP && ghostMul == null) merge(T, LP(ff, u), E.s(p));
      if (Q) { const os = o.out + order(byW ? g.wi : k, byW ? L.nw : nv, ofrom, seed) * ogap; if (ff >= os) merge(T, Q.fn(clamp((ff - os) / odur), u)); }
      if (byW) T.px = (ws[g.wi].x0 + ws[g.wi].x1) / 2 - (g.x + g.w / 2);
      return T;
    };
    if (P.ghost && o.ghost !== false) { gtext(c, str, x, y, { ...o, fx: mk(f - 2.5, .28) }); gtext(c, str, x, y, { ...o, fx: mk(f - 5, .14) }); }
    return gtext(c, str, x, y, { ...o, fx: mk(f, null) });
  }

  /* block: 미리 나눈 여러 줄을 차례로. lines = ['첫 줄', '둘째 줄'] 또는 [{text, ...줄마다 다른 옵션}]
     o = line 옵션 + { leading 줄 간격 배수(1.25), lineGap 줄 사이 시차 프레임(6), valign 'top'(y=첫 줄 밑줄) | 'middle'(y=덩어리 가운데) } */
  function block(c, f, lines, x, y, o = {}) {
    const size = pxOf(o.font), lh = size * (o.leading ?? 1.25), n = lines.length, y0 = o.valign === 'middle' ? y - (n - 1) * lh / 2 + size * .36 : y;
    lines.forEach((ln, j) => { const it = typeof ln === 'string' ? { text: ln } : ln; line(c, f, it.text, x, y0 + j * lh, { ...o, ...it, a0: it.a0 ?? (o.a0 ?? 0) + j * (o.lineGap ?? 6) }); });
  }

  /* 부분 문자열 다루기: range → [시작, 끝) 글자 번호, accent → 그 부분만 색을 바꾸는 colAt, rect → 화면에서 차지하는 칸 */
  function range(str, sub) { const a = chars(str), b = chars(sub); for (let i = 0; i + b.length <= a.length; i++) { let k = 0; while (k < b.length && a[i + k] === b[k]) k++; if (k === b.length) return [i, i + b.length]; } return null; }
  function accent(str, sub, col) { const r = range(str, sub); return i => r && i >= r[0] && i < r[1] ? col : null; }
  // 강조 색이 a0부터 dur프레임에 걸쳐 바뀐다(글자 모양은 그대로, 색만)
  function accentAt(str, sub, colA, colB, f, a0, dur = 10) { const r = range(str, sub), p = E.o3(win(f, a0, dur)); return i => r && i >= r[0] && i < r[1] ? mix(colA, colB, p) : null; }
  function rect(str, sub, x, y, o = {}) {
    const L = glyphs(str, o.font, o.track || 0), size = pxOf(o.font), r = (sub ? range(str, sub) : null) || [0, L.g.length], x0 = x - (o.align === 'left' ? 0 : o.align === 'right' ? L.w : L.w / 2);
    const a = L.g[r[0]], b = L.g[r[1] - 1];
    return { x: x0 + a.x, y: y - size * .84, w: b.x + b.w - a.x, h: size * 1.06, base: y, size };
  }

  /* ── 줄 단위 등장 ── */
  /* maskRise: 줄마다 보이지 않는 칸 안에서 아래에서 올라온다(가장 깔끔한 제목 등장). lines = [문자열…]
     o = { font, a0, lineGap 3, dur 18, leading 1.2, col, align, out 퇴장 프레임(위로 빠져나간다), outDur 9 } */
  function maskRise(c, f, lines, x, y, o = {}) {
    const size = pxOf(o.font), lh = size * (o.leading ?? 1.2), a0 = o.a0 ?? 0, dur = o.dur ?? 18;
    lines.forEach((str, j) => {
      const st = a0 + j * (o.lineGap ?? 3); if (f < st) return;
      let dy = (1 - E.expo(win(f, st, dur))) * size * 1.25;
      if (o.out != null) dy -= E.i3(win(f, o.out + j * 2, o.outDur ?? 9)) * size * 1.3;
      const L = glyphs(str, o.font, o.track || 0), yy = y + j * lh, x0 = x - (o.align === 'left' ? 0 : o.align === 'right' ? L.w : L.w / 2);
      c.save(); c.beginPath(); c.rect(x0 - size * .2, yy - size * .98, L.w + size * .4, size * 1.26); c.clip();
      gtext(c, str, x, yy + dy, o); c.restore();
    });
  }
  /* barSweep: 색 띠가 왼쪽에서 오른쪽으로 훑고 지나가면 그 뒤에 글자가 남는다. o = { font, a0, dur 15, barCol, col, align, pad } */
  function barSweep(c, f, str, x, y, o = {}) {
    const q = win(f, o.a0 ?? 0, o.dur ?? 15); if (q <= 0) return;
    const R = rect(str, null, x, y, o), pad = o.pad ?? R.size * .12, lead = E.o3(clamp(q * 2)), trail = E.io(clamp(q * 2 - 1)), w = R.w + pad * 2, bx = R.x - pad;
    c.save(); c.beginPath(); c.rect(bx, R.y, w * trail, R.h); c.clip(); gtext(c, str, x, y, o); c.restore();
    if (lead > trail) { c.save(); c.fillStyle = css(o.barCol || [232, 96, 62]); c.fillRect(bx + w * trail, R.y, w * (lead - trail), R.h); c.restore(); }
  }
  /* clipWipe: 글자는 가만히 있고 보이는 영역만 한쪽에서 열린다. o = { font, a0, dur 18, dir 'right'|'left'|'up'|'down', col } */
  function clipWipe(c, f, str, x, y, o = {}) {
    const p = E.expo(win(f, o.a0 ?? 0, o.dur ?? 18)); if (p <= 0) return;
    const R = rect(str, null, x, y, o), d = o.dir || 'right', m = R.size * .2;
    c.save(); c.beginPath();
    if (d === 'right') c.rect(R.x - m, R.y - m, (R.w + 2 * m) * p, R.h + 2 * m); else if (d === 'left') c.rect(R.x + R.w + m - (R.w + 2 * m) * p, R.y - m, (R.w + 2 * m) * p, R.h + 2 * m);
    else if (d === 'down') c.rect(R.x - m, R.y - m, R.w + 2 * m, (R.h + 2 * m) * p); else c.rect(R.x - m, R.y + R.h + m - (R.h + 2 * m) * p, R.w + 2 * m, (R.h + 2 * m) * p);
    c.clip(); gtext(c, str, x, y, o); c.restore();
  }
  /* trackingSettle: 자간이 넓게 벌어진 채 흐릿하게 나타나 천천히 좁혀진다(머리글·영화 제목). o = { font, a0, dur 40, from 30(px), to 0, col } */
  function trackingSettle(c, f, str, x, y, o = {}) {
    const t = f - (o.a0 ?? 0); if (t < 0) return;
    const p = E.o5(clamp(t / (o.dur ?? 40))), tr = lerp(o.from ?? 30, o.to ?? 0, p), L = glyphs(str, o.font, 0), n = L.g.length, w = L.w + (n - 1) * tr;
    c.save(); c.font = o.font; c.textBaseline = 'alphabetic'; c.textAlign = 'center'; c.globalAlpha *= clamp(t / 12);
    const bl = (1 - E.o3(clamp(t / 16))) * 8; if (bl > .3) c.filter = `blur(${bl.toFixed(1)}px)`;
    c.fillStyle = css(o.col || INKC); L.g.forEach((g, i) => { if (g.ch !== ' ') c.fillText(g.ch, x - w / 2 + g.x + i * tr + g.w / 2, y); });
    c.restore();
  }
  /* wordsOnBeat: 낱말마다 정해 준 프레임에 등장(박·반 박에 맞출 때). starts = [G.N(0), G.N(.5), …]. 나머지 옵션은 line과 같다 */
  const wordsOnBeat = (c, f, str, x, y, starts, o = {}) => line(c, f, str, x, y, { preset: 'kinetic', gap: 1.5, ...o, starts });
  /* strokeDraw: 외곽선이 먼저 그려지고 속이 차오른다(로고·장 번호). o = { font, a0, gap 3, dur 26, lw 2.5, col, strokeCol, fillDur 10 } */
  function strokeDraw(c, f, str, x, y, o = {}) {
    const size = pxOf(o.font), a0 = o.a0 ?? 0, gap = o.gap ?? 3, dur = o.dur ?? 26, len = size * 9, col = o.col || INKC;
    const L = glyphs(str, o.font, o.track || 0), x0 = x - (o.align === 'left' ? 0 : o.align === 'right' ? L.w : L.w / 2); let k = 0;
    c.save(); c.font = o.font; c.textBaseline = 'alphabetic'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineCap = 'round'; c.lineWidth = o.lw ?? 2.5;
    L.g.forEach(g => {
      if (g.ch === ' ') return; const st = a0 + (k++) * gap, p = E.io(win(f, st, dur)); if (p <= 0) return;
      const fl = E.o2(win(f, st + dur * .8, o.fillDur ?? 10)), gx = x0 + g.x + g.w / 2;
      if (fl > 0) { c.save(); c.globalAlpha *= fl; c.fillStyle = css(col); c.fillText(g.ch, gx, y); c.restore(); }
      if (fl < 1) { c.save(); c.globalAlpha *= 1 - fl; c.strokeStyle = css(o.strokeCol || col); c.setLineDash([len * p, len]); c.strokeText(g.ch, gx, y); c.restore(); }
    });
    c.restore();
  }

  /* ── 강조 ── */
  /* hitWord: 박에 맞춰 낱말 하나가 쾅. 크게 나타나 줄어들며 아주 짧게 떤다. 핵심 낱말에만(마디당 두 번 이하)
     o = { font, a0, amt 0.5(얼마나 크게 시작), shake 6(px), col, align, out } */
  function hitWord(c, f, str, x, y, o = {}) {
    const t = f - (o.a0 ?? 0); if (t < 0) return;
    const size = pxOf(o.font), s = 1 + (o.amt ?? .5) * (1 - E.expo(clamp(t / 6))), sh = (o.shake ?? 6) * Math.exp(-t / 3.5);
    c.save(); c.translate(x + Math.sin(t * 2.3) * sh, y - size * .36 + Math.cos(t * 1.9) * sh * .6); c.scale(s, s);
    if (o.out != null) c.globalAlpha *= 1 - win(f, o.out, 5);
    gtext(c, str, 0, size * .36, o); c.restore();
  }
  /* highlight: 낱말에 붙는 강조 도형. R = TX.rect(…)로 구한 칸. 영상 한 편에 한 가지 모양만 쓰는 것이 좋다
     kind: 'pill'(둥근 바탕이 왼쪽에서 자람) | 'marker'(형광펜, 살짝 기울고 반투명) | 'underline' | 'box'(외곽선이 그려짐) | 'strike'(취소선)
     pill·marker는 글자보다 먼저, underline·box·strike는 글자 뒤에 부른다. o = { kind, a0, dur 15, col, pad, lw } */
  function highlight(c, f, R, o = {}) {
    const p = E.o3(win(f, o.a0 ?? 0, o.dur ?? 15)); if (p <= 0) return;
    const k = o.kind || 'pill', pad = o.pad ?? R.size * .14, col = css(o.col || [246, 190, 60]), lw = o.lw ?? Math.max(3, R.size * .07);
    c.save();
    if (k === 'pill') { c.fillStyle = col; rrect(c, R.x - pad, R.y, (R.w + pad * 2) * p, R.h, R.h / 2); c.fill(); }
    else if (k === 'marker') { c.globalAlpha *= .55; c.translate(R.x - pad, R.base - R.size * .3); c.rotate(-.026); c.fillStyle = col; c.fillRect(0, -R.size * .32, (R.w + pad * 2) * p, R.size * .62); }
    else if (k === 'underline') { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); c.moveTo(R.x, R.base + R.size * .14); c.lineTo(R.x + R.w * p, R.base + R.size * .14); c.stroke(); }
    else if (k === 'strike') { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); c.moveTo(R.x - pad, R.base - R.size * .32); c.lineTo(R.x - pad + (R.w + pad * 2) * p, R.base - R.size * .32); c.stroke(); }
    else { const w = R.w + pad * 2, per = 2 * (w + R.h); c.strokeStyle = col; c.lineWidth = lw; c.lineJoin = 'round'; c.setLineDash([per * p, per]); rrect(c, R.x - pad, R.y, w, R.h, R.size * .12); c.stroke(); }
    c.restore();
  }
  // 숫자 꾸미기: 세 자리마다 쉼표
  const comma = v => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  /* counter: 숫자가 빠르게 올라가 목표에서 멈춘다. 프레임마다 정수만 보인다(모션블러에 번지지 않게 Math.floor(f)).
     자리 폭을 고정해서 숫자가 바뀌어도 흔들리지 않는다. o = { font, a0, dur 30, from 0, to, fmt(v) → 문자열, col, align, suffix } */
  function counter(c, f, x, y, o = {}) {
    const p = E.expo(win(Math.floor(f), o.a0 ?? 0, o.dur ?? 30)), v = p >= 1 ? o.to : Math.floor(lerp(o.from ?? 0, o.to, p)), str = (o.fmt || comma)(v) + (o.suffix || '');
    c.save(); c.font = o.font; c.textBaseline = 'alphabetic'; c.textAlign = 'center'; c.fillStyle = css(o.col || INKC);
    const dw = Math.max(...'0123456789'.split('').map(d => c.measureText(d).width)), cs = chars(str), ws = cs.map(ch => /\d/.test(ch) ? dw : c.measureText(ch).width), tw = ws.reduce((a, b) => a + b, 0);
    let xx = x - (o.align === 'left' ? 0 : o.align === 'right' ? tw : tw / 2);
    cs.forEach((ch, i) => { c.fillText(ch, xx + ws[i] / 2, y); xx += ws[i]; });
    c.restore(); return tw;
  }
  /* odometer: 자릿수마다 숫자 띠가 굴러 올라간다. 윗자리는 아랫자리가 9→0으로 넘어갈 때만 함께 구른다.
     o = { font, a0, dur 34, from 0, to, digits(자릿수, 기본 to의 자릿수), col, align } */
  function odometer(c, f, x, y, o = {}) {
    const size = pxOf(o.font), v = lerp(o.from ?? 0, o.to, E.io(win(f, o.a0 ?? 0, o.dur ?? 34))), nd = o.digits || String(Math.max(o.to, o.from ?? 0)).length;
    c.save(); c.font = o.font; c.textBaseline = 'alphabetic'; c.textAlign = 'center'; c.fillStyle = css(o.col || INKC);
    const dw = Math.max(...'0123456789'.split('').map(d => c.measureText(d).width)) * 1.04, tw = dw * nd, x0 = x - (o.align === 'left' ? 0 : o.align === 'right' ? tw : tw / 2), lh = size * 1.15;
    let roll = v - Math.floor(v);
    for (let d = 0; d < nd; d++) {
      const whole = Math.floor(v / Math.pow(10, d)), cur = whole % 10, cx = x0 + (nd - 1 - d) * dw + dw / 2;
      c.save(); c.beginPath(); c.rect(cx - dw / 2, y - size * .92, dw, lh); c.clip();
      c.fillText(String(cur), cx, y - roll * lh); c.fillText(String((cur + 1) % 10), cx, y + lh - roll * lh); c.restore();
      if (cur !== 9) roll = 0;                    // 다음(윗) 자리는 이 자리가 9에서 넘어갈 때만 같이 구른다
    }
    c.restore(); return tw;
  }
  /* rollSwap: 문장은 그대로 두고 낱말 하나만 세로로 굴러 바뀐다. 낱말 폭이 달라지면 뒤 문장이 따라 움직이고 전체가 다시 가운데로 온다.
     o = { font, pre '앞 문장 ', words ['낱말1', '낱말2', …], post ' 뒤 문장', at [둘째 낱말로 바뀌는 프레임, 셋째 …], dur 26, col, accCol } */
  function rollSwap(c, f, x, y, o = {}) {
    const size = pxOf(o.font), W0 = s => s ? glyphs(s, o.font, 0).w : 0, at = o.at || [], dur = o.dur ?? 26;
    let k = 0; while (k < at.length && f >= at[k]) k++;
    const r = k ? E.spring(win(f, at[k - 1], dur), 5, 8) : 1, a = o.words[Math.max(0, k - 1)], b = o.words[k], wa = W0(a), wb = W0(b), ww = k ? lerp(wa, wb, clamp(r, 0, 1.15)) : wb;
    const wp = W0(o.pre), wq = W0(o.post), x0 = x - (wp + ww + wq) / 2, col = o.col || INKC, op = { font: o.font, align: 'left', col };
    if (o.pre) gtext(c, o.pre, x0, y, op);
    if (o.post) gtext(c, o.post, x0 + wp + ww, y, op);
    c.save(); c.beginPath(); c.rect(x0 + wp - size * .1, y - size * .95, Math.max(wa, wb) + size * .2, size * 1.25); c.clip();
    const oa = { font: o.font, align: 'left', col: o.accCol || [232, 96, 62] };
    if (k && r < 1) gtext(c, a, x0 + wp, y - size * 1.25 * r, oa);
    gtext(c, b, x0 + wp, y + (k ? size * 1.25 * (1 - r) : 0), oa);
    c.restore();
  }
  /* typewriter: 한 글자씩 찍힌다. 커서는 치는 동안 켜져 있고 멈추면 깜빡인다. del을 주면 그때부터 지우고 then을 다시 친다.
     o = { font, a0, cps 14(초당 글자), caret true, col, caretCol, align, del 지우기 시작 프레임, dcps 28, then '고쳐 칠 문장', keep 남길 글자 수(기본: 두 문장의 같은 앞부분) }
     줄 위치는 두 문장 중 긴 쪽 기준으로 고정한다(글자가 늘어도 줄이 흔들리지 않는다) */
  function typewriter(c, f, str, x, y, o = {}) {
    const a0 = o.a0 ?? 0, cps = o.cps ?? 14, cs = chars(str), size = pxOf(o.font); if (f < a0) return;
    let shown = cs.slice(0, Math.floor((f - a0) / FPS * cps)).join(''), typing = (f - a0) / FPS * cps < cs.length;
    if (o.del != null && f >= o.del) {
      const tc = chars(o.then || ''); let keep = o.keep; if (keep == null) { keep = 0; while (keep < cs.length && keep < tc.length && cs[keep] === tc[keep]) keep++; }
      const left = cs.length - Math.floor((f - o.del) / FPS * (o.dcps ?? 28));
      if (left > keep) { shown = cs.slice(0, left).join(''); typing = true; }
      else { const t1 = o.del + (cs.length - keep) / (o.dcps ?? 28) * FPS + 4, m = keep + Math.max(0, Math.floor((f - t1) / FPS * cps)); shown = tc.slice(0, m).join(''); typing = m < tc.length; }
    }
    const wmax = Math.max(glyphs(str, o.font, 0).w, o.then ? glyphs(o.then, o.font, 0).w : 0), x0 = x - (o.align === 'left' ? 0 : o.align === 'right' ? wmax : wmax / 2);
    const w = shown ? gtext(c, shown, x0, y, { ...o, align: 'left' }) : 0;
    if (o.caret !== false && (typing || Math.floor(f / FPS * 4.8) % 2 === 0)) { c.save(); c.fillStyle = css(o.caretCol || o.col || INKC); c.fillRect(x0 + w + size * .06, y - size * .82, Math.max(2, size * .07), size * 1.0); c.restore(); }
  }
  /* scramble: 엉뚱한 글자가 빠르게 바뀌다가 앞에서부터 제 글자로 잠긴다. 바뀌는 글자는 문장 자신에게서 뽑으므로 한글에도 어울린다.
     o = { font, a0, dur 40, from 'first', step 2(몇 프레임마다 바뀌나), pool '뽑을 글자들', seed, col, dimCol 잠기기 전 색, flashCol 잠기는 순간 색 } */
  function scramble(c, f, str, x, y, o = {}) {
    const a0 = o.a0 ?? 0, dur = o.dur ?? 40, step = o.step ?? 2, seed = o.seed ?? 0, L = glyphs(str, o.font, o.track || 0), col = o.col || INKC;
    const pool = chars(o.pool || str).filter(ch => ch !== ' '), vis = L.g.filter(g => g.ch !== ' ').length, x0 = x - (o.align === 'left' ? 0 : o.align === 'right' ? L.w : L.w / 2); let k = 0;
    c.save(); c.font = o.font; c.textBaseline = 'alphabetic'; c.textAlign = 'center';
    L.g.forEach((g, i) => {
      if (g.ch === ' ') return; const od = order(k++, vis, o.from || 'first', seed), show = a0 + od / vis * dur * .35, lock = a0 + (od + 1) / vis * dur; if (f < show) return;
      const done = f >= lock, ch = done ? g.ch : pool[Math.floor(rnd(i * 31 + Math.floor(f / step), seed + 1) * pool.length) % pool.length], fl = done ? 1 - win(f, lock, 5) : 0;
      c.fillStyle = css(done ? (fl > 0 ? mix(col, o.flashCol || [232, 96, 62], fl) : col) : (o.dimCol || mix(col, [255, 255, 255], .5)));
      c.fillText(ch, x0 + g.x + g.w / 2, y);
    });
    c.restore();
  }
  /* karaoke: 아직 부르지 않은 가사는 외곽선으로 깔려 있고, 부르는 속도에 맞춰 왼쪽부터 색이 찬다.
     times = [낱말마다 부르기 시작하는 프레임], end = 줄이 끝나는 프레임. o = { font, col 채움 색, ghostCol 외곽선 색, lw 1.5, align, pop true(부르는 낱말이 살짝 커짐) } */
  function karaoke(c, f, str, x, y, times, end, o = {}) {
    const L = glyphs(str, o.font, o.track || 0), size = pxOf(o.font), x0 = x - (o.align === 'left' ? 0 : o.align === 'right' ? L.w : L.w / 2), ws = [];
    L.g.forEach(g => { if (g.ch === ' ') return; const w = ws[g.wi] || (ws[g.wi] = { x0: g.x, x1: g.x + g.w }); w.x1 = g.x + g.w; });
    let edge = 0, cur = -1;
    for (let k = 0; k < ws.length; k++) { const t0 = times[k], t1 = Math.min(times[k + 1] ?? end, t0 + (ws[k].x1 - ws[k].x0) / size * 9 + 6); if (f >= t0) { cur = k; edge = lerp(ws[k].x0, ws[k].x1, clamp((f - t0) / (t1 - t0))); } }
    const fxw = (i, n, g) => (o.pop !== false && g.wi === cur) ? { s: 1 + .05 * (1 - E.o3(win(f, times[cur], 8))) + .02, px: (ws[cur].x0 + ws[cur].x1) / 2 - (g.x + g.w / 2), oy: -size * .36 } : {};
    gtext(c, str, x, y, { ...o, fill: false, stroke: o.ghostCol || 'rgba(60,44,50,.55)', lw: o.lw ?? 1.5, fx: fxw });
    if (cur < 0) return;
    c.save(); c.beginPath(); c.rect(x0 - size, y - size * 1.2, size + edge, size * 1.7); c.clip(); gtext(c, str, x, y, { ...o, col: o.col || [232, 96, 62], fx: fxw }); c.restore();
  }

  /* ── 배치 조각 ── */
  /* captionStack: 자막 쌓기. 다음 줄이 오면 앞 줄은 작아지며 위로 밀려 올라가고, 그다음 줄이 오면 사라진다.
     lines = [{ text, at 등장 프레임, accent '강조할 부분' }]. o = { font, col, accCol, scale 0.64, preset 'kinetic', wordGap 5.5, gap 1.5, end 마지막 줄 퇴장 프레임 } */
  function captionStack(c, f, lines, x, y, o = {}) {
    const size = pxOf(o.font), col = o.col || INKC;
    lines.forEach((ln, j) => {
      if (f < ln.at) return;
      const n1 = lines[j + 1], n2 = lines[j + 2], q1 = n1 ? E.io(seg(f, n1.at - 8, n1.at + 12)) : 0, q2 = n2 ? E.io(seg(f, n2.at - 8, n2.at + 10)) : 0; if (q2 >= 1) return;
      const s = lerp(1, o.scale ?? .64, q1);
      c.save(); c.translate(x, y - q1 * size * 1.2 - q2 * size * .7); c.scale(s, s); c.globalAlpha *= lerp(1, .6, q1) * (1 - q2);
      line(c, f, ln.text, 0, 0, { font: o.font, col, a0: ln.at, preset: o.preset || 'kinetic', wordGap: o.wordGap ?? 5.5, gap: o.gap ?? 1.5, out: !n1 ? o.end : null,
        colAt: ln.accent ? accent(ln.text, ln.accent, o.accCol || [232, 96, 62]) : null });
      c.restore();
    });
  }
  /* textBlock: 꼬리표(짧은 막대 + 작은 글자) → 큰 문구(낱말이 반 박마다) → 사실 한 줄(회색). 왼쪽 정렬 덩어리. (x, y) = 꼬리표 밑줄의 왼쪽
     o = { a0, kicker, head ['큰 문구 첫 줄', '둘째 줄'], fact, size 큰 문구 px(72), fontOf(px, weight) → font, col, accCol, beat 반 박 길이(프레임, 7) , accent } */
  function textBlock(c, f, x, y, o = {}) {
    const a0 = o.a0 ?? 0, size = o.size ?? 72, fo = o.fontOf || ((px, w = 900) => `${w} ${px}px sans-serif`), hb = o.beat ?? 7, col = o.col || INKC, acc = o.accCol || [232, 96, 62], ks = size * .36;
    const bw = size * .9 * E.o5(win(f, a0, 14));
    if (bw > 0) { c.save(); c.fillStyle = css(acc); c.fillRect(x, y - ks * .62, bw, Math.max(4, size * .1)); c.restore(); }
    if (o.kicker) line(c, f, o.kicker, x + size * .9 + ks * .5, y, { font: fo(ks, 700), align: 'left', col: acc, a0: a0 + 4, preset: 'rise', gap: .8, dur: 14, track: ks * .08 });
    let wn = 0; const head = o.head || [];
    head.forEach((ln, j) => {
      const nw = glyphs(ln, fo(size), 0).nw, starts = [...Array(nw)].map((_, k) => a0 + 2 * hb + (wn + k) * hb); wn += nw;
      line(c, f, ln, x, y + size * 1.25 + j * size * 1.2, { font: fo(size), align: 'left', col, starts, gap: 1.4, preset: 'kinetic', colAt: o.accent ? accent(ln, o.accent, acc) : null });
    });
    if (o.fact) line(c, f, o.fact, x, y + size * 1.25 + head.length * size * 1.2 - size * .2, { font: fo(size * .4, 600), align: 'left', col: mix(col, [255, 255, 255], .4), a0: a0 + (Math.ceil(wn / 2) + 1) * 2 * hb + 2 * hb, preset: 'rise', gap: .5, dur: 14 });
  }
  /* tagPill: 알약 모양 이름표가 톡 튀어나온다. (x, y) = 알약 가운데. o = { font, a0, col 바탕, txtCol, h(글자 크기의 1.9배), padX, shadow true, out } */
  function tagPill(c, f, str, x, y, o = {}) {
    const t = f - (o.a0 ?? 0); if (t < 0) return 0;
    const size = pxOf(o.font), h = o.h ?? size * 1.9, w = glyphs(str, o.font, 0).w + (o.padX ?? h * .55) * 2; let s = E.spring(clamp(t / 20), 5, 9);
    if (o.out != null) s *= 1 - E.i3(win(f, o.out, 8));
    c.save(); c.translate(x, y); c.scale(s, s); c.globalAlpha *= clamp(t / 6);
    if (o.shadow !== false) { c.shadowColor = 'rgba(60,40,30,.28)'; c.shadowBlur = h * .3; c.shadowOffsetY = h * .14; }
    c.fillStyle = css(o.col || [232, 96, 62]); rrect(c, -w / 2, -h / 2, w, h, h / 2); c.fill(); c.shadowColor = 'transparent';
    gtext(c, str, 0, size * .36, { font: o.font, col: o.txtCol || [255, 255, 255] }); c.restore(); return w;
  }
  /* textOnCircle: 원 둘레에 글자를 앉힌다. 글자마다 차례로 자리 잡고, 전체가 천천히 돈다. 글자 윗부분이 바깥을 향한다.
     o = { font, a0, gap 1.5, dur 16, start 시작 각(rad, -π/2 = 맨 위가 문장 가운데), spin 프레임당 회전(0.004), col, track } */
  function textOnCircle(c, f, str, cx, cy, r, o = {}) {
    const L = glyphs(str, o.font, o.track ?? 2), a0 = o.a0 ?? 0, size = pxOf(o.font), base = (o.start ?? -Math.PI / 2) + (f - a0) * (o.spin ?? .004) - L.w / 2 / r; let k = 0;
    c.save(); c.font = o.font; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = css(o.col || INKC);
    L.g.forEach(g => {
      if (g.ch === ' ') return; const p = win(f, a0 + (k++) * (o.gap ?? 1.5), o.dur ?? 16); if (p <= 0) return;
      const an = base + (g.x + g.w / 2) / r, rr = r + (1 - E.spring(p, 5, 8.5)) * size * .6;
      c.save(); c.globalAlpha *= clamp(p * 3); c.translate(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr); c.rotate(an + Math.PI / 2); c.fillText(g.ch, 0, 0); c.restore();
    });
    c.restore();
  }
  /* marquee: 색 띠가 열리고 그 안에서 문구가 끝없이 흐른다. (x, y) = 띠 가운데, w = 띠 길이
     o = { font, a0, h 띠 높이(글자의 1.5배), speed 프레임당 px(7), bandCol, col, tilt 기울기(rad, -0.05), sep '  ·  ', dir -1(왼쪽으로) } */
  function marquee(c, f, str, x, y, w, o = {}) {
    const t = f - (o.a0 ?? 0); if (t < 0) return;
    const size = pxOf(o.font), h = (o.h ?? size * 1.5) * E.o3(clamp(t / 12)), unit = str + (o.sep ?? '  ·  '), uw = glyphs(unit, o.font, 0).w, off = (t * (o.speed ?? 7)) % uw;
    c.save(); c.translate(x, y); c.rotate(o.tilt ?? -.05); c.fillStyle = css(o.bandCol || [232, 96, 62]); c.fillRect(-w / 2, -h / 2, w, h);
    c.beginPath(); c.rect(-w / 2, -h / 2, w, h); c.clip();
    for (let xx = -w / 2 - ((o.dir ?? -1) < 0 ? off : uw - off); xx < w / 2; xx += uw) gtext(c, unit, xx, size * .36, { font: o.font, align: 'left', col: o.col || [255, 255, 255] });
    c.restore();
  }
  /* echo: 앞 글자 뒤로 외곽선 복사본이 하나씩 벗겨져 나와 쌓인다. o = { font, a0, n 5, every 3(프레임), dx 0, dy 글자의 0.3배, lw 2, col, echoCol } */
  function echo(c, f, str, x, y, o = {}) {
    const size = pxOf(o.font), a0 = o.a0 ?? 0, n = o.n ?? 5, dx = o.dx ?? 0, dy = o.dy ?? size * .3; if (f < a0) return;
    for (let k = n; k >= 1; k--) { const p = E.o3(win(f, a0 + 4 + k * (o.every ?? 3), 12)); if (p <= 0) continue; c.save(); c.globalAlpha *= p * (1 - k / (n + 2));
      gtext(c, str, x + dx * k * p, y + dy * k * p, { font: o.font, fill: false, stroke: o.echoCol || o.col || INKC, lw: o.lw ?? 2 }); c.restore(); }
    line(c, f, str, x, y, { font: o.font, col: o.col || INKC, a0, preset: 'slam', gap: 1 });
  }
  /* photoFilledText: 글자 모양 안에 사진이 보인다(큰 글자 한두 낱말에만). 움직임은 부르는 쪽에서 (translate·scale·alpha로) 준다.
     o = { font, img, zoom 1, px 0, py 0, align, shadow true, name 임시 캔버스 이름(한 프레임에 여러 번 쓰면 서로 다르게) } */
  function photoFilledText(c, str, x, y, o = {}) {
    const size = pxOf(o.font), L = glyphs(str, o.font, o.track || 0), pad = Math.ceil(size * .25), w = Math.ceil(L.w) + pad * 2, h = Math.ceil(size * 1.5), ly = layer(o.name || 'tx-photofill', w, h), g = ly.g;
    gtext(g, str, pad, size * 1.05, { font: o.font, track: o.track, align: 'left', col: [0, 0, 0] });
    g.globalCompositeOperation = 'source-in'; cover(g, o.img, 0, 0, w, h, o.zoom ?? 1, o.px ?? 0, o.py ?? 0); g.globalCompositeOperation = 'source-over';
    const x0 = x - (o.align === 'left' ? 0 : o.align === 'right' ? L.w : L.w / 2) - pad;
    c.save(); if (o.shadow !== false) { c.shadowColor = 'rgba(40,26,20,.3)'; c.shadowBlur = size * .12; c.shadowOffsetY = size * .05; } c.drawImage(ly, x0, y - size * 1.05); c.restore();
  }
  /* morphReflow: 문장 A가 문장 B로 바뀔 때, 두 문장에 함께 있는 글자는 새 자리로 미끄러져 가고 나머지만 사라지거나 나타난다.
     o = { font, a0, dur 20, col, align } */
  function morphReflow(c, f, strA, strB, x, y, o = {}) {
    const LA = glyphs(strA, o.font, o.track || 0), LB = glyphs(strB, o.font, o.track || 0), p = win(f, o.a0 ?? 0, o.dur ?? 20), e = E.io(p), size = pxOf(o.font);
    const off = L => x - (o.align === 'left' ? 0 : o.align === 'right' ? L.w : L.w / 2), xa = off(LA), xb = off(LB), used = new Set(), pair = new Map();
    LB.g.forEach((g, j) => { if (g.ch === ' ') return; let best = -1; LA.g.forEach((h, i) => { if (h.ch === g.ch && !used.has(i) && (best < 0 || Math.abs(i - j) < Math.abs(best - j))) best = i; }); if (best >= 0) { used.add(best); pair.set(j, best); } });
    c.save(); c.font = o.font; c.textBaseline = 'alphabetic'; c.textAlign = 'center'; c.fillStyle = css(o.col || INKC);
    const one = (ch, gx, a, bl, dy) => { if (a <= .003) return; c.save(); c.globalAlpha *= a; if (bl > .3) c.filter = `blur(${bl.toFixed(1)}px)`; c.fillText(ch, gx, y + dy); c.restore(); };
    LA.g.forEach((h, i) => { if (h.ch !== ' ' && !used.has(i)) { const q = clamp(p * 2); one(h.ch, xa + h.x + h.w / 2, 1 - q, q * 8, -q * size * .2); } });
    LB.g.forEach((g, j) => {
      if (g.ch === ' ') return; const gx = xb + g.x + g.w / 2;
      if (pair.has(j)) { const h = LA.g[pair.get(j)]; one(g.ch, lerp(xa + h.x + h.w / 2, gx, e), 1, 0, -Math.sin(Math.PI * e) * size * .12 * (j % 2 ? 1 : -1)); }
      else { const q = clamp(p * 2 - 1); one(g.ch, gx, q, (1 - q) * 8, (1 - q) * size * .2); }
    });
    c.restore();
  }

  window.TX = {
    IN, OUT, LOOP, gtext, line, block, range, accent, accentAt, rect, comma,
    maskRise, barSweep, clipWipe, trackingSettle, wordsOnBeat, strokeDraw,
    hitWord, highlight, counter, odometer, rollSwap, typewriter, scramble, karaoke,
    captionStack, textBlock, tagPill, textOnCircle, marquee, echo, photoFilledText, morphReflow,
  };
})();
