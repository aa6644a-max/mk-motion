// 실사 영상 층 FT: video-edit의 edit.py build가 만든 timeline.js(window.TL)를 읽어 프레임마다 실사를 그린다.
//   engine.js 다음, timeline.js 다음에 넣는다. 그 위에 자막·그래픽을 그리면 '실사 + 모션' 영상이 된다.
//
//   <script src="work/timeline.js"></script> <script src="../.../engine.js"></script> <script src="../.../fx/footage.js"></script>
//   FT.use(TL);                                   // 렌더러가 프레임마다 필요한 사진을 다 불러온 뒤 그린다(engine PREP)
//   FT.run({ over(c, f) { /* 실사 위 그래픽·자막 */ }, o: { … } });   // SHOTS 한 구간 + TOTAL을 맡는다
//
// 약속
//   - 실사 프레임은 정수 프레임에서 고른다(Math.floor). 모션 블러 표본(f + 소수)이 앞뒤 실사 프레임을 섞지 않는다.
//   - 실사 구간 후처리 기본값은 블룸·비네트·그레인 0(실사에 블룸이 끼면 뿌옇다). 필요하면 o로 켠다.
//   - 화면 맞춤(cover·contain, x·y·zoom·keys)은 edit.json의 값 그대로. 여기서 바꾸려면 FT.draw의 o.frame으로 덮는다.
// 함수
//   FT.draw(c, f, o)            타임라인 f의 실사 전부(디졸브·딥 포함). o.frame(ci, k) → {x, y, zoom}으로 화면 맞춤을 바꿀 수 있다
//   FT.drawClip(c, ci, f, x, y, w, h, o)  클립 하나를 사각형 안에(분할 화면·화면 속 화면·모양 안 실사). o: {x, y, zoom, fit, r(모서리)}
//   FT.at(f) → { ci, k, clip, p }  지금 맨 위 클립, 클립 안 프레임, 진행률(0~1) — 클립마다 다른 그래픽을 붙일 때
//   FT.cuts                      컷 프레임 목록(본 줄기만. 자막이 컷을 넘지 않게, 효과음·번쩍을 컷에)
//   얹는 영상(edit.json overlays): rect가 있으면 그 사각형에 둥근 모서리·그림자로(화면 속 화면), 없으면 화면 가득(B롤)
const FT = (() => {
  let TL = null; const cache = new Map(), order = [], LIMIT = 120;
  const pad = n => String(n).padStart(6, '0');
  const url = (ci, k) => `${TL.clips[ci].dir}/${pad(k)}.jpg`;
  function load(ci, k) {
    const key = ci + '/' + k; let e = cache.get(key);
    if (e) return e.p;
    e = { im: new Image(), ok: false }; e.p = new Promise(r => { e.im.onload = () => { e.ok = true; r(); }; e.im.onerror = () => { console.error('실사 프레임 없음', url(ci, k)); r(); }; });
    e.im.src = url(ci, k); cache.set(key, e); order.push(key);
    while (order.length > LIMIT) cache.delete(order.shift());
    return e.p;
  }
  function get(ci, k) {                      // 없으면(미리보기 재생 중) 가장 가까운 불러온 프레임
    const e = cache.get(ci + '/' + k); if (e && e.ok) return e.im;
    load(ci, k); let best = null, bd = 1e9;
    for (const [key, v] of cache) { const [a, b] = key.split('/').map(Number); if (a === ci && v.ok && Math.abs(b - k) < bd) { bd = Math.abs(b - k); best = v.im; } }
    return best;
  }
  const fi = f => Math.max(0, Math.min(TL.total - 1, Math.floor(f + 1e-6)));
  function prep(f) {
    if (!TL) return Promise.resolve();
    const i = fi(f), need = TL.frames[i].map(([ci, k]) => load(ci, k));
    for (let j = 1; j <= 6; j++) if (i + j < TL.total) TL.frames[i + j].forEach(([ci, k]) => load(ci, k));   // 앞으로 몇 장 미리
    return Promise.all(need);
  }
  function use(tl) {
    TL = tl; FT.TL = tl; FT.cuts = tl.cuts;
    if (tl.w !== W || tl.h !== H) console.warn(`timeline ${tl.w}×${tl.h} ≠ 캔버스 ${W}×${H}: <canvas id="cv" width height>를 edit.json의 w·h로`);
    if (tl.fps !== FPS) console.warn(`timeline ${tl.fps}fps ≠ 엔진 ${FPS}fps`);
    PREP.push(prep);
  }
  // edit.json keys [[초, x, y, zoom], …] 사이를 부드럽게
  function frameOf(cl, k) {
    const ks = cl.keys; if (!ks || !ks.length) return { x: cl.x, y: cl.y, zoom: cl.zoom };
    const t = k / FPS; if (t <= ks[0][0]) return { x: ks[0][1], y: ks[0][2], zoom: ks[0][3] };
    for (let j = 0; j < ks.length - 1; j++) if (t < ks[j + 1][0]) {
      const p = E.io((t - ks[j][0]) / (ks[j + 1][0] - ks[j][0])); return { x: lerp(ks[j][1], ks[j + 1][1], p), y: lerp(ks[j][2], ks[j + 1][2], p), zoom: lerp(ks[j][3], ks[j + 1][3], p) };
    }
    const l = ks[ks.length - 1]; return { x: l[1], y: l[2], zoom: l[3] };
  }
  // 사진 im을 사각형(x, y, w, h)에 맞춰 그린다. fr = {x, y, zoom}(볼 중심 0~1, 확대), fit cover|contain
  function place(c, im, x, y, w, h, fr, fit = 'cover') {
    const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
    if (fit === 'contain') {                  // 전체 보이기: 남는 곳은 같은 그림을 흐리게 깔기
      c.save(); c.filter = 'blur(30px) brightness(.55)'; place(c, im, x - 40, y - 40, w + 80, h + 80, { x: .5, y: .5, zoom: 1 }, 'cover'); c.restore();
      const s = Math.min(w / iw, h / ih) * (fr.zoom || 1); c.drawImage(im, x + (w - iw * s) / 2, y + (h - ih * s) / 2, iw * s, ih * s); return;
    }
    const s = Math.max(w / iw, h / ih) * (fr.zoom || 1), dw = iw * s, dh = ih * s;
    c.drawImage(im, x - (dw - w) * clamp(fr.x ?? .5), y - (dh - h) * clamp(fr.y ?? .5), dw, dh);
  }
  function draw(c, f, o = {}) {
    const i = fi(f); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = o.bg || '#000'; c.fillRect(0, 0, W, H);
    for (const [ci, k, a] of TL.frames[i]) {
      const cl = TL.clips[ci], im = get(ci, k); if (!im || a <= 0) continue;
      const lk = i - cl.start, fr = o.frame ? o.frame(ci, lk) : frameOf(cl, lk); c.globalAlpha = a;
      if (cl.rect) {                          // 화면 속 화면(edit.json overlays의 rect): 그림자 + 둥근 모서리
        const [x, y, w, h] = cl.rect; c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 40; c.shadowOffsetY = 12; c.fillStyle = '#000'; rrect(c, x, y, w, h, cl.r || 0); c.fill(); c.restore();
        c.save(); rrect(c, x, y, w, h, cl.r || 0); c.clip(); place(c, im, x, y, w, h, fr, cl.fit); c.restore();
      } else place(c, im, 0, 0, W, H, fr, cl.fit);
    }
    c.restore();
  }
  function drawClip(c, ci, f, x, y, w, h, o = {}) {
    const i = fi(f), L = TL.frames[i].find(l => l[0] === ci); if (!L) return false;
    const cl = TL.clips[ci], im = get(ci, L[1]); if (!im) return false;
    c.save(); if (o.r) { rrect(c, x, y, w, h, o.r); c.clip(); } else { c.beginPath(); c.rect(x, y, w, h); c.clip(); }
    const fr = frameOf(cl, i - cl.start); place(c, im, x, y, w, h, { x: o.x ?? fr.x, y: o.y ?? fr.y, zoom: o.zoom ?? fr.zoom }, o.fit || cl.fit); c.restore(); return true;
  }
  function at(f) {
    const i = fi(f), L = TL.frames[i]; if (!L.length) return null; const ci = L[L.length - 1][0], cl = TL.clips[ci], k = i - cl.start;
    return { ci, k, clip: cl, p: k / Math.max(1, cl.len - 1) };
  }
  function run({ over, o = {} } = {}) {
    TOTAL = TL.total / FPS;
    SHOTS.push({ a: 0, b: TL.total, name: '실사', draw(c, f) { draw(c, f); if (over) { c.setTransform(1, 0, 0, 1, 0, 0); over(c, f); } }, o: { samples: 1, bloom: 0, vig: 0, grain: 0, ...o } });
  }
  return { use, draw, drawClip, place, at, run, frameOf, cuts: [], TL: null };
})();
