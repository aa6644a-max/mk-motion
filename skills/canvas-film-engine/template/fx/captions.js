// 자막 CAP: video-edit의 transcribe.py가 만든 captions.js(window.CAPS: 단어마다 시각 + 줄 나눔)를 화면에 그린다.
//   CAP.use(CAPS); 그리고 매 프레임 CAP.draw(c, f, { style: 'pop', … })  (보통 FT.run의 over 안에서)
//
// 스타일(style)
//   'box'      반투명 띠 + 흰 글자. 방송·인터뷰·유튜브 기본. 가장 읽기 쉽다
//   'outline'  흰 글자 + 굵은 검은 테두리 + 그림자. 브이로그. 배경이 밝아도 읽힌다
//   'karaoke'  줄 전체를 보여 주고, 말한 단어부터 색이 바뀐다(단어 안에서도 말하는 만큼 칠해짐)
//   'pop'      쇼츠·릴스식: 단어 몇 개씩 크게, 말하는 순간 단어가 톡 튀어나오고 지금 단어만 강조색
//   'type'     말하는 순간 단어가 하나씩 나타나 줄을 채운다
// 공통 o
//   font 'PT'(글꼴 별칭, fonts.css) · weight 800 · size(세로 64, 가로 54) · y(마지막 줄 글자 바닥선, 세로 H×.70, 가로 H×.90)
//   col 흰색 · hi 강조색(노랑) · stroke 테두리색 · sw 테두리 굵기(글자 크기 대비, .16) · box 띠 색 · boxA .55 · lead 줄 간격 1.3
//   maxW 줄 최대 폭(W×.86, 넘으면 그 줄만 줄인다) · keys {'배터리': [r,g,b]} 낱말 강조 · shift 초(자막을 앞뒤로 밀기)
//   popChars 10(pop 한 덩어리 최대 글자) · popWords 3
// 읽기 규칙(자막 품질): 한 줄 세로 14자·가로 22자 안, 최소 0.8초, 컷을 넘지 않음(transcribe.py가 맞춘다). 쇼츠는 아래 20%·오른쪽 150px을 피한다.
const CAP = (() => {
  let D = null;
  const use = d => { D = d; CAP.D = d; };
  const vert = () => H > W;
  function opts(o) {
    const v = vert();
    return { style: 'box', font: 'PT', weight: 800, size: v ? 64 : 54, y: v ? H * .70 : H * .90, col: [255, 255, 255], hi: [255, 214, 64], stroke: [10, 10, 14], sw: .16,
             box: [0, 0, 0], boxA: .55, lead: 1.3, maxW: W * .86, keys: {}, shift: 0, popChars: 10, popWords: 3, ...o };
  }
  const fnt = (O, px) => `${O.weight} ${px}px ${O.font}`;
  const keyCol = (O, t) => { for (const k in O.keys) if (t.includes(k)) return O.keys[k]; return null; };
  // 단어 하나: 테두리(strokeText) → 채움. col 함수면 글자 폭 일부만 칠하기(karaoke)
  function word(c, O, t, x, y, px, col, part = 1, partCol = null) {
    c.font = fnt(O, px); c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.lineJoin = 'round';
    if (O.style !== 'box') { c.strokeStyle = rgba(O.stroke); c.lineWidth = px * O.sw * 2; c.strokeText(t, x, y); }
    c.fillStyle = rgba(col); c.fillText(t, x, y);
    if (partCol && part > 0) { const w = c.measureText(t).width; c.save(); c.beginPath(); c.rect(x, y - px * 1.2, w * part, px * 1.6); c.clip(); c.fillStyle = rgba(partCol); c.fillText(t, x, y); c.restore(); }
  }
  // 한 줄 배치: 단어 폭을 재고 가운데 정렬. 넘치면 글자 크기를 줄인다
  function layout(c, O, idx, px) {
    c.font = fnt(O, px); const sp = c.measureText(' ').width, ws = idx.map(i => c.measureText(D.words[i].t).width);
    let tw = ws.reduce((a, b) => a + b, 0) + sp * (idx.length - 1), s = 1;
    if (tw > O.maxW) { s = O.maxW / tw; tw = O.maxW; }
    let x = W / 2 - tw / 2; const xs = ws.map(w => { const r = x; x += (w + sp) * s; return r; });
    return { xs, ws: ws.map(w => w * s), px: px * s, tw };
  }
  function cueAt(t) { return D.cues.find(q => t >= q.s && t < q.e); }
  function draw(c, f, o = {}) {
    if (!D) return; const O = opts(o), t = f / FPS - O.shift;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    if (O.style === 'pop') drawPop(c, O, t); else { const q = cueAt(t); if (q) drawCue(c, O, q, t); }
    c.restore();
  }
  function drawCue(c, O, q, t) {
    const ain = clamp((t - q.s) / .12), aout = clamp((q.e - t) / .1), a = Math.min(ain, aout), rise = (1 - E.o3(ain)) * O.size * .25;
    const n = q.lines.length, L = q.lines.map(ln => layout(c, O, ln, O.size));
    c.globalAlpha = a;
    L.forEach((Ly, li) => {
      const y = O.y - (n - 1 - li) * O.size * O.lead + rise, px = Ly.px;
      if (O.style === 'box') { c.fillStyle = rgba(O.box, O.boxA); rrect(c, W / 2 - Ly.tw / 2 - px * .45, y - px * 1.02, Ly.tw + px * .9, px * 1.4, px * .18); c.fill(); }
      q.lines[li].forEach((wi, k) => {
        const w = D.words[wi], kc = keyCol(O, w.t);
        if (O.style === 'type' && t < w.s) return;
        if (O.style === 'karaoke') { const p = clamp((t - w.s) / Math.max(.05, w.e - w.s)); word(c, O, w.t, Ly.xs[k], y, px, O.col, p, kc || O.hi); }
        else word(c, O, w.t, Ly.xs[k], y, px, kc || O.col);
      });
    });
  }
  // pop: 단어 묶음(덩어리)을 말하는 동안만. 지금 단어가 톡(1.25→1배) 튀고 강조색
  let _chunks = null, _cd = null;
  function chunks(O) {
    if (_chunks && _cd === D) return _chunks; const out = [];
    for (const q of D.cues) {
      let cur = [];
      for (const ln of q.lines) for (const wi of ln) {
        const txt = cur.map(i => D.words[i].t).concat(D.words[wi].t).join(' ');
        if (cur.length && (txt.length > O.popChars || cur.length >= O.popWords || /[.,?!]$/.test(D.words[cur[cur.length - 1]].t))) { out.push(cur); cur = []; }
        cur.push(wi);
      }
      if (cur.length) out.push(cur);
    }
    out.forEach((ch, i) => { const nx = out[i + 1]; ch.s = D.words[ch[0]].s; ch.e = Math.min(nx ? D.words[nx[0]].s : 1e9, D.words[ch[ch.length - 1]].e + .45); });
    _cd = D; return (_chunks = out);
  }
  function drawPop(c, O, t) {
    const ch = chunks(O).find(k => t >= k.s && t < k.e); if (!ch) return;
    const px = O.size * 1.25, Ly = layout(c, O, ch, px), aout = clamp((ch.e - t) / .08);
    c.globalAlpha = aout;
    ch.forEach((wi, k) => {
      const w = D.words[wi]; if (t < w.s - .03) return;
      const u = clamp((t - w.s + .03) / .16), s = 1 + .28 * (1 - E.o3(u)) * Math.sin(u * Math.PI * .5 + .6), now = t < w.e + .05;
      const cx = Ly.xs[k] + Ly.ws[k] / 2;
      c.save(); c.translate(cx, O.y); c.scale(s, s); c.translate(-cx, -O.y);
      word(c, O, w.t, Ly.xs[k], O.y + (1 - E.o3(u)) * px * .12, Ly.px, keyCol(O, w.t) || (now ? O.hi : O.col)); c.restore();
    });
  }
  return { use, draw, cueAt, D: null };
})();
