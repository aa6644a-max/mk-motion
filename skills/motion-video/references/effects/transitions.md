# 장면 전환

`FX.전환(tl, 나가는A, 들어오는B, 시작초, 옵션)` — A·B 는 같은 자리에 겹쳐 두고 B 는 `visibility:hidden` 으로 시작.
전환 길이: 빠른 릴 0.3~0.5s, 보통 0.6~0.8s, 감성 1.0s+. **박자 영상은 전환이 끝나는 순간(또는 B 가 반쯤 보이는 순간)을 박에.**

| 효과 | 원리 | 옵션 | 메모 |
|---|---|---|---|
| crossfade | B opacity 0→1, A 1→0 동시 | `{dur}` | 시간 경과·감성. 남발하면 지루 |
| push | A xPercent 0→-100, B 100→0, `power4.inOut` | `{dir:1|-1}` | 순서가 있는 내용(1→2→3) |
| slideOver | B yPercent 100→0 `expo.out`, A scale 0.92 + 어둡게 | `{dur}` | 앱 화면·카드 넘김 |
| wipe | B `clip-path inset` 한쪽에서 0 으로 | `{from:'left'|'right'|'top'|'bottom'}` | 정보 영상 기본 |
| iris | B `clip-path circle(0%→150% at x y)` `power2.in` | `{x,y}` | 원 중심을 다음 장면 주인공 위치로 |
| zoomThrough | A scale 1→4·blur·투명 `power3.in`, 40% 지점부터 B scale 0.6→1 | `{dur}` | 속도감. 뒤에 `flash` 붙이면 좋다 |
| flipCard | A rotateY 0→90 → B -90→0 (perspective 1600) | `{dur}` | 비교·전후·반전 |
| whipPan | A x→-120% + blur 30, 50% 지점 B 120%→0 blur→0 | `{dur:0.45}` | 빠른 컷 연결. 박 위에 |
| glitchCut | 14단계 동안 hash 로 A/B 번갈아 보이며 x 떨림 → B | `{dur:0.35}` | 테크·충격. 영상당 1~2번 |
| letterbox | 위·아래 검은 띠 yPercent 0↔∓100 | `FX.letterbox(tl,[위,아래],at,{open:true})` | 영화 시작(열림)/끝(닫힘) |

## 엔진별
- **Remotion**: `@remotion/transitions` — `TransitionSeries.Transition presentation={fade()|slide({direction})|wipe()|flip()|clockWipe()|iris()}` + `timing={linearTiming({durationInFrames})}` 또는 `springTiming`. zoomThrough·whipPan·glitchCut 은 `porting.md` 패턴으로 직접.
- **캔버스**: `MO.transition(ctx, p, kind, drawOut, drawIn)` — kind: fade·slide·wipe·push·clockWipe·iris·flip·cube·zoom. 다른 건 두 장면을 offscreen 캔버스에 그린 뒤 합성.
- **FFmpeg**: `xfade` (`porting.md` 표). 컷이 이미 있는 영상끼리 잇는 경우에 가장 빠르다. 오디오는 `acrossfade=d=0.6`.

## 원칙
- 한 영상 안에서 **전환 종류 2~3개**로 제한. 장면 성격이 바뀔 때만 종류를 바꾼다.
- 정보 흐름 방향을 지킨다: 다음 = 왼쪽으로 밀기(push dir 1), 이전/회상 = 반대.
- 전환 동안 글자를 새로 띄우지 않는다. B 의 글자 등장은 전환 끝나고 0.1~0.2s 뒤.
