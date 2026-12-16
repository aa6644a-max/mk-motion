import React from "react";
import { AbsoluteFill, Audio, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { loadFont } from "@remotion/fonts";

// 한글 폰트: public/fonts/ 에 Pretendard-Black.otf 를 복사해 둔다 (README 참고)
loadFont({ family: "Pretendard", url: staticFile("fonts/Pretendard-Black.otf"), weight: "900" }).catch(() => {});

export type Word = { w: string; s: number; e: number };
export type KineticProps = { words: Word[]; audio: string | null; bpm: number; offset: number; accent: string; maxChars?: number; gap?: number };

/** scripts/subtitles.py 의 lines_from_words 와 같은 규칙: 글자 수 초과·문장 끝·쉼(gap초)에서 줄을 끊는다 → SRT 줄과 같은 묶음 */
export function linesFromWords(words: Word[], maxChars = 16, gap = 0.6): Word[][] {
  const out: Word[][] = [];
  let cur: Word[] = [];
  words.forEach((w, i) => {
    cur.push(w);
    const text = cur.map((x) => x.w).join("").trim();
    const nxt = words[i + 1];
    const endSent = /[.?!。？！…]$/.test(w.w.trim());
    const pause = !!nxt && nxt.s - w.e >= gap;
    const tooLong = !!nxt && (text + nxt.w).length > maxChars;
    if (!nxt || endSent || pause || tooLong) { out.push(cur); cur = []; }
  });
  return out;
}

const OUT_DELAY = 0.12, OUT_DUR = 0.3; // 줄 끝난 뒤 퇴장 시작·길이(초)

export const KineticCaptions: React.FC<KineticProps> = ({ words, audio, bpm, offset, accent, maxChars = 16, gap = 0.6 }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;

  const lines = React.useMemo(() => linesFromWords(words, maxChars, gap), [words, maxChars, gap]);
  // 지금 줄 = 이미 시작한 마지막 줄
  let li = -1;
  lines.forEach((ln, i) => { if (ln[0].s - 0.05 <= t) li = i; });
  const line = li >= 0 ? lines[li] : [];
  const lineEnd = line.length ? line[line.length - 1].e : 0;
  const next = lines[li + 1];
  // 다음 줄이 오기 전까지 남는다. 다음 줄까지 틈이 있으면 그 사이에 퇴장(멈춘 화면 방지)
  const outStart = next ? Math.min(lineEnd + OUT_DELAY, next[0].s - OUT_DUR) : lineEnd + OUT_DELAY;
  const pOut = interpolate(t, [outStart, outStart + OUT_DUR], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.cubic) });

  // 박자 표시(구석 작은 점만 박마다 튄다 — 글자는 박마다 들썩이지 않는다)
  const beatLen = 60 / bpm;
  const u = (((t - offset) / beatLen) % 1 + 1) % 1;
  const dot = 1 - Math.min(1, u * 4);

  // 멈추지 않게: 화면 전체가 천천히 다가오고 배경 빛이 천천히 돈다
  const drift = interpolate(frame, [0, durationInFrames], [1, 1.08]);
  const glowX = 50 + 35 * Math.sin(t * 1.1), glowY = 45 + 25 * Math.cos(t * 0.8);

  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at ${glowX}% ${glowY}%, #2a2340 0%, #101014 60%)`, fontFamily: "Pretendard, sans-serif" }}>
      {audio ? <Audio src={staticFile(audio)} /> : null}
      <AbsoluteFill style={{ transform: `scale(${drift})`, justifyContent: "center", alignItems: "center" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignContent: "center", columnGap: 46, rowGap: 6, maxWidth: 940,
          opacity: 1 - pOut, transform: `translateY(${-60 * pOut}px)` }}>
          {line.map((x, i) => {
            const local = frame - Math.round(x.s * fps);
            if (local < 0) return null; // 아직 말하지 않은 낱말은 자리도 차지하지 않는다(줄이 자연스럽게 자람)
            const p = spring({ frame: local, fps, config: { damping: 14, stiffness: 180 } });
            const from = i % 2 === 0 ? -1 : 1; // 등장 방향을 번갈아
            const speaking = t < x.e + 0.1;
            // 말하는 동안 천천히 커진다(긴 낱말에서도 화면이 멈추지 않게) — 다 말하면 그 크기로 남음
            const grow = interpolate(t, [x.s, Math.max(x.e, x.s + 0.4)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <span key={i} style={{ display: "inline-block", fontSize: 140, lineHeight: 1.15, fontWeight: 900, letterSpacing: "-0.04em",
                color: speaking ? accent : "#f4efe6",
                transform: `translateY(${(1 - p) * 90 * from}px) scale(${(0.85 + 0.15 * p) * (1 + 0.06 * grow)})`, opacity: Math.min(1, p * 1.5) }}>
                {x.w.trim()}
              </span>
            );
          })}
        </div>
      </AbsoluteFill>
      <div style={{ position: "absolute", right: 70, top: 140, width: 26, height: 26, borderRadius: 13, background: accent, transform: `translateY(${-dot * 22}px)`, opacity: 0.85 }} />
    </AbsoluteFill>
  );
};
