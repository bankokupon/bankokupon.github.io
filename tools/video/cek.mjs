#!/usr/bin/env node
/* Banko haftalık video, 4. adım: kareleri çizip videoya çevirir.
   node cek.mjs <klasör (zaman.json + ses.wav)> <çıktı öneki>   -> önek.mp4, önek.jpg (kapak), önek-kapak.jpg (ana sayfa kartı)
   node cek.mjs <klasör> --kare 3.5,12 <önek>                    -> yalnız o saniyelerin resimleri (deneme) */
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..', '..'), req = createRequire(import.meta.url);
let pw; try { pw = req('playwright-core') } catch { pw = createRequire('/')(process.env.PLAYWRIGHT || 'playwright') }
const [dir, ...a] = process.argv.slice(2), kare = a[0] === '--kare' ? a[1].split(',').map(Number) : null, cikti = kare ? a[2] : a[0];
const Z = JSON.parse(fs.readFileSync(path.join(dir, 'zaman.json'), 'utf8')), oku = f => fs.readFileSync(f, 'utf8').replace(/<metadata[\s\S]*?<\/metadata>/, '');
const svg = { av: Object.fromEntries(fs.readdirSync(path.join(ROOT, 'av')).map(f => [f.slice(0, -4), oku(path.join(ROOT, 'av', f))])), sunucu: { banu: oku(path.join(HERE, 'sunucu', 'banu.svg')), koray: oku(path.join(HERE, 'sunucu', 'koray.svg')) } };

const TIP = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(HERE, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (!f.startsWith(HERE) || !fs.existsSync(f)) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': TIP[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r) }).listen(0, '127.0.0.1');
await once(srv, 'listening');
const b = await pw.chromium.launch(process.env.CHROME_KANAL ? { channel: process.env.CHROME_KANAL } : {});
const sayfa = async () => { const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on('pageerror', e => { console.error('sayfa hatası:', e.message); process.exit(1) }); await p.goto(`http://127.0.0.1:${srv.address().port}/sahne.html`); await p.waitForFunction(() => window.hazirla); await p.evaluate(([z, s]) => window.hazirla(z, s), [Z, svg]); return p };
const yaz = (f, u) => fs.writeFileSync(f, Buffer.from(u.slice(u.indexOf(',') + 1), 'base64'));

if (kare) {
  const p = await sayfa(); for (const t of kare) yaz(`${cikti}-${t}.jpg`, await p.evaluate(t => { window.ciz(t); return document.getElementById('c').toDataURL('image/jpeg', .9) }, t));
} else {
  const N = Math.floor(Z.sure * Z.fps), k = Math.max(1, Math.min(4, os.cpus().length)), P = await Promise.all(Array.from({ length: k }, sayfa)), GR = 6, bek = new Map(); let sira = 0, yazilan = 0;
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(Z.fps), '-i', '-', '-i', path.join(dir, 'ses.wav'), '-c:v', 'libx264', '-preset', 'medium', '-crf', '28', '-pix_fmt', 'yuv420p', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-shortest', cikti + '.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] });
  const bitis = once(ff, 'close'), t0 = Date.now();
  let kilit = Promise.resolve(); const bosalt = () => kilit = kilit.then(async () => { while (bek.has(yazilan)) { const l = bek.get(yazilan); bek.delete(yazilan++); for (const u of l) if (!ff.stdin.write(Buffer.from(u.slice(23), 'base64'))) await once(ff.stdin, 'drain') } });
  await Promise.all(P.map(async p => { for (; ;) { const q = sira++; if (q * GR >= N) return; const l = await p.evaluate(([a, z, f]) => { const c = document.getElementById('c'), o = []; for (let i = a; i < z; i++) { window.ciz(i / f); o.push(c.toDataURL('image/jpeg', .93)) } return o }, [q * GR, Math.min(N, (q + 1) * GR), Z.fps]); bek.set(q, l); await bosalt() } }));
  await kilit; ff.stdin.end(); const [kod] = await bitis; if (kod) throw new Error('ffmpeg hata verdi: ' + kod);
  yaz(cikti + '.jpg', await P[0].evaluate(() => window.kapak(false))); yaz(cikti + '-kapak.jpg', await P[0].evaluate(() => window.kapak(true)));
  console.log(`video: ${N} kare, ${((Date.now() - t0) / 1000).toFixed(0)} sn'de çizildi, ${(fs.statSync(cikti + '.mp4').size / 1e6).toFixed(1)} MB`);
}
await b.close(); srv.close();
