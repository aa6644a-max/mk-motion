// 미리보기 화면(스튜디오): 렌더 전에 브라우저에서 영상을 확인한다.
// 영상 페이지 주소 끝에 ?studio 를 붙여 열면 engine.js가 이 파일을 불러 STUDIO.start()를 부른다. 영상 코드는 고칠 필요 없다.
// 주소 옵션: &q=draft|mid|final(처음 화질) &t=초(시작 위치) &audio=경로(함께 재생할 음악)
// 화질: 초안 = 모션 블러·심도 없이 실시간 / 중간 = 표본 1/4 / 최종 = 렌더와 같음. 멈추면 그 프레임을 최종 화질로 다시 그린다(끌 수 있음).
// 메모: N으로 지금 시각에 메모를 남기고 '메모 복사'로 Claude에게 붙여 넣는다. 메모는 브라우저(localStorage)에 페이지별로 남는다.
(function () {
  const STUDIO = window.STUDIO = {};
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  const tc = fr => { fr = Math.max(0, Math.round(fr)); const s = Math.floor(fr / FPS); return `${pad(Math.floor(s / 60))}:${pad(s % 60)}:${pad(fr % FPS)}`; };

  STUDIO.start = function () {
    const qs = new URLSearchParams(location.search);
    const NF = Math.round(TOTAL * FPS);                     // 전체 프레임 수
    const KEY = 'studio-notes:' + location.pathname;
    const st = {
      f: clamp(Math.round((+qs.get('t') || 0) * FPS), 0, NF - 1), playing: false, rate: 1, loop: null,
      refine: true, refined: false, drawn: -1, ms: 0, fpsReal: 0, notes: JSON.parse(localStorage.getItem(KEY) || '[]'),
    };
    QUALITY = ['draft', 'mid', 'final'].includes(qs.get('q')) ? qs.get('q') : 'draft';
    const audio = qs.get('audio') ? new Audio(qs.get('audio')) : null;

    /* ── 화면 구성 ── */
    const css = document.createElement('style');
    css.textContent = `
      html,body{margin:0;height:100%;background:#151517;color:#d8d8dc;font:13px/1.4 system-ui,'Malgun Gothic',sans-serif;overflow:hidden}
      #st{display:flex;flex-direction:column;height:100vh}
      #st-view{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;background:#0b0b0c;position:relative}
      #st-view canvas#cv{max-width:100%;max-height:100%;width:auto;height:auto;box-shadow:0 0 0 1px #2a2a2e}
      #st-badge{position:absolute;top:10px;left:12px;padding:3px 8px;border-radius:4px;background:#000a;font:12px monospace;letter-spacing:.5px}
      #st-bar{display:flex;gap:14px;align-items:center;padding:7px 12px;background:#1d1d20;border-top:1px solid #2a2a2e;flex-wrap:wrap}
      #st-bar .tc{font:600 20px monospace;color:#fff;min-width:110px}
      #st-bar .dim{color:#8a8a92}
      #st-bar button{background:#2a2a2f;color:#ddd;border:1px solid #38383e;border-radius:4px;padding:4px 9px;cursor:pointer;font:inherit}
      #st-bar button:hover{background:#35353b}
      #st-bar button.on{background:#ff8c32;color:#111;border-color:#ff8c32}
      #st-tl{display:block;width:100%;height:132px;background:#18181b;cursor:pointer}
      #st-help{position:absolute;right:12px;top:10px;background:#000c;padding:10px 14px;border-radius:6px;font:12px/1.7 monospace;display:none;white-space:pre}
      #st-note{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);display:none;gap:6px;background:#000d;padding:8px;border-radius:6px}
      #st-note input{width:520px;background:#222;color:#fff;border:1px solid #555;border-radius:4px;padding:6px 8px;font:14px system-ui,'Malgun Gothic'}
    `;
    document.head.appendChild(css);
    const root = document.createElement('div'); root.id = 'st';
    root.innerHTML = `
      <div id="st-view"><div id="st-badge"></div><div id="st-help"></div>
        <div id="st-note"><input placeholder="메모 (Enter 저장, Esc 취소)"></div></div>
      <div id="st-bar">
        <button data-a="home" title="처음(Home)">⏮</button><button data-a="play" title="재생/멈춤(Space)">▶</button><button data-a="end" title="끝(End)">⏭</button>
        <span class="tc" id="st-tc"></span><span class="dim" id="st-info"></span>
        <span style="flex:1"></span>
        <span class="dim">화질</span><button data-q="draft">초안</button><button data-q="mid">중간</button><button data-q="final">최종</button>
        <button data-a="refine" title="멈추면 그 프레임을 최종 화질로 다시 그린다">멈추면 최종</button>
        <button data-a="rate" title="재생 속도">1×</button>
        <button data-a="loop" title="지금 샷 반복(L)">반복</button>
        <button data-a="note" title="메모(N)">메모</button><button data-a="copy">메모 복사</button><button data-a="save">메모 저장</button>
        <button data-a="help">?</button>
      </div>
      <canvas id="st-tl"></canvas>`;
    document.body.appendChild(root);
    const view = root.querySelector('#st-view');
    view.insertBefore(cv, view.firstChild);
    const $ = s => root.querySelector(s), tl = $('#st-tl'), tx = tl.getContext('2d');
    $('#st-help').textContent = [
      'Space      재생 / 멈춤', '← →        한 프레임', 'Shift+← →  한 박(박자 격자가 없으면 1초)', '[ ]        이전 / 다음 샷',
      '1~9        샷으로 이동', 'Home End   처음 / 끝', 'L          지금 샷 반복 켜기/끄기', 'I O        반복 구간 시작 / 끝',
      'Q          화질 바꾸기', 'N          메모', '타임라인    누르기·끌기 = 이동, 샷 두 번 누르기 = 그 샷 반복'].join('\n');

    /* ── 그리기 ── */
    const shotAt = fr => SHOTS.findIndex(s => fr >= s.a && fr < s.b);
    const shotName = i => i < 0 ? '' : (SHOTS[i].name || 'SHOT ' + (i + 1));
    function draw(fr, quality = QUALITY) {
      const q0 = QUALITY; QUALITY = quality;
      const t0 = performance.now(); render(fr); st.ms = performance.now() - t0;
      QUALITY = q0; st.drawn = fr; st.refined = quality === 'final';
    }
    let refineTimer = 0;
    function seekTo(fr, redraw = true) {
      st.f = clamp(Math.round(fr), 0, NF - 1);
      if (audio && !st.playing) audio.currentTime = st.f / FPS;
      if (redraw) { draw(st.f); scheduleRefine(); }
      ui();
    }
    function scheduleRefine() {
      clearTimeout(refineTimer);
      if (!st.refine || QUALITY === 'final') return;
      refineTimer = setTimeout(() => { if (!st.playing) { $('#st-badge').textContent = '최종 화질로 그리는 중…'; requestAnimationFrame(() => setTimeout(() => { if (!st.playing) { draw(st.f, 'final'); ui(); } })); } }, 350);
    }

    /* ── 재생 ── */
    let clock0 = 0, f0 = 0, frames = 0, fpsT = 0;
    function play() {
      if (st.playing) return; st.playing = true; clearTimeout(refineTimer);
      if (st.f >= (st.loop ? st.loop.b : NF) - 1) st.f = st.loop ? st.loop.a : 0;
      clock0 = performance.now(); f0 = st.f; frames = 0; fpsT = clock0;
      if (audio) { audio.currentTime = st.f / FPS; audio.playbackRate = st.rate; audio.play().catch(() => { }); }
      requestAnimationFrame(tick); ui();
    }
    function pause() { if (!st.playing) return; st.playing = false; if (audio) audio.pause(); draw(st.f); scheduleRefine(); ui(); }
    function tick(now) {
      if (!st.playing) return;
      // rAF 시각이 play()의 performance.now()보다 조금 이를 수 있어 0 아래로 내려가지 않게 막는다
      let fr = audio && !audio.paused ? Math.floor(audio.currentTime * FPS) : f0 + Math.max(0, Math.floor((now - clock0) / 1000 * FPS * st.rate));
      const end = st.loop ? st.loop.b : NF;
      if (fr >= end) {                                       // 끝 또는 반복 구간 끝 → 처음으로
        fr = st.loop ? st.loop.a : 0; f0 = fr; clock0 = now;
        if (audio) audio.currentTime = fr / FPS;
      }
      st.f = fr = clamp(fr, 0, NF - 1);
      if (fr !== st.drawn) { draw(fr); frames++; }
      if (now - fpsT > 500) { st.fpsReal = frames * 1000 / (now - fpsT); frames = 0; fpsT = now; }
      ui(); requestAnimationFrame(tick);
    }

    /* ── 반복·메모 ── */
    function loopShot(i = shotAt(st.f)) {
      if (st.loop && st.loop.shot === i) st.loop = null; else if (i >= 0) st.loop = { a: SHOTS[i].a, b: SHOTS[i].b, shot: i };
      ui();
    }
    const saveNotes = () => localStorage.setItem(KEY, JSON.stringify(st.notes));
    function notesText() {
      const page = location.pathname.split('/').slice(-2).join('/');
      const lines = st.notes.slice().sort((a, b) => a.f - b.f).map(n => {
        const beat = window.GRID ? ` · 박 ${GRID.K(n.f).toFixed(1)}` : '';
        return `- ${tc(n.f)} (f${n.f} · ${n.shot}${beat}) ${n.text}`;
      });
      return `# 미리보기 메모 — ${decodeURIComponent(page)}\n${lines.join('\n')}\n`;
    }
    function openNote() {
      pause(); const box = $('#st-note'), inp = box.querySelector('input');
      box.style.display = 'flex'; inp.value = ''; inp.focus();
      inp.onkeydown = e => {
        e.stopPropagation();
        if (e.key === 'Enter' && inp.value.trim()) { st.notes.push({ f: st.f, shot: shotName(shotAt(st.f)), text: inp.value.trim() }); saveNotes(); box.style.display = 'none'; ui(); }
        if (e.key === 'Escape') box.style.display = 'none';
      };
    }

    /* ── 상태 표시 ── */
    function ui() {
      const i = shotAt(st.f), beat = window.GRID ? `박 ${GRID.K(st.f).toFixed(1)}` : '';
      $('#st-tc').textContent = tc(st.f);
      $('#st-info').textContent = `${st.f} / ${NF - 1}   ${shotName(i)}   ${beat}`;
      const qn = { draft: '초안', mid: '중간', final: '최종' };
      $('#st-badge').textContent = `${st.refined ? '최종' : qn[QUALITY]} 화질 · 그리기 ${st.ms.toFixed(0)}ms` + (st.playing ? ` · ${st.fpsReal.toFixed(0)}/${FPS}fps${st.fpsReal < FPS * .9 ? ' (프레임 건너뜀)' : ''}` : '') + (st.loop ? ' · 반복 중' : '');
      root.querySelector('[data-a=play]').textContent = st.playing ? '❚❚' : '▶';
      root.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === QUALITY));
      root.querySelector('[data-a=refine]').classList.toggle('on', st.refine);
      root.querySelector('[data-a=loop]').classList.toggle('on', !!st.loop);
      root.querySelector('[data-a=rate]').textContent = st.rate + '×';
      root.querySelector('[data-a=copy]').textContent = `메모 복사 (${st.notes.length})`;
      timeline();
    }
    const X2F = x => (x - 10) / (tl.clientWidth - 20) * NF, F2X = fr => 10 + fr / NF * (tl.clientWidth - 20);
    function timeline() {
      const w = tl.clientWidth, h = tl.clientHeight, dpr = devicePixelRatio || 1;
      if (tl.width !== Math.round(w * dpr)) { tl.width = Math.round(w * dpr); tl.height = Math.round(h * dpr); }
      tx.setTransform(dpr, 0, 0, dpr, 0, 0); tx.clearRect(0, 0, w, h);
      tx.font = '11px monospace'; tx.textBaseline = 'middle';
      // 눈금(초)
      for (let s = 0; s <= TOTAL; s++) { const x = F2X(s * FPS); tx.fillStyle = '#3a3a40'; tx.fillRect(x, 0, 1, s % 5 ? 6 : 12); if (s % (TOTAL > 60 ? 10 : TOTAL > 20 ? 5 : 1) === 0) { tx.fillStyle = '#7a7a82'; tx.fillText(s + 's', x + 3, 10); } }
      // 반복 구간
      if (st.loop) { tx.fillStyle = 'rgba(255,140,50,.12)'; tx.fillRect(F2X(st.loop.a), 0, F2X(st.loop.b) - F2X(st.loop.a), h); }
      // 샷
      SHOTS.forEach((s, i) => {
        const x0 = F2X(s.a), x1 = F2X(s.b);
        tx.fillStyle = i === shotAt(st.f) ? '#3b3b44' : i % 2 ? '#2a2a30' : '#26262b'; tx.fillRect(x0, 22, x1 - x0 - 1, 34);
        tx.save(); tx.beginPath(); tx.rect(x0, 22, x1 - x0 - 4, 34); tx.clip(); tx.fillStyle = '#c8c8d0'; tx.fillText(SHOTS[i].name ? shotName(i) : `${i + 1}`, x0 + 6, 39); tx.restore();
      });
      // 박(마디 첫 박은 길게)
      if (window.GRID) {
        const g = GRID, k0 = Math.ceil(g.K(0)), k1 = Math.floor(g.K(NF));
        for (let k = k0; k <= k1; k++) { const x = F2X(g.N(k)), bar = ((k % g.beatsPerBar) + g.beatsPerBar) % g.beatsPerBar === 0; tx.fillStyle = bar ? '#8a8a96' : '#4a4a52'; tx.fillRect(x, 62, 1, bar ? 18 : 10); }
        tx.fillStyle = '#6a6a72'; tx.fillText(`${g.bpm} BPM`, 12, 92);
      }
      // 메모
      st.notes.forEach(n => { const x = F2X(n.f); tx.fillStyle = '#ff8c32'; tx.beginPath(); tx.moveTo(x - 5, 100); tx.lineTo(x + 5, 100); tx.lineTo(x, 110); tx.fill(); });
      const near = st.notes.find(n => Math.abs(n.f - st.f) <= 3);
      if (near) { tx.fillStyle = '#ffb27a'; tx.fillText(near.text, Math.min(F2X(near.f) + 8, w - 300), 122); }
      // 재생 위치
      const x = F2X(st.f); tx.fillStyle = '#ff4d4d'; tx.fillRect(x - .5, 0, 2, h); tx.beginPath(); tx.moveTo(x - 6, 0); tx.lineTo(x + 7, 0); tx.lineTo(x + .5, 8); tx.fill();
    }

    /* ── 조작 ── */
    let dragging = false;
    tl.addEventListener('pointerdown', e => { dragging = true; tl.setPointerCapture(e.pointerId); pause(); seekTo(X2F(e.offsetX)); });
    tl.addEventListener('pointermove', e => { if (dragging) seekTo(X2F(e.offsetX)); });
    tl.addEventListener('pointerup', () => { dragging = false; });
    tl.addEventListener('dblclick', e => { if (e.offsetY >= 22 && e.offsetY <= 56) loopShot(shotAt(Math.round(X2F(e.offsetX)))); });
    root.querySelector('#st-bar').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.q) { QUALITY = b.dataset.q; if (!st.playing) { draw(st.f); scheduleRefine(); } ui(); return; }
      ({
        play: () => st.playing ? pause() : play(), home: () => { pause(); seekTo(st.loop ? st.loop.a : 0); }, end: () => { pause(); seekTo(NF - 1); },
        refine: () => { st.refine = !st.refine; scheduleRefine(); ui(); }, loop: () => loopShot(),
        rate: () => { st.rate = st.rate === 1 ? .5 : st.rate === .5 ? .25 : 1; if (audio) audio.playbackRate = st.rate; if (st.playing) { pause(); play(); } ui(); },
        note: openNote, copy: () => navigator.clipboard.writeText(notesText()).then(() => { b.textContent = '복사됨'; setTimeout(ui, 900); }),
        save: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([notesText()], { type: 'text/markdown' })); a.download = 'preview-notes.md'; a.click(); },
        help: () => { const hp = $('#st-help'); hp.style.display = hp.style.display === 'block' ? 'none' : 'block'; },
      })[b.dataset.a]?.();
      b.blur();
    });
    const step = () => window.GRID ? GRID.beatLen : FPS;
    addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return;
      const k = e.key, i = shotAt(st.f);
      if (k === ' ') { st.playing ? pause() : play(); }
      else if (k === 'ArrowRight' || k === 'ArrowLeft') { pause(); seekTo(st.f + (k === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? step() : 1)); }
      else if (k === ']' || k === '[') { pause(); const j = clamp(i + (k === ']' ? 1 : -1), 0, SHOTS.length - 1); seekTo(SHOTS[j].a); }
      else if (/^[1-9]$/.test(k) && SHOTS[+k - 1]) { pause(); seekTo(SHOTS[+k - 1].a); }
      else if (k === 'Home') { pause(); seekTo(0); } else if (k === 'End') { pause(); seekTo(NF - 1); }
      else if (k === 'l' || k === 'L') loopShot();
      else if (k === 'i' || k === 'I') { st.loop = { a: st.f, b: st.loop && st.loop.b > st.f ? st.loop.b : NF, shot: -1 }; ui(); }
      else if (k === 'o' || k === 'O') { st.loop = { a: st.loop && st.loop.a < st.f ? st.loop.a : 0, b: st.f + 1, shot: -1 }; ui(); }
      else if (k === 'q' || k === 'Q') { QUALITY = { draft: 'mid', mid: 'final', final: 'draft' }[QUALITY]; if (!st.playing) { draw(st.f); scheduleRefine(); } ui(); }
      else if (k === 'n' || k === 'N') openNote();
      else return;
      e.preventDefault();
    });
    addEventListener('resize', ui);
    seekTo(st.f);
  };
})();
