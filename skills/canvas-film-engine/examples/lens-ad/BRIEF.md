# 예제: BITGYEOL 35 — 15초 3D 제품 광고

가상의 렌즈 브랜드 '빛결(BITGYEOL)'의 35mm F1.4 렌즈 광고. 실제 회사·제품과 관계없다.
화면은 전부 코드다(렌즈 모델·빛·카메라·글자). 소리는 아직 없다.

## 연출 지시서
- 색: 무광 검정과 흑백만. **호박색은 빛으로만** 나온다(앞 테두리 빛 고리, 바닥 빛 웅덩이, 보케).
- 카메라: 정지 장면 없음. 샷마다 빠르게 출발해 오래 미끄러진다(`ramp`).
- 피사계 심도와 모션 블러는 진짜로: 한 프레임을 16~48번 그려 평균한다(`film3d.js`).
- 컷은 모두 박 위(120 BPM, 1박 = 15프레임). 숫자는 반 박마다 넘어간다.
- 그래픽: 가는 선, 작은 고정폭 글자(Cascadia Mono), 크고 얇은 숫자(Pretendard Thin), 한글 설명(Pretendard Light). 설명선은 물체에 붙어 다닌다.

## 샷 목록 (30fps)
| 샷 | 프레임 | 박 | 내용 |
|---|---|---|---|
| 01 FRONT ELEMENT | 0–75 | 0–5 | 어둠 속 앞 렌즈. 빛 고리가 깜빡이며 켜지고 초점이 맞아 들어온다. "빛을 모으는 방법" |
| 02 FOCUS | 75–150 | 5–10 | 몸통 옆을 훑는다. 초점 링이 돌고 거리 숫자 0.30 → ∞ |
| 03 ANATOMY | 150–240 | 10–16 | 박 11에 부품 15개가 축을 따라 갈라진다. 이름표 5개, "11매 / 8군" |
| 04 APERTURE | 240–315 | 16–21 | 정면. 조리개 9매가 반 박마다 한 단씩 f/1.4 → f/16 |
| 05 FORM | 315–375 | 21–25 | 광택 검정 바닥 위. 치수선 Ø72 mm·92 mm, 425 g |
| 06 PACK SHOT | 375–450 | 25–30 | 로고 '빛결', "어둠 속에서, 더 선명하게." 검은 화면으로 끝 |

## 실행 (canvas-film-engine 폴더에서)
```sh
node scripts/serve.mjs examples/lens-ad/index.html                       # 미리보기 화면
node scripts/render.mjs examples/lens-ad/index.html out/lens 30 3         # 최종 렌더(약 15~20분)
ffmpeg -framerate 30 -i out/lens/f%05d.jpg -c:v libx264 -crf 15 -pix_fmt yuv420p out/lens.mp4
python ../motion-review-gates/scripts/still_runs.py out/lens               # 정지 구간 측정
```

## 알려진 약점 (v1 측정)
- 거의 멈춘 구간 3곳: 6~8초(분해 뒤), 10.8~12.5초(형태), 13.3~14.6초(팩샷). 다음 수정 1순위.
- 02 FOCUS는 접사라 몸통이 어둡다.
- 소리 없음.

## 글꼴
`fonts/`의 Pretendard(Thin·Light·SemiBold)와 Cascadia Mono는 SIL Open Font License 1.1 — 같은 폴더의 OFL-*.txt.
