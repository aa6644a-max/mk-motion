// 3D 무대: three.js 장면을 엔진의 샷으로 그린다. 진짜 모션 블러 + 진짜 피사계 심도 + 스튜디오 반사광 + 광택 바닥 + 보케.
// 쓰는 법(ES 모듈. engine.js와 fx/hud.js는 그 앞에 고전 <script>로 넣는다):
//   <script type="importmap">{"imports":{"three":"<template>/three/vendor/three.module.js"}}</script>
//   import { createStage } from '<template>/three/film3d.js';
//   const st = createStage(); const { THREE, scene } = st;  … 물체를 scene에 넣고 …
//   st.addShots([{ a, b, n, name, setup(t, f) { …물체 상태…; return { pos, target, fov, focus, ap, roll, exp }; }, hud(c, f, pj) { … } }]);
// 원리: 한 프레임 안에서 셔터 시간(모션 블러)과 조리개 원판 위 카메라 위치(심도)를 바꿔 가며 n번 그려
//       반정밀도(HalfFloat) 버퍼에 평균한다. 그래서 표본이 48개여도 띠가 생기지 않고, 밝은 점은 진짜 보케 원판이 된다.
// 규칙: setup(t, f)는 f만으로 상태를 정한다(시계·누적·시드 없는 난수 금지). 표본마다 다시 불린다.
// 화질: 엔진 QUALITY가 'draft'면 절반 해상도로 한 번만 그린다(미리보기 화면 실시간용), 'mid'는 표본 1/4.
import * as THREE from 'three';
import { Reflector } from './vendor/Reflector.js';

export function createStage(opt = {}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V3(0, 1, 0);
  const SHUTTER = opt.shutter ?? .5;                       // 0.5 = 180도 셔터

  /* ── 렌더러와 버퍼 ── */
  const R = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  R.setPixelRatio(1); R.setSize(W, H, false);
  R.toneMapping = opt.toneMapping ?? THREE.AgXToneMapping; R.outputColorSpace = THREE.SRGBColorSpace;
  const rtS = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });       // 표본 한 장
  const rtA = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });                   // 누적
  const rtD = new THREE.WebGLRenderTarget(W / 2, H / 2, { type: THREE.HalfFloatType, samples: 2 }); // 초안
  const qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const accMat = new THREE.ShaderMaterial({
    uniforms: { tex: { value: null }, w: { value: 1 } }, vertexShader: VS,
    fragmentShader: 'uniform sampler2D tex; uniform float w; varying vec2 v; void main(){ gl_FragColor = vec4(texture2D(tex, v).rgb * w, 1.); }',
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, toneMapped: false,
  });
  // 마무리: 가장자리 색수차(아주 약하게) → 톤 매핑 → sRGB. tonemapping/colorspace 함수 선언은 three가 넣어 준다(직접 include하면 중복 오류)
  const finMat = new THREE.ShaderMaterial({
    uniforms: { tex: { value: null }, ca: { value: opt.chromatic ?? .0012 } }, vertexShader: VS,
    fragmentShader: `uniform sampler2D tex; uniform float ca; varying vec2 v;
      void main(){
        vec2 d = v - .5; float k = dot(d, d);
        gl_FragColor = vec4(texture2D(tex, v + d * ca * k * 4.).r, texture2D(tex, v).g, texture2D(tex, v - d * ca * k * 4.).b, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false,
  });
  const quad = m => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); return s; };
  const accScene = quad(accMat), finScene = quad(finMat);

  const scene = new THREE.Scene(); scene.background = new THREE.Color(opt.background ?? 0x000000);
  const cam = new THREE.PerspectiveCamera(30, W / H, .01, 80);
  const pm = new THREE.PMREMGenerator(R);

  /* ── 스튜디오 반사광 ──
     금속·유리는 '무엇을 비추느냐'로 보인다. 빛나는 판(소프트박스) 몇 장으로 환경을 만들어 반사시킨다.
     strips: 세로 띠 조명 세기(빙 둘러 같은 간격) → 원통 몸체에 긴 하이라이트 선. accent: 강조색 반사판 [r,g,b] */
  function studioEnv({ top = 2.6, strips = [9, 1.4, 4, .8, 6, 1.2], back = .5, accent = [1, .6, .29], accentK = 1.4, blur = .025 } = {}) {
    const s = new THREE.Scene();
    const add = (w, h, p, col, k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...col).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(...p); m.lookAt(0, 0, 0); s.add(m);
    };
    add(9, 1.6, [0, 7, 0], [1, 1, 1], top);
    strips.forEach((k, i) => { const a = i * TAU / strips.length + .35; add(.55, 12, [Math.sin(a) * 7, 1, Math.cos(a) * 7], [1, 1, 1], k); });
    add(12, .8, [0, -2.5, -7], [1, 1, 1], back);
    if (accent) add(3, .4, [3, -.5, 7], accent, accentK);
    scene.environment = pm.fromScene(s, blur).texture;
  }
  const envSpin = y => scene.environmentRotation.set(0, y, 0);  // 하이라이트가 표면을 훑게 샷마다 돌린다

  /* ── 형상·텍스처 도우미 ── */
  const lathe = (prof, mat, seg = 192) => new THREE.Mesh(new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), seg), mat);
  // 두께 있는 원통(모서리를 b만큼 깎아 하이라이트가 맺히게). r0 안쪽, r1 바깥, y0~y1
  const tube = (r0, r1, y0, y1, mat, b = .004) => lathe([[r0, y0], [r1 - b, y0], [r1, y0 + b], [r1, y1 - b], [r1 - b, y1], [r0, y1], [r0, y0]], mat);
  function canvasTex(w, h, paint, transparent = false, bg = '#101012') {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    if (!transparent) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    paint(g, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  const radialTex = stops => canvasTex(512, 512, g => { const gr = g.createRadialGradient(256, 256, 0, 256, 256, 256); stops.forEach(s => gr.addColorStop(...s)); g.fillStyle = gr; g.fillRect(0, 0, 512, 512); }, true);
  // 물체의 로컬 +Y 축을 dir 방향으로 세우고 pos에 둔다
  const facing = (obj, dir, pos = V3()) => { obj.quaternion.setFromUnitVectors(UP, dir.clone().normalize()); obj.position.copy(pos); };

  /* ── 광택 검정 바닥: 거울 반사(reflect 비율) + 접지 그림자 + 강조색 빛 웅덩이 ── */
  function floor({ reflect = .2, shadow = 1.4, pool = [255, 175, 95], poolSize = 1.5, poolAlpha = .42 } = {}) {
    const g = new THREE.Group(); scene.add(g);
    const mir = new Reflector(new THREE.PlaneGeometry(30, 30), { textureWidth: W / 2, textureHeight: H / 2, color: 0x8a8a8a, clipBias: .002 });
    mir.rotation.x = -Math.PI / 2; g.add(mir);
    const dim = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 1 - reflect, depthWrite: false }));
    dim.rotation.x = -Math.PI / 2; dim.position.y = .0005; g.add(dim);
    if (shadow) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(shadow, shadow), new THREE.MeshBasicMaterial({ map: radialTex([[0, 'rgba(0,0,0,.95)'], [.45, 'rgba(0,0,0,.7)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false }));
      s.rotation.x = -Math.PI / 2; s.position.y = .001; g.add(s); g.userData.shadow = s;
    }
    if (pool) {
      const [r, gg, b] = pool, p = new THREE.Mesh(new THREE.PlaneGeometry(poolSize, poolSize), new THREE.MeshBasicMaterial({
        map: radialTex([[0, `rgba(${r},${gg},${b},${poolAlpha})`], [.35, `rgba(${r},${gg},${b},${poolAlpha * .3})`], [1, `rgba(${r},${gg},${b},0)`]]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      p.rotation.x = -Math.PI / 2; p.position.y = .0015; g.add(p); g.userData.pool = p;
    }
    return g;
  }

  /* ── 보케: 멀리 흩어 둔 작은 발광 구. 심도가 얕은 샷에서 동그란 빛망울이 된다 ── */
  function bokeh({ count = 70, warm = [1, .42, .08], warmRatio = .6, spread = [9, 4, 6], size = [.03, .05], seed = 0 } = {}) {
    const g = new THREE.Group(); scene.add(g);
    for (let i = 0; i < count; i++) {
      const isWarm = rnd(i, 3 + seed) < warmRatio, k = isWarm ? 3 + rnd(i, 4 + seed) * 5 : 1 + rnd(i, 5 + seed) * 2;
      const m = new THREE.Mesh(new THREE.SphereGeometry(size[0] + rnd(i, 6 + seed) * size[1], 12, 8),
        new THREE.MeshBasicMaterial({ color: isWarm ? new THREE.Color(...warm).multiplyScalar(k) : new THREE.Color(k, k, k * 1.05) }));
      m.position.set((rnd(i, 1 + seed) - .5) * spread[0], (rnd(i, 2 + seed) - .4) * spread[1], -rnd(i, 7 + seed) * spread[2]); g.add(m);
    }
    return g;
  }

  /* ── 카메라: st = { pos:[x,y,z], target:[x,y,z], fov, focus(초점 거리), ap(조리개 반지름, 월드 단위), roll, exp } ── */
  function aim(st, k = null, n = 1) {
    cam.fov = st.fov || 30; cam.updateProjectionMatrix();
    const pos = V3(...st.pos), tgt = V3(...st.target), dir = tgt.clone().sub(pos).normalize();
    const fp = pos.clone().addScaledVector(dir, st.focus ?? pos.distanceTo(tgt));
    if (k != null && st.ap > 0) {                         // 조리개 원판 위 보겔 나선 표본
      const right = V3().crossVectors(dir, UP).normalize(), up = V3().crossVectors(right, dir);
      const r = Math.sqrt((k + .5) / n) * st.ap, th = k * 2.399963;
      pos.addScaledVector(right, Math.cos(th) * r).addScaledVector(up, Math.sin(th) * r);
    }
    cam.position.copy(pos); cam.up.copy(UP); cam.lookAt(fp); if (st.roll) cam.rotateZ(st.roll);
    scene.updateMatrixWorld();
  }
  function draw(sh, f, S) {
    const n = q(sh.n || 16);
    if (QUALITY === 'draft') {                            // 미리보기: 절반 해상도로 한 번
      const st = sh.setup((f - sh.a) / FPS, f); aim(st); R.toneMappingExposure = st.exp ?? 1;
      R.setRenderTarget(rtD); R.clear(); R.render(scene, cam);
      finMat.uniforms.tex.value = rtD.texture; R.setRenderTarget(null); R.render(finScene, qCam);
      S.drawImage(R.domElement, 0, 0); return;
    }
    R.setRenderTarget(rtA); R.setClearColor(0x000000, 1); R.clear();
    for (let k = 0; k < n; k++) {
      const tf = f + ((k + .5) / n - .5) * SHUTTER, st = sh.setup((tf - sh.a) / FPS, tf);
      aim(st, n > 1 ? k : null, n); R.toneMappingExposure = st.exp ?? 1;
      R.autoClear = true; R.setRenderTarget(rtS); R.clear(); R.render(scene, cam);
      accMat.uniforms.tex.value = rtS.texture; accMat.uniforms.w.value = 1 / n;
      R.autoClear = false; R.setRenderTarget(rtA); R.render(accScene, qCam);
    }
    R.autoClear = true; R.setRenderTarget(null);
    finMat.uniforms.tex.value = rtA.texture; R.render(finScene, qCam);
    S.drawImage(R.domElement, 0, 0);
  }
  // HUD용: 프레임 가운데 순간의 카메라로 물체의 로컬 점을 화면 좌표 {x, y}로
  function proj(sh, f) {
    aim(sh.setup((f - sh.a) / FPS, f));
    return (obj, local = V3()) => { const v = obj.localToWorld(local.clone()).project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, z: v.z }; };
  }
  // 샷 등록. 2D 후처리(블룸·비네트·그레인)는 엔진이 이어서 한다
  function addShots(list, o = { samples: 1, bloom: .32, vig: .55, vigCol: [0, 0, 0], grain: .07 }) {
    list.forEach(sh => SHOTS.push({ a: sh.a, b: sh.b, name: sh.name, draw: (S, f) => draw(sh, f, S), hud: sh.hud ? (X, f) => sh.hud(X, f, proj(sh, f)) : null, o: sh.o || o }));
  }
  // 빠르게 출발해 오래 미끄러지는 진행(카메라용). k = 앞쪽에서 끝낼 몫, at = 그 몫을 끝내는 시점
  const ramp = (u, k = .62, at = .42) => k * E.o4(clamp(u / at)) + (1 - k) * clamp(u);

  return { THREE, R, scene, cam, V3, UP, studioEnv, envSpin, lathe, tube, canvasTex, radialTex, facing, floor, bokeh, aim, draw, proj, addShots, ramp };
}
