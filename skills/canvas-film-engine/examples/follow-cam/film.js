// 예제: 피사체 따라가기 원테이크(세로 6초, 120BPM 12박). 장면 넘기기 네 가지를 한 번씩:
//   A→B ④ 이어 달리기(오른쪽으로 나가 왼쪽에서 들어옴)  B→C ③ 하양(공이 부풀어 덮고 다음 장면의 중심)
//   C→D ① 번쩍(박 직전 2프레임 단색 + 검은 실루엣)      D→E ② 접힘(한 줄로 접히고 그 점에서 터짐)
// 주의: 장면 이름에 A·S·X·W·H 같은 한 글자 이름을 쓰지 않는다(엔진 전역과 겹친다).
// 새 영상: 장면 배열만 바꾼다. 시간은 모두 박(t) 단위라 음악이 바뀌면 makeGrid의 bpm·offset만 고친다.
const G = makeGrid({ bpm: 120, offset: 0 });
TOTAL = 6;
FW.set({ ax: W / 2, ay: 860 });                                   // 공이 머무는 화면 기준점(쇼츠 아래 20%를 피해 위쪽)
const C = { mag: [255, 60, 150], vio: [80, 40, 180], gold: [255, 210, 120], ice: [150, 190, 250], red: [255, 50, 70], wh: [255, 250, 246] };
const lg = (c, x0, y0, x1, y1, cols) => { const g = c.createLinearGradient(x0, y0, x1, y1); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), rgba(k))); return g; };
const black = c => { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#07060a'; c.fillRect(0, 0, W, H); };

const SA = {   // 0~2박 물결선 위를 구르다 오른쪽으로 빠져나감(카메라는 1.55박에서 멈춘다)
  b0: 0,
  ball(t) { const x = t * 420 + FW.exit(t, 1.55, .45, 1600); return { x, y: Math.sin(x / 160) * 60 - 40, r: 40 }; },
  cam(t) { return FW.follow(this, Math.min(t, 1.55), .25, { z: 1.1, rot: -.05 }); },
  bg(c, f, t, m) {
    black(c); softDisc(c, W / 2, 1300, 1000, C.vio, .5); c.save(); FW.camT(c, m);
    c.strokeStyle = lg(c, -400, 0, 1600, 0, [C.mag, C.gold, C.ice]); c.lineWidth = 8; c.beginPath();
    for (let x = -1200; x < 3200; x += 10) { const y = Math.sin(x / 160) * 60; x === -1200 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 2; for (let i = 0; i < 14; i++) { c.beginPath(); c.arc(-800 + i * 260, (rnd(i, 1) - .5) * 1400, 30 + rnd(i, 2) * 80, 0, TAU); c.stroke(); }
    c.restore();
  }
};
const SB2 = {   // 2~4박 왼쪽에서 들어와 도는 사각형들 가운데로, 색이 4분의 1박마다 바뀌고 3.55박부터 부풀어 하양
  b0: 2,
  ball(t) { const u = t - 2; return { x: lerp(-900, 0, E.o3(clamp(u / .4))), y: 0, r: 50 + FW.swell(t, 3.55, .45, 1900), col: t > 3.5 ? C.wh : [C.wh, C.red, C.ice, C.gold][Math.floor(u * 4) % 4] }; },   // 부풀 때는 하양(하양으로 덮어야 다음 장면 시작과 이어진다)
  cam(t) { return { x: 0, y: 0, z: 1, rot: (t - 2) * .5 }; },
  bg(c, f, t, m) {
    black(c); c.save(); FW.camT(c, m); const cols = [C.mag, C.gold, C.ice, C.red, C.vio];
    for (let i = 0; i < 6; i++) { const s = 160 + i * 120; c.save(); c.rotate((i % 2 ? 1 : -1) * (t - 2) * .8 + i * .3); c.strokeStyle = rgba(cols[i % 5]); c.lineWidth = 10 - i; c.strokeRect(-s, -s, 2 * s, 2 * s); c.restore(); }
    c.restore();
  }
};
const SC2 = {  // 4~6박 하양이 걷히면 공이 점 고리의 중심. 카메라가 물러남. 6박 직전 번쩍
  b0: 4,
  ball() { return { x: 0, y: 0, r: 70 }; },
  cam(t) { return { x: 0, y: 0, z: lerp(1.1, .55, E.io(clamp((t - 4.3) / 1.4))), rot: (t - 4) * .3 }; },
  bg(c, f, t, m) {
    black(c); c.save(); FW.camT(c, m); const cols = [C.mag, C.gold, C.ice, C.red];
    for (let r = 0; r < 4; r++) for (let i = 0; i < 12 + r * 6; i++) { const a = i / (12 + r * 6) * TAU + (t - 4) * (r % 2 ? .9 : -.7); c.fillStyle = rgba(cols[(i + r) % 4]); c.beginPath(); c.arc(Math.cos(a) * (200 + r * 150), Math.sin(a) * (200 + r * 150), 16 - r * 2, 0, TAU); c.fill(); }
    c.restore(); FW.whiteout(c, 1 - E.o2(clamp((t - 4) / .3)));
  }
};
const SD = {   // 6~8박 밝은 바탕 위 검은 실루엣 공이 박마다 튀다가 오른쪽으로 쏘아짐 → 7.75박부터 화면이 한 줄로 접힘
  b0: 6,
  ball(t) { const u = t - 6, k = u % 1; return { x: -200 + u * 120 + FW.exit(t, 7.4, .5, 1800), y: -Math.abs(Math.sin(k * Math.PI)) * 260 * (t < 7.4 ? 1 : 0), r: 46, dark: true, sq: FW.land(t, 7, .08) + FW.land(t, 6, .08) }; },
  cam() { return { x: 0, y: -100, z: 1, rot: 0 }; },
  silhouette(c, m) { const [x, y] = FW.proj(m, -200, 0); c.fillRect(0, y + 46, W, 6); c.beginPath(); c.arc(x, y, 70, 0, TAU); c.fill(); },   // 번쩍 때 이 장면의 바닥선과 공을 미리 검게
  squash(t) { return t > 7.75 ? 1 - E.i3(clamp((t - 7.75) / .25)) : 1; },
  bg(c, f, t, m) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = lg(c, 0, 0, 0, H, [C.vio, C.mag, C.gold]); c.fillRect(0, 0, W, H); c.save(); FW.camT(c, m); c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(-1500, 46, 3000, 6); c.restore(); }
};
const SE = {  // 8~12박 접힌 점에서 터져 열리고, 내려가는 네온 계단을 반 박마다 한 칸씩. 카메라가 물러나며 따라감
  b0: 8,
  ball(t) { const k = Math.max(0, (t - 8) * 2), j = Math.floor(k), u = k - j; return { x: lerp(j, j + 1, u) * 150 - 400, y: lerp(j, j + 1, u) * 110 - 4 * 120 * u * (1 - u) - 40, r: 34, col: [C.wh, C.gold, C.ice, C.mag][j % 4], sq: FW.land(k, j, .15),
    draw: j >= 4 ? (c, r) => { c.rotate(Math.PI / 4); c.fillRect(-r * .8, -r * .8, r * 1.6, r * 1.6); } : undefined }; },   // 4번째 칸부터 마름모로 모양 바꾸기
  cam(t) { return FW.follow(this, t, .4, { z: lerp(1.2, .7, E.io(clamp((t - 8) / 4))) }); },
  bg(c, f, t, m) {
    black(c); c.save(); FW.camT(c, m); const cols = [C.mag, C.ice, C.gold, C.red];
    for (let j = 0; j < 12; j++) { c.strokeStyle = rgba(cols[j % 4]); c.lineWidth = 8; c.beginPath(); c.moveTo(j * 150 - 470, j * 110); c.lineTo(j * 150 - 330, j * 110); c.lineTo(j * 150 - 330, j * 110 + 110); c.stroke(); }
    c.restore(); FW.burst(c, FW.S.ax, FW.S.ay, clamp((t - 8) / .35));
    const out = E.i2(clamp((t - 11.6) / .4)); if (out > 0) { c.fillStyle = `rgba(0,0,0,${out})`; c.fillRect(0, 0, W, H); }
  }
};
FW.run([SA, SB2, SC2, SD, SE], { K: G.K, N: G.N, flashes: [[6, [C.gold, C.red]]], names: ['A 구르기 → 이어 달리기', 'B 사각 → 하양', 'C 점 고리 → 번쩍', 'D 실루엣 → 접힘', 'E 터짐 → 계단'] });
ready([]);
