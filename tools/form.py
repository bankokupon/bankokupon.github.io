#!/usr/bin/env python3
"""Banko takım formu: ESPN'den liglerin son maçlarını alır, haftadaki her takımın
kendi ligindeki son 5 sonucunu 'form' dalındaki form.json'a yazar.
Çıktı: {"t": ms, "f": {"<hafta id>": {"<maç id>": {"h": "GGBMG", "a": "..."}}}}
Harfler eskiden yeniye: G galibiyet, B beraberlik, M mağlubiyet.
Premier Lig maçlarında ayrıca öne çıkan eksikler: "hi"/"ai": [{"n": "Saka", "s": "s|c|q"}] (sakat, cezalı, şüpheli).
Kaynak: Premier Lig'in resmi fantezi verisi. Diğer liglerde eksikler rounds.json'daki "sak" alanından okunur."""
import json, os, re, subprocess, time, unicodedata, urllib.request
from datetime import datetime, timezone, timedelta

ESPN = {'Süper Lig': 'tur.1', 'Premier Lig': 'eng.1', 'La Liga': 'esp.1', 'Serie A': 'ita.1', 'Bundesliga': 'ger.1',
        'Ligue 1': 'fra.1', 'Şampiyonlar Ligi': 'uefa.champions', 'Avrupa Ligi': 'uefa.europa', 'Konferans Ligi': 'uefa.europa.conf',
        'Belçika Ligi': 'bel.1', 'Portekiz Ligi': 'por.1', 'Championship': 'eng.2'}
DOMESTIC = {'tur.1', 'eng.1', 'esp.1', 'ita.1', 'ger.1', 'fra.1', 'bel.1', 'por.1', 'eng.2'}
REPO, TOKEN = os.environ.get('GITHUB_REPOSITORY', 'bankokupon/bankokupon.github.io'), os.environ.get('GH_TOKEN', '')
WORK = '/tmp/formbranch'
DAYS = 90

STOP = {'fc', 'cf', 'sk', 'fk', 'ac', 'as', 'sc', 'afc', 'ssc', 'tsg', 'sv', 'vfb', 'vfl', 'rc', 'cd', 'ca', 'ud', 'sd', 'rcd', 'ogc',
        'olympique', 'stade', 'club', 'de', 'del', 'la', 'and', 'hove', 'albion', '1899', '04', '05', '1846', 'calcio', 'spor',
        'kulubu', 'futbol', 'hotspur', 'wanderers'}
ALIAS = {'munih': 'munich', 'inter': 'internazionale', 'lyon': 'lyonnais', 'marsilya': 'marseille', 'juve': 'juventus',
         'leipzig': 'leipzig', 'man': 'manchester'}


def norm(t):
    t = str(t or '').replace('I', 'ı').lower().replace('ı', 'i').replace('i̇', 'i')
    t = ''.join(c for c in unicodedata.normalize('NFD', t) if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9 ]', ' ', t)


def toks(t):
    out = set()
    for x in norm(t).split():
        if len(x) >= 3 and x not in STOP:
            out.add(ALIAS.get(x, x))
    return out


def sim(a, b):
    A, B = toks(a), toks(b)
    if not A or not B: return 0
    hit = sum(1 for x in A if any(y == x or (len(x) >= 4 and (y.startswith(x) or x.startswith(y))) for y in B))
    return hit - 0.1 * sum(1 for y in B if not any(y == x or y.startswith(x) or x.startswith(y) for x in A))


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (banko form)'})
    with urllib.request.urlopen(req, timeout=25) as r:
        return json.load(r)


def events(lg, start, end):
    base = f'https://site.api.espn.com/apis/site/v2/sports/soccer/{lg}/scoreboard'
    try:
        ev = get(f'{base}?dates={start:%Y%m%d}-{end:%Y%m%d}&limit=1000').get('events', [])
        if len(ev) >= 20: return ev
        print(lg, 'aralık sorgusu az sonuç verdi:', len(ev), '- günlük sorguya geçiliyor')
    except Exception as e:
        print(lg, 'aralık sorgusu hatası:', e)
    out, d = [], start
    while d <= end:
        try: out += get(f'{base}?dates={d:%Y%m%d}').get('events', [])
        except Exception as e: print(lg, d.date(), 'hata:', e)
        d += timedelta(days=1); time.sleep(0.15)
    return out


def results(evs):
    """takım id -> {'names': [...], 'g': [(tarih, 'G'|'B'|'M')]}"""
    teams = {}
    for e in evs:
        c = (e.get('competitions') or [{}])[0]
        st = ((e.get('status') or c.get('status') or {}).get('type') or {})
        if st.get('state') != 'post' or not st.get('completed'): continue
        cs = c.get('competitors') or []
        if len(cs) != 2: continue
        try: sc = [int(x.get('score') or 0) for x in cs]
        except (TypeError, ValueError): continue
        when = e.get('date') or ''
        for i, x in enumerate(cs):
            t = x.get('team') or {}
            tid = t.get('id') or t.get('displayName')
            if not tid: continue
            me, op = sc[i], sc[1 - i]
            r = 'G' if me > op else 'M' if me < op else 'B'
            d = teams.setdefault(tid, {'names': [v for v in (t.get('displayName'), t.get('shortDisplayName'), t.get('name'), t.get('location')) if v], 'g': {}})
            d['g'][e.get('id') or when] = (when, r)
    return teams


def find(name, teams):
    best, bs = None, 0.5
    for tid, d in teams.items():
        s = max((sim(name, n) for n in d['names']), default=0)
        if s > bs: best, bs = tid, s
    return best


def last5(team, before):
    gs = sorted(v for v in team['g'].values() if v[0] and v[0] < before)
    return ''.join(r for _, r in gs[-5:])


FPL_NAME = {'spurs': 'tottenham', "nott'm forest": 'nottingham forest', 'man city': 'manchester city', 'man utd': 'manchester united'}


def injuries():
    """{takım adı: [(oyuncu, durum, dönüş tarihi)]}; en çok katkı veren, düzenli oynayan oyuncular önce."""
    d = get('https://fantasy.premierleague.com/api/bootstrap-static/')
    out, need = {}, 0.35 * max((e.get('minutes') or 0) for e in d['elements'])
    for t in d['teams']:
        ps = [e for e in d['elements'] if e.get('team') == t['id'] and e.get('status') in ('i', 's', 'd') and (e.get('minutes') or 0) >= need]
        ps.sort(key=lambda e: -(e.get('total_points') or 0))
        out[FPL_NAME.get(t['name'].lower(), t['name'])] = [(e['web_name'], {'i': 's', 's': 'c', 'd': 'q'}[e['status']], back(e.get('news') or '')) for e in ps]
    return out


MON = {m: i + 1 for i, m in enumerate('jan feb mar apr may jun jul aug sep oct nov dec'.split())}


def back(news):
    """'Expected back 27 Dec' / 'Suspended until 2 Jan' -> (ay, gün) ya da None"""
    g = re.search(r'(?:back|until)\s+(\d{1,2})\s+([A-Za-z]{3})', news)
    return (MON.get(g[2].lower()), int(g[1])) if g and MON.get(g[2].lower()) else None


def absent(lst, when):
    """Maç gününe göre: dönüşü maçtan önceyse listeden düşer, maç günüyse 'şüpheli' olur. En fazla 3 kişi."""
    out = []
    for n, s, b in lst:
        if b and s != 'q':
            y = when.year + (1 if b[0] < when.month - 6 else -1 if b[0] > when.month + 6 else 0)  # aralıkta 'ocak' gelecek yıl, ocakta 'aralık' geçen yıl
            r = datetime(y, b[0], b[1]).date()
            if r < when.date(): continue
            if r == when.date():
                if s == 'c': continue
                s = 'q'
        out.append({'n': n, 's': s})
    return out[:3]


def push(data):
    os.makedirs(WORK, exist_ok=True)
    run = lambda *a: subprocess.run(a, cwd=WORK, check=True, capture_output=True, text=True).stdout
    if not os.path.isdir(WORK + '/.git'):
        run('git', 'init', '-q')
        run('git', 'config', 'user.name', 'bankokupon')
        run('git', 'config', 'user.email', '368252398+bankokupon@users.noreply.github.com')
    with open(WORK + '/form.json', 'w') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    run('git', 'add', 'form.json')
    tree = run('git', 'write-tree').strip()
    commit = run('git', 'commit-tree', tree, '-m', 'takım formu').strip()
    run('git', 'push', '-fq', f'https://x-access-token:{TOKEN}@github.com/{REPO}.git', f'{commit}:refs/heads/form')


def main():
    rounds = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'data', 'rounds.json'), encoding='utf-8')).get('rounds', {})
    now = datetime.now(timezone.utc)
    want = {}
    for rid, r in rounds.items():
        for m in r.get('matches', []):
            try: k = datetime.fromisoformat(m['ko'])
            except Exception: continue
            if now - timedelta(days=21) <= k <= now + timedelta(days=14):
                want.setdefault(rid, []).append(m)
    leagues = sorted({ESPN[m['lg']] for ms in want.values() for m in ms if ESPN.get(m.get('lg')) in DOMESTIC})
    start, end = (now - timedelta(days=DAYS)).date(), now.date()
    start = datetime(start.year, start.month, start.day); end = datetime(end.year, end.month, end.day)
    table = {}
    for lg in leagues:
        evs = events(lg, start, end)
        table[lg] = results(evs)
        print(lg, len(evs), 'maç,', len(table[lg]), 'takım')
    inj = {}
    if any(m.get('lg') == 'Premier Lig' and not m.get('res') for ms in want.values() for m in ms):
        try: inj = injuries()
        except Exception as e: print('sakatlık verisi alınamadı:', e)
    out, miss = {}, []
    for rid, ms in want.items():
        for m in ms:
            lg = ESPN.get(m.get('lg'))
            if lg not in table: continue
            when = datetime.fromisoformat(m['ko']).astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M')
            row = {}
            for side, name in (('h', m['home']), ('a', m['away'])):
                tid = find(name, table[lg])
                if tid: row[side] = last5(table[lg][tid], when)
                else: miss.append(name)
            if inj and m['lg'] == 'Premier Lig' and not m.get('res'):
                kt = datetime.fromisoformat(m['ko'])
                for side, name in (('hi', m['home']), ('ai', m['away'])):
                    t = max(inj, key=lambda n: sim(name, n))
                    if sim(name, t) > 0.5: row[side] = absent(inj[t], kt)
            if row: out.setdefault(rid, {})[m['id']] = row
    print('form yazılan maç:', sum(len(v) for v in out.values()), '| bulunamayan takım:', ', '.join(miss) or '-')
    if not out:
        print('Yazacak form yok.'); return
    if TOKEN: push({'t': int(time.time() * 1000), 'f': out})
    else: print(json.dumps(out, ensure_ascii=False)[:2000])


if __name__ == '__main__':
    main()
