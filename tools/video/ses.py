#!/usr/bin/env python3
"""Banko haftalık video, 3. adım: replikleri seslendirir, müzik ve efektleri üretir, zaman çizelgesini yazar.
  ses.py <senaryo.json> <çıktı klasörü>   -> ses.wav, zaman.json
Ses modeli Supertonic 3 (sherpa-onnx): makinede çalışır, isimler ve metin hiçbir yere gönderilmez. Model klasörü: SES_MODEL."""
import json, os, re, sys
import numpy as np

SR = 44100
FPS = 30
KISI = {'banu': dict(sid=1, hiz=1.08), 'koray': dict(sid=6, hiz=1.10)}
GIRIS, CIKIS = 1.7, 2.6  # açılış jeneriği ve kapanış logosu (sn)


def model():
    import sherpa_onnx as s
    d = os.environ['SES_MODEL'].rstrip('/') + '/'
    m = s.OfflineTtsSupertonicModelConfig(
        duration_predictor=d + 'duration_predictor.int8.onnx', text_encoder=d + 'text_encoder.int8.onnx',
        vector_estimator=d + 'vector_estimator.int8.onnx', vocoder=d + 'vocoder.int8.onnx',
        tts_json=d + 'tts.json', unicode_indexer=d + 'unicode_indexer.bin', voice_style=d + 'voice.bin')
    t = s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(supertonic=m, num_threads=os.cpu_count() or 2)))

    def soyle(metin, kim):
        g = s.GenerationConfig()
        g.sid, g.speed, g.num_steps, g.extra = KISI[kim]['sid'], KISI[kim]['hiz'], 16, {'lang': 'tr'}
        a = t.generate(metin, g)
        y = np.asarray(a.samples, dtype=np.float32)
        if a.sample_rate != SR: y = np.interp(np.arange(0, len(y), a.sample_rate / SR), np.arange(len(y)), y).astype(np.float32)
        return y
    return soyle


def kelimeler(t):
    """'{10|on} doğru' -> [('10','on'), ('doğru','doğru')]; çok kelimeli ekran adı tek parça kalır."""
    out = []
    for m in re.finditer(r'(\S*?)\{([^|}]*)\|([^}]*)\}(\S*)|(\S+)', t):
        if m[5]: out.append((m[5], m[5]))
        else: out.append((m[1] + m[2] + m[4], m[1] + m[3] + m[4]))
    return out


def kirp(y, esik=0.012):
    n = 441
    e = np.sqrt(np.convolve(y ** 2, np.ones(n) / n, 'same'))
    i = np.flatnonzero(e > esik)
    if not len(i): return y
    y = y[max(0, i[0] - 900):i[-1] + 2600].copy()
    k = 400; y[:k] *= np.linspace(0, 1, k); y[-k:] *= np.linspace(1, 0, k)
    return y


def cumleler(ws):
    """Cümlelere böler; çok kısa parça (ör. 'Emre!') tek başına kötü okunur, yanındakiyle birleşir."""
    out, cur = [], []
    for w in ws:
        cur.append(w)
        if re.search(r'[.!?…]$', w[1]): out.append(cur); cur = []
    if cur: out.append(cur)
    i = 0
    while i < len(out):
        if len(' '.join(s for _, s in out[i])) < 14 and len(out) > 1:
            if i + 1 < len(out): out[i:i + 2] = [out[i] + out[i + 1]]
            else: out[i - 1:i + 1] = [out[i - 1] + out[i]]; i -= 1
        else: i += 1
    return out


def replik(soyle, kim, t, gul=False):
    ses, zaman, bas = [], [], 0.0
    for i, c in enumerate( cumleler(kelimeler(t))):
        y = kirp(soyle(('<laugh> ' if gul and not i else '') + ' '.join(s for _, s in c), kim))
        y *= 0.105 / max(1e-4, np.sqrt(np.mean(y[np.abs(y) > 0.01] ** 2)))
        ag = [len(re.sub(r'\W', '', s)) + 1.2 + (3 if s[-1] in ',:' else 6 if s[-1] in '.!?' and k < len(c) - 1 else 0) for k, (_, s) in enumerate(c)]
        L, p = len(y) / SR, bas
        for (e, _), a in zip(c, ag):
            q = p + L * a / sum(ag); zaman.append([e, round(p, 3), round(q, 3)]); p = q
        ses += [y, np.zeros(int(.10 * SR), np.float32)]; bas += L + .10
    return np.concatenate(ses[:-1]), zaman


# ---------- müzik ve efektler (hepsi burada sentezlenir; telif yok) ----------
rng = np.random.default_rng(5)
def zar(n, d): return np.exp(-np.arange(n) / SR / d)
def lp(x, f):  # hızlı alçak geçiren (FFT)
    X = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X / (1 + (q / f) ** 4), len(x))
def hp(x, f):
    X = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / SR); r = (q / f) ** 4; return np.fft.irfft(X * r / (1 + r), len(x))
def ekle(b, x, t, g=1.0):
    i = int(t * SR)
    if i < 0: x = x[-i:]; i = 0
    n = min(len(x), len(b) - i)
    if n > 0: b[i:i + n] += x[:n] * g
def testere(f, n): t = np.arange(n) * f / SR; return 2 * (t % 1) - 1

def davul_tekme(): n = int(.28 * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * (48 * t + 9 * (1 - np.exp(-t * 32)))) * zar(n, .09)
def alkis(): n = int(.2 * SR); x = hp(rng.standard_normal(n), 1100); e = zar(n, .05); e[:int(.02 * SR)] *= (np.arange(int(.02 * SR)) // 220 % 2); return x * e * .5
def zil(): n = int(.05 * SR); return hp(rng.standard_normal(n), 7000) * zar(n, .014) * .4
def vusus(): n = int(1.3 * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * (38 * t + 7 * (1 - np.exp(-t * 14)))) * zar(n, .35) + lp(rng.standard_normal(n), 900) * zar(n, .12) * .8
def husus(d=.5):
    n = int(d * SR); x = rng.standard_normal(n); a, b = lp(x, 700), hp(lp(x, 6000), 900); m = np.linspace(0, 1, n); return (a * (1 - m) + b * m) * np.sin(np.pi * m) ** 2 * .7
def cin(f=1318.5):
    n = int(.7 * SR); t = np.arange(n) / SR; return (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 2 * t) + .25 * np.sin(2 * np.pi * f * 3.01 * t)) * zar(n, .16) * .4
def tik(): n = int(.05 * SR); return np.sin(2 * np.pi * 1900 * np.arange(n) / SR) * zar(n, .008)
def trampet(d):
    n = int(d * SR); y = np.zeros(n + SR); s = hp(rng.standard_normal(int(.09 * SR)), 900) * zar(int(.09 * SR), .025); t = 0
    while t < d: ekle(y, s, t, .25 + .75 * t / d); t += .042
    return y[:n]
def kalabalik(d):
    n = int(d * SR); x = rng.standard_normal(n); y = hp(lp(x, 1600), 350); t = np.arange(n) / SR; e = np.minimum(1, t / .25) * np.exp(-np.maximum(0, t - .9) / (d / 3.2)); w = 1 + .25 * lp(rng.standard_normal(n), 6) * 60
    return y * e * np.clip(w, .4, 1.8) * 1.6
def uzgun():
    y = np.zeros(int(2.1 * SR))
    for i, (f, d) in enumerate([(311.1, .32), (293.7, .32), (277.2, .32), (261.6, .95)]):
        n = int(d * SR); t = np.arange(n) / SR; vib = 1 + (.012 * np.sin(2 * np.pi * 6 * t) if i == 3 else 0); ph = np.cumsum(f * vib) / SR
        x = lp(2 * (ph % 1) - 1, 1300) * np.minimum(1, t / .03) * np.minimum(1, (d - t) / .06); ekle(y, x, i * .34, .5)
    return y

def dongu():
    """112 BPM, 8 ölçü, La minör: davul, bas, akor ve arpej."""
    bt = 60 / 112; n = int(round(32 * bt * SR)); dr, ez = np.zeros(n + SR), np.zeros(n + SR)
    for b in range(32):
        ekle(dr, davul_tekme(), b * bt, .9 if b % 4 in (0, 2) else 0)
        if b % 2: ekle(dr, alkis(), b * bt, .5)
        if b % 8 == 5: ekle(dr, davul_tekme(), (b + .5) * bt, .7)
        for h in (0, .5): ekle(dr, zil(), (b + h) * bt, .35 if h else .2)
    ak = [(55.0, (220, 261.6, 329.6)), (43.65, (174.6, 220, 261.6)), (65.4, (196, 261.6, 329.6)), (49.0, (196, 246.9, 293.7))]
    for o in range(8):
        k, ses = ak[o % 4]; T = o * 4 * bt
        for i, v in enumerate((0, .75, 1.5, 2, 2.75, 3.5)): m = int(.3 * SR); ekle(ez, lp(testere(k * (2 if i % 3 == 2 else 1), m), 420) * zar(m, .16), T + v * bt, .75)
        for v in (0, 1.5, 2.5):
            m = int(.42 * SR); ekle(ez, lp(sum(testere(f * q, m) for f in ses for q in (1, 1.004)), 1700) * zar(m, .13) * np.minimum(1, np.arange(m) / 200), T + v * bt, .085)
        for i in range(16):
            m = int(.22 * SR); f = ses[(0, 1, 2, 1)[i % 4]] * (4 if o >= 4 and i % 8 == 6 else 2); ekle(ez, np.sin(2 * np.pi * f * np.arange(m) / SR) * zar(m, .06), T + i * bt / 4, .10)
    for x in (dr, ez): x[:SR] += x[n:]
    return dr[:n], ez[:n]


def main(sen_p, out):
    sen = json.load(open(sen_p, encoding='utf-8')); os.makedirs(out, exist_ok=True)
    soyle = model(); t, sahneler, konus = GIRIS, [], []
    fx = [('husus', 0), ('vusus', .42), ('kalabalik', .5)]
    for s in sen['sahne']:
        t0 = t; t += .38; soz = []; tip0 = s['tip']
        for r in s['soz']:
            y, ws = replik(soyle, r['kim'], r['t'], r.get('yuz') == 'mutlu'); L = len(y) / SR
            if r.get('ac'): fx += [('vusus', t - .05), ('kalabalik1' if r['ac'] == 1 else 'cin', t)]
            if r.get('odak') and tip0 != 'ara': fx.append(('cin2', t - .05))
            soz.append({**{k: v for k, v in r.items() if k != 't'}, 't0': round(t, 3), 't1': round(t + L, 3), 'k': [[w, round(a + t, 3), round(b + t, 3)] for w, a, b in ws]})
            konus.append((t, y, r['kim'])); t += L + .16
            if r.get('trampet'): fx.append(('trampet', t - .1)); t += 1.15
        t = max(t + .3, t0 + s.get('enAz', 0)); tip = s['tip']
        fx.append(('husus', t0 - .22))
        if tip == 'yaris':
            n = len(s['veri']['adim']); a = t0 + .9; ad = (t - .5 - a) / n; s['veri']['bas'], s['veri']['sure'] = round(a, 3), round(ad, 4)
            fx += [('tik', a + i * ad) for i in range(n)]
        if tip == 'cahil': fx.append(('uzgun', t0 + .1))
        if tip == 'tahmin': fx.append(('cin', t0 + .45))
        sahneler.append({'tip': tip, 't0': round(t0, 3), 't1': round(t, 3), 'veri': s['veri'], 'soz': soz, **({'karanlik': 1} if s.get('karanlik') else {})})
    son = t; t += CIKIS; fx += [('husus', son - .2), ('vusus', son + .15)]
    N = int(t * SR); ses = np.zeros(N)
    env = {'banu': np.zeros(int(t * FPS) + 2), 'koray': np.zeros(int(t * FPS) + 2)}
    for a, y, kim in konus:
        ekle(ses, y, a)
        for i in range(int(len(y) / SR * FPS)):
            p = y[int(i * SR / FPS):int((i + 1) * SR / FPS)]; env[kim][int(a * FPS) + i] = min(1, float(np.sqrt(np.mean(p ** 2))) / .17) if len(p) else 0
    # müzik: konuşma varken kısılır, cahil sahnesinde ve trampette davulsuz/kısık
    dr, ez = dongu(); kat = N // len(dr) + 1; dr, ez = np.tile(dr, kat)[:N], np.tile(ez, kat)[:N]
    ak = np.convolve((np.abs(ses) > .01).astype(float)[::441], np.ones(28) / 28, 'same'); ak = np.interp(np.arange(N), np.arange(len(ak)) * 441, np.clip(ak * 2.2, 0, 1))
    g = .30 - .175 * ak; gd = np.ones(N)
    for s in sahneler:
        a, b = int(s['t0'] * SR), int(s['t1'] * SR)
        if s['tip'] == 'cahil': g[a:b] *= .55; gd[a:b] = 0
        for r in s['soz']:
            if r.get('trampet'): i, j = int(r['t0'] * SR), int((r['t1'] + 1.3) * SR); g[i:j] *= .25; gd[i:j] = 0
    y = np.linspace(0, 1, int(.1 * SR)); g = np.convolve(g[::441], np.ones(9) / 9, 'same'); gd = np.convolve(gd[::441], np.ones(5) / 5, 'same'); xs = np.arange(len(g)) * 441
    muz = (dr * np.interp(np.arange(N), xs, gd) + ez) * np.interp(np.arange(N), xs, g)
    sus = int(1.6 * SR); muz[-sus:] *= np.linspace(1, 0, sus)
    ef = np.zeros(N); hazir = {'husus': (husus(), .28), 'vusus': (vusus(), .5), 'cin': (cin(), .3), 'cin2': (cin(740), .3), 'tik': (tik(), .10), 'trampet': (trampet(1.2), .34), 'kalabalik': (kalabalik(2.2), .22), 'kalabalik1': (kalabalik(4.5), .30), 'uzgun': (uzgun(), .3)}
    for ad, a in fx: ekle(ef, hazir[ad][0], a, hazir[ad][1])
    mix = ses * 1.9 + muz + ef; mix = np.tanh(mix * 1.05) * .92
    import wave
    with wave.open(out + '/ses.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32000).astype('<i2').tobytes())
    if os.environ.get('SES_YALIN'):
        with wave.open(out + '/konusma.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(ses * 2.5, -1, 1) * 32000).astype('<i2').tobytes())
    json.dump({**{k: sen[k] for k in ('rid', 'N', 'baslik', 'etiket', 'tema', 'kisi')}, 'sure': round(t, 3), 'giris': GIRIS, 'son': round(son, 3), 'fps': FPS, 'sahne': sahneler, 'env': {k: [round(float(x), 2) for x in v] for k, v in env.items()}}, open(out + '/zaman.json', 'w', encoding='utf-8'), ensure_ascii=False)
    print(f'ses: {t:.1f} sn, {len(konus)} replik')


if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
