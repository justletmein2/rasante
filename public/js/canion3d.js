// Cânion do estágio de perseguição (referência do Lucas): rio turquesa no fundo de um cânion de rocha vermelha,
// paredes facetadas em camadas com prateleiras de areia e arbustos, pedras no rio, arco natural de pedra por cima,
// luz quente de fim de tarde. O cânion serpenteia e as paredes tampam a vista (sem névoa, sem desenhar longe).
// Mesma "interface" da cidade (S0, ponto, fr, curvatura, meia, parede, atualizar, ceu), então o resto não muda.
import { Montador, hex, hh } from './cidade3d.js';

// alturas dos arcos (os aviões voam em G+15, de G+4 a G+26): o alto tem a barriga em G+11.5, a ponte baixa vai até G+18.5
export const ARCO = { BAIXO_ALTO: 11.5, TOPO_BAIXO: 18.5, H_LIMITE: 0.3 };
export const CAN = {
  SEG: [60, 115],      // comprimento de cada trecho
  MEIA: [13, 18],      // meia largura do "corredor" (rio + margem) até o pé da parede
  VIRA: [28, 72],      // quanto o cânion vira em cada curva (graus)
  TRECHOS: 260,
  FRENTE: 360, ATRAS: 140,
};
// paleta (já em luz linear) das camadas de rocha, de baixo pra cima, e o resto
const CAMADAS = ['#b4562f', '#c0623a', '#cc7044', '#d98450', '#e09458', '#cc7246', '#b85c36', '#a84e2e', '#bc6038', '#c8693e'].map(hex);
const AREIA = hex('#d9ae78'), AREIA2 = hex('#c89a64'), MATO = [hex('#8a9a48'), hex('#a8a050'), hex('#6e8040')], PEDRA = [hex('#9a5a3a'), hex('#b06a44'), hex('#8a4e34')];

// água: no meio mais funda (azul-petróleo), clareando pras margens, espuma quebrada nas beiradas,
// facetas pequenas e de pouco contraste (como na referência) e um segundo mapa só com brilhos do sol
function texRio(T) {
  const Wd = 256, Hd = 512, c = document.createElement('canvas'); c.width = Wd; c.height = Hd; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, Wd, 0);
  g.addColorStop(0, '#7fdccc'); g.addColorStop(0.12, '#43bfb4'); g.addColorStop(0.35, '#1f93a0'); g.addColorStop(0.5, '#1a8798');
  g.addColorStop(0.65, '#1f93a0'); g.addColorStop(0.88, '#43bfb4'); g.addColorStop(1, '#7fdccc');
  x.fillStyle = g; x.fillRect(0, 0, Wd, Hd);
  // facetas: triângulos pequenos, só um pouco mais claros ou mais escuros que o fundo
  for (let i = 0; i < 900; i++) {
    const cx = hh(i, 1, 9) * Wd, cy = hh(i, 2, 9) * Hd, r = 5 + hh(i, 3, 9) * 9, a = hh(i, 4, 9) * 7, cl = hh(i, 5, 9) < 0.5;
    x.fillStyle = cl ? `rgba(190,255,245,${0.05 + hh(i, 6, 9) * 0.09})` : `rgba(0,40,60,${0.05 + hh(i, 6, 9) * 0.08})`;
    x.beginPath(); for (let k = 0; k < 3; k++) x.lineTo(cx + Math.cos(a + k * 2.1) * r, cy + Math.sin(a + k * 2.1) * r * 1.8); x.fill();
    if (cy < 12 || cy > Hd - 12) { x.save(); x.translate(0, cy < 12 ? Hd : -Hd); x.beginPath(); for (let k = 0; k < 3; k++) x.lineTo(cx + Math.cos(a + k * 2.1) * r, cy + Math.sin(a + k * 2.1) * r * 1.8); x.fill(); x.restore(); }
  }
  // correnteza: riscos finos e compridos no meio
  for (let i = 0; i < 70; i++) { const px = Wd * (0.2 + hh(i, 7, 8) * 0.6), py = hh(i, 8, 8) * Hd, l = 14 + hh(i, 9, 8) * 40; x.fillStyle = `rgba(210,255,250,${0.12 + hh(i, 10, 8) * 0.2})`; x.fillRect(px, py, 1, l); }
  // espuma nas beiradas (quebrada, em manchas)
  for (const lado of [0, 1]) for (let i = 0; i < 160; i++) {
    const d = Math.pow(hh(i, 11 + lado, 8), 2) * Wd * 0.09, px = lado ? Wd - d : d, py = hh(i, 13 + lado, 8) * Hd, r = 1.5 + hh(i, 15, 8) * 4;
    x.fillStyle = `rgba(255,255,250,${0.5 + hh(i, 16, 8) * 0.45})`; x.beginPath(); x.ellipse(px, py, r * 0.8, r * 2.2, 0, 0, 7); x.fill();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = 1000; return t;
}
function texBrilho(T) {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, N, N);
  for (let i = 0; i < 22; i++) {   // brilhinhos do sol (losangos), mais no meio do rio
    const px = N * (0.15 + hh(i, 1, 4) * 0.7), py = hh(i, 2, 4) * N, r = 0.8 + hh(i, 3, 4) * 1.6, b = 90 + Math.floor(hh(i, 4, 4) * 135);
    x.fillStyle = `rgb(${b},${b},${Math.floor(b * 0.85)})`; x.beginPath(); x.moveTo(px, py - r * 2); x.lineTo(px + r, py); x.lineTo(px, py + r * 2); x.lineTo(px - r, py); x.fill();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = 1000; return t;
}
function texCeu(T, sem) {
  const Wd = 2048, Hd = 256, c = document.createElement('canvas'); c.width = Wd; c.height = Hd; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, Hd); g.addColorStop(0, '#f6e4c0'); g.addColorStop(0.6, '#f4cf9a'); g.addColorStop(1, '#eab47e');
  x.fillStyle = g; x.fillRect(0, 0, Wd, Hd);
  for (let camada = 0; camada < 3; camada++) {   // mesas e torres de pedra lá longe, em camadas mais claras (luz de fim de tarde)
    let px = 0; x.fillStyle = ['#dca88a', '#cc9070', '#b8785a'][camada];
    while (px < Wd) {
      const w = 40 + hh(px, camada, sem) * 160, h = 30 + camada * 22 + hh(px, camada + 5, sem) * (50 + camada * 20);
      x.beginPath(); x.moveTo(px, Hd); x.lineTo(px + w * 0.08, Hd - h); x.lineTo(px + w * 0.92, Hd - h * (0.9 + hh(px, 7, sem) * 0.2)); x.lineTo(px + w, Hd); x.fill();
      if (hh(px, 9, sem) < 0.3) x.fillRect(px + w * 0.4, Hd - h - 20 - hh(px, 11, sem) * 30, 8 + hh(px, 12, sem) * 10, 40);
      px += w * (0.7 + hh(px, 13, sem) * 0.5);
    }
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = 1000; return t;
}

// trajeto: trechos com curvas de ângulos variados (o cânion serpenteia)
function gerarTrajeto(sem) {
  const r = (k, n) => hh(sem + 17, k, n);
  const nos = [[0, 140]], meias = [];
  let ang = 0, lado = r(0, 1) < 0.5 ? 1 : -1;
  for (let k = 0; k < CAN.TRECHOS; k++) {
    const comp = k === 0 ? 300 : CAN.SEG[0] + r(k, 2) * (CAN.SEG[1] - CAN.SEG[0]);
    if (k > 0) { const g = CAN.VIRA[0] + r(k, 4) * (CAN.VIRA[1] - CAN.VIRA[0]); ang += lado * g * Math.PI / 180; if (r(k, 3) < 0.7) lado = -lado; ang = Math.max(-1.2, Math.min(1.2, ang)); }
    const [x, z] = nos[nos.length - 1];
    nos.push([x + Math.sin(ang) * comp, z - Math.cos(ang) * comp]);
    meias.push(CAN.MEIA[0] + r(k, 6) * (CAN.MEIA[1] - CAN.MEIA[0]));
  }
  const P = [], segIni = [];
  for (let k = 0; k < nos.length - 1; k++) {
    const A = nos[k], B = nos[k + 1], len = Math.hypot(B[0] - A[0], B[1] - A[1]), d = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
    const C2 = nos[k + 2], R = C2 ? Math.min(26, len * 0.35) : 0, R0 = k > 0 ? Math.min(26, len * 0.35) : 0;
    segIni.push(P.length);
    for (let u = R0; u < len - R; u += 2) P.push([A[0] + d[0] * u, A[1] + d[1] * u, k]);
    if (C2) {
      const len2 = Math.hypot(C2[0] - B[0], C2[1] - B[1]), d2 = [(C2[0] - B[0]) / len2, (C2[1] - B[1]) / len2], R2 = Math.min(R, len2 * 0.35);
      const p0 = [B[0] - d[0] * R, B[1] - d[1] * R], p2 = [B[0] + d2[0] * R2, B[1] + d2[1] * R2];
      for (let q = 0; q < 14; q++) { const t = q / 14, m = 1 - t; P.push([m * m * p0[0] + 2 * m * t * B[0] + t * t * p2[0], m * m * p0[1] + 2 * m * t * B[1] + t * t * p2[1], k + t]); }
    }
  }
  const L = [0];
  for (let k = 1; k < P.length; k++) L.push(L[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
  const n = Math.floor(L[L.length - 1]), X = new Float32Array(n), Z = new Float32Array(n), TX = new Float32Array(n), TZ = new Float32Array(n), HW = new Float32Array(n);
  let q = 0;
  for (let s = 0; s < n; s++) {
    while (q < L.length - 2 && L[q + 1] < s) q++;
    const k = (s - L[q]) / Math.max(1e-6, L[q + 1] - L[q]);
    X[s] = P[q][0] + (P[q + 1][0] - P[q][0]) * k; Z[s] = P[q][1] + (P[q + 1][1] - P[q][1]) * k;
    const sg = P[q][2], a = Math.floor(sg), f = sg - a; HW[s] = meias[a] + ((meias[a + 1] || meias[a]) - meias[a]) * f;
  }
  for (let s = 0; s < n; s++) { const a = Math.max(0, s - 2), b = Math.min(n - 1, s + 2), dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz) || 1; TX[s] = dx / l; TZ[s] = dz / l; }
  const segS = segIni.map(i => L[i] || 0), obst = [];
  // arcos de pedra = obstáculos: 'alto' (passa por BAIXO dele) ou 'baixo' (ponte rente à água: passa por CIMA)
  for (let k = 2; k < nos.length - 2; k++) {
    if (k % 5 !== 2) continue;   // um a cada ~5 trechos (uns 4-5 s)
    const len = Math.hypot(nos[k + 1][0] - nos[k][0], nos[k + 1][1] - nos[k][1]); if (len < 70) continue;
    const R0 = Math.min(26, len * 0.35);
    obst.push({ k, u: len * 0.5, s: segS[k] + len * 0.5 - R0, tipo: r(k, 31) < 0.5 ? 'alto' : 'baixo' });
  }
  return { nos, meias, X, Z, TX, TZ, HW, n, segS, obst, S0: 150 };
}

export function criar(T, cena, sem, G, minha) {
  const TR = gerarTrajeto(sem);
  // luz de fim de tarde: sol baixo e quente, sombras arroxeadas
  cena.add(new T.HemisphereLight(0xffe2bc, 0x5a3048, 1.5));
  const sol = new T.DirectionalLight(0xffc489, 3.2); sol.position.set(-90, 70, 30); cena.add(sol); cena.add(sol.target);
  cena.background = new T.Color(0xf4d4a4);
  const matRocha = minha(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: 2 }));
  const matLiso = minha(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: 2 }));
  const rio = minha(texRio(T)), brilho = minha(texBrilho(T)); brilho.repeat.set(1, 1.7);
  const matRio = minha(new T.MeshLambertMaterial({ map: rio, emissive: 0xfff0c8, emissiveMap: brilho, emissiveIntensity: 0.7 }));
  const chao = new T.Mesh(minha(new T.PlaneGeometry(20000, 20000)), minha(new T.MeshLambertMaterial({ color: 0xc89a66 })));
  chao.rotation.x = -Math.PI / 2; chao.position.set(0, G - 0.05, 0); cena.add(chao);
  const ceu = new T.Mesh(minha(new T.CylinderGeometry(900, 900, 700, 48, 1, true)), minha(new T.MeshBasicMaterial({ map: minha(texCeu(T, sem % 777)), side: 1, depthWrite: false, toneMapped: false })));
  ceu.material.map.repeat.set(2, 1); ceu.renderOrder = -10; ceu.position.y = G + 300; cena.add(ceu);

  function folga(x, z, sA, sB) {
    let m = 1e9;
    for (let s = Math.max(0, Math.floor(sA)); s < Math.min(TR.n, sB); s += 3) { const d = Math.hypot(x - TR.X[s], z - TR.Z[s]) - TR.HW[s]; if (d < m) m = d; }
    return m;
  }
  // bloco de rocha facetado: caixa com os cantos tortos e as camadas coloridas pela altura
  const corAlt = (y, sR) => { const b = Math.floor((y - G) / 4.5 + hh(Math.floor(y), sR, 3) * 0.6); return CAMADAS[((b % CAMADAS.length) + CAMADAS.length) % CAMADAS.length]; };
  function rocha(M, x0, x1, y0, y1, z0, z1, jit, sR, cor = null) {
    const j = (a, b, c) => (hh(a * 7 + sR, b * 13, c) - 0.5) * 2 * jit;
    const P = [];
    for (let i = 0; i < 8; i++) { const xi = i & 1 ? x1 : x0, yi = i & 2 ? y1 : y0, zi = i & 4 ? z1 : z0; P.push([xi + j(i, 1, 1), yi + (yi === y0 ? 0 : j(i, 2, 2) * 0.6), zi + j(i, 3, 3)]); }
    const F = [[0, 1, 3, 2], [5, 4, 6, 7], [1, 5, 7, 3], [4, 0, 2, 6], [2, 3, 7, 6], [4, 5, 1, 0]];
    for (const f of F) M.quad(f.map(i => P[i]), f.map(i => cor || corAlt(P[i][1], sR)));
  }
  function mato(M, x, y, z, sR) {
    const c = MATO[Math.floor(hh(sR, 5, 1) * MATO.length)];
    for (let i = 0; i < 3; i++) { const a = i * 1.05 + hh(sR, i, 2), r = 0.9; M.quad([[x - Math.cos(a) * r, y, z - Math.sin(a) * r], [x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(a) * r * 0.3, y + 1.6, z + Math.sin(a) * r * 0.3], [x - Math.cos(a) * r * 0.3, y + 1.6, z - Math.sin(a) * r * 0.3]], [c, c, c, c]); }
  }
  // bloco de parede fatiado nas camadas da rocha: cada fatia tem a cor da sua camada, um leve recuo/avanço
  // e uma linha mais escura entre elas (é isso que faz aparecer as listras horizontais da referência)
  const ESTR = 5.5;
  function estratos(Mr, u0, u1, y0, y1, z0, z1, sR, lado) {
    let y = y0, n = 0;
    while (y < y1 - 0.3 && n < 12) {
      const b = Math.floor((y - G) / ESTR + 1e-6), yt = Math.min(y1, G + (b + 1) * ESTR), cor = CAMADAS[((b % CAMADAS.length) + CAMADAS.length) % CAMADAS.length];
      const fino = yt - y < 1.2, desl = (hh(b, sR, 21) - 0.5) * 0.7;   // cada camada avança/recua um pouco
      const za = lado > 0 ? z0 + desl : z0, zb = lado > 0 ? z1 : z1 - desl;
      rocha(Mr, u0, u1, y, yt, za, zb, fino ? 0.3 : 0.7, sR * 3 + b, cor);
      // risco escuro na junta (a "linha" entre as camadas)
      const zf = lado > 0 ? za - 0.08 : zb + 0.08, esc = [cor[0] * 0.72, cor[1] * 0.66, cor[2] * 0.66];
      Mr.quad([[u0, yt - 0.12, zf], [u1, yt - 0.12, zf], [u1, yt + 0.08, zf], [u0, yt + 0.08, zf]], [esc, esc, esc, esc]);
      y = yt; n++;
    }
  }
  // uma "coluna" de parede: blocos empilhados que vão recuando (prateleiras) e às vezes avançam (saliência)
  function coluna(M, u0, u1, s, zIni, prof, alturaTot, sR, folgaOk) {
    let y = G, ins = 0, i = 0;
    while (y < G + alturaTot && i < 6) {
      const h = 10 + hh(sR, i, 11) * 14, z0 = s > 0 ? zIni + ins : -(zIni + ins) - prof, z1 = z0 + prof;
      if (!folgaOk(u0, s * (zIni + ins), u1)) break;
      estratos(M.r, u0, u1, y, y + h, z0, z1, sR * 7 + i, s);
      // prateleira: areia em cima do degrau e um arbusto às vezes
      const prox = ins + (hh(sR, i, 12) < 0.18 ? -1.2 : 1 + hh(sR, i, 13) * 3.5);
      if (prox > ins + 0.8) {
        const zs0 = s > 0 ? zIni + ins : -(zIni + prox), zs1 = s > 0 ? zIni + prox : -(zIni + ins);
        M.l.quad([[u0, y + h + 0.05, zs1], [u1, y + h + 0.05, zs1], [u1, y + h + 0.05, zs0], [u0, y + h + 0.05, zs0]], [AREIA, AREIA, AREIA2, AREIA2]);
        if (hh(sR, i, 14) < 0.45) mato(M.l, (u0 + u1) / 2 + (hh(sR, i, 15) - 0.5) * 3, y + h, s * (zIni + (ins + prox) / 2), sR + i);
      }
      y += h; ins = prox; i++;
    }
    // topo: areia + arbustos
    const zt0 = s > 0 ? zIni + ins : -(zIni + ins) - prof, zt1 = zt0 + prof;
    M.l.quad([[u0, y + 0.05, zt1], [u1, y + 0.05, zt1], [u1, y + 0.05, zt0], [u0, y + 0.05, zt0]], [AREIA, AREIA2, AREIA, AREIA2]);
    if (hh(sR, 3, 16) < 0.6) mato(M.l, (u0 + u1) / 2, y, s * (zIni + ins + 3), sR + 9);
    // torre de pedra lá atrás, de vez em quando
    if (hh(sR, 4, 17) < 0.12) { const zz = s * (zIni + ins + prof * 0.6); rocha(M.r, u0 + 1, u0 + 5, y, y + 16 + hh(sR, 5, 18) * 22, zz - 2.5, zz + 2.5, 1, sR + 77); }
    return y;
  }
  const pedacos = new Map();
  function montarTrecho(k) {
    const M = { r: Montador(), l: Montador(), a: Montador() };
    const A = TR.nos[k], B = TR.nos[k + 1], len = Math.hypot(B[0] - A[0], B[1] - A[1]), d = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
    const meia = TR.meias[k], sA = TR.segS[k] - 170, sB = (TR.segS[k + 1] || TR.n) + 170;
    for (const m of Object.values(M)) m.ref(A[0], A[1], d[0], d[1]);
    const W = (x, z) => [A[0] + d[0] * x - d[1] * z, A[1] + d[1] * x + d[0] * z];
    const fl = (x, z) => { const [wx, wz] = W(x, z); return folga(wx, wz, sA, sB); };
    // paredes dos dois lados
    for (const s of [-1, 1]) {
      let u = 0;
      while (u < len) {
        const sR = k * 131 + Math.floor(u * 3) + (s > 0 ? 7 : 0) + sem % 997;
        const w = Math.min(len - u + 4, 6 + hh(sR, 1, 1) * 8), margem = 1 + hh(sR, 2, 1) * 4;
        const okF = (a, z, b) => Math.min(fl(a, z), fl(b, z), fl((a + b) / 2, z)) > -0.5 && Math.min(fl(a, z + s * 14), fl(b, z + s * 14)) > 1;
        coluna(M, u - 0.6, u + w + 0.6, s, meia + margem, 16 + hh(sR, 3, 1) * 8, 42 + hh(sR, 4, 1) * 50, sR, okF);
        u += w;
      }
    }
    // pedras no rio e na margem
    for (let i = 0; i < 6; i++) {
      const sR = k * 17 + i + sem % 89, u = hh(sR, 1, 2) * len, s = hh(sR, 2, 2) < 0.5 ? -1 : 1, z = s * (meia * (0.45 + hh(sR, 3, 2) * 0.6)), r = 1.2 + hh(sR, 4, 2) * 3.5;
      if (fl(u, z) > -meia * 0.7) rocha(M.r, u - r, u + r, G - 0.5, G + r * (0.6 + hh(sR, 5, 2) * 0.8), z - r * 0.8, z + r * 0.8, r * 0.35, sR, PEDRA[Math.floor(hh(sR, 6, 2) * 3)]);
    }
    // margens de areia (faixas entre o rio e a parede)
    for (const s of [-1, 1]) { const z0 = s * meia * 0.76, z1 = s * (meia + 3); M.l.quad([[0, G + 0.08, Math.max(z0, z1)], [len, G + 0.08, Math.max(z0, z1)], [len, G + 0.08, Math.min(z0, z1)], [0, G + 0.08, Math.min(z0, z1)]], [AREIA, AREIA2, AREIA, AREIA2]); }
    // arco de pedra que é obstáculo (alto: passa por baixo; baixo: ponte rente à água, passa por cima)
    for (const o of TR.obst) {
      if (o.k !== k) continue;
      const u = o.u, zm = meia + 10, alto = o.tipo === 'alto';
      for (let i = 0; i < 13; i++) {
        const z0 = -zm + i * (2 * zm / 13), z1 = z0 + 2 * zm / 13 + 0.8, zc = (z0 + z1) / 2, borda = Math.max(0, (Math.abs(zc) - meia) / 10);
        // alto: barriga reta em cima do corredor e descendo nas paredes; baixo: tabuleiro com pilares nas pontas
        const yb = alto ? G + ARCO.BAIXO_ALTO - borda * 10 : G + 2.5 - borda * 3, yt = alto ? G + ARCO.BAIXO_ALTO + 7 + (1 - borda) * 2 + hh(k, i, 3) * 2 : G + ARCO.TOPO_BAIXO + hh(k, i, 4) * 0.8;
        estratos(M.r, u - 4.5, u + 4.5, Math.max(G, yb), yt, z0, z1, k * 7 + i, 1);
        M.l.quad([[u - 4.5, yt + 0.05, z1], [u + 4.5, yt + 0.05, z1], [u + 4.5, yt + 0.05, z0], [u - 4.5, yt + 0.05, z0]], [AREIA, AREIA, AREIA2, AREIA2]);
        if (hh(k, i, 5) < 0.3) mato(M.l, u + (hh(k, i, 6) - 0.5) * 6, yt, zc, k * 31 + i);
      }
    }
    // rio: faixa contínua seguindo o trajeto (pega a curva também)
    const s0 = TR.segS[k], s1 = Math.min(TR.n - 2, (TR.segS[k + 1] || TR.n) + 2);
    for (let s = s0; s < s1; s += 3) {
      const a = Math.floor(s), b = Math.min(TR.n - 1, a + 3), wa = TR.HW[a] * 0.8, wb = TR.HW[b] * 0.8;
      const pa = [TR.X[a], TR.Z[a]], pb = [TR.X[b], TR.Z[b]], na = [-TR.TZ[a], TR.TX[a]], nb = [-TR.TZ[b], TR.TX[b]];
      M.a.quadMundo([[pa[0] - na[0] * wa, G + 0.15, pa[1] - na[1] * wa], [pa[0] + na[0] * wa, G + 0.15, pa[1] + na[1] * wa], [pb[0] + nb[0] * wb, G + 0.15, pb[1] + nb[1] * wb], [pb[0] - nb[0] * wb, G + 0.15, pb[1] - nb[1] * wb]], [[0, a / 46], [1, a / 46], [1, b / 46], [0, b / 46]]);
    }
    const g = new T.Group();
    const por = (m, mat) => { if (!m.vazio()) g.add(new T.Mesh(minha(m.geo(T)), mat)); };
    por(M.r, matRocha); por(M.l, matLiso); por(M.a, matRio);
    cena.add(g); pedacos.set(k, g);
  }
  const segDe = s => { let k = 0; while (k < TR.segS.length - 1 && TR.segS[k + 1] <= s) k++; return k; };
  function atualizar(s, tempo) {
    const k0 = segDe(Math.max(0, s - CAN.ATRAS)), k1 = segDe(s + CAN.FRENTE);
    let montou = 0;
    for (let k = k0; k <= k1; k++) if (!pedacos.has(k) && montou < 1) { montarTrecho(k); montou++; }
    for (const [k, g] of pedacos) if (k < k0 - 1) { cena.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); pedacos.delete(k); }
    if (tempo != null) { rio.offset.y = -tempo * 0.55; brilho.offset.y = -tempo * 0.95; brilho.offset.x = Math.sin(tempo * 0.7) * 0.03; }   // a água corre (os brilhos em outro ritmo, cintilando)
  }
  const fr = s => { const i = Math.max(0, Math.min(TR.n - 2, Math.floor(s))), k = Math.max(0, Math.min(1, s - i)); return [TR.X[i] + (TR.X[i + 1] - TR.X[i]) * k, TR.Z[i] + (TR.Z[i + 1] - TR.Z[i]) * k, TR.TX[i], TR.TZ[i]]; };
  for (let k = 0; k <= segDe(TR.S0 + CAN.FRENTE); k++) montarTrecho(k);
  const meia = s => TR.HW[Math.max(0, Math.min(TR.n - 1, Math.floor(s)))];
  return {
    tipo: 'canion', S0: TR.S0, obst: TR.obst,
    // teto da câmera perto de um arco alto (ela mergulha junto pra passar por baixo)
    tetoCam(s) { let t = 1e9; for (const o of TR.obst) { if (o.tipo !== 'alto') continue; const d = Math.abs(s - o.s); if (d < 22) t = Math.min(t, G + ARCO.BAIXO_ALTO - 3.2 + Math.max(0, d - 8) * 2.6); } return t; }, ceu, atualizar, fr, meia,
    parede: s => meia(s) + 2,
    ponto(s, x, d) { const [px, pz, tx, tz] = fr(s + d); return [px - tz * x, pz + tx * x, Math.atan2(-tx, -tz)]; },
    curvatura(s) { const [, , a, b] = fr(s - 6), [, , c, d] = fr(s + 6); return Math.atan2(a * d - b * c, a * c + b * d) / 12; },
    cam: { VEL: 115, CAM_ANG: 19, CAM_ALT: 17, CAM_DIST: 32, DIST_CHEFE: 82, CAM_FOV: 66 },
    luzChefe: 260,
  };
}
