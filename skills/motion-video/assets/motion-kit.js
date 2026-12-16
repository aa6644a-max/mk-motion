/*! MotionKit — 외부 의존성 없는 텍스트 모션 효과 모음 (Web Animations API).
 *  사용:  MotionKit.play(el, 'stamp')            // 한 요소에 효과 재생
 *         MotionKit.auto(sceneEl)                // [data-fx] 요소 전부 재생
 *  <h1><span data-fx="stamp" data-fx-delay="300">수료 완료.</span></h1>
 *  강조색: CSS 변수 --mk-accent (기본 #d8fb65).  모션 줄이기 설정/?static 이면 즉시 최종 상태.
 */
(function (global) {
  'use strict';

  const CSS = `
  .mk-host{position:relative;display:inline-block}
  .mk-t,.mk-sp{display:inline-block;white-space:pre}
  .mk-ch{display:inline-block;white-space:pre;will-change:transform}
  .mk-accent{color:var(--mk-accent,#d8fb65)}
  .mk-clip{overflow:hidden;vertical-align:bottom}
  .mk-ov{position:absolute;pointer-events:none}
  .mk-scanline{left:-4%;right:-4%;top:0;height:3px;background:var(--mk-accent,#d8fb65);box-shadow:0 0 16px var(--mk-accent,#d8fb65)}
  .mk-ring{left:50%;top:50%;width:120%;aspect-ratio:1;border:4px solid var(--mk-accent,#d8fb65);border-radius:50%;transform:translate(-50%,-50%) scale(0);opacity:0}
  .mk-flash{inset:-12% -6%;background:#fff;opacity:0}
  .mk-strike{left:-2%;right:-2%;top:54%;height:.09em;background:var(--mk-accent,#d8fb65);transform-origin:0 50%;transform:scaleX(0)}
  .mk-bar{inset:0 -2%;background:var(--mk-accent,#d8fb65);transform:scaleX(0)}
  .mk-split{display:inline-grid}.mk-split>span{grid-area:1/1;white-space:pre}
  .mk-col{position:relative;display:inline-flex;align-items:center;gap:.05em;white-space:pre;isolation:isolate}
  .mk-tile{position:relative;z-index:1;display:inline-block;padding:.03em .11em .07em;line-height:1.05;box-shadow:0 .035em 0 rgba(0,0,0,.28);will-change:transform}
  .mk-tile.mk-gap{background:none!important;box-shadow:none;padding:0 .08em}
  .mk-tape{position:absolute;top:-.1em;left:50%;width:.45em;height:.17em;margin-left:-.22em;background:var(--mk-tape,rgba(255,206,70,.85));transform:rotate(-6deg)}
  .mk-halftone{z-index:0;left:-.3em;top:-.45em;width:1.5em;height:.95em;background-image:radial-gradient(circle,var(--mk-halftone,#ff4d5e) 30%,transparent 33%);background-size:.15em .15em}
  .mk-hazard{z-index:0;left:-.3em;bottom:-.38em;width:1.7em;height:.2em;background:repeating-linear-gradient(-45deg,var(--mk-h1,#111) 0 .11em,var(--mk-h2,#f4efe8) .11em .22em)}
  .mk-punc{position:relative;z-index:1;display:inline-block;padding:0 .02em;line-height:1.05;white-space:pre}
  .mk-circle{z-index:0;right:-1em;bottom:-.28em;width:.8em;height:.8em;border-radius:50%;background:var(--mk-circle,#ffc83a)}
  .mk-star{z-index:2;right:-.7em;top:-.12em;width:.5em;height:.5em;background:var(--mk-star,#ff4d5e);-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12 7-1 11-5 12-12z'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12 7-1 11-5 12-12z'/%3E%3C/svg%3E") center/contain no-repeat}
  .mk-cap{z-index:2;left:0;top:100%;margin-top:3em;font:700 .17em/1 ui-monospace,Consolas,monospace;letter-spacing:.2em;white-space:nowrap}
  `;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]static\b/.test(location.search);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const all = list => Promise.all(list);
  const accent = el => getComputedStyle(el).getPropertyValue('--mk-accent').trim() || '#d8fb65';
  const sp = (t, cls) => { const s = document.createElement('span'); s.className = cls; s.textContent = t; return s; };
  const txt = (el, t) => { const s = sp(t, 'mk-t'); el.append(s); return s; };
  const chars = (el, t) => [...t].map(c => { const s = sp(c, 'mk-ch'); el.append(s); return s; });
  const ov = (el, cls) => { const d = document.createElement('span'); d.className = 'mk-ov ' + cls; d.setAttribute('aria-hidden', 'true'); el.append(d); return d; };
  const EASE_OUT = 'cubic-bezier(.2,.9,.2,1)';

  const E = {};

  // ── 01 디지털 스캔: 스캔 라인이 내려가며 글자가 계단식으로 드러남
  E.scan = (el, t, o) => {
    const s = txt(el, t), d = o.duration || 900, line = ov(el, 'mk-scanline');
    line.animate([{ top: '0%', opacity: 1 }, { top: '100%', opacity: 1, offset: .92 }, { top: '100%', opacity: 0 }], { duration: d, easing: 'steps(14,end)', fill: 'forwards' });
    return s.animate([{ clipPath: 'inset(0 0 100% 0)', opacity: .3 }, { clipPath: 'inset(0 0 0% 0)', opacity: 1 }], { duration: d, easing: 'steps(14,end)', fill: 'both' }).finished;
  };

  // ── 02 쇼크웨이브: 확 커지며 안착 + 링이 퍼져나감
  E.shock = (el, t, o) => {
    const s = txt(el, t), d = o.duration || 700, ring = ov(el, 'mk-ring');
    ring.animate([{ transform: 'translate(-50%,-50%) scale(0)', opacity: .9 }, { transform: 'translate(-50%,-50%) scale(1.8)', opacity: 0 }], { duration: d * 1.3, easing: 'cubic-bezier(.1,.7,.2,1)', fill: 'forwards' });
    return s.animate([{ transform: 'scale(.2)', opacity: 0, filter: 'blur(10px)' }, { transform: 'scale(1.12)', opacity: 1, filter: 'blur(0)', offset: .55 }, { transform: 'scale(1)' }], { duration: d, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'both' }).finished;
  };

  // ── 04 글리칭 인팩트: RGB 분리 + 슬라이스 떨림
  E.glitch = (el, t, o) => {
    const s = txt(el, t), sh = x => `${x}px 0 #ff2d55,${-x}px 0 #19e3ff`;
    return s.animate([
      { transform: 'translateX(-30px) skewX(30deg)', opacity: 0, textShadow: sh(14), clipPath: 'inset(0)' },
      { transform: 'translateX(18px) skewX(-20deg)', opacity: 1, textShadow: sh(-10), clipPath: 'inset(0)', offset: .15 },
      { transform: 'translateX(-8px)', clipPath: 'inset(10% 0 55% 0)', textShadow: sh(8), offset: .3 },
      { transform: 'translateX(10px)', clipPath: 'inset(60% 0 5% 0)', textShadow: sh(-6), offset: .45 },
      { transform: 'translateX(-3px)', clipPath: 'inset(0)', textShadow: sh(3), offset: .65 },
      { transform: 'none', clipPath: 'inset(0)', textShadow: '0 0 0 transparent' }
    ], { duration: o.duration || 800, easing: 'linear', fill: 'both' }).finished;
  };

  // ── 05 펀치컷: 글자가 한 자씩 쾅쾅 박힘
  E.punch = (el, t, o) => all(chars(el, t).map((c, i) =>
    c.animate([{ transform: 'scale(2.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }],
      { duration: 160, delay: i * (o.stagger || 70), easing: 'cubic-bezier(.2,1.4,.5,1)', fill: 'both' }).finished));

  // ── 21 스탬프 플래시: 도장 찍듯 내려앉고 화면이 번쩍
  E.stamp = (el, t, o) => {
    const s = txt(el, t), d = o.duration || 520, fl = ov(el, 'mk-flash');
    fl.animate([{ opacity: .95 }, { opacity: 0 }], { duration: d, delay: d * .45, fill: 'forwards', easing: 'ease-out' });
    return s.animate([{ transform: 'scale(3) rotate(-14deg)', opacity: 0 }, { transform: 'scale(.94) rotate(-4deg)', opacity: 1, offset: .6 }, { transform: 'scale(1) rotate(-4deg)' }],
      { duration: d, easing: 'cubic-bezier(.3,.9,.3,1)', fill: 'both' }).finished;
  };

  // ── 13 레터 스페이싱: 넓은 자간에서 모여들며 선명해짐 (시네마틱)
  E.spacing = (el, t, o) => txt(el, t).animate(
    [{ letterSpacing: '.7em', opacity: 0, filter: 'blur(8px)' }, { letterSpacing: '-.02em', opacity: 1, filter: 'blur(0)' }],
    { duration: o.duration || 1200, easing: EASE_OUT, fill: 'both' }).finished;

  // ── 14 스플릿 타이포: 위/아래 반쪽이 양쪽에서 슬라이드해 합쳐짐
  E.split = (el, t, o) => {
    const w = document.createElement('span'); w.className = 'mk-split';
    const a = sp(t, 'mk-sp'), b = sp(t, 'mk-sp'); w.append(a, b); el.append(w);
    const opt = { duration: o.duration || 800, easing: EASE_OUT, fill: 'both' };
    return all([
      a.animate([{ clipPath: 'inset(0 0 50% 0)', transform: 'translateX(-90px)', opacity: 0 }, { clipPath: 'inset(0 0 50% 0)', transform: 'none', opacity: 1 }], opt).finished,
      b.animate([{ clipPath: 'inset(50% 0 0 0)', transform: 'translateX(90px)', opacity: 0 }, { clipPath: 'inset(50% 0 0 0)', transform: 'none', opacity: 1 }], opt).finished
    ]);
  };

  // ── 47 타이포 슬라이스: 대각선으로 잘린 두 조각이 어긋났다가 맞물림
  E.slice = (el, t, o) => {
    const w = document.createElement('span'); w.className = 'mk-split';
    const a = sp(t, 'mk-sp'), b = sp(t, 'mk-sp'); w.append(a, b); el.append(w);
    a.style.clipPath = 'polygon(0 0,100% 0,100% 38%,0 62%)'; b.style.clipPath = 'polygon(0 62%,100% 38%,100% 100%,0 100%)';
    const opt = { duration: o.duration || 700, easing: 'cubic-bezier(.2,.9,.2,1.1)', fill: 'both' };
    return all([
      a.animate([{ transform: 'translateX(-140px)', opacity: 0 }, { transform: 'none', opacity: 1 }], opt).finished,
      b.animate([{ transform: 'translateX(140px)', opacity: 0 }, { transform: 'none', opacity: 1 }], opt).finished
    ]);
  };

  // ── 11 마스크 슬라이드: 아래에서 올라오는 마스크 리빌 (가장 안전한 기본값)
  E.mask = (el, t, o) => {
    const s = txt(el, t); el.classList.add('mk-clip');
    return s.animate([{ transform: 'translateY(105%)' }, { transform: 'none' }], { duration: o.duration || 700, easing: EASE_OUT, fill: 'both' }).finished;
  };

  // ── 17 팝 바운스: 한 자씩 통통 튀며 등장
  E.pop = (el, t, o) => all(chars(el, t).map((c, i) =>
    c.animate([{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1.3)', opacity: 1, offset: .55 }, { transform: 'scale(.92)', offset: .8 }, { transform: 'scale(1)' }],
      { duration: 560, delay: i * (o.stagger || 45), easing: 'ease-out', fill: 'both' }).finished));

  // ── 23 스프링 타입: 위에서 떨어져 출렁임
  E.spring = (el, t, o) => all(chars(el, t).map((c, i) =>
    c.animate([{ transform: 'translateY(-130%)', opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: 700, delay: i * (o.stagger || 55), easing: 'cubic-bezier(.34,1.8,.5,1)', fill: 'both' }).finished));

  // ── 46 파티클 어셈블: 흩어진 글자가 제자리로 모임
  E.assemble = (el, t, o) => all(chars(el, t).map((c, i) => {
    const r = n => (Math.random() - .5) * n;
    return c.animate([{ transform: `translate(${r(420)}px,${r(260)}px) rotate(${r(200)}deg) scale(${.4 + Math.random()})`, opacity: 0, filter: 'blur(6px)' }, { transform: 'none', opacity: 1, filter: 'blur(0)' }],
      { duration: o.duration || 900, delay: i * (o.stagger || 30), easing: EASE_OUT, fill: 'both' }).finished;
  }));

  // ── 25 3D 플립: 글자가 한 자씩 뒤집혀 나타남
  E.flip = (el, t, o) => {
    el.style.perspective = '900px';
    return all(chars(el, t).map((c, i) => c.animate([{ transform: 'rotateX(-95deg)', opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: 600, delay: i * (o.stagger || 70), easing: 'cubic-bezier(.2,.9,.3,1.2)', fill: 'both' }).finished));
  };

  // ── 40 매트릭스 리빌 / 35 데이터 스트림: 무작위 기호가 앞에서부터 글자로 확정됨
  E.decode = (el, t, o) => new Promise(res => {
    const s = txt(el, ''), G = 'ｱｲｳｴｵｶｷｸｹｺ01<>/#$%■□', arr = [...t], d = o.duration || 1100, t0 = performance.now();
    s.style.fontVariantNumeric = 'tabular-nums';
    (function f(now) {
      const p = Math.min(1, (now - t0) / d), k = Math.floor(p * arr.length);
      s.textContent = arr.map((c, i) => (i < k || c === ' ') ? c : G[Math.random() * G.length | 0]).join('');
      p < 1 ? requestAnimationFrame(f) : res();
    })(t0);
  });

  // ── 네온 그리드 / 홀로그램: 네온 점멸 후 점등
  E.neon = (el, t, o) => {
    const s = txt(el, t), c = o.color || accent(el), g = k => `0 0 ${4 * k}px ${c},0 0 ${14 * k}px ${c},0 0 ${34 * k}px ${c}`;
    return s.animate([
      { opacity: 0, textShadow: g(0) }, { opacity: 1, textShadow: g(1), offset: .1 }, { opacity: .3, offset: .16 }, { opacity: 1, offset: .22 },
      { opacity: .4, offset: .3 }, { opacity: 1, textShadow: g(1.4), offset: .4 }, { opacity: 1, textShadow: g(1) }
    ], { duration: o.duration || 1400, fill: 'both' }).finished;
  };

  // ── 45 리본 리빌: 색 띠가 지나가며 글자를 드러냄
  E.ribbon = async (el, t, o) => {
    const s = txt(el, t); s.style.opacity = 0; const bar = ov(el, 'mk-bar');
    await bar.animate([{ transform: 'scaleX(0)', transformOrigin: '0 50%' }, { transform: 'scaleX(1)', transformOrigin: '0 50%' }], { duration: 350, easing: 'cubic-bezier(.7,0,.3,1)', fill: 'both' }).finished;
    s.style.opacity = 1;
    return bar.animate([{ transform: 'scaleX(1)', transformOrigin: '100% 50%' }, { transform: 'scaleX(0)', transformOrigin: '100% 50%' }], { duration: 450, easing: 'cubic-bezier(.7,0,.3,1)', fill: 'forwards' }).finished;
  };

  // ── 08 플래시 리빌: 번쩍이는 빛 속에서 선명해짐
  E.flash = (el, t, o) => {
    const s = txt(el, t), fl = ov(el, 'mk-flash');
    fl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, fill: 'forwards' });
    return s.animate([{ transform: 'scale(1.5)', filter: 'blur(14px) brightness(3)', opacity: 0 }, { transform: 'scale(1)', filter: 'blur(0) brightness(1)', opacity: 1 }],
      { duration: o.duration || 700, easing: EASE_OUT, fill: 'both' }).finished;
  };

  // ── 48 다이내믹 콜라주: 글자가 색 종이 조각(기울기·테이프)으로 하나씩 튀어 붙고,
  //    하프톤 패치·해저드 테이프·노란 원이 깔리고 마지막 조각에 별이 반짝임.
  //    옵션: deco('halftone,hazard,circle,star' 중 선택), caption(작은 캡션), offset(조각 색 시작 위치), exit(true면 정지 후 와이프로 지움)
  E.collage = async (el, t, o) => {
    const k = (reduced() || o.static) ? 0 : 1;               // 정지본(?static)은 애니메이션 없이 최종 모양
    const cssPal = getComputedStyle(el).getPropertyValue('--mk-pal').trim();   // CSS 변수 --mk-pal: "배경,글자|배경,글자|…"
    const PAL = o.palette || (cssPal ? cssPal.split('|').map(p => p.split(',').map(x => x.trim())) : [['#ff4d5e', '#fff'], ['#111', '#fff'], ['#ffc83a', '#111'], ['#f4efe8', '#111']]);
    const ROT = [-9, 6, -4, 8, -7, 5, -3, 9];
    const deco = (o.deco || 'halftone,hazard,circle,star').split(',').map(s => s.trim());
    const wrap = document.createElement('span'); wrap.className = 'mk-col'; el.append(wrap);
    const anims = [];
    const add = (cls, css) => { const d = document.createElement('span'); d.className = 'mk-ov ' + cls; if (css) Object.assign(d.style, css); wrap.append(d); return d; };
    const run = (n, kf, opt) => { const a = n.animate(kf, Object.assign({ fill: 'both' }, opt, { duration: (opt.duration || 0) * k, delay: (opt.delay || 0) * k })); anims.push(a.finished); return a; };

    if (deco.includes('halftone')) run(add('mk-halftone'), [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], { duration: 380, easing: EASE_OUT });
    if (deco.includes('hazard')) run(add('mk-hazard'), [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], { duration: 380, delay: 120, easing: EASE_OUT });
    if (deco.includes('circle')) run(add('mk-circle'), [{ transform: 'scale(0)' }, { transform: 'scale(1.15)', offset: .6 }, { transform: 'scale(1)' }], { duration: 500, delay: 180, easing: 'ease-out' });

    const tiles = [...t].map((c, i) => {
      const s = document.createElement('span');
      if (c === ' ') { s.className = 'mk-tile mk-gap'; s.textContent = ' '; wrap.append(s); return null; }
      if (/[.,!?·]/.test(c)) { s.className = 'mk-punc'; s.textContent = c; wrap.append(s); return [s, 0]; }   // 문장부호는 조각 없이 글자만
      const [bg, fg] = PAL[(i + (o.offset || 0)) % PAL.length], r = ROT[(i + (o.offset || 0)) % ROT.length];
      s.className = 'mk-tile'; s.textContent = c; s.style.cssText = `background:${bg};color:${fg};transform:rotate(${r}deg)`;
      if ((i + (o.offset || 0)) % 3 === 0) { const tp = document.createElement('i'); tp.className = 'mk-tape'; s.append(tp); }
      wrap.append(s); return [s, r];
    }).filter(Boolean);
    tiles.forEach(([s, r], i) => run(s, [
      { transform: `scale(0) rotate(${r - 30}deg) translateY(-40%)`, opacity: 0 },
      { transform: `scale(1.18) rotate(${r + 4}deg)`, opacity: 1, offset: .6 },
      { transform: `rotate(${r}deg)`, opacity: 1 }
    ], { duration: 420, delay: 260 + i * 110, easing: 'cubic-bezier(.3,1.5,.5,1)' }));

    const end = 260 + tiles.length * 110 + 300;
    if (deco.includes('star')) { const st = add('mk-star'); run(st, [{ transform: 'scale(0) rotate(0deg)', opacity: 0 }, { transform: 'scale(1.4) rotate(180deg)', opacity: 1, offset: .6 }, { transform: 'scale(1) rotate(180deg)', opacity: 1 }], { duration: 450, delay: end - 150, easing: 'ease-out' }); }
    if (o.caption) { const c = add('mk-cap'); c.textContent = o.caption; run(c, [{ opacity: 0, transform: 'translateY(30%)' }, { opacity: .85, transform: 'none' }], { duration: 400, delay: end }); }

    await Promise.all(anims).catch(() => {});
    if (o.exit && k) {                                       // 정지 후 와이프로 지우기
      await sleep(o.hold ?? 1200);
      await wrap.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 0 100%)' }], { duration: 350, easing: 'cubic-bezier(.7,0,.3,1)', fill: 'forwards' }).finished;
    }
  };

  // ── 문구 교체 (해야만 → 하고 싶은): 취소선이 그어지고 위로 빠진 뒤 새 문구가 마스크로 올라옴. o.to 필수.
  E.swap = async (el, t, o) => {
    const s = txt(el, t), ln = ov(el, 'mk-strike');
    await ln.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 500, easing: 'ease-out', fill: 'forwards' }).finished;
    await sleep(o.hold ?? 250);
    await s.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-40%)' }], { duration: 300, fill: 'forwards' }).finished;
    el.textContent = ''; el.classList.add('mk-clip');
    const n = sp(o.to || '', 'mk-t mk-accent'); el.append(n);
    return n.animate([{ transform: 'translateY(105%)' }, { transform: 'none' }], { duration: 600, easing: EASE_OUT, fill: 'both' }).finished;
  };

  // ── 숫자 카운트업. o.to(숫자), o.suffix 선택
  E.count = (el, t, o) => new Promise(res => {
    const s = txt(el, '0'), to = parseFloat(o.to ?? t) || 0, d = o.duration || 1400, t0 = performance.now();
    (function f(now) {
      const p = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - p, 3);
      s.textContent = Math.round(to * e).toLocaleString() + (o.suffix || '');
      p < 1 ? requestAnimationFrame(f) : res();
    })(t0);
  });

  function prep(el, o) {
    if (el.dataset.mkText == null) el.dataset.mkText = el.textContent;
    el.getAnimations({ subtree: true }).forEach(a => a.cancel());
    el.className = el.className.replace(/\bmk-[\w-]+/g, '').trim();
    el.classList.add('mk-host'); el.style.perspective = ''; el.textContent = '';
    return o.text ?? el.dataset.mkText;
  }

  const MK = {
    effects: Object.keys(E),
    play(el, name, o = {}) {
      el = typeof el === 'string' ? document.querySelector(el) : el;
      const fx = E[name]; if (!fx) throw new Error('MotionKit: unknown effect "' + name + '"');
      const t = prep(el, o);
      if ((reduced() || o.static) && name !== 'collage') { el.textContent = name === 'swap' ? (o.to || t) : name === 'count' ? Number(o.to ?? t).toLocaleString() + (o.suffix || '') : t; return Promise.resolve(); }
      return Promise.resolve(fx(el, t, o)).catch(() => { /* 취소(cancel)된 경우 무시 */ });
    },
    // root 안의 [data-fx] 요소를 모두 재생. data-fx-delay(ms) / data-fx-to / data-fx-duration 지원.
    auto(root = document, base = {}) {
      return Promise.all([...root.querySelectorAll('[data-fx]')].map(async el => {
        const d = Number(el.dataset.fxDelay || 0), o = Object.assign({}, base, { to: el.dataset.fxTo, duration: el.dataset.fxDuration && Number(el.dataset.fxDuration), suffix: el.dataset.fxSuffix, deco: el.dataset.fxDeco, caption: el.dataset.fxCaption, offset: Number(el.dataset.fxOffset || 0), exit: el.dataset.fxExit === 'true' });
        if (!reduced() && d) { el.style.visibility = 'hidden'; await sleep(d); el.style.visibility = ''; }
        return MK.play(el, el.dataset.fx, o);
      }));
    },
    // 재생 중인 효과를 취소하고 원래 텍스트로 복원
    reset(root = document) {
      root.querySelectorAll('[data-fx]').forEach(el => {
        el.getAnimations({ subtree: true }).forEach(a => a.cancel());
        if (el.dataset.mkText != null) { el.textContent = el.dataset.mkText; el.className = el.className.replace(/\bmk-[\w-]+/g, '').trim(); }
      });
    }
  };
  global.MotionKit = MK;
})(window);
