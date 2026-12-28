#!/usr/bin/env python3
"""Banko: YENİ açılan haftanın her maçına bütün oran seçeneklerini ekler.

Her maçta en az 1-X-2 olmalı. Bulunan gerçek oranlar (Ü2.5/A2.5, İY1/İYX/İY2, KGV/KGY, skor...) maça önceden
yazılırsa aynen kalır; eksikler tools/xodds.py'deki gol modelinden hesaplanır. Oran payları (PAY) 2. haftanın
gerçek oranlarına oturtuldu.

Oran kilidi: main dalında zaten bulunan bir haftaya asla dokunmaz.

Kullanım: python3 tools/haftaoran.py <hafta> [--yaz]
"""
import json, math, subprocess, sys
import xodds as X

PATH = 'data/rounds.json'
CS = [f'{h}-{a}' for h in range(4) for a in range(4)]
HF = [f'{a}/{b}' for a in '1X2' for b in '1X2']
OU = ['Ü3.5', 'A3.5', 'Ü4.5']  # alt 4,5 ve alt 5,5 yeni haftalarda sunulmaz
IY = ['İY1', 'İYX', 'İY2']
# oran = 1 / (exp(a) * olasılık^b)
PAY = {**{k: (-0.105, 0.87) for k in CS}, **{k: (-0.145, 0.851) for k in HF}, **{k: (0.043, 0.955) for k in ('KGV', 'KGY')},
       **{k: (0.016, 0.918) for k in OU}, **{k: (0.084, 0.979) for k in IY}}
# sitede artık sunulmayan ya da başka adla aynı olan seçenekler (app.js: OLD, TWIN)
GEREKSIZ = {'X&Ü3.5', 'X&A3.5'}


def fit_ms(o):
    """Alt/üst 2,5 yoksa yalnızca 1-X-2'ye uyan gol beklentisi."""
    (p1, px, p2), _ = X.implied(o, ['1', 'X', '2'])
    e = lambda i, j: (lambda q: (q[0] - p1) ** 2 + (q[1] - p2) ** 2)(X.ftq(i / 20, j / 20))
    return min((e(i, j), i / 20, j / 20) for i in range(4, 80) for j in range(4, 80))[1:]


def probs(lh, la, s):
    P = {}
    for h1, a1, h2, a2, p in X.grid(lh, la, s):
        h, a = h1 + h2, a1 + a2
        ks = [X.r3(h1, a1) + '/' + X.r3(h, a), 'İY' + X.r3(h1, a1), 'KGV' if h and a else 'KGY']
        ks += [('Ü' if h + a > l else 'A') + str(l) for l in (2.5, 3.5, 4.5)]
        if h < 4 and a < 4: ks.append(f'{h}-{a}')
        for k in ks: P[k] = P.get(k, 0) + p
    return P


def fill(o):
    """Maçın oranlarını tamamlar; var olan hiçbir orana dokunmaz. Eklenen anahtarları ve notları döndürür."""
    o, note = dict(o), []
    for grup in (['1', 'X', '2'], ['Ü2.5', 'A2.5'], IY, ['KGV', 'KGY']):
        var = [k for k in grup if k in o]
        if var and len(var) < len(grup) or grup[0] == '1' and not var: raise ValueError(f'eksik oran grubu: {grup}, var olan {var}')
    for k, v in o.items():
        if not isinstance(v, (int, float)) or v <= 1: raise ValueError(f'geçersiz oran: {k}={v!r}')
    if 'Ü2.5' not in o:
        P = probs(*fit_ms(o), 0.45)
        for k in ('Ü2.5', 'A2.5'): o[k] = round(max(1 / (P[k] * 1.055), 1.01), 2)
        note.append('alt/üst 2,5 bulunamadı, 1-X-2\'den tahmin edildi')
    lh, la, s, *_ = X.fit(o)
    P = probs(lh, la, s)
    if 'İY1' not in o: note.append('ilk yarı oranı bulunamadı, modelden hesaplandı')
    for k, (a, b) in PAY.items():
        if k not in o: o[k] = X.soft(round(max(1 / (math.exp(a) * P[k] ** b), 1.01), 2))
    for k, v in X.odds_for(o)[0].items():
        if k not in GEREKSIZ: o.setdefault(k, v)
    return o, note


def kilitli(rid):
    subprocess.run(['git', 'fetch', '-q', 'origin', 'main'], check=True)
    old = subprocess.run(['git', 'show', 'FETCH_HEAD:' + PATH], check=True, capture_output=True, text=True).stdout
    return rid in json.loads(old).get('rounds', {})


def main(rid, write):
    if kilitli(rid): print(f'{rid} zaten yayında: oran kilidi var, dokunulmadı.'); return 2
    data = json.load(open(PATH, encoding='utf-8'))
    r = data['rounds'][rid]
    for m in r['matches']:
        n = len(m['o']); m['o'], note = fill(m['o'])
        print(f"{m['id']} {m['home']} – {m['away']}: {n} -> {len(m['o'])} oran" + (f" ({'; '.join(note)})" if note else ''))
    r['xcalc'] = True
    if write:
        with open(PATH, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2); f.write('\n')
        json.load(open(PATH, encoding='utf-8'))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1], '--yaz' in sys.argv))
