// 글자 만들기 도구(전역 GL): 글꼴 외곽선을 조각(part)으로 다뤄, fillText로는 못 하는 움직임을 만든다.
//   재료: python -I scripts/make_glyphs.py 글꼴 굵기 "글자" glyphs.js  → <script src="glyphs.js"> (GLYPHS['PT-900'] …)
//   engine.js 다음에 넣는다. 모두 진행률 p(0~1)만으로 결정된다(시계 없음).
//
//   const S = GL.shape('HAHM-700', '봄이 오는 소리', { track: 20, align: 'center' });   // 모양 만들기(글자 배치, 1em = 1000)
//   GL.draw(c, S, x, y, { size: 160, mode: 'trace', p })                                  // 그리기. (x, y) = 첫 줄 글자 바닥선
//   mode: 'fill'  조각마다 차례로 나타남(opacity)          'trace'  외곽선이 그려지고 → 안이 채워짐
//         'parts' 조각이 흩어진 곳에서 날아와 맞춰짐      'outline' 외곽선만(trace에서 채우기 없이)
//   order: 'pos'(글자 순서, 글자 안에서는 위·왼쪽 먼저 ≈ 자모 순서) | 'random' | 'center'(가운데부터) | 'rev'
//   spread: 첫 조각과 마지막 조각 시작의 차이(0 = 모두 동시, .6 기본)   ease: 조각 하나의 이징(E.o3 기본)
//   each(k, n, part) → { p, dx, dy, rot, scale, alpha, color }  조각마다 직접 정하기(dx·dy는 em의 1/1000 단위)
//
//   굵기 움직이기: GL.shape({ a: 'PT-100', b: 'PT-900', t }, '글자') — 같은 가변 글꼴의 두 굵기 사이(t 0~1). 박자에 맞춰 숨쉬게.
//   주의: 글꼴은 '외곽선'만 담고 있다. 붓으로 한 획씩 쓰는 순서(획의 중심선)는 없다 → trace는 외곽선을 따라 그려지는 것이고,
//         진짜 붓글씨 획순이 필요하면 중심선을 따로 그려야 한다.
const GL = (() => {
  const cache = new Map();
  const data = k => { const d = (window.GLYPHS || {})[k]; if (!d) throw new Error(`GLYPHS['${k}'] 없음 — make_glyphs.py로 만들고 <script>로 넣었는지`); return d; };

  // 명령 배열 → Path2D, 길이(곡선은 12조각으로 잰다)
  function build(cmd) {
    const P = new Path2D(); let i = 0, x = 0, y = 0, sx = 0, sy = 0, len = 0;
    const acc = (pts) => { for (const [a, b] of pts) { len += Math.hypot(a - x, b - y); x = a; y = b; } };
    while (i < cmd.length) {
      const op = cmd[i];
      if (op === 'M') { x = sx = cmd[i + 1]; y = sy = cmd[i + 2]; P.moveTo(x, y); i += 3; }
      else if (op === 'L') { P.lineTo(cmd[i + 1], cmd[i + 2]); acc([[cmd[i + 1], cmd[i + 2]]]); i += 3; }
      else if (op === 'Q') {
        const [ax, ay, px, py] = cmd.slice(i + 1, i + 5), x0 = x, y0 = y; P.quadraticCurveTo(ax, ay, px, py);
        acc([...Array(12)].map((_, j) => { const t = (j + 1) / 12, u = 1 - t; return [u * u * x0 + 2 * u * t * ax + t * t * px, u * u * y0 + 2 * u * t * ay + t * t * py]; })); i += 5;
      } else if (op === 'C') {
        const [ax, ay, bx, by, px, py] = cmd.slice(i + 1, i + 7), x0 = x, y0 = y; P.bezierCurveTo(ax, ay, bx, by, px, py);
        acc([...Array(12)].map((_, j) => { const t = (j + 1) / 12, u = 1 - t; return [u ** 3 * x0 + 3 * u * u * t * ax + 3 * u * t * t * bx + t ** 3 * px, u ** 3 * y0 + 3 * u * u * t * ay + 3 * u * t * t * by + t ** 3 * py]; })); i += 7;
      } else { P.closePath(); len += Math.hypot(sx - x, sy - y); x = sx; y = sy; i++; }
    }
    return { P, len };
  }
  // 'PT-700' → 1000px 크기로 재는 캔버스(그 글꼴이 불려 있을 때만). 굵기 사이({a, b, t})면 가변 글꼴의 중간 굵기로 잰다
  let MC = null;
  function meter(ka, kb, t) {
    const ra = /^(.+)-(\d+)$/.exec(ka), rb = kb && /^(.+)-(\d+)$/.exec(kb); if (!ra || (kb && (!rb || rb[1] !== ra[1]))) return null;
    const w = Math.round(rb ? +ra[2] + (rb[2] - ra[2]) * t : +ra[2]), font = `${w} 1000px ${ra[1]}`;
    if (!document.fonts || !document.fonts.check(`${ra[2]} 10px ${ra[1]}`) || ![...document.fonts].some(f => f.family.replace(/['"]/g, '') === ra[1] && f.status === 'loaded')) return null;
    MC = MC || document.createElement('canvas').getContext('2d'); MC.font = font; return MC;
  }
  const mixCmd = (a, b, t) => a.map((v, i) => typeof v === 'number' ? v + (b[i] - v) * t : v);

  // 글자 배치. key = 'PT-900' 또는 { a, b, t }(굵기 사이). o: track(자간, 1/1000em), align, lead(줄 간격 배수, '\n'으로 줄바꿈)
  function shape(key, text, o = {}) {
    const mix = typeof key === 'object', ck = !mix && `${key}|${text}|${JSON.stringify(o)}`;
    if (ck && cache.has(ck)) return cache.get(ck);
    const A = data(mix ? key.a : key), B = mix ? data(key.b) : null, t = mix ? key.t : 0;
    const track = o.track || 0, lead = (o.lead || 1.25) * 1000, lines = String(text).split('\n'), glyphs = [];
    let W = 0;
    // 글자 자리: 글꼴이 CSS로 불려 있으면 브라우저가 재게 한다(커닝까지 fillText와 같다). 아니면 글자 폭만 더한다
    const m = meter(mix ? key.a : key, mix ? key.b : null, t);
    lines.forEach((line, li) => {
      const row = [], chs = [...line]; let x = 0;
      for (let ci = 0; ci < chs.length; ci++) {
        const ch = chs[ci], g = A.chars[ch]; let gb = B && B.chars[ch];
        if (gb && g && (gb.parts.length !== g.parts.length || gb.parts.some((q, i) => q.c.length !== g.parts[i].c.length || q.c.some((cc, j) => cc.length !== g.parts[i].c[j].length)))) gb = null;   // 구조가 다르면 섞지 않는다
        if (m) x = m.measureText(chs.slice(0, ci).join('')).width + track * ci;
        if (!g) { x += m ? 0 : ch === ' ' ? 300 : 0; continue; }
        const adv = gb ? g.adv + (gb.adv - g.adv) * t : g.adv;
        const parts = g.parts.map((pt, pi) => {
          const cs = pt.c.map((c, ci) => build(gb ? mixCmd(c, gb.parts[pi].c[ci], t) : c));
          const P = new Path2D(); cs.forEach(c => P.addPath(c.P));
          const b = gb ? pt.b.map((v, j) => v + (gb.parts[pi].b[j] - v) * t) : pt.b;
          return { P, cs, b, cx: (b[0] + b[2]) / 2, cy: (b[1] + b[3]) / 2, len: cs.reduce((s, c) => s + c.len, 0) };
        });
        row.push({ ch, x, y: li * lead, adv, parts, li }); x += adv + track;
      }
      const w = m ? m.measureText(line).width + track * Math.max(0, chs.length - 1) : Math.max(0, x - track); W = Math.max(W, w);
      const dx = o.align === 'center' ? -w / 2 : o.align === 'right' ? -w : 0; row.forEach(g => g.x += dx); glyphs.push(...row);
    });
    // 조각 목록(그리는 순서의 기준). 글자 안에서는 위·왼쪽 먼저
    const parts = [];
    glyphs.forEach((g, gi) => g.parts.slice().sort((p, q) => (p.b[0] + p.b[1]) - (q.b[0] + q.b[1])).forEach(p => parts.push({ ...p, g, gi, X: g.x + p.cx, Y: g.y + p.cy })));
    const S = { glyphs, parts, w: W, h: lines.length * lead, asc: A.asc, desc: A.desc };
    if (ck) { if (cache.size > 400) cache.clear(); cache.set(ck, S); }
    return S;
  }

  function rank(S, order, seed = 7) {
    const n = S.parts.length, idx = [...Array(n).keys()];
    if (order === 'random') return idx.map(i => rnd(i, seed)).map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]).reduce((r, [, i], k) => (r[i] = k, r), []);
    if (order === 'center') { const cx = (Math.min(...S.parts.map(p => p.X)) + Math.max(...S.parts.map(p => p.X))) / 2; const s = idx.slice().sort((a, b) => Math.abs(S.parts[a].X - cx) - Math.abs(S.parts[b].X - cx)); return s.reduce((r, i, k) => (r[i] = k, r), []); }
    if (order === 'rev') return idx.map(i => n - 1 - i);
    return idx;
  }

  // 조각이 날아오는 기본 모양(parts 모드): 자기 자리에서 바깥쪽으로 흩어진 곳 → 제자리
  const scatter = (dist = 700, rot = 50) => (k, n, pt, q) => {
    const a = rnd(k, 3) * TAU, e = 1 - q;
    return { dx: Math.cos(a) * dist * e, dy: (Math.sin(a) * dist - 200) * e, rot: (rnd(k, 4) - .5) * 2 * rot * e, scale: 1 + .6 * e, alpha: clamp(q * 2.5) };
  };

  function draw(c, S, x, y, o = {}) {
    const size = o.size || 100, k = size / 1000, n = S.parts.length, mode = o.mode || 'fill';
    const p = o.p == null ? 1 : o.p, spread = o.spread == null ? .6 : o.spread, ease = o.ease || E.o3, R = rank(S, o.order || 'pos', o.seed);
    const col = o.color || '#fff', line = o.line || 2, fillAt = mode === 'outline' ? 2 : (o.fillAt == null ? .55 : o.fillAt);
    const fly = mode === 'parts' ? (o.from || scatter(o.dist, o.rot)) : null;
    c.save(); c.translate(x, y); c.scale(k, k); c.lineJoin = 'round'; c.lineCap = 'round';
    S.parts.forEach((pt, i) => {
      const s0 = n > 1 ? R[i] / (n - 1) * spread : 0, q = clamp((p - s0) / Math.max(1e-6, 1 - spread));
      const own = o.each ? o.each(R[i], n, pt, q) || {} : {}, qq = own.p != null ? own.p : q;
      if (qq <= 0 && !own.force) return;
      const e = ease(clamp(qq)), f = fly ? fly(R[i], n, pt, e) : {};
      const dx = (own.dx || 0) + (f.dx || 0), dy = (own.dy || 0) + (f.dy || 0), rot = ((own.rot || 0) + (f.rot || 0)) * Math.PI / 180, sc = (own.scale || 1) * (f.scale || 1);
      let al = (own.alpha == null ? 1 : own.alpha) * (f.alpha == null ? 1 : f.alpha) * (o.alpha == null ? 1 : o.alpha);
      if (mode === 'fill') al *= e;
      if (al <= 0) return;
      c.save(); c.globalAlpha *= al; c.translate(pt.g.x + pt.cx + dx, pt.g.y + pt.cy + dy); c.rotate(rot); c.scale(sc, sc); c.translate(-pt.cx, -pt.cy);
      c.fillStyle = own.color || col; c.strokeStyle = o.stroke || own.color || col;
      if (mode === 'trace' || mode === 'outline') {
        c.lineWidth = line / k;
        pt.cs.forEach(cc => { c.setLineDash([cc.len * e, cc.len + 1]); c.stroke(cc.P); });
        c.setLineDash([]);
        const fa = clamp((qq - fillAt) / (1 - fillAt)); if (fa > 0) { c.globalAlpha *= E.io(fa); c.fill(pt.P); }
      } else c.fill(pt.P);
      c.restore();
    });
    c.restore();
  }
  // 모양의 화면 크기(px): [폭, 높이]
  const measure = (S, size) => [S.w * size / 1000, S.h * size / 1000];
  return { shape, draw, measure, scatter, rank };
})();
