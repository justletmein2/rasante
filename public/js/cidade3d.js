import { texSalas, GLSL_SALA } from './salas.js';
import { texTinta } from './art3d.js';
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

// embalo (pedido do Lucas, 23/12/2026): na esquina fechada todo mundo escapa pra fora e a câmera derrapa, em vez de correr num trilho.
// ABRE = quanto o caminho abre pra fora (nave, tiros e chefão juntos: a mira e as batidas não mudam); o resto são distâncias do trajeto.
export const EMBALO = { ABRE: 5, ANTES: 34, PICO: 4, VOLTA: 60 };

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
  // embalo nas esquinas fechadas: DR vai de -1 a 1 (sinal = lado de FORA da curva, + = direita). Começa a escapar um pouco antes,
  // chega ao máximo logo depois do meio da esquina e volta devagar. Dobra leve quase não mexe.
  const DR = new Float32Array(n), dir = k => Math.atan2(nos[k + 1][0] - nos[k][0], -(nos[k + 1][1] - nos[k][1])), macio = u => u * u * (3 - 2 * u);
  for (let k = 0, i = 0; k < nos.length - 2; k++) {
    const vira = dir(k + 1) - dir(k), f = macio(Math.max(0, Math.min(1, (Math.abs(vira) - 0.45) / 0.75))); while (i < P.length && P[i][3] < k + 0.5) i++;
    const c = Math.round(L[Math.min(i, P.length - 1)]); if (f > 0) for (let s = Math.max(0, c - EMBALO.ANTES); s < Math.min(n, c + EMBALO.PICO + EMBALO.VOLTA); s++) { const u = s - c; DR[s] -= Math.sign(vira) * f * (u < EMBALO.PICO ? macio((u + EMBALO.ANTES) / (EMBALO.ANTES + EMBALO.PICO)) : macio(1 - (u - EMBALO.PICO) / EMBALO.VOLTA)); }
  }
  return { nos, meias, X, Z, TX, TZ, HW, DR, n, segS, S0: 150 };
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
    planoUV(p, uvs, c, n = [0, 1, 0]) { face(p, n, c, uvs); },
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
// ---------- arte nova (referência do Lucas): fachada de tijolo com janelas de verdade, rua molhada, neon, postes âmbar ----------
const NV = `varying vec3 vP,vN,vC; varying vec2 vU; attribute vec3 color; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; vN=normal; vC=color; vU=uv; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const NF = `uniform sampler2D uTinta; uniform float uG,uT; uniform vec4 uChefe; uniform vec3 uChefeCor; varying vec3 vP,vN,vC; varying vec2 vU;
float h21(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
vec3 pintura(vec3 b,vec3 n,vec3 V){ vec2 uv=abs(n.y)>.6?vP.xz:(abs(n.x)>abs(n.z)?vP.zy:vP.xy); float p=texture2D(uTinta,uv*.09).r*.6+texture2D(uTinta,uv*.23).r*.4, m=texture2D(uTinta,uv*.02).g; return b*(1.+(p-.5)*.55+(m-.5)*.45); }
// luz da noite: poste âmbar subindo da rua, lua fria de cima e de lado, brilho do chefão
vec3 noite(vec3 b,vec3 n){ float y=vP.y-uG; vec3 L=vec3(.50,.58,.74)*(.60+.30*n.y+.34*max(dot(n,normalize(vec3(-.55,.45,.7))),0.)); L+=vec3(1.05,.62,.27)*exp(-max(y,0.)*.115)*(.62+.38*(1.-abs(n.y))); L*=mix(1.,.78,smoothstep(18.,70.,y)); vec3 c=b*L*1.5; vec3 d=uChefe.xyz-vP; float l=length(d); c+=(b*.8+.05)*uChefeCor*max(dot(n,d/l)*.7+.3,0.)*pow(max(1.-l/uChefe.w,0.),2.); return c; }
vec3 longe(vec3 c){ float d=length(cameraPosition-vP); return mix(c,vec3(.075,.135,.200),.42*(1.-exp(-d*.0052))); }
`;
// vitrine acesa: loja de verdade lá dentro, tingida pela cor da luz, com reflexo do vidro e moldura
const VITRINE_F = NF + GLSL_SALA + `void main(){ vec3 n=normalize(vN), V=normalize(cameraPosition-vP); vec2 f=vec2(fract(vU.x),vU.y); float id=floor(vU.x); vec2 w=fwidth(vU); vec3 b=pow(vC,vec3(1./2.2)); vec3 c=sala(f,8.+mod(id,8.),vec3(4.4,2.9,4.2),n,V)*mix(vec3(1.12,1.04,.90),b*1.35,.35)*1.42; float fr=pow(1.-max(dot(V,n),0.),3.); c=mix(c,vec3(.16,.27,.34),.05+.26*fr); c+=vec3(.10,.12,.13)*smoothstep(.05,.0,abs(fract(f.x*.8+f.y*.5+.1)-.5)-.06)*.5; vec2 m=smoothstep(vec2(.018,.026)+w,vec2(.018,.026),min(f,1.-f)); float meio=1.-smoothstep(.006,.006+w.x*1.2,abs(f.x-.5)); c=mix(c,vec3(.075,.08,.095),max(max(m.x,m.y),meio)); gl_FragColor=vec4(longe(c),1.); }`;
const FACHADA_F = NF + GLSL_SALA + `uniform float uTipo; void main(){ vec3 n=normalize(vN), V=normalize(cameraPosition-vP); vec3 b=pow(vC,vec3(1./2.2)); float esc=uTipo>.5?8.:16.; vec2 q=vU*esc, id=floor(q), f=fract(q), w=fwidth(q)*.8; float s=h21(id+floor(b.r*91.)), s2=h21(id*1.7+3.);
 float fino=1.-smoothstep(.25,.75,max(w.x,w.y)); vec3 c;
 if(uTipo<.5){ b=pintura(b*1.08+.012,n,V); vec2 a0=vec2(.24,.20), a1=vec2(.76,.80); vec2 in0=smoothstep(a0-w,a0+w,f)*(1.-smoothstep(a1-w,a1+w,f)); float jan=in0.x*in0.y; vec2 o0=smoothstep(a0-.07-w,a0-.07+w,f)*(1.-smoothstep(a1+.07-w,a1+.07+w,f)); float mold=o0.x*o0.y*(1.-jan);
  float pil=1.-smoothstep(.06-w.x,.06+w.x,min(f.x,1.-f.x)); float peit=(1.-smoothstep(.0,.05+w.y,abs(f.y-.11)))*step(.12,f.x)*step(f.x,.88); b*=1.+pil*.16*fino; vec3 par=noite(b,n); par*=1.-.18*(1.-smoothstep(.80,1.,f.y))*0.; par=mix(par,noite(b*.62,n),mold*fino); par=mix(par,noite(b*1.55+.02,n),peit*fino*.8);
  vec2 g=(f-a0)/(a1-a0); float cx=1.-smoothstep(.035,.035+w.x*2.,abs(g.x-.5)), cy=1.-smoothstep(.030,.030+w.y*2.,abs(g.y-.5)); float cruz=max(cx,cy)*fino;
  bool acesa=s<.24; vec3 vid; if(acesa){ vid=mix(vec3(.93,.64,.27),vec3(1.,.86,.52),smoothstep(.0,.9,g.y+(s2-.5)*.5)); vid*=.80+.30*s2; if(s2>.62) vid*=mix(1.,.72,step(g.y,.0)+step(.58+s2*.2,g.y)); vid=mix(vid,vid*.45,step(.8,s2)*step(abs(g.x-.3),.12)*step(g.y,.45)); } else { vid=mix(vec3(.045,.065,.095),vec3(.13,.18,.24),smoothstep(.2,1.1,g.y+g.x*.35)); vid+=noite(vec3(.06),n)*.3; }
  vid=mix(vid,acesa?vec3(.30,.18,.08):vec3(.055,.06,.075),cruz); c=mix(par,vid,jan); vec3 media=mix(noite(b,n),vec3(.40,.30,.16),.13); c=mix(media,c,mix(.35,1.,fino)); }
 else { float cx=1.-smoothstep(.04,.04+w.x,min(f.x,1.-f.x)), cy=1.-smoothstep(.07,.07+w.y,min(f.y,1.-f.y)); float and=h21(vec2(id.y,floor(b.g*77.))); bool ac=and<.20?s<.8:s<.05; vec3 R=reflect(-V,n); vec3 vid=mix(vec3(.05,.10,.15),vec3(.12,.25,.32),smoothstep(-.1,.7,R.y+(s-.5)*.22))*(.8+.4*s2); if(ac){ float g3=floor(id.x/3.), k=h21(vec2(g3,id.y+floor(b.g*77.))); vec3 sl=sala(vec2((id.x-g3*3.+f.x)/3.,f.y),floor(k*8.),vec3(7.8,3.2,5.6),n,V); float fr=pow(1.-max(dot(V,n),0.),3.); vid=mix(sl*mix(vec3(.88,1.10,1.14),vec3(1.20,1.02,.76),step(.45,k))*(.98+.25*s2),vid,.06+.34*fr); } c=mix(vid,noite(vec3(.13,.14,.16),n),max(cx,cy)*mix(.4,1.,fino)); }
 gl_FragColor=vec4(longe(c),1.); }`;
const LISO_F = NF + `void main(){ vec3 n=normalize(vN), V=normalize(cameraPosition-vP); vec3 b=pintura(pow(vC,vec3(1./2.2))*1.12+.015,n,V); gl_FragColor=vec4(longe(noite(b,n)),1.); }`;
const CALCADA_F = NF + `void main(){ vec3 V=normalize(cameraPosition-vP); vec2 g=abs(fract(vU/2.3)-.5), w=fwidth(vU/2.3); float j=max(smoothstep(.485-w.x,.485,g.x),smoothstep(.485-w.y,.485,g.y))*(1.-smoothstep(.2,.6,max(w.x,w.y))); vec3 b=pintura(vec3(.34,.325,.32)*(.86+.28*h21(floor(vU/2.3+.5))),vec3(0.,1.,0.),V); b*=1.-.45*j; gl_FragColor=vec4(longe(noite(b,vec3(0.,1.,0.))*.86),1.); }`;
const ASFALTO_F = NF + `void main(){ vec3 V=normalize(cameraPosition-vP); vec2 q=vP.xz; float m=texture2D(uTinta,q*.0105).g*.62+texture2D(uTinta,q*.033+.3).g*.38, p=texture2D(uTinta,q*.07).r; vec3 b=vec3(.205,.195,.200)*(1.+(p-.5)*.55+(texture2D(uTinta,q*.3).r-.5)*.30); vec3 c=noite(b,vec3(0.,1.,0.))*.80;
 float m2=texture2D(uTinta,q*.0135).g*.8+texture2D(uTinta,q*.05+.3).g*.2, poca=smoothstep(.605,.617,m2), umido=smoothstep(.50,.60,m2)*(1.-poca); float fr=pow(1.-max(V.y,0.),2.2); vec3 ref=mix(vec3(.13,.24,.32),vec3(.050,.085,.135),clamp(V.y*1.1,0.,1.)); float jl=texture2D(uTinta,q*vec2(.05,.012)+.2).g; ref+=vec3(.70,.42,.17)*smoothstep(.55,.75,jl)*.45; ref+=vec3(.55,.75,.85)*smoothstep(.605,.609,m2)*(1.-smoothstep(.612,.622,m2))*.12; c*=1.-.30*umido; c+=vec3(.16,.12,.08)*umido*fr*.5; c=mix(c,ref,poca*(.72+.25*fr)); c+=vec3(.20,.17,.13)*fr*.20;
 vec3 d=uChefe.xyz-vP; float l=length(d); c+=uChefeCor*pow(max(1.-l/uChefe.w,0.),2.)*(.25+.5*poca); gl_FragColor=vec4(longe(c),1.); }`;
function ceuNoite(T, sem) {
  const W = 2048, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, H); [[0, '#0c1830'], [0.4, '#12283f'], [0.75, '#1f4356'], [1, '#2b5866']].forEach(([p, k]) => g.addColorStop(p, k)); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 160; i++) { x.fillStyle = 'rgba(120,170,190,.022)'; x.fillRect(hh(i, 1, sem) * W - 80, hh(i, 2, sem) * H, 160 + hh(i, 3, sem) * 260, 14 + hh(i, 4, sem) * 40); }
  for (let k = 0; k < 3; k++) { let p = -20; while (p < W) { const w = 26 + hh(p, k, sem) * 62, h = 90 + hh(p, k + 5, sem) * (230 - k * 45), y = H - h; x.fillStyle = ['#1c3d52', '#15303f', '#0f2230'][k]; x.fillRect(p, y, w, h); if (hh(p, 6, sem) < 0.4) x.fillRect(p + w * 0.2, y - 16, w * 0.6, 16); if (hh(p, 7, sem) < 0.3) { x.fillRect(p + w / 2 - 1, y - 46, 2, 46); x.fillStyle = '#ff5a5a'; x.fillRect(p + w / 2 - 1.5, y - 48, 3, 3); }
    for (let yy = y + 8; yy < H; yy += 9) for (let xx = p + 5; xx < p + w - 6; xx += 8) if (hh(xx, yy, sem + k) < 0.2) { x.fillStyle = hh(xx, yy, 3) < 0.75 ? 'rgba(240,190,110,.75)' : 'rgba(130,215,225,.7)'; x.fillRect(xx, yy, 3, 4); } p += w * (0.8 + hh(p, 9, sem) * 0.5); } }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = 1000; return t;
}
const TUBOS = ['#35f0e6', '#ff45d0', '#35f0e6', '#ff5aa8', '#a86bff'].map(hex);
export function criar(T, cena, sem, G, minha, novo = false) {
  const TR = gerarTrajeto(sem), CW = CID.CW, CH = CID.CH;
  const [tAlb, tEmi] = texJanelas(T, sem % 1000); minha(tAlb); minha(tEmi);
  const asf = minha(texAsfalto(T)); asf.repeat.set(500, 500);
  let matPredio = minha(new T.MeshLambertMaterial({ map: tAlb, emissiveMap: tEmi, emissive: 0xffffff, emissiveIntensity: 1.15, vertexColors: true }));   // parede escura, só as janelas acesas
  const [tV, tVE] = texVidro(T); minha(tV); minha(tVE);
  let matVidro = minha(new T.MeshLambertMaterial({ map: tV, emissiveMap: tVE, emissive: 0xffffff, emissiveIntensity: 0.9, vertexColors: true }));
  let matLiso = minha(new T.MeshLambertMaterial({ vertexColors: true }));
  const matLuz = minha(new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  const matBrilho = minha(new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.22, blending: T.AdditiveBlending, depthWrite: false }));
  const matPoca = minha(new T.MeshBasicMaterial({ map: minha(texPoca(T)), transparent: true, opacity: 0.4, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: 2, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  const matFaixa = minha(new T.MeshBasicMaterial({ vertexColors: true, side: 2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const chao = new T.Mesh(minha(new T.PlaneGeometry(20000, 20000)), minha(new T.MeshLambertMaterial({ map: asf, color: 0xc0c6d8 })));
  chao.rotation.x = -Math.PI / 2; chao.position.set(0, G, 0); cena.add(chao);
  const ceu = new T.Mesh(minha(new T.CylinderGeometry(900, 900, 700, 48, 1, true)), minha(new T.MeshBasicMaterial({ map: minha(texHorizonte(T, sem % 777)), side: 1, depthWrite: false, toneMapped: false })));
  ceu.material.map.repeat.set(3, 1); ceu.renderOrder = -10; ceu.position.y = G + 330; cena.add(ceu);
  cena.background = new T.Color(0x060a18);

  let U = null, matCalcada = null, matHalo = null;
  let matVitrine = null;
  if (novo) {
    U = { uSalas: { value: minha(texSalas(T)) }, uTinta: { value: minha(texTinta(T)) }, uG: { value: G }, uT: { value: 0 }, uChefe: { value: new T.Vector4(0, -999, 0, 1) }, uChefeCor: { value: new T.Vector3() } };
    const sh = (f, ex = {}) => minha(new T.ShaderMaterial({ uniforms: { ...U, ...ex }, vertexShader: NV, fragmentShader: f }));
    matPredio = sh(FACHADA_F, { uTipo: { value: 0 } }); matVidro = sh(FACHADA_F, { uTipo: { value: 1 } }); matLiso = sh(LISO_F); matCalcada = sh(CALCADA_F); matVitrine = sh(VITRINE_F); matVitrine.side = 2;
    matHalo = minha(new T.MeshBasicMaterial({ map: matPoca.map, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: 2, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    chao.material = sh(ASFALTO_F.replace('attribute vec3 color', '')); chao.geometry.setAttribute('color', new T.Float32BufferAttribute(new Array(12).fill(1), 3));
    ceu.material.map = minha(ceuNoite(T, sem % 777)); ceu.material.map.repeat.set(2, 1); cena.background = new T.Color(0x16303f); matPoca.opacity = 0.5;
  }
  // distância de um ponto até a rua mais perto (descontada a meia largura dela), olhando o trajeto entre sA e sB
  function folgaDaRua(x, z, sA, sB) {
    let m = 1e9;
    for (let s = Math.max(0, Math.floor(sA)); s < Math.min(TR.n, sB); s += 3) { const d = Math.hypot(x - TR.X[s], z - TR.Z[s]) - TR.HW[s]; if (d < m) m = d; }
    return m;
  }
  const pedacos = new Map();
  function montarTrecho(k) {
    const M = { p: Montador(), l: Montador(), z: Montador(), b: Montador(), poca: Montador(), f: Montador(), v: Montador(), c: Montador(), h: Montador(), s: Montador() };
    const A = TR.nos[k], B = TR.nos[k + 1], len = Math.hypot(B[0] - A[0], B[1] - A[1]), d = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
    const meia = TR.meias[k], sA = TR.segS[k] - 160, sB = (TR.segS[k + 1] || TR.n) + 160;
    for (const m of Object.values(M)) m.ref(A[0], A[1], d[0], d[1]);
    const r = n => hh(k * 3 + 7, sem % 9973, n);
    const lateral = k > 0 && r(1) < 0.55 ? { lado: r(2) < 0.5 ? 1 : -1, u: len * (0.35 + r(3) * 0.3), larg: 15 + r(4) * 6 } : null;
    const off = meia + CID.CALC;
    const folgaLocal = (x, z) => folgaDaRua(A[0] + d[0] * x - d[1] * z, A[1] + d[1] * x + d[0] * z, sA, sB);
    for (const s of [-1, 1]) M.l.caixa(0, len, G, G + 0.35, s > 0 ? meia : -off, s > 0 ? off : -meia, hex('#3c3e46'));
    if (novo) for (const s of [-1, 1]) { const a = s > 0 ? meia : -off - 3, b = s > 0 ? off + 3 : -meia, y = G + 0.37; M.c.planoUV([[0, y, b], [len, y, b], [len, y, a], [0, y, a]], [[0, b], [len, b], [len, a], [0, a]], [1, 1, 1]); }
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
    if (novo) for (const lg of [0, 46]) for (const s of [-1, 1]) for (let q = 0; q < 3; q++) {   // segunda fileira: tampa o vazio atrás das esquinas
      const ri = n => hh(k * 7 + q, 733 + s + lg, n + sem % 77), x0 = len * (q / 3) + ri(1) * 6, x1 = x0 + 20 + ri(2) * 12, z0 = s > 0 ? off + 42 + lg + ri(3) * 10 : -off - 72 - lg - ri(3) * 10, z1 = z0 + 28;
      if (Math.min(folgaLocal(x0, z0), folgaLocal(x1, z1), folgaLocal(x0, z1), folgaLocal(x1, z0), folgaLocal((x0 + x1) / 2, (z0 + z1) / 2)) > 14) predioSolto(M, x0, x1, z0, z1, ri, true);
    }
    rua(M, k, len, meia, lateral);
    destrocos(M, k, len, meia);
    const g = new T.Group();
    const por = (m, mat) => { if (!m.vazio()) g.add(new T.Mesh(minha(m.geo(T)), mat)); };
    por(M.p, matPredio); por(M.v, matVidro); por(M.l, matLiso); por(M.z, matLuz); por(M.b, matBrilho); por(M.poca, matPoca); por(M.f, matFaixa); if (novo) { por(M.c, matCalcada); por(M.h, matHalo); por(M.s, matVitrine); }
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
    for (let q = u0 + 1; q < u1 - 3; q += 5.2) { const c = LOJA[Math.floor(hh(q * 10, k, 3) * LOJA.length)]; if (hh(q, k, 4) < 0.8 && novo) { const zv = zr + fora * 0.26, a = fora > 0 ? q : q + 4, b = fora > 0 ? q + 4 : q, i = Math.floor(hh(q, k, 6) * 8); M.s.planoUV([[a, yb + 0.3, zv], [b, yb + 0.3, zv], [b, yb + 3.0, zv], [a, yb + 3.0, zv]], [[i + 0.0005, 0], [i + 0.9995, 0], [i + 0.9995, 1], [i + 0.0005, 1]], c, [0, 0, fora]); } else if (hh(q, k, 4) < 0.8) em(q, q + 4, yb + 0.3, yb + 2.9, 0.21, 0.26, c.map(x => x * (0.55 + hh(q, k, 5) * 0.4))); }
    if (ri(18) < 0.55) { const t0 = u0 + 0.5, t1 = Math.min(u1 - 0.5, t0 + 5 + ri(19) * 8); const ct = TOLDOS[Math.floor(ri(20) * TOLDOS.length)]; if (!novo) em(t0, t1, yb + 3.0, yb + 3.5, 0.2, 2.2, ct, M.l); else { const nl = Math.max(3, Math.round((t1 - t0) / 0.9)), P = (a, y, d) => [a, y, zr + fora * d]; for (let e = 0; e < nl; e++) { const a = t0 + (t1 - t0) * e / nl, b = t0 + (t1 - t0) * (e + 1) / nl, k = e % 2 ? ct.map(v => v * 0.55) : ct.map(v => Math.min(1, v * 1.7)), pts = [P(a, yb + 2.7, 2.6), P(b, yb + 2.7, 2.6), P(b, yb + 4.3, 0.15), P(a, yb + 4.3, 0.15)]; M.l.quad(fora > 0 ? pts : [pts[1], pts[0], pts[3], pts[2]], [k, k, k, k]); em(a, b, yb + 2.35, yb + 2.7, 2.55, 2.6, k, M.l); } } }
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
    if (novo && ri(23) < 0.42) {   // neon: tubo em volta da placa, com brilho contido na parede
      const c = TUBOS[Math.floor(ri(25) * TUBOS.length)], alto = ri(28) < 0.6, y0 = yb + (alto ? 4.6 : 3.7) + ri(26) * 3, hN = alto ? 5.5 + ri(27) * 4 : 1.4, wN = alto ? 1.5 : 5, q = u0 + 0.8 + ri(24) * Math.max(0.1, u1 - u0 - wN - 1.6), t = 0.13, y1 = y0 + hN, q1 = q + wN, d0 = 0.5, d1 = 0.72;
      em(q - 0.25, q1 + 0.25, y0 - 0.25, y1 + 0.25, 0.1, 0.5, hex('#16181f'), M.l);
      em(q, q1, y0, y0 + t, d0, d1, c); em(q, q1, y1 - t, y1, d0, d1, c); em(q, q + t, y0, y1, d0, d1, c); em(q1 - t, q1, y0, y1, d0, d1, c);
      const m0 = 0.42; if (alto) { em(q + m0, q + m0 + t, y0 + hN * 0.18, y0 + hN * 0.82, d0, d1, c); em(q + m0, q1 - m0, y0 + hN * 0.82 - t, y0 + hN * 0.82, d0, d1, c); em(q1 - m0 - t, q1 - m0, y0 + hN * 0.5, y0 + hN * 0.82, d0, d1, c); } else for (let e = 0; e < 2; e++) em(q + 0.5, q1 - 0.5 - e * 1.2, y0 + 0.42 + e * 0.38, y0 + 0.42 + e * 0.38 + t, d0, d1, c);
      const zz = zr + fora * 0.78, cm = (q + q1) / 2, ym = (y0 + y1) / 2, a = wN / 2 + 3, b = hN / 2 + 3; M.h.planoUV([[cm - a, ym - b, zz], [cm + a, ym - b, zz], [cm + a, ym + b, zz], [cm - a, ym + b, zz]], [[0, 0], [1, 0], [1, 1], [0, 1]], c.map(v => v * 0.55), [0, 0, fora]);
      const rz = s * (s > 0 ? 1 : 1), zc = s * (off - 7); M.h.planoUV([[cm - 3, G + 0.07, zc + 7], [cm + 3, G + 0.07, zc + 7], [cm + 3, G + 0.07, zc - 7], [cm - 3, G + 0.07, zc - 7]], [[0, 0], [1, 0], [1, 1], [0, 1]], c.map(v => v * 0.22));   // reflexo na rua molhada
    } else if (!novo && ri(23) < 0.25) {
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
      if (novo) { const A = [1, 0.50, 0.16], h = (r1, r3, k, dz = 0) => M.h.planoUV([[u - r1, y + 0.03, az + dz + r3], [u + r1, y + 0.03, az + dz + r3], [u + r1, y + 0.03, az + dz - r3], [u - r1, y + 0.03, az + dz - r3]], [[0, 0], [1, 0], [1, 1], [0, 1]], A.map(v => v * k)); h(8, 8, 0.34); h(11, 1.1, 0.42); const hb = 2.1, yl = G + 8.4; M.h.planoUV([[u, yl - hb, az - hb], [u, yl - hb, az + hb], [u, yl + hb, az + hb], [u, yl + hb, az - hb]], [[0, 0], [1, 0], [1, 1], [0, 1]], A.map(v => v * 0.8), [1, 0, 0]); }
      const r2 = novo ? 3 : 6; M.poca.plano([[u - r2, y + 0.02, az + r2], [u + r2, y + 0.02, az + r2], [u + r2, y + 0.02, az - r2], [u - r2, y + 0.02, az - r2]], [1, 1, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
  }
  // carros abandonados de porta aberta, ônibus tombado, caminhão engavetado (alguns pegando fogo)
  function destrocos(M, k, len, meia) {
    if (k === 0) return;
    const n = 1 + Math.floor(hh(k, 41, sem % 31) * 3);
    for (let i = 0; i < n; i++) {
      const r = q => hh(k * 13 + i, 43, q + sem % 53);
      const u = 14 + r(1) * (len - 28), lado = r(2) < 0.5 ? -1 : 1, z = lado * (meia - 2.5 - r(3) * 3), a = (r(4) - 0.5) * 1.4 + (r(5) < 0.3 ? Math.PI / 2 : 0), tipo = r(6);
      M.l.push(u, z, a); M.z.push(u, z, a); M.b.push(u, z, a); M.h.push(u, z, a);
      const cor = r(7) < 0.35 ? QUEIMADO : CARROS[Math.floor(r(8) * CARROS.length)], y = G;
      if (tipo < 0.62) {   // carro
        M.l.caixa(-2.2, 2.2, y + 0.35, y + 1.2, -0.95, 0.95, cor);
        M.l.caixa(-1.2, 0.9, y + 1.2, y + 1.95, -0.85, 0.85, VIDRO);
        for (const [wx, wz] of [[-1.4, -1], [1.4, -1], [-1.4, 1], [1.4, 1]]) M.l.caixa(wx - 0.4, wx + 0.4, y, y + 0.75, wz - 0.15, wz + 0.15, PNEU);
        if (r(9) < 0.75) { const sd = r(10) < 0.5 ? 1 : -1; M.l.push(0.4, 0.95 * sd, sd * (0.7 + r(11) * 0.6)); M.l.caixa(-1.4, 0, y + 0.4, y + 1.8, -0.06, 0.06, cor); M.l.pop(); }   // porta aberta
        if (r(12) < 0.4) M.l.caixa(1.9, 2.6, y + 1.0, y + 1.25, -0.9, 0.9, cor);
      } else if (tipo < 0.82) {   // ônibus tombado de lado
        const c = r(13) < 0.5 ? hex('#b8902a') : hex('#8d9298');
        M.l.caixa(-6, 6, y, y + 2.9, -1.5, 1.5, c);
        M.l.caixa(-5.6, 5.2, y + 0.9, y + 2.2, 1.5, 1.55, VIDRO);
        M.l.caixa(-5.6, 5.2, y + 2.9, y + 2.95, -1.0, 1.0, VIDRO);
        for (const wx of [-4, 4]) M.l.caixa(wx - 0.6, wx + 0.6, y + 0.6, y + 2.3, -1.9, -1.5, PNEU);
      } else {   // caminhão engavetado
        M.l.caixa(-1.4, 1.4, y + 0.4, y + 3.2, -1.3, 1.3, cor); M.l.caixa(0.4, 1.4, y + 2.0, y + 3.0, -1.2, 1.2, VIDRO);
        M.l.push(-1.6, 0, 0.5 * (r(14) < 0.5 ? 1 : -1)); M.l.caixa(-8.5, 0, y + 0.6, y + 3.8, -1.4, 1.4, hex('#66675f')); M.l.pop();
      }
      if (r(15) < 0.3) { M.z.caixa(-0.8, 0.8, y + 1.2, y + 2.0, -0.6, 0.6, hex('#ff8a2a')); if (!novo) M.b.caixa(-2.2, 2.2, y + 0.8, y + 4.5, -1.8, 1.8, hex('#ff6a1a')); else { const L = [[0, 0], [1, 0], [1, 1], [0, 1]]; for (const [h, w, c] of [[5.2, 3.2, [1, 0.32, 0.06]], [2.8, 1.5, [1, 0.72, 0.25]]]) { M.h.planoUV([[-w, y + 0.4, 0], [w, y + 0.4, 0], [w, y + 0.4 + h, 0], [-w, y + 0.4 + h, 0]], L, c, [0, 0, 1]); M.h.planoUV([[0, y + 0.4, -w], [0, y + 0.4, w], [0, y + 0.4 + h, w], [0, y + 0.4 + h, -w]], L, c, [1, 0, 0]); } M.h.planoUV([[-6, y + 0.06, 6], [6, y + 0.06, 6], [6, y + 0.06, -6], [-6, y + 0.06, -6]], L, [0.7, 0.24, 0.05]); } }   // fogo
      M.l.pop(); M.z.pop(); M.b.pop(); M.h.pop();
    }
  }
  const segDe = s => { let k = 0; while (k < TR.segS.length - 1 && TR.segS[k + 1] <= s) k++; return k; };
  function atualizar(s, tempo) {
    if (U && tempo != null) U.uT.value = tempo % 1000;
    const k0 = segDe(Math.max(0, s - CID.ATRAS)), k1 = segDe(s + CID.FRENTE);
    let montou = 0;
    for (let k = k0; k <= k1; k++) if (!pedacos.has(k) && montou < 1) { montarTrecho(k); montou++; }
    for (const [k, g] of pedacos) if (k < k0 - 1) { cena.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); pedacos.delete(k); }
  }
  const fr = s => { const i = Math.max(0, Math.min(TR.n - 2, Math.floor(s))), k = Math.max(0, Math.min(1, s - i)); return [TR.X[i] + (TR.X[i + 1] - TR.X[i]) * k, TR.Z[i] + (TR.Z[i + 1] - TR.Z[i]) * k, TR.TX[i], TR.TZ[i]]; };
  const embalo = s => { const i = Math.max(0, Math.min(TR.n - 2, Math.floor(s))), k = Math.max(0, Math.min(1, s - i)); return TR.DR[i] + (TR.DR[i + 1] - TR.DR[i]) * k; };
  const abre = s => embalo(s) * Math.min(EMBALO.ABRE, TR.HW[Math.max(0, Math.min(TR.n - 1, Math.floor(s)))] - 8);   // rua estreita abre menos, pra asa não entrar na parede
  for (let k = 0; k <= segDe(TR.S0 + CID.FRENTE); k++) montarTrecho(k);
  return {
    ...(novo ? { arte: 2, U } : {}), S0: TR.S0, ceu, atualizar, fr,
    ponto(s, x, d) { const [px, pz, tx, tz] = fr(s + d), e = abre(s + d); x += e; return [px - tz * x, pz + tx * x, Math.atan2(-tx, -tz) - (abre(s + d + 2) - abre(s + d - 2)) / 4]; },
    embalo, traj: TR,
    curvatura(s) { const [, , a, b] = fr(s - 6), [, , c, d] = fr(s + 6); return Math.atan2(a * d - b * c, a * c + b * d) / 12; },
    meia: s => TR.HW[Math.max(0, Math.min(TR.n - 1, Math.floor(s)))],
  };
}
export { Montador, hex, hh };
