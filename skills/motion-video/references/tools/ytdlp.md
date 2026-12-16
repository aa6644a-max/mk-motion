# yt-dlp — 레퍼런스 영상 받기

시험 PC: yt-dlp 2026.11.23 (uv tool), 설정 `%APPDATA%\yt-dlp\config.txt` 에 `--js-runtimes node`.

> **레퍼런스는 분석용이다.** 받은 영상·음원·이미지를 결과물에 그대로 넣지 않는다. 연출 기법(타이밍·전환·구도·색)만 가져온다. 받은 파일은 작업 폴더의 `refs/` 에 두고 git 에 올리지 않는다.

```sh
yt-dlp -o "refs/%(title).60s.%(ext)s" "URL"                              # 기본(최고 화질 mp4/webm)
yt-dlp -f "bv*[height<=1080]+ba/b" --merge-output-format mp4 -o "refs/%(id)s.%(ext)s" "URL"
yt-dlp --download-sections "*00:30-00:45" -o "refs/clip.%(ext)s" "URL"   # 구간만(15초)
yt-dlp -x --audio-format wav -o "refs/%(id)s.%(ext)s" "URL"              # 소리만(박자·구조 분석)
yt-dlp --write-auto-subs --sub-langs ko --skip-download -o "refs/%(id)s" "URL"   # 자막만
yt-dlp --list-formats "URL"                                               # 화질 목록
```
- 인스타그램·틱톡도 공개 게시물은 대부분 된다. 로그인이 필요한 게시물은 받지 않는다(사용자 쿠키를 쓰지 않는다).
- 실패하면 먼저 `yt-dlp -U` 로 최신판인지 본다(`uv tool upgrade yt-dlp`).

## 레퍼런스 분석 순서
1. 구간 받기 → 2. 컷 지점 뽑기 `ffmpeg -i ref.mp4 -vf "select='gt(scene,0.3)'" -vsync vfr cuts/%03d.jpg` + 1초 간격 시트(`../motion-review-gates/scripts/sheet.py`)
3. 소리 받기 → `../beat-sync-motion/scripts/beat_grid.py` 로 BPM 재고, 컷이 박에 떨어지는지 본다
4. 표로 정리: `시각 | 박 | 화면에서 일어난 일 | 효과 이름(효과 사전) | 우리 엔진에서 만드는 법`
5. 이 표를 장면 설계의 뼈대로 쓴다. 원본 문구·이미지·로고는 복제하지 않는다.
