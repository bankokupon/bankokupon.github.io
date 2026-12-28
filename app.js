import * as CFG from './firebase-config.js';
const { firebaseConfig, ADMIN_EMAIL } = CFG;
const GOOGLE_ON = CFG.GOOGLE_ENABLED !== false;

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const TZ = 'Europe/Istanbul';
const hm = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: TZ }) };
const dayOf = iso => { const d = new Date(iso); return isNaN(d) ? 'Tarih yok' : d.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ }) };
// saatin okunuşuna göre ek: 15:30'da, 20:00'de, 19:45'te
const hmDe = t => { const [h, m] = String(t).split(':').map(Number), n = m || h, o = n % 10, z = n === 0 ? 'da' : o ? { 1: 'de', 2: 'de', 3: 'te', 4: 'te', 5: 'te', 6: 'da', 7: 'de', 8: 'de', 9: 'da' }[o] : { 1: 'da', 2: 'de', 3: 'da', 4: 'ta', 5: 'de' }[n / 10]; return `${t}'${z}` };
const kot = m => new Date(m.ko).getTime();
const started = m => !!m.res || Date.now() >= kot(m);
// KİLİT: haftanın kuponu, haftanın (hafta içi bonus maçı hariç) ilk maçı başlayınca tamamen kilitlenir.
// Hafta içi bonus maçı haftadan ayrıdır, kendi başlama saatinde kilitlenir. Firestore kuralları da aynı saatleri uygular (locks/{hafta}).
const lockAt = r => { const t = (r?.matches || []).filter(m => !m.bonus).map(kot); return t.length ? Math.min(...t) : Infinity };
const bonusAt = r => { const t = (r?.matches || []).filter(m => m.bonus).map(kot); return t.length ? Math.min(...t) : Infinity };
const wkLocked = r => Date.now() >= lockAt(r);
const mLocked = (m, r) => !!m?.res || Date.now() >= (m?.bonus ? bonusAt(r) : lockAt(r));
const dlOf = (m, r) => m?.bonus ? bonusAt(r) : lockAt(r);
const clone = o => JSON.parse(JSON.stringify(o ?? {}));
const COIN = '<svg class="coin" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="cg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1a8"/><stop offset=".45" stop-color="#ffcc33"/><stop offset="1" stop-color="#b8800f"/></linearGradient></defs><circle cx="12" cy="12" r="11" fill="url(#cg)" stroke="#8a5d06" stroke-width="1"/><circle cx="12" cy="12" r="7.6" fill="none" stroke="#a8740c" stroke-width="1.2" opacity=".8"/><path d="M12 7.2l1.45 2.95 3.25.47-2.35 2.3.55 3.23L12 14.62l-2.9 1.53.55-3.23-2.35-2.3 3.25-.47z" fill="#a8740c" opacity=".85"/><ellipse cx="8.6" cy="6.6" rx="3" ry="1.4" fill="#fff" opacity=".45" transform="rotate(-35 8.6 6.6)"/></svg>';
const fmtP = n => (Math.round(n * 100) % 100 === 0 ? Math.round(n).toLocaleString('tr-TR') : num(n));
const OPTS = ['1', 'X', '2'], OL = { '1': 'Ev', 'X': 'Beraberlik', '2': 'Deplasman' };
// Bonus maç: 1-X-2'ye ek olarak alt/üst seçenekleri (her kullanıcı tek seçim yapar)
const XOPTS = ['Ü2.5', 'Ü3.5', 'Ü4.5', 'Ü5.5', 'A2.5', 'A3.5', 'A4.5', 'A5.5'];
// kesin skor (ev-deplasman); 'Diğer' = listede olmayan her skor
// ilk yarı sonucu ve İY/MS (maçın "ht" alanındaki ilk yarı skorundan)
const HTO = ['İY1', 'İYX', 'İY2'], HF = ['1/1', '1/X', '1/2', 'X/1', 'X/X', 'X/2', '2/1', '2/X', '2/2'];
const isHT = v => HTO.includes(v), isHF = v => HF.includes(v);
const r3 = (h, a) => h > a ? '1' : h < a ? '2' : 'X';
const sc2 = s => { const g = /^(\d+)\s*-\s*(\d+)$/.exec(s || ''); return g ? [+g[1], +g[2]] : null };
const htOf = m => { const g = sc2(m?.ht); return g ? r3(...g) : null };
const CSH = ['1-0', '2-0', '2-1', '3-0', '3-1', '3-2'], CSD = ['0-0', '1-1', '2-2', '3-3'], CSA = ['0-1', '0-2', '1-2', '0-3', '1-3', '2-3'], CS = [...CSH, ...CSD, ...CSA, 'Diğer'];
const KG = ['KGV', 'KGY'], isKG = v => KG.includes(v), kgHit = (v, h, a) => (h > 0 && a > 0) === (v === 'KGV');
// ek tahmin seçenekleri: hepsi maç sonu ve ilk yarı skorundan sonuçlanır (oranları tools/xodds.py hesaplar)
const rx = (f) => ['1', 'X', '2'].flatMap(f);
const XM = [
  'İYÜ1.5', 'İYA1.5', 'İYÜ2.5', 'İYA2.5', 'İYKGV', 'İYKGY', ...rx(r => [`İY${r}&Ü1.5`, `İY${r}&A1.5`]),
  '2Y1', '2YX', '2Y2', '2YÜ1.5', '2YA1.5', 'ÇGY1', 'ÇGYX', 'ÇGY2', 'HYG-E', 'HYG-H', 'TG0-1', 'TG2-3', 'TG4-5', 'TG6+', 'TEK', 'ÇİFT',
  'H0:1/1', 'H0:1/X', 'H0:1/2', 'H1:0/1', 'H1:0/X', 'H1:0/2',
  ...['EV', 'DEP'].flatMap(t => ['0.5', '1.5', '2.5'].flatMap(l => [`${t}Ü${l}`, `${t}A${l}`])),
  ...rx(r => [`${r}&KGV`, `${r}&KGY`]), ...['2.5', '3.5', '4.5'].flatMap(l => rx(r => [`${r}&Ü${l}`, `${r}&A${l}`]))
];
// Berabere biten maçta toplam gol hep çifttir: "X & üst 2,5" ile "X & üst 3,5" aynı skorlarda (2-2, 3-3...) tutar; "üst 5,5" de "6+ gol"dür.
// Böyle ikizlerin tek adı gösterilir; eskisini seçmiş oyuncunun tahmini kendiliğinden ötekine geçer.
const TWIN = { 'X&Ü3.5': 'X&Ü2.5', 'X&A3.5': 'X&A2.5', 'Ü5.5': 'TG6+' };
const twin = (m, v) => TWIN[v] && m?.o?.[TWIN[v]] ? TWIN[v] : v;
// artık sunulmayan seçenekler (oranı ya uçuk ya 1,01 gibi anlamsız); seçmiş olanın tahmini geçerli kalır
const OLD = new Set(['A5.5', ...rx(r => [`${r}&Ü4.5`, `${r}&A4.5`])]);
const isXM = v => XM.includes(v);
const ouS = (s, n) => { const l = parseFloat(s.slice(1)); return s[0] === 'Ü' ? n > l : n < l };
// h-a: maç sonu, ht: ilk yarı skoru [ev, dep] (gerekiyorsa ve yoksa null döner)
function xmHit(v, h, a, ht) {
  if (/^(İY|2Y|ÇGY|HYG)/.test(v) && !ht) return null;
  const [h1, a1] = ht || [0, 0], h2 = h - h1, a2 = a - a1, t = h + a;
  if (v.startsWith('İYKG')) return (h1 > 0 && a1 > 0) === (v === 'İYKGV');
  if (v.startsWith('İY') && v.includes('&')) { const [p, q] = v.split('&'); return r3(h1, a1) === p.slice(2) && ouS(q, h1 + a1) }
  if (v.startsWith('İY')) return ouS(v.slice(2), h1 + a1);
  if (v.startsWith('2YÜ') || v.startsWith('2YA')) return ouS(v.slice(2), h2 + a2);
  if (v.startsWith('2Y')) return r3(h2, a2) === v.slice(2);
  if (v.startsWith('TG')) { const r = v.slice(2); if (r === '6+') return t >= 6; const [x, y] = r.split('-').map(Number); return t >= x && t <= y }
  if (v.startsWith('HYG')) return (h1 + a1 > 0 && h2 + a2 > 0) === (v === 'HYG-E');
  if (v.startsWith('H')) { const [hc, r] = v.slice(1).split('/'), [x, y] = hc.split(':').map(Number); return r3(h + x, a + y) === r }
  if (v === 'TEK' || v === 'ÇİFT') return (t % 2 === 1) === (v === 'TEK');
  if (v.startsWith('EV')) return ouS(v.slice(2), h);
  if (v.startsWith('DEP')) return ouS(v.slice(3), a);
  if (v.startsWith('ÇGY')) { const g1 = h1 + a1, g2 = h2 + a2; return (g1 > g2 ? '1' : g1 < g2 ? '2' : 'X') === v.slice(3) }
  if (v.includes('&KG')) { const [p, q] = v.split('&'); return r3(h, a) === p && kgHit(q, h, a) }
  if (v.includes('&')) { const [p, q] = v.split('&'); return r3(h, a) === p && ouS(q, t) }
  return null;
}
const lnum = s => s.replace('.', ',');
const ouL = s => (s[0] === 'Ü' ? 'Üst ' : 'Alt ') + lnum(s.slice(1));
// kısa ad (düğme, kupon, geçmiş)
const xmLab = v => v.startsWith('İYKG') ? (v === 'İYKGV' ? 'İY KG Var' : 'İY KG Yok') : v.startsWith('İY') && v.includes('&') ? `İY ${v.split('&')[0].slice(2)} & ${ouL(v.split('&')[1])}` : v.startsWith('İY') ? 'İY ' + ouL(v.slice(2))
  : v.startsWith('2YÜ') || v.startsWith('2YA') ? '2Y ' + ouL(v.slice(2)) : v.startsWith('2Y') ? '2Y ' + v.slice(2) : v.startsWith('TG') ? v.slice(2) + ' gol'
  : v.startsWith('HYG') ? (v === 'HYG-E' ? 'İki yarıda gol' : 'Bir yarı golsüz') : v.startsWith('H') ? `H(${v.slice(1).split('/')[0]}) ${v.split('/')[1]}` : v === 'TEK' ? 'Tek' : v === 'ÇİFT' ? 'Çift'
  : v.startsWith('EV') ? 'Ev ' + ouL(v.slice(2)) : v.startsWith('DEP') ? 'Dep ' + ouL(v.slice(3)) : v.startsWith('ÇGY') ? ({ '1': '1. yarı', 'X': 'Eşit', '2': '2. yarı' })[v.slice(3)]
  : v.includes('&KG') ? `${v[0]} & KG ${v.endsWith('V') ? 'Var' : 'Yok'}` : v.includes('&') ? `${v[0]} & ${ouL(v.split('&')[1])}` : v;
const xmName = v => v.startsWith('ÇGY') ? 'En çok gol: ' + xmLab(v) : v.startsWith('TG') ? 'Toplam ' + xmLab(v) : v.startsWith('H') && !v.startsWith('HYG') ? 'Handikaplı ' + xmLab(v) : xmLab(v);
// her maçta oranı girilmiş bütün seçenekler açılır; oyuncu maç başına tek seçim yapar
// 3. haftadan (29 Aralık 2026) itibaren alt 4,5 sunulmaz; önceden seçmiş olanın seçimi görünür kalır ve geçerlidir
const A45_END = Date.parse('2026-12-29T00:00:00+03:00');
const gone = (m, o) => OLD.has(o) || (o === 'A4.5' && Date.parse(m?.ko) >= A45_END);
const optsOf = (m, pk) => [...OPTS, ...HTO, ...HF, ...KG, ...XOPTS, ...CS, ...XM].filter(o => OPTS.includes(o) || (m?.o?.[o] && twin(m, o) === o && (m.bonus || !gone(m, o) || o === pk)));
const isOU = v => XOPTS.includes(v), isCS = v => CS.includes(v);
const csHit = (v, h, a) => { const k = `${h}-${a}`; return v === 'Diğer' ? !CS.includes(k) : v === k };
const ouHit = (v, t) => { const l = parseFloat(v.slice(1)); return v[0] === 'Ü' ? t > l : t < l };
const optName = o => isXM(o) ? xmName(o) : isKG(o) ? (o === 'KGV' ? 'Karşılıklı gol var' : 'Karşılıklı gol yok') : isHT(o) ? `İlk yarı ${o.slice(2)}` : isHF(o) ? `İY/MS ${o}` : o === 'Diğer' ? 'Diğer skorlar' : isCS(o) ? `Skor ${o}` : isOU(o) ? `${o[0] === 'Ü' ? 'Üst' : 'Alt'} ${o.slice(1).replace('.', ',')} gol` : OL[o];
// tahmin tuttu mu: true / false, sonuç yoksa null
const hit = (m, v) => { if (!v || !m?.res) return null; if (isXM(v)) { const g = sc2(m.score); return g ? xmHit(v, g[0], g[1], sc2(m.ht)) : null } if (isHT(v) || isHF(v)) { const h = htOf(m); return !h ? null : isHT(v) ? v.slice(2) === h : v === h + '/' + m.res } if (!isOU(v) && !isCS(v) && !isKG(v)) return v === m.res; const g = /^(\d+)\s*-\s*(\d+)$/.exec(m.score || ''); return !g ? null : isKG(v) ? kgHit(v, +g[1], +g[2]) : isCS(v) ? csHit(v, +g[1], +g[2]) : ouHit(v, +g[1] + +g[2]) };
const AV = ['#0b6b3e', '#a90432', '#0a1f6b', '#222222', '#7a1a33', '#e85d04', '#6a4c93', '#1982c4'];
const FAV = ['Galatasaray', 'Fenerbahçe', 'Beşiktaş', 'Trabzonspor', 'Alanyaspor', 'Amed SFK', 'Başakşehir', 'Çaykur Rizespor', 'Çorum FK', 'Erzurumspor FK', 'Eyüpspor', 'Gaziantep FK', 'Gençlerbirliği', 'Göztepe', 'Kasımpaşa', 'Kocaelispor', 'Konyaspor', 'Samsunspor', 'Diğer'];
const KITS = [
  ['galatasaray', '#fdb912', '#a90432', 'halves'], ['fenerbah', '#0a1f6b', '#ffed00', 'stripes'], ['beşiktaş', '#111111', '#f2f2f2', 'stripes'], ['trabzon', '#7a1a33', '#6cace4', 'sleeves'],
  ['başakşehir', '#f26522', '#13294b', 'sleeves'], ['göztepe', '#ffd200', '#e30613', 'stripes'], ['samsun', '#e30613', '#f2f2f2', 'plain'], ['eyüp', '#5b2d8e', '#f5d000', 'plain'],
  ['gaziantep', '#d71920', '#111111', 'stripes'], ['kasımpaşa', '#1f4e9c', '#f2f2f2', 'plain'], ['konya', '#0f7a3a', '#f2f2f2', 'plain'], ['antalya', '#e30613', '#f2f2f2', 'plain'],
  ['kocaeli', '#0b8a3a', '#111111', 'stripes'], ['rize', '#0f7a3a', '#1e5aa8', 'stripes'], ['alanya', '#ff7a00', '#0f7a3a', 'plain'], ['kayseri', '#ffd200', '#d71920', 'halves'],
  ['karagümrük', '#d71920', '#111111', 'stripes'], ['gençlerbirliği', '#d71920', '#111111', 'halves'],
  ['erzurum', '#1a5cad', '#f2f2f2', 'stripes'], ['amed', '#0a7a3a', '#d71920', 'stripes'], ['çorum', '#d71920', '#111111', 'stripes'],
  ['inter', '#0068a8', '#111111', 'stripes'], ['manchester united', '#da291c', '#111111', 'plain'], ['man utd', '#da291c', '#111111', 'plain'], ['manchester city', '#6cabdd', '#1c2c5b', 'plain'], ['man city', '#6cabdd', '#1c2c5b', 'plain'],
  ['chelsea', '#034694', '#f2f2f2', 'plain'], ['arsenal', '#ef0107', '#f2f2f2', 'sleeves'], ['liverpool', '#c8102e', '#f2f2f2', 'plain'], ['tottenham', '#f2f2f2', '#132257', 'plain'],
  ['bournemouth', '#da291c', '#111111', 'stripes'], ['newcastle', '#111111', '#f2f2f2', 'stripes'], ['aston villa', '#670e36', '#95bfe5', 'sleeves'], ['everton', '#003399', '#f2f2f2', 'plain'],
  ['west ham', '#7a263a', '#1bb1e7', 'sleeves'], ['brighton', '#0057b8', '#f2f2f2', 'stripes'], ['nottingham', '#dd0000', '#f2f2f2', 'plain'], ['crystal palace', '#1b458f', '#c4122e', 'stripes'],
  ['leeds', '#f2f2f2', '#1d428a', 'plain'], ['sunderland', '#eb172b', '#f2f2f2', 'stripes'], ['fulham', '#f2f2f2', '#111111', 'plain'], ['brentford', '#e30613', '#f2f2f2', 'stripes'],
  ['wolves', '#fdb913', '#231f20', 'plain'], ['wolverhampton', '#fdb913', '#231f20', 'plain'], ['burnley', '#6c1d45', '#99d6ea', 'sleeves'],
  ['derby', '#f2f2f2', '#111111', 'plain'], ['sheffield united', '#ee2737', '#f2f2f2', 'stripes'], ['watford', '#fbee23', '#111111', 'halves'], ['birmingham', '#0000b8', '#f2f2f2', 'plain'], ['cardiff', '#0070b5', '#f2f2f2', 'plain'], ['southampton', '#d71920', '#f2f2f2', 'stripes'],
  ['barcelona', '#a50044', '#004d98', 'stripes'], ['real madrid', '#f2f2f2', '#febe10', 'plain'], ['atlético', '#cb3524', '#f2f2f2', 'stripes'], ['atletico', '#cb3524', '#f2f2f2', 'stripes'],
  ['osasuna', '#d91a21', '#0a346f', 'plain'], ['málaga', '#1a5cad', '#f2f2f2', 'stripes'], ['malaga', '#1a5cad', '#f2f2f2', 'stripes'], ['sevilla', '#f2f2f2', '#d71a28', 'plain'],
  ['betis', '#00954c', '#f2f2f2', 'stripes'], ['athletic', '#ee2523', '#f2f2f2', 'stripes'], ['valencia', '#f2f2f2', '#f18e00', 'plain'], ['villarreal', '#ffe667', '#005187', 'plain'],
  ['real sociedad', '#0067b1', '#f2f2f2', 'stripes'], ['girona', '#d71920', '#f2f2f2', 'stripes'], ['celta', '#8ac3ee', '#f2f2f2', 'plain'],
  ['bayern', '#dc052d', '#f2f2f2', 'plain'], ['dortmund', '#fde100', '#111111', 'plain'], ['leverkusen', '#e32221', '#111111', 'plain'], ['hoffenheim', '#1c63b7', '#f2f2f2', 'plain'],
  ['leipzig', '#f2f2f2', '#dd0741', 'plain'], ['frankfurt', '#111111', '#e1000f', 'plain'], ['stuttgart', '#f2f2f2', '#e32219', 'hoops'], ['gladbach', '#f2f2f2', '#00aa47', 'plain'], ['wolfsburg', '#65b32e', '#f2f2f2', 'plain'], ['werder', '#1d9053', '#f2f2f2', 'plain'], ['bremen', '#1d9053', '#f2f2f2', 'plain'],
  ['milan', '#fb090b', '#111111', 'stripes'], ['napoli', '#12a0d7', '#f2f2f2', 'plain'], ['lazio', '#87d8f7', '#f2f2f2', 'plain'], ['roma', '#8e1f2f', '#f0bc42', 'plain'],
  ['juventus', '#111111', '#f2f2f2', 'stripes'], ['atalanta', '#1e71b8', '#111111', 'stripes'], ['fiorentina', '#482e92', '#f2f2f2', 'plain'], ['bologna', '#1a2f48', '#a21c26', 'halves'], ['torino', '#8a1e03', '#f2f2f2', 'plain'], ['como', '#1e3a8a', '#f2f2f2', 'plain'], ['monza', '#e2001a', '#f2f2f2', 'plain'], ['genoa', '#a6192e', '#002d62', 'halves'], ['parma', '#f2f2f2', '#ffd200', 'plain'],
  ['psg', '#004170', '#da291c', 'plain'], ['paris', '#004170', '#da291c', 'plain'], ['marseille', '#f2f2f2', '#2faee0', 'plain'], ['lyon', '#f2f2f2', '#da001a', 'plain'], ['monaco', '#e7001b', '#f2f2f2', 'halves'], ['lille', '#e01e13', '#24216a', 'plain'],
  ['benfica', '#e30613', '#f2f2f2', 'plain'], ['porto', '#1c4a9c', '#f2f2f2', 'stripes'], ['sporting', '#008057', '#f2f2f2', 'hoops'], ['ajax', '#f2f2f2', '#d2122e', 'plain'], ['psv', '#ed1c24', '#f2f2f2', 'stripes'], ['celtic', '#018749', '#f2f2f2', 'hoops'], ['rangers', '#1b458f', '#f2f2f2', 'plain']
];
const lk = x => String(x || '').toLocaleLowerCase('tr').replace(/ı/g, 'i');
const kitOf = name => { const n = lk(name); const t = KITS.find(x => n.includes(lk(x[0]))); if (t) return { a: t[1], b: t[2], p: t[3] }; let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) % 360; return { a: `hsl(${h} 55% 38%)`, b: `hsl(${(h + 40) % 360} 60% 80%)`, p: 'plain' } };
const SHIRT = 'M11 3.5 7 5 2.5 10.5 6.5 14 8.5 12.3V29h15V12.3l2 1.7 4-3.5L25 5l-4-1.5c-1 2-2.8 3-5 3s-4-1-5-3Z';
let kitN = 0;
const kit = name => {
  const { a, b, p } = kitOf(name), id = 'kc' + (++kitN);
  let pat = '';
  if (p === 'stripes') pat = [4, 9.2, 14.4, 19.6, 24.8].map(x => `<rect x="${x}" y="0" width="2.6" height="32" fill="${b}"/>`).join('');
  else if (p === 'halves') pat = `<rect x="16" y="0" width="16" height="32" fill="${b}"/>`;
  else if (p === 'hoops') pat = [9, 15, 21, 27].map(y => `<rect x="0" y="${y}" width="32" height="3" fill="${b}"/>`).join('');
  else if (p === 'sleeves') pat = `<path d="M7 5 2.5 10.5 6.5 14 8.5 12.3V6.5Z M25 5 29.5 10.5 25.5 14 23.5 12.3V6.5Z" fill="${b}"/>`;
  else pat = `<path d="M3.4 9.4 7.4 12.9M28.6 9.4 24.6 12.9" stroke="${b}" stroke-width="1.6"/>`;
  return `<svg class="kit" viewBox="0 0 32 32" aria-hidden="true"><clipPath id="${id}"><path d="${SHIRT}"/></clipPath><g clip-path="url(#${id})"><rect width="32" height="32" fill="${a}"/>${pat}</g><path d="M11 3.5c1 2 2.8 3 5 3s4-1 5-3" fill="none" stroke="${b}" stroke-width="1.6"/><path d="${SHIRT}" fill="none" stroke="rgba(0,0,0,.45)" stroke-width=".8"/></svg>`;
};
const LGA = { 'Süper Lig': ['SL', '#ff4d55'], 'Premier Lig': ['PL', '#b98cff'], 'La Liga': ['LL', '#ffa23a'], 'Serie A': ['SA', '#3ab0ff'], 'Bundesliga': ['BL', '#ff5a5f'], 'Ligue 1': ['L1', '#9fb4ff'], 'Şampiyonlar Ligi': ['ŞL', '#7fa8ff'], 'Avrupa Ligi': ['AL', '#ffa23a'], 'Konferans Ligi': ['KL', '#3ddc84'], 'Belçika Ligi': ['BE', '#e8b500'], 'Portekiz Ligi': ['PT', '#2f9e5b'], 'Championship': ['CH', '#5b8def'] };
const lga = lg => LGA[lg] || [String(lg || '').slice(0, 2).toLocaleUpperCase('tr'), '#93ab9d'];
const AUTHERR = { 'auth/email-already-in-use': 'Bu e-postayla zaten üyelik var. "Giriş yap"ı dene.', 'auth/invalid-email': 'E-posta adresi geçersiz görünüyor.', 'auth/weak-password': 'Şifre en az 6 karakter olmalı.', 'auth/invalid-credential': 'E-posta ya da şifre yanlış.', 'auth/wrong-password': 'E-posta ya da şifre yanlış.', 'auth/user-not-found': 'Bu e-postayla üyelik yok. "Üye ol"u dene.', 'auth/too-many-requests': 'Çok fazla deneme oldu, birkaç dakika sonra tekrar dene.', 'auth/popup-closed-by-user': 'Google penceresi kapandı, tekrar dene.', 'auth/cancelled-popup-request': 'Google penceresi kapandı, tekrar dene.', 'auth/network-request-failed': 'İnternet bağlantısı yok gibi görünüyor.', 'auth/unauthorized-domain': 'Bu site adresi Firebase\'de henüz izinli değil. Kuruluma haber ver.', 'auth/operation-not-allowed': 'Bu giriş yöntemi Firebase\'de açılmamış. Kuruluma haber ver.' };
const aerr = e => AUTHERR[e?.code] || 'Bir sorun oldu, tekrar dene.';

let fb = null, auth = null, fs = null, user = null, uid = null, owner = false, authState = 'loading';
let base = {}, current = null, cfg = {}, rounds = {}, players = {}, picks = {}, rawPl = {}, hidNicks = [], hidUids = [], hidKeep = [], hidBefore = 0;
const normNick = s => String(s || '').trim().toLocaleLowerCase('tr');
function applyHidden() {
  const ids = new Set([...(cfg.hidden || []), ...hidUids]), nk = new Set(hidNicks.map(normNick));
  // hidden.json "before" + "keep": o tarihten önce katılıp "keep" listesinde olmayanlar gizlenir (silinen misafir üyeler)
  const fold = s => normNick(s).replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, ''), keep = new Set(hidKeep.map(fold));
  const jm = p => p?.joined?.toMillis ? p.joined.toMillis() : typeof p?.joined === 'number' ? p.joined : 0;
  const old = p => hidBefore && !keep.has(fold(p?.nick)) && !(jm(p) > hidBefore);
  players = Object.fromEntries(Object.entries(rawPl).filter(([id, p]) => id === uid || !(ids.has(id) || nk.has(normNick(p?.nick)) || old(p)))); fresh();
}
const got = { rounds: false, players: false, picks: false };
let view = null, picked = false, mine = {}, ready = false, saving = false, again = false, tmr = null;
let form = {}, pw = null, tab = 'kupon', lbMode = 'w', prof = null, skip = false, aMode = 'up', edId = null, unsubs = [];

// aynı çizimde stats / haftalık tablo yüzlerce kez istenir: sonuç, veri değişene ya da yeni çizime kadar saklanır
let memo = new Map(); const fresh = () => { memo = new Map() };
const keep = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k) };

let toastT;
const toast = t => { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true }, 3800) };
const ast = t => { $('#ast').textContent = t };

function merge() {
  const o = {};
  for (const [rid, r] of Object.entries(base)) {
    const fx = cfg.fix?.[rid] || {};
    o[rid] = { ...r, rid, prizes: (cfg.prizes?.[rid]?.some?.(Boolean) ? cfg.prizes[rid] : r.prizes) || [], matches: (r.matches || []).map(m => fx[m.id] ? { ...m, res: fx[m.id].res || null, score: fx[m.id].score || m.score, fixed: true } : withLive(m, rid)) };
  }
  rounds = o; fresh();
}
const curId = () => { const ids = Object.keys(rounds).sort(); return current && rounds[current] ? current : (ids[ids.length - 1] || null) };
// 2x Joker: haftada tek maç; seçilen maçın kimliği tahmin nesnesine JK anahtarıyla eklenir
const JK = Symbol('joker');
let myJ = {};
const withJ = (p, j) => { const o = { ...(p || {}) }; if (j && o[j]) o[JK] = j; return o };
const pickOf = (id, rid) => id === uid ? withJ(mine[rid], myJ[rid]) : withJ(picks[id]?.r?.[rid], picks[id]?.j?.[rid]);
const BBB = 1.5, mult = m => m?.bbb ? BBB : 1, pv = (m, v, j) => Math.round(Math.round((+m?.o?.[v] || 0) * 100) * mult(m) * (j ? 2 : 1)) / 100;
const hasJ = (m, p) => !!p && p[JK] === m.id, pp = (m, p) => pv(m, p?.[m.id], hasJ(m, p));
// BARAJ: haftanın normal maçlarında (bonus hariç) 7 ve altı doğru → o hafta normal maçlardan 0 puan.
// Bonus hafta içi maçı baraja girmez, puanı her durumda ayrı sayılır. Ertelenen maç hesaba girmez.
// Baraj, 8'e ulaşmak artık imkânsız olunca (ya da hafta bitince) uygulanır; o zamana kadar puan geçici görünür.
const BARAJ = 8, barOf = r => +r?.baraj || BARAJ; // haftaya özel baraj: rounds.json'da "baraj" alanı
// PUAN BARAJI: doğru sayısına ek olarak normal maçlardan (🔥 ve joker dahil, bonus hariç) en az 15 puan gerekir.
// Bekleyen bütün tahminleri tutsa bile 15'e ulaşamayacağı kesinleşince uygulanır, haftanın bitmesi beklenmez.
// mx: ulaşabileceği en yüksek puan (kupon kilitlenmeden tahmin değişebildiği için sınırsız sayılır). Haftaya özel: rounds.json'da "pbaraj" (0 = yok).
const PBARAJ = 15, pbOf = r => r?.pbaraj != null ? +r.pbaraj || 0 : PBARAJ;
const score = (r, p) => {
  let reg = 0, bon = 0, pend = 0, ok = 0, done = 0, rok = 0, left = 0, cnt = 0, rdone = 0, bok = 0, bdone = 0;
  for (const m of r?.matches || []) {
    if (!m.bonus && m.score !== 'Ertelendi') { cnt++; if (!m.res && (p?.[m.id] || !mLocked(m, r))) { left++; pend += mLocked(m, r) ? pp(m, p) : Infinity } }
    if (!m.res) continue;
    const h = hit(m, p?.[m.id]); if (p?.[m.id] && h === null) { if (!m.bonus) { left++; pend += pp(m, p) } continue } // ilk yarı skoru bekleniyor
    done++; if (m.bonus) bdone++; else rdone++;
    if (h) { ok++; if (m.bonus) { bok++; bon += pp(m, p) } else { rok++; reg += pp(m, p) } }
  }
  const bar = barOf(r), pb = pbOf(r), rp = Math.round(reg * 100) / 100, mx = Math.round((reg + pend) * 100) / 100;
  const bd = cnt >= bar && rok + left < bar, bp = cnt >= bar && pb > 0 && mx < pb, burned = bd || bp;
  return { pts: Math.round(((burned ? 0 : reg) + bon) * 100) / 100, ok, done, rok, rdone, bok, bdone, bon: Math.round(bon * 100) / 100, rp, mx, left, pb, bd, bp, burned, safe: rok >= bar && rp >= pb, lost: burned ? rp : 0 };
};
const pl = id => players[id] || {};
const nick = id => pl(id).nick || 'Oyuncu';
const col = id => kitColor(pl(id).team) || AV[[...String(id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0) % AV.length]; // resimsiz profil: takım rengi
const AVS = Array.from({ length: 15 }, (_, i) => 'a' + String(i + 1).padStart(2, '0'));
const AVSVG = {};
const autoAv = id => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return AVS[h % AVS.length] };
const avOf = id => { const p = pl(id).pic; return AVS.includes(p) ? p : p === 'none' || !players[id] ? '' : autoAv(id) };
const avatar = (id, s) => avOf(id) && AVSVG[avOf(id)] ? `<span class="av avs" style="width:${s}px;height:${s}px;${kitColor(pl(id).team) ? '--kit:' + kitColor(pl(id).team) : ''}" aria-hidden="true">${AVSVG[avOf(id)]}</span>` : avOf(id) ? `<img class="av avi" src="av/${avOf(id)}.svg" width="${s}" height="${s}" alt="" loading="lazy" style="width:${s}px;height:${s}px">` : `<span class="av" style="width:${s}px;height:${s}px;background:${col(id)};font-size:${Math.round(s * .46)}px" aria-hidden="true">${esc(nick(id).slice(0, 1).toLocaleUpperCase('tr'))}</span>`;
const isReg = () => !!(uid && players[uid]);
// ilk yarı skoru olmadan sonuçlanamayan seçenekler; böyle bir tahmin beklerken hafta bitmiş sayılmaz (ödül erken dağıtılmasın)
const needHT = v => isHT(v) || isHF(v) || (isXM(v) && /^(İY|2Y|ÇGY|HYG)/.test(v));
const waitHT = (r, m) => !m.ht && Object.keys(players).some(id => { const v = pickOf(id, r.rid)[m.id]; return v && needHT(v) });
const weekDone = r => (r?.matches || []).length > 0 && keep('d' + r.rid, () => r.matches.every(m => m.score === 'Ertelendi' || (m.res && !waitHT(r, m))));
const prizeNum = v => { const x = /(\d+(?:[.,]\d+)?)/.exec(String(v || '')); return x ? +x[1].replace(',', '.') : 0 };
// canlı puan: oynanan maçlarda şu an tutan tahminlerin getireceği puan (maç bitince kesinleşir)
const inPlay = r => (r?.matches || []).filter(m => m.lv?.state === 'in' && !m.res);
const liveAdd = (r, p, burned) => Math.round(inPlay(r).reduce((t, m) => t + (pickState(m, p[m.id]) === 'up' && (!burned || m.bonus) ? pp(m, p) : 0), 0) * 100) / 100;
// kilitten önce arkadaşların sadece kaç maç doldurduğu görünür (oyuncu belgesindeki pc sayacı)
const pcOf = (id, rid) => { const n = regCount(rounds[rid], pickOf(id, rid)); return id === uid || wkLocked(rounds[rid]) ? n : Math.max(n, +pl(id).pc?.[rid] || 0) };
const regCount = (r, p) => (r?.matches || []).filter(m => !m.bonus && p[m.id]).length;
// futbol cahili: haftayı oynamış ama barajın altında kalmış oyuncu. Hafta bitmeden kimseye yazılmaz.
const cahil = (rid, id) => { const r = rounds[rid], p = pickOf(id, rid); return weekDone(r) && regCount(r, p) > 0 && score(r, p).burned };
const cahils = rid => Object.keys(players).filter(id => cahil(rid, id));
const lastDone = () => Object.keys(rounds).sort().reverse().find(id => weekDone(rounds[id])) || null;
const chTag = '<span class="chl">🤡 Futbol cahili</span>';
// biten haftanın tablosunda sadece o hafta tahmin yapanlar durur (sonradan üye olanlar 0/15 diye görünmesin)
const weekIds = rid => { const all = Object.keys(players); if (!weekDone(rounds[rid])) return all; const on = all.filter(id => Object.keys(pickOf(id, rid)).length); return on.length ? on : all };
const weekRows = rid => keep('w' + rid, () => { const r = rounds[rid]; return rankIt(weekIds(rid).map(id => { const p = pickOf(id, rid), s = score(r, p), lv = liveAdd(r, p, s.burned); return { id, pts: Math.round((s.pts + lv) * 100) / 100, base: s.pts, lv, ok: s.ok, done: s.done, rok: s.rok, rdone: s.rdone, bok: s.bok, bdone: s.bdone } }).sort((a, b) => b.pts - a.pts || b.ok - a.ok)) });
const weekAwards = rid => keep('a' + rid, () => calcAwards(rid)), stats = id => keep('s' + id, () => calcStats(id));
// aynı puan + aynı doğru sayısı = aynı sıra; sonraki sıra atlanır (1, 1, 3)
function rankIt(rows) { rows.forEach((x, i) => { const p = rows[i - 1]; x.rk = p && p.pts === x.pts && p.ok === x.ok ? p.rk : i + 1 }); return rows }
const andJoin = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' ve ' + l[l.length - 1] : l[0] || '';
function calcAwards(rid) {
  const r = rounds[rid], out = {}; if (!weekDone(r)) return out;
  const all = weekRows(rid), rows = all.filter(x => x.pts > 0), pr = r.prizes || [];
  rows.forEach(x => { out[x.id] = { rank: x.rk, prize: x.rk <= 3 ? prizeNum(pr[x.rk - 1]) : 0 } });
  // tam isabet: haftanın normal maçlarının hepsi (hafta içi bonus maçı haftadan ayrı sayılır)
  const n = r.matches.filter(m => m.res && !m.bonus).length;
  if (n) for (const x of all) if (x.rok === n) (out[x.id] ||= { rank: 0, prize: 0 }).perfect = true;
  return out;
}
const winnersOf = rid => { const a = weekAwards(rid); return Object.keys(a).filter(id => a[id].rank === 1) };
function calcStats(id) {
  let pts = 0, ok = 0, done = 0, best = null, weeks = 0, wins = 0, bonus = 0, surprise = 0, perfect = 0, podium = 0, streak = 0, cur = 0, run = 0, maxRun = 0; const per = [];
  // uzun soluklu rozetler için ek sayaçlar
  let bbbOk = 0, drawOk = 0, awayOk = 0, xOk = 0, csOk = 0, jkOk = 0, bonusOk = 0, mega = 0, lone = 0, safeW = 0, close = 0, phoenix = 0, maxWeek = 0, pRun = 0, maxPRun = 0, prevBurn = false;
  const others = Object.keys(players).filter(x => x !== id);
  for (const rid of Object.keys(rounds).sort()) {
    const r = rounds[rid], p = pickOf(id, rid); let any = false, wp;
    for (const m of (r.matches || []).slice().sort((a, b) => kot(a) - kot(b))) {
      const v = p[m.id]; if (v) any = true; if (!m.res || (v && hit(m, v) === null)) continue;
      if (!v) { cur = 0; continue }
      done++;
      if (hit(m, v)) {
        ok++; const o = +m.o?.[v] || 0; if (o >= 4) surprise++; if (o >= 7) mega++; if (!best || o > best.o) best = { o, m }; cur++; if (cur > streak) streak = cur;
        if (m.bbb) bbbOk++; if (m.bonus) bonusOk++; if (hasJ(m, p)) jkOk++;
        if (v === 'X') drawOk++; else if (v === '2') awayOk++; else if (!OPTS.includes(v)) { xOk++; if (isCS(v) && v !== 'Diğer') csOk++ }
        // ters köşe: en az 3 arkadaşı da tahmin yapmışken maçı tek başına bildi
        const ot = others.map(x => pickOf(x, rid)[m.id]).filter(Boolean);
        if (ot.length >= 3 && !ot.some(x => hit(m, x))) lone++;
      } else cur = 0;
    }
    const sc = score(r, p); wp = sc.pts; if (any) weeks++;
    const aw = weekAwards(rid)[id], wb = aw?.prize || 0;
    if (weekDone(r)) {
      if (aw?.rank === 1) wins++;
      if (aw?.rank && aw.rank <= 3) { podium++; run++; if (run > maxRun) maxRun = run; if (prevBurn) phoenix++ } else run = 0;
      if (any) { pRun++; if (pRun > maxPRun) maxPRun = pRun } else pRun = 0;
      if (any && regCount(r, p) >= barOf(r)) { if (sc.burned) prevBurn = true; else { prevBurn = false; safeW++; if (sc.rok === barOf(r)) close++ } } else prevBurn = false;
      if (any && sc.pts > maxWeek) maxWeek = sc.pts;
    } else if (any) { if (pRun + 1 > maxPRun) maxPRun = pRun + 1 }
    if (aw?.perfect) perfect++;
    bonus += wb; pts += wp + wb; per.push({ rid, pts: wp, bonus: wb });
  }
  return { pts: Math.round(pts * 100) / 100, ok, done, best, weeks, wins, per, bonus, surprise, perfect, podium, streak, maxRun, bbbOk, drawOk, awayOk, xOk, csOk, jkOk, bonusOk, mega, lone, safeW, close, phoenix, maxWeek: Math.round(maxWeek * 100) / 100, maxPRun };
}
/* ---------- rozetler ----------
   Her rozetin seviyeleri var (T): Bronz → Gümüş → Altın → Elmas. Tek seviyeli olanlar tek eşiklidir.
   v: oyuncunun ilerlemesi, d: hedefin açıklaması, u: birim. gizli: kazanılana kadar ne olduğu görünmez. */
const TIER = [null, { n: 'Bronz', c: '#cd7f32' }, { n: 'Gümüş', c: '#c9d3dc' }, { n: 'Altın', c: '#ffd23f' }, { n: 'Elmas', c: '#7df9ff' }];
const acc = s => s.done >= 50 ? Math.round(s.ok / s.done * 100) : 0;
const BADGES = [
  { k: 'first', n: 'İlk Kupon', c: '#3aa0ff', p: 'M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z', v: s => s.weeks, T: [1], d: () => 'İlk tahminini yap', u: 'hafta' },
  { k: 'loyal', n: 'Sadık Oyuncu', c: '#b98cff', p: 'M4 6h16v14H4zM4 10h16M9 3v4M15 3v4M9 15l2 2 4-4', v: s => s.weeks, T: [5, 10, 20, 40], d: t => `${t} hafta oyna`, u: 'hafta' },
  { k: 'chain', n: 'Kaçırmayan', c: '#4dd4ac', p: 'M9 15l6-6M10.5 6.5l1.8-1.8a4 4 0 0 1 5.7 5.7l-1.8 1.8M13.5 17.5l-1.8 1.8a4 4 0 0 1-5.7-5.7l1.8-1.8', v: s => s.maxPRun, T: [4, 10, 20, 38], d: t => `${t} hafta üst üste hiç kaçırmadan oyna`, u: 'hafta üst üste' },
  { k: 'sage', n: 'Bilgiç', c: '#22d17a', p: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12l3 3 5-6', v: s => s.ok, T: [25, 100, 250, 500], d: t => `Toplam ${t} doğru tahmin`, u: 'doğru' },
  { k: 'coins', n: 'Puan Canavarı', c: '#ffb020', p: 'M12 3c4 0 7 1.3 7 3s-3 3-7 3-7-1.3-7-3 3-3 7-3zM5 6v6c0 1.7 3 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3 3 7 3s7-1.3 7-3v-6', v: s => s.pts, T: [100, 300, 600, 1000], d: t => `Toplam ${t} puana ulaş`, u: 'puan', f: fmtP },
  { k: 'record', n: 'Rekor Hafta', c: '#ff6fb5', p: 'M3 17l6-6 4 4 8-8M15 7h6v6', v: s => s.maxWeek, T: [25, 40, 60, 80], d: t => `Tek haftada ${t} puan topla`, u: 'puan (en iyi hafta)', f: fmtP },
  { k: 'sharp', n: 'Keskin Nişancı', c: '#5cc8ff', p: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 3v4M12 17v4M3 12h4M17 12h4', v: acc, T: [50, 55, 60, 65], d: t => `En az 50 maçta %${t} isabet tuttur`, g: s => s.done < 50 ? `${s.done}/50 maç sonuçlandı` : `Şu anki isabetin %${acc(s)}` },
  { k: 'hunter', n: 'Sürpriz Avcısı', c: '#ff5a5f', p: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01', v: s => s.surprise, T: [1, 5, 15, 30], d: t => `Oranı 4,00 ve üstü ${t} tahmini bil`, u: 'sürpriz' },
  { k: 'streak', n: 'Seri Katil', c: '#ff7a1a', p: 'M12 21c-4 0-6-3-6-6 0-4 4-6 4-10 3 2 4 4 4 6 1-1 2-2 2-3 2 2 2 4 2 7 0 3-2 6-6 6z', v: s => s.streak, T: [5, 8, 12, 16], d: t => `Üst üste ${t} maçı bil`, u: 'en uzun seri' },
  { k: 'bbb', n: 'Ben Bilirim', c: '#ff9f43', p: 'M4 5h16v11H9l-5 4zM12 8v4M12 14.5h.01', v: s => s.bbbOk, T: [1, 3, 6, 10], d: t => `"Bu boku ben bilirim" maçını ${t} kez bil`, u: 'kez' },
  { k: 'draw', n: 'Beraberlik Kâhini', c: '#a0aec0', p: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 10h8M8 14h8', v: s => s.drawOk, T: [5, 15, 30, 60], d: t => `${t} beraberliği önceden bil`, u: 'beraberlik' },
  { k: 'away', n: 'Deplasman Canavarı', c: '#e85d04', p: 'M3 11l7-6 7 6M5 9.5V19h7M14 15h7M18 12l3 3-3 3', v: s => s.awayOk, T: [10, 25, 50, 100], d: t => `${t} deplasman galibiyetini bil`, u: 'deplasman' },
  { k: 'detail', n: 'Detaycı', c: '#9b8cff', p: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 21 21', v: s => s.xOk, T: [5, 15, 40, 80], d: t => `Alt/üst, KG, ilk yarı ya da skor gibi ek seçeneklerde ${t} doğru`, u: 'ek seçenek' },
  { k: 'score', n: 'Skor Kâhini', c: '#00c2a8', p: 'M3 6h18v12H3zM12 6v12M7 10v4M16 10h2v4h-2', v: s => s.csOk, T: [1, 3, 6, 10], d: t => `${t} kesin skoru tam bil`, u: 'kesin skor' },
  { k: 'joker', n: 'Joker Ustası', c: '#f472b6', p: 'M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 7.5l1.4 2.9 3.1.4-2.3 2.1.6 3.1-2.8-1.5-2.8 1.5.6-3.1-2.3-2.1 3.1-.4z', v: s => s.jkOk, T: [1, 3, 6, 12], d: t => `2x jokerini ${t} kez tuttur`, u: 'joker' },
  { k: 'bolt', n: 'Bonus Avcısı', c: '#ffe14d', p: 'M13 2 4 14h7l-1 8 9-12h-7z', v: s => s.bonusOk, T: [1, 3, 6, 10], d: t => `Hafta içi bonus maçını ${t} kez bil`, u: 'bonus' },
  { k: 'safe', n: 'Sağlam Kafa', c: '#34d399', p: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5', v: s => s.safeW, T: [3, 8, 15, 30], d: t => `${t} hafta barajı geç`, u: 'hafta' },
  { k: 'king', n: 'Haftanın Kralı', c: '#f5c518', p: 'M4 18h16M5 18 4 8l5 4 3-6 3 6 5-4-1 10', v: s => s.wins, T: [1, 3, 6, 10], d: t => t === 1 ? 'Bir haftayı birinci bitir' : `${t} haftayı birinci bitir`, u: 'birincilik' },
  { k: 'stand', n: 'Kürsü Müdavimi', c: '#c084fc', p: 'M3 20h18M4 20v-6h5v6M9 20V9h6v11M15 20v-8h5v8', v: s => s.podium, T: [3, 8, 15, 25], d: t => `${t} kez haftanın ilk 3'üne gir`, u: 'kürsü' },
  { k: 'podium', n: 'Podyum Ustası', c: '#d08a4e', p: 'M8 3l3 6M16 3l-3 6M12 21a5 5 0 1 0 0-10 5 5 0 0 0 0 10z', v: s => s.maxRun, T: [3, 5, 8, 12], d: t => `${t} hafta üst üste ilk 3'te bitir`, u: 'hafta üst üste' },
  { k: 'perfect', n: 'Tam İsabet', c: '#22d17a', p: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6l-5.4 2.9 1.2-6-4.5-4.2 6.1-.7z', v: s => s.perfect, T: [1, 2, 3, 5], d: t => t === 1 ? 'Bir haftanın bütün maçlarını bil' : `${t} haftanın bütün maçlarını bil`, u: 'tam isabet' },
  // gizli rozetler: kazanılana kadar adı ve şartı görünmez
  { k: 'phoenix', n: 'Küllerinden Doğuş', c: '#ff7849', p: 'M12 21V9M7 13l5-5 5 5M5 4h14', v: s => s.phoenix, T: [1], d: () => 'Barajın altında kaldığın haftanın hemen ardından ilk 3\'e gir', gizli: true },
  { k: 'close', n: 'Kıl Payı', c: '#93c5fd', p: 'M6 3h12M6 21h12M7 3v2a5 5 0 0 0 10 0V3M7 21v-2a5 5 0 0 1 10 0v2', v: s => s.close, T: [1], d: () => 'Barajı tam sınırda, en az doğru sayısıyla geç', gizli: true },
  { k: 'lone', n: 'Ters Köşe', c: '#f87171', p: 'M4 7h4l8 10h4M4 17h4l2-2.5M14 9.5 16 7h4M18 5l2 2-2 2M18 15l2 2-2 2', v: s => s.lone, T: [1], d: () => 'Herkesin yanıldığı bir maçı tek başına bil', gizli: true },
  { k: 'oracle', n: 'Kâhin', c: '#c4b5fd', p: 'M12 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM7 21h10M9 17l-1 4M15 17l1 4M9.5 9a2.5 2.5 0 0 1 2.5-2.5', v: s => s.mega, T: [1], d: () => 'Oranı 7,00 ve üstü bir tahmini bil', gizli: true }
];
const bLv = (b, s) => b.T.filter(t => b.v(s) >= t).length;
const badgesOf = s => BADGES.map(b => ({ b, lv: bLv(b, s) })).filter(x => x.lv).sort((x, y) => (y.b.T.length > 1 ? y.lv : 2) - (x.b.T.length > 1 ? x.lv : 2));
const tierOf = (b, lv) => b.T.length > 1 ? TIER[lv] : null;
const bdg = (b, sz, lv = 1) => { const t = tierOf(b, lv); return `<span class="bdg${t ? ' t' + lv : ''}" style="--bc:${b.c};${t ? `--tc:${t.c};` : ''}width:${sz}px;height:${sz}px" title="${esc(b.n + (t ? ' · ' + t.n : ''))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${b.p}"/></svg></span>` };
// yeni kazanılan rozet / seviye: bir kez bildirim göster (seviye hiç düşmez, sadece yükselince haber verir)
function badgeNews() {
  if (!isReg() || !got.rounds || !got.players || !got.picks || !ready || allWait.size) return;
  const k = 'bk_bdg_' + uid; let old = null; try { old = JSON.parse(localStorage.getItem(k) || 'null') } catch { }
  const now = {}, fresh = []; for (const { b, lv } of badgesOf(stats(uid))) { now[b.k] = Math.max(lv, old?.[b.k] || 0); if (old && lv > (old[b.k] || 0)) fresh.push(b.n + (tierOf(b, lv) ? ' · ' + tierOf(b, lv).n : '')) }
  if (old) for (const x in old) now[x] = Math.max(now[x] || 0, old[x]);
  try { localStorage.setItem(k, JSON.stringify(now)) } catch { }
  if (fresh.length) setTimeout(() => toast(`🏅 Yeni rozet: ${fresh.slice(0, 2).join(', ')}${fresh.length > 2 ? ` ve ${fresh.length - 2} rozet daha` : ''}`), 600);
}
const coinPts = (v, cls = '') => `<span class="cp ${cls}">${COIN}<b>${fmtP(v)}</b><small>puan</small></span>`;
const wasIn = () => { try { return localStorage.getItem('bk_in') === '1' } catch { return false } };
const showW = () => skip ? false : authState === 'loading' ? !wasIn() : (authState !== 'in' || (got.players && !players[uid]));

function cdText() {
  const r = rounds[view]; const nx = (r?.matches || []).filter(m => !started(m)).sort((a, b) => kot(a) - kot(b))[0];
  if (r && !wkLocked(r) && lockAt(r) < Infinity) { let s = Math.max(0, Math.floor((lockAt(r) - Date.now()) / 1000)); const d = Math.floor(s / 86400); s %= 86400; const h = Math.floor(s / 3600); s %= 3600; const mi = Math.floor(s / 60), se = s % 60; return ['Kupon kilitlenmesine', d ? `${d} g ${h} sa` : h ? `${h} sa ${mi} dk` : `${mi} dk ${String(se).padStart(2, '0')} sn`] }
  if (!nx) return ['Hafta durumu', r ? (weekDone(r) ? 'Tamamlandı' : 'Maçlar sürüyor') : '—'];
  let s = Math.max(0, Math.floor((kot(nx) - Date.now()) / 1000)); const d = Math.floor(s / 86400); s %= 86400; const h = Math.floor(s / 3600); s %= 3600; const mi = Math.floor(s / 60), se = s % 60;
  return ['Sıradaki maça', d ? `${d} g ${h} sa` : h ? `${h} sa ${mi} dk` : `${mi} dk ${String(se).padStart(2, '0')} sn`];
}
function tick() { const [a, b] = cdText(); $('#cdl').textContent = a; $('#cd').textContent = b }

function weekOpts(sel) { const ids = Object.keys(rounds).sort().reverse(); sel.innerHTML = ids.map(id => `<option value="${esc(id)}"${id === view ? ' selected' : ''}>${esc(rounds[id].title || id)}${id === curId() ? ' · bu hafta' : ''}</option>`).join(''); sel.hidden = ids.length < 2 }

function renderTop() {
  const w = $('#who');
  if (isReg()) { const tp = stats(uid).pts; w.className = 'who'; w.innerHTML = `${avatar(uid, 32)}<span class="wn">${esc(nick(uid))}</span><span class="pts" aria-label="${fmtP(tp)} puan">${COIN}<b>${fmtP(tp)}</b><small>puan</small></span>` }
  else { w.className = 'who plain'; w.textContent = authState === 'loading' ? 'Bağlanıyor…' : authState === 'in' ? 'Profil oluştur' : 'Giriş yap' }
  $('[data-t=yonetim]').hidden = !owner;
}

let slipHtml = '';
function renderSlip() {
  const r = rounds[curId()], el = $('#wslip'); if (!el) return;
  let h = '';
  if (r) {
    const ms = (r.matches || []).slice().sort((a, b) => kot(a) - kot(b)), up = ms.filter(m => !started(m));
    const pool = up.length >= 3 ? up : ms, bb = pool.find(m => m.bbb), rest = pool.filter(m => !m.bbb).slice(0, bb ? 2 : 3);
    const pick = (bb ? [bb, ...rest] : rest).sort((a, b) => kot(a) - kot(b));
    const fav = m => OPTS.reduce((a, o) => (+m.o?.[o] || 99) < (+m.o?.[a] || 99) ? o : a, '1');
    const tot = pick.reduce((s, m) => s + pv(m, fav(m)), 0);
    h = `<div class="tkh"><b>BANKO</b><span>${esc(r.title || '')} · ${esc(r.label || '')}</span></div>${pick.map((m, i) => `<div class="tkr" style="--i:${i}"><span class="tkm"><small>${esc(new Date(m.ko).toLocaleDateString('tr-TR', { weekday: 'short', timeZone: TZ }))}</small>${esc(hm(m.ko))}</span><span class="tkn">${m.bbb ? '<em>🔥</em> ' : ''}${esc(m.home)} – ${esc(m.away)}</span><span class="tkp">${fav(m)}</span><span class="tko">${num(pv(m, fav(m)))}</span></div>`).join('')}${ms.length > pick.length ? `<div class="tkx">+${ms.length - pick.length} maç daha seni bekliyor</div>` : ''}<div class="tks"><span>Hepsi tutarsa</span><b>${num(tot)} puan</b></div><div class="tkb"></div><div class="tkst">BANKO</div>`;
  }
  if (h !== slipHtml) { slipHtml = h; el.innerHTML = h }
  const nx = r && (r.matches || []).filter(m => !started(m)).sort((a, b) => kot(a) - kot(b))[0], cd = $('#wcd');
  if (nx) { const d = kot(nx) - Date.now(), D = Math.floor(d / 864e5), H = Math.floor(d % 864e5 / 36e5), M = Math.floor(d % 36e5 / 6e4); cd.textContent = `${nx.home} – ${nx.away}: ${D ? D + ' gün ' : ''}${D || H ? H + ' saat' : M + ' dakika'} sonra`; cd.hidden = false } else cd.hidden = true;
}
function renderWelcome() {
  renderSlip();
  $('#wcta').hidden = !firebaseConfig || authState !== 'out';
  $('#nocfg').hidden = !!firebaseConfig;
  $('#authBox').hidden = !firebaseConfig || authState !== 'out';
  $('#profBox').hidden = authState !== 'in'; $('#welcome').classList.toggle('prof', authState === 'in'); // giriş yapmış ama profili yoksa tanıtım yerine doğrudan son adım
  $$('.aseg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.a === aMode));
  $('#abtn').textContent = aMode === 'up' ? 'Üye ol' : 'Giriş yap';
  $('#pass').autocomplete = aMode === 'up' ? 'new-password' : 'current-password';
  $('#forgot').hidden = aMode !== 'in';
  $('#gbtn').hidden = !GOOGLE_ON; $('.or').hidden = !GOOGLE_ON;
}

// haftanın barajı: kuponun ve haftalık tablonun üstünde herkese açık şerit
/* ---------- Boxing Day teması: 24 Aralık – 28 Aralık 20:00 (TR) arası açık, sonra kendiliğinden kalkar ---------- */
const NYD_FROM = Date.parse('2026-12-28T20:00:00+03:00');
const BXD_ON = (() => { const t = Date.now(); return t >= Date.parse('2026-12-24T00:00:00+03:00') && t < NYD_FROM })();
/* ---------- Yılbaşı teması: 2 Ocak 03:00'e (TR) kadar açık; kar canvas'ı Boxing Day ile ortak, görünümü index.html'deki body.nyd ---------- */
const NYD_ON = (() => { const t = Date.now(); return t >= NYD_FROM && t < Date.parse('2027-01-02T03:00:00+03:00') })();
const NYD_WEEK = 'h2026-12-29', NYE = Date.parse('2027-01-01T00:00:00+03:00');
const BXD_DAY = '2026-12-26', ymdTR = d => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ });
const isBx = m => BXD_ON && m?.lg === 'Premier Lig' && ymdTR(m.ko) === BXD_DAY;
const BXGIFT = '<svg class="bxgift" viewBox="0 0 64 64" aria-hidden="true"><path d="M20 15c-6-6 2-14 8-7l4 6 4-6c6-7 14 1 8 7-3 3-8 4-12 4s-9-1-12-4z" fill="#D9B24C" stroke="#A9842C" stroke-width="1.5"/><rect x="8" y="20" width="48" height="12" rx="2.5" fill="#2C4C7C"/><rect x="11" y="32" width="42" height="26" rx="2" fill="#213C64"/><rect x="11" y="32" width="42" height="4" fill="#14233B" opacity=".5"/><rect x="28" y="20" width="8" height="38" fill="#D9B24C"/><rect x="28" y="20" width="3" height="38" fill="#fff" opacity=".35"/><rect x="8" y="20" width="48" height="3" fill="#fff" opacity=".25"/></svg>';
/* kar: Boxing Day'de içeriğin arkasında tek canvas; yılbaşında iri kristaller arkada, küçük taneler önde (yazı ve oranlar okunur kalsın diye); sekme gizliyken durur, "hareketi azalt" açıksa başlamaz, karttaki düğmeyle kapanır */
const bxSnow = (() => {
  let cv = null, g = null, cb = null, gb = null, W = 0, H = 0, fl = [], raf = 0, last = 0, on = false, dot = null, cry = null;
  const R = (a, b) => a + Math.random() * (b - a);
  const mk = y => { const z = Math.random(); if (NYD_ON) return { x: R(-10, W), y: y ?? -14, r: z > .62 ? 3.6 + z * z * 4.4 : 1.6 + z * 2.6, v: 30 + z * 48, a: .75 + z * .25, s: R(8, 22), w: R(.3, .9), p: R(0, 6.28), k: z > .62 }; return { x: R(0, W), y: y ?? -8, r: .9 + z * 1.7, v: 13 + z * 20, a: .2 + z * .34, s: R(5, 14), w: R(.25, .6), p: R(0, 6.28) } };
  const size = () => {
    const w = innerWidth, h = innerHeight; if (w === W && h <= H) return; // telefonda adres çubuğu açılıp kapanınca sıçramasın
    const k = 1 /* taneler bulanık, yüksek çözünürlük pil harcar */, first = !W; W = w; H = h; cv.width = W * k; cv.height = H * k; g.setTransform(k, 0, 0, k, 0, 0); if (cb) { cb.width = W; cb.height = H }
    const n = NYD_ON ? Math.round(Math.min(150, Math.max(60, W * H / 4300))) : Math.round(Math.min(70, Math.max(30, W * H / 13000))); if (first) fl = []; while (fl.length < n) fl.push(mk(R(0, H))); fl.length = n;
  };
  const step = t => {
    raf = requestAnimationFrame(step); if (t - last < 38) return; const d = Math.min(.1, (t - last) / 1000); last = t;
    g.clearRect(0, 0, W, H); gb?.clearRect(0, 0, W, H);
    for (let i = 0; i < fl.length; i++) { const f = fl[i]; f.y += f.v * d; f.p += f.w * d; if (f.y > H + 14) { fl[i] = mk(); continue } const c = f.k && gb || g; c.globalAlpha = f.a; const r = f.r * 2; c.drawImage(f.k ? cry : dot, f.x + Math.sin(f.p) * f.s - r, f.y - r, r * 2, r * 2) }
  };
  const run = () => { cancelAnimationFrame(raf); raf = 0; if (on && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(step) } };
  const init = () => {
    cv = document.createElement('canvas'); cv.id = 'bxsnow'; cv.setAttribute('aria-hidden', 'true'); g = cv.getContext('2d'); if (!g) return false;
    dot = document.createElement('canvas'); dot.width = dot.height = 32; const q = dot.getContext('2d'), gr = q.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#fff'); if (NYD_ON) { gr.addColorStop(.3, '#fff'); gr.addColorStop(.7, 'rgba(172,203,230,.9)') } else gr.addColorStop(.45, 'rgba(240,246,255,.85)'); gr.addColorStop(1, NYD_ON ? 'rgba(172,203,230,0)' : 'rgba(240,246,255,0)'); q.fillStyle = gr; q.fillRect(0, 0, 32, 32);
    cry = document.createElement('canvas'); cry.width = cry.height = 48; const c = cry.getContext('2d'); c.translate(24, 24); c.lineCap = 'round';
    for (const [col, lw] of [['rgba(104,150,194,.8)', 6], ['#fff', 3.2]]) { c.strokeStyle = col; c.lineWidth = lw; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -19); c.moveTo(-6, -16); c.lineTo(0, -10); c.lineTo(6, -16); c.stroke(); c.rotate(Math.PI / 3) } }
    if (NYD_ON) { cb = cv.cloneNode(); cb.id = 'bxsnowb'; gb = cb.getContext('2d'); document.body.prepend(cb) }
    document.body.prepend(cv); size(); addEventListener('resize', size); document.addEventListener('visibilitychange', run); return true;
  };
  return { get on() { return on }, set(v) { if (v && !cv && !init()) return; on = v; if (cv) cv.hidden = !v; if (cb) cb.hidden = !v; run() } };
})();
try {
  if (BXD_ON || NYD_ON) {
    document.body.classList.add(NYD_ON ? 'nyd' : 'bxd'); document.querySelector('.wk')?.insertAdjacentHTML('afterbegin', '<i class="bxl" aria-hidden="true"></i>');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', NYD_ON ? '#FFFFFF' : '#0B1626');
    let v = null; try { v = localStorage.getItem('bk_snow') } catch { }
    bxSnow.set(v === null ? !matchMedia('(prefers-reduced-motion: reduce)').matches : v === '1');
    document.addEventListener('click', e => { const b = e.target.closest('[data-snow]'); if (!b) return; bxSnow.set(!bxSnow.on); try { localStorage.setItem('bk_snow', bxSnow.on ? '1' : '0') } catch { } b.lastChild.textContent = snowLab() });
  }
} catch { }
function snowLab() { return bxSnow.on ? 'Karı durdur' : 'Karı başlat' }
const NYTREE = '<svg class="bxgift" viewBox="0 0 112 92" aria-hidden="true"><ellipse cx="58" cy="86" rx="52" ry="7" fill="#fff" opacity=".95"/><rect x="28" y="70" width="8" height="14" fill="#6B4426"/><path d="M32 8 16 32h7L9 52h8L4 74h56L47 52h8L41 32h7z" fill="#1F7A4D"/><path d="M32 8 22 23c4 3 6-1 10 1s6 1 10-1zM18 39c5 4 8 0 14 2s9 1 14-2l-5-7h7L32 32H16h7zM8 67c7 4 13 0 24 2s17 2 24-2l-9-15h8c-12 4-30 4-46 0h8z" fill="#fff"/><path d="m32 0 2.4 5 5.4.7-4 3.7 1 5.4-4.8-2.7-4.8 2.7 1-5.4-4-3.7 5.4-.7z" fill="#FFD23F"/><g fill="#E5313F"><circle cx="27" cy="29" r="2.4"/><circle cx="40" cy="47" r="2.6"/><circle cx="22" cy="61" r="2.6"/></g><g fill="#FFD23F"><circle cx="37" cy="28" r="2"/><circle cx="24" cy="46" r="2.2"/><circle cx="42" cy="62" r="2.4"/></g><path d="M70 58 58 50M98 58l9-10" stroke="#6B4426" stroke-width="2.4" stroke-linecap="round"/><circle cx="84" cy="70" r="17" fill="#fff"/><circle cx="84" cy="46" r="12.5" fill="#fff"/><path d="M68 74a17 17 0 0 0 32 0 20 20 0 0 1-32 0z" fill="#D5E4F1"/><path d="M73 53c7 5 15 5 22 0l1 5c-8 5-16 5-24 0z" fill="#1F7A4D"/><path d="m90 57 6 12-6 2-4-12z" fill="#17653F"/><g fill="#17293A"><circle cx="80" cy="43" r="1.8"/><circle cx="89" cy="43" r="1.8"/><circle cx="84" cy="66" r="1.7"/><circle cx="84" cy="74" r="1.7"/><rect x="73" y="32" width="23" height="4" rx="1.5"/><rect x="77" y="18" width="15" height="15" rx="1.5"/></g><path d="M77 28h15v4H77z" fill="#D02636"/><path d="m84 46 11 3-11 2z" fill="#F08A24"/></svg>';
const SNOWBTN = () => `<button type="button" class="bxk" data-snow><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/></svg><span>${snowLab()}</span></button>`;
// 3. haftanın kuponunun üstündeki yılbaşı kartı: yeni yıla kalan süre
function nydCard(rid) {
  const on = NYD_ON && rid === NYD_WEEK; document.body.classList.toggle('nyw', on); if (!on) return '';
  const left = NYE - Date.now(), mn = Math.max(1, Math.ceil(left / 60000)), d = Math.floor(mn / 1440), h = Math.floor(mn % 1440 / 60), m = mn % 60;
  const t = d ? `${d} gün${h ? ` ${h} saat` : ''}` : h ? `${h} saat${m ? ` ${m} dakika` : ''}` : `${m} dakika`;
  return `<section class="bxcard nycard" aria-label="Yılbaşı haftası">${NYTREE}<small>Yılbaşı haftası</small><h3>${left > 0 ? '2027\'ye son kupon' : 'Mutlu yıllar!'}</h3><p>${left > 0 ? 'Yılın son haftası: iki gecede 15 maç. Yeni yıla zirvede gir.' : 'Banko\'da yeni yıl başladı. 2027 bol tutan kuponla geçsin.'}</p><div class="bxr">${left > 0 ? `<span class="bxs">Yeni yıla <b>${t}</b></span>` : ''}${SNOWBTN()}</div></section>`;
}
function bxdCard(r) {
  const ms = (r?.matches || []).filter(isBx).sort((a, b) => kot(a) - kot(b)); if (!ms.length) return '';
  const today = ymdTR(Date.now()) === BXD_DAY, live = ms.filter(m => m.lv?.state === 'in' && !m.res).length, done = ms.filter(m => m.res).length, open = ms.filter(m => !m.res && m.score !== 'Ertelendi').length;
  const sub = today ? `İngiltere'nin 26 Aralık geleneği: bugün Premier Lig'de ${ms.length} maç var. Son maç ${hmDe(hm(ms[ms.length - 1].ko))}.` : `26 Aralık'ta Premier Lig'de ${ms.length} maç oynandı${open ? `, ${open} maçın sonucu bekleniyor` : ''}.`;
  const st = live ? `<span class="bxs on">${live} maç şu an oynanıyor</span>` : today && done < ms.length && Date.now() < kot(ms[0]) ? `<span class="bxs">İlk maç ${esc(hmDe(hm(ms[0].ko)))}</span>` : '';
  const chips = ms.map(m => { const g = sc2(m.score), on = m.lv?.state === 'in' && !m.res, sh = g && (on || m.res); return `<li class="${on ? 'bxlv' : m.res ? 'bxms' : ''}"><b>${sh ? `${g[0]}-${g[1]}` : esc(hm(m.ko))}</b><span>${esc(m.home)}</span><span>${esc(m.away)}</span>${on ? `<i>${esc(liveLabel(m.lv) || 'CANLI')}</i>` : m.res ? '<i>MS</i>' : ''}</li>` }).join('');
  return `<section class="bxcard" aria-label="Boxing Day">${BXGIFT}<small>Premier Lig · 26 Aralık</small><h3>Boxing Day</h3><p>${sub}</p><div class="bxr">${st}<button type="button" class="bxk" data-snow><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/></svg><span>${snowLab()}</span></button></div><ul class="bxch">${chips}</ul></section>`;
}
function barHtml(r, sc) {
  const b = barOf(r), n = (r?.matches || []).filter(m => !m.bonus && m.score !== 'Ertelendi').length; if (n < b) return '';
  const pb = pbOf(r), pbt = pb ? ` + ${pb} puan` : '';
  const st = !sc ? '' : sc.burned ? `<span class="bs no">Baraj altında kaldın${sc.bd ? '' : sc.left ? `, kalan tahminlerin tutsa da en fazla ${num(sc.mx)} puan oluyor` : `, ${num(sc.rp)} puanla ${pb} puana ulaşamadın`}${sc.lost ? `, ${num(sc.lost)} puan yandı` : ''}</span>` : sc.safe ? `<span class="bs ok">Barajı geçtin, ${sc.rok} doğru${pb ? `, ${num(sc.rp)} puan` : ''}</span>` : sc.done ? `<span class="bs">Şu an ${sc.rok}/${b} doğru${pb ? `, ${num(sc.rp)}/${pb} puan` : ''}</span>` : '';
  return `<div class="brs"><b class="bn2">${b}</b><div><strong>${r === rounds[curId()] ? 'Bu haftanın' : 'Haftanın'} barajı ${b} doğru${pbt}</strong><p>${n} maçta en az ${b} doğru${pb ? ` ve bu maçlardan en az ${pb} puan` : ''} yapamayan 0 puan alır, futbol cahili olur.</p>${st}</div></div>`;
}
function renderKupon() {
  kitN = 0;
  const L = $('#list'), r = rounds[view];
  weekOpts($('#rsel'));
  const note = $('#note');
  note.hidden = isReg() || authState === 'loading';
  note.querySelector('span').textContent = authState === 'in' ? 'Tahmin yapmak için profilini oluştur.' : 'Tahmin yapmak için üye ol ya da giriş yap.';
  if (!r) { L.innerHTML = `<div class="empty">${got.rounds ? 'Henüz kupon yok. Yeni hafta yakında burada.' : 'Maçlar yükleniyor…'}</div>`; $('#slip').hidden = true; return }
  $('#rt').textContent = weekTitle(r);
  const ms = (r.matches || []).slice().sort((a, b) => kot(a) - kot(b));
  const my = pickOf(uid, view), n = ms.filter(m => my[m.id]).length, open = ms.filter(m => !mLocked(m, r)).length;
  const sc = score(r, my);
  const rms = ms.filter(m => !m.bonus), nb = ms.length - rms.length, rn = rms.filter(m => my[m.id]).length;
  $('#rl').textContent = `${r.label || ''}${r.label ? ' · ' : ''}${rms.length} maç${nb ? ` + ${nb} hafta içi bonus maçı` : ''}`;
  $('#pbar').style.width = (rms.length ? rn / rms.length * 100 : 0) + '%';
  const la = lockAt(r), lk = la === Infinity ? '' : Date.now() < la ? `<span class="lki">🔒 Kupon <b>${esc(dayOf(new Date(la).toISOString()).split(' ').slice(0, 3).join(' '))} ${esc(hmDe(hm(new Date(la).toISOString())))}</b> ilk maçla kilitlenir</span>` : '<span class="lki on">🔒 Kupon kilitlendi</span>';
  $('#pst').innerHTML = lk + (isReg() ? `<span>Tahmin <b>${rn}/${rms.length}</b></span><span>Şu an <b>${num(sc.pts)}</b> puan</span>${sc.rdone ? `<span class="hsum"><b class="w">${sc.rok} tuttu</b><b class="l">${sc.rdone - sc.rok} yattı</b></span>` : ''}${sc.bdone && ms.some(m => m.bonus && m.res && my[m.id]) ? `<span>⚡ Bonus <b>${sc.bok ? `tuttu +${num(sc.bon)}` : 'yattı'}</b></span>` : ''}${jkInfo(r)}` : `<span>${open} maç tahmine açık</span>`);
  $('#sct').textContent = `${n}/${ms.length}`;
  $('#sst').textContent = `${open} açık maç`;
  $('#smx').textContent = num(maxPts());
  const locked = !isReg() || !ready;
  $('#clr').disabled = locked || !open;
  const groups = [];
  for (const m of ms) { const d = dayOf(m.ko); const g = groups[groups.length - 1]; if (g && g.d === d) g.ms.push(m); else groups.push({ d, ms: [m] }) }
  const tdy = dayOf(new Date().toISOString());
  const strip = groups.length > 1 ? `<nav class="dstr" aria-label="Günler">${groups.map((g, i) => { const k = g.ms[0].ko, done = g.ms.every(m => m.res || m.score === 'Ertelendi'), pts = g.ms.reduce((t, m) => t + (pickState(m, my[m.id]) === 'won' ? pp(m, my) : 0), 0), pk = g.ms.filter(m => my[m.id]).length; return `<button type="button" data-day="${i}"${i ? '' : ' aria-current="true"'}${g.d === tdy ? ' class="tdy" title="Bugün"' : ''}><b>${esc(new Date(k).toLocaleDateString('tr-TR', { weekday: 'long', timeZone: TZ }))}</b><span>${esc(new Date(k).toLocaleDateString('tr-TR', { day: 'numeric', timeZone: TZ }))}</span><small class="${done ? (pts ? 'ok' : 'no') : pk < g.ms.length && !g.ms.every(started) ? 'em' : ''}">${done ? (pts ? '+' + num(pts) : '0') : `${pk}/${g.ms.length}`}</small></button>` }).join('')}</nav>` : '';
  const fq = document.activeElement?.dataset?.mks, fc = fq ? document.activeElement.selectionStart : 0;
  const sx = $$('#list .mkn, #brb .bxch').map(x => [x.closest('[data-mkp]')?.dataset.mkp || '', x.scrollLeft]).filter(x => x[1] > 0);
  $('#brb').innerHTML = nydCard(view) + bxdCard(r) + barHtml(r, isReg() ? sc : null);
  L.innerHTML = strip + groups.map((g, i) => `<div class="day" id="gun${i}"><div class="dayh"><span>${esc(g.d)}${g.ms.some(isBx) ? '<em class="bxt">Boxing Day</em>' : ''}</span>${daySum(g.ms, my)}</div>${g.ms.map(m => row(m, my, locked)).join('')}</div>`).join('');
  if (fq) { const i = L.querySelector(`[data-mks="${fq}"]`); if (i) { i.focus({ preventScroll: true }); try { i.setSelectionRange(fc, fc) } catch { } } }
  for (const [k, x] of sx) { const el = k ? L.querySelector(`[data-mkp="${CSS.escape(k)}"] .mkn`) : $('#brb .bxch'); if (el) el.scrollLeft = x }
  syncDays();
  applySlip();
  renderRemind();
  tick();
}

const ICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>', IX = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';
const weekTitle = r => { const n = /^Hafta (\d+)$/.exec(r?.title || ''); return n ? `${n[1]}. Hafta Maçları` : (r?.title || 'Kupon') };
function pickState(m, pk) {
  if (!pk) return m.res ? 'none' : '';
  if (m.res) { const h = hit(m, pk); return h === null ? 'wait' : h ? 'won' : 'lost' }
  if (m.score === 'Ertelendi') return 'void';
  const g = sc2(m.score); if (m.lv?.state !== 'in' || !g) return '';
  // maç şu an bitse tutar mıydı? İlk yarı oynanırken yalnızca ilk yarı seçenekleri şu anki skorla değerlendirilir
  const ht = m.ht || (firstHalf(m.lv) && (isHT(pk) || (isXM(pk) && pk.startsWith('İY'))) ? m.score : null), h = hit({ ...m, ht, res: r3(...g) }, pk);
  return h === null ? '' : h ? 'up' : 'down';
}
function daySum(ms, my) {
  let w = 0, l = 0; for (const m of ms) { const p = pickState(m, my[m.id]); if (p === 'won') w++; else if (p === 'lost') l++ }
  return w || l ? `<span class="dsum">${w ? `<b class="w">${ICK}${w} tuttu</b>` : ''}${l ? `<b class="l">${IX}${l} yattı</b>` : ''}</span>` : `<span>${ms.length} maç</span>`;
}
const FL = { G: 'galibiyet', B: 'beraberlik', M: 'mağlubiyet' };
function tform(m, s) { const f = form[view]?.[m.id]?.[s]; if (!f) return ''; return `<i class="tf" title="Ligdeki son ${f.length} maç (eskiden yeniye): ${[...f].map(x => FL[x] || x).join(', ')}" aria-label="Son ${f.length} maç: ${[...f].filter(x => x === 'G').length} galibiyet">${[...f].map(x => `<u class="f${x}"></u>`).join('')}</i>` }
const bonusOpen = new Set(), sLab = v => OPTS.includes(v) ? v : pkLab(v);
const pkLab = o => isXM(o) ? xmLab(o) : isKG(o) ? (o === 'KGV' ? 'KG Var' : 'KG Yok') : isOU(o) ? (o[0] === 'Ü' ? 'Üst ' : 'Alt ') + o.slice(1).replace('.', ',') : isHT(o) ? 'İY ' + o.slice(2) : OPTS.includes(o) ? 'MS ' + o : o;
function toggleBonus(id) { const k = view + ':' + id; if (bonusOpen.has(k)) bonusOpen.delete(k); else bonusOpen.add(k); render(); const el = $(`#list [data-bt="${id}"]`); if (el) el.focus({ preventScroll: true }) }
function row(m, my, locked) {
  const go = started(m), pk = my[m.id], lock = mLocked(m, rounds[view]) || locked, post = m.score === 'Ertelendi', ps = pickState(m, pk);
  const [ab, lc] = lga(m.lg);
  const sm = /^(\d+)\s*-\s*(\d+)$/.exec(m.score || '');
  const hs = sm ? sm[1] : null, as = sm ? sm[2] : null;
  const hc = m.res === '1' ? 'w' : m.res === '2' ? 'l' : '', ac = m.res === '2' ? 'w' : m.res === '1' ? 'l' : '';
  const ll = liveLabel(m.lv);
  const scl = sm && (m.lv || m.res) ? `<span class="lsc${m.lv?.state === 'in' && !m.res ? ' on' : ''}">${hs}-${as}</span>` : '';
  const top = m.res ? '<span class="ms">MS</span>' : post ? '<span class="ms">ERT</span>' : ll ? `<span class="lv">${esc(ll)}</span>` : go ? (Date.now() - kot(m) < 125 * 60000 ? '<span class="lv">CANLI</span>' : '<span class="ms">Bitti</span>') : esc(hm(m.ko));
  // takımlara ya da saate dokununca maçın bütün oranları tek panelde açılır, yeniden dokununca kapanır
  const opts = optsOf(m, pk), extra = opts.filter(o => !gone(m, o)).length - 3, xo = m.bonus || xpOpen.has(view + ':' + m.id + ':o');
  const tgM = !m.bonus && extra > 0 ? ` data-xp="o" data-mid="${esc(m.id)}"` : '', tgT = tgM && `${tgM} role="button" tabindex="0" aria-expanded="${xo}" aria-label="${esc(m.home)}${hs != null ? ' ' + hs : ''} – ${esc(m.away)}${as != null ? ' ' + as : ''}: ${xo ? 'oranları kapat' : 'tüm oranları aç'}"`;
  const tmh = `<div class="mt"${tgM} style="--lc:${lc}">${top}${scl}<small title="${esc(m.lg)}">${esc(ab)}</small></div><div class="tm"${tgT}><div class="tr ${hc}">${kit(m.home)}<span>${esc(m.home)}</span>${tform(m, 'h')}${hs != null ? `<b>${hs}</b>` : ''}</div><div class="tr ${ac}">${kit(m.away)}<span>${esc(m.away)}</span>${tform(m, 'a')}${as != null ? `<b>${as}</b>` : ''}</div></div>`;
  // bonus (hafta içi) maçı: varsayılan küçük kart, tıklanınca açılır
  const bkey = view + ':' + m.id, bopen = m.bonus && bonusOpen.has(bkey);
  if (m.bonus && !bopen) {
    const pl = pk ? `${esc(pkLab(pk))} · ${num(m.o?.[pk])}` : ps === 'none' ? 'Tahmin yok' : lock ? 'Kapandı' : 'Tahmin yap';
    return `<div class="mr isbonus mini${ps ? ' st-' + ps : ''}" data-bt="${esc(m.id)}" role="button" tabindex="0" aria-expanded="false" aria-label="Bonus maçı ${esc(m.home)} – ${esc(m.away)}: açmak için dokun"><div class="bnb"><span class="bni" aria-hidden="true">⚡</span><b>Bonus · Hafta içi</b><span class="bnp${ps ? ' ' + ps : ''}">${pl}</span><span class="bnc" aria-hidden="true">▾</span></div>${tmh}</div>`;
  }
  // lab: düğmedeki kısa ad (verilmezse varsayılan, null ise ad yazılmaz: tablo hücreleri)
  const btn = (o, lab) => {
    const h = hit(m, o), c = []; if (isOU(o) || isHT(o) || isHF(o) || isKG(o) || isXM(o)) c.push('ou'); if (isCS(o)) c.push('cs'); if (pk === o) c.push('sel'); if (h) c.push('win'); if (pk === o && h === false) c.push('lose'); if (pk === o && (ps === 'up' || ps === 'down')) c.push(ps);
    const l = lab === undefined ? (!m.bonus && OPTS.includes(o) ? o : pkLab(o)) : lab;
    return `<button type="button" class="${c.join(' ')}" data-m="${esc(m.id)}" data-o="${o}"${mLocked(m, rounds[view]) ? ' disabled' : ''} aria-pressed="${pk === o}" aria-label="${esc(m.home)} – ${esc(m.away)}: ${isOU(o) || isXM(o) ? '' : o + ' '}${optName(o)}, oran ${num(m.o?.[o])}">${l === null ? '' : `<small>${esc(l)}</small>`}<span>${num(m.o?.[o])}</span></button>`
  };
  const btns = (m.bonus ? opts.filter(o => OPTS.includes(o) || isOU(o)) : OPTS).map(o => btn(o)).join('');
  const sec = (t, l, cls) => { const b = l.filter(o => opts.includes(o)); return b.length ? `<div class="csx"><div class="csh">${t}</div><div class="op ${cls}">${b.map(o => btn(o)).join('')}</div></div>` : '' };
  const htb = (m.bonus ? '' : sec('Alt / üst gol', XOPTS, opts.includes('Ü5.5') ? 'g4' : 'htg')) + sec('Karşılıklı gol', KG, 'kgg') + sec('İlk yarı sonucu', HTO, 'htg') + sec('İlk yarı / maç sonu', HF, 'hfg');
  const csCol = (t, l) => { const b = l.filter(o => opts.includes(o)); return b.length ? `<div class="csc op"><small>${t}</small>${b.map(o => btn(o)).join('')}</div>` : '' };
  const csb = opts.some(isCS) ? `<div class="csx"><div class="csh">Skor tahmini <small>${esc(m.home)} – ${esc(m.away)}</small></div><div class="csg">${csCol(esc(m.home), CSH)}${csCol('Beraberlik', [...CSD, 'Diğer'])}${csCol(esc(m.away), CSA)}</div></div>` : '';
  let foot = '';
  if (go) {
    const who = Object.keys(players).filter(id => pickOf(id, view)[m.id]);
    const c = { '1': 0, 'X': 0, '2': 0 }; for (const id of who) { const v = pickOf(id, view)[m.id]; c[v] = (c[v] || 0) + 1 }
    const pc = o => who.length ? Math.round(c[o] / who.length * 100) : 0;
    const res = ps === 'won' ? `<span class="stc won" aria-label="Tuttu, +${num(pp(m, my))} puan"><span>Tuttu</span><b>+${num(pp(m, my))}</b></span>`
      : ps === 'wait' ? '<span class="stc void"><span>İlk yarı skoru bekleniyor</span></span>'
      : ps === 'lost' ? `<span class="stc lost"><span>Yattı</span></span>`
      : ps === 'up' ? `<span class="stc up"><i></i><span>Tutuyor</span><b>+${num(pp(m, my))}</b></span>`
      : ps === 'down' ? `<span class="stc down"><i></i><span>Tutmuyor</span></span>`
      : ps === 'void' ? '<span class="stc void"><span>Ertelendi</span></span>'
      : ps === 'none' ? '<span class="stc void"><span>Tahmin yok</span></span>' : '';
    foot = `<div class="pop">${who.length ? `<div class="bar">${OPTS.map(o => `<i style="width:${pc(o)}%"></i>`).join('')}</div><span>1 %${pc('1')} · X %${pc('X')} · 2 %${pc('2')}${[...HTO, ...HF, ...KG, ...XOPTS, ...CS, ...XM].filter(o => c[o]).map(o => ` · ${pkLab(o)} %${pc(o)}`).join('')}</span>` : '<span>Kimse tahmin yapmadı</span>'}${res}</div>`;
  }
  const bn = m.bonus ? `<div class="bnb"><span class="bni" aria-hidden="true">⚡</span><b>Bonus · Hafta içi</b><span class="bnx">Tek seçim</span><button type="button" class="bnc" data-bt="${esc(m.id)}" aria-expanded="true" aria-label="Bonus maçını küçült">▴</button></div>` : '';
  const bb = m.bbb ? `<div class="bbb"><span class="bbi" aria-hidden="true">🔥</span><b>Bu boku ben bilirim maçı</b><span class="bbx">×1,5</span></div>` : '';
  const chip = !m.bonus && pk && !OPTS.includes(pk) ? `<div class="xpk"><span>Seçimin: <b>${esc(optName(pk))}</b></span><b class="xpo">${num(m.o?.[pk])}</b></div>` : '';
  const xtras = xo ? (m.bonus ? htb + csb : mkPanel(m, opts, pk, btn)) : '';
  return `<div class="mr${hasJ(m, my) ? ' isjk' : ''}${!pk && !lock ? ' emp' : ''}${m.lv?.state === 'in' && !m.res ? ' on' : ''}${ps ? ' st-' + ps : ''}${m.bbb ? ' isbbb' : ''}${m.bonus ? ' isbonus' : ''}${isBx(m) ? ' isbx' : ''}">${bn}${bb}${tmh}<div class="op">${btns}</div>${m.bonus ? xtras : chip}${foot}${rowTools(m, my, go, locked, extra)}${m.bonus ? '' : xtras}</div>`;
}

/* ---------- tüm oranlar paneli: büyük bahis sitelerinin maç detay ekranı gibi ----------
   sekmeler (Popüler, Tümü, Goller, Yarılar, Kombine, Handikap, Skor), market arama, katlanabilen market kartları,
   yıldızla sabitlenen favori marketler (her sekmede en üstte), alt/üst ve "maç sonucu + ..." marketleri tablo halinde */
const ouP = (p, ls) => ls.flatMap(l => [`${p}Ü${l}`, `${p}A${l}`]);
const MKS = [
  // k: anahtar, t: başlık, c: sekmeler, v: görünüm (ou: alt/üst tablosu, rx: 1-X-2 satırlı tablo, cs: skor), l: seçenekler, b: düğmedeki kısa ad
  { k: 'ou', t: 'Alt / üst gol', c: 'pop gol', v: 'ou', l: ouP('', ['2.5', '3.5', '4.5', '5.5']) },
  { k: 'kg', t: 'Karşılıklı gol', c: 'pop gol', l: KG, b: o => o === 'KGV' ? 'Var' : 'Yok' },
  { k: 'iy', t: 'İlk yarı sonucu', c: 'pop yari', l: HTO, b: o => o.slice(2) },
  { k: 'tg', t: 'Toplam gol', c: 'pop gol', l: ['TG0-1', 'TG2-3', 'TG4-5', 'TG6+'] },
  { k: 'hf', t: 'İlk yarı / maç sonu', c: 'pop yari', l: HF },
  { k: 'mskg', t: 'Maç sonucu + karşılıklı gol', c: 'kmb', v: 'rx', l: rx(r => [`${r}&KGV`, `${r}&KGY`]), h: ['KG Var', 'KG Yok'] },
  { k: 'tc', t: 'Tek / çift', c: 'gol', l: ['TEK', 'ÇİFT'] },
  { k: 'evou', t: 'Ev sahibi gol alt / üst', c: 'gol', v: 'ou', l: ouP('EV', ['0.5', '1.5', '2.5']) },
  { k: 'depou', t: 'Deplasman gol alt / üst', c: 'gol', v: 'ou', l: ouP('DEP', ['0.5', '1.5', '2.5']) },
  { k: 'iyou', t: 'İlk yarı alt / üst', c: 'yari', v: 'ou', l: ouP('İY', ['1.5', '2.5']) },
  { k: 'iykg', t: 'İlk yarı karşılıklı gol', c: 'yari', l: ['İYKGV', 'İYKGY'], b: o => o === 'İYKGV' ? 'Var' : 'Yok' },
  { k: '2y', t: '2. yarı sonucu', c: 'yari', l: ['2Y1', '2YX', '2Y2'], b: o => o.slice(2) },
  { k: '2you', t: '2. yarı alt / üst', c: 'yari', v: 'ou', l: ouP('2Y', ['1.5']) },
  { k: 'cgy', t: 'En çok gol olacak yarı', c: 'yari', l: ['ÇGY1', 'ÇGYX', 'ÇGY2'] },
  { k: 'hyg', t: 'Her iki yarıda da gol', c: 'yari', l: ['HYG-E', 'HYG-H'], b: o => o === 'HYG-E' ? 'Evet' : 'Hayır' },
  { k: 'iyx', t: 'İlk yarı sonucu + ilk yarı alt / üst 1,5', c: 'yari kmb', v: 'rx', l: rx(r => [`İY${r}&Ü1.5`, `İY${r}&A1.5`]), h: ['Üst 1,5', 'Alt 1,5'] },
  { k: 'ms25', t: 'Maç sonucu + alt / üst 2,5', c: 'kmb', v: 'rx', l: rx(r => [`${r}&Ü2.5`, `${r}&A2.5`]), h: ['Üst 2,5', 'Alt 2,5'] },
  { k: 'ms35', t: 'Maç sonucu + alt / üst 3,5', c: 'kmb', v: 'rx', n: 'Beraberlik burada yok: berabere biten maçta 3,5 ile 2,5 aynı skorlarda tutar, 2,5 tablosundan seçebilirsin.', l: rx(r => [`${r}&Ü3.5`, `${r}&A3.5`]), h: ['Üst 3,5', 'Alt 3,5'] },
  { k: 'ms45', t: 'Maç sonucu + alt / üst 4,5', c: 'kmb', v: 'rx', l: rx(r => [`${r}&Ü4.5`, `${r}&A4.5`]), h: ['Üst 4,5', 'Alt 4,5'] },
  { k: 'h01', t: 'Handikaplı maç sonucu (0:1)', c: 'hnd', l: ['H0:1/1', 'H0:1/X', 'H0:1/2'], b: o => o.split('/')[1] },
  { k: 'h10', t: 'Handikaplı maç sonucu (1:0)', c: 'hnd', l: ['H1:0/1', 'H1:0/X', 'H1:0/2'], b: o => o.split('/')[1] },
  { k: 'cs', t: 'Skor tahmini', c: 'skor', v: 'cs', l: CS },
];
const MKT = [['fav', 'Favoriler'], ['pop', 'Popüler'], ['all', 'Tümü'], ['gol', 'Goller'], ['yari', 'Yarılar'], ['kmb', 'Kombine'], ['hnd', 'Handikap'], ['skor', 'Skor']];
const lsJ = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d } catch { return d } }, lsJs = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { } };
const mkFav = new Set(lsJ('bk_mkfav', [])), mkShut = new Set(lsJ('bk_mkshut', [])), mkTab = new Map(), mkQ = new Map();
const trl = s => lk(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/(\d)\.(\d)/g, '$1,$2');
const ISTAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.7 5.5 6 .9-4.35 4.25 1 6L12 17l-5.35 2.85 1-6L3.3 9.6l6-.9z"/></svg>';
const ICHV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6"/></svg>';
function mkPanel(m, opts, pk, btn) {
  const key = view + ':' + m.id, has = o => opts.includes(o);
  const list = MKS.map(d => ({ ...d, o: d.l.filter(has) })).filter(d => d.o.length)
    .sort((a, b) => (mkFav.has(b.k) ? 1 : 0) - (mkFav.has(a.k) ? 1 : 0));
  if (!list.length) return '';
  const inCat = (d, c) => c === 'all' || (c === 'fav' ? mkFav.has(d.k) : d.c.split(' ').includes(c) || (c === 'pop' && mkFav.has(d.k)));
  const tabs = MKT.filter(([c]) => list.some(d => inCat(d, c)));
  const pkM = list.find(d => d.o.includes(pk));
  let tab = mkTab.get(key);
  if (!tabs.some(([c]) => c === tab)) tab = pkM ? (inCat(pkM, 'pop') ? 'pop' : pkM.c.split(' ')[0]) : tabs.some(([c]) => c === 'fav') ? 'fav' : tabs[0][0];
  mkTab.set(key, tab);
  const q = mkQ.get(key) || '';
  const tbl = (cols, rows) => `<div class="mkt" style="--n:${cols.length}"><span></span>${cols.map(c => `<small>${esc(c)}</small>`).join('')}${rows.map(([lab, os]) => `<b>${esc(lab)}</b>${os.map(o => o && has(o) ? btn(o, null) : '<i></i>').join('')}`).join('')}</div>`;
  const body = d => {
    if (d.v === 'ou') { const ls = [...new Set(d.o.map(o => o.replace(/^(.*?)[ÜA](\d+\.\d)$/, '$2')))]; const p = d.o[0].replace(/[ÜA]\d+\.\d$/, ''); return tbl(['Üst', 'Alt'], ls.map(l => [lnum(l), [`${p}Ü${l}`, `${p}A${l}`]])) }
    if (d.v === 'rx') return tbl(d.h, OPTS.map((r, i) => [r === '1' ? m.home : r === '2' ? m.away : 'Beraberlik', [d.l[i * 2], d.l[i * 2 + 1]]]).filter(([, os]) => os.some(has))) + (d.n ? `<p class="mkno">${d.n}</p>` : '');
    if (d.v === 'cs') { const col = (t, l) => { const b = l.filter(has); return b.length ? `<div class="mkc"><small>${esc(t)}</small>${b.map(o => btn(o, o === 'Diğer' ? 'Diğer' : o)).join('')}</div>` : '' }; return `<div class="mkcs">${col(m.home, CSH)}${col('Beraberlik', [...CSD, 'Diğer'])}${col(m.away, CSA)}</div>` }
    const n = d.o.length, cols = n === 2 ? 2 : n === 4 ? 4 : 3;
    return `<div class="mkg${n === 2 ? ' ln' : ''}" style="--n:${cols}">${d.o.map(o => btn(o, d.b ? d.b(o) : pkLab(o))).join('')}</div>`;
  };
  const card = d => {
    const shut = mkShut.has(d.k), fav = mkFav.has(d.k), mine = d.o.includes(pk);
    const s = trl([d.t, ...d.o.map(o => pkLab(o) + ' ' + optName(o))].join(' '));
    const show = q ? s.includes(trl(q)) : inCat(d, tab);
    return `<section class="mk${shut ? ' shut' : ''}${mine ? ' mine' : ''}${mine && hit(m, pk) ? ' st-w' : ''}" data-c="all ${d.c}${fav ? ' fav pop' : ''}" data-s="${esc(s)}"${show ? '' : ' hidden'}><div class="mkh"><button type="button" class="mkx" data-mkc="${d.k}" aria-expanded="${!shut}"><span>${esc(d.t)}</span>${mine ? `<em>Seçimin · ${num(m.o?.[pk])}</em>` : ''}${ICHV}</button><button type="button" class="mkf${fav ? ' on' : ''}" data-mkf="${d.k}" aria-pressed="${fav}" aria-label="${esc(d.t)}: ${fav ? 'favorilerden çıkar' : 'favorilere ekle, her maçta en üstte dursun'}" title="${fav ? 'Favorilerden çıkar' : 'Favorilere ekle'}">${ISTAR}</button></div>${shut ? '' : `<div class="mkb">${body(d)}</div>`}</section>`;
  };
  const nav = tabs.length > 1 ? `<div class="mkn" role="tablist" aria-label="Market grupları">${tabs.map(([c, t]) => { const n = list.filter(d => inCat(d, c)).length, dot = pkM && inCat(pkM, c); return `<button type="button" role="tab" data-mkt="${c}" data-mid="${esc(m.id)}" aria-selected="${!q && c === tab}"${c === 'fav' ? ' class="fv"' : ''}>${c === 'fav' ? ISTAR : ''}${t}<small>${n}</small>${dot ? '<i aria-label="seçimin burada"></i>' : ''}</button>` }).join('')}</div>` : '';
  const srch = list.length > 4 ? `<label class="mks"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg><input type="search" data-mks="${esc(m.id)}" value="${esc(q)}" placeholder="Ara: üst 2,5, kg var, 2-1…" aria-label="Market ara" autocomplete="off" enterkeyhint="search"></label>` : '';
  const note = opts.some(isXM) && rounds[view]?.xcalc ? '<p class="xcn">Toplam gol, yarı, handikap ve kombine seçeneklerinin oranları bu maçın maç sonucu, alt/üst ve ilk yarı oranlarından hesaplandı. En yüksek oran: 50.</p>' : '';
  const none = `<p class="mk0"${q && !list.some(d => trl(d.t + ' ' + d.o.map(o => pkLab(o) + ' ' + optName(o)).join(' ')).includes(trl(q))) ? '' : ' hidden'}>Bu aramaya uyan market yok.</p>`;
  return `<div class="xo mkp" data-mkp="${esc(m.id)}">${nav}${srch}${list.map(card).join('')}${none}${note}<button type="button" class="tb mkcl" data-xp="o" data-mid="${esc(m.id)}">Oranları kapat</button></div>`;
}
// sekme ve arama sayfayı yeniden çizmeden uygulanır (kaydırma yeri ve klavye odağı kaybolmasın)
function mkApply(p) {
  const key = view + ':' + p.dataset.mkp, tab = mkTab.get(key), q = trl(mkQ.get(key) || '');
  let n = 0; for (const s of p.querySelectorAll('.mk')) { const ok = q ? s.dataset.s.includes(q) : s.dataset.c.split(' ').includes(tab); s.hidden = !ok; if (ok) n++ }
  for (const b of p.querySelectorAll('[data-mkt]')) b.setAttribute('aria-selected', String(!q && b.dataset.mkt === tab));
  const z = p.querySelector('.mk0'); if (z) z.hidden = !q || n > 0;
}
$('#list').addEventListener('click', e => {
  const t = e.target.closest('[data-mkt]');
  if (t) { const p = t.closest('[data-mkp]'), key = view + ':' + p.dataset.mkp; mkTab.set(key, t.dataset.mkt); mkQ.delete(key); const i = p.querySelector('[data-mks]'); if (i) i.value = ''; mkApply(p); t.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const top = p.querySelector('.mkn'); if (top && top.getBoundingClientRect().top < 140) p.scrollIntoView({ block: 'start' }); return }
  const f = e.target.closest('[data-mkf]');
  if (f) { const k = f.dataset.mkf, mid = f.closest('[data-mkp]').dataset.mkp; if (mkFav.has(k)) { mkFav.delete(k); toast('Market favorilerden çıkarıldı.') } else { mkFav.add(k); toast('Market favorilere eklendi: her maçta Popüler sekmesinin en üstünde duracak.') } lsJs('bk_mkfav', [...mkFav]); renderKupon(); $(`#list [data-mkp="${mid}"] [data-mkf="${k}"]`)?.focus({ preventScroll: true }); return }
  const c = e.target.closest('[data-mkc]');
  if (c) { const k = c.dataset.mkc, mid = c.closest('[data-mkp]').dataset.mkp; mkShut.has(k) ? mkShut.delete(k) : mkShut.add(k); lsJs('bk_mkshut', [...mkShut]); renderKupon(); $(`#list [data-mkp="${mid}"] [data-mkc="${k}"]`)?.focus({ preventScroll: true }) }
});
$('#list').addEventListener('input', e => {
  const i = e.target.closest('[data-mks]'); if (!i) return;
  const p = i.closest('[data-mkp]'); mkQ.set(view + ':' + p.dataset.mkp, i.value.trim()); mkApply(p);
});

/* ---------- maç altı araçlar: strateji, tüm oranlar, joker ---------- */
const xpOpen = new Set();
const jkOn = rid => { const j = myJ[rid]; return j && mine[rid]?.[j] ? (rounds[rid]?.matches || []).find(m => m.id === j) || null : null };
function jkInfo(r) {
  const j = jkOn(view); if (j) return `<span class="jki on">2x Joker: ${esc(j.home)} – ${esc(j.away)}</span>`;
  return !wkLocked(r) ? '<span class="jki">2x Joker hakkın duruyor</span>' : '';
}
function formLine(m) {
  const f = form[view]?.[m.id] || {}, g = x => [...(x || '')].filter(c => c === 'G').length, S = { s: 'sakat', c: 'cezalı', q: 'şüpheli' };
  const L = x => (x || []).map(p => typeof p === 'string' ? p : `${p.n} (${S[p.s] || 'eksik'})`).join(', ');
  const hi = m.sak?.h || f.hi, ai = m.sak?.a || f.ai;
  const a = f.h && f.a ? `Ligde son ${f.h.length} maçta ${m.home} ${g(f.h)}, ${m.away} ${g(f.a)} galibiyet aldı` : '';
  const b = hi || ai ? ([hi?.length && `${m.home}: ${L(hi)}`, ai?.length && `${m.away}: ${L(ai)}`].filter(Boolean).join('; ') || '') : null;
  const inj = b === null ? 'eksik oyuncu bilgisi henüz yok' : b ? 'öne çıkan eksikler ' + b : 'iki takımda da öne çıkan eksik yok';
  return a ? `${a}; ${inj}.` : inj[0].toLocaleUpperCase('tr') + inj.slice(1) + '.';
}
function rowTools(m, my, go, locked, extra) {
  const k = view + ':' + m.id, so = xpOpen.has(k + ':s'), oo = xpOpen.has(k + ':o'), jm = jkOn(view), isJ = hasJ(m, my);
  let str = '', jb = '';
  if (!go) {
    // grubun tahminleri maç başlayana kadar hiçbir şekilde (eğilim ya da risk fırsatı) gösterilmez
    if (so) str = `<dl class="str"><div><dt>Form ve eksikler</dt><dd>${esc(formLine(m))}</dd></div></dl>`;
    if (!locked && my[m.id] && !m.bonus && !mLocked(m, rounds[view])) jb = isJ ? `<button type="button" class="tb jk on" data-jk="${esc(m.id)}" aria-pressed="true">2x Joker burada</button>` : `<button type="button" class="tb jk" data-jk="${esc(m.id)}" aria-pressed="false">${jm ? "Joker'i taşı" : '2x Joker'}</button>`;
  }
  const jl = isJ ? `<div class="jkl"><b>2x Joker</b><span>${hit(m, my[m.id]) === false ? 'Tutmadı, bu maçtan puan yok' : hit(m, my[m.id]) ? `Tuttu, puanın ikiye katlandı: ${num(pp(m, my))}` : `Tutarsa ${num(pp(m, my))} puan, tutmazsa 0`}</span></div>` : '';
  const bar = `<div class="tbs">${!go ? `<button type="button" class="tb" data-xp="s" data-mid="${esc(m.id)}" aria-expanded="${so}">Strateji</button>` : ''}${!m.bonus && extra > 0 ? `<button type="button" class="tb" data-xp="o" data-mid="${esc(m.id)}" aria-expanded="${oo}">${oo ? 'Oranları kapat' : `+${extra} oran`}</button>` : ''}${jb}</div>`;
  return jl + bar + str;
}
function toggleXp(x) {
  const { mid, xp } = x.dataset, k = `${view}:${mid}:${xp}`, open = !xpOpen.has(k), tm = x.matches('.mt,.tm,.mkcl');
  if (open) xpOpen.add(k); else { xpOpen.delete(k); if (xp === 'o') mkQ.delete(view + ':' + mid) }
  renderKupon();
  const el = $(`#list ${tm ? '.tm' : '.tb'}[data-xp="${xp}"][data-mid="${mid}"]`); if (!el) return;
  el.focus({ preventScroll: true });
  // uzun panel kapanınca ekran başka maça kaymasın, kapatılan maç görünür kalsın
  const r = el.closest('.mr'), y = r.getBoundingClientRect().top;
  if (!open && (y < ($('#list .dstr') || $('.top')).getBoundingClientRect().bottom || y > innerHeight - 80)) r.scrollIntoView({ block: 'start' });
}
$('#list').addEventListener('keydown', e => { const t = e.target.closest('.tm[data-xp]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleXp(t) } });
$('#list').addEventListener('click', e => {
  const x = e.target.closest('[data-xp]'); if (x) { toggleXp(x); return }
  const j = e.target.closest('[data-jk]'); if (!j || !isReg() || !ready) return;
  const id = j.dataset.jk, m = (rounds[view]?.matches || []).find(q => q.id === id), cur = jkOn(view);
  if (!m || m.bonus || mLocked(m, rounds[view]) || !mine[view]?.[id]) return;
  if (cur && cur.id !== id && mLocked(cur, rounds[view])) { toast('Kupon kilitlendi, joker artık değiştirilemez.'); return }
  myJ = { ...myJ }; if (cur?.id === id) { delete myJ[view]; toast('Joker geri alındı.') } else { myJ[view] = id; buzz(30); toast(`2x Joker: ${m.home} – ${m.away}. Tutarsa ${num(pp(m, pickOf(uid, view)))} puan.`) }
  queue([view + ':u']);
});

function syncDays() {
  const bs = $$('#list .dstr button'), L = $('#list'); if (!L.offsetParent) return; // başka sekmedeyken ölçü alınamaz, kupona dönünce yapılır
  document.documentElement.style.setProperty('--mkn-top', (($('.top')?.offsetHeight || 58) + ($('#list .dstr')?.offsetHeight || 0)) + 'px');
  if (!bs.length) return;
  const lim = Math.max(($('.dstr')?.getBoundingClientRect().bottom || 120) + 24, innerHeight * .4); let cur = 0;
  $$('#list .day').forEach((d, i) => { if (d.getBoundingClientRect().top <= lim) cur = i });
  bs.forEach((b, i) => i === cur ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  const b = bs[cur], n = b.parentElement; if (n.scrollWidth > n.clientWidth) n.scrollLeft = b.offsetLeft - (n.clientWidth - b.offsetWidth) / 2;
}
let dayLock = 0;
addEventListener('scroll', () => { if (Date.now() > dayLock && tab === 'kupon') syncDays() }, { passive: true });
document.addEventListener('click', e => {
  const b = e.target.closest?.('.dstr button'); if (!b) return;
  const d = $('#gun' + b.dataset.day); if (!d) return;
  $$('.dstr button').forEach(x => x === b ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current')); dayLock = Date.now() + 900;
  d.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
});
function applySlip() { $('#slip').hidden = !(tab === 'kupon' && !showW() && isReg() && rounds[view]) }

function formOf(id) {
  const out = [];
  for (const rid of Object.keys(rounds).sort().reverse()) {
    const p = pickOf(id, rid);
    for (const m of (rounds[rid].matches || []).filter(m => p[m.id] && hit(m, p[m.id]) !== null).sort((a, b) => kot(b) - kot(a))) { out.push(hit(m, p[m.id]) ? 'w' : 'l'); if (out.length === 5) return out.reverse() }
  }
  return out.reverse();
}
const formHtml = f => f.length ? `<span class="fm" aria-label="Son ${f.length} tahmin: ${f.filter(x => x === 'w').length} doğru">${f.map(x => `<i class="${x}"></i>`).join('')}</span>` : '';
function prevRanks() {
  const done = Object.keys(rounds).sort().filter(hasRes); if (done.length < 2) return null;
  const last = done[done.length - 1], o = {};
  Object.keys(players).map(id => { const s = stats(id), x = s.per.find(q => q.rid === last); return { id, pts: Math.round((s.pts - (x ? x.pts + x.bonus : 0)) * 100) / 100, ok: s.ok - score(rounds[last], pickOf(id, last)).ok } }).sort((a, b) => b.pts - a.pts || b.ok - a.ok).forEach((x, i, l) => { const p = l[i - 1]; x.rk = p && p.pts === x.pts && p.ok === x.ok ? p.rk : i + 1; o[x.id] = x.rk });
  return o;
}
function renderLB() {
  $$('.seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === lbMode));
  $('#lbt').hidden = lbMode !== 'w'; weekOpts($('#lsel'));
  let rows, pre = false, cnt = 0; // pre: haftada daha sonuç yok; puan yerine kuponların doluluğu gösterilir
  const earned = id => badgesOf(stats(id));
  if (lbMode === 'w') {
    cnt = (rounds[view]?.matches || []).filter(m => !m.bonus).length;
    rows = weekRows(view).map(x => ({ ...x, ch: cahil(view, x.id), sub: x.done || x.lv ? (x.rdone || x.bok ? `${x.rok}/${x.rdone} doğru${x.bok ? ' ⚡' : ''}` : '') : `${pcOf(x.id, view)}/${cnt} tahmin` }));
    pre = cnt > 0 && !rows.some(x => x.done || x.lv) && !inPlay(rounds[view]).length;
    if (pre) { rows.forEach(x => { x.pc = Math.min(cnt, pcOf(x.id, view)) }); rows.sort((a, b) => b.pc - a.pc || nick(a.id).localeCompare(nick(b.id), 'tr')) }
    if (inPlay(rounds[view]).length) { const b = rankIt(rows.map(x => ({ id: x.id, pts: x.base, ok: x.ok })).sort((p, q) => q.pts - p.pts || q.ok - p.ok)); rows.forEach(x => { x.mv = b.find(y => y.id === x.id).rk - x.rk }) }
    const r = rounds[view], pr = r?.prizes || [], fin = weekDone(r);
    rows.forEach(x => { const v = x.rk <= 3 && x.pts > 0 ? prizeNum(pr[x.rk - 1]) : 0; if (v) { x.pz = v; x.pzr = x.rk; x.pzf = fin } });
    $('#prz').hidden = false;
    const lastM = (r?.matches || []).slice().sort((a, b) => kot(b) - kot(a))[0];
    $('#prz').innerHTML = [0, 1, 2].map(i => { const v = prizeNum(pr[i]); return `<div class="pz"><span class="md g${i + 1}">${i + 1}</span>${v ? coinPts(v) : `<span>${esc(pr[i] || 'Ödül yakında')}</span>`}</div>` }).join('') +
      (lastM ? `<p class="pzn">${weekDone(r) ? 'Hafta tamamlandı. Ödül puanları ilk 3\'ün toplam puanına eklendi.' : `Ödül puanları, haftanın son maçı ${esc(lastM.home)} – ${esc(lastM.away)} (${esc(dayOf(lastM.ko))} ${esc(hm(lastM.ko))}) bitince ilk 3'ün toplam puanına eklenir.`}</p>` : '');
  } else {
    const pr0 = prevRanks();
    const lw = lastDone();
    rows = rankIt(Object.keys(players).map(id => { const s = stats(id), lv = Math.round(Object.keys(rounds).reduce((t, rid) => t + (inPlay(rounds[rid]).length ? liveAdd(rounds[rid], pickOf(id, rid), score(rounds[rid], pickOf(id, rid)).burned) : 0), 0) * 100) / 100; return { id, pts: Math.round((s.pts + lv) * 100) / 100, lv, ch: lw && cahil(lw, id), ok: s.ok, sub: `${s.ok} doğru · ${s.wins} birincilik` } }).sort((a, b) => b.pts - a.pts || b.ok - a.ok));
    if (pr0) rows.forEach(x => { x.mv = pr0[x.id] ? pr0[x.id] - x.rk : 0 });
    $('#prz').hidden = true;
  }
  const liveM = Object.values(rounds).flatMap(inPlay);
  $('#lvs').className = 'lvs' + (liveM.length ? ' on' : '');
  $('#lvs').textContent = liveM.length ? `Canlı: ${liveM.map(m => `${m.home} ${m.score} ${m.away}`).join(', ')}. Puanlar maç bitince kesinleşir.` : pre && authState === 'in' && rows.length ? (n => `Kuponu tam: ${n(x => x.pc >= cnt)} · Eksik: ${n(x => x.pc > 0 && x.pc < cnt)} · Hiç yapmayan: ${n(x => !x.pc)}`)(f => rows.filter(f).length) : lbMode === 'w' ? 'Seçili haftanın puanları. Maç oynanırken sıralama canlı değişir.' : 'Bütün haftaların ve ödüllerin toplamı.';
  $('#brl').innerHTML = lbMode === 'w' && rounds[view] ? barHtml(rounds[view], null) : '';
  const chs = lbMode === 'w' ? rows.filter(x => x.ch) : [];
  $('#chb').hidden = !chs.length;
  $('#chb').innerHTML = chs.length ? `<h3>Haftanın futbol cahilleri</h3><p>Barajı (en az ${barOf(rounds[view])} doğru${pbOf(rounds[view]) ? ` ve ${pbOf(rounds[view])} puan` : ''}) geçemediler, bu haftanın maçlarından puan yok.</p><div class="chg">${chs.map(x => `<button type="button" data-u="${esc(x.id)}">${avatar(x.id, 30)}<b>${esc(nick(x.id))}</b><span>${score(rounds[view], pickOf(x.id, view)).rok} doğru</span></button>`).join('')}</div>` : '';
  const top3 = rows.filter(x => x.pts > 0 && x.rk <= 3), top = top3.slice(0, 3), more = top3.slice(3);
  $('#pod').hidden = !top.length;
  $('#pod').innerHTML = [1, 0, 2].map(i => { const x = top[i]; if (!x) return '<div></div>'; return `<div class="pc p${x.rk}">${avatar(x.id, x.rk > 1 ? 48 : 60)}<span class="nm">${esc(nick(x.id))}</span>${coinPts(x.pts, 'pp')}<div class="blk">${x.rk}</div></div>` }).join('') + (more.length ? `<p class="podm">${more[0].rk}. sırayı paylaşan: ${esc(andJoin(more.map(x => nick(x.id))))}</p>` : '');
  $('#lb').innerHTML = authState !== 'in' ? '<p class="mut" style="padding:16px;margin:0">Sıralamayı görmek için giriş yap.</p>' : rows.length ? rows.map((x, i) => `<button type="button" class="row${x.id === uid ? ' me-row' : ''}" data-u="${esc(x.id)}"><span class="rk">${pre ? '–' : x.rk}${x.mv ? `<i class="mv ${x.mv > 0 ? 'up' : 'dn'}">${x.mv > 0 ? '▲' : '▼'}${Math.abs(x.mv)}</i>` : ''}</span>${avatar(x.id, 36)}<span class="nk">${esc(nick(x.id))}${formHtml(formOf(x.id))}<small>${x.ch ? chTag + ' ' : ''}${x.id === uid && authState === 'in' && !pre ? `<span class="gap">${i ? (rows[i - 1].pts - x.pts > .004 ? `Üstündeki ${esc(nick(rows[i - 1].id))} ${num(rows[i - 1].pts - x.pts)} puan önde` : `${esc(nick(rows[i - 1].id))} ile ${rows[i - 1].rk === x.rk ? 'aynı sıradasın' : 'puanın eşit, o daha çok bildi'}`) : 'Zirvedesin'}</span>` : esc(pl(x.id).team || '')}${(e => e.length ? ` <span class="mb">${e.slice(0, 4).map(x => bdg(x.b, 18, x.lv)).join('')}</span>` : '')(earned(x.id))}</small></span><span class="ok">${pre ? '' : esc(x.sub)}</span><span class="ptc">${pre ? `<span class="kpd ${x.pc >= cnt ? 'tam' : x.pc ? 'eks' : 'bos'}"><b>${x.pc}/${cnt}</b>${x.pc >= cnt ? 'Tamam' : x.pc ? `${cnt - x.pc} maç eksik` : 'Kupon yok'}</span>` : coinPts(x.pts, 'pt')}${x.lv ? `<span class="lvp">+${num(x.lv)} canlı</span>` : ''}${x.pz ? `<span class="pzb g${x.pzr}${x.pzf ? '' : ' on'}" title="${x.pzf ? `${x.pzr}. olduğu için toplam puanına eklendi` : `Hafta bitince ${x.pzr}. olursa toplam puanına eklenir`}">+${fmtP(x.pz)} ödül</span>` : ''}</span></button>`).join('') : '<p class="mut" style="padding:16px;margin:0">Henüz katılan yok. İlk sen ol.</p>';
}

function renderHof() {
  const done = Object.keys(rounds).sort().reverse().filter(id => weekDone(rounds[id]));
  const ids = Object.keys(players);
  if (!done.length || !ids.length) { $('#hof').innerHTML = `<section class="hof empty-hof"><h3>Şeref kürsüsü</h3><p>İlk hafta bitince haftanın ilk üçü buraya yazılır ve hep burada kalır.</p></section>`; return }
  const wins = {}; let bw = null;
  const podium = done.map(id => { const rows = weekRows(id).filter(x => x.pts > 0 && x.rk <= 3); for (const x of rows) if (x.rk === 1) wins[x.id] = (wins[x.id] || 0) + 1; for (const x of rows) if (!bw || x.pts > bw.pts) bw = { ...x, rid: id }; return { id, rows } });
  const king = Object.entries(wins).sort((a, b) => b[1] - a[1])[0];
  let sp = null; for (const id of ids) { const b = stats(id).best; if (b && (!sp || b.o > sp.o)) sp = { ...b, id } }
  const rec = (t, who, big, sub) => `<div class="rec"><small>${t}</small>${who ? `<span class="rw">${avatar(who, 22)}<b>${esc(nick(who))}</b></span><strong>${big}</strong><span class="rs">${sub}</span>` : '<strong>—</strong>'}</div>`;
  $('#hof').innerHTML = `<section class="hof"><h3>Şeref kürsüsü</h3>
<div class="recs">${rec('Birincilik kralı', king?.[0], king ? king[1] + ' kez' : '', `${done.length} haftada`)}${rec('Haftalık rekor', bw?.id, bw ? num(bw.pts) : '', bw ? esc(rounds[bw.rid].title || '') : '')}${rec('En büyük sürpriz', sp?.id, sp ? num(sp.o) : '', sp ? esc(sp.m.home + ' – ' + sp.m.away) : '')}</div>
<div class="hofl">${podium.map(p => `<div class="hw"><span class="hwt">${esc(rounds[p.id].title || p.id)}<small>${esc(rounds[p.id].label || '')}</small></span><span class="hwp">${p.rows.map(x => `<button type="button" class="hm m${x.rk}" data-u="${esc(x.id)}"><i>${x.rk}</i>${esc(nick(x.id))}<small>${num(x.pts)}</small></button>`).join('') || '<span class="mut">Puan alan olmadı</span>'}</span></div>`).join('')}</div></section>`;
}
function renderWeeks() {
  renderHof();
  const ids = Object.keys(rounds).sort().reverse();
  $('#wks').innerHTML = ids.length ? ids.map(id => {
    const r = rounds[id], all = r.matches || [], ms = all.filter(m => !m.bonus), bms = all.filter(m => m.bonus), dn = ms.filter(m => m.res || m.score === 'Ertelendi').length, w = winnersOf(id), me = isReg() ? score(r, pickOf(uid, id)).pts : null;
    const stt = weekDone(r) ? 'Tamamlandı' : id === curId() ? 'Bu hafta' : `${dn}/${ms.length} sonuçlandı`;
    return `<div class="wc"><div class="tg"><span>${esc(r.label || '')}</span><span>${esc(stt)}</span></div><h3>${esc(r.title || id)}</h3><div class="bar"><i style="width:${ms.length ? dn / ms.length * 100 : 0}%"></i></div><div class="kv"><span class="mut">Maçlar</span><b>${ms.length} maç${bms.length ? ` + ${bms.length} hafta içi bonus` : ''}</b></div>${bms.map(m => `<div class="kv"><span class="mut">⚡ Hafta içi bonus maçı</span><b>${esc(m.home)} ${m.res ? esc(m.score || '') : '–'} ${esc(m.away)}</b></div>`).join('')}<div class="kv"><span class="mut">Birinci</span><b>${w.length ? esc(andJoin(w.map(nick))) : '—'}</b></div>${me != null ? `<div class="kv"><span class="mut">Senin puanın</span><b>${num(me)}</b></div>` : ''}${cahils(id).length ? `<div class="kv ck"><span class="mut">Futbol cahilleri</span><b>${cahils(id).map(x => esc(nick(x))).join(', ')}</b></div>` : ''}<div class="wcb">${VIDEOS[id] ? `<button type="button" class="btn" data-vid="${esc(id)}">▶ Videoyu izle</button>` : ''}${weekDone(r) ? `<button type="button" class="btn" data-story="${esc(id)}">▶ Hikâyeyi izle</button>` : ''}<button type="button" class="ghost" data-w="${esc(id)}">Kuponu aç</button></div></div>`
  }).join('') : '<div class="empty">Henüz hafta yok.</div>';
}

// profil rozet vitrini: seviye, sonraki hedefe ilerleme çubuğu, oyuncuların yüzde kaçında olduğu (nadirlik)
function badgeHtml(s) {
  const all = Object.keys(players).map(stats).filter(x => x.weeks > 0), N = Math.max(1, all.length);
  const rare = (b, lv) => { const q = Math.round(all.filter(x => bLv(b, x) >= lv).length / N * 100); return q === 0 ? 'Henüz kimsede yok' : `Sahip olan oyuncu: %${q}${q <= 5 ? ' · Efsanevi' : q <= 15 ? ' · Çok nadir' : q <= 35 ? ' · Nadir' : ''}` };
  let have = 0, lvs = 0, lvMax = 0;
  const cards = BADGES.map(b => {
    const lv = bLv(b, s), multi = b.T.length > 1, top = lv >= b.T.length, t = tierOf(b, lv); lvMax += b.T.length; lvs += lv; if (lv) have++;
    if (b.gizli && !lv) return `<div class="bg hid"><span class="bdg" style="--bc:#93ab9d;width:44px;height:44px"><b class="bq">?</b></span><div><b>Gizli rozet</b><small>Nasıl kazanılacağı sürpriz. Oynadıkça açılır.</small></div></div>`;
    const nx = top ? null : b.T[lv], val = b.v(s), prev = lv ? b.T[lv - 1] : 0, f = b.f || (x => Math.floor(x));
    const pct = top ? 100 : Math.max(0, Math.min(100, (val - (multi ? prev : 0)) / (nx - (multi ? prev : 0)) * 100));
    const stars = multi ? `<span class="bst" aria-label="${lv}/${b.T.length} seviye">${b.T.map((_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span>` : '';
    const prog = top ? `<small class="bgp">${multi ? 'En üst seviye 💎' : 'Kazanıldı'}</small>` : `<small class="bgp">${esc(b.g ? b.g(s) : `${f(Math.min(val, nx))}/${f(nx)} ${b.u || ''}`)}${lv ? ` · sıradaki: ${TIER[lv + 1].n}` : ''}</small><span class="bpr"><i style="width:${pct}%"></i></span>`;
    return `<div class="bg${lv ? ' on' : ''}${t ? ' t' + lv : ''}">${bdg(b, 44, lv || 1)}<div><b>${esc(b.n)}${t ? ` <em class="btg" style="--tc:${t.c}">${t.n}</em>` : ''}${b.gizli ? ' <em class="btg gz">Gizli</em>' : ''}</b>${stars}<small>${esc(top ? b.d(b.T[b.T.length - 1]) : b.d(nx))}</small>${prog}<small class="brr">${esc(rare(b, Math.max(1, lv)))}</small></div></div>`;
  }).join('');
  return `<div class="bgsum"><span><b>${have}</b>/${BADGES.length} rozet</span><span><b>${lvs}</b>/${lvMax} seviye</span><span class="bpr"><i style="width:${lvs / lvMax * 100}%"></i></span></div><div class="bgs">${cards}</div>`;
}
function renderProfile() {
  const id = prof && players[prof] ? prof : (isReg() ? uid : null);
  if (!id) { $('#pfh').innerHTML = `<div class="empty">Profilin oyuna katılınca burada oluşur.<br><br><button type="button" class="btn" data-join>${authState === 'in' ? 'Profilini oluştur' : 'Üye ol / Giriş yap'}</button></div>`; $('#pfb').innerHTML = ''; $('#edf').hidden = true; return }
  const s = stats(id), p = pl(id), self = id === uid;
  const since = p.joined?.toDate ? p.joined.toDate() : (typeof p.joined === 'number' ? new Date(p.joined) : null);
  $('#pfh').innerHTML = `<div class="pf">${self ? `<button type="button" class="pfav" data-pic aria-label="Profil resmini değiştir">${avatar(id, 72)}<span>Değiştir</span></button>` : avatar(id, 72)}<div><h2>${esc(nick(id))}</h2><span class="mut">${esc(p.team || 'Takım seçilmedi')}${since ? ' · ' + esc(since.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ })) + ' tarihinden beri' : ''}</span>${lastDone() && cahil(lastDone(), id) ? `<div class="chw">${chTag} <small>${esc(rounds[lastDone()].title || '')} barajını geçemedi</small></div>` : ''}</div><span class="sp"></span>${self ? '<button type="button" class="ghost" id="eopen">Profilini düzenle</button><button type="button" class="ghost" data-out>Çıkış yap</button>' : `<button type="button" class="ghost" data-me>Kendi profilim</button>${owner ? `<button type="button" class="ghost danger" data-hide="${esc(id)}">Siteden çıkar</button>` : ''}`}</div>`;
  const max = Math.max(1, ...s.per.map(x => x.pts));
  $('#pfb').innerHTML = `<div class="tiles">
<div class="tile"><small>Toplam puan</small>${coinPts(s.pts, 'big')}</div>
<div class="tile"><small>Ödül puanı</small><b>+${fmtP(s.bonus)}</b><span>toplama dahil</span></div>
<div class="tile"><small>İsabet</small><b>%${s.done ? Math.round(s.ok / s.done * 100) : 0}</b><span>${s.ok}/${s.done} maç</span></div>
<div class="tile"><small>En büyük sürpriz</small><b>${s.best ? num(s.best.o) : '—'}</b><span>${s.best ? esc(s.best.m.home + ' – ' + s.best.m.away) : 'Henüz yok'}</span></div>
<div class="tile"><small>Haftalık birincilik</small><b>${s.wins}</b></div>
<div class="tile"><small>Oynadığı hafta</small><b>${s.weeks}</b></div>
</div>
<h3 class="h3">Hafta hafta tahminler</h3>
${weekHistory(id, self)}
<h3 class="h3">Rozetler</h3>
${badgeHtml(s)}
<h3 class="h3">Hafta hafta puan</h3>
<div class="wb">${s.per.length ? s.per.map(x => `<div class="wbr"><span>${esc(rounds[x.rid]?.title || x.rid)}</span><div class="bar"><i style="width:${x.pts / max * 100}%"></i></div><b>${num(x.pts)}${x.bonus ? ` <small class="bn">+${fmtP(x.bonus)}</small>` : ''}</b></div>`).join('') : '<p class="mut">Henüz hafta yok.</p>'}</div>
`;
}

/* ---------- profil: hafta hafta tahmin geçmişi + karşılaştırma ---------- */
const hasRes = rid => (rounds[rid]?.matches || []).some(m => m.res);
function defWeek() { const ids = Object.keys(rounds).sort().reverse(); return ids.find(hasRes) || curId() }
function weekRank(rid, id) { const x = weekRows(rid).find(x => x.id === id); return x?.done ? x.rk : null }
function pickCell(m, p, show, mine) {
  const v = p[m.id], j = hasJ(m, p), jt = j ? '<i class="j2">2x</i>' : '', lg = v && !OPTS.includes(v) ? ' lg' : '';
  if (!show) return `<span class="pc2 lock" title="Kupon kilitlenince görünür">🔒</span>`;
  if (!v) return `<span class="pc2 none">–</span>`;
  if (m.score === 'Ertelendi') return `<span class="pc2 none${lg}">${esc(sLab(v))}</span>`;
  const h = hit(m, v);
  if (h === null) return `<span class="pc2 wait${mine ? ' me' : ''}${lg}">${esc(sLab(v))}${jt}</span>`;
  return h ? `<span class="pc2 ok${lg}">${esc(sLab(v))}<small>+${num(pp(m, p))}</small>${jt}</span>` : `<span class="pc2 no${lg}">${esc(sLab(v))}<small>0</small>${jt}</span>`;
}
function weekHistory(id, self) {
  const ids = Object.keys(rounds).sort().reverse(); if (!ids.length) return '<p class="mut">Henüz hafta yok.</p>';
  const rid = pw && rounds[pw] ? pw : defWeek(), r = rounds[rid];
  const all = (r.matches || []).slice().sort((a, b) => kot(a) - kot(b)), pk = pickOf(id, rid);
  // hafta içi bonus maçı haftanın maçlarından ayrı gösterilir (baraja ve doğru sayısına girmez)
  const ms = all.filter(m => !m.bonus), bms = all.filter(m => m.bonus);
  const h2h = !self && isReg(), my = h2h ? pickOf(uid, rid) : null;
  const sc = score(r, pk), rk = weekRank(rid, id), aw = weekAwards(rid)[id];
  const lost = ms.filter(m => hit(m, pk[m.id]) === false).length, open = ms.filter(m => !m.res && m.score !== 'Ertelendi').length;
  const chips = `<div class="wkc" role="tablist">${ids.map(x => `<button type="button" data-pw="${esc(x)}" aria-pressed="${x === rid}">${esc(rounds[x].title || x)}<small>${esc(rounds[x].label || '')}</small></button>`).join('')}</div>`;
  const sum = `<div class="wsum"><div><small>Puan</small><b>${num(sc.pts)}</b>${sc.burned ? `<span class="bn brn">Baraj altı (${sc.bd ? `${sc.rok}/${barOf(r)} doğru` : `${sc.left ? 'en fazla ' : ''}${num(sc.mx)}/${sc.pb} puan`})</span>` : ''}${aw?.prize ? `<span class="bn">+${fmtP(aw.prize)} ödül</span>` : ''}</div><div><small>Kazandı</small><b class="w">${sc.rok}</b></div><div><small>Kaybetti</small><b class="l">${lost}</b></div><div><small>Sıra</small><b>${rk ? rk + '.' : '—'}</b></div>${open ? `<div><small>Bekleyen</small><b>${open}</b></div>` : ''}</div>`;
  let vs = '';
  if (h2h) {
    const me = score(r, my), oth = sc.pts, mp = me.pts;
    const both = ms.filter(m => mLocked(m, r) && my[m.id] && pk[m.id]), same = both.filter(m => my[m.id] === pk[m.id]).length;
    const lead = mp === oth ? 'Berabere gidiyorsunuz' : mp > oth ? `Sen ${num(mp - oth)} puan öndesin` : `${esc(nick(id))} ${num(oth - mp)} puan önde`;
    vs = `<div class="vs"><div class="vsp">${avatar(uid, 34)}<span>Sen</span><b>${num(mp)}</b></div><div class="vsp r"><b>${num(oth)}</b><span>${esc(nick(id))}</span>${avatar(id, 34)}</div><div class="vsm"><span>${lead}</span><small>${both.length ? `Aynı tahmin: ${same}/${both.length} maç` : 'Kupon kilitlenince tahminler karşılaştırılır'}</small></div></div>`;
  }
  const head = `<div class="hh${h2h ? ' two' : ''}"><span>Maç</span>${h2h ? `<span>${esc(nick(id).slice(0, 8))}</span><span>Sen</span>` : '<span>Tahmin</span>'}</div>`;
  const row = m => {
    const show = self || mLocked(m, r), [ab, lc] = lga(m.lg);
    const st = m.res ? `<b class="fs">${esc(m.score || '')}</b> · sonuç ${esc(m.res)}` : m.score === 'Ertelendi' ? 'Ertelendi' : `${esc(dayOf(m.ko).split(' ').slice(0, 2).join(' '))} ${esc(hm(m.ko))}`;
    return `<div class="hr2${h2h ? ' two' : ''}${m.bbb ? ' isbbb' : ''}"><span class="mi"><b>${m.bbb ? '🔥 ' : ''}${esc(m.home)} – ${esc(m.away)}</b><span class="mut"><i class="lgd" style="--lc:${lc}">${esc(ab)}</i>${st}${m.bbb ? ' · ×1,5' : ''}</span>${rxHtml(rid, m, id)}</span>${pickCell(m, pk, show, self)}${h2h ? pickCell(m, my, true, true) : ''}</div>`;
  };
  const rows = ms.map(row).join('');
  const bonus = bms.length ? `<div class="hbx"><div class="hbh"><span aria-hidden="true">⚡</span><div><b>Hafta içi bonus maçı</b><small>Haftanın ${ms.length} maçından ayrı, hafta içinde oynanan tek maç. Baraja ve doğru sayısına girmez; bilirsen puanı ayrıca eklenir${sc.bok ? ` (+${num(sc.bon)} eklendi)` : ''}.</small></div></div><div class="hist">${head}${bms.map(row).join('')}</div></div>` : '';
  return chips + vs + sum + `<div class="hist">${head}${rows || '<p class="mut" style="padding:14px;margin:0">Maç yok.</p>'}</div>` + bonus + (!self ? '<p class="mut fine2">Arkadaşının tahminleri kupon kilitlenince (haftanın ilk maçı başlayınca) görünür; o zamana kadar 🔒 çıkar.</p>' : '');
}

// HAFTANIN VİDEOSU: listesi data/videos.json'da; hafta bitince GitHub otomasyonu (tools/video) üretip ekler.
// En yeni haftanınki en üstte kart olarak, hepsi Haftalar sekmesinde durur.
let VIDEOS = {}, vidKey = '';
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4l14 8-14 8z"/></svg>';
const vUrl = (v, k) => v[k] ? v[k] + (v.v ? '?v=' + encodeURIComponent(v.v) : '') : '';
const vSure = s => !s ? 'İzle' : Math.abs(s - 60) <= 5 ? '1 dakikada izle' : `İzle · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
function renderVid() {
  const id = Object.keys(VIDEOS).sort().pop(), v = VIDEOS[id]; if (!v) { $('#vidc').innerHTML = ''; return }
  $('#vidc').innerHTML = `<button type="button" class="vdc" data-vid="${esc(id)}"><img src="${esc(vUrl(v, 'kapak') || vUrl(v, 'img'))}" alt=""><span class="vdh"><b>${esc(v.t)}</b><span>${esc(v.d)}</span></span><span class="vdp">${PLAY}${vSure(+v.sn)}</span></button>`;
}
async function loadVideos() {
  try {
    const r = await fetch('data/videos.json?v=' + Math.floor(Date.now() / 120000), { cache: 'no-store' }); if (!r.ok) return;
    const j = await r.json(), k = JSON.stringify(j); if (k === vidKey) return;
    vidKey = k; VIDEOS = j; renderVid(); render();
  } catch { }
}
let vdBack = null;
function openVid(id) {
  const v = VIDEOS[id], el = $('#vdv'); if (!v) return;
  vdBack = document.activeElement; el.poster = vUrl(v, 'img'); el.src = vUrl(v, 'src');
  $('#vdm').hidden = false; document.body.classList.add('noscroll'); $('#vdm .vdx').focus();
  el.play()?.catch(() => { }); // otomatik başlamazsa oynat düğmesi zaten görünür
}
function closeVid() { const el = $('#vdv'); if ($('#vdm').hidden) return; el.pause(); el.removeAttribute('src'); el.load(); $('#vdm').hidden = true; document.body.classList.remove('noscroll'); vdBack?.focus?.() }
document.addEventListener('click', e => { const b = e.target.closest('[data-vid]'); if (b) return openVid(b.dataset.vid); if (e.target.closest('[data-vdx]') || e.target.id === 'vdm') closeVid() });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeVid() });

function applyTab() {
  const w = showW();
  $('#welcome').hidden = !w; $('#main').hidden = w; $('#tabs').hidden = w;
  $('#vidc').hidden = !Object.keys(VIDEOS).length || !(w || tab === 'kupon');
  if (tab === 'yonetim' && !owner) tab = 'kupon';
  $$('section[data-p]').forEach(s => { s.hidden = s.dataset.p !== tab });
  $$('#tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.t === tab ? 'page' : 'false'));
  applySlip(); if (tab === 'kupon' && !w) syncDays();
}

function render() { fresh(); renderTop(); renderWelcome(); renderKupon(); renderLB(); renderWeeks(); renderProfile(); applyTab(); drawTags(); drawChat(); maybeStory(); badgeNews() }

const TABS = ['kupon', 'siralama', 'sohbet', 'haftalar', 'profil', 'kurallar', 'yonetim'];
function go(t) { tab = TABS.includes(t) ? t : 'kupon'; if (tab === 'yonetim') drawEd(); applyTab(); window.scrollTo(0, 0); drawChat(); shSize(); drawTags(); try { if (location.hash.slice(1) !== tab) history.replaceState(null, '', '#' + tab) } catch { } }
window.addEventListener('hashchange', () => { const t = location.hash.slice(1); if (t !== tab) go(t) });
$('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; if (b.dataset.t === 'profil') { prof = uid; renderProfile() } go(b.dataset.t) });
$('#home').addEventListener('click', () => { if (!showW()) go('kupon') });
$('#who').addEventListener('click', () => { if (isReg()) { prof = uid; render(); go('profil') } else { skip = false; render() } });
$('#peek').addEventListener('click', () => { skip = true; render(); go('kupon') });
const toJoin = () => requestAnimationFrame(() => authState === 'in' ? scrollTo(0, 0) : $('#authBox').scrollIntoView({ block: 'center' }));
$('#tojoin').addEventListener('click', () => { skip = false; render(); toJoin() });
document.addEventListener('click', async e => {
  if (e.target.closest('[data-out]')) { try { await fb.auth.signOut(auth) } catch { } skip = false; return }
  if (e.target.closest('[data-join]')) { skip = false; render(); return }
  const pwb = e.target.closest('[data-pw]'); if (pwb) { pw = pwb.dataset.pw; renderProfile(); return }
  if (e.target.closest('[data-me]')) { prof = uid; render(); return }
  const u = e.target.closest('[data-u]'); if (u) { prof = u.dataset.u; render(); go('profil'); return }
  const w = e.target.closest('[data-w]'); if (w) { view = w.dataset.w; picked = true; render(); go('kupon') }
});
$('.seg').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { lbMode = b.dataset.s; renderLB() } });
const pickWeek = e => { view = e.target.value; picked = true; render() };
$('#rsel').addEventListener('change', pickWeek); $('#lsel').addEventListener('change', pickWeek);

function fillSel(sel, val) { sel.innerHTML = FAV.map(t => `<option${t === val ? ' selected' : ''}>${t}</option>`).join('') }
function fillPics(box, name, val) { box.innerHTML = ['none', ...AVS].map((a, i) => `<input type="radio" name="${name}" id="${name}${i}" value="${a}"${a === (val || 'none') ? ' checked' : ''}><label for="${name}${i}" aria-label="${a !== 'none' ? 'Resim ' + i : 'Resimsiz, baş harf'}">${a !== 'none' ? (AVSVG[a] ? AVSVG[a] : `<img src="av/${a}.svg" alt="" width="52" height="52" loading="lazy">`) : '<span>Aa</span>'}</label>`).join('') }
fillSel($('#team'), 'Galatasaray'); fillPics($('#pics'), 'pa', 'a01');

/* ---------- tahmin kaydı ---------- */
async function save() {
  if (saving) { again = true; return }
  saving = true; again = false;
  const todo = [...dirty]; dirty.clear();
  try {
    if (kpState !== 'on') await fb.fs.setDoc(fb.fs.doc(fs, 'picks', uid), { r: mine, j: myJ, at: fb.fs.serverTimestamp() }); // eski düzen (yeni kurallar yüklenmeden önce)
    else for (const k of todo) {
      const [rid, part] = k.split(':'), r = rounds[rid], w = mine[rid] || {}, o = {};
      for (const m of r?.matches || []) if (!!m.bonus === (part === 'b') && w[m.id]) o[m.id] = w[m.id];
      if (part === 'u') {
        await fb.fs.setDoc(KP(rid, 'u', uid), { r: o, j: myJ[rid] && o[myJ[rid]] ? myJ[rid] : null, at: fb.fs.serverTimestamp() });
        // arkadaşlar kilitten önce tahminleri değil, sadece kaç maç doldurduğunu görür
        fb.fs.setDoc(fb.fs.doc(fs, 'players', uid), { pc: { [rid]: Object.keys(o).length } }, { merge: true }).catch(() => { });
      } else await fb.fs.setDoc(KP(rid, 'b', uid), { r: o, at: fb.fs.serverTimestamp() });
    }
    if ($('#toast').hidden) toast('Tahminlerin kaydedildi.');
  } catch (e) {
    if (e?.code === 'permission-denied' && kpState === 'on') { toast('Kupon kilitlendi, son değişiklik kaydedilmedi.'); saving = false; syncMine(true); render(); if (again) save(); return }
    todo.forEach(k => dirty.add(k));
    toast(e?.code === 'permission-denied' ? 'Kaydetme izni yok. Sayfayı yenileyip tekrar dene.' : 'Kaydedilemedi, birazdan tekrar denenecek.');
    if (e?.code !== 'permission-denied') setTimeout(() => { if (dirty.size && !saving && !tmr) save() }, 8000);
  }
  saving = false; if (again) save();
}
const queue = (keys = []) => { for (const k of keys) dirty.add(k); render(); clearTimeout(tmr); tmr = setTimeout(() => { tmr = null; save() }, 600) };
const flush = () => { if (tmr) { clearTimeout(tmr); tmr = null; save() } };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush() }); addEventListener('pagehide', flush);

$('#list').addEventListener('click', e => {
  const t = e.target.closest('[data-bt]'); if (t) { toggleBonus(t.dataset.bt); return }
  const b = e.target.closest('button[data-m]'); if (!b || b.disabled) return;
  // düğme sessizce çalışmıyor gibi görünmesin: üye olmayanı girişe / profil adımına götür, bağlantı bekleniyorsa söyle
  if (!isReg()) { if (authState === 'loading' || (authState === 'in' && !got.players)) { toast('Bağlanıyor, birkaç saniye sonra tekrar dene.'); return } skip = false; render(); toJoin(); toast(authState === 'in' ? 'Tahmin yapmak için önce profilini oluştur.' : 'Tahmin yapmak için önce üye ol ya da giriş yap.'); return }
  if (!ready) { toast('Kuponun yükleniyor, birkaç saniye sonra tekrar dene.'); return }
  const m = (rounds[view]?.matches || []).find(x => x.id === b.dataset.m); if (!m) return;
  if (mLocked(m, rounds[view])) { toast(m.bonus ? 'Bonus maçı başladı, tahmin kapandı.' : 'Kupon kilitlendi: haftanın ilk maçı başladı.'); renderKupon(); return }
  const w = { ...(mine[view] || {}) };
  if (w[m.id] === b.dataset.o) delete w[m.id]; else w[m.id] = b.dataset.o;
  mine = { ...mine, [view]: w }; if (myJ[view] === m.id && !w[m.id]) { myJ = { ...myJ }; delete myJ[view]; toast('Tahmini kaldırdın, 2x Joker hakkın geri geldi.') }
  queue([view + ':' + (m.bonus ? 'b' : 'u')]);
});
$('#list').addEventListener('keydown', e => { const t = e.target.closest('.mini[data-bt]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleBonus(t.dataset.bt) } });
$('#clr').addEventListener('click', () => {
  const w = { ...(mine[view] || {}) }; let n = 0;
  const parts = new Set(); for (const m of rounds[view]?.matches || []) { if (!mLocked(m, rounds[view]) && w[m.id]) { delete w[m.id]; n++; parts.add(view + ':' + (m.bonus ? 'b' : 'u')) } }
  if (!n) { toast('Temizlenecek açık tahmin yok.'); return }
  if (n > 2 && !confirm(`${n} açık tahminin silinsin mi?`)) return;
  mine = { ...mine, [view]: w }; if (myJ[view] && !w[myJ[view]]) { myJ = { ...myJ }; delete myJ[view] } queue([...parts]); toast(`${n} açık tahmin temizlendi.`);
});


/* ---------- kuponu paylaş ---------- */
const myMatches = () => (rounds[view]?.matches || []).slice().sort((a, b) => kot(a) - kot(b));
const maxPts = () => { const p = pickOf(uid, view), burned = score(rounds[view], p).burned && wkLocked(rounds[view]); return Math.round(myMatches().reduce((s, m) => s + (p[m.id] && m.score !== 'Ertelendi' && (m.bonus || !burned) && hit(m, p[m.id]) !== false ? pp(m, p) : 0), 0) * 100) / 100 };
function shareText() {
  const my = pickOf(uid, view), r = rounds[view];
  const lines = myMatches().map(m => `${m.bbb ? '🔥 ' : ''}${m.home} – ${m.away}: ${my[m.id] ? `${sLab(my[m.id])} (${num(m.o?.[my[m.id]])}${m.bbb ? ' ×1,5' : ''}${hasJ(m, my) ? ' 2x Joker' : ''})` : '-'}`);
  return `Banko · ${r?.title || ''} kuponum (${nick(uid)})\n\n${lines.join('\n')}\n\nHepsi tutarsa ${num(maxPts())} puan\n${location.origin}${location.pathname}`;
}
async function shareImage() {
  try { await Promise.all([document.fonts.load('800 60px "Big Shoulders Display"'), document.fonts.load('600 30px Archivo')]) } catch { }
  const ms = myMatches(), my = pickOf(uid, view), r = rounds[view];
  const W = 1080, RH = 76, H = 250 + ms.length * RH + 190, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0c4a2c'); bg.addColorStop(.35, '#0a2a1a'); bg.addColorStop(1, '#07110c'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.03)'; for (let x = 0; x < W; x += 96) g.fillRect(x, 0, 48, H);
  const fit = (t, w) => { t = String(t); if (g.measureText(t).width <= w) return t; while (t.length > 1 && g.measureText(t + '…').width > w) t = t.slice(0, -1); return t + '…' };
  g.textBaseline = 'alphabetic';
  g.font = '800 92px "Big Shoulders Display", sans-serif'; g.fillStyle = '#fff'; g.fillText('Ban', 60, 130); const bw = g.measureText('Ban').width; g.fillStyle = '#ffd23f'; g.fillText('ko', 60 + bw, 130);
  g.font = '600 34px Archivo, sans-serif'; g.fillStyle = '#cfe8d9'; g.fillText(fit(`${r?.title || ''} · ${r?.label || ''} · ${nick(uid)}`, W - 120), 60, 190);
  let y = 250;
  ms.forEach((m, i) => {
    if (i % 2 === 0) { g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(40, y, W - 80, RH) }
    const [, lc] = lga(m.lg), ka = kitOf(m.home), kb = kitOf(m.away);
    g.font = '700 28px "Big Shoulders Display", sans-serif'; g.fillStyle = '#cfe8d9'; g.fillText(new Date(m.ko).toLocaleString('tr-TR', { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: TZ }), 60, y + 47);
    g.fillStyle = lc; g.fillRect(200, y + 22, 6, 32);
    const dot = (x, k) => { g.beginPath(); g.arc(x, y + RH / 2, 13, Math.PI / 2, Math.PI * 1.5); g.fillStyle = k.a; g.fill(); g.beginPath(); g.arc(x, y + RH / 2, 13, -Math.PI / 2, Math.PI / 2); g.fillStyle = k.b; g.fill() };
    dot(236, ka);
    g.font = '600 32px Archivo, sans-serif'; g.fillStyle = '#fff';
    const vs = fit(`${m.home} – ${m.away}`, 500); g.fillText(vs, 262, y + 49);
    dot(262 + g.measureText(vs).width + 26, kb);
    const v = my[m.id], bwid = 180, bx = W - 40 - bwid - 10;
    const fill = !v ? 'rgba(255,255,255,.08)' : hit(m, v) === false ? '#ff5a5f' : '#22d17a';
    g.fillStyle = fill; g.beginPath(); g.roundRect ? g.roundRect(bx, y + 12, bwid, RH - 24, 14) : g.rect(bx, y + 12, bwid, RH - 24); g.fill();
    g.fillStyle = !v ? '#93ab9d' : '#04190e'; const mk = v ? (m.bbb ? ' 🔥' : '') + (hasJ(m, my) ? ' 2x' : '') : ''; g.font = `800 ${v && (mk || !OPTS.includes(v)) ? 27 : 34}px "Big Shoulders Display", sans-serif`; g.textAlign = 'center';
    g.fillText(v ? fit(`${sLab(v)}  ·  ${num(pp(m, my))}${mk}`, bwid - 12) : '—', bx + bwid / 2, y + 50); g.textAlign = 'left';
    y += RH;
  });
  y += 40;
  g.beginPath(); g.arc(90, y + 50, 34, 0, Math.PI * 2); const cg = g.createLinearGradient(56, y + 16, 124, y + 84); cg.addColorStop(0, '#fff1a8'); cg.addColorStop(.45, '#ffcc33'); cg.addColorStop(1, '#b8800f'); g.fillStyle = cg; g.fill(); g.lineWidth = 3; g.strokeStyle = '#8a5d06'; g.stroke();
  g.font = '600 30px Archivo, sans-serif'; g.fillStyle = '#cfe8d9'; g.fillText('Hepsi tutarsa', 145, y + 38);
  g.font = '800 54px "Big Shoulders Display", sans-serif'; g.fillStyle = '#ffd23f'; g.fillText(`${num(maxPts())} puan`, 145, y + 92);
  g.font = '700 30px Archivo, sans-serif'; g.fillStyle = '#93ab9d'; g.textAlign = 'right'; g.fillText('bankokupon.github.io', W - 60, y + 38); g.font = '600 24px Archivo, sans-serif'; g.fillText('Sen de katıl, tahminini yap', W - 60, y + 76); g.textAlign = 'left';
  return new Promise(res => c.toBlob(res, 'image/png'));
}
let shBlob = null, shUrl = null;
$('#share').addEventListener('click', async () => {
  if (!isReg()) { toast('Paylaşmak için önce oyuna katıl.'); return }
  if (!Object.keys(mine[view] || {}).length) { toast('Önce birkaç maça tahmin yap.'); return }
  shBlob = await shareImage(); if (shUrl) URL.revokeObjectURL(shUrl); shUrl = URL.createObjectURL(shBlob);
  $('#shimg').src = shUrl; $('#shdl').href = shUrl;
  $('#shwa').href = 'https://wa.me/?text=' + encodeURIComponent(shareText());
  const f = new File([shBlob], 'banko-kupon.png', { type: 'image/png' });
  $('#shgo').hidden = !(navigator.canShare && navigator.canShare({ files: [f] }));
  $('#shm').hidden = false;
});
$('#shgo').addEventListener('click', async () => {
  try { await navigator.share({ files: [new File([shBlob], 'banko-kupon.png', { type: 'image/png' })], text: `Banko kuponum – ${location.origin}${location.pathname}` }) } catch (e) { if (e?.name !== 'AbortError') toast('Paylaşılamadı, görseli indirip gönderebilirsin.') }
});
$('#shcp').addEventListener('click', async () => { try { await navigator.clipboard.writeText(shareText()); toast('Kupon metni kopyalandı.') } catch { toast('Kopyalanamadı.') } });
document.addEventListener('click', e => { const m = e.target.closest('.modal'); if (m && (e.target === m || e.target.closest('[data-close]'))) m.hidden = true });
document.addEventListener('keydown', e => { if (e.key === 'Escape') $$('.modal').forEach(m => { if (!m.hidden) m.hidden = true }) });

/* ---------- hatırlatma ---------- */
const soonMissing = (mins) => { const my = mine[view] || {}, now = Date.now(), r = rounds[view]; return myMatches().filter(m => !mLocked(m, r) && !my[m.id] && dlOf(m, r) - now <= mins * 60000) };
function renderRemind() {
  const el = $('#rem'); if (!isReg() || !ready) { el.hidden = true; return }
  const s = soonMissing(180); if (!s.length) { el.hidden = true; return }
  const m = s[0], left = Math.max(0, Math.round((dlOf(m, rounds[view]) - Date.now()) / 60000));
  el.hidden = false;
  const L = left < 60 ? left + ' dk' : Math.floor(left / 60) + ' sa ' + (left % 60) + ' dk', reg = s.filter(x => !x.bonus).length;
  el.querySelector('span').textContent = m.bonus ? `Bonus maçı ${m.home} – ${m.away} ${L} sonra başlıyor, tahminin eksik.` : `Kupon ${L} sonra ilk maçla kilitleniyor; ${reg} maçta tahminin eksik.`;
}
const lsGet = k => { try { return localStorage.getItem(k) } catch { return null } }, lsSet = (k, v) => { try { localStorage.setItem(k, v) } catch { } };
let swReg = null, fbApp = null, pushOn = false;
/* ---------- push bildirimi: uygulama kapalıyken de gelir ----------
   Telefonun izniyle FCM anahtarı alınır ve push/{uid} belgesine yazılır; bildirimleri GitHub otomasyonu (tools/push.py) yollar. */
async function registerPush(ask) {
  if (!CFG.VAPID_KEY || !fbApp || !uid || !('Notification' in window) || !('serviceWorker' in navigator) || Notification.permission !== 'granted') return false;
  try {
    const m = await import(SDK + 'firebase-messaging.js'); if (!(await m.isSupported())) return false;
    const reg = swReg || await navigator.serviceWorker.ready;
    const tok = await m.getToken(m.getMessaging(fbApp), { vapidKey: CFG.VAPID_KEY, serviceWorkerRegistration: reg }); if (!tok) return false;
    if (ask || lsGet('bk_push') !== uid + '|' + tok) { await fb.fs.setDoc(fb.fs.doc(fs, 'push', uid), { t: fb.fs.arrayUnion(tok), at: fb.fs.serverTimestamp() }, { merge: true }); lsSet('bk_push', uid + '|' + tok) }
    pushOn = true; return true;
  } catch (e) { console.warn('Banko push:', e); return false }
}
async function notify(title, body) {
  try { if (swReg?.showNotification) return await swReg.showNotification(title, { body, icon: 'icon-192.png', badge: 'icon-192.png', tag: 'banko' }); new Notification(title, { body, icon: 'icon-192.png' }) } catch { }
}
function checkNotify() {
  if (!('Notification' in window) || Notification.permission !== 'granted' || !isReg() || !ready || pushOn) return;
  for (const m of soonMissing(30)) { const k = 'bn_ntf_' + view + '_' + (m.bonus ? m.id : 'kupon'); if (lsGet(k)) continue; lsSet(k, '1'); notify('Banko: tahminin eksik', m.bonus ? `${m.home} – ${m.away} ${hmDe(hm(m.ko))} başlıyor. Bonus tahminini yap!` : `Kupon ${hmDe(hm(new Date(lockAt(rounds[view])).toISOString()))} ilk maçla kilitleniyor. Kuponunu tamamla!`) }
}
function renderRemindBox() {
  const p = 'Notification' in window ? Notification.permission : 'none';
  $('#ntst').textContent = p === 'granted' ? (pushOn ? 'Bildirimler açık; uygulama kapalıyken de gelir.' : 'Bildirimler açık.') : p === 'denied' ? 'Bildirimler tarayıcı ayarlarından kapatılmış.' : p === 'none' ? 'Bu tarayıcı bildirim desteklemiyor. iPhone\'da önce siteyi ana ekrana ekle.' : 'Bildirimler kapalı.';
  $('#ntgo').hidden = p !== 'default' && !(p === 'granted' && !pushOn && CFG.VAPID_KEY);
  if (p === 'granted' && !pushOn) $('#ntgo').textContent = 'Bildirimleri bağla';
}
$('#remind').addEventListener('click', () => { renderRemindBox(); $('#rmm').hidden = false });
$('#ntgo').addEventListener('click', async () => { try { await Notification.requestPermission() } catch { } renderRemindBox(); if (Notification.permission === 'granted') { const ok = await registerPush(true); renderRemindBox(); toast(ok ? 'Bildirimler açıldı. Uygulama kapalıyken de gelecek.' : 'Bildirimler açıldı.'); checkNotify() } });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(r => { swReg = r }).catch(() => { });
setInterval(() => { renderRemind(); checkNotify() }, 60000);

/* ---------- üyelik ---------- */
$('.aseg').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { aMode = b.dataset.a; $('#amsg').textContent = ''; renderWelcome() } });
$('#auth').addEventListener('submit', async e => {
  e.preventDefault(); if (!fb) return;
  const em = $('#email').value.trim(), pw = $('#pass').value, msg = $('#amsg');
  msg.textContent = aMode === 'up' ? 'Üyelik açılıyor…' : 'Giriş yapılıyor…';
  try {
    if (aMode === 'up') await fb.auth.createUserWithEmailAndPassword(auth, em, pw);
    else await fb.auth.signInWithEmailAndPassword(auth, em, pw);
    msg.textContent = '';
  } catch (err) { msg.textContent = aerr(err) }
});
$('#gbtn').addEventListener('click', async () => {
  if (!fb) return; const p = new fb.auth.GoogleAuthProvider();
  try { await fb.auth.signInWithPopup(auth, p) }
  catch (err) { if (err?.code === 'auth/popup-blocked') { try { await fb.auth.signInWithRedirect(auth, p) } catch (e2) { $('#amsg').textContent = aerr(e2) } } else $('#amsg').textContent = aerr(err) }
});
$('#tomail').addEventListener('click', () => { $('#authBox').scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(() => $('#email').focus({ preventScroll: true }), 400) });
$('#forgot').addEventListener('click', async () => {
  const em = $('#email').value.trim(); if (!em) { $('#amsg').textContent = 'Önce e-posta adresini yaz.'; return }
  try { await fb.auth.sendPasswordResetEmail(auth, em); $('#amsg').textContent = 'Şifre sıfırlama bağlantısı e-postana gönderildi.' } catch (err) { $('#amsg').textContent = aerr(err) }
});

const nickTaken = v => Object.entries(players).some(([id, p]) => id !== uid && String(p.nick || '').toLocaleLowerCase('tr') === v.toLocaleLowerCase('tr'));
async function saveProfile(v, team, msg, pic) {
  v = v.trim().replace(/\s+/g, ' ');
  if (v.length < 2) { msg('Takma ad en az 2 harf olmalı.'); return false }
  if (nickTaken(v)) { msg('Bu takma ad alınmış, başka bir tane dene.'); return false }
  if (!uid) { msg('Önce giriş yap.'); return false }
  try {
    await fb.fs.setDoc(fb.fs.doc(fs, 'players', uid), { nick: v, team: FAV.includes(team) ? team : 'Diğer', pic: AVS.includes(pic) ? pic : 'none', joined: players[uid]?.joined || fb.fs.serverTimestamp() }, { merge: true });
    return true;
  } catch (err) { msg(err?.code === 'permission-denied' ? 'Kayıt izni yok. Çıkış yapıp tekrar gir.' : 'Kayıt olmadı, tekrar dene.'); return false }
}
$('#join').addEventListener('submit', async e => {
  e.preventDefault(); const m = t => { $('#welmsg').textContent = t };
  const n = $('#nick').value.trim();
  if (await saveProfile(n, $('#team').value, m, document.querySelector('input[name=pa]:checked')?.value)) { tab = 'kupon'; toast(`Hoş geldin ${n}! Şimdi kupondaki maçları seç.`) }
});
document.addEventListener('click', e => {
  if (!e.target.closest('#eopen, [data-pic]')) return;
  const p = pl(uid); $('#enick').value = p.nick || ''; fillSel($('#eteam'), p.team); fillPics($('#epics'), 'epa', avOf(uid)); paintPics($('#epics'), p.team); $('#edf').hidden = false;
  if (e.target.closest('[data-pic]')) $('#epics').scrollIntoView({ behavior: 'smooth', block: 'center' }); else $('#enick').focus();
});
$('#ecan').addEventListener('click', () => { $('#edf').hidden = true });
$('#edf').addEventListener('submit', async e => {
  e.preventDefault();
  if (await saveProfile($('#enick').value, $('#eteam').value, toast, document.querySelector('input[name=epa]:checked')?.value)) { $('#edf').hidden = true; toast('Profilin güncellendi.') }
});

/* ---------- yönetim: ödüller ve sonuç düzeltme ---------- */
function drawEd() {
  drawHidden();
  if (!owner) return;
  const ids = Object.keys(rounds).sort().reverse();
  if (!edId || !rounds[edId]) edId = curId();
  $('#aw').innerHTML = ids.map(id => `<option value="${esc(id)}"${id === edId ? ' selected' : ''}>${esc(rounds[id].title || id)}${id === curId() ? ' (aktif)' : ''}</option>`).join('');
  const r = rounds[edId]; if (!r) { $('#ed').innerHTML = '<p class="mut">Henüz hafta yok.</p>'; $('#apz').innerHTML = ''; return }
  const pr = cfg.prizes?.[edId] || base[edId]?.prizes || [];
  $('#apz').innerHTML = [0, 1, 2].map(i => `<label>${i + 1}. ödülü<input data-p="${i}" value="${esc(pr[i] || '')}"></label>`).join('');
  const fx = cfg.fix?.[edId] || {};
  $('#ed').innerHTML = (base[edId].matches || []).map(m => {
    const f = fx[m.id];
    return `<fieldset class="am"><legend>${esc(m.home)} – ${esc(m.away)}</legend>
<label>Sonuç<select data-f="${esc(m.id)}" data-k="res"><option value="auto">Otomatik${m.res ? ' (' + esc(m.res) + ')' : ''}</option><option value="none"${f && !f.res ? ' selected' : ''}>Sonuç yok / ertelendi</option>${OPTS.map(o => `<option value="${o}"${f?.res === o ? ' selected' : ''}>${o}</option>`).join('')}</select></label>
<label>Skor<input data-f="${esc(m.id)}" data-k="score" value="${esc(f?.score ?? '')}" placeholder="${esc(m.score || '2-1')}"></label></fieldset>`
  }).join('');
}
$('#aw').addEventListener('change', e => { edId = e.target.value; drawEd() });
$('#savr').addEventListener('click', async () => {
  if (!owner || !edId) return;
  const fix = {};
  for (const sel of $$('#ed select[data-f]')) {
    const id = sel.dataset.f, sc = $(`#ed input[data-f="${CSS.escape(id)}"]`).value.trim();
    if (sel.value === 'auto') continue;
    const g = sc2(sc), old = (base[edId].matches || []).find(x => x.id === id);
    if (sel.value !== 'none' && (sc ? !g : !sc2(old?.score))) { ast(`${old?.home} – ${old?.away}: skoru "2-1" gibi yaz (alt/üst ve skor tahminleri buna göre sonuçlanır).`); return }
    if (sel.value !== 'none' && r3(...(g || sc2(old.score))) !== sel.value) { ast(`${old?.home} – ${old?.away}: seçtiğin sonuç (${sel.value}) skorla uyuşmuyor.`); return }
    fix[id] = { res: sel.value === 'none' ? null : sel.value, score: sel.value === 'none' && !sc ? 'Ertelendi' : sc };
  }
  const prizes = $$('#apz input').map(i => i.value.trim());
  try {
    const ref = fb.fs.doc(fs, 'config', 'main');
    await fb.fs.setDoc(ref, { fix: { [edId]: {} }, prizes: {} }, { merge: true });
    await fb.fs.updateDoc(ref, new fb.fs.FieldPath('fix', edId), fix, new fb.fs.FieldPath('prizes', edId), prizes);
    ast('Kaydedildi.');
  } catch (e) { ast('Kaydedilemedi (' + (e?.code || 'hata') + ').') }
});


/* ---------- oyuncu çıkarma (yönetici) ---------- */
document.addEventListener('click', async e => {
  const h = e.target.closest('[data-hide]'), u = e.target.closest('[data-unhide]');
  if (!owner || (!h && !u)) return;
  const id = (h || u).dataset[h ? 'hide' : 'unhide'];
  if (h && !confirm(`${nick(id)} sıralamadan, kürsüden ve bütün listelerden çıkarılsın mı? Tahminleri silinmez; istersen Yönetim'den geri alırsın.`)) return;
  try {
    await fb.fs.setDoc(fb.fs.doc(fs, 'config', 'main'), { hidden: h ? fb.fs.arrayUnion(id) : fb.fs.arrayRemove(id) }, { merge: true });
    toast(h ? 'Oyuncu siteden çıkarıldı.' : 'Oyuncu geri alındı.'); if (h) { prof = uid; render() }
  } catch (err) { toast('Olmadı (' + (err?.code || 'hata') + ').') }
});
function drawHidden() {
  const ids = (cfg.hidden || []).filter(id => rawPl[id]), el = $('#ahid'); if (!el) return;
  el.innerHTML = ids.length ? ids.map(id => `<div class="hrow"><b>${esc(rawPl[id]?.nick || id)}</b><button type="button" class="ghost" data-unhide="${esc(id)}">Geri al</button></div>`).join('') : '<p class="mut">Çıkarılan oyuncu yok. Bir oyuncuyu çıkarmak için profilini aç, "Siteden çıkar"a bas.</p>';
}

/* ---------- canlı skor (ESPN skor tablosu) ---------- */
const ESPN = { 'Süper Lig': 'tur.1', 'Premier Lig': 'eng.1', 'La Liga': 'esp.1', 'Serie A': 'ita.1', 'Bundesliga': 'ger.1', 'Ligue 1': 'fra.1', 'Şampiyonlar Ligi': 'uefa.champions', 'Avrupa Ligi': 'uefa.europa', 'Konferans Ligi': 'uefa.europa.conf', 'Belçika Ligi': 'bel.1', 'Portekiz Ligi': 'por.1', 'Championship': 'eng.2' };
const STOP = new Set(['fc', 'cf', 'sk', 'fk', 'ac', 'as', 'sc', 'afc', 'ssc', 'tsg', 'sv', 'vfb', 'vfl', 'rc', 'cd', 'ca', 'ud', 'sd', 'rcd', 'ogc', 'olympique', 'stade', 'real', 'club', 'de', 'del', 'la', 'and', 'hove', 'albion', 'united', 'city', '1899', '04', '05', '1846', 'calcio', 'spor', 'kulubu', 'futbol']);
const ALIAS = { 'munih': 'munich', 'münih': 'munich', 'inter': 'internazionale', 'atletico': 'atletico', 'lyon': 'lyonnais', 'marsilya': 'marseille', 'juve': 'juventus', 'kizilyildiz': 'belgrade zvezda' };
const norm = t => String(t || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ');
const toks = t => { const w = norm(t).split(/\s+/).filter(x => x.length >= 3 && !STOP.has(x)); return new Set(w.flatMap(x => ALIAS[x] ? [x, ...ALIAS[x].split(' ')] : [x])) };
const sim = (a, names) => { const A = toks(a); if (!A.size) return 0; let best = 0; for (const n of names) { const B = toks(n); let c = 0; for (const x of A) if (B.has(x) || [...B].some(y => y.startsWith(x) || x.startsWith(y))) c++; best = Math.max(best, c) } return best };
let live = {}; // anahtar "hafta|maç": maç numaraları (m01...) her hafta tekrar eder
const lvK = (rid, id) => rid + '|' + id;
function withLive(m, rid) {
  const l = live[lvK(rid, m.id)]; if (!l || m.score === 'Ertelendi') return m;
  if (m.res) return l.ht && !m.ht ? { ...m, ht: l.ht } : m; // resmi (rounds.json) skor her zaman önde
  if (l.ht && !m.ht) m = { ...m, ht: l.ht };
  const sc = `${l.h}-${l.a}`;
  if (l.state === 'post' && l.done) return { ...m, res: l.h > l.a ? '1' : l.h < l.a ? '2' : 'X', score: sc, lv: l, prov: true };
  if (l.state === 'post' && l.off) return { ...m, score: 'Ertelendi', lv: l };
  if (l.state === 'in') return { ...m, score: sc, lv: l };
  return m;
}
const ymd = iso => new Date(iso).toISOString().slice(0, 10).replace(/-/g, '');
let liveBusy = false, direct = true;
const LIVE_REPO = 'bankokupon/bankokupon.github.io';
async function tryJSON(url, opt = {}) {
  try {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 8000);
    const r = await fetch(url, { ...opt, signal: ac.signal }); clearTimeout(t);
    return r.ok ? await r.json() : null;
  } catch { return null }
}
const lf = { t: 0, j: null, p: null };
function liveFile(maxAge = 50000) {
  if (lf.p) return lf.p;
  if (Date.now() - lf.t < maxAge) return Promise.resolve(lf.j);
  lf.p = (async () => {
    let j = await tryJSON(`https://api.github.com/repos/${LIVE_REPO}/contents/live.json?ref=live&_=${Date.now()}`, { headers: { Accept: 'application/vnd.github.raw' } });
    if (!j?.ev) j = await tryJSON(`https://raw.githubusercontent.com/${LIVE_REPO}/live/live.json?_=${Date.now()}`);
    if (j?.ev) lf.j = j; lf.t = Date.now(); lf.p = null; return lf.j;
  })();
  return lf.p;
}
async function espn(k) {
  const [lg, d] = k.split('|'), u = `https://site.api.espn.com/apis/site/v2/sports/soccer/${lg}/scoreboard?dates=${d}`;
  const [dj, f] = await Promise.all([direct ? tryJSON(u + '&_=' + Date.now()) : null, liveFile()]);
  if (!dj?.events) direct = false;
  const out = [...(dj?.events || []), ...(f?.ev?.[k] && Date.now() - (f.t || 0) < 15 * 60000 ? f.ev[k] : [])];
  if (out.length) return out;
  return null;

}
// gol listesinden ilk yarı skoru: liste maçın skoruyla birebir tutuyorsa ve ilk yarı bitmişse güvenilir
function htFrom(e, H, A, l) {
  if (l.state === 'in' && !isBreak(l) && firstHalf(l)) return null;
  const hl = H.linescores, al = A.linescores; if (hl?.length && al?.length) return `${+hl[0].value || 0}-${+al[0].value || 0}`;
  const d = e.competitions?.[0]?.details; if (!Array.isArray(d) || !H.team?.id || !A.team?.id) return null;
  const n = { h: 0, a: 0, h1: 0, a1: 0 };
  for (const x of d) { if (!x.scoringPlay || x.shootout) continue; const k = String(x.team?.id) === String(H.team.id) ? 'h' : String(x.team?.id) === String(A.team.id) ? 'a' : null, t = parseInt(x.clock?.displayValue, 10); if (!k || !(t >= 0)) return null; n[k]++; if (t <= 45) n[k + '1']++ }
  return n.h === l.h && n.a === l.a ? `${n.h1}-${n.a1}` : null;
}
const stRank = e => { const t = (e.status || e.competitions?.[0]?.status || {}).type || {}; return t.state === 'post' ? 3 : t.state === 'in' ? 2 : 1 };
async function loadForm() {
  const j = await tryJSON(`https://raw.githubusercontent.com/${LIVE_REPO}/form/form.json?_=${Date.now()}`) || await tryJSON(`https://api.github.com/repos/${LIVE_REPO}/contents/form.json?ref=form&_=${Date.now()}`, { headers: { Accept: 'application/vnd.github.raw' } });
  if (j?.f) { form = j.f; render() }
}
async function pollLive() {
  if (liveBusy) return; liveBusy = true;
  try {
    const now = Date.now(), want = [], old = [], goals = [];
    for (const [rid, r] of Object.entries(base)) for (const m of r.matches || []) {
      if ((m.res && (m.ht || !m.o?.['İY1'])) || m.score === 'Ertelendi' || cfg.fix?.[rid]?.[m.id] || !ESPN[m.lg]) continue;
      const k = kot(m); if (now < k - 5 * 60000 || now > k + 3 * 86400000) continue;
      (now > k + 4 * 3600000 ? old : want).push({ m, rid });
    }
    if (!want.length && !old.length) return;
    let changed = false;
    // biten maçların sonucu: sunucunun yazdığı dosyadan
    const fl = await liveFile(want.length ? 50000 : 240000);
    for (const { m, rid } of [...want, ...old]) {
      const f = fl?.fin?.[rid]?.[m.id]; if (!f) continue;
      const l = { state: 'post', done: true, off: false, h: +f.h || 0, a: +f.a || 0, clock: '', det: 'MS' }, K = lvK(rid, m.id), ht = f.ht || fl.ht?.[rid]?.[m.id] || live[K]?.ht; if (ht) l.ht = ht;
      if (JSON.stringify(live[K]) !== JSON.stringify(l)) { live[K] = l; changed = true }
    }
    const fins = new Set([...want, ...old].filter(x => fl?.fin?.[x.rid]?.[x.m.id]).map(x => lvK(x.rid, x.m.id)));
    const keys = [...new Set(want.filter(x => !fins.has(lvK(x.rid, x.m.id))).map(({ m }) => ESPN[m.lg] + '|' + ymd(m.ko)))];
    const evs = {};
    await Promise.all(keys.map(async k => {
      const e = await espn(k); if (e) evs[k] = e;
    }));
    for (const { m, rid } of want) {
      const K = lvK(rid, m.id); if (fins.has(K)) continue;
      const list = evs[ESPN[m.lg] + '|' + ymd(m.ko)] || [];
      let best = null, bs = 0;
      for (const e of list) {
        if (Math.abs(new Date(e.date).getTime() - kot(m)) > 30 * 60000) continue;
        const c = e.competitions?.[0]?.competitors || [];
        const H = c.find(x => x.homeAway === 'home'), A = c.find(x => x.homeAway === 'away'); if (!H || !A) continue;
        const nm = t => [t.team?.displayName, t.team?.shortDisplayName, t.team?.name, t.team?.location];
        const sc = sim(m.home, nm(H)) + sim(m.away, nm(A));
        if (sc > bs || (sc && sc === bs && stRank(e) > stRank(best.e))) { bs = sc; best = { e, H, A } }
      }
      if (!best) continue;
      const st = best.e.status || best.e.competitions?.[0]?.status || {}, ty = st.type || {};
      const l = { state: ty.state, done: !!ty.completed && !/AET|PEN|EXTRA/i.test(ty.name || ''), off: /POSTPONED|CANCELED|SUSPENDED/i.test(ty.name || ''), h: +best.H.score || 0, a: +best.A.score || 0, clock: String(st.displayClock || ''), det: String(ty.shortDetail || ty.detail || '') };
      const prev = live[K], ht = fl?.ht?.[rid]?.[m.id] || htFrom(best.e, best.H, best.A, l) || (isBreak(l) ? `${l.h}-${l.a}` : null) || prev?.ht; if (ht) l.ht = ht;
      if (JSON.stringify(prev) !== JSON.stringify(l)) { if (prev?.state === 'in' && l.state === 'in' && (l.h > prev.h || l.a > prev.a)) { if (l.h > prev.h) goals.push({ rid, id: m.id, side: 'h' }); if (l.a > prev.a) goals.push({ rid, id: m.id, side: 'a' }) } live[K] = l; changed = true }
    }
    if (changed) { merge(); render() }
    for (const gl of goals) showGoal(gl);
  } finally { liveBusy = false }
}
const firstHalf = l => { const c = /^(\d+)/.exec(l?.clock || ''); return !!c && +c[1] <= 45 && !isBreak(l) };
const isBreak = l => /^(HT|half ?time)$/i.test(l?.det || '');
const liveLabel = l => {
  if (!l || l.state !== 'in') return '';
  if (isBreak(l)) return 'İY';
  const c = (l.clock.replace(/'/g, '').match(/\d+(\+\d+)?/) || [])[0];
  return c ? c + "'" : 'CANLI';
};

/* ---------- veri ---------- */
async function loadRounds() {
  try {
    const r = await fetch('data/rounds.json?v=' + Math.floor(Date.now() / 120000), { cache: 'no-store' });
    if (!r.ok) throw 0;
    try { const h = await fetch('data/hidden.json?v=' + Math.floor(Date.now() / 120000), { cache: 'no-store' }); if (h.ok) { const hj = await h.json(); hidNicks = hj.nicks || []; hidUids = hj.uids || []; hidKeep = hj.keep || []; hidBefore = Date.parse(hj.before || '') || 0; applyHidden() } } catch { }
    const j = await r.json(); base = j.rounds || {}; current = j.current || null; got.rounds = true;
    merge(); if (!picked || !rounds[view]) view = curId(); mergePicks(); syncMine(); kpSync(); render(); adminSync(); if (tab === 'yonetim') drawEd();
  } catch { if (!got.rounds) $('#rl').textContent = 'Maçlar yüklenemedi, birazdan tekrar denenecek.' }
}

/* ---------- tahmin verisi ----------
   Eski düzen: picks/{uid} (bütün haftalar tek belgede, herkes okuyabiliyordu; artık sadece geçmiş haftaların arşivi).
   Yeni düzen (kopya çekilemesin diye): kp/{hafta}/u/{uid} = haftanın maçları + joker, kp/{hafta}/b/{uid} = hafta içi bonus maçı.
   Firestore kuralları başkasının kuponunu ancak o kısım kilitlendikten sonra okumaya, kendi kuponunu ancak kilitten önce yazmaya izin verir. */
let legacy = {}, kpU = {}, kpB = {}, kpState = 'wait', kpSubs = {}, ownWait = new Set(), allWait = new Set(), legacyOk = false, dirty = new Set(), adminDone = false, kpTmr = null;
const KP = (rid, part, id) => fb.fs.doc(fs, 'kp', rid, part, id);
const isBon = (rid, mid) => !!(rounds[rid]?.matches || []).find(m => m.id === mid)?.bonus;
function mergePicks() {
  const o = {}, keep = (w, rid, bon) => Object.fromEntries(Object.entries(w || {}).filter(([k]) => isBon(rid, k) === bon).map(([k, v]) => [k, twin((rounds[rid]?.matches || []).find(m => m.id === k), v)]));
  for (const [id, d] of Object.entries(legacy)) o[id] = { r: clone(d.r), j: clone(d.j) };
  // yeni belge varsa o kısım için eskisinin yerine geçer; her belgeden sadece kendi kısmının maçları alınır
  for (const [rid, us] of Object.entries(kpU)) for (const [id, d] of Object.entries(us)) { const x = (o[id] ||= { r: {}, j: {} }); x.r[rid] = { ...keep(x.r[rid], rid, true), ...keep(d.r, rid, false) }; if (d.j && x.r[rid][d.j] && !isBon(rid, d.j)) x.j[rid] = d.j; else delete x.j[rid] }
  for (const [rid, us] of Object.entries(kpB)) for (const [id, d] of Object.entries(us)) { const x = (o[id] ||= { r: {}, j: {} }); x.r[rid] = { ...keep(x.r[rid], rid, false), ...keep(d.r, rid, true) } }
  picks = o; fresh();
}
function syncMine(force) { if (force || (!tmr && !saving && !dirty.size)) { mine = clone(picks[uid]?.r); myJ = clone(picks[uid]?.j); fresh() } }
function checkReady() { const was = ready; ready = legacyOk && kpState !== 'wait' && !ownWait.size; if (ready !== was) { syncMine(); render() } }
function kpStop() { for (const u of Object.values(kpSubs)) try { u() } catch { } kpSubs = {}; legacy = {}; kpU = {}; kpB = {}; kpState = 'wait'; ownWait.clear(); allWait.clear(); legacyOk = false; dirty.clear(); adminDone = false }
// hangi kuponları dinleyeceğimiz: kilitlenmiş kısımlarda herkesinkini, açık kısımlarda sadece kendimizinkini
function kpSync() {
  if (!fb || !uid || kpState !== 'on') return;
  const f = fb.fs, want = {}, now = Date.now();
  for (const [rid, r] of Object.entries(rounds)) for (const part of ['u', 'b']) {
    const at = part === 'u' ? lockAt(r) : bonusAt(r); if (at === Infinity) continue;
    const all = now >= at + 5000; want[`${rid}:${part}:${all ? '*' : 'me'}`] = { rid, part, all };
  }
  for (const k of Object.keys(kpSubs)) if (!want[k]) { try { kpSubs[k]() } catch { } delete kpSubs[k]; ownWait.delete(k); allWait.delete(k) }
  for (const [k, w] of Object.entries(want)) {
    if (kpSubs[k]) continue;
    const src = w.part === 'u' ? kpU : kpB, err = () => { try { kpSubs[k]?.() } catch { } delete kpSubs[k]; ownWait.delete(k); allWait.delete(k); checkReady(); clearTimeout(kpTmr); kpTmr = setTimeout(kpSync, 30000) };
    if (w.all) { allWait.add(k); kpSubs[k] = f.onSnapshot(f.collection(fs, 'kp', w.rid, w.part), s => { allWait.delete(k); const o = {}; s.forEach(d => { o[d.id] = d.data() }); src[w.rid] = o; mergePicks(); syncMine(); render() }, err) }
    else { ownWait.add(k); kpSubs[k] = f.onSnapshot(KP(w.rid, w.part, uid), s => { const o = { ...(src[w.rid] || {}) }; if (s.exists()) o[uid] = s.data(); else delete o[uid]; if (w.part === 'u' && s.exists() && got.players) { const n = Object.keys(s.data().r || {}).filter(x => !isBon(w.rid, x)).length; if (players[uid] && +players[uid].pc?.[w.rid] !== n) f.setDoc(f.doc(fs, 'players', uid), { pc: { [w.rid]: n } }, { merge: true }).catch(() => { }) } src[w.rid] = o; ownWait.delete(k); mergePicks(); syncMine(); checkReady(); render() }, err) }
  }
  checkReady();
}
// yönetici: kilit saatlerini Firestore'a yazar (bildirim işi de yarım saatte bir yazar)
async function adminSync() {
  if (!owner || kpState !== 'on' || !got.rounds || adminDone) return; adminDone = true;
  const f = fb.fs, now = Date.now();
  try {
    const cur = {}; (await f.getDocs(f.collection(fs, 'locks'))).forEach(d => { cur[d.id] = d.data() });
    for (const [rid, r] of Object.entries(base)) {
      const at = lockAt(r), bt = bonusAt(r); if (at === Infinity && bt === Infinity) continue;
      const c = cur[rid], ms = x => x?.toMillis ? x.toMillis() : null;
      const want = { at: ms(c?.at) != null && ms(c.at) <= now ? ms(c.at) : (at < Infinity ? at : bt), bt: bt < Infinity ? (ms(c?.bt) != null && ms(c.bt) <= now ? ms(c.bt) : bt) : null }; // geçmiş kilit asla ileri alınmaz
      if (ms(c?.at) !== want.at || ms(c?.bt) !== want.bt) await f.setDoc(f.doc(fs, 'locks', rid), { at: new Date(want.at), bt: want.bt == null ? null : new Date(want.bt) });
    }
  } catch (e) { console.warn('Banko kilit eşitleme:', e) }
}
function probeKp() {
  const me = uid;
  return fb.fs.getDoc(KP('_probe', 'u', me)).then(() => { if (uid !== me) return; kpState = 'on'; kpSync(); checkReady(); adminSync() },
    e => { if (uid !== me) return; if (e?.code === 'permission-denied') { kpState = 'off'; checkReady(); render() } else setTimeout(probeKp, 5000) });
}
function listen() {
  const f = fb.fs, fail = () => toast('Veriye ulaşılamadı. Sayfayı yenilemeyi dene.');
  unsubs.push(f.onSnapshot(f.collection(fs, 'players'), s => { const o = {}; s.forEach(d => { o[d.id] = d.data() }); rawPl = o; applyHidden(); if (!s.metadata.fromCache) got.players = true; render() }, fail));
  unsubs.push(f.onSnapshot(f.collection(fs, 'picks'), s => {
    const o = {}; s.forEach(d => { o[d.id] = d.data() }); legacy = o; mergePicks();
    if (!s.metadata.fromCache) { got.picks = true; legacyOk = true; syncMine(); checkReady() }
    render(); adminSync();
  }, fail));
  // yeni düzen yüklü mü? (yeni kurallarda kendi belgeni her zaman okuyabilirsin; eski kurallarda bu yol kapalı)
  probeKp();
  unsubs.push(f.onSnapshot(f.collection(fs, 'reacts'), onReacts, () => { }));
  unsubs.push(f.onSnapshot(f.doc(fs, 'config', 'main'), s => { cfg = s.exists() ? s.data() : {}; applyHidden(); merge(); render(); if (tab === 'yonetim') { drawEd(); drawHidden() } }, () => { }));
}
function stop() { unsubs.forEach(u => u()); unsubs = []; kpStop(); players = {}; rawPl = {}; picks = {}; cfg = {}; mine = {}; myJ = {}; reacts = {}; myR = {}; shWait.clear(); shIn = false; shRe = shM = null; rOk = false; rSeen = null; cSeen = null; ready = false; got.players = got.picks = false; merge() }

async function boot() {
  tab = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'kupon';
  render();
  loadRounds().then(pollLive); loadVideos(); setInterval(loadVideos, 5 * 60000); loadForm(); loadAvs(); setInterval(loadForm, 30 * 60000); setInterval(loadRounds, 120000); let lkSeen = ''; setInterval(() => { kpSync(); const r = rounds[view], k = r ? `${view}:${wkLocked(r)}:${Date.now() >= bonusAt(r)}` : ''; if (k !== lkSeen) { lkSeen = k; render() } }, 15000); setInterval(pollLive, 45000);
  if (!firebaseConfig) { authState = 'out'; render(); return }
  try {
    const [app, a, f] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')]);
    fb = { app, auth: a, fs: f };
    const fa = app.initializeApp(firebaseConfig); fbApp = fa;
    auth = a.getAuth(fa); a.useDeviceLanguage(auth);
    fs = f.getFirestore(fa);
  } catch { authState = 'out'; toast('Bağlantı kurulamadı. Sayfayı yenilemeyi dene.'); render(); return }
  fb.auth.getRedirectResult(auth).catch(err => { $('#amsg').textContent = aerr(err) });
  fb.auth.onAuthStateChanged(auth, async u => {
    if (u?.isAnonymous) { fb.auth.signOut(auth).catch(() => { }); return } // misafir girişi yok; tarayıcıda kalmış eski oturum kapanır
    stop();
    user = u; uid = u?.uid || null; owner = !!(u?.email && ADMIN_EMAIL && u.email.toLowerCase() === ADMIN_EMAIL.toLowerCase());
    authState = u ? 'in' : 'out';
    try { u ? localStorage.setItem('bk_in', '1') : localStorage.removeItem('bk_in') } catch { }
    if (u) { listen(); registerPush().then(() => renderRemindBox()); if (!$('#nick').value && u.displayName) $('#nick').value = u.displayName.split(' ')[0].slice(0, 20) }
    render();
  });
}

/* ===================== konfeti, titreşim ===================== */
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const buzz = p => { try { navigator.vibrate?.(p) } catch { } };
function confetti(n = 150) {
  if (RM.matches) return;
  const d = devicePixelRatio || 1, c = document.createElement('canvas'), g = c.getContext('2d'), W = c.width = innerWidth * d, H = c.height = innerHeight * d;
  c.className = 'cfx'; document.body.appendChild(c);
  const C = ['#ffd23f', '#22d17a', '#ffffff', '#ff5a5f', '#6fb3ff', '#ff9f43'];
  const P = Array.from({ length: n }, () => ({ x: W / 2 + (Math.random() - .5) * W * .4, y: H * .4, vx: (Math.random() - .5) * 24 * d, vy: (-Math.random() * 20 - 9) * d, r: (4 + Math.random() * 5) * d, a: Math.random() * 6, va: (Math.random() - .5) * .35, c: C[Math.random() * C.length | 0] }));
  const t0 = performance.now();
  (function f(t) {
    g.clearRect(0, 0, W, H);
    for (const p of P) { p.vy += .5 * d; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.a += p.va; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); g.restore() }
    if (t - t0 < 2800) requestAnimationFrame(f); else c.remove();
  })(t0);
}

/* ===================== gol anı ===================== */
let goalQ = [], goalT = null;
function showGoal({ rid, id, side }) {
  const m = rounds[rid]?.matches?.find(x => x.id === id); if (!m) return;
  const pk = isReg() ? pickOf(uid, rid)[m.id] : null, ps = pk ? pickState(m, pk) : '';
  const team = side === 'h' ? m.home : m.away, [hs, as] = String(m.score || '').split('-');
  goalQ.push(`<div class="gl-k"><span>⚽</span>GOL!</div><div class="gl-t">${esc(team)}</div><div class="gl-s"><span>${esc(m.home)}</span><b>${esc(hs ?? '')}<i>-</i>${esc(as ?? '')}</b><span>${esc(m.away)}</span></div>${pk ? `<div class="gl-p ${ps === 'won' ? 'up' : ps === 'lost' ? 'down' : ps}">Kuponun: <b>${esc(sLab(pk))}</b> · ${ps === 'up' || ps === 'won' ? 'şu an tutuyor ✅' : ps === 'down' || ps === 'lost' ? 'şu an tutmuyor ❌' : 'henüz belli değil'}${m.bbb ? ' · 🔥 ×1,5' : ''}</div>` : ''}`);
  if (!goalT) nextGoal();
}
function nextGoal() {
  const h = goalQ.shift(), el = $('#goal'); clearTimeout(goalT);
  if (!h) { el.hidden = true; goalT = null; return }
  el.innerHTML = h; el.hidden = false; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
  buzz([70, 40, 160]); goalT = setTimeout(nextGoal, 5500);
}
$('#goal').addEventListener('click', nextGoal);

/* ===================== takım formalı avatarlar ===================== */
async function loadAvs() {
  await Promise.all(AVS.map(async a => { try { const r = await fetch(`av/${a}.svg`); if (r.ok) AVSVG[a] = await r.text() } catch { } }));
  render(); paintPics($('#pics'), $('#team').value);
}
const kitColor = team => team && team !== 'Diğer' ? kitOf(team).a : '';
function paintPics(box, team) { if (box) { const c = kitColor(team); c ? box.style.setProperty('--kit', c) : box.style.removeProperty('--kit') } }
$('#team').addEventListener('change', e => paintPics($('#pics'), e.target.value));
$('#eteam').addEventListener('change', e => paintPics($('#epics'), e.target.value));

/* ===================== emoji tepkileri ===================== */
let reacts = {}, myR = {}, rOk = false, rTmr = null, rSeen = null, cSeen = null, rxOpen = null;
const EMO = ['😂', '🔥', '🤡', '👏', '😱', '💀'];
const rKey = (rid, mid, to) => `${rid}|${mid}|${to}`;
function reactsOn(k) {
  const out = {};
  for (const u of new Set([...Object.keys(reacts), uid].filter(Boolean))) { const e = (u === uid ? myR : reacts[u]?.r || {})[k]; if (EMO.includes(e) && (players[u] || u === uid)) (out[e] ||= []).push(u) }
  return out;
}
function rxHtml(rid, m, to) {
  const k = rKey(rid, m.id, to), on = reactsOn(k), can = isReg() && to !== uid && started(m) && !!pickOf(to, rid)[m.id];
  const chips = Object.entries(on).map(([e, us]) => `<button type="button" class="rxc${us.includes(uid) ? ' me' : ''}" ${can ? `data-rx="${esc(k)}" data-e="${e}"` : 'disabled'} title="${esc(us.map(nick).join(', '))}">${e}<b>${us.length}</b></button>`).join('');
  if (!chips && !can) return '';
  const bar = can && rxOpen === k ? `<span class="rxb">${EMO.map(e => `<button type="button" data-rx="${esc(k)}" data-e="${e}" aria-label="${e} tepkisi">${e}</button>`).join('')}</span>` : '';
  return `<span class="rx">${chips}${can && rxOpen !== k ? `<button type="button" class="rxa" data-rxo="${esc(k)}" aria-label="Tepki bırak">＋😀</button>` : ''}${bar}</span>`;
}
async function saveReacts() {
  if (!rOk) { toast('Bağlantı bekleniyor, birazdan tekrar dene.'); return false }
  try { await fb.fs.setDoc(fb.fs.doc(fs, 'reacts', uid), { r: myR, at: fb.fs.serverTimestamp() }, { mergeFields: ['r', 'at'] }); return true }
  catch (e) { toast('Kaydedilemedi, birazdan tekrar dene.'); return false }
}
document.addEventListener('click', e => {
  const o = e.target.closest('[data-rxo]'); if (o) { rxOpen = o.dataset.rxo; renderProfile(); return }
  const b = e.target.closest('[data-rx]'); if (!b || !isReg()) return;
  const k = b.dataset.rx, em = b.dataset.e; myR = { ...myR }; if (myR[k] === em) delete myR[k]; else { myR[k] = em; buzz(25) }
  rxOpen = null; renderProfile(); clearTimeout(rTmr); rTmr = setTimeout(async () => { await saveReacts(); rTmr = null }, 500);
});
function onReacts(s) {
  const o = {}; s.forEach(d => { o[d.id] = d.data() }); reacts = o;
  if (!rTmr) myR = clone(reacts[uid]?.r); if (!s.metadata.fromCache) rOk = true;
  const mineNow = new Set(); for (const [u, d] of Object.entries(reacts)) if (u !== uid) for (const [k, e] of Object.entries(d.r || {})) if ((k.endsWith('|' + uid) || k.startsWith(`sohbet|${uid}|`)) && EMO.includes(e)) mineNow.add(`${u}|${k}|${e}`);
  if (rSeen) { const fresh = [...mineNow].filter(x => !rSeen.has(x)); if (fresh.length) { const [u, rid, mid, , e] = fresh[fresh.length - 1].split('|'); const m = rounds[rid]?.matches?.find(x => x.id === mid); if (rid === 'sohbet') { if (players[u]) toast(`${nick(u)} mesajına ${fresh[fresh.length - 1].split('|').pop()} bıraktı`) } else toast(`${nick(u)}, ${m ? m.home + ' – ' + m.away + ' ' : ''}tahminine ${e} bıraktı`) } }
  rSeen = mineNow; renderProfile();
  shNews(); drawTags(); drawChat();
}

/* emoji: Microsoft Fluent Emoji 3D (MIT), emoji/ klasöründe. Mesaj düz metin (unicode) olarak saklanır, ekranda görsele çevrilir. */
const EMS = [["Maç", [["⚽", "26bd"], ["🥅", "1f945"], ["🏆", "1f3c6"], ["🥇", "1f947"], ["🟨", "1f7e8"], ["🟥", "1f7e5"], ["📣", "1f4e3"], ["🔥", "1f525"], ["💯", "1f4af"], ["🎯", "1f3af"], ["🐐", "1f410"], ["👑", "1f451"], ["🚀", "1f680"], ["💪", "1f4aa"], ["⚡", "26a1"], ["🧿", "1f9ff"]]], ["Yüz", [["😂", "1f602"], ["🤣", "1f923"], ["😅", "1f605"], ["😏", "1f60f"], ["😜", "1f61c"], ["🤡", "1f921"], ["💀", "1f480"], ["🙄", "1f644"], ["😤", "1f624"], ["😡", "1f621"], ["🤬", "1f92c"], ["😭", "1f62d"], ["😱", "1f631"], ["🥶", "1f976"], ["🤯", "1f92f"], ["🫠", "1fae0"], ["🤔", "1f914"], ["🧐", "1f9d0"], ["😎", "1f60e"], ["🥳", "1f973"], ["🤫", "1f92b"], ["🫡", "1fae1"], ["👀", "1f440"], ["🥲", "1f972"], ["😬", "1f62c"], ["🤐", "1f910"], ["😇", "1f607"], ["🤑", "1f911"]]], ["El", [["👍", "1f44d"], ["👎", "1f44e"], ["👏", "1f44f"], ["🙌", "1f64c"], ["🙏", "1f64f"], ["🤝", "1f91d"], ["🫵", "1faf5"], ["👋", "1f44b"], ["🤞", "1f91e"], ["✌️", "270c"], ["👌", "1f44c"], ["🤌", "1f90c"]]], ["Diğer", [["💩", "1f4a9"], ["🍿", "1f37f"], ["🧂", "1f9c2"], ["🐔", "1f414"], ["🐢", "1f422"], ["🦁", "1f981"], ["🦅", "1f985"], ["🐟", "1f41f"], ["💸", "1f4b8"], ["📉", "1f4c9"], ["📈", "1f4c8"], ["❤️", "2764"], ["💔", "1f494"], ["🎉", "1f389"], ["🍀", "1f340"], ["☕", "2615"], ["🚑", "1f691"], ["🪦", "1faa6"], ["🧹", "1f9f9"], ["🔔", "1f514"]]]];
const EMF = new Map(EMS.flatMap(([, l]) => l.map(([c, f]) => [c.replace(/\uFE0F/g, ''), f])));
const EMRX = new RegExp('(' + [...EMF.keys()].sort((a, b) => b.length - a.length).join('|') + ')\\uFE0F?', 'gu');
const emo = h => h.replace(EMRX, (m, c) => `<img class="emo" src="emoji/${EMF.get(c)}.webp" alt="${m}" draggable="false">`);
const emoOnly = t => !String(t).replace(EMRX, '').trim() && (String(t).match(EMRX) || []).length <= 3;
const emRec = () => { try { return JSON.parse(lsGet('bk_emo') || '[]').filter(c => EMF.has(c.replace(/\uFE0F/g, ''))) } catch { return [] } };
let emCat = 0;
function drawEmo() {
  const rec = emRec(), cats = (rec.length ? [['Son', rec.map(c => [c, EMF.get(c.replace(/\uFE0F/g, ''))])]] : []).concat(EMS);
  if (emCat >= cats.length) emCat = 0;
  $('#emt').innerHTML = cats.map(([n], i) => `<button type="button" role="tab" data-ec="${i}" aria-selected="${i === emCat}">${n}</button>`).join('');
  $('#emg').innerHTML = cats[emCat][1].map(([c, f]) => `<button type="button" data-em="${c}" aria-label="${c}"><img src="emoji/${f}.webp" alt="" width="30" height="30" loading="lazy" draggable="false"></button>`).join('');
}
function emoToggle(on) { const p = $('#emp'); p.hidden = on === undefined ? !p.hidden : !on; $('#emb').setAttribute('aria-expanded', String(!p.hidden)); if (!p.hidden) drawEmo() }
$('#emb').addEventListener('click', () => { shPick = false; shBars(); emoToggle() });
$('#emt').addEventListener('click', e => { const b = e.target.closest('[data-ec]'); if (b) { emCat = +b.dataset.ec; drawEmo() } });
$('#emg').addEventListener('click', e => {
  const b = e.target.closest('[data-em]'); if (!b) return; const c = b.dataset.em, i = $('#shi');
  if (i.value.length + c.length > SH_MAX) { toast(`Mesaj en fazla ${SH_MAX} karakter olabilir.`); return }
  const s = i.selectionStart ?? i.value.length, en = i.selectionEnd ?? s;
  i.value = i.value.slice(0, s) + c + i.value.slice(en); const p = s + c.length; try { i.setSelectionRange(p, p) } catch { }
  lsSet('bk_emo', JSON.stringify([c, ...emRec().filter(x => x !== c)].slice(0, 16)));
  shFit(); if (matchMedia('(hover:hover)').matches) i.focus();
});

/* ===================== sohbet =====================
   Herkesin mesajı kendi reacts/{uid} belgesinde, c["sohbet|genel"] dizisinde durur: { t, at, to?, re?: { u, at }, m?: "hafta|maç" }.
   Mesaj tepkileri aynı belgenin r alanında "sohbet|{yazan}|{at}" anahtarıyla durur. Firestore kuralları değişmeden çalışır.
   Eski maç altı "laf"lar c alanının diğer anahtarlarında arşiv olarak kalır, sitede gösterilmez. */
const SH = 'sohbet|genel', SH_MAX = 500, SH_KEEP = 200, SH_PAGE = 120, HERKES = '@herkes';
let shShow = SH_PAGE, shRe = null, shM = null, shAct = null, shMark = 0, shHtml = '', shPick = false, shIn = false;
const shWait = new Set(); // sunucuya henüz ulaşmamış kendi mesajlarımız
const rxKey = x => `sohbet|${x.u}|${x.at}`, shId = x => `${x.u}|${x.at}`;
const reDoc = () => fb.fs.doc(fs, 'reacts', uid);
const shRaw = u => { const l = reacts[u]?.c?.[SH]; return Array.isArray(l) ? l.filter(x => x && +x.at && (x.t || x.m)) : [] };
const shMatch = k => { const [r, id] = String(k || '').split('|'); return rounds[r]?.matches?.find(x => x.id === id) || null };
function shAll() {
  const hid = new Set(cfg.hidC || []), out = [];
  for (const u of Object.keys(reacts)) if (players[u]) for (const x of shRaw(u)) if (!hid.has(`${u}|${SH}|${x.at}`)) out.push({ u, t: String(x.t || '').slice(0, SH_MAX), at: +x.at, to: Array.isArray(x.to) ? x.to : [], re: x.re?.u ? x.re : null, m: typeof x.m === 'string' ? x.m : '' });
  return out.sort((a, b) => a.at - b.at || (a.u < b.u ? -1 : 1));
}
const shSeen = () => +lsGet('bk_sh_' + uid) || 0;
const shForMe = x => x.u !== uid && (x.to.includes(uid) || x.re?.u === uid);
const shOpen = () => tab === 'sohbet' && isReg() && !$('#main').hidden && document.visibilityState === 'visible';
function shRead(l) { const x = l[l.length - 1]; if (x && x.at > shSeen()) lsSet('bk_sh_' + uid, String(x.at)) }
// sekmedeki sayı ve sana yazılınca üstte çıkan şerit
function drawTags() {
  const el = $('#tgb'), b = $('#shn'), l = isReg() ? shAll().filter(x => x.u !== uid && x.at > shSeen()) : [], me = l.filter(shForMe), on = tab === 'sohbet';
  b.hidden = !l.length || on; b.textContent = l.length > 99 ? '99+' : l.length; b.classList.toggle('me', !!me.length);
  $('#tabs [data-t=sohbet]').setAttribute('aria-label', l.length && !on ? `Sohbet, ${l.length} yeni mesaj` : 'Sohbet');
  el.hidden = !me.length || on; if (el.hidden) { el.innerHTML = ''; return }
  const x = me[me.length - 1];
  el.innerHTML = `<button type="button" data-tg>${avatar(x.u, 36)}<span><b>${esc(nick(x.u))} ${x.re?.u === uid ? 'sana cevap verdi' : 'senden bahsetti'}</b><small>${emo(esc(shText(x)))}</small></span>${me.length > 1 ? `<i>+${me.length - 1}</i>` : ''}</button>`;
}
$('#tgb').addEventListener('click', e => { if (e.target.closest('[data-tg]')) go('sohbet') });
const shText = x => { const m = shMatch(x.m); return x.t || (m ? `${m.home} – ${m.away}` : 'Maç') };
const rxEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function shBody(x) {
  let h = '', i = 0; const add = s => { h += shTag(emo(esc(s)), x) };
  for (const m of x.t.matchAll(/https?:\/\/[^\s<>"']+/g)) { const u = m[0].replace(/[.,!?;:)]+$/, ''); add(x.t.slice(i, m.index)); h += `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer nofollow">${esc(u)}</a>`; i = m.index + u.length }
  add(x.t.slice(i)); return h;
}
function shTag(h, x) {
  const ns = x.to.filter(id => players[id]).map(id => [esc(nick(id)), id === uid]).sort((a, b) => b[0].length - a[0].length);
  if (!ns.length) return h;
  return h.replace(new RegExp('@(herkes|' + ns.map(n => rxEsc(n[0])).join('|') + ')', 'gi'), (m, n) => `<b class="sh-at${n.toLowerCase() === 'herkes' || ns.some(q => q[1] && lk(q[0]) === lk(n)) ? ' me' : ''}">${m}</b>`);
}
// mesaja eklenen maç: canlı skor, bakanın kendi tahmini; maç başlayınca yazanın tahmini de görünür
function shCard(x) {
  const m = shMatch(x.m); if (!m) return x.m ? '<span class="sh-mc"><small>Bu maç artık listede yok.</small></span>' : '';
  const g = /^(\d+)\s*-\s*(\d+)$/.exec(m.score || ''), rid = x.m.split('|')[0], go = started(m), on = m.lv?.state === 'in' && !m.res;
  const st = m.res ? 'Maç sonu' : m.score === 'Ertelendi' ? 'Ertelendi' : on ? (liveLabel(m.lv) || 'Canlı') : go ? 'Başladı' : `${dayOf(m.ko)} ${hm(m.ko)}`;
  const P = (id, n) => { const p = pickOf(id, rid)[m.id]; return p ? `<span class="sh-p ${pickState(m, p)}">${esc(n)}: <b>${esc(sLab(p))}</b></span>` : '' };
  const ps = P(uid, 'Sen') + (x.u !== uid && go ? P(x.u, nick(x.u)) : '');
  return `<span class="sh-mc"><small${on ? ' class="on"' : ''}>${esc(st)}</small><span class="sh-tm">${kit(m.home)}<b>${esc(m.home)}</b><i>${g ? g[1] : ''}</i></span><span class="sh-tm">${kit(m.away)}<b>${esc(m.away)}</b><i>${g ? g[2] : ''}</i></span>${ps ? `<span class="sh-ps">${ps}</span>` : ''}</span>`;
}
const shDay = t => { const f = d => d.toLocaleDateString('tr-TR', { timeZone: TZ }), d = new Date(t), n = new Date(); return f(d) === f(n) ? 'Bugün' : f(d) === f(new Date(n - 864e5)) ? 'Dün' : d.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ }) };
// son biten haftanın birincisi 👑, barajın altında kalanı 🤡
function shTitles() {
  const rid = Object.keys(rounds).sort().filter(r => weekDone(rounds[r])).pop(), o = {}; if (!rid) return o;
  for (const id of cahils(rid)) o[id] = '<i title="Futbol cahili">🤡</i>';
  for (const x of weekRows(rid)) if (x.rk === 1 && x.pts > 0) o[x.id] = '<i title="Son haftanın birincisi">👑</i>';
  return o;
}
const emoS = e => `<img class="emo" src="emoji/${EMF.get(e)}.webp" alt="${e}" draggable="false">`;
function shRow(x, p, nx, tl, byId) {
  const mine = x.u === uid, id = shId(x), gap = 5 * 60000, first = !p || p.u !== x.u || x.at - p.at > gap || p.cut, last = !nx || nx.u !== x.u || nx.at - x.at > gap;
  const q = x.re && byId.get(`${x.re.u}|${x.re.at}`), rx = Object.entries(reactsOn(rxKey(x))), big = !x.re && !x.m && emoOnly(x.t), act = shAct === id;
  const quote = x.re ? `<button type="button" class="sh-q" ${q ? `data-shj="${esc(shId(q))}"` : 'disabled'}><b>${esc(players[x.re.u] ? nick(x.re.u) : 'Oyuncu')}</b><span>${q ? emo(esc(shText(q))) : 'Mesaj silinmiş'}</span></button>` : '';
  const bar = act ? `<div class="sh-act"><div class="sh-em">${EMO.map(e => `<button type="button" data-shx="${e}" aria-label="${e} tepkisi" aria-pressed="${myR[rxKey(x)] === e}">${emoS(e)}</button>`).join('')}</div><button type="button" data-shr>Cevapla</button>${x.t ? '<button type="button" data-shc>Kopyala</button>' : ''}${mine || owner ? '<button type="button" class="del" data-shd>Sil</button>' : ''}</div>` : '';
  return `<div class="sh-r${mine ? ' my' : ''}${first ? ' f' : ''}${shForMe(x) ? ' tome' : ''}" data-id="${esc(id)}">${mine ? '' : last ? `<button type="button" class="sh-av" data-shp="${esc(x.u)}" aria-label="${esc(nick(x.u))} profili">${avatar(x.u, 34)}</button>` : '<span class="sh-av"></span>'}<div class="sh-c">${first && !mine ? `<span class="sh-n">${esc(nick(x.u))}${tl[x.u] || ''}</span>` : ''}<div class="sh-b${big ? ' big' : ''}" data-shb role="button" tabindex="0" aria-expanded="${act}">${quote}${shCard(x)}${x.t ? `<span class="sh-t">${shBody(x)}</span>` : ''}<time>${esc(hm(x.at))}${mine ? (shWait.has(x.at) ? ' · gönderiliyor' : '') : ''}</time></div>${rx.length ? `<div class="sh-rx">${rx.map(([e, us]) => `<button type="button" data-shx="${e}" class="${us.includes(uid) ? 'me' : ''}" title="${esc(us.map(nick).join(', '))}" aria-label="${e} ${us.length} tepki: ${esc(us.map(nick).join(', '))}">${emoS(e)}<b>${us.length}</b></button>`).join('')}</div>` : ''}${bar}</div></div>`;
}
const shEnd = () => { const b = $('#shl'); return b.scrollHeight - b.scrollTop - b.clientHeight < 80 };
function shDown(smooth) { const b = $('#shl'); b.scrollTo({ top: b.scrollHeight, behavior: smooth && !RM.matches ? 'smooth' : 'auto' }) }
function drawChat() {
  const on = tab === 'sohbet' && !$('#main').hidden; document.body.classList.toggle('sh-on', on); if (!on) { shIn = false; return }
  const reg = isReg(); $('#shf').hidden = !reg; $('#sho').hidden = reg; if (!reg) { $('#shl').innerHTML = shHtml = ''; $('#shs').textContent = ''; return }
  const enter = !shIn && rOk, all = shAll(), box = $('#shl'); if (enter) { shIn = true; $('#toast').hidden = true; shMark = shSeen(); shAct = null }
  const l = all.slice(-shShow), byId = new Map(all.map(x => [shId(x), x])), tl = shTitles(), n = Object.keys(players).length, fresh1 = shMark ? all.find(x => x.u !== uid && x.at > shMark) : null;
  $('#shs').textContent = `${n} oyuncu`;
  let h = all.length > l.length ? '<button type="button" class="sh-more" data-shm>Daha eskileri göster</button>' : '', day = '', p = null;
  if (!l.length) h = !rOk ? '<p class="sh-0">Mesajlar yükleniyor…</p>' : `<div class="sh-0">${emoS('🍿')}<h3>Sohbeti sen başlat</h3><p>Burası herkesin ortak sohbeti. İlk mesajı yaz ya da birine dokun:</p><div>${['Selam millet 👋', 'Bu hafta kim yatar? 🤡', 'Şampiyon belli 👑'].map(t => `<button type="button" data-shq="${t}">${emo(t)}</button>`).join('')}</div></div>`;
  l.forEach((x, i) => {
    const d = shDay(x.at); let cut = false;
    if (d !== day) { h += `<p class="sh-d"><span>${esc(d)}</span></p>`; day = d; cut = true }
    if (fresh1 && x === fresh1) { h += '<p class="sh-d new" id="shnew"><span>Yeni mesajlar</span></p>'; cut = true }
    h += shRow(x, p && { ...p, cut }, l[i + 1], tl, byId); p = x;
  });
  const end = shEnd();
  if (h !== shHtml) { const t = box.scrollTop, a = [...box.querySelectorAll('[data-id]')].find(e => e.offsetTop + e.offsetHeight > t), ai = a?.dataset.id, ao = a ? a.offsetTop - t : 0, f = box.contains(document.activeElement) ? document.activeElement.closest('[data-id]')?.dataset.id : null; box.innerHTML = shHtml = h; const b = ai && shEl(ai); box.scrollTop = b ? b.offsetTop - ao : t; /* okunan yer kaymasın */ if (f) shEl(f)?.querySelector('[data-shb]')?.focus({ preventScroll: true }) }
  shSize();
  if (enter) { const w = $('#shnew'); shDown(); if (w && w.offsetTop < box.scrollTop) box.scrollTop = w.offsetTop - 12 } else if (end) shDown();
  if (shOpen() && rOk) shRead(all); shBtn();
}
const shEl = id => [...$('#shl').querySelectorAll('[data-id]')].find(e => e.dataset.id === id);
function shBtn() { $('#shdn').hidden = shEnd() }
let shBot = true; // en alttaysa, emoji ya da maç listesi açılıp alan daralınca da en altta kalır
$('#shl').addEventListener('scroll', () => { shBot = shEnd(); shBtn() }, { passive: true });
new ResizeObserver(() => { if (shBot) shDown(); shBtn() }).observe($('#shl'));
$('#shdn').addEventListener('click', () => shDown(true));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && tab === 'sohbet') { drawChat(); drawTags() } });
// telefonda klavye açılınca sohbet, görünen alana sığar
function shSize() {
  const el = $('#shw'); if (tab !== 'sohbet') { document.body.classList.remove('sh-kb'); el.style.top = el.style.height = ''; return }
  const v = window.visualViewport, end = shEnd(); if (!v) return;
  const kb = matchMedia('(max-width:759px)').matches && document.documentElement.clientHeight - v.height > 140 && document.activeElement === $('#shi');
  document.body.classList.toggle('sh-kb', kb); el.style.top = kb ? v.offsetTop + 'px' : ''; el.style.height = kb ? v.height + 'px' : ''; if (end) shDown();
}
window.visualViewport?.addEventListener('resize', shSize); window.visualViewport?.addEventListener('scroll', shSize);
$('#shi').addEventListener('blur', () => setTimeout(shSize, 60));

/* yazma alanı */
const shFit = () => { const i = $('#shi'); i.style.height = 'auto'; i.style.height = Math.min(i.scrollHeight + 2, 132) + 'px'; $('#shsend').disabled = !i.value.trim() && !shM; const n = SH_MAX - i.value.length; $('#shc').hidden = n > 60; $('#shc').textContent = n };
function shBars() {
  const m = shMatch(shM), a = [];
  if (shRe) a.push(`<div><span><b>${esc(shRe.u === uid ? 'Kendi mesajın' : nick(shRe.u))}</b><small>${emo(esc(shText(shRe)))}</small></span><button type="button" data-shz="re" aria-label="Cevaplamayı bırak">×</button></div>`);
  if (m) a.push(`<div><span><b>Maç eklendi</b><small>${esc(m.home)} – ${esc(m.away)}</small></span><button type="button" data-shz="m" aria-label="Maçı çıkar">×</button></div>`);
  $('#shb').innerHTML = a.join(''); $('#shb').hidden = !a.length;
  $('#shmp').hidden = !shPick; $('#shmb').setAttribute('aria-expanded', String(shPick));
  if (shPick) $('#shmp').innerHTML = (rounds[curId()]?.matches || []).map(x => `<button type="button" data-shk="${esc(curId())}|${esc(x.id)}">${kit(x.home)}<span>${esc(x.home)} – ${esc(x.away)}</span><small>${esc(sc2(x.score) ? x.score : hm(x.ko))}</small></button>`).join('') || '<p class="mut">Bu hafta maç yok.</p>';
  shFit();
}
// yazarken @ ile kişi önerisi
function shAsk() {
  const i = $('#shi'), m = /(?:^|\s)@([^@\n]{0,20})$/.exec(i.value.slice(0, i.selectionStart ?? i.value.length)), el = $('#sha'), q = m && lk(m[1]);
  const l = m ? [['herkes', ''], ...Object.keys(players).filter(id => id !== uid).map(id => [nick(id), id]).sort((a, b) => a[0].localeCompare(b[0], 'tr'))].filter(([n]) => lk(n).startsWith(q)) : [];
  el.hidden = !l.length; el.innerHTML = l.map(([n, id]) => `<button type="button" data-sha="${esc(n)}">${id ? avatar(id, 28) : '<span class="av" style="width:28px;height:28px;background:#8a6a14">@</span>'}<span>${esc(n)}</span></button>`).join('');
}
$('#sha').addEventListener('click', e => {
  const b = e.target.closest('[data-sha]'); if (!b) return; const i = $('#shi'), c = i.selectionStart ?? i.value.length, l = i.value.slice(0, c).replace(/@[^@\n]*$/, '@' + b.dataset.sha + ' ');
  i.value = (l + i.value.slice(c)).slice(0, SH_MAX); i.focus(); i.setSelectionRange(l.length, l.length); shAsk(); shFit();
});
const shTo = t => {
  const s = lk(t); if (new RegExp(HERKES + '(?![\\p{L}\\p{N}])', 'u').test(s)) return Object.keys(players).filter(id => id !== uid);
  return Object.keys(players).filter(id => id !== uid && new RegExp('@' + rxEsc(lk(nick(id))) + '(?![\\p{L}\\p{N}])', 'u').test(s));
};
$('#shi').addEventListener('input', () => { shAsk(); shFit() });
$('#shi').addEventListener('focus', () => setTimeout(shSize, 250));
$('#shi').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); shSend() } else if (e.key === 'Escape') { shRe = null; $('#sha').hidden = true; shBars() } });
$('#shf').addEventListener('submit', e => { e.preventDefault(); shSend() });
$('#shb').addEventListener('click', e => { const b = e.target.closest('[data-shz]'); if (!b) return; if (b.dataset.shz === 're') shRe = null; else shM = null; shBars() });
$('#shmb').addEventListener('click', () => { shPick = !shPick; emoToggle(false); shBars() });
$('#shmp').addEventListener('click', e => { const b = e.target.closest('[data-shk]'); if (b) { shM = b.dataset.shk; shPick = false; shBars(); $('#shi').focus() } });
async function shPut(msg) {
  const f = fb.fs, me = uid, own = shRaw(me);
  shWait.add(msg.at);
  // yazma anında yerelde görünür; sunucu kabul edince "gönderiliyor" kalkar
  await f.setDoc(reDoc(), { c: { [SH]: f.arrayUnion(msg) }, at: f.serverTimestamp() }, { merge: true });
  const old = own.slice().sort((a, b) => a.at - b.at).slice(0, Math.max(0, own.length + 1 - SH_KEEP));
  if (old.length >= 20 && uid === me) f.setDoc(reDoc(), { c: { [SH]: f.arrayRemove(...old) } }, { merge: true }).catch(() => { });
}
async function shSend(txt) {
  const i = $('#shi'), quick = typeof txt === 'string', t = (quick ? txt : i.value).replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, SH_MAX); if (!isReg() || (!t && !shM)) return;
  if (!rOk) { toast('Bağlantı bekleniyor, birazdan tekrar dene.'); return }
  const to = shTo(t), re = shRe, m = shM, own = shRaw(uid), msg = { t, at: Math.max(Date.now(), ...own.map(x => x.at + 1)) };
  if (to.length) msg.to = to; if (re) msg.re = { u: re.u, at: re.at }; if (m) msg.m = m;
  if (!quick) i.value = ''; shRe = shM = null; shPick = false; shMark = 0; $('#sha').hidden = true; emoToggle(false); shBars();
  const p = shPut(msg); buzz(15); drawChat(); shDown();
  try { await p } catch (e) { console.warn('Banko sohbet:', e); toast('Mesaj gönderilemedi, birazdan tekrar dene.'); if (!quick && !i.value) { i.value = t; shRe = re; shM = m; shBars() } }
  shWait.delete(msg.at); drawChat();
}
function shReact(id, e) {
  const k = 'sohbet|' + id, f = fb.fs, off = myR[k] === e; myR = { ...myR }; if (off) delete myR[k]; else { myR[k] = e; buzz(25) }
  shAct = null; drawChat();
  f.setDoc(reDoc(), { r: { [k]: off ? f.deleteField() : e } }, { merge: true }).catch(() => toast('Kaydedilemedi, birazdan tekrar dene.'));
}
function shReply(x) { shRe = x; shAct = null; shBars(); drawChat(); $('#shi').focus() }
async function shDel(x) {
  if (!confirm(x.u === uid ? 'Mesajın silinsin mi?' : 'Bu mesaj siteden kaldırılsın mı?')) return; const f = fb.fs; shAct = null;
  try {
    if (x.u === uid) { const o = shRaw(uid).filter(y => +y.at === x.at); if (o.length) await f.setDoc(reDoc(), { c: { [SH]: f.arrayRemove(...o) } }, { merge: true }) }
    else await f.setDoc(f.doc(fs, 'config', 'main'), { hidC: f.arrayUnion(`${x.u}|${SH}|${x.at}`) }, { merge: true });
    toast('Mesaj silindi.');
  } catch { toast('Silinemedi, birazdan tekrar dene.') }
  drawChat();
}
function shJump(id) {
  if (!shEl(id)) { shShow = 1e4; drawChat() }
  const el = shEl(id); if (!el) return; el.scrollIntoView({ block: 'center', behavior: RM.matches ? 'auto' : 'smooth' }); el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
}
$('#shl').addEventListener('click', e => {
  const T = s => e.target.closest(s); if (!isReg() || T('a')) return;
  const q = T('[data-shq]'); if (q) return void shSend(q.dataset.shq);
  if (T('[data-shm]')) { const b = $('#shl'), h = b.scrollHeight - b.scrollTop; shShow += SH_PAGE; drawChat(); b.scrollTop = b.scrollHeight - h; return }
  const pr = T('[data-shp]'); if (pr) { prof = pr.dataset.shp; renderProfile(); go('profil'); return }
  const j = T('[data-shj]'); if (j) return shJump(j.dataset.shj);
  const r = T('[data-id]'); if (!r) return; const id = r.dataset.id, x = shAll().find(y => shId(y) === id); if (!x) return;
  const em = T('[data-shx]'); if (em) return shReact(id, em.dataset.shx);
  if (T('[data-shr]')) return shReply(x);
  if (T('[data-shc]')) { navigator.clipboard?.writeText(x.t).then(() => toast('Mesaj kopyalandı.'), () => toast('Kopyalanamadı.')); shAct = null; drawChat(); return }
  if (T('[data-shd]')) return void shDel(x);
  if (T('[data-shb]') && !String(getSelection())) { shAct = shAct === id ? null : id; drawChat(); if (shAct) shEl(id)?.querySelector('.sh-act')?.scrollIntoView({ block: 'nearest' }) }
});
$('#shl').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-shb]')) { e.preventDefault(); e.target.click() } });
// mesajı sağa kaydırınca cevapla
{
  let s = null; const L = $('#shl');
  L.addEventListener('touchstart', e => { const r = e.target.closest('[data-id]'), t = e.touches[0]; s = r && e.touches.length === 1 && isReg() ? { r, x: t.clientX, y: t.clientY, d: 0 } : null }, { passive: true });
  L.addEventListener('touchmove', e => { if (!s) return; const t = e.touches[0], dx = t.clientX - s.x; if (!s.d && Math.abs(t.clientY - s.y) > 12) { s = null; return } if (dx > 14 || s.d) { s.d = Math.max(0, Math.min(72, dx - 14)); s.r.style.transform = `translateX(${s.d}px)` } }, { passive: true });
  const end = ok => { if (!s) return; const { r, d } = s; s = null; r.style.transform = ''; if (ok && d > 48) { const x = shAll().find(y => shId(y) === r.dataset.id); if (x) { buzz(20); shReply(x) } } };
  L.addEventListener('touchend', () => end(true)); L.addEventListener('touchcancel', () => end(false));
}
// yeni gelen mesajlar: sohbet kapalıyken yalnızca sana yazılanlar haber verir
function shNews() {
  const all = shAll().filter(x => x.u !== uid), f = cSeen ? all.filter(x => !cSeen.has(shId(x)) && shForMe(x) && x.at > Date.now() - 864e5) : [], x = f[f.length - 1];
  if (rOk) cSeen = new Set(all.map(shId)); if (!x || shOpen()) return;
  const h = `${nick(x.u)} ${x.re?.u === uid ? 'sana cevap verdi' : 'senden bahsetti'}`; toast(`${h}: ${shText(x)}`); buzz([40, 60, 40]);
  if ('Notification' in window && Notification.permission === 'granted' && document.visibilityState === 'hidden') notify(h, shText(x));
}

/* ===================== haftanın hikâyesi ===================== */
let st = null, stTmr = null, storyChecked = false;
function storyData(rid) {
  const r = rounds[rid], ms = (r.matches || []).slice().sort((a, b) => kot(a) - kot(b)), ids = Object.keys(players);
  const rows = weekRows(rid).filter(x => x.pts > 0), top = rows.filter(x => x.rk <= 3).slice(0, 3), aw = weekAwards(rid);
  let sp = null;
  for (const id of ids) { const p = pickOf(id, rid); for (const m of ms) if (hit(m, p[m.id])) { const v = p[m.id], o = +m.o?.[v] || 0; if (!sp || o > sp.o) sp = { o, m, v, who: [id] }; else if (o === sp.o && sp.m.id === m.id && !sp.who.includes(id)) sp.who.push(id) } }
  const bb = ms.find(m => m.bbb), bbWho = bb?.res ? ids.filter(id => hit(bb, pickOf(id, rid)[bb.id])) : [];
  const played = ids.filter(id => Object.keys(pickOf(id, rid)).length).length;
  const bn = ms.filter(m => m.bonus), nreg = ms.length - bn.length, bnWho = bn.map(m => m.res ? ids.filter(id => hit(m, pickOf(id, rid)[m.id])) : []);
  return { r, ms, top, rows, aw, sp, bb, bbWho, played, bn, nreg, bnWho };
}
const who = (us, s = 30) => us.map(u => `<span class="sw1">${avatar(u, s)}<b>${esc(nick(u))}</b></span>`).join('');
function slides(rid) {
  const d = storyData(rid), S = [], me = isReg() && Object.keys(pickOf(uid, rid)).length;
  S.push({ c: 's-cover', h: `<small>${esc(d.r.label || '')}</small><h2>${esc(d.r.title || '')} bitti.</h2><p>${d.nreg} maç${d.bn.length ? ` (+${d.bn.length} hafta içi bonus maçı)` : ''}, ${d.played} oyuncu. Bakalım kim ne yaptı.</p><span class="tap">Devam etmek için dokun</span>` });
  S.push({ c: 's-pod', cf: true, h: d.top.length ? `<small>Haftanın kürsüsü</small><div class="spod">${[1, 0, 2].map(i => { const x = d.top[i]; if (!x) return '<div></div>'; const pz = d.aw[x.id]?.prize; return `<div class="sp${x.rk}">${avatar(x.id, x.rk > 1 ? 64 : 88)}<b>${esc(nick(x.id))}</b><span>${num(x.pts)} puan</span>${pz ? `<em>+${fmtP(pz)} ödül</em>` : ''}<i>${x.rk}</i></div>` }).join('')}</div><p>${(w => `${esc(andJoin(w.map(x => nick(x.id))))} haftayı ${d.top[0].rok} doğruyla ${w.length > 1 ? 'birlikte ' : ''}kazandı.`)(d.rows.filter(x => x.rk === 1))}</p>` : `<small>Haftanın kürsüsü</small><h2>Bu hafta kimse puan alamadı.</h2>` });
  const ch = cahils(rid); if (ch.length) S.push({ c: 's-ch', h: `<small>Haftanın futbol cahilleri</small><h2>🤡 ${ch.length} kişi barajın altında</h2><p>${barOf(d.r)} doğru${pbOf(d.r) ? ` ve ${pbOf(d.r)} puan` : ''} barajını geçemediler, haftanın maçlarından puan alamadılar.</p><div class="swho">${who(ch)}</div>` });
  if (d.sp) S.push({ c: 's-sur', h: `<small>Haftanın sürprizi</small><div class="big">${num(d.sp.o)}</div><h3>${esc(d.sp.m.home)} ${esc(d.sp.m.score || '')} ${esc(d.sp.m.away)}</h3><p>${!OPTS.includes(d.sp.v) ? esc(optName(d.sp.v)) + ' tuttu' : 'Sonuç ' + esc(d.sp.m.res) + ' oldu'}. Bunu bilen${d.sp.who.length > 1 ? 'ler' : ''}:</p><div class="swho">${who(d.sp.who)}</div>` });
  if (d.bb) S.push({ c: 's-bbb', h: `<small>🔥 Bu boku ben bilirim maçı</small><h3>${esc(d.bb.home)} ${esc(d.bb.score || '–')} ${esc(d.bb.away)}</h3>${!d.bb.res ? '<p>Bu maç sonuçlanmadı.</p>' : d.bbWho.length ? `<p>Bildi, ×1,5 puanı kaptı:</p><div class="swho">${who(d.bbWho)}</div>` : '<h2>Kimse bilemedi 🤡</h2>'}` });
  d.bn.forEach((m, i) => { if (m.res) S.push({ c: 's-bbb', h: `<small>⚡ Hafta içi bonus maçı</small><h3>${esc(m.home)} ${esc(m.score || '–')} ${esc(m.away)}</h3><p>Haftanın maçlarından ayrı oynandı, puanı ayrıca eklendi.</p>${d.bnWho[i].length ? `<p>Bilen${d.bnWho[i].length > 1 ? 'ler' : ''}:</p><div class="swho">${who(d.bnWho[i])}</div>` : '<h2>Kimse bilemedi 🤡</h2>'}` }) });
  if (me) {
    const sc = score(d.r, pickOf(uid, rid)), rk = weekRank(rid, uid), p = pickOf(uid, rid);
    const best = d.ms.filter(m => hit(m, p[m.id])).sort((a, b) => pp(b, p) - pp(a, p))[0];
    S.push({ c: 's-me', cf: rk && rk <= 3, h: `<small>Senin haftan</small><div class="smh">${avatar(uid, 72)}<div><b>${esc(nick(uid))}</b></div></div><div class="sgrid"><div><b>${num(sc.pts)}</b><span>puan</span></div><div><b>${rk ? rk + '.' : '—'}</b><span>sıra</span></div><div><b>${sc.rok}/${sc.rdone}</b><span>doğru</span></div></div>${best ? `<p>En iyi tahminin: <b>${esc(best.home)} – ${esc(best.away)}</b>, ${esc(sLab(p[best.id]))} · +${num(pp(best, p))}${hasJ(best, p) ? ' (2x Joker)' : ''}</p>` : '<p>Bu hafta tutan tahminin olmadı. Haftaya!</p>'}` });
  }
  S.push({ c: 's-share', share: true, h: `<small>Paylaş</small><h2>Grubun görsün.</h2><img class="sshot" alt="Haftanın özeti görseli"><div class="sbtn"><button type="button" class="btn" data-ssh>Paylaş</button><a class="ghost" data-sdl download="banko-hafta.png">Görseli indir</a></div>` });
  return S;
}
function openStory(rid) {
  if (!rounds[rid]) return;
  st = { rid, i: 0, S: slides(rid), img: null };
  try { localStorage.setItem('bk_st_' + rid, '1') } catch { }
  $('#stb').innerHTML = st.S.map(() => '<i><b></b></i>').join('');
  $('#story').hidden = false; document.body.classList.add('noscroll'); showSlide(0);
  storyImage(rid).then(b => { if (!st || st.rid !== rid || !b) return; st.img = b; const u = URL.createObjectURL(b); $$('#stv .sshot').forEach(x => { x.src = u }); $$('#stv [data-sdl]').forEach(x => { x.href = u }); st.url = u });
}
function showSlide(i) {
  if (!st) return; clearTimeout(stTmr);
  if (i < 0) i = 0; if (i >= st.S.length) return closeStory();
  st.i = i; const s = st.S[i];
  $('#stv').innerHTML = `<div class="sl ${s.c}">${s.h}</div>`;
  if (s.share && st.url) { $('#stv .sshot').src = st.url; $('#stv [data-sdl]').href = st.url }
  $$('#stb i').forEach((b, j) => { b.className = j < i ? 'done' : j === i ? 'on' : '' });
  if (s.cf) setTimeout(() => confetti(120), 350);
  if (!s.share) stTmr = setTimeout(() => showSlide(st.i + 1), 6500);
}
function closeStory() { clearTimeout(stTmr); st = null; $('#story').hidden = true; document.body.classList.remove('noscroll') }
$('#story').addEventListener('click', async e => {
  if (!st) return;
  if (e.target.closest('[data-stx]')) return closeStory();
  if (e.target.closest('[data-ssh]')) { if (!st?.img) { toast('Görsel hazırlanıyor, bir saniye.'); return } const f = new File([st.img], 'banko-hafta.png', { type: 'image/png' }); try { if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], text: `Banko · ${rounds[st.rid]?.title || ''} özeti – ${location.origin}${location.pathname}` }); else location.href = 'https://wa.me/?text=' + encodeURIComponent(`Banko · ${rounds[st.rid]?.title || ''} bitti! ${location.origin}${location.pathname}`) } catch { } return }
  if (e.target.closest('a,button:not([data-stp]):not([data-stn])')) return;
  if (e.target.closest('[data-stp]')) showSlide(st.i - 1); else showSlide(st.i + 1);
});
document.addEventListener('keydown', e => { if (!st) return; if (e.key === 'Escape') closeStory(); if (e.key === 'ArrowRight') showSlide(st.i + 1); if (e.key === 'ArrowLeft') showSlide(st.i - 1) });
document.addEventListener('click', e => { const b = e.target.closest('[data-story]'); if (b) openStory(b.dataset.story) });
function maybeStory() {
  if (storyChecked || !got.picks || !got.players || !isReg() || !Object.keys(rounds).length) return;
  if (!ready) return;
  const rid = Object.keys(rounds).sort().reverse().find(id => weekDone(rounds[id]));
  if (rid && kpState === 'on' && !kpU[rid]) return; // o haftanın kuponları daha inmedi, sonraki çizimde tekrar bak
  storyChecked = true; if (!rid) return;
  const last = Math.max(...rounds[rid].matches.map(kot)); if (Date.now() - last > 6 * 864e5) return;
  if (!Object.keys(pickOf(uid, rid)).length) return; // o haftayı oynamamış (yeni) üyenin karşısına kupon yerine eski hafta çıkmasın
  try { if (localStorage.getItem('bk_st_' + rid)) return } catch { return }
  setTimeout(() => { if (!showW()) openStory(rid) }, 900);
}
async function loadImg(src) { return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src }) }
async function storyImage(rid) {
  try { await Promise.all([document.fonts.load('800 60px "Big Shoulders Display"'), document.fonts.load('600 30px Archivo')]) } catch { }
  const d = storyData(rid), W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0f5a35'); bg.addColorStop(.45, '#0a2a1a'); bg.addColorStop(1, '#05110b'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.03)'; for (let x = 0; x < W; x += 120) g.fillRect(x, 0, 60, H);
  const fit = (t, w) => { t = String(t); if (g.measureText(t).width <= w) return t; while (t.length > 1 && g.measureText(t + '…').width > w) t = t.slice(0, -1); return t + '…' };
  const ctr = (t, y, f, col) => { g.font = f; g.fillStyle = col; g.textAlign = 'center'; g.fillText(fit(t, W - 120), W / 2, y); g.textAlign = 'left' };
  g.font = '800 96px "Big Shoulders Display", sans-serif'; const bw = g.measureText('Banko').width; g.fillStyle = '#fff'; g.fillText('Ban', (W - bw) / 2, 170); g.fillStyle = '#ffd23f'; g.fillText('ko', (W - bw) / 2 + g.measureText('Ban').width, 170);
  ctr(`${d.r.title || ''} · ${d.r.label || ''}`, 240, '600 40px Archivo, sans-serif', '#cfe8d9');
  ctr('Haftanın kürsüsü', 360, '800 64px "Big Shoulders Display", sans-serif', '#ffe58a');
  const face = async (id, x, y, s) => {
    const a = avOf(id), svg = a && AVSVG[a];
    const im = svg ? await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace(/var\(--kit,(#[0-9a-fA-F]{6})\)/, (_, o) => kitColor(pl(id).team) || o))) : null;
    g.save(); g.beginPath(); g.arc(x, y, s / 2, 0, Math.PI * 2); g.closePath(); g.clip();
    if (im) g.drawImage(im, x - s / 2, y - s / 2, s, s); else { g.fillStyle = col(id); g.fillRect(x - s / 2, y - s / 2, s, s); g.fillStyle = '#fff'; g.font = `700 ${s * .46}px "Big Shoulders Display", sans-serif`; g.textAlign = 'center'; g.fillText(nick(id).slice(0, 1).toLocaleUpperCase('tr'), x, y + s * .16); g.textAlign = 'left' }
    g.restore();
  };
  const PX = [W / 2, W / 2 - 330, W / 2 + 330], PY = [560, 640, 680], PS = [230, 180, 170], MED = ['#ffd23f', '#d7dde0', '#d99559'];
  for (let i = 0; i < 3; i++) {
    const x = d.top[i]; if (!x) continue;
    g.beginPath(); g.arc(PX[i], PY[i], PS[i] / 2 + 10, 0, Math.PI * 2); g.fillStyle = MED[x.rk - 1]; g.fill();
    await face(x.id, PX[i], PY[i], PS[i]);
    g.textAlign = 'center'; g.font = '800 54px "Big Shoulders Display", sans-serif'; g.fillStyle = '#fff'; g.fillText(fit(nick(x.id), 300), PX[i], PY[i] + PS[i] / 2 + 80);
    g.font = '700 40px Archivo, sans-serif'; g.fillStyle = MED[x.rk - 1]; g.fillText(`${x.rk}. · ${num(x.pts)} puan`, PX[i], PY[i] + PS[i] / 2 + 132); g.textAlign = 'left';
  }
  if (!d.top.length) ctr('Bu hafta kimse puan alamadı', 640, '700 48px Archivo, sans-serif', '#fff');
  let y = 960;
  const card = (title, body, sub, accent) => {
    g.fillStyle = 'rgba(255,255,255,.06)'; g.beginPath(); g.roundRect ? g.roundRect(70, y, W - 140, 230, 28) : g.rect(70, y, W - 140, 230); g.fill();
    g.fillStyle = accent; g.fillRect(70, y + 30, 8, 170);
    g.font = '700 36px Archivo, sans-serif'; g.fillStyle = '#93ab9d'; g.fillText(title, 112, y + 66);
    g.font = '800 62px "Big Shoulders Display", sans-serif'; g.fillStyle = '#fff'; g.fillText(fit(body, W - 240), 112, y + 140);
    g.font = '600 36px Archivo, sans-serif'; g.fillStyle = '#cfe8d9'; g.fillText(fit(sub, W - 240), 112, y + 196);
    y += 256;
  };
  if (d.sp) card('Haftanın sürprizi', `${num(d.sp.o)} oranı bildi: ${d.sp.who.map(nick).join(', ')}`, `${d.sp.m.home} ${d.sp.m.score || ''} ${d.sp.m.away}`, '#ffd23f');
  if (d.bb) card('🔥 Bu boku ben bilirim maçı', d.bbWho.length ? `Bilen: ${d.bbWho.map(nick).join(', ')}` : 'Kimse bilemedi 🤡', `${d.bb.home} ${d.bb.score || ''} ${d.bb.away}`, '#ff9f43');
  if (isReg() && Object.keys(pickOf(uid, rid)).length) { const sc = score(d.r, pickOf(uid, rid)), rk = weekRank(rid, uid); card(`${nick(uid)} bu hafta`, `${num(sc.pts)} puan · ${rk ? rk + '. sıra' : 'sıralamada yok'}`, `${sc.rok}/${sc.rdone} doğru tahmin${sc.bok ? ' · ⚡ bonus tuttu' : ''}`, '#22d17a') }
  ctr('bankokupon.github.io', H - 110, '700 40px Archivo, sans-serif', '#93ab9d');
  ctr('Sen de katıl, haftaya kürsüye çık.', H - 60, '600 32px Archivo, sans-serif', '#6f857a');
  return new Promise(res => { try { c.toBlob(res, 'image/png') } catch { res(null) } });
}


/* ===================== sürüm kontrolü: eski kod önbellekte kalmasın ===================== */
const VER = new URL(import.meta.url).searchParams.get('v') || '';
let newVer = null;
async function checkVersion() {
  if (newVer || !VER) return;
  try {
    const t = await (await fetch(`index.html?_=${Date.now()}`, { cache: 'no-store' })).text();
    const v = (t.match(/app\.js\?v=([\w.-]+)/) || [])[1];
    if (v && v !== VER) {
      newVer = v;
      if (document.visibilityState === 'hidden') return;
      const b = document.createElement('div'); b.className = 'upd'; b.setAttribute('role', 'status');
      b.innerHTML = '<span>Sitenin yeni sürümü hazır.</span><button type="button">Yenile</button>';
      b.querySelector('button').onclick = () => location.reload(); document.body.appendChild(b);
    }
  } catch { }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') return; if (newVer && !$('.upd')) location.reload(); else checkVersion() });
setInterval(checkVersion, 5 * 60000); setTimeout(checkVersion, 4000);

boot();
setInterval(tick, 1000);
setInterval(() => { if (rounds[view] && !document.activeElement?.closest?.('form,#ed,#apz')) render() }, 30000);
