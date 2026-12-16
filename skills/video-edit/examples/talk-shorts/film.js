// 예제: 말하는 세로 쇼츠 = 실사(침묵 잘라 낸 점프 컷 + 번갈아 펀치 인) + 쇼츠식 자막 + 그래픽 몇 개.
//   순서는 video-edit/SKILL.md '말하는 영상 쇼츠' 그대로. 실사·자막은 work/에서 읽는다(timeline.js, captions.js).
FT.use(TL); CAP.use(CAPS);
const ACC = [255, 214, 64], SKY = [120, 220, 255];
const cutsT = FT.cuts;                                  // 컷 프레임: 컷마다 짧은 흰 번쩍(점프 컷을 '의도한 리듬'으로 보이게)
FT.run({
  over(c, f) {
    // 1) 컷 번쩍: 2프레임, 아주 옅게
    for (const k of cutsT) { const d = f - k; if (d >= 0 && d < 2) { c.fillStyle = `rgba(255,255,255,${.22 * (1 - d / 2)})`; c.fillRect(0, 0, W, H); } }
    // 2) 첫 2초 제목(후킹): 위쪽, 아래로 떨어지며 들어와 2초에 사라짐
    const tin = E.o3(seg(f, 2, 14)), tout = E.i2(seg(f, 50, 62));
    if (tin > 0 && tout < 1) {
      c.save(); c.globalAlpha = 1 - tout; c.translate(W / 2, 330 - (1 - tin) * 80);
      c.fillStyle = rgba(ACC); rrect(c, -300, -92, 600, 120, 22); c.fill();
      c.fillStyle = '#111'; c.font = '900 76px PT'; c.textAlign = 'center'; c.fillText('30초 이어폰 리뷰', 0, -8); c.restore();
    }
    // 3) 위쪽 진행 막대
    c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(60, 150, W - 120, 8); c.fillStyle = rgba(ACC); c.fillRect(60, 150, (W - 120) * f / TL.total, 8);
    // 4) 자막: 쇼츠식 pop, 낱말 강조
    CAP.draw(c, f, { style: 'pop', keys: { '배터리': SKY, '서른': ACC, '9천': ACC, '조용': SKY } });
    // 5) 끝 0.4초 검정으로
    const end = seg(f, TL.total - 12, TL.total); if (end > 0) { c.fillStyle = `rgba(0,0,0,${end})`; c.fillRect(0, 0, W, H); }
  }
});
ready(['900 76px PT', '800 64px PT']);
