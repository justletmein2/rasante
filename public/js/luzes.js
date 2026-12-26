// Luzes que NADA escurece: pisca-piscas das naves e o brilho dos tiros. São somadas por cima da tela pronta,
// depois da noite, das nuvens e do clima (pedido do Lucas: a Carol não enxergava a nave dela no escuro).
const halos = {};
function halo(cor) {
  if (halos[cor]) return halos[cor];
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d');
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.16, cor); g.addColorStop(0.45, cor + '66'); g.addColorStop(1, cor + '00');
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  return (halos[cor] = c);
}
export function ponto(ctx, sx, sy, r, cor, a = 1) {
  if (a <= 0.01 || r <= 0) return;
  const ga = ctx.globalAlpha, go = ctx.globalCompositeOperation, sm = ctx.imageSmoothingEnabled;
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ga * Math.min(1, a); ctx.imageSmoothingEnabled = true;
  ctx.drawImage(halo(cor), sx - r, sy - r, r * 2, r * 2);
  ctx.globalAlpha = ga; ctx.globalCompositeOperation = go; ctx.imageSmoothingEnabled = sm;
}
export function risco(ctx, x0, y0, x1, y1, larg, cor, a = 1) {
  const ga = ctx.globalAlpha, go = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.strokeStyle = cor;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
  ctx.globalAlpha = ga * a * 0.35; ctx.lineWidth = larg * 2.2; ctx.stroke();
  ctx.globalAlpha = ga * a * 0.6; ctx.lineWidth = larg; ctx.stroke();
  ctx.globalAlpha = ga; ctx.globalCompositeOperation = go;
}
export const VERM = '#ff3040', VERDE = '#2dff7a', BRANCO = '#e8f4ff', FOGO = '#ff9a3c';
// ritmo de avião de verdade: vermelha na ponta esquerda e verde na direita pulsando; branca dá dois estalos e espera
export function ritmo(tempo, fase = 0) {
  const u = (tempo + fase * 0.37) % 1.2, estalo = u < 0.07 || (u > 0.16 && u < 0.23) ? 1 : 0;
  const pulso = 0.6 + 0.4 * (Math.sin((tempo + fase * 0.37) * 5.2) > 0 ? 1 : 0);
  return { ponta: pulso, estalo, turbina: 0.65 + 0.2 * Math.sin(tempo * 31 + fase) };
}
// pts = { esq, dir, cima, cauda }: cada um [x, y] na tela; e = pixels por unidade; r = raio base
export function nave(ctx, pts, r, tempo, fase = 0, forca = 1, frio = false) {
  const L = ritmo(tempo, fase);
  ponto(ctx, pts.cauda[0], pts.cauda[1], r * 1.25, frio ? '#7fe9ff' : FOGO, L.turbina * 0.75 * forca);
  ponto(ctx, pts.esq[0], pts.esq[1], r, VERM, L.ponta * forca);
  ponto(ctx, pts.dir[0], pts.dir[1], r, VERDE, L.ponta * forca);
  if (L.estalo) ponto(ctx, pts.cima[0], pts.cima[1], r * 2, BRANCO, forca);
}
// chama da turbina: núcleo claro que afina e some, com um rastro comprido e fraco
const JATO = { q: [['rgba(255,150,70,.55)', 'rgba(255,120,50,0)', 1.25, 1, 0.8], ['rgba(255,236,200,1)', 'rgba(255,170,90,0)', 0.7, 0.42, 1]], f: [['rgba(30,130,255,.60)', 'rgba(20,110,255,0)', 1.5, 2.6, 0.85], ['rgba(60,190,255,.80)', 'rgba(40,150,255,0)', 1.0, 1.4, 0.9], ['rgba(240,252,255,1)', 'rgba(120,220,255,0)', 0.8, 0.40, 1]] };
export function chama(ctx, a, b, larg, k = 1, frio = false) {   // frio: debaixo d'água o motor vira hidrojato
  const go = ctx.globalCompositeOperation, ga = ctx.globalAlpha, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l; ctx.globalCompositeOperation = 'lighter';
  for (const [c0, c1, w, t, al] of JATO[frio ? 'f' : 'q']) { const ex = a[0] + dx * t, ey = a[1] + dy * t, g = ctx.createLinearGradient(a[0], a[1], ex, ey); g.addColorStop(0, c0); g.addColorStop(1, c1); ctx.fillStyle = g; ctx.globalAlpha = ga * al * k; ctx.beginPath(); ctx.moveTo(a[0] + nx * larg * w, a[1] + ny * larg * w); ctx.lineTo(ex + nx * larg * 0.25, ey + ny * larg * 0.25); ctx.lineTo(ex - nx * larg * 0.25, ey - ny * larg * 0.25); ctx.lineTo(a[0] - nx * larg * w, a[1] - ny * larg * w); ctx.fill(); }
  ctx.globalCompositeOperation = go; ctx.globalAlpha = ga;
}
// Diamantes de choque (pedido do Lucas, 26/12/2026): quem usa um rastro personalizado tem o jato supersônico com aqueles losangos
// de luz em fila, na cor do rastro. a = bocal, b = ponta do jato (na tela). Vale na vista de cima, na perseguição, nas cenas e no hangar.
const DIAM = { fumaca: ['#ffb06a'], faiscas: ['#ffc23a'], coracoes: ['#ff4f9a'], arcoiris: ['#ff4a4a', '#ff9a2a', '#ffe14d', '#4fe07a', '#4aa8ff'], cometa: ['#4fb0ff'], fita: ['#ff8a2a', '#46c8ff'] };
const losangos = {};
function losango(cor) {   // luz macia, conta ponto a ponto (branco no miolo, a cor na beirada, sumindo sem borda dura); feito uma vez por cor
  if (losangos[cor]) return losangos[cor]; const c = document.createElement('canvas'); c.width = 64; c.height = 48; const x = c.getContext('2d'), im = x.createImageData(64, 48), K = [1, 3, 5].map(i => parseInt(cor.slice(i, i + 2), 16));
  const sua = (p, q, v) => { const u = Math.max(0, Math.min(1, (v - p) / (q - p))); return u * u * (3 - 2 * u); };
  for (let j = 0; j < 48; j++) for (let i = 0; i < 64; i++) { const u = (i - 31.5) / 32, v = (j - 23.5) / 24, d = (Math.abs(u) ** 1.15) / (u < 0 ? 0.80 : 0.96) + (Math.abs(v) ** 0.95) / 0.74, m = 1 - sua(0.18, 0.74, d), al = (1 - sua(0.42, 1.12, d)) * 0.96 + 0.0, o = (j * 64 + i) * 4; for (let q = 0; q < 3; q++) im.data[o + q] = K[q] + (255 - K[q]) * m; im.data[o + 3] = al * 255; }
  x.putImageData(im, 0, 0); return (losangos[cor] = c);
}
export const temDiamantes = tipo => !!DIAM[tipo];
export function diamantes(ctx, a, b, larg, tipo, t, k = 1) {
  const C = DIAM[tipo]; if (!C) return; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 1.5) return; const N = 5, ga = ctx.globalAlpha, sm = ctx.imageSmoothingEnabled; ctx.save(); ctx.imageSmoothingEnabled = true; ctx.translate(a[0], a[1]); ctx.rotate(Math.atan2(dy, dx));
  for (const [w, al] of [[1.25, 0.34], [0.72, 0.62]]) { const g = ctx.createLinearGradient(0, 0, l, 0); C.forEach((c, i) => g.addColorStop(C.length > 1 ? i / C.length : 0, c + (i ? 'a0' : 'e0'))); if (C.length === 1) g.addColorStop(0.55, C[0] + '80'); g.addColorStop(1, C[C.length - 1] + '00'); ctx.fillStyle = g; ctx.globalAlpha = ga * k * al; ctx.beginPath(); ctx.moveTo(0, -larg * w * 0.8); ctx.bezierCurveTo(l * 0.25, -larg * w * 1.05, l * 0.6, -larg * w * 0.6, l, 0); ctx.bezierCurveTo(l * 0.6, larg * w * 0.6, l * 0.25, larg * w * 1.05, 0, larg * w * 0.8); ctx.fill(); }
  let p = 0.10; for (let i = 0; i < N; i++) { const s = 1 - i * 0.12, v = 0.86 + 0.14 * Math.sin(t * 57 + i * 2.3), w = l * 0.27 * s, h = larg * 2.5 * s * (0.94 + 0.06 * Math.sin(t * 71 + i)), x = l * (p + 0.008 * Math.sin(t * 43 + i * 1.7)); ctx.globalAlpha = ga * k * v * (1 - i * 0.15); ctx.drawImage(losango(C[i % C.length]), x - w * 0.55, -h * 0.72, w * 1.1, h * 1.44); p += 0.205 * s; }
  ctx.restore(); ctx.globalAlpha = ga; ctx.imageSmoothingEnabled = sm;
}
