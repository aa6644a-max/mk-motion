# HyperFrames — HTML·CSS·GSAP 로 영상 만들기

HeyGen 오픈소스(Apache 2.0, 렌더 무료). **HTML 한 장 + GSAP 타임라인** 이 곧 영상이다. 모션그래픽·타이포·인포그래픽·로고 애니메이션·자막 오버레이에 가장 빠르다.
요구: Node 22.19+, FFmpeg, Chrome(자동). 시험 PC(GTX 1050 Ti): 3초 1080×1920 렌더 **27초**(GPU 캡처).

## 시작
```sh
cp -r <스킬>/templates/hyperframes 작업폴더 && cd 작업폴더
cp "$LOCALAPPDATA/Microsoft/Windows/Fonts/Pretendard-Black.otf" assets/fonts/   # 한글 폰트(필수, 아래 규칙 1)
npx --yes hyperframes@0.10.46 check            # 문법·레이아웃·대비·폰트 검사 (렌더 전에 꼭)
npx --yes hyperframes@0.10.46 snapshot --at 0.5,1.5,2.5   # 그 초의 PNG — 렌더 전에 눈으로 확인
npx --yes hyperframes@0.10.46 render -o out.mp4
npx --yes hyperframes@0.10.46 preview --background         # 브라우저 미리보기(끝나면 preview --stop)
```
새로 만들 땐 `npx hyperframes init 이름 --resolution portrait --non-interactive --skip-skills` 도 된다(가로는 `landscape`, 4K 는 `4k`).

## 약속(이걸 어기면 렌더가 깨진다)
```html
<div id="root" data-composition-id="main" data-start="0" data-duration="3" data-width="1080" data-height="1920">
  <div id="w1" class="clip" data-start="0" data-duration="3" data-track-index="0">모션</div>
</div>
<script>
  const tl = gsap.timeline({ paused: true });          // 반드시 paused
  tl.fromTo("#w1", { y: 120, opacity: 0 }, { y: 0, opacity: 1, duration: .25, ease: "power4.out" }, 0.25);
  window.__timelines["main"] = tl;                     // 컴포지션 id 로 등록
  tl.seek(0);
</script>
```
- 보이는 요소는 모두 `class="clip"` + `data-start` / `data-duration` / `data-track-index`.
- 시간은 GSAP 타임라인 하나에. `setTimeout`, `requestAnimationFrame`, CSS `animation` 의 자동 재생, `Date.now()`, `Math.random()` 금지 — 렌더러가 프레임마다 `seek` 하기 때문(같은 프레임은 언제나 같은 그림).
- 박자: `const beat = 60/BPM;` 을 두고 도착 시각을 `beat * k` 로 적는다(`../beat-sync-motion/scripts/beat_grid.py` 결과의 offset 을 더한다).
- 소리: `<audio class="clip" src="music.wav" data-start="0" data-duration="…" data-track-index="9" data-volume="0.8">`. 음량 맞추기 `npx hyperframes normalize-audio`, 소리 위치 측정 `npx hyperframes audio file.wav`.
- 영상 소스: `<video class="clip" src="clip.mp4" …>` (자동 프록시).

## 규칙
1. **한글은 `@font-face` 로 파일을 꼭 연결**한다(`assets/fonts/`). 설치된 폰트 이름만 쓰면 `check` 가 실패하고 렌더에서 기본 글꼴로 바뀐다.
2. GSAP 는 CDN 에서 받는다(인터넷 필요). 오프라인이면 `gsap.min.js` 를 `assets/` 에 두고 경로를 바꾼다.
3. motion-text-kit(`assets/motion-kit.js`)은 Web Animations 라 **그대로는 seek 되지 않는다.** HyperFrames 에서는 같은 효과를 GSAP 로 옮겨 쓴다(효과 사전의 "GSAP" 칸).
4. `check` 0 error 가 아니면 렌더하지 않는다. `snapshot` 으로 핵심 순간(첫 등장·전환·마지막)을 본 뒤 렌더.
5. HyperFrames 자체 에이전트 스킬(`/hyperframes`, `/hyperframes-registry` 블록 모음 등)은 `npx hyperframes skills update` 로 따로 설치된다 — 설치는 사용자 단계. 이 스킬만으로도 충분히 쓸 수 있다.

## 잘 맞는 영상
타이포 중심 릴스, 인포그래픽·숫자 카운트, 제품/서비스 소개, 자막·로워서드 오버레이, 로고 인트로, 웹 화면 같은 UI 모션.
사진 수백 장·필름 질감(그레인·블룸·모션블러)이 핵심이면 캔버스 엔진, 실사 컷 편집·긴 자막 영상이면 Remotion.
