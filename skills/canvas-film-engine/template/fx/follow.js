// 피사체 따라가기 원테이크(전역 FW): 카메라가 주인공(공·아이콘·캐릭터)을 조금 늦게 따라가고, 장면은 박 위에서 넘어간다.
//   음악 시각화 쇼츠의 연출 문법을 프레임 단위로 분석해 만든 도구(references/follow-cam.md에 규칙과 수치).
//   engine.js 다음에 넣는다. 시간 단위 t는 무엇이든 되지만 보통 박(G.K(f))을 쓴다 → 음악이 바뀌면 bpm·offset만 고친다.
//
// 장면 = { b0, ball(t) → {x, y, r, col, dark, sq}, cam(t) → {x, y, z, rot, oy}, bg(c, f, t, m), squash?(t), fx?(c, f, t, m) }
//   ball: 세계 좌표의 주인공. r = 반지름(세계 단위, 화면 크기 = r × cam.z), col = [r,g,b], dark = 검은 실루엣(밝은 바탕 위),
//         sq = 착지 찌그러짐(0~1), glow: 0 = 빛무리 끄기, draw(c, r, col, st) = 모양 바꾸기(원점이 주인공, 진행 방향이 +x, st = 늘어남 배율)
//   cam : 세계 → 화면. x,y = 화면 기준점(AX, AY+oy)에 올 세계 점, z = 배율, rot = 기울기(라디안)
//   bg  : 바탕을 그린다(주인공 아래). 세계 좌표로 그리려면 c.save(); FW.camT(c, m); … c.restore(). FW.burst·FW.whiteout은 보통 여기 끝에
//   fx  : 주인공 위에 그린다(화면 좌표, 변환 초기화된 상태). 주인공까지 덮어야 하는 하양·글자는 여기
//   silhouette(c, m, t): 번쩍 프레임에 이 장면 대신 그릴 검은 모양(없으면 주인공 자리 타원 하나). m = 이 장면 카메라
// FW.run(scenes, { K, N, flashes, names, o, total, after })  → SHOTS에 구간을 넣고 그리기를 맡는다(장면은 정수 프레임에서 바뀐다)
//   names = 미리보기 타임라인 구간 이름, o = 후처리(engine SHOTS의 o: samples·bloom·vig·grain), total = 끝 프레임(기본 TOTAL×FPS),
//   after(c, f) = 모든 장면 위에 마지막으로(자막·로고·페이드). 반환 { draw, CUT(박→프레임), at(프레임→장면) }
//
// 장면 넘기기 네 가지(레퍼런스에서 측정한 것):
//   ① 번쩍  flashes: [[박, [색, 색, …]], …] → 그 박 직전 프레임들을 단색으로 칠하고 다음 장면 주인공을 검은 실루엣으로
//           색 하나 = 렌더 1프레임(30fps 33ms). 레퍼런스 24fps 2프레임(83ms)이면 30fps에서는 2~3색
//   ② 접힘  장면.squash(t) < 1 → 화면 전체가 AY를 축으로 세로로 접혀 한 줄이 된다. 다음 장면 첫머리에 FW.burst로 그 점에서 터진다
//   ③ 하양  ball.r을 FW.swell로 화면보다 크게 → 하얗게 덮임(이때 col은 하양, dark는 false로 바꿔야 한다. 아니면 색·검정으로 덮인다). 다음 장면은 FW.whiteout(1→0)으로 시작하고 주인공이 그 자리의 중심
//   ④ 이어 달리기  주인공이 한 방향으로 빠져나가면(카메라는 FW.follow에서 시간을 멈춰 따라가지 않는다) 다음 장면에서 같은 방향으로 들어온다
const FW = (() => {
  const S = { ax: W / 2, ay: H * .45, ink: [22, 10, 20] };
  const set = o => Object.assign(S, o);
  // 세계 → 화면 변환을 캔버스에 건다 / 점 하나를 바꾼다
  function camT(c, m) { c.translate(S.ax, S.ay + (m.oy || 0)); c.rotate(m.rot || 0); c.scale(m.z || 1, m.z || 1); c.translate(-m.x, -m.y); }
  function proj(m, x, y) { const z = m.z || 1, dx = (x - m.x) * z, dy = (y - m.y) * z, cs = Math.cos(m.rot || 0), sn = Math.sin(m.rot || 0); return [S.ax + dx * cs - dy * sn, S.ay + (m.oy || 0) + dx * sn + dy * cs]; }
  // 조금 늦게 따라가는 카메라: 지난 lag 동안의 주인공 위치 평균. 장면 시작(t0) 전은 시작점. o: {z, rot, oy, dx, dy}
  //   빠져나가는 순간을 보여 주려면 t 대신 Math.min(t, 멈출 시각)을 넘긴다(카메라가 멈추고 주인공만 화면 밖으로)
  function follow(scene, t, lag = .15, o = {}) {
    let x = 0, y = 0; const n = 8, t0 = scene.b0 ?? -1e9;
    for (let i = 0; i < n; i++) { const q = scene.ball(Math.max(t0, t - lag * i / (n - 1))); x += q.x; y += q.y; }
    return { x: x / n + (o.dx || 0), y: y / n + (o.dy || 0), z: o.z ?? 1, rot: o.rot || 0, oy: o.oy || 0 };
  }
  const land = (t, at, decay = .1, amt = .6) => t >= at ? amt * Math.exp(-(t - at) / decay) : 0;     // 착지 찌그러짐
  const swell = (t, at, dur, max = 1800) => t > at ? E.i4(clamp((t - at) / dur)) * max : 0;          // 하양으로 부풀기(반지름에 더한다)
  const exit = (t, at, dur, dist) => t > at ? E.i3(clamp((t - at) / dur)) * dist : 0;               // 가속하며 빠져나가기(위치에 더한다)

  // 주인공 그리기: 화면 속도로 진행 방향 늘어남, sq면 가로로 찌그러짐. 반환 [x, y, 화면 반지름]
  function subject(c, sc, t, tPrev) {
    const q = sc.ball(t), q2 = sc.ball(Math.max(sc.b0 ?? -1e9, tPrev)), m = sc.cam(t), m2 = sc.cam(Math.max(sc.b0 ?? -1e9, tPrev));
    const [x, y] = proj(m, q.x, q.y), [x0, y0] = proj(m2, q2.x, q2.y), r = q.r * (m.z || 1), sp = Math.hypot(x - x0, y - y0);
    let st = 1 + Math.min(3, sp / Math.max(6, r * .45)) * .5, ang = Math.atan2(y - y0, x - x0);
    if ((q.sq || 0) > .02 && q.sq * 1.3 > st - 1) { st = 1 + q.sq * 1.3; ang = 0; }
    const L = r * st, T = r / Math.sqrt(st), col = q.dark ? S.ink : (q.col || [255, 250, 246]);
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (!q.dark && q.glow !== 0) softDisc(c, x, y, r * 3, col, .3);
    c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = rgba(col);
    if (q.draw) { c.scale(Math.sqrt(st), 1 / Math.sqrt(st)); q.draw(c, r, col, st); } else { rrect(c, -L, -T, 2 * L, 2 * T, T); c.fill(); }
    c.restore();
    return [x, y, r];
  }
  // 터짐: 접힌 한 줄의 점(x, y)에서 빛이 퍼지며 다음 장면이 열린다. p 0→1(보통 장면 첫 1/3박)
  function burst(c, x, y, p, o = {}) {
    if (p >= 1) return; c.setTransform(1, 0, 0, 1, 0, 0);
    const R = 80 + E.o3(p) * (o.r || 1800), g = c.createRadialGradient(x, y, 0, x, y, R), col = o.col || [255, 220, 240];
    g.addColorStop(0, `rgba(255,250,246,${1 - p * .6})`); g.addColorStop(.6, rgba(col, (1 - p) * .8)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = `rgba(255,255,255,${1 - p})`; c.lineWidth = 3;
    for (let i = 0; i < (o.n || 26); i++) { const a = rnd(i, 21) * TAU, d0 = 60 + E.o3(p) * 600, d1 = d0 + 120 + rnd(i, 22) * 300, fl = o.flat ?? .35; c.beginPath(); c.moveTo(x + Math.cos(a) * d0, y + Math.sin(a) * d0 * fl); c.lineTo(x + Math.cos(a) * d1, y + Math.sin(a) * d1 * fl); c.stroke(); }
  }
  function whiteout(c, a, col = [255, 250, 246]) { if (a <= 0) return; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = rgba(col, a); c.fillRect(0, 0, W, H); }

  // 장면 묶음을 영상으로. K = 프레임→박, N = 박→프레임. flashes = [[박, [색…]]]. o = 후처리(samples, bloom …)
  function run(scenes, { K, N, flashes = [], names = [], o = {}, total = TOTAL * FPS, after } = {}) {
    const CUT = t => Math.round(N(t)), FL = {};
    flashes.forEach(([k, cs]) => cs.forEach((col, i) => FL[CUT(k) - cs.length + i] = { col, k }));
    const at = fi => { let s = scenes[0]; for (const x of scenes) if (CUT(x.b0) <= fi) s = x; return s; };
    function draw(c, f) {
      const fi = Math.floor(f), sc = at(fi), fl = FL[fi], t = K(f);
      if (fl) {                                    // ① 번쩍: 단색 + 다음 장면 첫 자리의 검은 실루엣(조금 크게, 살짝 기운 타원)
        const nx = at(CUT(fl.k)), q = nx.ball(fl.k + .02), m = nx.cam(fl.k + .02), [x, y] = proj(m, q.x, q.y), r = q.r * (m.z || 1) * 1.5;
        c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = rgba(fl.col); c.fillRect(0, 0, W, H); c.fillStyle = rgba(S.ink); c.strokeStyle = rgba(S.ink);
        if (nx.silhouette) { c.save(); nx.silhouette(c, m, fl.k); c.restore(); } else { c.beginPath(); c.ellipse(x, y, r * 1.2, r, .3, 0, TAU); c.fill(); }
      } else {
        const m = sc.cam(t), sq = sc.squash ? sc.squash(t) : 1;
        const paint = g => { sc.bg(g, f, t, m); subject(g, sc, t, K(f - .6)); if (sc.fx) { g.setTransform(1, 0, 0, 1, 0, 0); sc.fx(g, f, t, m); } };
        if (sq < 1) {                              // ② 접힘: 그린 화면을 세로로 눌러 한 줄로
          const L = layer('fw-fold'); paint(L.g);
          c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#07060a'; c.fillRect(0, 0, W, H);
          c.translate(0, S.ay); c.scale(1, Math.max(.002, sq)); c.translate(0, -S.ay); c.drawImage(L, 0, 0);
          c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = `rgba(255,250,246,${1 - sq})`; c.fillRect(0, S.ay - 3, W, 6);
        } else paint(c);
      }
      if (after) { c.setTransform(1, 0, 0, 1, 0, 0); after(c, f); }
    }
    scenes.forEach((s, i) => SHOTS.push({ a: CUT(s.b0), b: i < scenes.length - 1 ? CUT(scenes[i + 1].b0) : total, name: names[i] || `${String(i + 1).padStart(2, '0')}`, draw, o: { samples: 4, bloom: .5, vig: .3, vigCol: [0, 0, 0], grain: .04, ...o } }));
    return { draw, CUT, at };
  }
  return { set, S, camT, proj, follow, land, swell, exit, subject, burst, whiteout, run };
})();
