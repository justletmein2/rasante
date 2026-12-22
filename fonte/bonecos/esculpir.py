# Escultor dos pilotos do Rasante: cada peça é uma forma matemática (distância), vira malha, é facetada e
# recebe a sombra de contato calculada. Saída: public/modelos/pilotos/<nome>.json (peças separadas por grupo e material).
import numpy as np, json, base64, sys, os
from skimage.measure import marching_cubes
import bpy
V = lambda *a: np.array(a, float)
def rot(rx=0, ry=0, rz=0):
    rx, ry, rz = np.radians([rx, ry, rz]); c, s = np.cos, np.sin
    X = np.array([[1,0,0],[0,c(rx),-s(rx)],[0,s(rx),c(rx)]]); Y = np.array([[c(ry),0,s(ry)],[0,1,0],[-s(ry),0,c(ry)]]); Z = np.array([[c(rz),-s(rz),0],[s(rz),c(rz),0],[0,0,1]])
    return Y @ X @ Z
class F:   # forma: função de distância + caixa
    def __init__(s, f, lo, hi): s.f, s.lo, s.hi = f, np.array(lo, float), np.array(hi, float)
    def __call__(s, p): return s.f(p)
def caixa_rot(c, r, R): e = np.abs(R) @ np.array(r, float); return np.array(c) - e, np.array(c) + e
def ell(c, r, R=None):
    R = np.eye(3) if R is None else R; c, r = V(*c), V(*r)
    def f(p): q = (p - c) @ R; k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / r**2, axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
    return F(f, *caixa_rot(c, r, R))
def cap(a, b, ra, rb=None):
    a, b = V(*a), V(*b); rb = ra if rb is None else rb; d = b - a; L = d @ d
    def f(p): t = np.clip((p - a) @ d / L, 0, 1); return np.linalg.norm(p - a - t[..., None] * d, axis=-1) - (ra + (rb - ra) * t)
    m = max(ra, rb); return F(f, np.minimum(a, b) - m, np.maximum(a, b) + m)
def cx(c, h, r=0.04, R=None):
    R = np.eye(3) if R is None else R; c, h = V(*c), V(*h)
    def f(p): q = np.abs((p - c) @ R) - h + r; return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
    return F(f, *caixa_rot(c, h, R))
def toro(c, a, b, r, R=None, ry=None):   # anel no plano xz local, raios a (x) e b (z), espessura r (e ry na vertical)
    R = np.eye(3) if R is None else R; c = V(*c); ry = ry or r
    def f(p):
        q = (p - c) @ R; ang = np.arctan2(q[..., 2] / b, q[..., 0] / a); ex, ez = np.cos(ang) * a, np.sin(ang) * b
        return (np.sqrt(((q[..., 0] - ex)**2 + (q[..., 2] - ez)**2) / r**2 + (q[..., 1] / ry)**2) - 1) * min(r, ry)
    return F(f, *caixa_rot(c, (a + r, ry, b + r), R))
def uni(*fs, k=0.0):
    def f(p):
        d = fs[0](p)
        for g in fs[1:]:
            e = g(p)
            if k > 0: h = np.clip(0.5 + 0.5 * (e - d) / k, 0, 1); d = e * (1 - h) + d * h - k * h * (1 - h)
            else: d = np.minimum(d, e)
        return d
    return F(f, np.min([g.lo for g in fs], 0) - k * .3, np.max([g.hi for g in fs], 0) + k * .3)
def sub(a, b, k=0.03):
    def f(p): d, e = a(p), -b(p); h = np.clip(0.5 - 0.5 * (d - e) / k, 0, 1); return d * (1 - h) + e * h + k * h * (1 - h)
    return F(f, a.lo, a.hi)
def inter(a, b, k=0.02):
    def f(p): d, e = a(p), b(p); h = np.clip(0.5 - 0.5 * (e - d) / k, 0, 1); return e * (1 - h) + d * h + k * h * (1 - h)
    return F(f, np.maximum(a.lo, b.lo) - .02, np.minimum(a.hi, b.hi) + .02)
def infl(a, r): return F(lambda p: a(p) - r, a.lo - r, a.hi + r)
def esp(a):   # espelha em x
    return F(lambda p: a(p * V(-1, 1, 1)), V(-a.hi[0], a.lo[1], a.lo[2]), V(-a.lo[0], a.hi[1], a.hi[2]))
def mecha(a, b, r, achat=0.55, k=1.0):   # mecha de pelo: gota achatada que afina
    a, b = V(*a), V(*b); d = b - a; L = np.linalg.norm(d); d = d / L; o = a * V(1, 0, 1); o[1] = 0; n = o - d * (o @ d); n = n / (np.linalg.norm(n) + 1e-9); t = np.cross(d, n); R = np.stack([t, d, n], 1); c = (a + b) / 2
    def f(p): q = (p - c) @ R; u = np.clip(q[..., 1] / L + 0.5, 0, 1); w = r * np.sqrt(np.clip(u + 0.12, 0, 1)) * np.clip(1.06 - u, 0.02, 1)**0.62 * 1.35; e = np.sqrt(q[..., 0]**2 + (q[..., 2] / achat)**2) - w; v = np.abs(q[..., 1]) - L / 2; return np.maximum(e * achat, v)
    return F(f, *caixa_rot(c, (r * 1.4, L / 2, r * 1.4), R))

def frente(f, x, y, z=3.0):   # onde a superfície está, vindo de frente
    p = V(x, y, z)
    for _ in range(80): p[2] -= max(float(f(p[None])[0]), .0) * .8
    return p[2]

class Boneco:
    def __init__(s, nome): s.nome, s.partes, s.pivos = nome, [], {}
    def p(s, grupo, mat, forma, tris=300, n=52, ocl=True): s.partes.append([grupo, mat, forma, tris, n, ocl])
    def malha(s, grupo, mat, vs, fs, ocl=True): s.partes.append([grupo, mat, (np.array(vs, float), np.array(fs, int)), 0, 0, ocl])
    def salvar(s, destino):
        solidos = [q[2] for q in s.partes if isinstance(q[2], F) and q[5]]
        def tudo(p): return np.min([g(p) for g in solidos], 0)
        out, total = [], 0
        for grupo, mat, forma, tris, n, _ in s.partes:
            if isinstance(forma, F):
                lo, hi = forma.lo, forma.hi; e = (hi - lo).max() / n; lo, hi = lo - 2 * e, hi + 2 * e; ax = [np.arange(a, b + e, e) for a, b in zip(lo, hi)]; g = np.stack(np.meshgrid(*ax, indexing='ij'), -1)
                d = forma(g); v, f, _, _ = marching_cubes(d, 0); v = v * e + lo; f = f[:, ::-1]
                if len(f) > tris:
                    me = bpy.data.meshes.new('m'); me.from_pydata(v.tolist(), [], f.tolist()); o = bpy.data.objects.new('m', me); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o
                    w = o.modifiers.new('w', 'WELD'); w.merge_threshold = e * .02; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / len(f); m.use_collapse_triangulate = True
                    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); mm = ev.to_mesh(); mm.calc_loop_triangles(); v = np.array([x.co[:] for x in mm.vertices]); f = np.array([t.vertices[:] for t in mm.loop_triangles]); ev.to_mesh_clear(); bpy.data.objects.remove(o)
                # orientação: normal pra fora
                a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; nn = np.cross(b - a, c - a); 
                h = 1e-3; ce = (a + b + c) / 3; gr = np.stack([forma(ce + h * np.eye(3)[i]) - forma(ce - h * np.eye(3)[i]) for i in range(3)], -1); inv = (nn * gr).sum(-1) < 0; f[inv] = f[inv][:, ::-1]
                gv = np.stack([forma(v + h * np.eye(3)[i]) - forma(v - h * np.eye(3)[i]) for i in range(3)], -1)
            else:
                v, f = forma; gv = np.zeros_like(v); a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; nn = np.cross(b - a, c - a)
                for i in range(3): np.add.at(gv, f[:, i], nn)
            nv = gv / (np.linalg.norm(gv, axis=-1, keepdims=True) + 1e-9)
            ao = np.zeros(len(v)); 
            for t in (0.05, 0.12, 0.24, 0.42): ao += np.clip(tudo(v + nv * t) / t, 0, 1)
            ao = np.clip(ao / 4 * 1.1, 0, 1); ao *= np.clip(0.62 + v[:, 1] * 0.5, 0.62, 1)
            assert len(v) < 65536; b6 = lambda x: base64.b64encode(x.tobytes()).decode(); total += len(f)
            out.append(dict(g=grupo, m=mat, p=b6(np.round(v * 6000).astype('<i2')), n=b6(np.round(nv * 127).astype('i1')), a=b6(np.round(ao * 255).astype('u1')), i=b6(f.astype('<u2'))))
        os.makedirs(destino, exist_ok=True); json.dump(dict(pivos=s.pivos, partes=out), open(f'{destino}/{s.nome}.json', 'w'), separators=(',', ':')); print(s.nome, 'triângulos', total, 'KB', os.path.getsize(f'{destino}/{s.nome}.json') // 1024)

def fita(B, g, mat, pts, larg, lado, e=.028):   # tira de pano ondulada: pontos do meio, larguras e pra onde fica a largura
    P = np.array(pts, float); t = np.linspace(0, len(P) - 1, 13); Q = []
    for u in t:   # curva suave pelos pontos
        i = min(int(u), len(P) - 2); f = u - i; a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]; Q.append(.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f**3))
    Q = np.array(Q); L = np.interp(t, range(len(larg)), larg); T = np.gradient(Q, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; v, fs = [], []; n = len(Q)
    for i in range(n):
        w = V(*lado); w = w - T[i] * (w @ T[i]); w /= np.linalg.norm(w); k = np.cross(T[i], w); corte = T[i] * (.10 if i == n - 1 else 0)
        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)): v.append(Q[i] + w * L[i] * a + k * e * b + corte * a)
    for i in range(n - 1):
        for j in range(4): a, b, c, d = i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j; fs += [[a, b, c], [a, c, d]]
    fs += [[0, 2, 1], [0, 3, 2], [n * 4 - 4, n * 4 - 3, n * 4 - 2], [n * 4 - 4, n * 4 - 2, n * 4 - 1]]; v = np.array(v); fs = np.array(fs)
    vol = np.einsum('ij,ij->i', v[fs[:, 0]] - Q.mean(0), np.cross(v[fs[:, 1]] - Q.mean(0), v[fs[:, 2]] - Q.mean(0))).sum()
    # vértices soltos por face, pra dobra ficar marcada
    fs = fs if vol > 0 else fs[:, ::-1]; B.malha(g, mat, v[fs.reshape(-1)], np.arange(len(fs) * 3).reshape(-1, 3), False)

def folha(poly, c, R, esp, curva=0.0, arr=.03):   # placa com o contorno de um polígono (plano local x,y), encurvada pra frente nas beiradas
    P = np.array(poly, float); c = V(*c); Q = np.roll(P, -1, 0)
    def f(p):
        q = (p - c) @ R; x, y = q[..., 0], q[..., 1]; d = np.full(x.shape, 1e9); dentro = np.zeros(x.shape, bool)
        for a, b in zip(P, Q):
            e = b - a; t = np.clip(((x - a[0]) * e[0] + (y - a[1]) * e[1]) / (e @ e), 0, 1); d = np.minimum(d, np.hypot(x - a[0] - t * e[0], y - a[1] - t * e[1]))
            m = (a[1] > y) != (b[1] > y); dentro ^= m & (x < (b[0] - a[0]) * (y - a[1]) / ((b[1] - a[1]) or 1e-9) + a[0])
        d = np.where(dentro, -d, d) + arr; z = np.abs(q[..., 2] - curva * x * x) - esp + arr
        return (np.minimum(np.maximum(d, z), 0) + np.hypot(np.maximum(d, 0), np.maximum(z, 0)) - arr) * .8
    h = np.abs(P).max(0); return F(f, *caixa_rot(c, (h[0] + .02, h[1] + .02, esp + abs(curva) * h[0]**2 + .02), R))

# ---------- peças em comum: gorro de couro com óculos na testa ----------
def gorro(B, c, r, furo, oculos, abas=True, corte=None):
    c = V(*c); r = V(*r); casco = ell(c, r); casca = sub(casco, furo, 0.05)
    if corte is not None: casca = sub(casca, corte, 0.04)
    B.p('cabeca', 'couro', casca, 620, 60)
    borda = inter(infl(casco, 0.035), sub(infl(furo, 0.075), infl(furo, -0.02), 0.01)); B.p('cabeca', 'couroClaro', borda, 420, 64)
    # costura no meio
    B.p('cabeca', 'couroEsc', inter(toro(c, r[1] * 1.0, r[2] * 1.0, 0.035, rot(0, 0, 90) @ rot(0, 0, 0)), cx(c + V(0, r[1] * .55, -r[2] * .25), (0.2, r[1] * .62, r[2] * 1.0), 0.02)), 160, 60)
    # óculos
    o, incl, dx, ro = V(*oculos['c']), oculos['incl'], oculos['dx'], oculos['r']; R = rot(incl, 0, 0)
    for s in (-1, 1):
        Rs = rot(incl, s * 16, 0) @ rot(90, 0, 0); q = o + V(s * dx, 0, 0)
        B.p('cabeca', 'aro', toro(q, ro, ro * .92, 0.062, Rs, 0.085), 260, 48); B.p('cabeca', 'lente', ell(q + Rs @ V(0, .012, 0), (ro * .98, .07, ro * .9), Rs), 130, 40)
        B.p('cabeca', 'couroEsc', toro(q - Rs @ V(0, .07, 0), ro * .98, ro * .9, 0.07, Rs, 0.05), 160, 44)
    B.p('cabeca', 'metal', cap(o + V(-dx + ro, 0, .03), o + V(dx - ro, 0, .03), 0.04), 60, 20)
    tira = inter(infl(casco, 0.045), cx(c + V(0, o[1] - c[1] - 0.02, -0.02), (2, 0.085, 2), 0.02, rot(oculos.get('tira', -16), 0, 0))); tira = sub(tira, cx(o + V(0, 0, .3), (dx + ro * .8, .4, .42), 0.02)); B.p('cabeca', 'couroEsc', tira, 300, 60)

def humano():
    B = Boneco('pessoa'); B.pivos = dict(cabeca=[0, 1.82, 0], cachecol=[-.3, 1.66, -.25], bracoE=[-.5, 1.42, 0], bracoD=[.5, 1.42, 0], palpebra=[0, 2.33, .6])
    cab = uni(ell((0, 2.42, 0), (.74, .70, .67)), ell((0, 2.13, .16), (.50, .36, .46)), ell((-.33, 2.16, .30), (.27, .24, .27)), ell((.33, 2.16, .30), (.27, .24, .27)), k=.16); cab = uni(cab, ell((0, 2.205, .665), (.075, .06, .075)), k=.06)
    B.p('cabeca', 'pele', cab, 900, 64)
    furo = uni(ell((0, 2.25, .78), (.62, .50, .72)), cx((0, 1.72, .62), (.46, .42, .62), .2), k=.12)
    gorro(B, (0, 2.46, -.04), (.86, .82, .80), furo, dict(c=(0, 2.93, .70), incl=-34, dx=.335, r=.245, tira=-20))
    for s in (-1, 1):
        aba = uni(ell((s * .80, 2.12, .06), (.13, .40, .30)), ell((s * .68, 1.80, .14), (.13, .20, .18)), k=.12); B.p('cabeca', 'couro', aba, 260, 40)
        Rl = rot(0, 0, 90); B.p('cabeca', 'couroClaro', ell((s * .92, 2.30, .02), (.07, .21, .21)), 150, 30); B.p('cabeca', 'metal', ell((s * .975, 2.30, .02), (.035, .095, .095)), 70, 20)
        B.p('cabeca', 'couroEsc', cap((s * .60, 1.74, .22), (s * .50, 1.56, .36), .05, .035), 60, 20)
    # franja
    for i, (x, l, t) in enumerate([(-.42, .20, -.10), (-.24, .27, -.05), (-.04, .30, .07), (.17, .24, .12), (.36, .24, .06), (.50, .20, .02)]): B.p('cabeca', 'cabelo', mecha((x, 2.74, .58 - abs(x) * .32), (x + t, 2.68 - l, .715 - abs(x + t) * .34), .17), 90, 30)
    for s in (-1, 1): B.p('cabeca', 'cabelo', mecha((s * .60, 2.62, .30), (s * .575, 2.20, .40), .10), 80, 30)
    for s in (-1, 1):
        B.p('olhos', 'olho', ell((s * .265, 2.33, .625), (.098, .145, .06), rot(0, s * 20, 0)), 160, 36, False); B.p('olhos', 'brilho', ell((s * .265 - .03, 2.385, .685), (.036, .045, .02)), 40, 16, False); B.p('olhos', 'brilho', ell((s * .265 + .035, 2.28, .682), (.018, .022, .012)), 24, 12, False)
        B.p('cabeca', 'cabelo', cap((s * .16, 2.545, .655), (s * .37, 2.55, .585), .028, .020), 50, 24, False); B.p('cabeca', 'corado', ell((s * .43, 2.13, .505), (.105, .06, .03), rot(0, s * 40, 0)), 50, 20, False)
    for a, b in (((-.10, 2.055), (-.04, 2.025)), ((-.04, 2.025), (.045, 2.025)), ((.045, 2.025), (.115, 2.065))): B.p('cabeca', 'boca', cap((a[0], a[1], .618), (b[0], b[1], .622), .019), 30, 16, False)
    # cachecol
    B.p('corpo', 'cachecol', uni(toro((0, 1.70, .03), .40, .36, .15, rot(6, 0, 4), .13), toro((0, 1.60, .05), .44, .40, .13, rot(-5, 0, -5), .11), k=.03), 420, 56)
    B.p('corpo', 'cachecol', ell((-.30, 1.62, .36), (.15, .13, .11)), 80, 24)
    fita(B, 'cachecol', 'cachecol', [(-.26, 1.68, -.30), (-.58, 1.78, -.50), (-.90, 1.66, -.66), (-1.20, 1.80, -.86), (-1.46, 1.70, -1.02)], [.10, .15, .16, .17, .19], (0, 1, .15))
    fita(B, 'cachecol', 'cachecol', [(-.26, 1.60, -.30), (-.52, 1.50, -.52), (-.76, 1.52, -.74), (-.98, 1.38, -.92)], [.09, .13, .14, .15], (0, 1, -.1))
    # tronco, macacão
    tr = uni(ell((0, 1.18, 0), (.50, .50, .38)), ell((0, .80, 0), (.46, .30, .38)), ell((0, 1.42, 0), (.50, .22, .32)), k=.14); B.p('corpo', 'macacao', tr, 480, 56)
    faixas = uni(cx((-.25, 1.2, 0), (.075, .6, 1), .02), cx((.25, 1.2, 0), (.075, .6, 1), .02), cx((0, 1.20, 0), (1, .075, 1), .02)); B.p('corpo', 'arnes', inter(infl(tr, .05), faixas), 420, 70); B.p('corpo', 'metal', cx((0, 1.20, .43), (.10, .10, .04), .03), 60, 20)
    for s in (-1, 1): B.p('corpo', 'metal', cx((s * .25, 1.38, .395), (.055, .04, .03), .015), 40, 16)
    B.p('corpo', 'couroEsc', inter(infl(tr, .055), cx((0, .80, 0), (1, .085, 1), .02)), 260, 60); B.p('corpo', 'metal', cx((0, .80, .45), (.12, .09, .035), .03), 60, 20); B.p('corpo', 'emblema', ell((.34, 1.47, .27), (.085, .085, .03), rot(-20, 40, 0)), 40, 18, False)
    for s, g in ((-1, 'bracoE'), (1, 'bracoD')):
        B.p(g, 'macacao', uni(cap((s * .50, 1.42, 0), (s * .74, 1.10, .06), .19, .165), cap((s * .74, 1.10, .06), (s * .80, .90, .17), .165, .15), k=.06), 260, 44); B.p(g, 'couroClaro', toro((s * .805, .86, .185), .145, .145, .055, rot(20, 0, s * -14), .06), 130, 30)
        B.p(g, 'couro', uni(ell((s * .83, .70, .22), (.165, .175, .165)), cap((s * .72, .74, .30), (s * .70, .64, .36), .065, .055), k=.05), 200, 34)
        B.p('corpo', 'macacao', uni(cap((s * .23, .72, 0), (s * .25, .40, .02), .235, .20), k=.05), 200, 40); B.p('corpo', 'bolso', cx((s * .41, .58, .04), (.05, .12, .12), .03, rot(0, 0, s * 6)), 60, 24)
        B.p('corpo', 'couro', uni(cap((s * .25, .34, .0), (s * .25, .17, .02), .185, .19), ell((s * .26, .13, .16), (.195, .15, .28)), k=.10), 280, 44); B.p('corpo', 'couroClaro', toro((s * .25, .37, 0), .185, .185, .055, None, .055), 110, 30); B.p('corpo', 'sola', inter(uni(ell((s * .26, .05, .13), (.225, .10, .33)), ell((s * .25, .05, -.05), (.21, .10, .20)), k=.05), cx((s * .26, .03, .1), (.4, .045, .6), .02)), 100, 36)
    return B

def maltes():
    rng = np.random.RandomState(4); r = lambda a=.1: rng.rand() * a; B = Boneco('maltes'); B.pivos = dict(cabeca=[0, 1.45, .55], cachecol=[-.42, 1.30, .30], cauda=[0, 1.30, -.88], orelhaE=[-.60, 2.02, .72], orelhaD=[.60, 2.02, .72], palpebra=[0, 1.90, 1.36])
    corpo = uni(ell((0, 1.02, -.22), (.50, .46, .80)), ell((0, 1.05, .32), (.48, .50, .44)), ell((0, 1.06, -.72), (.49, .46, .42)), k=.18)
    # pelo comprido: as mechas são fundidas numa massa só, pra parecer penteado e não um monte de lascas
    m = [corpo]
    for s in (-1, 1):
        for i, z in enumerate(np.linspace(-1.02, .52, 10)): w = .44 - .12 * max(0, abs(z + .22) - .55); m.append(mecha((s * w * .80, 1.25, z), (s * (w + .13), .50 + r(.05), z - .05 + r(.06)), .165, .6))
    for x in np.linspace(-.34, .34, 5): m.append(mecha((x * .8, 1.22, .62), (x * 1.05, .56 + r() + abs(x) * .25, .84 - abs(x) * .3), .17, .6)); m.append(mecha((x * .8, 1.25, -.98), (x * 1.15, .58 + r(), -1.24 + abs(x) * .3), .17, .6))
    B.p('corpo', 'pelo', uni(*m, k=.10), 1500, 92)
    for s in (-1, 1):
        for z, dz in ((.42, .08), (-.76, -.02)):
            pt = [cap((s * .29, .92, z), (s * .30, .36, z + dz), .20, .19), ell((s * .30, .16, z + dz + .09), (.215, .165, .26))]
            for a in np.linspace(0, 320, 9): c_, s_ = np.cos(np.radians(a)), np.sin(np.radians(a)); pt.append(mecha((s * .29 + c_ * .10, .84, z + s_ * .10), (s * .30 + c_ * .235, .17 + r(.07), z + dz + .02 + s_ * .235), .125, .6))
            B.p('corpo', 'pelo', uni(*pt, k=.09), 420, 60)
            for e in (-.065, .065): B.p('corpo', 'sola', cap((s * .30 + e, .10, z + dz + .325), (s * .30 + e * .9, .19, z + dz + .30), .013), 16, 12, False)
    # rabo em pluma, enrolado por cima das costas
    cau = [V(0, 1.24, -.92), V(0, 1.55, -1.10), V(.03, 1.86, -1.04), V(.08, 1.98, -.80), V(.12, 1.86, -.54)]; ct = [cap(cau[i], cau[i + 1], [.17, .20, .22, .22][i], [.20, .22, .22, .13][i]) for i in range(4)]
    for t in np.linspace(.9, 4, 9):
        k = min(3, int(t)); p = cau[k] + (cau[k + 1] - cau[k]) * (t - k); g = (t - .9) / 3.1
        for q in (-1, 0, 1): ct.append(mecha(p + V(q * .06, .04, 0), p + V(q * .30, .12 - .62 * g + r(.06), -.34 + .62 * g), .15, .65))
    B.p('cauda', 'pelo', uni(*ct, k=.10), 800, 72)
    # cabeça
    cab = uni(ell((0, 1.95, .80), (.62, .57, .56)), ell((0, 1.78, .98), (.52, .42, .46)), k=.15); foc = uni(ell((-.13, 1.71, 1.42), (.20, .15, .17)), ell((.13, 1.71, 1.42), (.20, .15, .17)), ell((0, 1.80, 1.38), (.13, .12, .17)), k=.07); rosto = uni(cab, foc, k=.05)
    h = [rosto]
    for s in (-1, 1):
        for i in range(4): x = .05 + i * .10; h.append(mecha((s * x, 1.80 - i * .01, 1.47 - i * .05), (s * (.10 + i * .155), 1.42 + i * .035, 1.47 - i * .10), .125, .6))   # bigode
        for i in range(4): h.append(mecha((s * (.36 + i * .05), 1.92, 1.12 - i * .13), (s * (.47 + i * .045), 1.40 + r(.05), 1.12 - i * .14), .15, .6))                       # bochechas
    for x in (-.13, 0, .13): h.append(mecha((x * .7, 1.62, 1.34), (x, 1.27 + abs(x) * .4, 1.36), .12, .6))   # barbicha
    B.p('cabeca', 'pelo', uni(*h, k=.075), 1700, 96)
    zf = frente(foc, 0, 1.80); B.p('cabeca', 'focinho', uni(ell((0, 1.850, zf + .015), (.105, .072, .07)), ell((0, 1.80, zf + .02), (.05, .05, .05)), k=.04), 140, 30, False); B.p('cabeca', 'brilho', ell((-.03, 1.888, zf + .068), (.034, .015, .014)), 20, 12, False)
    # sorriso: risco fino que acompanha o pelo (nariz -> dois arquinhos) e a língua saindo por baixo dele
    pelo = uni(*h, k=.075); pr = lambda x, y, d=.0: (x, y, frente(pelo, x, y) + d); arco = [(-.165, 1.665), (-.125, 1.625), (-.065, 1.612), (0, 1.640), (.065, 1.612), (.125, 1.625), (.165, 1.665)]
    B.p('cabeca', 'boca', uni(*[cap(pr(*arco[q]), pr(*arco[q + 1]), .013) for q in range(6)], cap(pr(0, 1.640), pr(0, 1.76), .010)), 160, 60, False)
    Rl = rot(-16, 0, 0); zt = frente(pelo, 0, 1.60); cl = V(0, 1.548, zt - .010); B.p('cabeca', 'lingua', folha([(-.062, .11), (.062, .11), (.078, .0), (.060, -.085), (0, -.118), (-.060, -.085), (-.078, .0)], cl, Rl, .026, -1.2, .02), 150, 40, False); B.p('cabeca', 'linguaEsc', cap(cl + Rl @ V(0, .06, .027), cl + Rl @ V(0, -.055, .027), .009, .005), 30, 20, False)
    for s in (-1, 1):
        z = frente(rosto, s * .25, 1.955); B.p('olhos', 'olho', ell((s * .25, 1.955, z + .005), (.108, .122, .065), rot(-4, s * 22, 0)), 170, 36, False); B.p('olhos', 'brilho', ell((s * .25 - .034, 2.002, z + .066), (.038, .042, .018)), 40, 16, False); B.p('olhos', 'brilho', ell((s * .25 + .038, 1.912, z + .060), (.018, .02, .012)), 20, 12, False)
        g = 'orelhaE' if s < 0 else 'orelhaD'; B.p(g, 'pelo', uni(*[mecha((s * (.58 + dx * .4), 2.12, .74 + dz * .6), (s * (.74 + dx), 2.12 - l, .78 + dz), .19, .6) for dx, dz, l in [(0, .19, .84), (.07, .07, .98), (.07, -.07, 1.0), (.02, -.21, .84)]], k=.10), 460, 66)
    furo = uni(ell((0, 1.80, 1.55), (.62, .50, .72)), cx((0, 1.30, 1.2), (.64, .42, .80), .2), k=.1); corte = cx((0, 1.40, .7), (2, .46, 2), .05)
    gorro(B, (0, 2.04, .74), (.73, .67, .66), furo, dict(c=(0, 2.48, 1.23), incl=-38, dx=.285, r=.208, tira=-18), corte=corte)
    # cachecol e coletinho
    B.p('corpo', 'lenco', uni(toro((0, 1.38, .46), .47, .42, .14, rot(30, 0, 3), .12), toro((0, 1.27, .52), .52, .46, .12, rot(24, 0, -4), .10), k=.03), 420, 60); B.p('corpo', 'lenco', ell((.16, 1.10, .98), (.14, .12, .09)), 80, 22); B.p('corpo', 'lenco', cx((.25, .86, 1.00), (.10, .20, .035), .03, rot(-6, 0, 14)), 60, 28); B.p('corpo', 'lenco', cx((.07, .90, 1.02), (.09, .17, .035), .03, rot(-6, 0, -12)), 60, 28)
    fita(B, 'cachecol', 'lenco', [(-.40, 1.40, .30), (-.66, 1.54, .06), (-.76, 1.46, -.26), (-.90, 1.62, -.56), (-.94, 1.54, -.84)], [.10, .14, .15, .16, .17], (0, 1, 0))
    casco = infl(uni(ell((0, 1.05, -.28), (.55, .46, .66)), k=0), .03); fatia = lambda y, z, hz: cx((0, y + 1, z), (1, 1, hz), .05); col = inter(casco, fatia(1.02, -.28, .40)); B.p('corpo', 'macacao', col, 420, 64)
    for z in (.10, -.66): B.p('corpo', 'arnes', inter(infl(casco, .075), fatia(.94, z, .055)), 240, 64); [B.p('corpo', 'metal', cx((s * .60, 1.12, z), (.045, .085, .085), .02), 40, 18) for s in (-1, 1)]
    for s in (-1, 1): B.p('corpo', 'emblema', ell((s * .575, 1.20, -.28), (.035, .125, .125)), 70, 22, False)
    return B

def morcego():
    B = Boneco('morcego'); B.pivos = dict(cabeca=[0, 1.66, 0], asaE=[-.36, 1.50, -.18], asaD=[.36, 1.50, -.18], orelhaE=[-.42, 2.62, -.02], orelhaD=[.42, 2.62, -.02], palpebra=[0, 2.14, .6])
    cab = uni(ell((0, 2.20, 0), (.70, .62, .60)), ell((0, 1.98, .24), (.42, .30, .38)), ell((-.34, 2.02, .22), (.26, .23, .27)), ell((.34, 2.02, .22), (.26, .23, .27)), k=.14); B.p('cabeca', 'roxo', cab, 700, 60)
    B.p('cabeca', 'roxoClaro', uni(ell((-.12, 1.965, .565), (.165, .125, .11)), ell((.12, 1.965, .565), (.165, .125, .11)), k=.06), 200, 36); B.p('cabeca', 'focinho', uni(ell((0, 2.075, .665), (.085, .055, .055)), cap((0, 2.09, .64), (0, 2.17, .60), .035, .02), k=.03), 90, 26, False)
    B.p('cabeca', 'boca', uni(cap((-.17, 1.885, .625), (0, 1.865, .665), .018), cap((0, 1.865, .665), (.17, 1.885, .625), .018)), 70, 40, False)
    for s in (-1, 1):
        B.p('cabeca', 'presa', cap((s * .10, 1.875, .655), (s * .10, 1.775, .665), .036, .008), 36, 18, False)
        B.p('olhos', 'olhoV', ell((s * .27, 2.17, .555), (.125, .125, .06), rot(-4, s * 24, s * -8)), 150, 34, False); B.p('olhos', 'olho', ell((s * .262, 2.165, .605), (.058, .080, .03), rot(0, s * 20, 0)), 60, 20, False); B.p('olhos', 'brilho', ell((s * .27 - .035, 2.215, .632), (.032, .034, .016)), 30, 14, False)
        B.p('cabeca', 'roxoEsc', cap((s * .13, 2.295, .60), (s * .41, 2.375, .475), .040, .026), 50, 26, False)
        # orelhonas
        g = 'orelhaE' if s < 0 else 'orelhaD'; R = rot(-6, s * 20, s * -20); c = V(s * .60, 2.86, -.04)
        # orelha de morcego: base larga, borda de fora recortada em ondas, ponta fina virada pra fora
        O = [(-.22, -.42), (-.33, -.12), (-.31, .18), (-.17, .48), (.10, .82), (.13, .56), (.27, .42), (.27, .20), (.42, .06), (.38, -.16), (.46, -.32), (.24, -.44)]; O = [(s * x, y) for x, y in O]; I = [(x * .70 + s * .015, y * .74 - .02) for x, y in O]
        B.p(g, 'roxo', uni(folha(O, c, R, .055, .42), ell(V(s * .50, 2.50, -.04), (.25, .16, .17)), k=.07), 420, 72); B.p(g, 'rosa', folha(I, c + R @ V(0, 0, .055), R, .03, .42, .015), 200, 60)
        for x, y, x0 in ((-.17, .26, -.06), (.06, .50, .0), (.25, .06, .08)): B.p(g, 'rosaEsc', cap(c + R @ V(s * x0, -.32, .10), c + R @ V(s * x, y, .10 + .42 * x * x), .022, .010), 40, 30, False)
        B.p(g, 'roxoClaro', mecha(c + R @ V(s * .0, -.40, .15), c + R @ V(s * .03, -.04, .17), .085, .4), 60, 26)
    furo = uni(ell((0, 1.98, .80), (.62, .42, .72)), cx((0, 1.50, .5), (.7, .36, .8), .2), k=.1); corte = cx((0, 1.55, 0), (2, .46, 2), .05)
    gorro(B, (0, 2.27, -.04), (.79, .70, .70), furo, dict(c=(0, 2.61, .62), incl=-32, dx=.30, r=.222, tira=-18), corte=corte)
    # corpo gordinho
    tr = uni(ell((0, .98, 0), (.52, .56, .44)), ell((0, 1.36, 0), (.42, .28, .34)), k=.16); B.p('corpo', 'roxo', tr, 440, 54); B.p('corpo', 'roxoClaro', inter(infl(tr, .02), ell((0, .92, .42), (.34, .44, .26))), 200, 44)
    for s in (-1, 1):
        B.p('corpo', 'roxo', uni(ell((s * .26, .42, .05), (.23, .24, .24)), ell((s * .27, .16, .16), (.20, .15, .27)), k=.1), 240, 40)
        for e in (-.10, 0, .10): B.p('corpo', 'presa', cap((s * .27 + e, .11, .40), (s * .27 + e * 1.1, .055, .485), .036, .010), 28, 16)
        B.p('corpo', 'roxo', uni(cap((s * .36, 1.34, .16), (s * .40, 1.10, .38), .115, .10), ell((s * .27, 1.03, .50), (.11, .105, .10)), k=.05), 170, 36)   # bracinho segurando a capa
        for e in (-.06, .02, .09): B.p('corpo', 'presa', cap((s * .25 + e, 1.00, .585), (s * .24 + e, .92, .625), .024, .008), 20, 14)
    # laço branco de conde + broche; coletinho
    casco = infl(tr, .055); B.p('corpo', 'macacao', sub(inter(casco, cx((0, 1.10, 0), (1, .34, 1), .04)), uni(ell((0, 1.0, .6), (.20, .62, .5)), tr, k=0.0), .02), 320, 60); B.p('corpo', 'couroEsc', inter(infl(tr, .065), cx((0, .76, 0), (1, .065, 1), .02)), 220, 60); B.p('corpo', 'metal', cx((0, .76, .505), (.10, .08, .03), .025), 50, 18)
    B.p('corpo', 'cachecol', toro((0, 1.58, .04), .38, .33, .13, rot(8, 0, 0), .11), 260, 50)
    for s in (-1, 1): B.p('corpo', 'cachecol', ell((s * .17, 1.47, .44), (.17, .115, .08), rot(0, 0, s * 16)), 90, 28); B.p('corpo', 'cachecol', cx((s * .09, 1.26, .47), (.085, .17, .035), .03, rot(-10, 0, s * 9)), 60, 26)
    B.p('corpo', 'rubi', ell((0, 1.475, .53), (.085, .085, .05)), 60, 20, False)
    # gola alta da capa + asas fechadas como capa
    for s in (-1, 1):
        g = 'asaE' if s < 0 else 'asaD'; NA, NY = 9, 7
        def P(u, v, r=0.0):   # u: 0 na frente .. 1 nas costas; v: 0 embaixo .. 1 no ombro
            a = np.radians(33 + 149 * u); bico = abs(((u * 3.0) % 1) - .5) * 2; y0 = .16 + .20 * (1 - bico**1.5) + .10 * (1 - u); y = y0 + (1.56 - y0) * v; R_ = .54 + .30 * (1 - v)**.8 + .05 * np.cos(u * 3 * 2 * np.pi) * (1 - v) + r + (.10 * max(0, .25 - u) * 4 * (1 - v)); return [s * np.sin(a) * R_ * 1.05, y, np.cos(a) * R_ * .92 - .02]
        vo, fo = [], []
        for r in (0.0, -.035):
            for i in range(NA + 1):
                for j in range(NY + 1): vo.append(P(i / NA, j / NY, r))
        n = (NA + 1) * (NY + 1); q = lambda i, j: i * (NY + 1) + j; ext, inn, bor = [], [], []
        for i in range(NA):
            for j in range(NY): a, b, c, d = q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1); ext += [[a, b, c], [a, c, d]]; inn += [[n + a, n + c, n + b], [n + a, n + d, n + c]]
        if s > 0: pass
        else: ext = [t[::-1] for t in ext]; inn = [t[::-1] for t in inn]
        va = np.array(vo); ce = va[:n].mean(0) * V(0, 1, 0)
        def orient(fs, sinal):
            r_ = []
            for t in fs: a, b, c = va[t[0]], va[t[1]], va[t[2]]; nn = np.cross(b - a, c - a); m = (a + b + c) / 3 * V(1, 0, 1); r_.append(t if (nn @ m) * sinal > 0 else t[::-1])
            return r_
        B.malha(g, 'asa', vo, orient(ext, 1)); B.malha(g, 'forro', vo, orient(inn, -1))
        for u in (0.0, 1/3, 2/3, 1.0): B.p(g, 'roxoEsc', uni(*[cap(P(u, k / 4, .02), P(u, (k + 1) / 4, .02), .045 if k else .03, .045 + .008 * k) for k in range(4)]), 110, 46)
        B.p(g, 'presa', cap(P(0.02, 1.0, .05), np.array(P(0.02, 1.0, .05)) + V(s * .02, .16, .06), .045, .01), 30, 16)
        # gola
        vg, fg = [], []; M = 6
        for r in (0.0, -.03):
            for i in range(M + 1):
                a = np.radians(58 + 122 * i / M); alt = .62 - .30 * (i / M)
                for v in (0, .5, 1): R_ = .50 + .50 * v**1.3 + r; vg.append([s * np.sin(a) * R_, 1.50 + alt * v, np.cos(a) * R_ * .9 - .05])
        m0 = (M + 1) * 3; va = np.array(vg); e1, e2 = [], []
        for i in range(M):
            for j in range(2): a, b, c, d = i * 3 + j, (i + 1) * 3 + j, (i + 1) * 3 + j + 1, i * 3 + j + 1; e1 += [[a, b, c], [a, c, d]]; e2 += [[m0 + a, m0 + b, m0 + c], [m0 + a, m0 + c, m0 + d]]
        B.malha('corpo', 'asa', vg, orient(e1, 1)); B.malha('corpo', 'forro', vg, orient(e2, -1))
    return B

if __name__ == '__main__':
    d = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/modelos/pilotos'); fs = dict(pessoa=humano, maltes=maltes, morcego=morcego)
    for n in (sys.argv[1:] or fs): fs[n]().salvar(d)
