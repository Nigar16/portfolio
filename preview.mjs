/* Shows the website on this computer: node preview.mjs, then open http://localhost:4321/ */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from './build.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(ROOT, 'dist'), PORT = +process.env.PORT || 4321;
const TYPES = { '.html':'text/html; charset=utf-8', '.yml':'text/yaml; charset=utf-8', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.png':'image/png', '.webp':'image/webp', '.svg':'image/svg+xml', '.pdf':'application/pdf' };
const again = () => { try { console.log(build()); } catch (e) { console.error('Not updated. ' + e.message); } };
again(); let wait; for (const d of ['content', 'public', 'src']) fs.watch(path.join(ROOT, d), { recursive:true }, () => { clearTimeout(wait); wait = setTimeout(again, 200); });
http.createServer((q, s) => {
  let p; try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { s.writeHead(400).end(); return; }
  let f = path.join(OUT, p); if (f !== OUT && !f.startsWith(OUT + path.sep)) { s.writeHead(403).end(); return; }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) { if (!p.endsWith('/')) { s.writeHead(302, { location:p + '/' }).end(); return; } f = path.join(f, 'index.html'); }
  fs.readFile(f, (e, b) => e ? s.writeHead(404, { 'content-type':'text/plain' }).end('Not found') : s.writeHead(200, { 'content-type':TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control':'no-store' }).end(b));
}).listen(PORT, '127.0.0.1', () => console.log(`Open http://localhost:${PORT}/`));
