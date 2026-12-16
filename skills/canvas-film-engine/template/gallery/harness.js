// 효과 갤러리 틀: 효과 하나를 칸 하나에 넣어 한 화면에 9칸(3×3)씩 보여 준다.
// 칸 안 좌표는 960×540(2/3 크기로 축소되어 그려진다). 실제 영상(1920×1080)에서는 px 값을 두 배쯤으로 잡으면 된다.
//   cell('이름', 길이(초), (c, f, w, h) => { ... });     f = 그 쪽이 시작한 뒤의 프레임(0부터), w=960, h=540
//   startGallery();                                      모든 cell()을 등록한 뒤 한 번
// 확인: node ../scripts/render.mjs gallery/text.html out/g_text 30 2 5  →  sheet.py 로 접촉 시트
const CELLS = [];
const cell = (name, dur, draw) => CELLS.push({ name, dur, draw });
const GW = 960, GH = 540, GCOLS = 3, GROWS = 3;      // 칸은 640×360(16:9)으로 축소되어 그려진다
const INK = [58, 40, 46], CREAM = [250, 243, 232], ACC = [232, 96, 62], ACC2 = [38, 120, 200], ACC3 = [246, 190, 60], ACC4 = [72, 160, 110];
const FONT = px => `900 ${px}px "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
const FONTM = px => `600 ${px}px "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;

// 사진 대신 쓰는 그림(저작권·개인정보 걱정 없는 절차적 풍경). photo(i) → 캔버스 600×400. 같은 i는 같은 그림.
const _ph = new Map();
function photo(i, w = 600, h = 400) {
  const key = i + '|' + w + '|' + h; if (_ph.has(key)) return _ph.get(key);
  const cvs = mkc(w, h), g = cvs.getContext('2d');
  const hue = (i * 47 + 18) % 360, sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, `hsl(${hue},62%,${60 + rnd(i, 1) * 14}%)`); sky.addColorStop(1, `hsl(${(hue + 40) % 360},70%,84%)`);
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.fillStyle = `hsla(${(hue + 30) % 360},90%,92%,.9)`; g.beginPath(); g.arc(w * (.2 + .6 * rnd(i, 2)), h * (.22 + .2 * rnd(i, 3)), h * .11, 0, TAU); g.fill();
  for (let k = 0; k < 3; k++) {
    g.fillStyle = `hsl(${(hue + 150 + k * 18) % 360},${34 + k * 8}%,${58 - k * 13}%)`; g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w; x += w / 24) g.lineTo(x, h * (.52 + k * .14) - Math.sin(x / w * (3 + k * 2 + rnd(i, 4 + k) * 3) + i + k * 2) * h * (.1 - k * .02));
    g.lineTo(w, h); g.closePath(); g.fill();
  }
  for (let k = 0; k < 5; k++) { const x = w * (.1 + .8 * rnd(i, 10 + k)), y = h * (.72 + .2 * rnd(i, 20 + k)), s = h * (.05 + .05 * rnd(i, 30 + k)); g.fillStyle = `hsl(${(hue + 200 + k * 30) % 360},60%,${40 + k * 6}%)`; g.beginPath(); g.arc(x, y - s * 1.6, s * .5, 0, TAU); g.fill(); g.fillRect(x - s * .4, y - s * 1.1, s * .8, s * 1.1); }
  g.fillStyle = 'rgba(255,255,255,.75)'; g.font = `900 ${h * .16}px sans-serif`; g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillText(String(i + 1), w - h * .05, h - h * .02);
  _ph.set(key, cvs); return cvs;
}

// 전환 시연용 두 장면. sceneA(c, f, w, h), sceneB(c, f, w, h): 서로 색·구성이 뚜렷이 다르다
function sceneA(c, f, w = GW, h = GH) {
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#fbe9d2'); g.addColorStop(1, '#f6c9a8'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  cover(c, photo(2), w * .08, h * .16, w * .46, h * .62, 1.05 + f * .0006);
  c.fillStyle = rgba(INK); c.font = FONT(h * .13); c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText('앞 장면', w * .6, h * .42);
  c.fillStyle = rgba(ACC); c.fillRect(w * .6, h * .54, w * .16 + Math.sin(f / 14) * 8, h * .018);
}
function sceneB(c, f, w = GW, h = GH) {
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#20324e'); g.addColorStop(1, '#3d6a8e'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  cover(c, photo(7), w * .46, h * .16, w * .46, h * .62, 1.05 + f * .0006);
  c.fillStyle = '#fff6e6'; c.font = FONT(h * .13); c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText('다음 장면', w * .07, h * .42);
  c.fillStyle = rgba(ACC3); c.fillRect(w * .07, h * .54, w * .16 + Math.cos(f / 14) * 8, h * .018);
}

function startGallery({ bg = CREAM, post = { samples: 1, bloom: 0, vig: 0, grain: 0 }, label = true } = {}) {
  const per = GCOLS * GROWS, pages = Math.ceil(CELLS.length / per); let a = 0;
  for (let pg = 0; pg < pages; pg++) {
    const list = CELLS.slice(pg * per, pg * per + per), len = Math.ceil(Math.max(...list.map(x => x.dur)) * FPS), a0 = a;
    SHOTS.push({
      a: a0, b: a0 + len, o: post,
      draw(c, f) {
        const t = f - a0, sx = W / GCOLS / GW, sy = H / GROWS / GH;
        c.fillStyle = rgba(bg); c.fillRect(0, 0, W, H);
        list.forEach((it, i) => {
          const x = (i % GCOLS) * W / GCOLS, y = Math.floor(i / GCOLS) * H / GROWS;
          c.save(); c.beginPath(); c.rect(x, y, W / GCOLS, H / GROWS); c.clip(); c.translate(x, y); c.scale(sx, sy);
          c.save(); try { it.draw(c, t, GW, GH); } catch (e) { c.restore(); c.save(); c.setTransform(1, 0, 0, 1, x, y); c.fillStyle = '#b00020'; c.fillRect(0, 0, W / GCOLS, 60); c.fillStyle = '#fff'; c.font = '20px monospace'; c.textBaseline = 'top'; c.fillText('ERR ' + String(e.message).slice(0, 40), 8, 8); if (!it._e) { it._e = 1; console.error(it.name, e); } } c.restore();
          c.restore();
          if (label) {
            c.save(); c.translate(x, y); c.globalAlpha = 1; c.font = '600 20px "Malgun Gothic", sans-serif'; c.textBaseline = 'top'; c.textAlign = 'left';
            const tw = c.measureText(it.name).width; c.fillStyle = 'rgba(30,22,26,.72)'; c.fillRect(0, 0, tw + 20, 32); c.fillStyle = '#fff'; c.fillText(it.name, 10, 5);
            c.strokeStyle = 'rgba(30,22,26,.25)'; c.lineWidth = 2; c.strokeRect(1, 1, W / GCOLS - 2, H / GROWS - 2); c.restore();
          }
        });
      },
    });
    a += len;
  }
  TOTAL = a / FPS; window.GALLERY_ERRORS = () => CELLS.filter(x => x._e).map(x => x.name);
  return ready();
}
