// Base comum dos cenários novos da perseguição (recife3d.js e lava3d.js): trajeto e arcos iguais aos do cânion (a jogabilidade não muda),
// peças carimbadas (InstancedMesh, uma por modelo) e o chão montado aos pedaços, uma fileira por quadro, pra não engasgar.
import { gerarTrajeto, ARCO } from './canion3d.js';
import { hh, mix, cl, suave1 } from './art3d.js';
export { ARCO };
export const pick = (L, r) => L[Math.floor(r * L.length) % L.length];

export function criarVale(T, cena, sem, G, minha, o) {   // o = { PASSO, FRENTE, ATRAS, modelos: { nome: { geo, mat, cap, longe, topo } }, montar*(k, V) , seguir }
  const TR = gerarTrajeto(sem), n = TR.n, PASSO = o.PASSO || 40, FRENTE = o.FRENTE || 330, ATRAS = o.ATRAS || 70;
  const idx = s => cl(Math.floor(s), 0, n - 1), fr = s => { const i = cl(Math.floor(s), 0, n - 2), k = cl(s - i, 0, 1); return [mix(TR.X[i], TR.X[i + 1], k), mix(TR.Z[i], TR.Z[i + 1], k), TR.TX[i], TR.TZ[i]]; };
  const pt = (s, x) => { const f = fr(s); return [f[0] - f[3] * x, f[1] + f[2] * x]; }, meia = s => TR.HW[idx(s)];
  const folga = (x, z, s) => { let m = 1e9; for (let q = Math.max(0, Math.floor(s) - 170); q < Math.min(n, s + 170); q += 4) { const d = Math.hypot(x - TR.X[q], z - TR.Z[q]) - TR.HW[q]; if (d < m) m = d; } return m; };
  const curva = s => { const a = fr(s - 6), b = fr(s + 6); return Math.atan2(a[2] * b[3] - a[3] * b[2], a[2] * b[2] + a[3] * b[3]) / 12; };
  const margem = (l, s) => meia(s) * 0.86 + (suave1(s / 13, 71 + l) - 0.5) * 4.5;
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), PV = new T.Vector3(), SV = new T.Vector3(), EY = new T.Vector3(0, 1, 0), NV = new T.Vector3(), cr = new T.Color();
  const malhas = {}; for (const nome in o.modelos) { const d = o.modelos[nome], m = new T.InstancedMesh(minha(d.geo), d.mat, d.cap); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.setColorAt(0, cr.setRGB(1, 1, 1)); m.frustumCulled = false; m.count = 0; m.renderOrder = d.ordem || 0; cena.add(m); minha({ dispose: () => m.dispose() }); malhas[nome] = m; }
  const trechos = new Map(), kMax = Math.floor(n / PASSO) - 2;
  // fileira de peças ao longo de uma margem: aperta na parte de fora da curva e abre na de dentro
  const fila = (k, l, passo, d, z0, f) => { const lado = l ? 1 : -1, m = Math.max(1, Math.round(PASSO / passo)); for (let i = 0; i < m; i++) { const s = k * PASSO + (i + 0.5) * PASSO / m, est = 1 - curva(s) * lado * d(s), v = est > 1.4 ? Math.min(3, Math.ceil(est / 1.4)) : est < 0.45 && i % 2 ? 0 : 1; for (let q = 0; q < v; q++) { const s2 = s + ((q + 0.5) / v - 0.5) * PASSO / m, r = z => hh(k * 97 + i * 7 + q, l * 13 + z0, z + sem % 991), [x, z] = pt(s2, lado * (d(s2) + (r(90) - 0.5) * 2.4)); f(x, z, s2, r, lado); } } };
  // põe uma peça: t = tamanho [x, y, z] ou número; inc = normal do chão (a peça deita um pouco pra ela)
  const V = { TR, G, idx, fr, pt, meia, folga, curva, margem, fila, PASSO, L: null, g: null, por(nome, x, y, z, t, yaw, c = [1, 1, 1], s = 0, nor = null) { Q.setFromAxisAngle(EY, yaw); if (nor) { Q2.setFromUnitVectors(EY, NV.set(nor[0], nor[1], nor[2]).normalize()); Q.premultiply(Q2); } const e = t.length ? t : [t, t, t]; M4.compose(PV.set(x, y, z), Q, SV.set(...e)); const m = M4.clone(); V.L.push({ nome, m, c, s }); return m; } };
  function* obraDe(k) { const L = [], g = new T.Group(); const usa = () => { V.L = L; V.g = g; }; usa(); const it = o.montar(k, V); for (;;) { usa(); if (it.next().done) break; yield; } usa(); for (const b of TR.obst) if (Math.floor(b.s / PASSO) === k) o.arco(b, V); cena.add(g); trechos.set(k, { g, L }); }
  let sFeito = null, obra = null, alvo = 0; const est = { leve: false };
  function carimbar(s) {
    sFeito = s; for (const m in malhas) malhas[m].count = 0; const ks = [...trechos.keys()].sort((a, b) => Math.abs(a * PASSO + 20 - s) - Math.abs(b * PASSO + 20 - s));
    for (const k of ks) for (const p of trechos.get(k).L) { const m = malhas[p.nome], lim = (o.modelos[p.nome].longe || 1e9) * (est.leve ? 0.6 : 1), d = p.s - s; if (d > lim || d < -ATRAS || (o.modelos[p.nome].perto && d <= o.modelos[p.nome].perto * (est.leve ? 0.6 : 1)) || m.count >= m.instanceMatrix.count) continue; m.setMatrixAt(m.count, p.m); m.setColorAt(m.count, cr.setRGB(...p.c)); m.count++; }
    for (const q in malhas) { const m = malhas[q]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.visible = m.count > 0; }
  }
  function atualizar(s, tempo) {
    const k0 = Math.max(0, Math.floor((s - ATRAS) / PASSO)), k1 = Math.min(kMax, Math.floor((s + FRENTE) / PASSO)); let mudou = sFeito == null || Math.abs(s - sFeito) > 20;
    for (let p = 0; p < 300; p++) { if (!obra) { let k = k0; while (k <= k1 && trechos.has(k)) k++; if (k > k1) break; alvo = k; obra = obraDe(k); } const falta = s + FRENTE - alvo * PASSO; if (p >= (falta > 130 ? 300 : falta > 80 ? 5 : falta > 50 ? 2 : 1)) break; if (obra.next().done) { obra = null; mudou = true; } }
    for (const [k, t] of trechos) if (k < k0) { cena.remove(t.g); t.g.traverse(m => { if (m.geometry) m.geometry.dispose(); }); trechos.delete(k); mudou = true; }
    if (mudou) carimbar(s); if (o.quadro) o.quadro(s, tempo, fr(s));
  }
  return {
    V, malhas, atualizar,
    mapa: { arte: 2, hd: true, S0: TR.S0, obst: TR.obst, atualizar, fr, meia, curvatura: curva, folgar(l) { est.leve = l; },
      parede: (s, y) => meia(s) + (y != null && y > G + 15 ? 11 : 3),
      tetoCam(s) { let t = 1e9; for (const b of TR.obst) { if (b.tipo !== 'alto') continue; const d = Math.abs(s - b.s); if (d < 22) t = Math.min(t, G + ARCO.BAIXO_ALTO - 3.2 + Math.max(0, d - 8) * 2.6); } return t; },
      ponto(s, x, d) { const f = fr(s + d); return [f[0] - f[3] * x, f[1] + f[2] * x, Math.atan2(-f[2], -f[3])]; } },
  };
}
// arco-obstáculo: uma ponte de pedra em fita, de um paredão ao outro ('alto' = passa por baixo, 'baixo' = passa por cima). cor(i, m) => [corA, corB, tipo, quina, ao]
export function fitaArco(b, V, M, cor) {
  const { fr, meia, G } = V, f = fr(b.s), mw = meia(b.s), W = mw + 13, N = 14, alto = b.tipo === 'alto', secs = [], tops = [];
  for (let i = 0; i <= N; i++) {
    const t = -1 + 2 * i / N, x = t * W, fora = Math.max(0, (Math.abs(x) - mw) / 13), j = z => hh(b.k * 17 + i, z, 5) - 0.5; let yb, yt;
    if (alto) { yb = G + ARCO.BAIXO_ALTO + 0.6 + 5.2 * (1 - t * t) - fora * fora * 13 + j(1); yt = G + 22 + 2.2 * (1 - t * t) - fora * 2 + j(2) * 1.4; } else { yt = G + ARCO.TOPO_BAIXO - 2.2 + 1.6 * (1 - t * t) + j(2) * 0.7; yb = G + 4 + 5.2 * (1 - t * t) - fora * 9 + j(1); }
    yb = Math.max(G - 1, yb); const w = 4.4 + 2.6 * t * t + j(3) * 1.3, ym = mix(yb, yt, 0.42), P = (u, y) => [f[0] - f[3] * (x + (u ? j(4 + u) * 0.8 : 0)) + f[2] * u, y, f[1] + f[2] * (x + (u ? j(4 + u) * 0.8 : 0)) + f[3] * u];
    secs.push([P(-w * 0.55, yb), P(w * 0.55, yb + j(6) * 0.8), P(w, ym + j(7) * 1.4), P(w * 0.94, yt - 1.3), P(w * 0.66, yt), P(-w * 0.66, yt + j(8) * 0.5), P(-w * 0.94, yt - 1.3 + j(9) * 0.6), P(-w, ym + j(10) * 1.4)]); tops.push([x, yt, yb, w]);
  }
  M.fita(secs, cor); return { tops, f, W, alto };
}
