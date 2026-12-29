// Rasante — toda a arte em pixel art, desenhada por código (nada de imagem baixada).
// Inspiração de clima: jatos 16-bit voando baixo sobre ilhas, cânions e fiordes.

// ---------- utilidades ----------
export function hash2(x, y, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, s, oct = 4) {
  let t = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { t += a * vnoise(x * f, y * f, s + i * 17); n += a; a *= 0.5; f *= 2.03; }
  return t / n;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - 0.47);
const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export function tela(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; }

// ---------- paleta ----------
export const COR = {
  k: '#14161c', d: '#2b2f3a', g: '#4a5060', l: '#7a8294', s: '#b9c0cc', w: '#f3ead8',
  o: '#ff6a1a', y: '#ffb347', c: '#7fe3ff', C: '#2f8fd8', r: '#e8344e', R: '#8f1d2c',
  e: '#55603a', f: '#86955a', F: '#b5c27a', b: '#5a3a24', B: '#8a5a34', n: '#0b1226',
};
// cor principal de cada jogador (o laranja é o clássico)
export const TIMES = [
  { nome: 'laranja', o: '#ff6a1a', y: '#ffb347' },
  { nome: 'azul', o: '#2f9bff', y: '#8fd3ff' },
  { nome: 'amarelo', o: '#f2c21b', y: '#fff08a' },
  { nome: 'rosa', o: '#ff4f8b', y: '#ffb0cc' },
];

// sprite a partir de texto; com espelho, cada linha é a metade esquerda + coluna do meio
function sprite(linhas, troca = {}, espelho = true) {
  const rows = linhas.map(l => espelho ? l + [...l.slice(0, -1)].reverse().join('') : l);
  const w = Math.max(...rows.map(r => r.length)), h = rows.length;
  const [c, x] = tela(w, h);
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.' || ch === ' ') return;
    x.fillStyle = troca[ch] || COR[ch] || '#f0f';
    x.fillRect(i, j, 1, 1);
  }));
  return c;
}
function pintar(img, cor) {
  const [c, x] = tela(img.width, img.height);
  x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = cor; x.fillRect(0, 0, c.width, c.height);
  if (img.lw) { c.lw = img.lw; c.lh = img.lh; }
  return c;
}
// ---------- alisamento automático (Scale2x duas vezes = 4x): arredonda as escadinhas dos pixels ----------
function scale2x(src) {
  const w = src.width, h = src.height, sx = src.getContext('2d').getImageData(0, 0, w, h).data;
  const [c, x] = tela(w * 2, h * 2), out = x.createImageData(w * 2, h * 2), o = out.data;
  const px = (i, j) => { i = i < 0 ? 0 : i >= w ? w - 1 : i; j = j < 0 ? 0 : j >= h ? h - 1 : j; const p = (j * w + i) * 4; return (sx[p] << 24 | sx[p + 1] << 16 | sx[p + 2] << 8 | sx[p + 3]) >>> 0; };
  const put = (i, j, v) => { const p = (j * w * 2 + i) * 4; o[p] = v >>> 24; o[p + 1] = (v >>> 16) & 255; o[p + 2] = (v >>> 8) & 255; o[p + 3] = v & 255; };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const P = px(i, j), A = px(i, j - 1), B = px(i + 1, j), C = px(i - 1, j), D = px(i, j + 1);
    put(2 * i, 2 * j, C === A && C !== D && A !== B ? A : P);
    put(2 * i + 1, 2 * j, A === B && A !== C && B !== D ? B : P);
    put(2 * i, 2 * j + 1, D === C && D !== B && C !== A ? C : P);
    put(2 * i + 1, 2 * j + 1, B === D && B !== A && D !== C ? D : P);
  }
  x.putImageData(out, 0, 0); return c;
}
export function suavizar(c) {
  if (!c || c.lw || !c.getContext) return c;
  const o = scale2x(scale2x(c)); o.lw = c.width; o.lh = c.height; return o;
}
export function suavizarTudo(v) {
  if (v instanceof HTMLCanvasElement) return suavizar(v);
  if (Array.isArray(v)) return v.map(suavizarTudo);
  if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = suavizarTudo(v[k]); return o; }
  return v;
}
export const LW = img => img.lw || img.width, LH = img => img.lh || img.height;
// versão rápida, pra cena animada do porta-aviões: alisa um canvas inteiro a cada quadro (4x)
const buf = {};
function s2x(src32, w, h, dst32) {
  const W2 = w * 2;
  for (let j = 0; j < h; j++) {
    const jm = j > 0 ? j - 1 : 0, jp = j < h - 1 ? j + 1 : h - 1;
    for (let i = 0; i < w; i++) {
      const im = i > 0 ? i - 1 : 0, ip = i < w - 1 ? i + 1 : w - 1;
      const P = src32[j * w + i], A = src32[jm * w + i], B = src32[j * w + ip], C = src32[j * w + im], D = src32[jp * w + i];
      const o = (2 * j) * W2 + 2 * i;
      dst32[o] = C === A && C !== D && A !== B ? A : P;
      dst32[o + 1] = A === B && A !== C && B !== D ? B : P;
      dst32[o + W2] = D === C && D !== B && C !== A ? C : P;
      dst32[o + W2 + 1] = B === D && B !== A && D !== C ? D : P;
    }
  }
}
export function alisarCena(src, dstCtx) {
  const w = src.width, h = src.height, k = w + 'x' + h;
  if (!buf[k]) buf[k] = { m: new Uint32Array(w * h * 4), f: new ImageData(w * 4, h * 4) };
  const s32 = new Uint32Array(src.getContext('2d').getImageData(0, 0, w, h).data.buffer);
  const B = buf[k], f32 = new Uint32Array(B.f.data.buffer);
  s2x(s32, w, h, B.m); s2x(B.m, w * 2, h * 2, f32);
  dstCtx.putImageData(B.f, 0, 0);
}

// ---------- jato do jogador (preto com faixa colorida, nariz pra cima) ----------
const JATO = [
  '........k',
  '.......kw',
  '.......kg',
  '......kgc',
  '......kcc',
  '......kgc',
  '......kdg',
  '.....kddo',
  '....kddgo',
  '...kddggo',
  '..kydgggo',
  '.kyodgggo',
  'kyoodddgo',
  'kkkkkddgo',
  '.....kdgo',
  '....kddgg',
  '...kyddkk',
  '...kook..',
  '....kk...',
];
export function jatos() {
  return TIMES.map(t => {
    const img = sprite(JATO, { o: t.o, y: t.y });
    return { img, flash: pintar(img, '#ffffff'), sombra: pintar(img, '#000000') };
  });
}

// ---------- inimigos (nariz pra baixo) ----------
const CACA = [
  '...kk.',
  '...kek',
  '....ke',
  'kkkkke',
  'kfeeee',
  'kffeee',
  '.kkkke',
  '....ke',
  '....kr',
  '....kr',
  '.....k',
];
const HELI = [
  '.....k',
  '.....d',
  '.....d',
  '...kkd',
  '.....d',
  '.....d',
  '....kd',
  '...kde',
  '..kdee',
  '..kdef',
  '..kdef',
  '..kdec',
  '...kcc',
  '....kc',
  '.....k',
];
const BOMB = [
  '............k',
  '...........kd',
  '.......kkkkkd',
  '.......kddddd',
  '...........ke',
  '...........ke',
  '...........ke',
  'kkkkkkkkkkkee',
  'kfffffffffeee',
  'kffkkfffffeef',
  '.kkddkkkkkeef',
  '...kk.....kef',
  '..........kef',
  '..........kee',
  '..........kee',
  '...........kr',
  '...........kr',
  '............k',
];
const PORT = [ // "portador": vermelho, larga item quando cai
  '...kk.',
  '...krk',
  '....kr',
  'kkkkkr',
  'kyrrrr',
  'kyyrrr',
  '.kkkkr',
  '....kr',
  '....kc',
  '....kc',
  '.....k',
];
const TANQ = [
  '.kkkkk',
  'kbBBBB',
  'kbkkkk',
  'kbkeee',
  'kbkeff',
  'kbkeff',
  'kbkeee',
  'kbkkkk',
  'kbBBBB',
  '.kkkkk',
];
const BARCO = [
  '...k',
  '..ks',
  '..ks',
  '.ksl',
  '.ksl',
  'kslg',
  'kslg',
  'kslg',
  'kslk',
  'ksld',
  'ksld',
  'kslg',
  'kslg',
  'ksll',
  'kssl',
  '.kss',
  '..kk',
];
function kit(linhas, troca) { const img = sprite(linhas, troca); return { img, flash: pintar(img, '#ffffff'), sombra: pintar(img, '#000000') }; }
export function inimigos() {
  return {
    caca: kit(CACA), heli: kit(HELI), bomb: kit(BOMB), port: kit(PORT),
    tanq: kit(TANQ), barco: kit(BARCO), chefe: kit(CHEFE_LINHAS()),
  };
}
// fortaleza voadora do chefão (47 de largura, nariz pra baixo, 4 motores)
const CHEFE = [
  '...................kkkkk',
  '..............kkkkkdddgg',
  '..........kkkkddddddgglg',
  '.........kgggggggggggllg',
  '.........kkkkkkkkkkdglls',
  '...................kdgls',
  '...................kdgls',
  '...................kdgls',
  '..................kddgls',
  '..................kdggls',
  'kk................kdggls',
  'krkkkk............kdggls',
  'kRrggdkkkkk.......kdggls',
  '.kgggggggggkkkkk..kdggls',
  '.kdgggkgggggggggkkkdggls',
  '..kdgkokgggkokggggggggls',
  '..kdgkdkgggkdkgggggggggs',
  '...kdkdkdddkdkddddddgggs',
  '...kkkdkkkkkdkkkkkkddggs',
  '.....kdk...kdk....kddggs',
  '.....kgk...kgk....kdggls',
  '.....kgk...kgk....kdggls',
  '.....klk...klk....kdggls',
  '......k.....k.....kdgrrs',
  '..................kdgrrs',
  '..................kdggls',
  '..................kdggls',
  '..................kdggls',
  '...................kdgcc',
  '...................kdccc',
  '....................kdcc',
  '.....................kkk',
];
function CHEFE_LINHAS() { return CHEFE; }

// ---------- tiros ----------
export function tiros() {
  const bolinha = (c1, c2) => sprite(['.kk', 'k' + c1 + c1, 'k' + c1 + c2], { 1: c1, 2: c2 });
  const inim = sprite(['.kk.', 'krrk', 'krwk', '.kk.'].map(l => l), { }, false);
  const inim2 = (() => { const [c, x] = tela(6, 6); x.fillStyle = '#14161c'; x.fillRect(1, 0, 4, 6); x.fillRect(0, 1, 6, 4); x.fillStyle = '#ff3b6b'; x.fillRect(1, 1, 4, 4); x.fillStyle = '#ffd0dc'; x.fillRect(2, 2, 2, 2); return c; })();
  const leque = (() => { const [c, x] = tela(3, 6); x.fillStyle = '#ff6a1a'; x.fillRect(0, 1, 3, 5); x.fillStyle = '#fff08a'; x.fillRect(1, 0, 1, 5); return c; })();
  const missil = (() => { const [c, x] = tela(3, 7); x.fillStyle = '#14161c'; x.fillRect(0, 1, 3, 5); x.fillStyle = '#7dff8a'; x.fillRect(1, 0, 1, 6); x.fillStyle = '#ffffff'; x.fillRect(1, 0, 1, 1); return c; })();
  return { inim: inim2, inimP: inim, leque, missil, bolinha };
}

// ---------- itens ----------
export const ITENS = {
  laranja: { cor: '#ff6a1a', claro: '#ffd27a', letra: 'L' },
  azul: { cor: '#2f9bff', claro: '#bfe6ff', letra: 'Z' },
  verde: { cor: '#2fbf5a', claro: '#b6ffc8', letra: 'M' },
  raio: { cor: '#e0b800', claro: '#fff27a', letra: 'R' },
  chama: { cor: '#a8330f', claro: '#ffd9a8', letra: 'C' },
  bumerangue: { cor: '#0a86a8', claro: '#8ff2ff', letra: 'U' },
  ricochete: { cor: '#9a6a1c', claro: '#ffd98a', letra: 'Q' },
  elo: { cor: '#7484b8', claro: '#e6ecff', letra: 'E' },
  bomba: { cor: '#e8344e', claro: '#ffc0c8', letra: 'B' },
  vida: { cor: '#f2c21b', claro: '#fff6b0', letra: '+' },
  escudo: { cor: '#18c2e8', claro: '#bff3ff', letra: 'S' },
  ala: { cor: '#14b8a6', claro: '#a7f3e8', letra: 'A' },
  furia: { cor: '#ff3d7f', claro: '#ffc2d6', letra: 'F' },
};
const LETRAS = {
  L: ['1..', '1..', '1..', '1..', '111'],
  Z: ['111', '..1', '.1.', '1..', '111'],
  M: ['1.1', '111', '111', '1.1', '1.1'],
  B: ['11.', '1.1', '11.', '1.1', '11.'],
  '+': ['...', '.1.', '111', '.1.', '...'],
  S: ['111', '1..', '111', '..1', '111'],
  A: ['.1.', '1.1', '111', '1.1', '1.1'],
  F: ['111', '1..', '11.', '1..', '1..'],
  R: ['11.', '1.1', '11.', '1.1', '1.1'],
  C: ['111', '1..', '1..', '1..', '111'],
  U: ['1.1', '1.1', '1.1', '1.1', '111'],
  Q: ['111', '1.1', '1.1', '111', '..1'],
  E: ['111', '1..', '11.', '1..', '111'],
};
export function itens() {
  const o = {};
  for (const [k, v] of Object.entries(ITENS)) {
    const [c, x] = tela(11, 11);
    x.fillStyle = '#14161c'; x.fillRect(2, 0, 7, 11); x.fillRect(0, 2, 11, 7); x.fillRect(1, 1, 9, 9);
    x.fillStyle = v.cor; x.fillRect(2, 1, 7, 9); x.fillRect(1, 2, 9, 7);
    x.fillStyle = v.claro; x.fillRect(2, 2, 2, 1); x.fillRect(2, 2, 1, 2);
    x.fillStyle = '#ffffff';
    LETRAS[v.letra].forEach((l, j) => [...l].forEach((ch, i) => { if (ch === '1') x.fillRect(4 + i, 3 + j, 1, 1); }));
    o[k] = c;
  }
  return o;
}

// ---------- explosões (quadros prontos, com pontilhado) ----------
export function explosoes() {
  const Q = [];
  const N = 10, T = 32;
  const fogo = ['#ffffff', '#fff3a8', '#ffc23a', '#ff7a1a', '#d8361f', '#6b2a24', '#3a3a44'].map(rgb);
  for (let f = 0; f < N; f++) {
    const [c, x] = tela(T, T);
    const id = x.createImageData(T, T);
    const r = 3 + f * 1.45, buraco = f > 5 ? (f - 5) * 2.2 : 0;
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
      const dx = i - T / 2 + 0.5, dy = j - T / 2 + 0.5;
      const ang = Math.atan2(dy, dx);
      const rr = r * (0.82 + 0.28 * fbm(Math.cos(ang) * 2 + 3, Math.sin(ang) * 2 + 3, f * 7 + 1, 2));
      const d = Math.hypot(dx, dy);
      if (d > rr || d < buraco) continue;
      let k = (d / rr) * 2.2 + f * 0.48 + bayer(i, j) * 1.1;
      k = Math.max(0, Math.min(fogo.length - 1, Math.round(k)));
      if (f >= 8 && bayer(i, j) > 0.1) continue;
      const p = (j * T + i) * 4, cc = fogo[k];
      id.data[p] = cc[0]; id.data[p + 1] = cc[1]; id.data[p + 2] = cc[2]; id.data[p + 3] = 255;
    }
    x.putImageData(id, 0, 0);
    Q.push(c);
  }
  return Q;
}
export function cratera() {
  const [c, x] = tela(56, 48);
  const g = x.createRadialGradient(27, 23, 2, 28, 24, 26);
  g.addColorStop(0, 'rgba(18,14,12,.95)'); g.addColorStop(0.45, 'rgba(40,30,24,.85)'); g.addColorStop(0.8, 'rgba(80,62,44,.45)'); g.addColorStop(1, 'rgba(80,62,44,0)');
  x.fillStyle = g; x.beginPath(); x.ellipse(28, 24, 27, 23, 0, 0, 6.283); x.fill();
  c.lw = 14; c.lh = 12; return c;
}

// ---------- terreno ----------
// três paisagens: ilhas tropicais, cânion e fiorde gelado
export const TEMAS = [
  {
    nome: 'Arquipélago',
    agua: ['#071f5e', '#0a2f84', '#0e43a8', '#1b5fc6', '#2f80dc', '#58a8ee'],
    espuma: '#d8f3ff',
    bandas: [ // [altura mínima, cores escuro→claro]
      [0.535, ['#c8ad6c', '#e2cc8c', '#f2e2ad']],  // areia
      [0.56, ['#2f7a2e', '#46a03a', '#6cc24a']],   // grama
      [0.66, ['#1d4f22', '#2a6b2c', '#3f8f35']],   // mata
      [0.76, ['#5c5a52', '#7d7a6e', '#a29e8e']],   // pedra
    ],
    mar: 0.5, fundo: 0.43, sujeira: '#4fb04a',
  },
  {
    nome: 'Cânion',
    agua: ['#0b3a6e', '#0f4f8c', '#1665a6', '#2a80bf', '#4a9fd4', '#7cc3ea'],
    espuma: '#cfeaf2',
    bandas: [
      [0.43, ['#9c6a3e', '#c28a52', '#dca86c']],
      [0.5, ['#a04c2a', '#c8653a', '#e0854e']],
      [0.62, ['#7a3a22', '#a24f2e', '#c86a3c']],
      [0.72, ['#d08a4a', '#e8a860', '#f6c886']],
    ],
    mar: 0.4, fundo: 0.33, sujeira: '#e09a58',
  },
  {
    nome: 'Fiorde',
    agua: ['#061a2e', '#0a2846', '#0f3a5e', '#1a5076', '#2d6a8e', '#5a92b0'],
    espuma: '#e6f2f8',
    bandas: [
      [0.53, ['#4a4e56', '#666b74', '#878d96']],
      [0.57, ['#22402c', '#2f5a3a', '#44754c']],
      [0.67, ['#4c535e', '#6a727e', '#8e96a2']],
      [0.75, ['#b8c4d0', '#dce5ee', '#ffffff']],
    ],
    mar: 0.5, fundo: 0.42, sujeira: '#5c8a62',
  },
  {
    // à noite: baía escura com reflexo das luzes, avenidas com postes, telhados e prédios altos
    nome: 'Cidade à noite',
    agua: ['#050b1e', '#081230', '#0c1a3e', '#12244e', '#1a3060', '#26407a'],
    espuma: '#3a4a6a',
    bandas: [
      [0.4, ['#1e2230', '#262b3a', '#2f3542']],
      [0.45, ['#262b3a', '#2f3542', '#3a3f4c']],
      [0.7, ['#2f3542', '#3a3f4c', '#4a5060']],
      [0.85, ['#3a3f4c', '#4a5060', '#5b6474']],
    ],
    mar: 0.4, fundo: 0.3, sujeira: '#ffd27a', brilho: '#ffd27a', noite: true,
  },
  {
    // vulcão: rocha preta, cinzas e rios de lava (a "água" aqui é lava)
    nome: 'Vulcão',
    agua: ['#fff08a', '#ffc23a', '#ff8a1a', '#e8501a', '#b02a10', '#7a160a'],
    espuma: '#3a1410',
    bandas: [
      [0.47, ['#1a1416', '#241c1e', '#30262a']],
      [0.55, ['#2b2020', '#3e2e2a', '#54403a']],
      [0.68, ['#4a4442', '#625a56', '#7e746e']],
      [0.8, ['#30262a', '#46383a', '#5e4a46']],
    ],
    mar: 0.45, fundo: 0.33, sujeira: '#ff6a1a', brilho: '#fff08a', lava: true,
  },
];
TEMAS.push({ ...TEMAS[3], nome: 'Espaço profundo', espaco: true });   // 5: a fase final (o desenho de verdade é o espaco3d.js)
const TEMAS_RGB = TEMAS.map(t => ({ ...t, agua: t.agua.map(rgb), espuma: rgb(t.espuma), bandas: t.bandas.map(([h, cs]) => [h, cs.map(rgb)]) }));

function altura(tema, x, wy, s, W) {
  let h;
  if (tema === 1) {
    // cânion: um rio serpenteando, paredões dos dois lados
    const rio = W / 2 + Math.sin(wy / 95) * 42 + (fbm(0.5, wy / 260, s + 5, 2) - 0.5) * 90;
    const d = Math.abs(x - rio) / 34;
    h = 0.3 + Math.min(1, d) * 0.28 + (fbm(x / 46, wy / 46, s) - 0.5) * 0.34 + Math.max(0, d - 1) * 0.06;
  } else if (tema === 2) {
    h = fbm(x / 58, wy / 80, s) * 0.9 + fbm(x / 20, wy / 20, s + 9, 2) * 0.12 + (Math.abs(x - W / 2) / W) * 0.22 - 0.06;
  } else if (tema === 3) {
    h = fbm(x / 90, wy / 90, s) + 0.20;   // quase sem lago: a cidade não pode parecer o Arquipélago
  } else if (tema === 4) {
    // rios de lava serpenteando entre morros de rocha
    const rio = W / 2 + Math.sin(wy / 70 + 1) * 55 + (fbm(0.5, wy / 200, s + 7, 2) - 0.5) * 80;
    const d = Math.abs(x - rio) / 16;
    const base = 0.5 + (fbm(x / 44, wy / 44, s) - 0.5) * 0.7;
    h = d < 1.4 ? Math.min(base, 0.32 + d * 0.1) : base + 0.04;
  } else {
    h = fbm(x / 64, wy / 64, s);
  }
  // começo de cada etapa: mar aberto pra decolar com calma
  if (wy < 340 && tema !== 3) h -= (1 - Math.max(0, wy) / 340) * 0.32;
  return h;
}

// cidade vista de cima: quarteirões de 26 px, avenidas com faixa amarela e postes acesos
const QT = 26;
const CID = {
  rua: rgb('#1a1e2a'), rua2: rgb('#20242f'), faixa: rgb('#8a7020'), poste: rgb('#fff2b0'), luz: rgb('#4a4434'), luz2: rgb('#33302a'),
  calcada: rgb('#2f3542'), praca: [rgb('#132a1a'), rgb('#1a3a24'), rgb('#24502e')], arvore: rgb('#2f6a3a'),
  telhados: [['#2a2f3c', '#353b4a'], ['#3a2f2c', '#4a3a34'], ['#2c3438', '#384448'], ['#34303e', '#423c50']].map(p => p.map(rgb)),
  ar: rgb('#14161c'), janelinha: rgb('#ffd27a'),
};
function pixelCidade(i, wy, s) {
  const bx = Math.floor(i / QT), by = Math.floor(wy / QT), lx = i - bx * QT, ly = wy - by * QT;
  const out = { cc: null };
  if (lx < 5 || ly < 5) {
    if ((lx === 2 && ly >= 5 && ly % 6 < 3) || (ly === 2 && lx >= 5 && lx % 6 < 3)) out.cc = CID.faixa;
    else {
      const d2 = (lx - 4) ** 2 + (ly - 4) ** 2;
      out.cc = d2 <= 0 ? CID.poste : d2 <= 4 ? CID.luz : d2 <= 12 && bayer(i, wy) < 0.1 ? CID.luz2 : bayer(i, wy) > 0.35 ? CID.rua2 : CID.rua;
    }
    if (lx === 2 && ly === 15 && (bx + by) % 2 === 0) out.spot = true;
    return out;
  }
  if (lx === 5 || ly === 5 || lx === QT - 1 || ly === QT - 1) { out.cc = CID.calcada; return out; }
  const q = hash2(bx, by, s + 70);
  if (q < 0.18) { // pracinha
    const t = hash2(i, wy, s + 72);
    out.cc = t > 0.86 ? CID.arvore : CID.praca[Math.max(0, Math.min(2, Math.floor((t + bayer(i, wy) * 0.4) * 2.2)))];
    return out;
  }
  const pal = CID.telhados[Math.floor(hash2(bx, by, s + 71) * 4)];
  const borda = lx === 6 || ly === 6 || lx === QT - 2 || ly === QT - 2;
  out.cc = borda ? pal[1] : (hash2(i >> 1, wy >> 1, s + 73) > 0.95 ? CID.ar : hash2(i, wy, s + 74) > 0.985 ? CID.janelinha : pal[0]);
  if (lx === 15 && ly === 15 && hash2(bx, by, s + 75) > 0.3) out.predio = 0.2 + hash2(bx, by, s + 76) * 0.8;
  return out;
}
// gera um pedaço de chão (W x CH) que fica em [k*CH, (k+1)*CH) no mundo
export function gerarPedaco(k, semente, tema, W, CH) {
  const T = TEMAS_RGB[tema];
  const [c, x] = tela(W, CH);
  const id = x.createImageData(W, CH);
  const GW = W + 2, GH = CH + 2;
  const hs = new Float32Array(GW * GH);
  const wy0 = (k + 1) * CH; // y=0 do canvas é o ponto mais "à frente"
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) hs[j * GW + i] = altura(tema, i - 1, wy0 - (j - 1), semente, W);
  const agua = [], spots = [], props = [];
  for (let j = 0; j < CH; j++) {
    const wy = wy0 - j;
    for (let i = 0; i < W; i++) {
      const h = hs[(j + 1) * GW + i + 1];
      const hn = hs[j * GW + i]; // vizinho de cima/esquerda (luz vem de lá)
      const dh = bayer(i, wy) * 0.022;
      let cc;
      if (h + dh < T.mar) {
        // água: mais escura no fundo, ondinhas horizontais
        let p = (h - T.fundo) / (T.mar - T.fundo);
        p = Math.max(0, Math.min(1, p)) * 4.2 + bayer(i, wy) * 0.9;
        let n = Math.max(0, Math.min(4, Math.floor(p)));
        const onda = vnoise(i / 7, wy / 1.6, semente + 3);
        if (onda > 0.8) n = Math.min(5, n + 1);
        if (h + dh > T.mar - 0.012) cc = T.espuma;
        else cc = T.agua[n];
        if (n <= 2 && (i * 7 + j * 13) % 23 === 0) agua.push(i, j);
        if (tema === 2 && n <= 1 && (i * 13 + wy * 7) % 11 === 0 && hash2(i, wy, semente + 44) > 0.9965) props.push({ x: i, j, tipo: 'iceberg', v: 0.5 });
      } else if (tema === 3) {
        const r = pixelCidade(i, wy, semente);
        cc = r.cc;
        if (r.spot && i > 10 && i < W - 10) spots.push({ x: i, j, tipo: 'tanq' });
        if (r.predio && i > 6 && i < W - 6 && j > 4 && j < CH - 4) props.push({ x: i, j, tipo: 'predio', v: r.predio });
      } else {
        let b = 0;
        for (let q = 0; q < T.bandas.length; q++) if (h + dh >= T.bandas[q][0]) b = q;
        const sh = (h - hn) * 34 + bayer(i, wy) * 0.9;
        let t = sh > 0.45 ? 2 : sh < -0.45 ? 0 : 1;
        // copas de árvore / pedrinhas
        const rr = hash2(i, wy, semente + 11);
        if (b >= 1 && rr > 0.93) t = Math.min(2, t + 1);
        else if (b >= 1 && rr < 0.05) t = 0;
        cc = T.bandas[b][1][t];
        // lugar plano o bastante pra um tanque
        if (b === 1 && i > 12 && i < W - 12 && j % 22 === 11 && i % 26 === 13 && Math.abs(h - hn) < 0.004) spots.push({ x: i, j, tipo: 'tanq' });
        // objetos altos (desenhados em camadas, com perspectiva): palmeira, pinheiro, pilar de pedra, farol
        if (i > 4 && i < W - 4 && j > 4 && j < CH - 4 && (i * 31 + wy * 17) % 7 === 0) {
          const q = hash2(i, wy, semente + 33);
          if (tema === 0 && b >= 1 && b <= 2 && q > 0.972) props.push({ x: i, j, tipo: 'palmeira', v: q });
          else if (tema === 2 && b === 1 && q > 0.94) props.push({ x: i, j, tipo: 'pinheiro', v: q });
          else if (tema === 1 && b === 3 && q > 0.965) props.push({ x: i, j, tipo: 'pilar', v: q });
          else if (tema === 0 && b === 0 && q > 0.9997) props.push({ x: i, j, tipo: 'farol', v: q });
          else if (tema === 4 && b === 3 && q > 0.975) props.push({ x: i, j, tipo: 'vulcao', v: q });
          else if (tema === 4 && b === 1 && q > 0.985) props.push({ x: i, j, tipo: 'rocha', v: q });
        }
      }
      const p = (j * W + i) * 4;
      id.data[p] = cc[0]; id.data[p + 1] = cc[1]; id.data[p + 2] = cc[2]; id.data[p + 3] = 255;
    }
  }
  // barcos em mar fundo
  for (let q = 0; q < 2; q++) {
    const i = 20 + Math.floor(hash2(k, q, semente + 21) * (W - 40)), j = 20 + Math.floor(hash2(q, k, semente + 22) * (CH - 40));
    if (hs[(j + 1) * GW + i + 1] < T.mar - 0.07 && (tema === 0 || tema === 2 || tema === 3)) spots.push({ x: i, j, tipo: 'barco' });
  }
  x.putImageData(id, 0, 0);
  return { c, agua, spots, props, wy0 };
}

// ---------- terreno em alta (estilo liso) ----------
const mix = (c1, c2, t) => [c1[0] + (c2[0] - c1[0]) * t, c1[1] + (c2[1] - c1[1]) * t, c1[2] + (c2[2] - c1[2]) * t];
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
function paleta(cs, p) { // p em 0..1 ao longo da lista de cores
  const f = clamp01(p) * (cs.length - 1), i = Math.min(cs.length - 2, Math.floor(f));
  return mix(cs[i], cs[i + 1], f - i);
}
function cidadeHD(u, v, s) {
  const bx = Math.floor(u / QT), by = Math.floor(v / QT), lx = u - bx * QT, ly = v - by * QT;
  if (lx < 5 || ly < 5) {
    if ((lx > 2 && lx < 3 && ly >= 5 && ly % 6 < 3) || (ly > 2 && ly < 3 && lx >= 5 && lx % 6 < 3)) return CID.faixa;
    const d2 = (lx - 4) ** 2 + (ly - 4) ** 2;
    if (d2 < 0.8) return CID.poste;
    if (d2 < 16) return mix(CID.luz, CID.rua, Math.sqrt(d2) / 4);
    return CID.rua;
  }
  if (lx < 6 || ly < 6 || lx > QT - 1 || ly > QT - 1) return CID.calcada;
  const q = hash2(bx, by, s + 70);
  if (q < 0.18) { const t = vnoise(u / 2.2, v / 2.2, s + 72); return t > 0.7 ? CID.arvore : CID.praca[Math.min(2, Math.floor(t * 3))]; }
  const pal = CID.telhados[Math.floor(hash2(bx, by, s + 71) * 4)];
  if (lx < 7 || ly < 7 || lx > QT - 2 || ly > QT - 2) return pal[1];
  const iu = Math.floor(u), iv = Math.floor(v);
  return hash2(iu >> 1, iv >> 1, s + 73) > 0.95 ? CID.ar : hash2(iu, iv, s + 74) > 0.985 ? CID.janelinha : pal[0];
}
// pedaço de chão em alta: (W + 2M) x CH no plano, desenhado Q vezes maior. x do canvas = (x do plano + M) * Q
export const alturaDoChao = altura;
export const sorteio = hash2;
// calcula as alturas do próximo pedaço umas linhas por quadro (é a parte pesada de gerarPedacoHD)
let ADI = null;
export function adiantar(k, semente, tema, W, CH, M, linhas) {
  const ch = [k, semente, tema, W].join(), GW = W + 2 * M + 3, GH = CH + 3; if (!ADI || ADI.ch !== ch) ADI = { ch, hs: new Float32Array(GW * GH), j: 0 }; const wy0 = (k + 1) * CH;
  for (let n = 0; n < linhas && ADI.j < GH; n++, ADI.j++) for (let i = 0; i < GW; i++) ADI.hs[ADI.j * GW + i] = altura(tema, i - 1 - M, wy0 - (ADI.j - 1), semente, W);
}
export function gerarPedacoHD(k, semente, tema, W, CH, M, Q, soDados = false) {
  const T = TEMAS_RGB[tema];
  const LW = W + 2 * M, GW = LW + 3, GH = CH + 3;
  const wy0 = (k + 1) * CH;
  const pr = ADI && ADI.ch === [k, semente, tema, W].join() ? ADI : null, hs = pr ? pr.hs : new Float32Array(GW * GH); if (pr) ADI = null;
  for (let j = pr ? pr.j : 0; j < GH; j++) for (let i = 0; i < GW; i++) hs[j * GW + i] = altura(tema, i - 1 - M, wy0 - (j - 1), semente, W);
  const H_ = (fx, fy) => { // bilinear no grid (fx, fy em unidades do plano, a partir do canto do pedaço)
    const gx = fx + 1, gy = fy + 1, ix = Math.floor(gx), iy = Math.floor(gy), tx = gx - ix, ty = gy - iy, b = iy * GW + ix;
    return (hs[b] * (1 - tx) + hs[b + 1] * tx) * (1 - ty) + (hs[b + GW] * (1 - tx) + hs[b + GW + 1] * tx) * ty;
  };
  const cw = soDados ? 1 : Math.round(LW * Q), chh = soDados ? 1 : Math.round(CH * Q);
  const [c, x] = tela(cw, chh);
  const id = x.createImageData(cw, chh), D = id.data;
  if (!soDados) for (let py = 0; py < chh; py++) {
    const fy = py / Q, wy = wy0 - fy;
    for (let px = 0; px < cw; px++) {
      const fx = px / Q, u = fx - M, h = H_(fx, fy);
      let cc;
      if (h < T.mar) {
        let p = clamp01((h - T.fundo) / (T.mar - T.fundo));
        const onda = vnoise(u / 7, wy / 1.6, semente + 3);
        p = clamp01(p + (onda > 0.78 ? (onda - 0.78) * 1.4 : 0));
        cc = paleta(T.agua, p * 0.84);
        const praia = (h - (T.mar - 0.016)) / 0.016;
        if (praia > 0) cc = mix(cc, T.espuma, clamp01(praia * 1.4));
      } else if (tema === 3) {
        cc = cidadeHD(u, wy, semente);
      } else {
        let b = 0;
        for (let q = 0; q < T.bandas.length; q++) if (h >= T.bandas[q][0]) b = q;
        const hn = H_(fx - 0.8, fy - 0.8), sh = (h - hn) * 30;
        const tom = clamp01(0.5 + sh * 0.55 + (vnoise(u / 1.6, wy / 1.6, semente + 11) - 0.5) * (b >= 1 ? 0.55 : 0.2));
        cc = paleta(T.bandas[b][1], tom);
        // emenda suave com a faixa de cima
        if (b + 1 < T.bandas.length) { const d = (T.bandas[b + 1][0] - h) / 0.008; if (d < 1) cc = mix(paleta(T.bandas[b + 1][1], tom), cc, clamp01(d) * 0.5 + 0.5); }
      }
      const p4 = (py * cw + px) * 4;
      D[p4] = cc[0]; D[p4 + 1] = cc[1]; D[p4 + 2] = cc[2]; D[p4 + 3] = 255;
    }
  }
  x.putImageData(id, 0, 0);
  // inimigos no chão e objetos altos: mesmos critérios de antes (no plano)
  const spots = [], props = [];
  for (let j = 0; j < CH; j++) {
    const wy = wy0 - j;
    for (let i = -M + 2; i < W + M - 2; i++) {
      const h = hs[(j + 1) * GW + i + M + 1], hn = hs[j * GW + i + M];
      const dentro = i >= 0 && i < W;
      if (h < T.mar) {
        if (tema === 2 && (i * 13 + wy * 7) % 11 === 0 && h < T.fundo + 0.04 && hash2(i, wy, semente + 44) > 0.9965) props.push({ x: i, j, tipo: 'iceberg', v: 0.5 });
        continue;
      }
      if (tema === 3) {
        const bx = Math.floor(i / QT), by = Math.floor(wy / QT), lx = i - bx * QT, ly = wy - by * QT;
        if (dentro && lx === 2 && ly === 15 && (bx + by) % 2 === 0 && i > 10 && i < W - 10) spots.push({ x: i, j, tipo: 'tanq' });
        if (lx === 15 && ly === 15 && hash2(bx, by, semente + 70) >= 0.18 && hash2(bx, by, semente + 75) > 0.3 && j > 4 && j < CH - 4) props.push({ x: i, j, tipo: 'predio', v: 0.2 + hash2(bx, by, semente + 76) * 0.8 });
        continue;
      }
      let b = 0;
      for (let q = 0; q < T.bandas.length; q++) if (h >= T.bandas[q][0]) b = q;
      if (dentro && b === 1 && i > 12 && i < W - 12 && j % 22 === 11 && i % 26 === 13 && Math.abs(h - hn) < 0.004) spots.push({ x: i, j, tipo: 'tanq' });
      if (j > 2 && j < CH - 2 && (i * 31 + wy * 17) % 7 === 0) {
        const q = hash2(i, wy, semente + 33);
        if (tema === 0 && b >= 1 && b <= 2 && q > 0.986) props.push({ x: i, j, tipo: 'palmeira', v: q });
        else if (tema === 2 && b === 1 && q > 0.94) props.push({ x: i, j, tipo: 'pinheiro', v: q });
        else if (tema === 1 && b === 3 && q > 0.965) props.push({ x: i, j, tipo: 'pilar', v: q });
        else if (tema === 0 && b === 0 && q > 0.9997) props.push({ x: i, j, tipo: 'farol', v: q });
        else if (tema === 4 && b === 3 && q > 0.975) props.push({ x: i, j, tipo: 'vulcao', v: q });
        else if (tema === 4 && b === 1 && q > 0.985) props.push({ x: i, j, tipo: 'rocha', v: q });
      }
    }
  }
  for (let q = 0; q < 2; q++) {
    const i = 20 + Math.floor(hash2(k, q, semente + 21) * (W - 40)), j = 20 + Math.floor(hash2(q, k, semente + 22) * (CH - 40));
    if (hs[(j + 1) * GW + i + M + 1] < T.mar - 0.07 && (tema === 0 || tema === 2 || tema === 3)) spots.push({ x: i, j, tipo: 'barco' });
  }
  return { c, agua: [], spots, props, wy0, M, Q, hs, GW, GH, dados: soDados };
}

// ---------- nuvens ----------
export function nuvens(W, H, semente) {
  const [c, x] = tela(W, H), [s, sx] = tela(W, H);
  const id = x.createImageData(W, H), is = sx.createImageData(W, H);
  const cs = [rgb('#dfe9f6'), rgb('#f2f7fc'), rgb('#ffffff')];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    // repete na vertical sem emenda: mistura duas amostras
    // repete sem emenda: no fim da textura a mistura volta pro começo
    const a = fbm(i / 44, j / 44, semente + 40), b2 = fbm(i / 44, (j - H) / 44, semente + 40);
    const m = j / H;
    const v = a * (1 - m) + b2 * m;
    const d = v + bayer(i, j) * 0.025;
    if (d < 0.63) continue;
    const t = Math.min(2, Math.floor((d - 0.63) * 22));
    const p = (j * W + i) * 4;
    id.data[p] = cs[t][0]; id.data[p + 1] = cs[t][1]; id.data[p + 2] = cs[t][2]; id.data[p + 3] = 255;
    is.data[p] = 0; is.data[p + 1] = 10; is.data[p + 2] = 30; is.data[p + 3] = 255;
  }
  x.putImageData(id, 0, 0); sx.putImageData(is, 0, 0);
  return { c, sombra: s };
}

// ---------- hangar: modelos e cores do avião do jogador ----------
const DELTA = [
  '.........k',
  '........kw',
  '........kg',
  '.......kgg',
  '.......kgg',
  '......kdgg',
  '......kdgo',
  '.....kddgo',
  '....kyddgo',
  '...kyoddgo',
  '..kyoodddo',
  '.kyooodddo',
  'kyoooodddo',
  'kkkkkkkddg',
  '......kddg',
  '.....koddk',
  '.....kook.',
  '......kk..',
];
const HELICE = [
  '........kk',
  '........ko',
  '.......kgo',
  '.......kgg',
  '.......kgg',
  'kkkkkkkkgg',
  'kyyyyyyyoo',
  'koooooooog',
  'kddddddddg',
  '.kkkkkkkdg',
  '.......kdg',
  '.......kdg',
  '.......kdg',
  '....kkkkdg',
  '....kyyood',
  '....kkkkkk',
];
const FOGUETE = [
  '.....k',
  '....ko',
  '....ko',
  '...koo',
  '...kyo',
  '..kwww',
  '..kwww',
  '..kwww',
  '..kwww',
  '..kwww',
  '..kooo',
  '..kwww',
  '..kwww',
  '.kokww',
  'kookww',
  'kookdd',
  'kk.kkk',
];
const MORCEGO = [
  '..........k',
  '.........kd',
  '.........kd',
  '........kdd',
  'k......kddo',
  'kk....kdddo',
  'kdk..kddddo',
  'kddkkdddddo',
  'kdddddddddo',
  'kdkdddkdddo',
  'kk.kdk.kddo',
  'k...k...kdk',
];
// disco voador e drone são desenhados por código
function disco(C) {
  const W2 = 23, H2 = 13, [c, x] = tela(W2, H2);
  const cx = 11, cy = 6;
  for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) {
    const d = Math.hypot((i - cx) / 11.4, (j - cy) / 6.4);
    if (d > 1) continue;
    x.fillStyle = d > 0.86 ? COR.k : d > 0.72 ? C.y : j < cy ? C.o : COR.d;
    if (d <= 0.72 && j >= cy && j <= cy + 1) x.fillStyle = C.o;
    x.fillRect(i, j, 1, 1);
  }
  // luzinhas na borda
  [[3, 6], [6, 3], [16, 3], [19, 6], [6, 9], [16, 9], [11, 11]].forEach(([i, j], k) => { x.fillStyle = k % 2 ? '#fff08a' : '#ffffff'; x.fillRect(i, j, 1, 1); });
  // cúpula de vidro
  x.fillStyle = COR.k; x.fillRect(7, 2, 9, 7); x.fillStyle = '#9fe9ff'; x.fillRect(8, 3, 7, 5); x.fillStyle = '#ffffff'; x.fillRect(9, 3, 2, 1);
  return c;
}
function drone(C) {
  const [c, x] = tela(21, 19);
  x.fillStyle = COR.k;
  for (let i = 0; i < 8; i++) { x.fillRect(4 + i, 4 + i, 2, 1); x.fillRect(15 - i, 4 + i, 2, 1); x.fillRect(4 + i, 14 - i, 2, 1); x.fillRect(15 - i, 14 - i, 2, 1); }
  [[4, 4], [16, 4], [4, 14], [16, 14]].forEach(([i, j]) => { x.fillStyle = COR.k; x.fillRect(i - 2, j - 2, 5, 5); x.fillStyle = C.o; x.fillRect(i - 1, j - 1, 3, 3); x.fillStyle = COR.k; x.fillRect(i, j, 1, 1); });
  x.fillStyle = COR.k; x.fillRect(5, 5, 11, 9); x.fillStyle = COR.g; x.fillRect(6, 6, 9, 7); x.fillStyle = C.o; x.fillRect(6, 12, 9, 1); x.fillStyle = C.y; x.fillRect(6, 6, 9, 1);
  x.fillStyle = '#ff3b6b'; x.fillRect(10, 13, 1, 1);
  return c;
}
export const MODELOS = {
  jato: { nome: 'Jato', linhas: JATO, cab: 6, m3d: 'jatoa' },
  delta: { nome: 'Nave C', linhas: DELTA, cab: 5, vidro: [1, 3], m3d: 'navec' },
  helice: { nome: 'Monomotor', linhas: HELICE, cab: 4, helice: true, vidro: [1, 2], m3d: 'monob', tam3d: 1.05 },
  foguete: { nome: 'Foguete', linhas: FOGUETE, cab: 7, fogoGrande: true, vidro: [3, 3], m3d: 'foguetec', tam3d: 1.25 },
  disco: { nome: 'Disco', fazer: disco, cab: 5, semFogo: true, raio: true, m3d: 'discob', tam3d: 0.9 },
  drone: { nome: 'Drone', fazer: drone, cab: 9, vidro: [3, 2], semFogo: true, rotores: [[4, 4], [16, 4], [4, 14], [16, 14]], m3d: 'droneb' },
  morcego: { nome: 'Morcego', linhas: MORCEGO, cab: 4, vidro: [1, 2], m3d: 'morcego', tam3d: 1.0 },
  naveb: { nome: 'Nave B (3D)', linhas: JATO, cab: 6, m3d: 'naveb' },
};
// qual nave combina com cada tipo de boneco
export function modeloDoBoneco(look) {
  const t = (look && look.tipo) || 'pessoa';
  if (t === 'alien') return 'disco';
  if (t === 'robo') return 'drone';
  if (t === 'morcego') return 'morcego';
  if (t === 'passaro') return 'delta';
  if (t !== 'pessoa') return 'helice';
  return look && look.roupa === 'astronauta' ? 'foguete' : 'naveb';
}
export const CORES_AVIAO = {
  laranja: { nome: 'Laranja', o: '#ff6a1a', y: '#ffb347' },
  azul: { nome: 'Azul', o: '#2f9bff', y: '#8fd3ff' },
  amarelo: { nome: 'Amarelo', o: '#f2c21b', y: '#fff08a' },
  rosa: { nome: 'Rosa', o: '#ff4f8b', y: '#ffb0cc' },
  verde: { nome: 'Verde', o: '#2fbf5a', y: '#a6f2b4' },
  vermelho: { nome: 'Vermelho', o: '#e8344e', y: '#ff9aa5' },
  branco: { nome: 'Branco', o: '#dfe6ee', y: '#ffffff' },
  grafite: { nome: 'Grafite', o: '#6b7385', y: '#aeb6c4' },
};
export const PADRAO_COR = ['laranja', 'azul', 'amarelo', 'rosa'];
const cacheAv = new Map();
const PAD = 3; // margem em volta do sprite pras peças extras (tanques, antena...)
// vis = { pintura, emblema, peca } (rastro é desenhado no jogo)
export function aviao(modelo, cor, vis) {
  const m = MODELOS[modelo] ? modelo : 'jato', c = CORES_AVIAO[cor] ? cor : 'laranja';
  const v = vis || {};
  const k = m + '|' + c + '|' + (v.pintura || '') + '|' + (v.emblema || '') + '|' + (v.peca || '');
  if (!cacheAv.has(k)) {
    const M = MODELOS[m], C = CORES_AVIAO[c];
    const base = M.fazer ? M.fazer(C) : sprite(M.linhas, { o: C.o, y: C.y });
    const img = suavizar(decorar(base, C, v));
    cacheAv.set(k, { img, flash: pintar(img, '#ffffff'), sombra: pintar(img, '#000000'), pad: PAD, cab: M.cab + PAD, vidro: M.vidro, helice: !!M.helice, semFogo: !!M.semFogo, fogoGrande: !!M.fogoGrande, rotores: M.rotores, raio: !!M.raio, cor: C.o, m3d: M.m3d, tam3d: M.tam3d || 1, cor2: C.y, vis: { pintura: v.pintura, emblema: v.emblema, peca: v.peca } });
  }
  const r = v.rastro || 'nenhum', kr = k + '|' + r;   // o rastro não muda o desenho da nave, só o jato (diamantes de choque): a mesma arte, com a ficha certa
  if (!cacheRas.has(kr)) { const b = cacheAv.get(k); cacheRas.set(kr, { ...b, vis: { ...(b.vis || {}), rastro: r } }); }
  return cacheRas.get(kr);
}
const cacheRas = new Map();
const EMBLEMAS = {
  asas: [['w.w', 'www', '.w.'], { w: '#ffd35c' }], caveira: [['www', 'k.k', '.w.'], { w: '#f6f1e4', k: '#14161c' }],
  estrela: [['.w.', 'www', '.w.'], { w: '#fff08a' }],
  raio: [['.yy', '.y.', 'yy.'], { y: '#fff08a' }],
  coracao: [['r.r', 'rrr', '.r.'], { r: '#ff3d7f' }],
  patinha: [['w.w', '.w.', 'www'], { w: '#ffffff' }],
};
function decorar(base, C, v) {
  const w = base.width + PAD * 2, h = base.height + PAD * 2;
  const [c, x] = tela(w, h);
  x.drawImage(base, PAD, PAD);
  const id = x.getImageData(0, 0, w, h), d = id.data;
  const po = rgb(C.o), py = rgb(C.y);
  const igual = (p, q) => d[p] === q[0] && d[p + 1] === q[1] && d[p + 2] === q[2] && d[p + 3] > 0;
  const put = (p, cc) => { d[p] = cc[0]; d[p + 1] = cc[1]; d[p + 2] = cc[2]; d[p + 3] = 255; };
  // pintura: só nos pixels da cor do avião
  const pt = v.pintura && v.pintura !== 'lisa' ? v.pintura : null;
  if (pt) {
    const escuro = po.map(q => Math.round(q * 0.62)), creme = rgb('#f3ead8'), oliva = rgb('#55603a'), navy = rgb('#14205a');
    const chamas = [rgb('#e8344e'), rgb('#ff6a1a'), rgb('#ffb347'), rgb('#fff08a')];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const p = (j * w + i) * 4;
      const ehO = igual(p, po), ehY = igual(p, py);
      if (!ehO && !ehY) continue;
      if (pt === 'listras') { if (j % 4 === 0) put(p, creme); }
      else if (pt === 'xadrez') put(p, ((i >> 1) + (j >> 1)) % 2 ? rgb('#14161c') : creme);
      else if (pt === 'camuflagem') { const n = hash2(i >> 1, j >> 1, 77); put(p, n < 0.33 ? oliva : n < 0.6 ? escuro : (ehY ? py : po)); }
      else if (pt === 'chamas') {
        const th = h * 0.45 + (hash2(i, 3, 5) - 0.5) * h * 0.3;
        if (j > th) put(p, chamas[Math.min(3, Math.floor((j - th) / 2.2))]);
      } else if (pt === 'ouro') put(p, (i + j) % 5 === 0 ? rgb('#fff0b0') : rgb('#e8ac30')); else if (pt === 'tigre') put(p, (j + (Math.abs(i - w / 2) >> 1)) % 4 === 0 ? rgb('#14161c') : rgb('#ff9a2a')); else if (pt === 'relampago') put(p, (i + (j >> 1)) % 7 === 0 ? rgb('#fff08a') : navy); else if (pt === 'galaxia') { const n = hash2(i >> 1, j >> 1, 41); put(p, n > 0.7 ? rgb('#ff6a78') : n > 0.4 ? rgb('#1f7f9c') : navy);
      } else if (pt === 'estrelas') { const n = hash2(i, j, 19); put(p, n > 0.9 ? rgb('#ffffff') : n > 0.84 ? rgb('#fff08a') : navy); }
    }
  }
  // onde ficam as asas: a linha mais larga do sprite
  let melhor = { j: 0, a: 0, b: 0, larg: -1 }, topo = -1, fundo = -1;
  for (let j = 0; j < h; j++) {
    let a = -1, b = -1;
    for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 0) { if (a < 0) a = i; b = i; }
    if (a >= 0) { if (topo < 0) topo = j; fundo = j; if (b - a > melhor.larg) melhor = { j, a, b, larg: b - a }; }
  }
  x.putImageData(id, 0, 0);
  const cx = Math.floor(w / 2);
  // peças extras
  const r = (cor, X, Y, W, H) => { x.fillStyle = cor; x.fillRect(X, Y, W, H); };
  if (v.peca === 'tanques') [melhor.a, melhor.b].forEach(tx => { r(COR.k, tx - 1, melhor.j - 2, 3, 6); r(C.o, tx, melhor.j - 1, 1, 4); });
  else if (v.peca === 'canhoes') [melhor.a + 3, melhor.b - 3].forEach(tx => { r(COR.k, tx, melhor.j - 6, 1, 6); r('#7a8294', tx, melhor.j - 7, 1, 1); });
  else if (v.peca === 'antena') { r('#7a8294', cx, topo - 3, 1, 3); r('#ffffff', cx, topo - 3, 1, 1); }
  else if (v.peca === 'aletas') [-5, 4].forEach(o => { r(COR.k, cx + o, fundo - 3, 2, 4); r(C.y, cx + o, fundo - 2, 1, 2); });
  // emblema nas duas asas
  const em = EMBLEMAS[v.emblema];
  if (em && melhor.larg > 10) {
    const [linhas, cores] = em, sx = Math.round(melhor.larg * 0.24);
    [melhor.a + sx, melhor.b - sx].forEach(ex => linhas.forEach((l, j) => [...l].forEach((ch, i) => { if (ch !== '.') r(cores[ch], ex - 1 + i, melhor.j - 1 + j, 1, 1); })));
  }
  return c;
}
// piloto padrão (capacete com óculos), quando não há boneco
let _capacete = null;
export function capacete() {
  if (!_capacete) _capacete = sprite([
    '..kkkkk..',
    '.kwwwwwk.',
    'kwwowwwwk',
    'kkkkkkkkk',
    'kccwkccwk',
    'kcckkcckk',
    'kpppppppk',
    '.kpprppk.',
    '..kkkkk..',
  ], { p: '#f2c29b' }, false);
  return _capacete;
}
// cabeça do boneco (SVG do Forma Palavras) virando um pixel art pequeno com contorno
export function cabecaDeSVG(svgTxt, tam = 11) {
  return new Promise(res => {
    let svg = svgTxt.replace(/viewBox="[^"]*"/, 'viewBox="21 11 58 58"').replace(/width="\d+" height="\d+"/, 'width="64" height="64"');
    if (!/xmlns=/.test(svg)) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    const img = new Image();
    img.onload = () => {
      const N = tam + 2, [c, x] = tela(N, N);
      const [g, gx] = tela(tam * 4, tam * 4); gx.imageSmoothingEnabled = true; gx.drawImage(img, 0, 0, tam * 4, tam * 4);
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(g, 1, 1, tam, tam);
      const d = x.getImageData(0, 0, N, N), a = d.data, op = new Uint8Array(N * N);
      for (let i = 0; i < N * N; i++) { op[i] = a[i * 4 + 3] > 120 ? 1 : 0; a[i * 4 + 3] = op[i] ? 255 : 0; }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const p = j * N + i; if (op[p]) continue;
        const viz = (i > 0 && op[p - 1]) || (i < N - 1 && op[p + 1]) || (j > 0 && op[p - N]) || (j < N - 1 && op[p + N]);
        if (viz) { a[p * 4] = 20; a[p * 4 + 1] = 22; a[p * 4 + 2] = 28; a[p * 4 + 3] = 255; }
      }
      x.putImageData(d, 0, 0);
      res(c);
    };
    img.onerror = () => res(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}
// desenha avião + piloto num contexto qualquer (jogo, hangar)
export function desenharAviao(ctx, kit, x, y, tempo = 0) {
  const w = LW(kit.img), h = LH(kit.img);
  const x0 = Math.round(x - w / 2), y0 = Math.round(y - h / 2), y0b = y0;
  const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true;
  ctx.drawImage(kit.img, x0, y0, w, h);
  ctx.imageSmoothingEnabled = sm;
  if (kit.helice) { // hélice girando no nariz
    ctx.fillStyle = 'rgba(230,236,245,.85)';
    const f = Math.floor(tempo * 30) % 3, y0 = y0b + (kit.pad || 0);
    if (f === 0) ctx.fillRect(x0 + Math.floor(w / 2) - 5, y0 - 1, 11, 1);
    else if (f === 1) ctx.fillRect(x0 + Math.floor(w / 2) - 2, y0 - 1, 5, 1);
    else { ctx.fillRect(x0 + Math.floor(w / 2) - 4, y0 - 2, 3, 1); ctx.fillRect(x0 + Math.floor(w / 2) + 2, y0, 3, 1); }
  }
  if (kit.rotores) { // hélices do drone
    ctx.fillStyle = 'rgba(230,236,245,.8)';
    const f = Math.floor(tempo * 24) % 2;
    kit.rotores.forEach(([i, j]) => { i += kit.pad || 0; j += kit.pad || 0; if (f) ctx.fillRect(x0 + i - 3, y0 + j, 7, 1); else ctx.fillRect(x0 + i, y0 + j - 3, 1, 7); });
  }
  if (kit.raio) { // luzinhas do disco piscando em volta
    const f = Math.floor(tempo * 8) % 4;
    ctx.fillStyle = ['#ff6bd5', '#7dff8a', '#ffd23f', '#7fe3ff'][f];
    ctx.fillRect(x0 + (kit.pad || 0) + [3, 6, 16, 19][f], y0 + (kit.pad || 0) + [6, 3, 3, 6][f], 1, 1);
  }
  // cabine de vidro (sem mostrar o piloto: a cabeça do boneco ficava grande demais)
  if (kit.vidro) {
    const [vw, vh] = kit.vidro, vx = Math.round(x) - (vw >> 1), vy = y0 + kit.cab - (vh >> 1);
    ctx.fillStyle = '#14161c'; ctx.fillRect(vx - 1, vy - 1, vw + 2, vh + 2);
    ctx.fillStyle = '#7fe3ff'; ctx.fillRect(vx, vy, vw, vh);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(vx, vy, 1, 1);
  }
}

// ---------- objetos com altura (pilha de fatias: cada camada se afasta do centro da tela = 3D) ----------
// dx/dy por camada vêm de fora (perspectiva da câmera em cima do centro da tela)
export function desenharProp(ctx, p, x, y, px, py, tempo) {
  const camada = (z, cor, w, h, ox = 0, oy = 0) => { ctx.fillStyle = cor; ctx.fillRect(Math.round(x + px * z + ox - w / 2), Math.round(y + py * z + oy - h / 2), w, h); };
  if (p.tipo === 'palmeira') {
    const alt = 12 + Math.round(p.v * 40) % 5, cv = (p.v * 100 % 1 - 0.5) * 0.25;
    for (let z = 0; z < alt; z++) camada(z, z % 3 ? '#7a5a34' : '#5e4426', 2, 2, cv * z, 0);
    const z = alt, tx = cv * z, bal = Math.sin(tempo * 2 + p.v * 9) * 0.5;
    [[-1, 0], [1, 0], [0, -1], [0, 1], [-0.7, 0.7], [0.7, -0.7]].forEach(([a, b], k) => {
      for (let r = 1; r <= 5; r++) camada(z - r * 0.25, r < 4 ? '#3a8a33' : '#2a6b2c', 2, 2, tx + a * r + bal, b * r);
    });
    camada(z + 0.5, '#6cc24a', 2, 2, tx, 0);
  } else if (p.tipo === 'pinheiro') {
    const alt = 10 + Math.round(p.v * 37) % 5;
    for (let z = 0; z < alt; z++) { const w = Math.max(1, Math.round((alt - z) * 0.7)); camada(z, z > alt - 3 ? '#e8eef5' : z % 2 ? '#2f5a3a' : '#22402c', w, w); }
  } else if (p.tipo === 'pilar') {
    const alt = 14 + Math.round(p.v * 53) % 8;
    for (let z = 0; z < alt; z++) { const w = 9 - Math.floor(z / 5); camada(z, z === alt - 1 ? '#f6c886' : Math.floor(z / 2) % 2 ? '#a24f2e' : '#c8653a', w, w - 1); }
  } else if (p.tipo === 'farol') {
    for (let z = 0; z < 18; z++) camada(z, Math.floor(z / 3) % 2 ? '#e8344e' : '#f3ead8', 4, 4);
    camada(18, '#14161c', 4, 4);
    if (Math.floor(tempo * 2) % 2) { camada(19, '#fff08a', 4, 4); ctx.globalAlpha = 0.25; camada(19, '#fff08a', 14, 14); ctx.globalAlpha = 1; }
  } else if (p.tipo === 'predio') {
    // prédio: caixa empilhada, com janelas acesas nas fachadas
    const alt = 6 + Math.round(p.v * 24), w = 11 + Math.round(p.v * 7) % 5;
    for (let z = 0; z < alt; z++) {
      camada(z, z % 2 ? '#262b38' : '#2c3240', w, w);
      if (z % 3 === 1) {
        ctx.fillStyle = '#ffd27a';
        const X = x + px * z - w / 2, Y = y + py * z - w / 2;
        for (let k = 1; k < w - 1; k += 2) {
          if (hash2(k, z, Math.round(p.v * 999)) > 0.45) ctx.fillRect(Math.round(X + k), Math.round(Y), 1, 1);
          if (hash2(z, k, Math.round(p.v * 777)) > 0.45) ctx.fillRect(Math.round(X), Math.round(Y + k), 1, 1);
          if (hash2(k + 50, z, Math.round(p.v * 555)) > 0.45) ctx.fillRect(Math.round(X + k), Math.round(Y + w - 1), 1, 1);
          if (hash2(z + 50, k, Math.round(p.v * 333)) > 0.45) ctx.fillRect(Math.round(X + w - 1), Math.round(Y + k), 1, 1);
        }
      }
    }
    camada(alt, '#3a3f4c', w, w); camada(alt + 0.2, '#4a5060', w - 4, w - 4);
    if (alt > 22 && Math.floor(tempo * 1.5) % 2) camada(alt + 3, '#ff3b4b', 1, 1);
  } else if (p.tipo === 'vulcao') {
    const alt = 14 + Math.round(p.v * 61) % 6;
    for (let z = 0; z < alt; z++) { const w = Math.max(5, 22 - z); camada(z, z % 2 ? '#2b2020' : '#3e2e2a', w, w - 2); }
    camada(alt, '#1a0e0c', 6, 5); camada(alt + 0.1, Math.floor(tempo * 5) % 2 ? '#ff8a1a' : '#ffc23a', 4, 3);
    // fumaça subindo da cratera
    for (let k = 0; k < 4; k++) { const u = (tempo * 0.4 + k / 4 + p.v) % 1; ctx.globalAlpha = (1 - u) * 0.5; camada(alt + 2 + u * 22, '#5a5452', 3 + Math.round(u * 8), 3 + Math.round(u * 8)); }
    ctx.globalAlpha = 1;
  } else if (p.tipo === 'rocha') {
    const alt = 7 + Math.round(p.v * 13) % 5;
    for (let z = 0; z < alt; z++) { const w = Math.max(2, 7 - Math.floor(z * 0.6)); camada(z, z % 2 ? '#241c1e' : '#30262a', w, w); }
  } else if (p.tipo === 'iceberg') {
    for (let z = 0; z < 7; z++) camada(z, z < 2 ? '#9fd8ee' : z % 2 ? '#e8f4fa' : '#ffffff', 10 - z, 7 - Math.floor(z * 0.7));
  }
}
// sombra do objeto alto (o sol vem de cima/esquerda)
export function sombraProp(ctx, p, x, y) {
  const alt = { palmeira: 14, pinheiro: 12, pilar: 18, farol: 18, iceberg: 6, predio: 6 + Math.round((p.v || 0) * 24), vulcao: 16, rocha: 9 }[p.tipo] || 10;
  ctx.fillStyle = 'rgba(0,10,30,.28)';
  const larg = p.tipo === 'predio' ? 13 : p.tipo === 'vulcao' ? 12 : p.tipo === 'pilar' ? 7 : 3;
  for (let k = 0; k < alt; k += 2) ctx.fillRect(Math.round(x + k * 0.45 - (larg > 3 ? larg / 2 : 0)), Math.round(y + k * 0.35 - (larg > 3 ? larg / 2 : 0)), larg, larg);
}

// ---------- objetos com altura no estilo novo (câmera inclinada) ----------
// P(x, y, z) -> [sx, sy, escala]; fy = achatamento das coisas deitadas
function fatias(ctx, P, x, y, alt, n, fy, desenha) {
  for (let i = 0; i <= n; i++) { const t = i / n, [sx, sy, e] = P(x, y, alt * t); desenha(sx, sy, e, t, i); }
}
const elipse = (ctx, cx, cy, rx, ry, cor) => { ctx.fillStyle = cor; ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, 6.283); ctx.fill(); };
function tom(c1, c2, t) { const a = rgb(c1), b = rgb(c2); return `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`; }
export function alturaProp(p) {
  return { palmeira: 15, pinheiro: 13, pilar: 22, farol: 20, iceberg: 7, predio: 8 + Math.round((p.v || 0) * 30), vulcao: 20, rocha: 10 }[p.tipo] || 10;
}
export function sombraProp3D(ctx, p, P, x, y, fy) {
  const alt = alturaProp(p), [bx, by, e] = P(x, y, 0), [tx, ty] = P(x + alt * 0.55, y + alt * 0.4, 0);
  const larg = (p.tipo === 'predio' ? 7 : p.tipo === 'vulcao' ? 11 : p.tipo === 'pilar' ? 5 : p.tipo === 'iceberg' ? 5 : 3) * e;
  ctx.strokeStyle = 'rgba(0,12,35,.22)'; ctx.lineCap = 'round'; ctx.lineWidth = larg * 1.6;
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty); ctx.stroke();
}
export function prop3D(ctx, p, P, x, y, tempo, fy) {
  const alt = alturaProp(p);
  if (p.tipo === 'palmeira') {
    const cv = (p.v * 100 % 1 - 0.5) * 0.5, bal = Math.sin(tempo * 2 + p.v * 9) * 0.6;
    const [bx, by, e] = P(x, y, 0), [mx, my] = P(x + cv * alt * 0.3, y, alt * 0.55), [tx, ty, et] = P(x + cv * alt, y, alt);
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 1.7 * e; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(mx, my, tx, ty); ctx.stroke();
    ctx.strokeStyle = '#8a6438'; ctx.lineWidth = 0.7 * e; ctx.beginPath(); ctx.moveTo(bx - 0.3 * e, by); ctx.quadraticCurveTo(mx - 0.3 * e, my, tx - 0.3 * et, ty); ctx.stroke();
    for (let i = 0; i < 7; i++) {
      const an = i / 7 * 6.283 + p.v * 5 + bal * 0.1, r = 5.2 * et;
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(an); ctx.scale(1, fy);
      ctx.fillStyle = i % 2 ? '#2f8a35' : '#49ad3f'; ctx.beginPath(); ctx.ellipse(r * 0.55, 0, r * 0.62, r * 0.2, 0.15, 0, 6.283); ctx.fill();
      ctx.restore();
    }
    elipse(ctx, tx, ty, 1.2 * et, 1.2 * et * fy, '#7cd655');
  } else if (p.tipo === 'pinheiro') {
    fatias(ctx, P, x, y, alt, 9, fy, (sx, sy, e, t, i) => {
      const r = (1 - t) * 5.5 + 0.4, neve = t > 0.75;
      elipse(ctx, sx, sy, r * e, r * e * fy, neve ? tom('#cfe0ec', '#ffffff', t) : (i % 2 ? '#2f5a3a' : tom('#1e3a28', '#3d6e48', t)));
    });
  } else if (p.tipo === 'pilar') {
    fatias(ctx, P, x, y, alt, 14, fy, (sx, sy, e, t) => {
      const r = 4.6 - Math.floor(t * 3) * 0.6;
      elipse(ctx, sx, sy, r * e, r * 0.85 * e * fy, t > 0.97 ? '#f2c486' : tom('#7a3a22', '#d0703e', (Math.sin(t * 18) + 1) * 0.35 + t * 0.3));
    });
  } else if (p.tipo === 'farol') {
    fatias(ctx, P, x, y, alt, 12, fy, (sx, sy, e, t) => elipse(ctx, sx, sy, 2.1 * e, 2.1 * e * fy, Math.floor(t * 6) % 2 ? '#e8344e' : '#f3ead8'));
    const [tx, ty, e] = P(x, y, alt + 1.5);
    elipse(ctx, tx, ty, 2 * e, 2 * e * fy, '#14161c');
    if (Math.floor(tempo * 2) % 2) { const g = ctx.createRadialGradient(tx, ty, 0, tx, ty, 9 * e); g.addColorStop(0, 'rgba(255,240,138,.9)'); g.addColorStop(1, 'rgba(255,240,138,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(tx, ty, 9 * e, 0, 6.283); ctx.fill(); }
  } else if (p.tipo === 'predio') {
    const w = (11 + Math.round(p.v * 7) % 5) / 2, sd = Math.round(p.v * 999);
    const C = [[-w, -w], [w, -w], [w, w], [-w, w]];
    const base = C.map(([dx, dy]) => P(x + dx, y + dy, 0)), topo = C.map(([dx, dy]) => P(x + dx, y + dy, alt));
    const face = (i, j, cor) => { ctx.fillStyle = cor; ctx.beginPath(); ctx.moveTo(base[i][0], base[i][1]); ctx.lineTo(base[j][0], base[j][1]); ctx.lineTo(topo[j][0], topo[j][1]); ctx.lineTo(topo[i][0], topo[i][1]); ctx.closePath(); ctx.fill(); };
    // faces que a câmera vê: a da frente (y maior) e a lateral virada pro centro
    const [cx] = P(x, y, 0), centro = cx < W_CENTRO();
    face(3, 2, '#2a3040');
    if (centro) face(1, 2, '#222736'); else face(0, 3, '#222736');
    // janelas acesas
    ctx.fillStyle = '#ffd27a';
    for (let zi = 1; zi < alt - 1; zi += 2.2) for (let k = 1; k < 2 * w - 1; k += 2) {
      if (hash2(k, Math.round(zi), sd) < 0.5) continue;
      const [qx, qy, qe] = P(x - w + k, y + w, zi); ctx.fillRect(qx - 0.4 * qe, qy - 0.5 * qe, 0.9 * qe, 0.9 * qe);
    }
    ctx.fillStyle = '#3e4454'; ctx.beginPath(); topo.forEach(([a1, b1], i) => i ? ctx.lineTo(a1, b1) : ctx.moveTo(a1, b1)); ctx.closePath(); ctx.fill();
    const [tx, ty, te] = P(x, y, alt); elipse(ctx, tx, ty, w * 0.45 * te, w * 0.45 * te * fy, '#4d5466');
    if (alt > 26 && Math.floor(tempo * 1.5) % 2) { const [rx, ry, re] = P(x, y, alt + 3); elipse(ctx, rx, ry, 0.8 * re, 0.8 * re, '#ff3b4b'); }
  } else if (p.tipo === 'vulcao') {
    fatias(ctx, P, x, y, alt, 14, fy, (sx, sy, e, t) => { const r = 11 - t * 8; elipse(ctx, sx, sy, r * e, r * 0.85 * e * fy, tom('#241a1a', '#5a463e', t * 0.8 + (t > 0.6 ? 0.2 : 0))); });
    const [tx, ty, e] = P(x, y, alt + 0.2);
    elipse(ctx, tx, ty, 2.8 * e, 2.4 * e * fy, '#1a0e0c');
    elipse(ctx, tx, ty, 2 * e, 1.6 * e * fy, Math.floor(tempo * 5) % 2 ? '#ff8a1a' : '#ffc23a');
    for (let k = 0; k < 5; k++) { const u = (tempo * 0.35 + k / 5 + p.v) % 1, [fx, fyy, fe] = P(x + u * 6, y - u * 3, alt + 2 + u * 26);
      ctx.globalAlpha = (1 - u) * 0.45; elipse(ctx, fx, fyy, (2 + u * 7) * fe, (2 + u * 7) * fe, '#5a5452'); }
    ctx.globalAlpha = 1;
  } else if (p.tipo === 'rocha') {
    fatias(ctx, P, x, y, alt, 8, fy, (sx, sy, e, t) => { const r = 3.6 - t * 2.4; elipse(ctx, sx, sy, r * e, r * e * fy, tom('#1e1618', '#463a3a', t)); });
  } else if (p.tipo === 'iceberg') {
    fatias(ctx, P, x, y, alt, 6, fy, (sx, sy, e, t) => { const r = 5.5 - t * 3; elipse(ctx, sx, sy, r * e, r * 0.75 * e * fy, t < 0.2 ? '#9fd8ee' : tom('#dff0f8', '#ffffff', t)); });
  }
}
let W_CENTRO = () => 96;
export function centroDaTela(f) { W_CENTRO = f; }

// paisagem de cada etapa: a 1ª é sempre o Arquipélago; as outras 3 saem sorteadas (pela semente) entre
// Cânion, Fiorde, Cidade à noite e Vulcão — cada campanha tem um roteiro diferente
export function temaDaEtapa(semente, etapa) {
  if (etapa <= 1) return 0;
  if (etapa >= 5) return 5;
  const L = [1, 2, 3, 4];
  let a = (semente ^ 0x5bd1e995) >>> 0;
  for (let i = L.length - 1; i > 0; i--) { a = (Math.imul(a, 1103515245) + 12345) >>> 0; const k = a % (i + 1); [L[i], L[k]] = [L[k], L[i]]; }
  return L[(etapa - 2) % L.length];
}
