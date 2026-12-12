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
                                               'team': {k: (t.get('team') or {}).get(k) for k in ('displayName', 'shortDisplayName', 'name', 'location')}}
                                              for t in c.get('competitors', [])]}]}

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

last, last_push, rs, rs_at = None, 0, {}, 0
while time.time() - START < RUN:
    now = datetime.now(timezone.utc)
    if time.time() - rs_at > 600:
        try:
            rs, rs_at = rounds(), time.time()
        except Exception as e:
            print('rounds.json okunamadı:', e)
    ms = [m for r in rs.values() for m in r.get('matches', []) if m.get('ko') and ESPN.get(m.get('lg'))]
    active = [m for m in ms if not m.get('res') and ko(m) - timedelta(minutes=10) <= now <= ko(m) + timedelta(hours=3, minutes=30)]
    upcoming = [m for m in ms if not m.get('res') and now < ko(m) <= now + timedelta(seconds=RUN - (time.time() - START))]
    if not active and not upcoming:
        print('Takip edilecek maç kalmadı, çıkılıyor.')
        break
    ev = {}
    for key in sorted({ESPN[m['lg']] + '|' + ko(m).astimezone(timezone.utc).strftime('%Y%m%d') for m in active}):
        lg, d = key.split('|')
        try:
            ev[key] = [slim(e) for e in get(f'https://site.api.espn.com/apis/site/v2/sports/soccer/{lg}/scoreboard?dates={d}').get('events', [])]
        except Exception as e:
            print('ESPN hatası', key, e)
    if active:
        body = json.dumps(ev, sort_keys=True)
        if body != last or time.time() - last_push > 300:
            try:
                push({'t': int(time.time() * 1000), 'ev': ev})
                last, last_push = body, time.time()
                print(now.strftime('%H:%M:%S'), 'yazıldı:', ', '.join(ev) or '-')
            except Exception as e:
                print('push hatası:', getattr(e, 'stderr', e))
        time.sleep(40)
    else:
        time.sleep(120)
