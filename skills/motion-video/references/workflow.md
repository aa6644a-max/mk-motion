# 작업 순서 — 요청에서 완성본까지

## 작업 폴더
```
<프로젝트>/
  brief.md        목적·크기·길이·톤·자료 목록·결정 사항(날짜와 함께)
  refs/           레퍼런스(분석용, 결과물에 안 씀, git 제외)
  src/ 또는 index.html   엔진 템플릿을 복사한 것
  assets/         사진·영상·폰트·음원 사본(원본은 그대로 둠)
  audio/          beats.json(박자 격자) · words.json · *.srt
  out/v1/ …       판마다 새 폴더(프레임·mp4)
  review/         접촉 시트·정지 구간 표
```
작업 폴더 위치: 계속 고칠 프로젝트면 따로 만든 프로젝트 폴더, 일회성 시험이면 임시 폴더.

## 단계
스크립트 위치: `beat_grid.py`·`click_track.py` → `../beat-sync-motion/scripts/`, `sheet.py`·`still_runs.py` → `../motion-review-gates/scripts/`, `master.py`·`align_lag.py` → `../music-for-video/scripts/`, `subtitles.py` → 이 스킬 `scripts/`, `render.mjs` → `../canvas-film-engine/scripts/`.

| # | 단계 | 하는 일 | 결과 |
|---|---|---|---|
| 0 | 브리프 | 크기·길이·소리·자료·톤·레퍼런스 확인. 모르면 한 번에 묻기 | `brief.md` |
| 1 | 레퍼런스 | `yt-dlp` 구간 → `ffmpeg select=scene` 컷 → `sheet.py` 1초 시트 → `beat_grid.py` | 분석 표 |
| 2 | 소리 | 노래: `beat_grid.py` → `click_track.py` 로 귀 확인 / 말: `subtitles.py` → 사람 확인 | `beats.json`·`words.json` |
| 3 | 장면표 | 장면 = `[박 수, 화면, 문구, 효과, 자료]`. 첫 소리·후렴 같은 기준점을 먼저 박는다 | 장면표(brief 안) |
| 4 | 엔진 선택 | SKILL.md §2 표 | 템플릿 복사 |
| 5 | 시안 | 가장 중요한 3~5초만 만들어 렌더 → 시트로 보여 주기 | `out/v1` |
| 6 | 전체 | 장면 단위로 쌓고 구간 렌더로 고친다 | `out/vN` |
| 7 | 검토 | `motion-review-gates` 스킬 관문 1~4 | `review/` |
| 8 | 마무리 | 음량 마스터 → 인코딩 → 자막 파일 → 썸네일 프레임 | 최종 mp4 |

## 길이·속도 감각(실제 피드백에서)
- 시청자는 "빠르다"를 먼저 느낀다. 자막은 두 번 읽을 시간.
- 릴스 첫 1초 안에 무엇에 관한 영상인지 보여야 한다(큰 글자·움직임).
- 한 장면에 강한 효과는 1~2개. 짧은 낱말(2~8자)에 강한 효과, 긴 문장은 부드러운 효과.
- 한순간도 완전히 멈추지 않게: 천천히 확대·이동(켄 번스), 작은 소품 움직임.

## 사용자에게 보여 주는 법
- 미리보기 창(캔버스)이 있으면: 접촉 시트 PNG 와 3~5초 mp4 를 캔버스 폴더에 저장한다.
- 보고는 짧게: 무엇을 만들었나 · 길이·크기 · 본 프레임 · 판정해 줄 것.
