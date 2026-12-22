# Rochas do cânion, esculpidas: blocos com lascas cortadas, quina quebrada e sombra de contato calculada.
# Cada peça sai em duas versões (de perto e de longe). Saída: public/modelos/canion.json
import numpy as np, bpy, bmesh, json, base64, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
V = lambda *a: np.array(a, float); ROCHA, AREIA, PLANTA = 0, 1, 4
class Peca:
    def __init__(s, sem): s.r = np.random.RandomState(sem); s.B = []; s.f = []   # B: (pontos, cortes, bisel, areia, tom)
    def bloco(s, x, z, y0, y1, rx, rz=None, rot=0, n=6, jit=.2, cortes=5, bis=.4, areia=True, tom=None, incl=.05, fino=.86, tomba=(0, 0)):
        r = s.r; rz = rz or rx; h = y1 - y0; P = []; c, d = np.cos(rot), np.sin(rot); ang = (np.arange(n) + (r.rand(n) - .5) * .55) / n * 2 * np.pi; q = 1 + (r.rand(n) - .5) * 2 * jit; tx, tz = (r.rand(2) - .5) * incl * 2
        for u, e in ((0, .97), (.25 + r.rand() * .2, 1.03), (.7, .99), (1, fino)):
            for i in range(n):
                k = q[i] * e * (1 + (r.rand() - .5) * .07); a = np.cos(ang[i]) * rx * k; b = np.sin(ang[i]) * rz * k; P.append((x + a * c - b * d + tomba[0] * u, y0 + h * u + (a * tx + b * tz if u == 1 else 0), z + a * d + b * c + tomba[1] * u))
        C = []   # lascas: planos que cortam cantos
        for _ in range(cortes):
            a = r.rand() * 2 * np.pi; v = (r.rand() - .35) * .9; N = V(np.cos(a) / rx, v / max(rx, h * .5), np.sin(a) / rz); N = np.array([N[0] * c - N[2] * d, N[1], N[0] * d + N[2] * c]); N /= np.linalg.norm(N); C.append((N, .05 + r.rand() * .13))
        s.B.append((P, C, bis, areia, r.rand() if tom is None else tom, y1)); return s
    def tufo(s, x, y, z, t):
        r = s.r
        for i in range(8): a = i * .8 + r.rand(); l = t * (.7 + r.rand() * .7); dx, dz = np.cos(a), np.sin(a); w = .09 * t; s.f.append([(x - dz * w, y - .1, z + dx * w), (x + dz * w, y - .1, z - dx * w), (x + dx * l * .7, y + l, z + dz * l * .7), .3 + r.rand() * .7])
    def malha(s, longe):
        T = []
        for P, C, bis, areia, tom, topo in s.B:
            bm = bmesh.new(); vs = [bm.verts.new(p) for p in P]; bmesh.ops.convex_hull(bm, input=vs); bmesh.ops.delete(bm, geom=[q for q in bm.verts if not q.link_faces], context='VERTS')
            for N, k in C:
                d = [np.dot(N, v.co) for v in bm.verts]; lim = max(d) - (max(d) - min(d)) * k; g = bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), plane_co=Vector(N * lim), plane_no=Vector(N), clear_outer=True); bmesh.ops.holes_fill(bm, edges=[e for e in g['geom_cut'] if isinstance(e, bmesh.types.BMEdge)], sides=0)
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=bis * .5); bmesh.ops.dissolve_limit(bm, angle_limit=np.radians(9 if longe else 5), verts=bm.verts, edges=bm.edges); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); nov = set()
            if not longe: ed = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > np.radians(26)]; nov = set(bmesh.ops.bevel(bm, geom=ed, offset=bis, segments=1, affect='EDGES', profile=.5, clamp_overlap=True)['faces'])
            bm.normal_update(); L = bm.faces.layers.int.new('q'); ids = bm.faces.layers.int.new('i')
            for i, q in enumerate(bm.faces): q[L] = 1 if q in nov else 0; q[ids] = i
            bmesh.ops.triangulate(bm, faces=list(bm.faces)); y0 = min(v.co.y for v in bm.verts)
            for q in bm.faces:
                if q.calc_area() < 1e-4 or (q.normal.y < -.7 and q.calc_center_median().y < y0 + .6 and y0 < .5): continue
                sand = areia and q.normal.y > .80 and q.calc_center_median().y > topo - 1.8; T.append((np.array([v.co[:] for v in q.verts]), np.array(q.normal), AREIA if sand else ROCHA, q[L], ((q[ids] * .618 + tom * 7) % 1), tom))
            bm.free()
        return T
def sombra(T, alc):
    vs, fs = [], []
    for t in T: b = len(vs); vs += [tuple(p) for p in t[0]]; fs.append((b, b + 1, b + 2))
    b = len(vs); vs += [(-99, 0, -99), (99, 0, -99), (99, 0, 99), (-99, 0, 99)]; fs += [(b, b + 2, b + 1), (b, b + 3, b + 2)]; A = BVHTree.FromPolygons([Vector(p) for p in vs], fs); D = np.random.RandomState(2).normal(size=(48, 3)); D /= np.linalg.norm(D, axis=1)[:, None]; m = {}
    def ao(p, n):
        k = tuple(np.round(p, 1).tolist() + np.round(n, 1).tolist())
        if k not in m:
            c = t = 0
            for d in D:
                w = d @ n
                if w > .08: h = A.ray_cast(Vector(p + n * .06), Vector(d), alc); t += w; c += w * (1 if h[0] is None else .75 * h[3] / alc)
            m[k] = c / max(t, 1e-6)
        return m[k]
    return ao
def exportar(P, corte=3.2, alc=9):
    out = {}
    for nome, longe in (('perto', False), ('longe', True)):
        T = P.malha(longe); ao = sombra(T, alc); R = []
        def poe(p, n, tp, q, rn, tom, nv=0):
            L = [np.linalg.norm(p[i] - p[(i + 1) % 3]) for i in range(3)]; i = int(np.argmax(L))
            if L[i] > corte * (4 if longe else 1.9) and nv < 5 and not (q and L[i] < corte * 4): m = (p[i] + p[(i + 1) % 3]) / 2; o = p[(i + 2) % 3]; poe(np.array([p[i], m, o]), n, tp, q, rn, tom, nv + 1); poe(np.array([m, p[(i + 1) % 3], o]), n, tp, q, rn, tom, nv + 1); return
            for x in p: R.append([*x, *n, tp, ao(x, n), rn, q, tom])
        for t in T: poe(*t)
        for a, b, c, v in P.f:
            for x, k in ((a, .4), (b, .4), (c, 1)): R.append([*x, 0, 1, 0, PLANTA, k, v, 0, v])
        R = np.array(R, float); Q = np.concatenate([np.round(R[:, :3] * 200), np.round(R[:, 3:6] * 127), R[:, 6:7], np.round(R[:, 7:] * 255)], 1); u, ix = np.unique(Q, axis=0, return_inverse=True); ix = ix.reshape(-1).astype('<u2'); b6 = lambda a: base64.b64encode(a.tobytes()).decode(); assert len(u) < 65536
        out[nome] = dict(p=b6(u[:, :3].astype('<i2')), n=b6(u[:, 3:6].astype('i1')), a=b6(u[:, 6:].astype('u1')), i=b6(ix), t=len(ix) // 3)
    return out
def torre(sem, H, larg):   # poucas lajes grandes em pé, de alturas bem diferentes, com emendas na horizontal e degraus
    P = Peca(sem); r = P.r; L = [(0, 0, H, 10.5 * larg)]; m = 3 + r.randint(3)
    for i in range(m): a = (i + r.rand() * .7) / m * 6.283; k = (8.5 + r.rand() * 3) * larg; L.append((np.cos(a) * k, np.sin(a) * k, H * (.18 + r.rand() * .62), (5 + r.rand() * 4) * larg))
    for x, z, h, R in L:
        y = -1; rr = R; ro = r.rand() * 6
        while y < h - 2: d = min(h - y, 13 + r.rand() * 20); d = h - y if h - y - d < 7 else d; P.bloco(x + (r.rand() - .5) * 1.4, z + (r.rand() - .5) * 1.4, y, y + d, rr, rr * (.70 + r.rand() * .3), ro + (r.rand() - .5) * .6, 5 + r.randint(3), .22, 7, .5, True, None, .16, .80 + r.rand() * .14); y += d - .35; rr *= .80 + r.rand() * .17
    for i in range(3): a = r.rand() * 6.283; t = 1.6 + r.rand() * 3.2; P.bloco(np.cos(a) * 14, np.sin(a) * 14, -1, t * 1.3, t, t * .8, r.rand() * 6, 6, .25, 5, .3, False, None, .3, .6)
    return P
def terraco(sem, h):   # plataforma junto do rio: camadas com beiral, tampo de areia, pedras e moitas
    P = Peca(sem); r = P.r; y = -1; k = 1 + (h > 7) + (h > 11); ro = r.rand() * 6
    for i in range(k): d = (h + 1) / k * (.85 + r.rand() * .3) if i < k - 1 else h - y; P.bloco((r.rand() - .5) * .9, (r.rand() - .5) * .9, y, y + d, 8.6 - i * .55 + r.rand() * .5, 7.4 - i * .4, ro + i * .25, 7, .17, 7, .45, True, None, .05, .93); y += d - .3
    for i in range(2 + r.randint(2)): a = r.rand() * 6.283; hh = h * (.35 + r.rand() * .45); P.bloco(np.cos(a) * 7.2, np.sin(a) * 6.2, -1, hh, 3 + r.rand() * 2, 2.6 + r.rand(), r.rand() * 6, 6, .2, 5, .4, True, None, .1, .86)
    for i in range(2): a = r.rand() * 6.283; q = r.rand() * 4.5; t = .7 + r.rand() * 1.1; P.bloco(np.cos(a) * q, np.sin(a) * q, y - .3, y + t * 1.1, t, t * .8, r.rand() * 6, 6, .25, 4, .16, False, None, .3, .6)
    for i in range(4): a = r.rand() * 6.283; q = 1 + r.rand() * 4.6; P.tufo(np.cos(a) * q, y + .15, np.sin(a) * q, 1 + r.rand() * .9)
    return P
def pedregulho(sem): P = Peca(sem); r = P.r; P.bloco(0, 0, -.35, .95, 1, .82, r.rand() * 6, 7, .16, 8, .055, False, None, .35, .56); return P
def massa(sem, H):   # paredão do fundo
    P = Peca(sem); r = P.r
    for i in range(6):
        a = i / 6 * 6.283 + r.rand(); k = 11 * (i > 0); h = H * (.55 + r.rand() * .45); y = -1; R = 11 + r.rand() * 3
        while y < h - 3: d = min(h - y, 20 + r.rand() * 22); d = h - y if h - y - d < 9 else d; P.bloco(np.cos(a) * k, np.sin(a) * k, y, y + d, R, R * .8, r.rand() * 6, 6, .2, 5, .7, True, None, .14, .86); y += d - .5; R *= .88
    return P
def arco(sem, alto):   # atravessa em x, de -28 a 28 (o jogo estica pra largura do rio); alturas iguais às do obstáculo
    P = Peca(sem); r = P.r; N = 11; W = 28; A = 11.5; TB = 18.5; S = []
    for i in range(N + 1):
        t = -1 + 2 * i / N; x = t * W; fora = max(0, (abs(x) - 15) / 13); j = lambda: r.rand() - .5
        if alto: yb = A + .8 + 5.6 * (1 - t * t) - fora * fora * 14 + j() * .8; yt = 22.6 + 2 * (1 - t * t) - fora * 1.5 + j() * 1.6
        else: yt = TB - 2.4 + 1.4 * (1 - t * t) + j() * .6; yb = 4.2 + 5.4 * (1 - t * t) - fora * 9 + j()
        S.append((x + j() * 1.2, max(-1, yb), yt, 4.6 + 2.8 * t * t + j()))
    for i in range(N):
        a, b = S[i], S[i + 1]; pts = []
        for x, yb, yt, w in (a, b):
            ym = yb + (yt - yb) * .5
            for y, k in ((yb, .55), (ym, 1.0), (yt - 1.2, .96), (yt, .72)): pts += [(x + (r.rand() - .5) * .7, y + (r.rand() - .5) * .5 * (y != yb), w * k * (1 + (r.rand() - .5) * .16)), (x + (r.rand() - .5) * .7, y + (r.rand() - .5) * .5 * (y != yb), -w * k * (1 + (r.rand() - .5) * .16))]
        C = []
        for _ in range(4): z = 1 if r.rand() < .5 else -1; n = V((r.rand() - .5) * 1.1, r.rand() * .7, z); n /= np.linalg.norm(n); C.append((n, .04 + r.rand() * .09))
        P.B.append((pts, C, .4, True, r.rand(), max(a[2], b[2])))
    for i in range(7): x = (r.rand() * 2 - 1) * 24; k = np.interp(x, [q[0] for q in S], [q[2] for q in S]); (P.tufo(x, k - .1, (r.rand() - .5) * 5, 1.2 + r.rand() * .8) if i % 2 or not alto else P.bloco(x, (r.rand() - .5) * 4, k - .5, k + .9, .9, .8, 0, 6, .2, 4, .16, False, None, .3, .6))
    for s in (-1, 1):   # ombros
        h = 21.5 if alto else 16.2; P.bloco(s * 29.5, 0, -1, h * .52, 8.4, 7.6, r.rand() * 6, 7, .16, 6, .5, True, None, .05, .95); P.bloco(s * 29.8, .3, h * .5, h, 7.6, 6.8, r.rand() * 6, 7, .16, 6, .5, True, None, .06, .92); P.bloco(s * 24, 5.5, -1, h * .30, 3.6, 3, 1, 6, .2, 5, .35, True, None, .1, .85); P.bloco(s * 25, -5, -1, h * .42, 3.4, 3, 2, 6, .2, 5, .35, True, None, .1, .85)
    return P
L = {**{f'torre{i}': (lambda i=i: torre(20 + i, [44, 62, 30, 74, 50][i], [1, .9, 1.15, .85, 1.05][i])) for i in range(5)}, **{f'terr{i}': (lambda i=i: terraco(40 + i, [6, 9, 13, 8, 11, 4.5][i])) for i in range(6)}, **{f'pedra{i}': (lambda i=i: pedregulho(60 + i)) for i in range(4)}, **{f'massa{i}': (lambda i=i: massa(70 + i, [80, 104, 92][i])) for i in range(3)}, 'arcoA': lambda: arco(81, True), 'arcoB': lambda: arco(92, True), 'ponteA': lambda: arco(83, False), 'ponteB': lambda: arco(94, False)}
out = {}
for n, f in L.items(): out[n] = exportar(f(), *((.5, .6) if n[:5] == 'pedra' else (9, 18) if n[:5] == 'massa' else (6.5, 11) if n[:5] == 'torre' else (3.4, 9))); print(n, out[n]['perto']['t'], out[n]['longe']['t'])
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/modelos/canion.json'); json.dump(out, open(d, 'w'), separators=(',', ':')); print(os.path.getsize(d) // 1024, 'KB')
