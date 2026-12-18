// Nuvens feitas de centenas de bolinhas iluminadas (sol no alto à esquerda).
// Cada nuvem é desenhada UMA vez (cache) e depois só "carimbada" na tela.
import { proj, achata, CAM } from './camera.js';

function rnd(seed) { let t = seed >>> 0; return () => { t = (t + 0x6D2B79F5) >>> 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
const h2 = (a, b, s) => { let h = (a * 374761393 + b * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

const cache = new Map();
const K = 3.2; // resolução do desenho (pixels por unidade do plano)
// lobos: [[cx, cy, r], ...] em unidades do plano; escuro: 0..0.2 (base da torre); tinta: cor por cima (noite, vulcão)
export function sprite(lobos, seed, escuro = 0, tinta = null) {
  const key = JSON.stringify(lobos) + '|' + seed + '|' + escuro + '|' + tinta;
  if (cache.has(key)) return cache.get(key);
  const R = rnd(seed), V = () => 1 + (R() - 0.5) * 0.45;           // ~22% de variação
  const L = lobos.map(([cx, cy, rx]) => { const r1 = rx * V(); return [cx, cy, r1, r1 * 0.74 * V(), R() * 6.3, R() * 6.3]; });
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [cx, cy, rx] of L) { x0 = Math.min(x0, cx - rx - 26); x1 = Math.max(x1, cx + rx + 26); y0 = Math.min(y0, cy - rx - 26); y1 = Math.max(y1, cy + rx + 26); }
  const w = Math.ceil((x1 - x0) * K), h = Math.ceil((y1 - y0) * K);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const pts = [];
  for (const [lx, ly, rx, ry, f0, f1] of L) {
    const n = Math.round(420 * (rx * ry) / (62 * 46));
    for (let i = 0; i < n; i++) {
      const an = R() * 6.283, borda = 1 + 0.14 * Math.sin(2 * an + f0) + 0.09 * Math.sin(3 * an + f1);
      const r = Math.sqrt(R()) * borda * (0.75 + 0.25 * Math.sin(an * 3 + f0));
      pts.push([lx + Math.cos(an) * r * rx, ly + Math.sin(an) * r * ry, (4 + (1 - Math.min(1, r)) * 13 + R() * 6) * (rx / 62) ** 0.4, R(), rx, ry, lx, ly]);
    }
  }
  pts.sort((p, q) => p[3] - q[3]);
  const cor = v => `rgb(${Math.round(255 * v)},${Math.round(255 * Math.min(1, v * 0.98 + 0.02))},${Math.round(255 * Math.min(1, v * 0.95 + 0.08))})`;
  for (const [px, py, pr, alto, rx, ry, lx, ly] of pts) {
    // luz de um lado só: o lado do sol (alto/esquerda) claro, o outro acinzentado. Sem "miolo" aceso.
    const lado = -((px - lx) / rx) * 0.45 - ((py - ly) / ry) * 0.65;
    const l = Math.max(0.6, Math.min(1, 0.85 + lado * 0.15 + (alto - 0.5) * 0.1)) - escuro;
    const cx = (px - x0) * K, cy = (py - y0) * K, rr = pr * K;
    const g = x.createRadialGradient(cx - rr * 0.4, cy - rr * 0.45, rr * 0.05, cx, cy, rr);
    g.addColorStop(0, cor(Math.min(1, l + 0.09))); g.addColorStop(0.6, cor(l)); g.addColorStop(1, cor(l * 0.82));
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.fill();
  }
  if (tinta) { x.globalCompositeOperation = 'source-atop'; x.globalAlpha = 0.62; x.fillStyle = tinta; x.fillRect(0, 0, w, h); }
  const o = { c, w: w / K, h: h / K, ox: x0, oy: y0, rx: Math.max(...L.map(l => Math.abs(l[0]) + l[2])), ry: Math.max(...L.map(l => Math.abs(l[1]) + l[3])) };
  cache.set(key, o);
  if (cache.size > 80) cache.delete(cache.keys().next().value);
  return o;
}
let sombraSpr = null, brancoSpr = null;
function branco() {
  if (brancoSpr) return brancoSpr;
  const c = document.createElement('canvas'); c.width = 96; c.height = 96; const x = c.getContext('2d');
  const g = x.createRadialGradient(48, 48, 4, 48, 48, 48); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 96, 96); return (brancoSpr = c);
}
function sombra() {
  if (sombraSpr) return sombraSpr;
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, 'rgba(0,12,40,.55)'); g.addColorStop(0.6, 'rgba(0,12,40,.3)'); g.addColorStop(1, 'rgba(0,12,40,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return (sombraSpr = c);
}

// quais nuvens existem perto do trecho do mundo [wyA, wyB] (fixas no mundo, geradas pela semente)
const PASSO = 70;
export function nuvensNoTrecho(semente, wyA, wyB, W) {
  const L = [];
  for (let i = Math.floor(wyA / PASSO); i <= Math.ceil(wyB / PASSO); i++) {
    const q = h2(i, 1, semente);
    if (q > 0.3) continue;
    const tipo = q < 0.025 ? 'torre' : q < 0.06 ? 'baixa' : q < 0.13 ? 'emendada' : 'solta';
    const x = -50 + h2(i, 2, semente) * (W + 100), wy = i * PASSO + h2(i, 3, semente) * PASSO, sd = Math.floor(h2(i, 4, semente) * 1e6);
    const r = (tipo === 'torre' ? 26 : 15) + h2(i, 5, semente) * 14;
    let lobos;
    if (tipo === 'emendada') { const n = 2 + (h2(i, 6, semente) > 0.5 ? 1 : 0); lobos = [[0, 0, r]]; for (let k = 1; k < n; k++) lobos.push([(k % 2 ? 1 : -1) * r * (1 + h2(i, 7 + k, semente) * 0.4), (h2(i, 9 + k, semente) - 0.5) * r * 0.8, r * (0.6 + h2(i, 11 + k, semente) * 0.3)]); }
    else lobos = [[0, 0, tipo === 'baixa' ? r * 1.1 : r]];
    const z = tipo === 'baixa' ? CAM.ALT + 2 : 75 + h2(i, 13, semente) * 45;
    L.push({ id: i, tipo, x, wy, sd, lobos, z, r });
  }
  return L;
}
const PERFIL_TORRE = [[0, 1.0, 0.16], [12, 1.03, 0.12], [24, 0.95, 0.09], [36, 0.87, 0.06], [48, 0.81, 0.04], [60, 0.78, 0.03], [72, 0.8, 0.02], [84, 0.88, 0.01], [96, 1.12, 0], [106, 1.32, 0]];
function lobosTorre(r) { return [[0, 0, r], [r * 0.45, r * 0.15, r * 0.55], [-r * 0.4, -r * 0.1, r * 0.5]]; }

// sombras no chão (bem grandes e borradas, longe da nuvem: mostram a altura)
export function desenharSombras(ctx, lista, telaY, S) {
  const sp = sombra(), fy = achata();
  for (const n of lista) {
    const y = telaY(n.wy, S), alt = n.tipo === 'torre' ? 60 : n.z;
    const [sx, sy, e] = proj(n.x + alt * 0.35, y + alt * 0.25, 0);
    const rx = (n.tipo === 'emendada' ? n.r * 2.2 : n.tipo === 'torre' ? n.r * 1.4 : n.r * 1.2) * e, ry = rx * 0.75 * fy;
    if (sy < -ry || sy > 10000) continue;
    ctx.globalAlpha = n.tipo === 'baixa' ? 0.25 : 0.4;
    ctx.drawImage(sp, sx - rx, sy - ry, rx * 2, ry * 2);
  }
  ctx.globalAlpha = 1;
}
function carimbar(ctx, spr, x, y, z, alpha, Hs) {
  const [sx, sy, e] = proj(x, y, z), fy = achata();
  const w = spr.w * e, h = spr.h * e * fy;
  if (sy + h < 0 || sy - h > Hs) return;
  ctx.globalAlpha = alpha;
  ctx.drawImage(spr.c, sx + spr.ox * e, sy + spr.oy * e * fy, w, h);
}
// as nuvens em si (por cima dos aviões); devolve o quanto o jogador está "dentro" de uma nuvem baixa (0..1)
export function desenharNuvens(ctx, lista, telaY, S, tinta, Hs, px, py) {
  let dentro = 0;
  const ord = lista.slice().sort((a, b) => a.z - b.z);
  for (const n of ord) {
    const y = telaY(n.wy, S);
    if (n.tipo === 'torre') {
      PERFIL_TORRE.forEach(([dz, k, esc], j) => carimbar(ctx, sprite(lobosTorre(Math.round(n.r * k)), n.sd + j, esc, tinta), n.x + Math.sin(j * 1.7 + n.sd) * 5, y + Math.cos(j * 1.3) * 4, dz, 0.98, Hs));
      continue;
    }
    const spr = sprite(n.lobos, n.sd, 0, tinta);
    if (n.tipo === 'baixa') {
      const d = Math.hypot((px - n.x) / (n.r * 1.1), (py - y) / (n.r * 0.8));
      dentro = Math.max(dentro, Math.max(0, Math.min(1, (1.15 - d) * 1.6)));
      carimbar(ctx, spr, n.x, y, n.z, 0.6, Hs);
    } else carimbar(ctx, spr, n.x, y, n.z, 0.95, Hs);
  }
  ctx.globalAlpha = 1;
  return dentro;
}
// véu de quando a nave atravessa uma nuvem
export function veu(ctx, forca, W, H, tempo) {
  if (forca <= 0) return;
  const g = ctx.createRadialGradient(W / 2, H * 0.7, 20, W / 2, H * 0.6, H * 0.75);
  g.addColorStop(0, `rgba(255,255,255,${0.12 * forca})`); g.addColorStop(1, `rgba(236,243,252,${0.6 * forca})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const sp = branco();
  for (let i = 0; i < 8; i++) {
    const u = (tempo * 0.9 + h2(i, 7, 3)) % 1, x = h2(i, Math.floor(tempo * 0.9 + h2(i, 7, 3)), 5) * W, y = -40 + u * (H + 80), r = 18 + h2(i, 2, 9) * 30;
    ctx.globalAlpha = 0.35 * forca * Math.sin(u * Math.PI);
    ctx.drawImage(sp, x - r, y - r * 1.4, r * 2, r * 2.8);
  }
  ctx.globalAlpha = 1;
}
