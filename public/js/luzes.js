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
