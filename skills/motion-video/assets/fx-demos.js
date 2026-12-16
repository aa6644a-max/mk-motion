/* fx-demos.js — fx-gsap.js 효과마다 1080×1920 무대 하나짜리 시연.
   fx-gallery.html(골라 보기) 과 fx-reel.html(전체 이어 붙인 영상, render.mjs 로 렌더) 이 같이 쓴다. */
(function () {
  'use strict';
  const h = (tag, css, text, cls) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const CENTER = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:40px;';
  const BIG = 'font-size:150px;font-weight:900;letter-spacing:-0.03em;line-height:1.1;margin:0;';
  const PAL = { bg: '#14131a', ink: '#f6f3ea', acc: '#ffcf3a', red: '#ff4d5e', mint: '#5ef0d0', blue: '#4d7cff' };

  // 사진 대신 쓰는 가짜 장면(그라디언트+도형) — 저작권 없는 시연용
  function fakePhoto(seed, label) {
    const d = h('div', `position:absolute;inset:0;background:linear-gradient(${120 + seed * 40}deg, hsl(${seed * 67 % 360} 70% 55%), hsl(${(seed * 67 + 60) % 360} 70% 25%));overflow:hidden;`);
    for (let i = 0; i < 6; i++) { const r = 120 + FX.hash(i, seed) * 360; d.appendChild(h('i', `position:absolute;left:${FX.hash(i, seed + 1) * 100}%;top:${FX.hash(i, seed + 2) * 100}%;width:${r}px;height:${r}px;border-radius:50%;background:rgba(255,255,255,${0.08 + FX.hash(i, seed + 3) * 0.15});transform:translate(-50%,-50%)`)); }
    if (label) { const t = h('div', CENTER); t.appendChild(h('div', BIG + 'font-size:220px;color:rgba(255,255,255,.92);', label)); d.appendChild(t); }
    return d;
  }

  // 텍스트 효과 시연: 가운데 큰 글자 하나
  const txt = (fn, text, opt, extra) => (stage, tl, at) => {
    const c = h('div', CENTER); const el = h('h1', BIG, text); c.appendChild(el); stage.appendChild(c);
    if (extra) extra(stage, c, el);
    return FX[fn](tl, el, at, typeof opt === 'function' ? opt(stage, c, el) : opt);
  };
  // 전환 시연: A 장면 → B 장면
  const trans = (fn, opt) => (stage, tl, at) => {
    const a = fakePhoto(2, 'A'), b = fakePhoto(5, 'B'); b.style.visibility = 'hidden'; stage.appendChild(a); stage.appendChild(b);
    return FX[fn](tl, a, b, at + 0.5, opt);
  };

  const D = [
    // ── 텍스트 등장 ──
    ['text', 'fadeUp', '살짝 올라오며 나타남 — 기본값, 긴 문장', txt('fadeUp', '천천히 등장')],
    ['text', 'maskRise', '줄 상자 아래에서 솟아오름 — 제목·자막 정석', txt('maskRise', '가려졌다 솟는다')],
    ['text', 'typewriter', '한 글자씩 타자 — 대사·인용', txt('typewriter', '한 글자씩 또박')],
    ['text', 'popBounce', '글자마다 튀어나옴 — 귀여운 톤', txt('popBounce', '뿅뿅 등장')],
    ['text', 'jellyPop', '젤리처럼 눌렸다 튐 — 짧은 감탄사', txt('jellyPop', '짜잔!')],
    ['text', 'springDrop', '위에서 떨어져 출렁 — 리듬감', txt('springDrop', '툭 떨어짐')],
    ['text', 'stamp', '도장 쾅 — 결론·강조 한 단어', txt('stamp', '확정', null, (s, c, el) => { el.style.cssText += `border:14px solid ${PAL.red};color:${PAL.red};padding:10px 50px;border-radius:24px;`; })],
    ['text', 'punch', '글자마다 박히는 펀치 — 박자 강조', txt('punch', '쾅쾅쾅쾅', { each: 0.18 })],
    ['text', 'shock', '충격파 링과 함께 — 오프닝 한 방', txt('shock', '임팩트', (s, c) => { const r = h('i', `position:absolute;left:50%;top:50%;width:600px;height:600px;margin:-300px;border-radius:50%;border:10px solid ${PAL.acc};opacity:0`); c.appendChild(r); return { ring: r }; })],
    ['text', 'spacing', '자간이 모이며 또렷해짐 — 시네마틱 타이틀', txt('spacing', 'CINEMA')],
    ['text', 'flip3d', '글자가 3D 로 넘어옴 — 정보 전환', txt('flip3d', '넘겨서 등장')],
    ['text', 'splitHalves', '위·아래 반쪽이 엇갈려 합쳐짐 — 스타일리시', txt('splitHalves', 'SPLIT')],
    ['text', 'slice', '사선으로 베어 나타남 — 스포츠·액션', txt('slice', '베어낸다')],
    ['text', 'scan', '스캔선이 훑으며 인쇄 — 테크·SF', txt('scan', 'SCANNING', null, (s, c, el) => { el.style.color = PAL.mint; })],
    ['text', 'decode', '무작위 글자가 풀리며 해독 — 비밀·공개', txt('decode', 'DECODE 해독')],
    ['text', 'glitch', 'RGB 분리 + 찢김 — 오류·전환 순간 (짧게)', txt('glitch', 'GLITCH', { dur: 1.2 })],
    ['text', 'assemble', '흩어진 글자가 모여 완성 — 오프닝', txt('assemble', '모여라')],
    ['text', 'explode', '완성된 글자가 폭발 — 장면 끝내기', (s, tl, at) => { const e = txt('fadeUp', '터진다', { dur: 0.3 })(s, tl, at); return FX.explode(tl, s.querySelector('h1'), e + 0.6); }],
    ['text', 'rubber', '고무줄처럼 늘었다 복원 — 유머', txt('rubber', '말랑')],
    ['text', 'neon', '네온 깜빡이며 켜짐 — 밤·클럽·레트로', txt('neon', 'OPEN 24H', null, (s, c, el) => { el.style.color = '#e9fffa'; })],
    ['text', 'flash', '하얗게 번쩍이며 등장 — 전환 직후', txt('flash', '번쩍')],
    ['text', 'highlight', '형광펜 밑줄 — 핵심어 강조', txt('highlight', '여기가 핵심', null, (s, c, el) => { el.style.fontSize = '120px'; })],
    ['text', 'ribbon', '색 띠가 지나가며 글자 공개 — 에디토리얼', txt('ribbon', '띠가 지나가면')],
    ['text', 'count', '숫자 카운트업 — 성과·통계', txt('count', '0', { from: 0, to: 12840, dur: 1.6, suffix: '명' }, (s, c, el) => { el.style.fontVariantNumeric = 'tabular-nums'; el.style.color = PAL.acc; })],
    ['text', 'swap', '문구가 위로 빠지고 새 문구 — 리스트·변화', (s, tl, at) => { const c = h('div', CENTER), el = h('h1', BIG + 'display:inline-block;', '어제는'); c.appendChild(el); s.appendChild(c); return FX.swap(tl, el, at + 0.6, { to: '오늘은', dur: 0.6 }); }],
    ['text', 'stack', '박마다 한 줄씩 쌓기 — 가사·나열', (s, tl, at) => { const c = h('div', CENTER); const lines = ['하나', '둘', '셋!'].map((w, i) => { const e = h('h1', BIG + (i === 2 ? `color:${PAL.acc}` : ''), w); c.appendChild(e); return e; }); s.appendChild(c); return FX.stack(tl, lines, at, { beat: 0.45 }); }],
    // ── 장면 전환 ──
    ['transition', 'crossfade', '겹쳐 사라짐 — 감성·시간 경과', trans('crossfade', { dur: 0.8 })],
    ['transition', 'push', 'B 가 A 를 밀어냄 — 순서·다음', trans('push')],
    ['transition', 'slideOver', 'B 가 위로 덮음, A 는 뒤로 — 카드 넘김', trans('slideOver')],
    ['transition', 'wipe', '한쪽에서 닦아냄 — 깔끔한 정보 전환', trans('wipe', { from: 'left' })],
    ['transition', 'iris', '원이 열리며 — 시선 집중·레트로', trans('iris', { x: 540, y: 960 })],
    ['transition', 'zoomThrough', '앞으로 뚫고 들어감 — 몰입·속도', trans('zoomThrough')],
    ['transition', 'flipCard', '카드 뒤집기 — 비교·반전', trans('flipCard')],
    ['transition', 'whipPan', '휙 패닝 + 흐림 — 빠른 장면 넘김', trans('whipPan')],
    ['transition', 'glitchCut', '지직거리며 컷 — 테크·충격', trans('glitchCut', { dur: 0.45 })],
    ['transition', 'letterbox', '검은 띠가 열림 — 영화 시작', (s, tl, at) => { s.appendChild(fakePhoto(7, 'OPEN')); const bars = [0, 1].map((i) => { const b = h('i', `position:absolute;left:0;right:0;height:50%;${i ? 'bottom' : 'top'}:0;background:#000`); s.appendChild(b); return b; }); return FX.letterbox(tl, bars, at + 0.4, { dur: 1.2 }); }],
    // ── 카메라 ──
    ['camera', 'kenBurns', '천천히 확대·이동 — 사진이 멈춰 보이지 않게', (s, tl, at) => { const p = fakePhoto(3, '사진'); s.appendChild(p); return FX.kenBurns(tl, p, at, { dur: 2.4, to: 1.2, x: -60, y: -40 }); }],
    ['camera', 'punchIn', '박에 툭 확대 — 강조 순간', (s, tl, at) => { const p = fakePhoto(4, '쿵'); s.appendChild(p); FX.punchIn(tl, p, at + 0.4); return FX.punchIn(tl, p, at + 1.2, { amount: 1.2 }); }],
    ['camera', 'shake', '화면 흔들림(감쇠) — 충격·폭발', (s, tl, at) => { const p = fakePhoto(6, '흔들'); s.appendChild(p); return FX.shake(tl, p, at + 0.3, { dur: 0.9, amp: 30 }); }],
    ['camera', 'parallax', '층마다 다른 속도 — 깊이감', (s, tl, at) => { s.style.background = '#0d1b2a';
      [[0.3, 'rgba(255,255,255,.15)', 900], [0.7, '#4d7cff', 1300], [1.4, '#ffcf3a', 1700]].forEach(([d, col, y], i) => { const l = h('div', `position:absolute;left:0;top:${y - 500}px;width:300%;height:400px;`); l.dataset.depth = d;
        for (let k = 0; k < 9; k++) l.appendChild(h('i', `position:absolute;left:${k * 400 + FX.hash(k, i) * 150}px;bottom:0;width:${180 + i * 60}px;height:${200 + FX.hash(k, i + 4) * 200}px;background:${col};border-radius:20px 20px 0 0`)); s.appendChild(l); });
      return FX.parallax(tl, s.querySelectorAll('[data-depth]'), at, { dur: 2.4, dist: 500 }); }],
    ['camera', 'dollyIn', '층마다 다르게 확대 — 2.5D 밀고 들어가기', (s, tl, at) => { const bg = fakePhoto(1); bg.dataset.depth = 0.3; s.appendChild(bg); const c = h('div', CENTER); c.dataset.depth = 1.2; c.appendChild(h('h1', BIG + 'text-shadow:0 20px 60px rgba(0,0,0,.5)', '앞으로')); s.appendChild(c);
      return FX.dollyIn(tl, [bg, c], at, { dur: 2.4, amount: 0.3 }); }],
    ['camera', 'tilt3d', '카드가 3D 로 기울며 흔들 — 제품·UI', (s, tl, at) => { const c = h('div', CENTER); const card = h('div', `width:700px;height:1000px;border-radius:48px;overflow:hidden;position:relative;box-shadow:0 60px 120px rgba(0,0,0,.6)`); card.appendChild(fakePhoto(8, 'UI')); c.appendChild(card); s.appendChild(c);
      return FX.tilt3d(tl, card, at, { dur: 2.4, deg: 18 }); }],
    // ── 그래픽·장식 ──
    ['graphic', 'drawStroke', '선이 그려짐 — 서명·지도 경로·손글씨', (s, tl, at) => { const ns = 'http://www.w3.org/2000/svg'; const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', '0 0 1080 1920'); svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
      ['M150 1100 C 300 700, 500 1300, 640 900 S 900 700, 950 1000', 'M200 1250 L 880 1250'].forEach((d, i) => { const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', i ? PAL.acc : PAL.mint); p.setAttribute('stroke-width', i ? 14 : 26); p.setAttribute('stroke-linecap', 'round'); svg.appendChild(p); });
      s.appendChild(svg); return FX.drawStroke(tl, svg.querySelectorAll('path'), at, { dur: 1.4, each: 0.5 }); }],
    ['graphic', 'bar', '막대가 자람 — 통계·비교', (s, tl, at) => { let end = at; [0.45, 0.8, 0.62].forEach((v, i) => { const b = h('div', `position:absolute;left:140px;top:${700 + i * 220}px;width:800px;height:140px;border-radius:20px;background:${[PAL.mint, PAL.acc, PAL.red][i]}`); s.appendChild(b); end = FX.bar(tl, b, at + i * 0.2, { to: v }); }); return end; }],
    ['graphic', 'lowerThird', '이름표 자막 — 인터뷰·발표자', (s, tl, at) => { s.appendChild(fakePhoto(9)); const box = h('div', `position:absolute;left:80px;bottom:360px;padding:36px 56px;background:${PAL.ink};color:#111;border-left:24px solid ${PAL.red}`);
      box.appendChild(h('div', 'font-size:84px;font-weight:900', '홍길동')); box.appendChild(h('div', 'font-size:44px;font-weight:600;opacity:.7', '모션그래픽 디자이너')); s.appendChild(box); return FX.lowerThird(tl, box, at + 0.3); }],
    ['graphic', 'sticker', '스티커 붙이기 — 귀여운 강조', (s, tl, at) => { const c = h('div', CENTER); const st = h('div', `font-size:110px;font-weight:900;background:${PAL.acc};color:#111;padding:40px 70px;border-radius:999px;border:10px solid #111;box-shadow:12px 12px 0 #111`, 'NEW!'); c.appendChild(st); s.appendChild(c); return FX.sticker(tl, st, at + 0.3); }],
    ['graphic', 'particles', '색종이 — 축하·발표 (confetti)', (s, tl, at) => { const c = h('div', CENTER); c.appendChild(h('h1', BIG, '축하해요')); s.appendChild(c); const box = h('div', 'position:absolute;inset:0;overflow:hidden'); s.appendChild(box); return FX.particles(tl, box, at, { n: 70, kind: 'confetti', dur: 2.2 }); }],
    ['graphic', 'particles·float', '떠오르는 빛 입자 — 감성·밤', (s, tl, at) => { s.style.background = '#0b1020'; const box = h('div', 'position:absolute;inset:0;overflow:hidden'); s.appendChild(box); return FX.particles(tl, box, at, { n: 50, kind: 'float', dur: 2.4, size: 22, colors: ['#ffe8a3', '#ffffff', '#a3d8ff'] }); }],
    ['graphic', 'particles·burst', '가운데서 터짐 — 등장·성공', (s, tl, at) => { const box = h('div', 'position:absolute;inset:0;overflow:hidden'); s.appendChild(box); return FX.particles(tl, box, at + 0.3, { n: 80, kind: 'burst', dur: 1.8, size: 30 }); }],
    ['graphic', 'speedLines', '만화 집중선 — 놀람·등장', (s, tl, at) => { const c = h('div', CENTER); c.appendChild(h('h1', BIG + 'font-size:200px', '헉!')); s.appendChild(c); FX.speedLines(tl, s, at + 0.2); return FX.speedLines(tl, s, at + 1.0, { dur: 0.8 }); }],
    ['graphic', 'impact', '반전 번쩍 + 흔들 — 한 영상에 1~2번만', (s, tl, at) => { const p = fakePhoto(11, 'HIT'); s.appendChild(p); return FX.impact(tl, p, at + 0.6) + 0.6; }],
    ['graphic', 'panels', '만화 컷이 차례로 열림 — 모션코믹·사진 4장', (s, tl, at) => { s.style.background = '#f4efe6'; const grid = h('div', 'position:absolute;inset:60px 60px 300px;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1.2fr 1fr 1fr;gap:28px');
      const ps = [0, 1, 2, 3].map((i) => { const p = h('div', `position:relative;overflow:hidden;border:10px solid #111;${i === 0 || i === 3 ? 'grid-column:span 2' : ''}`); p.appendChild(fakePhoto(20 + i, String(i + 1))); grid.appendChild(p); return p; });
      s.appendChild(grid); return FX.panels(tl, ps, at + 0.2, { each: 0.32 }); }],
  ];

  const CAT = { text: '텍스트', transition: '전환', camera: '카메라', graphic: '그래픽' };
  function makeStage(label) {
    const s = document.createElement('div'); s.className = 'fx-stage';
    s.style.cssText = `position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:${PAL.bg};color:${PAL.ink};font-family:Pretendard,'Pretendard Variable','Noto Sans KR',sans-serif;`;
    return s;
  }
  function tag(stage, cat, name, desc) {
    const t = document.createElement('div'); t.style.cssText = 'position:absolute;left:40px;right:40px;bottom:60px;padding:24px 28px;border-radius:24px;background:rgba(10,10,14,.72);font-size:40px;font-weight:700;color:#fff;z-index:50;';
    t.innerHTML = `<span style="background:${PAL.acc};color:#111;padding:6px 18px;border-radius:12px;margin-right:16px">${CAT[cat]}</span>FX.${name.split('·')[0]}<div style="font-size:34px;font-weight:500;opacity:.8;margin-top:12px">${desc}</div>`;
    stage.appendChild(t);
  }

  /** 갤러리: 카드마다 무한 반복 재생, 보이는 카드만 재생 */
  window.buildGallery = function (root, filter) {
    root.innerHTML = '';
    D.filter((d) => !filter || filter === 'all' || d[0] === filter).forEach(([cat, name, desc, fn]) => {
      const card = document.createElement('figure'); card.className = 'card';
      const view = document.createElement('div'); view.className = 'view'; const stage = makeStage(); view.appendChild(stage);
      const tl = gsap.timeline({ paused: true, repeat: -1, repeatDelay: 1.0 });
      const end = fn(stage, tl, 0.3); tl.set({}, {}, Math.max(end + 0.3, 2.2));
      card.appendChild(view);
      const cap = document.createElement('figcaption'); cap.innerHTML = `<b>FX.${name.split('·')[0]}</b><span>${CAT[cat]}</span><p>${desc}</p>`; card.appendChild(cap);
      card.onclick = () => tl.restart();
      root.appendChild(card);
      new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? tl.play() : tl.pause()))).observe(card);
    });
  };

  /** 릴: 모든 효과를 이어 붙인 한 편(render.mjs 계약: READY·TOTAL·seek) */
  window.buildReel = function (root, filter) {
    const master = gsap.timeline({ paused: true }); let t = 0;
    D.filter((d) => !filter || d[0] === filter).forEach(([cat, name, desc, fn]) => {
      const stage = makeStage(); stage.style.opacity = 0; root.appendChild(stage);   // display:none 금지 — GSAP 가 숨은 요소를 재려고 옮기다 글자 순서가 바뀜
      const tl = gsap.timeline(); const end = fn(stage, tl, 0.15); tag(stage, cat, name, desc);
      const len = Math.max(end + 0.6, 2.2);
      master.add(tl, t).set(stage, { opacity: 1 }, t).set(stage, { opacity: 0 }, t + len); t += len;
    });
    master.set({}, {}, t);
    window.TOTAL = t;
    window.seek = (s) => { master.time(Math.min(Math.max(s, 1e-4), t - 1e-4)); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); };
    return master;
  };
  window.FX_DEMOS = D;
})();
