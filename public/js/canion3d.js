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
const PALETAS = {
  canion: {
    CAMADAS: ['#b4562f', '#c0623a', '#cc7044', '#d98450', '#e09458', '#cc7246', '#b85c36', '#a84e2e', '#bc6038', '#c8693e'],
    AREIA: '#d9ae78', AREIA2: '#c89a64', MATO: ['#8a9a48', '#a8a050', '#6e8040'], PEDRA: ['#9a5a3a', '#b06a44', '#8a4e34'],
  },
  // fiorde (referência do Lucas): gelo azul em faixas largas, faixas de neve branca e veios de rocha escura
  fiorde: {
    CAMADAS: ['#4f9cc8', '#64acd4', '#7cbfe0', '#5aa4cc', '#e6f2f8', '#6fb4da', '#4a92c0', '#5c534c', '#86c6e4', '#3f88b8', '#72b8dc', '#544a44'],
    AREIA: '#f2f8fb', AREIA2: '#dcebf2', MATO: ['#234838', '#2c5644', '#1c3c30'], PEDRA: ['#f4fafc', '#e2f0f6', '#d2e8f2'],
  },
};
let CAMADAS, AREIA, AREIA2, MATO, PEDRA, FIO = false;
function usarPaleta(nome) {
  const P = PALETAS[nome]; FIO = nome === 'fiorde';
  CAMADAS = P.CAMADAS.map(hex); AREIA = hex(P.AREIA); AREIA2 = hex(P.AREIA2); MATO = P.MATO.map(hex); PEDRA = P.PEDRA.map(hex);
}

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
// padrão clássico de caustics (luz que a água projeta), calculado no próprio shader
const CAUSTICA_GLSL = `
float caustica(vec2 p, float t) {
  vec2 i = p; float c = 1.0, inten = 0.005;
  for (int n = 0; n < 4; n++) {
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
  }
  c /= 4.0; c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 1.0);
}
`;
// fiorde: água verde-petróleo funda, clara e rasa nas beiradas, espuma no pé do gelo
function texRioGelo(T) {
  const Wd = 256, Hd = 512, c = document.createElement('canvas'); c.width = Wd; c.height = Hd; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, Wd, 0);
  g.addColorStop(0, '#9fe0dc'); g.addColorStop(0.1, '#4fa9b0'); g.addColorStop(0.3, '#1f5f6e'); g.addColorStop(0.5, '#174c5c');
  g.addColorStop(0.7, '#1f5f6e'); g.addColorStop(0.9, '#4fa9b0'); g.addColorStop(1, '#9fe0dc');
  x.fillStyle = g; x.fillRect(0, 0, Wd, Hd);
  for (let i = 0; i < 700; i++) {
    const cx = hh(i, 1, 7) * Wd, cy = hh(i, 2, 7) * Hd, r = 6 + hh(i, 3, 7) * 10, a = hh(i, 4, 7) * 7, cl = hh(i, 5, 7) < 0.5;
    x.fillStyle = cl ? `rgba(170,240,240,${0.04 + hh(i, 6, 7) * 0.07})` : `rgba(0,20,35,${0.05 + hh(i, 6, 7) * 0.08})`;
    x.beginPath(); for (let k = 0; k < 3; k++) x.lineTo(cx + Math.cos(a + k * 2.1) * r, cy + Math.sin(a + k * 2.1) * r * 1.8); x.fill();
  }
  for (const lado of [0, 1]) for (let i = 0; i < 200; i++) {
    const d = Math.pow(hh(i, 11 + lado, 6), 2) * Wd * 0.08, px = lado ? Wd - d : d, py = hh(i, 13 + lado, 6) * Hd, r = 1.5 + hh(i, 15, 6) * 4;
    x.fillStyle = `rgba(255,255,255,${0.55 + hh(i, 16, 6) * 0.4})`; x.beginPath(); x.ellipse(px, py, r * 0.9, r * 2.4, 0, 0, 7); x.fill();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = 1000; return t;
}
// caustics: rede de linhas claras (células de luz que a água projeta no fundo), mais forte no raso das beiradas
function texCaustica(T) {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, N, N);
  const pts = []; for (let i = 0; i < 70; i++) pts.push([hh(i, 1, 33) * N, hh(i, 2, 33) * N]);
  const img = x.getImageData(0, 0, N, N), d = img.data;
  for (let y = 0; y < N; y++) for (let X = 0; X < N; X++) {
    let a = 1e9, b = 1e9;
    for (const [px, py] of pts) for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      const q = (X - px - ox) ** 2 + (y - py - oy) ** 2; if (q < a) { b = a; a = q; } else if (q < b) b = q;
    }
    const borda = Math.sqrt(b) - Math.sqrt(a), v = Math.max(0, 1 - borda / 2.2) ** 2.2;
    const lateral = Math.min(X, N - X) / N, raso = lateral < 0.22 ? 1 : Math.max(0.25, 1 - (lateral - 0.22) * 3.2);
    const k = Math.round(255 * v * raso), o = (y * N + X) * 4; d[o] = k * 0.8; d[o + 1] = k; d[o + 2] = k; d[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = 1000; return t;
}
// céu frio da manhã com montanhas nevadas
function texCeuGelo(T, sem) {
  const Wd = 2048, Hd = 256, c = document.createElement('canvas'); c.width = Wd; c.height = Hd; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, Hd); g.addColorStop(0, '#a9cfe6'); g.addColorStop(0.65, '#d6e9f2'); g.addColorStop(1, '#eef6f9');
  x.fillStyle = g; x.fillRect(0, 0, Wd, Hd);
  for (let camada = 0; camada < 2; camada++) {
    let px = -40;
    while (px < Wd) {
      const w = 120 + hh(px, camada, sem) * 220, h = 60 + camada * 30 + hh(px, camada + 4, sem) * 90, pico = px + w * (0.35 + hh(px, 6, sem) * 0.3);
      x.fillStyle = camada ? '#9fbccd' : '#c2d6e2';   // lado na sombra
      x.beginPath(); x.moveTo(px, Hd); x.lineTo(pico, Hd - h); x.lineTo(px + w, Hd); x.fill();
      x.fillStyle = camada ? '#dfeaf0' : '#f2f7fa';   // lado no sol
      x.beginPath(); x.moveTo(pico, Hd - h); x.lineTo(px + w, Hd); x.lineTo(pico + w * 0.08, Hd); x.fill();
      x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(pico, Hd - h); x.lineTo(pico - w * 0.1, Hd - h * 0.78); x.lineTo(pico + w * 0.12, Hd - h * 0.75); x.fill();
      px += w * (0.55 + hh(px, 8, sem) * 0.4);
    }
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = 1000; return t;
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

export function criar(T, cena, sem, G, minha, estilo = 'canion') {
  usarPaleta(estilo);
  const gelT = { value: 0 };
  const TR = gerarTrajeto(sem);
  // luz de fim de tarde: sol baixo e quente, sombras arroxeadas
  cena.add(new T.HemisphereLight(FIO ? 0xdcefff : 0xffe2bc, FIO ? 0x24485a : 0x5a3048, FIO ? 1.2 : 1.5));
  const sol = new T.DirectionalLight(FIO ? 0xfff2de : 0xffc489, FIO ? 1.9 : 3.2); sol.position.set(-90, FIO ? 55 : 70, 30); cena.add(sol); cena.add(sol.target);
  cena.background = new T.Color(FIO ? 0xd6e9f2 : 0xf4d4a4);
  const matRocha = minha(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: 2, ...(FIO ? { emissive: 0x06223a, emissiveIntensity: 0.35 } : {}) }));
  if (FIO) {
    matRocha.onBeforeCompile = sh => {
      sh.uniforms.uT = gelT; sh.uniforms.uG = { value: G };
      sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'uniform float uT; uniform float uG; varying vec3 vWP;\n' + CAUSTICA_GLSL + sh.fragmentShader.replace('#include <dithering_fragment>', `
        float alt = max(vWP.y - uG, 0.0), perto = exp(-alt * 0.09);
        float cz = caustica(vec2(vWP.x + vWP.z, vWP.y * 1.6 + vWP.z * 0.4) * 0.42, uT * 0.9);
        gl_FragColor.rgb += vec3(0.55, 0.92, 1.0) * cz * (0.06 + perto * 0.55);
        #include <dithering_fragment>`);
    };
    matRocha.customProgramCacheKey = () => 'gelo-parede';
  }
  const matLiso = minha(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: 2 }));
  const rio = minha(FIO ? texRioGelo(T) : texRio(T)), brilho = minha(FIO ? texCaustica(T) : texBrilho(T)); brilho.repeat.set(FIO ? 2 : 1, FIO ? 2.4 : 1.7);
  const matRio = minha(new T.MeshLambertMaterial({ map: rio, emissive: FIO ? 0xbff6ff : 0xfff0c8, emissiveMap: brilho, emissiveIntensity: FIO ? 0.3 : 0.7 }));
  // gelo transparente dos arcos: deixa ver através, borda clara (efeito Fresnel), brilho azul por dentro
  const matGelo = minha(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: 0.5, depthWrite: false, side: 2, emissive: 0x1a78b4, emissiveIntensity: 0.5 }));
  matGelo.onBeforeCompile = sh => {
    sh.uniforms.uT = gelT;
    sh.fragmentShader = 'uniform float uT;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `
      vec3 nV = normalize(normal), vV = normalize(vViewPosition);
      float fres = pow(1.0 - abs(dot(nV, vV)), 2.2);
      // borda clara e um "arco-íris" fininho nas quinas, como luz se dividindo no gelo
      vec3 iris = 0.5 + 0.5 * cos(6.2832 * (fres * 1.6 + vec3(0.0, 0.33, 0.67)));
      gl_FragColor.rgb += fres * vec3(0.75, 0.92, 1.0) * 1.1 + iris * smoothstep(0.55, 0.9, fres) * 0.25;
      // brilho que corre pelo gelo (luz passando por dentro)
      float faixa = smoothstep(0.92, 1.0, sin(dot(vViewPosition.xy, vec2(0.11, 0.07)) * 3.0 + uT * 1.7));
      gl_FragColor.rgb += faixa * vec3(0.6, 0.85, 1.0) * 0.35;
      gl_FragColor.a = clamp(mix(0.28, 0.92, fres) + faixa * 0.15, 0.0, 1.0);
      #include <dithering_fragment>`);
  };
  matGelo.customProgramCacheKey = () => 'gelo-rasante';
  const chao = new T.Mesh(minha(new T.PlaneGeometry(20000, 20000)), minha(new T.MeshLambertMaterial({ color: FIO ? 0x1a4654 : 0xc89a66 })));
  chao.rotation.x = -Math.PI / 2; chao.position.set(0, G - 0.05, 0); cena.add(chao);
  const ceu = new T.Mesh(minha(new T.CylinderGeometry(900, 900, 700, 48, 1, true)), minha(new T.MeshBasicMaterial({ map: minha(FIO ? texCeuGelo(T, sem % 777) : texCeu(T, sem % 777)), side: 1, depthWrite: false, toneMapped: false })));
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
    for (const f of F) M.quad(f.map(i => P[i]), f.map(i => typeof cor === 'function' ? cor(P[i][1], P[i]) : cor || corAlt(P[i][1], sR)));
  }
  // pinheiro escuro com a ponta nevada (fiorde)
  function pinheiro(M, x, y, z, sR) {
    const h = 3.5 + hh(sR, 1, 4) * 3, c = MATO[Math.floor(hh(sR, 5, 1) * MATO.length)], neve = AREIA;
    for (let t = 0; t < 3; t++) {
      const y0 = y + 0.6 + t * h * 0.27, y1 = y0 + h * 0.45, r = (1.5 - t * 0.38) * (h / 5);
      for (let k = 0; k < 4; k++) {
        const a0 = k * Math.PI / 2 + sR, a1 = a0 + Math.PI / 2;
        const p0 = [x + Math.cos(a0) * r, y0, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y0, z + Math.sin(a1) * r], top = [x, y1, z];
        M.quad([p0, p1, top, top], [c, c, t === 2 ? neve : c, t === 2 ? neve : c]);
      }
    }
    M.quad([[x - 0.25, y, z], [x + 0.25, y, z], [x + 0.25, y + 0.8, z], [x - 0.25, y + 0.8, z]], [hex('#4a3a30'), hex('#4a3a30'), hex('#4a3a30'), hex('#4a3a30')]);
  }
  // pingentes de gelo pendurados na beira de uma prateleira
  function pingentes(M, u0, u1, y, z, sR) {
    const n = Math.floor((u1 - u0) / 1.4);
    for (let i = 0; i < n; i++) {
      if (hh(sR, i, 41) < 0.35) continue;
      const u = u0 + (i + 0.5) * (u1 - u0) / n, w = 0.35 + hh(sR, i, 42) * 0.35, l = 1 + hh(sR, i, 43) * 3;
      const c1 = hex('#e6f6fd'), c2 = hex('#9fd6ee');
      M.quad([[u - w, y, z], [u + w, y, z], [u, y - l, z], [u, y - l, z]], [c1, c1, c2, c2]);
      M.quad([[u, y, z - w], [u, y, z + w], [u, y - l, z], [u, y - l, z]], [c1, c1, c2, c2]);
    }
  }
  function mato(M, x, y, z, sR) {
    if (FIO) return pinheiro(M, x, y, z, sR);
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
  const ROCHA_G = ['#4e4640', '#5c524a', '#433c37'].map(hex), NEVE_LADO = hex('#dbe9f1');
  const gradGelo = (y0, y1, sR) => {
    const b = [0.035, 0.22, 0.46], tA = [0.25, 0.62, 0.84], v = (hh(sR, 1, 61) - 0.5) * 0.18;   // luz linear (#3586b5 embaixo -> #8acfec em cima)
    return yy => { const t = Math.max(0, Math.min(1, (yy - y0) / (y1 - y0))); return [0, 1, 2].map(c => Math.max(0, (b[c] + (tA[c] - b[c]) * t ** 0.8) * (1 + v))); };
  };
  function colunaGelo(M, u0, u1, s, zIni, prof, alturaTot, sR, folgaOk, sL) {
    let y = G, ins = 0, i = 0;
    const face = (zf, zz) => s > 0 ? [zf + zz, zf + zz + prof] : [-(zf + zz) - prof, -(zf + zz)];
    while (y < G + alturaTot && i < 5) {
      const h = 16 + hh(sL, i, 11) * 12 + (hh(sR, i, 12) - 0.5) * 1.5, zf = zIni + ins;
      if (!folgaOk(u0, s * zf, u1)) break;
      // faixa de rocha escura na base do andar (não no primeiro, que nasce na água)
      let yb = y;
      if (i > 0) { const rb = 2.4 + hh(sL, i, 30) * 3 + (hh(sR, i, 31) - 0.5) * 0.8, [a, b] = face(zf, 0.4); rocha(M.r, u0, u1, y, y + rb, a, b, 0.6, sR * 3 + i, ROCHA_G[i % 3]); yb = y + rb * 0.85; }
      // corpo de gelo: 2-3 colunas verticais de cristal, cada uma um pouco mais pra frente ou pra trás
      const n = 2 + Math.floor(hh(sR, i, 32) * 2), cor = gradGelo(yb, y + h, sR * 7 + i);
      // veio de terra atravessando o gelo no meio do andar
      if (hh(sL, i, 36) < 0.55) { const ym = yb + h * (0.35 + hh(sL, i, 37) * 0.3), th = 0.8 + hh(sL, i, 38) * 1.6, [a, b] = face(zf, -0.25); rocha(M.r, u0, u1, ym, ym + th, a, b, 0.4, sR * 17 + i, ROCHA_G[(i + 1) % 3]); }
      for (let q = 0; q < n; q++) {
        const ua = u0 + (u1 - u0) * q / n, ub = u0 + (u1 - u0) * (q + 1) / n + 0.15, zz = (hh(sR, i * 7 + q, 33) - 0.5) * 2.2;
        const terra = hh(sR, i * 7 + q, 39) < 0.18;   // às vezes a coluna é de rocha/terra em vez de gelo
        const [a, b] = face(zf, zz + (terra ? 0.5 : 0)); rocha(M.r, ua, ub, yb, y + h + 0.3, a, b, 1.3, sR * 11 + i * 5 + q, terra ? ROCHA_G[(i + q) % 3] : cor);
      }
      // tampa de neve grossa, passando um pouco da beira, com pingentes embaixo
      const yt = y + h + 0.5, gro = 1.1 + hh(sL, i, 35) * 0.7, [a, b] = face(zf, -1.1);
      { const [a2, b2] = face(zf, -0.5); rocha(M.r, u0, u1, yt - 1.4, yt - 0.5, a2, b2, 0.3, sR * 19 + i, hex('#4a3e34')); }   // terra embaixo da neve
      rocha(M.l, u0 - 0.3, u1 + 0.3, yt - 0.7, yt + gro, a, b, 0.6, sR * 13 + i, (yy) => yy > yt + gro - 0.3 ? AREIA : NEVE_LADO);
      if (hh(sR, i, 19) < 0.7) pingentes(M.l, u0, u1, yt - 0.7, s * (zf - 0.85), sR * 5 + i);
      if (hh(sR, i, 14) < 0.35) mato(M.l, (u0 + u1) / 2 + (hh(sR, i, 15) - 0.5) * 4, yt + gro, s * (zf + 1.5 + hh(sR, i, 16) * 2), sR + i);
      y = yt + gro; ins += 2 + hh(sL, i, 13) * 4 + (hh(sR, i, 17) - 0.5) * 0.8; i++;
    }
    // cachoeira congelada escorrendo do alto
    if (hh(sR, 6, 19) < 0.1) {
      const um = (u0 + u1) / 2, wd = 1.6 + hh(sR, 7, 19) * 1.8, zf = s * (zIni - 0.6), n = 6;
      for (let q = 0; q < n; q++) {
        const ua = um - wd + q * 2 * wd / n, ub = ua + 2 * wd / n, ya = y - 1, yb2 = G + hh(sR, q, 20) * 2;
        const c1 = q % 2 ? hex('#eaf7fd') : hex('#c8e8f6'), c2 = q % 2 ? hex('#b4dff2') : hex('#8ccbe8');
        M.l.quad([[ua, yb2, zf], [ub, yb2, zf], [ub, ya, zf - s * 0.6], [ua, ya, zf - s * 0.6]], [c2, c2, c1, c1]);
      }
    }
    return y;
  }
  function coluna(M, u0, u1, s, zIni, prof, alturaTot, sR, folgaOk, sL) {
    if (FIO) return colunaGelo(M, u0, u1, s, zIni, prof, alturaTot, sR, folgaOk, sL);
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
        if (FIO && hh(sR, i, 19) < 0.55) pingentes(M.l, u0, u1, y + h, s * (zIni + ins - 0.15), sR * 5 + i);
        if (hh(sR, i, 14) < 0.45) mato(M.l, (u0 + u1) / 2 + (hh(sR, i, 15) - 0.5) * 3, y + h, s * (zIni + (ins + prox) / 2), sR + i);
      }
      y += h; ins = prox; i++;
    }
    // topo: areia + arbustos
    const zt0 = s > 0 ? zIni + ins : -(zIni + ins) - prof, zt1 = zt0 + prof;
    M.l.quad([[u0, y + 0.05, zt1], [u1, y + 0.05, zt1], [u1, y + 0.05, zt0], [u0, y + 0.05, zt0]], [AREIA, AREIA2, AREIA, AREIA2]);
    if (hh(sR, 3, 16) < 0.6) mato(M.l, (u0 + u1) / 2, y, s * (zIni + ins + 3), sR + 9);
    // cachoeira congelada escorrendo da parede (fiorde)
    if (FIO && hh(sR, 6, 19) < 0.09) {
      const um = (u0 + u1) / 2, wd = 1.6 + hh(sR, 7, 19) * 1.6, zf = s * (zIni - 0.4), n = 6;
      for (let q = 0; q < n; q++) {
        const ua = um - wd + q * 2 * wd / n, ub = ua + 2 * wd / n, ya = y - 1, yb = G + hh(sR, q, 20) * 2;
        const c1 = q % 2 ? hex('#eaf7fd') : hex('#c8e8f6'), c2 = q % 2 ? hex('#b4dff2') : hex('#8ccbe8');
        M.l.quad([[ua, yb, zf], [ub, yb, zf], [ub, ya, zf - s * 0.6], [ua, ya, zf - s * 0.6]], [c2, c2, c1, c1]);
      }
    }
    // torre de pedra lá atrás, de vez em quando
    if (hh(sR, 4, 17) < 0.12) { const zz = s * (zIni + ins + prof * 0.6); rocha(M.r, u0 + 1, u0 + 5, y, y + 16 + hh(sR, 5, 18) * 22, zz - 2.5, zz + 2.5, 1, sR + 77); }
    return y;
  }
  // arco de gelo: uma fita grossa e curva de parede a parede (como na referência), facetada, transparente,
  // com neve só em parte do topo e rachaduras brancas por dentro
  function arcoGelo(M, u, meia, alto, k) {
    const zm = meia + 9, N = 18, sec = [];
    for (let i = 0; i <= N; i++) {
      const z = -zm + 2 * zm * i / N, t = z / zm, fora = Math.max(0, (Math.abs(z) - meia) / (zm - meia)), j = (hh(k, i, 51) - 0.5) * 0.7;
      let yb, yt;
      if (alto) { yb = G + ARCO.BAIXO_ALTO + 4.5 * (1 - t * t) - fora * fora * 16 + j; yt = yb + 3.4 + 2.2 * t * t + (hh(k, i, 52) - 0.5) * 0.6; }
      else { yt = G + ARCO.TOPO_BAIXO - 1.2 + 1.4 * t * t + j * 0.4; yb = G + 3 + 3.5 * (1 - t * t) - fora * 6 + j; }
      const du = 3.6 + 1.2 * t * t + (hh(k, i, 53) - 0.5) * 0.5;
      sec.push({ z, yb: Math.max(G - 0.5, yb), yt, du });
    }
    const cT = hex('#c6ecfb'), cB = hex('#3f96d0'), cF = hex('#78c2ea'), cF2 = hex('#5aaee0'), cM = hex('#9ad8f4');
    // seção lapidada de 6 lados (q = pra frente/trás, v = 0 barriga .. 1 topo), cada uma um pouco torta
    const PERF = [[-1, 0.32], [-0.45, 0], [0.5, 0], [1, 0.36], [0.62, 1], [-0.55, 1]], CORF = [cF2, cB, cF2, cM, cT, cF];
    const pontos = sec.map((S, i) => PERF.map(([q, v], m) => {
      const jq = (hh(k * 3 + i, m, 57) - 0.5) * 0.45, jv = (hh(k * 3 + i, m, 58) - 0.5) * 0.3;
      return [u + (q + jq) * S.du, S.yb + Math.max(0, Math.min(1, v + jv)) * (S.yt - S.yb), S.z + (hh(k * 3 + i, m, 59) - 0.5) * 1.4];
    }));
    for (let i = 0; i < N; i++) {
      const a = pontos[i], b = pontos[i + 1];
      for (let m = 0; m < 6; m++) { const m2 = (m + 1) % 6, c = CORF[m]; M.g.quad([a[m], a[m2], b[m2], b[m]], [c, c, c, c]); }
      // neve em parte do topo
      if (hh(k, i, 54) < 0.5) { const nv = AREIA, up = p => [p[0], p[1] + 0.35, p[2]]; M.l.quad([up(a[5]), up(a[4]), up(b[4]), up(b[5])], [nv, nv, nv, nv]); }
    }
    // lascas: pontas de gelo saindo da superfície do arco
    for (let c = 0; c < 14; c++) {
      const i = 1 + Math.floor(hh(k, c, 60) * (N - 2)), m = Math.floor(hh(k, c, 61) * 6), a = pontos[i], b = pontos[i + 1], m2 = (m + 1) % 6;
      const ctr = [0, 1, 2].map(e => (a[m][e] + a[m2][e] + b[m][e] + b[m2][e]) / 4), mid = [0, 1, 2].map(e => (a[m][e] + a[m2][e] + b[m][e] + b[m2][e] + a[(m + 3) % 6][e] + b[(m + 3) % 6][e]) / 6);
      const dir = [0, 1, 2].map(e => ctr[e] - mid[e]), l = Math.hypot(...dir) || 1, sz = 0.6 + hh(k, c, 62) * 1.1, ponta = ctr.map((v, e) => v + dir[e] / l * sz * 1.6);
      const base = [0, 1, 2].map(q => { const ang = q * 2.1 + hh(k, c, 63) * 3; return [ctr[0] + Math.cos(ang) * sz, ctr[1] + Math.sin(ang) * sz * 0.6, ctr[2] + Math.sin(ang + 1) * sz]; });
      for (let q = 0; q < 3; q++) M.g.quad([base[q], base[(q + 1) % 3], ponta, ponta], [cM, cM, cT, cT]);
    }
    // rachaduras brancas e bolhas presas dentro do gelo
    const branco = [1, 1, 1];
    for (let c = 0; c < 5; c++) {
      const i = 2 + Math.floor(hh(k, c, 55) * (N - 4)), a = sec[i], b = sec[i + 1], ym = (a.yb + a.yt) / 2, l = 0.6 + hh(k, c, 56) * 1.2;   // (só a forma; a cor branca dá a rachadura)
      M.g.quad([[u - 1.5, ym - l, a.z], [u + 1.2, ym - l * 0.4, b.z], [u + 0.8, ym + l, b.z], [u - 1.2, ym + l * 0.5, a.z]], [branco, branco, branco, branco]);
    }
  }
  const pedacos = new Map();
  function montarTrecho(k) {
    const M = { r: Montador(), l: Montador(), a: Montador(), g: Montador() };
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
        const w = Math.min(len - u + 4, FIO ? 11 + hh(sR, 1, 1) * 10 : 6 + hh(sR, 1, 1) * 8), margem = FIO ? 0.5 + hh(sR, 2, 1) * 2.5 : 1 + hh(sR, 2, 1) * 4;
        const okF = (a, z, b) => Math.min(fl(a, z), fl(b, z), fl((a + b) / 2, z)) > -0.5 && Math.min(fl(a, z + s * 14), fl(b, z + s * 14)) > 1;
        coluna(M, u - 0.6, u + w + 0.6, s, FIO ? meia + 1 + (hh(sR, 2, 1) - 0.5) * 1.2 : meia + margem, 16 + hh(sR, 3, 1) * 8, FIO ? 60 + hh(k * 2 + s, 4, 1) * 30 + (hh(sR, 4, 1) - 0.5) * 8 : 42 + hh(sR, 4, 1) * 50, sR, okF, k * 2 + (s > 0 ? 1 : 0) + sem % 501);
        u += w;
      }
    }
    // pedras no rio e na margem
    for (let i = 0; i < 6; i++) {
      const sR = k * 17 + i + sem % 89, u = hh(sR, 1, 2) * len, s = hh(sR, 2, 2) < 0.5 ? -1 : 1, z = s * (meia * (0.45 + hh(sR, 3, 2) * 0.6)), r = 1.2 + hh(sR, 4, 2) * 3.5;
      if (fl(u, z) <= -meia * 0.7) continue;
      if (FIO) {   // placa de gelo boiando: tampa branca de 6 lados, beirada azul
        const rr = r * 0.9, top = G + 0.5, cT = PEDRA[Math.floor(hh(sR, 6, 2) * 3)], cL = hex('#8fcbe6'), a0 = hh(sR, 7, 2) * 3;
        const P6 = []; for (let q = 0; q < 6; q++) { const a = a0 + q * Math.PI / 3, rq = rr * (0.8 + hh(sR, q, 8) * 0.35); P6.push([u + Math.cos(a) * rq, z + Math.sin(a) * rq]); }
        for (let q = 0; q < 6; q++) { const A6 = P6[q], B6 = P6[(q + 1) % 6]; M.l.quad([[A6[0], G - 0.2, A6[1]], [B6[0], G - 0.2, B6[1]], [B6[0], top, B6[1]], [A6[0], top, A6[1]]], [cL, cL, cT, cT]); }
        for (let q = 1; q < 5; q++) M.l.quad([[u, top, z], [P6[q][0], top, P6[q][1]], [P6[q + 1][0], top, P6[q + 1][1]], [P6[q + 1][0], top, P6[q + 1][1]]], [cT, cT, cT, cT]);
        M.l.quad([[u, top, z], [P6[5][0], top, P6[5][1]], [P6[0][0], top, P6[0][1]], [P6[0][0], top, P6[0][1]]], [cT, cT, cT, cT]);
        M.l.quad([[u, top, z], [P6[0][0], top, P6[0][1]], [P6[1][0], top, P6[1][1]], [P6[1][0], top, P6[1][1]]], [cT, cT, cT, cT]);
      } else rocha(M.r, u - r, u + r, G - 0.5, G + r * (0.6 + hh(sR, 5, 2) * 0.8), z - r * 0.8, z + r * 0.8, r * 0.35, sR, PEDRA[Math.floor(hh(sR, 6, 2) * 3)]);
    }
    // margens de areia (faixas entre o rio e a parede)
    for (const s of [-1, 1]) { const z0 = s * meia * (FIO ? 0.9 : 0.76), z1 = s * (meia + 3); M.l.quad([[0, G + 0.08, Math.max(z0, z1)], [len, G + 0.08, Math.max(z0, z1)], [len, G + 0.08, Math.min(z0, z1)], [0, G + 0.08, Math.min(z0, z1)]], [AREIA, AREIA2, AREIA, AREIA2]); }
    // arco de pedra que é obstáculo (alto: passa por baixo; baixo: ponte rente à água, passa por cima)
    for (const o of TR.obst) {
      if (o.k !== k) continue;
      if (FIO) { arcoGelo(M, o.u, meia, o.tipo === 'alto', k); continue; }
      const u = o.u, zm = meia + 10, alto = o.tipo === 'alto';
      for (let i = 0; i < 13; i++) {
        const z0 = -zm + i * (2 * zm / 13), z1 = z0 + 2 * zm / 13 + 0.8, zc = (z0 + z1) / 2, borda = Math.max(0, (Math.abs(zc) - meia) / 10);
        // alto: barriga reta em cima do corredor e descendo nas paredes; baixo: tabuleiro com pilares nas pontas
        const yb = alto ? G + ARCO.BAIXO_ALTO - borda * 10 : G + 2.5 - borda * 3, yt = alto ? G + ARCO.BAIXO_ALTO + 7 + (1 - borda) * 2 + hh(k, i, 3) * 2 : G + ARCO.TOPO_BAIXO + hh(k, i, 4) * 0.8;
        if (FIO) {   // gelo transparente: blocos facetados em tons de azul, pingentes embaixo do arco alto
          const tons = ['#6cc0ea', '#48a6dc', '#8ad2f2', '#3a8ecc'].map(hex);
          rocha(M.g, u - 4.5, u + 4.5, Math.max(G - 0.3, yb), yt, z0, z1, 0.8, k * 7 + i, tons[Math.floor(hh(k, i, 9) * 4)]);
        } else estratos(M.r, u - 4.5, u + 4.5, Math.max(G, yb), yt, z0, z1, k * 7 + i, 1);
        M.l.quad([[u - 4.5, yt + 0.05, z1], [u + 4.5, yt + 0.05, z1], [u + 4.5, yt + 0.05, z0], [u - 4.5, yt + 0.05, z0]], [AREIA, AREIA, AREIA2, AREIA2]);
        if (hh(k, i, 5) < 0.3) mato(M.l, u + (hh(k, i, 6) - 0.5) * 6, yt, zc, k * 31 + i);
      }
    }
    // rio: faixa contínua seguindo o trajeto (pega a curva também)
    const s0 = TR.segS[k], s1 = Math.min(TR.n - 2, (TR.segS[k + 1] || TR.n) + 2);
    for (let s = s0; s < s1; s += 3) {
      const a = Math.floor(s), b = Math.min(TR.n - 1, a + 3), wa = TR.HW[a] * (FIO ? 0.93 : 0.8), wb = TR.HW[b] * (FIO ? 0.93 : 0.8);
      const pa = [TR.X[a], TR.Z[a]], pb = [TR.X[b], TR.Z[b]], na = [-TR.TZ[a], TR.TX[a]], nb = [-TR.TZ[b], TR.TX[b]];
      M.a.quadMundo([[pa[0] - na[0] * wa, G + 0.15, pa[1] - na[1] * wa], [pa[0] + na[0] * wa, G + 0.15, pa[1] + na[1] * wa], [pb[0] + nb[0] * wb, G + 0.15, pb[1] + nb[1] * wb], [pb[0] - nb[0] * wb, G + 0.15, pb[1] - nb[1] * wb]], [[0, a / 46], [1, a / 46], [1, b / 46], [0, b / 46]]);
    }
    const g = new T.Group();
    const por = (m, mat) => { if (!m.vazio()) g.add(new T.Mesh(minha(m.geo(T)), mat)); };
    por(M.r, matRocha); por(M.l, matLiso); por(M.a, matRio); por(M.g, matGelo); g.children.forEach(o => { if (o.material === matGelo) o.renderOrder = 5; });
    cena.add(g); pedacos.set(k, g);
  }
  const segDe = s => { let k = 0; while (k < TR.segS.length - 1 && TR.segS[k + 1] <= s) k++; return k; };
  function atualizar(s, tempo) {
    const k0 = segDe(Math.max(0, s - CAN.ATRAS)), k1 = segDe(s + CAN.FRENTE);
    let montou = 0;
    for (let k = k0; k <= k1; k++) if (!pedacos.has(k) && montou < 1) { montarTrecho(k); montou++; }
    for (const [k, g] of pedacos) if (k < k0 - 1) { cena.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); pedacos.delete(k); }
    if (tempo != null) { gelT.value = tempo; rio.offset.y = -tempo * 0.55; brilho.offset.y = -tempo * 0.95; brilho.offset.x = Math.sin(tempo * 0.7) * 0.03; }   // a água corre (os brilhos em outro ritmo, cintilando)
  }
  const fr = s => { const i = Math.max(0, Math.min(TR.n - 2, Math.floor(s))), k = Math.max(0, Math.min(1, s - i)); return [TR.X[i] + (TR.X[i + 1] - TR.X[i]) * k, TR.Z[i] + (TR.Z[i + 1] - TR.Z[i]) * k, TR.TX[i], TR.TZ[i]]; };
  for (let k = 0; k <= segDe(TR.S0 + CAN.FRENTE); k++) montarTrecho(k);
  const meia = s => TR.HW[Math.max(0, Math.min(TR.n - 1, Math.floor(s)))];
  return {
    tipo: FIO ? 'fiorde' : 'canion', S0: TR.S0, obst: TR.obst,
    // teto da câmera perto de um arco alto (ela mergulha junto pra passar por baixo)
    tetoCam(s) { let t = 1e9; for (const o of TR.obst) { if (o.tipo !== 'alto') continue; const d = Math.abs(s - o.s); if (d < 22) t = Math.min(t, G + ARCO.BAIXO_ALTO - 3.2 + Math.max(0, d - 8) * 2.6); } return t; }, ceu, atualizar, fr, meia,
    parede: s => meia(s) + 2,
    ponto(s, x, d) { const [px, pz, tx, tz] = fr(s + d); return [px - tz * x, pz + tx * x, Math.atan2(-tx, -tz)]; },
    curvatura(s) { const [, , a, b] = fr(s - 6), [, , c, d] = fr(s + 6); return Math.atan2(a * d - b * c, a * c + b * d) / 12; },
    cam: { VEL: 115, CAM_ANG: 19, CAM_ALT: 17, CAM_DIST: 32, DIST_CHEFE: 82, CAM_FOV: 66 },
    luzChefe: 260,
  };
}
export { gerarTrajeto };
