# 모션 효과 사전

장면표에 적을 **효과 이름**과, 그 효과를 엔진마다 만드는 법. 이름은 `assets/fx-gsap.js` 의 함수 이름과 같다(`FX.maskRise` …).

- 미리보기: `assets/fx-gallery.html` (브라우저로 열기, 카드 누르면 다시 재생) · 전체 릴 `assets/fx-reel.html` (render.mjs 로 렌더, 약 2분)
- 갈래별 자세한 설명: [text.md](text.md) · [transitions.md](transitions.md) · [camera.md](camera.md) · [graphics.md](graphics.md)
- 다른 엔진으로 옮기는 법(Remotion·캔버스·FFmpeg): [porting.md](porting.md)

## 1. 고르는 법

**목적 → 톤 → 강도** 순서로 고른다.

| 목적 | 차분·감성 | 깔끔·정보 | 강렬·임팩트 | 귀여움·유머 |
|---|---|---|---|---|
| 제목·오프닝 | spacing · fadeUp · letterbox | maskRise · slice | shock · assemble · stamp | jellyPop · popBounce |
| 자막·가사 한 줄 | fadeUp · typewriter | maskRise · flip3d | punch · stack | springDrop · popBounce |
| 핵심어 강조 | highlight | ribbon · highlight | stamp · punch + punchIn | sticker · rubber |
| 숫자·통계 | count | count + bar | count + punchIn | count + sticker |
| 장면 넘기기 | crossfade · iris | wipe · push · slideOver | whipPan · zoomThrough · glitchCut | flipCard · iris |
| 사진 보여 주기 | kenBurns · dollyIn | kenBurns · panels | punchIn · shake | panels · sticker |
| 끝내기 | out · crossfade | out | explode · impact | particles(confetti) |
| 분위기 깔기 | particles(float) · parallax | tilt3d | speedLines | particles(burst) |

### 강도 예산 (실제 피드백에서)
- **한 장면에 강한 효과 1~2개.** 강한 것: stamp · shock · glitch · glitchCut · impact · explode · speedLines · shake.
- **짧은 낱말(2~8자)에 강한 효과, 긴 문장엔 부드러운 효과**(fadeUp · maskRise · typewriter).
- **impact·glitch 는 영상 하나에 1~2번.** 번쩍임은 광과민 주의 — 초당 3번 넘게 번쩍이지 않는다.
- 같은 효과를 연달아 3번 넘게 쓰지 않는다. 등장은 다양하게, 퇴장은 한 가지로 통일하면 정돈돼 보인다.
- 박자 영상: **사건(등장·전환·punchIn)만 박에** 맞춘다. 상시 들썩임 금지 → `../beat-sync.md`.
- 화면이 완전히 멈추는 구간을 만들지 않는다: 글자가 다 나온 뒤에도 kenBurns·particles(float)·parallax 로 미세하게 움직인다.

## 2. 전체 목록

엔진 열: **G** = `fx-gsap.js` 에 있음(HyperFrames·HTML 그대로) · **R** = Remotion 레시피 있음 · **C** = 캔버스(MO/cine) 레시피 있음 · **F** = FFmpeg 만으로 가능

### 텍스트 등장·퇴장 — [text.md](text.md)
| 효과 | 한 줄 | 쓸 때 | 피할 때 | 엔진 |
|---|---|---|---|---|
| fadeUp | 살짝 올라오며 나타남 | 기본값, 긴 문장, 부제 | 오프닝 첫 장면(심심함) | G R C F |
| maskRise | 줄 상자 아래에서 솟음 | 제목·자막의 정석 | 한 글자짜리 | G R C |
| typewriter | 한 글자씩 | 대사·인용·채팅 | 빠른 박자 | G R C |
| popBounce | 글자마다 튀어나옴 | 귀여운 톤, 짧은 말 | 진지한 내용 | G R C |
| jellyPop | 젤리처럼 눌렸다 튐 | 감탄사(짜잔!) | 긴 문장 | G R C |
| springDrop | 위에서 떨어져 출렁 | 리듬감, 키즈 | 차분한 톤 | G R C |
| stamp | 도장 쾅 | 결론·확정 한 단어 | 연달아 여러 번 | G R C |
| punch | 글자마다 박힘 | 박자 강조, 구호 | 6자 넘는 말 | G R C |
| shock | 충격파 링과 함께 | 오프닝 한 방 | 정보 전달 | G R C |
| spacing | 자간이 모이며 또렷 | 시네마틱 타이틀(영문) | 긴 한글 | G R C |
| flip3d | 글자가 3D 로 넘어옴 | 정보 전환, 리스트 | 아주 큰 글자 | G R C |
| splitHalves | 위·아래 반쪽이 엇갈려 합쳐짐 | 스타일리시 타이틀 | 작은 글자 | G R C |
| slice | 사선으로 베어 나타남 | 스포츠·액션 | 감성 | G R C |
| scan | 스캔선이 훑으며 인쇄 | 테크·SF·HUD | 따뜻한 톤 | G R C |
| decode | 무작위 글자가 풀림 | 비밀·공개·해킹 | 긴 한글 문장 | G R C |
| glitch | RGB 분리 + 찢김 | 오류·전환 순간 | 0.6초 넘게 | G R C F |
| assemble | 흩어진 글자가 모임 | 오프닝, 로고 | 빠른 컷 | G R C |
| explode | 글자가 폭발 | 장면 끝내기 | 다음 장면이 차분할 때 | G R C |
| rubber | 고무줄처럼 늘었다 복원 | 유머 | 진지 | G R C |
| neon | 네온 깜빡이며 켜짐 | 밤·클럽·레트로 | 밝은 배경 | G R C |
| flash | 하얗게 번쩍이며 등장 | 전환 직후 | 연달아 | G R C F |
| highlight | 형광펜 밑줄 | 핵심어 | 제목 전체 | G R C |
| ribbon | 색 띠가 지나가며 공개 | 에디토리얼·잡지 | 배경과 띠 색이 비슷할 때 | G R C |
| count | 숫자 카운트업 | 성과·통계 | 숫자가 작을 때(3 → 5) | G R C |
| swap | 문구가 빠지고 새 문구 | 리스트, 변화(어제→오늘) | 긴 문장 | G R C |
| stack | 박마다 한 줄씩 쌓기 | 가사·나열 | 4줄 넘게 | G R C |
| out | 위로 빠지며 퇴장 | 모든 퇴장의 기본 | — | G R C F |

### 장면 전환 — [transitions.md](transitions.md)
| 효과 | 한 줄 | 쓸 때 | 엔진 |
|---|---|---|---|
| crossfade | 겹쳐 사라짐 | 감성·시간 경과 | G R C F(`xfade=fade`) |
| push | B 가 A 를 밀어냄 | 순서·다음 | G R C F(`slideleft`) |
| slideOver | B 가 덮고 A 는 뒤로 | 카드 넘김, 앱 화면 | G R C F(`coverup`) |
| wipe | 한쪽에서 닦아냄 | 깔끔한 정보 전환 | G R C F(`wipeleft`) |
| iris | 원이 열림 | 시선 집중·레트로 | G R C F(`circleopen`) |
| zoomThrough | 앞으로 뚫고 들어감 | 몰입·속도 | G R C F(`zoomin`) |
| flipCard | 카드 뒤집기 | 비교·반전 | G R C |
| whipPan | 휙 패닝 + 흐림 | 빠른 장면 넘김 | G R C F(`hblur`+`slideleft`) |
| glitchCut | 지직거리며 컷 | 테크·충격 | G R C F(`pixelize`) |
| letterbox | 검은 띠가 열림/닫힘 | 영화 시작·끝 | G R C F(`drawbox`) |
| (캔버스 전용) clockWipe · cube | 시계 방향 닦기 · 큐브 회전 | 시간 흐름 · 3D 전환 | C (`MO.transition`) F(`radial`) |

### 카메라 — [camera.md](camera.md)
| 효과 | 한 줄 | 쓸 때 | 엔진 |
|---|---|---|---|
| kenBurns | 천천히 확대·이동 | 사진은 거의 항상 | G R C F(`zoompan`) |
| punchIn | 박에 툭 확대 | 강조 순간, 박자 | G R C F |
| shake | 감쇠 흔들림 | 충격·폭발 | G R C F(`crop` 흔들기) |
| parallax | 층마다 다른 속도 | 깊이감, 풍경 | G R C |
| dollyIn | 층마다 다르게 확대 | 2.5D 밀고 들어가기 | G R C |
| tilt3d | 카드가 3D 로 기울며 흔들 | 제품·UI 화면 | G R C |
| (캔버스) camPath | 큰 세계를 카메라가 날아다님 | 키네틱 가사, 모션코믹 | C (cine.js `camAt`·`layer`) |

### 그래픽·장식 — [graphics.md](graphics.md)
| 효과 | 한 줄 | 쓸 때 | 엔진 |
|---|---|---|---|
| drawStroke | 선이 그려짐 | 서명·지도 경로·손글씨·도형 | G R C |
| bar | 막대가 자람 | 통계·비교 | G R C |
| lowerThird | 이름표 자막 | 인터뷰·발표자 | G R C F(`drawtext`) |
| sticker | 스티커 붙이기 | 귀여운 강조, NEW | G R C |
| particles (confetti·float·burst) | 색종이·떠오르는 빛·터짐 | 축하·감성 밤·성공 | G R C |
| speedLines | 만화 집중선 | 놀람·등장 | G R C |
| impact | 반전 번쩍 + 흔들 | 한 방(1~2번만) | G R C F(`negate`) |
| panels | 만화 컷 차례로 열기 | 모션코믹, 사진 여러 장 | G R C |
| (캔버스) bloom · grain · motionBlur · flare · beam · dust | 빛 번짐·필름 입자·잔상·렌즈 플레어 | 시네마틱 질감 | C (cine.js `post`·`flare`·`beam`·`dust`) |

## 3. HyperFrames 에서 쓰는 법
```html
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<script src="assets/fx-gsap.js"></script>   <!-- 작업 폴더 assets/ 로 복사 -->
<script>
  const tl = gsap.timeline({ paused: true });
  let t = FX.maskRise(tl, '#title', 0.3);          // 돌려준 값 = 끝나는 초
  FX.highlight(tl, '#key', t + 0.2);
  FX.iris(tl, '#s1', '#s2', 3.0, { x: 540, y: 900 });
  window.__timelines = { main: tl };
</script>
```
- 장면(`#s1`,`#s2`)은 같은 자리에 겹쳐 두고, 들어올 장면은 `visibility:hidden` 으로 시작.
- 효과를 거는 순간 대상이 `display:none` 이면 안 된다 → 숨김은 `opacity:0`.
- 글자를 나누는 효과(maskRise·popBounce 등)는 같은 요소에 두 번 걸어도 한 번만 나눈다. 다시 쓰려면 `FX.reset(el)`.
- 무작위는 `FX.hash(i, seed)` 로 — 같은 프레임은 언제나 같은 그림.
