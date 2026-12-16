# 글꼴 고르기

## 준비
```bash
node scripts/get_fonts.mjs          # 24종 모두(약 97MB, 처음 한 번). 저장소에는 넣지 않는다(.gitignore)
node scripts/get_fonts.mjs PT HAHM  # 고른 것만
```
`template/fonts/files/`에 받고 `template/fonts/fonts.css`를 만든다. 견본은 `template/gallery/fonts.html`
(`node scripts/render.mjs template/gallery/fonts.html out/fonts 30 1` → `out/fonts/f00000.jpg` 한 장).
모두 SIL OFL 1.1이라 상업 영상에 무료로 쓸 수 있다. 라이선스 원문은 `files/licenses/`.

영상 페이지에서:
```html
<link rel="stylesheet" href="../../template/fonts/fonts.css">   <!-- 페이지 위치에 맞춘 상대 경로 -->
```
```js
c.font = '700 120px HAHM';                       // 이름은 별칭(alias)
ready(['700 120px HAHM', '300 40px PT']);        // 쓰는 굵기를 모두 넣어야 렌더 전에 불러온다
```
영상을 납품 폴더로 옮길 때는 쓴 글꼴 파일과 라이선스를 그 폴더에 복사한다(예제 lens-ad처럼).

## 목록 (별칭 · 굵기)
| 별칭 | 글꼴 | 굵기 | 느낌 |
|---|---|---|---|
| PT | Pretendard | 100–900 | 깔끔한 기본 고딕. 앱·기업·정보 |
| NSANS | Noto Sans KR | 100–900 | 중립. 공공기관·긴 자막 |
| PLEXKR | IBM Plex Sans KR | 400·700 | 단단한 기술 느낌 제목 |
| DODUM | Gowun Dodum | 400 | 부드러운 고딕. 복지·생활 |
| NSERIF | Noto Serif KR | 200–900 | 격식 명조. 다큐·시상식 |
| HAHM | Hahmlet | 100–900 | 대비 강한 현대 명조. 시네마틱 제목 |
| MYEONGJO | Nanum Myeongjo | 400·700·800 | 전통·감성·회고 (굵기 차이가 작다) |
| GOWUN | Gowun Batang | 400·700 | 따뜻한 명조. 식전영상 내레이션·편지 (굵기 차이가 작다) |
| SONG | Song Myung | 400 | 붓맛. 한국적·역사 |
| BLACKHAN | Black Han Sans | 400(아주 굵음) | 스포츠·임팩트 |
| DOHYEON | Do Hyeon | 400 | 네모·레트로·간판 |
| JUA | Jua | 400 | 둥글고 귀여움. 어린이·캐릭터 |
| PEN | Nanum Pen Script | 400 | 손글씨 메모·일기 |
| GAEGU | Gaegu | 400·700 | 아이 손글씨·말풍선 |
| INTER | Inter | 100–900 | UI·숫자 |
| OUTFIT | Outfit | 100–900 | 기하 고딕. 로고·테크 |
| SPACE | Space Grotesk | 300–700 | 개성 있는 테크 고딕 |
| SYNE | Syne | 400–800 | 굵을수록 넓어짐. 전시·패션 |
| BEBAS | Bebas Neue | 400(대문자) | 좁은 포스터 대문자 |
| ANTON | Anton | 400 | 굵고 좁음. 임팩트 키네틱 |
| PLAYFAIR | Playfair Display | 400–900, 기울임 | 고급·패션·시상식 |
| INSTR | Instrument Serif | 400, 기울임 | 가는 에디토리얼 세리프 |
| DMSERIF | DM Serif Display | 400 | 굵은 세리프 제목 |
| JBM | JetBrains Mono | 100–800 | 코드·숫자·타이머 |

라틴 글꼴에는 한글이 없다 → 한글이 섞이면 한글 글꼴로 그린다(섞어 쓰면 대체 글꼴이 나온다).

## 짝 맞추기 (영상 종류별 출발점)
| 영상 | 큰 제목 | 본문·자막 | 숫자·작은 글 |
|---|---|---|---|
| 앱·웹 소개, 테크 | PT 700 + PT 100 (굵은 줄 + 아주 얇은 줄) | PT 400 | INTER / JBM |
| 제품 광고(고급) | HAHM 700 또는 PLAYFAIR | PT 300 | INSTR 기울임 |
| 시상식·송년회·행사 오프닝 | NSERIF 900 / PLAYFAIR 900 | NSERIF 300 | OUTFIT 300 넓은 자간 |
| 감성·회고·추모·편지 | GOWUN / MYEONGJO | GOWUN 400 | PT 300 |
| 스포츠·임팩트 키네틱 | BLACKHAN / ANTON / BEBAS | PT 600 | JBM |
| 어린이·캐릭터·복지 | JUA | DODUM | GAEGU |
| 브이로그·일상·메모 느낌 | PEN 큰 글자 | DODUM / PT 400 | PEN |
| 전시·아트·패션 | SYNE 800 / INSTR | PT 200 | SPACE |

규칙:
- 한 영상에 글꼴 **두 가지**(많아야 세 가지). 차이는 같은 글꼴의 굵기 대비로 먼저 만든다.
- 키네틱 타이포의 큰 글자는 **아주 굵게 vs 아주 얇게**(700–900 vs 100–200)가 가장 강하다. 굵기가 한 가지뿐인 글꼴(BLACKHAN, JUA, PEN 등)은 이 대비를 못 하므로 다른 글꼴과 짝짓는다.
- 명조는 작게 쓰면 가로획이 사라진다 → 1080p에서 자막은 32px 이상, 블룸이 강하면 300 이상.
- 손글씨·장식 글꼴은 짧은 한 줄에만. 긴 자막에 쓰면 읽기 시간이 늘어난다.
