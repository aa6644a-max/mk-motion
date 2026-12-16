# mk-motion

![이 스킬로 만든 영상의 한 장면 — 블록이 모여 MK 글자가 되고 막대그래프로 바뀐다](docs/demo.gif)

만든 사람: **김민규 (MK)** · [mklink.kr](https://mklink.kr) · [블로그](https://blog.naver.com/shock552)

위 장면은 이 스킬(`canvas-film-engine`)로 만든 25초 영상의 일부입니다 → 전체 영상: [mklink.kr](https://mklink.kr) 작업 「모션그래픽 영상」<br>
MK LINK(개인 AI 비서 앱)의 '영상 만들기'도 이 스킬로 돌아갑니다.

노래 박자에 맞춘 모션 영상을 **코드(HTML 캔버스)로 만들고, 렌더하고, 스스로 검토**하기 위한 Claude Code 스킬 7개입니다. 입구는 `motion-video` 이고, 여기서 엔진을 고른 뒤 나머지 6개로 나눠 보냅니다.
약 8분짜리 행사 식전영상(사진 200여 장, 노래 두 곡)을 여러 차례 수정하며 실제로 쓴 도구와, 클라이언트 피드백에서 정리한 연출 원칙을 일반화했습니다.
여기에 공개 모션·키네틱 타이포 저장소 20여 곳을 조사해 정리한 **효과 약 220종**을 더했습니다. 효과 코드는 모두 새로 썼습니다.

| 스킬 | 하는 일 | 들어 있는 도구 |
|---|---|---|
| [`motion-video`](skills/motion-video/SKILL.md) | **입구**: 엔진 고르기(캔버스·HyperFrames·Remotion·FFmpeg), 작업 순서, **따라 만들기**(HyperFrames `measure`·`diff` 로 프레임 단위 측정·비교), GSAP 효과 사전, Whisper 자동 자막·yt-dlp 레퍼런스 안내 | `references/remake.md`, `references/engines/hyperframes.md`·`remotion.md`, `templates/hyperframes/`(0.10.46)·`templates/remotion/`·`templates/canvas/`(motion·cine·figures), `assets/fx-gsap.js`, `scripts/subtitles.py` |
| [`canvas-film-engine`](skills/canvas-film-engine/SKILL.md) | 프레임 번호의 순수 함수로 그리는 캔버스 엔진, 헤드리스 Chrome 병렬 렌더, ffmpeg 인코딩, **렌더 전 미리보기 화면**, **3D 제품 영상**(진짜 모션 블러·피사계 심도), **앱 소개 원테이크**(컷 없는 3D 카메라·공간 속 키네틱 글자), **글자 만들기**(글꼴 외곽선을 조각으로 움직이기·굵기 숨쉬기), **레퍼런스 분석 → 따라가기 원테이크**(세로 쇼츠) | `template/engine.js`, `template/studio.js`, `template/three/film3d.js`, `template/fx/hud.js`, `template/fx/ui.js`, `template/fx/glyph.js`(글자 만들기), `template/fx/follow.js`(따라가기 원테이크), `scripts/ref_analyze.py`(레퍼런스 분석), `examples/follow-cam/`, `scripts/make_glyphs.py`, `examples/lettering/`, `template/fonts/`(글꼴 24종, `scripts/get_fonts.mjs`로 받음), `examples/lens-ad/`, `examples/app-promo/`, `scripts/render.mjs`, `scripts/serve.mjs` |
| [`motion-effects`](skills/motion-effects/SKILL.md) | 글자·사진·전환·카메라·소품·배경 효과 모음과 시간·이징·스태거 규칙 | `template/fx/*.js`, `template/gallery/*.html`, `references/*.md` |
| [`beat-sync-motion`](skills/beat-sync-motion/SKILL.md) | 음원의 BPM·첫 박·후반 밀림을 재고, 등장·전환을 박/반 박에 놓고, 메트로놈으로 확인 | `scripts/beat_grid.py`, `scripts/click_track.py` |
| [`motion-review-gates`](skills/motion-review-gates/SKILL.md) | 접촉 시트, 정지 구간 측정, 연출 체크리스트 | `scripts/sheet.py`, `scripts/still_runs.py` |
| [`video-edit`](skills/video-edit/SKILL.md) | **실사 영상 편집 + 자막**: 휴대폰 원본 표준화(가변 프레임·회전·HDR), 편집 목록 하나로 컷·속도·디졸브·세로 리프레임·흔들림 보정·B롤·화면 속 화면·J/L컷과 소리(덕킹·-14 LUFS), 침묵 자동 컷, 한국어 받아쓰기 자막(SRT·VTT + 화면 자막 5스타일), 싱크 검사 | `scripts/ingest.py`, `scripts/edit.py`, `scripts/silence_cuts.py`, `scripts/transcribe.py`, `scripts/sync_check.py`, `scripts/test_media.py`, `examples/talk-shorts/`, 엔진 쪽 `template/fx/footage.js`·`captions.js` |
| [`music-for-video`](skills/music-for-video/SKILL.md) | 곡을 자르지 않고 영상을 맞추는 원칙, 원곡↔MR 정렬, 두 곡 음량 균형·LUFS 마스터링 | `scripts/align_lag.py`, `scripts/master.py`, `scripts/sfx.py`(효과음 19종 합성·프레임 배치·음악과 섞기, 임시 비트) |

## Prompt Motion 레퍼런스

[Prompt Motion 갤러리 248개 목록](skills/motion-effects/references/prompt-motion.md)에서 원본 영상과 프롬프트, 외부 스킬 6개의 설치 방법, 8초 Canvas 영상 예제를 확인할 수 있습니다.

## 효과 모음

| 파일 | 전역 | 내용 | 목록 |
|---|---|---|---|
| `fx/text.js` | `TX` | 글자 등장 20종·퇴장 7종·반복 5종, 줄 마스크·색띠·자간·획 그리기, 형광펜·밑줄·상자·취소선, 숫자 세기, 숫자판, 낱말 교체, 타자기, 뒤섞임, 노래방, 자막 쌓기, 글자 속 사진 | [text.md](skills/motion-effects/references/text.md) |
| `fx/photo.js` | `PH` | 사진 카드(평면/2.5D, 두께, 그림자, 선 먼저, 광택, 켄번즈), 등장·퇴장, 뒤집어 교체, 전후 비교, 커버플로, 회전목마, 쌓임, 부채, 모자이크, 달력 채우기, 벽돌 벽, 나선, 모양으로 모이기 | [photo.md](skills/motion-effects/references/photo.md) |
| `fx/transition.js` | `TR`, `CAM` | 전환 50종(와이프·조리개·격자·뒤집기·조각, 원테이크 이어 붙이기 12종), 카메라 경로·흔들림·시차·속도 변화 | [transition.md](skills/motion-effects/references/transition.md) |
| `fx/props.js` | `PR`, `BGX` | 씨앗 공(통통 튀기·그림자·물결), 버스트, 색종이, 불꽃, 눈·꽃잎, 그려지는 선·경로, 꽃·민들레·나무·물결·해, 아이콘, 배경 14종 | [props.md](skills/motion-effects/references/props.md) |

- 모든 효과는 인자(프레임 번호, 시작 프레임 또는 진행률)만으로 결정되는 순수 함수입니다. 그래서 병렬 렌더와 구간 다시 렌더가 그대로 됩니다.
- 글자는 한글 **음절 단위**로 나눕니다(`Intl.Segmenter`).
- 효과를 눈으로 고르려면 브라우저에서 `skills/canvas-film-engine/template/gallery/text.html?preview`를 엽니다(`photo`, `transition`, `props`도 같음). 스페이스 = 멈춤, ←/→ = 한 프레임.
- 길이·이징·스태거·읽을 시간·박자 규칙은 [timing.md](skills/motion-effects/references/timing.md)에 숫자로 정리했습니다.

## 렌더 전에 확인하기: 미리보기 화면
최종 렌더는 오래 걸리므로(3D는 15초에 15~20분) 움직임과 타이밍은 먼저 미리보기 화면에서 확인합니다.
```sh
cd skills/canvas-film-engine
node scripts/serve.mjs examples/lens-ad/index.html     # 로컬 서버를 띄우고 브라우저로 연다
```
- 아래에 타임라인(샷 구간·박자 눈금·메모), 화질 단계(초안은 실시간, 멈추면 최종 화질로 다시 그림), 샷 반복이 있습니다.
- 보다가 `N`으로 그 시각에 메모를 남기고 '메모 복사'를 Claude에게 붙여 넣으면, 시각·샷·박자가 붙은 수정 목록이 됩니다.
- Claude는 정지 프레임은 보지만 속도감은 판단하지 못합니다. 이 확인은 사람이 합니다.

## 3D 제품 영상
`template/three/film3d.js`(three.js 내장, 설치 불필요)가 한 프레임을 16~48번 그려 평균해 진짜 모션 블러와 피사계 심도(보케)를 만들고,
스튜디오 반사광·광택 바닥·보케를 제공합니다. 화면 그래픽(물체에 붙는 설명선·치수선·크고 얇은 숫자)은 `template/fx/hud.js`.
예제 [`examples/lens-ad`](skills/canvas-film-engine/examples/lens-ad/BRIEF.md)는 가상 렌즈 브랜드의 15초 광고이고, 작업 순서와 연출 지시서 틀은
[`references/director-brief.md`](skills/canvas-film-engine/references/director-brief.md)에 있습니다.

## 설치

Claude Code의 스킬 폴더에 7개를 **모두 나란히** 복사하면 됩니다. 스킬끼리 `../<스킬>/scripts/` 로 서로의 도구를 부릅니다.

```sh
git clone https://github.com/aa6644a-max/mk-motion.git
# macOS / Linux / Git Bash
cp -r mk-motion/skills/* ~/.claude/skills/
```
```powershell
# Windows PowerShell
Copy-Item -Recurse mk-motion\skills\* $env:USERPROFILE\.claude\skills\
```
프로젝트에만 쓰려면 `<프로젝트>/.claude/skills/`에 복사합니다. 복사 후 Claude Code를 다시 열면 "박자에 맞춰 영상 만들어줘", "키네틱 타이포로 제목 띄워줘", "정지 구간 찾아줘" 같은 요청에 스킬이 불립니다.

## 필요한 것
- Node.js 22 이상(렌더러가 전역 `fetch`, `WebSocket`을 씀)
- Google Chrome 또는 Chromium(경로가 다르면 `CHROME` 환경변수)
- ffmpeg 6 이상
- Python 3.10 이상 + `pip install -r requirements.txt`

## 5분 맛보기
```sh
cd skills/canvas-film-engine
node scripts/render.mjs template/index.html out/demo 30 2           # 8초 데모 → 240프레임
python ../motion-review-gates/scripts/still_runs.py out/demo          # 정지 구간 0개여야 정상
python ../motion-review-gates/scripts/sheet.py out/demo out/review/demo --every 15
python ../beat-sync-motion/scripts/click_track.py --bpm 120 --offset 0.5 --dur 8 --out out/click.wav
ffmpeg -y -framerate 30 -i out/demo/f%05d.jpg -i out/click.wav -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest out/demo.mp4

# 효과 갤러리 렌더(5프레임마다 한 장)
node scripts/render.mjs template/gallery/transition.html out/g_tr 30 2 5
python ../motion-review-gates/scripts/sheet.py out/g_tr out/review/g_tr --every 6
```
`out/demo.mp4`를 재생하면 낱말·카드가 클릭(박)에 맞춰 들어오는 것을 확인할 수 있습니다. 브라우저에서 `template/index.html?preview`를 열면 실시간 미리보기가 됩니다.

## 검증한 것
| 도구 | 시험 | 결과 |
|---|---|---|
| `render.mjs` | 데모 8초, 작업기 2개 (Windows, Node 24, Chrome) | 240프레임, 약 25~43초 |
| `render.mjs` | 페이지 FPS 30에 fps 60 인자를 일부러 줌 | 렌더 전에 멈추고 이유를 알림 |
| `still_runs.py` | 정상 렌더 / 4~6초를 일부러 멈춘 렌더 | 0구간 / 4.00~5.97초 1구간 |
| `beat_grid.py` | 정답을 아는 합성 드럼(111.98BPM, 후반 +60ms 밀림) | BPM 111.980, 첫 박 −2.5ms, 밀림 +10→+60ms 검출 |
| `align_lag.py` | 1396샘플 늦춘 사본 / 극성까지 뒤집은 사본 | 둘 다 +1396샘플, 뒤집힌 쪽은 극성 반전으로 표시 |
| `master.py` | 앞 구간 −6dB 낮춘 두 구간 신호 | 균형 +6dB 안팎 보정, 반복으로 목표 근처 수렴 |
| `sheet.py` | `--start 2 --end 5` | 해당 구간 프레임만 시트로 |
| 효과 갤러리 4개 | 글자 66칸, 사진 46칸, 전환·카메라 63칸, 소품·배경 44칸 렌더 | 오류 칸 없음, 칸마다 정지 프레임을 여러 시점에서 확인 |
| `sfx.py` | 효과음 기준점(닿는 순간·가장 센 순간·끝)을 1.0초에 놓고 파형으로 잼 / 20초 오프닝에 큐 33개 | 오차 0~5ms / 렌더 폴더 cues.json → 음악과 섞어 -14 LUFS |
| `video-edit` 싱크 | 번쩍·삑 시험 영상(25fps·가변 프레임+회전)을 자르기·0.75배·1.5배·디졸브·B롤·J컷으로 편집 | plain 경로 최대 23ms, 캔버스 경로 10~18ms(1프레임 33ms 안). J컷 소리 선행 1.31초(계산 1.30초) |
| `transcribe.py` + 예제 `talk-shorts` | 한국어 합성 음성 22초, medium 모델(CPU) | 글자 오류율 5.1% → 고유명사 고침 후 2.6%, 약 37초. 681프레임 렌더 37초, 정지 구간 0 |
| `follow.js` + 예제 `follow-cam` | 세로 6초 렌더(작업기 3개), 넘기기 네 가지 프레임 확인 | 180프레임 약 17초, 정지 구간 0. `ref_analyze.py`로 10.5초 레퍼런스 분석 시 템포 103.5BPM·컷 21개·장면 넘김 10개 |
| `glyph.js` + 예제 `lettering` | 8초 렌더(작업기 3개), 외곽선 정확도 | 240프레임 약 25초, 정지 구간 0. 같은 글자를 fillText와 겹쳐 평균 차이 0.8~1.2/255(한글 가변 2굵기·명조·영문 세리프) |
| `ui.js` + 예제 `app-promo` | 12초 원테이크 전체 렌더(작업기 3개) | 360프레임 약 45초, 정지 구간 0. 같은 도구로 만든 30초 앱 영상 900프레임 약 2분 10초 |
| `film3d.js` + 예제 `lens-ad` | 15초 전체 렌더(Intel UHD 630, 작업기 3개) | 450프레임 약 18분. 모듈로 옮긴 뒤 다시 렌더한 프레임이 원본과 평균 차이 0.01~0.65/255 |
| `studio.js` | 헤드리스 Chrome에서 재생·샷 이동·반복 | 2D 데모 29/30fps, 3D 예제 초안 화질 27/30fps |

검증하지 않은 것:
- 실제 상용 곡(보컬·자유 박자 인트로)에서의 `beat_grid.py` 정확도는 곡마다 다르므로 반드시 클릭 트랙으로 귀로 확인하세요.
- macOS·Linux에서의 렌더러 실행은 시험하지 않았습니다.
- 효과는 정지 프레임으로 확인했고, 실제 사진(세로·특이 비율)과 긴 본문에서의 속도는 충분히 시험하지 않았습니다. 알려진 약점은 각 효과 문서에 적었습니다.

## 참고한 저장소와 라이선스
효과의 이름·원리·수치를 참고한 공개 저장소와 각 라이선스는 [sources.md](skills/motion-effects/references/sources.md)에 정리했습니다. 비상업·조건부·라이선스 없는 저장소의 코드는 쓰지 않았습니다.
함께 넣은 외부 파일: three.js r187(`template/three/vendor/`, MIT, LICENSE 포함), Pretendard·Cascadia Mono 글꼴(`examples/lens-ad/fonts/`, SIL OFL 1.1, 라이선스 파일 포함).
다른 렌더 방식이나 연출 아이디어가 필요하면 각 원작 저장소에서 설치하세요: Remotion 기반 `cinetic`, GSAP 기반 `motionmaxxing`·`bang-motion`, 레퍼런스 복제 `reanimate`, LottieFiles의 `motion-design`, `huashu-art-motion`.

---

## English

Seven Claude Code skills (entry point: `motion-video`) for making **music-synced motion films in code** (HTML canvas), rendering them with headless Chrome, and reviewing them with numbers instead of self-certifying. Distilled from producing an ~8-minute event film (≈200 photos, two songs) through many client revisions, plus a library of ~220 motion effects written from scratch after surveying 20+ public motion and kinetic-typography repositories.

- **motion-video** — entry point: engine choice (canvas / HyperFrames / Remotion / FFmpeg), workflow, frame-accurate remake of a reference video with HyperFrames `measure`/`diff`, GSAP effect dictionary, Whisper captions and yt-dlp notes.
- **canvas-film-engine** — frame-pure canvas engine (easings, closed-form springs, stagger orders, grapheme-safe Korean glyph layout, 2.5D planes, motion blur, bloom, vignette, seeded grain), dependency-free parallel CDP renderer (`render.mjs`: free ports, fps check, fail-fast workers), ffmpeg encode recipes.
- **motion-effects** — effect library: `TX` kinetic type, `PH` photo cards and layouts, `TR`/`CAM` 50 transitions (12 one-take carries) and camera moves, `PR`/`BGX` props, particles and backgrounds; visual galleries; timing/easing/stagger rules with numbers; sources and licences.
- **beat-sync-motion** — measure BPM / first beat / late-song drift (`beat_grid.py`), place *events* on beats rather than pulsing everything, verify by ear with a metronome mix (`click_track.py`).
- **motion-review-gates** — contact sheets (with time ranges), frozen-segment detector (`still_runs.py`), and a checklist of client feedback.
- **video-edit** — real-footage editing and captions: normalize phone footage (VFR, rotation, HDR), one `edit.json` drives cuts, speed/ramps, dissolves, 9:16 reframing, stabilization, B-roll, picture-in-picture, J/L cuts and audio (ducking, -14 LUFS); silence jump-cuts; Korean word-timed captions with faster-whisper (SRT/VTT + five on-screen styles); A/V sync checker.
- **music-for-video** — don't jump-cut vocal songs, stretch the picture instead; measure original↔instrumental lag and polarity (`align_lag.py`); balance two songs and master to a LUFS target (`master.py`).

Install: copy `skills/*` into `~/.claude/skills/`. Requirements: Node 22+, Chrome/Chromium, ffmpeg, Python 3.10+ with `requirements.txt`. Docs are in Korean.

License: MIT

Made by Kim Minkyu (MK) · https://mklink.kr — the demo GIF above is a slice of a 25-second film made with `canvas-film-engine`.
