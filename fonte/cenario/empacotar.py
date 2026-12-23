# Junta os objetos do mapa e os inimigos (.glb) num arquivo só, public/modelos/cima.bin, no formato que cima3d.js usa.
import json, struct, glob, os, numpy as np
B = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/modelos')
def tipo(n):
    for p, t in (('Folha', 3), ('Pinho', 3), ('Cacto', 3), ('Flor', 3), ('Palha', 1), ('PedraV', 10), ('CinzaV', 10), ('Pedra', 0), ('AreiaT', 1), ('Neve', 4), ('Gelo', 5), ('Fachada', 6), ('Nuvem', 9)):
        if n.startswith(p): return t
    return 8 if n in ('Lava', 'LavaC', 'LuzF', 'Janela', 'Verm', 'Ciano', 'Roxo', 'RoxoClaro', 'Motor', 'Luz') else 7
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * c**(1 / 2.4) - .055)
# ENXUGAR (22/12/2026, celular engasgava): vistos lá de cima, chanfros e gominhos não aparecem. Junta pontos vizinhos até sobrar mais ou menos o alvo de triângulos.
ALVO = {'mata': 84, 'pinheiro': 999, 'rocha': 104, 'pilar': 190, 'palmeira': 118, 'canhao': 520, 'torre': 230, 'tanq': 300, 'kamikaze': 820, 'iceberg': 112, 'farol': 380, 'arbusto1': 62, 'cacto': 58, 'seca': 84, 'barco': 460, 'vulcao': 130}
def enxugar(P, N, C, A, I, alvo):
    U, k = np.unique(P, axis=0, return_inverse=True); k = k.reshape(-1); T0 = k[I].reshape(-1, 3); uso = np.bincount(T0.reshape(-1), minlength=len(U)); ordem = np.argsort(-uso, kind='stable'); D = np.linalg.norm(U[:, None].astype(np.float32) - U[None].astype(np.float32), axis=2)
    def junta(r):
        g = np.full(len(U), -1)
        for i in ordem:
            if g[i] < 0: g[(D[i] < r) & (g < 0)] = i
        T = g[T0]; return g, (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])
    a, b = 0., float(D.max()) * .5
    for _ in range(18):
        m = (a + b) / 2; (a, b) = (m, b) if junta(m)[1].sum() > alvo else (a, m)
    g, ok = junta(b); J = I.reshape(-1, 3)[ok].reshape(-1); P2 = U[g[k]]; q = np.concatenate([P2, N, C, A], 1)[J].astype(int); V, ix = np.unique(q, axis=0, return_inverse=True); return V[:, :3], V[:, 3:6], V[:, 6:10], V[:, 10:14], ix.reshape(-1)
cab, dados, off = {}, [], 0
def poe(b):
    global off
    b += b'\0' * (-len(b) % 4); dados.append(b); o = off; off += len(b); return o
for arq in sorted(glob.glob(B + '/mapa/*.glb') + glob.glob(B + '/inim/*.glb') + [B + '/kamikaze.glb']):
    d = open(arq, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); bi = d[28 + n:]; item = {}
    def ler(a): a = j['accessors'][a]; v = j['bufferViews'][a['bufferView']]; t = {5122: '<i2', 5120: 'i1', 5121: 'u1', 5123: '<u2', 5125: '<u4'}[a['componentType']]; c = {'VEC3': 3, 'VEC4': 4, 'SCALAR': 1}[a['type']]; st = v.get('byteStride', 0) // np.dtype(t).itemsize or c; q = np.frombuffer(bi, t, a['count'] * st, v['byteOffset']).reshape(a['count'], st)[:, :c]; return q
    for nd in j['nodes']:
        if 'mesh' not in nd: item.setdefault('bocais', []).append([*np.round(nd['translation'], 3), round(nd['scale'][0], 3)]); continue
        P, N, C, A, I, b = [], [], [], [], [], 0
        for pr in j['meshes'][nd['mesh']]['primitives']:
            m = j['materials'][pr['material']]; p, nn, c, ix = [ler(pr['attributes']['POSITION']), ler(pr['attributes']['NORMAL']), ler(pr['attributes']['COLOR_0']), ler(pr['indices'])]
            v = (c[:, 0] / 255.)**(1 / 1.6); base = srgb(np.array(m['pbrMetallicRoughness']['baseColorFactor'][:3])); t = tipo(m['name']); k = 1 if t == 8 else .84 + .2 * v[:, None]
            if t == 9:   # nuvem: bolas lisas (normal média em cada ponto)
                u, k2 = np.unique(p, axis=0, return_inverse=True); k2 = k2.reshape(-1); so = np.zeros((len(u), 3)); np.add.at(so, k2, nn.astype(float)); so /= np.linalg.norm(so, axis=1)[:, None] + 1e-9; nn = np.round(so[k2] * 127)
            P.append(p); N.append(nn); C.append(np.concatenate([np.clip(np.round(base * k * np.ones((len(p), 1)) * 255), 0, 255), np.full((len(p), 1), t * 20)], 1)); r = np.abs(np.sin(nn @ np.array([.37, 1.31, .73]) + p.astype(float) @ np.array([.0007, .0003, .0009]) * 0 + len(P) * 3.1)) % 1
            A.append(np.stack([np.clip(v / .92, 0, 1) * 255, r * 255, np.clip((v - .90) / .08, 0, 1) * 255, 0 * r], 1)); I.append(ix.reshape(-1).astype(int) + b); b += len(p)
        P, N, C, A, I = (np.concatenate(q) for q in (P, N, C, A, I))
        for n_, al in ALVO.items():
            if os.path.basename(arq).startswith(n_) and nd['name'] == 'corpo' and len(I) // 3 > al: P, N, C, A, I = enxugar(P, N, C, np.round(A), I, al)
        nv = len(P); assert nv < 65536, (arq, nv)
        buf = np.zeros((nv, 20), 'u1'); buf[:, :6] = P.astype('<i2').copy().view('u1').reshape(nv, 6); buf[:, 8:11] = N.astype('i1').view('u1'); buf[:, 12:16] = C.astype('u1'); buf[:, 16:20] = A.astype('u1')
        item.setdefault('partes', {})[nd['name']] = dict(v=poe(buf.tobytes()), nv=nv, i=poe(I.astype('<u2').tobytes()), ni=len(I), esc=nd['scale'][0], pivo=[round(x, 4) for x in nd.get('translation', [0, 0, 0])])
    cab[os.path.basename(arq)[:-4]] = item
h = json.dumps(cab, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(B + '/cima.bin', 'wb').write(struct.pack('<I', len(h)) + h + b''.join(dados)); print(len(cab), 'modelos', os.path.getsize(B + '/cima.bin') // 1024, 'KB', sum(p['ni'] // 3 for i in cab.values() for p in i['partes'].values()), 'tri')
