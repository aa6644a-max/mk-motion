---
name: motion-video
description: 어떤 영상이든 코드로 만드는 모션그래픽·영상 제작 스킬. 릴스·쇼츠, 키네틱 타이포·가사 영상, 자막 영상, 행사·식전 영상, 광고·제품 소개, 발표·인포그래픽 영상, 직접 찍은 영상 편집까지. 영상 작업의 입구 — 엔진을 고르고 형제 스킬 6개(canvas-film-engine·motion-effects·beat-sync-motion·motion-review-gates·video-edit·music-for-video)로 나눠 보낸다. 직접 가진 것: HyperFrames(HTML/GSAP)·Remotion(React) 엔진 안내, 따라 만들기(프레임 단위 측정·비교), GSAP 효과 사전 fx-gsap.js, FFmpeg·Whisper·yt-dlp 안내, 캔버스 모션 함수 MO. Use when the user asks to make/edit/render any video, reel, shorts, motion graphic, kinetic typography, lyric video, captions/subtitles, intro, slideshow video, beat-synced edit, or to analyze a reference video, or to remake/recreate/replicate a video frame by frame — 영상 만들어줘, 이 영상 따라 만들어줘, 똑같이 만들어줘, 리메이크, 릴스, 쇼츠, 모션그래픽, 모션 효과, 자막 달아줘, 가사 영상, 박자에 맞춰, 레퍼런스처럼, 컷 편집, 영상 합치기, 인트로, 타이포 모션.
---

# motion-video

영상을 **코드로** 만든다. 같은 코드는 언제나 같은 영상을 낸다 → 고치기 쉽고, 구간만 다시 렌더하고, 틀을 재사용한다.
작업 결과는 항상 **실제로 렌더해서 프레임을 보고** 말한다. "잘 됐을 것"이라고 말하지 않는다.

## 1. 먼저 정할 것 (모르면 사용자에게 한 번에 묻는다)
- 어디에 올리나 → 크기: 릴스·쇼츠 1080×1920 / 유튜브 1920×1080 / 행사 스크린 1920×1080 또는 4K
- 길이, 소리(노래·내레이션·없음), 들어갈 자료(사진·영상·로고·문구), 참고할 레퍼런스 영상
- 톤(차분·강렬·귀여움·시네마틱)과 색 — 없으면 2~3안 제시

## 2. 엔진 고르기
| 이런 영상이면 | 엔진 | 문서 |
|---|---|---|
| 타이포·인포그래픽·로고 인트로·UI 모션·자막 오버레이, **빠른 시안** | **HyperFrames** (HTML+GSAP) | `references/engines/hyperframes.md` |
| 직접 찍은 영상 컷 편집+자막, 인터뷰·강의, **같은 틀로 여러 편** | **Remotion** (React) | `references/engines/remotion.md` |
| 사진 수십~수백 장 행사 영상, 필름 질감(블룸·그레인·모션블러), 키네틱 가사·모션코믹, 박자 정밀 | **캔버스 엔진** (프레임 함수) | **`canvas-film-engine` 스킬** (+ 효과 `motion-effects`) |
| 직접 찍은 영상 편집(원본 정리·컷·속도·침묵 컷·흔들림·세로 맞춤·자막) | **video-edit** | **`video-edit` 스킬** |
| 이미 있는 영상 자르기·잇기·자막 굽기·크기 바꾸기만 | **FFmpeg 만** | `references/tools/ffmpeg.md` |
| **영상 하나를 프레임 단위로 따라 만들기**(내 영상 다시 짓기 / 남의 영상 뼈대만) | **HyperFrames** + `measure`·`diff` | `references/remake.md` |
애매하면 HyperFrames 로 3~5초 시안을 먼저 만들어 보여 주고 정한다.

## 3. 작업 순서 (`references/workflow.md` 에 자세히)
1. **레퍼런스 분석**(있으면): `yt-dlp` 로 구간 받기 → 컷 지점·1초 시트 → BPM → "시각|박|일어난 일|효과|만드는 법" 표 — `references/tools/ytdlp.md`
2. **소리 먼저**: 노래면 **`beat-sync-motion` 스킬**(`../beat-sync-motion/scripts/beat_grid.py` 박자 격자), 말이면 `scripts/subtitles.py` 로 `words.json`·SRT(`references/tools/whisper.md`). 음원 편집·정렬·효과음은 **`music-for-video` 스킬**(곡을 자르지 말고 영상을 맞춘다).
3. **장면표**: 장면마다 `[박 수 또는 초, 화면, 문구, 효과]`. 효과 이름은 아래 효과 사전에서 고른다.
4. **시안 3~5초** → 사용자 확인 → 전체.
5. **렌더 → 검토 관문**: **`motion-review-gates` 스킬** — 접촉 시트 `../motion-review-gates/scripts/sheet.py`, 정지 구간 `still_runs.py`, 연출 체크리스트
6. **마무리**: 음량 `../music-for-video/scripts/master.py`(−14 LUFS 안팎), 자막 굽기·인코딩 `references/tools/ffmpeg.md` §3·§8.

## 4. 모션 효과 — 캔버스는 **`motion-effects` 스킬**(TX·PH·TR·CAM·PR 약 220종), HTML/GSAP 은 효과 사전 `references/effects/`
- **먼저 `references/effects/README.md`**: 목적×톤 표로 효과를 고르고, 강도 예산(강한 효과 장면당 1~2개)을 지킨다. 장면표의 효과 칸엔 사전 이름(`maskRise`, `iris`, `punchIn` …)을 쓴다.
- 갈래: `text.md`(27개) · `transitions.md`(10+) · `camera.md`(6+) · `graphics.md`(파티클·만화컷·빛·질감) · 다른 엔진으로 옮기기 `porting.md`(Remotion·캔버스·FFmpeg).
- 구현: `assets/fx-gsap.js` — `FX.이름(tl, 대상, 시작초, 옵션)`, seek 해도 같은 그림 → HyperFrames·HTML 그대로. 미리보기 `assets/fx-gallery.html`, 전체 릴 `assets/fx-reel.html`(`../canvas-film-engine/scripts/render.mjs` 로 2분 영상).
- 캔버스 엔진은 `templates/canvas/motion.js`(MO: 이징·스프링·글자 나누기·경로·모프·카메라·전환 9종) + `cine.js`(카메라 세계·블룸·그레인) — 설명 `references/engines/canvas-motion-toolkit.md`.
- HTML 발표·랜딩용(영상 아님)은 옛 키트 `assets/motion-kit.js`(Web Animations, seek 안 됨) — `references/text-motion/`. 레퍼런스 48선 분석 `references/text-motion/opening48-analysis.md`.
- 박자에 맞춘 등장·전환 원칙: `beat-sync-motion` 스킬 (상시 들썩임 금지, 사건만 박에).

## 5. 지킬 것
- 원본(사진·영상·음원)은 건드리지 않고 작업 폴더에 사본. 결과는 판마다 새 이름(`v1`, `v2`).
- 레퍼런스는 **기법만** 가져온다. 남의 영상·음원·이미지·문구·로고를 결과물에 넣지 않는다(따라 만들기 B 갈래도 같음). 상업 음원 사용 권리는 사용자에게 상기시킨다.
- 한글 폰트는 파일로 연결(Pretendard: `%LOCALAPPDATA%\Microsoft\Windows\Fonts\Pretendard-*.otf`).
- 프레임 = 시간의 순수 함수: `Math.random()`·`Date.now()`·누적 상태 금지(시드 고정 난수).
- 긴 렌더는 10분 안에 끝나는 구간으로 나눠 돌린다. 16GB RAM 에서 병렬 작업기 3개까지.
- 노래·영상·렌더 결과는 git 에 올리지 않는다(`.gitignore`).
- 보고: 판 이름·길이·렌더 구간·정지 구간 수, 본 프레임(시트) 경로, **사용자가 판정할 것**(박자 체감·문구·사진 선택)을 따로.

## 파일
```
references/workflow.md        처음부터 끝까지 순서와 폴더 구성
references/engines/           hyperframes.md · remotion.md · canvas-motion-toolkit.md(MO 함수)
references/tools/             ffmpeg.md · whisper.md · ytdlp.md
references/remake.md          따라 만들기(컷·사건 측정 → 층별로 다시 짓기 → 원본과 프레임 비교)
references/text-motion/       옛 텍스트 모션 키트·48선 분석
references/effects/           효과 사전(고르는 표·텍스트·전환·카메라·그래픽·엔진 옮기기)
scripts/                      subtitles.py (나머지 스크립트는 형제 스킬에 — 아래 표)
templates/                    hyperframes/ · remotion/(SRT 줄 단위 키네틱 자막) · canvas/(motion·cine·figures — 엔진 본체는 canvas-film-engine/template)   (작업 폴더로 복사해서 시작)
assets/                       fx-gsap.js(효과 사전 구현) · fx-gallery.html · fx-reel.html · fx-demos.js · motion-kit.js · demo.html
```

형제 스킬(같은 `skills/` 폴더에 나란히 설치):
| 스킬 | 맡는 일 | 스크립트 |
|---|---|---|
| `canvas-film-engine` | 캔버스 엔진·병렬 렌더·3D·글꼴·레퍼런스 분석 | `render.mjs` `serve.mjs` `get_fonts.mjs` `ref_analyze.py` |
| `motion-effects` | 캔버스 효과 약 220종·Prompt Motion 248 | `install-prompt-motion.mjs` |
| `beat-sync-motion` | 박자 격자·배치·클릭 확인 | `beat_grid.py` `click_track.py` |
| `motion-review-gates` | 접촉 시트·정지 구간·연출 체크리스트 | `sheet.py` `still_runs.py` |
| `video-edit` | 실사 원본 정리·edit.json 편집·침묵 컷·자막 | `ingest.py` `edit.py` `silence_cuts.py` `transcribe.py` |
| `music-for-video` | 음원 편집·원곡/MR 정렬·마스터링·효과음 | `align_lag.py` `master.py` `sfx.py` |

파이썬 도구 준비: 저장소 맨 위 `pip install -r requirements.txt` (numpy, opencv-python, librosa, soundfile, faster-whisper).
