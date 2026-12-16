# Remotion — React 로 영상 만들기

프레임 번호(`useCurrentFrame()`)로 그리는 React 컴포넌트가 곧 영상이다. **실사 영상 컷 편집 + 자막 + 데이터로 반복 생성**(같은 틀에 내용만 바꿔 여러 편)에 가장 강하다.
시험 PC(GTX 1050 Ti): 3.7초 1080×1920 키네틱 자막 렌더 **30초**. 써 본 곳: 직접 찍은 영상 릴스(자막·컷·안전영역), 색보정 영상 + 자막 합성.

> 라이선스: Remotion 은 개인·3인 이하 회사는 무료, 그 이상은 회사 라이선스가 필요하다. 상업 작업이면 사용자에게 한 번 알린다.

## 시작
```sh
cp -r <스킬>/templates/remotion 작업폴더 && cd 작업폴더
cp "$LOCALAPPDATA/Microsoft/Windows/Fonts/Pretendard-Black.otf" public/fonts/
npm install                                   # 약 25초, 240개 패키지
npx remotion still src/index.ts KineticCaptions out/s.png --frame=45   # 한 장 먼저 확인
npx remotion render src/index.ts KineticCaptions out/video.mp4         # 전체
npx remotion render src/index.ts KineticCaptions out/v.mp4 --props=props.json   # 자막·음원 바꿔 끼우기
npx remotion studio src/index.ts             # 브라우저 편집 화면
```
`props.json` = `{ "words": <subtitles.py 의 words.json>, "audio": "voice.wav", "bpm": 120, "offset": 0.5, "accent": "#ffcf3a" }` (음원·영상은 `public/` 에 두고 이름만).

## 템플릿 구조
```
src/index.ts            registerRoot
src/Root.tsx            <Composition id="KineticCaptions" 1080×1920 30fps>, 길이는 마지막 낱말 끝 + 0.8초로 자동
src/KineticCaptions.tsx words.json → 낱말이 번갈아 좌우에서 spring 으로 들어와 4개씩 쌓임, 새 낱말은 강조색,
                        화면 전체 천천히 확대(정지 방지), 구석 점 하나만 박마다 튐
```

## 쓰는 법 요점
- 시간: `const t = frame / fps`. 이징은 `spring({frame, fps, config})`, `interpolate(frame, [a,b], [x,y], {extrapolateRight:'clamp'})`.
- 영상 소스: `<OffthreadVideo src={staticFile('clip.mp4')} />` (정확·안정). 구간은 `<Sequence from={30} durationInFrames={90}>`.
- 오디오: `<Audio src={staticFile('music.wav')} volume={0.8} />`. 박자 격자는 `bpm/offset` props 로 받아 `(offset + k*60/bpm)*fps` 프레임에 사건을 놓는다.
- 폰트: `@remotion/fonts` 의 `loadFont` + `staticFile`. 설치 폰트 이름만 쓰지 않는다.
- `Math.random()` 대신 `random('seed')`(remotion), 상태(useState·useEffect 로 쌓는 값) 금지 — 프레임마다 같은 그림.
- 장면이 많으면 컴포넌트를 장면별 파일로 나누고 `<Series>` 로 잇는다.
- 오래 걸리는 렌더: `--concurrency=3`(16GB RAM 기준), 구간 `--frames=0-299`.

## 잘 맞는 영상
직접 찍은 영상 릴스·브이로그(컷+자막+음악), 인터뷰·강의 자막 영상, 같은 틀로 여러 편 찍어 내기(카드뉴스 영상, 상품 소개 시리즈), 데이터 차트 애니메이션.
