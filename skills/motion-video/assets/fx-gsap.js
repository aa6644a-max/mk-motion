/* ============================================================================
   fx-gsap.js — 모션 효과 사전의 GSAP 구현 (HyperFrames · 브라우저 · 발표 HTML 공용)
   쓰는 법:  <script src="gsap.min.js"></script><script src="fx-gsap.js"></script>
     const tl = gsap.timeline({ paused: true });
     FX.maskRise(tl, '#title', 0.5);                 // (타임라인, 대상, 시작초, 옵션) → 끝나는 초를 돌려줌
     FX.iris(tl, '#sceneA', '#sceneB', 2.0, { x: 540, y: 1200 });
   원칙: 모든 효과는 타임라인 위의 트윈이라 seek(t) 하면 언제나 같은 그림(HyperFrames 렌더 OK).
         Math.random()·setTimeout 없음. 흔들림·디코드 같은 무작위는 FX.hash(i) 시드 고정.
   주의: 효과를 거는 순간 대상이 display:none 이거나 아직 문서에 안 붙어 있으면 안 된다
         (GSAP 가 재려고 요소를 옮기다 글자 순서가 바뀜). 장면은 먼저 붙이고, 숨길 땐 opacity:0·visibility:hidden 으로.
   효과 목록: FX.list  /  설명: references/effects/README.md
   ========================================================================== */
(function (root) {
  'use strict';
  const gsap = root.gsap;
  const $ = (t) => (typeof t === 'string' ? Array.from(document.querySelectorAll(t)) : t && !t.nodeType && typeof t.length === 'number' ? Array.from(t) : [t]);
  const one = (t) => $(t)[0];
  const hash = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7 + 0.5) * 43758.5453; return x - Math.floor(x); };
  const GLYPHS = '#%&*+=?@ABCDEFGHJKLMNPRSTUVWXYZ0123456789가나다라마바사아자차카타파하';

  /** 글자/낱말을 span 으로 나눈다(한 번만). 원문은 data-fx-src 에 보관 → FX.reset 으로 복원 */
  function split(target, by = 'chars') {
    const el = one(target);
    if (el.dataset.fxSplit === by) return Array.from(el.querySelectorAll(':scope > .fx-u'));
    const text = el.dataset.fxSrc ?? el.textContent;
    el.dataset.fxSrc = text; el.dataset.fxSplit = by; el.textContent = '';
    const parts = by === 'words' ? text.split(/(\s+)/) : Array.from(text);
    const out = [];
    parts.forEach((p) => {
      // 공백도 (inline) span 으로: 맨 글자 노드로 두면 GSAP 가 요소를 다시 넣을 때(nextElementSibling 기준) 공백을 건너뛰어 순서가 바뀐다
      if (/^\s+$/.test(p)) { const sp = document.createElement('span'); sp.className = 'fx-sp'; sp.textContent = p; el.appendChild(sp); return; }
      const s = document.createElement('span'); s.className = 'fx-u'; s.textContent = p;
      s.style.display = 'inline-block'; s.style.whiteSpace = 'pre'; el.appendChild(s); out.push(s);
    });
    return out;
  }
  /** 글자마다 가리개(줄 상자)를 씌운다 — 마스크 리빌용 */
  function masked(target, by = 'words') {
    const units = split(target, by);
    units.forEach((u) => {
      if (u.parentElement.classList.contains('fx-m')) return;
      const m = document.createElement('span'); m.className = 'fx-m';
      Object.assign(m.style, { display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', paddingBottom: '0.08em' });
      u.parentNode.insertBefore(m, u); m.appendChild(u);
    });
    return units;
  }
  function reset(target) { $(target).forEach((el) => { if (el.dataset.fxSrc != null) { el.textContent = el.dataset.fxSrc; delete el.dataset.fxSplit; } gsap.set(el, { clearProps: 'all' }); }); }
  const ov = (o, d) => Object.assign({}, d, o || {});

  /* ───────────── 1. 텍스트 등장 ───────────── */
  const T = {};
  T.fadeUp = (tl, t, at, o) => { o = ov(o, { dur: 0.6, y: 40 }); tl.fromTo(t, { y: o.y, opacity: 0 }, { y: 0, opacity: 1, duration: o.dur, ease: 'power3.out' }, at); return at + o.dur; };
  T.maskRise = (tl, t, at, o) => { o = ov(o, { by: 'words', each: 0.06, dur: 0.6 }); const u = masked(t, o.by);
    tl.fromTo(u, { yPercent: 110 }, { yPercent: 0, duration: o.dur, ease: 'power4.out', stagger: o.each }, at); return at + o.dur + o.each * (u.length - 1); };
  T.typewriter = (tl, t, at, o) => { o = ov(o, { cps: 14, caret: true }); const u = split(t, 'chars'); const d = 1 / o.cps;
    u.forEach((c, i) => tl.fromTo(c, { opacity: 0 }, { opacity: 1, duration: 0.01, ease: 'none' }, at + i * d)); return at + u.length * d; };
  T.popBounce = (tl, t, at, o) => { o = ov(o, { each: 0.05, dur: 0.5 }); const u = split(t, 'chars');
    tl.fromTo(u, { scale: 0, y: 30, opacity: 0 }, { scale: 1, y: 0, opacity: 1, duration: o.dur, ease: 'back.out(3)', stagger: o.each }, at); return at + o.dur + o.each * u.length; };
  T.jellyPop = (tl, t, at, o) => { o = ov(o, { dur: 0.7 }); tl.fromTo(t, { scaleX: 1.35, scaleY: 0.2, opacity: 0 }, { scaleX: 1, scaleY: 1, opacity: 1, duration: o.dur, ease: 'elastic.out(1,0.35)' }, at); return at + o.dur; };
  T.springDrop = (tl, t, at, o) => { o = ov(o, { each: 0.06, dur: 0.8 }); const u = split(t, 'chars');
    tl.fromTo(u, { y: -260, opacity: 0 }, { y: 0, opacity: 1, duration: o.dur, ease: 'elastic.out(1,0.45)', stagger: o.each }, at); return at + o.dur + o.each * u.length; };
  T.stamp = (tl, t, at, o) => { o = ov(o, { dur: 0.35, rot: -6 }); tl.fromTo(t, { scale: 2.6, opacity: 0, rotate: o.rot * 2 }, { scale: 1, opacity: 1, rotate: o.rot, duration: o.dur, ease: 'power4.in' }, at)
    .to(t, { keyframes: [{ x: -10 }, { x: 8 }, { x: -5 }, { x: 3 }, { x: 0 }], duration: 0.25, ease: 'none' }, at + o.dur); return at + o.dur + 0.25; };
  T.punch = (tl, t, at, o) => { o = ov(o, { each: 0.12 }); const u = split(t, 'chars');
    u.forEach((c, i) => tl.fromTo(c, { scale: 2.2, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.14, ease: 'power4.in' }, at + i * o.each)); return at + u.length * o.each + 0.14; };
  T.shock = (tl, t, at, o) => { o = ov(o, { dur: 0.5, ring: null }); tl.fromTo(t, { scale: 0.3, opacity: 0, filter: 'blur(12px)' }, { scale: 1, opacity: 1, filter: 'blur(0px)', duration: o.dur, ease: 'expo.out' }, at);
    if (o.ring) tl.fromTo(o.ring, { scale: 0.2, opacity: 0.9 }, { scale: 3, opacity: 0, duration: 0.8, ease: 'expo.out' }, at + o.dur * 0.3); return at + o.dur; };
  T.spacing = (tl, t, at, o) => { o = ov(o, { dur: 1.6, from: '0.6em' }); tl.fromTo(t, { letterSpacing: o.from, opacity: 0, filter: 'blur(6px)' }, { letterSpacing: '-0.02em', opacity: 1, filter: 'blur(0px)', duration: o.dur, ease: 'power3.out' }, at); return at + o.dur; };
  T.flip3d = (tl, t, at, o) => { o = ov(o, { each: 0.06, dur: 0.7 }); const u = split(t, 'chars'); gsap.set(one(t), { perspective: 600 });
    tl.fromTo(u, { rotateX: -90, opacity: 0, transformOrigin: '50% 50% -30px' }, { rotateX: 0, opacity: 1, duration: o.dur, ease: 'back.out(1.6)', stagger: o.each }, at); return at + o.dur + o.each * u.length; };
  T.splitHalves = (tl, t, at, o) => { o = ov(o, { dur: 0.7 }); const el = one(t);
    // 같은 글자를 위·아래 반쪽으로 자른 사본 두 개를 겹쳐 반대쪽에서 들어오게 한다
    if (!el.dataset.fxHalves) { el.dataset.fxHalves = 1; const txt = el.textContent; el.style.position = el.style.position || 'relative'; el.innerHTML = '';
      ['inset(0 0 50% 0)', 'inset(50% 0 0 0)'].forEach((c, i) => { const s = document.createElement('span'); s.textContent = txt; s.className = 'fx-h';
        Object.assign(s.style, { display: 'block', clipPath: c, position: i ? 'absolute' : 'relative', left: 0, top: 0, width: '100%' }); el.appendChild(s); }); }
    const h = el.querySelectorAll('.fx-h'); tl.fromTo(h[0], { xPercent: -60, opacity: 0 }, { xPercent: 0, opacity: 1, duration: o.dur, ease: 'power4.out' }, at)
      .fromTo(h[1], { xPercent: 60, opacity: 0 }, { xPercent: 0, opacity: 1, duration: o.dur, ease: 'power4.out' }, at); return at + o.dur; };
  T.slice = (tl, t, at, o) => { o = ov(o, { dur: 0.6 }); tl.fromTo(t, { clipPath: 'polygon(0 0, 0 0, 0 100%, 0 100%)', skewX: -20 }, { clipPath: 'polygon(0 0, 100% 0, 100% 100%, 0 100%)', skewX: 0, duration: o.dur, ease: 'power4.inOut' }, at); return at + o.dur; };
  T.scan = (tl, t, at, o) => { o = ov(o, { dur: 0.9, steps: 8 }); tl.fromTo(t, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: o.dur, ease: `steps(${o.steps})` }, at)
      .fromTo(t, { textShadow: '0 0 18px rgba(120,255,220,.9)' }, { textShadow: '0 0 0px rgba(120,255,220,0)', duration: 0.6 }, at + o.dur); return at + o.dur + 0.6; };
  T.decode = (tl, t, at, o) => { o = ov(o, { dur: 1.0 }); const el = one(t); const src = el.dataset.fxSrc ?? el.textContent; el.dataset.fxSrc = src; const st = { p: 0 };
    tl.fromTo(st, { p: 0 }, { p: 1, duration: o.dur, ease: 'none', onUpdate() { const p = st.p, n = src.length, fixed = Math.floor(p * n);
      let s = ''; for (let i = 0; i < n; i++) { if (i < fixed || src[i] === ' ') s += src[i]; else { const k = Math.floor(hash(i, Math.floor(p * 30)) * GLYPHS.length); s += GLYPHS[k]; } } el.textContent = s; } }, at);
    return at + o.dur; };
  T.glitch = (tl, t, at, o) => { o = ov(o, { dur: 0.6, amp: 18 }); const st = { p: 0 }; const els = $(t);
    tl.fromTo(st, { p: 0 }, { p: 1, duration: o.dur, ease: 'none', onUpdate() { const k = Math.floor(st.p * 24), a = (1 - st.p) * o.amp;
      els.forEach((el) => { const dx = (hash(k, 1) - 0.5) * 2 * a; el.style.transform = `translateX(${dx}px)`; el.style.opacity = hash(k, 3) < 0.15 * (1 - st.p) ? 0.2 : 1;
        el.style.textShadow = `${a * 0.5}px 0 rgba(255,0,80,.85), ${-a * 0.5}px 0 rgba(0,220,255,.85)`; el.style.clipPath = hash(k, 5) < 0.4 * (1 - st.p) ? `inset(${Math.floor(hash(k, 7) * 60)}% 0 ${Math.floor(hash(k, 9) * 30)}% 0)` : 'none'; }); },
      onComplete() { els.forEach((el) => { el.style.transform = ''; el.style.textShadow = ''; el.style.clipPath = ''; el.style.opacity = 1; }); } }, at); return at + o.dur; };
  T.assemble = (tl, t, at, o) => { o = ov(o, { dur: 1.0, spread: 500 }); const u = split(t, 'chars');
    u.forEach((c, i) => tl.fromTo(c, { x: (hash(i, 1) - 0.5) * o.spread * 2, y: (hash(i, 2) - 0.5) * o.spread * 2, rotate: (hash(i, 3) - 0.5) * 180, opacity: 0 },
      { x: 0, y: 0, rotate: 0, opacity: 1, duration: o.dur, ease: 'expo.out' }, at + hash(i, 4) * 0.2)); return at + o.dur + 0.2; };
  T.explode = (tl, t, at, o) => { o = ov(o, { dur: 0.8, spread: 700 }); const u = split(t, 'chars');
    u.forEach((c, i) => tl.to(c, { x: (hash(i, 5) - 0.5) * o.spread * 2, y: (hash(i, 6) - 0.5) * o.spread * 2, rotate: (hash(i, 7) - 0.5) * 360, opacity: 0, duration: o.dur, ease: 'power3.in' }, at)); return at + o.dur; };
  T.rubber = (tl, t, at, o) => { o = ov(o, { dur: 0.9 }); tl.fromTo(t, { scaleX: 0.2, scaleY: 1.8, opacity: 0 }, { keyframes: [{ scaleX: 1.4, scaleY: 0.7, opacity: 1, duration: o.dur * 0.3 }, { scaleX: 0.9, scaleY: 1.12, duration: o.dur * 0.25 }, { scaleX: 1, scaleY: 1, duration: o.dur * 0.45, ease: 'elastic.out(1,0.4)' }] }, at); return at + o.dur; };
  T.neon = (tl, t, at, o) => { o = ov(o, { color: '#5ef0d0' }); const steps = [0, 0.8, 0.1, 1, 0.3, 1]; steps.forEach((v, i) => tl.set(t, { opacity: v }, at + i * 0.07));
    tl.fromTo(t, { textShadow: `0 0 0px ${o.color}` }, { textShadow: `0 0 24px ${o.color}, 0 0 60px ${o.color}`, duration: 0.5 }, at + 0.42); return at + 0.92; };
  T.flash = (tl, t, at, o) => { o = ov(o, { dur: 0.8 }); tl.fromTo(t, { opacity: 0, filter: 'brightness(4) blur(10px)' }, { opacity: 1, filter: 'brightness(1) blur(0px)', duration: o.dur, ease: 'expo.out' }, at); return at + o.dur; };
  T.highlight = (tl, t, at, o) => { o = ov(o, { color: 'rgba(255,207,58,.55)', dur: 0.5 }); const el = one(t);
    el.style.backgroundImage = `linear-gradient(${o.color}, ${o.color})`; el.style.backgroundRepeat = 'no-repeat'; el.style.backgroundPosition = '0 88%';
    tl.fromTo(el, { backgroundSize: '0% 38%' }, { backgroundSize: '100% 38%', duration: o.dur, ease: 'power2.out' }, at); return at + o.dur; };
  T.ribbon = (tl, t, at, o) => { o = ov(o, { color: '#ff4d5e', dur: 0.8 }); const el = one(t); el.style.position = el.style.position || 'relative';
    let bar = el.querySelector(':scope > .fx-ribbon'); if (!bar) { bar = document.createElement('i'); bar.className = 'fx-ribbon'; Object.assign(bar.style, { position: 'absolute', inset: '0', background: o.color, transformOrigin: 'left center' }); el.appendChild(bar); }
    tl.set(el, { color: 'transparent' }, at).fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: o.dur / 2, ease: 'power4.in' }, at)
      .set(el, { color: '' }, at + o.dur / 2).set(bar, { transformOrigin: 'right center' }, at + o.dur / 2).to(bar, { scaleX: 0, duration: o.dur / 2, ease: 'power4.out' }, at + o.dur / 2); return at + o.dur; };
  T.count = (tl, t, at, o) => { o = ov(o, { from: 0, to: 100, dur: 1.4, suffix: '', comma: true }); const el = one(t); const st = { v: o.from };
    tl.fromTo(st, { v: o.from }, { v: o.to, duration: o.dur, ease: 'power2.out', onUpdate() { const v = Math.round(st.v); el.textContent = (o.comma ? v.toLocaleString('ko-KR') : v) + o.suffix; } }, at); return at + o.dur; };
  // 글자 바꾸기는 진행도 함수로만 한다(되감아도 원래 글자로 돌아감)
  T.swap = (tl, t, at, o) => { o = ov(o, { to: '', dur: 0.5 }); const el = one(t); const from = el.dataset.fxSrc ?? el.textContent; el.dataset.fxSrc = from; const st = { p: 0 };
    tl.fromTo(st, { p: 0 }, { p: 1, duration: o.dur, ease: 'none', onUpdate() { const p = st.p, a = p < 0.5 ? p * 2 : (1 - p) * 2, e = 1 - Math.pow(1 - a, 3);
      el.textContent = p < 0.5 ? from : o.to; el.style.translate = `0 ${(p < 0.5 ? -e : e) * 100}%`; el.style.opacity = 1 - e; } }, at); return at + o.dur; };
  T.stack = (tl, t, at, o) => { o = ov(o, { beat: 0.5, dur: 0.35 }); const els = $(t);   // 박마다 한 줄씩 쌓기(리듬 스택)
    els.forEach((el, i) => tl.fromTo(el, { y: 80, opacity: 0, scale: 1.15 }, { y: 0, opacity: 1, scale: 1, duration: o.dur, ease: 'back.out(2)' }, at + i * o.beat)); return at + els.length * o.beat; };
  T.out = (tl, t, at, o) => { o = ov(o, { dur: 0.4, y: -40 }); tl.to(t, { y: o.y, opacity: 0, duration: o.dur, ease: 'power3.in' }, at); return at + o.dur; };

  /* ───────────── 2. 장면 전환 (a: 나가는 장면, b: 들어오는 장면 — 둘 다 같은 자리에 겹쳐 둔다) ───────────── */
  const X = {};
  const showB = (tl, b, at) => tl.set(b, { visibility: 'visible' }, at);
  X.crossfade = (tl, a, b, at, o) => { o = ov(o, { dur: 0.6 }); showB(tl, b, at); tl.fromTo(b, { opacity: 0 }, { opacity: 1, duration: o.dur }, at).to(a, { opacity: 0, duration: o.dur }, at); return at + o.dur; };
  X.push = (tl, a, b, at, o) => { o = ov(o, { dur: 0.7, dir: 1 }); showB(tl, b, at); tl.to(a, { xPercent: -100 * o.dir, duration: o.dur, ease: 'power4.inOut' }, at).fromTo(b, { xPercent: 100 * o.dir }, { xPercent: 0, duration: o.dur, ease: 'power4.inOut' }, at); return at + o.dur; };
  X.slideOver = (tl, a, b, at, o) => { o = ov(o, { dur: 0.6 }); showB(tl, b, at); tl.fromTo(b, { yPercent: 100 }, { yPercent: 0, duration: o.dur, ease: 'expo.out' }, at).to(a, { scale: 0.92, filter: 'brightness(.5)', duration: o.dur }, at); return at + o.dur; };
  X.wipe = (tl, a, b, at, o) => { o = ov(o, { dur: 0.6, from: 'left' }); showB(tl, b, at);
    const start = { left: 'inset(0 100% 0 0)', right: 'inset(0 0 0 100%)', top: 'inset(0 0 100% 0)', bottom: 'inset(100% 0 0 0)' }[o.from];
    tl.fromTo(b, { clipPath: start }, { clipPath: 'inset(0 0% 0 0%)', duration: o.dur, ease: 'power3.inOut' }, at); return at + o.dur; };
  X.iris = (tl, a, b, at, o) => { o = ov(o, { dur: 0.8, x: '50%', y: '50%' }); showB(tl, b, at); const px = (v) => (typeof v === 'number' ? v + 'px' : v);
    tl.fromTo(b, { clipPath: `circle(0% at ${px(o.x)} ${px(o.y)})` }, { clipPath: `circle(150% at ${px(o.x)} ${px(o.y)})`, duration: o.dur, ease: 'power2.in' }, at); return at + o.dur; };
  X.zoomThrough = (tl, a, b, at, o) => { o = ov(o, { dur: 0.7 }); showB(tl, b, at); tl.to(a, { scale: 4, opacity: 0, filter: 'blur(8px)', duration: o.dur, ease: 'power3.in' }, at)
      .fromTo(b, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: o.dur, ease: 'power3.out' }, at + o.dur * 0.4); return at + o.dur * 1.4; };
  X.flipCard = (tl, a, b, at, o) => { o = ov(o, { dur: 0.8 }); tl.to(a, { rotateY: 90, duration: o.dur / 2, ease: 'power2.in', transformPerspective: 1600 }, at); showB(tl, b, at + o.dur / 2);
    tl.fromTo(b, { rotateY: -90, transformPerspective: 1600 }, { rotateY: 0, duration: o.dur / 2, ease: 'power2.out' }, at + o.dur / 2); return at + o.dur; };
  X.whipPan = (tl, a, b, at, o) => { o = ov(o, { dur: 0.45 }); showB(tl, b, at); tl.to(a, { xPercent: -120, filter: 'blur(30px)', duration: o.dur, ease: 'power4.in' }, at)
      .fromTo(b, { xPercent: 120, filter: 'blur(30px)' }, { xPercent: 0, filter: 'blur(0px)', duration: o.dur, ease: 'power4.out' }, at + o.dur * 0.5); return at + o.dur * 1.5; };
  X.glitchCut = (tl, a, b, at, o) => { o = ov(o, { dur: 0.35 }); const st = { p: 0 }; const A = one(a), B = one(b);
    tl.fromTo(st, { p: 0 }, { p: 1, duration: o.dur, ease: 'none', onUpdate() { const k = Math.floor(st.p * 14); const onB = hash(k, 2) < st.p; B.style.visibility = onB ? 'visible' : 'hidden';
      [A, B].forEach((el) => { el.style.transform = `translateX(${(hash(k, 4) - 0.5) * 60 * (1 - st.p)}px)`; }); }, onComplete() { B.style.visibility = 'visible'; A.style.visibility = 'hidden'; A.style.transform = B.style.transform = ''; } }, at); return at + o.dur; };
  X.letterbox = (tl, bars, at, o) => { o = ov(o, { dur: 0.9, open: true }); const [top, bot] = $(bars);   // 위·아래 검은 띠 두 개
    tl.fromTo(top, { yPercent: o.open ? 0 : -100 }, { yPercent: o.open ? -100 : 0, duration: o.dur, ease: 'power4.inOut' }, at).fromTo(bot, { yPercent: o.open ? 0 : 100 }, { yPercent: o.open ? 100 : 0, duration: o.dur, ease: 'power4.inOut' }, at); return at + o.dur; };

  /* ───────────── 3. 카메라 (보통 장면을 감싼 상자에 건다) ───────────── */
  const C = {};
  C.kenBurns = (tl, t, at, o) => { o = ov(o, { dur: 4, from: 1, to: 1.12, x: -30, y: -20 }); tl.fromTo(t, { scale: o.from, x: 0, y: 0 }, { scale: o.to, x: o.x, y: o.y, duration: o.dur, ease: 'none' }, at); return at + o.dur; };
  C.punchIn = (tl, t, at, o) => { o = ov(o, { amount: 1.12, dur: 0.18, hold: 0.4 }); tl.to(t, { scale: o.amount, duration: o.dur, ease: 'expo.out' }, at).to(t, { scale: 1, duration: o.hold, ease: 'power2.out' }, at + o.dur); return at + o.dur + o.hold; };
  C.shake = (tl, t, at, o) => { o = ov(o, { dur: 0.5, amp: 14, freq: 22 }); const st = { p: 0 }; const els = $(t);
    tl.fromTo(st, { p: 0 }, { p: 1, duration: o.dur, ease: 'none', onUpdate() { const a = o.amp * (1 - st.p), k = st.p * o.dur * o.freq;
      const n = (s) => { const i = Math.floor(k), f = k - i, u = f * f * (3 - 2 * f); return (hash(i, s) * (1 - u) + hash(i + 1, s) * u - 0.5) * 2; };
      els.forEach((el) => { el.style.translate = `${n(1) * a}px ${n(2) * a}px`; el.style.rotate = `${n(3) * a * 0.08}deg`; }); }, onComplete() { els.forEach((el) => { el.style.translate = el.style.rotate = ''; }); } }, at); return at + o.dur; };
  C.parallax = (tl, layers, at, o) => { o = ov(o, { dur: 4, dist: 160 }); $(layers).forEach((el) => { const depth = +(el.dataset.depth || 1);   // data-depth: 가까울수록 크게
    tl.fromTo(el, { x: 0 }, { x: -o.dist * depth, duration: o.dur, ease: 'none' }, at); }); return at + o.dur; };
  C.dollyIn = (tl, layers, at, o) => { o = ov(o, { dur: 3, amount: 0.25 }); $(layers).forEach((el) => { const depth = +(el.dataset.depth || 1);
    tl.fromTo(el, { scale: 1 }, { scale: 1 + o.amount * depth, duration: o.dur, ease: 'power1.inOut' }, at); }); return at + o.dur; };
  C.tilt3d = (tl, t, at, o) => { o = ov(o, { dur: 3, deg: 10 }); tl.fromTo(t, { rotateY: -o.deg, rotateX: o.deg * 0.4, transformPerspective: 1400 }, { rotateY: o.deg, rotateX: -o.deg * 0.4, duration: o.dur, ease: 'sine.inOut' }, at); return at + o.dur; };

  /* ───────────── 4. 그래픽·장식 ───────────── */
  const G = {};
  G.drawStroke = (tl, paths, at, o) => { o = ov(o, { dur: 1.0, each: 0.1 }); $(paths).forEach((p, i) => { const L = p.getTotalLength ? p.getTotalLength() : 1000;
    tl.fromTo(p, { strokeDasharray: L, strokeDashoffset: L }, { strokeDashoffset: 0, duration: o.dur, ease: 'power2.inOut' }, at + i * o.each); }); return at + o.dur; };
  G.bar = (tl, t, at, o) => { o = ov(o, { dur: 0.8, to: 1 }); tl.fromTo(t, { scaleX: 0, transformOrigin: 'left center' }, { scaleX: o.to, duration: o.dur, ease: 'power3.out' }, at); return at + o.dur; };
  G.lowerThird = (tl, box, at, o) => { o = ov(o, { dur: 0.6 }); const el = one(box); const kids = Array.from(el.children);
    tl.fromTo(el, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: o.dur, ease: 'power4.out' }, at).fromTo(kids, { x: -40, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5, stagger: 0.08, ease: 'power3.out' }, at + 0.15); return at + o.dur + 0.3; };
  G.sticker = (tl, t, at, o) => { o = ov(o, { rot: -8, dur: 0.5 }); tl.fromTo(t, { scale: 0, rotate: o.rot - 40 }, { scale: 1, rotate: o.rot, duration: o.dur, ease: 'back.out(2.5)' }, at); return at + o.dur; };
  /** 시드 고정 파티클 n개를 상자 안에 만들어 흩날린다(꽃잎·색종이·먼지). kind: 'confetti' | 'float' | 'burst' */
  G.particles = (tl, box, at, o) => { o = ov(o, { n: 40, kind: 'confetti', dur: 2.5, colors: ['#ffcf3a', '#ff4d5e', '#5ef0d0', '#ffffff'], size: 18, seed: 1 });
    const el = one(box); const W = el.clientWidth || 1080, H = el.clientHeight || 1920; const made = [];
    for (let i = 0; i < o.n; i++) { const d = document.createElement('i'); const r = (k) => hash(i + o.seed * 97, k);
      Object.assign(d.style, { position: 'absolute', left: 0, top: 0, width: o.size * (0.5 + r(1)) + 'px', height: o.size * (o.kind === 'confetti' ? 0.5 + r(2) : 0.5 + r(1)) + 'px',
        background: o.colors[Math.floor(r(3) * o.colors.length)], borderRadius: o.kind === 'float' ? '50%' : '2px', opacity: 0 }); el.appendChild(d); made.push(d);
      if (o.kind === 'burst') { const dd = o.dur * (0.6 + 0.4 * r(7)); tl.fromTo(d, { x: W / 2, y: H / 2, opacity: 1, rotate: 0 }, { x: W / 2 + (r(4) - 0.5) * W * 1.4, y: H / 2 + (r(5) - 0.5) * H * 0.9, rotate: r(6) * 720, duration: dd, ease: 'expo.out' }, at)
        .to(d, { opacity: 0, duration: dd * 0.35, ease: 'power1.in' }, at + dd * 0.65); }
      else if (o.kind === 'float') tl.fromTo(d, { x: r(4) * W, y: H + 40, opacity: 0.0 }, { x: r(4) * W + (r(5) - 0.5) * 200, y: -40, opacity: 0.7, duration: o.dur * (0.7 + r(6)), ease: 'none' }, at + r(7) * o.dur * 0.5);
      else tl.fromTo(d, { x: r(4) * W, y: -40 - r(5) * 300, rotate: 0, opacity: 1 }, { x: r(4) * W + (r(6) - 0.5) * 260, y: H + 60, rotate: (r(7) - 0.5) * 900, duration: o.dur * (0.7 + 0.5 * r(8)), ease: 'power1.in' }, at + r(9) * 0.4); }
    return at + o.dur; };
  /** 집중선(만화 속도선): 상자 안에 원형으로 퍼진 선을 깜빡인다 */
  G.speedLines = (tl, box, at, o) => { o = ov(o, { dur: 0.6, color: 'rgba(255,255,255,.9)', n: 48 }); const el = one(box); let s = el.querySelector(':scope > .fx-speed');
    if (!s) { s = document.createElement('i'); s.className = 'fx-speed'; const stops = []; for (let i = 0; i < o.n; i++) { const a = (i / o.n) * 360, w = 0.6 + hash(i, 1) * 1.6; stops.push(`${o.color} ${a}deg ${a + w}deg, transparent ${a + w}deg ${a + 360 / o.n}deg`); }
      Object.assign(s.style, { position: 'absolute', inset: '-20%', background: `conic-gradient(${stops.join(',')})`, WebkitMaskImage: 'radial-gradient(circle, transparent 22%, #000 60%)', maskImage: 'radial-gradient(circle, transparent 22%, #000 60%)', opacity: 0 }); el.appendChild(s); }
    tl.fromTo(s, { opacity: 1, scale: 1.15 }, { opacity: 0, scale: 1, duration: o.dur, ease: 'power2.in' }, at); return at + o.dur; };
  /** 임팩트 프레임: 2프레임 반전 번쩍 + 흔들림 (강조 1회용, 남발 금지·광과민 주의) */
  G.impact = (tl, scene, at, o) => { o = ov(o, { fps: 30 }); const f = 1 / o.fps; tl.set(scene, { filter: 'invert(1) contrast(1.4)' }, at).set(scene, { filter: 'none' }, at + 2 * f); C.shake(tl, scene, at, { dur: 0.35, amp: 20 }); return at + 0.35; };
  /** 만화 컷 리빌: 칸(.panel)마다 다른 방향 clip-path 로 차례로 열기 */
  G.panels = (tl, panels, at, o) => { o = ov(o, { each: 0.35, dur: 0.45 }); const dirs = ['inset(0 100% 0 0)', 'inset(100% 0 0 0)', 'inset(0 0 0 100%)', 'inset(0 0 100% 0)'];
    $(panels).forEach((p, i) => tl.fromTo(p, { clipPath: dirs[i % 4] }, { clipPath: 'inset(0% 0% 0% 0%)', duration: o.dur, ease: 'power4.out' }, at + i * o.each)); return at + $(panels).length * o.each + o.dur; };

  const FX = Object.assign({ hash, split, masked, reset, text: T, trans: X, cam: C, gfx: G }, T, X, C, G);
  FX.list = { text: Object.keys(T), transition: Object.keys(X), camera: Object.keys(C), graphic: Object.keys(G) };
  root.FX = FX;
})(typeof window !== 'undefined' ? window : globalThis);
