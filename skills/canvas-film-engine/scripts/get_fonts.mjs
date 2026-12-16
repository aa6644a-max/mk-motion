// 글꼴 받기: template/fonts/fonts.json의 글꼴을 template/fonts/files/에 내려받고 fonts.css를 만든다(Node 18+, 의존성 없음).
//   node scripts/get_fonts.mjs            모두(약 70MB, 한글 글꼴이 크다)
//   node scripts/get_fonts.mjs PT HAHM    고른 것만
// 이미 받은 파일은 건너뛴다. 영상 페이지에서: <link rel="stylesheet" href="(상대 경로)/template/fonts/fonts.css">
//   그 뒤 캔버스 글꼴은 alias로 쓴다: c.font = '700 120px HAHM'. ready([...])에 쓰는 글꼴을 넣어야 렌더 전에 다 불러온다.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'template', 'fonts');
const M = JSON.parse(readFileSync(join(root, 'fonts.json'), 'utf8'));
const pick = process.argv.slice(2).map(s => s.toUpperCase());
const dir = join(root, 'files'); mkdirSync(join(dir, 'licenses'), { recursive: true });
const url = u => u.startsWith('http') ? u : M.gf + u;
async function get(u, out) {
  if (existsSync(out)) return 'skip';
  const r = await fetch(url(u)); if (!r.ok) throw new Error(`${r.status} ${url(u)}`);
  writeFileSync(out, Buffer.from(await r.arrayBuffer())); return 'ok';
}
let css = '/* scripts/get_fonts.mjs가 만든다. 직접 고치지 말 것 */\n', bad = 0;
for (const F of M.fonts) {
  const want = !pick.length || pick.includes(F.alias);
  for (const [file, src, w] of F.files) {
    const style = w === 'italic' ? 'italic' : 'normal', weight = typeof w === 'number' ? w : (F.weight || '400');
    if (want) try { const s = await get(src, join(dir, file)); console.log(`${s.padEnd(4)} ${F.alias.padEnd(9)} ${file}`); } catch (e) { bad++; console.log(`FAIL ${F.alias} ${e.message}`); }
    if (existsSync(join(dir, file))) css += `@font-face{font-family:'${F.alias}';src:url('files/${encodeURIComponent(file)}');font-weight:${weight};font-style:${style};font-display:block}\n`;
  }
  if (want) try { await get(F.license, join(dir, 'licenses', `OFL-${F.alias}.txt`)); } catch (e) { console.log(`FAIL license ${F.alias}`); }
}
writeFileSync(join(root, 'fonts.css'), css);
console.log(bad ? `${bad}개 실패` : 'fonts.css 완료');
