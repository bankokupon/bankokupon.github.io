#!/usr/bin/env python3
"""Banko haftalık video, 1. adım: videosu yapılacak haftayı bulur, üye ve kupon verisini Firebase'den (yalnız okuyarak) alır.
  veri.py kontrol          -> biten ve videosu olmayan haftayı GITHUB_OUTPUT'a 'rid=' olarak yazar (yoksa boş)
  veri.py al <rid> <dosya> -> veri.json
Bu depo herkese açık, çalışma kayıtları da öyle: üye ya da tahmin verisi ekrana yazılmaz, çıktı olarak yüklenmez."""
import json, os, re, subprocess, sys
from datetime import datetime, timedelta, timezone

KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
sys.path.insert(0, os.path.join(KOK, 'tools'))
BEKLE = timedelta(hours=36)  # ilk yarı skoru bulunamazsa en çok bu kadar beklenir (push.py ile aynı)


def oku(p, yoksa=None):
    try:
        with open(os.path.join(KOK, p), encoding='utf-8') as f: return json.load(f)
    except FileNotFoundError:
        if yoksa is None: raise
        return yoksa


def canli():
    try:
        subprocess.run(['git', 'fetch', '-q', '--depth=1', 'origin', 'live'], cwd=KOK, check=True, capture_output=True)
        return json.loads(subprocess.run(['git', 'show', 'FETCH_HEAD:live.json'], cwd=KOK, check=True, capture_output=True, text=True).stdout)
    except Exception as e:
        print('canlı skor dosyası okunamadı:', type(e).__name__); return {}


def haftalar():
    """rounds.json + canlı skorun bitmiş sonuçları (resmî sonuç yazılmışsa o geçerlidir)."""
    rs, lv = oku('data/rounds.json')['rounds'], canli()
    for rid, r in rs.items():
        fin, ht = (lv.get('fin') or {}).get(rid, {}), (lv.get('ht') or {}).get(rid, {})
        for m in r['matches']:
            f = fin.get(m['id'])
            if not m.get('res') and m.get('score') != 'Ertelendi' and f:
                h, a = int(f['h']), int(f['a']); m['res'] = '1' if h > a else '2' if h < a else 'X'; m['score'] = f'{h}-{a}'
            if m.get('res') and not m.get('ht'):
                x = (f or {}).get('ht') or ht.get(m['id'])
                if x: m['ht'] = x
    return rs


def son_mac(r): return max(datetime.fromisoformat(m['ko']) for m in r['matches'])
def bitti(r): return bool(r['matches']) and all(m.get('res') or m.get('score') == 'Ertelendi' for m in r['matches'])
def imza(r): return {m['id']: [m.get('score') or '', m.get('ht') or ''] for m in r['matches']}


def degisti(v, resmi):
    """Videodan sonra resmî sonuç farklı yazıldıysa (ör. düzeltme) video yenilenir."""
    s = v.get('skor')
    if not s: return False
    for m in resmi['matches']:
        a = s.get(m['id'])
        if a and ((m.get('res') and m.get('score') != a[0]) or (m.get('ht') and m['ht'] != a[1])): return True
    return False


def kontrol():
    rs, vid, resmi, now = haftalar(), oku('data/videos.json', {}), oku('data/rounds.json')['rounds'], datetime.now(timezone.utc)
    zor = os.environ.get('HAFTA', '').strip(); rid = ''
    if zor:
        if zor not in rs or not bitti(rs[zor]): sys.exit(f'{zor}: böyle bir hafta yok ya da daha bitmedi.')
        rid = zor
    else:
        for x in sorted(rs):
            r = rs[x]
            if bitti(r) and now - timedelta(days=10) < son_mac(r) <= now and (x not in vid or degisti(vid[x], resmi[x])): rid = x; break
    print('videosu yapılacak hafta:', rid or 'yok')
    cikti(rid=rid)


def cikti(**k):
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a') as f: f.writelines(f'{a}={b}\n' for a, b in k.items())


IY = re.compile(r'^(İY|2Y|ÇGY|HYG)|^[12X]/[12X]$')  # ilk yarı skoru olmadan sonuçlanmayan seçenekler


def al(rid, dosya):
    import push as P
    if not P.enabled(): sys.exit('FIREBASE_SA sırrı yok.')
    tum = haftalar(); rs = {k: v for k, v in tum.items() if k <= rid}; now = datetime.now(timezone.utc)
    ms = lambda v: int(v.timestamp() * 1000) if isinstance(v, datetime) else v if isinstance(v, (int, float)) else 0
    pl = {u: {'nick': d.get('nick'), 'pic': d.get('pic'), 'team': d.get('team'), 'joined': ms(d.get('joined'))} for u, d in P.list_docs('players').items()}
    kes = lambda d: {'r': {k: v for k, v in (d.get('r') or {}).items() if k in rs}, 'j': {k: v for k, v in (d.get('j') or {}).items() if k in rs} if isinstance(d.get('j'), dict) else {}}
    picks = {u: kes(d) for u, d in P.list_docs('picks').items()}
    kp = {b: {k: {u: {'r': d.get('r') or {}, 'j': d.get('j')} for u, d in P.list_docs(f'kp/{k}/{b}').items()} for k in rs} for b in 'ub'}
    cfg = P.get_doc('config/main') or {}
    # ilk yarı skoru bekleyen tahmin varsa biraz beklenir
    r = rs[rid]; eksik = {m['id'] for m in r['matches'] if m.get('res') and not m.get('ht')}
    secim = [w for d in picks.values() for w in [d['r'].get(rid) or {}]] + [d['r'] for b in 'ub' for d in kp[b][rid].values()]
    if any(k in eksik and IY.match(str(v)) for w in secim for k, v in w.items()) and now < son_mac(r) + BEKLE:
        print('ilk yarı skoru eksik maç var, bekleniyor.'); cikti(hazir=''); return
    acik = [k for k in sorted(tum) if k > rid and min(datetime.fromisoformat(m['ko']) for m in tum[k]['matches'] if not m.get('bonus')) > now]
    json.dump({'rid': rid, 'rounds': rs, 'players': pl, 'picks': picks, 'kpU': kp['u'], 'kpB': kp['b'], 'cfg': {k: cfg.get(k) for k in ('hidden', 'keep', 'fix', 'prizes') if cfg.get(k)},
               'hidden': oku('data/hidden.json', {}), 'sonraki': {k: tum[acik[0]].get(k) for k in ('title', 'label')} if acik else None, 'zorla': True}, open(dosya, 'w', encoding='utf-8'), ensure_ascii=False)
    print('veri hazır.'); cikti(hazir='1')


def yayin(rid, onek):
    """Videoyu depoya koyar ve data/videos.json'a yazar (commit ve push iş akışında)."""
    import shutil
    rs = haftalar(); n = sorted(oku('data/rounds.json')['rounds']).index(rid) + 1; ad = f'video/hafta-{n}'
    z = json.load(open(sys.argv[4], encoding='utf-8')); v = oku('data/videos.json', {}); os.makedirs(os.path.join(KOK, 'video'), exist_ok=True)
    for s in ('.mp4', '.jpg', '-kapak.jpg'): shutil.copyfile(onek + s, os.path.join(KOK, ad + s))
    v[rid] = {'src': ad + '.mp4', 'img': ad + '.jpg', 'kapak': ad + '-kapak.jpg', 't': f'{n}. hafta özeti yayında ⚽️', 'd': 'Kürsüde kim var, baraj altında kim kaldı?', 'sn': round(z['sure']),
              'v': datetime.now(timezone.utc).strftime('%m%d%H%M'), 'skor': imza(rs[rid])}
    with open(os.path.join(KOK, 'data', 'videos.json'), 'w', encoding='utf-8') as f: json.dump(v, f, ensure_ascii=False, indent=2); f.write('\n')
    print('siteye yazıldı:', ad); cikti(ad=ad, n=n)


if __name__ == '__main__':
    if sys.argv[1] == 'kontrol': kontrol()
    elif sys.argv[1] == 'al': al(*sys.argv[2:4])
    elif sys.argv[1] == 'yayin': yayin(*sys.argv[2:4])
    else: sys.exit(__doc__)
