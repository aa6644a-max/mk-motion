# 카메라

카메라 효과는 **장면을 감싼 상자**에 건다(글자와 배경을 같이 움직이려면 둘 다 그 상자 안에).

| 효과 | 원리 | 호출·옵션 | 쓸 때 |
|---|---|---|---|
| kenBurns | scale 1→1.12, x·y 살짝, **`ease:none`**(일정 속도) | `FX.kenBurns(tl,'#photo',0,{dur,to,x,y})` | 사진은 거의 항상. 멈춘 화면 방지 |
| punchIn | scale 1→1.12 0.18s `expo.out` → 1 로 0.4s | `{amount,dur,hold}` | 박·강조 순간. 박 위치 = at |
| shake | 값 잡음(hash 보간) × 진폭 감쇠(1-p), CSS `translate`·`rotate` 로 (transform 과 충돌 안 함) | `{dur,amp,freq}` | 충격·쿵. amp 10~30px |
| parallax | 층마다 `data-depth` × 거리만큼 x 이동 | `FX.parallax(tl,층들,at,{dur,dist})` | 풍경·도시, 깊이감 |
| dollyIn | 층마다 `1 + amount × depth` 로 확대 | `{dur,amount}` | 사진 한 장을 2.5D 로(배경/인물 분리 후) |
| tilt3d | rotateY -deg→deg, rotateX 반대로, `sine.inOut` | `{dur,deg}` | 제품·앱 화면·카드 |

## 엔진별
- **Remotion**: `interpolate(frame,[0,dur],[1,1.12])` 를 `transform: scale()` 에. shake 는 `noise2D('seed', frame*0.3, 0)` (`@remotion/noise`) × 감쇠.
- **캔버스**: `MO.cam`·`MO.camPath`·`MO.shake(t, amount, freq, seed)` / 큰 세계를 날아다니는 키네틱 가사는 `camAt(keys,t)` + `layer(pf, draw)` — pf 0 = 무한 원경, 1 = 주인공 면, >1 = 전경. 예시는 surges 작업물(`canvas-film-engine` 스킬).
- **FFmpeg**: kenBurns = `zoompan`(먼저 `scale=4320:-1` 로 키워야 떨림 없음), shake = `crop` 식, punchIn = `zoompan` 의 z 식에 `if(between(on,a,b),…)`.

## 원칙
- 카메라 움직임은 **한 번에 하나**(확대하면서 흔들기 X, 단 punchIn+shake 0.2s 같은 한 방은 OK).
- kenBurns 방향을 장면마다 번갈아(확대/축소, 왼/오) 바꾸면 단조롭지 않다.
- 2.5D(dollyIn·parallax)용 인물 분리: 배경 제거 도구로 PNG 만들고 빈 곳은 생성형 채우기 — 사용자 허락(크레딧) 필요.
