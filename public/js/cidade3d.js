// Cidade à noite do estágio de perseguição: ruas em grade, curvas de 90° e cruzamentos o tempo todo.
// O trajeto segue o meio das ruas; as esquinas tampam a visão (sem névoa, sem desenhar longe).
// O jogo continua pensando num "corredor reto" (x pro lado, y altura, d pra frente); aqui a gente
// converte esse corredor pro mundo da cidade: ponto(s) do trajeto + lado * x.
// Escala: o avião tem ~7 unidades de asa; uma janela tem ~1 unidade; um andar 2,4; a rua 26 de largura.

const hh = (a, b, c = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export const CID = {
  B: 84,          // distância entre o meio de duas ruas (um quarteirão + rua)
  RUA: 26,        // largura da rua (de meio-fio a meio-fio)
  CALC: 5,        // calçada
  CW: 2.6, CH: 3.2,  // célula de janela: largura e altura de um andar
  RAIO: 17,       // raio das curvas de 90° do trajeto
  BLOCOS: 220,    // quarteirões de trajeto gerados (sobra pra luta longa)
  CHUNK: 3,       // segmentos por pedaço de cidade montado
  FRENTE: 4,      // pedaços montados à frente
  VIRA: 0.62,     // chance de virar em cada cruzamento (fora a reta inicial)
};

// ---------- texturas ----------
function texJanelas(T, sem) {
  const N = 512, C = 32;
  const alb = document.createElement('canvas'), emi = document.createElement('canvas');
  alb.width = alb.height = emi.width = emi.height = N;
  const a = alb.getContext('2d'), e = emi.getContext('2d');
  a.fillStyle = '#9c9a98'; a.fillRect(0, 0, N, N);
  e.fillStyle = '#000'; e.fillRect(0, 0, N, N);
  for (let j = 0; j < N / C; j++) for (let i = 0; i < N / C; i++) {
    const x = i * C, y = j * C, r = k => hh(i * 31 + sem, j * 17, k);
    // parede: leve variação e linha do andar
    a.fillStyle = `rgba(0,0,0,${0.03 + r(1) * 0.07})`; a.fillRect(x, y, C, C);
    a.fillStyle = 'rgba(0,0,0,.28)'; a.fillRect(x, y + C - 3, C, 3);
    a.fillStyle = 'rgba(255,255,255,.08)'; a.fillRect(x, y + C - 4, C, 1);
    // janela: moldura, vidro escuro
    const wx = x + 7, wy = y + 6, ww = 18, wh = 19;
    a.fillStyle = '#5c5a58'; a.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
    a.fillStyle = '#16171c'; a.fillRect(wx, wy, ww, wh);
    a.fillStyle = '#3a3a40'; a.fillRect(wx + ww / 2 - 1, wy, 2, wh);   // divisória
    a.fillStyle = '#6e6c6a'; a.fillRect(wx - 3, wy + wh + 1, ww + 6, 2); // peitoril
    // luz
    const p = r(2);
    if (p < 0.4) {
      const quente = r(3) < 0.86, g = e.createLinearGradient(0, wy, 0, wy + wh);
      if (quente) { g.addColorStop(0, '#ffcf7a'); g.addColorStop(1, '#e8902e'); } else { g.addColorStop(0, '#bfe6ff'); g.addColorStop(1, '#6aa8d8'); }
      e.fillStyle = g; e.fillRect(wx, wy, ww, wh);
      e.globalAlpha = 0.55 + r(4) * 0.45; e.fillStyle = '#000'; e.fillRect(wx, wy, ww, wh); e.globalAlpha = 1;
      e.fillStyle = 'rgba(0,0,0,.6)'; e.fillRect(wx + ww / 2 - 1, wy, 2, wh);
      if (r(5) < 0.45) { e.fillStyle = 'rgba(40,20,10,.75)'; e.fillRect(wx, wy, ww, 4 + r(6) * 8); }   // cortina
      a.fillStyle = '#2a2622'; a.fillRect(wx, wy, ww, wh);
    } else if (p < 0.47) { e.fillStyle = '#3a2814'; e.fillRect(wx, wy, ww, wh); }   // luz fraca, lá no fundo
  }
  const mk = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = 1000; t.anisotropy = 4; return t; };
  return [mk(alb), mk(emi)];
}
function texAsfalto(T) {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
  x.fillStyle = '#23252c'; x.fillRect(0, 0, N, N);
  for (let i = 0; i < 2600; i++) { const v = 26 + Math.floor(hh(i, 1, 3) * 22); x.fillStyle = `rgb(${v},${v + 1},${v + 6})`; x.fillRect(hh(i, 2, 3) * N, hh(i, 3, 3) * N, 1 + hh(i, 4, 3) * 2, 1); }
  for (let i = 0; i < 18; i++) {   // remendos e poças
    x.fillStyle = hh(i, 5, 3) < 0.5 ? 'rgba(10,12,18,.45)' : 'rgba(60,70,95,.22)';
    x.beginPath(); x.ellipse(hh(i, 6, 3) * N, hh(i, 7, 3) * N, 6 + hh(i, 8, 3) * 18, 3 + hh(i, 9, 3) * 8, hh(i, 10, 3) * 3, 0, 7); x.fill();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = 1000; t.anisotropy = 4; return t;
}
function texPoca(T) {
  const N = 64, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
  const g = x.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  g.addColorStop(0, 'rgba(255,214,140,1)'); g.addColorStop(0.3, 'rgba(255,190,100,.5)'); g.addColorStop(1, 'rgba(255,160,70,0)');
  x.fillStyle = g; x.fillRect(0, 0, N, N);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
function texHorizonte(T, sem) {
  const Wd = 2048, Hd = 256, c = document.createElement('canvas'); c.width = Wd; c.height = Hd; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, Hd); g.addColorStop(0, '#060a18'); g.addColorStop(0.55, '#0d1a34'); g.addColorStop(0.8, '#173250'); g.addColorStop(1, '#1d3a58');
  x.fillStyle = g; x.fillRect(0, 0, Wd, Hd);
  for (let camada = 0; camada < 2; camada++) {
    let px = 0;
    while (px < Wd) {
      const w = 14 + hh(px, camada, sem) * 40, h = (camada ? 60 : 100) + hh(px, camada + 5, sem) * (camada ? 80 : 120);
      x.fillStyle = camada ? '#0b1426' : '#101d36'; x.fillRect(px, Hd - h, w, h);
      if (hh(px, 9, sem) < 0.25) x.fillRect(px + w / 2 - 1, Hd - h - 14, 2, 14);
      for (let yy = Hd - h + 5; yy < Hd - 3; yy += 6) for (let xx = px + 3; xx < px + w - 3; xx += 5) if (hh(xx, yy, sem + camada) < 0.18) { x.fillStyle = hh(xx, yy, 3) < 0.8 ? 'rgba(255,200,120,.75)' : 'rgba(140,220,255,.7)'; x.fillRect(xx, yy, 2, 2); }
      px += w + 2;
    }
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = 1000; return t;
}

// ---------- trajeto ----------
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // norte, leste, sul, oeste (norte = -z)
function gerarTrajeto(sem) {
  const B = CID.B, nos = [];
  let i = 0, j = 3, d = 0;
  for (let k = 0; k <= 3; k++) nos.push([0, 3 - k]);   // reta de entrada (a câmera desce aqui)
  j = 0;
  let lado = hh(sem, 1) < 0.5 ? 1 : -1, desde = 1;
  for (let k = 0; k < CID.BLOCOS; k++) {
    if (desde >= 1 && hh(sem, k, 7) < CID.VIRA) { d = (d + (lado > 0 ? 1 : 3)) % 4; lado = -lado; desde = 0; }   // vira, alternando o lado (nunca volta sobre si)
    else desde++;
    i += DIRS[d][0]; j += DIRS[d][1]; nos.push([i, j]);
  }
  // pontos densos (curvas arredondadas) e comprimento acumulado
  const P = [], R = CID.RAIO;
  const add = (x, z) => P.push([x, z]);
  for (let k = 0; k < nos.length - 1; k++) {
    const a = nos[k], b = nos[k + 1], A = [a[0] * B, a[1] * B], Bp = [b[0] * B, b[1] * B];
    const dIn = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])];
    const prev = k > 0 ? nos[k - 1] : null, nxt = nos[k + 2];
    const curvaIni = prev && (Math.sign(a[0] - prev[0]) !== dIn[0] || Math.sign(a[1] - prev[1]) !== dIn[1]);
    const dOut = nxt ? [Math.sign(nxt[0] - b[0]), Math.sign(nxt[1] - b[1])] : dIn;
    const curvaFim = dOut[0] !== dIn[0] || dOut[1] !== dIn[1];
    const ini = curvaIni ? R : 0, fim = curvaFim ? B - R : B;
    for (let u = ini; u < fim; u += 2) add(A[0] + dIn[0] * u, A[1] + dIn[1] * u);
    if (curvaFim) {   // curva: bezier quadrática com o cruzamento de controle
      const p0 = [Bp[0] - dIn[0] * R, Bp[1] - dIn[1] * R], p2 = [Bp[0] + dOut[0] * R, Bp[1] + dOut[1] * R];
      for (let q = 0; q < 14; q++) { const t = q / 14, m = 1 - t; add(m * m * p0[0] + 2 * m * t * Bp[0] + t * t * p2[0], m * m * p0[1] + 2 * m * t * Bp[1] + t * t * p2[1]); }
    }
  }
  // reamostra de 1 em 1 unidade
  const L = [0];
  for (let k = 1; k < P.length; k++) L.push(L[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
  const tot = L[L.length - 1], n = Math.floor(tot), X = new Float32Array(n), Z = new Float32Array(n), TX = new Float32Array(n), TZ = new Float32Array(n);
  let q = 0;
  for (let s = 0; s < n; s++) {
    while (q < L.length - 2 && L[q + 1] < s) q++;
    const k = (s - L[q]) / Math.max(1e-6, L[q + 1] - L[q]);
    X[s] = P[q][0] + (P[q + 1][0] - P[q][0]) * k; Z[s] = P[q][1] + (P[q + 1][1] - P[q][1]) * k;
  }
  for (let s = 0; s < n; s++) { const a = Math.max(0, s - 2), b = Math.min(n - 1, s + 2), dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz) || 1; TX[s] = dx / l; TZ[s] = dz / l; }
  return { nos, X, Z, TX, TZ, n, S0: 1.1 * B };
}

// ---------- montagem de geometria (caixas mescladas) ----------
function Montador() {
  const pos = [], nor = [], uv = [], cor = [], idx = [];
  const face = (p, n, c, uvs) => {
    const b = pos.length / 3;
    for (let i = 0; i < 4; i++) { pos.push(...p[i]); nor.push(...n); cor.push(...c); uv.push(...(uvs ? uvs[i] : [0.001, 0.001])); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  return {
    // caixa alinhada; janelas = { su, sv, ou, ov } escala/deslocamento das coordenadas de textura (em unidades do mundo)
    caixa(x0, x1, y0, y1, z0, z1, c, jan, semTopo = false) {
      const U = (a, b) => jan ? [a * jan.su + jan.ou, b * jan.sv + jan.ov] : [0.001, 0.001];
      face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], c, jan && [U(x0, y0), U(x1, y0), U(x1, y1), U(x0, y1)]);
      face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], c, jan && [U(-x1, y0), U(-x0, y0), U(-x0, y1), U(-x1, y1)]);
      face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], c, jan && [U(-z1, y0), U(-z0, y0), U(-z0, y1), U(-z1, y1)]);
      face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], c, jan && [U(z0, y0), U(z1, y0), U(z1, y1), U(z0, y1)]);
      if (!semTopo) face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], c, null);
    },
    prisma(cx, cz, r, y0, y1, c, n = 8) {
      for (let i = 0; i < n; i++) {
        const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2, am = (a0 + a1) / 2;
        const p = a => [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
        const [ax, az] = p(a0), [bx, bz] = p(a1);
        face([[bx, y0, bz], [ax, y0, az], [ax, y1, az], [bx, y1, bz]], [Math.cos(am), 0, Math.sin(am)], c, null);
      }
      // tampa (leque de triângulos vira quadriláteros degenerados)
      for (let i = 0; i < n; i += 2) { const q = k => [cx + Math.cos(k / n * Math.PI * 2) * r, y1, cz + Math.sin(k / n * Math.PI * 2) * r]; face([[cx, y1, cz], q(i + 2), q(i + 1), q(i)], [0, 1, 0], c, null); }
    },
    plano(pts, c, n = [0, 1, 0], uvs = null) { face(pts, n, c, uvs); },
    vazio: () => idx.length === 0,
    geo(T) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(cor, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeBoundingSphere();
      return g;
    },
  };
}
const hex = h => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map(v => Math.pow(v, 2.2)); };
const PAREDES = ['#8a6a5c', '#6e7484', '#8c8278', '#5e6678', '#9a7a66', '#74685e', '#7c8494'].map(hex);   // tijolo, concreto, pedra
const CORNIJA = ['#77706a', '#6a7080', '#857a70'].map(hex);
const TOLDOS = ['#7a2a2a', '#2a5a4a', '#2a4a6a', '#7a5a2a', '#5a2a5a'].map(hex);
const NEON = ['#29e3ff', '#ff3dbd', '#ffd23a', '#7dff8a', '#ff6a3a'].map(hex);
const LOJA = ['#ffb86a', '#ffd89a', '#7fe8d8', '#ff9ac8', '#ffe2b0'].map(hex);

// ---------- a cidade ----------
export function criar(T, cena, sem, G, minha) {
  const TR = gerarTrajeto(sem), B = CID.B, RUA = CID.RUA, MEIA = RUA / 2;
  const [tAlb, tEmi] = texJanelas(T, sem % 1000); minha(tAlb); minha(tEmi);
  const asf = minha(texAsfalto(T)); asf.repeat.set(400, 400);
  const matPredio = minha(new T.MeshLambertMaterial({ map: tAlb, emissiveMap: tEmi, emissive: 0xffffff, emissiveIntensity: 1.15, vertexColors: true }));
  const matLiso = minha(new T.MeshLambertMaterial({ vertexColors: true }));
  const matLuz = minha(new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  const matBrilho = minha(new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.22, blending: T.AdditiveBlending, depthWrite: false }));
  const matPoca = minha(new T.MeshBasicMaterial({ map: minha(texPoca(T)), transparent: true, opacity: 0.4, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: 2, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  const matFaixa = minha(new T.MeshBasicMaterial({ vertexColors: true, side: 2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  // chão (asfalto sem fim)
  const chao = new T.Mesh(minha(new T.PlaneGeometry(B * 800, B * 800)), minha(new T.MeshLambertMaterial({ map: asf, color: 0xc0c6d8 })));
  chao.rotation.x = -Math.PI / 2; chao.position.set(0, G, 0); cena.add(chao);
  // horizonte de prédios bem longe (gira junto com a câmera, não tem névoa)
  const ceu = new T.Mesh(minha(new T.CylinderGeometry(900, 900, 700, 48, 1, true)), minha(new T.MeshBasicMaterial({ map: minha(texHorizonte(T, sem % 777)), side: 1 /* BackSide */, depthWrite: false, toneMapped: false })));
  ceu.material.map.repeat.set(3, 1); ceu.renderOrder = -10; ceu.position.y = G + 330; cena.add(ceu);
  cena.background = new T.Color(0x060a18);

  const usados = new Set(), pedacos = new Map();
  // quarteirões vizinhos de cada segmento do trajeto (2 de cada lado, pra ver pelas ruas que cruzam)
  function blocosDoSegmento(k) {
    const a = TR.nos[k], b = TR.nos[k + 1], L = [];
    if (a[0] === b[0]) { const jm = Math.min(a[1], b[1]); for (const di of [-2, -1, 0, 1]) L.push([a[0] + di, jm, Math.abs(di + 0.5) > 1]); }
    else { const im = Math.min(a[0], b[0]); for (const dj of [-2, -1, 0, 1]) L.push([im, a[1] + dj, Math.abs(dj + 0.5) > 1]); }
    return L;
  }
  function montarPedaco(c) {
    const M = { p: Montador(), l: Montador(), z: Montador(), b: Montador(), poca: Montador(), f: Montador() };
    const k0 = c * CID.CHUNK, k1 = Math.min(TR.nos.length - 1, k0 + CID.CHUNK);
    for (let k = k0; k < k1; k++) {
      for (const [bi, bj, longe] of blocosDoSegmento(k)) {
        const chave = bi + ',' + bj; if (usados.has(chave)) continue; usados.add(chave);
        quarteirao(M, bi, bj, longe);
      }
      rua(M, k);
    }
    const g = new T.Group();
    const por = (m, mat) => { if (!m.vazio()) { const me = new T.Mesh(minha(m.geo(T)), mat); g.add(me); } };
    por(M.p, matPredio); por(M.l, matLiso); por(M.z, matLuz); por(M.b, matBrilho); por(M.poca, matPoca); por(M.f, matFaixa);
    cena.add(g); pedacos.set(c, g);
  }
  function quarteirao(M, bi, bj, longe) {
    const r = n => hh(bi * 7 + 1000, bj * 13 + 1000, n + sem % 97);
    const x0 = bi * B + MEIA, x1 = (bi + 1) * B - MEIA, z0 = bj * B + MEIA, z1 = (bj + 1) * B - MEIA;
    // calçada (com meio-fio)
    M.l.caixa(x0, x1, G, G + 0.35, z0, z1, hex('#3c3e46'));
    const ix0 = x0 + CID.CALC, ix1 = x1 - CID.CALC, iz0 = z0 + CID.CALC, iz1 = z1 - CID.CALC;
    // lotes: 2 ou 3 colunas x 2 linhas
    const nx = longe ? 1 : (r(1) < 0.5 ? 2 : 3), nz = longe ? 1 : 2;
    const cortes = (a, b, n, s) => { const L = [a]; for (let i = 1; i < n; i++) L.push(a + (b - a) * (i / n + (r(s + i) - 0.5) * 0.18)); L.push(b); return L; };
    const XS = cortes(ix0, ix1, nx, 10), ZS = cortes(iz0, iz1, nz, 20);
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
      const rr = n => r(100 + a * 10 + b * 3 + n);
      const bx0 = XS[a] + (a ? 0.6 : 0), bx1 = XS[a + 1] - (a < nx - 1 ? 0.6 : 0), bz0 = ZS[b] + (b ? 0.6 : 0), bz1 = ZS[b + 1] - (b < nz - 1 ? 0.6 : 0);
      const andares = Math.floor(8 + rr(1) * rr(2) * 30 + (rr(3) < 0.08 ? 18 : 0)), alt = andares * CID.CH;
      const cor = PAREDES[Math.floor(rr(4) * PAREDES.length)];
      const ou = Math.floor(rr(5) * 16) / 16, ov = Math.floor(rr(6) * 16) / 16;
      const jan = { su: 1 / (CID.CW * 16), sv: 1 / (CID.CH * 16), ou, ov: ov - G / (CID.CH * 16) };
      const yb = G + 0.35, yt = yb + alt;
      M.p.caixa(bx0, bx1, yb + 3.8, yt, bz0, bz1, cor, jan, true);
      // térreo: lojas iluminadas e faixa escura do letreiro
      M.l.caixa(bx0 - 0.25, bx1 + 0.25, yb, yb + 3.8, bz0 - 0.25, bz1 + 0.25, hex('#1c1d22'));
      const lados = [[bz1, 'S'], [bz0, 'N']].filter(([z]) => z === iz1 || z === iz0).concat([[bx1, 'L'], [bx0, 'O']].filter(([x]) => x === ix1 || x === ix0));
      // cornija no topo e uma no meio
      M.l.caixa(bx0 - 0.5, bx1 + 0.5, yt, yt + 1.1, bz0 - 0.5, bz1 + 0.5, CORNIJA[Math.floor(rr(7) * 3)]);
      if (andares > 14 && rr(8) < 0.6) { const ym = yb + 3.8 + Math.floor(andares * (0.3 + rr(9) * 0.3)) * CID.CH; M.l.caixa(bx0 - 0.3, bx1 + 0.3, ym - 0.4, ym, bz0 - 0.3, bz1 + 0.3, CORNIJA[Math.floor(rr(10) * 3)]); }
      if (longe) continue;
      // telhado: caixa d'água, antena, ar-condicionado
      const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2;
      if (rr(11) < 0.45) { const tx = cx + (rr(12) - 0.5) * (bx1 - bx0) * 0.5, tz = cz + (rr(13) - 0.5) * (bz1 - bz0) * 0.5; M.l.caixa(tx - 1.6, tx + 1.6, yt + 1.1, yt + 3.6, tz - 1.6, tz + 1.6, hex('#2a2622')); M.l.prisma(tx, tz, 2.1, yt + 3.6, yt + 7.2, hex('#5a4434')); M.l.prisma(tx, tz, 0.4, yt + 7.2, yt + 8.4, hex('#3a2a20'), 6); }
      if (rr(14) < 0.35) { M.l.caixa(cx - 0.15, cx + 0.15, yt + 1.1, yt + 10 + rr(15) * 8, cz - 0.15, cz + 0.15, hex('#55585e')); M.z.caixa(cx - 0.3, cx + 0.3, yt + 10 + rr(15) * 8, yt + 10.6 + rr(15) * 8, cz - 0.3, cz + 0.3, hex('#ff2a2a')); }
      for (let q = 0; q < 2; q++) if (rr(16 + q) < 0.6) { const ax = bx0 + 2 + rr(18 + q) * (bx1 - bx0 - 4), az = bz0 + 2 + rr(20 + q) * (bz1 - bz0 - 4); M.l.caixa(ax - 1.2, ax + 1.2, yt + 1.1, yt + 2.6, az - 0.9, az + 0.9, hex('#6a6e76')); }
      // fachadas pra rua
      for (const [v, ld] of lados) {
        const horiz = ld === 'S' || ld === 'N', s = ld === 'S' || ld === 'L' ? 1 : -1;
        const a0 = horiz ? bx0 : bz0, a1 = horiz ? bx1 : bz1, comp = a1 - a0;
        const em = (p0, p1, y0, y1, d0, d1, c, mm = M.z) => horiz ? mm.caixa(p0, p1, y0, y1, Math.min(v + s * d0, v + s * d1), Math.max(v + s * d0, v + s * d1), c) : mm.caixa(Math.min(v + s * d0, v + s * d1), Math.max(v + s * d0, v + s * d1), y0, y1, p0, p1, c);
        // vitrines
        for (let q = a0 + 1.2; q < a1 - 3; q += 5.2) { const c = LOJA[Math.floor(hh(q * 10, v, 3) * LOJA.length)]; if (hh(q, v, 4) < 0.8) em(q, q + 4, yb + 0.3, yb + 2.9, 0.26, 0.3, c.map(x => x * (0.55 + hh(q, v, 5) * 0.4))); }
        // toldos
        if (rr(30 + (ld.charCodeAt(0) % 7)) < 0.55) { const t0 = a0 + 1 + rr(40) * comp * 0.3, t1 = Math.min(a1 - 1, t0 + 6 + rr(41) * 10); em(t0, t1, yb + 3.0, yb + 3.5, 0.3, 2.2, TOLDOS[Math.floor(rr(42) * TOLDOS.length)], M.l); }
        // escada de incêndio
        if (andares > 8 && rr(50 + (ld.charCodeAt(0) % 5)) < 0.35) {
          const e0 = a0 + 2 + rr(51) * Math.max(0, comp - 12), e1 = e0 + 7;
          for (let f = 2; f < Math.min(andares - 1, 22); f += 2) { const y = yb + 3.8 + f * CID.CH; em(e0, e1, y, y + 0.22, 0.3, 1.8, hex('#14151a'), M.l); em(e0, e1, y + 1.1, y + 1.2, 1.7, 1.8, hex('#14151a'), M.l); }
          em(e0, e0 + 0.15, yb + 3.8 + 2 * CID.CH, yb + 3.8 + Math.min(andares - 1, 22) * CID.CH, 1.6, 1.8, hex('#14151a'), M.l);
          em(e1 - 0.15, e1, yb + 3.8 + 2 * CID.CH, yb + 3.8 + Math.min(andares - 1, 22) * CID.CH, 1.6, 1.8, hex('#14151a'), M.l);
        }
        // placa de neon vertical (de lado pra rua, como na referência)
        if (rr(60 + (ld.charCodeAt(0) % 5)) < 0.42) {
          const q = a0 + 1.5 + rr(61) * (comp - 3), c = NEON[Math.floor(rr(62) * NEON.length)], y0 = yb + 5 + rr(63) * 6, y1 = y0 + 5 + rr(64) * 5;
          em(q - 0.25, q + 0.25, y0 - 0.3, y1 + 0.3, 0.3, 2.9, hex('#101014'), M.l);
          em(q - 0.32, q + 0.32, y0, y1, 0.6, 2.6, c);
          em(q - 1.4, q + 1.4, y0 - 1.2, y1 + 1.2, -0.2, 3.8, c, M.b);   // brilho
        }
      }
    }
  }
  // marcas da rua, postes e poças de luz ao longo de cada segmento do trajeto (e um pedaço das ruas que cruzam)
  function rua(M, k) {
    const a = TR.nos[k], b = TR.nos[k + 1], A = [a[0] * B, a[1] * B], d = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])], n = [-d[1], d[0]];
    const amarelo = hex('#e0b85a'), branco = hex('#b8c0cc'), y = G + 0.04;
    const tira = (u0, u1, off, w, c) => { const p = (u, o) => [A[0] + d[0] * u + n[0] * o, y, A[1] + d[1] * u + n[1] * o]; M.f.plano([p(u0, off - w), p(u1, off - w), p(u1, off + w), p(u0, off + w)], c); };
    const u0 = MEIA + 0.5, u1 = B - MEIA - 0.5;
    tira(u0, u1, -0.35, 0.14, amarelo); tira(u0, u1, 0.35, 0.14, amarelo);            // faixa dupla amarela
    for (let u = u0 + 1; u < u1 - 3; u += 7) { tira(u, u + 3.2, -6.5, 0.12, branco); tira(u, u + 3.2, 6.5, 0.12, branco); }   // faixas tracejadas
    for (let q = 0; q < 9; q++) { const o = -MEIA + 2 + q * 2.8; tira(u1 - 3.5, u1 - 0.5, o, 0.6, branco); }   // faixa de pedestres antes do cruzamento
    // postes dos dois lados
    for (let u = MEIA + 8; u < B - MEIA - 4; u += 22) for (const s of [-1, 1]) {
      const px = A[0] + d[0] * u + n[0] * s * (MEIA + 1.4), pz = A[1] + d[1] * u + n[1] * s * (MEIA + 1.4);
      M.l.caixa(px - 0.18, px + 0.18, G, G + 9, pz - 0.18, pz + 0.18, hex('#2c2f36'));
      const ax = px - n[0] * s * 2.6, az = pz - n[1] * s * 2.6;
      M.l.caixa(Math.min(px, ax) - 0.12, Math.max(px, ax) + 0.12, G + 8.8, G + 9.1, Math.min(pz, az) - 0.12, Math.max(pz, az) + 0.12, hex('#2c2f36'));
      M.z.caixa(ax - 0.45, ax + 0.45, G + 8.45, G + 8.8, az - 0.45, az + 0.45, hex('#ffe2a0'));
      const r2 = 6; M.poca.plano([[ax - r2, y + 0.02, az + r2], [ax + r2, y + 0.02, az + r2], [ax + r2, y + 0.02, az - r2], [ax - r2, y + 0.02, az - r2]], [1, 1, 1], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
  }
  // pedaços em volta do avião: monta os da frente e solta os que ficaram pra trás
  function atualizar(s) {
    const seg = Math.max(0, Math.floor((s - 0) / B)) ;
    const c0 = Math.max(0, Math.floor(segDe(s) / CID.CHUNK) - 1), c1 = c0 + CID.FRENTE + 1;
    let montou = 0;
    for (let c = c0; c <= c1; c++) if (!pedacos.has(c) && montou < 1) { montarPedaco(c); montou++; }
    for (const [c, g] of pedacos) if (c < c0 - 1) { cena.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); pedacos.delete(c); }
    return seg;
  }
  // em que segmento está o ponto s do trajeto (aproximado pelo comprimento de cada quarteirão)
  const segDe = s => Math.max(0, Math.floor(s / B));
  // ponto e direção do trajeto
  const fr = s => { const i = Math.max(0, Math.min(TR.n - 2, Math.floor(s))), k = Math.max(0, Math.min(1, s - i)); return [TR.X[i] + (TR.X[i + 1] - TR.X[i]) * k, TR.Z[i] + (TR.Z[i + 1] - TR.Z[i]) * k, TR.TX[i], TR.TZ[i]]; };
  for (let c = 0; c <= CID.FRENTE + 1; c++) montarPedaco(c);   // começo já pronto
  return {
    S0: TR.S0, ceu, atualizar, fr,
    // corredor (x pro lado, y, d à frente a partir de s) -> mundo
    ponto(s, x, d) { const [px, pz, tx, tz] = fr(s + d); return [px - tz * x, pz + tx * x, Math.atan2(-tx, -tz)]; },
    // quanto o trajeto está virando aqui (radianos por unidade), pra inclinar os aviões nas curvas
    curvatura(s) { const [, , a, b] = fr(s - 6), [, , c, d] = fr(s + 6); return Math.atan2(a * d - b * c, a * c + b * d) / 12; },
  };
}
