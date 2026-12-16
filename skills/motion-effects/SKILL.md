---
name: motion-effects
description: 모션그래픽·키네틱 타이포 효과 모음(HTML 캔버스, 프레임 순수 함수). 글자 효과 TX, 사진 연출 PH, 전환·카메라 TR/CAM, 소품·파티클·배경 PR/BGX 200여 종과 시간·이징·스태거 규칙. canvas-film-engine의 template/fx/*.js를 쓴다. Use when choosing or implementing motion graphics effects, kinetic typography, text animation, photo slideshow motion, scene transitions, one-take transitions, camera moves, particles, confetti, backgrounds — 키네틱 타이포, 글자 애니메이션, 사진 연출, 장면 전환, 원테이크, 파티클.
license: MIT
---

# motion-effects

`canvas-film-engine` 스킬과 함께 설치해야 한다. 코드는 `canvas-film-engine/template/fx/`에 있다.

| 무엇 | 파일 | 전역 | 목록·수치 |
|---|---|---|---|
| 글자(등장·퇴장·강조·자막·숫자·노래방) | `fx/text.js` | `TX` | [references/text.md](references/text.md) |
| 사진(카드·등장·켄번즈·배치·모자이크) | `fx/photo.js` | `PH` | [references/photo.md](references/photo.md) |
| 장면 전환·원테이크·카메라 | `fx/transition.js` | `TR`, `CAM` | [references/transition.md](references/transition.md) |
| 공·파티클·그려지는 선·자연 소품·배경 | `fx/props.js` | `PR`, `BGX` | [references/props.md](references/props.md) |
| 길이·이징·스태거·박자 규칙 | — | — | [references/timing.md](references/timing.md) |
| 참고 저장소와 라이선스 | — | — | [references/sources.md](references/sources.md) |

## Prompt Motion 참고하기

원본 영상이나 프롬프트에서 연출을 고를 때 [Prompt Motion 전체 248개 목록](references/prompt-motion.md)을 검색한다. 목록의 Canvas 예제와 적용 순서를 따라 효과를 조합한다. 외부 스킬이 붙은 항목이면 목록에 나온 설치 경로에서 해당 `SKILL.md`를 열어 실행 환경과 작업 절차를 확인한다.

## 쓰는 순서
1. `references/timing.md`로 길이와 곡선을 정한다.
2. 해당 references 표에서 효과를 고른다. 눈으로 고르려면 `template/gallery/<text|photo|transition|props>.html?preview`를 브라우저에서 연다.
3. 장면 HTML에 `engine.js` 다음으로 필요한 `fx/*.js`만 `<script>`로 넣고 부른다. 모든 효과는 인자(프레임 f, 시작 a0 또는 진행률 p)만으로 결정된다.
4. 렌더 후 `motion-review-gates`로 검토한다.
