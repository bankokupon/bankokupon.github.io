#!/usr/bin/env node
/* Banko haftalık video, 2. adım: hafta verisinden senaryo.
   node senaryo.mjs <veri.json> <senaryo.json>
   Puanlar app.js'in kendi hesabıyla çıkar (ilgili bölümler dosyadan okunur); böylece video siteyle hep aynı sonucu söyler. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..', '..');

export function engine(v) {
  const src = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i + 1); if (i < 0 || j < 0) throw new Error(`app.js değişmiş, bulunamadı: ${i < 0 ? a : b}`); return src.slice(i, j) };
  const code = [
    cut('const esc = ', 'const COIN = '), cut('const fmtP = ', 'const AUTHERR = '),
    cut('let base = {}, current', 'const got = '), 'let mine = {};',
    cut('let memo = ', 'let toastT;'), cut('function merge() {', 'const curId = '),
    cut('const JK = ', 'const AVS = '), "const AVS = Array.from({ length: 15 }, (_, i) => 'a' + String(i + 1).padStart(2, '0'));",
    cut('const autoAv = ', 'const avatar = '),
    cut('const needHT = ', '/* ---------- rozetler'), cut('let legacy = {}, kpU', 'const KP = '), cut('const isBon = ', 'function syncMine('),
    `const kitColor = t => t && t !== 'Diğer' ? kitOf(t).a : '';
     base = V.rounds; cfg = V.cfg || {}; rawPl = V.players;
     hidNicks = V.hidden?.nicks || []; hidUids = V.hidden?.uids || []; hidKeep = V.hidden?.keep || []; hidBefore = Date.parse(V.hidden?.before || '') || 0;
     applyHidden(); merge(); legacy = V.picks || {}; kpU = V.kpU || {}; kpB = V.kpB || {}; mergePicks();
     return { rounds, players, pickOf, hit, pp, hasJ, score, weekRows, weekAwards, weekDone, cahil, cahils, stats, rankIt, nick, avOf, col, kitColor, kit, lga, optName, OPTS, barOf, pbOf, kot, num, prizeNum };`
  ].join('\n').replace('const waitHT = (r, m) => ', 'const waitHT = (r, m) => !V.zorla && ');
  return new Function('V', 'uid', 'withLive', code)(v, null, m => m);
}

/* ---------- Türkçe okunuş ---------- */
const BIR = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'], ON = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];
export const oku = n => { n = Math.trunc(n); if (!n) return 'sıfır'; const p = []; const b = Math.floor(n / 1000), y = Math.floor(n % 1000 / 100); if (b) p.push(b > 1 ? oku(b) : '', 'bin'); if (y) p.push(y > 1 ? BIR[y] : '', 'yüz'); p.push(ON[Math.floor(n % 100 / 10)], BIR[n % 10]); return p.filter(Boolean).join(' ') };
const SIRA = ['', 'birinci', 'ikinci', 'üçüncü', 'dördüncü', 'beşinci', 'altıncı', 'yedinci', 'sekizinci', 'dokuzuncu'], ONS = ['', 'onuncu', 'yirminci', 'otuzuncu', 'kırkıncı', 'ellinci'];
export const sira = n => n % 10 ? [ON[Math.floor(n / 10)], SIRA[n % 10]].filter(Boolean).join(' ') : ONS[n / 10] || String(n);
export const okuPuan = p => { const t = Math.floor(p + 1e-9), f = Math.round((p - t) * 100); return f < 5 ? oku(t) : f > 95 ? oku(t + 1) : f >= 45 && f <= 55 ? (t ? oku(t) + ' buçuk' : 'yarım') : t ? oku(t) + ' küsur' : 'bir puandan az' };
export const okuOran = o => { const t = Math.floor(o + 1e-9), f = Math.round((o - t) * 100); return oku(t) + (f ? (f < 10 ? ' sıfır ' : ' ') + oku(f) : '') };
const buyuk = s => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);

// yabancı takımların Türkçe okunuşu (yalnız ses için; ekranda asıl ad yazar)
const OKUNUS = { 'Manchester United': 'Mançester Yunaytıd', 'Manchester City': 'Mançester Siti', 'Newcastle': 'Nivkasıl', 'Chelsea': 'Çelsi', 'Arsenal': 'Arsınıl', 'Liverpool': 'Livırpul', 'Tottenham': 'Totınım', 'Brighton': 'Braytın', 'Bournemouth': 'Bornmut', 'Crystal Palace': 'Kristıl Palas', 'Nottingham Forest': 'Notingım Forest', 'Leeds United': 'Liyds Yunaytıd', 'Hull City': 'Hal Siti', 'Coventry City': 'Kovıntri Siti', 'Ipswich Town': 'İpsviç Tavn', 'Sunderland': 'Sandırlınd', 'Everton': 'Evırtın', 'Fulham': 'Fulım', 'Brentford': 'Brentfırd', 'West Ham': 'Vest Hem', 'Wolverhampton': 'Vulvırhemptın', 'Juventus': 'Yuventus', 'Barcelona': 'Barselona', 'Celta Vigo': 'Selta Vigo', 'Real Sociedad': 'Real Sosyedad', 'Sevilla': 'Seviya', 'Villarreal': 'Viyareal', 'Lecce': 'Leçe', 'RB Leipzig': 'Laypzig', 'Leverkusen': 'Leverkuzen', 'Bayer Leverkusen': 'Bayer Leverkuzen', 'Werder Bremen': 'Verder Bremen', 'Wolfsburg': 'Volfsburg', 'Stuttgart': 'Ştutgart', 'PSG': 'Pe Se Je', 'Lyon': 'Liyon', 'Club Brugge': 'Klub Brüj', 'Charleroi': 'Şarlerua', 'Standard Liège': 'Standar Liyej', 'Union Saint-Gilloise': 'Ünyon Sen Jiluaz', 'Antwerp': 'Antverp', 'Atlético Madrid': 'Atletiko Madrid', 'Nacional': 'Nasyonal', 'Watford': 'Votfırd', 'Derby County': 'Derbi Kaunti', 'Sheffield United': 'Şefild Yunaytıd', 'Birmingham City': 'Börmingım Siti', 'Cardiff City': 'Kardif Siti', 'Southampton': 'Sauthemptın', 'West Ham United': 'Vest Hem Yunaytıd', 'Benfica': 'Benfika', 'Marítimo': 'Maritimo' };
const tk = t => OKUNUS[t] ? `{${t}|${OKUNUS[t]}}` : t;
const sk = s => { const [a, b] = String(s).split('-').map(Number); return `{${a}-${b}|${a === b ? `${oku(a)} ${oku(b)}` : `${oku(a)} ${oku(b)}`}}` };

const okuSecim = (v, ad) => {
  const R = { '1': 'ev sahibi kazanır', 'X': 'beraberlik', '2': 'deplasman kazanır' };
  if (R[v]) return R[v];
  return ad.replace(/^([12X]) & /, (_, r) => ({ '1': 'ev sahibi ve ', 'X': 'beraberlik ve ', '2': 'deplasman ve ' })[r]).replace(/^İY ([12X])\b/, (_, r) => 'ilk yarı ' + ({ '1': 'ev sahibi', 'X': 'beraberlik', '2': 'deplasman' })[r])
    .replace(/^İY\/MS ([12X])\/([12X])/, (_, a, b) => `ilk yarı ${({ '1': 'ev', 'X': 'beraberlik', '2': 'deplasman' })[a]}, maç sonu ${({ '1': 'ev', 'X': 'beraberlik', '2': 'deplasman' })[b]}`)
    .replace(/\bİY\b/g, 'ilk yarı').replace(/\b2Y\b/g, 'ikinci yarı').replace(/KG /g, 'karşılıklı gol ').replace(/&/g, 've').replace(/\bDep\b/g, 'deplasman').replace(/H\((\d):(\d)\) ?/, 'handikaplı ')
    .replace(/(\d+),5/g, (_, d) => +d ? oku(+d) + ' buçuk' : 'sıfır buçuk').replace(/(\d+)-(\d+)/g, (_, a, b) => `${oku(+a)} ${oku(+b)}`).replace(/\d+/g, d => oku(+d)).replace(/[+()]/g, ' ').replace(/\bX\b/g, 'beraberlik');
};

export function senaryo(v) {
  const E = engine(v), rid = v.rid, r = E.rounds[rid];
  if (!r) throw new Error('hafta yok: ' + rid);
  if (!E.weekDone(r)) throw new Error('hafta bitmemiş: ' + rid);
  const ids = Object.keys(E.rounds).sort(), N = ids.indexOf(rid) + 1;
  const sec = (l, k = 0) => l[(N - 1 + k) % l.length]; // haftadan haftaya sıradaki söz
  const sade = t => t.toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/[^\p{L}\p{N}]/gu, ''); // takma addaki işaret değişse de (= yerine > gibi) eşleşsin
  const adlar = Object.fromEntries(Object.entries(v.adlar || {}).map(([k, x]) => [sade(k), x]));
  const temiz = s => s.replace(/[_=.\-|/\\]+/g, ' ').replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim() || 'gizemli oyuncu';
  const ad = id => adlar[sade(E.nick(id))] || buyuk(temiz(E.nick(id)));
  const adlarS = l => { const a = l.map(ad); return a.length > 1 ? a.slice(0, -1).join(', ') + ' ve ' + a.at(-1) : a[0] || '' };
  const B = (t, o) => ({ kim: 'banu', t, ...o }), K = (t, o) => ({ kim: 'koray', t, ...o });
  const sy = n => `{${n}|${oku(n)}}`, pu = p => `{${E.num(p)}|${okuPuan(p)}}`;

  const ms = r.matches.slice().sort((a, b) => E.kot(a) - E.kot(b)), reg = ms.filter(m => m.res && !m.bonus);
  const rows = E.weekRows(rid).filter(x => Object.keys(E.pickOf(x.id, rid)).length), oyn = rows.map(x => x.id);
  if (oyn.length < 2) throw new Error('bu hafta video için yeterli oyuncu yok');
  const S = [], ekle = (tip, veri, soz, o) => S.push({ tip, veri, soz: soz.filter(Boolean), ...o });
  const mac = m => ({ ev: m.home, dep: m.away, skor: m.score, evK: E.kit(m.home), depK: E.kit(m.away), lig: m.lg, renk: E.lga(m.lg)[1] });
  const yanan = oyn.filter(id => E.cahil(rid, id));

  // kişisel laflar: herkesin kendi kuponundan. Aynı tür söz, mecbur kalmadıkça iki kişiye söylenmez.
  const mc = m => `${tk(m.home)}, ${tk(m.away)}`, kulLaf = {};
  const sozSec = (aday, L) => { // en az kullanılmış tür, eşitse listede önce gelen; aynı türün sözleri sırayla
    const q = aday.filter(x => L[x[0]]).sort((a, b) => (kulLaf[a[0]] || 0) - (kulLaf[b[0]] || 0))[0], i = kulLaf[q[0]] || 0; kulLaf[q[0]] = i + 1;
    return L[q[0]][i % L[q[0]].length](q[1]);
  };
  const olay = id => {
    const p = E.pickOf(id, rid), h = m => E.hit(m, p[m.id]), oynadi = ms.filter(m => m.res && p[m.id]), tut = oynadi.filter(h), yat = oynadi.filter(m => !h(m)), baska = m => oyn.filter(o => o !== id && E.pickOf(o, rid)[m.id]);
    const jk = oynadi.find(m => E.hasJ(m, p)), or = m => +m.o[p[m.id]] || 0, fark = m => { const [a, b] = m.score.split('-').map(Number); return p[m.id] === '1' ? b - a : p[m.id] === '2' ? a - b : 0 };
    let seri = 0, c = 0; for (const m of oynadi) { c = h(m) ? 0 : c + 1; seri = Math.max(seri, c) }
    return { tut, yat, jk, jt: jk && h(jk), seri, or, ezik: yat.filter(m => fark(m) >= 3).sort((a, b) => fark(b) - fark(a))[0], uc: yat.filter(m => or(m) >= 6).sort((a, b) => or(b) - or(a))[0], buyukT: tut.filter(m => or(m) >= 3).sort((a, b) => or(b) - or(a))[0], tek: tut.find(m => baska(m).length >= 3 && !baska(m).some(o => E.hit(m, E.pickOf(o, rid)[m.id]))),
      yalniz: yat.find(m => baska(m).length >= 4 && baska(m).every(o => E.hit(m, E.pickOf(o, rid)[m.id]))) };
  };
  const YANIK = {
    yalniz: [m => `${mc(m)} maçını herkes bildi, bir tek sen bilemedin. Bu da yetenek!`],
    ezik: [m => `${tk(+m.score.split('-')[0] < +m.score.split('-')[1] ? m.home : m.away)} kazanır dedin, maç ${sk(m.score)} bitti. Ben senin yerine utandım!`, m => `${tk(+m.score.split('-')[0] < +m.score.split('-')[1] ? m.home : m.away)} diye bastın, ${sk(m.score)} dağıldılar. O takımla akraba mısın?`],
    tek: [m => `${mc(m)} maçını tek başına bildin. Gerisini niye salladın be!`],
    yakin: [n => `Barajı {1|bir} maçla kaçırdın. Sarılmak ister misin?`, n => 'Baraja {1|bir} maç kala battın, yüreğim dayanmadı!'],
    puan: [f => `Doğru sayın tamam da puan barajını ${pu(f)} puanla kaçırdın. Garantici olmanın sonu!`, f => `Puan barajına ${pu(f)} puan kalmış. Biraz cesaret be!`],
    uc: [([m, o]) => `${mc(m)} maçında {${E.num(o)}|${okuOran(o)}} orana girdin. Cesaretine hayranım, aklına değil!`, ([m, o]) => `${mc(m)} maçında {${E.num(o)}|${okuOran(o)}} oran kovaladın. Hayal kurmak bedava tabii!`],
    jy: [m => `Jokeri ${mc(m)} maçına bastın, o da yattı. Joker bile senden kaçıyor!`, m => `Joker de ${mc(m)} maçında yandı. Onu bana verseydin keşke!`],
    seri: [n => `Arka arkaya ${sy(n)} maç yatırdın. İstesen yapamazsın!`, n => `Üst üste ${sy(n)} yanlış. Rekor defterini getirin!`],
    jt: [m => `Jokerin ${mc(m)} maçında tuttu ama tek çiçekle bahar gelmiyor!`, () => 'Joker tuttu, sen tutmadın. Olur öyle!'],
    genel: ['Sen maçları radyodan mı dinliyorsun?', 'Yazı tura atsan daha çok tuttururdun be!', 'Kuponu kediye mi doldurttun, doğru söyle!', 'Bu kuponu gözün kapalı mı yaptın?', 'Haftaya beni ara, beraber yapalım!', 'O kuponu çerçeveletip salona as!', 'Gel sarılalım, geçer!'].map(x => () => x)
  };
  const yanikLaf = (id, s) => {
    const e = olay(id), a = [], bar = E.barOf(r), pb = E.pbOf(r);
    if (e.yalniz) a.push(['yalniz', e.yalniz]); if (e.ezik) a.push(['ezik', e.ezik]); if (e.tek) a.push(['tek', e.tek]);
    if (s.bd && s.rok === bar - 1) a.push(['yakin', 1]); if (!s.bd) a.push(['puan', Math.round((pb - s.rp) * 100) / 100]);
    if (e.uc) a.push(['uc', [e.uc, e.or(e.uc)]]); if (e.jk && !e.jt) a.push(['jy', e.jk]); if (e.seri >= 4) a.push(['seri', e.seri]); if (e.jt) a.push(['jt', e.jk]); a.push(['genel', 0]);
    return sozSec(a, YANIK);
  };
  const KURSU = {
    ktek: [m => `${mc(m)} maçını tek başına bildi, şapka çıkarıyorum!`],
    kjt: [m => `Jokeri ${mc(m)} maçında cuk oturttu!`, m => `Joker ${mc(m)} maçında tuttu, zekâ bu!`],
    kor: [([m, o]) => `${mc(m)} maçında {${E.num(o)}|${okuOran(o)}} oranı cebe attı!`, ([m, o]) => `{${E.num(o)}|${okuOran(o)}} oranlı ${mc(m)} maçını da bildi, korkulur!`],
    kjy: [m => `Joker ${mc(m)} maçında yattı ama yine de kürsüde!`],
    kgen: [n => `${buyuk(sy(n))} doğru yaptı, alkışlar ona!`, n => `Tam ${sy(n)} doğru, helal olsun!`, n => `${buyuk(sy(n))} doğruyla dimdik ayakta!`]
  };
  const kursuLaf = x => { const e = olay(x.id), a = []; if (e.tek) a.push(['ktek', e.tek]); if (e.jt) a.push(['kjt', e.jk]); if (e.buyukT) a.push(['kor', [e.buyukT, e.or(e.buyukT)]]); if (e.jk && !e.jt) a.push(['kjy', e.jk]); a.push(['kgen', x.rok]); return sozSec(a, KURSU) };

  // 1) açılış
const gun = new Date(Math.max(...ms.map(E.kot))).toISOString().slice(5, 10), tema = gun >= '12-20' || gun <= '01-02' ? 'yilbasi' : '';
  ekle('acilis', { baslik: r.title, etiket: r.label, n: oyn.length, mac: ms.filter(m => m.res).length }, [
    B(sec(['Selam gençler, hoş geldiniz! Ben Banu.', 'Selam canlarım, özlediniz mi bizi? Ben Banu.', 'Oo kimleri görüyorum, hoş geldiniz! Ben Banu.', 'Toplanın bakalım, yine biz geldik! Ben Banu.'])),
    K(sec(['Ben de Koray, çaylar benden!', 'Ben de Koray. Çayım hazır, dilim daha da hazır!', 'Ben de Koray, bu hafta yine doluyum!', 'Ben de Koray, kimseyi kırmadan gitmem!']), { yuz: 'mutlu' }),
    B(`{${N}.|${buyuk(sira(N))}} hafta bitti, ${sy(oyn.length)} arkadaş kapıştı.${tema && gun >= '12-20' ? ' Yeni yıldan önce hesaplaşma vakti!' : ''}`),
    yanan.length ? K(sec([`${buyuk(sy(yanan.length))} kişi baraja çakıldı. Kim mi? Birazdan!`, `Valla ${sy(yanan.length)} kişi barajda kaldı. Kim olduklarını biliyorum, kaçmasınlar!`, `Baraj ${sy(yanan.length)} arkadaşımızı aldı. Hepsini tek tek konuşacağız!`]), { yakin: 1, yuz: 'sinsi' })
      : K(sec(['Barajda kalan yok. Gözlerim doldu, helal size!', 'Valla herkes barajı geçmiş. Gurur duydum be!']), { yakin: 1, yuz: 'mutlu' })]);

  // 2) haftanın yıkımı: en az kişinin bildiği maçlar
  const zor = reg.map(m => { const t = oyn.filter(id => E.pickOf(id, rid)[m.id]); const b = t.filter(id => E.hit(m, E.pickOf(id, rid)[m.id])); return { m, n: t.length, k: b.length, kim: b } }).filter(x => x.n >= 3).sort((a, b) => a.k / a.n - b.k / b.n || (+b.m.o[b.m.res] || 0) - (+a.m.o[a.m.res] || 0));
  if (zor.length && zor[0].k / zor[0].n <= .5) {
    const z = zor[0];
    ekle('yikim', { ana: { ...mac(z.m), k: z.k, n: z.n }, diger: zor.slice(1, 3).filter(x => x.k / x.n <= .5).map(x => ({ ...mac(x.m), k: x.k, n: x.n })) }, [
      B(`${sec(['Haftanın yıkımı bu maç', 'Kuponları yakan maç belli', 'En çok can yakan maç'])}: ${tk(z.m.home)}, ${tk(z.m.away)}. Skor ${sk(z.m.score)}.`),
      z.k ? K(`${buyuk(sy(z.n))} kişiden sadece ${z.k === 1 ? '{1|bir}' : sy(z.k)} kişi bildi. ${sec(['Kalanlar gelsin, dert ortağıyız!', 'Üzülmeyin, bunu ben de bilemezdim!', 'Gerisi beraber ağlasın!'])}`, { yuz: 'kizgin' })
        : K(`${buyuk(sy(z.n))} kişi tahmin yaptı, bilen yok! ${sec(['Arkadaşlık bu işte, topluca battınız!', 'Beraber batmak da güzeldir be!', 'Bu kadar uyum koroda olur!'])}`, { yuz: 'saskin' })]);
  }

  // 3) puan yarışı: maç maç toplam (baraj uygulanmadan); son iki maç kürsüye saklanır
  const oynanan = ms.filter(m => m.res), son = Math.min(2, Math.max(0, oynanan.length - 4)), top = Object.fromEntries(oyn.map(id => [id, 0])), adim = [], lider = [];
  for (const m of oynanan.slice(0, oynanan.length - son)) {
    const art = {}; for (const id of oyn) { const p = E.pickOf(id, rid); if (E.hit(m, p[m.id])) { art[id] = E.pp(m, p); top[id] = Math.round((top[id] + art[id]) * 100) / 100 } }
    adim.push({ ...mac(m), bonus: !!m.bonus, art, top: { ...top } });
    const mx = Math.max(...Object.values(top)), l = oyn.filter(id => top[id] === mx); if (mx > 0) lider.push(lider.length && l.includes(lider.at(-1)) ? lider.at(-1) : l[0]);
  }
  const deg = lider.filter((x, i) => i && x !== lider[i - 1]).length, on = lider.at(-1);
  if (adim.length >= 3 && on) ekle('yaris', { adim, son }, [
    B(sec(['Şimdi puan yarışını baştan izleyelim!', 'Gelin bütün haftayı baştan saralım!', 'Haftanın yarışı başlıyor, gözünüzü ayırmayın!'])),
    K(deg >= 4 ? `Zirve tam ${sy(deg)} kez el değiştirdi. ${sec(['Buna kalp dayanmaz!', 'İzlerken çayım soğudu!'])}` : deg ? `Zirve ${deg === 1 ? 'bir' : sy(deg)} kez el değiştirdi. ${sec(['Kimse rahat uyuyamadı!', 'İzlerken çayım soğudu!'])}` : `${ad(on)} öne geçti, bir daha arkasına bakmadı!`),
    B(`${son ? `Son ${sy(son)} maça ${ad(on)} önde girdi.` : `${ad(on)} zirvede bitirdi.`} ${sec(['Peki kürsüde kim var? Az sonra!', 'Ama hesap daha kapanmadı!'])}`)], { enAz: 1.6 + adim.length * .72 });

  // 4) haftanın tahmini: tutan en yüksek oran
  let sp = null;
  for (const id of oyn) { const p = E.pickOf(id, rid); for (const m of ms) if (E.hit(m, p[m.id])) { const o = +m.o[p[m.id]] || 0; if (!sp || o > sp.o) sp = { o, m, v: p[m.id], kim: [id] }; else if (o === sp.o && sp.m.id === m.id && sp.v === p[m.id]) sp.kim.push(id) } }
  if (sp && sp.o >= 2) {
    const adS = E.optName(sp.v), kucuk = /^[A-ZÇĞİÖŞÜ][a-zçğıöşü]/.test(adS) ? adS.charAt(0).toLocaleLowerCase('tr') + adS.slice(1) : adS, tekil = sp.kim.length === 1;
    ekle('tahmin', { ...mac(sp.m), oran: sp.o, secim: { '1': 'Ev sahibi kazanır', 'X': 'Beraberlik', '2': 'Deplasman kazanır' }[sp.v] || adS, kim: sp.kim }, [
      B(`${sec(['Haftanın tahmini', 'Haftanın bombası', 'Günün değil, haftanın kahini'])}: ${sp.kim.length <= 3 ? adlarS(sp.kim) : sy(sp.kim.length) + ' kişi birden'}!`),
      K(`${tk(sp.m.home)}, ${tk(sp.m.away)} maçına {${E.OPTS.includes(sp.v) ? { '1': 'ev sahibi', 'X': 'beraberlik', '2': 'deplasman' }[sp.v] : kucuk}|${E.OPTS.includes(sp.v) ? { '1': 'ev sahibi', 'X': 'beraberlik', '2': 'deplasman' }[sp.v] : okuSecim(sp.v, adS)}} ${tekil ? 'dedi' : 'dediler'}, {${E.num(sp.o)}|${okuOran(sp.o)}} oranı ${tekil ? 'kaptı' : 'kaptılar'}! ${sec(tekil ? ['Falcı mısın mübarek?', 'İnsan bize de bir fısıldar be!', 'Gel alnından öpeyim!'] : ['Aynı kahveden mi bakıyorsunuz?', 'Bize de söyleseydiniz ya!'])}`, { yuz: 'saskin' })]);
  }

  // 5) bu boku ben bilirim
  const bb = ms.find(m => m.bbb && m.res);
  if (bb) {
    const kim = oyn.filter(id => E.hit(bb, E.pickOf(id, rid)[bb.id]));
    ekle('bbb', { ...mac(bb), kim }, [
      B(`Sıra bu boku ben bilirim maçında: ${tk(bb.home)}, ${tk(bb.away)}.`),
      kim.length ? K(`${kim.length <= 3 ? adlarS(kim) : `Tam ${sy(kim.length)} kişi`} bildi, puanı bir buçukla çarptı! ${kim.length > 1 ? 'Bu boku biliyorlarmış.' : 'Bu boku gerçekten biliyormuş.'}`)
        : K('Kimse bilemedi! Demek ki o boku bilen yokmuş.', { yuz: 'sinsi' })]);
  }

  // 6) futbol cahilleri
  if (yanan.length) {
    const L = yanan.map(id => ({ id, s: E.score(r, E.pickOf(id, rid)) })).sort((a, b) => a.s.rok - b.s.rok || a.s.rp - b.s.rp);
    // herkesin adı ve kendine ait bir sözü var; kalabalıksa en çok dörderli sayfalara bölünür
    const sayfa = Math.ceil(L.length / 4), boy = Math.ceil(L.length / sayfa); let no = 0;
    for (let q = 0; q < sayfa; q++) {
      const g = L.slice(q * boy, (q + 1) * boy);
      ekle('cahil', { kim: g.map(x => ({ id: x.id, dogru: x.s.rok, toplam: x.s.rdone, puan: x.s.pts, yanan: x.s.lost })), fazla: 0 }, [
        q ? B(['Durun, daha bitmedi!', 'Kaçış yok, sıradakiler gelsin!'][(q - 1) % 2])
          : B(sec(['Şimdi gelelim haftanın futbol cahillerine!', 'Geldik en sevdiğim yere: haftanın futbol cahilleri!', 'Palyaço burunları hazır mı? Futbol cahilleri geliyor!'])),
        ...g.map(x => { const i = no++; return (i % 3 === 2 ? B : K)(`${ad(x.id)}! ${x.s.bd ? `${buyuk(sy(x.s.rdone))} maçta ${sy(x.s.rok)} doğru.` : `${buyuk(sy(x.s.rok))} doğru var ama puan yetmedi.`} ${yanikLaf(x.id, x.s)}`, { odak: x.id, yuz: ['kizgin', 'sinsi', 'saskin'][i % 3] }) }),
        q === sayfa - 1 ? B(sec(['Üzülmeyin, sizsiz bu oyunun tadı olmaz!', 'Şaka yapıyoruz, sizi çok seviyoruz!', 'Dert etmeyin, haftaya sıra başkasında!']), { odak: '*', yuz: 'mutlu' }) : null], { karanlik: 1 });
    }
  }

  // 6b) aradakiler: ne kürsüde ne barajda; herkese kendi kuponundan bir çift laf
  const ortada = rows.filter(x => x.rk > 3 && !yanan.includes(x.id)).slice(0, 8);
  if (ortada.length) {
    const ucuncu = rows.filter(x => x.rk <= 3).at(-1), kul = new Set();
    const laf = x => {
      const p = E.pickOf(x.id, rid), tm = E.players[x.id]?.team, aday = [], f = ucuncu ? Math.round((ucuncu.pts - x.pts) * 100) / 100 : 99;
      const tek = ms.find(m => m.res && E.hit(m, p[m.id]) && oyn.filter(o => o !== x.id && E.pickOf(o, rid)[m.id]).length >= 3 && !oyn.some(o => o !== x.id && E.hit(m, E.pickOf(o, rid)[m.id])));
      if (tek) aday.push(['tek', `${tk(tek.home)}, ${tk(tek.away)} maçını tek başına bildin. Helal olsun!`, 'Bir maçı tek başına bildi']);
      const jk = ms.find(m => m.res && E.hasJ(m, p));
      if (jk) aday.push(E.hit(jk, p[jk.id]) ? ['jt', `${tk(jk.home)}, ${tk(jk.away)} maçına bastığın joker cuk oturdu, eline sağlık!`, 'Jokeri tuttu'] : ['jy', `jokeri ${tk(jk.home)}, ${tk(jk.away)} maçına bastın, o da yattı. Canın sağ olsun!`, 'Jokeri yattı']);
      if (f > 0 && f < 4) aday.push(['yakin', `kürsüyü ${pu(f)} puanla kaçırdın. İçim yandı be!`, 'Kürsüyü kıl payı kaçırdı']);
      const ih = tm && ms.find(m => m.res && ((m.home === tm && p[m.id] === '1' && m.res !== '1') || (m.away === tm && p[m.id] === '2' && m.res !== '2')));
      if (ih) aday.push(['ihanet', `${ih.home === tm ? ih.home : ih.away} seni bu hafta üzdü. Gönül işte!`, 'Takımı üzdü']);
      aday.push(['a', `${sy(x.rok)} doğruyla barajı geçtin, aferin sana!`, 'Barajı geçti'], ['b', `${sy(x.rok)} doğru yaptın. Fena değil, daha iyisini biliyoruz!`, 'Barajı geçti'], ['c', `sessiz sedasız ${sy(x.rok)} doğru. Gözüm üstünde!`, 'Sessiz ve derinden'], ['d', `${sy(x.rok)} doğru, içimizden biri işte!`, 'Barajı geçti'], ['e', `${sy(x.rok)} doğruyla yırttın, yine iyisin!`, 'Barajı geçti']);
      const s = aday.find(q => !kul.has(q[0])); kul.add(s[0]); return s;
    };
    const L = ortada.map(x => [x, laf(x)]);
    ekle('ara', { kim: L.map(([x, l]) => ({ id: x.id, puan: x.pts, dogru: x.rok, toplam: x.rdone, rk: x.rk, not: l[2] })) }, [
      B(sec(['Aradakileri unutmadık, sıra sizde!', 'Kürsüye çıkamayan ama yırtanlar, size de iki çift lafımız var!', 'Bir de gizli kahramanlarımız var!'])),
      ...L.map(([x, l], i) => (i % 2 ? B : K)(`${ad(x.id)}, ${l[1]}`, { odak: x.id, yuz: /tek|jt/.test(l[0]) ? 'mutlu' : '' }))]);
  }

  // 7) kürsü
  const kr = rows.filter(x => x.pts > 0 && x.rk <= 3).slice(0, 4), g = n => kr.filter(x => x.rk === n);
  const odul = E.weekAwards(rid);
  if (kr.length) {
    const soz = [], bir = g(1), iki = g(2), uc = g(3), T = l => adlarS(l.map(x => x.id));
    if (uc.length) soz.push(B(`Ve kürsü! ${uc.length > 1 ? 'Üçüncülüğü paylaşanlar' : 'Üçüncü sırada'} ${T(uc)}, ${pu(uc[0].pts)} puan.${uc.length === 1 ? ' ' + kursuLaf(uc[0]) : ''}`, { ac: 3 }));
    if (iki.length) { const f = Math.round((bir[0].pts - iki[0].pts) * 100) / 100; soz.push(K(`İkinci ${T(iki)}, ${pu(iki[0].pts)} puan. ${iki.length === 1 ? kursuLaf(iki[0]) : f < 3 ? 'Zirveyi kıl payı kaçırdı!' : 'Elleri boş dönmüyor!'}`, { ac: 2 })) }
    soz.push(B('Ve haftanın birincisi...', { trampet: 1 }));
    soz.push(B(`${T(bir)}! ${bir[0].rok ? `${buyuk(sy(bir[0].rok))} doğru, ` : ''}${pu(bir[0].pts)} puan!`, { ac: 1 }));
    if (bir.length === 1) { const e = olay(bir[0].id); if (e.tek || e.jt || e.buyukT) soz.push(B(kursuLaf(bir[0]))) }
    soz.push(K(sec(bir.length > 1 ? ['Zirveyi paylaştılar, kavga yok!', 'Kardeş payı, en güzeli!'] : ['Abi sen bu maçları önceden mi izledin?', 'Gel buraya, seni bir öpeyim! Çaylar senden ama!', 'Diğerleri not alsın, ders bedava!', 'Bu haftanın hocası belli oldu!']), { yuz: 'saskin' }));
    ekle('kursu', { kim: kr.map(x => ({ id: x.id, rk: x.rk, puan: x.pts, dogru: x.rok, toplam: x.rdone, odul: odul[x.id]?.prize || 0 })) }, soz);
  }

  // 8) genel sıralama (ikinci haftadan itibaren)
  if (N > 1) {
    const st = Object.keys(E.players).map(id => { const s = E.stats(id), w = s.per.find(x => x.rid === rid) || { pts: 0, bonus: 0 }; return { id, pts: s.pts, once: Math.round((s.pts - w.pts - w.bonus) * 100) / 100, wk: s.weeks } }).filter(x => x.wk);
    const sr = (l, k) => { const o = l.slice().sort((a, b) => b[k] - a[k]), m = {}; o.forEach((x, i) => { m[x.id] = i && o[i - 1][k] === x[k] ? m[o[i - 1].id] : i + 1 }); return m };
    const simdi = sr(st, 'pts'), once = sr(st, 'once'), t = st.sort((a, b) => b.pts - a.pts).slice(0, 6).map(x => ({ id: x.id, puan: x.pts, rk: simdi[x.id], fark: once[x.id] - simdi[x.id] }));
    if (t.length >= 2) {
      const f = Math.round((t[0].puan - t[1].puan) * 100) / 100, zip = t.filter(x => x.fark >= 2).sort((a, b) => b.fark - a.fark)[0], yeni = t[0].fark > 0;
      ekle('genel', { tablo: t }, [
        B(`Genel sıralamada zirve ${yeni ? 'el değiştirdi, yeni lider' : 'değişmedi, lider yine'} ${ad(t[0].id)}.`),
        K(zip && zip.id !== t[0].id ? `${ad(zip.id)} ${sy(zip.fark)} basamak birden tırmandı, dikkat edin!` : f < 5 ? `${ad(t[1].id)} ensesinde, aradaki fark ${pu(f)} puan!` : `${ad(t[1].id)} takipte, ama ${pu(f)} puan fark var!`)]);
    }
  }

  // 9) kapanış
  const snr = v.sonraki;
  const yok = Object.keys(E.players).filter(id => !oyn.includes(id) && E.stats(id).weeks > 0).slice(0, 6); // eskiden oynayıp bu hafta kupon yapmayanlar da unutulmaz
  ekle('kapanis', { sonraki: snr ? { baslik: snr.title, etiket: snr.label } : null, N }, [
    yok.length ? K(`${adlarS(yok)}, bu hafta ${yok.length > 1 ? 'kuponlarınızı' : 'kuponunu'} göremedik. ${yok.length > 1 ? 'Özledik sizi' : 'Özledik seni'}!`) : null,
    B(snr ? `{${N + 1}.|${buyuk(sira(N + 1))}} hafta kuponu açık, ilk maçtan önce doldurmayı unutmayın!` : sec(['Yeni hafta çok yakında, gözünüz sitede olsun!', 'Yeni kupon yolda, hazır olun!'])),
    K(sec(['Şaka bir yana, hepinizi seviyoruz. En çok da birinciyi!', tema ? 'Kırılmaca yok, hepinizi seviyoruz. Şimdiden mutlu yıllar canlar!' : 'Kırılmaca yok canlar, hepinizi seviyoruz!', tema ? 'Haftaya görüşürüz, hepinize mutlu yıllar canlar!' : 'Haftaya görüşürüz, yine çok güleceğiz!', 'Bahane istemem, haftaya herkes kürsüye!']), { yakin: 1, yuz: 'mutlu' })]);

  const kisi = Object.fromEntries([...new Set([...oyn, ...S.flatMap(s => s.tip === 'genel' ? s.veri.tablo.map(x => x.id) : [])])].map(id => [id, { ad: E.nick(id), av: E.avOf(id), kit: E.kitColor(E.players[id]?.team), renk: E.col(id) }]));
  return { rid, N, baslik: r.title, etiket: r.label, tema, kisi, sahne: S };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const v = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  v.adlar = JSON.parse(fs.readFileSync(path.join(HERE, 'adlar.json'), 'utf8')); delete v.adlar._;
  const s = senaryo(v); fs.writeFileSync(process.argv[3], JSON.stringify(s));
  console.log(`senaryo: ${s.sahne.length} sahne, ${s.sahne.reduce((t, x) => t + x.soz.length, 0)} replik`);
}
