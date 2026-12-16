---
name: video-edit
description: 실사 영상 편집과 자막. 휴대폰·카메라 원본을 표준 파일로 고치고(가변 프레임·회전·HDR), 편집 목록 edit.json 하나로 컷·속도·속도 곡선·디졸브·세로 화면 맞춤·흔들림 보정·색 보정·B롤·화면 속 화면·J컷/L컷과 소리(대화 이어 붙이기·잡음 제거·음악 덕킹·음량 -14 LUFS)를 함께 만들고, 침묵 자동 컷, faster-whisper 받아쓰기로 단어 시각이 있는 한국어 자막(SRT·VTT + 화면 자막 5가지 스타일: 박스·테두리·카라오케·쇼츠 팝·타자), 싱크 검사까지. canvas-film-engine과 합쳐 실사 위에 모션 그래픽을 얹는다. Use when editing real footage/촬영 영상 편집, 컷 편집, 점프 컷, 말하는 영상·인터뷰·브이로그·쇼츠 편집, 가로→세로 리프레임, B롤, 자막 만들기/받아쓰기/subtitle/caption/SRT, 자막 스타일, 음악 덕킹, 음량 맞추기, 싱크 확인.
---

# 실사 영상 편집 + 자막

**원칙: 편집 목록 하나(edit.json), 두 일꾼.** ffmpeg는 무거운 픽셀 일(표준화·보정·흔들림·프레임 뽑기)과 **소리 전부**를,
캔버스 엔진은 합성(실사 층 + 자막 + 그래픽)을 한다. 그림과 소리가 모두 edit.py가 정한 같은 프레임 값을 쓰므로 싱크가 어긋나지 않는다.

```
원본.mp4 ─ ingest.py ─→ 표준 30fps ─┬─ silence_cuts.py ─→ edit.json 초안 (말하는 영상)
                                     └─ (손으로 edit.json)
edit.json ─ edit.py build ─→ work/frames, timeline.js, dialog.wav, mix.wav
work/dialog.wav ─ transcribe.py ─→ captions.json/.js/.srt/.vtt
index.html(footage.js + captions.js + 그래픽) ─ render.mjs ─→ out/f ─ edit.py mux ─→ 완성.mp4
(그래픽이 없으면) edit.py plain [--subs captions.srt] ─→ 완성.mp4   ← Chrome 없이 빠르게. 단 cut·고정 속도·고정 화면 맞춤·vf·J/L컷만
   (디졸브·딥·overlays·keys·contain·ramp·stab이 있으면 어떤 키가 문제인지 알려 주고 멈춘다 → 캔버스 경로)
```

## 파일
```
scripts/ingest.py        원본 → 표준 파일: 가변 프레임→30fps, 회전 적용, HDR(HLG·PQ)→SDR, 10비트→8비트, 소리 없으면 무음 트랙
scripts/edit.py          build(프레임 뽑기 + timeline.js + 소리) · mux(렌더 프레임 + 소리) · plain(ffmpeg만, 자막 굽기 가능). edit.json 형식은 파일 머리말
scripts/silence_cuts.py  침묵 잘라 내기 → edit.json 초안(--vertical 세로, --punch 컷마다 번갈아 확대)
scripts/transcribe.py    받아쓰기(faster-whisper, 한국어, 단어 시각) → 자막 줄 나누기(고르게, 컷 넘지 않게) → json/js/srt/vtt. --fix 고유명사, --ref 정확도
scripts/sync_check.py    소리·그림 싱크 재기(번쩍·삑). 1프레임 넘게 어긋나면 실패
scripts/test_media.py    사람 없는 시험 영상: 싱크 시험(25fps·가변+회전), 한국어 합성 음성 말하는 영상 + 원문
examples/talk-shorts/    예제: 말하는 영상 → 세로 쇼츠(점프 컷 + 펀치 인 + 팝 자막 + 제목·진행 막대)
../canvas-film-engine/template/fx/footage.js   FT: timeline.js를 그리는 실사 층(디졸브·딥·리프레임·B롤·화면 속 화면)
../canvas-film-engine/template/fx/captions.js  CAP: 화면 자막 5가지 스타일
```

## 말하는 영상 → 쇼츠 (가장 많이 쓰는 순서, examples/talk-shorts)
```bash
S=../../scripts   # 예제 폴더 기준
python -I $S/ingest.py 원본.mp4 --out work/media                                # 1. 표준화(필수: 휴대폰 영상은 대부분 가변 프레임)
python -I $S/silence_cuts.py work/media/원본.mp4 edit.json --vertical --name talk --punch   # 2. 침묵 컷 초안
#    edit.json 손보기: 말 실수 구간 지우기, x(가로 원본에서 볼 곳)·keys, 강조 구간 zoom
python -I $S/edit.py build edit.json                                              # 3. 프레임·타임라인·소리
python -I $S/transcribe.py work/dialog.wav work/captions --timeline work/timeline.json --fix fix.json   # 4. 자막
#    work/captions.json 확인: 틀린 글자는 words[].t를 고치고 --from-json으로 줄만 다시 나눔
node ../../../canvas-film-engine/scripts/render.mjs index.html out/f 30 3          # 5. 실사 + 자막 + 그래픽 렌더
python -I $S/edit.py mux edit.json out/f 완성.mp4                                  # 6. 소리 붙이기
```
페이지(index.html): fonts.css → engine.js → work/timeline.js → work/captions.js → fx/footage.js → fx/captions.js → film.js.
film.js는 `FT.use(TL); CAP.use(CAPS); FT.run({ over(c, f) { CAP.draw(c, f, { style: 'pop' }); /* 그래픽 */ } }); ready([...])`.

## edit.json으로 하는 편집 (자세한 형식: edit.py 머리말)
| 하고 싶은 것 | 쓰는 것 |
|---|---|
| 자르기 | clips의 in·out(원본 초). 순서대로 이어진다 |
| 박자에 맞춘 컷 | `"grid": {bpm, offset}` + 클립마다 `"beats": 4` (out 대신) → 컷이 박 위 프레임에 |
| 빠르게·느리게 | `"speed": 1.5` (소리 음높이 유지) / 속도 곡선 `"ramp": [[0,1],[0.4,0.25],[1,2]]` (소리 끔) |
| 장면 잇기 | `"join": "dissolve"` · `"dip"`(검정 거쳐), `"jdur"` 초. 겹치는 만큼 전체가 짧아진다 |
| 가로 원본 → 세로 | `"w": 1080, "h": 1920` + 클립 `"x": 0.3`(볼 곳) · `"zoom"` · 움직이면 `"keys": [[초, x, y, zoom], …]` |
| 전체 보이기 | `"fit": "contain"` (남는 곳은 같은 영상 흐리게) |
| 흔들림 보정 | `"stab": true` (가장자리 잘림 → zoom 1.05~1.1) |
| 색 보정 | `"vf": "eq=saturation=1.15:contrast=1.05"` · LUT `"vf": "lut3d=file=look.cube"` |
| B롤(말은 계속, 그림만 바꿈) | `"overlays": [{src, in, at, dur}]` — 본 줄기 소리 그대로 |
| 화면 속 화면 | overlays에 `"rect": [x, y, w, h], "r": 24` |
| J컷 / L컷 | 들어오는 클립 `"jcut": 0.4`(다음 말이 먼저 들리고 그림은 0.4초 뒤에 바뀜) / 나가는 클립 `"lcut": 0.4`(다음 그림이 먼저, 말은 이어짐). **소리는 그대로, 그림 바뀌는 순간만 옮긴다** → 말이 잘리지 않는다. 앞(J)·뒤(L) 원본에 그만큼 여유 그림이 있어야 한다(침묵 컷 사이라면 보통 있다) |
| 음악 + 말할 때 음악 줄이기 | `"music": {file, gain_db, start, duck: true, fade_out}` |
| 잡음·음량 | `"denoise": true`(afftdn), `"loudness": -14`(유튜브·쇼츠·릴스) 2회 측정 맞춤 |

## 자막
- **스타일**(CAP.draw o.style): `box`(방송·인터뷰, 가장 잘 읽힘) · `outline`(브이로그) · `karaoke`(말하는 만큼 색이 참) · `pop`(쇼츠: 2~3단어씩 크게, 지금 단어 강조색, 톡 튐) · `type`(단어가 하나씩).
  낱말 강조 `keys: {'배터리': [120,220,255]}`. 위치 `y`(기본 세로 H×.70 — 쇼츠 아래 20%는 앱 버튼이 덮는다, 가로 H×.90).
- **읽기 규칙**(transcribe.py가 맞춤): 한 줄 세로 14자·가로 22자, 세로 1줄·가로 2줄, 문장 끝·쉼에서 끊고 긴 구절은 줄 길이를 고르게(한두 단어 꼬리 없음), 4자 이하 꼬리는 앞 줄에 붙임, 최소 0.8초, **컷을 넘지 않음**.
- **바로잡기**: 받아쓰기가 가장 자주 틀리는 것은 고유명사·제품명·숫자 → `fix.json` `{"틀린": "바른"}`. 숫자는 '129,000원'처럼 나온다(자막에는 이게 낫다, 읽는 말로 바꾸려면 fix).
- **따로 올리는 자막**: captions.srt / .vtt — 유튜브 '자막 업로드'용(검색·자동 번역에 잡힌다). 화면 자막과 함께 내면 좋다.
- **컷과 자막**: 받아쓰기 단어 끝은 컷 뒤로 0.1~0.4초 넘치곤 해서 transcribe.py가 소리 경계(timeline의 acuts)에 맞춘다. 자막은 그림 컷(capcuts)을 넘지 않지만 J/L컷은 예외(말이 일부러 컷을 넘는다).
- **다시 나누기**: `transcribe.py work/captions.json work/captions --from-json --timeline work/timeline.json` — 받아쓰기 없이 줄만 다시. words[].t(글자)·s·e(시각)를 고쳐도 된다. 편집(edit.json)을 바꿨으면 build 후 받아쓰기부터 다시(시각이 바뀐다).
- **입력은 dialog.wav**(편집된 말만): 음악이 섞인 mix.wav보다 정확하고 시간이 결과물과 같다. 원본 그대로 자막만 달 때는 원본 파일을 바로 넣는다.
- 정확도(합성 음성 시험): medium 모델 CER 5.1%, fix 후 2.6%. 22초 음성 CPU 약 37초.
- GPU: `cublas64_12.dll`이 없으면 CPU로 자동 전환(느리지만 된다). GPU로 하려면 `pip install nvidia-cublas-cu12 nvidia-cudnn-cu12`(사용자 확인 후).

## 검사
- **싱크**: `test_media.py`의 sync 영상을 같은 edit 설정(속도·컷·디졸브)으로 돌려 `sync_check.py 결과.mp4` → 통과(1프레임 33ms 안)여야 한다.
  측정한 값: plain 경로 23ms, 캔버스 경로(0.75배 느리게·디졸브·리프레임) 10ms, B롤 18ms, J컷+L컷 18ms(두 경로 모두).
  J/L컷은 timeline.json에서 확인: `cuts`(그림 컷)와 `acuts`(소리 경계)의 차이가 jcut·lcut 프레임 수(예 J 0.5초 → 15프레임).
- **프레임**: `../motion-review-gates/scripts/sheet.py out/f review/s --every 20 --w 216 --cols 8` 세로 영상도 비율 그대로.
- 자막은 시트에서 컷 직후·직전 프레임을 본다(컷을 넘는 자막·잘린 첫 단어).

## 함정(실제로 겪은 것)
- 표준화를 건너뛰면: 가변 프레임 영상은 소리가 점점 밀리고, 회전 표시 영상은 옆으로 누운 채 나오고, HDR은 색이 바랜다. **항상 ingest 먼저.**
- ffmpeg `fps` 필터 기본 반올림은 캔버스 쪽 계산과 한 프레임 어긋날 수 있다 → edit.py plain은 `round=down`으로 맞췄다(바꾸지 말 것).
- 시험 영상의 번쩍 시각은 25fps·30fps 모두의 프레임 경계(0.2초 배수)에 둔다. 아니면 시험 영상 자체 오차가 측정에 섞인다.
- 실사 구간은 블룸·그레인 0(FT.run 기본). 블룸이 실사에 끼면 뿌옇다. 실사 프레임은 정수 프레임에서 고른다(모션 블러 표본이 앞뒤 프레임을 섞지 않게).
- 원본 해상도보다 크게 확대하면 흐려진다: 가로 1920 원본을 세로 1080×1920으로 cover하면 이미 1.78배 → zoom을 더 올리면 더 흐림. 4K 원본이면 여유.
- **저장소 밖 작업 폴더**: render.mjs는 페이지를 file://로 연다. 엔진을 상대 경로(`../../.../engine.js`)로 부르거나, 절대 경로면 `file:///C:/.../My%20Folder/...`처럼 공백을 %20으로. timeline.js 안의 프레임 경로는 edit.json 폴더 기준 → 페이지가 다른 폴더면 `edit.py build … --page-dir 페이지폴더`.
- **같은 시험 영상을 B롤로 쓸 때**: sync 영상은 1.0·2.4·4.0·5.6·7.0·8.4초에 흰 번쩍이 있다 → 그 사이(1.2~2.3, 2.6~3.9, 4.2~5.5초)를 쓴다.
- 도움말: 모든 스크립트 `-h`가 머리말 전체를 보여 준다.
- 저장소에는 사람·행사·실제 촬영물을 넣지 않는다. 예제는 test_media.py로 만든 것만(실행할 때 생긴다, media/·work/는 gitignore).
