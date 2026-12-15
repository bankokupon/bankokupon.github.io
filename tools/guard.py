#!/usr/bin/env python3
"""Banko oran kilidi: data/rounds.json'da var olan maçların oranları, takımları,
ligleri ve 🔥 işareti değişirse eski değerleri geri yükler. Sonuç alanlarına (res, score)
ve yeni eklenen maç/haftalara dokunmaz.
Kullanım: guard.py <eski_rounds.json> <yeni_rounds.json>  -> değişiklik varsa dosyayı düzeltir, çıkış kodu 3."""
import json, sys

LOCK = ('home', 'away', 'lg', 'o', 'bbb')


def main(old_p, new_p):
    old = json.load(open(old_p, encoding='utf-8')).get('rounds', {})
    data = json.load(open(new_p, encoding='utf-8'))
    fixed = []
    for rid, r in data.get('rounds', {}).items():
        om = {m['id']: m for m in old.get(rid, {}).get('matches', [])}
        for m in r.get('matches', []):
            o = om.get(m.get('id'))
            if not o: continue
            for k in LOCK:
                if o.get(k) != m.get(k):
                    fixed.append(f"{rid} {m['id']} {o.get('home')}–{o.get('away')}: {k} {m.get(k)!r} -> {o.get(k)!r}")
                    if k in o: m[k] = o[k]
                    else: m.pop(k, None)
    if not fixed:
        print('Oranlar ve maç bilgileri değişmemiş.'); return 0
    with open(new_p, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2); f.write('\n')
    json.load(open(new_p, encoding='utf-8'))
    print('Geri alınan değişiklikler:'); print('\n'.join(fixed))
    return 3


if __name__ == '__main__':
    sys.exit(main(sys.argv[1], sys.argv[2]))
