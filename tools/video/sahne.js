/* Banko haftalık video: bütün görüntü bu dosyada çizilir. ciz(t) verilen saniyenin karesini çizer (rastgelelik yok, aynı t hep aynı kare).
   window.hazirla(zaman, svgler) resimleri yükler; window.ciz(t) kareyi çizer. */
const W = 1080, H = 1920, C = document.getElementById('c'), X = C.getContext('2d', { alpha: false });
let g = X, Z = null, T = 0, KIT = {}, KAR = {}, ARKA = {};
const SARI = '#ffd23f', KRM = '#ff5a5f', YSL = '#22d17a', INK = '#eef6f1', MUT = '#9dbcab', MED = { 1: '#ffd23f', 2: '#cfd8de', 3: '#e0965a' };

/* ---------- küçük yardımcılar ---------- */
const kis = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ara = (a, b, k) => a + (b - a) * k;
const ge = (t, a, d) => kis((t - a) / d), yum = k => 1 - (1 - k) ** 3, io = k => k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
const pop = k => k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; // hafif taşan giriş
const rs = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x) };
const say = n => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const kat = f => { g.save(); f(); g.restore() };
const yer = (x, y, s, r, f) => kat(() => { g.translate(x, y); if (r) g.rotate(r); g.scale(s, s); f() });
const kutu = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r) };
const dolu = (x, y, w, h, r, c) => { kutu(x, y, w, h, r); g.fillStyle = c; g.fill() };
const F = { b: s => `800 ${s}px BS, sans-serif`, a: s => `700 ${s}px AR, sans-serif`, k: s => `800 ${s}px AR, sans-serif` };
function yazi(t, x, y, font, c = INK, o = {}) {
  let m = +font.match(/ (\d+(?:\.\d+)?)px/)[1]; g.font = font; t = String(t);
  if (o.en) { const w = g.measureText(t).width; if (w > o.en) { const s = Math.max(m * o.en / w, m * (o.min || .55)); g.font = font.replace(/ \d+(\.\d+)?px/, ` ${s}px`); while (g.measureText(t).width > o.en && t.length > 2) t = t.replace(/…$/, '').slice(0, -1) + '…' } }
  g.textAlign = o.al || 'left'; g.textBaseline = o.bl || 'alphabetic'; g.fillStyle = c; g.fillText(t, x, y); return g.measureText(t).width;
}
const ort = (t, x, y, font, c, o) => yazi(t, x, y, font, c, { al: 'center', ...o });

/* ---------- resimler ---------- */
const yukle = (svg, w, h = w) => new Promise((ok, no) => {
  const i = new Image(); i.onload = () => { const c = new OffscreenCanvas(w, h), q = c.getContext('2d'); q.drawImage(i, 0, 0, w, h); ok(c.transferToImageBitmap()) }; i.onerror = () => no(new Error('resim yüklenemedi: ' + svg.slice(0, 80)));
  i.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
});
const tuval = (w, h, f) => { const c = new OffscreenCanvas(w, h), o = g; g = c.getContext('2d'); f(); g = o; return c.transferToImageBitmap() };

/* Karakter: sitedeki profil çizimi (Avataaars) gövde ve kafa diye ikiye ayrılır; ağız, göz ve kaşları biz çizeriz ki konuşup mimik yapabilsin. */
const BAS = 'M132 36a56 56 0 0 0-56 56v6.17A12 12 0 0 0 66 110v14a12 12 0 0 0 10.3 11.88A56 56 0 0 0 187.7 135.88 12 12 0 0 0 198 124v-14a12 12 0 0 0-10-11.83V92a56 56 0 0 0-56-56Z';
async function karakter(svg, kit) {
  const d = new DOMParser().parseFromString(svg, 'image/svg+xml'), kok = d.querySelector('g[transform="translate(8)"]'), ch = [...kok.children], S = new XMLSerializer();
  const ten = ch[0].getAttribute('fill'), al = k => ch.find(x => x.getAttribute('transform') === k);
  const xml = l => l.filter(Boolean).map(x => S.serializeToString(x)).join('').replace(/var\(--kit,\s*([^)]+)\)/g, kit || '$1');
  const zemin = d.querySelector('g[mask] > rect')?.getAttribute('fill') || 'transparent';
  const sar = ic => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -20 280 300" width="840" height="900"><g transform="translate(8)">${ic}</g></svg>`;
  const kafaUst = ch.slice(ch.indexOf(al('translate(76 82)')) + 1);
  return {
    ten, zemin,
    govde: await yukle(sar(`<clipPath id="k"><rect x="-8" y="160" width="280" height="130"/></clipPath><g clip-path="url(#k)">${xml([ch[0], ch[1]])}</g>${xml([al('translate(0 170)')])}`), 840, 900),
    kafa: await yukle(sar(`<path d="${BAS}" fill="${ten}"/>${xml([al('translate(104 122)')])}`), 840, 900),
    ust: await yukle(sar(xml(kafaUst)), 840, 900)
  };
}
const P2 = {}, yol = s => P2[s] ||= new Path2D(s);
const KAS = {
  duz: 'M15.63 17.16c3.92-5.51 14.65-8.6 23.9-6.33a2 2 0 1 0 .95-3.88c-10.74-2.64-23.17.94-28.11 7.9a2 2 0 0 0 3.26 2.3ZM96.37 17.16c-3.91-5.51-14.65-8.6-23.9-6.33a2 2 0 1 1-.95-3.88c10.74-2.64 23.17.94 28.11 7.9a2 2 0 0 1-3.26 2.3Z'
};
const MUTLU = 'M16.16 22.45c1.85-3.8 6-6.45 10.84-6.45 4.81 0 8.96 2.63 10.82 6.4.55 1.13-.24 2.05-1.03 1.37a15.05 15.05 0 0 0-9.8-3.43c-3.73 0-7.12 1.24-9.55 3.23-.9.73-1.82-.01-1.28-1.12ZM74.16 22.45c1.85-3.8 6-6.45 10.84-6.45 4.81 0 8.96 2.63 10.82 6.4.55 1.13-.24 2.05-1.03 1.37a15.05 15.05 0 0 0-9.8-3.43c-3.74 0-7.13 1.24-9.56 3.23-.9.73-1.82-.01-1.28-1.12Z';
function agiz(o, yuz) { // o: 0 kapalı .. 1 açık; merkez (54, 13)
  if (yuz === 'aglama') yuz = 'uzgun'; const kot = yuz === 'uzgun' || yuz === 'kizgin';
  if (o < .1) {
    g.strokeStyle = 'rgba(0,0,0,.68)'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath();
    if (yuz === 'uzgun') { g.moveTo(42, 26); g.quadraticCurveTo(54, 15, 66, 26) } else if (yuz === 'kizgin') { g.moveTo(43, 21); g.lineTo(65, 21) } else if (yuz === 'sinsi') { g.moveTo(42, 18); g.quadraticCurveTo(56, 27, 67, 15) } else { g.moveTo(41, 16); g.quadraticCurveTo(54, 27, 67, 16) }
    g.stroke(); return;
  }
  const w = 13 + 6 * o - (yuz === 'saskin' ? 3 : 0), h = 5 + 17 * o, y = 14; const p = new Path2D(); p.moveTo(54 - w + 2, y); p.lineTo(54 + w - 2, y); p.quadraticCurveTo(54 + w + 1, y, 54 + w, y + 3); p.bezierCurveTo(54 + w * .86, y + h * 1.12, 54 - w * .86, y + h * 1.12, 54 - w, y + 3); p.quadraticCurveTo(54 - w - 1, y, 54 - w + 2, y);
  kat(() => { g.fillStyle = 'rgba(38,14,14,.88)'; g.fill(p); g.clip(p); if (o > .35) { g.fillStyle = '#FF4F6D'; g.beginPath(); g.ellipse(54, y + h + 1, w * .72, h * .42, 0, 0, 7); g.fill() } g.fillStyle = '#fff'; g.fillRect(54 - w * .8, y - 1, w * 1.6, kot ? 4 : 3 + 2.4 * o) });
}
function gozler(yuz, kirp, bak) {
  const kr = '#000', al = .62;
  kat(() => {
    g.globalAlpha *= al; g.fillStyle = kr;
    if (yuz === 'mutlu') return g.fill(yol(MUTLU));
    if (yuz === 'saskin') { kat(() => { g.globalAlpha /= al; g.fillStyle = '#fff'; for (const x of [30, 82]) { g.beginPath(); g.arc(x, 22, 13, 0, 7); g.fill() } }) }
    for (const x of [30, 82]) { g.beginPath(); g.ellipse(x + bak * 3, 22, 6, Math.max(.9, 6 * kirp * (yuz === 'sinsi' ? .62 : 1)), 0, 0, 7); g.fill() }
    if (yuz === 'aglama') { g.globalAlpha = 1; g.fillStyle = '#7fd0ff'; for (const [x, f] of [[25, 0], [87, .5]]) { const k = (T * .9 + f) % 1; g.globalAlpha = 1 - k; g.beginPath(); g.ellipse(x, 34 + k * 46, 5, 7, 0, 0, 7); g.fill() } }
  });
}
function kaslar(yuz, en) {
  const y = yuz === 'saskin' ? -7 : -en * 4; g.fillStyle = 'rgba(0,0,0,.6)';
  if (yuz === 'kizgin' || yuz === 'uzgun' || yuz === 'aglama') { const s = yuz === 'kizgin' ? 1 : -1; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 4.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(17, 11 - 4 * s); g.lineTo(40, 11 + 3.5 * s); g.moveTo(95, 11 - 4 * s); g.lineTo(72, 11 + 3.5 * s); g.stroke(); return }
  if (yuz === 'sinsi') { kat(() => { g.beginPath(); g.rect(0, -20, 56, 60); g.clip(); g.translate(0, -6); g.fill(yol(KAS.duz)) }); kat(() => { g.beginPath(); g.rect(56, -20, 60, 60); g.clip(); g.translate(0, 3); g.fill(yol(KAS.duz)) }); return }
  g.translate(0, y); g.fill(yol(KAS.duz));
}
/* (x, y): gövdenin alt ortası, s: 280 birimlik çizimin ölçeği */
function kisi(k, x, y, s, o = {}) {
  const { agz = 0, yuz = '', no = 0, egim = 0, sal = 1, burun = 0, tac = 0, en = 0, bak = 0 } = o, ph = no * 1.7;
  const nefes = Math.sin(T * 1.9 + ph) * 1.1 * sal, bas = (Math.sin(T * 1.15 + ph) * .022 + Math.sin(T * 2.7 + ph * 2) * .012) * sal + egim + (en ? Math.sin(T * 9 + ph) * .012 * en : 0);
  const kk = (T * .31 + rs(no + 3)) % 1, kirp = kk < .035 ? Math.abs(kk / .0175 - 1) : 1;
  kat(() => {
    g.translate(x, y); g.scale(s, s); g.translate(-140, -280);
    g.drawImage(k.govde, 0, -20 + nefes * .5, 280, 300);
    g.translate(140, 190); g.rotate(bas); g.translate(-140, -190 + nefes - en * 1.6);
    g.drawImage(k.kafa, 0, -20, 280, 300);
    kat(() => { g.translate(86, 134); agiz(agz, yuz) }); kat(() => { g.translate(84, 90); gozler(yuz, kirp, bak) }); kat(() => { g.translate(84, 82); kaslar(yuz, en) });
    g.drawImage(k.ust, 0, -20, 280, 300);
    if (burun) yer(140, 133, burun, 0, () => { const r = g.createRadialGradient(-5, -6, 1, 0, 0, 17); r.addColorStop(0, '#ff9a90'); r.addColorStop(.35, '#ff3b3b'); r.addColorStop(1, '#b80f1c'); g.fillStyle = r; g.beginPath(); g.arc(0, 0, 16, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(-5, -7, 4, 2.6, -.6, 0, 7); g.fill() });
    if (o.sapka) sapkaCiz();
    if (tac) kat(() => { g.translate(140, 40 - (1 - tac) * 160); g.rotate(-.06); g.globalAlpha = kis(tac * 3); tacCiz() });
  });
}
function sapkaCiz() { // yılbaşı şapkası
  kat(() => {
    g.translate(140, 52); g.rotate(-.05); const u = Math.sin(T * 2.3) * 3, q = g.createLinearGradient(-60, 0, 70, 0); q.addColorStop(0, '#e02b36'); q.addColorStop(1, '#a81320'); g.fillStyle = q;
    g.beginPath(); g.moveTo(-68, 2); g.bezierCurveTo(-62, -52, -18, -84, 34, -72); g.bezierCurveTo(74, -62, 94, -30, 98 + u, 6); g.bezierCurveTo(84, -14, 74, -20, 62, -20); g.lineTo(68, 2); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(98 + u, 14, 15, 0, 7); g.fill(); g.fillStyle = '#f4f8fb'; g.beginPath(); g.roundRect(-78, -12, 156, 30, 15); g.fill(); g.fillStyle = 'rgba(120,150,175,.22)'; g.beginPath(); g.roundRect(-74, 6, 148, 11, 6); g.fill();
  });
}
const yb = () => Z.tema === 'yilbasi';
function kar(n = 90, on = 1) { if (!yb()) return; kat(() => { g.fillStyle = '#fff'; for (let i = 0; i < n; i++) { const d = .4 + rs(i) * .9, y = (rs(i + 50) * 2000 + T * 130 * d) % 2000 - 40, x = (rs(i + 90) * 1160 + Math.sin(T * .8 + i) * 26 + T * 16 * d) % 1160 - 40; g.globalAlpha = (.3 + .5 * rs(i + 7)) * on; g.beginPath(); g.arc(x, y, 2.5 + d * 4, 0, 7); g.fill() } }) }
function isiklar(y = 150) { // ışık zinciri
  if (!yb()) return; const R = ['#ff5a5f', '#ffd23f', '#22d17a', '#5cc8ff']; kat(() => { g.strokeStyle = '#0a2418'; g.lineWidth = 5; const f = x => y + Math.abs(Math.sin((x + 20) / 280 * Math.PI)) * 34; g.beginPath(); for (let x = -20; x <= 1100; x += 10) g.lineTo(x, f(x)); g.stroke(); for (let i = 0; i < 20; i++) { const x = 8 + i * 56, on = .45 + .55 * (Math.sin(T * 3.4 + i * 1.7) > -.1); g.globalAlpha = on * .3; g.fillStyle = R[i % 4]; g.beginPath(); g.arc(x, f(x) + 15, 25, 0, 7); g.fill(); g.globalAlpha = .4 + .6 * on; g.beginPath(); g.ellipse(x, f(x) + 14, 9, 13, 0, 0, 7); g.fill() } });
}
function tacCiz() {
  const p = new Path2D('M-46 0 L-54 -44 L-26 -22 L0 -58 L26 -22 L54 -44 L46 0 Q0 12 -46 0Z'), gr = g.createLinearGradient(0, -58, 0, 8); gr.addColorStop(0, '#fff0a0'); gr.addColorStop(.5, '#ffd23f'); gr.addColorStop(1, '#d99a12');
  g.fillStyle = gr; g.fill(p); g.lineWidth = 2.5; g.strokeStyle = '#a8740c'; g.lineJoin = 'round'; g.stroke(p);
  for (const [x, y, c] of [[-54, -46, '#ff5a5f'], [0, -60, '#ff5a5f'], [54, -46, '#ff5a5f'], [-22, -8, '#22d17a'], [0, -6, '#5cc8ff'], [22, -8, '#22d17a']]) { g.beginPath(); g.arc(x, y, y < -30 ? 6 : 4.5, 0, 7); g.fillStyle = c; g.fill() }
}
/* yuvarlak profil resmi: merkez (x, y), yarıçap r */
function yuvar(id, x, y, r, o = {}) {
  const k = KAR[id], b = Z.kisi[id]; kat(() => {
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = k ? k.zemin === 'transparent' ? '#0f7a47' : k.zemin : b?.renk || '#0f7a47'; g.fill();
    if (o.cizgi) { g.lineWidth = o.kalin || 6; g.strokeStyle = o.cizgi; g.stroke() }
    if (k) { g.beginPath(); g.arc(x, y, r - (o.cizgi ? (o.kalin || 6) / 2 : 0), 0, 7); g.clip(); kisi(k, x, y + r * 1.02, r * 2.04 / 280, { sal: .4, no: x + y, ...o }) }
    else ort((b?.ad || '?').slice(0, 1).toLocaleUpperCase('tr'), x, y + r * .36, F.b(r * 1.05), '#fff');
  });
}
/* kahraman çizimi: profil resmi yoksa forma rengi daire */
function kahraman(id, x, y, s, o) { if (KAR[id]) kisi(KAR[id], x, y, s, o); else yuvar(id, x, y - 120 * s, 100 * s, {}) }

/* ---------- arka planlar (bir kez çizilir) ---------- */
function arkaKur() {
  const parla = (x, y, r, c, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, 'transparent'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1 };
  const tribun = (y0, y1, n, a) => { for (let i = 0; i < n; i++) { const x = rs(i) * W, y = ara(y0, y1, rs(i + 9999)), c = ['#2f8f60', '#1f6f49', '#c9b04a', '#d9e8df', '#8c3b41', '#2a7d9b'][i % 6]; g.globalAlpha = a * (.25 + .75 * rs(i + 777)); g.fillStyle = c; g.beginPath(); g.arc(x, y, 3 + rs(i + 5) * 3.4, 0, 7); g.fill() } g.globalAlpha = 1 };
  const direk = (x, y, s) => kat(() => { g.translate(x, y); g.scale(s, s); g.fillStyle = '#0a2a1b'; g.fillRect(-7, 0, 14, 460); g.fillRect(-120, -64, 240, 92); for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { g.fillStyle = '#fffbe2'; g.beginPath(); g.arc(-94 + i * 47, -40 + j * 44, 16, 0, 7); g.fill() } });
  ARKA.stad = tuval(W, H, () => {
    let q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#04120c'); q.addColorStop(.42, '#0b3a25'); q.addColorStop(.62, '#0f5a38'); q.addColorStop(1, '#06170f'); g.fillStyle = q; g.fillRect(0, 0, W, H);
    direk(130, 420, 1); direk(950, 420, 1); parla(130, 400, 560, '#d8ffe6', .42); parla(950, 400, 560, '#d8ffe6', .42);
    g.fillStyle = '#072116'; g.beginPath(); g.moveTo(0, 520); g.quadraticCurveTo(540, 700, W, 520); g.lineTo(W, 1130); g.quadraticCurveTo(540, 1050, 0, 1130); g.fill();
    kat(() => { g.beginPath(); g.moveTo(0, 535); g.quadraticCurveTo(540, 715, W, 535); g.lineTo(W, 1100); g.quadraticCurveTo(540, 1020, 0, 1100); g.clip(); tribun(520, 1100, 5200, .5); g.strokeStyle = 'rgba(3,16,10,.75)'; g.lineWidth = 16; for (const d of [0, 190, 380]) { g.beginPath(); g.moveTo(0, 690 + d * .9); g.quadraticCurveTo(540, 850 + d * .55, W, 690 + d * .9); g.stroke() } });
    q = g.createLinearGradient(0, 1080, 0, H); q.addColorStop(0, '#12814c'); q.addColorStop(1, '#073a22'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 1100); g.quadraticCurveTo(540, 1030, W, 1100); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    kat(() => { g.beginPath(); g.moveTo(0, 1100); g.quadraticCurveTo(540, 1030, W, 1100); g.lineTo(W, H); g.lineTo(0, H); g.clip(); g.fillStyle = 'rgba(255,255,255,.055)'; for (let i = -6; i < 7; i += 2) { g.beginPath(); g.moveTo(540 + i * 95, 1030); g.lineTo(540 + (i + 1) * 95, 1030); g.lineTo(540 + (i + 1) * 300, H); g.lineTo(540 + i * 300, H); g.fill() } g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 7; g.beginPath(); g.ellipse(540, 1500, 470, 170, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(0, 1500); g.lineTo(W, 1500); g.stroke() });
  });
  ARKA.studyo = tuval(W, H, () => { // aynı stadyum, odak dışı: stüdyo camının arkası
    const kc = tuval(W / 4, H / 4, () => { g.filter = 'blur(5px)'; g.drawImage(ARKA.stad, 0, 0, W / 4, H / 4) }); g.imageSmoothingQuality = 'high'; g.drawImage(kc, 0, 0, W, H);
    let q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, 'rgba(3,14,9,.72)'); q.addColorStop(.5, 'rgba(3,14,9,.42)'); q.addColorStop(1, 'rgba(3,14,9,.85)'); g.fillStyle = q; g.fillRect(0, 0, W, H);
    for (const x of [-10, 1062]) { g.fillStyle = '#0a2418'; g.fillRect(x, 0, 28, H); g.fillStyle = SARI; g.fillRect(x < 0 ? 18 : 1058, 0, 4, H) }
  });
  ARKA.koyu = tuval(W, H, () => { const q = g.createRadialGradient(540, 760, 80, 540, 900, 1300); q.addColorStop(0, '#3a1420'); q.addColorStop(.55, '#180a10'); q.addColorStop(1, '#070405'); g.fillStyle = q; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(120,20,35,.28)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(i * 135 - 20, 0); g.quadraticCurveTo(i * 135 + 50, 700, i * 135 - 10, 1380); g.lineTo(i * 135 + 58, 1380); g.quadraticCurveTo(i * 135 + 105, 700, i * 135 + 48, 0); g.fill() } g.fillStyle = '#1d0c12'; g.fillRect(0, 1370, W, 560); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 1370, W, 4) });
  ARKA.masa = tuval(W, 560, () => {
    let q = g.createLinearGradient(0, 0, 0, 90); q.addColorStop(0, '#f4fbf6'); q.addColorStop(1, '#b9cfc2'); g.fillStyle = q; g.beginPath(); g.moveTo(20, 40); g.quadraticCurveTo(540, -14, 1060, 40); g.lineTo(1080, 92); g.quadraticCurveTo(540, 40, 0, 92); g.fill();
    q = g.createLinearGradient(0, 60, 0, 560); q.addColorStop(0, '#12693f'); q.addColorStop(1, '#063320'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 92); g.quadraticCurveTo(540, 40, 1080, 92); g.lineTo(1080, 560); g.lineTo(0, 560); g.fill();
    g.strokeStyle = SARI; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 100); g.quadraticCurveTo(540, 48, 1080, 100); g.stroke();
  });
  ARKA.isik = tuval(700, 1500, () => { const q = g.createLinearGradient(0, 0, 0, 1500); q.addColorStop(0, 'rgba(255,250,220,.55)'); q.addColorStop(1, 'rgba(255,250,220,0)'); g.fillStyle = q; g.filter = 'blur(14px)'; g.beginPath(); g.moveTo(310, 0); g.lineTo(390, 0); g.lineTo(650, 1500); g.lineTo(50, 1500); g.fill() });
}
function stad(krt = 0) {
  g.drawImage(ARKA.stad, 0, 0); // tribünde telefon ışıkları
  for (let i = 0; i < 46; i++) { const f = (T * .8 + rs(i * 3)) % 1; if (f < .16) { g.globalAlpha = Math.sin(f / .16 * Math.PI) * .9; g.fillStyle = '#fff'; g.beginPath(); g.arc(rs(i + Math.floor(T * .8 + rs(i * 3)) * 50) * W, 620 + rs(i + 400) * 420, 5, 0, 7); g.fill() } } g.globalAlpha = 1;
  if (krt) { g.fillStyle = `rgba(3,14,9,${krt})`; g.fillRect(0, 0, W, H) } kar(110);
}
function konfeti(t0, n = 130, sure = 4.5) {
  const t = T - t0; if (t < 0 || t > sure) return; const R = ['#ffd23f', '#22d17a', '#ff5a5f', '#5cc8ff', '#ffffff'];
  for (let i = 0; i < n; i++) { const yon = i % 2 ? 1 : -1, a = rs(i + 1) * .9 + .5, v = 900 + rs(i + 2) * 1100, x = (yon > 0 ? -20 : W + 20) + yon * Math.cos(a) * v * (1 - Math.exp(-t * 1.3)) / 1.3, y = 1250 - Math.sin(a) * v * 1.25 * (1 - Math.exp(-t * 1.3)) / 1.3 + 260 * t * t * .75; if (y > H) continue; kat(() => { g.globalAlpha = kis((sure - t) * 1.5); g.translate(x + Math.sin(t * 4 + i) * 16, y); g.rotate(t * (3 + rs(i) * 6) + i); g.scale(1, Math.cos(t * 7 + i)); g.fillStyle = R[i % 5]; g.fillRect(-11, -7, 22, 14) }) }
}
const kitCiz = (t, x, y, b) => KIT[t] && g.drawImage(KIT[t], x - b / 2, y - b / 2, b, b);

/* ---------- ortak kalıcı öğeler ---------- */
function ustluk() {
  yazi('BANKO', 56, 118, F.b(68), '#fff'); g.font = F.b(68); const w = g.measureText('BANKO').width; dolu(56 + w + 7, 105, 13, 13, 2, SARI);
  const t = `HAFTA ${Z.N} ÖZETİ`; g.font = F.k(29); const e = g.measureText(t).width + 40; dolu(W - 56 - e, 74, e, 52, 8, SARI); ort(t, W - 56 - e / 2, 110.5, F.k(29), '#1a1400');
}
const aktif = s => s.soz.find(r => T >= r.t0 - .12 && T < r.t1 + .14);
const enerji = k => { const a = Z.env[k], i = T * Z.fps, j = Math.floor(i); return ara(a[j] || 0, a[j + 1] || 0, i - j) };
function altyazi(s, kucukBas) {
  const r = aktif(s); if (!r) return; const giris = yum(ge(T, r.t0 - .12, .18)), renk = r.kim === 'banu' ? '#ff7b7b' : '#8fd0ff';
  let px = 50, satir; const ENM = kucukBas ? 700 : 880;
  const bol = en => { const l = [[]], bos = g.measureText(' ').width; let x = 0; for (const [w, a, b] of r.k) { const q = g.measureText(w).width; if (x + q > en && l.at(-1).length) { l.push([]); x = 0 } l.at(-1).push({ w, a, b, x, q }); x += q + bos } return l };
  for (; ; px -= 2) { g.font = F.k(px); satir = bol(ENM); if ((satir.length <= 3 && satir.every(l => l.at(-1).x + l.at(-1).q <= ENM)) || px < 34) break }
  for (let en = ENM - 20; en > 200; en -= 20) { const l = bol(en); if (l.length > satir.length || l.some(z => z.at(-1).x + z.at(-1).q > en)) break; satir = l } // satırlar eşit boyda
  const sh = px * 1.26, h = satir.length * sh + 46, y0 = 1742 - h, x0 = kucukBas ? 216 : 60, w0 = W - 60 - x0;
  kat(() => {
    g.globalAlpha = giris; g.translate(0, (1 - giris) * 24); dolu(x0, y0, w0, h, 22, 'rgba(2,12,8,.86)'); dolu(x0, y0 + 18, 7, h - 36, 4, renk);
    if (kucukBas) { const k = KAR['_' + r.kim], cy = y0 + h / 2; g.beginPath(); g.arc(128, cy, 80, 0, 7); g.fillStyle = r.kim === 'banu' ? '#134f36' : '#16384f'; g.fill(); g.lineWidth = 6; g.strokeStyle = renk; g.stroke(); kat(() => { g.beginPath(); g.arc(128, cy, 77, 0, 7); g.clip(); kisi(k, 128, cy + 92, .66, { agz: enerji(r.kim), en: enerji(r.kim), yuz: r.yuz || '', sapka: yb() }) }) }
    satir.forEach((l, i) => { const en = l.at(-1).x + l.at(-1).q, bx = x0 + w0 / 2 - en / 2 + 3, by = y0 + 23 + sh * i + px * .98; for (const o of l) { const on = T >= o.a && T < o.b; yazi(o.w, bx + o.x, by, F.k(px), on ? SARI : T >= o.b ? '#fff' : 'rgba(238,246,241,.45)') } });
  });
}
/* skor kartı: formalar, adlar, skor */
function skorKart(m, x, y, w, o = {}) {
  const h = o.h || 210, k = o.k ?? 1; kat(() => {
    dolu(x, y, w, h, 20, o.zemin || 'rgba(3,18,12,.82)'); dolu(x, y, 8, h, [20, 0, 0, 20], m.renk);
    const cy = y + h / 2, b = h * .52, sw = h * .98; kitCiz(m.ev, x + w * .19, cy - h * .13, b); kitCiz(m.dep, x + w * .81, cy - h * .13, b);
    const as = Math.round(h * .165), en = w * .33; ort(m.ev, x + w * .19, y + h * .87, F.k(as), INK, { en }); ort(m.dep, x + w * .81, y + h * .87, F.k(as), INK, { en });
    const [a, c] = m.skor.split('-'), sp = pop(k); yer(x + w / 2, cy, sp, 0, () => { dolu(-sw / 2, -h * .3, sw, h * .6, 14, '#fff'); ort(`${a} - ${c}`, 0, h * .155, F.b(h * .47), '#06140d', { en: sw * .88 }) });
  });
}

/* ---------- stüdyo ---------- */
const EK = { x: 70, y: 200, w: 940, h: 650 };
function ekran(s, ic) {
  const a = yum(ge(T, s.t0, .35)); kat(() => {
    g.shadowColor = 'rgba(34,209,122,.45)'; g.shadowBlur = 50; dolu(EK.x - 10, EK.y - 10, EK.w + 20, EK.h + 20, 30, '#0c2e1e'); g.shadowBlur = 0; const q = g.createLinearGradient(0, EK.y, 0, EK.y + EK.h); q.addColorStop(0, '#0f5f3a'); q.addColorStop(1, '#07281a'); dolu(EK.x, EK.y, EK.w, EK.h, 22, q);
    kutu(EK.x, EK.y, EK.w, EK.h, 22); g.clip(); g.fillStyle = 'rgba(255,255,255,.035)'; for (let i = -2; i < 8; i++) { const x = EK.x + i * 190 + (T * 26) % 190; g.beginPath(); g.moveTo(x, EK.y); g.lineTo(x + 80, EK.y); g.lineTo(x - 160, EK.y + EK.h); g.lineTo(x - 240, EK.y + EK.h); g.fill() }
    if (ic) { g.globalAlpha = a; g.translate(0, (1 - a) * 40); ic() }
  });
}
function el(x, y, s, r, ten, renk, f) { // kol + el
  kat(() => { g.translate(x, y); g.rotate(r); g.scale(s * f, s); g.fillStyle = renk; g.beginPath(); g.roundRect(-34, 34, 68, 230, 30); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-31, 20, 62, 28, 9); g.fill(); g.fillStyle = ten; g.beginPath(); g.roundRect(-29, -36, 58, 62, 24); g.fill(); g.strokeStyle = ten; g.lineCap = 'round'; g.lineWidth = 15; for (const [a, l] of [[-.26, 40], [-.08, 47], [.1, 45], [.28, 36]]) { g.beginPath(); g.moveTo(a * 78, -28); g.lineTo(a * 78 + Math.sin(a) * l, -28 - Math.cos(a) * l); g.stroke() } g.lineWidth = 16; g.beginPath(); g.moveTo(-22, 2); g.lineTo(-48, -20); g.stroke() });
}
function sunucular(s) {
  const r = aktif(s);
  for (const [k, x, no, renk, yon] of [['banu', 292, 1, '#d94e4e', 1], ['koray', 788, 2, '#262e33', -1]]) {
    const ben = r?.kim === k, e = enerji(k), ka = KAR['_' + k];
    const son = ben ? yum(ge(T, r.t0 + .1, .35)) * (1 - yum(ge(T, r.t1 - .1, .35))) : 0, dis = k === 'banu' ? -1 : 1;
    kisi(ka, x, 1378, yb() ? 1.72 : 1.92, { agz: e, en: e, no, yuz: ben ? r.yuz || '' : s.tip === 'acilis' || s.tip === 'kapanis' || (r?.yuz && T > ara(r.t0, r.t1, .55)) ? 'mutlu' : '', egim: ben ? 0 : yon * .035, bak: ben ? 0 : yon * .9, sapka: yb() });
    if (son > .01) el(x + dis * 205 + Math.sin(T * 3 + no) * 8, 1420 - son * 215 - e * 26, .92, dis * (.18 + Math.sin(T * 4.4 + no) * .10), ka.ten, renk, dis < 0 ? 1 : -1);
  }
}
function studyo(s, ic) {
  const r = aktif(s), yk = r?.yakin && T >= r.t0 - .1; let cam = { z: 1.0 + .018 * Math.sin(T * .35), x: 540, y: 960 };
  if (yk) { const k = ge(T, r.t0 - .1, 3); cam = { z: 1.62 + .07 * k, x: r.kim === 'banu' ? 330 : 750, y: 1190 } }
  kat(() => {
    g.translate(540, 960); g.scale(cam.z, cam.z); g.translate(-cam.x, -cam.y); if (yk) { g.translate(0, 60) }
    g.drawImage(ARKA.studyo, -120, -200, W + 240, H + 400); isiklar(150); ekran(s, yk ? null : ic); sunucular(s); g.drawImage(ARKA.masa, -30, 1318, W + 60, 580);
    if (yb()) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-30, 1398); g.quadraticCurveTo(540, 1352, W + 30, 1398); for (let i = 22; i >= 0; i--) { const x = -30 + i * 52, u = 1398 - 23 * (1 - ((x - 540) / 570) ** 2); g.quadraticCurveTo(x + 26, u + 24 + rs(i) * 26, x, u + 8) } g.fill() }
    for (const [ad, x, c] of [['BANU', 292, '#d94e4e'], ['KORAY', 788, '#2b6f9b']]) { dolu(x - 92, 1424, 184, 54, 10, '#fff'); dolu(x - 92, 1424, 10, 54, [10, 0, 0, 10], c); ort(ad, x + 4, 1465, F.b(44), '#0a2418') }
    // masa üstü: kupa ve kâğıt
    kat(() => { g.translate(540, 1338); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-34, -58, 68, 74, [6, 6, 16, 16]); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 10; g.beginPath(); g.arc(38, -24, 19, -1.4, 1.4); g.stroke(); g.fillStyle = '#0f7a47'; ort('B', 0, 0, F.b(46), '#0f7a47') });
  });
}
const basl = (t, y = 292, c = INK, b = 84) => ort(t, 540, y, F.b(b), c, { en: EK.w - 80 });

/* ---------- sahneler ---------- */
const SAHNE = {
  acilis(s) { studyo(s, () => { const v = s.veri, k = pop(ge(T, s.t0 + .1, .5)); yer(540, 400, k, 0, () => ort(`Hafta ${Z.N}`, 0, 60, F.b(220), '#fff')); const alt = /^Hafta \d+$/i.test(v.baslik) ? '' : v.baslik.replace(/^\d+\.\s*Hafta\s*/i, ''); if (alt) ort(alt, 540, 556, F.b(76), SARI, { en: 820 }); ort(v.etiket, 540, alt ? 624 : 570, F.a(44), MUT); [[v.mac, 'maç'], [v.n, 'oyuncu']].forEach(([n, l], i) => { const x = 540 + (i ? 150 : -150); ort(String(Math.round(n * yum(ge(T, s.t0 + .5, .9)))), x, 762, F.b(96), SARI); ort(l, x, 806, F.a(32), INK) }) }) },
  yikim(s) {
    studyo(s, () => {
      const v = s.veri, a = v.ana, d = v.diger.length; basl('Haftanın yıkımı', 296, KRM); skorKart(a, 120, 330, 840, { h: d ? 218 : 260, k: ge(T, s.t0 + .9, .35) });
      const oy = d ? 610 : 680; const n = a.n, ar = Math.min(62, 780 / n), x0 = 540 - ar * (n - 1) / 2; // her oyuncu bir top: bilen yeşil, bilemeyen kırmızı
      for (let i = 0; i < n; i++) { const k = pop(ge(T, s.t0 + 1.7 + i * .07, .3)), ok = i < a.k; yer(x0 + i * ar, oy - 12, k, 0, () => { g.beginPath(); g.arc(0, 0, ar * .38, 0, 7); g.fillStyle = ok ? YSL : KRM; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round'; const q = ar * .15; g.beginPath(); if (ok) { g.moveTo(-q, 0); g.lineTo(-q * .2, q * .8); g.lineTo(q * 1.1, -q * .8) } else { g.moveTo(-q, -q); g.lineTo(q, q); g.moveTo(q, -q); g.lineTo(-q, q) } g.stroke() }) }
      v.diger.forEach((m, i) => { const y = 668 + i * 84, k = yum(ge(T, s.t0 + 2.4 + i * .25, .4)); kat(() => { g.globalAlpha *= k; g.translate((1 - k) * 60, 0); dolu(120, y, 840, 72, 12, 'rgba(3,18,12,.7)'); kitCiz(m.ev, 162, y + 36, 50); kitCiz(m.dep, 640, y + 36, 50); yazi(m.ev, 198, y + 48, F.k(29), INK, { en: 210 }); ort(m.skor, 512, y + 52, F.b(48), '#fff'); yazi(m.dep, 676, y + 48, F.k(29), INK, { en: 170 }); yazi(`${m.k}/${m.n}`, 940, y + 50, F.b(42), KRM, { al: 'right' }) }) });
    });
  },
  yaris(s) {
    stad(.5); const v = s.veri, A = v.adim, ids = Object.keys(A[0].top), f = kis((T - v.bas) / v.sure, 0, A.length), i = Math.min(A.length - 1, Math.floor(f)), basladi = T >= v.bas, bitti = f >= A.length, ic = f - i;
    ort('Puan yarışı', 540, 236, F.b(96), '#fff');
    const m = A[i]; if (basladi) { const k = bitti ? 1 : yum(kis(ic / .22)); kat(() => { g.globalAlpha = k; g.translate((1 - k) * 90, 0); skorKart(m, 70, 268, 940, { h: 176 }) }); if (m.bonus) { dolu(440, 254, 200, 38, 8, SARI); ort('BONUS MAÇI', 540, 282, F.k(25), '#1a1400') } }
    const n = ids.length, y0 = 486, sh = Math.min(116, 1010 / n), sira = q => { const t = q < 0 ? Object.fromEntries(ids.map(x => [x, 0])) : A[q].top, o = ids.slice().sort((a, b) => t[b] - t[a] || ids.indexOf(a) - ids.indexOf(b)); return Object.fromEntries(o.map((x, j) => [x, j])) };
    const s0 = sira(basladi ? i - 1 : -1), s1 = sira(basladi ? i : -1), k = bitti ? 1 : io(kis((ic - .2) / .6)), mx = Math.max(12, ...A.at(-1) && Object.values(A.at(-1).top));
    const sr = ids.map(id => ({ id, y: ara(s0[id], s1[id], k) })).sort((a, b) => b.y - a.y);
    for (const { id, y } of sr) {
      const p0 = basladi && i ? A[i - 1].top[id] : 0, p1 = basladi ? A[i].top[id] : 0, p = ara(p0, p1, k), yy = y0 + y * sh, h = sh - 14, gir = yum(ge(T, s.t0 + .1 + s1[id] * .05, .4)), on = s1[id] === 0 && p1 > 0, w = 210 + (W - 70 - 96 - 210 - 262) * p / mx;
      kat(() => {
        g.globalAlpha = gir; g.translate((gir - 1) * 200, 0); dolu(96, yy, W - 166, h, h / 2, 'rgba(2,14,9,.6)'); const q = g.createLinearGradient(96, 0, 96 + w, 0); q.addColorStop(0, on ? '#c98f10' : '#0d5e39'); q.addColorStop(1, on ? SARI : '#22b06b'); dolu(96, yy, w + h, h, h / 2, q);
        yuvar(id, 96 + h / 2, yy + h / 2, h / 2 + 3, { cizgi: on ? '#fff' : '#0b2a1b', kalin: 5 }); yazi(Z.kisi[id].ad, 96 + h + 20, yy + h * .66, F.b(h * .5), on ? '#1a1400' : '#fff', { en: Math.max(230, w - 30) });
        yazi(say(p), W - 98, yy + h * .67, F.b(h * .52), on ? SARI : INK, { al: 'right' });
        const art = basladi && A[i].art[id]; if (art && !bitti) { const z = kis(ic / .85); g.globalAlpha = Math.sin(kis(z * 1.15) * Math.PI) ** .5 || 0; const tx = Math.min(W - 372, 96 + w + h + 14); dolu(tx, yy + h * .2 - z * 10, 128, h * .6, 10, YSL); ort('+' + say(art), tx + 64, yy + h * .65 - z * 10, F.b(h * .42), '#04140c') }
      });
    }
  },
  tahmin(s) {
    const v = s.veri; g.fillStyle = '#0a4a2c'; g.fillRect(0, 0, W, H); kat(() => { g.translate(540, 860); g.rotate(T * .12); for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.fillStyle = i % 2 ? '#0d6a40' : '#0a5232'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-330, -1700); g.lineTo(330, -1700); g.fill() } }); const q = g.createLinearGradient(0, 1100, 0, H); q.addColorStop(0, 'transparent'); q.addColorStop(1, 'rgba(3,16,10,.95)'); g.fillStyle = q; g.fillRect(0, 1100, W, 820);
    ort('Haftanın tahmini', 540, 262, F.b(104), '#fff'); const o = pop(ge(T, s.t0 + .35, .45)); yer(540, 440, o, -.035, () => { const t = say(v.oran); g.font = F.b(230); const e = g.measureText(t).width + 90; dolu(-e / 2, -128, e, 236, 26, SARI); ort(t, 0, 76, F.b(230), '#1a1400') });
    const n = Math.min(4, v.kim.length), sc = [0, 2.05, 1.55, 1.2, 1.0][n]; v.kim.slice(0, n).forEach((id, i) => { const k = pop(ge(T, s.t0 + .25 + i * .12, .5)), x = 540 + (i - (n - 1) / 2) * [0, 0, 440, 320, 248][n], y = 1190; kat(() => { g.beginPath(); g.rect(0, 0, W, 1192); g.clip(); kahraman(id, x, y + (1 - k) * 500, sc, { no: i, yuz: 'mutlu', agz: .55 + .25 * Math.sin(T * 5 + i), sal: 1.8 }) }) });
    dolu(0, 1186, W, 6, 0, SARI); const nm = v.kim.slice(0, n).map(i => Z.kisi[i].ad).join('  ·  ') + (v.kim.length > n ? `  +${v.kim.length - n}` : ''); ort(nm, 540, 1262, F.b(76), '#fff', { en: 960 });
    skorKart(v, 110, 1284, 860, { h: 164, k: ge(T, s.t0 + .9, .35) }); ort('Tahmin: ' + v.secim, 540, 1495, F.k(38), SARI, { en: 900 });
  },
  bbb(s) {
    studyo(s, () => {
      const v = s.veri; g.fillStyle = 'rgba(255,120,30,.16)'; g.fillRect(EK.x, EK.y, EK.w, EK.h); for (let i = 0; i < 26; i++) { const f = (T * .5 + rs(i)) % 1; g.globalAlpha = (1 - f) * .75; g.fillStyle = ['#ff9f43', '#ffd23f', '#ff5a2f'][i % 3]; g.beginPath(); g.arc(EK.x + rs(i + 40) * EK.w + Math.sin(T * 2 + i) * 18, EK.y + EK.h - f * 460, 9 * (1 - f) + 2, 0, 7); g.fill() } g.globalAlpha = 1;
      basl('Bu boku ben bilirim', 292, '#ffb35c', 82); ort('Bilenin puanı × 1,5', 540, 340, F.a(34), INK); skorKart(v, 120, 368, 840, { h: 220, k: ge(T, s.t0 + 1.3, .35) });
      const r2 = s.soz[1], n = v.kim.length; if (!n) { const k = pop(ge(T, r2.t0, .35)); yer(540, 725, k, -.05, () => { dolu(-330, -72, 660, 136, 18, KRM); ort('Kimse bilemedi!', 0, 32, F.b(100), '#fff') }) }
      else { const m = n > 7 ? 6 : n, tp = n > 7 ? 7 : m, ar = Math.min(200, 860 / tp), R = Math.min(68, ar * .42); v.kim.slice(0, m).forEach((id, i) => { const k = pop(ge(T, r2.t0 - .1 + i * .08, .35)), x = 540 + (i - (tp - 1) / 2) * ar; yer(x, 694, k, 0, () => { g.translate(-x, -694); yuvar(id, x, 694, R, { cizgi: '#ffb35c', yuz: 'mutlu' }) }); kat(() => { g.globalAlpha *= kis(k); ort(Z.kisi[id].ad, x, 694 + R + 42, F.k(29), INK, { en: ar - 12 }) }) }); if (n > m) { const x = 540 + 3 * ar; yer(x, 694, pop(ge(T, r2.t0 + .4, .35)), 0, () => { g.beginPath(); g.arc(0, 0, R, 0, 7); g.fillStyle = '#7a3c10'; g.fill(); ort('+' + (n - m), 0, R * .3, F.b(R * .95), '#ffb35c') }) } }
    });
  },
  cahil(s) {
    g.drawImage(ARKA.koyu, 0, 0); const v = s.veri, r = aktif(s), n = v.kim.length, od = r?.odak && r.odak !== '*' ? r.odak : null;
    const bs0 = () => { ort('Futbol cahilleri', 540, 262, F.b(116), '#fff'); ort('Barajın altında kalanlar', 540, 316, F.a(36), '#e7a9b2') }; bs0();
    const Y = n > 2 ? [820, 1330] : [1250], sc = n > 2 ? 1.42 : n === 2 ? 1.75 : 2.4;
    const sirali = v.kim.map((x, i) => [x, i]).sort((a, b) => (a[0].id === od) - (b[0].id === od));
    sirali.forEach(([x, i]) => {
      if (x.id === od) { g.fillStyle = `rgba(10,3,6,${.58 * yum(ge(T, r.t0 - .12, .25))})`; g.fillRect(0, 0, W, H); bs0() }
      const sat = n > 2 ? Math.floor(i / 2) : 0, son = n === 3 && i === 2, cx = n === 1 || son ? 540 : i % 2 ? 790 : 290, cy = Y[sat], z = s.soz.find(q => q.odak === x.id), gel = pop(ge(T, s.t0 + .35 + i * .18, .5)), vur = z ? ge(T, z.t0, .25) : ge(T, (s.soz.find(q => q.odak === '*') || { t0: 1e9 }).t0, .25), sec = od === x.id;
      kat(() => {
        if (sec || (n === 1 && vur > 0)) { g.globalAlpha = .8; g.drawImage(ARKA.isik, cx - 330 * sc / 1.7, 0, 660 * sc / 1.7, cy + 60); g.globalAlpha = 1 }
        const sar = z && sec ? Math.sin((T - z.t0) * 26) * Math.exp(-(T - z.t0) * 3.2) * 14 : 0, bs = sec ? 1.05 : 1;
        kat(() => { g.beginPath(); g.rect(0, 0, W, cy); g.clip(); kahraman(x.id, cx + sar, cy + (1 - gel) * 520, sc * bs, { no: i, yuz: vur > 0 ? 'aglama' : 'uzgun', burun: pop(vur), sal: .8, egim: (i % 2 ? 1 : -1) * .04 }) });
        // domatesler
        if (z) for (let q = 0; q < 3; q++) { const t = T - z.t0 - .55 - q * .42; if (t < -.3 || T > s.t1) continue; const hx = cx + [-62, 58, 6][q] * sc * .8, hy = cy - [196, 168, 92][q] * sc; if (t < 0) { const k = 1 + t / .3; yer(ara(q % 2 ? W + 80 : -80, hx, k), ara(1500, hy, k) - Math.sin(k * Math.PI) * 220, 1, k * 8, () => { g.fillStyle = '#e53935'; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill(); g.fillStyle = '#3f9d46'; g.beginPath(); g.arc(0, -26, 9, 0, 7); g.fill() }) } else kat(() => { g.globalAlpha *= .92 * kis(1.6 - t * .22); g.fillStyle = '#d32f2f'; g.beginPath(); for (let a = 0; a <= 14; a++) { const R = (a % 2 ? 22 : 40) * pop(kis(t / .1)) * (.8 + rs(a + q * 9) * .5), an = a / 14 * 6.283; g.lineTo(hx + Math.cos(an) * R, hy + Math.sin(an) * R + (a === 4 ? t * 26 : 0)) } g.fill() }) }
        const kw = n === 1 ? 640 : 450; dolu(cx - kw / 2, cy - 4, kw, 116, 16, sec ? KRM : '#5a1a28'); ort(Z.kisi[x.id].ad, cx, cy + 52, F.b(60), '#fff', { en: kw - 40 }); ort(`${x.dogru}/${x.toplam} doğru  ·  ${x.puan ? say(x.puan) : 0} puan`, cx, cy + 94, F.k(28), '#ffe3e6', { en: kw - 30 });
      });
    });
    if (v.fazla) ort(`+${v.fazla} kişi daha`, 540, 1500, F.k(34), '#e7a9b2');
  },
  kursu(s) {
    stad(.25); const v = s.veri.kim, ac = n => s.soz.find(r => r.ac === n)?.t0 ?? 1e9, tr = s.soz.find(r => r.trampet), t1 = ac(1); ort('Haftanın kürsüsü', 540, 256, F.b(110), '#fff');
    if (tr && T > tr.t0 && T < t1) { g.fillStyle = `rgba(0,8,4,${.62 * yum(ge(T, tr.t0, .4))})`; g.fillRect(0, 0, W, H); const x = 540 + Math.sin(T * 5) * 230; g.globalAlpha = .9; g.drawImage(ARKA.isik, x - 300, 0, 600, 1400); g.globalAlpha = 1 }
    const say1 = {}; const yerl = { 1: [540, 480, '#ffd23f', '#b57e06'], 2: [192, 350, '#cfd8de', '#76838c'], 3: [888, 260, '#e0965a', '#8a4d1f'] }; const dolan = {};
    const bosYer = rk => { if (!dolan[rk]) return dolan[rk] = rk; for (const q of [2, 3, 1]) if (!dolan[q]) return dolan[q] = q; return 0 };
    for (const x of v) { // aynı sırayı paylaşanlar boş basamağa çıkar
      const b = bosYer(x.rk); if (!b) continue; const [cx, h, c1, c2] = yerl[b], t0 = ac(x.rk), k = yum(ge(T, t0 - .15, .5)), gel = pop(ge(T, t0 + .1, .5)), ust = 1420 - h * k, w = b === 1 ? 356 : 320, bir = x.rk === 1;
      if (k > 0) {
        if (bir) { g.globalAlpha = .75 * k; g.drawImage(ARKA.isik, cx - 330, 0, 660, 1300); g.globalAlpha = 1 }
        kat(() => { g.beginPath(); g.rect(0, 0, W, ust + 4); g.clip(); kahraman(x.id, cx, ust + 4 + (1 - gel) * 560, bir ? 1.62 : 1.22, { no: b, yuz: bir ? 'mutlu' : '', agz: bir ? .6 + .3 * Math.sin(T * 7) : .25 + .15 * Math.sin(T * 4 + b), sal: bir ? 2 : 1.2, tac: bir ? pop(ge(T, t0 + .7, .5)) : 0 }) });
        const q = g.createLinearGradient(0, ust, 0, 1420); q.addColorStop(0, c1); q.addColorStop(1, c2); dolu(cx - w / 2, ust, w, 1420 - ust, [16, 16, 0, 0], q); kat(() => { g.globalAlpha = k; ort(String(x.rk), cx, ust + (bir ? 158 : 126), F.b(bir ? 168 : 130), 'rgba(20,14,0,.86)'); });
        if (gel > 0) kat(() => { g.globalAlpha = kis(gel); ort(Z.kisi[x.id].ad, cx, ust + (bir ? 232 : 184), F.b(bir ? 68 : 56), '#140e00', { en: w - 28 }); ort(say(x.puan) + ' puan', cx, ust + (bir ? 282 : 226), F.k(bir ? 38 : 32), '#140e00', { en: w - 24 }); if (bir && x.toplam) ort(`${x.dogru}/${x.toplam} doğru`, cx, ust + 326, F.a(32), 'rgba(20,14,0,.8)'); if (bir && x.odul) { dolu(cx - 120, ust + 352, 240, 60, 30, '#140e00'); ort(`+${x.odul} ödül puanı`, cx, ust + 392, F.k(27), SARI, { en: 220 }) } });
      }
    }
    dolu(0, 1416, W, 26, 0, '#0a2a1b'); konfeti(t1 + .1, 170, 6);
    if (T > t1 && T < t1 + .22) { g.fillStyle = `rgba(255,255,255,${.75 * (1 - (T - t1) / .22)})`; g.fillRect(0, 0, W, H) }
  },
  ara(s) {
    studyo(s, () => {
      const v = s.veri.kim, r = aktif(s), son = s.soz.filter(q => q.odak && T >= q.t0 - .15).at(-1), i = son ? v.findIndex(x => x.id === son.odak) : -1, x = v[i]; basl('Sıra sizde', 288);
      const ar = Math.min(170, 860 / v.length);
      if (!x) { v.forEach((q, j) => { const k = pop(ge(T, s.t0 + .3 + j * .1, .4)), cx = 540 + (j - (v.length - 1) / 2) * ar * 1.1; if (k > 0) { yer(cx, 540, k, 0, () => { g.translate(-cx, -540); yuvar(q.id, cx, 540, ar * .42, { cizgi: SARI, yuz: 'mutlu' }) }); ort(Z.kisi[q.id].ad, cx, 540 + ar * .42 + 48, F.k(30), INK, { en: ar }) } }); return }
      const k = pop(ge(T, son.t0 - .15, .4)); kat(() => { g.beginPath(); g.rect(EK.x, 312, EK.w, 418); g.clip(); kahraman(x.id, 310, 730 + (1 - k) * 420, 1.42, { no: i, yuz: son.yuz || '', agz: .18 + .16 * Math.sin(T * 4), sal: 1.6 }) });
      kat(() => { const a = yum(ge(T, son.t0, .3)); g.globalAlpha *= a; g.translate((1 - a) * 70, 0); yazi(Z.kisi[x.id].ad, 545, 425, F.b(96), '#fff', { en: 420 }); yazi(`${x.rk}. sıra`, 545, 487, F.k(38), MUT); yazi(say(x.puan), 545, 585, F.b(100), SARI); const w = 420; dolu(545, 624, w, 72, 12, 'rgba(3,18,12,.72)'); ort(x.not, 545 + w / 2, 672, F.k(32), INK, { en: w - 30 }); yazi(`${x.dogru}/${x.toplam} doğru`, 965, 487, F.k(34), INK, { al: 'right' }) });
      dolu(EK.x, 730, EK.w, 4, 0, SARI); v.forEach((q, j) => yuvar(q.id, 540 + (j - (v.length - 1) / 2) * 104, 790, j === i ? 45 : 36, { cizgi: j === i ? SARI : '#0b2a1b', kalin: 5 }));
    });
  },
  genel(s) {
    studyo(s, () => {
      basl('Genel sıralama', 288); s.veri.tablo.forEach((x, i, l) => {
        const sh = Math.min(96, 540 / l.length), y = 312 + i * sh, h = sh - 9, k = yum(ge(T, s.t0 + .35 + (l.length - i) * .09, .4)); kat(() => {
          g.globalAlpha *= k; g.translate((1 - k) * -80, 0); dolu(110, y, 860, h, 14, i ? 'rgba(3,18,12,.72)' : SARI); const c = i ? INK : '#1a1400'; ort(String(x.rk), 152, y + h * .7, F.b(h * .62), i ? MUT : c); yuvar(x.id, 232, y + h / 2, h * .43); yazi(Z.kisi[x.id].ad, 290, y + h * .69, F.b(h * .58), c, { en: 360 }); yazi(say(x.puan), 944, y + h * .7, F.b(h * .6), i ? SARI : c, { al: 'right' });
          if (x.fark) { const r = x.fark > 0 ? (i ? YSL : '#0b6b3e') : (i ? KRM : '#a01820'), cx = 706, cy = y + h / 2; g.fillStyle = r; g.beginPath(); const d = x.fark > 0 ? -1 : 1; g.moveTo(cx - 14, cy - 9 * d); g.lineTo(cx + 14, cy - 9 * d); g.lineTo(cx, cy + 13 * d); g.fill(); yazi(String(Math.abs(x.fark)), cx + 22, cy + h * .19, F.b(h * .5), r) }
        });
      });
    });
  },
  kapanis(s) { studyo(s, () => { const n = s.veri.sonraki, k = pop(ge(T, s.t0 + .1, .5)); if (n) { ort('Sıradaki kupon', 540, 300, F.a(44), MUT); yer(540, 450, k, 0, () => ort(`Hafta ${Z.N + 1}`, 0, 40, F.b(200), '#fff')); const a = /^Hafta \d+$/i.test(n.baslik) ? '' : n.baslik.replace(/^\d+\.\s*Hafta\s*/i, ''); if (a) ort(a, 540, 600, F.b(74), SARI, { en: 820 }); ort(n.etiket || '', 540, 690, F.a(46), INK) } else { yer(540, 430, k, 0, () => ort(`Hafta ${Z.N + 1}`, 0, 60, F.b(230), '#fff')); ort('çok yakında', 540, 620, F.b(96), SARI) } ort('bankokupon.github.io', 540, 790, F.k(40), INK) }) }
};
const TAM = new Set(['yaris', 'tahmin', 'cahil', 'kursu']);

function jenerik() {
  stad(.35); const k = ge(T, .12, .38), s = ara(3.2, 1, yum(k)), sal = k >= 1 ? Math.sin((T - .5) * 60) * Math.exp(-(T - .5) * 9) * 16 : 0;
  for (let i = 0; i < 5; i++) { const q = yum(ge(T, .02 + i * .05, .5)); kat(() => { g.translate(540, 960); g.rotate(-.32); g.fillStyle = i % 2 ? SARI : '#0f7a47'; g.globalAlpha = .9 * (1 - yum(ge(T, .55 + i * .03, .4))); g.fillRect(-1400 + 2800 * (i % 2 ? 0 : 1 - q), -420 + i * 170, 2800 * q, 150) }) }
  kat(() => { g.globalAlpha = kis(k * 2); g.translate(540 + sal, 900); g.scale(s, s); g.font = F.b(330); const w = g.measureText('BANKO').width; yazi('BANKO', -w / 2 - 20, 60, F.b(330), '#fff'); dolu(w / 2 - 8, 4, 56, 56, 6, SARI) });
  const a = pop(ge(T, .6, .35)); yer(540, 1070, a, 0, () => { dolu(-330, -58, 660, 116, 16, SARI); ort(`HAFTA ${Z.N} ÖZETİ`, 0, 31, F.b(88), '#1a1400') }); kat(() => { g.globalAlpha = yum(ge(T, .8, .3)); ort(Z.etiket, 540, 1200, F.a(48), INK) });
}
function son() {
  stad(.55); const t = T - Z.son, k = pop(ge(t, .05, .4)); yer(540, 880, k, 0, () => { g.font = F.b(280); const w = g.measureText('BANKO').width; yazi('BANKO', -w / 2 - 18, 50, F.b(280), '#fff'); dolu(w / 2 - 6, 2, 48, 48, 6, SARI) });
  kat(() => { g.globalAlpha = yum(ge(t, .35, .4)); ort('bankokupon.github.io', 540, 1040, F.k(56), SARI); ort('Haftaya kürsüde sen ol.', 540, 1120, F.a(44), INK) }); const f = ge(t, Z.sure - Z.son - .45, .4); if (f) { g.fillStyle = `rgba(0,0,0,${f})`; g.fillRect(0, 0, W, H) }
}
/* sahne geçişi: yeşil-sarı çapraz perde */
function perde(t0) { const k = (T - t0 + .22) / .44; if (k <= 0 || k >= 1) return; kat(() => { g.translate(540, 960); g.rotate(-.3); const x = ara(-2600, 2600, io(k) * .5 + k * .5); g.fillStyle = SARI; g.fillRect(x - 1010, -1500, 2020, 3000); g.fillStyle = '#0f7a47'; g.fillRect(x - 920, -1500, 1840, 3000); g.fillStyle = '#0b5a35'; g.fillRect(x - 300, -1500, 600, 3000) }) }

window.ciz = t => {
  T = t; g = X; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.filter = 'none'; g.imageSmoothingQuality = 'high';
  const s = Z.sahne.find(x => t >= x.t0 && t < x.t1);
  if (t < Z.giris) jenerik(); else if (!s) son(); else { SAHNE[s.tip](s); if (!TAM.has(s.tip)) kar(34, .8); ustluk(); altyazi(s, TAM.has(s.tip)) }
  for (const x of Z.sahne) perde(x.t0); perde(Z.son);
};
/* küçük resimler: oynatıcı kapağı (9:16) ve ana sayfa kartı (6:5, üstü yazıya boş) */
window.kapak = kart => {
  const ku = Z.sahne.find(x => x.tip === 'kursu'), ad = ku || Z.sahne[0]; if (!kart) { window.ciz(ku ? ku.soz.find(r => r.ac === 1).t0 + 1.9 : Z.giris + 1.5); return C.toDataURL('image/jpeg', .86) }
  T = 3.3; C.width = 1200; C.height = 1000; g = X; g.drawImage(ARKA.stad, 0, 180, W, 900, 0, 0, 1200, 1000); let q = g.createLinearGradient(0, 0, 0, 1000); q.addColorStop(0, 'rgba(3,12,8,.9)'); q.addColorStop(.4, 'rgba(3,12,8,.35)'); q.addColorStop(1, 'rgba(3,12,8,.55)'); g.fillStyle = q; g.fillRect(0, 0, 1200, 1000);
  const v = ku?.veri.kim || []; if (v[0]) { g.globalAlpha = .7; g.drawImage(ARKA.isik, 280, 0, 660, 1000); g.globalAlpha = 1 }
  if (v[2]) kahraman(v[2].id, 965, 1000, 1.5, { no: 3 }); if (v[1]) kahraman(v[1].id, 235, 1000, 1.5, { no: 2 }); if (v[0]) kahraman(v[0].id, 600, 1000, 2.05, { no: 1, yuz: 'mutlu', agz: .8, tac: 1 });
  const _ = kar(120), u = C.toDataURL('image/jpeg', .84); C.width = W; C.height = H; return u;
};
window.hazirla = async (zaman, svg) => {
  Z = zaman; await Promise.all(['800 40px BS', '700 40px AR', '800 40px AR'].map(f => document.fonts.load(f, 'AğışçöüĞİ 123')));
  const is = []; for (const [id, b] of Object.entries(Z.kisi)) if (b.av && svg.av[b.av]) is.push(karakter(svg.av[b.av], b.kit).then(k => { KAR[id] = k }));
  for (const k of ['banu', 'koray']) is.push(karakter(svg.sunucu[k]).then(x => { KAR['_' + k] = x }));
  const kl = {}; (function gez(o) { if (o && typeof o === 'object') { if (o.evK) { kl[o.ev] = o.evK; kl[o.dep] = o.depK } Object.values(o).forEach(gez) } })(Z.sahne);
  for (const [t, x] of Object.entries(kl)) is.push(yukle(x.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" '), 256).then(b => { KIT[t] = b }));
  await Promise.all(is); arkaKur(); return Z.sure;
};
