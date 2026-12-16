# 효과를 다른 엔진으로 옮기기

모든 효과는 **진행도 p(0→1) 의 함수**로 쓸 수 있다. 엔진마다 p 를 얻는 법만 다르다.

| 엔진 | p 얻기 | 그리기 |
|---|---|---|
| GSAP(HyperFrames) | 타임라인이 알아서 | `tl.fromTo(el, from, to, at)` |
| Remotion | `interpolate(frame, [s, e], [0, 1], {extrapolateLeft:'clamp', extrapolateRight:'clamp', easing})` 또는 `spring({frame: frame - s, fps})` | style 객체 |
| 캔버스(MO) | `MO.tProgress(t, start, dur, 'power4.out')` (스프링: `{spring:{damping:8}}`) | `ctx` 로 직접 |
| FFmpeg | 필터 식의 `t` (`if(between(t,a,b),…)`) | 필터 |

## GSAP 이징 ↔ 다른 엔진
| GSAP | Remotion `Easing` | 캔버스(MO / cine) | 느낌 |
|---|---|---|---|
| `power2.out` | `Easing.out(Easing.quad)` | `MO.ease('power2.out')` | 기본 감속 |
| `power3.out` | `Easing.out(Easing.cubic)` | `eOutC` | 또렷한 감속 |
| `power4.out` / `expo.out` | `Easing.out(Easing.exp)` | `eOutX` | 빠르게 와서 딱 멈춤 |
| `power4.in` | `Easing.in(Easing.poly(5))` | `eInX` 비슷 | 박히는 느낌(stamp·punch) |
| `power4.inOut` | `Easing.inOut(Easing.poly(5))` | `eIO` | 전환 |
| `back.out(2)` | `Easing.out(Easing.back(2))` | `eBk(x, 2)` | 살짝 넘쳤다 돌아옴 |
| `elastic.out(1,.4)` | `spring({damping: 8, mass: .6})` | `MO.ease('elastic.out(1,0.4)')` / `MO.spring` | 출렁 |
| `steps(8)` | `Math.floor(p*8)/8` | `MO.steps(8)` | 계단(scan) |

## 글자 나누기
- GSAP: `FX.split(el, 'chars'|'words')` / 가리개 `FX.masked(el)`
- Remotion: `text.split('')` 또는 낱말 배열을 `<span style={{display:'inline-block'}}>` 로 map, i 마다 `frame - i * stagger` 로 늦춘다
- 캔버스: `MO.split(ctx, text, …)` 로 글자·낱말·줄 위치를 재고 글자마다 `fillText`. 마스크는 `ctx.save(); ctx.rect(...); ctx.clip()`

## Remotion 패턴 (예: maskRise)
```tsx
const MaskRise: React.FC<{text: string; start: number}> = ({text, start}) => {
  const frame = useCurrentFrame(); const {fps} = useVideoConfig();
  return <h1>{text.split(' ').map((w, i) => {
    const p = interpolate(frame, [start + i * 2, start + i * 2 + 0.6 * fps], [0, 1],
      {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.poly(4))});
    return <span key={i} style={{display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', marginRight: '0.25em'}}>
      <span style={{display: 'inline-block', transform: `translateY(${(1 - p) * 110}%)`}}>{w}</span></span>;
  })}</h1>;
};
```
- 장면 전환은 `@remotion/transitions` 의 `TransitionSeries` (`fade`, `slide`, `wipe`, `flip`, `clockWipe`, `iris`) 가 대부분 있다 — 없을 때만 직접.
- 무작위: `random('seed-' + i)` (Remotion 내장, 시드 고정).

## 캔버스(MO) 패턴
```js
// renderAt(t) 안에서
const p = MO.tProgress(t, 1.2, 0.6, 'power4.out');   // 같은 일을 하는 완성품: MO.maskReveal(ctx, split, x, y, t, opt)
ctx.save(); ctx.beginPath(); ctx.rect(x, y - h, w, h * 1.1); ctx.clip();
ctx.fillText(word, x, y + (1 - p) * h * 1.1); ctx.restore();
```
- 전환: `MO.transition(ctx, p, 'iris'|'wipe'|'push'|'flip'|'cube'|'zoom'|'clockWipe'|'slide'|'fade', drawA, drawB)`
- 카메라: `MO.cam` / `camAt(keys, t)` + `layer(pf, fn)` (pf 로 패럴랙스)
- 질감: `initPost()` → 매 프레임 끝에 `post(t,{bloom,vig,bars})` (블룸·그레인·비네트·레터박스, cine.js 전역 함수), 잔상은 엔진의 서브프레임 누적
- 자세히: `../engines/canvas-motion-toolkit.md`

## FFmpeg 만으로 되는 것
| 효과 | 필터 |
|---|---|
| 전환 거의 전부 | `xfade=transition=fade|wipeleft|slideleft|circleopen|zoomin|pixelize|radial|hblur|coverup:duration=0.6:offset=<A길이-0.6>` |
| kenBurns | `zoompan=z='min(zoom+0.0008,1.15)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=<프레임수>:s=1080x1920:fps=30` (사진은 먼저 4배로 키워야 덜 떨림) |
| shake | `crop=iw-40:ih-40:20+15*sin(t*50)*exp(-3*(t-a)):20+15*cos(t*43)*exp(-3*(t-a))` 후 `scale` |
| flash / impact | `eq=brightness=…:enable='between(t,a,a+0.07)'` / `negate=enable='between(t,a,a+0.066)'` |
| fadeUp(자막) | ASS `{\fad(200,150)\move(x,y+40,x,y,0,300)}` — `../tools/whisper.md` 의 카라오케 ASS |
| letterbox | `drawbox=y=0:h=ih*0.12*(1-min(t/1\,1)):color=black:t=fill` (위·아래 두 번) |
| lowerThird | `drawtext=fontfile=…:text='이름':x='-tw+min(t-a\,0.4)/0.4*(tw+80)':y=h-360` |
나머지(글자 나누기·3D·파티클)는 FFmpeg 로 하지 말고 엔진에서 투명 배경으로 렌더해 겹친다(`overlay`).
