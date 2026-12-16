// 예제: 글자 만들기 도구(GL) 8초, 120BPM. 네 가지 움직임을 한 번씩 보여 준다.
//   01 외곽선이 그려지고 채워짐(trace)  02 조각이 날아와 맞춰짐(parts)  03 굵기가 박에 맞춰 숨쉼(mix)  04 글자마다 굵기 물결 + 조각이 흩어지며 퇴장
// 글자 모양(glyphs.js)은 이렇게 만들었다:
//   python -I scripts/make_glyphs.py HAHM 700 "봄이 오는 소리" …  (BLACKHAN 400 "한 조각씩", PT 100,900 "숨쉬는 글자", PLAYFAIR 400 "Lettering 2026")
const G = makeGrid({ bpm: 120, offset: 0 }), N = G.N;
TOTAL = 8;
const GOLD = '#e9c46a', INK = '#f3efe6';
function bg(c, f, hue) {
  c.fillStyle = '#0d0c0b'; c.fillRect(0, 0, W, H);
  const r = c.createRadialGradient(W * .5 + Math.sin(f / 40) * 200, H * .45, 0, W * .5, H * .5, W * .7);
  r.addColorStop(0, `hsla(${hue},45%,22%,.55)`); r.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = r; c.fillRect(0, 0, W, H);
}
// 느린 카메라(확대·기울임) — 멈춘 장면이 없게
const cam = (c, f, a, b) => { const t = seg(f, a, b); c.translate(W / 2, H / 2); c.scale(lerp(1, 1.08, t), lerp(1, 1.08, t)); c.rotate(lerp(-.012, .012, t)); c.translate(-W / 2, -H / 2); };

// 01 외곽선 → 채움 (명조, 금색 선)
function s1(c, f) {
  bg(c, f, 38); c.save(); cam(c, f, 0, 60);
  const S = GL.shape('HAHM-700', '봄이 오는 소리', { align: 'center', track: 10 });
  GL.draw(c, S, W / 2, 600, { size: 210, mode: 'trace', p: seg(f, N(.2), N(3.4)), spread: .55, line: 2.5, color: INK, stroke: GOLD });
  const sub = GL.shape('PLAYFAIR-400', 'Lettering 2026', { align: 'center', track: 60 });
  GL.draw(c, sub, W / 2, 740, { size: 44, mode: 'fill', p: seg(f, N(2.6), N(3.8)), spread: .7, color: GOLD });
  c.restore();
}
// 02 조각이 흩어진 곳에서 날아와 맞춰짐(아주 굵은 제목체)
function s2(c, f) {
  bg(c, f, 8); c.save(); cam(c, f, 60, 120);
  const S = GL.shape('BLACKHAN-400', '한 조각씩', { align: 'center', track: 20 });
  GL.draw(c, S, W / 2, 640, { size: 300, mode: 'parts', p: seg(f, 60, N(7.2)), order: 'random', spread: .55, ease: E.o4, dist: 900, rot: 70, color: INK });
  c.restore();
}
// 03 굵기가 박마다 숨쉼(같은 가변 글꼴의 100 ↔ 900 사이)
function s3(c, f) {
  bg(c, f, 200); c.save(); cam(c, f, 120, 180);
  const bp = ((f - N(8)) / G.beatLen % 1 + 1) % 1, t = 1 - E.io(bp);   // 박에서 가장 굵고(900) 다음 박 직전 가장 가늘게(100)
  const S = GL.shape({ a: 'PT-100', b: 'PT-900', t }, '숨쉬는 글자', { align: 'center' });
  GL.draw(c, S, W / 2, 620, { size: 250, mode: 'fill', p: seg(f, 120, N(8.8)), spread: .5, color: INK });
  c.restore();
}
// 04 글자마다 굵기가 물결처럼 지나가고, 마지막에 조각이 흩어지며 사라짐
function s4(c, f) {
  bg(c, f, 150); c.save(); cam(c, f, 180, 240);
  const chars = [...'숨쉬는 글자'], out = seg(f, N(14.5), 240);
  const widths = chars.map(ch => GL.shape('PT-900', ch).w + (ch === ' ' ? 120 : 0)); const total = widths.reduce((a, b) => a + b, 0) * .25;
  let x = W / 2 - total / 2;
  chars.forEach((ch, i) => {
    const t = .5 + .5 * Math.sin(f * .16 - i * .9);
    if (ch !== ' ') GL.draw(c, GL.shape({ a: 'PT-100', b: 'PT-900', t }, ch), x, 620, { size: 250, mode: 'parts', p: 1 - out, spread: .4, ease: E.i3, order: 'random', seed: i + 3, dist: 600, rot: 90, color: i % 2 ? GOLD : INK });
    x += widths[i] * .25;
  });
  c.restore();
}
const O = { samples: 4, bloom: .12, vig: .4, vigCol: [0, 0, 0], grain: .04 };
[[0, 60, '01 외곽선 → 채움', s1], [60, 120, '02 조각 맞추기', s2], [120, 180, '03 굵기 숨쉬기', s3], [180, 240, '04 굵기 물결 → 흩어짐', s4]]
  .forEach(([a, b, name, draw]) => SHOTS.push({ a, b, name, draw, o: O }));
ready(['700 40px HAHM', '400 40px BLACKHAN', '100 40px PT', '900 40px PT', '400 40px PLAYFAIR']);
