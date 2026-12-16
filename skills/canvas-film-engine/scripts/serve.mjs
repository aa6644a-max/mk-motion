// 미리보기 화면용 작은 로컬 서버(의존성 없음). 이 컴퓨터(127.0.0.1)에서만 열린다.
// 왜: 크롬은 file:// 로 연 페이지에서 ES 모듈(three.js 등)을 막는다. 고전 <script>만 쓰는 영상은 서버 없이 열어도 된다.
// 사용: node serve.mjs <영상.html> [포트=5178] [--no-open]
//   영상 페이지와 엔진(template/) 둘 다 들어가는 가장 가까운 공통 폴더를 뿌리로 잡고, 미리보기 화면 주소를 연다.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), page = args.find(a => !a.startsWith('--') && !/^\d+$/.test(a));
const port = +(args.find(a => /^\d+$/.test(a)) || 5178), open = !args.includes('--no-open');
if (!page || !fs.existsSync(page)) { console.error('usage: node serve.mjs <film.html> [port] [--no-open]'); process.exit(2); }

const engineDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../template');
const pageAbs = path.resolve(page);
const a = path.dirname(pageAbs).split(path.sep), b = engineDir.split(path.sep);
let i = 0; while (i < a.length && i < b.length && a[i].toLowerCase() === b[i].toLowerCase()) i++;
const root = a.slice(0, i).join(path.sep) + path.sep;

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.glb': 'model/gltf-binary', '.hdr': 'application/octet-stream' };

http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.resolve(root, '.' + rel);
  if (!file.toLowerCase().startsWith(root.toLowerCase())) { res.writeHead(403).end(); return; }   // 뿌리 밖은 막는다
  fs.stat(file, (e, s) => {
    if (e || !s.isFile()) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
}).listen(port, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${port}/${path.relative(root, pageAbs).split(path.sep).map(encodeURIComponent).join('/')}?studio`;
  console.log('미리보기 화면:', url, '\n(끄려면 Ctrl+C)');
  if (open) {
    const cmd = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
    spawn(cmd[0], cmd[1], { stdio: 'ignore', detached: true }).unref();
  }
});
