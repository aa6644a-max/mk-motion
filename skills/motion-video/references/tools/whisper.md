# Whisper — 말·노래를 듣고 자막 만들기

`scripts/subtitles.py` (faster-whisper). 시험 PC: large-v3 모델 캐시 있음, GTX 1050 Ti 에서 **GPU int8** 로 돈다(10초 음성 ≈ 15초, CPU 는 2배+).

```sh
python scripts/subtitles.py input.mp4 --lang ko                 # → input.srt, input.words.json
python scripts/subtitles.py input.mp4 --lang ko --max-chars 12 --ass   # 릴스용 짧은 줄 + 카라오케 ASS
python scripts/subtitles.py song.mp3 --vad                      # 노래: 반주 구간 거르기
```
| 옵션 | 뜻 |
|---|---|
| `--lang` | ko / en / ja … 없으면 자동 감지(짧은 음성은 틀리기 쉬우니 지정) |
| `--max-chars` | 한 줄 최대 글자(릴스 10~14, 가로 영상 18~24) |
| `--gap` | 이 초 이상 쉬면 줄을 끊음(기본 0.6) |
| `--model` | large-v3(기본·정확) / medium / small(빠름). 없는 모델은 처음 한 번 내려받음 |
| `--ass` | 낱말마다 색이 차오르는 카라오케 자막(1080×1920 기준, Pretendard) |

## 결과물 쓰는 법
- **`words.json`** = 낱말별 시작·끝 초 → 키네틱 자막(낱말이 하나씩 튀어나오는 자막)의 원본 데이터. 세 엔진 모두 이걸 읽어 그린다.
  - Remotion: `templates/remotion` 의 `captions` 로 넣는다.
  - HyperFrames / 캔버스: `fetch('words.json')` 해서 `t` 에 맞는 낱말을 그린다.
- **`.srt`** = 일반 자막. 굽기는 `references/tools/ffmpeg.md` §3. 유튜브 업로드용 별도 파일로도 쓴다.
- **`.ass`** = 카라오케 굽기용. 색·위치는 파일 안 `Style:` 줄에서 바꾼다(색은 &HBBGGRR 순서).

## 품질 규칙
1. 자동 자막은 **초안**이다. 고유명사·숫자·가사는 사람이 확인하고 고친 다음 `words.json` 을 다시 쓴다. 고친 것과 기계 결과를 구분해 둔다.
2. 노래는 보컬만 떼면 훨씬 잘 맞는다. 원곡 + MR 이 있으면 `../music-for-video/scripts/align_lag.py` 로 맞춘 뒤 원곡−MR 로 보컬을 근사하거나, 보컬 분리 모델(`surges-kinetic-lyrics/models/UVR-MDX-NET-Voc_FT.onnx`)을 쓴다.
3. 낱말 끝 시각은 실제보다 일찍 끝나는 경향이 있다. 화면에는 **다음 낱말이 나올 때까지** 남겨 두는 편이 자연스럽다.
4. 자막은 소리 내어 두 번 읽을 시간이 있어야 한다(→ `motion-review-gates` 스킬).
5. 한국어 음성 인식 다른 길: `surges-kinetic-lyrics/models/sherpa-onnx-zipformer-korean-*`(오프라인·빠름, 단어 타이밍 없음).
