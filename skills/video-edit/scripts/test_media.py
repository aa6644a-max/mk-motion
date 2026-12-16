"""시험용 실사 대역 만들기(사람·실제 촬영물 없이). 편집·자막 도구가 맞게 도는지 숫자로 확인할 때 쓴다.

  python -I scripts/test_media.py out/media

만드는 것:
  sync_25fps.mp4   1920×1080 25fps. 1.0·2.4·4.0·5.6·7.0·8.4초에 흰 번쩍 3프레임 + 1kHz 삑 50ms (싱크 검사용)
  sync_vfr_rot.mp4 위와 같은 그림을 가변 프레임(7장마다 1장 빠짐) + 90° 회전 표시로 (휴대폰 영상 흉내)
  talk.mp4         1920×1080 30fps, 한국어 합성 음성(Windows 'Heami') + 움직이는 배경 + 소리 파형. 문장 사이 침묵
  talk_script.txt  talk.mp4에서 말한 원문(받아쓰기 정확도 계산용)
"""
import sys, os, subprocess, argparse
sys.stdout.reconfigure(encoding='utf-8'); sys.stderr.reconfigure(encoding='utf-8')

FLASH = [1.0, 2.4, 4.0, 5.6, 7.0, 8.4]   # 0.2초 배수: 25fps·30fps 프레임 경계가 모두 맞는다(시험 영상 자체의 오차 0)
SCRIPT = [
    "안녕하세요, 오늘은 새로 나온 무선 이어폰을 소개해 드리겠습니다.",
    "가장 큰 특징은 배터리입니다. 한 번 충전으로 서른 시간을 씁니다.",
    "소음 차단 기능도 좋아져서 지하철에서도 조용합니다.",
    "가격은 십이만 구천 원이고, 다음 주 월요일부터 판매합니다.",
    "궁금한 점은 댓글로 남겨 주세요. 감사합니다.",
]


def ff(*a):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *a], capture_output=True, text=True, encoding='utf-8', errors='replace')
    if r.returncode: raise SystemExit(r.stderr)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); ap.add_argument('out'); a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    o = lambda n: os.path.join(a.out, n)
    dur = 10
    # 싱크 검사 영상: 움직이는 시험 화면 + 번쩍(흰 화면 1프레임) + 삑
    vis = '+'.join(f'between(t,{t},{t + 3 / 25 - 1e-3})' for t in FLASH)     # 3프레임: 빠르게 돌려도 빠지지 않게
    aud = '+'.join(f'between(t,{t},{t + .05})' for t in FLASH)
    ff('-f', 'lavfi', '-i', f'testsrc2=s=1920x1080:r=25:d={dur}', '-f', 'lavfi', '-i', f'sine=f=1000:r=48000:d={dur}',
       '-filter_complex', f"[0:v]drawbox=c=white:t=fill:enable='{vis}'[v];[1:a]volume='if({aud},0.8,0)':eval=frame[a]",
       '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', o('sync_25fps.mp4'))
    # 가변 프레임 + 회전 표시(휴대폰 촬영물에서 흔한 두 가지)
    ff('-i', o('sync_25fps.mp4'), '-vf', "select='mod(n\,7)'", '-fps_mode', 'vfr', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'copy', o('_vfr.mp4'))
    ff('-display_rotation', '90', '-i', o('_vfr.mp4'), '-c', 'copy', o('sync_vfr_rot.mp4')); os.remove(o('_vfr.mp4'))
    # 말하는 영상: Windows 합성 음성(문장 사이 0.9초 침묵)
    open(o('talk_script.txt'), 'w', encoding='utf-8').write('\n'.join(SCRIPT) + '\n')
    ssml = '<speak version="1.0" xml:lang="ko-KR">' + ''.join(f'<s>{s}</s><break time="900ms"/>' for s in SCRIPT) + '</speak>'
    open(o('_talk.ssml'), 'w', encoding='utf-8').write(ssml)
    ps = (f"Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SelectVoice('Microsoft Heami Desktop'); "
          f"$s.Rate = 0; $s.SetOutputToWaveFile('{os.path.abspath(o('_talk.wav'))}'); $s.SpeakSsml([IO.File]::ReadAllText('{os.path.abspath(o('_talk.ssml'))}', [Text.Encoding]::UTF8)); $s.Dispose()")
    r = subprocess.run(['powershell', '-NoProfile', '-Command', ps], capture_output=True, text=True)
    if r.returncode: raise SystemExit('합성 음성 실패(Windows 한국어 음성 Heami 필요): ' + r.stderr)
    ff('-f', 'lavfi', '-i', 'gradients=s=1920x1080:r=30:speed=0.02:c0=0x2a1840:c1=0x5a2a70:c2=0x1a3a6a:c3=0x0a0a20',
       '-i', o('_talk.wav'), '-filter_complex',
       "[1:a]asplit[a1][a2];[a2]showwaves=s=1200x300:mode=cline:colors=white:r=30[w];"
       "[0:v][w]overlay=(W-w)/2:(H-h)/2:shortest=1,drawbox=x=860:y=180:w=200:h=200:c=0xffcc66:t=fill[v]",
       '-map', '[v]', '-map', '[a1]', '-r', '30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', o('talk.mp4'))
    for n in ('_talk.wav', '_talk.ssml'): os.remove(o(n))
    print('→', a.out, ': sync_25fps.mp4, sync_vfr_rot.mp4, talk.mp4, talk_script.txt')


if __name__ == '__main__': main()
