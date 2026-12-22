# Monta os sons das cenas do cockpit (public/sons/*.mp3) a partir de sons livres (CC0). Fontes: ver public/sons/CREDITOS.txt.
# Uso: python3 montar.py <pasta com os sons baixados> <pasta de saída>
import sys, subprocess, glob, numpy as np
from scipy.signal import butter, sosfilt
SR = 44100; S, OUT = sys.argv[1], sys.argv[2]
K = S + '/opengameart-kenney-sound-effect/sci-fi-sounds/sci-fi_sounds/Audio/'
L = S + '/l_12/swish-bamboo-stick-weapon-swhoshes/swoshes/swosh-%02d.flac'
P = S + '/l_11/31-pings-and-metal-filing-sounds/pings_and_scrapes/pings and scrapes/pings and scrapes - Marker #%d.wav'
M = S + '/l_10/100-cc0-metal-and-wood-sfx/100-CC0-wood-metal-SFX/'
R = S + '/l_11/18-random-video-game-sound-effects/sound_effects/sound_effects/'
def ler(f):
    d = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(d, np.float32).astype(float); return x / (np.abs(x).max() + 1e-9)
def filt(x, tipo, f, o=2): return sosfilt(butter(o, f, tipo, fs=SR, output='sos'), x)
def vel(x, v):   # toca com velocidade v (número ou função de 0..1 -> velocidade): muda tom e duração
    if callable(v):
        n = int(SR * v.dur); u = np.linspace(0, 1, n); pos = np.cumsum(np.vectorize(v)(u)) % (len(x) - 2)
    else: pos = np.arange(0, len(x) - 2, v)
    i = pos.astype(int); f = pos - i; return x[i] * (1 - f) + x[i + 1] * f
def curva(dur, *pts):
    f = lambda u: float(np.interp(u, [p[0] for p in pts], [p[1] for p in pts])); f.dur = dur; return f
def env(x, *pts): u = np.arange(len(x)) / SR; return x * np.interp(u, [p[0] for p in pts], [p[1] for p in pts])
def soma(dur, *cam):
    o = np.zeros(int(SR * dur))
    for t, g, x in cam: i = int(t * SR); n = min(len(x), len(o) - i); o[i:i + n] += x[:n] * g
    return o
def salvar(nome, x, pico=0.9, kb=80, fim=0.04, satura=1.4):
    x = filt(x, 'highpass', 45); x = x / np.abs(x).max(); x = np.tanh(x * satura); x = x / np.abs(x).max() * pico
    if fim: n = int(fim * SR); x[-n:] *= np.linspace(1, 0, n)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', f'{kb}k', '-map_metadata', '-1', f'{OUT}/{nome}.mp3'], input=x.astype(np.float32).tobytes(), check=True)
    print(nome, round(len(x) / SR, 2), 's')

# motor futurista em laço: corpo grave + "turbina" + sopro. Emenda por fusão cruzada; o arquivo tem 0,5 s a mais dos dois lados (o jogo repete só o miolo)
def laco(x, dur, cr=0.6):
    n, c = int(dur * SR), int(cr * SR); a = x[:n + c].copy(); w = np.sqrt(np.linspace(0, 1, c)); a[:c] = a[:c] * w + a[n:n + c] * w[::-1]; return a[:n]
D = 4.0
m = (laco(ler(K + 'spaceEngineSmall_000.ogg'), D) * 0.9 + laco(vel(ler(K + 'engineCircular_001.ogg'), 0.9), D) * 0.42 + laco(filt(ler(K + 'thrusterFire_002.ogg'), 'highpass', 140), D) * 0.8 + laco(filt(ler(K + 'spaceEngineLarge_002.ogg'), 'bandpass', [180, 1500]), D) * 0.22)
salvar('motor', np.concatenate([m[-SR // 2:], m, m[:SR // 2]]), 0.8, 96, 0, 1.0)

pulso, baque, grave = ler(K + 'forceField_001.ogg'), ler(K + 'impactMetal_001.ogg'), ler(K + 'lowFrequency_explosion_001.ogg')
sw = lambda n: ler(L % n)
fogo = ler(K + 'thrusterFire_004.ogg'); ar = ler(R + 'whoosh.wav'); ar2 = ler(R + 'whoosh2.wav'); ven = ler(S + '/l_9/air-woosh-move/air_move.wav')
# "tchunf": estalo metálico + soco de ar + pulso de energia que desce
tch = lambda g, v: soma(0.85, (0, 0.55, filt(baque, 'highpass', 70)), (0, 0.30, vel(ler(M + 'metal_close_01.ogg'), 0.8 * v)), (0.015, 0.75, vel(sw(43), 0.75 * v)), (0.03, g, vel(pulso, curva(0.6, (0, 1.9 * v), (0.35, 1.2 * v), (1, 0.8 * v)))), (0.05, 0.42, env(filt(vel(fogo, 1.7), 'bandpass', [250, 3000]), (0, 0), (0.05, 1), (0.6, 0))))
salvar('tchunf1', tch(0.55, 1.0)); salvar('tchunf2', tch(0.50, 1.22))
# swooshes: curto (giro) e grande (nuvem)
salvar('swoosh', soma(0.95, (0.0, 0.9, vel(sw(22), 0.42)), (0.10, 0.45, vel(ar, 0.62)), (0.05, 0.4, vel(ven[int(.15 * SR):], 1.5))))
salvar('nuvem', soma(1.5, (0, 0.8, vel(ven, 1.0)), (0.12, 0.55, vel(ar2, 0.36)), (0.1, 0.45, env(filt(vel(fogo, 2.2), 'bandpass', [500, 4500]), (0, 0), (0.45, 1), (1.3, 0)))))
# mergulho: vento crescendo + turbina subindo de tom
circ = ler(K + 'engineCircular_003.ogg'); lar = ler(K + 'spaceEngineLarge_001.ogg')
salvar('mergulho', soma(1.85, (0, 0.75, env(filt(vel(fogo, curva(1.85, (0, 1.2), (0.8, 3.4), (1, 2.6))), 'bandpass', [300, 5000]), (0, 0), (1.3, 1), (1.85, 0))), (0, 0.42, env(vel(circ, curva(1.85, (0, 0.55), (0.85, 1.7), (1, 1.4))), (0, 0), (1.2, 1), (1.85, 0))), (0, 0.35, env(vel(lar, curva(1.85, (0, 0.7), (1, 1.5))), (0, 0), (1.3, 1), (1.85, 0)))))
# puxada: tranco no fundo do mergulho, a nave rangendo e arrancando
salvar('puxada', soma(1.5, (0, 1.0, filt(grave, 'highpass', 55)), (0, 0.45, filt(ler(K + 'explosionCrunch_000.ogg'), 'lowpass', 1800)), (0.02, 0.35, vel(ler(M + 'metal_slam_01.ogg'), 0.8)), (0.05, 0.7, env(filt(vel(fogo, curva(1.4, (0, 3.2), (1, 1.4))), 'bandpass', [250, 4000]), (0, 0.2), (0.12, 1), (1.4, 0))), (0.10, 0.18, vel(ler(M + 'metal_spring_01.ogg'), 0.6))))
# metal raspando em câmera lenta, com pancadinhas
ra, rb = ler(P % 30)[:int(3 * SR)], ler(P % 27)
rasp = soma(1.5, (0, 0.8, env(filt(vel(ra, 0.55), 'bandpass', [500, 6000]), (0, 0), (0.05, 1), (1.2, 1), (1.45, 0))), (0, 0.4, env(filt(vel(rb, 0.38), 'bandpass', [400, 5000]), (0, 0), (0.1, 1), (1.45, 0))), (0, 0.9, vel(ler(M + 'metal_sheet_03.ogg'), 0.7)), (0.52, 0.55, vel(ler(M + 'metal_sheet_06.ogg'), 0.65)), (0.98, 0.7, vel(ler(M + 'metal_sheet_05.ogg'), 0.6)), (0, 0.7, vel(baque, 0.8)), (0.98, 0.5, baque))
salvar('raspa', rasp)
# escapa: estouro de poeira + a nave passando pela câmera (o tom sobe chegando e cai indo embora)
dop = curva(1.7, (0, 2.6), (0.12, 2.5), (0.30, 1.25), (1, 1.0))
salvar('escapa', soma(1.9, (0, 0.55, filt(ler(K + 'explosionCrunch_003.ogg'), 'highpass', 60)), (0, 0.9, env(filt(vel(fogo, dop), 'bandpass', [180, 6000]), (0, 0.25), (0.28, 1), (0.6, 0.6), (1.7, 0))), (0, 0.55, env(vel(circ, dop), (0, 0.2), (0.28, 1), (0.7, 0.4), (1.6, 0))), (0.10, 0.6, env(vel(sw(23), 1.1)[:int(1.5 * SR)], (0, 1), (0.5, 0.7), (1.4, 0)))))
# passagem: a nave entrando no vão (vento "fechando")
salvar('entravao', soma(1.2, (0, 0.8, env(vel(circ, curva(1.2, (0, 0.8), (1, 1.5))), (0, 0), (0.85, 1), (1.2, 0))), (0, 1, env(filt(vel(fogo, curva(1.2, (0, 1.4), (1, 3.4))), 'bandpass', [250, 5000]), (0, 0.1), (0.9, 1), (1.2, 0))), (0.42, 0.7, vel(sw(43), 0.5))))
# arrancada pra cima
salvar('arranca', soma(2.6, (0, 0.6, filt(grave, 'highpass', 60)), (0, 1, env(filt(vel(fogo, curva(2.6, (0, 1.2), (0.3, 3.2), (1, 1.6))), 'bandpass', [200, 5000]), (0, 0.3), (0.3, 1), (1.1, 0.7), (2.6, 0))), (0, 0.5, env(vel(circ, curva(2.6, (0, 0.6), (0.4, 1.6), (1, 1.9))), (0, 0.1), (0.5, 1), (1.4, 0.55), (2.6, 0)))))
# penduricalho / patadinha
salvar('chaveiro', soma(0.45, (0, 0.8, ler(M + 'keys_03.ogg')[:int(.4 * SR)]), (0, 0.5, vel(sw(25), 1.2))), 0.7, 64)
# último chefão: canhão carregando, o raio saindo, e a explosão grandona
B9 = S + '/l_9/birbotronicdoogdoog-misc-sound-effects/birbotronic-doogdoog-sfx/'
salvar('carrega', soma(1.95, (0, 0.55, env(filt(vel(ler(B9 + 'chargeup.mp3'), 1.62), 'lowpass', 3800), (0, 0), (0.3, 0.5), (1.85, 1), (1.95, 0))), (0, 0.6, env(vel(lar, curva(1.95, (0, 0.5), (1, 2.2))), (0, 0), (1.8, 1), (1.95, 0)))))
salvar('raio', soma(2.0, (0, 1.0, filt(grave, 'highpass', 55)), (0, 0.8, env(vel(lar, curva(2.0, (0, 1.5), (0.1, 0.85), (1, 0.7))), (0, 1), (1.4, 0.8), (2.0, 0))), (0, 0.6, env(filt(vel(fogo, 2.6), 'bandpass', [200, 5000]), (0, 1), (1.5, 0.8), (2.0, 0))), (0, 0.35, env(vel(ler(K + 'engineCircular_002.ogg'), curva(2.0, (0, 3.0), (0.12, 1.6), (1, 1.4))), (0, 1), (1.5, 0.7), (2.0, 0)))))
salvar('explosao', soma(3.2, (0, 1.0, filt(ler(K + 'lowFrequency_explosion_000.ogg'), 'highpass', 45)), (0, 0.8, ler(K + 'explosionCrunch_004.ogg')), (0.25, 0.7, vel(ler(K + 'explosionCrunch_003.ogg'), 0.7)), (0.8, 0.5, vel(ler(K + 'explosionCrunch_001.ogg'), 0.55)), (0.05, 0.4, env(filt(vel(fogo, curva(3.0, (0, 3), (1, 0.8))), 'bandpass', [90, 3000]), (0, 1), (3.0, 0)))))
