---
name: music-for-video
description: 영상에 노래를 붙일 때의 음원 작업. 곡 구조를 건드리지 않고 영상 쪽을 맞추는 원칙(보컬 곡 점프 편집 금지), 원곡과 MR(반주)의 시차·극성 측정(align_lag.py), 두 곡 이어 붙이기와 음량 균형·LUFS 마스터링·트루피크 리미터(master.py), 가사 타이밍 확인, 효과음 합성·배치(sfx.py: whoosh·riser·impact·sparkle 등 19종, 프레임에 맞춰 놓고 음악과 섞기), 박자 확인용 임시 비트. Use when editing, aligning, extending or mastering music for a video — 배경음악 편집, 음원 길이 맞추기, MR 정렬, 음량 맞추기, LUFS, loudness, two songs in one video, lyrics timing, sound effects/효과음/SFX/whoosh/impact, temp beat.
license: MIT
---

# music-for-video

## 원칙: 곡을 자르지 말고 영상을 맞춘다
실제 작업에서 시안 네 개를 만들며 배운 순서다.

| 시도 | 결과 |
|---|---|
| 반주(MR)를 깔고 하이라이트만 원곡 가사 | "너무 별로" — 가사가 들어왔다 나갔다 하는 게 어색함 |
| 원하는 화면에서 후렴으로 점프(박은 맞음) | "노래가 갑자기 확 변하는 느낌" |
| 원곡 중간 지점에서 시작해 편집 없이 후렴 도착 | 보류 |
| **영상 인트로를 늘려 원곡을 처음부터 편집 없이** | 채택 — 후렴이 원하는 화면에 자연스럽게 도착 |

- 보컬이 있는 곡은 **섹션 점프를 피한다.** 박자가 맞아도 가사·화성 흐름이 끊긴 것이 들린다.
- 맞추는 손잡이는 ① 음악 시작점(곡 안의 어디서 시작하나) ② 영상 쪽 길이(장면 박 수) 두 개다. 곡 길이에 맞춰 장면 박 수를 빼고 더한다.
- 늘린 영상 구간을 추상 모션으로만 채우면 "이게 뭐지?"가 된다. **가사 내용을 뼈대로** 사진·문구를 놓는다.
- 첫 소리는 화면의 사건(예: 재생 버튼을 누르는 순간)에 맞춘다. 영상 시각 = 음원 시각 + delay 를 기록해 둔다.

## 원곡 ↔ MR 정렬
```sh
python scripts/align_lag.py original.wav instrumental.wav
```
- 앞부분·뒷부분에서 따로 교차상관으로 시차(샘플)를 잰다. 둘이 같으면 드리프트 없음.
- 음의 상관이 더 크면 극성이 뒤집힌 것이다. 이때는 뒤집힌 봉우리 위치를 시차로 알려 주고, 비교 파일에 −1을 곱하라고 알린다.
- 시험: 1396샘플 늦춘 사본 → 앞·뒤 모두 +1396 샘플(+29.08ms) 정확히 측정.
- 같은 노래라도 원곡과 MR 파일은 시작점이 수십~수백 ms 다른 경우가 흔하다. 섞기 전에 반드시 잰다.

## 두 곡 잇기와 마스터링
```sh
python scripts/master.py mix_premaster.wav mix_master.wav --lufs -14 --split 210.5 --limit -1.6
```
- `--split`: 두 곡의 경계(초). 앞 곡 음량을 뒤 곡 integrated LUFS에 맞춘다.
- 목표 LUFS까지 이득을 주고 4배 오버샘플 리미터를 건다. 리미터가 깎는 양만큼 결과를 다시 재서 최대 4번 고친다.
- 리미터가 6dB 넘게 누르면 경고한다. 그때는 목표를 낮추거나 귀로 확인한다.
- 원곡 음원 파일 자체가 0dBTP를 넘는 경우가 많다. 리미터 없이 그대로 쓰면 인코딩 후 찌그러진다.
- 행사장·휴대폰에서 "작게 들린다"는 말이 나오면 −14 LUFS 안팎이 무난했다. 확인은 실제 재생 환경에서.
- 곡 사이 전환은 박 격자에서 앞 곡 마지막 마디 뒤에 다음 곡 첫 박이 오도록 놓고, 짧은 크로스페이드를 준다.

## 효과음 (scripts/sfx.py)
코드로 합성한다 → 저작권 걱정 없음, 매번 같은 소리, 프레임에 정확히(기준점 오차 5ms 안으로 잼).
```bash
python -I scripts/sfx.py sheet sfx_sheet.wav                                   # 19종을 차례로 들어 보기
python -I scripts/sfx.py render out/f/cues.json audio.wav --dur 20 --music song.wav --music-db -4 --duck   # 음악 + 효과음 → -14 LUFS
python -I scripts/sfx.py beat temp.wav --bpm 120 --beats 40 --parts "0:intro,8:build,16:drop"            # 곡이 오기 전 박자 확인용
```
- 캔버스 영상: film.js에서 `const CUES = window.CUES = []; const cue = (박, type, o) => CUES.push({ f: N(박), type, ...o });`
  → render.mjs가 렌더 폴더에 `cues.json`을 저장한다(그림과 같은 프레임 값). 실사 편집은 큐를 직접 써서 render.
- **기준점**: whoosh·swoosh = 가장 센 순간(물체가 지나는 프레임), riser·swell·reverse = 끝(이어지는 쿵·컷), 나머지 = 시작(닿는 순간).
- **연출 규칙**: 모든 움직임에 붙이지 않는다(1~2초에 1개 안팎). 큰 등장 = riser 끝 + impact + sparkle 조금 뒤. 지나감 = whoosh. 글자 = tick·pop -14dB 이하.
  효과음은 음악보다 3~6dB 작게. `--duck`은 효과음이 날 때 음악을 살짝 누른다.
- 저는(Claude) 소리를 들을 수 없다 → 기준점·크기는 숫자로 확인하고, **듣고 고르는 것은 사람 몫**(sheet로 들려 주고 종류·크기를 정한다).

## 가사 타이밍
- 보컬 분리나 보컬 활동 곡선(원곡 − MR)으로 가사 줄 시작 시각을 추정하고, 화면에 "지금 가사 / 다음 가사 / 박 눈금"을 띄운 확인용 영상으로 사람이 귀로 확인한다.
- 추정치와 확인값을 구분해 기록한다.

## 권리
- 행사 영상이라도 상업 음원 사용 권리(공연·상영 허락)는 따로 확인해야 한다. 작업 끝에 사용자에게 상기시킨다.

## 스크립트
- `scripts/sfx.py` — 효과음 합성(sheet·render·beat). 머리말에 종류·기준점·큐 형식
- `scripts/align_lag.py` — 두 음원 시차·드리프트·극성(numpy, soundfile, 필요 시 librosa)
- `scripts/master.py` — 두 곡 균형 + LUFS + 트루피크 리미터(ffmpeg)
