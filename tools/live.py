#!/usr/bin/env python3
"""Banko canlı skor: ESPN'den skorları alıp 'live' dalındaki live.json'a yazar.
Site bu dosyayı okur (tarayıcı ESPN'e doğrudan ulaşamadığında)."""
import json, os, subprocess, time, urllib.request
from datetime import datetime, timezone, timedelta

ESPN = {'Süper Lig': 'tur.1', 'Premier Lig': 'eng.1', 'La Liga': 'esp.1', 'Serie A': 'ita.1', 'Bundesliga': 'ger.1',
        'Ligue 1': 'fra.1', 'Şampiyonlar Ligi': 'uefa.champions', 'Avrupa Ligi': 'uefa.europa', 'Konferans Ligi': 'uefa.europa.conf'}
REPO, TOKEN = os.environ['GITHUB_REPOSITORY'], os.environ['GH_TOKEN']
START, RUN = time.time(), float(os.environ.get('RUN_MIN', '345')) * 60
WORK = '/tmp/livebranch'

def sh(*a, cwd=None):
    return subprocess.run(a, cwd=cwd, check=True, capture_output=True, text=True).stdout

def rounds():
    sh('git', 'fetch', '-q', 'origin', 'main')
    return json.loads(sh('git', 'show', 'FETCH_HEAD:data/rounds.json')).get('rounds', {})

def ko(m):
    return datetime.fromisoformat(m['ko'])

def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (banko live)'})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.load(r)

def slim(e):
    c = (e.get('competitions') or [{}])[0]
    st = e.get('status') or c.get('status') or {}
    ty = st.get('type') or {}
    return {'date': e.get('date'), 'status': {'displayClock': st.get('displayClock', ''), 'type': {k: ty.get(k) for k in ('state', 'completed', 'name', 'shortDetail', 'detail')}},
            'competitions': [{'competitors': [{'homeAway': t.get('homeAway'), 'score': t.get('score'),
                                               'linescores': [{'value': x.get('value')} for x in (t.get('linescores') or [])[:1]],
                                               'team': {k: (t.get('team') or {}).get(k) for k in ('displayName', 'shortDisplayName', 'name', 'location')}}
                                              for t in c.get('competitors', [])]}]}

STOP = {'fc', 'cf', 'sk', 'fk', 'ac', 'as', 'sc', 'afc', 'ssc', 'tsg', 'sv', 'vfb', 'vfl', 'rc', 'cd', 'ca', 'ud', 'sd', 'rcd', 'ogc', 'olympique', 'stade', 'real', 'club', 'de', 'del', 'la', 'and', 'hove', 'albion', 'united', 'city', '1899', '04', '05', '1846', 'calcio', 'spor', 'kulubu', 'futbol'}
ALIAS = {'munih': 'munich', 'münih': 'munich', 'inter': 'internazionale', 'atletico': 'atletico', 'lyon': 'lyonnais', 'marsilya': 'marseille', 'juve': 'juventus', 'kizilyildiz': 'belgrade zvezda'}
import re, unicodedata
def norm(t):
    t = str(t or '').replace('I', 'ı').lower().replace('ı', 'i').replace('i̇', 'i')
    t = ''.join(c for c in unicodedata.normalize('NFD', t) if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9 ]', ' ', t)
def toks(t):
    out = set()
    for x in norm(t).split():
        if len(x) >= 3 and x not in STOP:
            out.add(x)
            if x in ALIAS: out.update(ALIAS[x].split())
    return out
def sim(a, names):
    A = toks(a); best = 0
    for n in names:
        B = toks(n); c = sum(1 for x in A if x in B or any(y.startswith(x) or x.startswith(y) for y in B)); best = max(best, c)
    return best
FINAL = {'STATUS_FULL_TIME', 'STATUS_FINAL'}
def find_ev(m, events):
    """Maçın ESPN'deki karşılığı: (olay, ev takımı, deplasman) ya da None."""
    best, bs = None, 0
    for e in events:
        try:
            if abs(datetime.fromisoformat(e['date'].replace('Z', '+00:00')) - ko(m)) > timedelta(minutes=30): continue
        except Exception:
            continue
        c = e['competitions'][0]['competitors']
        H = next((x for x in c if x.get('homeAway') == 'home'), None); A = next((x for x in c if x.get('homeAway') == 'away'), None)
        if not H or not A: continue
        nm = lambda t: [v for v in (t.get('team') or {}).values() if v]
        sc = sim(m['home'], nm(H)) + sim(m['away'], nm(A))
        if sc > bs: bs, best = sc, (e, H, A)
    return best if best and bs >= 2 else None

def final_of(m, events):
    """Maçın ESPN'deki bitmiş (90 dk) sonucunu bulur: (ev, deplasman) ya da None."""
    best = find_ev(m, events)
    if not best: return None
    e, H, A = best; ty = e['status']['type']
    if ty.get('state') == 'post' and ty.get('completed') and ty.get('name') in FINAL:
        ht = None
        try:
            hl, al = H.get('linescores') or [], A.get('linescores') or []
            if hl and al: ht = f"{int(float(hl[0]['value']))}-{int(float(al[0]['value']))}"
        except Exception:
            ht = None
        return int(H.get('score') or 0), int(A.get('score') or 0), ht
    return None

def old_fin():
    try:
        sh('git', 'fetch', '-q', 'origin', 'live')
        return json.loads(sh('git', 'show', 'FETCH_HEAD:live.json')).get('fin', {})
    except Exception:
        return {}

def push(data):
    os.makedirs(WORK, exist_ok=True)
    if not os.path.isdir(WORK + '/.git'):
        sh('git', 'init', '-q', cwd=WORK)
        sh('git', 'config', 'user.name', 'bankokupon', cwd=WORK)
        sh('git', 'config', 'user.email', '368252398+bankokupon@users.noreply.github.com', cwd=WORK)
    with open(WORK + '/live.json', 'w') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    sh('git', 'add', 'live.json', cwd=WORK)
    # tek commit'lik dal: her seferinde yeni, öncesiz commit
    tree = sh('git', 'write-tree', cwd=WORK).strip()
    commit = sh('git', 'commit-tree', tree, '-m', 'canlı skor', cwd=WORK).strip()
    sh('git', 'push', '-fq', f'https://x-access-token:{TOKEN}@github.com/{REPO}.git', f'{commit}:refs/heads/live', cwd=WORK)

# gol bildirimleri (tools/push.py; FIREBASE_SA sırrı yoksa kapalı)
try:
    import push as P
    PUSH = P.enabled()
except Exception as e:
    print('bildirim modülü yüklenemedi:', e); PUSH = False
seen_sc = {}
def goals(active, ev, keyof):
    for m in active:
        try:
            b = find_ev(m, ev.get(keyof(m), []))
            if not b: continue
            e, H, A = b
            if e['status']['type'].get('state') != 'in': continue
            h, a = int(H.get('score') or 0), int(A.get('score') or 0)
            k = m['rid'] + '|' + m['id']; prev = seen_sc.get(k); seen_sc[k] = (h, a)
            # ilk görüşte sadece başlangıç skorunu kaydet; skor azalırsa (VAR iptali) sessizce güncelle
            if prev is None or h + a <= prev[0] + prev[1]: continue
            team = m['home'] if h > prev[0] else m['away']
            clock = e['status'].get('displayClock') or ''
            n = P.goal(m, m['rid'], rs.get(m['rid'], {}), h, a, clock, team)
            print('gol bildirimi', m['home'], h, '-', a, m['away'], '->', n)
        except Exception as ex:
            print('gol bildirimi hatası:', ex)

last, last_push, rs, rs_at, fin, swept = None, 0, {}, 0, old_fin(), 0
cutoff = (datetime.now(timezone.utc) - timedelta(days=10)).strftime('h%Y-%m-%d')
fin = {k: v for k, v in fin.items() if k >= cutoff}
while time.time() - START < RUN:
    now = datetime.now(timezone.utc)
    if time.time() - rs_at > 600:
        try:
            rs, rs_at = rounds(), time.time()
        except Exception as e:
            print('rounds.json okunamadı:', e)
    ms = [dict(m, rid=rid) for rid, r in rs.items() for m in r.get('matches', []) if m.get('ko') and ESPN.get(m.get('lg'))]
    active = [m for m in ms if not m.get('res') and ko(m) - timedelta(minutes=10) <= now <= ko(m) + timedelta(hours=3, minutes=30)]
    upcoming = [m for m in ms if not m.get('res') and now < ko(m) <= now + timedelta(seconds=RUN - (time.time() - START))]
    # bitmiş ama sonucu henüz yazılmamış maçlar (son 3 gün): yarım saatte bir bak
    late = [m for m in ms if not m.get('res') and m.get('score') != 'Ertelendi' and ko(m) + timedelta(hours=1, minutes=45) <= now <= ko(m) + timedelta(days=3)
            and m['id'] not in fin.get(m['rid'], {}) and m not in active]
    sweep = late and time.time() - swept > 1800
    if not active and not upcoming and not sweep:
        print('Takip edilecek maç kalmadı, çıkılıyor.')
        break
    ev = {}
    look = active + (late if sweep else [])
    if sweep: swept = time.time()
    keyof = lambda m: ESPN[m['lg']] + '|' + ko(m).astimezone(timezone.utc).strftime('%Y%m%d')
    for key in sorted({keyof(m) for m in look}):
        lg, d = key.split('|')
        try:
            ev[key] = [slim(e) for e in get(f'https://site.api.espn.com/apis/site/v2/sports/soccer/{lg}/scoreboard?dates={d}').get('events', [])]
        except Exception as e:
            print('ESPN hatası', key, e)
    for m in look:
        r = final_of(m, ev.get(keyof(m), []))
        if r: fin.setdefault(m['rid'], {})[m['id']] = dict({'h': r[0], 'a': r[1]}, **({'ht': r[2]} if r[2] else {}))
    live_ev = {k: v for k, v in ev.items() if any(keyof(m) == k for m in active)}
    if PUSH and active: goals(active, ev, keyof)
    if active or sweep:
        body = json.dumps([live_ev, fin], sort_keys=True)
        if body != last or time.time() - last_push > 300:
            try:
                push({'t': int(time.time() * 1000), 'ev': live_ev, 'fin': fin})
                last, last_push = body, time.time()
                print(now.strftime('%H:%M:%S'), 'yazıldı:', ', '.join(live_ev) or '-', '| biten:', sum(len(v) for v in fin.values()))
            except Exception as e:
                print('push hatası:', getattr(e, 'stderr', e))
    if active:
        time.sleep(40)
    elif upcoming:
        time.sleep(120)
    else:
        break
