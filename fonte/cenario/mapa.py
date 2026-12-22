# Objetos do mapa visto de cima, das cinco paisagens (usa a forja das naves). Unidades do jogo, base em y=0, frente = -z.
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../naves'))
from forja import *
MAT.update({
  'Tronco': ('#8a5f3c', 0, .9, 0), 'Tronco2': ('#6b4630', 0, .9, 0), 'FolhaA': ('#7fb03c', 0, .9, 0), 'FolhaB': ('#5c9436', 0, .9, 0), 'FolhaC': ('#a5c24c', 0, .9, 0), 'FolhaD': ('#3f7a38', 0, .9, 0), 'FolhaE': ('#356a3a', 0, .9, 0), 'Coco': ('#a0622e', 0, .9, 0),
  'PedraC': ('#b59a86', 0, .9, 0), 'PedraC2': ('#94786c', 0, .9, 0), 'PedraL': ('#c4704a', 0, .9, 0), 'PedraL2': ('#a5533a', 0, .9, 0), 'AreiaT': ('#e3b67c', 0, .9, 0), 'PedraF': ('#6f7484', 0, .9, 0), 'PedraF2': ('#565b6c', 0, .9, 0), 'NeveT': ('#f2f7fb', 0, .9, 0), 'GeloA': ('#8fd0e2', 0, .5, 0), 'GeloB': ('#b9e6ee', 0, .5, 0),
  'PedraV': ('#4d4250', 0, .9, 0), 'PedraV2': ('#383040', 0, .9, 0), 'CinzaV': ('#75697a', 0, .9, 0), 'Lava': ('#ff8a2a', 0, 1, 1.6), 'LavaC': ('#ffd76a', 0, 1, 2), 'Pinho': ('#2f6a55', 0, .9, 0), 'Pinho2': ('#25564a', 0, .9, 0),
  'Branco': ('#f4ede0', 0, .7, 0), 'Vermelho': ('#cf4436', 0, .7, 0), 'Telha': ('#c9603c', 0, .8, 0), 'Palha': ('#d8b060', 0, .9, 0), 'LuzF': ('#ffe9a0', 0, 1, 2), 'Cacto': ('#5f8f4e', 0, .9, 0), 'Flor': ('#f07a9a', 0, .9, 0), 'Madeira': ('#a5734a', 0, .9, 0),
  'FachadaA': ('#4c5878', 0, .6, 0), 'FachadaB': ('#7a4e58', 0, .6, 0), 'FachadaC': ('#3f6b74', 0, .6, 0), 'FachadaD': ('#8a6650', 0, .6, 0), 'Laje': ('#555b72', 0, .8, 0), 'Laje2': ('#40455a', 0, .8, 0), 'Maq': ('#7c8296', .2, .6, 0), 'Nuvem': ('#ffffff', 0, 1, 0), 'Verm': ('#ff4a4a', 0, 1, 1.4)})
R = np.random.RandomState
class Obj(Nave):
    corte = 60
    def pedra(s, mat, x, z, y0, y1, rx, rz=None, topo=None, sem=1, n=7, bis=.3, cortes=6, fino=.8, jit=.2, incl=.08):   # rocha lapidada: casco convexo com cantos cortados; topo de outro material
        r = R(sem); rz = rz or rx; h = y1 - y0; P = []; ang = (np.arange(n) + (r.rand(n) - .5) * .6) / n * 6.2832 + r.rand() * 6; q = 1 + (r.rand(n) - .5) * 2 * jit; t = (r.rand(2) - .5) * 2 * incl
        for u, e in ((0, 1.0), (.3, 1.04), (.72, .97), (1, fino)):
            for i in range(n): k = q[i] * e * (1 + (r.rand() - .5) * .08); a, b = np.cos(ang[i]) * rx * k, np.sin(ang[i]) * rz * k; P.append((x + a, y0 + h * u + (a * t[0] + b * t[1] if u == 1 else 0), z + b))
        bm = bmesh.new(); [bm.verts.new(p) for p in P]; bmesh.ops.convex_hull(bm, input=bm.verts)
        for _ in range(cortes): a = r.rand() * 6.28; N_ = V(np.cos(a) / rx, (r.rand() - .3) * .9 / max(rx, h * .5), np.sin(a) / rz); N_ /= np.linalg.norm(N_); d = [N_ @ np.array(v.co) for v in bm.verts]; lim = max(d) - (max(d) - min(d)) * (.05 + r.rand() * .13); g = bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=Vector(N_ * lim), plane_no=Vector(N_), clear_outer=True); bmesh.ops.holes_fill(bm, edges=[e for e in g['geom_cut'] if isinstance(e, bmesh.types.BMEdge)], sides=0)
        pts = [tuple(v.co) for v in bm.verts]; bm.free(); s.peca(mat, pts, None, bis)
        if topo: no, m, T = s.P.pop(); s.P.append((no, m, [q for q in T if q[1][1] < .8])); s.P.append((no, topo, [q for q in T if q[1][1] >= .8]))
        return s
    def copa(s, mat, c, r, sem, n=22, ach=.8, bis=.0):   # copa de árvore: bola lapidada irregular
        g = R(sem); p = g.normal(size=(n, 3)); p /= np.linalg.norm(p, axis=1)[:, None]; p *= (.86 + g.rand(n) * .22)[:, None]; p[:, 1] = np.maximum(p[:, 1], -.45) * ach; return s.peca(mat, np.array(c) + p * r, None, bis)
def palmeira(i):
    r = R(i); N = Obj(f'palmeira{i}'); alt = 11.5 + i * 1.4; cv = (2.6, -2.2, 1.2)[i % 3]; T = [V(cv * (u**1.7), alt * u, (r.rand() - .5) * .3) for u in np.linspace(0, 1, 4)]
    for a, b, k in zip(T, T[1:], range(3)): N.cil('Tronco' if k % 2 else 'Tronco2', a - V(0, .15, 0), b, .62 - k * .1, .52 - k * .1, 5, 0)
    t = T[-1]; [N.copa('Coco', t + V(np.cos(q) * .6, -.5, np.sin(q) * .6), .42, int(q * 9), 6, 1) for q in (0, 2.1, 4.2)]; nf = 9
    for k in range(nf):
        a = k / nf * 6.283 + r.rand() * .3; L = 5.6 + r.rand() * 1.4; d = V(np.cos(a), 0, np.sin(a)); w = V(-d[2], 0, d[0]); m = ('FolhaA', 'FolhaB', 'FolhaC')[k % 3]; q = [t + V(0, .25, 0), t + d * L * .38 + V(0, 1.15, 0), t + d * L * .75 + V(0, .35, 0), t + d * L + V(0, -1.5, 0)]; lg = [.18, .85, .75, .06]
        for lado in (1, -1):   # cada folha é um "V" invertido em três lances
            v = []; [v.extend([q[j], q[j] + w * lado * lg[j] - V(0, .42 * (lg[j] > .3), 0)]) for j in range(4)]; F = []
            for j in range(3): b = j * 2; F += [[b, b + 1, b + 3, b + 2]]
            N.peca(m, v, F, 0, cima=True)
    return N
def mata(i):   # moita de árvores: 3-4 copas juntas
    r = R(50 + i); N = Obj(f'mata{i}'); M = ['FolhaD', 'FolhaB', 'FolhaE', 'FolhaA']
    for k in range(4): a = k * 1.9 + r.rand(); q = 2.5 * (k > 0); rr = 2.5 + r.rand() * 1.1 - .4 * (k > 0); c = V(np.cos(a) * q, 2.6 + r.rand() * 1.6 - .6 * (k > 0), np.sin(a) * q); N.copa(M[(k + i) % 4], c, rr, i * 9 + k, 14, .85, 0); N.copa(M[(k + i + 1) % 4 if k else 3], c + V(-.7, rr * .42, .1), rr * .62, i * 9 + k + 40, 9, .8, 0)
    return N
def arbusto(i): N = Obj(f'arbusto{i}'); r = R(i + 5); [N.copa(['FolhaB', 'FolhaC', 'FolhaA'][(k + i) % 3], (np.cos(k * 2.1) * 1.0, .5, np.sin(k * 2.1) * 1.0), 1.0 + r.rand() * .5, k + i * 7, 12, .8, 0) for k in range(3)]; i == 1 and [N.copa('Flor', (np.cos(k * 1.3) * 1.3, 1.1 + r.rand() * .4, np.sin(k * 1.3) * 1.3), .26, k, 8, 1) for k in range(5)]; return N
def rochas(nome, i, m1, m2, topo=None, esc=1.0):
    N = Obj(f'{nome}{i}'); r = R(80 + i + sum(map(ord, nome))); N.pedra(m1, 0, 0, -1, (3.4 + r.rand() * 1.8) * esc, 2.6 * esc, 2.1 * esc, topo, 10 + i, 6, 0, 4)
    for k in range(2 + i % 2): a = r.rand() * 6.28; N.pedra(m2 if k % 2 else m1, np.cos(a) * 2.8 * esc, np.sin(a) * 2.4 * esc, -1, (1.2 + r.rand() * 1.4) * esc, (1.1 + r.rand() * .6) * esc, None, topo, 30 + i * 5 + k, 5, 0, 3)
    return N
def farol():
    N = Obj('farol'); N.pedra('PedraC', 0, 0, -1, 1.6, 4.2, 3.6, None, 3, 8, .3); A = [(1.6, 1.75), (5.2, 1.5), (8.8, 1.27), (12.4, 1.05), (15.0, .92)]
    for k, ((y0, r0), (y1, r1)) in enumerate(zip(A, A[1:])): N.cil('Vermelho' if k % 2 else 'Branco', (0, y0, 0), (0, y1, 0), r0, r1, 12, .04)
    N.cil('Escuro', (0, 15.0, 0), (0, 15.4, 0), 1.5, None, 12, .05); N.cil('LuzF', (0, 15.4, 0), (0, 16.9, 0), .78, None, 10, 0); N.cil('Vermelho', (0, 16.9, 0), (0, 18.3, 0), 1.2, .08, 10, .03)
    N.em(V(3.0, 1.4, 1.2)); casa(N, .55); return N
def casa(N, k=1.0, teto='Telha'): N.loft('Branco', [(-2.2 * k, chan(0, 1.3 * k, 1.9 * k, 1.3 * k, .05)), (2.2 * k, chan(0, 1.3 * k, 1.9 * k, 1.3 * k, .05))], .05 * k); N.peca(teto, [(x * 2.35 * k, 2.55 * k, z * 2.6 * k) for x in (-1, 1) for z in (-1, 1)] + [(x * 2.35 * k, 2.35 * k, z * 2.6 * k) for x in (-1, 1) for z in (-1, 1)] + [(0, 4.1 * k, z * 2.6 * k) for z in (-1, 1)], None, .06 * k); N.caixa('Madeira', (0, .85 * k, 2.22 * k), (.42 * k, .85 * k, .05), 0); N.caixa('Janela', (1.92 * k, 1.5 * k, .4 * k), (.03, .38 * k, .45 * k), 0); return N
def cabana(i):
    N = Obj(f'cabana{i}'); 
    if i == 0: casa(N, 1.0); N.em(V(4.4, 0, -.8), rot(0, 70, 0)); casa(N, .72)
    else:   # palhoça com píer
        [N.cil('Madeira', (x, 0, z), (x, 1.6, z), .16, None, 6, 0) for x in (-1.5, 1.5) for z in (-1.4, 1.4)]; N.cil('Palha', (0, 1.4, 0), (0, 4.4, 0), 3.0, .12, 9, .08); N.cil('Madeira', (0, 1.3, 0), (0, 1.5, 0), 2.1, None, 9, .03)
    return N
def pilar(i):   # agulha de pedra do cânion
    r = R(90 + i); N = Obj(f'pilar{i}'); N.corte = 9; y = -1; w = 4.6 - i * .5; k = 0; H = (17, 21, 14)[i]
    while y < H - 2: d = min(H - y, 4.5 + r.rand() * 4); N.pedra('PedraL' if k % 2 else 'PedraL2', (r.rand() - .5) * .8, (r.rand() - .5) * .8, y, y + d, w, w * .85, 'AreiaT', 7 * i + k, 6, 0, 5, .84); y += d - .25; w *= .80 + r.rand() * .16; k += 1
    for q in range(3): a = r.rand() * 6.28; N.pedra('PedraL2', np.cos(a) * 5, np.sin(a) * 4.4, -1, 1 + r.rand() * 2.6, 1.3 + r.rand(), None, 'AreiaT', 60 + q + i * 4, 6, 0)
    return N
def cacto(i): N = Obj(f'cacto{i}'); N.cil('Cacto', (0, 0, 0), (0, 4.6, 0), .55, .48, 6, 0); [(N.cil('Cacto', (0, y, 0), (s * 1.4, y + .2, 0), .34, None, 5, 0), N.cil('Cacto', (s * 1.4, y, 0), (s * 1.4, y + 1.9, 0), .36, .30, 5, 0)) for s, y in ((1, 1.7), (-1, 2.4))]; N.copa('Flor', (0, 4.7, 0), .34, 3, 8, 1); return N
def pinheiro(i):   # leve: vai às centenas
    r = R(20 + i); N = Obj(f'pinheiro{i}'); H = 10.5 + i * 2; N.cil('Tronco2', (0, -.3, 0), (0, H * .25, 0), .42, .34, 6, 0)
    for k in range(4): y = H * (.16 + k * .20); w = (3.1 - k * .62) * (1 + i * .1); N.cil('Pinho' if (k + i) % 2 else 'Pinho2', (0, y, 0), (0, y + H * .30, 0), w, .12, 7, 0, 'corpo', k * .4); N.cil('NeveT', (-.12, y + H * .085, -.10), (-.05, y + H * .315, -.05), w * .74, .06, 7, 0, 'corpo', k * .4 + .2)
    return N
def iceberg(i): N = Obj(f'iceberg{i}'); N.pedra('GeloA', 0, 0, -1.5, 4.2 + i * 2, 4.4, 3.4, 'NeveT', 7 + i, 7, 0, 7, .7); N.pedra('GeloB', 3.4, 1.6, -1.5, 2.2, 2.2, None, 'NeveT', 17 + i, 6, 0); N.pedra('GeloA', -3.6, -1.2, -1.5, 1.2, 1.7, None, 'NeveT', 27 + i, 6, 0); return N
def vulcao(i):
    r = R(5 + i); N = Obj(f'vulcao{i}'); N.corte = 9; H = (17, 13)[i]; W = (11.5, 9.5)[i]; n = 11; g = lambda u, y, s: [(np.cos(k / n * 6.283) * W * u * (1 + (R(s * 50 + k).rand() - .5) * .22), y + (R(s * 70 + k).rand() - .5) * .8 * (0 < y < H), np.sin(k / n * 6.283) * W * u * (1 + (R(s * 50 + k).rand() - .5) * .22)) for k in range(n)]
    A = [g(1.05, -1, 1), g(.80, H * .22, 2), g(.55, H * .52, 3), g(.35, H * .82, 4), g(.27, H, 5), g(.17, H * .90, 6)]; v = [p for a in A for p in a]; F = [[j * n + k, j * n + (k + 1) % n, (j + 1) * n + (k + 1) % n, (j + 1) * n + k] for j in range(5) for k in range(n)]
    for j, m in ((0, 'PedraV'), (1, 'PedraV2'), (2, 'PedraV'), (3, 'PedraV2'), (4, 'PedraV2')): N.peca(m, v, F[j * n:(j + 1) * n], .0)
    N.torno('LavaC', [(0, H * .90), (W * .18, H * .90), (W * .15, H * .93), (0, H * .935)], n)
    for k in (1, 4, 8):   # línguas de lava descendo
        a = k / n * 6.283 + .28; d = V(np.cos(a), 0, np.sin(a)); w = V(-d[2], 0, d[0]); q = [(.275, H * 1.0, .5), (.36, H * .82, .7), (.56, H * .52, .55), (.72 + r.rand() * .1, H * .30, .25)]
        for (u0, y0, l0), (u1, y1, l1) in zip(q, q[1:]): p0, p1 = d * W * u0 + V(0, y0, 0), d * W * u1 + V(0, y1, 0); nn = V(0, .35, 0) + d * .35; N.peca('Lava', [p0 + w * l0 + nn, p0 - w * l0 + nn, p1 + w * l1 + nn, p1 - w * l1 + nn, p0 - d * .3, p1 - d * .3], None, 0)
    return N
def seca(i): N = Obj(f'seca{i}'); r = R(i); N.cil('PedraV2', (0, 0, 0), (.4, 4.2, 0), .45, .22, 6, .04); [N.cil('PedraV2', (.1 * k, 1.4 + k * .7, 0), (np.cos(k * 2.2) * 2.2, 3.2 + k * .8, np.sin(k * 2.2) * 2.0), .2, .05, 5, 0) for k in range(4)]; return N
def predio(i):   # módulo de altura 20 (o jogo estica): janelas são pintadas na hora
    N = Obj(f'predio{i}'); N.corte = 12; m = 'Fachada' + 'ABCDAC'[i]; MAT['Laje_%d' % i] = (['#5d6480', '#7c5a60', '#4c7078', '#86705e', '#665a78', '#54687a'][i], 0, .8, 0); MAT['LajeB_%d' % i] = (['#4a5068', '#62484e', '#3e5a62', '#6a594c', '#504660', '#435464'][i], 0, .8, 0); L = lambda w, d, y, x=0, z=0: (N.caixa('Laje_%d' % i, (x, y + .25, z), (w + .25, .3, d + .25), .08), N.caixa('LajeB_%d' % i, (x, y + .5, z), (w - .45, .12, d - .45), 0))
    if i == 0: N.caixa(m, (0, 10, 0), (7.2, 10, 7.2), .12); L(7.2, 7.2, 20)
    elif i == 1: N.caixa(m, (0, 6, 0), (8, 6, 8), .12); L(8, 8, 12); N.caixa(m, (-.8, 16, -.8), (5.4, 4.2, 5.4), .12); L(5.4, 5.4, 20, -.8, -.8)
    elif i == 2: N.cil(m, (0, 0, 0), (0, 20, 0), 7.4, None, 8, .12, 'corpo', np.pi / 8); N.cil('Laje', (0, 20, 0), (0, 20.5, 0), 7.7, None, 8, .08, 'corpo', np.pi / 8); N.cil('Laje2', (0, 20.4, 0), (0, 20.7, 0), 6.6, None, 8, 0, 'corpo', np.pi / 8)
    elif i == 3: N.caixa(m, (-3.6, 10, 0), (4, 10, 7.6), .12); L(4, 7.6, 20, -3.6); N.caixa(m, (4.2, 6.5, 1.5), (3.6, 6.5, 6), .12); L(3.6, 6, 13, 4.2, 1.5)
    elif i == 4: N.caixa(m, (0, 4, 0), (8.4, 4, 8.4), .12); L(8.4, 8.4, 8); N.caixa(m, (0, 13, 0), (6, 5, 6), .12); L(6, 6, 18); N.caixa(m, (0, 19, 0), (3.6, 1.4, 3.6), .1); N.cil('Maq', (0, 20, 0), (0, 25, 0), .18, .06, 6, 0); N.caixa('Verm', (0, 25, 0), (.3, .3, .3), 0)
    else: N.caixa(m, (0, 10, -3.8), (8.2, 10, 3.6), .12); L(8.2, 3.6, 20, 0, -3.8); N.caixa(m, (-4.6, 8, 3.6), (3.4, 8, 4), .12); L(3.4, 4, 16, -4.6, 3.6)
    y = 20.6
    if i != 4: N.caixa('Maq', (1.6 - (i == 3) * 5, y + .7, -2.4), (1.5, .8, 1.1), .1); N.cil('Vao', (1.6 - (i == 3) * 5, y + 1.5, -2.4), (1.6 - (i == 3) * 5, y + 1.56, -2.4), .8, None, 10, 0)
    if i in (0, 5): N.cil('Madeira', (-3.4, y + 1, -4.4 if i else 3), (-3.4, y + 3, -4.4 if i else 3), 1.15, None, 9, .06); N.cil('Telha', (-3.4, y + 3, -4.4 if i else 3), (-3.4, y + 4, -4.4 if i else 3), 1.35, .1, 9, .03)
    if i == 2: N.torno('Ouro', [(3.6, y + .1), (4.0, y + .1), (4.0, y + .16), (3.6, y + .16)], 20); [N.caixa('Ouro', (x, y + .13, 0), (.3, .04, 1.5), 0) for x in (-1.1, 1.1)]; N.caixa('Ouro', (0, y + .13, 0), (1.0, .04, .3), 0)
    return N
def nuvem(i):
    r = R(300 + i); N = Obj(f'nuvem{i}'); N.corte = 30; w = (15, 11, 19)[i]
    for k in range((9, 7, 11)[i]): a = r.rand() * 6.28; q = r.rand()**.6; x, z = np.cos(a) * w * q, np.sin(a) * w * .55 * q; N.copa('Nuvem', (x, 1.5 + (1 - q) * 3.5, z), 3.4 + (1 - q) * 4 + r.rand() * 1.6, k + i * 20, 80, .74, 0)
    return N
L = {**{f'palmeira{i}': (palmeira, i) for i in range(3)}, **{f'mata{i}': (mata, i) for i in range(3)}, **{f'arbusto{i}': (arbusto, i) for i in range(2)}, **{f'rocha{i}': (lambda i: rochas('rocha', i, 'PedraC', 'PedraC2'), i) for i in range(3)}, 'farol': (lambda i: farol(), 0), **{f'cabana{i}': (cabana, i) for i in range(2)}, **{f'pilar{i}': (pilar, i) for i in range(3)}, 'cacto0': (cacto, 0), **{f'rochaL{i}': (lambda i: rochas('rochaL', i, 'PedraL', 'PedraL2', 'AreiaT'), i) for i in range(3)},
     **{f'pinheiro{i}': (pinheiro, i) for i in range(2)}, **{f'iceberg{i}': (iceberg, i) for i in range(2)}, **{f'rochaF{i}': (lambda i: rochas('rochaF', i, 'PedraF', 'PedraF2', 'NeveT'), i) for i in range(3)}, **{f'vulcao{i}': (vulcao, i) for i in range(2)}, **{f'rochaV{i}': (lambda i: rochas('rochaV', i, 'PedraV', 'PedraV2'), i) for i in range(3)}, 'seca0': (seca, 0), **{f'predio{i}': (predio, i) for i in range(6)}, **{f'nuvem{i}': (nuvem, i) for i in range(3)}}
if __name__ == '__main__':
    d = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/modelos/mapa')
    for n in (sys.argv[1:] or L): f, i = L[n]; f(i).salvar(d, 6, 1.1)
