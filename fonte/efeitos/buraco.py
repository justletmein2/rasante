# Assa o mapa do buraco negro: a luz é curvada de verdade (geodésicas de Schwarzschild, rs = 1) e cada pixel guarda ONDE no disco ela bate.
# O jogo só anima o disco em cima desse mapa. Saída: public/img/buraco.png, 3 painéis empilhados:
#   1) 1ª batida no disco (raio, cos, sen)  2) 2ª batida  3) (sombra, anel de luz, lado que vem na nossa direção)
import numpy as np, os
from PIL import Image
W, H, SS = 960, 600, 2; MX, MY = 12.8, 8.0            # campo que aparece (em raios do buraco)
INC, ROL, DIST, RMAX = np.radians(79), np.radians(11), 30.0, 16.0
w, h = W * SS, H * SS
sx, sy = np.meshgrid((np.arange(w) + .5) / w * 2 * MX - MX, MY - (np.arange(h) + .5) / h * 2 * MY)
c, s = np.cos(ROL), np.sin(ROL); X, Y = sx * c + sy * s, -sx * s + sy * c     # inclina o disco como na referência
cam = np.array([0, -np.sin(INC), np.cos(INC)]) * DIST; fr = -cam / DIST; di = np.array([1., 0, 0]); ci = np.cross(di, fr)
n = w * h; tela = X.ravel()[:, None] * di + Y.ravel()[:, None] * ci; d = fr * DIST + tela; d /= np.linalg.norm(d, axis=1)[:, None]
p = np.repeat(cam[None], n, 0); v = d.copy(); h2 = (np.cross(p, v)**2).sum(1)
bat = np.zeros((2, n, 2)); bat[:, :, 0] = 99; nb = np.zeros(n, int); cap = np.zeros(n, bool); vivo = np.ones(n, bool); rmin = np.full(n, 99.)
for _ in range(900):
    i = np.nonzero(vivo)[0]
    if not len(i): break
    P, V = p[i], v[i]; r = np.linalg.norm(P, axis=1); dt = np.clip(r * .045, .012, .6)[:, None]; ac = lambda q: -1.5 * h2[i][:, None] * q / (np.linalg.norm(q, axis=1)**5)[:, None]
    V1 = V + ac(P) * dt / 2; P1 = P + V1 * dt; V2 = V1 + ac(P1) * dt / 2; z0, z1 = P[:, 2], P1[:, 2]; cz = z0 * z1 < 0
    if cz.any():
        k = (z0 / (z0 - z1 + 1e-12))[:, None]; q = (P + (P1 - P) * k)[:, :2]
        for j in (0, 1): m = cz & (nb[i] == j); bat[j, i[m]] = q[m]; 
        nb[i[cz]] += 1
    p[i], v[i] = P1, V2; r1 = np.linalg.norm(P1, axis=1); rmin[i] = np.minimum(rmin[i], r1); cap[i[r1 < 1.01]] = True; vivo[i[(r1 < 1.01) | ((r1 > DIST * 1.15) & ((P1 * V2).sum(1) > 0))]] = False
cap |= vivo; paineis = []
red = lambda a: a.reshape(H, SS, W, SS, -1).mean((1, 3))
for j in (0, 1):
    r = np.linalg.norm(bat[j], axis=1); a = np.where(cap & (nb <= j), 0, np.minimum(r, RMAX)); u = bat[j] / np.maximum(r, 1e-9)[:, None]; u[nb <= j] = 0
    paineis.append(red(np.stack([a / RMAX, u[:, 0] * .5 + .5, u[:, 1] * .5 + .5], 1).reshape(h, w, 3)))
anel = np.exp(-np.abs(rmin - 1.5) * 9) * ~cap
r = np.maximum(np.linalg.norm(bat[0], axis=1), 1); dop = np.clip(.5 + .5 * bat[0][:, 0] / r, 0, 1)
paineis.append(red(np.stack([cap * 1., anel, dop], 1).reshape(h, w, 3)))
im = np.clip(np.round(np.concatenate(paineis) * 255), 0, 255).astype('u1'); s = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/img/buraco.png'); Image.fromarray(im).save(s); print(os.path.getsize(s) // 1024, 'KB')
