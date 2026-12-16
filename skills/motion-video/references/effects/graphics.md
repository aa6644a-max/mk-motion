# 그래픽·장식·질감

| 효과 | 원리 | 호출·옵션 | 쓸 때 |
|---|---|---|---|
| drawStroke | SVG path `stroke-dasharray = 길이`, `dashoffset` 길이→0 | `FX.drawStroke(tl,'path',at,{dur,each})` | 서명·지도 경로·밑줄·손그림 |
| bar | scaleX 0→값 (왼쪽 원점) `power3.out` | `{to:0~1}` 여러 개면 0.2s 간격 | 통계 비교. `count` 와 같이 |
| lowerThird | 상자 `clip-path` 왼→오 열림 + 안의 줄들 x -40→0 차례로 | `FX.lowerThird(tl,'#box',at)` | 인터뷰 이름표. 4~5초 뒤 `out` |
| sticker | scale 0→1, 회전 (rot-40)→rot `back.out(2.5)` | `{rot}` | NEW!·말풍선·이모지 |
| particles | 시드 고정 n개 생성. confetti=위에서 회전 낙하, float=아래서 천천히 상승, burst=가운데서 퍼졌다 사라짐 | `{n,kind,dur,colors,size,seed}` | 축하·밤 분위기·성공 |
| speedLines | conic-gradient 로 방사선 n개 + 가운데 뚫린 radial 마스크, 번쩍 사라짐 | `FX.speedLines(tl,무대,at,{dur,color,n})` | 놀람·등장(만화) |
| impact | 2프레임 `invert+contrast` + 0.35s shake | `FX.impact(tl,무대,at)` | 한 방. **영상당 1~2번, 광과민 주의** |
| panels | 칸마다 다른 방향 `clip-path inset` 열림, 0.35s 간격 | `FX.panels(tl,칸들,at,{each})` | 모션코믹, 사진 3~5장 한 화면 |

## 만화·콜라주 (흑백 만화 에디토리얼 톤)
- **칸 나누기**: CSS grid + 굵은 검정 테두리(8~12px) + 칸 사이 흰 틈. 칸 하나를 약간 기울이면(rotate 1~2°) 손맛.
- **칸 안 움직임**: 칸마다 `kenBurns` 방향을 다르게. 핵심 칸에만 `speedLines`.
- **말풍선**: `sticker` 로 등장 → 안의 대사 `typewriter`.
- **효과음 글자(쾅! 헉!)**: `stamp` 또는 `punch` + 외곽선(`-webkit-text-stroke` 8px 검정) + 기울기.
- **캐릭터(마스코트)**: 새로 그리지 말고 이미 가진 투명 포즈·애니메이션 시트가 있으면 먼저 쓴다. 시트는 프레임 번호 = `floor(t*fps) % n` 으로 넘기면 seek 해도 같다.

## 빛·질감 (캔버스 엔진이 가장 잘함)
| 효과 | 캔버스(cine.js / 엔진) | HTML 근사 |
|---|---|---|
| 블룸(빛 번짐) | `post(t,{bloom:.55})` (cine.js) | 같은 요소 복제 + `filter: blur(30px) brightness(1.5)` + `mix-blend-mode: screen` |
| 필름 그레인 | `post()` 안의 그레인(24fps 마다 시드 바뀜) | 노이즈 PNG 를 `background-position` 을 hash 로 프레임마다 이동 |
| 비네트 | `post(t,{vig:.55})` | `radial-gradient(transparent 55%, rgba(0,0,0,.6))` 덮개 |
| 모션 블러 | 엔진 서브프레임 누적 | 움직이는 방향 `filter: blur()` 짧게(whipPan 처럼) |
| 렌즈 플레어·빛줄기·먼지 | `flare`·`beam`·`dust`·`stars` | particles(float) + radial-gradient 원 |
| 라이트 리크 | 큰 주황 radial 을 `screen` 으로 천천히 이동 | 같음 |
FFmpeg 로 마지막에 입힐 수도 있다: 그레인 `noise=alls=12:allf=t`, 비네트 `vignette=PI/5`, 블룸 근사 `split[a][b];[b]gblur=sigma=20[g];[a][g]blend=all_mode=screen:all_opacity=0.4`.

## 배경 깔개 (화면이 멈추지 않게)
- 천천히 도는 그라디언트(`background-position` 이동), float 입자 20~30개, 아주 느린 kenBurns.
- 박자 영상: 배경은 박에 반응하지 않는다. 반응은 전경의 사건만(`../beat-sync.md`).
