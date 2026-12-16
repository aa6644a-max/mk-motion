import React from "react";
import { Composition } from "remotion";
import { KineticCaptions, type KineticProps } from "./KineticCaptions";

// words: scripts/subtitles.py 가 만든 words.json 형식 [{ w, s, e }]
// 렌더할 때 바꾸기: npx remotion render src/index.ts KineticCaptions out/v.mp4 --props=props.json
//   props.json = { "words": [...], "audio": "voice.wav", "bpm": 120, "offset": 0.5, "maxChars": 16, "gap": 0.6 }   (audio 는 public/ 안 파일 이름)
//   한 화면 = SRT 한 줄(subtitles.py 와 같은 maxChars·gap 규칙). 말하는 낱말은 accent 색, 줄이 끝나면 위로 빠진다.
const FPS = 30;
const demo: KineticProps = {
  words: [
    { w: "모션", s: 0.25, e: 0.7 },
    { w: "비디오", s: 0.75, e: 1.2 },
    { w: "스킬", s: 1.25, e: 1.7 },
    { w: "시험", s: 1.75, e: 2.2 },
    { w: "중", s: 2.25, e: 2.9 },
  ],
  audio: null,
  bpm: 120,
  offset: 0.25,
  accent: "#ffcf3a",
};

export const Root: React.FC = () => (
  <Composition
    id="KineticCaptions"
    component={KineticCaptions}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={90}
    defaultProps={demo}
    calculateMetadata={({ props }) => {
      const last = props.words.length ? props.words[props.words.length - 1].e : 3;
      return { durationInFrames: Math.max(30, Math.ceil((last + 0.8) * FPS)) };
    }}
  />
);
