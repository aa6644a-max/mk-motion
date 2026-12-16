"""음성 → 자막. faster-whisper 로 SRT·단어 타이밍 JSON·(선택) 카라오케 ASS 를 만든다.

  python scripts/subtitles.py input.mp4                    # input.srt + input.words.json
  python scripts/subtitles.py voice.wav --lang ko --max-chars 14 --ass
  python scripts/subtitles.py song.mp3 --model large-v3 --vad   # 노래·잡음 많을 때 VAD

출력
  <이름>.srt          줄 자막 (한 줄 최대 --max-chars 글자, 문장부호·쉼에서 끊음)
  <이름>.words.json   [{"w": "낱말", "s": 시작초, "e": 끝초, "p": 확률}, ...]  ← 키네틱 자막·박자 배치용
  <이름>.ass          (--ass) 낱말마다 색이 차오르는 카라오케 자막 → ffmpeg subtitles 필터로 굽기

모델: 캐시에 있는 것 중 가장 큰 것(large-v3 > medium > small) 자동. CPU 면 int8.
자동 자막은 초안이다. 고유명사·가사는 사람이 고친 뒤 words.json 을 다시 쓰는 것을 원칙으로 한다.
"""
import sys; sys.stdout.reconfigure(encoding='utf-8', errors='replace')  # 윈도우(cp949) 콘솔·파이프에서 한글·— 출력이 죽지 않게
import argparse, json, os, re, sys
from pathlib import Path

def pick_model(arg):
    if arg:
        return arg
    hub = Path.home() / ".cache" / "huggingface" / "hub"
    for m in ("large-v3", "large-v2", "medium", "small", "base"):
        if (hub / f"models--Systran--faster-whisper-{m}").exists():
            return m
    return "small"

def ts(t, sep=","):
    h, r = divmod(max(t, 0), 3600); m, s = divmod(r, 60)
    return f"{int(h):02d}:{int(m):02d}:{int(s):02d}{sep}{int(round((s % 1) * 1000)) % 1000:03d}"

def ass_ts(t):
    h, r = divmod(max(t, 0), 3600); m, s = divmod(r, 60)
    return f"{int(h)}:{int(m):02d}:{s:05.2f}"

def lines_from_words(words, max_chars, gap):
    """낱말을 줄로 묶는다: 글자 수 초과·문장 끝·0.6초 이상 쉼에서 끊는다."""
    out, cur = [], []
    for i, w in enumerate(words):
        cur.append(w)
        text = "".join(x["w"] for x in cur).strip()
        nxt = words[i + 1] if i + 1 < len(words) else None
        end_sent = re.search(r"[.?!。？！…]$", w["w"].strip())
        pause = nxt is not None and nxt["s"] - w["e"] >= gap
        too_long = nxt is not None and len(text + nxt["w"]) > max_chars
        if nxt is None or end_sent or pause or too_long:
            out.append(cur); cur = []
    return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input")
    ap.add_argument("--lang", default=None, help="ko, en, ja … (없으면 자동 감지)")
    ap.add_argument("--model", default=None)
    ap.add_argument("--device", default="auto", help="auto | cpu | cuda")
    ap.add_argument("--max-chars", type=int, default=16)
    ap.add_argument("--gap", type=float, default=0.6, help="이 초 이상 쉬면 줄을 끊음")
    ap.add_argument("--vad", action="store_true", help="무음·반주 구간 거르기 (노래·잡음)")
    ap.add_argument("--ass", action="store_true", help="카라오케 ASS 도 만들기")
    ap.add_argument("--out", default=None, help="출력 파일 이름 앞부분 (기본: 입력과 같은 자리)")
    a = ap.parse_args()

    from faster_whisper import WhisperModel
    model_name = pick_model(a.model)
    device = a.device
    if device == "auto":
        try:
            import ctranslate2
            device = "cuda" if ctranslate2.get_cuda_device_count() > 0 else "cpu"
        except Exception:
            device = "cpu"
    # 그래픽카드 → (float16 → int8) → 안 되면 CPU int8. 오래된 GPU(GTX 10xx)는 float16 이 안 된다.
    tries = [("cuda", "float16"), ("cuda", "int8"), ("cpu", "int8")] if device == "cuda" else [(device, "int8")]
    model = None
    for dev, comp in tries:
        try:
            model = WhisperModel(model_name, device=dev, compute_type=comp)
            print(f"[subtitles] 모델 {model_name} · {dev}/{comp}", file=sys.stderr)
            break
        except Exception as e:
            print(f"[subtitles] {dev}/{comp} 안 됨 ({str(e)[:80]})", file=sys.stderr)
    if model is None:
        sys.exit("[subtitles] 모델을 불러오지 못했습니다")

    segs, info = model.transcribe(a.input, language=a.lang, word_timestamps=True, vad_filter=a.vad, beam_size=5)
    words = []
    for s in segs:
        for w in (s.words or []):
            words.append({"w": w.word, "s": round(w.start, 3), "e": round(w.end, 3), "p": round(w.probability, 3)})
        print(f"  {ts(s.start)} {s.text.strip()}", file=sys.stderr)
    if not words:
        sys.exit("[subtitles] 인식된 말이 없습니다")

    base = Path(a.out) if a.out else Path(a.input).with_suffix("")
    Path(f"{base}.words.json").write_text(json.dumps(words, ensure_ascii=False, indent=0), encoding="utf-8")

    lines = lines_from_words(words, a.max_chars, a.gap)
    srt = []
    for i, ln in enumerate(lines, 1):
        text = "".join(x["w"] for x in ln).strip()
        srt.append(f"{i}\n{ts(ln[0]['s'])} --> {ts(ln[-1]['e'])}\n{text}\n")
    Path(f"{base}.srt").write_text("\n".join(srt), encoding="utf-8")

    if a.ass:
        head = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: K,Pretendard,72,&H0000E5FF,&H00FFFFFF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,5,0,2,60,60,360,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
        ev = []
        for ln in lines:
            parts = "".join(f"{{\\kf{max(1, round((x['e'] - x['s']) * 100))}}}{x['w']}" for x in ln)
            ev.append(f"Dialogue: 0,{ass_ts(ln[0]['s'])},{ass_ts(ln[-1]['e'] + 0.3)},K,,0,0,0,,{parts.strip()}")
        Path(f"{base}.ass").write_text(head + "\n".join(ev) + "\n", encoding="utf-8-sig")

    print(f"[subtitles] 언어 {info.language}({info.language_probability:.2f}) · 낱말 {len(words)} · 줄 {len(lines)}")
    print(f"  {base}.srt\n  {base}.words.json" + (f"\n  {base}.ass" if a.ass else ""))

if __name__ == "__main__":
    main()
