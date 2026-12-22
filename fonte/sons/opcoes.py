# Alternativas de som pras transições (o Lucas escolhe em public/estudo/sons.html). 4 estilos x 9 movimentos -> public/sons/op/<movimento>_<estilo>.mp3
# Uso: python3 opcoes.py <pasta com os sons livres (CC0)> <saída>.  Estilos: a = jato de verdade, b = nave espacial, c = cinema, d = fliperama
import sys, subprocess, numpy as np
from numba import njit
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100; S, OUT = sys.argv[1], sys.argv[2]; RNG = np.random.default_rng(7)
K = S + '/opengameart-kenney-sound-effect/sci-fi-sounds/sci-fi_sounds/Audio/'; P = S + '/l_11/31-pings-and-metal-filing-sounds/pings_and_scrapes/pings and scrapes/pings and scrapes - Marker #%d.wav'; M = S + '/l_10/100-cc0-metal-and-wood-sfx/100-CC0-wood-metal-SFX/'
def ler(f):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float); return x / (np.abs(x).max() + 1e-9)
def C(dur, *p):   # curva: pontos (segundo, valor) -> um valor por amostra
    t = np.arange(int(dur * SR)) / SR; return np.interp(t, [q[0] for q in p], [q[1] for q in p])
def E(dur, *p):   # curva em escala de afinação (Hz)
    t = np.arange(int(dur * SR)) / SR; return np.exp(np.interp(t, [q[0] for q in p], [np.log(q[1]) for q in p]))
def fx(x, tipo, f, o=2): return sosfilt(butter(o, f, tipo, fs=SR, output='sos'), x)
@njit
def _svf(x, fc, q, m):   # filtro que muda de frequência a cada amostra (0 grave, 1 faixa, 2 agudo)
    y = np.empty_like(x); a = b = 0.0
    for i in range(len(x)):
        g = np.tan(np.pi * min(fc[i], 19000.0) / 44100.0); k = 1.0 / q; h = 1.0 / (1.0 + g * (g + k)); v3 = x[i] - b; v1 = h * a + g * h * v3; v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b
        y[i] = v2 if m == 0 else k * v1 if m == 1 else x[i] - k * v1 - v2
    return y
def var(x, fc, q=0.9, m=1): return _svf(x[:len(fc)], fc[:len(x)], q, m)
def ruido(n): return RNG.standard_normal(n) * 0.33
def fase(f): return np.cumsum(f) / SR
def serra(f, det=(-.11, -.05, 0, .06, .12)):   # várias serras levemente desafinadas
    return sum(2 * ((fase(f * 2 ** (d / 12)) + RNG.random()) % 1) - 1 for d in det) / len(det) ** 0.7
def seno(f): return np.sin(2 * np.pi * fase(f))
def quad(f, d=0.5): return np.where(fase(f) % 1 < d, 1.0, -1.0)
def soma(dur, *cam):
    o = np.zeros(int(dur * SR))
    for t, g, x in cam: i = int(t * SR); n = min(len(x), len(o) - i); o[i:i + n] += x[:n] * g
    return o
def norm(x): return x / (np.abs(x).max() + 1e-9)
def tocar(x, v):   # muda velocidade/tom (número ou curva)
    p = np.arange(0, len(x) - 2, v) if np.isscalar(v) else np.cumsum(v); p = p[p < len(x) - 2]; i = p.astype(int); f = p - i; return x[i] * (1 - f) + x[i + 1] * f
def sala(x, dur=1.2, g=0.3, brilho=5000):   # eco de ambiente grande, abre pros dois lados
    n = int(dur * SR); t = np.arange(n) / SR; y = np.concatenate([x, np.zeros(n // 2)]); o = []
    for _ in (0, 1): r = fx(ruido(n), 'bandpass', [220, brilho]) * np.exp(-t * 6 / dur); r /= np.sqrt((r ** 2).sum()); o.append(y + g * fftconvolve(y, r)[:len(y)])
    return np.stack(o)
def lado(x, pan):   # passa de um lado pro outro (-1 esquerda, 1 direita)
    pan = np.interp(np.linspace(0, 1, x.shape[-1]), np.linspace(0, 1, len(pan)), pan) * 0.8; a = (pan + 1) * np.pi / 4; e, d = (x, x) if x.ndim == 1 else x; return np.stack([e * np.cos(a) * 1.41, d * np.sin(a) * 1.41])
def crocante(x, f=6000, bits=5): p = max(1, int(SR / f)); y = np.repeat(x[::p], p)[:len(x)]; q = 2 ** bits; return np.round(y * q) / q
def bate(dur, f0, f1, cai=6): t = np.arange(int(dur * SR)) / SR; return seno(f1 + (f0 - f1) * np.exp(-t * 28)) * np.exp(-t * cai)
def salvar(nome, x, alvo=-15.0, fim=0.06, sat=1.3):   # volume igualado pelo que o alto-falante do CELULAR toca (acima de 300 Hz)
    x = np.atleast_2d(x); x = np.stack([fx(fx(c, 'highpass', 55), 'lowpass', 2300, 1) if nome.endswith('_a') else fx(c, 'highpass', 55) for c in x]); x /= np.abs(x).max(); w = int(.25 * SR); m = fx(x.mean(0), 'highpass', 300, 4)
    r = max(np.sqrt((m[i:i + w] ** 2).mean()) for i in range(0, max(1, len(m) - w), w // 2)); g = min(10 ** (alvo / 20) / r, 3.2); x = np.tanh(x * g * sat) / np.tanh(sat) if g * sat > .2 else x * g; x = x * min(1, .92 / np.abs(x).max())
    if fim: n = int(fim * SR); x[:, -n:] *= np.linspace(1, 0, n)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(len(x)), '-i', '-', '-b:a', '112k', '-map_metadata', '-1', f'{OUT}/{nome}.mp3'], input=x.T.astype(np.float32).tobytes(), check=True)
    m2 = fx(x.mean(0), 'highpass', 300, 4); F = np.abs(np.fft.rfft(x.mean(0))) ** 2; fr = np.fft.rfftfreq(x.shape[1], 1 / SR); print(f'{nome:12s} {x.shape[1] / SR:.2f}s  celular {20 * np.log10(max(np.sqrt((m2[i:i + w] ** 2).mean()) for i in range(0, max(1, len(m2) - w), w // 2))):.1f} dB  centro {int((F * fr).sum() / F.sum())} Hz')
def laco(x, dur=4.0, cr=0.6):   # emenda o laço do motor sem estalo (0,5 s a mais de cada lado)
    n, c = int(dur * SR), int(cr * SR); a = x[:n + c].copy(); w = np.sqrt(np.linspace(0, 1, c)); a[:c] = a[:c] * w + a[n:n + c] * w[::-1]; a = a[:n]; h = SR // 2; return np.concatenate([a[-h:], a, a[:h]])

# ---- a: JATO DE VERDADE: sopro rouco da turbina + assobio fino + ar rasgando
decola = ler(S + '/l_3/starship-take-off/starship_take_off_0.mp3'); fogo = ler(K + 'thrusterFire_004.ogg'); fogo2 = ler(K + 'thrusterFire_001.ogg')
def jato(corpo, assobio=None, ga=0.10, rasga=0.35):   # corpo: Hz do sopro
    n = len(corpo); r = ruido(n + 10); am = 1 + 0.9 * fx(ruido(n), 'lowpass', 45) * 6; x = np.tanh(2.2 * var(r, corpo, 0.7) * am) + 0.55 * var(ruido(n), corpo * 0.38, 0.8) * 2 + rasga * var(ruido(n), np.minimum(corpo * 3.4, 11000), 0.6)
    if assobio is not None: x = x + ga * (seno(assobio) + 0.6 * seno(assobio * 1.503) + 0.35 * seno(assobio * 2.01)) * (1 + 0.2 * fx(ruido(n), 'lowpass', 30) * 5)
    return x
def chicote(dur, f0, f1, meio): return var(ruido(int(dur * SR)), E(dur, (0, f0), (meio, f1), (dur, f0 * .8)), 1.6) * C(dur, (0, 0), (meio * .8, .55), (meio, 1), (dur, 0)) ** 1.5
estalo = ler(M + 'metal_close_01.ogg'); lata = ler(M + 'metal_sheet_03.ogg')
salvar('virada_a', lado(soma(1.0, (0, .9, chicote(.8, 500, 3600, .24)), (0, .7, jato(E(.95, (0, 700), (.25, 1700), (.95, 600)), E(.95, (0, 2300), (.25, 3100), (.95, 2100))) * C(.95, (0, 0), (.22, 1), (.95, 0))), (0, .25, estalo)), [-.8, .8]))
salvar('mergulho_a', jato(E(1.7, (0, 520), (1.5, 2300), (1.7, 1900)), E(1.7, (0, 1500), (1.5, 4300), (1.7, 3900)), .16, .5) * C(1.7, (0, 0), (.3, .35), (1.45, 1), (1.7, 0)))
salvar('nuvem_a', sala(soma(1.3, (0, 1, var(ruido(int(1.3 * SR)), E(1.3, (0, 900), (.35, 4200), (1.3, 700)), .6) * C(1.3, (0, 0), (.25, 1), (.6, .7), (1.3, 0))), (0, .5, fx(ruido(int(1.2 * SR)), 'highpass', 4000) * C(1.2, (0, 0), (.3, .8), (1.2, 0)))), .7, .25))
salvar('puxada_a', soma(1.5, (0, .9, bate(.5, 220, 62)), (0, .5, norm(tocar(lata, .8))), (0, 1, jato(E(1.45, (0, 900), (.12, 2700), (1.45, 800)), E(1.45, (0, 3900), (1.45, 2300)), .14, .6) * C(1.45, (0, .2), (.10, 1), (.5, .75), (1.45, 0)))))
salvar('vao_a', jato(E(1.05, (0, 600), (.95, 2600), (1.05, 2600)), E(1.05, (0, 2100), (1.05, 3300)), .12, .55) * C(1.05, (0, .1), (.9, 1), (1.05, 0)) * (1 + .5 * np.sin(2 * np.pi * fase(E(1.05, (0, 6), (1.05, 26))))))
salvar('raspao_a', soma(1.45, (0, 1, norm(var(tocar(ler(P % 30), .8), E(1.4, (0, 2600), (1.4, 1500)), .5)) * C(1.4, (0, 0), (.04, 1), (1.15, .9), (1.4, 0))[:len(tocar(ler(P % 30), .8))]), (.0, .6, norm(tocar(ler(P % 27)[:3 * SR], .7))), (.05, .5, lata), (.62, .5, norm(tocar(lata, 1.25))), (0, .35, jato(E(1.4, (0, 420), (1.4, 420))) * .6)))
salvar('escapa_a', lado(soma(1.7, (0, 1, jato(E(1.7, (0, 2900), (.22, 2700), (.45, 1150), (1.7, 480)), E(1.7, (0, 4300), (.22, 4200), (.45, 2500), (1.7, 1900)), .2, .7) * C(1.7, (0, .25), (.25, 1), (.55, .55), (1.7, 0))), (.15, .4, fx(decola[int(5 * SR):int(6.4 * SR)], 'highpass', 200))), [-1, -.6, .5, 1, 1]))
salvar('subida_a', soma(2.7, (0, .7, bate(.4, 200, 70)), (0, 1, jato(E(2.7, (0, 700), (.35, 2400), (1.2, 2000), (2.7, 900)), E(2.7, (0, 1900), (.8, 4000), (2.7, 4600)), .13, .55) * C(2.7, (0, .1), (.3, 1), (1.2, .7), (2.7, 0)))))
salvar('motor_a', laco(jato(E(4.8, (0, 1000), (4.8, 1000)), E(4.8, (0, 2300), (4.8, 2300)), .10, .25)), -17, 0)

# ---- b: NAVE ESPACIAL: energia, serras desafinadas, zunido que sobe e desce
def energia(f, corte, q=2.2, voz=28): x = var(serra(f), corte, q, 0); return x + .35 * x * seno(np.full(len(x), voz * 1.0))
def anel(x, f): return x * seno(np.full(len(x), float(f)) if np.isscalar(f) else f)
salvar('virada_b', lado(sala(soma(.95, (0, .8, energia(E(.9, (0, 90), (.18, 330), (.9, 110)), E(.9, (0, 500), (.2, 5200), (.9, 500))) * C(.9, (0, 0), (.12, 1), (.9, 0))), (0, .5, chicote(.6, 900, 5000, .2)), (0, .4, bate(.3, 500, 110, 12))), .6, .25), [.7, -.7]))
salvar('mergulho_b', sala(energia(E(1.65, (0, 620), (1.55, 95), (1.65, 95)), E(1.65, (0, 1200), (1.3, 4800), (1.65, 900)), 3) * C(1.65, (0, 0), (.15, .7), (1.4, 1), (1.65, 0)) + .5 * var(ruido(int(1.65 * SR)), E(1.65, (0, 5000), (1.65, 900)), 1.5) * C(1.65, (0, 0), (1.3, 1), (1.65, 0)), .6, .2))
salvar('nuvem_b', sala(soma(1.2, (0, 1, var(ruido(int(1.2 * SR)), E(1.2, (0, 6500), (1.2, 900)), 3) * C(1.2, (0, 0), (.1, 1), (1.2, 0))), (0, .35, anel(serra(E(1.0, (0, 880), (1.0, 440))), E(1.0, (0, 1500), (1.0, 300))) * C(1.0, (0, 0), (.08, 1), (1.0, 0)))), 1.0, .45, 8000))
salvar('puxada_b', sala(soma(1.35, (0, 1, bate(.6, 700, 90, 5)), (0, .8, energia(E(1.3, (0, 60), (.7, 260), (1.3, 420)), E(1.3, (0, 4500), (.15, 900), (1.3, 5200)), 3.5, 40) * C(1.3, (0, 1), (.9, .8), (1.3, 0))), (0, .4, ler(K + 'forceField_001.ogg'))), .7, .25))
salvar('vao_b', energia(E(1.05, (0, 110), (1.05, 392)), E(1.05, (0, 700), (1.05, 6000)), 4, 34) * C(1.05, (0, .15), (.95, 1), (1.05, 0)) * (0.65 + .35 * np.sign(np.sin(2 * np.pi * fase(E(1.05, (0, 7), (1.05, 24)))))))
salvar('raspao_b', sala(soma(1.4, (0, 1, np.tanh(3 * anel(var(ruido(int(1.35 * SR)), C(1.35, (0, 2600), (.5, 3600), (.9, 2200), (1.35, 1500)), 5) * 2, C(1.35, (0, 190), (1.35, 120)))) * C(1.35, (0, 0), (.03, 1), (1.1, .85), (1.35, 0))), *[(t, .5, norm(ler(K + f'laserSmall_00{i % 5}.ogg'))) for i, t in enumerate((.05, .31, .52, .83, 1.02))]), .5, .2))
salvar('escapa_b', lado(sala(energia(E(1.55, (0, 520), (.2, 500), (.42, 240), (1.55, 130)), E(1.55, (0, 6500), (.4, 3200), (1.55, 600)), 2.5) * C(1.55, (0, .3), (.22, 1), (.5, .6), (1.55, 0)) + .4 * var(ruido(int(1.55 * SR)), E(1.55, (0, 5000), (.4, 2000), (1.55, 700)), 1) * C(1.55, (0, .3), (.22, 1), (1.55, 0)), .8, .3), [-1, -.5, .6, 1, 1]))
salvar('subida_b', sala(soma(2.6, (0, .8, bate(.5, 500, 80, 7)), (0, 1, energia(E(2.5, (0, 82), (.4, 165), (2.5, 660)), E(2.5, (0, 600), (.5, 3800), (1.6, 6000), (2.5, 2500)), 2.6) * C(2.5, (0, .2), (.3, 1), (1.6, .7), (2.5, 0)))), .8, .25))
x = energia(E(4.8, (0, 110), (4.8, 110)), 1500 + 500 * np.sin(2 * np.pi * .5 * np.arange(int(4.8 * SR)) / SR), 2.0, 22); salvar('motor_b', laco(x + .18 * seno(E(4.8, (0, 1320), (4.8, 1320))) + .12 * var(ruido(len(x)), E(4.8, (0, 2600), (4.8, 2600)), 1)), -17, 0)

# ---- c: CINEMA: batida funda com eco enorme, metal, sopro que cresce ao contrário
def trovao(dur, f=(110, 164.8, 220), q=1.6): n = int(dur * SR); s = sum(serra(np.full(n, h)) for h in f); return np.tanh(1.6 * var(s, E(dur, (0, 4200), (.25, 2200), (dur, 350)), q, 0)) * C(dur, (0, 0), (.015, 1), (dur * .5, .55), (dur, 0))
def soco(g=1): return soma(1.2, (0, 1.0, bate(.9, 260, 52, 4)), (0, .6, norm(fx(ler(K + 'explosionCrunch_000.ogg'), 'highpass', 250))), (0, .5, norm(ler(M + 'metal_slam_01.ogg')))) * g
def cresce(dur, a=1200, b=5200): n = int(dur * SR); return (var(ruido(n), E(dur, (0, a), (dur, b)), .8) + .3 * fx(ruido(n), 'highpass', 5000)) * (np.arange(n) / n) ** 2.6
salvar('virada_c', sala(soma(1.0, (0, .9, soco(.8)), (0, .7, chicote(.7, 400, 2600, .2)), (.0, .25, norm(ler(P % 12)))), 1.5, .5))
salvar('mergulho_c', sala(soma(1.7, (0, 1, cresce(1.62)), (0, .45, var(serra(E(1.62, (0, 220), (1.62, 415))), E(1.62, (0, 500), (1.62, 3800)), 1.2, 0) * C(1.62, (0, 0), (1.6, 1), (1.62, 0)) ** 1.6)), .5, .25))
salvar('nuvem_c', sala(soma(1.1, (0, .9, chicote(1.0, 300, 1900, .3)), (0, .5, fx(ruido(int(.9 * SR)), 'bandpass', [1500, 7000]) * C(.9, (0, 0), (.25, 1), (.9, 0)) ** 2)), 1.8, .6, 6500))
salvar('puxada_c', sala(soma(1.7, (0, 1, soco()), (0, .8, trovao(1.6))), 1.9, .5))
salvar('vao_c', sala(soma(1.1, (0, .9, cresce(1.03, 700, 3800)), *[(t, .55, bate(.25, 420, 95, 14)) for t in (0, .3, .55, .74, .88, .98)]), .8, .3))
salvar('raspao_c', sala(soma(1.45, (0, .9, norm(tocar(ler(P % 30), .5))[:int(1.4 * SR)] * C(1.4, (0, 0), (.05, 1), (1.4, .2))[:min(int(1.4 * SR), len(tocar(ler(P % 30), .5)))]), (0, .6, bate(1.0, 180, 58, 3)), (0, .45, trovao(1.4, (98, 103.8, 196), 1.2)), (.7, .5, norm(tocar(ler(M + 'metal_falling_01.ogg'), .6)))), 1.8, .5))
salvar('escapa_c', lado(sala(soma(1.7, (0, .55, soco()), (0, 1, jato(E(1.6, (0, 2000), (.2, 1900), (.5, 800), (1.6, 380))) * C(1.6, (0, .3), (.22, 1), (.6, .5), (1.6, 0)))), 1.7, .5), [-.8, .2, .8, .8]))
salvar('subida_c', sala(soma(2.6, (0, .8, soco()), (0, .7, trovao(2.4, (146.8, 220, 293.7, 440), 1.1)), (0, .5, jato(E(2.4, (0, 700), (.5, 1700), (2.4, 700))) * C(2.4, (0, 0), (.4, 1), (2.4, 0)))), 1.9, .45))
n = int(4.8 * SR); salvar('motor_c', laco(np.tanh(var(serra(np.full(n, 82.4)) + .6 * serra(np.full(n, 164.8)), np.full(n, 1300.), .9, 0) * (1 + .5 * np.sin(2 * np.pi * 13 * np.arange(n) / SR))) + .5 * var(ruido(n), np.full(n, 900.), .7)), -17, 0)

# ---- d: FLIPERAMA: ondas quadradas e chiado de 16 bits, no espírito do Twin Cobra
def esc(dur, notas, passo): n = int(dur * SR); i = (np.arange(n) / (passo * SR)).astype(int) % len(notas); return np.array(notas, float)[i]
def chi(dur, f, f2=None): return crocante(norm(ruido(int(dur * SR))), 1, 4) if False else np.repeat(np.sign(RNG.standard_normal(int(dur * 20000))), 3)[:int(dur * SR)] if f is None else (lambda c: np.sign(np.interp(c % 65536, np.arange(65536), RNG.standard_normal(65536))))(np.floor(np.cumsum(E(dur, (0, f), (dur, f2 or f)) / SR)))
salvar('virada_d', soma(.55, (0, .6, quad(E(.5, (0, 260), (.18, 1250), (.5, 320)), .25) * C(.5, (0, 1), (.3, .8), (.5, 0))), (0, .5, chi(.4, 9000, 2500) * C(.4, (0, 1), (.4, 0)))))
salvar('mergulho_d', soma(1.65, (0, .7, quad(E(1.6, (0, 1500), (1.6, 170)) * (1 + .03 * np.sign(np.sin(2 * np.pi * 14 * np.arange(int(1.6 * SR)) / SR))), .3) * C(1.6, (0, .5), (1.5, 1), (1.6, 0))), (0, .4, chi(1.6, 1500, 9000) * C(1.6, (0, 0), (1.5, 1), (1.6, 0)))))
salvar('nuvem_d', chi(.9, 14000, 4000) * C(.9, (0, 0), (.12, 1), (.9, 0)))
salvar('puxada_d', soma(1.1, (0, 1, chi(.7, 5000, 600) * C(.7, (0, 1), (.7, 0))), (0, .7, quad(E(.35, (0, 420), (.35, 60))) * C(.35, (0, 1), (.35, 0))), (.25, .5, quad(E(.8, (0, 180), (.8, 1400)), .25) * C(.8, (0, .6), (.65, 1), (.8, 0)))))
salvar('vao_d', quad(esc(1.05, [330, 392, 494, 587, 659, 784, 988, 1175], .065) * C(1.05, (0, 1), (1.05, 1.5)), .25) * C(1.05, (0, .5), (1, 1), (1.05, 0)))
salvar('raspao_d', soma(1.35, (0, 1, chi(1.3, 7000, 5000) * (np.sin(2 * np.pi * 17 * np.arange(int(1.3 * SR)) / SR) > -.2) * C(1.3, (0, 1), (1.1, .8), (1.3, 0))), (0, .4, quad(esc(1.3, [1760, 1320, 1976, 1480], .03), .12) * C(1.3, (0, 1), (1.3, 0)))))
salvar('escapa_d', lado(soma(1.2, (0, .7, quad(E(1.15, (0, 900), (.2, 980), (.4, 480), (1.15, 170)), .3) * C(1.15, (0, .5), (.2, 1), (1.15, 0))), (0, .6, chi(1.15, 11000, 2200) * C(1.15, (0, .4), (.2, 1), (1.15, 0)))), [-1, 0, 1, 1]))
salvar('subida_d', soma(2.3, (0, .7, quad(E(2.2, (0, 130), (2.2, 1600)) * esc(2.2, [1, 1.26, 1.5, 2], .05), .25) * C(2.2, (0, .8), (1.4, .8), (2.2, 0))), (0, .5, chi(1.6, 3000, 11000) * C(1.6, (0, 1), (1.6, 0)))))
n = int(4.8 * SR); salvar('motor_d', laco(.7 * quad(np.full(n, 98.) * (1 + .02 * np.sign(np.sin(2 * np.pi * 11 * np.arange(n) / SR))), .35) + .35 * chi(4.8, 3500)), -18, 0)

# ---- extras: vento de virar a esquina na perseguição (3 variações, pra não repetir) e o aviso de que a esquiva voltou
for i, (meio, f0, f1, dur) in enumerate(((.30, 480, 1900, 1.05), (.26, 560, 2300, .95), (.36, 420, 1650, 1.15))):
    n = int(dur * SR); forma = C(dur, (0, 0), (meio * .55, .30), (meio, 1), (meio + .22, .5), (dur, 0)) ** 1.25
    salvar(f'esquina_{i + 1}', (1.0 * var(ruido(n), E(dur, (0, f0), (meio, f1), (dur, f0 * .75)), .85) + .55 * var(ruido(n), E(dur, (0, f0 * .5), (meio, f1 * .42), (dur, f0 * .4)), 1.0) + .22 * var(ruido(n), E(dur, (0, 2600), (meio, 5200), (dur, 2200)), 1.2)) * forma * (1 + .35 * fx(ruido(n), 'lowpass', 18) * 9), -15, .1)
d = .34; sino = lambda f, cai: (seno(np.full(int(d * SR), f)) + .28 * seno(np.full(int(d * SR), f * 2.0)) + .10 * seno(np.full(int(d * SR), f * 3.01))) * np.exp(-np.arange(int(d * SR)) / SR * cai) * C(d, (0, 0), (.004, 1), (d, 1))
salvar('pronta', soma(.42, (0, .7, sino(1174.7, 16)), (.075, 1, sino(1760.0, 11))), -19, .05, .6)
