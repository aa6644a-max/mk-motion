# 참고한 공개 저장소와 라이선스

이 효과 모음의 **코드는 모두 새로 쓴 것**이다(HTML Canvas 2D, 프레임 번호의 순수 함수). 아래 저장소에서는 효과의 이름·움직임의 원리·수치만 참고했고, 코드를 옮겨 오지 않았다.
허용 라이선스가 아닌 저장소는 따로 표시했다. 그런 저장소의 코드는 이 저장소에 넣지 않으며, 앞으로도 넣지 않는다.

조사한 날: 2026-12-08. 별 수와 라이선스는 그날 기준이다.

## 문서에서 쓰는 약칭

| 약칭 | 저장소 | 라이선스 | 참고한 것 |
|---|---|---|---|
| 실전 | 이 저장소의 바탕이 된 행사 영상 작업(비공개) | — | 사진 카드·쌓임·벽돌 벽·회전목마·원테이크 전환·씨앗 공·장 제목 연출, 클라이언트 피드백 |
| BM | bangtutorial/bang-motion | MIT | 글자 방향 흐림 등장, 강조 도형 목록, 물건이 이어 주는 전환 목록, 배경 움직임 목록 |
| KT | iart-ai/kinetic-typography-skills | MIT | 줄 마스크 등장, 흐림 등장, 스태거 범위 |
| MDS | iart-ai/motion-design-skills | MIT | 이징·길이·스태거 표, 카메라 이동 수치, 박자 편집 규칙 |
| EFC | kiselas/every-frame-is-code | MIT | `draw(ctx, t)` 순수 함수 구조, 상태 없는 파티클, 전환 수치, 접촉 시트 검토 |
| OT | feitangyuan/onetake | **PolyForm Noncommercial 1.0.0 (비상업)** | 원테이크 원칙(경계에서 무엇인가 살아남는다), 이징 비교 기준. **수치·개념만 참고, 코드 미사용** |
| VOCA | EGSECDA/vocaloid-style-mv-pipeline | MIT | 가사 영상 글자 크기 체계, 박자·가사 시차 규칙, 번쩍임 안전 기준 |
| APPLE | IskakovDamir/apple-motion | MIT | 애플 영상 실측값(등장 길이, 머무는 시간, 배치 비율) |
| OPUS | GovinduSasanka/opus-motion-library | MIT | 글자 효과 이름과 기본값(노래방 채움, 스플릿 플랩, 낱말 교체 등) |
| GW | thetarnav/glitched-writer | MIT | 글자 뒤섞임 단계·간격, "글 자체에서 뽑은 글자로 뒤섞기" |
| TEGAKI | gkurt/tegaki | MIT | 손글씨 획 속도와 쉼, 획 끝 가늘어짐 |
| TXL | jschr/textillate (묶인 animate.css 2012년 판, MIT) | MIT | 주의 끌기 반복 동작의 각도·거리 |
| TXF | MAGGIx1404/Textify-js | MIT | 글자·낱말·줄 스태거 기본값 |
| SPL | shshaw/Splitting | MIT | 글자 나누기는 음절(grapheme) 단위로 |
| CODROPS | marioecg/codrops-kinetic-typo | MIT | 반복 글자를 무늬로 흘리기 |
| GLT | gl-transitions/gl-transitions | MIT (셰이더 2개는 BSD) | 전환의 분류와 기본 수치. 캔버스 2D로 되는 것만 새로 구현 |
| MOJS | mojs/mojs | MIT | 버스트·스윌의 기본값과 각도 규칙 |
| ANIME | juliangarnier/anime | MIT | 스태거 분포(가운데·격자 거리), 이징 계열 공식 |
| MC | motion-canvas/motion-canvas | MIT | 장면 전환(밀기·확대)의 시간 창, 스프링 성격 구분 |
| HF | heygen-com/hyperframes | Apache-2.0 | 전환 블록의 시간 배분, "도착하면 멈춘다·겹쳐서 이어진다" 규칙 |
| PV | DanteAlighieri13210914/pv-tool | **자체 비상업 라이선스** | 글자 배치 방식의 개념만 참고. **코드 미사용** |
| TYPEX | pablostanley/typexperiments | **라이선스 없음(모든 권리 보유)** | 효과 이름만 참고. **코드 미사용** |
| REM | remotion-dev/remotion | **Remotion License (조건부 무료)** | 전환 종류의 이름과 스프링 기본값만 참고. **코드 미사용** |
| EA | effect-atlas/effect-atlas | **Effect Atlas License 1.0 (오픈소스 아님, 다른 틀로 다시 쓴 것도 제한)** | **참고하지 않음.** 조사만 하고 효과를 옮기지 않았다 |

## 수식의 출처

- 이징(거듭제곱·사인·지수·원·back·elastic·bounce)은 널리 쓰이는 공개 공식이다(Robert Penner의 이징 방정식 계열).
- `spr(t, zeta, omega)`는 감쇠 조화 진동자의 닫힌 해다.
- `E.bez`는 CSS `cubic-bezier`와 같은 3차 베지에 곡선을 이분법으로 푼다.

## 함께 쓰면 좋은 공개 스킬 (이 저장소에 포함하지 않음)

연출 아이디어나 다른 렌더 방식이 필요하면 각 원작 저장소에서 설치한다. 라이선스는 설치 전에 직접 확인한다.

- Remotion 기반: `cinetic`, `remotion` 공식 스킬
- GSAP·DOM 기반: `motionmaxxing`, `bang-motion`, `hyperframes`
- 레퍼런스 영상 분석·복제: `reanimate`
- 모션 원리: LottieFiles `motion-design`, `iart-ai/motion-design-skills`
- 캔버스 순수 함수 방식의 다른 구현: `kiselas/every-frame-is-code`

## 이 저장소를 고칠 때 지킬 것

- 다른 저장소의 코드를 가져올 때는 라이선스가 MIT·Apache-2.0·BSD·ISC인지 먼저 확인하고, 가져왔다면 이 문서에 파일 단위로 적는다.
- 비상업·조건부·라이선스 없음 저장소의 코드는 가져오지 않는다. "다른 틀로 다시 쓴 것"까지 제한하는 라이선스(EA)는 효과 자체도 옮기지 않는다.
- 행사·클라이언트 자료(사진, 이름, 문구)는 예시에 쓰지 않는다. 갤러리의 사진은 `harness.js`가 그리는 절차적 그림이다.
