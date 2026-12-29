// Armas novas (29/12/2026, escolhidas pelo Lucas): Raio em cadeia, Lança-chamas, Bumerangue, Ricochete e Elo.
// Aqui ficam os números, o jeito de atirar e de andar de cada tiro e os desenhos. Quem acerta em quem fica no jogo.js e no perseguicao.js.
// Tipos de tiro: l (comum), z (laser), m (míssil), r (raio, só na perseguição), c (chama), b (bumerangue), q (ricochete), e (onda do elo).
import * as LZ from './luzes.js';

export const NOMES = ['laranja', 'azul', 'verde', 'raio', 'chama', 'bumerangue', 'ricochete', 'elo'];   // a ordem vai pela rede: arma nova entra só no fim
export const TITULO = { laranja: 'LEQUE', azul: 'LASER', verde: 'MÍSSIL', raio: 'RAIO', chama: 'CHAMAS', bumerangue: 'BUMERANGUE', ricochete: 'RICOCHETE', elo: 'ELO' };
export const PADRAO = ['laranja', 'azul', 'verde'];
const COR = { l: '#ff9a2e', z: '#3fa8ff', m: '#5dff8a', r: '#ffe92e', c: '#ff9a3c', b: '#4fe6ff', q: '#ffbe2e', e: '#dfe8ff' };
export const cor = b => b.cor || COR[b.tipo] || COR.l;
export const calor = u => u < 0.22 ? '#fff4dc' : u < 0.55 ? '#ffb347' : '#ff5a1e';   // chama: branca na saída, vermelha na ponta

export const RAIO = { SALTOS: [1, 2, 3, 4], DANO: [2.7, 3.4, 4.1, 5], PERDE: 0.8, LADO: 46, LONGE: 210, PULO: 58 };
export const ELO = { FEIXE: [26, 34, 42, 52], CORTA: [5, 7, 9, 12], ONDA: [0.6, 0.52, 0.45, 0.38], DANO: [5, 6, 7, 8.5] };
const CHAMA = { ALCANCE: [66, 76, 88, 102], DANO: [2.7, 3.4, 4.2, 5.2], VIDA: 0.34 };
const BUM = { N: [1, 2, 3, 3], DANO: [11, 9.5, 11, 14], IDA: 640, FREIO: 720, PEGA: 14, ERROU: 900 };
const RIC = { ANG: [[-0.3, 0.3], [-0.38, 0, 0.38], [-0.55, -0.2, 0.2, 0.55], [-0.7, -0.35, 0, 0.35, 0.7]], DANO: [1.8, 1.7, 1.7, 1.9], QUICA: [3, 4, 5, 6], GANHA: 1.25 };

// atira uma das armas novas. B = tiro comum pronto; em = { raio(dano, saltos), onda(dano) } fazem o que não é um tiro que anda
export function atirar(p, lista, x, y, B, em) {
  const lv = p.nivel, i = lv - 1, agora = performance.now();
  if (p.arma === 'raio') {
    p.cd = 0.17; B(0, 0, 'l', 0.9 + lv * 0.12, { cor: COR.r }); p.cdM -= p.cd;
    if (p.cdM <= 0) { p.cdM = lv < 3 ? 0.34 : 0.28; em.raio(RAIO.DANO[i], RAIO.SALTOS[i]); }
  } else if (p.arma === 'chama') {
    p.cd = 0.066; const a = (Math.random() - 0.5) * 0.30, v = CHAMA.ALCANCE[i] / CHAMA.VIDA;
    lista.push({ x: x + (Math.random() - 0.5) * 3, y: y - 9, vx: Math.sin(a) * v, vy: -Math.cos(a) * v, tipo: 'c', dmg: CHAMA.DANO[i], vida: CHAMA.VIDA, max: CHAMA.VIDA, larg: 3, fura: new Set(), sem: Math.random() });
  } else if (p.arma === 'bumerangue') {
    p.cd = 0.2; B(0, 0, 'l', 1.2, { cor: COR.b }); p.bum = p.bum || [];
    for (let k = 0; k < BUM.N[i]; k++) {
      if ((p.bum[k] || 0) > agora || agora - (p.bumUlt || 0) < 200) continue;
      p.bum[k] = agora + 2600; p.bumUlt = agora; p.bumLado = -(p.bumLado || 1);   // se o tiro sumir por qualquer motivo, a mão volta sozinha
      lista.push({ x: x + p.bumLado * 4, y: y - 8, vx: p.bumLado * 62, vy: -BUM.IDA, tipo: 'b', dmg: BUM.DANO[i], larg: 7, fura: new Set(), dono: p, mao: k, volta: false, idade: 0 });
    }
  } else if (p.arma === 'ricochete') {
    p.cd = 0.2; for (const a of RIC.ANG[i]) B(a * 6, a, 'q', RIC.DANO[i], { quica: RIC.QUICA[i], vida: 2.6 });
  } else if (p.arma === 'elo') {
    p.cd = 0.15; const so = !em.par; B(-3, 0, 'l', so ? 1 : 0.8, { cor: COR.e }); B(3, 0, 'l', so ? 1 : 0.8, { cor: COR.e }); p.cdM -= p.cd;
    if (p.cdM <= 0) { p.cdM = ELO.ONDA[i]; if (!so) em.onda(ELO.DANO[i]); }
  }
}
// tiros que não andam em linha reta. Devolve 'fim' quando some, 'quica' quando bate na borda, 'pego' quando volta pra mão
export function andar(b, dt, W, H) {
  if (b.tipo === 'c') { b.vida -= dt; const u = 1 - b.vida / b.max; b.larg = 3 + u * 7; b.vx *= 1 - dt * 1.5; return null; }
  if (b.tipo === 'q') {
    b.vida -= dt; let bateu = false;
    if (b.quica > 0) { if (b.x < 4 && b.vx < 0 || b.x > W - 4 && b.vx > 0) { b.vx = -b.vx; bateu = true; } if (b.y < 8 && b.vy < 0) { b.vy = -b.vy; bateu = true; } }
    if (bateu) { b.quica--; b.dmg *= RIC.GANHA; return 'quica'; } return null;
  }
  if (b.tipo === 'b') {
    const p = b.dono, agora = performance.now(); b.idade += dt; b.vy = Math.min(430, b.vy + BUM.FREIO * dt);
    if (!b.volta) { b.vx -= b.vx * dt * 0.8; if (b.vy >= 0) { b.volta = true; b.fura.clear(); } }   // na volta acerta todo mundo de novo
    else { const q = Math.max(-1, Math.min(1, (p.x - b.x) / 12)) * 105; b.vx += (q - b.vx) * Math.min(1, dt * 5); if (Math.hypot(p.x - b.x, p.y - b.y) < BUM.PEGA) { p.bum[b.mao] = agora + 40; return 'pego'; } }
    if (b.x < 6 && b.vx < 0 || b.x > W - 6 && b.vx > 0) b.vx = 0;
    if (b.y > H + 8) { p.bum[b.mao] = agora + BUM.ERROU; return 'fim'; }
  }
  return null;
}
// ponto do segmento a-b mais perto de (x, y): [x, y, distância]
export function noSegmento(ax, ay, bx, by, x, y) {
  const dx = bx - ax, dy = by - ay, k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), px = ax + dx * k, py = ay + dy * k;
  return [px, py, Math.hypot(x - px, y - py)];
}

// ---------- desenhos ----------
const guarda = {};
export function bumerangue() {
  if (guarda.b) return guarda.b; const c = guarda.b = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
  const asa = (r, s) => { x.strokeStyle = s; x.lineWidth = r; x.lineJoin = 'round'; x.lineCap = 'round'; x.beginPath(); x.moveTo(20, 66); x.quadraticCurveTo(40, 24, 48, 24); x.quadraticCurveTo(56, 24, 76, 66); x.stroke(); };
  asa(23, '#0b3a4c'); asa(17, '#22b8dc'); asa(9, '#8ff2ff'); x.translate(0, -2); asa(3, '#ffffff'); return c;
}
function labareda(k) {
  k = Math.max(0, k); const n = 'f' + k; if (guarda[n]) return guarda[n]; const c = guarda[n] = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d'), g = x.createRadialGradient(24, 27, 0, 24, 24, 24);
  [[['#ffffff', 0], ['#fff2c0', 0.4], ['#ffb93c', 0.72], ['#ff8a1e00', 1]], [['#fff6cf', 0], ['#ffd257', 0.32], ['#ff8f1f', 0.7], ['#ff6a1200', 1]], [['#ffe08a', 0], ['#ffa22a', 0.3], ['#f2560f', 0.68], ['#d83a0a00', 1]], [['#ffb04a', 0], ['#ea5a14', 0.34], ['#8a2a12', 0.7], ['#4a1c1400', 1]]][k].forEach(([q, p]) => g.addColorStop(p, q));
  x.fillStyle = g; x.fillRect(0, 0, 48, 48); return c;
}
// raio: linha quebrada que muda a cada instante. pts = pontos na tela
export function relampago(ctx, pts, larg, cor, a, sem) {
  if (pts.length < 2 || a <= 0) return; const go = ctx.globalCompositeOperation, ga = ctx.globalAlpha, L = []; let n = sem * 97; const r = () => { n = (n * 16807 + 11) % 2147483647; return n / 2147483647 - 0.5; };
  for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], d = Math.hypot(x1 - x0, y1 - y0) || 1, q = Math.max(2, Math.round(d / 11)), nx = -(y1 - y0) / d, ny = (x1 - x0) / d; for (let j = 0; j < q; j++) { const k = j / q, s = j ? r() * Math.min(11, d * 0.22) : 0; L.push([x0 + (x1 - x0) * k + nx * s, y0 + (y1 - y0) * k + ny * s]); } }
  L.push(pts[pts.length - 1]); ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath(); L.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p));
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = cor; ctx.globalAlpha = ga * a * 0.28; ctx.lineWidth = larg * 4.5; ctx.stroke(); ctx.globalAlpha = ga * a * 0.75; ctx.lineWidth = larg * 1.9; ctx.stroke();
  ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = ga * a; ctx.lineWidth = larg * 0.8; ctx.stroke(); ctx.restore(); ctx.globalCompositeOperation = go;
}
// feixe do elo entre duas naves: fita prateada que pulsa, com um fio elétrico por dentro
export function feixe(ctx, a, b, larg, tempo, k = 1) {
  const ga = ctx.globalAlpha; ctx.save(); ctx.lineCap = 'round'; const linha = (w, c, al, op) => { ctx.globalCompositeOperation = op; ctx.globalAlpha = ga * k * al; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }, p = 1 + 0.12 * Math.sin(tempo * 23);
  linha(larg * 4.4 * p, '#7f9cff', 0.22, 'lighter'); linha(larg * 2.1 * p, '#b9ccff', 0.55, 'lighter'); linha(larg * 0.85, '#ffffff', 0.95, 'source-over'); ctx.restore();
  relampago(ctx, [a, b], larg * 0.55, '#a8c0ff', 0.7 * k, 1 + Math.floor(tempo * 18));
  for (const q of [a, b]) LZ.ponto(ctx, q[0], q[1], larg * 4.2, '#b9ccff', 0.8 * k);
}
// um tiro novo na vista de cima. P = C.proj com a altura já escolhida; img = carimbo do tiro comum tingido
export function desenhar(ctx, b, P, a, carimba, gota) {
  if (b.tipo === 'c') {   // jato de fogo: cada tiro são várias labaredas coladas, opacas (só com luz somada ele sumia no chão claro)
    const u0 = 1 - b.vida / b.max, ga = ctx.globalAlpha;
    for (let j = 4; j >= 0; j--) { const u = u0 - j * 0.042; if (u < 0) continue; const s = b.sem * 40 + j * 2.4, larga = 1 + u * 7.5, dt = j * 0.042 * b.max, [x, y, e] = P(b.x - b.vx * dt + Math.sin(s + u * 9) * larga * 0.5, b.y - b.vy * dt), r = (3.2 + u * 10.5) * e, im = labareda(Math.min(3, Math.floor(u * 3.1 + (b.sem - 0.5) * 0.7 + 0.35))); ctx.globalAlpha = ga * a * Math.min(1, (1 - u) * 1.7) * 0.9; ctx.drawImage(im, x - r, y - r, r * 2, r * 2); }
    ctx.globalAlpha = ga; const [x, y, e] = P(b.x, b.y); LZ.ponto(ctx, x, y, (6 + u0 * 13) * e, calor(u0), a * (1 - u0) * 0.5); return;
  }
  if (b.tipo === 'b') { const [x, y, e] = P(b.x, b.y); LZ.ponto(ctx, x, y, 10 * e, COR.b, 0.55 * a); carimba(bumerangue(), 18, 18, b.idade * 21, a); return; }
  if (b.tipo === 'q') { const [x, y] = P(b.x, b.y), [x1, y1, e] = P(b.x - b.vx * 0.055, b.y - b.vy * 0.055); LZ.risco(ctx, x1, y1, x, y, 2.2 * e, COR.q, 0.8 * a); carimba(gota, 5, 9, Math.atan2(b.vx, -b.vy), a); return; }
  if (b.tipo === 'e') { const p0 = P(b.x - b.dx, b.y - b.dy), p1 = P(b.x + b.dx, b.y + b.dy), m = P(b.x, b.y - 9), go = ctx.globalCompositeOperation, ga = ctx.globalAlpha; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; for (const [w, c, al] of [[9, '#6f8cff', 0.22], [4, '#b9ccff', 0.6], [1.5, '#ffffff', 1]]) { ctx.globalAlpha = ga * a * al * b.forca; ctx.strokeStyle = c; ctx.lineWidth = w * m[2]; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.quadraticCurveTo(m[0], m[1], p1[0], p1[1]); ctx.stroke(); } ctx.restore(); ctx.globalCompositeOperation = go; }
}
