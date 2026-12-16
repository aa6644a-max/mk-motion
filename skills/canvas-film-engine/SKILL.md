---
name: canvas-film-engine
description: HTML 캔버스로 영상을 코드로 그리고 헤드리스 Chrome으로 프레임을 병렬 렌더해 mp4로 만드는 방법. 프레임 번호의 순수 함수로 그리는 엔진(모션블러·블룸·비네트·필름 그레인), 박자 격자 makeGrid, 의존성 없는 CDP 렌더러(render.mjs), 구간 렌더·메모리 관리·ffmpeg 인코딩, 렌더 전 미리보기 화면(타임라인·메모), three.js 3D 제품 광고(진짜 모션 블러·피사계 심도·스튜디오 반사광)와 HUD 그래픽. Use when making a 3D product ad/launch film/제품 광고 영상, or when making a video/motion graphic/식전영상/행사 영상/슬라이드쇼 영상 from code with HTML canvas or JS, rendering HTML to frames or mp4, 캔버스 영상 렌더, 프레임 렌더, headless chrome render.
license: MIT
---

# canvas-film-engine

긴 행사 영상(약 8분, 사진 200장 안팎, 장면 40여 개)을 HTML 캔버스 + 헤드리스 Chrome으로 끝까지 만들면서 굳어진 방법이다.
Remotion 같은 프레임워크 없이 **HTML 한 장 + JS 파일 몇 개 + 렌더 스크립트 하나**로 돌아간다.

## 핵심 원칙: 프레임 = f의 순수 함수
- 화면은 **프레임 번호 f 하나로만** 결정된다. `Date.now()`, `Math.random()`, 프레임 사이에 쌓이는 상태는 쓰지 않는다.
  - 난수는 `rnd(i)`(시드 고정), 그레인도 시드 고정 판 6장을 돌려 쓴다.
- 그래서 워커 여러 개가 아무 프레임이나 따로 그려도 결과가 같고, **바뀐 구간만 다시 렌더**해서 기존 프레임에 덮어쓸 수 있다.
- 시간은 초가 아니라 **박자 격자**로 적는다: `G.N(k)` = 박 k의 프레임. 곡이 바뀌거나 템포를 다시 재도 장면 코드는 그대로 둔다 (→ `beat-sync-motion` 스킬).

## 파일 구성
```
template/engine.js        엔진: 박자 격자 makeGrid, 이징 E·스프링 spr, 스태거 order, 글자 재기 glyphs(한글 음절 단위),
                          2.5D plane, cover(꽉 채워 그리기), layer(임시 캔버스), SHOTS, render(f), seek(t), ready(), preview()
template/fx/text.js       글자 효과 TX        ┐
template/fx/photo.js      사진 효과 PH        │ 효과 모음. 필요한 파일만 <script>로 넣는다.
template/fx/transition.js 전환 TR · 카메라 CAM │ 목록과 수치는 motion-effects 스킬의 references/*.md
template/fx/props.js      소품 PR · 배경 BGX  ┘
template/fx/ui.js         앱·웹 소개 UI: 원근 화면, 노트북·휴대폰 틀, 커서·타자, 할 일·알림, 캐릭터 그림, **원테이크 3D 카메라**와 공간 속 화면·글자
template/fx/glyph.js      글자 만들기 GL: 글꼴 외곽선을 조각으로 — 외곽선이 그려지고 채워짐, 조각이 날아와 맞춰짐, 굵기가 박에 숨쉼(가변 글꼴 섞기)
template/fx/footage.js    실사 층 FT: video-edit의 edit.py가 만든 timeline.js를 그린다(디졸브·리프레임·B롤·화면 속 화면). 실사 편집 순서는 video-edit 스킬
template/fx/captions.js   화면 자막 CAP: box·outline·karaoke·pop·type (video-edit의 transcribe.py가 만든 captions.js)
template/fx/follow.js     피사체 따라가기 원테이크 FW: 늦게 따라가는 카메라, 늘어남·찌그러짐, 장면 넘기기 네 가지(번쩍·접힘→터짐·하양·이어 달리기)
template/fx/hud.js        화면 그래픽 HUD: 물체에 붙는 설명선 tag, 치수선 dim, 크고 얇은 숫자 big, 굴러가는 숫자 roll, 테두리 frame
template/three/film3d.js  3D 무대(three.js): 진짜 모션 블러 + 피사계 심도(보케), 스튜디오 반사광, 광택 바닥, 보케, 물체→화면 좌표
template/three/vendor/    three.js r187(MIT) — 설치 없이 importmap으로 쓴다
template/fonts/           글꼴 24종 목록(fonts.json). 파일은 scripts/get_fonts.mjs로 받는다(저장소에 넣지 않음). 견본 template/gallery/fonts.html
template/gallery/*.html   효과 갤러리(한 화면 8칸). 브라우저에서 text.html?preview 로 열어 고른다
template/studio.js        미리보기 화면(?studio): 타임라인·화질 단계·구간 반복·시각별 메모. 렌더 전에 사람이 움직임을 확인한다
template/index.html       데모 8초(120BPM): 반 박마다 낱말, 박마다 다른 방향에서 카드, 박마다 튀는 공, 정지 구간 없음
examples/app-promo/       예제: 12초 앱 소개 원테이크(가상의 할 일 앱). 컷 없이 버튼 속으로 파고드는 구조, BRIEF.md 포함
examples/follow-cam/      예제: 세로 6초 따라가기 원테이크(넘기기 네 가지를 한 번씩)
examples/lettering/       예제: 8초 글자 만들기 도구(외곽선→채움, 조각 맞추기, 굵기 숨쉬기, 굵기 물결→흩어짐)
examples/lens-ad/         예제: 15초 3D 제품 광고(가상 렌즈 브랜드). 연출 지시서 BRIEF.md, 폰트(OFL) 포함
scripts/render.mjs        병렬 프레임 렌더러(Node 22+, 의존성 없음, Chrome DevTools 프로토콜 직접 사용)
scripts/serve.mjs         미리보기 화면용 로컬 서버(127.0.0.1만, 의존성 없음). 영상 페이지를 주면 ?studio 주소를 연다
scripts/ref_analyze.py    레퍼런스 영상 분석: 템포·첫 박, 컷·장면 넘김이 박의 어디인지, 단색 번쩍 프레임, 번호 붙은 프레임 시트
scripts/make_glyphs.py    글꼴에서 쓸 글자의 외곽선을 뽑아 glyphs.js로(fontTools). 기울임·폭 변형, 변형한 .ttf 저장도
scripts/get_fonts.mjs     글꼴 받기 + fonts.css 만들기(의존성 없음)
references/follow-cam.md  레퍼런스를 프레임 단위로 따라 하는 순서 + 따라가기 원테이크 연출 규칙(측정값)
references/fonts.md       글꼴 고르기: 별칭·굵기·느낌, 영상 종류별 짝 맞추기
references/director-brief.md  고품질 모션 작업 순서와 연출 지시서 틀(먼저 읽는다)
```

## 고품질 작업 순서 (제품 광고·런칭 영상·키네틱 타이포)
`references/director-brief.md`를 먼저 읽는다. 요약:
1. **연출 지시서**를 한 장으로 쓴다: 글꼴(`references/fonts.md`에서 영상 종류에 맞는 짝, 처음이면 `node scripts/get_fonts.mjs`), 색(강조색은 한 가지, 가능하면 빛으로만), 카메라(정지 장면 없음), 블러·심도, 컷은 박 위, 그래픽 문법, 소리.
2. **샷 목록**을 박자 격자로 적는다(샷마다 이 샷이 보는 사람에게 믿게 하는 것 한 줄).
3. **정지 시안**: 샷마다 한 장씩 렌더해(`render.mjs … 15`처럼 프레임 건너뛰기) 사용자에게 보이고 방향을 확인받는다.
4. **미리보기 화면**(`serve.mjs`)에서 사용자가 재생해 보고 메모를 준다. Claude는 움직임·속도감을 판단하지 못한다는 것을 말한다.
5. 메모를 고치고 4를 되풀이한다(보통 2~3번). 만족하면 **최종 렌더 → 정지 구간 측정 → mp4**.

## 3D 영상 (template/three/film3d.js)
`examples/lens-ad/`를 복사해 시작한다. 물체는 코드로 만든다(LatheGeometry 회전체, tube, 캔버스 텍스처 각인).
```js
import { createStage } from '../../template/three/film3d.js';
const st = createStage(); st.studioEnv(); const floor = st.floor(); const bokeh = st.bokeh();
st.addShots([{ a: 0, b: 75, n: 32, name: '01 HERO',
  setup(t, f) { /* 물체 상태를 f로 정한다 */ return { pos: [x, y, z], target: [x, y, z], fov: 30, focus: 거리, ap: .02, roll: 0, exp: 1 }; },
  hud(c, f, pj) { HUD.tag(c, f, G.N(3), pj(물체, 로컬점), { x: 1480, y: 190 }, 'TITLE', '한글 설명'); } }]);
```
- `n` = 한 프레임에 그리는 표본 수(모션 블러 + 심도). 심도가 얕고 보케가 크면 40~48, 보통 16~28. 표본이 적으면 보케가 점박이로 보인다.
- `ap` = 조리개 반지름(월드 단위). .006 거의 다 선명 ~ .03 배경이 크게 흐림. `focus` = 카메라에서 초점 면까지 거리.
- 금속은 **비추는 것**으로 보인다: 검정 금속은 `color`를 0x1c1c1f 정도로 두고(너무 검으면 반사가 사라진다) `studioEnv()`의 띠 조명이 긴 하이라이트를 만든다. `envSpin`으로 샷마다 하이라이트가 표면을 훑게 한다.
- 1보다 큰 색(`multiplyScalar(7)`)이 '빛'이다. 톤 매핑(AgX)이 부드럽게 눌러 주고, 엔진 블룸이 번짐을 더한다.
- 크롬은 file://에서 ES 모듈을 막는다 → 미리보기는 `node scripts/serve.mjs examples/lens-ad/index.html`. 렌더러(render.mjs)는 그대로 된다.
- 렌더 시간: 내장 GPU(Intel UHD 630) 기준 1프레임 약 4~5초(작업기 2~3개). 15초 = 15~20분.
새 작업은 `template/`를 작업 폴더로 복사해서 시작한다. 장면이 많아지면 장면 파일(`shot01.js` …)을 나누고, 빌드 스크립트로 `<script>` 태그를 이어 붙인 HTML을 만든다.

## 앱·웹 소개 원테이크 (template/fx/ui.js)
`examples/app-promo/`를 복사해 시작한다. 앱 화면은 실제 앱의 색·글꼴·간격을 읽어 `layer`에 평면으로 다시 그린다(스크린샷 대신 → 무엇이든 움직일 수 있다). 앱 속 내용은 모두 지어낸 것으로 채운다(실제 이름·대화·계정 금지).
- **세계 하나, 카메라 하나.** 화면 1px = 세계 1. 장면들을 한 3D 공간에 놓고 `UI.camAt(KEYS, f)`가 키 사이를 하나의 곡선으로 잇는다(키 `{f, tgt:[x,y,z], dist, yaw, pitch, roll, fov}`, 거리는 로그 보간). 모든 구간이 같은 `draw`를 쓰고 구간은 이름(타임라인·메모용)일 뿐이다 → 경계에서 아무것도 튀지 않는다.
- `UI.plane3d(c, cam, 그림, {pos, w, h, rot, alpha, shadow, glow, sheen, clip})` → 공간에 화면을 세운다. 돌려주는 `map(x, y)`로 화면 속 점을 영상 좌표로 바꾼다(커서·설명선).
- `UI.word3d(c, cam, '글자', pos, size, {weight, align, alpha, anim: i => ({p, scale, blur, dy})})` → 공간 속 키네틱 글자. 굵은 줄(700) + 아주 얇은 줄(100) 한 쌍, 글자마다 크게·흐리게 시작해 박에 내려앉게(예제의 `slam`).
- **장면 잇기 = 앞 물체가 다음 장면의 입구.** 글자 사이를 지나가기 → 로고 → 물러나면 그 로고가 앱 화면 위 로고 → **버튼 속으로 파고들기**: 다음 화면을 버튼 크기로 줄여 버튼 자리에 두고(배율 = 버튼 지름/화면 높이) 원으로 열면서(clip) 카메라 거리를 수십 배 줄인다. 크게 물러나면 화면이 다음 그림의 점이 되는 것도 같은 원리.
- 장면을 바꿀 때 카메라를 멈추지 않는다(키 사이 이동 중에도 yaw·roll을 조금씩). 끝부분이 멈추면 정지 구간 검사에 걸린다.
- **빠르게 나는 구간만** 모션 블러 표본을 8~10으로(`o.samples`). 3이면 잔상이 계단처럼 끊겨 보인다. 느린 구간은 3.
- 자주 생긴 문제: 글자가 화면 밖으로 잘림(카메라 tgt를 글자 쪽으로 옮기거나 글자를 안쪽에 둔다) · 반투명 원근 화면의 격자 무늬(plane3d가 layer에 먼저 그려 해결됨) · 캐릭터가 로고를 가림(0.5초 간격 시트로 확인) · 알림이 사라지지 않음(모든 요소에 등장과 퇴장을 함께 쓴다) · 읽을 글은 글자 수 × 0.09초 이상 멈춰 보이게.
- **처음 쓰는 사람이 걸린 곳**(새 Claude 시험에서 나온 것):
  - `camAt` 키에서 빠진 yaw·pitch·roll은 0, fov는 30이다(앞 키 값을 이어받지 않는다).
  - `word3d`의 `anim(i, n)`은 프레임을 받지 않는다 → `world` 맨 앞에서 `FR = f`로 적어 두고 anim이 `FR`을 읽는다(예제의 `slam`). `dy`는 글자 크기의 %(size/100 배), `blur`는 화면 px, `scale`은 글자 간격을 늘리지 않는다(크게 시작하면 잠깐 겹친다).
  - 버튼 속 화면에 놓는 글자·물체는 크기도 배율 K(버튼 지름/화면 높이)로 줄인다(예제 size 7).
  - `clip`은 `g => { g.beginPath(); g.arc(…); g.clip(); }`처럼 영상 px로 그리는 함수. 원이 다 열렸을 때 반지름이 안쪽 화면 대각선의 절반 `hypot(SW*K/2, SH*K/2)`(투영 후)보다 작으면 clip을 끄는 순간 화면이 튄다.
  - 지나가는 글자가 사라진 뒤 로고가 늦게 오르면 빈 프레임이 생긴다 → 로고 등장을 앞당겨 겹치게.
- 캐릭터 그림은 `spr3`(예제 참고)처럼 발 밑 점을 투영해 늘 카메라를 보게 세운다. 걷기는 `UI.cycle(프레임들, f, G)`로 박에 맞춘다.

## 레퍼런스 따라 하기 + 피사체 따라가기 원테이크 (scripts/ref_analyze.py, template/fx/follow.js)
사용자가 "이 영상처럼"이라며 영상을 주면 `references/follow-cam.md`를 먼저 읽는다. 요약:
```bash
python -I scripts/ref_analyze.py ref.mp4 out/ref      # report.md(템포·컷이 몇 번째 박인지) + 번호 붙은 프레임 시트
```
시트를 처음부터 끝까지 직접 보고 규칙을 적는다(주인공 위치·카메라·넘김·박). **연출은 그대로, 장면 그림과 음악은 새로.**
```js
FW.set({ ay: 860 });                                   // 주인공이 머무는 화면 높이
const S1 = { b0: 0,                                    // 시간 t = 박
  ball(t) { return { x: t * 400 + FW.exit(t, 1.6, .4, 1600), y: 0, r: 44, sq: FW.land(t, 1) }; },
  cam(t)  { return FW.follow(this, Math.min(t, 1.6), .2, { z: 1.1, rot: t * .3 }); },   // 늦게 따라가다 빠져나갈 땐 멈춤
  bg(c, f, t, m) { /* 화면 칠하기 */ c.save(); FW.camT(c, m); /* 세계 좌표로 그리기 */ c.restore(); } };
FW.run([S1, S2, …], { K: G.K, N: G.N, flashes: [[6, [노랑, 빨강]]] });   // 장면 전환·번쩍·접힘·주인공 그리기를 맡는다
```
넘기기: 번쩍(`flashes`) · 접힘(`squash(t)`) → 터짐(`FW.burst`) · 하양(`FW.swell` → `FW.whiteout`) · 이어 달리기(같은 방향으로 나가고 들어오기).
- 장면 칸: `bg`(주인공 아래, burst·whiteout은 여기 끝), `fx`(주인공 위, 화면 좌표), `silhouette(c, m, t)`(번쩍 때 검은 모양), `ball().draw(c, r, col, st)`(주인공 모양 바꾸기), `ball().glow: 0`.
- `FW.run` 옵션: `names`(타임라인 이름), `o`(후처리), `total`, `after(c, f)`(맨 위: 자막·페이드). 반환 `{ draw, CUT, at }`. 전체 설명은 follow.js 머리말.
- 하양으로 넘길 때 부푸는 동안 `col`을 하양, `dark: false`로(아니면 색·검정으로 덮인다).
- 음악이 아직 없으면 레퍼런스 BPM(분석 report.md)을 그대로 임시로 쓴다 → 곡이 오면 bpm·offset만 바꾼다.
- 다른 폴더에서 엔진을 불러올 때 경로에 공백이 있으면 `<script src="file:///C:/.../My%20Folder/...">`처럼 `%20`. 상대 경로가 더 안전하다.
- 세로 프레임 시트: `python -I ../motion-review-gates/scripts/sheet.py out/f sheet --w 270`(세로·가로 비율 그대로).
'공간 속 화면을 나는' 원테이크(앱 소개)는 위의 `UI.camAt`(3D), 주인공 하나를 따라가는 원테이크는 이것(2D).

## 글자 만들기 (template/fx/glyph.js + scripts/make_glyphs.py)
fillText는 글자를 통째로만 그린다. 글자를 **조각**(자모·획 덩어리, 구멍은 바깥과 한 묶음)으로 움직이려면:
```bash
python -I scripts/make_glyphs.py HAHM 700 "봄이 오는 소리" film/glyphs.js      # 별칭은 references/fonts.md, 굵기 여러 개는 100,900
python -I scripts/make_glyphs.py PT 100,900 @문구.txt film/glyphs.js            # @파일 = 그 파일의 글자 전부
python -I scripts/make_glyphs.py PT 700 "제목" g.js --slant 10 --width .9 --ttf 내글꼴.ttf   # 변형 + 글꼴 파일로도
```
```js
const S = GL.shape('HAHM-700', '봄이 오는 소리', { align: 'center', track: 10 });   // 1em = 1000, 결과는 캐시
GL.draw(c, S, W / 2, 600, { size: 210, mode: 'trace', p: seg(f, a, b), color: '#fff', stroke: '#e9c46a', line: 2.5 });
GL.draw(c, S, x, y, { size, mode: 'parts', p, order: 'random', dist: 900, rot: 70 });  // 조각이 날아와 맞춰짐(p를 1→0이면 흩어짐)
GL.shape({ a: 'PT-100', b: 'PT-900', t }, '글자')                                      // 굵기 사이(박에 맞춰 t를 움직인다)
```
- mode: `fill`(조각이 차례로 나타남) · `trace`(외곽선이 그려진 뒤 채워짐) · `parts`(날아와 맞춰짐) · `outline`(선만). `order`: pos(글자 순서, 글자 안은 위·왼쪽 먼저 ≈ 자모 순서) · random · center · rev. `each(k, n, part, q)`로 조각마다 직접.
- 글꼴 CSS(`template/fonts/fonts.css`)를 같이 넣으면 글자 자리를 브라우저가 재서 커닝까지 fillText와 같다(검사: 한글·영문 평균 차이 1/255 안팎). 없으면 글자 폭만으로 놓는다(영문은 조금 벌어질 수 있다).
- 굵기 섞기는 **같은 가변 글꼴**의 두 굵기만(PT·NSANS·NSERIF·HAHM·INTER·OUTFIT 등). make_glyphs.py가 굵기들의 구조를 맞춘다. 구조가 다른 글자는 섞지 않고 첫 굵기로 그린다.
- **안 되는 것**: 붓으로 한 획씩 쓰는 진짜 획순. 글꼴에는 외곽선만 있고 획의 중심선·순서가 없다 → `trace`는 외곽선을 따라 그려지는 것. 진짜 획순이 필요하면 중심선을 손으로 그린 데이터가 따로 있어야 한다.
- 뽑은 모양(glyphs.js)도 원래 글꼴의 라이선스(OFL)를 따른다 → 납품·저장소에 넣을 때 그 글꼴의 OFL 파일을 같이 둔다(예제처럼). `--ttf`로 변형한 글꼴을 배포할 땐 원래 글꼴 이름을 쓰지 않는다.
- 3D 공간에 놓으려면 `layer`에 GL.draw로 그리고 `UI.plane3d`로 세운다.

## 페이지 약속(render.mjs가 기대하는 것)
> 화면 크기는 페이지의 `<canvas id="cv" width height>`를 따른다. 세로 쇼츠·릴스 = `width="1080" height="1920"`(렌더러도 캔버스 크기를 읽어 맞춘다). 쇼츠는 아래 20%·오른쪽 150px에 앱 버튼·글자가 덮이니 중요한 것은 그 밖에.
> 효과음: 페이지에서 `window.CUES = [{ f: 프레임, type: 'whoosh', gain: -10 }, …]`를 만들면 render.mjs가 렌더 폴더에 `cues.json`으로 저장한다 → `music-for-video/scripts/sfx.py render`.
> 실사 프레임처럼 그리기 전에 불러와야 하는 것은 `PREP.push(f => Promise)` — `seek`(렌더러)가 기다린 뒤 그린다. 미리보기 재생은 기다리지 않으니 가까운 프레임으로 대신 그린다(footage.js가 함).
> 주의: `TOTAL`은 engine.js의 `let`이라 페이지에서 `TOTAL = 8;`로 **대입**한다(`const TOTAL`은 오류). `FPS`는 30 고정, `W`·`H`는 `<canvas id="cv" width height>`에서 읽는다(없으면 1920×1080) → 세로 영상은 캔버스를 1080×1920으로.
> 엔진이 짧은 전역 이름(`E`, `S`, `A`, `X`, `q`, `W`, `H`, `cv`, `seg`, `win`, `layer` 등)을 쓰므로 페이지에서 같은 이름을 선언하지 않는다.
> 구간 렌더(T0/T1)는 원래 프레임 번호로 저장된다 → 새 폴더에 그리면 빠진 번호를 채워야 ffmpeg `%05d`와 정지 구간 검사가 된다. 접촉 시트는 motion-review-gates의 `scripts/sheet.py`.
> 예제 글꼴은 Thin·Light·SemiBold 세 굵기뿐이라 700·800도 SemiBold로 그려진다(더 굵게 하려면 Bold 파일을 추가). 경로에 빈칸이 있으면 `%20`.
- `window.READY === true`: 폰트와 이미지 로딩이 끝났다. 페이지 맨 끝에서 `ready(['900 96px Pretendard'])`처럼 한 번 부르면 폰트·이미지를 기다리고, 글자 너비 캐시를 비우고, READY를 올린다
- `FPS`: 페이지의 프레임 수. 렌더 명령의 fps 인자와 다르면 렌더러가 멈춘다(같은 그림이 두 번씩 나오는 것을 막는다)
- `TOTAL`: 전체 길이(초)
- `seek(t)`: t초 프레임을 그리고 Promise를 돌려준다(rAF 두 번 기다림)
- 간단 미리보기: 브라우저에서 `index.html?preview` 로 열면 실시간 재생(`&t=12` 로 시작 위치, 스페이스 = 멈춤, ←/→ = 1프레임)

## 렌더 전에 확인하기: 미리보기 화면 `?studio`
최종 렌더는 오래 걸린다(3D·피사계 심도가 있으면 15초에 15~20분). **움직임과 타이밍은 렌더 전에 미리보기 화면에서 사람이 확인한다.**
Claude는 정지 프레임은 볼 수 있지만 속도감·리듬은 판단하지 못하므로, 이 확인은 사용자에게 맡기고 메모를 받는다.
- 여는 법: `node scripts/serve.mjs <영상.html>` → 로컬 서버를 띄우고 미리보기 화면을 브라우저로 연다(크롬은 file://에서 ES 모듈을 막으므로 three.js 영상은 서버가 필요하다. 고전 `<script>`만 쓰는 영상은 파일을 바로 `index.html?studio`로 열어도 된다)
- 주소 옵션: `&q=draft|mid|final`, `&t=초`, `&audio=음악경로`. 영상 코드는 고칠 필요 없다. `template/studio.js`를 엔진이 불러온다
- 화면: 가운데 영상, 아래 타임라인(초 눈금, 샷 구간과 이름, 박·마디 눈금, 메모 표시, 반복 구간, 재생 위치)
- 화질: **초안**(표본 1개 = 블러·심도 없이 실시간) / 중간(표본 1/4) / 최종(렌더와 같음). '멈추면 최종'을 켜 두면 멈춘 프레임을 최종 화질로 다시 그린다
- 조작: Space 재생, ←/→ 1프레임, Shift+←/→ 1박, [ ] 이전·다음 샷, 1~9 샷 이동, L 지금 샷 반복, I/O 반복 구간, Q 화질, N 메모. 타임라인 끌기 = 이동, 샷 두 번 누르기 = 반복
- 메모: N으로 그 시각에 적고 '메모 복사'를 누르면 `- 00:06:10 (f190 · 03 ANATOMY · 박 12.7) 분해 뒤 너무 오래 멈춤` 꼴로 복사된다. 이것을 Claude에게 붙여 넣어 고칠 곳을 정한다
- 장면을 쓰는 쪽 약속: 서브프레임을 여러 번 그리는 곳은 표본 수를 `q(n)`으로 받는다(엔진의 `samples`는 자동). 샷에 `name`을 주면 타임라인에 보인다. `makeGrid`로 만든 마지막 격자가 박 눈금으로 쓰인다
- 배지의 fps가 30보다 낮으면 그 구간은 프레임을 건너뛰며 재생 중이다. 그때는 재생 속도를 0.5×로 낮춰 본다

## 장면 쓰는 법
```js
SHOTS.push({ a: 시작프레임, b: 끝프레임, name: '01 OPEN', draw(c, f) { ... }, hud(c, f) { ... }, o: { samples: 3, bloom: .4, vig: .45, grain: .08 } });
```
- `hud`: 모션 블러·블룸 뒤에 그려 선명하게 남는 글자·선(`fx/hud.js`). 움직이는 장면 위 작은 글자는 여기서 그린다.
- `samples`: 서브프레임 수(모션블러). 빠른 움직임만 3~5, 정적인 장면은 1(렌더 시간이 배로 는다).
- 진행률은 `seg(f, a, b)` 에 이징 `E.o3`·`E.spring` 등을 씌워 쓴다. 등장 시작·도착 프레임은 `G.N(k)` / `G.snap(f)` 로 박에 붙인다.
- 사진은 `NEED.push('id')` 후 `IMG.id` 로 쓴다(`assets/id.jpg`). 칸에 꽉 채워 그릴 때는 `cover(c, IMG.id, x, y, w, h, zoom)`.
- 글자를 음절마다 따로 움직이려면 `glyphs(str, font)`로 위치를 재서 쓴다. 웹폰트가 로딩되기 전에 재면 너비가 틀리므로 `ready()`를 쓴다.
- 효과는 직접 짜기 전에 `fx/*.js`에 있는지 먼저 본다(→ `motion-effects` 스킬). 모든 효과는 인자만으로 결정되는 순수 함수라 장면 코드에서 그대로 부르면 된다.

## 렌더
```sh
# 전체(작업기 3개)
node scripts/render.mjs page.html out/r1 30 3
# 구간만(초): 바뀐 장면만 다시 그려 기존 폴더에 덮어쓰기
T0=42 T1=95 node scripts/render.mjs page.html out/r1 30 3
# 미리 보기용으로 5프레임마다
node scripts/render.mjs page.html out/peek 30 3 5
```
환경변수: `T0 T1`(초), `W H`(기본 1920×1080), `CHROME`(경로, 없으면 OS 기본 위치 탐색), `QUALITY`(JPEG, 기본 93).
Chrome이 쓰는 포트는 자동으로 빈 것을 고르므로 렌더 여러 개를 동시에 돌려도 부딪히지 않는다. 작업기 하나가 죽으면 나머지도 멈추고 오류를 알린다.

**실전에서 배운 것**
- 메모리: 1920×1080 + 블룸 + 사진 200장이면 **16GB RAM에서 작업기 4개 이상은 메모리 부족으로 죽었다. 3개는 완주.** 작업기 하나가 Chrome 하나다.
- 속도: 장면이 무거우면 3~5fps. 8분 영상(약 14,000프레임)은 1시간 남짓.
- 백그라운드로 긴 렌더를 돌리다 죽는 일이 잦았다. **10분 안에 끝나는 구간(약 2,000프레임)씩 나눠 포그라운드로** 돌리면 끊기지 않았다. 죽으면 같은 명령을 바로 다시 돌리지 말고, 원인(메모리)부터 보고한다.
- 바뀌지 않은 구간은 이전 판 폴더에서 프레임 파일을 복사해 쓴다(f의 순수 함수라 결과가 같다).
- 폴더 이름은 판마다 새로 만든다(`out/v18_r1`, `out/v19_r1`). 지우기보다 새 폴더가 안전하다.

## 인코딩(ffmpeg)
```sh
ffmpeg -y -framerate 30 -i out/r1/f%05d.jpg -i music.wav \
  -filter_complex "[1:a]adelay=2000:all=1,afade=t=out:st=478:d=2[a]" \
  -map 0:v -map "[a]" -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p \
  -c:a aac -b:a 256k -shortest -movflags +faststart out.mp4
```
- 영상 앞에 무음 도입이 있으면 `adelay`(ms)로 음악을 민다. 이때 **영상 시각 = 음원 시각 + delay** 를 문서에 적어 둔다.
- 프레임 번호가 0이 아닌 곳에서 시작하면 `-start_number`를 준다. 여러 폴더는 `concat` 필터로 잇는다.

## 검토
렌더 후에는 반드시 `motion-review-gates` 스킬로 접촉 시트를 보고 정지 구간을 잰다. "잘 나왔다"는 프레임을 보고 말한다.
