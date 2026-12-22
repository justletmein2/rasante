# Forja das naves do Rasante: peças lapidadas com quina cortada, sombra de contato calculada e quina clara gravadas
# na cor dos vértices. Saída .glb. Eixos: frente = -z, cima = +y. Material "Pintura" = cor do jogador.
import numpy as np, bpy, bmesh, json, struct, os, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree
V = lambda *a: np.array(a, float)
def rot(rx=0, ry=0, rz=0):
    rx, ry, rz = np.radians([rx, ry, rz]); c, s = np.cos, np.sin
    return V([c(ry),0,s(ry)],[0,1,0],[-s(ry),0,c(ry)]) @ V([1,0,0],[0,c(rx),-s(rx)],[0,s(rx),c(rx)]) @ V([c(rz),-s(rz),0],[s(rz),c(rz),0],[0,0,1])
MAT = {  # nome: cor (sRGB), metal, aspereza, brilho próprio
  'Pintura': ('#ff7a2a', .1, .5, 0), 'Casco': ('#e9e2d6', .1, .55, 0), 'Casco2': ('#b9b4b4', .15, .55, 0), 'Cinza': ('#868394', .3, .5, 0), 'Escuro': ('#403e52', .3, .5, 0), 'Vao': ('#1f1c2b', 0, .9, 0), 'Vidro': ('#41688f', .1, .2, 0),
  'Motor': ('#fff0c8', 0, 1, 2.2), 'Luz': ('#7fe6ff', 0, 1, 1.4), 'Ouro': ('#e2a13a', .3, .45, 0), 'Azul': ('#4a86c9', .1, .5, 0), 'Pneu': ('#22202a', 0, .9, 0),
  'Rubro': ('#c23a35', .1, .5, 0), 'Placa': ('#756c74', .2, .6, 0), 'Placa2': ('#8f858a', .2, .6, 0), 'Placa3': ('#575059', .2, .6, 0), 'Janela': ('#f09a2c', 0, 1, 1.0), 'Roxo': ('#b45cff', 0, 1, 1.5), 'RoxoClaro': ('#ecd0ff', 0, 1, 2.0), 'Nucleo': ('#f0b0ff', 0, 1, 1.8), 'Escudo': ('#a070ff', 0, .3, .25),
}
lin = lambda h: [(c / 12.92 if c <= .04045 else ((c + .055) / 1.055)**2.4) for c in [int(h[i:i+2], 16) / 255 for i in (1, 3, 5)]]
class Nave:
    def __init__(s, nome): s.nome, s.P, s.M, s.esp, s.B = nome, [], np.eye(4), False, []
    def em(s, p=(0, 0, 0), R=None, k=1):   # daqui pra frente, tudo é feito nesse lugar/ângulo
        s.M = np.eye(4); s.M[:3, :3] = (np.eye(3) if R is None else R) * k; s.M[:3, 3] = p; return s
    def pts(s, v): return np.asarray(v, float) @ s.M[:3, :3].T + s.M[:3, 3]
    def peca(s, mat, v, f=None, bis=.03, no='corpo', seg=1, cima=False):   # f=None: casco convexo dos pontos
        for lado in ((1, -1) if s.esp else (1,)):
            w = s.pts(v) * V(lado, 1, 1); bm = bmesh.new(); vs = [bm.verts.new(p) for p in w]
            if f is None: bmesh.ops.convex_hull(bm, input=vs); bmesh.ops.delete(bm, geom=[q for q in bm.verts if not q.link_faces], context='VERTS')
            else:
                for q in f:
                    try: bm.faces.new([vs[i] for i in q])
                    except ValueError: pass
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.dissolve_limit(bm, angle_limit=np.radians(2), verts=bm.verts, edges=bm.edges); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); velhas = set()
            if bis:
                ed = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > np.radians(22)]; antes = {tuple(np.round(q.normal, 3)) for q in bm.faces}
                r = bmesh.ops.bevel(bm, geom=ed, offset=bis, segments=seg, affect='EDGES', profile=.5, clamp_overlap=True); novas = set(r['faces'])
            else: novas = set()
            # faces compridas ganham cortes, pra sombra de contato ter onde morar
            tri = bmesh.ops.triangulate(bm, faces=list(bm.faces)); mapa = tri.get('face_map', {}) if isinstance(tri, dict) else {}
            if cima: bmesh.ops.reverse_faces(bm, faces=[q for q in bm.faces if q.normal.y < 0])
            bm.normal_update(); T = []
            quina = {id(q) for q in novas if q.is_valid}
            for q in bm.faces: orig = mapa.get(q); q.calc_area() > 1e-7 and T.append(([tuple(l.co) for l in q.verts], tuple(q.normal), 1 if (id(q) in quina or (orig is not None and orig.is_valid and id(orig) in quina)) else 0))
            s.P.append((no if s.esp is False or not no.startswith('Prop') else no, mat, T)); bm.free()
        return s
    # ---- formas ----
    def caixa(s, mat, c, h, bis=.03, no='corpo', topo=(1, 1), dz=0):   # h = meias medidas; topo encolhe em cima; dz inclina o topo
        c = V(*c); v = [c + V(x * h[0] * (topo[0] if y > 0 else 1), y * h[1], z * h[2] * (topo[1] if y > 0 else 1) + (dz if y > 0 else 0)) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]; return s.peca(mat, v, None, bis, no)
    def loft(s, mat, secs, bis=.03, no='corpo', tampa=True):   # secs: [(z, [(x,y)...])] com o mesmo número de pontos
        v = [(x, y, z) for z, q in secs for x, y in q]; n = len(secs[0][1]); f = [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(len(secs) - 1) for j in range(n)]
        if tampa: f += [list(range(n)), [(len(secs) - 1) * n + j for j in range(n)]]
        return s.peca(mat, v, f, bis, no)
    def cil(s, mat, a, b, r0, r1=None, n=10, bis=.02, no='corpo', gira=0):
        a, b = V(*a), V(*b); r1 = r0 if r1 is None else r1; d = b - a; d /= np.linalg.norm(d); u = np.cross(d, V(0, 1, 0) if abs(d[1]) < .9 else V(1, 0, 0)); u /= np.linalg.norm(u); w = np.cross(d, u); A = [(i + .5) / n * 2 * np.pi + gira for i in range(n)]
        v = [a + (u * np.cos(t) + w * np.sin(t)) * r0 for t in A] + [b + (u * np.cos(t) + w * np.sin(t)) * r1 for t in A]; f = [[j, (j + 1) % n, n + (j + 1) % n, n + j] for j in range(n)] + [list(range(n)), list(range(n, 2 * n))]; return s.peca(mat, v, f, bis, no)
    def asa(s, mat, pts, bis=.02, no='corpo'):   # pts: [(x, y, z, espessura)] no contorno; faz a placa (grossa na raiz, fina na ponta)
        n = len(pts); v = [(x, y + e / 2, z) for x, y, z, e in pts] + [(x, y - e / 2, z) for x, y, z, e in pts]; f = [list(range(n)), list(range(n, 2 * n))] + [[j, (j + 1) % n, n + (j + 1) % n, n + j] for j in range(n)]; return s.peca(mat, v, f, bis, no)
    def deriva(s, mat, pts, esp, bis=.02, no='corpo', x=0, tomba=0):   # placa em pé (y, z), tombada pra fora
        n = len(pts); t = np.tan(np.radians(tomba)); y0 = min(p[0] for p in pts); g = lambda y: x + (y - y0) * t; v = [(g(y) + esp / 2, y, z) for y, z in pts] + [(g(y) - esp / 2, y, z) for y, z in pts]; f = [list(range(n)), list(range(n, 2 * n))] + [[j, (j + 1) % n, n + (j + 1) % n, n + j] for j in range(n)]; return s.peca(mat, v, f, bis, no)
    def torno(s, mat, perfil, n=32, no='corpo', bis=0, a0=0, a1=2 * np.pi, folga=0):   # gira um perfil fechado [(r, y)] em volta do eixo y
        cheio = a1 - a0 > 6.28; m = len(perfil); k = n if cheio else n + 1; v = []; 
        for i in range(k): t = a0 + (a1 - a0) * i / n; v += [(r * np.sin(t), y, r * np.cos(t)) for r, y in perfil]
        f = [[i * m + j, i * m + (j + 1) % m, ((i + 1) % k) * m + (j + 1) % m, ((i + 1) % k) * m + j] for i in range(n) for j in range(m)]
        if not cheio: f += [list(range(m)), [(k - 1) * m + j for j in range(m)]]
        return s.peca(mat, v, f, bis, no)
    def bocal(s, p, r, l=.5, n=8, quad=False, r2=None, no='corpo', fogo='Motor', mats=('Cinza', 'Escuro')):   # motor: anel, tubo escuro, luz lá dentro (virado pra trás)
        x, y, z = p; g = np.pi / n if quad else 0; s.jato((x, y, z + l), r)
        s.cil(mats[0], (x, y, z - .02), (x, y, z + l * .35), r * 1.08, r * 1.12, n, .025, no, g); s.cil(mats[1], (x, y, z + l * .3), (x, y, z + l), r, (r2 or r * .84), n, .03, no, g); s.cil(mats[0], (x, y, z + l * .62), (x, y, z + l * .74), r * 1.02, r * .99, n, .012, no, g); return s.cil(fogo, (x, y, z + l * .9), (x, y, z + l + .012), (r2 or r * .84) * .74, None, n, 0, no, g)
    def jato(s, p, r):
        for l in ((1, -1) if s.esp else (1,)): s.B.append((*(s.pts([p])[0] * V(l, 1, 1)), r))
    # ---- saída ----
    def salvar(s, dest, ao_r=1.6, ao_k=1.0):
        vs, fs = [], []
        for no, mat, T in s.P:
            if mat == 'Escudo' or no == 'Nucleo' or no in s.pivo: continue
            for p, n, q in T: b = len(vs); vs += p; fs.append((b, b + 1, b + 2))
        arv = BVHTree.FromPolygons([Vector(p) for p in vs], fs); rng = np.random.RandomState(1); D = rng.normal(size=(40, 3)); D /= np.linalg.norm(D, axis=1)[:, None]
        alto = max(p[1] for p in vs); baixo = min(p[1] for p in vs); cache = {}
        def ao(p, n):
            k = tuple(np.round(p + n, 2).tolist() + np.round(n, 1).tolist())
            if k in cache: return cache[k]
            o = Vector(p + n * .02); c = t = 0
            for d in D:
                w = d @ n
                if w < .1: continue
                h = arv.ray_cast(o, Vector(d), ao_r); t += w; c += w * (1 if h[0] is None else (h[3] / ao_r) * .7)
            cache[k] = c / t if t else 1.0; return cache[k]
        nos = {}
        for no, mat, T in s.P:
            pr = nos.setdefault(no, {}).setdefault(mat, [[], [], []]); m = np.mean([np.mean(t[0], 0) for t in T], 0); r = .93 + .12 * ((abs(np.sin(m @ V(12.9, 78.2, 37.7))) * 43758.5) % 1); br = MAT[mat][3] > 0
            def poe(p, n, q, nivel=0):
                p = np.array(p); L = [np.linalg.norm(p[i] - p[(i + 1) % 3]) for i in range(3)]; i = int(np.argmax(L))
                if L[i] > s.corte and nivel < 7 and not br: mm = (p[i] + p[(i + 1) % 3]) / 2; o = p[(i + 2) % 3]; poe([p[i], mm, o], n, q, nivel + 1); poe([mm, p[(i + 1) % 3], o], n, q, nivel + 1); return
                for x in p: a = 1 if br or no in s.pivo else .30 + .70 * ao(x, n)**ao_k; pr[0].append(x); pr[1].append(n); pr[2].append([min(1, a * r * (1.0 if not q else 1.0)) * (1 if q or br else .86)] * 3)
            for p, n, q in T:
                if abs(n[0]) + abs(n[1]) + abs(n[2]) > .5: poe(p, np.array(n), q)
        bin_, acc, bv, mats, meshes, nodes = b'', [], [], [], [], []; im = {}
        esc = max(np.abs(np.array(q[0])).max() for g in nos.values() for q in g.values()) / 32000
        def por(a, alvo, tipo, ct, mm=False, passo=0):
            nonlocal bin_; bin_ += b'\0' * (-len(bin_) % 4); a0 = a; a = np.concatenate([a, np.zeros((len(a), 1), a.dtype)], 1) if passo else a; d = a.tobytes(); bv.append(dict(buffer=0, byteOffset=len(bin_), byteLength=len(d), target=alvo, **(dict(byteStride=passo) if passo else {}))); a = a0; bin_ += d; q = dict(bufferView=len(bv) - 1, componentType=ct, count=len(a), type=tipo)
            if ct in (5121, 5120): q['normalized'] = True
            if mm: q['min'], q['max'] = a.min(0).tolist(), a.max(0).tolist()
            acc.append(q); return len(acc) - 1
        tot = 0
        for no, g in nos.items():
            prim = []
            for mat, (p, n, c) in g.items():
                if mat not in im: h, me, ru, br = MAT[mat]; q = lin(h); im[mat] = len(mats); d = dict(name=mat, pbrMetallicRoughness=dict(baseColorFactor=q + [1], metallicFactor=me, roughnessFactor=ru)); 
                if mat not in [m['name'] for m in mats]:
                    if br: d['emissiveFactor'] = [min(1, x) for x in q]
                    mats.append(d)
                c = np.round(np.array(c)**1.6 * 255).astype('u1'); arr = np.concatenate([np.round(np.array(p), 4), np.round(np.array(n), 3), c.astype(float)], 1); u, ix = np.unique(arr, axis=0, return_inverse=True); ix = ix.reshape(-1); tot += len(ix) // 3
                cc = np.concatenate([u[:, 6:].astype('u1'), np.full((len(u), 1), 255, 'u1')], 1); prim.append(dict(attributes=dict(POSITION=por(np.round(u[:, :3] / esc).astype('<i2'), 34962, 'VEC3', 5122, True, 8), NORMAL=por(np.round(u[:, 3:6] * 127).astype('i1'), 34962, 'VEC3', 5120, False, 4), COLOR_0=por(cc, 34962, 'VEC4', 5121)), indices=por(ix.astype('<u4') if len(u) > 65535 else ix.astype('<u2'), 34963, 'SCALAR', 5125 if len(u) > 65535 else 5123), material=im[mat]))
            meshes.append(dict(primitives=prim, name=no)); nd = dict(mesh=len(meshes) - 1, name=no, scale=[esc] * 3); nodes.append(nd)
        for nd in nodes:   # hélices giram em volta do próprio meio
            if nd['name'] in s.pivo: pv = s.pivo[nd['name']]; nd['translation'] = list(map(float, pv))
        for x, y, z, r in s.B: nodes.append(dict(name='Bocal', translation=[float(x), float(y), float(z)], scale=[float(r)] * 3))
        bin_ += b'\0' * (-len(bin_) % 4); j = json.dumps(dict(asset=dict(version='2.0'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes, materials=mats, accessors=acc, bufferViews=bv, buffers=[dict(byteLength=len(bin_))]), separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
        os.makedirs(dest, exist_ok=True); open(f'{dest}/{s.nome}.glb', 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(bin_)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(bin_), b'BIN\0') + bin_); print(s.nome, tot, 'tri', (len(j) + len(bin_)) // 1024, 'KB')
    corte = .9; pivo = {}
def chan(cx, cy, w, h, c=.3, topo=1.0, baixo=1.0):   # seção: retângulo de cantos cortados (meia largura w, meia altura h)
    a, t, b = c * min(w, h), w * topo, w * baixo; return [(cx - b + a, cy - h), (cx + b - a, cy - h), (cx + max(w, b), cy - h + a), (cx + max(w, t) * 1.0, cy + h - a), (cx + t - a, cy + h), (cx - t + a, cy + h), (cx - max(w, t) * 1.0, cy + h - a), (cx - max(w, b), cy - h + a)]
