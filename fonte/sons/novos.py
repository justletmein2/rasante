# sons novos, sintetizados do zero: python3 novos.py <pasta de saida>
import sys, subprocess, numpy as np
from scipy.signal import butter, sosfilt
SR = 44100; R = np.random.default_rng(3); OUT = sys.argv[1]
T = lambda d: np.arange(int(d * SR)) / SR
def fx(x, tipo, f, o=2): return sosfilt(butter(o, f, tipo, fs=SR, output='sos'), x)
def env(t, *p): return np.interp(t, [a for a, _ in p], [b for _, b in p])
def varre(x, f):   # passa-faixa que anda
    y = np.zeros_like(x); lo = bd = 0.0
    g = 2 * np.sin(np.pi * np.minimum(f, 7000) / SR)
    for i in range(len(x)): lo += g[i] * bd; hi = x[i] - lo - 0.5 * bd; bd += g[i] * hi; y[i] = bd
    return y
seno = lambda f: np.sin(2 * np.pi * np.cumsum(f) / SR)
def grava(nome, x, pico=0.9):
    x = np.tanh(x / (np.abs(x).max() + 1e-9) * 1.4); x = x / np.abs(x).max() * pico; n = int(0.01 * SR); x[-n:] *= np.linspace(1, 0, n)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '128k', f'{OUT}/{nome}.mp3'], input=x.astype(np.float32).tobytes(), check=True)
# tiro raspando: zunido rápido que cai de tom
t = T(0.34); f = env(t, (0, 2600), (0.12, 1900), (0.34, 700)); grava('zun', varre(R.standard_normal(len(t)), f) * env(t, (0, 0), (0.09, 1), (0.34, 0)) + 0.5 * seno(f * 0.9) * env(t, (0, 0), (0.08, 0.6), (0.3, 0)))
# carimbo do nome do chefão: pancada + metal + cauda
t = T(1.9); p = seno(env(t, (0, 190), (0.10, 70), (1.9, 38))) * np.exp(-t * 3.2) + 0.8 * fx(R.standard_normal(len(t)), 'lowpass', 1500) * np.exp(-t * 9) + 0.22 * sum(np.sin(2 * np.pi * q * t + i) * np.exp(-t * (2.2 + i * .5)) for i, q in enumerate([311, 467, 740, 1109, 1571])) + 0.35 * fx(R.standard_normal(len(t)), 'bandpass', [200, 900]) * np.exp(-t * 2.4); grava('impacto', p)
# tempo desacelerando: tudo escorrega pro grave, com batida de coração
t = T(2.1); f = env(t, (0, 1500), (0.5, 300), (2.1, 90)); q = varre(R.standard_normal(len(t)), f) * env(t, (0, 1), (0.5, .7), (2.1, .15)) + 0.7 * seno(env(t, (0, 420), (0.6, 95), (2.1, 58))) * env(t, (0, .8), (2.1, .3))
for b in (0.62, 0.80, 1.36, 1.54): s = T(0.25); n = int(b * SR); q[n:n + len(s)] += 1.5 * np.sin(2 * np.pi * np.cumsum(env(s, (0, 130), (0.25, 60))) / SR) * np.exp(-s * 16)
grava('lento', q)
# manobra em dupla: dois tons que sobem cruzando e estouram num acorde
t = T(1.8); u = 0.48; sobe = env(t, (0, .1), (u, 1), (u + .02, 0), (1.8, 0)); x = (seno(env(t, (0, 220), (u, 880), (1.8, 880))) + seno(env(t, (0, 880), (u * .5, 440), (u, 1318), (1.8, 1318)))) * sobe * 0.5; w = np.maximum(0, t - u); lig = (t > u); x += lig * (0.9 * seno(env(t, (0, 200), (u, 200), (u + .12, 70), (1.8, 40))) * np.exp(-w * 4) + 0.7 * fx(R.standard_normal(len(t)), 'bandpass', [300, 5000]) * np.exp(-w * 7) + 0.28 * sum(np.sin(2 * np.pi * q * t) for q in (440, 554.4, 659.3, 880, 1318.5)) * np.exp(-w * 3.2)); grava('dupla', x)
# água
def agua(d, forte, sobe):
    t = T(d); n = R.standard_normal(len(t)); x = fx(n, 'bandpass', [250, 6500]) * env(t, (0, 0), (0.015, 1), (0.16, .55), (d, 0)) ** 1.3 + forte * fx(R.standard_normal(len(t)), 'lowpass', 420) * np.exp(-t * 4) * 2.2
    for i in range(46):
        a = (R.random() ** 1.5) * (d - 0.25) + 0.05; s = T(0.05 + R.random() * 0.09); f0 = 300 + R.random() * 1100; y = np.sin(2 * np.pi * np.cumsum(env(s, (0, f0), (s[-1], f0 * 1.8))) / SR) * np.sin(np.pi * s / s[-1]) * (0.10 + 0.25 * R.random()); k = int(a * SR); x[k:k + len(y)] += y[:len(x) - k]
    return x
grava('tchbum', agua(1.7, 1, 0)); x = agua(1.4, .6, 1); grava('saiagua', x)

# paraquedas abrindo: pano correndo e o tranco
t = T(1.1); p = varre(R.standard_normal(len(t)), env(t, (0, 900), (0.16, 3200), (0.20, 1200), (1.1, 500))) * env(t, (0, 0), (0.15, .8), (0.18, 1), (0.30, .35), (1.1, 0)); v = np.maximum(0, t - .17); p += 1.3 * (t > .17) * fx(R.standard_normal(len(t)), 'bandpass', [180, 1900]) * np.exp(-v * 17); p *= 1 + .35 * np.sin(2 * np.pi * 13 * t) * (t > .3); grava('paraquedas', p)
def sino(notas, d, dec):
    t = T(d); x = np.zeros_like(t)
    for ini, f, vol in notas: u = np.maximum(0, t - ini); x += (t >= ini) * vol * np.exp(-u * dec) * np.minimum(1, u * 300) * (np.sin(2 * np.pi * f * u) + .45 * np.sin(2 * np.pi * 2 * f * u) * np.exp(-u * 4) + .18 * np.sin(2 * np.pi * 3.01 * f * u) * np.exp(-u * 9))
    return x
# resgate: sobe rapido e abre no acorde. medalha: fanfarra curta
t = T(1.5); grava('resgate', sino([(0, 659.3, .7), (.08, 830.6, .7), (.16, 987.8, .8), (.24, 1318.5, 1), (.24, 987.8, .5)], 1.5, 3.4) + .5 * varre(R.standard_normal(len(t)), env(t, (0, 700), (.24, 4200), (1.5, 1500))) * env(t, (0, 0), (.22, .7), (.5, .1), (1.5, 0)))
grava('medalha', sino([(0, 587.3, .8), (.11, 587.3, .6), (.22, 784, .9), (.38, 1174.7, 1), (.38, 987.8, .6), (.38, 784, .6)], 2.0, 2.4))
