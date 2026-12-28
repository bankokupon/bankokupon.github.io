#!/usr/bin/env python3
"""Banko push bildirimleri (Firebase Cloud Messaging).

GitHub Actions'ta çalışır; FIREBASE_SA sırrı (Firebase hizmet hesabı JSON'u) yoksa hiçbir şey yapmaz.
  python3 tools/push.py    -> kilit saatlerini yazar, hatırlatma / yeni hafta / hafta bitti / sohbet bildirimlerini yollar
live.py ayrıca goal() ile gol bildirimlerini yollar.

Firestore:
  push/{uid}      = { t: [FCM anahtarları] }      (site yazar)
  locks/{hafta}   = { at, bt }                     (kupon kilidi; burada ve yönetici sitesinde yazılır)
  pushlog/state   = { sent: {anahtar: zaman} }     (aynı bildirim iki kez gitmesin)
"""
import json, os, subprocess, sys, time, urllib.request, urllib.error, urllib.parse
from datetime import datetime, timezone, timedelta
from zoneinfo import ZoneInfo

TR = ZoneInfo('Europe/Istanbul')
SITE = 'https://bankokupon.github.io/'
_creds = None
_proj = None


def enabled():
    return bool(os.environ.get('FIREBASE_SA', '').strip())


def token():
    global _creds, _proj
    if _creds is None:
        from google.oauth2 import service_account
        info = json.loads(os.environ['FIREBASE_SA'])
        _proj = info['project_id']
        _creds = service_account.Credentials.from_service_account_info(
            info, scopes=['https://www.googleapis.com/auth/datastore', 'https://www.googleapis.com/auth/firebase.messaging'])
    if not _creds.valid:
        import google.auth.transport.requests
        _creds.refresh(google.auth.transport.requests.Request())
    return _creds.token


def http(method, url, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers={'Authorization': 'Bearer ' + token(), 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read() or b'{}')
        except Exception:
            return e.code, {}


# ---------- Firestore REST ----------
def base():
    token()
    return f'https://firestore.googleapis.com/v1/projects/{_proj}/databases/(default)/documents'


def dec(v):
    if 'stringValue' in v: return v['stringValue']
    if 'integerValue' in v: return int(v['integerValue'])
    if 'doubleValue' in v: return v['doubleValue']
    if 'booleanValue' in v: return v['booleanValue']
    if 'nullValue' in v: return None
    if 'timestampValue' in v: return datetime.fromisoformat(v['timestampValue'].replace('Z', '+00:00'))
    if 'mapValue' in v: return {k: dec(x) for k, x in v['mapValue'].get('fields', {}).items()}
    if 'arrayValue' in v: return [dec(x) for x in v['arrayValue'].get('values', [])]
    return None


def enc(v):
    if v is None: return {'nullValue': None}
    if isinstance(v, bool): return {'booleanValue': v}
    if isinstance(v, int): return {'integerValue': str(v)}
    if isinstance(v, float): return {'doubleValue': v}
    if isinstance(v, str): return {'stringValue': v}
    if isinstance(v, datetime): return {'timestampValue': v.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.%fZ')}
    if isinstance(v, dict): return {'mapValue': {'fields': {k: enc(x) for k, x in v.items()}}}
    if isinstance(v, (list, tuple)): return {'arrayValue': {'values': [enc(x) for x in v]}}
    return {'stringValue': str(v)}


def get_doc(path):
    st, j = http('GET', base() + '/' + path)
    if st == 404: return None
    if st != 200: raise RuntimeError(f'Firestore {path}: {st} {j}')
    return {k: dec(x) for k, x in j.get('fields', {}).items()}


def list_docs(path):
    out, tok = {}, None
    while True:
        q = '?pageSize=300' + ('&pageToken=' + urllib.parse.quote(tok) if tok else '')
        st, j = http('GET', base() + '/' + path + q)
        if st == 404: return out
        if st != 200: raise RuntimeError(f'Firestore {path}: {st} {j}')
        for d in j.get('documents', []):
            out[d['name'].rsplit('/', 1)[1]] = {k: dec(x) for k, x in d.get('fields', {}).items()}
        tok = j.get('nextPageToken')
        if not tok: return out


def set_doc(path, data, fields=None):
    q = ''.join(('&' if i else '?') + 'updateMask.fieldPaths=' + urllib.parse.quote(f) for i, f in enumerate(fields)) if fields else ''
    st, j = http('PATCH', base() + '/' + path + q, {'fields': {k: enc(x) for k, x in data.items()}})
    if st != 200: raise RuntimeError(f'Firestore yazma {path}: {st} {j}')


# ---------- veriler ----------
def rounds():
    try:
        subprocess.run(['git', 'fetch', '-q', 'origin', 'main'], check=True, capture_output=True)
        return json.loads(subprocess.run(['git', 'show', 'FETCH_HEAD:data/rounds.json'], check=True, capture_output=True, text=True).stdout).get('rounds', {})
    except Exception:
        with open(os.path.join(os.path.dirname(__file__), '..', 'data', 'rounds.json'), encoding='utf-8') as f:
            return json.load(f).get('rounds', {})


def ko(m):
    return datetime.fromisoformat(m['ko'])


def lock_at(r):
    t = [ko(m) for m in r.get('matches', []) if not m.get('bonus')]
    return min(t) if t else None


def bonus_at(r):
    t = [ko(m) for m in r.get('matches', []) if m.get('bonus')]
    return min(t) if t else None


def week_done(r):
    ms = r.get('matches', [])
    if not ms or not all(m.get('res') or m.get('score') == 'Ertelendi' for m in ms): return False
    # ilk yarı skoru eksikse ilk yarı tahminleri daha sonuçlanmamıştır: en çok 36 saat bekle
    eksik = any(m.get('res') and 'İY1' in m.get('o', {}) and not m.get('ht') for m in ms)
    return not eksik or datetime.now(timezone.utc) > max(ko(m) for m in ms) + timedelta(hours=36)


def when(dt):
    d = dt.astimezone(TR)
    gun = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'][d.weekday()]
    return f"{gun} {d.strftime('%H:%M')}"


def when_de(dt):
    """Okunuşa göre ek: 'Cumartesi 15:30'da', 'Cuma 20:00'de'."""
    d = dt.astimezone(TR); n = d.minute or d.hour
    ek = 'da' if n == 0 else {1: 'de', 2: 'de', 3: 'te', 4: 'te', 5: 'te', 6: 'da', 7: 'de', 8: 'de', 9: 'da'}[n % 10] if n % 10 else {1: 'da', 2: 'de', 3: 'da', 4: 'ta', 5: 'de'}[n // 10]
    return f"{when(dt)}'{ek}"


TWIN = {'X&Ü3.5': 'X&Ü2.5', 'X&A3.5': 'X&A2.5', 'Ü5.5': 'TG6+'}  # aynı sonucun iki adı (app.js ile aynı)


def picks_of(rid, r):
    """Haftanın tahminleri: {uid: {maç: seçim}} (yeni düzen + eski arşiv)."""
    bon = {m['id'] for m in r.get('matches', []) if m.get('bonus')}
    out = {}
    for uid, d in list_docs('picks').items():
        w = (d.get('r') or {}).get(rid) or {}
        if w: out[uid] = dict(w)
    for part in ('u', 'b'):
        for uid, d in list_docs(f'kp/{rid}/{part}').items():
            x = out.setdefault(uid, {})
            for k in [k for k in x if (k in bon) == (part == 'b')]: del x[k]
            x.update({k: v for k, v in (d.get('r') or {}).items() if (k in bon) == (part == 'b')})
    od = {m['id']: m.get('o') or {} for m in r.get('matches', [])}
    return {u: {k: TWIN[v] if v in TWIN and TWIN[v] in od.get(k, {}) else v for k, v in x.items()} for u, x in out.items()}


_tok_cache = (0, {})
def tokens():
    global _tok_cache
    if time.time() - _tok_cache[0] > 300:
        _tok_cache = (time.time(), {uid: [t for t in (d.get('t') or []) if t] for uid, d in list_docs('push').items()})
    return _tok_cache[1]


def send(uid, title, body, url='./', tag=None):
    """Bir oyuncunun bütün cihazlarına yollar; geçersiz anahtarları siler."""
    toks = tokens().get(uid) or []
    bad, n = [], 0
    for t in toks:
        msg = {'message': {'token': t, 'data': {'title': title, 'body': body, 'url': url, **({'tag': tag} if tag else {})},
                           'webpush': {'headers': {'Urgency': 'high', 'TTL': '21600'}}}}
        st, j = http('POST', f'https://fcm.googleapis.com/v1/projects/{_proj}/messages:send', msg)
        if st == 200: n += 1
        elif st in (404, 410) or 'UNREGISTERED' in json.dumps(j) or (st == 400 and 'registration token' in json.dumps(j).lower()): bad.append(t)
        else: print('FCM hatası', uid, st, json.dumps(j)[:300])
    if bad:
        keep = [t for t in toks if t not in bad]
        set_doc(f'push/{uid}', {'t': keep}, ['t'])
        tokens()[uid] = keep
    return n


# ---------- gol bildirimi (live.py çağırır) ----------
def r3(h, a):
    return '1' if h > a else '2' if h < a else 'X'


def ouL(x):
    return ('Üst ' if x[0] == 'Ü' else 'Alt ') + x[1:].replace('.', ',')


def label(v):
    if v in ('1', 'X', '2'): return 'MS ' + v
    if v in ('KGV', 'KGY'): return 'KG Var' if v == 'KGV' else 'KG Yok'
    if v.startswith('İYKG'): return 'İY KG Var' if v == 'İYKGV' else 'İY KG Yok'
    if v.startswith('İY') and '&' in v: p, q = v.split('&'); return f'İY {p[2:]} & {ouL(q)}'
    if v.startswith('İY') and v[2:3] in ('Ü', 'A'): return 'İY ' + ouL(v[2:])
    if v.startswith('İY'): return 'İY ' + v[2:]
    if v.startswith('2Y') and v[2:3] in ('Ü', 'A'): return '2Y ' + ouL(v[2:])
    if v.startswith('2Y'): return '2Y ' + v[2:]
    if v.startswith('TG'): return v[2:] + ' gol'
    if v.startswith('HYG'): return 'İki yarıda gol' if v == 'HYG-E' else 'Bir yarı golsüz'
    if v.startswith('H') and '/' in v: return f"H({v[1:].split('/')[0]}) {v.split('/')[1]}"
    if v in ('TEK', 'ÇİFT'): return v.capitalize() if v == 'TEK' else 'Çift'
    if v.startswith('EV'): return 'Ev ' + ouL(v[2:])
    if v.startswith('DEP'): return 'Dep ' + ouL(v[3:])
    if v.startswith('ÇGY'): return 'En çok gol: ' + {'1': '1. yarı', 'X': 'eşit', '2': '2. yarı'}[v[3:]]
    if '&KG' in v: return f"{v[0]} & KG {'Var' if v.endswith('V') else 'Yok'}"
    if '&' in v: return f"{v[0]} & {ouL(v.split('&')[1])}"
    if v[:1] in ('Ü', 'A') and v[1:2].isdigit(): return ouL(v)
    if '/' in v: return 'İY/MS ' + v
    if v == 'Diğer': return 'Diğer skorlar'
    return 'Skor ' + v


def holds(v, h, a):
    """Seçim şu anki skorla tutuyor mu (ilk yarıya bağlıysa ya da bilinmiyorsa None)."""
    ou = lambda x, n: n > float(x[1:]) if x[0] == 'Ü' else n < float(x[1:])
    t = h + a
    if v in ('1', 'X', '2'): return v == r3(h, a)
    if v in ('KGV', 'KGY'): return (h > 0 and a > 0) == (v == 'KGV')
    if v[:1] in ('Ü', 'A') and v[1:2].isdigit(): return ou(v, t)
    if v.startswith(('İY', '2Y', 'ÇGY', 'HYG')) or ('/' in v and not v.startswith('H')): return None
    if v.startswith('TG'):
        r = v[2:]; return t >= 6 if r == '6+' else int(r.split('-')[0]) <= t <= int(r.split('-')[1])
    if v.startswith('H') and '/' in v:
        hc, r = v[1:].split('/'); x, y = map(int, hc.split(':')); return r3(h + x, a + y) == r
    if v in ('TEK', 'ÇİFT'): return (t % 2 == 1) == (v == 'TEK')
    if v.startswith('EV'): return ou(v[2:], h)
    if v.startswith('DEP'): return ou(v[3:], a)
    if '&KG' in v: p, q = v.split('&'); return r3(h, a) == p and ((h > 0 and a > 0) == (q == 'KGV'))
    if '&' in v: p, q = v.split('&'); return r3(h, a) == p and ou(q, t)
    if '-' in v and v.replace('-', '').isdigit(): return v == f'{h}-{a}'
    return None


_pick_cache = {}
def goal(m, rid, rnd, h, a, clock, team):
    if not enabled(): return 0
    t0, pk = _pick_cache.get(rid, (0, None))
    if pk is None or time.time() - t0 > 120:
        pk = picks_of(rid, rnd); _pick_cache[rid] = (time.time(), pk)
    title = f"⚽ GOL! {team}"
    head = f"{m['home']} {h}-{a} {m['away']}" + (f" · {clock}" if clock else '')
    n = 0
    for uid, w in pk.items():
        v = w.get(m['id'])
        if not v or uid not in tokens(): continue
        s = holds(v, h, a)
        body = head + f"\nKuponun: {label(v)}" + ('' if s is None else ' · şu an tutuyor ✅' if s else ' · şu an tutmuyor ❌')
        n += send(uid, title, body, './#kupon', tag=f"gol-{rid}-{m['id']}")
    return n


# ---------- zamanlanmış bildirimler ----------
def sync_locks(rs, now):
    cur = list_docs('locks')
    for rid, r in rs.items():
        at, bt = lock_at(r), bonus_at(r)
        if not at and not bt: continue
        c = cur.get(rid) or {}
        ca, cb = c.get('at'), c.get('bt')
        # geçmiş bir kilit asla ileri alınmaz
        want_at = ca if ca and ca <= now else (at or bt)
        want_bt = (cb if cb and cb <= now else bt) if bt else None
        if ca != want_at or cb != want_bt:
            set_doc(f'locks/{rid}', {'at': want_at, 'bt': want_bt})
            print('kilit yazıldı', rid, want_at, want_bt)


def test():
    """Elle çalıştırmada 'test' seçilirse: bildirimi en son açan cihaza deneme bildirimi."""
    ds = list_docs('push')
    if not ds: print('Bildirimi açan kimse yok.'); return
    uid = max(ds, key=lambda u: ds[u].get('at') or datetime.min.replace(tzinfo=timezone.utc))
    nick = (get_doc(f'players/{uid}') or {}).get('nick') or uid
    n = send(uid, '✅ Banko bildirimleri çalışıyor', f'Merhaba {nick}! Kupon kilidi, gol ve sohbet bildirimleri artık uygulama kapalıyken de gelecek.', './#kupon', 'test')
    print(f'deneme bildirimi: {nick} -> {n} cihaz')


def main():
    if not enabled():
        print('FIREBASE_SA yok, bildirimler kapalı.'); return
    if os.environ.get('PUSH_TEST') == 'true': test()
    msg = os.environ.get('PUSH_MSG', '').strip()
    if msg:  # elle çalıştırmada yazılan duyuru: bildirimi açık herkese bir kez
        title = os.environ.get('PUSH_TITLE', '').strip() or '📣 Banko'
        n = sum(send(u, title, msg, './#kupon', 'duyuru') for u in tokens())
        print(f'duyuru yollandı: {len(tokens())} oyuncu, {n} cihaz')
    now = datetime.now(timezone.utc)
    rs = rounds()
    sync_locks(rs, now)
    st = get_doc('pushlog/state')
    first = st is None
    sent = (st or {}).get('sent') or {}
    sent = {k: v for k, v in sent.items() if isinstance(v, datetime) and v > now - timedelta(days=21)}
    toks = tokens()
    players = list_docs('players')
    nick = lambda u: (players.get(u) or {}).get('nick') or 'Biri'
    out = []  # (anahtar, uid, başlık, metin, url, tag)

    for rid, r in sorted(rs.items()):
        title = r.get('title') or rid
        at, bt = lock_at(r), bonus_at(r)
        # yeni hafta
        if at and at > now:
            for u in toks: out.append((f'N|{rid}|{u}', u, f'🆕 {title} açıldı', f"{r.get('label', '')} · Kupon {when_de(at)} ilk maçla kilitleniyor. Kuponunu doldur!", './#kupon', f'yeni-{rid}'))
        # kupon kilidi hatırlatma: eksik kuponu olanlara ~6 saat ve ~1 saat kala
        reg = [m for m in r.get('matches', []) if not m.get('bonus')]
        if at and now < at <= now + timedelta(hours=6):
            pk = picks_of(rid, r)
            left = at - now
            for u in toks:
                n = sum(1 for m in reg if (pk.get(u) or {}).get(m['id']))
                if n >= len(reg): continue
                mins = int(left.total_seconds() // 60)
                ne = f"{mins} dakika" if mins < 90 else f"{round(mins / 60)} saat"
                body = f"Kupon {ne} sonra ({when(at)}) kilitleniyor. " + (f"{len(reg) - n} maçın eksik ({n}/{len(reg)})." if n else 'Henüz hiç tahmin yapmadın.')
                key = f"L1|{rid}|{u}" if left <= timedelta(minutes=80) else f"L6|{rid}|{u}"
                if key.startswith('L6') and f"L1|{rid}|{u}" in sent: continue
                out.append((key, u, '⏰ Kuponun eksik', body, './#kupon', f'kilit-{rid}'))
        # bonus maçı hatırlatma
        if bt and now < bt <= now + timedelta(minutes=80):
            pk = picks_of(rid, r)
            for m in [m for m in r.get('matches', []) if m.get('bonus') and ko(m) == bt]:
                for u in toks:
                    if (pk.get(u) or {}).get(m['id']): continue
                    out.append((f"B|{rid}|{m['id']}|{u}", u, '⚡ Bonus maçı başlıyor', f"{m['home']} – {m['away']} {when_de(bt)}. Bonus tahminini yapmadın.", './#kupon', f'bonus-{rid}'))
        # hafta bitti
        if week_done(r) and max(ko(m) for m in r['matches']) > now - timedelta(days=4):
            for u in toks: out.append((f'W|{rid}|{u}', u, f'🏁 {title} bitti!', 'Kürsü, futbol cahilleri ve haftanın hikâyesi hazır. Bakalım kaçıncı oldun?', './#haftalar', f'bitti-{rid}'))

    # sohbet: senden bahsedilince ya da mesajına cevap gelince (eski maç altı laflar artık yok)
    hid = set((get_doc('config/main') or {}).get('hidC') or [])
    ck = 'sohbet|genel'
    for a, d in list_docs('reacts').items():
        if a not in players: continue
        for c in (d.get('c') or {}).get(ck) or []:
            ts = c.get('at')
            if not isinstance(ts, (int, float)) or ts / 1000 < (now - timedelta(days=2)).timestamp() or f'{a}|{ck}|{int(ts)}' in hid: continue
            ru = (c.get('re') or {}).get('u')
            for u in dict.fromkeys([*(c.get('to') or []), *([ru] if ru else [])]):
                if u == a or u not in toks: continue
                txt = str(c.get('t') or '') or 'Bir maç paylaştı'
                out.append((f'C|{a}|{ck}|{int(ts)}|{u}', u, f"💬 {nick(a)} {'sana cevap verdi' if u == ru else 'senden bahsetti'}", txt[:140] + ('…' if len(txt) > 140 else ''), './#sohbet', None))

    n = 0
    for key, u, title, body, url, tag in out:
        if key in sent: continue
        sent[key] = now
        if first and key[0] in 'NWC': continue  # ilk çalışmada eski olaylar için bildirim yollanmaz
        n += send(u, title, body, url, tag)
    set_doc('pushlog/state', {'sent': sent})
    print(f'{n} bildirim yollandı, {len(toks)} oyuncunun bildirimi açık.')


if __name__ == '__main__':
    main()
