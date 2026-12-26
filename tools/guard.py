#!/usr/bin/env python3
"""Banko oran kilidi: data/rounds.json'da var olan maçların oranları, takımları,
ligleri, saatleri, 🔥 ve bonus işareti değişirse ya da var olan bir maç/hafta silinirse eski hâli
geri yükler. Sonuç alanlarına (res, score, ht, sak) ve yeni eklenen haftalara dokunmaz.
Kullanım: guard.py <eski_rounds.json> <yeni_rounds.json>  -> değişiklik varsa dosyayı düzeltir, çıkış kodu 3."""
import json, math, sys

LOCK = ('home', 'away', 'lg', 'ko', 'o', 'bbb', 'bonus')


def soft(o):
    """40'ın üstü 40-50 arasına sıkıştırılır (tools/xodds.py ile aynı): oyunda 50'den yüksek oran olmaz."""
    return o if o <= 40 else round(40 + 10 * (1 - math.exp(-(o - 40) / 60)), 2)


def main(old_p, new_p):
    old = json.load(open(old_p, encoding='utf-8')).get('rounds', {})
    data = json.load(open(new_p, encoding='utf-8'))
    fixed = []
    for rid, r in data.get('rounds', {}).items():
        om = {m['id']: m for m in old.get(rid, {}).get('matches', [])}
        for m in r.get('matches', []):
            o = om.get(m.get('id'))
            if not o:  # yeni açılan maç: uçuk oran varsa baştan yumuşat
                for k, v in (m.get('o') or {}).items():
                    if isinstance(v, (int, float)) and v > 50: m['o'][k] = soft(v); fixed.append(f"{rid} {m.get('id')} yeni maç: {k} {v} -> {m['o'][k]} (en yüksek oran 50)")
                continue
            for k in LOCK:
                if o.get(k) != m.get(k):
                    fixed.append(f"{rid} {m['id']} {o.get('home')}–{o.get('away')}: {k} {m.get(k)!r} -> {o.get(k)!r}")
                    if k in o: m[k] = o[k]
                    else: m.pop(k, None)
    # silinen maç ve haftalar geri gelir (maç sırası eski dosyadaki gibi kalır)
    for rid, r in old.items():
        cur = data.setdefault('rounds', {}).get(rid)
        if cur is None:
            data['rounds'][rid] = r; fixed.append(f'{rid}: silinen hafta geri geldi'); continue
        have = {m.get('id') for m in cur.get('matches', [])}
        for i, m in enumerate(r.get('matches', [])):
            if m['id'] not in have:
                cur.setdefault('matches', []).insert(i, m); fixed.append(f"{rid} {m['id']} {m.get('home')}–{m.get('away')}: silinen maç geri geldi")
    if not fixed:
        print('Oranlar ve maç bilgileri değişmemiş.'); return 0
    with open(new_p, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2); f.write('\n')
    json.load(open(new_p, encoding='utf-8'))
    print('Düzeltilenler:'); print('\n'.join(fixed))
    return 3


if __name__ == '__main__':
    sys.exit(main(sys.argv[1], sys.argv[2]))
