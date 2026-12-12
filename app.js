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
const kot = m => new Date(m.ko).getTime();
const started = m => !!m.res || Date.now() >= kot(m);
const clone = o => JSON.parse(JSON.stringify(o ?? {}));
const OPTS = ['1', 'X', '2'], OL = { '1': 'Ev', 'X': 'Beraberlik', '2': 'Deplasman' };
const AV = ['#0b6b3e', '#a90432', '#0a1f6b', '#222222', '#7a1a33', '#e85d04', '#6a4c93', '#1982c4'];
const FAV = ['Galatasaray', 'Fenerbahçe', 'Beşiktaş', 'Trabzonspor', 'Başakşehir', 'Göztepe', 'Samsunspor', 'Diğer'];
const LGC = { 'Süper Lig': '#e30a17', 'Premier Lig': '#5b2a86', 'La Liga': '#ee8707', 'Serie A': '#008fd7', 'Bundesliga': '#d20515', 'Ligue 1': '#1b2a4e', 'Şampiyonlar Ligi': '#0b1d63', 'Avrupa Ligi': '#f68e00', 'Konferans Ligi': '#16a34a' };
const TEAMS = [['galatasaray', '#a90432', '#fdb912'], ['fenerbah', '#0a1f6b', '#ffed00'], ['beşiktaş', '#111111', '#f2f2f2'], ['trabzon', '#7a1a33', '#6cace4'], ['başakşehir', '#f26522', '#13294b'], ['göztepe', '#ffd200', '#e30613'], ['samsun', '#e30613', '#f2f2f2'], ['eyüp', '#5b2d8e', '#f5d000'], ['gaziantep', '#d71920', '#111111'], ['inter', '#0068a8', '#111111'], ['manchester city', '#6cabdd', '#1c2c5b'], ['man city', '#6cabdd', '#1c2c5b'], ['manchester united', '#da291c', '#111111'], ['man utd', '#da291c', '#111111'], ['chelsea', '#034694', '#f2f2f2'], ['arsenal', '#ef0107', '#f2f2f2'], ['liverpool', '#c8102e', '#f2f2f2'], ['tottenham', '#132257', '#f2f2f2'], ['bournemouth', '#da291c', '#111111'], ['newcastle', '#241f20', '#f2f2f2'], ['aston villa', '#670e36', '#95bfe5'], ['barcelona', '#a50044', '#004d98'], ['real madrid', '#d9d9d9', '#febe10'], ['atlético', '#cb3524', '#f2f2f2'], ['atletico', '#cb3524', '#f2f2f2'], ['osasuna', '#d91a21', '#0a346f'], ['málaga', '#1a5cad', '#f2f2f2'], ['malaga', '#1a5cad', '#f2f2f2'], ['sevilla', '#d71a28', '#f2f2f2'], ['betis', '#00954c', '#f2f2f2'], ['athletic', '#ee2523', '#f2f2f2'], ['valencia', '#f18e00', '#f2f2f2'], ['bayern', '#dc052d', '#f2f2f2'], ['dortmund', '#fde100', '#111111'], ['leverkusen', '#e32221', '#111111'], ['hoffenheim', '#1c63b7', '#f2f2f2'], ['milan', '#fb090b', '#111111'], ['napoli', '#12a0d7', '#f2f2f2'], ['lazio', '#87d8f7', '#f2f2f2'], ['roma', '#8e1f2f', '#f0bc42'], ['juventus', '#111111', '#f2f2f2'], ['psg', '#004170', '#da291c'], ['paris', '#004170', '#da291c'], ['marseille', '#2faee0', '#f2f2f2']];
const tc = name => { const n = String(name || '').toLocaleLowerCase('tr'); const t = TEAMS.find(x => n.includes(x[0])); if (t) return [t[1], t[2]]; let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) % 360; return [`hsl(${h} 55% 36%)`, `hsl(${(h + 40) % 360} 60% 72%)`] };
const ini = name => { const w = String(name || '?').replace(/\b(FK|FC|SK|CF|AC|AS|SSC|TSG|SC)\b/g, '').trim().split(/\s+/).filter(Boolean); if (!w.length) return '?'; return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 3)).toLocaleUpperCase('tr') };
const crest = name => { const [a, b] = tc(name); return `<span class="cr" style="--a:${a};--b:${b}" aria-hidden="true">${esc(ini(name))}</span>` };
const AUTHERR = { 'auth/email-already-in-use': 'Bu e-postayla zaten üyelik var. "Giriş yap"ı dene.', 'auth/invalid-email': 'E-posta adresi geçersiz görünüyor.', 'auth/weak-password': 'Şifre en az 6 karakter olmalı.', 'auth/invalid-credential': 'E-posta ya da şifre yanlış.', 'auth/wrong-password': 'E-posta ya da şifre yanlış.', 'auth/user-not-found': 'Bu e-postayla üyelik yok. "Üye ol"u dene.', 'auth/too-many-requests': 'Çok fazla deneme oldu, birkaç dakika sonra tekrar dene.', 'auth/popup-closed-by-user': 'Google penceresi kapandı, tekrar dene.', 'auth/cancelled-popup-request': 'Google penceresi kapandı, tekrar dene.', 'auth/network-request-failed': 'İnternet bağlantısı yok gibi görünüyor.', 'auth/unauthorized-domain': 'Bu site adresi Firebase\'de henüz izinli değil. Kuruluma haber ver.', 'auth/operation-not-allowed': 'Bu giriş yöntemi Firebase\'de açılmamış. Kuruluma haber ver.' };
const aerr = e => AUTHERR[e?.code] || 'Bir sorun oldu, tekrar dene.';

let fb = null, auth = null, fs = null, user = null, uid = null, owner = false, authState = 'loading';
let base = {}, current = null, cfg = {}, rounds = {}, players = {}, picks = {};
const got = { rounds: false, players: false, picks: false };
let view = null, picked = false, mine = {}, ready = false, saving = false, again = false, tmr = null;
let tab = 'kupon', lbMode = 'w', prof = null, skip = false, aMode = 'up', edId = null, unsubs = [];

let toastT;
const toast = t => { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true }, 3800) };
const ast = t => { $('#ast').textContent = t };

function merge() {
  const o = {};
  for (const [rid, r] of Object.entries(base)) {
    const fx = cfg.fix?.[rid] || {};
    o[rid] = { ...r, prizes: cfg.prizes?.[rid] || r.prizes || cfg.prizesDefault || [], matches: (r.matches || []).map(m => fx[m.id] ? { ...m, res: fx[m.id].res || null, score: fx[m.id].score ?? m.score, fixed: true } : m) };
  }
  rounds = o;
}
const curId = () => { const ids = Object.keys(rounds).sort(); return current && rounds[current] ? current : (ids[ids.length - 1] || null) };
const pickOf = (id, rid) => id === uid ? (mine[rid] || {}) : (picks[id]?.r?.[rid] || {});
const score = (r, p) => { let pts = 0, ok = 0, done = 0; for (const m of r?.matches || []) { if (!m.res) continue; done++; if (p && p[m.id] === m.res) { ok++; pts += +(m.o?.[m.res]) || 0 } } return { pts: Math.round(pts * 100) / 100, ok, done } };
const pl = id => players[id] || {};
const nick = id => pl(id).nick || 'Oyuncu';
const col = id => AV.includes(pl(id).color) ? pl(id).color : AV[0];
const avatar = (id, s) => `<span class="av" style="width:${s}px;height:${s}px;background:${col(id)};font-size:${Math.round(s * .46)}px" aria-hidden="true">${esc(nick(id).slice(0, 1).toLocaleUpperCase('tr'))}</span>`;
const isReg = () => !!(uid && players[uid]);
const allDone = r => (r?.matches || []).length > 0 && (r.matches || []).every(m => m.res);
const weekRows = rid => { const r = rounds[rid]; return Object.keys(players).map(id => { const s = score(r, pickOf(id, rid)); return { id, pts: s.pts, ok: s.ok, done: s.done } }).sort((a, b) => b.pts - a.pts || b.ok - a.ok) };
const winnerOf = rid => { if (!allDone(rounds[rid])) return null; const w = weekRows(rid)[0]; return w && w.pts > 0 ? w.id : null };
function stats(id) {
  let pts = 0, ok = 0, done = 0, best = null, weeks = 0, wins = 0; const per = [];
  for (const rid of Object.keys(rounds).sort()) {
    const r = rounds[rid], p = pickOf(id, rid); let any = false, wp = 0;
    for (const m of r.matches || []) { const v = p[m.id]; if (v) any = true; if (!m.res || !v) continue; done++; if (v === m.res) { ok++; const o = +m.o?.[v] || 0; wp += o; if (!best || o > best.o) best = { o, m } } }
    wp = Math.round(wp * 100) / 100; pts += wp; if (any) weeks++; per.push({ rid, pts: wp }); if (winnerOf(rid) === id) wins++;
  }
  return { pts: Math.round(pts * 100) / 100, ok, done, best, weeks, wins, per };
}
const showW = () => skip ? false : (authState !== 'in' || (got.players && !players[uid]));

function cdText() {
  const r = rounds[view]; const nx = (r?.matches || []).filter(m => !started(m)).sort((a, b) => kot(a) - kot(b))[0];
  if (!nx) return ['Hafta durumu', r ? (allDone(r) ? 'Tamamlandı' : 'Maçlar sürüyor') : '—'];
  let s = Math.max(0, Math.floor((kot(nx) - Date.now()) / 1000)); const d = Math.floor(s / 86400); s %= 86400; const h = Math.floor(s / 3600); s %= 3600; const mi = Math.floor(s / 60), se = s % 60;
  return ['Sıradaki maça', d ? `${d} g ${h} sa` : h ? `${h} sa ${mi} dk` : `${mi} dk ${String(se).padStart(2, '0')} sn`];
}
function tick() { const [a, b] = cdText(); $('#cdl').textContent = a; $('#cd').textContent = b }

function weekOpts(sel) { const ids = Object.keys(rounds).sort().reverse(); sel.innerHTML = ids.map(id => `<option value="${esc(id)}"${id === view ? ' selected' : ''}>${esc(rounds[id].title || id)}${id === curId() ? ' · bu hafta' : ''}</option>`).join(''); sel.hidden = ids.length < 2 }

function renderTop() {
  const w = $('#who');
  if (isReg()) { w.className = 'who'; w.innerHTML = `${avatar(uid, 32)}<span>${esc(nick(uid))}</span>` }
  else { w.className = 'who plain'; w.textContent = authState === 'loading' ? 'Bağlanıyor…' : authState === 'in' ? 'Profil oluştur' : 'Giriş yap' }
  $('[data-t=yonetim]').hidden = !owner;
}

function renderWelcome() {
  $('#nocfg').hidden = !!firebaseConfig;
  $('#authBox').hidden = !firebaseConfig || authState !== 'out';
  $('#profBox').hidden = authState !== 'in';
  $$('.aseg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.a === aMode));
  $('#abtn').textContent = aMode === 'up' ? 'Üye ol' : 'Giriş yap';
  $('#pass').autocomplete = aMode === 'up' ? 'new-password' : 'current-password';
  $('#forgot').hidden = aMode !== 'in';
  $('#gbtn').hidden = !GOOGLE_ON; $('.or').hidden = !GOOGLE_ON;
}

function renderKupon() {
  const L = $('#list'), r = rounds[view];
  weekOpts($('#rsel'));
  const note = $('#note');
  note.hidden = isReg() || authState === 'loading';
  note.querySelector('span').textContent = authState === 'in' ? 'Tahmin yapmak için profilini oluştur.' : 'Tahmin yapmak için üye ol ya da giriş yap.';
  if (!r) { L.innerHTML = `<div class="empty">${got.rounds ? 'Henüz kupon yok. Yeni hafta yakında burada.' : 'Maçlar yükleniyor…'}</div>`; return }
  $('#rt').textContent = r.title || 'Kupon';
  const ms = (r.matches || []).slice().sort((a, b) => kot(a) - kot(b));
  const my = mine[view] || {}, n = ms.filter(m => my[m.id]).length;
  const maxp = ms.reduce((s, m) => s + (my[m.id] && !(m.res && m.res !== my[m.id]) ? (+m.o?.[my[m.id]] || 0) : 0), 0);
  const sc = score(r, my);
  $('#rl').textContent = `${r.label || ''}${r.label ? ' · ' : ''}${ms.length} maç`;
  $('#pbar').style.width = (ms.length ? n / ms.length * 100 : 0) + '%';
  $('#pst').innerHTML = isReg() ? `<span>Tahmin <b>${n}/${ms.length}</b></span><span>Şu an <b>${num(sc.pts)}</b> puan</span><span>Hepsi tutarsa <b>${num(maxp)}</b></span>` : `<span>${ms.filter(m => !started(m)).length} maç tahmine açık</span>`;
  const locked = !isReg() || !ready;
  $('#fav').disabled = $('#clr').disabled = locked;
  let last = '', html = '';
  for (const m of ms) {
    const d = dayOf(m.ko); if (d !== last) { if (last) html += '</div>'; html += `<h3 class="dayh">${esc(d)}</h3><div class="ms">`; last = d }
    const go = started(m), pk = my[m.id], lock = go || locked;
    const status = m.res ? ['done', 'Bitti'] : m.score === 'Ertelendi' ? ['done', 'Ertelendi'] : go ? ['live', 'Oynanıyor'] : ['', 'Açık'];
    const btns = OPTS.map(o => {
      const c = []; if (pk === o) c.push('sel'); if (m.res === o) c.push('win'); if (m.res && pk === o && m.res !== o) c.push('lose');
      return `<button type="button" class="${c.join(' ')}" data-m="${esc(m.id)}" data-o="${o}"${lock ? ' disabled' : ''} aria-pressed="${pk === o}" aria-label="${o} ${OL[o]}, oran ${num(m.o?.[o])}"><small>${o} · ${OL[o]}</small><span>${num(m.o?.[o])}</span></button>`
    }).join('');
    let foot = ''; const who = Object.keys(players).filter(id => pickOf(id, view)[m.id]);
    if (go) {
      const c = { '1': 0, 'X': 0, '2': 0 }; for (const id of who) c[pickOf(id, view)[m.id]]++; const t = who.length || 1;
      const pc = o => Math.round(c[o] / t * 100);
      const res = pk && m.res ? (pk === m.res ? `<span class="res ok">Bildin, +${num(m.o?.[m.res])} puan</span>` : '<span class="res no">Bu sefer olmadı</span>') : (pk || !isReg() ? '' : '<span class="res">Tahmin yapmadın</span>');
      foot = `<div class="pop"><div class="bar">${who.length ? OPTS.map(o => `<i style="width:${pc(o)}%"></i>`).join('') : ''}</div><div class="pl"><span>1 · %${who.length ? pc('1') : 0}</span><span>X · %${who.length ? pc('X') : 0}</span><span>2 · %${who.length ? pc('2') : 0}</span><span>${who.length} kişi</span>${res}</div></div>`;
    } else foot = `<div class="pop"><div class="pl"><span>${who.length} arkadaşın tahmin yaptı · dağılım maç başlayınca açılır</span></div></div>`;
    html += `<article class="m"><div class="mh"><span class="lg" style="--lc:${LGC[m.lg] || 'var(--pitch)'}">${esc(m.lg)}</span><span>${esc(hm(m.ko))}</span><span class="st ${status[0]}">${status[1]}</span></div><div class="mm"><div class="t">${crest(m.home)}<span>${esc(m.home)}</span></div><div class="vs${m.score && m.score !== 'Ertelendi' ? ' sc' : ''}">${m.score && m.score !== 'Ertelendi' ? esc(m.score) : '–'}</div><div class="t r"><span>${esc(m.away)}</span>${crest(m.away)}</div></div><div class="op">${btns}</div>${foot}</article>`;
  }
  L.innerHTML = html + (last ? '</div>' : '');
  tick();
}

function renderLB() {
  $$('.seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === lbMode));
  $('#lbt').hidden = lbMode !== 'w'; weekOpts($('#lsel'));
  let rows;
  if (lbMode === 'w') {
    rows = weekRows(view).map(x => ({ ...x, sub: `${x.ok}/${x.done} doğru` }));
    const pr = rounds[view]?.prizes || [];
    $('#prz').hidden = false;
    $('#prz').innerHTML = [0, 1, 2].map(i => `<div class="pz"><span class="md g${i + 1}">${i + 1}</span><span>${esc(pr[i] || 'Ödül yakında')}</span></div>`).join('');
  } else {
    rows = Object.keys(players).map(id => { const s = stats(id); return { id, pts: s.pts, ok: s.ok, sub: `${s.ok} doğru · ${s.wins} haftalık birincilik` } }).sort((a, b) => b.pts - a.pts || b.ok - a.ok);
    $('#prz').hidden = true;
  }
  const top = rows.filter(x => x.pts > 0).slice(0, 3);
  $('#pod').hidden = !top.length;
  $('#pod').innerHTML = [1, 0, 2].map(i => { const x = top[i]; if (!x) return '<div></div>'; return `<div class="pc p${i + 1}">${avatar(x.id, i ? 48 : 60)}<span class="nm">${esc(nick(x.id))}</span><span class="pp">${num(x.pts)}</span><div class="blk">${i + 1}</div></div>` }).join('');
  $('#lb').innerHTML = authState !== 'in' ? '<p class="mut" style="padding:16px;margin:0">Sıralamayı görmek için giriş yap.</p>' : rows.length ? rows.map((x, i) => `<button type="button" class="row${x.id === uid ? ' me-row' : ''}" data-u="${esc(x.id)}"><span class="rk">${i + 1}</span>${avatar(x.id, 36)}<span class="nk">${esc(nick(x.id))}<small>${esc(pl(x.id).team || '')}</small></span><span class="ok">${esc(x.sub)}</span><span class="pt">${num(x.pts)}</span></button>`).join('') : '<p class="mut" style="padding:16px;margin:0">Henüz katılan yok. İlk sen ol.</p>';
}

function renderWeeks() {
  const ids = Object.keys(rounds).sort().reverse();
  $('#wks').innerHTML = ids.length ? ids.map(id => {
    const r = rounds[id], ms = r.matches || [], dn = ms.filter(m => m.res).length, w = winnerOf(id), me = isReg() ? score(r, pickOf(uid, id)).pts : null;
    const stt = id === curId() ? (dn === ms.length && ms.length ? 'Tamamlandı' : 'Bu hafta') : (dn === ms.length ? 'Tamamlandı' : `${dn}/${ms.length} sonuçlandı`);
    return `<div class="wc"><div class="tg"><span>${esc(r.label || '')}</span><span>${esc(stt)}</span></div><h3>${esc(r.title || id)}</h3><div class="bar"><i style="width:${ms.length ? dn / ms.length * 100 : 0}%"></i></div><div class="kv"><span class="mut">Birinci</span><b>${w ? esc(nick(w)) : '—'}</b></div>${me != null ? `<div class="kv"><span class="mut">Senin puanın</span><b>${num(me)}</b></div>` : ''}<button type="button" class="ghost" data-w="${esc(id)}">Kuponu aç</button></div>`
  }).join('') : '<div class="empty">Henüz hafta yok.</div>';
}

function renderProfile() {
  const id = prof && players[prof] ? prof : (isReg() ? uid : null);
  if (!id) { $('#pfh').innerHTML = `<div class="empty">Profilin oyuna katılınca burada oluşur.<br><br><button type="button" class="btn" data-join>${authState === 'in' ? 'Profilini oluştur' : 'Üye ol / Giriş yap'}</button></div>`; $('#pfb').innerHTML = ''; $('#edf').hidden = true; return }
  const s = stats(id), p = pl(id), self = id === uid;
  const since = p.joined?.toDate ? p.joined.toDate() : (typeof p.joined === 'number' ? new Date(p.joined) : null);
  $('#pfh').innerHTML = `<div class="pf">${avatar(id, 72)}<div><h2>${esc(nick(id))}</h2><span class="mut">${esc(p.team || 'Takım seçilmedi')}${since ? ' · ' + esc(since.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ })) + ' tarihinden beri' : ''}</span></div><span class="sp"></span>${self ? '<button type="button" class="ghost" id="eopen">Profilini düzenle</button><button type="button" class="ghost" data-out>Çıkış yap</button>' : `<button type="button" class="ghost" data-me>Kendi profilim</button>`}</div>`;
  const max = Math.max(1, ...s.per.map(x => x.pts));
  const r = rounds[view], ms = (r?.matches || []).slice().sort((a, b) => kot(a) - kot(b)), pk = pickOf(id, view);
  $('#pfb').innerHTML = `<div class="tiles">
<div class="tile"><small>Toplam puan</small><b>${num(s.pts)}</b></div>
<div class="tile"><small>İsabet</small><b>%${s.done ? Math.round(s.ok / s.done * 100) : 0}</b><span>${s.ok}/${s.done} maç</span></div>
<div class="tile"><small>En büyük sürpriz</small><b>${s.best ? num(s.best.o) : '—'}</b><span>${s.best ? esc(s.best.m.home + ' – ' + s.best.m.away) : 'Henüz yok'}</span></div>
<div class="tile"><small>Haftalık birincilik</small><b>${s.wins}</b></div>
<div class="tile"><small>Oynadığı hafta</small><b>${s.weeks}</b></div>
</div>
<h3 class="h3">Hafta hafta puan</h3>
<div class="wb">${s.per.length ? s.per.map(x => `<div class="wbr"><span>${esc(rounds[x.rid]?.title || x.rid)}</span><div class="bar"><i style="width:${x.pts / max * 100}%"></i></div><b>${num(x.pts)}</b></div>`).join('') : '<p class="mut">Henüz hafta yok.</p>'}</div>
<h3 class="h3">${esc(r?.title || 'Bu hafta')} tahminleri</h3>
<div class="hist">${ms.map(m => {
    const v = pk[m.id], show = self || started(m); const cls = !v || !show ? '' : m.res ? (v === m.res ? 'ok' : 'no') : 'sel';
    return `<div class="hr"><span><b>${esc(m.home)} – ${esc(m.away)}</b><br><span class="mut">${esc(m.score || hm(m.ko))}${m.res ? ' · sonuç ' + esc(m.res) : ''}</span></span><span class="mut">${show && v && m.res === v ? '+' + num(m.o?.[v]) : ''}</span><span class="pk ${cls}">${show ? (v ? esc(v) : '–') : '?'}</span></div>`
  }).join('') || '<p class="mut" style="padding:14px;margin:0">Maç yok.</p>'}</div>`;
}

function applyTab() {
  const w = showW();
  $('#welcome').hidden = !w; $('#main').hidden = w; $('#tabs').hidden = w;
  if (tab === 'yonetim' && !owner) tab = 'kupon';
  $$('[data-p]').forEach(s => { s.hidden = s.dataset.p !== tab });
  $$('#tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.t === tab ? 'page' : 'false'));
}

function render() { renderTop(); renderWelcome(); renderKupon(); renderLB(); renderWeeks(); renderProfile(); applyTab() }

const TABS = ['kupon', 'siralama', 'haftalar', 'profil', 'kurallar', 'yonetim'];
function go(t) { tab = TABS.includes(t) ? t : 'kupon'; if (location.hash.slice(1) !== tab) location.hash = tab; if (tab === 'yonetim') drawEd(); applyTab(); window.scrollTo(0, 0) }
window.addEventListener('hashchange', () => { const t = location.hash.slice(1); if (t !== tab) go(t) });
$('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; if (b.dataset.t === 'profil') { prof = uid; renderProfile() } go(b.dataset.t) });
$('#home').addEventListener('click', () => { if (!showW()) go('kupon') });
$('#who').addEventListener('click', () => { if (isReg()) { prof = uid; render(); go('profil') } else { skip = false; render() } });
$('#peek').addEventListener('click', () => { skip = true; render(); go('kupon') });
$('#tojoin').addEventListener('click', () => { skip = false; render() });
document.addEventListener('click', async e => {
  if (e.target.closest('[data-out]')) { try { await fb.auth.signOut(auth) } catch { } skip = false; return }
  if (e.target.closest('[data-join]')) { skip = false; render(); return }
  if (e.target.closest('[data-me]')) { prof = uid; render(); return }
  const u = e.target.closest('[data-u]'); if (u) { prof = u.dataset.u; render(); go('profil'); return }
  const w = e.target.closest('[data-w]'); if (w) { view = w.dataset.w; picked = true; render(); go('kupon') }
});
$('.seg').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { lbMode = b.dataset.s; renderLB() } });
const pickWeek = e => { view = e.target.value; picked = true; render() };
$('#rsel').addEventListener('change', pickWeek); $('#lsel').addEventListener('change', pickWeek);

function fillSel(sel, val) { sel.innerHTML = FAV.map(t => `<option${t === val ? ' selected' : ''}>${t}</option>`).join('') }
function fillSw(box, name, val) { box.innerHTML = AV.map((c, i) => `<input type="radio" name="${name}" id="${name}${i}" value="${c}"${c === val ? ' checked' : ''}><label for="${name}${i}" style="background:${c}" aria-label="Renk ${i + 1}"></label>`).join('') }
fillSel($('#team'), 'Galatasaray'); fillSw($('#sw'), 'av', AV[0]);

/* ---------- tahmin kaydı ---------- */
async function save() {
  if (saving) { again = true; return }
  saving = true; again = false;
  try { await fb.fs.setDoc(fb.fs.doc(fs, 'picks', uid), { r: mine, at: fb.fs.serverTimestamp() }); toast('Tahminlerin kaydedildi.') }
  catch (e) { toast(e?.code === 'permission-denied' ? 'Kaydetme izni yok. Tekrar giriş yapmayı dene.' : 'Kaydedilemedi, birazdan tekrar dene.') }
  saving = false; if (again) save();
}
const queue = () => { render(); clearTimeout(tmr); tmr = setTimeout(() => { tmr = null; save() }, 600) };

$('#list').addEventListener('click', e => {
  const b = e.target.closest('button[data-m]'); if (!b || b.disabled) return;
  const m = (rounds[view]?.matches || []).find(x => x.id === b.dataset.m); if (!m || started(m)) return;
  const w = { ...(mine[view] || {}) };
  if (w[m.id] === b.dataset.o) delete w[m.id]; else w[m.id] = b.dataset.o;
  mine = { ...mine, [view]: w }; queue();
});
$('#fav').addEventListener('click', () => {
  const w = { ...(mine[view] || {}) }; let n = 0;
  for (const m of rounds[view]?.matches || []) { if (started(m) || w[m.id]) continue; w[m.id] = OPTS.slice().sort((a, b) => (+m.o?.[a] || 99) - (+m.o?.[b] || 99))[0]; n++ }
  if (!n) { toast('Boş açık maç kalmadı.'); return }
  mine = { ...mine, [view]: w }; queue(); toast(`${n} maç favoriyle dolduruldu.`);
});
$('#clr').addEventListener('click', () => {
  const w = { ...(mine[view] || {}) }; let n = 0;
  for (const m of rounds[view]?.matches || []) { if (!started(m) && w[m.id]) { delete w[m.id]; n++ } }
  if (!n) { toast('Temizlenecek açık tahmin yok.'); return }
  mine = { ...mine, [view]: w }; queue(); toast(`${n} açık tahmin temizlendi.`);
});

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
$('#forgot').addEventListener('click', async () => {
  const em = $('#email').value.trim(); if (!em) { $('#amsg').textContent = 'Önce e-posta adresini yaz.'; return }
  try { await fb.auth.sendPasswordResetEmail(auth, em); $('#amsg').textContent = 'Şifre sıfırlama bağlantısı e-postana gönderildi.' } catch (err) { $('#amsg').textContent = aerr(err) }
});

const nickTaken = v => Object.entries(players).some(([id, p]) => id !== uid && String(p.nick || '').toLocaleLowerCase('tr') === v.toLocaleLowerCase('tr'));
async function saveProfile(v, team, color, msg) {
  v = v.trim().replace(/\s+/g, ' ');
  if (v.length < 2) { msg('Takma ad en az 2 harf olmalı.'); return false }
  if (nickTaken(v)) { msg('Bu takma ad alınmış, başka bir tane dene.'); return false }
  if (!uid) { msg('Önce giriş yap.'); return false }
  try {
    await fb.fs.setDoc(fb.fs.doc(fs, 'players', uid), { nick: v, team: FAV.includes(team) ? team : 'Diğer', color: AV.includes(color) ? color : AV[0], joined: players[uid]?.joined || fb.fs.serverTimestamp() });
    return true;
  } catch (err) { msg(err?.code === 'permission-denied' ? 'Kayıt izni yok. Çıkış yapıp tekrar gir.' : 'Kayıt olmadı, tekrar dene.'); return false }
}
$('#join').addEventListener('submit', async e => {
  e.preventDefault(); const m = t => { $('#welmsg').textContent = t };
  const n = $('#nick').value.trim();
  if (await saveProfile(n, $('#team').value, document.querySelector('input[name=av]:checked')?.value, m)) { tab = 'kupon'; toast(`Hoş geldin ${n}! Şimdi kupondaki maçları seç.`) }
});
document.addEventListener('click', e => {
  if (!e.target.closest('#eopen')) return;
  const p = pl(uid); $('#enick').value = p.nick || ''; fillSel($('#eteam'), p.team); fillSw($('#esw'), 'eav', col(uid)); $('#edf').hidden = false; $('#enick').focus();
});
$('#ecan').addEventListener('click', () => { $('#edf').hidden = true });
$('#edf').addEventListener('submit', async e => {
  e.preventDefault();
  if (await saveProfile($('#enick').value, $('#eteam').value, document.querySelector('input[name=eav]:checked')?.value, toast)) { $('#edf').hidden = true; toast('Profilin güncellendi.') }
});

/* ---------- yönetim: ödüller ve sonuç düzeltme ---------- */
function drawEd() {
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

/* ---------- veri ---------- */
async function loadRounds() {
  try {
    const r = await fetch('data/rounds.json?v=' + Math.floor(Date.now() / 120000), { cache: 'no-store' });
    if (!r.ok) throw 0;
    const j = await r.json(); base = j.rounds || {}; current = j.current || null; got.rounds = true;
    merge(); if (!picked || !rounds[view]) view = curId(); render(); if (tab === 'yonetim') drawEd();
  } catch { if (!got.rounds) $('#rl').textContent = 'Maçlar yüklenemedi, birazdan tekrar denenecek.' }
}

function listen() {
  const f = fb.fs, fail = () => toast('Veriye ulaşılamadı. Sayfayı yenilemeyi dene.');
  unsubs.push(f.onSnapshot(f.collection(fs, 'players'), s => { const o = {}; s.forEach(d => { o[d.id] = d.data() }); players = o; if (!s.metadata.fromCache) got.players = true; render() }, fail));
  unsubs.push(f.onSnapshot(f.collection(fs, 'picks'), s => {
    const o = {}; s.forEach(d => { o[d.id] = d.data() }); picks = o;
    if (!s.metadata.fromCache) { got.picks = true; if (!tmr && !saving) mine = clone(picks[uid]?.r); ready = true }
    render();
  }, fail));
  unsubs.push(f.onSnapshot(f.doc(fs, 'config', 'main'), s => { cfg = s.exists() ? s.data() : {}; merge(); render(); if (tab === 'yonetim') drawEd() }, () => { }));
}
function stop() { unsubs.forEach(u => u()); unsubs = []; players = {}; picks = {}; cfg = {}; mine = {}; ready = false; got.players = got.picks = false; merge() }

async function boot() {
  tab = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'kupon';
  render();
  loadRounds(); setInterval(loadRounds, 120000);
  if (!firebaseConfig) { authState = 'out'; render(); return }
  try {
    const [app, a, f] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')]);
    fb = { app, auth: a, fs: f };
    const fa = app.initializeApp(firebaseConfig);
    auth = a.getAuth(fa); a.useDeviceLanguage(auth);
    fs = f.getFirestore(fa);
  } catch { authState = 'out'; toast('Bağlantı kurulamadı. Sayfayı yenilemeyi dene.'); render(); return }
  fb.auth.getRedirectResult(auth).catch(err => { $('#amsg').textContent = aerr(err) });
  fb.auth.onAuthStateChanged(auth, u => {
    stop();
    user = u; uid = u?.uid || null; owner = !!(u?.email && ADMIN_EMAIL && u.email.toLowerCase() === ADMIN_EMAIL.toLowerCase());
    authState = u ? 'in' : 'out';
    if (u) { listen(); if (!$('#nick').value && u.displayName) $('#nick').value = u.displayName.split(' ')[0].slice(0, 20) }
    render();
  });
}
boot();
setInterval(tick, 1000);
setInterval(() => { if (rounds[view] && !document.activeElement?.closest?.('form,#ed,#apz')) render() }, 30000);
