# FFmpeg — 컷·이어 붙이기·자막 굽기·크기·음량

설치 확인: `ffmpeg -version` (시험 PC: 8.1 full build, libass·x264·x265·NVENC 포함). 한글 폰트는 Pretendard 설치됨.

> 원칙: **원본은 건드리지 않는다.** 결과는 항상 새 파일(`_v2`, `_cut`)로. 긴 작업 전에 3~5초 구간으로 먼저 시험한다(`-ss 10 -t 5`).

## 1. 자르기
```sh
# 빠름(키프레임 단위, 재인코딩 없음) — 앞뒤가 조금 어긋날 수 있음
ffmpeg -ss 00:01:05 -to 00:01:20 -i in.mp4 -c copy cut.mp4
# 정확(프레임 단위, 재인코딩)
ffmpeg -i in.mp4 -ss 65.2 -to 80.0 -c:v libx264 -crf 18 -preset medium -c:a aac -b:a 192k cut.mp4
```

## 2. 이어 붙이기
```sh
# 코덱·크기·fps 가 모두 같을 때: 목록 파일 + copy
printf "file 'a.mp4'\nfile 'b.mp4'\n" > list.txt
ffmpeg -f concat -safe 0 -i list.txt -c copy joined.mp4
# 서로 다를 때: concat 필터(재인코딩)
ffmpeg -i a.mp4 -i b.mp4 -filter_complex "[0:v]scale=1080:1920,setsar=1,fps=30[v0];[1:v]scale=1080:1920,setsar=1,fps=30[v1];[v0][0:a][v1][1:a]concat=n=2:v=1:a=1[v][a]" -map "[v]" -map "[a]" -c:v libx264 -crf 18 -c:a aac joined.mp4
# 전환(크로스페이드 0.5초, a 길이 8초일 때 offset=7.5)
ffmpeg -i a.mp4 -i b.mp4 -filter_complex "[0:v][1:v]xfade=transition=fade:duration=0.5:offset=7.5[v];[0:a][1:a]acrossfade=d=0.5[a]" -map "[v]" -map "[a]" out.mp4
```
`xfade` 전환 종류: fade, wipeleft/right/up/down, slideleft…, circleopen, dissolve, pixelize, radial, zoomin, hblur, squeezeh 등.

## 3. 자막 굽기
```sh
# SRT (스타일 지정)
ffmpeg -i in.mp4 -vf "subtitles=sub.srt:force_style='FontName=Pretendard,FontSize=18,Bold=1,Outline=2,MarginV=60'" -c:a copy out.mp4
# ASS (카라오케·위치·색 그대로) — scripts/subtitles.py --ass 결과
ffmpeg -i in.mp4 -vf "ass=sub.ass" -c:a copy out.mp4
```
- Windows 경로는 필터 안에서 `:` 와 `\` 를 이스케이프해야 한다. **작업 폴더로 cd 해서 파일 이름만** 쓰는 것이 가장 안전하다.
- 키네틱(움직이는) 자막은 굽기 대신 엔진(Remotion·HyperFrames·캔버스)에서 `words.json` 으로 그린다.

## 4. 크기·비율 바꾸기
```sh
# 가로 → 세로 9:16, 가운데 잘라내기
ffmpeg -i in.mp4 -vf "crop=ih*9/16:ih,scale=1080:1920" out.mp4
# 세로 안에 가로 영상 + 흐린 배경 채우기
ffmpeg -i in.mp4 -filter_complex "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=30[bg];[0:v]scale=1080:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2" -c:a copy out.mp4
# fps 맞추기
ffmpeg -i in.mp4 -vf fps=30 out.mp4
```

## 5. 속도·반복·역재생
```sh
ffmpeg -i in.mp4 -filter_complex "[0:v]setpts=0.5*PTS[v];[0:a]atempo=2.0[a]" -map "[v]" -map "[a]" fast.mp4   # 2배속
ffmpeg -i in.mp4 -vf "setpts=2*PTS,minterpolate=fps=60" slow.mp4                                             # 슬로모션(보간)
ffmpeg -i in.mp4 -vf reverse -af areverse rev.mp4                                                            # 짧은 구간만
```

## 6. 오디오
```sh
ffmpeg -i in.mp4 -vn -ac 1 -ar 16000 voice16k.wav          # Whisper 용 추출
ffmpeg -i video.mp4 -i music.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest out.mp4   # 음악 입히기
ffmpeg -i video.mp4 -i music.wav -filter_complex "[1:a]volume=0.25,afade=t=in:d=1,afade=t=out:st=27:d=2[m];[0:a][m]amix=inputs=2:duration=first[a]" -map 0:v -map "[a]" -c:v copy out.mp4   # 말소리 + 배경음
ffmpeg -i in.mp4 -af loudnorm=I=-14:TP=-1.5:LRA=11 -c:v copy loud.mp4   # 한 번에 음량 맞추기(정밀은 ../music-for-video/scripts/master.py)
```
배경음악이 말을 덮으면 `sidechaincompress` 로 말할 때만 음악을 낮춘다(덕킹):
`[1:a][0:a]sidechaincompress=threshold=0.05:ratio=8:attack=20:release=300[m]`

## 7. 프레임·사진
```sh
ffmpeg -framerate 30 -i out/f%05d.jpg -c:v libx264 -crf 18 -pix_fmt yuv420p -movflags +faststart film.mp4   # 프레임 → 영상
ffmpeg -i in.mp4 -vf fps=1 frames/%04d.jpg                         # 1초마다 한 장(검토·레퍼런스 분석)
ffmpeg -i in.mp4 -vf "select='gt(scene,0.3)'" -vsync vfr cuts/%03d.jpg   # 장면 바뀌는 곳만(레퍼런스 컷 분석)
ffmpeg -loop 1 -t 4 -i photo.jpg -vf "scale=2160:-2,zoompan=z='min(zoom+0.0008,1.12)':d=120:s=1080x1920:fps=30" kb.mp4   # 사진 켄 번스
ffmpeg -i in.mp4 -vf "fps=12,scale=540:-1:flags=lanczos" -loop 0 out.gif
```

## 8. 내보내기 기준
| 용도 | 크기 | 설정 |
|---|---|---|
| 릴스·쇼츠·틱톡 | 1080×1920, 30fps | `-c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart` |
| 유튜브 가로 | 1920×1080 / 3840×2160 | 위와 같음, 4K 는 `-crf 20` |
| 빠른 시안 | 절반 크기 | `-preset veryfast -crf 26` |
| GPU 인코딩(빠름) | — | `-c:v h264_nvenc -cq 21 -preset p5` (GTX 1050 Ti 지원) |
- 휴대폰에서 안 열리면 거의 항상 `-pix_fmt yuv420p` 누락이다.
- 결과 확인: `ffprobe -v error -show_entries format=duration:stream=codec_name,width,height,r_frame_rate -of compact out.mp4`
