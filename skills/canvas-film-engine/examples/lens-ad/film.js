// 예제: BITGYEOL 35 — 15초 3D 제품 광고(가상의 렌즈 브랜드 '빛결'. 실제 회사·제품과 관계없다).
// 연출 지시서와 샷 목록은 BRIEF.md. 3D 무대는 template/three/film3d.js, 화면 그래픽은 template/fx/hud.js.
// 새 제품 영상은 이 폴더를 복사해 ① 물체 만들기 ② 샷 setup/hud 만 바꾸면 된다.
import { createStage } from '../../template/three/film3d.js';

const st = createStage();
const { THREE, scene, V3, UP, lathe, tube, canvasTex, facing, ramp } = st;
const G = makeGrid({ bpm: 120, offset: 0 });            // 1박 = 15프레임, 컷은 모두 박 위
const AMBER = [1.0, 0.42, 0.08];                         // 강조색은 '빛'으로만 쓴다
const { txt, wipe, tag, big, roll, dim, label, MONO, SANS } = HUD;

st.studioEnv();
const floor = st.floor();
const bokeh = st.bokeh({ warm: AMBER });

/* ───────────── 재질 ───────────── */
const M = {
  anod: new THREE.MeshPhysicalMaterial({ color: 0x1c1c1f, metalness: .85, roughness: .27, side: THREE.DoubleSide }),   // 검정 아노다이징
  anodDark: new THREE.MeshPhysicalMaterial({ color: 0x070708, metalness: .6, roughness: .5, side: THREE.DoubleSide }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x0a0a0a, metalness: 0, roughness: .78, side: THREE.DoubleSide }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xe6e6e6, metalness: 1, roughness: .1, side: THREE.DoubleSide }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffc36b, metalness: 1, roughness: .22 }),
  black: new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide }),
  glass: new THREE.MeshPhysicalMaterial({                // 앞 렌즈: 투과 + 코팅 무지개빛(iridescence)
    color: 0xffffff, metalness: 0, roughness: .02, transmission: 1, thickness: .08, ior: 1.72,
    iridescence: 1, iridescenceIOR: 1.32, iridescenceThicknessMinimum: 260, iridescenceThicknessMaximum: 460, envMapIntensity: 1.5, side: THREE.DoubleSide,
  }),
  glassIn: new THREE.MeshPhysicalMaterial({
    color: 0xf4f6ff, metalness: 0, roughness: .03, transmission: 1, thickness: .05, ior: 1.6,
    iridescence: .55, iridescenceIOR: 1.3, iridescenceThicknessMinimum: 300, iridescenceThicknessMaximum: 520, envMapIntensity: 1.3, side: THREE.DoubleSide,
  }),
  amber: new THREE.MeshBasicMaterial({ color: new THREE.Color(...AMBER).multiplyScalar(7) }),   // 1보다 큰 값 = 빛
};

/* ───────────── 렌즈 조립 (축 = 로컬 +Y, 마운트 y=0, 앞면 y≈0.96) ───────────── */
function lensEl(r, y, h, mat = M.glassIn) {             // 양볼록 렌즈 한 장
  const N = 24, eh = .006, pts = [];
  for (let i = 0; i <= N; i++) { const rr = r * i / N; pts.push([rr, y + eh / 2 + (h / 2 - eh / 2) * (1 - (rr / r) ** 2)]); }
  for (let i = N; i >= 0; i--) { const rr = r * i / N; pts.push([rr, y - eh / 2 - (h / 2 - eh / 2) * (1 - (rr / r) ** 2) * .7]); }
  return lathe(pts, mat, 128);
}
const lens = new THREE.Group(); scene.add(lens);
const P = {};                                             // 부품: 분해할 때 따로 움직인다
const part = (name, ...objs) => { const g = new THREE.Group(); objs.forEach(o => g.add(o)); lens.add(g); P[name] = g; return g; };

await document.fonts.load('600 40px PT'); await document.fonts.load('20px MONO');   // 각인 텍스처를 그리기 전에

const apTex = canvasTex(2048, 72, (g, w, h) => {          // 조리개 링 눈금
  const nums = ['16', '11', '8', '5.6', '4', '2.8', '2', '1.4'];
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let rep = 0; rep < 3; rep++) nums.forEach((s, i) => {
    const x = rep * w / 3 + 50 + i * 76;
    g.fillStyle = s === '1.4' ? '#ffffff' : '#cfcfcf'; g.font = '600 30px PT'; g.fillText(s, x, h * .42);
    g.fillStyle = '#8a8a8a'; g.fillRect(x - 1, h * .78, 2, 10);
  });
});
const fcTex = canvasTex(2048, 48, (g, w, h) => {          // 초점 거리 눈금
  const nums = ['∞', '5', '2', '1', '0.7', '0.5', '0.4', '0.3m'];
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '22px MONO';
  for (let rep = 0; rep < 3; rep++) nums.forEach((s, i) => { g.fillStyle = '#e4e4e4'; g.fillText(s, rep * w / 3 + 40 + i * 74, h / 2); });
});
const faceTex = canvasTex(1024, 1024, (g, w) => {         // 앞면 원형 각인
  const s = 'BITGYEOL  35mm  1:1.4  ASPH  Ø72  ·  No. 260417  ·  MADE IN SEOUL  ·  ';
  g.translate(w / 2, w / 2); g.font = '26px MONO'; g.fillStyle = '#e8e8e8'; g.textAlign = 'center';
  const rad = 512 / .372 * .343; let a = -Math.PI * .5;
  for (const ch of s) { const cw = g.measureText(ch).width + 3; a += cw / rad / 2; g.save(); g.rotate(a); g.fillText(ch, 0, -rad + 9); g.restore(); a += cw / rad / 2; }
}, true);

part('mount', tube(.235, .30, 0, .035, M.chrome, .003), tube(.25, .285, .035, .07, M.chrome, .002),
  ...[...Array(8)].map((_, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.016, .006, .01), M.gold); const a = -.45 + i * .13; m.position.set(Math.sin(a) * .262, -.002, Math.cos(a) * .262); m.rotation.y = a; return m; }));
part('rearEl', lensEl(.17, .06, .045));
part('rearBarrel', tube(.24, .335, .07, .18, M.anod));
{ const band = new THREE.Mesh(new THREE.CylinderGeometry(.3436, .3436, .072, 256, 1, true), new THREE.MeshStandardMaterial({ map: apTex, metalness: .55, roughness: .42 }));
  band.position.y = .225; part('apRing', tube(.24, .342, .18, .27, M.anod), band); }
part('midBarrel', tube(.24, .35, .27, .40, M.anod));
part('el5', lensEl(.19, .36, .035));
part('el4', lensEl(.21, .46, .04));
const apGroup = part('aperture', tube(.285, .30, .545, .555, M.anodDark));
const BLADE = [...Array(9)].map((_, i) => {
  const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: i % 2 ? 0x1c1c1f : 0x141416, metalness: .75, roughness: .32, side: THREE.DoubleSide }));
  apGroup.add(m); return m;
});
function setAperture(fnum) {                              // f값 → 9각형 구멍 크기, 날개가 조금씩 돈다
  const a = .25 * 1.4 / fnum, n = 9, Ro = .292, sw = 1.15, rot = (1 - a / .25) * .55;
  BLADE.forEach((m, i) => {
    const t0 = i * TAU / n + rot, t1 = (i + 1) * TAU / n + rot, s = new THREE.Shape();
    s.moveTo(a * Math.cos(t0), a * Math.sin(t0)); s.lineTo(a * Math.cos(t1), a * Math.sin(t1));
    const mid = (t1 + t1 + sw) / 2, rm = (a + Ro) / 2 * 1.08;
    s.quadraticCurveTo(rm * Math.cos(mid), rm * Math.sin(mid), Ro * Math.cos(t1 + sw), Ro * Math.sin(t1 + sw));
    s.absarc(0, 0, Ro, t1 + sw, t0 + sw, true);
    const mid0 = (t0 + t0 + sw) / 2;
    s.quadraticCurveTo(rm * Math.cos(mid0), rm * Math.sin(mid0), a * Math.cos(t0), a * Math.sin(t0));
    m.geometry.dispose(); m.geometry = new THREE.ShapeGeometry(s, 24);
    m.rotation.set(-Math.PI / 2 + (i % 2 ? .05 : -.05), 0, 0); m.position.y = .55 + (i % 3) * .0015;
  });
}
setAperture(1.4);
{ const ridges = new THREE.InstancedMesh(new THREE.BoxGeometry(.014, .26, .014), M.rubber, 150), o = new THREE.Object3D();
  for (let i = 0; i < 150; i++) { const a = i / 150 * TAU; o.position.set(Math.sin(a) * .358, .55, Math.cos(a) * .358); o.rotation.set(0, a, 0); o.updateMatrix(); ridges.setMatrixAt(i, o.matrix); }
  part('focus', tube(.26, .352, .40, .70, M.rubber), ridges); }
{ const band = new THREE.Mesh(new THREE.CylinderGeometry(.3626, .3626, .034, 256, 1, true), new THREE.MeshStandardMaterial({ map: fcTex, metalness: .5, roughness: .45 }));
  band.position.y = .7225; part('focusScale', tube(.26, .362, .70, .745, M.anod), band); }
part('el3', lensEl(.22, .64, .042));
part('el2', lensEl(.25, .76, .046));
part('el1', lensEl(.27, .86, .05));
{ const shell = lathe([[.30, .745], [.364, .745], [.368, .75], [.375, .94], [.38, .948], [.38, .958], [.373, .963], [.31, .963], [.30, .956], [.30, .745]], M.anod);
  const face = new THREE.Mesh(new THREE.RingGeometry(.312, .372, 192), new THREE.MeshStandardMaterial({ map: faceTex, transparent: true, metalness: .2, roughness: .5, depthWrite: false }));
  face.rotation.x = -Math.PI / 2; face.position.y = .9635;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.305, .0032, 12, 256), M.amber); ring.rotation.x = Math.PI / 2; ring.position.y = .958;
  const glow = new THREE.PointLight(new THREE.Color(...AMBER), 0, 1.6, 2); glow.position.y = .99;
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(.299, .299, .64, 96, 1, true), M.black); inner.position.y = .62;
  part('frontBarrel', shell, face, ring, glow);
  P.frontBarrel.userData = { ring, glow }; lens.add(inner); P.inner = inner; }
{ const R0 = .75, th = Math.asin(.30 / R0), cap = new THREE.Mesh(new THREE.SphereGeometry(R0, 160, 48, 0, TAU, 0, th), M.glass);
  cap.position.y = .94 - R0 * Math.cos(th); part('frontGlass', cap); }

const ORDER = ['mount', 'rearEl', 'rearBarrel', 'apRing', 'el5', 'midBarrel', 'aperture', 'el4', 'focus', 'focusScale', 'el3', 'el2', 'frontBarrel', 'el1', 'frontGlass'];
function explode(e) { ORDER.forEach((n, i) => { P[n].position.y = e * (i - 7) * .092; }); P.inner.visible = e < .01; }   // 0 조립 ~ 1 분해
function ringLight(k) { P.frontBarrel.userData.ring.material.color.setRGB(...AMBER).multiplyScalar(7 * k + .0001); P.frontBarrel.userData.glow.intensity = 1.2 * k; }

/* ───────────── 샷 ───────────── */
const show = (fl, bk) => { floor.visible = fl; bokeh.visible = bk; };
const frame = (c, f, fig, name, a = 1) => HUD.frame(c, f, { tl: 'BITGYEOL 35  ·  1:1.4 ASPH', bl: `FIG.${fig}  —  ${name}`, br: 'BITGYEOL / 2026' }, a);
const halfBeats = (k0, n = 8) => [...Array(n)].map((_, i) => G.N(k0) + i * G.beatLen / 2);

st.addShots([
  { // 01 빛: 어둠 속 앞 렌즈, 빛 고리가 깜빡이며 켜지고 초점이 맞아 들어온다
    a: 0, b: 75, n: 48, name: '01 FRONT ELEMENT',
    setup(t, f) {
      show(false, true); explode(0); setAperture(1.4);
      const dir = V3(-.55, .12, 1).normalize(); facing(lens, dir, dir.clone().multiplyScalar(-.96));
      bokeh.position.set(-.5, .3, -3.5);
      const on = f < 8 ? 0 : f < 10 ? .5 : f < 12 ? .08 : f < 15 ? .7 : 1;
      ringLight(on * (1 + .5 * G.energy(f, [1], 10)));
      st.envSpin(-.9 + t * .45);
      const p = ramp(t / 2.5), pos = [lerp(.55, .28, p), lerp(.32, .16, p), lerp(1.45, 1.12, p)];
      const d = Math.hypot(pos[0] + .2, pos[1], pos[2] - .05);   // 앞 테두리 가까운 쪽까지 거리
      return { pos, target: [-.16, 0, 0], fov: 30, focus: d + lerp(.35, 0, E.o3(win(f, 6, 24))), ap: .011, exp: .25 + .75 * E.o2(win(f, 0, 14)) };
    },
    hud(c, f, pj) {
      frame(c, f, '01', 'FRONT ELEMENT', E.o3(win(f, 18, 12)));
      wipe(c, '빛을 모으는 방법', 128, 860, SANS(300, 52), E.o4(win(f, G.N(2), 16)), 1, -1, 52);
      txt(c, 'ASPHERICAL FRONT ELEMENT  ·  NANO-CRYSTAL COAT', 130, 905, MONO(14), .6 * E.o3(win(f, G.N(2.5), 12)), 'left', 3);
      tag(c, f, G.N(3), pj(P.frontBarrel, V3(.3, .958, 0)), { x: 1480, y: 190 }, 'Ø 60 MM  ·  11 ELEMENTS', '앞 렌즈 지름 60 mm');
    },
  },
  { // 02 초점 링: 옆을 훑으며 링이 돌고, 거리 숫자가 반 박마다 넘어간다
    a: 75, b: 150, n: 28, name: '02 FOCUS',
    setup(t, f) {
      show(false, true); explode(0); setAperture(1.4); ringLight(1);
      facing(lens, V3(1, .1, 0), V3(-.5, -.05, 0));
      P.focus.rotation.y = P.focusScale.rotation.y = -E.io(win(f, 80, 66)) * 1.4;
      bokeh.position.set(.5, 0, -4);
      st.envSpin(.4 + t * .3);
      const p = ramp(t / 2.5, .55, .35), pos = [lerp(-.55, .05, p), lerp(.42, .3, p), lerp(1.6, 1.5, p)], tx = lerp(-.25, .05, p);
      return { pos, target: [tx, 0, 0], fov: 22, focus: Math.hypot(pos[0] - tx, pos[1], pos[2]) - .34, ap: .014 };
    },
    hud(c, f, pj) {
      frame(c, f, '02', 'FOCUS');
      c.save(); c.globalAlpha = E.o4(win(f, 78, 12));
      label(c, 'FOCUS DISTANCE', 128, 673);
      roll(c, f, ['0.30', '0.40', '0.50', '0.70', '1.0', '2.0', '5.0', '∞'], halfBeats(6), 124, 830, 170, 'm');
      c.restore();
      txt(c, '가장 가까이, 30 cm', 130, 900, SANS(300, 30), .8 * E.o3(win(f, G.N(7), 12)));
      tag(c, f, G.N(6.5), pj(P.focus, V3(0, .62, .36)), { x: 1460, y: 170 }, 'LINEAR AF  ·  0.30 M', '조용한 리니어 모터');
    },
  },
  { // 03 해부: 박 11에 부품이 축을 따라 갈라지고, 부품마다 이름표가 붙는다
    a: 150, b: 240, n: 16, name: '03 ANATOMY',
    setup(t, f) {
      show(false, false); ringLight(1); setAperture(2.8);
      explode(clamp(spr((f - G.at(11, 6)) / FPS, .72, 11), 0, 1.08));
      const dir = V3(1, .32, -.3).normalize(); facing(lens, dir, dir.clone().multiplyScalar(-.48));
      st.envSpin(1.2 + t * .25);
      const a = lerp(-.35, .05, ramp(t / 3, .5, .4)), r = lerp(3.4, 3.1, t / 3);
      return { pos: [Math.sin(a) * r, .55, Math.cos(a) * r], target: [0, .02, 0], fov: 30, focus: r, ap: .008 };
    },
    hud(c, f, pj) {
      frame(c, f, '03', 'ANATOMY');
      big(c, f, G.N(12), 124, 330, '11', '매 / 8군', 'ELEMENTS / GROUPS', 160);
      // 렌즈가 왼쪽 아래 → 오른쪽 위 대각선에 놓이므로 이름표는 오른쪽 아래와 왼쪽 위 빈 곳에
      [['frontGlass', V3(0, 1.0, 0), { x: 1620, y: 640 }, 'ASPH FRONT', '비구면 앞 렌즈'], ['el2', V3(0, .76, 0), { x: 1620, y: 750 }, 'ED GLASS ×2', '저분산 유리'],
       ['aperture', V3(.1, .55, .1), { x: 1620, y: 860 }, '9 ROUNDED BLADES', '원형 조리개'], ['focus', V3(0, .62, .36), { x: 760, y: 170 }, 'LINEAR AF MOTOR', '초점 모터'],
       ['mount', V3(0, .07, .29), { x: 130, y: 560 }, 'BRASS MOUNT · 8 PIN', '황동 마운트']]
        .forEach(([n, v, at, t1, t2], i) => tag(c, f, G.N(12.5) + i * 4, pj(P[n], v), at, t1, t2));
    },
  },
  { // 04 조리개: 정면, 반 박마다 한 단씩 조인다
    a: 240, b: 315, n: 20, name: '04 APERTURE',
    setup(t, f) {
      show(false, true); explode(0); ringLight(1);
      const stops = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16], T = halfBeats(16.5);
      let i = 0; T.forEach((x, j) => { if (f >= x) i = j; });
      setAperture(lerp(stops[Math.max(0, i - 1)], stops[i], E.o4(win(f, T[i], 5))));
      facing(lens, V3(0, 0, 1), V3(0, 0, -.96));
      bokeh.position.set(0, 0, -4);
      st.envSpin(2.2 + t * .5);
      const p = ramp(t / 2.5, .5, .3);
      return { pos: [lerp(.06, 0, p), lerp(.05, 0, p), lerp(1.55, 1.18, p)], target: [0, 0, -.4], fov: 30, focus: lerp(1.55, 1.18, p) + .4, ap: .006, roll: lerp(.06, -.03, p) };
    },
    hud(c, f) {
      frame(c, f, '04', 'APERTURE');
      c.save(); c.globalAlpha = E.o4(win(f, 242, 10));
      label(c, '9 ROUNDED BLADES', 128, 673);
      txt(c, 'f/', 124, 830, SANS(100, 170), 1, 'left', -4);
      roll(c, f, ['1.4', '2', '2.8', '4', '5.6', '8', '11', '16'], halfBeats(16.5), 250, 830, 170);
      c.restore();
      txt(c, '원형 조리개 9매', 130, 900, SANS(300, 30), .8 * E.o3(win(f, G.N(17), 12)));
    },
  },
  { // 05 형태: 광택 바닥 위 낮은 각도로 돌며, 치수선이 물체에 붙는다
    a: 315, b: 375, n: 40, name: '05 FORM',
    setup(t, f) {
      show(true, false); explode(0); setAperture(1.4); ringLight(1);
      facing(lens, V3(0, 1, 0), V3(.12, 0, 0));
      st.envSpin(-.4 + t * .35);
      const a = lerp(.95, .35, ramp(t / 2, .6, .35)), r = lerp(3.3, 3.0, t / 2);
      return { pos: [Math.sin(a) * r, lerp(.35, .45, t / 2), Math.cos(a) * r], target: [0, .5, 0], fov: 30, focus: r, ap: .03, exp: 1.05 };
    },
    hud(c, f, pj) {
      frame(c, f, '05', 'FORM');
      const r = .38, top = .97, camR = V3().crossVectors(V3().subVectors(V3(0, .5, 0), st.cam.position).normalize(), UP).normalize();
      const at = (s, y) => pj(lens, camR.clone().multiplyScalar(s).setY(y));
      dim(c, at(-r, top + .09), at(r, top + .09), 'Ø 72 MM', E.o4(win(f, G.N(21.5), 14)), E.o3(win(f, G.N(22), 10)));
      dim(c, at(r + .1, 0), at(r + .1, top), '92 MM', E.o4(win(f, G.N(22.5), 14)), E.o3(win(f, G.N(23), 10)), 'side');
      big(c, f, G.N(21), 124, 870, '425', 'g', 'WEIGHT', 160);
    },
  },
  { // 06 팩샷: 로고와 한 줄, 검은 화면으로 끝
    a: 375, b: 450, n: 40, name: '06 PACK SHOT',
    setup(t, f) {
      show(true, true); explode(0); setAperture(1.4); ringLight(1 + .6 * G.energy(f, [26], 14));
      lens.quaternion.setFromAxisAngle(UP, .5); lens.position.set(.55, 0, 0);
      bokeh.position.set(.5, .8, -4);
      st.envSpin(-1.4 + t * .3);
      const p = ramp(t / 2.5, .45, .5);
      return { pos: [lerp(2.0, 1.75, p), lerp(1.25, 1.05, p), lerp(2.6, 2.3, p)], target: [lerp(.05, .1, p), .38, 0], fov: 30, focus: lerp(3.05, 2.75, p), ap: .02, exp: 1 - E.i2(win(f, 436, 14)) };
    },
    hud(c, f) {
      const out = 1 - E.i2(win(f, 434, 14)), p = E.o4(win(f, G.N(26), 16));
      frame(c, f, '06', 'BITGYEOL 35', out);
      c.save(); c.globalAlpha = out;
      c.save(); c.translate(0, (1 - p) * 30); c.globalAlpha = out * p; txt(c, '빛결', 150, 560, SANS(600, 150), 1, 'left', -6); c.restore();
      wipe(c, 'BITGYEOL 35MM  F1.4  ASPH', 156, 625, MONO(18), E.o3(win(f, G.N(26.5), 14)), .85, 5, 18);
      txt(c, '어둠 속에서, 더 선명하게.', 154, 700, SANS(300, 34), .9 * E.o3(win(f, G.N(27.5), 14)));
      c.fillStyle = HUD.accent; c.globalAlpha = out * E.o3(win(f, G.N(26), 10)); c.fillRect(156, 470, 36, 3);
      c.restore();
    },
  },
]);
TOTAL = 15;
ready(['100 170px PT', '300 30px PT', '600 150px PT', '15px MONO']);
