// 사진 효과 모음 PH — 카드 한 장 그리기, 등장·머무름·퇴장, 여러 장 배치(레이아웃)
// 약속: 모든 함수는 인자만으로 결과가 정해진다(프레임 f + 시작 a0, 또는 진행률 p). 그림(img)은 인자로 받는다(Image·canvas 모두 됨).
//       좌표 (x, y)는 따로 적지 않으면 카드의 '가운데'다. 크기 w·h는 흰 테두리를 포함한 카드 바깥 크기.
// 쓰는 순서: ① 배치 함수가 자리(rect)나 상태를 돌려준다 → ② 자리마다 PH.cardIn(등장 종류, 시작 프레임)으로 그린다.
// 참고(기법·수치만 참고, 코드는 새로 씀): 실제 행사 영상 제작에서 쓴 연출, bang-motion·every-frame-is-code(MIT)의 사진 처리 원칙.
(function () {
  const INKC = [58, 40, 46], PAPER = [250, 243, 232], WHT = [255, 255, 255], OFF = 20000, D2R = Math.PI / 180;
  const devScale = c => { const m = c.getTransform(); return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)); };
  // 그림자만 그린다(모양은 화면 밖에 그리고 그림자만 안으로 들인다). ctx.filter 블러보다 훨씬 싸다. k = 바깥 배율(devScale)
  function shadowOf(c, k, path, blur, a, ox, oy, col = [50, 30, 24]) {
    if (a <= .003) return;
    c.save(); c.shadowColor = rgba(col, a); c.shadowBlur = blur * k; c.shadowOffsetX = ox * k + OFF; c.shadowOffsetY = oy * k;
    const m = c.getTransform(); c.setTransform(m.a, m.b, m.c, m.d, m.e - OFF, m.f); path(); c.fillStyle = '#000'; c.fill(); c.restore();
  }
  const _perm = new Map();                       // 섞인 순서(시드 고정). n이 커도 한 번만 계산한다
  function perm(n, seed = 0) {
    const key = n + '|' + seed; let p = _perm.get(key); if (p) return p;
    const idx = [...Array(n).keys()].sort((a, b) => rnd(a, seed + 9) - rnd(b, seed + 9)); p = new Array(n); idx.forEach((v, k) => p[v] = k); _perm.set(key, p);
      return p;
  }

  /* ── 켄 번스(사진 안쪽의 느린 확대·이동) ── p: 장면 진행률 0~1. 시드마다 방향·확대/축소가 다르다
     o: {z0 1.03, z1 1.13 (장면당 약 10%), pan .9} → {zoom, px, py}  (cover()의 인자로 그대로 쓴다) */
  function kb(seed, p, o = {}) {
    const z0 = o.z0 ?? 1.03, z1 = o.z1 ?? 1.13, inw = rnd(seed, 3) < .5, ang = rnd(seed, 4) * TAU, t = clamp(p) * 2 - 1, pan = o.pan ?? .9;
    return { zoom: lerp(inw ? z0 : z1, inw ? z1 : z0, clamp(p)), px: Math.cos(ang) * t * pan, py: Math.sin(ang) * t * pan };
  }

  /* ── 카드 한 장 ──
     PH.card(c, img, x, y, w, h, o)
     o: s 1(크기 배율) · rx·ry·rz 0(기울기, 도) · z 0(평면에서 뜬 높이) · alpha 1
        bd(흰 테두리, 기본 짧은 변의 4%) · bdB(아래 테두리, 폴라로이드는 크게) · r(모서리, 기본 5%) · col '#fff'(종이 색)
        thick(두께 겹 수, 기울었을 때만 기본 4) · lift .3(0 붙음 ~ 1 높이 뜸: 그림자가 멀어지고 흐려진다) · shadow .3(0이면 없음)
        ground false(true면 그림자를 평면 바닥 z=0에 그린다: 판에서 떠오르는 카드)
        kb(켄 번스 진행률 0~1) · seed 0 · zoom 1 · px·py · settle(0~1, 1.07→1로 가라앉는 확대)
        reveal 1(0이면 흰 종이, 1이면 사진) · sheen(0~1, 빛 띠가 한 번 지나감) · dim 0(dimCol로 덮어 뒤로 물림)
        outline(0~1, 둘레를 선으로 그림) · corners(0~1, 모서리 네모 점) · fill 1(outline과 함께 쓸 때 카드 본체 불투명도) · lw 3 · lineCol */
  function card(c, img, x, y, w, h, o = {}) {
    const s = o.s ?? 1, al = o.alpha ?? 1; if (al <= .003 || s <= .002 || w <= 1 || h <= 1) return;
    const mn = Math.min(w, h), bd = o.bd ?? Math.round(mn * .04), bdB = o.bdB ?? bd, r = o.r ?? mn * .05, lift = o.lift ?? .3, z = o.z || 0, fill = o.fill ?? 1;
    const tilt = Math.abs(o.rx || 0) + Math.abs(o.ry || 0), th = o.thick ?? (tilt > 1 ? 4 : 0), P = plane(x, y, s, o.rx || 0, o.ry || 0, o.rz || 0), k0 = devScale(c);
    const box = () => rrect(c, -w / 2, -h / 2, w, h, r);
    c.save(); c.globalAlpha *= al;
    if (fill > .01 && o.shadow !== 0) {
      const sa = (o.shadow ?? .3) * fill; c.save();
      if (o.ground) { P.on(c, 0); shadowOf(c, k0, box, (8 + z * .3) * s, sa * (1 - Math.min(.55, z / 260)), z * .34 * s, z * .78 * s); }
      else { P.on(c, z); shadowOf(c, k0, box, (12 + 34 * lift) * s, sa * (1 - .4 * lift), (4 + 22 * lift) * s, (8 + 40 * lift) * s); }
      c.restore();
    }
    if (fill > .01) {
      for (let k = th; k >= 1; k--) { c.save(); P.on(c, z - k * 2.4); c.globalAlpha *= fill; box(); c.fillStyle = k % 2 ? '#e6ded2' : '#d6ccbe'; c.fill(); c.restore();
        }
      c.save(); P.on(c, z); c.globalAlpha *= fill; box(); c.fillStyle = o.col || '#fff'; c.fill();
      const ix = -w / 2 + bd, iy = -h / 2 + bd, iw = w - 2 * bd, ih = h - bd - bdB;
      if (iw > 0 && ih > 0) {
        c.save(); rrect(c, ix, iy, iw, ih, Math.max(0, r - bd)); c.clip();
        let zoom = o.zoom ?? 1, px = o.px || 0, py = o.py || 0;
        if (o.kb != null) { const K = kb(o.seed || 0, o.kb, o); zoom *= K.zoom; px = K.px; py = K.py; }
        if (o.settle != null) zoom *= lerp(1.07, 1, E.o2(clamp(o.settle)));
        cover(c, img, ix, iy, iw, ih, zoom, px, py);
        if ((o.reveal ?? 1) < 1) { c.fillStyle = rgba(WHT, 1 - clamp(o.reveal)); c.fillRect(ix, iy, iw, ih); }
        if (o.sheen > 0 && o.sheen < 1) {                                  // 빛 띠: 비스듬한 흰 띠가 왼쪽에서 오른쪽으로
          const q = o.sheen, bw = iw * .2, bx = lerp(-iw * .95, iw * .95, q); c.save(); c.globalAlpha *= .45 * Math.sin(Math.PI * q); c.transform(1, 0, -.45, 1, 0, 0);
          const g = c.createLinearGradient(bx - bw, 0, bx + bw, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,1)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = g; c.fillRect(bx - bw, -h, bw * 2, h * 2); c.restore();
        }
        c.restore();
      }
      if (o.dim > 0) { box(); c.fillStyle = rgba(o.dimCol || PAPER, Math.min(1, o.dim)); c.fill(); }
      c.restore();
    }
    if (o.outline > .004) {
      const per = 2 * (w + h); c.save(); P.on(c, z); box(); c.setLineDash([per * clamp(o.outline), per]); c.lineWidth = o.lw ?? 3;
        c.strokeStyle = rgba(o.lineCol || INKC, 1); c.stroke(); c.setLineDash([]);
      const cr = o.corners || 0; if (cr > 0) { const q = 6 * cr; c.fillStyle = rgba(o.lineCol || INKC, 1);
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) c.fillRect(sx * w / 2 - q, sy * h / 2 - q, q * 2, q * 2); }
      c.restore();
    }
    c.restore();
  }

  /* ── 둥근 사진 ── PH.round(c, img, x, y, R, o)   o: s 1 · rot 0(라디안) · alpha 1 · ring(흰 고리 두께, 기본 R의 6%) · ringCol · shadow .28 · zoom·kb·seed · dim */
  function round(c, img, x, y, R, o = {}) {
    const s = o.s ?? 1, al = o.alpha ?? 1; if (al <= .003 || s <= .002 || R <= .5) return;
    const ring = o.ring ?? R * .06, k0 = devScale(c);
    c.save(); c.globalAlpha *= al; c.translate(x, y); c.scale(s, s); c.rotate(o.rot || 0);
    const disc = rr => { c.beginPath(); c.arc(0, 0, rr, 0, TAU); };
    if (o.shadow !== 0) shadowOf(c, k0, () => disc(R + ring), 26 * s, o.shadow ?? .28, 6 * s, 16 * s);
    if (ring > 0) { disc(R + ring); c.fillStyle = o.ringCol || '#fff'; c.fill(); }
    c.save(); disc(R); c.clip(); let zoom = o.zoom ?? 1, px = 0, py = 0; if (o.kb != null) { const K = kb(o.seed || 0, o.kb, o); zoom *= K.zoom; px = K.px; py = K.py; }
    cover(c, img, -R, -R, R * 2, R * 2, zoom, px, py); if (o.dim > 0) { c.fillStyle = rgba(o.dimCol || PAPER, o.dim); c.fillRect(-R, -R, R * 2, R * 2); } c.restore();
    c.restore();
  }

  // 싼 조각 그림(테두리·그림자 없음). 수백 장을 그릴 때. o: rot(라디안) · s · sx(가로 눌림) · alpha · r(모서리) · bd(흰 테 두께)
  function tile(c, img, x, y, w, h, o = {}) {
    const al = o.alpha ?? 1, s = o.s ?? 1; if (al <= .003 || s <= .002) return;
    c.save(); c.globalAlpha *= al; c.translate(x, y); c.rotate(o.rot || 0); c.scale(s * (o.sx ?? 1), s);
    if (o.bd) { c.fillStyle = '#fff'; rrect(c, -w / 2 - o.bd, -h / 2 - o.bd, w + o.bd * 2, h + o.bd * 2, (o.r || 0) + o.bd); c.fill(); }
    if (o.r) { rrect(c, -w / 2, -h / 2, w, h, o.r); c.clip(); }
    cover(c, img, -w / 2, -h / 2, w, h, o.zoom ?? 1); c.restore();
  }

  /* ── 등장 자세 ── PH.enter(kind, e, o) → {dx, dy, s, rx, ry, rz, alpha}   e = 스프링 진행률(0 → 1 근처), o.dist = 날아오는 거리
     pop 제자리에서 톡 | drop 위에서 | rise 아래에서 | left·right 옆에서 돌며 | flip 앞으로 젖혀졌다 섬 | flipY 문처럼 돌아 섬
     far 먼 점에서 다가옴 | unfold 바닥에 누웠다 일어섬 | swing 아래에서 몸을 틀며(대표 사진) | fall 위에서 기울어 떨어짐 */
  function enter(kind, e, o = {}) {
    const r = 1 - e, D = o.dist ?? 900, st = { dx: 0, dy: 0, s: 1, rx: 0, ry: 0, rz: 0, alpha: clamp(e * 4) };
    if (kind === 'pop') { st.s = Math.max(0, e); st.rz = r * 18; }
    else if (kind === 'drop') { st.dy = -r * D; st.rz = r * -5; }
    else if (kind === 'rise') { st.dy = r * D; st.rz = r * 4; }
    else if (kind === 'left') { st.dx = -r * D * 1.3; st.ry = r * 30; st.rz = r * -6; }
    else if (kind === 'right') { st.dx = r * D * 1.3; st.ry = -r * 30; st.rz = r * 6; }
    else if (kind === 'flip') { st.rx = clamp(r, -.2, 1) * 80; st.dy = r * 40; }
    else if (kind === 'flipY') { st.ry = clamp(r, -.2, 1) * 86; }
    else if (kind === 'far') { st.s = lerp(.04, 1, e); st.rx = r * 40; }
    else if (kind === 'unfold') { st.rx = clamp(r, -.15, 1) * 72; st.s = lerp(.1, 1, e); st.dy = r * (o.h || 200) * .6; }
    else if (kind === 'swing') { st.dy = r * D; st.ry = lerp(18, 2, e) * (o.dir ?? 1); }
    else if (kind === 'fall') { st.dy = -r * D; st.rz = r * (o.dir ?? 1) * 22; st.dx = r * (o.dir ?? 1) * 60; }
    return st;
  }
  /* ── 퇴장 자세 ── PH.exit(kind, q, o) → 같은 모양. q = 0~1 (선형 진행률을 넣는다. 안에서 가속한다)
     up 위로 사라짐 | left·right 옆으로 돌며 날아감 | shrink 줄어듦 | toss 작아졌다 떨어짐 | down 아래로 | back 뒤로 물러나 흐려짐 */
  function exit(kind, q, o = {}) {
    const D = o.dist ?? 1000, a = E.i3(clamp(q)), st = { dx: 0, dy: 0, s: 1, rx: 0, ry: 0, rz: 0, alpha: 1 };
    if (q <= 0) return st;
    if (kind === 'up') { st.dy = -a * D; st.alpha = 1 - E.i2(q); }
    else if (kind === 'down') { st.dy = a * D; st.rz = a * 8; }
    else if (kind === 'left') { st.dx = -a * D * 1.9; st.ry = a * 30; }
    else if (kind === 'right') { st.dx = a * D * 1.9; st.ry = -a * 30; }
    else if (kind === 'shrink') { st.s = 1 - E.iback(clamp(q), 1.4); st.rz = a * -12; if (st.s <= 0) st.alpha = 0; }
    else if (kind === 'toss') { const u = clamp(q * 2), v = clamp(q * 2 - 1); st.s = lerp(1, .3, E.o3(u)); st.dy = v * v * D; st.rz = v * 20; }
    else if (kind === 'back') { st.s = lerp(1, .7, E.s(q)); st.alpha = 1 - E.s(q); st.dy = -a * 30; }
    return st;
  }
  // 두 자세 [x, y, s, rx, ry, rz]를 e로 섞어 card 옵션 꼴로 돌려준다(어디서든 날아오게 할 때). e는 스프링 값을 넣으면 살짝 지나쳤다 돌아온다
  const fromPose = (p0, p1, e) => ({ x: lerp(p0[0], p1[0], e), y: lerp(p0[1], p1[1], e), s: lerp(p0[2], p1[2], e), rx: lerp(p0[3], p1[3], e), ry: lerp(p0[4], p1[4], e), rz: lerp(p0[5], p1[5], e) });
  // 두 상태 객체의 숫자 항목을 섞는다(회전목마 → 격자처럼 배치에서 배치로 옮길 때)
  function lerpState(a, b, g) { const o = { ...a }; for (const k in b) if (typeof b[k] === 'number') o[k] = lerp(a[k] ?? (k === 's' || k === 'alpha' ? 1 : 0), b[k], g);
    return o; }

  /* ── 머무는 동안의 움직임 ── 모두 {dx, dy, rz(도)}. 시드마다 박자가 어긋난다 */
  // 대기 둥실
  const float = (f, seed = 0, amp = 4) => ({ dx: Math.sin(f / 61 + seed * 2.3) * amp * .5, dy: Math.sin(f / 27 + seed * 1.7) * amp, rz: Math.sin(f / 43 + seed) * .35 });
  // 물 위에 뜬 사진
  const bob = (f, seed = 0, amp = 12) => ({ dx: Math.sin(f / 33 + seed) * amp * .3, dy: Math.sin(f / 15 + seed * 1.3) * amp, rz: Math.sin(f / 19 + seed) * .6 });
  // 살아 있는 흔들림
  const sway = (f, seed = 0, amp = 24, deg = 1.5) => ({ dx: Math.sin(f / (FPS * .5) + seed * 2) * amp, dy: Math.cos(f / (FPS * .7) + seed) * amp * .25, rz: Math.sin(f / (FPS * .5) + seed * 2 + .6) * deg });

  /* ── 등장 + 머무름 + 퇴장을 한 번에 ──
     PH.cardIn(c, img, x, y, w, h, kind, f, a0, o)   kind = PH.enter의 종류, a0 = 등장 시작 프레임(목표에 처음 닿는 것은 약 6~8프레임 뒤 → 박에 맞추려면 G.at(k, 8))
     o: card의 옵션 전부 + dur 28 · d 4.3 · w 7.4(스프링) · dist · hold 150(켄 번스가 끝까지 가는 프레임 수) · float 4(0이면 끔)
        out(퇴장 시작 프레임) · outKind 'up' · outDur 22 · sheenOff(true면 빛 띠 없음) */
  function cardIn(c, img, x, y, w, h, kind, f, a0, o = {}) {
    if (f < a0) return;
    const dur = o.dur ?? 28, e = E.spring(win(f, a0, dur), o.d ?? 4.3, o.w ?? 7.4), t = f - a0, en = enter(kind, e, { dist: o.dist ?? Math.max(w, h) * 2.2, h, dir: o.dir });
    const L = win(f, a0 + dur * .5, 20), fl = float(f, o.seed || 0, o.float ?? 4), ex = o.out != null ? exit(o.outKind || 'up', win(f, o.out, o.outDur ?? 22), { dist: o.outDist }) : exit('', 0);
    card(c, img, x + en.dx + fl.dx * L + ex.dx, y + en.dy + fl.dy * L + ex.dy, w, h, {
      ...o, s: (o.s ?? 1) * en.s * ex.s, rx: (o.rx || 0) + en.rx + ex.rx, ry: (o.ry || 0) + en.ry + ex.ry, rz: (o.rz || 0) + en.rz + fl.rz * L + ex.rz,
      alpha: (o.alpha ?? 1) * en.alpha * ex.alpha, kb: o.kb ?? clamp(t / (o.hold ?? 150)), settle: t / 90, sheen: o.sheenOff ? 0 : win(f, a0 + 8, 32),
    });
  }

  /* ── 따로 그리는 등장 ── */
  // 땅에서 솟는 사진: 땅 선(카드 아래 변) 위로만 보이게 잘라, 아래에서 올라온다. p 0~1
  function growFromGround(c, img, x, y, w, h, p, o = {}) {
    const g = E.o5(clamp(p)); if (g <= 0) return; c.save(); c.beginPath(); c.rect(x - w, y - h * 2, w * 2, h * 2.5 + (o.ground ?? 0)); c.clip();
    card(c, img, x, y + (1 - g) * (h + 60), w, h, { shadow: 0, ...o }); c.restore();
  }
  // 둥근 사진이 돌면서 톡 튀어나온다. f, a0
  function roundPop(c, img, x, y, R, f, a0, o = {}) {
    if (f < a0) return; const e = E.spring(win(f, a0, o.dur ?? 26), 4.4, 7.6);
    round(c, img, x, y + Math.sin(f / 27 + (o.seed || 0)) * 3, R, { ...o, s: Math.max(0, e), rot: (1 - e) * (o.spin ?? 1.5), kb: o.kb ?? clamp((f - a0) / 150) });
  }
  // 가로 띠가 아래부터 차례로 내려와 쌓여 한 장이 된다. o: n 8 · gap 5(띠 사이 프레임) · dur 16 · dist(떨어지는 거리, 기본 h·1.4)
  function stripAssemble(c, img, x, y, w, h, f, a0, o = {}) {
    const n = o.n ?? 8, gap = o.gap ?? 5, dur = o.dur ?? 16, dist = o.dist ?? h * 1.4, sh = h / n;
    if (f >= a0 + (n - 1) * gap + dur) { card(c, img, x, y, w, h, o); return; }          // 다 쌓인 뒤에는 한 장으로(띠 이음매가 보이지 않게)
    for (let k = 0; k < n; k++) {
      const q = E.o5(win(f, a0 + k * gap, dur)); if (q <= 0) continue; const top = y + h / 2 - (k + 1) * sh, dy = -(1 - q) * dist;
      c.save(); c.globalAlpha *= clamp(q * 3); c.translate(0, dy); c.beginPath();
        c.rect(x - w, top - (k === n - 1 ? h : 0), w * 2, sh + (k === n - 1 ? h : 0) + (k === 0 ? h : 1.5)); c.clip();
      card(c, img, x, y, w, h, { shadow: k === 0 ? .3 : 0, ...o }); c.restore();
    }
  }
  // 커튼이 양쪽으로 열리며 사진이 드러난다. p 0~1. o: col(커튼 색) · stripes 9
  function curtain(c, img, x, y, w, h, p, o = {}) {
    const q = E.io(clamp(p)), col = o.col || [176, 44, 52], n = o.stripes ?? 9, half = w / 2 + 8;
    card(c, img, x, y, w, h, o);
    c.save(); c.globalCompositeOperation = 'lighter'; softDisc(c, x, y, w * .55, [255, 236, 190], .22 * q); c.restore();
    for (const sg of [-1, 1]) {
      const cw = lerp(half, half * .14, q), x0 = sg < 0 ? x - half : x + half - cw;
      for (let k = 0; k < n; k++) { c.fillStyle = rgba(mix(col, k % 2 ? [0, 0, 0] : WHT, k % 2 ? .22 : .06));
        c.fillRect(x0 + cw * k / n, y - h / 2 - 10, cw / n + .6, h + 20 + Math.sin(k * 1.9 + q * 3) * 6); }
    }
    c.fillStyle = rgba(mix(col, [0, 0, 0], .3)); rrect(c, x - half - 14, y - h / 2 - 34, w + 44, 34, 8); c.fill();
  }
  // 선이 먼저 둘레를 그리고(모서리 점이 톡), 사진이 차오른 뒤 떠오른다. o: draw 12 · fillAt 10 · fillDur 10
  function outlineFirst(c, img, x, y, w, h, f, a0, o = {}) {
    if (f < a0) return;
      const ol = E.o3(win(f, a0, o.draw ?? 12)), fl = E.o3(win(f, a0 + (o.fillAt ?? 10), o.fillDur ?? 10)), up = E.spring(win(f, a0 + (o.fillAt ?? 10), 26), 4.3, 7.4);
    card(c, img, x, y - up * 6, w, h, { ...o, outline: ol * (1 - fl * .999), corners: E.spring(win(f, a0 + 8, 12), 5, 10) * (1 - fl), fill: fl, lift: up * (o.lift ?? .4), kb: clamp((f - a0) / 150), sheen: win(f, a0 + 18, 30) });
  }
  // 기울어진 판에서 사진이 떠오른다. pose: {rx, ry, rz}(판의 기울기), o: rise 90(뜨는 높이)
  function liftFromSurface(c, img, x, y, w, h, f, a0, pose = {}, o = {}) {
    if (f < a0) return; const up = E.spring(win(f, a0, 44), 4.2, 7.2), born = E.o3(win(f, a0, 9)), t = f - a0;
    card(c, img, x, y, w, h, {
      ...o, rx: pose.rx ?? 36, ry: (pose.ry ?? -13) + Math.sin(t / 37) * 1.2, rz: (pose.rz ?? -3) + Math.sin(t / 21) * 1.2, s: lerp(.3, 1, born), z: up * (o.rise ?? 90) + Math.sin(t / 21) * 5 * up, ground: true,
      reveal: E.o3(win(f, a0 + 4, 16)), sheen: win(f, a0 + 8, 32), zoom: lerp(1.16, 1.03, E.o2(clamp(t / 120))), thick: 5,
    });
  }

  /* ── 교체·퇴장 ── */
  // 뒤집히며 다른 사진으로 바뀐다(가운데에서 교체). p 0~1
  function flipSwap(c, imgA, imgB, x, y, w, h, p, o = {}) {
    const q = E.io(clamp(p)), first = q < .5;
      card(c, first ? imgA : imgB, x, y, w, h, { ...o, ry: (o.ry || 0) + (first ? q * 2 * 88 : (q * 2 - 2) * 88), lift: (o.lift ?? .3) + Math.sin(Math.PI * q) * .4 });
  }
  // 전후 비교: 새 사진이 왼쪽부터 덮어 오고, 경계에 손잡이 막대가 따라온다. p 0~1
  function beforeAfter(c, imgA, imgB, x, y, w, h, p, o = {}) {
    const sl = E.io(clamp(p)), bd = o.bd ?? Math.round(Math.min(w, h) * .04), iw = w - 2 * bd, ih = h - 2 * bd, ix = x - w / 2 + bd, iy = y - h / 2 + bd, sx = ix + iw * sl;
    card(c, imgA, x, y, w, h, { ...o, bd }); c.save(); c.beginPath(); c.rect(ix, iy, iw * sl, ih); c.clip(); cover(c, imgB, ix, iy, iw, ih, o.zoom ?? 1); c.restore();
    c.save(); c.fillStyle = '#fff'; c.shadowColor = 'rgba(40,24,20,.35)'; c.shadowBlur = 10; c.fillRect(sx - 3, iy, 6, ih); c.beginPath();
      c.arc(sx, y, Math.min(26, ih * .09), 0, TAU); c.fill(); c.restore();
    c.fillStyle = rgba(o.col || INKC); const a = Math.min(10, ih * .035); for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(sx + sg * a * 1.5, y);
      c.lineTo(sx + sg * a * .5, y - a); c.lineTo(sx + sg * a * .5, y + a); c.closePath(); c.fill(); }
  }
  // 박자 몽타주: 틀은 그대로, 사진만 정해진 프레임(times)마다 바뀐다. 바뀌는 순간 살짝 커졌다 돌아온다(punch 1.05)
  function montage(c, imgs, times, x, y, w, h, f, o = {}) {
    let i = -1; for (let k = 0; k < times.length; k++) if (f >= times[k]) i = k; if (i < 0) return;
    const t = f - times[i], pu = 1 + ((o.punch ?? 1.05) - 1) * (1 - E.o3(clamp(t / 6)));
      card(c, imgs[i % imgs.length], x, y, w, h, { ...o, s: (o.s ?? 1) * pu, zoom: 1.04 + t * .0012, rz: (o.rz || 0) + (rnd(i, 5) - .5) * (o.tilt ?? 2) });
  }
  // 사진 카드가 작은 공으로 줄어든다(공이 다음 장면으로 이어 주는 원테이크용). p 0~1. o: tx·ty(공이 갈 곳) · d 44(공 지름) · ballCol
  function shrinkToBall(c, img, x, y, w, h, p, o = {}) {
    const q = E.io(clamp(p)), d = o.d ?? 44, cw = lerp(w, d, q), ch = lerp(h, d, q), cx = lerp(x, o.tx ?? x, q), cy = lerp(y, o.ty ?? y, q) - Math.sin(Math.PI * q) * (o.arc ?? 40), sw = seg(q, .7, 1);
    const bd0 = o.bd ?? Math.round(Math.min(w, h) * .04);
    if (sw < 1) card(c, img, cx, cy, cw, ch, { ...o, bd: bd0 * (1 - q), r: lerp(o.r ?? Math.min(w, h) * .05, d / 2, E.i2(q)), alpha: 1 - sw, lift: .3 });
    if (sw > 0) ball(c, cx, cy, d / 2, o.ballCol || [246, 170, 72], sw);
  }
  function ball(c, x, y, r, col, a = 1) {
    c.save(); c.globalAlpha *= a; const g = c.createRadialGradient(x + r * .35, y - r * .4, r * .05, x, y, r * 1.2); g.addColorStop(0, rgba(mix(col, WHT, .75)));
      g.addColorStop(.45, rgba(col)); g.addColorStop(1, rgba(mix(col, [90, 30, 10], .55)));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); softDisc(c, x + r * .38, y - r * .42, r * .3, WHT, .9); c.restore();
  }
  // 그림 전체가 한 점으로 빨려 들어간다. draw()가 그리는 모든 것이 (px, py)를 향해 줄어든다. p 0~1
  function suckTo(c, px, py, p, draw, o = {}) {
    const q = E.i3(clamp(p)), s = lerp(1, o.s1 ?? .035, q); if (p >= 1) return; c.save(); c.globalAlpha *= 1 - seg(p, .85, 1); c.translate(px, py); c.scale(s, s);
      c.rotate(q * (o.spin ?? .5)); c.translate(-px, -py); draw(); c.restore();
  }

  /* ── 배치(자리 계산) ── 돌려주는 x·y는 카드 가운데 */
  // 사진 비율(가로/세로 목록)을 지키며 여러 줄에 꽉 차게 놓는다. (ax, ay, aw, ah) = 쓸 수 있는 칸(왼쪽 위 기준). o: rows(줄 수, 기본 자동) · gap 20
  function justifiedRows(asp, ax, ay, aw, ah, o = {}) {
    const gap = o.gap ?? 20, n = asp.length, R = Math.min(n, o.rows ?? (n <= 3 ? 1 : n <= 8 ? 2 : 3)), tot = asp.reduce((a, b) => a + b, 0), rows = [];
      let cur = [], acc = 0, k = 1;
    asp.forEach((a, i) => { cur.push(i); acc += a; if (k < R && n - 1 - i >= R - k && (acc >= tot * k / R - a / 2 || n - 1 - i === R - k)) { rows.push(cur); cur = [];
      k++; } });
    if (cur.length) rows.push(cur);
    const hs = rows.map(r => (aw - gap * (r.length - 1)) / r.reduce((s, i) => s + asp[i], 0)), sc = Math.min(1, (ah - gap * (rows.length - 1)) / hs.reduce((a, b) => a + b, 0));
    const th = hs.reduce((a, b) => a + b * sc, 0) + gap * (rows.length - 1), out = new Array(n); let yy = ay + (ah - th) / 2;
    rows.forEach((r, ri) => { const hh = hs[ri] * sc, rw = r.reduce((s, i) => s + asp[i] * hh, 0) + gap * (r.length - 1); let xx = ax + (aw - rw) / 2;
      r.forEach((i, j) => { const ww = asp[i] * hh; out[i] = { x: xx + ww / 2, y: yy + hh / 2, w: ww, h: hh, row: ri, col: j }; xx += ww + gap; }); yy += hh + gap; });
    return out;
  }
  // 고른 격자. cols 열, 줄 수는 n에서 자동. 칸 크기는 영역에 맞춘다
  function grid(n, cols, ax, ay, aw, ah, gap = 16) {
    const rows = Math.ceil(n / cols), w = (aw - gap * (cols - 1)) / cols, h = (ah - gap * (rows - 1)) / rows;
    return [...Array(n)].map((_, i) => ({ x: ax + (i % cols) * (w + gap) + w / 2, y: ay + Math.floor(i / cols) * (h + gap) + h / 2, w, h, col: i % cols, row: Math.floor(i / cols) }));
  }
  // 대표 1장(왼쪽 크게) + 곁 사진 nSide장(오른쪽에 세로로). o: split .62(대표가 차지하는 너비) · gap 24 · tilt 2(곁 사진 기울기)
  function heroPlusSides(nSide, ax, ay, aw, ah, o = {}) {
    const gap = o.gap ?? 24, hw = (aw - gap) * (o.split ?? .62), sw = aw - gap - hw, sh = (ah - gap * (nSide - 1)) / nSide, out = [{ x: ax + hw / 2, y: ay + ah / 2, w: hw, h: ah, rz: 0 }];
    for (let i = 0; i < nSide; i++) out.push({ x: ax + hw + gap + sw / 2, y: ay + sh / 2 + i * (sh + gap), w: sw, h: sh, rz: (i % 2 ? -1 : 1) * (o.tilt ?? 2) });
    return out;
  }
  // 나란히 서기(가운데가 살짝 위). n=3이면 3연속(트립틱). o: gap 30 · arc 30(가운데가 올라가는 높이) · asp 1.5
  function lineup(n, cx, cy, aw, o = {}) {
    const gap = o.gap ?? 30, w = (aw - gap * (n - 1)) / n, h = w / (o.asp ?? 1.5);
    return [...Array(n)].map((_, i) => { const d = i - (n - 1) / 2;
      return { x: cx + d * (w + gap), y: cy + Math.abs(d) / Math.max(1, (n - 1) / 2) * (o.arc ?? 30), w, h }; });
  }
  // 넘겨 보기(커버플로): u = 지금 가운데인 사진 번호(소수). 먼 것부터 정렬해 돌려준다. o: pitch(옆 카드 거리, 기본 w·.95) · ry 26 · shrink .2
  function coverflow(n, u, cx, cy, w, o = {}) {
    const out = []; for (let i = 0; i < n; i++) { const d = i - u, ad = Math.abs(d); if (ad > 2.3) continue;
      out.push({ i, d, x: cx + (o.pitch ?? w * .95) * d, y: cy + 18 * ad, s: 1 - (o.shrink ?? .2) * ad, ry: -(o.ry ?? 26) * clamp(d, -1, 1), dim: Math.min(.6, .5 * ad), alpha: 1 - seg(ad, 1.8, 2.3) });
        }
    return out.sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
  }
  // 넘기는 시각 목록(times) → 스크롤 위치 u. 각 시각의 lead프레임 전에 움직이기 시작해 tail프레임 뒤에 선다
  const scrollU = (f, times, lead = 16, tail = 6) => times.reduce((u, T) => u + E.io(seg(f, T - lead, T + tail)), 0);
  // 회전목마: 원 위의 n장. theta = 돌아간 각(라디안). 먼 것부터 정렬. o: R 760(반지름) · open 1(0이면 한 점에 모임) · ry 34 · drop 46(앞 카드가 내려오는 양: 위에서 내려다본 느낌)
  function ring(n, theta, cx, cy, o = {}) {
    const R = (o.R ?? 760) * (o.open ?? 1), out = [];
    for (let i = 0; i < n; i++) { const a = theta + i * TAU / n, z = Math.cos(a), k = (z + 1) / 2;
      out.push({ i, z, x: cx + Math.sin(a) * R, y: cy + (o.drop ?? 46) * z * (o.open ?? 1), s: lerp(.5, 1.18, k), alpha: lerp(.55, 1, k), ry: -(o.ry ?? 34) * Math.sin(a), dim: (1 - k) * .35 });
        }
    return out.sort((a, b) => a.z - b.z);
  }
  // 깊이 더미: 새 사진이 올 때마다 앞의 사진이 뒤로 물러난다. base = [{x,y}…], ent[i] = i번째의 등장 진행률(0~1). (cx, cy) = 더미 중심
  function depthPile(base, ent, cx, cy, o = {}) {
    const out = base.map((b, i) => {
      let d = 0; for (let j = i + 1; j < base.length; j++) d += E.io(clamp(ent[j] || 0));
      return { ...b, i, d, x: cx + (b.x - cx) * (1 + (o.spread ?? .17) * d), y: cy + (b.y - cy) * (1 + (o.spread ?? .17) * d) - 9 * d, s: Math.pow(o.shrink ?? .83, d), dim: Math.min(.45, .11 * d), alpha: 1 - seg(d, 4.4, 6) };
    });
    return out.sort((a, b) => b.d - a.d);
  }
  // 부채(꽃다발)꼴: p 0~1로 펼쳐진다. o: spread 24(양끝 각, 도) · R 900(부채 반지름) · s .44
  function fan(n, p, cx, cy, o = {}) {
    return [...Array(n)].map((_, i) => { const a = (n > 1 ? lerp(-1, 1, i / (n - 1)) : 0) * (o.spread ?? 24) * p * D2R, R = o.R ?? 900;
      return { i, x: cx + Math.sin(a) * R, y: cy + (1 - Math.cos(a)) * R, rz: a / D2R, s: lerp(1, o.s ?? .44, p) }; });
  }
  // 가운데로 크게 나왔다가 제자리로: F(0~1, 예: E.io(등장)·(1−E.io(다음 사진 등장)))로 slot과 target 사이를 오간다
  const feature = (slot, target, F) => lerpState({ s: 1, rx: 0, ry: 0, rz: 0, ...slot }, { s: 1, rx: 0, ry: 0, rz: 0, ...target }, F);
  // 격자의 한 칸이 솟아 큰 사진이 된다. p 0~1 → {x, y, w, h, lift, veil(나머지를 덮을 불투명도)}
  function liftFromGrid(cell, hero, p) { const e = E.spring(clamp(p), 4.3, 7.2);
    return { x: lerp(cell.x, hero.x, e), y: lerp(cell.y, hero.y, e), w: lerp(cell.w, hero.w, e), h: lerp(cell.h, hero.h, e), lift: clamp(e), veil: .55 * clamp(e) }; }
  // 나선: 중심축 둘레를 도는 사진들. t = 시간(프레임). 뒤(front=false) → 앞 순서. o: R 300 · pitch 34(위아래 간격) · speed .035 · scroll(위로 흐르는 양)
  function helix(n, t, cx, cy, o = {}) {
    const out = []; for (let i = 0; i < n; i++) {
      const a = i * 2.399 + t * (o.speed ?? .035), dz = Math.sin(a), k = (dz + 1) / 2, span = n * (o.pitch ?? 34), yy = ((i * (o.pitch ?? 34) - (o.scroll || 0)) % span + span) % span - span / 2;
      out.push({ i, front: dz > 0, z: dz, x: cx + Math.cos(a) * (o.R ?? 300), y: cy + yy, size: lerp(o.s0 ?? 60, o.s1 ?? 150, k), sx: Math.max(.12, Math.abs(Math.sin(a))), alpha: lerp(.45, 1, k) * clamp((span / 2 - Math.abs(yy)) / 60) });
    }
    return out.sort((a, b) => a.z - b.z);
  }

  /* ── 여러 장을 한 번에 그리는 배치 ── */
  // 조각들이 사방에서 날아와 바둑판이 된다. (ax, ay, aw, ah) = 판 영역. o: gap 4 · stagger 1.55(조각 사이 프레임) · dur 52 · seed · beat(0~1을 주면 체크무늬로 ±3% 숨쉼, 기본 없음)
  function mosaic(c, imgs, ax, ay, aw, ah, cols, rows, f, a0, o = {}) {
    const n = cols * rows, gap = o.gap ?? 4, tw = (aw - gap * (cols - 1)) / cols, th = (ah - gap * (rows - 1)) / rows, pm = perm(n, o.seed || 0), st = o.stagger ?? 1.55, dur = o.dur ?? 52, sd = o.seed || 0;
    for (let k = 0; k < n; k++) {
      const e = E.spring(win(f, a0 + pm[k] * st, dur), 3.6, 6.5); if (e <= 0) continue;
      const tx = ax + (k % cols) * (tw + gap) + tw / 2, ty = ay + Math.floor(k / cols) * (th + gap) + th / 2, an = rnd(k, sd + 1) * TAU, sx = ax + aw / 2 + Math.cos(an) * aw * .9, sy = ay + ah / 2 + Math.sin(an) * ah * 1.2;
      const br = o.beat ? 1 + .03 * o.beat * ((k % cols + Math.floor(k / cols)) % 2 ? 1 : -1) : 1;
      tile(c, imgs[k % imgs.length], lerp(sx, tx, e), lerp(sy, ty, e), tw, th, { s: lerp(2.6, 1, e) * br, rot: (1 - e) * (rnd(k, sd + 2) - .5) * 1.4, alpha: clamp(e * 5), r: o.r ?? 4 });
    }
  }
  // 격자 칸이 정해진 시각에 하나씩 사진으로 찬다(달력·출석판). timeOf(i) → 그 칸이 차는 프레임. o: gap 6 · r 6 · line(빈 칸 선 색)
  function gridFill(c, imgs, ax, ay, aw, ah, cols, rows, f, timeOf, o = {}) {
    const gap = o.gap ?? 6, tw = (aw - gap * (cols - 1)) / cols, th = (ah - gap * (rows - 1)) / rows, n = cols * rows;
    for (let k = 0; k < n; k++) {
      const x = ax + (k % cols) * (tw + gap) + tw / 2, y = ay + Math.floor(k / cols) * (th + gap) + th / 2, T = timeOf(k), e = T == null ? 0 : E.spring(win(f, T, 15), 5, 9);
      c.save(); c.globalAlpha *= (o.lineAlpha ?? .22) * (1 - clamp(e)); c.strokeStyle = rgba(o.line || INKC); c.lineWidth = 1.5;
        rrect(c, x - tw / 2, y - th / 2, tw, th, o.r ?? 6); c.stroke(); c.restore();
      if (e <= 0) continue; tile(c, imgs[k % imgs.length], x, y, tw, th, { s: lerp(.35, 1, e), alpha: clamp(e * 4), r: o.r ?? 6 });
      const fl = 1 - E.o2(win(f, T, 12)); if (fl > .01) { c.save(); c.globalAlpha *= fl * .8; c.fillStyle = '#fff'; rrect(c, x - tw / 2, y - th / 2, tw, th, o.r ?? 6);
        c.fill(); c.restore(); }
    }
  }
  // 벽돌 자리: 줄마다 반 칸씩 어긋난다. (ax, ay) = 벽 왼쪽 아래 구석, aw = 벽 너비. 아래 줄부터 번호가 붙는다 → [{x, y, w, h, row}]
  function brickSlots(ax, ay, aw, rows, cols, o = {}) {
    const gap = o.gap ?? 8, bw = (aw - gap * (cols - 1)) / cols, bh = bw / (o.asp ?? 1.9), out = [];
    for (let r = 0; r < rows; r++) { const m = r % 2 ? cols - 1 : cols, off = r % 2 ? (bw + gap) / 2 : 0;
      for (let j = 0; j < m; j++) out.push({ x: ax + off + j * (bw + gap) + bw / 2, y: ay - r * (bh + gap) - bh / 2, w: bw, h: bh, row: r, j }); }
    return out;
  }
  // 터지는 조각의 이동량: 중심(ox, oy)에서 가까울수록 세게 → {dx, dy, rot}. u = 터진 뒤 진행(0~1+)
  function explode(it, ox, oy, u, seed = 0, o = {}) {
    if (u <= 0) return { dx: 0, dy: 0, rot: 0 };
      const d = Math.hypot(it.x - ox, it.y - oy), wgt = Math.max(.25, Math.exp(-Math.pow(d / (o.spread ?? 420), 2))), sg = it.x >= ox ? 1 : -1;
    return { dx: sg * (260 + 520 * rnd(seed, 6)) * wgt * u, dy: -560 * wgt * u + 340 * u * u, rot: sg * (1.2 + 2 * rnd(seed, 7)) * wgt * u };
  }
  // 사진 벽돌이 위에서 떨어져 쌓인다. landOf(slot, i) → 그 벽돌이 내려앉는 프레임(스네어 박 등). o: fall 20 · dist 700 · boom {x, y, u}(벽이 터짐)
  function brickWall(c, imgs, slots, f, landOf, o = {}) {
    slots.forEach((sl, i) => {
      const L = landOf(sl, i), fall = o.fall ?? 20, q = win(f, L - fall, fall); if (q <= 0) return;
      const t = f - L, bounce = t > 0 ? 9 * Math.abs(Math.sin(Math.PI * t / 12)) * Math.exp(-t / 5) : 0, ex = o.boom ? explode(sl, o.boom.x, o.boom.y, o.boom.u, i) : { dx: 0, dy: 0, rot: 0 };
      tile(c, imgs[i % imgs.length], sl.x + (1 - E.o2(q)) * (rnd(i, 3) - .5) * 80 + ex.dx, lerp(sl.y - (o.dist ?? 700), sl.y, E.i2(q)) - bounce + ex.dy, sl.w, sl.h,
        { rot: (1 - E.o2(q)) * (rnd(i, 4) - .5) * .5 + ex.rot, bd: o.bd ?? 3, r: o.r ?? 5, alpha: o.boom ? 1 - seg(o.boom.u, .7, 1.2) : 1 });
      if (t > 0 && t < 10) { c.save(); c.globalCompositeOperation = 'lighter'; softDisc(c, sl.x, sl.y + sl.h / 2, sl.w * .7, [255, 240, 210], .25 * Math.exp(-t / 3));
        c.restore(); }
    });
  }
  // 줄에 매달린 사진: 처진 줄이 먼저 그려지고, 사진이 하나씩 매달려 흔들리다 잦아든다. o: sag 50 · gap 7(사진 사이 프레임) · len 28(끈 길이) · w·h
  function hanging(c, imgs, x0, y0, x1, y1, f, a0, o = {}) {
    const sag = o.sag ?? 50, n = imgs.length, w = o.w ?? 150, h = o.h ?? 104, len = o.len ?? 28, pd = E.o3(win(f, a0, 20)), pt = u => [lerp(x0, x1, u), lerp(y0, y1, u) + sag * 4 * u * (1 - u)];
    if (pd <= 0) return; c.save(); c.strokeStyle = rgba(o.rope || [150, 110, 80]); c.lineWidth = 3; c.lineCap = 'round'; c.beginPath();
    for (let j = 0; j <= 40; j++) { const u = j / 40 * pd, [px, py] = pt(u); j ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke(); c.restore();
    for (let i = 0; i < n; i++) {
      const T = a0 + 12 + i * (o.gap ?? 7), t = f - T; if (t < 0) continue;
        const [px, py] = pt((i + 1) / (n + 1)), e = E.spring(clamp(t / 18), 5, 9), ang = (i % 2 ? -1 : 1) * .34 * Math.exp(-t / 24) * Math.cos(t / 6.6) + Math.sin(f / 40 + i) * .012;
      c.save(); c.translate(px, py); c.rotate(ang); c.strokeStyle = rgba(o.rope || [150, 110, 80]); c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, len);
        c.stroke();
      card(c, imgs[i], 0, len + h / 2 * e, w, h, { s: e, alpha: clamp(e * 4), lift: .25, kb: clamp(t / 150), seed: i });
      c.fillStyle = rgba(o.peg || [232, 96, 62]); rrect(c, -5, len - 6, 10, 20, 3); c.fill(); c.restore();
    }
  }
  // 폴라로이드 띠: 번갈아 기운 폴라로이드가 하나씩 튀어나와 둥실거린다. (x, y) = 띠 가운데, aw = 띠 너비. o: gap 5(프레임) · tilt 3.5 · asp 1.2
  function polaroidBand(c, imgs, x, y, aw, f, a0, o = {}) {
    const n = imgs.length, w = Math.min(aw / n * .9, o.w ?? 999), ih = w / (o.asp ?? 1.2), h = ih + w * .2, step = aw / n;
    for (let i = 0; i < n; i++) {
      const T = a0 + i * (o.gap ?? 5); if (f < T) continue; const e = E.spring(win(f, T, 26), 4.4, 7.6), sg = i % 2 ? -1 : 1;
      card(c, imgs[i], x + (i - (n - 1) / 2) * step, y + sg * 12 + Math.sin(f / 23 + i * 1.7) * 5 + (1 - e) * 60, w, h, { bd: w * .055, bdB: w * .2, r: w * .02, s: Math.max(0, e), rz: sg * lerp(14, o.tilt ?? 3.5, e), alpha: clamp(e * 4), kb: clamp((f - T) / 150), seed: i });
    }
  }
  /* 모양 표본: paint(g, w, h)가 그린 모양(불투명한 부분) 안에서 n개 이상의 점을 고르게 뽑는다 → [{x, y, size}] (w×h 안 좌표)
     getImageData를 쓰므로 프레임마다 부르면 안 된다. key가 같으면 저장해 둔 결과를 돌려준다(글자·하트 모양 등) */
  const _shape = new Map();
  function sampleShape(key, paint, n, w = 960, h = 540) {
    if (_shape.has(key)) return _shape.get(key);
    const cvs = mkc(w, h), g = cvs.getContext('2d', { willReadFrequently: true }); paint(g, w, h); const data = g.getImageData(0, 0, w, h).data;
      let pts = [], step = 90;
    for (; step >= 6; step -= 2) { pts = [];
      for (let y = step / 2; y < h; y += step) for (let x = step / 2; x < w; x += step) if (data[((y | 0) * w + (x | 0)) * 4 + 3] > 128) pts.push({ x, y, size: step });
        if (pts.length >= n) break; }
    const out = pts.length <= n ? pts : [...Array(n)].map((_, i) => pts[Math.floor(i * pts.length / n)]); _shape.set(key, out); return out;
  }
  // 조각이 한 점(ox, oy)에서 터져 올랐다가 모양(pts)의 점으로 모인다. pts는 화면 좌표여야 한다(표본에 위치를 더해 넘길 것). o: seed · size0 36 · up 26 · gather 62
  function tilesToShape(c, imgs, pts, ox, oy, f, a0, o = {}) {
    const sd = o.seed || 0;
    pts.forEach((pt, i) => {
      const b = f - a0 - rnd(i, sd + 1) * 8; if (b < 0) return;
        const an = -Math.PI / 2 + (rnd(i, sd + 2) - .5) * 1.7, v = (o.v ?? 420) * (.5 + rnd(i, sd + 3)), u = E.o5(clamp(b / (o.up ?? 26)));
      const bx = ox + Math.cos(an) * v * u, by = oy + Math.sin(an) * v * u + .016 * b * b, g = E.io(win(f, a0 + (o.up ?? 26) + rnd(i, sd + 4) * 44, o.gather ?? 62)), sz = lerp(o.size0 ?? 36, pt.size * (o.fit ?? .94), g);
      tile(c, imgs[i % imgs.length], lerp(bx, pt.x, g), lerp(by, pt.y, g), sz * 1.15, sz, { rot: (1 - g) * (rnd(i, sd + 5) - .5) * (2 + b * .03), alpha: clamp(b / 4), r: 3 });
    });
  }
  // 유리 구슬 속 사진: 가장자리가 어둡고, 위쪽에 반사광, 둘레에 빛 테. o: glow 1 · tint(유리 색) · zoom 1.15 · alpha
  function glassBall(c, img, x, y, R, o = {}) {
    if (R <= 1) return; c.save(); c.globalAlpha *= o.alpha ?? 1; const tint = o.tint || [255, 226, 180];
    c.save(); c.globalCompositeOperation = 'lighter'; softDisc(c, x, y, R * 1.7, tint, .22 * (o.glow ?? 1)); c.restore();
    c.save(); c.beginPath(); c.arc(x, y, R, 0, TAU); c.clip(); cover(c, img, x - R, y - R, R * 2, R * 2, o.zoom ?? 1.15, o.px || 0, o.py || 0);
    let g = c.createRadialGradient(x, y, R * .55, x, y, R); g.addColorStop(0, 'rgba(40,20,30,0)'); g.addColorStop(1, 'rgba(40,20,30,.5)'); c.fillStyle = g;
      c.fillRect(x - R, y - R, R * 2, R * 2);
    c.globalCompositeOperation = 'lighter'; softDisc(c, x - R * .36, y + R * .5, R * .6, tint, .3); c.restore();
    g = c.createLinearGradient(x + R * .7, y - R * .7, x - R * .7, y + R * .7); g.addColorStop(0, 'rgba(255,255,255,.95)');
      g.addColorStop(.35, 'rgba(255,255,255,.08)'); g.addColorStop(1, rgba(tint, .6));
    c.strokeStyle = g; c.lineWidth = Math.max(1.5, R * .035); c.beginPath(); c.arc(x, y, R - c.lineWidth / 2, 0, TAU); c.stroke();
    c.save(); c.translate(x + R * .36, y - R * .46); c.rotate(.62); c.scale(1, .5); softDisc(c, 0, 0, R * .34, WHT, .85); c.restore();
      softDisc(c, x + R * .62, y - R * .14, R * .07, WHT, .9);
    c.restore();
  }

  window.PH = {
    card, round, tile, kb, enter, exit, fromPose, lerpState, float, bob, sway, cardIn,
    growFromGround, roundPop, stripAssemble, curtain, outlineFirst, liftFromSurface,
    flipSwap, beforeAfter, montage, shrinkToBall, ball, suckTo,
    justifiedRows, grid, heroPlusSides, lineup, coverflow, scrollU, ring, depthPile, fan, feature, liftFromGrid, helix,
    mosaic, gridFill, brickSlots, brickWall, explode, hanging, polaroidBand, sampleShape, tilesToShape, glassBall,
  };
})();
