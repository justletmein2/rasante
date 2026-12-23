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
            assert len(v) < 65536; assert np.abs(v).max() < 5.4, (grupo, mat); b6 = lambda x: base64.b64encode(x.tobytes()).decode(); total += len(f)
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

def corpo_piloto(B, mao='couro'):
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
        B.p(g, mao, uni(ell((s * .83, .70, .22), (.165, .175, .165)), cap((s * .72, .74, .30), (s * .70, .64, .36), .065, .055), k=.05), 200, 34)
        B.p('corpo', 'macacao', uni(cap((s * .23, .72, 0), (s * .25, .40, .02), .235, .20), k=.05), 200, 40); B.p('corpo', 'bolso', cx((s * .41, .58, .04), (.05, .12, .12), .03, rot(0, 0, s * 6)), 60, 24)
        B.p('corpo', 'couro', uni(cap((s * .25, .34, .0), (s * .25, .17, .02), .185, .19), ell((s * .26, .13, .16), (.195, .15, .28)), k=.10), 280, 44); B.p('corpo', 'couroClaro', toro((s * .25, .37, 0), .185, .185, .055, None, .055), 110, 30); B.p('corpo', 'sola', inter(uni(ell((s * .26, .05, .13), (.225, .10, .33)), ell((s * .25, .05, -.05), (.21, .10, .20)), k=.05), cx((s * .26, .03, .1), (.4, .045, .6), .02)), 100, 36)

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
    corpo_piloto(B); return B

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
    B = Boneco('morcego'); B.pivos = dict(cabeca=[0, 1.66, 0], bracoE=[-.36, 1.34, .16], bracoD=[.36, 1.34, .16], asaE=[-.36, 1.50, -.18], asaD=[.36, 1.50, -.18], orelhaE=[-.42, 2.62, -.02], orelhaD=[.42, 2.62, -.02], palpebra=[0, 2.14, .6])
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
        gb = 'bracoE' if s < 0 else 'bracoD'; B.p(gb, 'roxo', uni(cap((s * .36, 1.34, .16), (s * .40, 1.10, .38), .115, .10), ell((s * .27, 1.03, .50), (.11, .105, .10)), k=.05), 170, 36)   # bracinho segurando a capa
        for e in (-.06, .02, .09): B.p(gb, 'presa', cap((s * .25 + e, 1.00, .585), (s * .24 + e, .92, .625), .024, .008), 20, 14)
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

# ---------- bichos de quatro patas de pelo curto ----------
def patas(B, mat, meia, zs, x=.28, r=.15, garra=True):
    for s in (-1, 1):
        for z, dz, y0 in zs:
            B.p('corpo', mat, uni(ell((s * x * .92, .92, z), (.20, .30, .24)), cap((s * x, .84, z), (s * (x + .02), .30, z + dz), r + .02, r - .01), k=.10), 300, 46)
            B.p('corpo', meia, uni(cap((s * (x + .02), .30, z + dz), (s * (x + .02), .17, z + dz + .02), r + .008, r + .02), ell((s * (x + .02), .12, z + dz + .10), (.185, .125, .235)), k=.08), 220, 40)
            for e in (-.06, .06) if garra else (): B.p('corpo', 'sola', cap((s * (x + .02) + e, .07, z + dz + .315), (s * (x + .02) + e * .9, .155, z + dz + .30), .012), 16, 12, False)
def colete(B, casco, zc=-.28, hz=.40, zs=(.10, -.66), y=1.02):
    fatia = lambda y, z, hz: cx((0, y + 1, z), (1, 1, hz), .05); B.p('corpo', 'macacao', inter(casco, fatia(y, zc, hz)), 420, 64)
    for z in zs: B.p('corpo', 'arnes', inter(infl(casco, .045), fatia(y - .08, z, .055)), 240, 64)
def lencinho(B, c=(0, 1.40, .50), r=(.40, .36), incl=28, mat='cachecol', solto=(-.36, 1.42, .28)):
    B.p('corpo', mat, uni(toro(c, r[0], r[1], .13, rot(incl, 0, 3), .11), toro((c[0], c[1] - .10, c[2] + .06), r[0] + .04, r[1] + .04, .11, rot(incl - 6, 0, -4), .09), k=.03), 400, 60)
    x, y, z = solto; fita(B, 'cachecol', mat, [(x, y, z), (x - .26, y + .14, z - .24), (x - .36, y + .06, z - .56), (x - .50, y + .22, z - .86), (x - .54, y + .14, z - 1.14)], [.10, .14, .15, .16, .17], (0, 1, 0))

def caramelo():
    B = Boneco('caramelo'); B.pivos = dict(cabeca=[0, 1.45, .55], cachecol=[-.36, 1.42, .28], cauda=[0, 1.22, -.95], orelhaE=[-.46, 2.34, .62], orelhaD=[.46, 2.34, .62], palpebra=[0, 1.99, 1.24])
    corpo = uni(ell((0, 1.00, -.20), (.42, .40, .74)), ell((0, 1.06, .34), (.43, .46, .40)), ell((0, 1.02, -.74), (.41, .41, .36)), k=.18); B.p('corpo', 'caram', corpo, 760, 70)
    B.p('corpo', 'caramClaro', inter(infl(corpo, .012), uni(ell((0, 1.02, .74), (.26, .40, .34)), ell((0, .66, .1), (.24, .22, .60)), k=.1)), 260, 50); patas(B, 'caram', 'caramClaro', ((.42, .05, 0), (-.78, -.02, 0)))
    ct = [V(0, 1.20, -1.02), V(0, 1.42, -1.30), V(0, 1.74, -1.40), V(.05, 2.00, -1.26)]; B.p('cauda', 'caram', uni(*[cap(ct[i], ct[i + 1], [.12, .105, .09][i], [.105, .09, .075][i]) for i in range(3)], k=.05), 260, 50); B.p('cauda', 'caramClaro', cap(ct[3], ct[3] + V(.03, .12, .08), .085, .03), 80, 24)
    cab = uni(ell((0, 1.98, .74), (.60, .55, .55)), ell((0, 1.82, .92), (.49, .38, .42)), k=.14); B.p('cabeca', 'caram', cab, 760, 64)
    foc = uni(ell((0, 1.76, 1.28), (.30, .215, .28)), ell((-.11, 1.71, 1.40), (.17, .135, .17)), ell((.11, 1.71, 1.40), (.17, .135, .17)), ell((0, 1.62, 1.28), (.20, .10, .20)), k=.07); B.p('cabeca', 'caramClaro', foc, 420, 56)
    zf = frente(foc, 0, 1.82); B.p('cabeca', 'focinho', uni(ell((0, 1.875, zf + .01), (.120, .080, .085)), ell((0, 1.82, zf + .015), (.055, .05, .05)), k=.04), 150, 30, False); B.p('cabeca', 'brilho', ell((-.035, 1.918, zf + .078), (.036, .016, .014)), 20, 12, False)
    pr = lambda x, y, d=.0: (x, y, frente(foc, x, y) + d); arco = [(-.17, 1.690), (-.125, 1.645), (-.06, 1.630), (0, 1.662), (.06, 1.630), (.125, 1.645), (.17, 1.690)]
    B.p('cabeca', 'boca', uni(*[cap(pr(*arco[q]), pr(*arco[q + 1]), .013) for q in range(6)], cap(pr(0, 1.662), pr(0, 1.79), .010)), 160, 60, False)
    Rl = rot(-20, 0, 0); cl = V(0, 1.565, frente(foc, 0, 1.62) + .005); B.p('cabeca', 'lingua', folha([(-.055, .10), (.055, .10), (.068, .0), (.052, -.075), (0, -.10), (-.052, -.075), (-.068, .0)], cl, Rl, .024, -1.2, .02), 140, 40, False)
    for s in (-1, 1):
        z = frente(cab, s * .26, 2.03); B.p('olhos', 'olho', ell((s * .26, 2.03, z + .004), (.100, .118, .06), rot(-4, s * 22, 0)), 170, 36, False); B.p('olhos', 'brilho', ell((s * .26 - .032, 2.075, z + .060), (.036, .042, .018)), 40, 16, False); B.p('olhos', 'brilho', ell((s * .26 + .034, 1.985, z + .056), (.017, .02, .012)), 20, 12, False)
        B.p('cabeca', 'caramEsc', ell((s * .245, 2.235, frente(cab, s * .245, 2.235)), (.075, .035, .03), rot(0, s * 18, s * 10)), 40, 18, False); B.p('cabeca', 'corado', ell((s * .44, 1.86, frente(cab, s * .44, 1.86) + .0), (.085, .05, .025), rot(0, s * 44, 0)), 40, 18, False)
        # orelhinhas em pé e pontudas, tipo elfa (pedido do Lucas: as da Carmelinha são levantadas, não caídas)
        g = 'orelhaE' if s < 0 else 'orelhaD'; R = rot(-6, s * 16, s * -34); c = V(s * .50, 2.42, .62)
        O = [(s * x, y) for x, y in [(-.21, -.16), (-.215, .16), (-.15, .50), (.02, .98), (.13, .56), (.21, .20), (.20, -.16)]]; I = [(x * .62 + s * .0, y * .80 - .01) for x, y in O]
        B.p(g, 'caram', uni(folha(O, c, R, .055, .30, .025), ell((s * .47, 2.36, .62), (.20, .15, .14)), k=.05), 300, 70); B.p(g, 'caramClaro', folha(I, c + R @ V(0, .02, .052), R, .03, .30, .015), 150, 60)
    furo = uni(ell((0, 1.86, 1.42), (.60, .46, .72)), cx((0, 1.34, 1.1), (.62, .42, .80), .2), k=.1); corte = cx((0, 1.42, .7), (2, .46, 2), .05)
    gorro(B, (0, 2.06, .68), (.71, .65, .65), furo, dict(c=(0, 2.48, 1.16), incl=-38, dx=.28, r=.205, tira=-18), corte=corte); lencinho(B); colete(B, infl(corpo, .035)); return B

def gato():
    B = Boneco('gato'); B.pivos = dict(cabeca=[0, 1.45, .55], cachecol=[-.36, 1.42, .28], cauda=[0, 1.16, -.95], orelhaE=[-.40, 2.52, .62], orelhaD=[.40, 2.52, .62], palpebra=[0, 1.98, 1.24])
    corpo = uni(ell((0, 1.00, -.22), (.39, .39, .76)), ell((0, 1.05, .34), (.39, .43, .38)), ell((0, 1.00, -.78), (.40, .40, .36)), k=.18); B.p('corpo', 'gato', corpo, 760, 70)
    B.p('corpo', 'gatoClaro', inter(infl(corpo, .012), uni(ell((0, 1.00, .74), (.24, .38, .34)), ell((0, .64, .1), (.22, .22, .60)), k=.1)), 260, 50); patas(B, 'gato', 'gatoClaro', ((.42, .05, 0), (-.82, -.02, 0)), .26, .135)
    for z in (-.92, -1.04): B.p('corpo', 'gatoEsc', inter(infl(corpo, .014), cx((0, 1.6, z), (1, .62, .035), .02)), 90, 60)
    ct = [V(0, 1.14, -1.04), V(.02, 1.10, -1.34), V(.10, 1.34, -1.58), V(.16, 1.74, -1.60), V(.10, 2.12, -1.48), V(.16, 2.40, -1.56)]; B.p('cauda', 'gato', uni(*[cap(ct[i], ct[i + 1], .10, .10) for i in range(4)], k=.05), 360, 60); B.p('cauda', 'gatoEsc', uni(cap(ct[4], ct[5], .103, .085), k=0), 140, 30); [B.p('cauda', 'gatoEsc', cap(ct[k] + (ct[k + 1] - ct[k]) * .45, ct[k] + (ct[k + 1] - ct[k]) * .62, .107), 80, 24) for k in (2, 3)]
    cab = uni(ell((0, 1.96, .74), (.63, .55, .54)), ell((-.26, 1.82, .92), (.32, .29, .34)), ell((.26, 1.82, .92), (.32, .29, .34)), k=.14); B.p('cabeca', 'gato', cab, 800, 66)
    foc = uni(ell((-.115, 1.765, 1.245), (.165, .125, .125)), ell((.115, 1.765, 1.245), (.165, .125, .125)), ell((0, 1.675, 1.20), (.125, .085, .11)), ell((0, 1.86, 1.22), (.09, .09, .10)), k=.05); B.p('cabeca', 'gatoClaro', foc, 380, 52)
    zf = frente(foc, 0, 1.845); B.p('cabeca', 'rosa', uni(ell((0, 1.862, zf + .012), (.070, .042, .04)), ell((0, 1.83, zf + .012), (.034, .035, .03)), k=.03), 90, 26, False)
    pr = lambda x, y, d=.0: (x, y, frente(foc, x, y) + d); arco = [(-.15, 1.745), (-.11, 1.700), (-.055, 1.690), (0, 1.728), (.055, 1.690), (.11, 1.700), (.15, 1.745)]; B.p('cabeca', 'boca', uni(*[cap(pr(*arco[q]), pr(*arco[q + 1]), .012) for q in range(6)], cap(pr(0, 1.728), pr(0, 1.82), .010)), 160, 60, False)
    for s in (-1, 1):
        for dy, an in ((.02, .10), (-.035, -.02), (-.085, -.14)): B.p('cabeca', 'brilho', cap((s * .20, 1.79 + dy, 1.30), (s * .74, 1.79 + dy * 2 + an, 1.12), .015, .009), 40, 90, False)
        z = frente(cab, s * .27, 2.02); B.p('olhos', 'irisGato', ell((s * .27, 2.02, z - .004), (.128, .132, .055), rot(-4, s * 24, s * 8)), 150, 34, False); B.p('olhos', 'olho', ell((s * .265, 2.02, z + .036), (.070, .108, .03), rot(-4, s * 22, 0)), 100, 26, False); B.p('olhos', 'brilho', ell((s * .27 - .032, 2.07, z + .068), (.034, .038, .016)), 40, 16, False)
        B.p('cabeca', 'corado', ell((s * .46, 1.80, frente(cab, s * .46, 1.80)), (.085, .05, .025), rot(0, s * 44, 0)), 40, 18, False)
        for y in (1.90, 1.99): B.p('cabeca', 'gatoEsc', cap((s * .60, y, .90), (s * .50, y - .02, 1.06), .03, .012), 40, 20, False)
        g = 'orelhaE' if s < 0 else 'orelhaD'; R = rot(-8, s * 18, s * -12); c = V(s * .42, 2.74, .60); O = [(-.24, -.30), (-.15, .06), (.04, .42), (.17, .08), (.25, -.30)]; O = [(s * x, y) for x, y in O]; I = [(x * .62 + s * .01, y * .70 - .05) for x, y in O]
        B.p(g, 'gato', uni(folha(O, c, R, .06, .35, .04), ell((s * .39, 2.44, .60), (.20, .12, .13)), k=.05), 260, 56); B.p(g, 'rosa', folha(I, c + R @ V(0, 0, .055), R, .03, .35, .02), 120, 44)
    furo = uni(ell((0, 1.84, 1.44), (.63, .46, .74)), cx((0, 1.32, 1.1), (.64, .42, .80), .2), k=.1); corte = cx((0, 1.42, .7), (2, .46, 2), .05)
    gorro(B, (0, 2.04, .68), (.73, .64, .65), furo, dict(c=(0, 2.45, 1.17), incl=-38, dx=.275, r=.205, tira=-18), corte=corte); lencinho(B, r=(.37, .34)); colete(B, infl(corpo, .035), -.30, .38, (.06, -.66)); return B

def passaro():
    B = Boneco('passaro'); B.pivos = dict(cabeca=[0, 1.86, .10], cachecol=[-.34, 1.74, -.08], cauda=[0, .92, -.62], asaE=[-.50, 1.52, 0], asaD=[.50, 1.52, 0], palpebra=[0, 2.34, .58])
    tr = uni(ell((0, 1.10, -.04), (.60, .66, .58), rot(16, 0, 0)), ell((0, 1.62, .06), (.44, .34, .40)), k=.18); B.p('corpo', 'ave', tr, 760, 62); B.p('corpo', 'aveBarriga', inter(infl(tr, .014), ell((0, 1.02, .52), (.44, .60, .38))), 280, 48)
    # rabo em leque
    for x, L in ((-.20, .80), (0, .95), (.20, .80)): B.p('cauda', 'aveAsa', folha([(-.12, 0), (.12, 0), (.15, L * .7), (.07, L), (-.07, L), (-.15, L * .7)], (x * .5, .92, -.50), rot(-62 - 180, x * 40, 0) @ rot(0, 0, 0), .035, 0, .03), 90, 44)
    for s in (-1, 1):
        g = 'asaE' if s < 0 else 'asaD'; asa = uni(ell((s * .60, 1.22, -.06), (.115, .46, .40), rot(14, s * -6, s * 9)), ell((s * .62, .92, -.34), (.09, .30, .30), rot(38, 0, s * 8)), k=.08); B.p(g, 'aveAsa', asa, 300, 46)
        for k, (y, z, a) in enumerate([(.76, -.52, 52), (.88, -.42, 46), (1.00, -.30, 40)]): B.p(g, 'aveAsaEsc', ell((s * (.665 - k * .0), y, z), (.05, .28, .10), rot(a, 0, s * 8)), 80, 30)
        B.p('corpo', 'pata', cap((s * .22, .52, .04), (s * .24, .12, .08), .055, .045), 60, 24)
        for a in (-28, 0, 28): B.p('corpo', 'pata', cap((s * .24, .06, .08), (s * .24 + np.sin(np.radians(a)) * .30, .045, .08 + np.cos(np.radians(a)) * .32), .05, .03), 50, 22)
        B.p('corpo', 'pata', cap((s * .24, .06, .08), (s * .24, .045, -.12), .045, .025), 40, 18)
    cab = uni(ell((0, 2.36, .08), (.64, .60, .58)), ell((0, 2.16, .22), (.50, .36, .44)), k=.14); B.p('cabeca', 'aveCabeca', cab, 760, 62)
    B.p('cabeca', 'aveBarriga', inter(infl(cab, .010), ell((0, 2.02, .56), (.34, .20, .26))), 130, 40, False)
    B.p('cabeca', 'bico', uni(cap((0, 2.235, .56), (0, 2.18, .90), .125, .022), ell((0, 2.225, .62), (.155, .09, .12)), k=.06), 170, 40); B.p('cabeca', 'bicoEsc', uni(cap((0, 2.13, .56), (0, 2.12, .76), .075, .018), k=0), 80, 28)
    for s in (-1, 1):
        z = frente(cab, s * .285, 2.36); B.p('olhos', 'anelOlho', ell((s * .285, 2.36, z - .012), (.140, .148, .05), rot(0, s * 24, 0)), 130, 34, False); B.p('olhos', 'olho', ell((s * .28, 2.36, z + .012), (.098, .118, .045), rot(0, s * 24, 0)), 130, 32, False); B.p('olhos', 'brilho', ell((s * .28 - .034, 2.405, z + .055), (.036, .040, .016)), 40, 16, False); B.p('olhos', 'brilho', ell((s * .28 + .030, 2.32, z + .052), (.017, .019, .012)), 20, 12, False)
        B.p('cabeca', 'corado', ell((s * .43, 2.17, frente(cab, s * .43, 2.17)), (.095, .055, .025), rot(0, s * 42, 0)), 40, 18, False)
    furo = uni(ell((0, 2.20, .78), (.62, .46, .72)), cx((0, 1.68, .5), (.64, .42, .80), .2), k=.1); corte = cx((0, 1.76, 0), (2, .46, 2), .05)
    gorro(B, (0, 2.44, .02), (.75, .69, .68), furo, dict(c=(0, 2.86, .60), incl=-34, dx=.29, r=.215, tira=-18), corte=corte)
    B.p('corpo', 'cachecol', uni(toro((0, 1.86, .10), .42, .38, .14, rot(10, 0, 3), .12), toro((0, 1.75, .13), .46, .42, .12, rot(4, 0, -4), .10), k=.03), 420, 58); fita(B, 'cachecol', 'cachecol', [(-.34, 1.80, -.18), (-.60, 1.94, -.40), (-.82, 1.84, -.62), (-1.08, 1.98, -.84), (-1.30, 1.88, -1.02)], [.10, .14, .15, .16, .17], (0, 1, 0))
    casco = infl(tr, .035); B.p('corpo', 'macacao', inter(casco, sub(cx((0, 1.12, 0), (1, .30, 1), .04), ell((0, .9, .7), (.24, .62, .5)))), 340, 60); B.p('corpo', 'arnes', inter(infl(tr, .055), cx((0, .84, 0), (1, .055, 1), .02)), 220, 60); B.p('corpo', 'metal', cx((0, .84, .62), (.10, .08, .04), .025, rot(-10, 0, 0)), 50, 18); return B

def alien():
    B = Boneco('alien'); B.pivos = dict(cabeca=[0, 1.82, 0], cachecol=[-.3, 1.66, -.25], bracoE=[-.5, 1.42, 0], bracoD=[.5, 1.42, 0], palpebra=[0, 2.30, .6], ant=[0, 2.9, 0])
    cab = uni(ell((0, 2.52, -.02), (.80, .70, .68)), ell((0, 2.16, .16), (.50, .40, .46)), ell((0, 1.96, .26), (.27, .20, .27)), k=.18); B.p('cabeca', 'alien', cab, 900, 64)
    pr = lambda x, y, d=0.: (x, y, frente(cab, x, y) + d)
    for s in (-1, 1):
        x, y = s * .275, 2.28; z = frente(cab, x, y); B.p('olhos2', 'olho', ell((x, y, z - .004), (.185, .135, .060), rot(0, s * 26, s * 24)), 200, 38, False); B.p('olhos2', 'brilho', ell((x - .055, y + .045, z + .052), (.046, .034, .016), rot(0, 0, 24)), 40, 16, False); B.p('olhos2', 'brilho', ell((x + .060, y - .035, z + .036), (.020, .016, .012)), 20, 12, False)
        B.p('cabeca', 'corado', ell((s * .40, 2.04, frente(cab, s * .40, 2.04)), (.09, .05, .025), rot(0, s * 44, 0)), 40, 18, False)
        # modelos: antenas / orelhudo / tentáculos
        B.p('m_antenas', 'alien', uni(cap((s * .34, 3.05, .10), (s * .50, 3.46, .16), .050, .040), cap((s * .50, 3.46, .16), (s * .60, 3.66, .22), .040, .036), k=.03), 80, 34); B.p('m_antenas', 'antena', ell((s * .63, 3.74, .24), (.125, .125, .125)), 130, 26)
        O = [(s * a, b) for a, b in [(0, .16), (.34, .30), (.74, .62), (.62, .20), (.36, -.10), (0, -.20)]]; c = V(s * .78, 2.40, .02); R = rot(-6, s * 16, 0); B.p('m_orelhudo', 'alien', folha(O, c, R, .055, .10, .05), 180, 56); B.p('m_orelhudo', 'alienEsc', folha([(a * .72 + s * .04, b * .62 + .02) for a, b in O], c + R @ V(0, 0, .05), R, .03, .10, .03), 90, 44)
        for k, (x, l) in enumerate([(.14, .34), (.32, .44), (.48, .30)]): B.p('m_tentaculos', 'alien', uni(cap((s * x, 1.98 - k * .01, .40 - k * .08), (s * (x + .05), 1.98 - l * .6, .56 - k * .08), .085, .065), cap((s * (x + .05), 1.98 - l * .6, .56 - k * .08), (s * (x + .16), 1.98 - l, .62 - k * .08), .065, .035), k=.04), 110, 34)
    B.p('cabeca', 'boca', uni(*[cap(pr(-.13 + i * .065, 2.02 + abs(i - 2) ** 1.5 * .013), pr(-.13 + (i + 1) * .065, 2.02 + abs(i - 1) ** 1.5 * .013), .015) for i in range(4)]), 90, 40, False)
    z = frente(cab, 0, 2.30); B.p('m_ciclope', 'brilhoF', ell((0, 2.30, z - .03), (.29, .28, .10)), 220, 40, False); B.p('m_ciclope', 'antena', ell((0, 2.30, z + .040), (.155, .155, .05)), 130, 30, False); B.p('m_ciclope', 'olho', ell((0, 2.30, z + .068), (.095, .10, .035)), 100, 24, False); B.p('m_ciclope', 'brilho', ell((-.045, 2.345, z + .100), (.038, .038, .014)), 40, 14, False)
    z = frente(cab, 0, 2.52); B.p('m_tresolhos', 'olho', ell((0, 2.52, z - .002), (.095, .12, .05)), 130, 30, False); B.p('m_tresolhos', 'brilho', ell((-.03, 2.56, z + .042), (.030, .032, .014)), 30, 14, False)
    furo = uni(ell((0, 2.20, .80), (.64, .50, .74)), cx((0, 1.68, .62), (.48, .42, .62), .2), k=.12); gorro(B, (0, 2.56, -.06), (.92, .82, .80), furo, dict(c=(0, 3.02, .66), incl=-34, dx=.335, r=.245, tira=-20))
    for s in (-1, 1): B.p('cabeca', 'couro', uni(ell((s * .82, 2.20, .04), (.13, .40, .30)), ell((s * .68, 1.86, .14), (.13, .20, .18)), k=.12), 260, 40); B.p('cabeca', 'metal', ell((s * .95, 2.32, .02), (.04, .10, .10)), 70, 20)
    corpo_piloto(B, 'alien'); return B

def robo():
    B = Boneco('robo'); B.pivos = dict(cabeca=[0, 1.82, 0], cachecol=[-.3, 1.66, -.25], bracoE=[-.5, 1.42, 0], bracoD=[.5, 1.42, 0], palpebra=[0, 2.30, .6])
    quad = cx((0, 2.36, .02), (.66, .56, .54), .13); red = ell((0, 2.38, .02), (.70, .64, .62)); tv = cx((0, 2.38, .02), (.76, .58, .50), .16)
    for g, f in (('m_quadrado', quad), ('m_redondo', red), ('m_tv', tv)):
        B.p(g, 'lata', f, 420, 56); vz = cx((0, 2.28, .3), (.52 if g != 'm_tv' else .60, .30 if g != 'm_tv' else .38, .6), .10); B.p(g, 'lataEsc', inter(infl(f, .022), infl(vz, .055)), 220, 56); B.p(g, 'tela', inter(infl(f, .040), vz), 220, 56)
    fz = lambda x, y: max(frente(quad, x, y), .50) + .040
    for s in (-1, 1):
        for g, R0 in (('m_quadrado', 0), ('m_redondo', 1), ('m_tv', 2)):
            f = (quad, red, tv)[R0]; z = frente(f, s * .24, 2.34) + .045
            if g == 'm_tv': B.p(g, 'luzRobo', uni(cap((s * .36, 2.30, z), (s * .25, 2.42, z), .036), cap((s * .25, 2.42, z), (s * .14, 2.30, z), .036), k=.01), 80, 30, False)
            else: B.p(g, 'luzRobo', ell((s * .24, 2.34, z), (.115, .135, .035), rot(0, s * (18 if R0 else 0), 0)), 130, 30, False); B.p(g, 'brilho', ell((s * .24 - .035, 2.385, z + .03), (.032, .036, .012)), 30, 14, False)
        for y, r in ((2.30, .15), (2.30, .09)): B.p('cabeca', 'lataEsc' if r > .1 else 'metal', cap((s * .70, y, .0), (s * (.86 if r > .1 else .90), y, .0), r), 100, 28)
    for g, f in (('m_quadrado', quad), ('m_redondo', red), ('m_tv', tv)):
        pts = [(-.13, 2.135), (-.05, 2.105), (.05, 2.105), (.13, 2.135)]; B.p(g, 'luzRobo', uni(*[cap((pts[i][0], pts[i][1], frente(f, *pts[i]) + .045), (pts[i + 1][0], pts[i + 1][1], frente(f, *pts[i + 1]) + .045), .020) for i in range(3)]), 60, 34, False)
    B.p('cabeca', 'lataEsc', uni(*[toro((0, 1.80 - k * .07, 0), .22, .22, .045, None, .04) for k in range(3)], k=.01), 180, 40)
    B.p('m_antena', 'lataEsc', cap((0, 3.20, -.10), (0, 3.52, -.10), .035), 50, 24); B.p('m_antena', 'luzRobo', ell((0, 3.62, -.10), (.105, .105, .105)), 120, 24)
    for s in (-1, 1): B.p('m_urso', 'lata', cap((s * .60, 2.98, -.06), (s * .60, 2.98, .06), .22), 150, 30); B.p('m_urso', 'lataEsc', ell((s * .60, 2.98, .20), (.12, .12, .05)), 60, 20)
    casco = uni(ell((0, 2.56, -.06), (.90, .74, .78)), k=0); furo = uni(cx((0, 2.10, .70), (.66, .62, .62), .16), cx((0, 1.80, .2), (2, .42, 2), .1), k=.06)
    gorro(B, (0, 2.58, -.06), (.92, .74, .78), furo, dict(c=(0, 2.98, .62), incl=-34, dx=.335, r=.24, tira=-20)); corpo_piloto(B); return B

# ---------- cockpit: a câmera fica no alto do painel, olhando pra trás (pro piloto) ----------
def cabine():
    B = Boneco('cabine'); B.pivos = dict(cabeca=[0, 0, 0], manche=[0, .30, .66])
    # fuselagem atrás: espinha, tomadas de ar e dois lemes, com a cor da nave
    B.p('corpo', 'fusel', uni(ell((0, .95, -3.0), (1.05, .80, 2.1)), cx((0, .55, -2.9), (1.75, .35, 2.1), .25), k=.35), 420, 60)
    B.p('corpo', 'fuselEsc', uni(cx((0, 1.60, -2.6), (.16, .16, 1.7), .1), ell((0, 1.62, -1.4), (.62, .40, .7)), k=.2), 200, 50)
    for s in (-1, 1): B.p('corpo', 'fusel', folha([(-.62, 0), (.75, 0), (.10, 1.75), (-.42, 1.75)], (s * 1.35, .75, -4.4), rot(0, 90, 0) @ rot(0, 0, 0), .06, 0, .03), 120, 40); B.p('corpo', 'fuselEsc', folha([(-.60, 1.45), (.20, 1.45), (.10, 1.78), (-.44, 1.78)], (s * 1.35, .75, -4.4), rot(0, 90, 0), .072, 0, .02), 60, 40)
    # banco ejetor
    B.p('corpo', 'estofado', uni(cx((0, 1.15, -.86), (.72, 1.05, .16), .14, rot(-6, 0, 0)), k=0), 260, 44)
    for x in (-.40, 0, .40): B.p('corpo', 'estofadoEsc', cap((x, .3, -.60), (x, 1.98, -.72), .055), 70, 40)
    B.p('corpo', 'moldura', uni(cx((0, 1.2, -1.06), (.86, 1.30, .10), .08, rot(-6, 0, 0)), cx((-.80, 1.3, -.92), (.07, 1.05, .16), .05, rot(-6, 0, 0)), cx((.80, 1.3, -.92), (.07, 1.05, .16), .05, rot(-6, 0, 0)), k=.03), 300, 50)
    B.p('corpo', 'estofado', cx((0, 2.62, -1.02), (.70, .50, .15), .13), 260, 44); B.p('corpo', 'estofadoEsc', cx((0, 2.62, -.86), (.40, .22, .03), .03), 80, 30); B.p('corpo', 'moldura', cx((0, 2.62, -1.16), (.80, .60, .10), .08), 180, 40)
    for s in (-1, 1): B.p('corpo', 'aviso', toro((s * .34, 3.22, -1.08), .13, .13, .035, rot(90, 0, 0)), 110, 30)   # alças amarelas de ejeção
    # aros da capota
    def aro(z, rx, ry, y0, r, mat, incl=0, n=16):
        P = [V(np.cos(a) * rx, y0 + np.sin(a) * ry, z - np.sin(a) * incl) for a in np.linspace(0, np.pi, n)]; return uni(*[cap(P[i], P[i + 1], r) for i in range(n - 1)], k=.02)
    B.p('corpo', 'moldura', aro(-1.55, 1.52, 2.55, 1.35, .10, 0), 420, 80); B.p('corpo', 'moldura', aro(1.72, 1.30, 2.16, 1.42, .050, 0, -.10), 360, 80); B.p('corpo', 'metal', aro(1.72, 1.24, 2.10, 1.42, .018, 0, -.10), 200, 100)
    # trilho da capota e laterais com console
    for s in (-1, 1):
        B.p('corpo', 'moldura', cap((s * 1.50, 1.36, -1.7), (s * 1.24, 1.40, 2.5), .115), 160, 60); B.p('corpo', 'metal', cap((s * 1.40, 1.47, -1.6), (s * 1.15, 1.51, 2.4), .025), 60, 80)
        B.p('corpo', 'painelC', cx((s * 1.42, .60, .3), (.10, .80, 2.3), .06, rot(0, s * -3.5, s * -6)), 160, 50); B.p('corpo', 'painelC', cx((s * 1.10, .62, .5), (.30, .16, 1.5), .07, rot(0, 0, s * 14)), 200, 50)
        for k in range(9):
            z = 1.62 - k * .27; m = ['luzA', 'luzB', 'luzA', 'botao', 'luzC', 'botao', 'luzA', 'botao', 'luzB'][(k + (s > 0) * 2) % 9]; x = s * (1.02 if k % 2 else 1.20); y = .62 + .16 + (.03 if k % 2 == 0 else -.02) + abs(x - s * 1.1) * .0 + (.045 if abs(x) > 1.1 else -.01)
            B.p('corpo', m, cap((x, y, z), (x, y + .05, z), .052), 40, 16, False)
        B.p('corpo', 'aviso', cap((s * 1.30, 1.10, 1.1), (s * 1.30, 1.10, 1.45), .035), 40, 24); B.p('corpo', 'moldura', uni(cap((s * 1.32, .95, -.2), (s * 1.22, 1.12, -.1), .05), cap((s * 1.22, 1.12, -.1), (s * 1.22, 1.12, .25), .06), k=.03), 110, 30)
    # piso escuro e alto do painel (bem perto da câmera)
    B.p('corpo', 'preto', cx((0, -.05, .4), (1.5, .08, 2.4), .04), 60, 30); B.p('corpo', 'painelC', uni(cx((0, .86, 2.38), (1.32, .16, .42), .12, rot(-12, 0, 0)), cx((0, .55, 2.55), (1.30, .45, .30), .10), k=.10), 300, 56); B.p('corpo', 'moldura', cap((-1.18, 1.02, 1.98), (1.18, 1.02, 1.98), .055), 90, 60)
    for k, m in enumerate(['luzB', 'luzA', 'luzC', 'luzA', 'luzB']): B.p('corpo', m, cx((-.34 + k * .17, .985, 2.06), (.055, .02, .035), .015, rot(-12, 0, 0)), 30, 16, False)
    # manche
    B.p('manche', 'moldura', uni(cap((0, .02, .66), (0, .74, .68), .050), cap((0, .74, .68), (0, 1.08, .64), .072, .085), k=.05), 160, 40); B.p('manche', 'aviso', ell((0, 1.17, .65), (.045, .032, .045)), 40, 16); return B

def mimos():
    B = Boneco('mimos'); B.pivos = dict(cabeca=[0, 0, 0]); co = lambda g, L=.34, x=0, x1=None: B.p(g, 'cordao', cap((0, 0, 0), (x if x1 is None else x1, -L, 0), .011), 30, 60, False)
    # --- de pendurar (a corda começa em 0,0,0) ---
    g = 'k_dados'
    for x, L, R in ((-.13, .30, rot(18, 30, 12)), (.13, .46, rot(-14, 55, -16))):
        c = V(x, -L - .13, 0); co(g, L + .02, x); B.p(g, 'vermelhoC', cx(c, (.125, .125, .125), .045, R), 160, 30)
        for n, pts in (((0, 0, 1), [(0, 0)]), ((1, 0, 0), [(-.05, -.05), (.05, .05)]), ((0, 1, 0), [(-.05, -.05), (0, 0), (.05, .05)]), ((0, 0, -1), [(-.05, -.05), (.05, .05), (.05, -.05), (-.05, .05)]), ((-1, 0, 0), [(0, 0), (-.05, .05), (.05, -.05), (.05, .05), (-.05, -.05)])):
            n = V(*n); u = V(0, 1, 0) if abs(n[1]) < .5 else V(1, 0, 0); w = np.cross(n, u)
            for a, b in pts: B.p(g, 'branco', ell(c + R @ (n * .122 + u * a + w * b), (.024, .024, .024)), 24, 12, False)
    g = 'k_pinheiro'; co(g, .28); O = [(0, .30), (.13, .12), (.07, .12), (.19, -.05), (.10, -.05), (.24, -.24), (.05, -.24), (.05, -.33), (-.05, -.33), (-.05, -.24), (-.24, -.24), (-.10, -.05), (-.19, -.05), (-.07, .12), (-.13, .12)]; B.p(g, 'verdeC', folha(O, (0, -.55, 0), np.eye(3), .030, 0, .012), 220, 60); B.p(g, 'amareloC', ell((0, -.60, .032), (.065, .065, .012)), 40, 20, False)
    g = 'k_disco'; co(g, .30); B.p(g, 'prataM', ell((0, -.50, 0), (.20, .20, .20)), 150, 18); B.p(g, 'moldura', cap((0, -.27, 0), (0, -.33, 0), .05), 40, 16)
    for a in range(9): B.p(g, 'luzA' if a % 2 else 'brilho', ell((np.cos(a * 2.4) * .165, -.50 + np.sin(a * 1.7) * .11, np.sin(a * 2.4) * .165), (.030, .030, .030)), 20, 10, False)
    g = 'k_coracao'; co(g, .30); B.p(g, 'rosaC', uni(ell((-.085, -.43, 0), (.125, .115, .075), rot(0, 0, 38)), ell((.085, -.43, 0), (.125, .115, .075), rot(0, 0, -38)), cap((0, -.46, 0), (0, -.62, 0), .085, .018), k=.07), 260, 40)
    g = 'k_patinha'; co(g, .30); B.p(g, 'rosaC', uni(ell((0, -.56, 0), (.125, .095, .055)), ell((-.075, -.60, 0), (.06, .05, .05)), ell((.075, -.60, 0), (.06, .05, .05)), k=.05), 160, 34)
    for x, y, a in ((-.145, -.45, 28), (-.055, -.385, 8), (.055, -.385, -8), (.145, -.45, -28)): B.p(g, 'rosaC', ell((x, y, 0), (.043, .062, .042), rot(0, 0, a)), 70, 20)
    B.p(g, 'branco', cx((0, -.49, -.045), (.23, .21, .018), .015), 60, 24)
    g = 'k_estrela'; co(g, .28); O = [(np.sin(i * np.pi / 5) * (.24 if i % 2 == 0 else .105), np.cos(i * np.pi / 5) * (.24 if i % 2 == 0 else .105)) for i in range(10)]; B.p(g, 'amareloC', folha(O, (0, -.50, 0), np.eye(3), .045, 0, .025), 200, 44)
    g = 'k_bola'; co(g, .28); bo = ell((0, -.47, 0), (.19, .19, .19)); B.p(g, 'branco', bo, 220, 30); f = (1 + 5 ** .5) / 2; vs = [V(*q) / np.hypot(1, f) for q in [(0, a, b * f) for a in (-1, 1) for b in (-1, 1)] + [(a, b * f, 0) for a in (-1, 1) for b in (-1, 1)] + [(a * f, 0, b) for a in (-1, 1) for b in (-1, 1)]]; B.p(g, 'preto', inter(infl(bo, .006), uni(*[ell(V(0, -.47, 0) + q * .19, (.062, .062, .062)) for q in vs]), .004), 420, 60, False)
    g = 'k_ovni'; co(g, .26); B.p(g, 'prataM', uni(ell((0, -.46, 0), (.26, .055, .26)), ell((0, -.49, 0), (.13, .06, .13)), k=.04), 200, 40); B.p(g, 'lente', ell((0, -.40, 0), (.115, .115, .115)), 110, 24); [B.p(g, ('luzA', 'luzB', 'luzC')[i % 3], ell((np.cos(i * 1.047) * .21, -.472, np.sin(i * 1.047) * .21), (.028, .022, .028)), 24, 10, False) for i in range(6)]
    # prêmios de medalha (não se compram): medalha pra pendurar e troféu pro painel
    g = 'k_medalha'; co(g, .20); B.p(g, 'vermelhoC', folha([(-.10, .16), (.10, .16), (.10, -.10), (0, -.03), (-.10, -.10)], (0, -.30, 0), np.eye(3), .030, 0, .012), 120, 36); B.p(g, 'branco', cx((0, -.28, 0), (.030, .115, .036), .010), 60, 24)
    B.p(g, 'ouroM', cap((0, -.55, -.030), (0, -.55, .030), .185), 200, 40); B.p(g, 'ouroM', toro((0, -.55, 0), .180, .180, .034, rot(90, 0, 0)), 200, 50); O = [(np.sin(i * np.pi / 5) * (.125 if i % 2 == 0 else .055), np.cos(i * np.pi / 5) * (.125 if i % 2 == 0 else .055)) for i in range(10)]
    for z in (.20, -.20): B.p(g, 'branco', folha(O, (0, -.55, z), np.eye(3), .022, 0, .010), 100, 40, False)
    g = 'b_trofeu'; B.p(g, 'preto', cx((0, .035, 0), (.115, .035, .115), .015), 80, 24); B.p(g, 'ouroM', uni(cap((0, .08, 0), (0, .17, 0), .055, .028), cap((0, .17, 0), (0, .24, 0), .028, .060), k=.03), 160, 34)
    B.p(g, 'ouroM', sub(uni(ell((0, .37, 0), (.150, .165, .150)), k=0), uni(ell((0, .50, 0), (.125, .150, .125)), k=0), .01), 260, 44)
    for s in (-1, 1): B.p(g, 'ouroM', toro((s * .155, .39, 0), .070, .080, .020, rot(90, 0, 0)), 90, 34)
    B.p(g, 'branco', folha([(p[0] * .55, p[1] * .55) for p in O], (0, .37, .155), np.eye(3), .018, 0, .008), 80, 34, False)
    # --- de painel (a base fica em 0,0,0 e balança numa mola) ---
    g = 'b_pato'; B.p(g, 'amareloC', uni(ell((0, .13, -.02), (.16, .13, .19)), ell((0, .15, -.18), (.07, .07, .09), rot(-30, 0, 0)), ell((0, .31, .07), (.115, .11, .11)), k=.05), 320, 40); B.p(g, 'laranjaC', uni(ell((0, .295, .185), (.062, .022, .06)), k=0), 60, 20, False)
    for s in (-1, 1): B.p(g, 'olho', ell((s * .062, .345, .155), (.020, .026, .014)), 30, 12, False); B.p(g, 'amareloC', ell((s * .145, .15, -.03), (.035, .07, .11), rot(-12, 0, 0)), 60, 20)
    g = 'b_cacto'; B.p(g, 'barro', uni(cap((0, .05, 0), (0, .13, 0), .10, .125), k=0), 140, 28); B.p(g, 'verdeC', uni(cap((0, .16, 0), (0, .46, 0), .085, .075), cap((-.08, .30, 0), (-.17, .32, 0), .040), cap((-.17, .32, 0), (-.17, .42, 0), .042), cap((.08, .25, 0), (.16, .27, 0), .036), cap((.16, .27, 0), (.16, .35, 0), .038), k=.02), 340, 46); B.p(g, 'rosaC', ell((0, .55, 0), (.05, .035, .05)), 50, 16)
    for s in (-1, 1): B.p(g, 'olho', ell((s * .035, .36, .078), (.013, .018, .010)), 20, 10, False)
    g = 'b_abacaxi'; B.p(g, 'amareloC', ell((0, .18, 0), (.125, .175, .125)), 150, 16); [B.p(g, 'verdeC', mecha((np.sin(a) * .02, .33, np.cos(a) * .02), (np.sin(a) * .13, .52 - (i % 2) * .05, np.cos(a) * .13), .05, .4), 40, 20) for i, a in enumerate(np.linspace(0, 5.5, 7))]; B.p(g, 'preto', uni(*[cap((s * .025, .245, .118), (s * .095, .245, .095), .032) for s in (-1, 1)], cap((-.03, .25, .122), (.03, .25, .122), .010)), 110, 30, False)
    g = 'b_foguete'; B.p(g, 'branco', uni(cap((0, .16, 0), (0, .34, 0), .095, .085), cap((0, .34, 0), (0, .50, 0), .083, .012), k=.03), 240, 40); B.p(g, 'vermelhoC', inter(infl(uni(cap((0, .16, 0), (0, .34, 0), .095, .085), cap((0, .34, 0), (0, .50, 0), .083, .012), k=.03), .008), cx((0, .55, 0), (.3, .13, .3), .01)), 80, 34); B.p(g, 'lente', ell((0, .30, .085), (.042, .042, .02)), 40, 16, False)
    for i in range(3): a = i * 2.094 + .5; B.p(g, 'vermelhoC', folha([(.05, .10), (.17, -.08), (.17, -.13), (.06, -.05)], (0, .15, 0), rot(0, np.degrees(a), 0), .018, 0, .01), 50, 30)
    g = 'b_cachorro'; B.p(g, 'caram', uni(ell((0, .10, 0), (.10, .10, .11)), k=0), 80, 22); B.p(g, 'cachecol', toro((0, .185, .01), .055, .055, .022), 60, 24); g = 'b_cachorro_c'; B.pivos[g] = [0, .20, 0]
    B.p(g, 'caram', uni(ell((0, .31, 0), (.135, .12, .125)), k=0), 160, 26); B.p(g, 'caramClaro', ell((0, .275, .115), (.065, .05, .055)), 60, 18); B.p(g, 'focinho', ell((0, .30, .172), (.026, .018, .015)), 24, 12, False)
    for s in (-1, 1): B.p(g, 'olho', ell((s * .055, .335, .115), (.021, .026, .014)), 30, 12, False); B.p(g, 'caramEsc', ell((s * .145, .30, -.01), (.032, .085, .05), rot(0, 0, s * 16)), 50, 18)
    return B

# ---------- bichos sentadinhos no cockpit (foto de referência do Lucas): bumbum na almofada, barriga pra fora, patas pra frente e cinto cruzado ----------
def sentado(base, nome, pelo, claro, meia, peludo=False):
    B = base(); cabeca = {'cabeca', 'olhos', 'orelhaE', 'orelhaD'}; B.partes = [q for q in B.partes if q[0] in cabeca]; B.nome = nome + '_s'; rng = np.random.RandomState(7)
    B.pivos = {k: v for k, v in B.pivos.items() if k in cabeca | {'palpebra'}}; B.pivos.update(bracoE=[-.30, 1.24, .52], bracoD=[.30, 1.24, .52], pernaE=[-.26, .46, .62], pernaD=[.26, .46, .62], cauda=[.42, .34, .20])
    # almofada fofa com vivo em volta
    B.p('corpo', 'almofada', uni(ell((0, .02, .62), (.92, .25, .82)), k=0), 260, 46); B.p('corpo', 'almofadaEsc', toro((0, .02, .62), .905, .805, .035), 200, 60)
    tr = uni(ell((0, .62, .50), (.44, .42, .42), rot(-10, 0, 0)), ell((0, 1.06, .46), (.37, .40, .33)), ell((0, 1.34, .50), (.28, .22, .25)), k=.16); m = [tr]
    if peludo:
        for a in np.linspace(-150, 150, 11): c_, s_ = np.sin(np.radians(a)), np.cos(np.radians(a)); m.append(mecha((c_ * .32, 1.10, .46 + s_ * .28), (c_ * .46, .42 + rng.rand() * .08, .50 + s_ * .44), .15, .6))
        for x in (-.16, 0, .16): m.append(mecha((x, 1.36, .70), (x * 1.3, .88 + abs(x) * .4, .86), .13, .6))
    corpo = uni(*m, k=.10); B.p('corpo', pelo, corpo, 1100 if peludo else 620, 72)
    if not peludo: B.p('corpo', claro, inter(infl(corpo, .014), uni(ell((0, .64, .84), (.29, .36, .22)), ell((0, 1.10, .74), (.17, .34, .18)), k=.12)), 240, 50)
    # coletinho aberto na barriga
    casco = infl(tr, .05 if not peludo else .085); col = sub(inter(casco, cx((0, 1.10, .46), (1, .30, 1), .04)), uni(ell((0, .80, 1.00), (.17, .62, .42)), k=0), .03); B.p('corpo', 'macacao', col, 420, 64); B.p('corpo', 'arnes', inter(infl(casco, .018), uni(cx((0, .82, .46), (1, .035, 1), .015), cx((0, 1.38, .46), (1, .030, 1), .015))), 260, 72)
    # cinto de segurança: diagonal no peito e outro no colo, com a fivela
    ci = infl(uni(casco, tr, k=0), .034); dg = cx((0, 1.02, .5), (1.4, .062, 1.2), .02, rot(0, 0, -47)); B.p('corpo', 'cinto', inter(ci, inter(dg, cx((0, .95, 1.0), (1, .62, .62), .02))), 300, 76)
    co = infl(tr, .055 if not peludo else .10); B.p('corpo', 'cinto', inter(co, inter(cx((0, .56, .5), (1.2, .062, 1.2), .02, rot(-14, 0, 0)), cx((0, .5, 1.0), (1, 1, .60), .02))), 220, 70)
    fv = frente(ci, .30, .70); B.p('corpo', 'metal', cx((.30, .70, fv + .02), (.085, .070, .035), .02, rot(0, 24, -20)), 60, 22); B.p('corpo', 'vermelhoC', cx((.30, .715, fv + .058), (.045, .025, .012), .008, rot(0, 24, -20)), 30, 16, False)
    for s in (-1, 1):
        # perna de trás esticada pra frente, sola da pata virada pra câmera
        g = 'pernaE' if s < 0 else 'pernaD'; j, t = V(s * .44, .40, .98), V(s * .56, .50, 1.34); pn = [ell((s * .32, .42, .66), (.23, .25, .30)), cap((s * .36, .40, .78), j, .175, .13), cap(j, t, .13, .125)]
        if peludo:
            for a in np.linspace(0, 300, 6): c_, s_ = np.cos(np.radians(a)), np.sin(np.radians(a)); pn.append(mecha(V(s * .36, .42, .80) + V(c_ * .10, s_ * .10, 0), t + V(c_ * .15, s_ * .15, -.06), .11, .6))
        B.p(g, pelo, uni(*pn, k=.08), 420 if peludo else 300, 54); pe = uni(ell(t + V(0, .03, .05), (.165, .185, .12), rot(-8, s * 14, s * -10)), *[ell(t + V(x, .185, .09), (.062, .062, .075)) for x in (-.10, 0, .10)], k=.035); B.p(g, meia, pe, 240, 44)
        fz = t[2] + .165; B.p(g, 'rosa', uni(ell((t[0], t[1] + .0, fz), (.078, .066, .030)), ell((t[0] - .045, t[1] - .03, fz - .002), (.04, .035, .026)), ell((t[0] + .045, t[1] - .03, fz - .002), (.04, .035, .026)), k=.03), 90, 30, False)
        for x in (-.10, 0, .10): B.p(g, 'rosa', ell((t[0] + x, t[1] + .175 - abs(x) * .25, fz + .002), (.033, .038, .022)), 30, 14, False)
        # braço caidinho do lado, mão na almofada
        g = 'bracoE' if s < 0 else 'bracoD'; o, c, h = V(s * .30, 1.24, .52), V(s * .50, .86, .60), V(s * .60, .46, .80); br = [cap(o, c, .135, .115), cap(c, h, .115, .105)]
        if peludo:
            for a in np.linspace(0, 300, 6): c_, s_ = np.cos(np.radians(a)), np.sin(np.radians(a)); br.append(mecha(o + (c - o) * .5 + V(c_ * .07, 0, s_ * .07), h + V(c_ * .14, .06, s_ * .14), .10, .6))
        B.p(g, pelo, uni(*br, k=.07), 380 if peludo else 220, 50); B.p(g, meia, uni(ell(h + V(0, -.05, .04), (.125, .105, .150)), *[ell(h + V(x, -.075, .15), (.045, .050, .055)) for x in (-.07, 0, .07)], k=.03), 170, 38)
    return B, tr

def gato_s():
    B, tr = sentado(gato, 'gato', 'gato', 'gatoClaro', 'gatoClaro'); ct = [V(.40, .34, .20), V(.74, .34, .16), V(.98, .52, .26), V(1.04, .82, .34), V(.92, 1.06, .38)]; B.p('cauda', 'gato', uni(*[cap(ct[i], ct[i + 1], .10, .10) for i in range(3)], k=.05), 300, 54); B.p('cauda', 'gatoEsc', uni(cap(ct[3], ct[4], .104, .085), k=0), 130, 30); B.p('cauda', 'gatoEsc', cap(ct[1] + (ct[2] - ct[1]) * .3, ct[1] + (ct[2] - ct[1]) * .55, .108), 70, 24)
    for s in (-1, 1):
        for y in (.78, .66): B.p('corpo', 'gatoEsc', inter(infl(tr, .012), cx((s * .50, y, .42), (.16, .026, .20), .015, rot(0, 0, s * 18))), 60, 50)
    B.p('corpo', 'cachecol', uni(toro((0, 1.46, .56), .34, .30, .115, rot(16, 0, 3), .10), k=0), 300, 54); return B
def caramelo_s():
    B, tr = sentado(caramelo, 'caramelo', 'caram', 'caramClaro', 'caramClaro'); ct = [V(.40, .34, .20), V(.70, .42, .14), V(.92, .68, .20), V(.98, .92, .26)]; B.p('cauda', 'caram', uni(*[cap(ct[i], ct[i + 1], [.115, .10, .085][i], [.10, .085, .07][i]) for i in range(3)], k=.05), 240, 50); B.p('cauda', 'caramClaro', cap(ct[3], ct[3] + V(.01, .11, .02), .078, .03), 70, 22)
    B.p('corpo', 'cachecol', uni(toro((0, 1.46, .56), .36, .32, .12, rot(16, 0, 3), .105), k=0), 300, 54); return B
def maltes_s():
    B, tr = sentado(maltes, 'maltes', 'pelo', 'pelo', 'pelo', True); P = [V(.46, .36, .16), V(.78, .44, .10), V(.96, .74, .16), V(.88, 1.04, .22)]; f = [cap(P[i], P[i + 1], [.15, .20, .20][i], [.20, .20, .12][i]) for i in range(3)] + [mecha(P[2] + V(0, .05, 0), P[2] + V(x, y, .05), .14, .65) for x, y in ((.28, -.20), (.26, .06), (.16, .30), (-.12, .36))]; B.p('cauda', 'pelo', uni(*f, k=.10), 480, 58)
    B.p('corpo', 'lenco', uni(toro((0, 1.44, .56), .37, .33, .115, rot(20, 0, 3), .10), k=0), 280, 54); B.p('corpo', 'lenco', ell((0, 1.32, .92), (.12, .10, .075)), 70, 22); [B.p('corpo', 'lenco', cx((s * .085, 1.14, .95), (.075, .15, .030), .025, rot(-8, 0, s * 14)), 60, 26) for s in (-1, 1)]; return B

def almofada(B, y, z, rx=.80, rz=.74):
    B.p('corpo', 'almofada', ell((0, y, z), (rx, .22, rz)), 240, 46); B.p('corpo', 'almofadaEsc', toro((0, y, z), rx * .985, rz * .985, .033), 190, 60)
def cinto(B, tr, y0, zc, larg=.35, ang=-47, e=.06):
    ci = infl(tr, e); B.p('corpo', 'cinto', inter(ci, inter(cx((0, y0 + .42, zc), (1.4, .058, 1.4), .02, rot(0, 0, ang)), cx((0, y0 + .42, zc + .6), (1, .50, .62), .02))), 280, 76); B.p('corpo', 'cinto', inter(ci, inter(cx((0, y0, zc), (1.2, .058, 1.2), .02, rot(-10, 0, 0)), cx((0, y0, zc + .55), (1, 1, .60), .02))), 200, 70)
    x = larg; y = y0 + .10; fv = frente(ci, x, y); B.p('corpo', 'metal', cx((x, y, fv + .02), (.080, .068, .035), .02, rot(0, 26, -20)), 60, 22); B.p('corpo', 'vermelhoC', cx((x, y + .015, fv + .056), (.042, .025, .012), .008, rot(0, 26, -20)), 30, 16, False)
def passaro_s():
    B = passaro(); B.nome = 'passaro_s'; B.partes = [q for q in B.partes if q[1] != 'pata']; B.pivos.update(pernaE=[-.24, .52, .40], pernaD=[.24, .52, .40]); almofada(B, .36, .16)
    tr = uni(ell((0, 1.10, -.04), (.60, .66, .58), rot(16, 0, 0)), ell((0, 1.62, .06), (.44, .34, .40)), k=.18); cinto(B, tr, .74, -.02, .34)
    for s in (-1, 1):
        g = 'pernaE' if s < 0 else 'pernaD'; t = V(s * .40, .58, .86); B.p(g, 'pata', cap((s * .24, .54, .40), t, .065, .055), 70, 26)
        for a in (-34, 0, 34): B.p(g, 'pata', cap(t, t + V(np.sin(np.radians(a)) * .25, np.cos(np.radians(a)) * .25, .07), .060, .042), 60, 24)
        B.p(g, 'pata', cap(t, t + V(0, -.14, .06), .055, .035), 40, 20)
    return B
def morcego_s():
    B = morcego(); B.nome = 'morcego_s'; B.partes = [q for q in B.partes if not (q[0] == 'corpo' and isinstance(q[2], F) and q[2].lo[1] < .30)]; B.pivos.update(pernaE=[-.24, .52, .34], pernaD=[.24, .52, .34]); almofada(B, .26, .22)
    tr = uni(ell((0, .98, 0), (.52, .56, .44)), ell((0, 1.36, 0), (.42, .28, .34)), k=.16); cinto(B, tr, .72, 0, .31, e=.085)
    for s in (-1, 1):
        g = 'pernaE' if s < 0 else 'pernaD'; t = V(s * .42, .58, .84); B.p(g, 'roxo', uni(cap((s * .26, .56, .30), t, .185, .135), ell(t + V(0, .04, .03), (.165, .19, .12)), k=.07), 260, 44); B.p(g, 'roxoClaro', ell(t + V(0, .03, .135), (.095, .11, .03)), 60, 24, False)
        for e in (-.09, 0, .09): B.p(g, 'presa', cap(t + V(e, .19 - abs(e) * .3, .08), t + V(e * 1.1, .27 - abs(e) * .3, .13), .032, .010), 28, 16)
    return B

# pessoa, alien e robô sentados: saem as pernas em pé, entram as esticadas pra frente, com a sola da bota pra câmera
def piloto_s(base, nome):
    B = base(); B.nome = nome + '_s'; B.partes = [q for q in B.partes if not (q[0] == 'corpo' and isinstance(q[2], F) and q[2].hi[1] < 1.02 and q[2].lo[1] < .52)]
    B.pivos.update(pernaE=[-.22, .66, .12], pernaD=[.22, .66, .12]); almofada(B, .34, .30, .82, .78)
    for s in (-1, 1):
        g = 'pernaE' if s < 0 else 'pernaD'; q, j, t = V(s * .22, .68, .10), V(s * .37, .70, .66), V(s * .45, .60, 1.00)
        B.p(g, 'macacao', uni(cap(q, j, .235, .19), cap(j, t - V(0, 0, .10), .19, .155), k=.07), 300, 48); B.p(g, 'bolso', cx(q + (j - q) * .60 + V(s * .17, .06, 0), (.05, .10, .13), .03, rot(0, s * 14, s * 18)), 60, 24)
        R = rot(80, s * 12, 0); B.p(g, 'couroClaro', toro(t - V(s * .02, -.01, .11), .175, .175, .052, R, .055), 110, 30)
        B.p(g, 'couro', uni(cap(t - V(0, 0, .08), t + V(0, 0, .05), .175, .18), ell(t + V(s * .01, .11, .10), (.180, .265, .135), rot(-8, s * 8, s * -8)), k=.08), 280, 44)
        so = ell(t + V(s * .01, .10, .215), (.175, .265, .055), rot(-8, s * 8, s * -8)); B.p(g, 'sola', so, 130, 34); B.p(g, 'couroClaro', uni(*[cap(t + V(s * .01 - .085, y, .270 - (y - .10) * .10), t + V(s * .01 + .085, y, .270 - (y - .10) * .10), .018) for y in (-.02, .16, .24)]), 90, 40, False)
    return B
def pessoa_s(): return piloto_s(humano, 'pessoa')
def alien_s(): return piloto_s(alien, 'alien')
def robo_s(): return piloto_s(robo, 'robo')

if __name__ == '__main__':
    d = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/modelos/pilotos'); fs = dict(pessoa=humano, maltes=maltes, morcego=morcego, caramelo=caramelo, gato=gato, passaro=passaro, alien=alien, robo=robo, cabine=cabine, mimos=mimos, gato_s=gato_s, caramelo_s=caramelo_s, maltes_s=maltes_s, passaro_s=passaro_s, morcego_s=morcego_s, pessoa_s=pessoa_s, alien_s=alien_s, robo_s=robo_s)
    for n in (sys.argv[1:] or fs): fs[n]().salvar(d)
