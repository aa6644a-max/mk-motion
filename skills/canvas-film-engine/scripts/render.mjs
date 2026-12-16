// HTML 캔버스 영상 → 프레임 이미지(JPEG) 병렬 렌더러. 헤드리스 Chrome을 DevTools 프로토콜로 직접 조종한다(의존성 없음).
// 사용: node render.mjs <page.html> <outdir> <fps> <workers> [frameStep=1]
// 환경변수:
//   T0, T1     렌더할 구간(초). 기본 0 ~ 끝(TOTAL)
//   W, H       창 크기. 보통 안 준다 — 페이지 캔버스 크기(엔진의 W, H)를 읽어 거기에 맞춘다(세로 영상도 그대로)
//   CHROME     chrome/chromium 실행 파일 경로. 없으면 OS별 기본 위치를 찾는다
//   QUALITY    JPEG 품질(기본 93)
// 페이지 약속(contract):
//   window.READY === true  → 폰트·이미지 로딩이 끝남
//   TOTAL                  → 전체 길이(초)
//   seek(t)                → t초 프레임을 그리고 Promise를 돌려준다
// Node 22+ 필요(전역 fetch, WebSocket).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';

const [html, outdir, fpsS, workersS, stepS = '1', widx] = process.argv.slice(2);
if (!html || !outdir || !fpsS || !workersS) {
  console.error('usage: node render.mjs <page.html> <outdir> <fps> <workers> [frameStep=1]');
  process.exit(2);
}
const T0 = +(process.env.T0 || 0), T1 = +(process.env.T1 || 1e9);
const W = +(process.env.W || 1920), H = +(process.env.H || 1080), Q = +(process.env.QUALITY || 93);
const fps = +fpsS, workers = +workersS, step = +stepS;

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const c = {
    win32: ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
      path.join(process.env.LOCALAPPDATA || '', 'Google/Chrome/Application/chrome.exe'), 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'],
    darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'],
    linux: ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'],
  }[process.platform] || [];
  const hit = c.find(p => fs.existsSync(p));
  if (!hit) throw new Error('Chrome을 찾지 못했다. CHROME 환경변수로 경로를 지정할 것');
  return hit;
}

fs.mkdirSync(outdir, { recursive: true });

if (widx === undefined) {
  const t0 = Date.now();
  const procs = [];
  const kids = [...Array(workers)].map((_, i) => new Promise((res, rej) => {
    const k = spawn(process.execPath, [process.argv[1], html, outdir, fpsS, workersS, stepS, String(i)], { stdio: 'inherit' });
    procs.push(k);
    k.on('exit', c => c ? rej(new Error('worker ' + i + ' exit ' + c)) : res());
  }));
  try { await Promise.all(kids); }
  catch (e) { procs.forEach(k => { try { k.kill(); } catch { } }); console.error('렌더 중단:', e.message, '(작업기 하나가 죽어 나머지도 멈췄다. 메모리 부족이면 작업기 수를 줄일 것)'); process.exit(1); }
  console.log('done', ((Date.now() - t0) / 1000).toFixed(0) + 's');
} else {
  const i = +widx;
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'cfe-chrome-'));
  const ch = spawn(findChrome(), ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + prof, `--window-size=${W},${H}`,
    '--hide-scrollbars', '--force-device-scale-factor=1', '--disable-checker-imaging', '--allow-file-access-from-files',
    '--no-first-run', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
  let ws, code = 0;
  try {
    // 포트 0 = Chrome이 빈 포트를 고른다(렌더 여러 개를 동시에 돌려도 부딪히지 않는다). 고른 포트는 프로필 폴더의 DevToolsActivePort 파일에 적힌다
    let target, port;
    for (let n = 0; n < 80 && !target; n++) {
      await new Promise(r => setTimeout(r, 250));
      try { port = port || +fs.readFileSync(path.join(prof, 'DevToolsActivePort'), 'utf8').split(/\r?\n/)[0]; } catch { continue; }
      try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch { }
    }
    if (!target) throw new Error('chrome not reachable');
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let id = 0; const pend = new Map();
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const [r, j] = pend.get(d.id); pend.delete(d.id); d.error ? j(new Error(d.error.message)) : r(d.result); } };
    const send = (method, params = {}) => new Promise((r, j) => { pend.set(++id, [r, j]); ws.send(JSON.stringify({ id, method, params })); });
    const ev = async (expr, awaitPromise = false) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 800)); return r.result.value; };
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await send('Page.enable');
    await send('Page.navigate', { url: pathToFileURL(path.resolve(html)).href });
    for (let n = 0; ; n++) { await new Promise(r => setTimeout(r, 300)); if (await ev('window.READY===true').catch(() => false)) break; if (n > 200) throw new Error('page not ready (window.READY가 true가 되지 않음)'); }
    const size = await ev("typeof W === 'undefined' ? null : [W, H]");          // 캔버스 크기에 화면을 맞춘다(세로·정사각형 영상)
    if (size && (size[0] !== W || size[1] !== H)) {
      if (process.env.W || process.env.H) throw new Error(`크기 불일치: 페이지 캔버스 ${size[0]}x${size[1]}, 환경변수 W×H ${W}x${H}. W·H를 빼거나 같게`);
      await send('Emulation.setDeviceMetricsOverride', { width: size[0], height: size[1], deviceScaleFactor: 1, mobile: false });
      await ev('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))', true);
    }
    const pageFps = await ev("typeof FPS === 'undefined' ? null : FPS");
    if (pageFps != null && pageFps !== fps) throw new Error(`fps 불일치: 페이지 FPS=${pageFps}, 렌더 인자 fps=${fps}. 둘을 같게 맞출 것(같은 그림이 두 번씩 나오거나 건너뛴다)`);
    const total = await ev('TOTAL');
    if (i === 0) {                                  // 효과음 큐(window.CUES)가 있으면 렌더 폴더에 저장 → music-for-video/scripts/sfx.py render
      const cues = await ev("typeof window.CUES === 'undefined' ? null : JSON.stringify(window.CUES.map(q => ({ fps: FPS, ...q })))");
      if (cues) { fs.writeFileSync(path.join(outdir, 'cues.json'), cues); console.log('효과음 큐', JSON.parse(cues).length, '개 → cues.json'); }
    }
    const nf = Math.round(Math.min(total, T1) * fps);
    let k = 0;
    for (let f = Math.round(T0 * fps); f < nf; f += step, k++) {
      if (k % workers !== i) continue;
      await ev(`seek(${f / fps})`, true);
      const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: Q });
      fs.writeFileSync(path.join(outdir, 'f' + String(f).padStart(5, '0') + '.jpg'), Buffer.from(shot.data, 'base64'));
      if (i === 0 && k % (workers * 100) === 0) console.log('frame', f, '/', nf);
    }
  } catch (e) { console.error('worker ' + i + ':', e.message); code = 1; }
  finally {
    try { ws && ws.close(); } catch { }
    ch.kill(); await new Promise(r => { ch.once('exit', r); setTimeout(r, 3000); });
    for (let n = 0; n < 5; n++) { try { fs.rmSync(prof, { recursive: true, force: true }); break; } catch { await new Promise(r => setTimeout(r, 400)); } }   // 임시 프로필 정리(mkdtemp로 만든 폴더만)
  }
  process.exit(code);
}
