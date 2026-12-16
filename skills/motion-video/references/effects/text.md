# 텍스트 효과

형식: **원리**(무엇이 어떻게 변하나 — 이것만 알면 어느 엔진에서든 만든다) · `FX` 호출과 옵션 · 조합 팁.
모든 `FX.*` 는 `(tl, 대상, 시작초, 옵션)` → 끝나는 초를 돌려준다.

## 기본 등장
| 효과 | 원리 | 호출·옵션 |
|---|---|---|
| fadeUp | y +40px→0, 투명→불투명, 0.6s `power3.out` | `FX.fadeUp(tl,'#t',0.3,{dur,y})` |
| maskRise | 낱말마다 줄 상자(`overflow:hidden`) 안에서 y 110%→0, 0.06s 간격 `power4.out` | `{by:'words'|'chars', each, dur}` |
| typewriter | 글자마다 opacity 0→1 계단식, 초당 14자 | `{cps}` — 끝에 커서 깜빡임은 별도 요소 |
| out | y 0→-40, 불투명→투명, 0.4s `power3.in` | `{dur,y}` — 퇴장은 이것 하나로 통일 추천 |

## 튀는 등장(귀여움·리듬)
| 효과 | 원리 | 호출·옵션 |
|---|---|---|
| popBounce | 글자마다 scale 0→1, y 30→0, `back.out(3)` 0.05s 간격 | `{each,dur}` |
| jellyPop | scaleX 1.35·scaleY 0.2 → 1·1, `elastic.out(1,.35)` | 한 덩어리, 감탄사용 |
| springDrop | 글자마다 y -260→0 `elastic.out(1,.45)` | `{each,dur}` |
| rubber | scaleX/Y 0.2·1.8 → 1.4·0.7 → 0.9·1.12 → 1 (키프레임) | 눌림-늘어남이 번갈아야 고무 느낌 |
| stack | 줄마다 박 간격으로 y 80→0, scale 1.15→1 `back.out(2)` | `FX.stack(tl,[줄들],at,{beat:60/BPM})` |

## 강한 등장(임팩트) — 한 장면 1~2개
| 효과 | 원리 | 호출·옵션 |
|---|---|---|
| stamp | scale 2.6→1, 회전 -12°→-6°, 0.35s **`power4.in`**(가속해서 박힘) + 0.25s 좌우 떨림 | `{rot,dur}` — 테두리 박스+빨강이 정석. 박 위치 = 끝나는 순간(at+dur) |
| punch | 글자마다 scale 2.2→1 0.14s `power4.in`, 0.12s 간격 | `{each}` — each 를 박 길이/2 로 하면 8분음표 |
| shock | scale 0.3→1 + blur 12→0 `expo.out`, 30% 지점에 링 scale 0.2→3·투명 | `{ring: 링요소}` |
| assemble | 글자마다 무작위 위치·회전 → 제자리 `expo.out`, 시작을 0~0.2s 흩뿌림 | `{spread,dur}` 시드 고정 |
| explode | 반대로 제자리 → 무작위 위치·회전·투명 `power3.in` | 장면 끝 0.8s |
| flash | brightness 4·blur 10 → 1·0 `expo.out` | 전환 직후 첫 글자에 |

## 스타일 등장
| 효과 | 원리 | 호출·옵션 |
|---|---|---|
| spacing | letter-spacing 0.6em → -0.02em, blur 6→0, 1.6s `power3.out` | 영문 대문자·짧은 한글. 긴 한글은 줄바꿈 깨짐 |
| flip3d | 글자마다 rotateX -90°→0 (원점 z -30px), perspective 600 | 3D 는 HyperFrames/Remotion OK, 캔버스는 scaleY+그림자로 흉내 |
| splitHalves | 같은 글자 사본 2개를 `clip-path` 로 위·아래 반쪽, 서로 반대쪽에서 x ∓60%→0 | 캔버스: clip 두 번 |
| slice | `clip-path` 폴리곤 왼→오른쪽 열림 + skewX -20→0 | 0.6s `power4.inOut` |
| scan | `clip-path inset` 위→아래 `steps(8)` + 끝나고 민트 글로우 사라짐 | 테크 톤. 가로 스캔선 막대를 같이 두면 더 좋다 |
| decode | 진행도 p 까지는 원문, 나머지는 `hash(i, floor(p·30))` 로 고른 무작위 글자 | 프레임 함수라 되감아도 같다. 한글 원문엔 한글 섞인 GLYPHS |
| glitch | 진행도마다 24단계로 x 흔들림·RGB 그림자 분리·가로 잘림(clip) 이 감쇠 | `{dur:≤0.6, amp}` — 길면 촌스럽다 |
| neon | opacity 0,.8,.1,1,.3,1 을 0.07s 마다(깜빡) → text-shadow 글로우 켜짐 | 어두운 배경 필수 |

## 강조·정보
| 효과 | 원리 | 호출·옵션 |
|---|---|---|
| highlight | 배경 그라디언트 `background-size` 0%→100% (아래 38% 높이) | `{color}` — 글자 뒤 형광펜 |
| ribbon | 색 띠 scaleX 0→1(왼쪽 원점) → 글자 공개 → 띠 scaleX 1→0(오른쪽 원점) | `{color,dur}` |
| count | 숫자 객체 from→to `power2.out`, 매 프레임 반올림 + 천 단위 쉼표 | `{from,to,dur,suffix:'명'}` — `tabular-nums` 로 폭 고정 |
| swap | p<0.5: 옛 문구가 위로 빠짐, p≥0.5: 새 문구가 아래서 올라옴 (진행도 함수) | `{to:'새 문구',dur}` 여러 번 이어 쓰면 리스트 |

## 조합 레시피
- **오프닝 타이틀(강렬)**: `letterbox` 열림 → `shock`(링) → 0.3s 뒤 부제 `fadeUp` → 배경 `kenBurns`
- **키네틱 가사 한 줄**: 낱말마다 박에 `punch`, 후렴 핵심어만 `stamp` + `punchIn`, 줄 끝 `out`
- **통계 카드**: 제목 `maskRise` → `count` + `bar` 동시 → 결론 `highlight`
- **자막(인터뷰)**: 줄마다 `fadeUp`(0.25s) / 퇴장 `out`(0.2s), 핵심어 색만 바꿈. 효과 과하면 읽기 방해
- **채팅·대사**: `typewriter` + 말풍선 `sticker`
