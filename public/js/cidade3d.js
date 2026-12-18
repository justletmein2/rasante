// Cidade à noite do estágio de perseguição: ruas tortas (ângulos e larguras variados), esquinas fechadas e
// ruas laterais. O trajeto segue o meio das ruas; as esquinas tampam a visão (sem névoa, sem desenhar longe).
// O jogo continua pensando num "corredor reto" (x pro lado, y altura, d pra frente); aqui a gente
// converte esse corredor pro mundo da cidade: ponto(s) do trajeto + lado * x.
// Escala: o avião tem ~7 unidades de asa; uma janela ~1,3; um andar 3,2; a rua entre 22 e 28 de largura.

const hh = (a, b, c = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export const CID = {
  SEG: [70, 125],     // comprimento de cada trecho de rua
  MEIA: [11, 14],     // meia largura da rua (algumas mais estreitas)
  ESTREITA: 0.3,      // chance de um trecho ser estreito
  VIRA: [52, 98],     // quanto vira em cada esquina (graus)
  CALC: 4,            // calçada
  CW: 2.6, CH: 3.2,   // célula de janela: largura e altura de um andar
  TRECHOS: 260,       // trechos gerados (sobra pra luta longa)
  FRENTE: 380,        // até onde monta a cidade à frente (unidades do trajeto)
  ATRAS: 140,         // e atrás (a câmera fica uns 35 atrás)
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
    a.fillStyle = `rgba(0,0,0,${0.03 + r(1) * 0.07})`; a.fillRect(x, y, C, C);
    a.fillStyle = 'rgba(0,0,0,.28)'; a.fillRect(x, y + C - 3, C, 3);
    a.fillStyle = 'rgba(255,255,255,.08)'; a.fillRect(x, y + C - 4, C, 1);
    const wx = x + 7, wy = y + 6, ww = 18, wh = 19;
    a.fillStyle = '#5c5a58'; a.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
    a.fillStyle = '#16171c'; a.fillRect(wx, wy, ww, wh);
    a.fillStyle = '#3a3a40'; a.fillRect(wx + ww / 2 - 1, wy, 2, wh);
    a.fillStyle = '#6e6c6a'; a.fillRect(wx - 3, wy + wh + 1, ww + 6, 2);
    const p = r(2);
    if (p < 0.4) {
      const quente = r(3) < 0.86, g = e.createLinearGradient(0, wy, 0, wy + wh);
      if (quente) { g.addColorStop(0, '#ffcf7a'); g.addColorStop(1, '#e8902e'); } else { g.addColorStop(0, '#bfe6ff'); g.addColorStop(1, '#6aa8d8'); }
      e.fillStyle = g; e.fillRect(wx, wy, ww, wh);
      e.globalAlpha = 0.55 + r(4) * 0.45; e.fillStyle = '#000'; e.fillRect(wx, wy, ww, wh); e.globalAlpha = 1;
      e.fillStyle = 'rgba(0,0,0,.6)'; e.fillRect(wx + ww / 2 - 1, wy, 2, wh);
      if (r(5) < 0.45) { e.fillStyle = 'rgba(40,20,10,.75)'; e.fillRect(wx, wy, ww, 4 + r(6) * 8); }
      a.fillStyle = '#2a2622'; a.fillRect(wx, wy, ww, wh);
    } else if (p < 0.47) { e.fillStyle = '#3a2814'; e.fillRect(wx, wy, ww, wh); }
  }
  const mk = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = 1000; t.anisotropy = 4; return t; };
  return [mk(alb), mk(emi)];
}
function texAsfalto(T) {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
  x.fillStyle = '#23252c'; x.fillRect(0, 0, N, N);
  for (let i = 0; i < 2600; i++) { const v = 26 + Math.floor(hh(i, 1, 3) * 22); x.fillStyle = `rgb(${v},${v + 1},${v + 6})`; x.fillRect(hh(i, 2, 3) * N, hh(i, 3, 3) * N, 1 + hh(i, 4, 3) * 2, 1); }
  for (let i = 0; i < 18; i++) {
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

// ---------- trajeto: trechos retos com esquinas de ângulos variados ----------
function gerarTrajeto(sem) {
  const r = (k, n) => hh(sem, k, n);
  const nos = [[0, 140]], meias = [];
  let ang = 0, lado = r(0, 1) < 0.5 ? 1 : -1;   // ang 0 = norte (-z)
  for (let k = 0; k < CID.TRECHOS; k++) {
    const comp = k === 0 ? 300 : CID.SEG[0] + r(k, 2) * (CID.SEG[1] - CID.SEG[0]);
    if (k > 0) {
      const leve = r(k, 3) < 0.22;   // às vezes só uma dobra leve
      const graus = leve ? 18 + r(k, 4) * 16 : CID.VIRA[0] + r(k, 4) * (CID.VIRA[1] - CID.VIRA[0]);
      ang += lado * graus * Math.PI / 180; lado = -lado;
      ang = Math.max(-1.3, Math.min(1.3, ang));   // nunca dá meia-volta (o trajeto sempre "sobe")
    }
    const [x, z] = nos[nos.length - 1];
    nos.push([x + Math.sin(ang) * comp, z - Math.cos(ang) * comp]);
    meias.push(k > 0 && r(k, 5) < CID.ESTREITA ? CID.MEIA[0] : CID.MEIA[0] + 1.5 + r(k, 6) * (CID.MEIA[1] - CID.MEIA[0] - 1.5));
  }
  // pontos densos (esquinas arredondadas)
  const P = [], segIni = [];
  for (let k = 0; k < nos.length - 1; k++) {
    const A = nos[k], B = nos[k + 1], len = Math.hypot(B[0] - A[0], B[1] - A[1]), d = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
    const C2 = nos[k + 2], R = C2 ? Math.min(18, len * 0.3) : 0, R0 = k > 0 ? Math.min(18, len * 0.3) : 0;
    segIni.push(P.length);
    for (let u = R0; u < len - R; u += 2) P.push([A[0] + d[0] * u, A[1] + d[1] * u, k, k]);
    if (C2) {
      const len2 = Math.hypot(C2[0] - B[0], C2[1] - B[1]), d2 = [(C2[0] - B[0]) / len2, (C2[1] - B[1]) / len2], R2 = Math.min(R, len2 * 0.3);
      const p0 = [B[0] - d[0] * R, B[1] - d[1] * R], p2 = [B[0] + d2[0] * R2, B[1] + d2[1] * R2];
      for (let q = 0; q < 12; q++) { const t = q / 12, m = 1 - t; P.push([m * m * p0[0] + 2 * m * t * B[0] + t * t * p2[0], m * m * p0[1] + 2 * m * t * B[1] + t * t * p2[1], k, k + t]); }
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
    const sg = P[q][3], a = Math.floor(sg), f = sg - a; HW[s] = meias[a] + ((meias[a + 1] || meias[a]) - meias[a]) * f;
  }
  for (let s = 0; s < n; s++) { const a = Math.max(0, s - 2), b = Math.min(n - 1, s + 2), dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz) || 1; TX[s] = dx / l; TZ[s] = dz / l; }
  const segS = segIni.map(i => L[i] || 0);
  return { nos, meias, X, Z, TX, TZ, HW, n, segS, S0: 150 };
}

// ---------- montagem de geometria (caixas mescladas, com giro) ----------
function texVidro(T) {
  const N = 256, C = 32, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, N, N); g.addColorStop(0, '#2a3a4c'); g.addColorStop(0.5, '#1a2432'); g.addColorStop(1, '#223040');
  x.fillStyle = g; x.fillRect(0, 0, N, N);
  for (let j = 0; j < N / C; j++) for (let i = 0; i < N / C; i++) { x.fillStyle = `rgba(0,0,0,${hh(i, j, 71) * 0.25})`; x.fillRect(i * C, j * C, C, C); }
  x.fillStyle = 'rgba(150,180,210,0.10)'; x.beginPath(); x.moveTo(0, N * 0.7); x.lineTo(N * 0.7, 0); x.lineTo(N, 0); x.lineTo(0, N); x.fill();   // reflexo do céu em diagonal
  x.fillStyle = '#0c1016'; for (let k = 0; k <= N; k += C) { x.fillRect(k - 1, 0, 2, N); x.fillRect(0, k - 2, N, 3); }   // caixilhos
  // escritórios com alguns andares/salas acesos (luz fria de escritório)
  const e = document.createElement('canvas'); e.width = e.height = N; const y = e.getContext('2d'); y.fillStyle = '#000'; y.fillRect(0, 0, N, N);
  for (let j = 0; j < N / C; j++) { const andar = hh(j, 5, 72) < 0.35; for (let i = 0; i < N / C; i++) if (andar ? hh(i, j, 73) < 0.85 : hh(i, j, 74) < 0.12) { y.fillStyle = hh(i, j, 75) < 0.7 ? 'rgba(200,230,255,.55)' : 'rgba(255,220,160,.5)'; y.fillRect(i * C + 2, j * C + 2, C - 4, C - 5); } }
  const mk = cv => { const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = 1000; t.anisotropy = 4; return t; };
  return [mk(c), mk(e)];
}
function Montador() {
  const pos = [], nor = [], uv = [], cor = [], idx = [];
  let O = [0, 0], ex = [1, 0], ez = [0, 1];
  const pilha = [];
  const W = (x, y, z) => [O[0] + ex[0] * x + ez[0] * z, y, O[1] + ex[1] * x + ez[1] * z];
  const N = (nx, ny, nz) => [ex[0] * nx + ez[0] * nz, ny, ex[1] * nx + ez[1] * nz];
  const face = (p, n, c, uvs) => {
    const b = pos.length / 3, nn = N(...n);
    for (let i = 0; i < 4; i++) { pos.push(...W(...p[i])); nor.push(...nn); cor.push(...c); uv.push(...(uvs ? uvs[i] : [0.001, 0.001])); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  return {
    // referência local: x ao longo da rua (dx, dz), z pro lado direito
    ref(ox, oz, dx, dz) { O = [ox, oz]; ex = [dx, dz]; ez = [-dz, dx]; },
    push(x, z, a = 0) {
      pilha.push([O, ex, ez]);
      const [wx, , wz] = W(x, 0, z), c = Math.cos(a), s = Math.sin(a);
      O = [wx, wz]; const e1 = [ex[0] * c + ez[0] * s, ex[1] * c + ez[1] * s], e2 = [-ex[0] * s + ez[0] * c, -ex[1] * s + ez[1] * c]; ex = e1; ez = e2;
    },
    pop() { [O, ex, ez] = pilha.pop(); },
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
      for (let i = 0; i < n; i += 2) { const q = k => [cx + Math.cos(k / n * Math.PI * 2) * r, y1, cz + Math.sin(k / n * Math.PI * 2) * r]; face([[cx, y1, cz], q(i + 2), q(i + 1), q(i)], [0, 1, 0], c, null); }
    },
    plano(pts, c, uvs = null) { face(pts, [0, 1, 0], c, uvs); },
    // quadrilátero em coordenadas locais com uma cor por canto (a normal sai dos próprios pontos)
    quad(p, cols) {
      const b = pos.length / 3, w = p.map(q => W(...q));
      const ax = w[2][0] - w[0][0], ay = w[2][1] - w[0][1], az = w[2][2] - w[0][2], bx = w[3][0] - w[1][0], by = w[3][1] - w[1][1], bz = w[3][2] - w[1][2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      for (let i = 0; i < 4; i++) { pos.push(...w[i]); nor.push(nx, ny, nz); cor.push(...cols[i]); uv.push(0.001, 0.001); }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    },
    // quadrilátero já em coordenadas do mundo (o rio que segue a curva), com textura
    quadMundo(p, uvs) {
      const b = pos.length / 3;
      for (let i = 0; i < 4; i++) { pos.push(...p[i]); nor.push(0, 1, 0); cor.push(1, 1, 1); uv.push(...uvs[i]); }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    },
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
// o Lucas quer prédios ESCUROS e nenhum parecendo aceso: tijolo escuro, grafite, azul-marinho, oliva, vinho, concreto
const PAREDES = ['#4a2e28', '#2e3036', '#262d3e', '#343a2e', '#3c2f27', '#3a4048', '#22363a', '#3e2228', '#48484a', '#2c2a34', '#523a2c', '#303a44'].map(hex);
const CORNIJA = ['#3c3a38', '#33363e', '#45403a', '#2a2c30'].map(hex);
const TOLDOS = ['#7a2a2a', '#2a5a4a', '#2a4a6a', '#7a5a2a', '#5a2a5a'].map(hex);
const NEON = ['#1d4a56', '#5a1e44', '#5a4a1a', '#24502a', '#5a2a1a'].map(hex);   // letreiros apagados
const LOJA = ['#ffb86a', '#ffd89a', '#7fe8d8', '#ff9ac8', '#ffe2b0'].map(hex);   // vitrines acesas (são janelas)
const CARROS = ['#6a1e1e', '#1e3a5a', '#4a4a4e', '#7a6a3a', '#2a4a2a', '#8a8a88', '#3a2a4a'].map(hex);
const QUEIMADO = hex('#1a1614'), VIDRO = hex('#0e1218'), PNEU = hex('#0a0a0c');

// ---------- a cidade ----------
export function criar(T, cena, sem, G, minha) {
  const TR = gerarTrajeto(sem), CW = CID.CW, CH = CID.CH;
  const [tAlb, tEmi] = texJanelas(T, sem % 1000); minha(tAlb); minha(tEmi);
  const asf = minha(texAsfalto(T)); asf.repeat.set(500, 500);
  const matPredio = minha(new T.MeshLambertMaterial({ map: tAlb, emissiveMap: tEmi, emissive: 0xffffff, emissiveIntensity: 1.15, vertexColors: true }));   // parede escura, só as janelas acesas
  const [tV, tVE] = texVidro(T); minha(tV); minha(tVE);
  const matVidro = minha(new T.MeshLambertMaterial({ map: tV, emissiveMap: tVE, emissive: 0xffffff, emissiveIntensity: 0.9, vertexColors: true }));
  const matLiso = minha(new T.MeshLambertMaterial({ vertexColors: true }));
  const matLuz = minha(new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  const matBrilho = minha(new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.22, blending: T.AdditiveBlending, depthWrite: false }));
  const matPoca = minha(new T.MeshBasicMaterial({ map: minha(texPoca(T)), transparent: true, opacity: 0.4, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: 2, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  const matFaixa = minha(new T.MeshBasicMaterial({ vertexColors: true, side: 2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const chao = new T.Mesh(minha(new T.PlaneGeometry(20000, 20000)), minha(new T.MeshLambertMaterial({ map: asf, color: 0xc0c6d8 })));
  chao.rotation.x = -Math.PI / 2; chao.position.set(0, G, 0); cena.add(chao);
  const ceu = new T.Mesh(minha(new T.CylinderGeometry(900, 900, 700, 48, 1, true)), minha(new T.MeshBasicMaterial({ map: minha(texHorizonte(T, sem % 777)), side: 1, depthWrite: false, toneMapped: false })));
  ceu.material.map.repeat.set(3, 1); ceu.renderOrder = -10; ceu.position.y = G + 330; cena.add(ceu);
  cena.background = new T.Color(0x060a18);

  // distância de um ponto até a rua mais perto (descontada a meia largura dela), olhando o trajeto entre sA e sB
  function folgaDaRua(x, z, sA, sB) {
    let m = 1e9;
    for (let s = Math.max(0, Math.floor(sA)); s < Math.min(TR.n, sB); s += 3) { const d = Math.hypot(x - TR.X[s], z - TR.Z[s]) - TR.HW[s]; if (d < m) m = d; }
    return m;
  }
  const pedacos = new Map();
  function montarTrecho(k) {
    const M = { p: Montador(), l: Montador(), z: Montador(), b: Montador(), poca: Montador(), f: Montador(), v: Montador() };
    const A = TR.nos[k], B = TR.nos[k + 1], len = Math.hypot(B[0] - A[0], B[1] - A[1]), d = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
    const meia = TR.meias[k], sA = TR.segS[k] - 160, sB = (TR.segS[k + 1] || TR.n) + 160;
    for (const m of Object.values(M)) m.ref(A[0], A[1], d[0], d[1]);
    const r = n => hh(k * 3 + 7, sem % 9973, n);
    const lateral = k > 0 && r(1) < 0.55 ? { lado: r(2) < 0.5 ? 1 : -1, u: len * (0.35 + r(3) * 0.3), larg: 15 + r(4) * 6 } : null;
    const off = meia + CID.CALC;
    const folgaLocal = (x, z) => folgaDaRua(A[0] + d[0] * x - d[1] * z, A[1] + d[1] * x + d[0] * z, sA, sB);
    for (const s of [-1, 1]) M.l.caixa(0, len, G, G + 0.35, s > 0 ? meia : -off, s > 0 ? off : -meia, hex('#3c3e46'));
    // prédios dos dois lados, um colado no outro
    for (const s of [-1, 1]) {
      let u = 2;
      while (u < len - 2) {
        const ri = n => hh(k * 101 + Math.floor(u * 7), s + 3, n + sem % 541);
        const larg = Math.min(len - 2 - u, 9 + ri(1) * 11);
        if (larg < 5) break;
        if (lateral && lateral.lado === s && u + larg > lateral.u - lateral.larg / 2 && u < lateral.u + lateral.larg / 2) { u = lateral.u + lateral.larg / 2 + 0.5; continue; }
        const recuo = ri(3) < 0.25 ? 1 + ri(4) * 2 : 0;
        let prof = 14 + ri(2) * 14;
        while (prof > 5) {   // não deixa o prédio entrar na rua da frente ou de trás (esquinas e zigue-zagues)
          const zf = s * (off + recuo + prof);
          if (Math.min(folgaLocal(u, zf), folgaLocal(u + larg, zf), folgaLocal(u + larg / 2, zf)) > 2) break;
          prof *= 0.6;
        }
        if (prof > 5 && Math.min(folgaLocal(u, s * (off + recuo + 0.5)), folgaLocal(u + larg, s * (off + recuo + 0.5))) > -0.5) predio(M, u, u + larg, s, off + recuo, prof, ri, k);
        u += larg + 0.4 + (ri(5) < 0.15 ? 2.5 : 0);
      }
    }
    if (lateral) {   // prédio no fundo da rua lateral (fecha a vista) e a faixa de pedestres dela
      const ri = n => hh(k, 911, n + sem % 77), s = lateral.lado;
      const fundo = off + 30 + ri(1) * 25, x0 = lateral.u - lateral.larg / 2 - 6, x1 = lateral.u + lateral.larg / 2 + 6, z0 = s > 0 ? fundo : -fundo - 18;
      if (folgaLocal((x0 + x1) / 2, z0 + 9) > 10) predioSolto(M, x0, x1, z0, z0 + 18, ri);
      for (let q = 0; q < 6; q++) { const x = lateral.u - lateral.larg / 2 + 1.5 + q * (lateral.larg - 3) / 5; M.f.plano([[x - 0.6, G + 0.04, s * (meia - 0.5)], [x + 0.6, G + 0.04, s * (meia - 0.5)], [x + 0.6, G + 0.04, s * (meia - 4)], [x - 0.6, G + 0.04, s * (meia - 4)]], hex('#b8c0cc')); }
    }
    if (TR.nos[k + 2]) {   // canto de fora da esquina: um prédio largo que fecha a vista
      const C2 = TR.nos[k + 2], cruz = d[0] * (C2[1] - B[1]) - d[1] * (C2[0] - B[0]), fora = cruz > 0 ? -1 : 1, ri = n => hh(k, 577, n + sem % 61);
      const x0 = len - 4, x1 = len + 26 + ri(1) * 10, z0 = fora > 0 ? off + 2 : -off - 32, z1 = z0 + 30;
      if (folgaLocal((x0 + x1) / 2, (z0 + z1) / 2) > 10) predioSolto(M, x0, x1, z0, z1, ri, true);
    }
    rua(M, k, len, meia, lateral);
    destrocos(M, k, len, meia);
    const g = new T.Group();
    const por = (m, mat) => { if (!m.vazio()) g.add(new T.Mesh(minha(m.geo(T)), mat)); };
    por(M.p, matPredio); por(M.v, matVidro); por(M.l, matLiso); por(M.z, matLuz); por(M.b, matBrilho); por(M.poca, matPoca); por(M.f, matFaixa);
    cena.add(g); pedacos.set(k, g);
  }
  // prédio com fachada pra rua (s = lado), de u0 a u1 ao longo da rua
  function predio(M, u0, u1, s, off, prof, ri, k) {
    const z0 = s > 0 ? off : -off - prof, z1 = s > 0 ? off + prof : -off, zr = s > 0 ? z0 : z1;
    const andares = Math.floor(7 + ri(6) * ri(7) * 26 + (ri(8) < 0.08 ? 16 : 0)), alt = andares * CH, yb = G + 0.35, yt = yb + 3.8 + alt;
    const cor = PAREDES[Math.floor(ri(9) * PAREDES.length)], jan = { su: 1 / (CW * 16), sv: 1 / (CH * 16), ou: Math.floor(ri(10) * 16) / 16, ov: Math.floor(ri(11) * 16) / 16 - G / (CH * 16) };
    // tipo: 0 comum, 1 escritório todo de vidro, 2 com varandas, 3 escalonado (o topo vai recuando)
    const tp = ri(30) < 0.22 ? 1 : ri(31) < 0.3 ? 2 : ri(32) < 0.3 ? 3 : 0, cV = hex(['#8a9aac', '#7a8c84', '#8c8478', '#7c8494'][Math.floor(ri(33) * 4)]);
    const janV = { su: 1 / (CW * 8), sv: 1 / (CH * 8), ou: 0, ov: -G / (CH * 8) };
    if (tp === 1) {   // pele de vidro com faixas finas de concreto escuro marcando os andares de 4 em 4
      M.v.caixa(u0, u1, yb + 3.8, yt, z0, z1, cV, janV, true);
      for (let f = 4; f < andares; f += 4) { const y = yb + 3.8 + f * CH; M.l.caixa(u0 - 0.15, u1 + 0.15, y - 0.25, y + 0.15, z0 - 0.15, z1 + 0.15, hex('#22252a')); }
    } else if (tp === 3 && andares > 12) {   // escalonado: base larga, depois 1-2 recuos
      const n1 = Math.floor(andares * (0.45 + ri(34) * 0.2)), y1 = yb + 3.8 + n1 * CH, rr = Math.min((u1 - u0) * 0.18, 2.5);
      M.p.caixa(u0, u1, yb + 3.8, y1, z0, z1, cor, jan, false);
      const zz0 = s > 0 ? z0 + rr : z0 + rr, zz1 = s > 0 ? z1 - rr : z1 - rr;
      M.p.caixa(u0 + rr, u1 - rr, y1, yt, zz0, zz1, cor, jan, true);
      M.l.caixa(u0 - 0.3, u1 + 0.3, y1 - 0.2, y1 + 0.5, z0 - 0.3, z1 + 0.3, CORNIJA[Math.floor(ri(35) * 4)]);
    } else M.p.caixa(u0, u1, yb + 3.8, yt, z0, z1, cor, jan, true);
    M.l.caixa(u0 - 0.2, u1 + 0.2, yb, yb + 3.8, z0 - 0.2, z1 + 0.2, hex('#1c1d22'));
    { const rr = tp === 3 && andares > 12 ? Math.min((u1 - u0) * 0.18, 2.5) : 0; M.l.caixa(u0 + rr - 0.5, u1 - rr + 0.5, yt, yt + 1.1, z0 + rr - 0.5, z1 - rr + 0.5, tp === 1 ? hex('#1c1f24') : CORNIJA[Math.floor(ri(12) * 4)]); }
    if (andares > 12 && ri(13) < 0.6) { const ym = yb + 3.8 + Math.floor(andares * (0.3 + ri(14) * 0.3)) * CH; M.l.caixa(u0 - 0.3, u1 + 0.3, ym - 0.4, ym, z0 - 0.3, z1 + 0.3, CORNIJA[Math.floor(ri(15) * 3)]); }
    const cx = (u0 + u1) / 2, cz = (z0 + z1) / 2;
    if (ri(16) < 0.45) { M.l.caixa(cx - 1.6, cx + 1.6, yt + 1.1, yt + 3.6, cz - 1.6, cz + 1.6, hex('#2a2622')); M.l.prisma(cx, cz, 2.1, yt + 3.6, yt + 7.2, hex('#5a4434')); M.l.prisma(cx, cz, 0.4, yt + 7.2, yt + 8.4, hex('#3a2a20'), 6); }
    else if (ri(17) < 0.4) { M.l.caixa(cx - 0.15, cx + 0.15, yt + 1.1, yt + 12, cz - 0.15, cz + 0.15, hex('#55585e')); M.z.caixa(cx - 0.3, cx + 0.3, yt + 12, yt + 12.6, cz - 0.3, cz + 0.3, hex('#ff2a2a')); }
    const fora = -s, em = (a0, a1, y0, y1, d0, d1, c, mm = M.z) => mm.caixa(a0, a1, y0, y1, Math.min(zr + fora * d0, zr + fora * d1), Math.max(zr + fora * d0, zr + fora * d1), c);
    for (let q = u0 + 1; q < u1 - 3; q += 5.2) { const c = LOJA[Math.floor(hh(q * 10, k, 3) * LOJA.length)]; if (hh(q, k, 4) < 0.8) em(q, q + 4, yb + 0.3, yb + 2.9, 0.21, 0.26, c.map(x => x * (0.55 + hh(q, k, 5) * 0.4))); }
    if (ri(18) < 0.55) { const t0 = u0 + 0.5, t1 = Math.min(u1 - 0.5, t0 + 5 + ri(19) * 8); em(t0, t1, yb + 3.0, yb + 3.5, 0.2, 2.2, TOLDOS[Math.floor(ri(20) * TOLDOS.length)], M.l); }
    if (andares > 7 && ri(21) < 0.35 && u1 - u0 > 9) {
      const e0 = u0 + 1 + ri(22) * (u1 - u0 - 9), e1 = e0 + 7, topo = Math.min(andares - 1, 20);
      for (let f = 2; f < topo; f += 2) { const y = yb + 3.8 + f * CH; em(e0, e1, y, y + 0.22, 0.2, 1.8, hex('#14151a'), M.l); em(e0, e1, y + 1.1, y + 1.2, 1.7, 1.8, hex('#14151a'), M.l); }
      em(e0, e0 + 0.15, yb + 3.8 + 2 * CH, yb + 3.8 + topo * CH, 1.6, 1.8, hex('#14151a'), M.l); em(e1 - 0.15, e1, yb + 3.8 + 2 * CH, yb + 3.8 + topo * CH, 1.6, 1.8, hex('#14151a'), M.l);
    }
    if (tp === 2) {   // varandas: lajinha saindo da fachada + guarda-corpo, em colunas, andar sim andar não
      const nc = Math.max(1, Math.floor((u1 - u0 - 1) / 4.5)), w = (u1 - u0 - 1) / nc, topo = Math.min(andares, 24), cg = hex(['#26282c', '#3a3430', '#2c3036'][Math.floor(ri(36) * 3)]);
      for (let f = 1; f < topo; f += (ri(37) < 0.5 ? 1 : 2)) {
        const y = yb + 3.8 + f * CH;
        for (let c = 0; c < nc; c++) {
          if (hh(f * 7 + c, k, 38 + Math.floor(u0)) < 0.15) continue;
          const a0 = u0 + 0.5 + c * w + 0.4, a1 = a0 + w - 0.8;
          em(a0, a1, y - 0.25, y, 0, 1.5, cg, M.l);                       // laje
          em(a0, a1, y + 0.9, y + 1.05, 1.35, 1.5, cg, M.l);               // corrimão
          em(a0, a1, y, y + 0.9, 1.42, 1.48, hex('#15171b'), M.l);         // guarda-corpo (vidro escuro)
          em(a0, a0 + 0.12, y, y + 0.9, 0, 1.5, cg, M.l); em(a1 - 0.12, a1, y, y + 0.9, 0, 1.5, cg, M.l);
        }
      }
    }
    if (ri(23) < 0.25) {
      const q = u0 + 1.5 + ri(24) * (u1 - u0 - 3), c = NEON[Math.floor(ri(25) * NEON.length)], y0 = yb + 5 + ri(26) * 6, y1 = y0 + 5 + ri(27) * 5;
      em(q - 0.25, q + 0.25, y0 - 0.3, y1 + 0.3, 0.2, 2.9, hex('#101014'), M.l);
      em(q - 0.32, q + 0.32, y0, y1, 0.5, 2.6, c, M.l);
    }
  }
  function predioSolto(M, x0, x1, z0, z1, ri, alto = false) {
    const andares = Math.floor((alto ? 18 : 10) + ri(5) * 22), yb = G + 0.35, yt = yb + andares * CH;
    const jan = { su: 1 / (CW * 16), sv: 1 / (CH * 16), ou: Math.floor(ri(6) * 16) / 16, ov: Math.floor(ri(7) * 16) / 16 - G / (CH * 16) };
    if (ri(10) < 0.35) M.v.caixa(x0, x1, yb, yt, z0, z1, hex('#8a9aac'), { su: 1 / (CW * 8), sv: 1 / (CH * 8), ou: 0, ov: -G / (CH * 8) }, true);
    else M.p.caixa(x0, x1, yb, yt, z0, z1, PAREDES[Math.floor(ri(8) * PAREDES.length)], jan, true);
    M.l.caixa(x0 - 0.5, x1 + 0.5, yt, yt + 1.1, z0 - 0.5, z1 + 0.5, CORNIJA[Math.floor(ri(9) * 3)]);
  }
  function rua(M, k, len, meia, lateral) {
    const amarelo = hex('#e0b85a'), branco = hex('#b8c0cc'), y = G + 0.04;
    const tira = (u0, u1, o, w, c) => M.f.plano([[u0, y, o - w], [u1, y, o - w], [u1, y, o + w], [u0, y, o + w]], c);
    const u0 = 18, u1 = len - 18;
    tira(u0, u1, -0.35, 0.14, amarelo); tira(u0, u1, 0.35, 0.14, amarelo);
    for (let u = u0 + 1; u < u1 - 3; u += 7) { tira(u, u + 3.2, -meia / 2, 0.12, branco); tira(u, u + 3.2, meia / 2, 0.12, branco); }
    if (k > 0) for (let q = 0; q < Math.floor(meia * 2 / 2.8); q++) { const o = -meia + 1.5 + q * 2.8; tira(u0 - 4, u0 - 1, o, 0.6, branco); }
    for (let u = 12; u < len - 8; u += 24) for (const s of [-1, 1]) {
      if (lateral && lateral.lado === s && Math.abs(u - lateral.u) < lateral.larg / 2 + 2) continue;
      const pz = s * (meia + 1.4), az = s * (meia - 1.2);
      M.l.caixa(u - 0.18, u + 0.18, G, G + 9, pz - 0.18, pz + 0.18, hex('#2c2f36'));
      M.l.caixa(u - 0.12, u + 0.12, G + 8.8, G + 9.1, Math.min(pz, az), Math.max(pz, az), hex('#2c2f36'));
      M.z.caixa(u - 0.45, u + 0.45, G + 8.45, G + 8.8, az - 0.45, az + 0.45, hex('#ffe2a0'));
      const r2 = 6; M.poca.plano([[u - r2, y + 0.02, az + r2], [u + r2, y + 0.02, az + r2], [u + r2, y + 0.02, az - r2], [u - r2, y + 0.02, az - r2]], [1, 1, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
  }
  // carros abandonados de porta aberta, ônibus tombado, caminhão engavetado (alguns pegando fogo)
  function destrocos(M, k, len, meia) {
    if (k === 0) return;
    const n = 1 + Math.floor(hh(k, 41, sem % 31) * 3);
    for (let i = 0; i < n; i++) {
      const r = q => hh(k * 13 + i, 43, q + sem % 53);
      const u = 14 + r(1) * (len - 28), lado = r(2) < 0.5 ? -1 : 1, z = lado * (meia - 2.5 - r(3) * 3), a = (r(4) - 0.5) * 1.4 + (r(5) < 0.3 ? Math.PI / 2 : 0), tipo = r(6);
      M.l.push(u, z, a); M.z.push(u, z, a); M.b.push(u, z, a);
      const cor = r(7) < 0.35 ? QUEIMADO : CARROS[Math.floor(r(8) * CARROS.length)], y = G;
      if (tipo < 0.62) {   // carro
        M.l.caixa(-2.2, 2.2, y + 0.35, y + 1.2, -0.95, 0.95, cor);
        M.l.caixa(-1.2, 0.9, y + 1.2, y + 1.95, -0.85, 0.85, VIDRO);
        for (const [wx, wz] of [[-1.4, -1], [1.4, -1], [-1.4, 1], [1.4, 1]]) M.l.caixa(wx - 0.4, wx + 0.4, y, y + 0.75, wz - 0.15, wz + 0.15, PNEU);
        if (r(9) < 0.75) { const sd = r(10) < 0.5 ? 1 : -1; M.l.push(0.4, 0.95 * sd, sd * (0.7 + r(11) * 0.6)); M.l.caixa(-1.4, 0, y + 0.4, y + 1.8, -0.06, 0.06, cor); M.l.pop(); }   // porta aberta
        if (r(12) < 0.4) M.l.caixa(1.9, 2.6, y + 1.0, y + 1.25, -0.9, 0.9, cor);
      } else if (tipo < 0.82) {   // ônibus tombado de lado
        const c = r(13) < 0.5 ? hex('#b8902a') : hex('#c8ccd0');
        M.l.caixa(-6, 6, y, y + 2.9, -1.5, 1.5, c);
        M.l.caixa(-5.6, 5.2, y + 0.9, y + 2.2, 1.5, 1.55, VIDRO);
        M.l.caixa(-5.6, 5.2, y + 2.9, y + 2.95, -1.0, 1.0, VIDRO);
        for (const wx of [-4, 4]) M.l.caixa(wx - 0.6, wx + 0.6, y + 0.6, y + 2.3, -1.9, -1.5, PNEU);
      } else {   // caminhão engavetado
        M.l.caixa(-1.4, 1.4, y + 0.4, y + 3.2, -1.3, 1.3, cor); M.l.caixa(0.4, 1.4, y + 2.0, y + 3.0, -1.2, 1.2, VIDRO);
        M.l.push(-1.6, 0, 0.5 * (r(14) < 0.5 ? 1 : -1)); M.l.caixa(-8.5, 0, y + 0.6, y + 3.8, -1.4, 1.4, hex('#8a8a86')); M.l.pop();
      }
      if (r(15) < 0.3) { M.z.caixa(-0.8, 0.8, y + 1.2, y + 2.0, -0.6, 0.6, hex('#ff8a2a')); M.b.caixa(-2.2, 2.2, y + 0.8, y + 4.5, -1.8, 1.8, hex('#ff6a1a')); }   // fogo
      M.l.pop(); M.z.pop(); M.b.pop();
    }
  }
  const segDe = s => { let k = 0; while (k < TR.segS.length - 1 && TR.segS[k + 1] <= s) k++; return k; };
  function atualizar(s) {
    const k0 = segDe(Math.max(0, s - CID.ATRAS)), k1 = segDe(s + CID.FRENTE);
    let montou = 0;
    for (let k = k0; k <= k1; k++) if (!pedacos.has(k) && montou < 1) { montarTrecho(k); montou++; }
    for (const [k, g] of pedacos) if (k < k0 - 1) { cena.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); pedacos.delete(k); }
  }
  const fr = s => { const i = Math.max(0, Math.min(TR.n - 2, Math.floor(s))), k = Math.max(0, Math.min(1, s - i)); return [TR.X[i] + (TR.X[i + 1] - TR.X[i]) * k, TR.Z[i] + (TR.Z[i + 1] - TR.Z[i]) * k, TR.TX[i], TR.TZ[i]]; };
  for (let k = 0; k <= segDe(TR.S0 + CID.FRENTE); k++) montarTrecho(k);
  return {
    S0: TR.S0, ceu, atualizar, fr,
    ponto(s, x, d) { const [px, pz, tx, tz] = fr(s + d); return [px - tz * x, pz + tx * x, Math.atan2(-tx, -tz)]; },
    curvatura(s) { const [, , a, b] = fr(s - 6), [, , c, d] = fr(s + 6); return Math.atan2(a * d - b * c, a * c + b * d) / 12; },
    meia: s => TR.HW[Math.max(0, Math.min(TR.n - 1, Math.floor(s)))],
  };
}
export { Montador, hex, hh };
