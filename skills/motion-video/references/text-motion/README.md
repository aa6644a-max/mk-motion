# motion-text-kit

SNS(Threads)에 공개된 모션그래픽 게시물 2개의 연출 구조를 분석해서 **HTML 슬라이드에 바로 쓰는 텍스트 모션 라이브러리**로 정리한 것. 의존성 없음(Web Animations API), 오프라인 동작.

## 구성
| 파일 | 용도 |
|---|---|
| `assets/motion-kit.js` | 효과 19개 + `play` / `auto` / `reset` API. 단독 파일, CSS 자동 주입 |
| `assets/demo.html` | 전체 효과 갤러리. 로컬 서버로 열기: `python -m http.server 8765 --bind 127.0.0.1` 후 `http://127.0.0.1:8765/demo.html` |
| `references/text-motion/opening48-analysis.md` | "オープニング48選" 분석 + 48개 효과 → 구현 매핑 + 설계 규칙 |
| `references/text-motion/kit-tutorial-analysis.md` | 64초 튜토리얼 영상 타임라인 분석 + 발표에 가져올 기법 |
| `references/text-motion/deck-integration.md`(로컬 전용) | 성과공유회 덱(`youth-challenge-showcase`)에 붙이는 5단계 + 장면별 효과 추천 |

## 사용법
```html
<script src="motion-kit.js"></script>
<h1><span data-fx="stamp" data-fx-delay="300">수료 완료.</span></h1>
<script>MotionKit.auto(document)</script>   <!-- [data-fx] 전부 재생 -->
```
```js
MotionKit.play('#title', 'shock');                         // 한 요소
MotionKit.play(el, 'swap', { to: '하고 싶은 일' });          // 문구 교체
MotionKit.play(el, 'count', { to: 24537, suffix: '회' });   // 카운트업
MotionKit.reset(sceneEl);                                  // 취소 + 원문 복원
MotionKit.effects                                          // 효과 이름 목록
```
옵션: `duration`, `stagger`, `text`(문구 덮어쓰기), `color`, `static`. 강조색은 CSS `--mk-accent`.
`prefers-reduced-motion` 또는 URL `?static`이면 애니메이션 없이 최종 상태.

## 효과 선택 가이드 (역할 기준)
- **충격/강조**: `shock`, `stamp`, `punch`, `flash`, `collage`(종이 조각 콜라주 · 오프닝용, 옵션 `deco`/`caption`/`offset`/`exit`)
- **전환/정보**: `scan`, `decode`, `mask`, `split`, `slice`, `ribbon`
- **감성/차분**: `spacing`, `neon`
- **가벼움/리듬**: `pop`, `spring`, `flip`, `assemble`
- **상황 꺾임**: `glitch`
- **핵심 키워드 뒤집기**: `swap` (예: 해야만 → 하고 싶은 일)
- **숫자**: `count`

## 규칙
1. 한 장면에 효과 1~2개. 짧은 단어(2~8자)에 강한 효과, 긴 문장은 `mask`/`spacing`.
2. 등장 후 읽는 시간(정지) 확보. 발표용은 자동 재생·자동 넘김 없이 발표자가 넘긴다.
3. 팔레트는 배경 + 흰/검정 + 포인트 1색. 포인트는 키워드에만.
4. 새 효과를 추가할 땐 `E.이름 = (el, 텍스트, 옵션) => Promise` 형태로 `motion-kit.js`에 넣고 `assets/demo.html`의 `SAMPLE`에 샘플을 등록.
5. 검증은 **실제 크롬**에서. 헤드리스 캡처는 애니메이션 시간이 진행되지 않아 최종 상태를 확인할 수 없음.

## 한계
- 분석은 영상에서 뽑은 프레임(0.6초/2.7초 간격)에 근거함. 소리·정확한 이징은 확인 못 함.
- 48개 중 구현한 건 텍스트 중심 19개. 3D·액체·파티클류는 `references/text-motion/opening48-analysis.md`의 ◻ 표시 참고.
- 분석 대상은 연출 기법이며 원본 영상·이미지·문구를 복제하지 않는다. 판매용 CTA/긴급 연출은 발표에 쓰지 않는다.

## 테마 색 지정 (CSS 변수)
collage 효과의 조각 색·장식 색은 CSS 변수로 바꾼다 (기본값은 빨강/검정/노랑/아이보리).
`--mk-pal: "배경,글자|배경,글자|…"`, `--mk-halftone`, `--mk-h1`/`--mk-h2`(해저드 테이프 두 색), `--mk-circle`, `--mk-star`, `--mk-tape`, `--mk-accent`.
