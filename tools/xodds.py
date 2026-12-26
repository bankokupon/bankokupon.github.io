#!/usr/bin/env python3
"""Banko: ek marketlerin oranlarını hesaplar.

Her maçın elimizdeki temel oranlarından (MS 1-X-2, Alt/Üst 2,5 ve İlk yarı sonucu) iki takımın gol
beklentisi bir Poisson gol modeline oturtulur; ek marketlerin olasılıkları bu modelden çıkarılır ve
o maçın temel oranlarındaki payla orana çevrilir. Var olan oranlara dokunulmaz, sadece eksik anahtarlar eklenir.

Kullanım: python3 tools/xodds.py <hafta> [--yaz]
"""
import json, math, sys

def soft(o):
    """40'ın üstündeki oranı 40-50 arasına sıkıştırır: sıralama korunur, hiçbir oran 50'yi geçmez."""
    return o if o <= 40 else round(40 + 10 * (1 - math.exp(-(o - 40) / 60)), 2)


MAXG = 8  # yarı başına en çok gol (olasılığın geri kalanı ihmal edilebilir)


def pois(l):
    return [math.exp(-l) * l ** k / math.factorial(k) for k in range(MAXG + 1)]


def grid(lh, la, s):
    """(ev İY, dep İY, ev 2Y, dep 2Y) gol dağılımı: [(h1, a1, h2, a2, p)]."""
    H1, A1, H2, A2 = pois(lh * s), pois(la * s), pois(lh * (1 - s)), pois(la * (1 - s))
    out = []
    for h1, ph1 in enumerate(H1):
        for a1, pa1 in enumerate(A1):
            p1 = ph1 * pa1
            if p1 < 1e-9: continue
            for h2, ph2 in enumerate(H2):
                for a2, pa2 in enumerate(A2):
                    p = p1 * ph2 * pa2
                    if p > 1e-10: out.append((h1, a1, h2, a2, p))
    return out


def r3(h, a):
    return '1' if h > a else '2' if h < a else 'X'


def ou(s, n):
    l = float(s[1:]); return n > l if s[0] == 'Ü' else n < l


# ---- marketler: site (app.js) ile aynı anahtarlar ve aynı sonuçlandırma ----
MARKETS = {
    'İY alt/üst 1,5': ['İYÜ1.5', 'İYA1.5'], 'İY alt/üst 2,5': ['İYÜ2.5', 'İYA2.5'],
    '2. yarı sonucu': ['2Y1', '2YX', '2Y2'],
    '2. yarı alt/üst': ['2YÜ1.5', '2YA1.5'],
    'Toplam gol': ['TG0-1', 'TG2-3', 'TG4-5', 'TG6+'],
    'Handikap (0:1)': ['H0:1/1', 'H0:1/X', 'H0:1/2'],
    'Handikap (1:0)': ['H1:0/1', 'H1:0/X', 'H1:0/2'],
    'Tek/çift': ['TEK', 'ÇİFT'],
    'Ev 0,5': ['EVÜ0.5', 'EVA0.5'], 'Ev 1,5': ['EVÜ1.5', 'EVA1.5'], 'Ev 2,5': ['EVÜ2.5', 'EVA2.5'],
    'Dep 0,5': ['DEPÜ0.5', 'DEPA0.5'], 'Dep 1,5': ['DEPÜ1.5', 'DEPA1.5'], 'Dep 2,5': ['DEPÜ2.5', 'DEPA2.5'],
    'İY KG': ['İYKGV', 'İYKGY'],
    'En çok gol yarı': ['ÇGY1', 'ÇGYX', 'ÇGY2'],
    'Her iki yarıda gol': ['HYG-E', 'HYG-H'],
    'MS+2,5': [f'{r}&{u}2.5' for r in '1X2' for u in 'ÜA'],
    'MS+3,5': [f'{r}&{u}3.5' for r in '1X2' for u in 'ÜA'],  # X olanlar 2,5 ile aynı sonuç, aşağıda atılır
    'MS+KG': [f'{r}&{k}' for r in '1X2' for k in ('KGV', 'KGY')],
    'İY+İY 1,5': [f'İY{r}&{u}1.5' for r in '1X2' for u in 'ÜA'],
}


def hit(v, h1, a1, h2, a2):
    h, a = h1 + h2, a1 + a2; t = h + a
    if v.startswith('İYKG'): return (h1 > 0 and a1 > 0) == (v == 'İYKGV')
    if v.startswith('İY') and '&' in v: p, q = v.split('&'); return r3(h1, a1) == p[2:] and ou(q, h1 + a1)
    if v.startswith('İY'): return ou(v[2:], h1 + a1)
    if v.startswith('2YÜ') or v.startswith('2YA'): return ou(v[2:], h2 + a2)
    if v.startswith('2Y'): return r3(h2, a2) == v[2:]
    if v.startswith('TG'):
        r = v[2:]
        if r == '6+': return t >= 6
        x, y = map(int, r.split('-')); return x <= t <= y
    if v.startswith('HYG'): return (h1 + a1 > 0 and h2 + a2 > 0) == (v == 'HYG-E')
    if v.startswith('H'):
        hc, r = v[1:].split('/'); x, y = map(int, hc.split(':')); return r3(h + x, a + y) == r
    if v in ('TEK', 'ÇİFT'): return (t % 2 == 1) == (v == 'TEK')
    if v.startswith('EV'): return ou(v[2:], h)
    if v.startswith('DEP'): return ou(v[3:], a)
    if v.startswith('ÇGY'):
        g1, g2 = h1 + a1, h2 + a2; return ('1' if g1 > g2 else '2' if g1 < g2 else 'X') == v[3:]
    if '&KG' in v: p, q = v.split('&'); return r3(h, a) == p and ((h > 0 and a > 0) == (q == 'KGV'))
    if '&' in v: p, q = v.split('&'); return r3(h, a) == p and ou(q, t)
    if v[0] in 'ÜA': return ou(v, t)
    raise ValueError(v)


def implied(o, keys):
    inv = [1 / float(o[k]) for k in keys]; s = sum(inv)
    return [x / s for x in inv], s - 1  # normalize olasılıklar, kâr payı


def ftq(lh, la):
    """Maç sonu (ev kazanır, dep kazanır, 2,5 üst) olasılıkları; iki yarının toplamı da Poisson."""
    H, A = [math.exp(-lh) * lh ** k / math.factorial(k) for k in range(13)], [math.exp(-la) * la ** k / math.factorial(k) for k in range(13)]
    q1 = q2 = qo = 0.0
    for x, ph in enumerate(H):
        for y, pa in enumerate(A):
            p = ph * pa
            if x > y: q1 += p
            elif x < y: q2 += p
            if x + y > 2.5: qo += p
    return q1, q2, qo


def fit(o):
    """MS, Alt/Üst 2,5 ve İY sonucuna en iyi uyan (ev beklentisi, dep beklentisi, ilk yarı payı)."""
    (p1, px, p2), m3 = implied(o, ['1', 'X', '2'])
    (po, _), m2 = implied(o, ['Ü2.5', 'A2.5'])
    err = lambda lh, la: (lambda q: (q[0] - p1) ** 2 + (q[1] - p2) ** 2 + (q[2] - po) ** 2)(ftq(lh, la))
    best = min(((err(i / 20, j / 20), i / 20, j / 20) for i in range(4, 100) for j in range(4, 100)))
    _, lh, la = best
    for step in (0.02, 0.005, 0.001):
        improved = True
        while improved:
            improved = False
            for dh, da in ((step, 0), (-step, 0), (0, step), (0, -step)):
                h_, a_ = lh + dh, la + da
                if h_ <= 0.05 or a_ <= 0.05: continue
                e = err(h_, a_)
                if e < best[0]: best = (e, h_, a_); lh, la = h_, a_; improved = True
    # ilk yarı payı: İY sonucu oranlarına göre
    s = 0.45
    if all(k in o for k in ('İY1', 'İYX', 'İY2')):
        (t1, tx, t2), _ = implied(o, ['İY1', 'İYX', 'İY2'])
        bs = None
        for k in range(36, 53):
            ss = k / 100
            H, A = pois(lh * ss), pois(la * ss)
            qx = sum(H[x] * A[x] for x in range(MAXG + 1))
            e = (qx - tx) ** 2
            if not bs or e < bs[0]: bs = (e, ss)
        s = bs[1]
    return lh, la, s, m3, m2, best[0]


def odds_for(o):
    lh, la, s, m3, m2, err = fit(o)
    G = grid(lh, la, s)
    out = {}
    for name, keys in MARKETS.items():
        ps = [sum(p for h1, a1, h2, a2, p in G if hit(k, h1, a1, h2, a2)) for k in keys]
        tot = sum(ps)
        n = len(keys)
        marg = m2 if n == 2 else m3 if n == 3 else m3 * 1.3 if n == 4 else m3 * 1.6
        # Seçenekler birbirini dışlıyor ve toplamı 1 olmalı (2'li alt/üst grupları gibi çoklu çizgiler ayrı market)
        for k, p in zip(keys, ps):
            p = p / tot if tot > 0 else p
            od = 1 / max(p * (1 + marg), 1e-6)
            out[k] = round(min(max(od, 1.01), 250.0), 2)
    # berabere biten maçta 2,5 ve 3,5 çizgisi aynı skorlarda tutar: ikinci kez sunulmaz
    for k in ('X&Ü3.5', 'X&A3.5'): out.pop(k, None)
    # aynı sonuç = aynı oran
    if '0-0' in o: out['X&KGY'] = float(o['0-0'])
    # geniş seçenek, içindeki kesin skordan fazla veremez (ör. X & üst 2,5 <= 2-2)
    for k in out:
        if k.startswith(('İY', '2Y', 'ÇGY', 'HYG')): continue
        ins = [float(o[f'{h}-{a}']) for h in range(4) for a in range(4) if f'{h}-{a}' in o and hit(k, 0, 0, h, a)]
        if ins: out[k] = min(out[k], min(ins))
    for k, w in (('2&KGY', 'EVA0.5'), ('1&KGY', 'DEPA0.5')): out[k] = max(out[k], out[w])  # dar seçenek genişten az veremez
    return {k: soft(v) for k, v in out.items()}, (lh, la, s, err)


def main(rid, write):
    path = 'data/rounds.json'
    data = json.load(open(path, encoding='utf-8'))
    r = data['rounds'][rid]
    added = 0
    for m in r['matches']:
        if m.get('bonus'): continue
        o = m['o']
        new, (lh, la, s, err) = odds_for(o)
        add = {k: v for k, v in new.items() if k not in o}
        print(f"{m['id']} {m['home']} – {m['away']}: beklenti {lh:.2f}-{la:.2f}, İY payı {s:.2f}, uyum hatası {err:.5f}, +{len(add)} seçenek")
        print('   ', ', '.join(f'{k} {v}' for k, v in list(add.items())[:12]), '…')
        o.update(add); added += len(add)
    r['xcalc'] = True  # sitede "ek marketler hesaplanmış oran" notu
    if write:
        with open(path, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2); f.write('\n')
        json.load(open(path, encoding='utf-8'))
        print(f'{added} oran eklendi.')


if __name__ == '__main__':
    main(sys.argv[1], '--yaz' in sys.argv)
