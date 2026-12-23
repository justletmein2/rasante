// Momentos de cinema da luta (ideias aprovadas pelo Lucas, 23/12/2026): tiro raspando, chefão se despedaçando, entrada com o nome gigante
// e a manobra em dupla. Aqui ficam as contas e os desenhos; quem manda é o jogo.js.
import * as LZ from './luzes.js';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, v) => { v = cl((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

// ---------- 1. quase acertou ----------
export const RASPAO = { PERTO: 9.5, PONTOS: 30, JANELA: 1800, MAX: 5 };   // distância que conta, pontos de cada um, tempo (ms) pra emendar outro, multiplicador máximo

// ---------- 2. o chefão se despedaça ----------
// pontos do chefão que pegam fogo: [lado, frente/trás, abaixo de quanto da vida]
export const AVARIA = {
  fortaleza: [[-17, -2, 0.75], [7, 9, 0.55], [16, -3, 0.40], [-6, -11, 0.25], [2, 1, 0.12]],
  tufao: [[5, -11, 0.75], [-8, 3, 0.55], [3, 14, 0.40], [-4, -4, 0.25], [8, 5, 0.12]],
  serpente: [[2, -3, 0.5], [-4, 2, 0.2]],
  mae: [[-20, 3, 0.75], [18, -6, 0.55], [7, 10, 0.40], [-9, -9, 0.25], [24, 7, 0.12]],
};
export const LIMITES = [0.75, 0.55, 0.40, 0.25, 0.12];
export const nivelAvaria = f => LIMITES.filter(l => f < l).length;
export const fumos = (tipo, f, k = 1) => (AVARIA[tipo] || []).filter(a => f < a[2]).map(([x, z, l]) => [x, z, k * (0.55 + 0.5 * cl((l - f) / 0.3, 0, 1))]);
// o corpo da Serpente queima da cauda pra cabeça
export const gomoQueima = (j, n, f) => f < 0.80 - 0.75 * (n - j) / n;
export function torto(f, t, tipo) {   // inclinação e tremida: começa na metade da vida e piora
  const d = cl((0.6 - f) / 0.6, 0, 1), m = tipo === 'serpente' ? 0.4 : 1; if (d <= 0) return { rola: 0, incl: 0, dy: 0, dx: 0 };
  return { rola: m * d * (0.20 + 0.13 * Math.sin(t * 1.9) + 0.05 * Math.sin(t * 7.3)), incl: m * d * 0.10 * Math.sin(t * 1.3 + 1), dy: -d * (4 + 2.5 * Math.sin(t * 2.3)), dx: d * 1.4 * Math.sin(t * 9.1) * Math.sin(t * 1.1) };
}

// ---------- 3. entrada do chefão ----------
export const ENTRADA = 2.9;   // segundos com o nome na tela
const INICIO = { fortaleza: 1.6, tufao: 1.5, serpente: 1.7, mae: 0.85 };
// jeito de cada um chegar. Devolve o que somar no desenho dele: { dy, k, rola, incl } (dy = altura; k = tamanho)
export function chegada(tipo, tau, j = 0) {
  const D = INICIO[tipo]; if (!D || tau > D + 0.8) return null;
  if (tipo === 'fortaleza') { const k = ss(0, D, tau); return { dy: 62 * (1 - k), k: 1, rola: 0.25 * (1 - k), incl: 0.30 * (1 - k) }; }                 // fura as nuvens, vindo de cima
  if (tipo === 'serpente') { const k = ss(0.1 + j * 0.07, 1.0 + j * 0.07, tau); return { dy: -84 * (1 - k) + 10 * Math.sin(Math.PI * k), k: 1, rola: 0, incl: -0.9 * (1 - k) * (j ? 0.4 : 1) }; }   // salta de baixo, gomo por gomo
  if (tipo === 'tufao') { const k = ss(0, D, tau); return { dy: -30 * (1 - k), k: 0.55 + 0.45 * k, rola: 1.15 * (1 - k), incl: 0.4 * (1 - k) }; }        // deitado na curva, subindo
  const k = ss(0.62, 0.85, tau); return { dy: 0, k: Math.max(0.02, k * (1 + 0.18 * Math.sin(Math.PI * ss(0.85, 1.3, tau)))), rola: 0, incl: 0, some: tau < 0.60 };   // salto quântico: aparece do nada
}
const fonte = (ctx, s) => { ctx.font = `700 ${s}px Chakra, monospace`; };
// nuvem furada (Fortaleza, Tufão) ou espirro de água/lava/pó (Serpente) em volta do chefão que chega. x, y, e = tela e escala
export function espirro(ctx, x, y, e, tipo, tau, cor) {
  if (tipo === 'mae' || tau < 0 || tau > 1.7) return; const ga = ctx.globalAlpha, base = tipo === 'serpente' ? 0.1 : 0; ctx.save();
  for (let i = 0; i < 26; i++) { const n = tau - base - (i % 3) * 0.16; if (n < 0) continue; const v = n / 1.1; if (v >= 1) continue; const a = i * 2.4 + tipo.length, q = 1 - (1 - v) ** 2.4, r = (10 + 46 * q * (0.6 + 0.4 * ((i * 0.618) % 1))) * e, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r * 0.72, R = (9 + ((i * 0.377) % 1) * 11) * e * (0.55 + 0.75 * q), g = ctx.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, cor); g.addColorStop(0.55, cor + 'aa'); g.addColorStop(1, cor + '00'); ctx.globalAlpha = ga * 0.85 * (1 - v) ** 0.8; ctx.fillStyle = g; ctx.fillRect(X - R, Y - R, R * 2, R * 2); }
  ctx.restore();
}
// faixas de cinema + nome gigante, uma palavra por linha, batendo na tela como carimbo
export function desenharNome(ctx, W, H, tau, nome, frase, cor) {
  if (tau < -0.1 || tau > ENTRADA) return; const sai = ss(ENTRADA - 0.45, ENTRADA, tau), ent = ss(-0.1, 0.25, tau), ga = ctx.globalAlpha, fx = H * 0.085 * ent * (1 - sai);
  ctx.save(); ctx.fillStyle = '#07060f'; ctx.fillRect(0, 0, W, fx); ctx.fillRect(0, H - fx, W, fx);
  let L = nome.toUpperCase().split(' '); const junta = []; for (const w of L) { if (junta.length && (w.length <= 2 || junta[junta.length - 1].length <= 2)) junta[junta.length - 1] += ' ' + w; else junta.push(w); } L = junta;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const tam = L.map(w => { fonte(ctx, 20); return Math.min(40, 20 * (W - 22) / ctx.measureText(w).width); }), alt = tam.reduce((a, b) => a + b * 0.92, 0); let y = H * 0.60 - alt / 2;
  const tr = tau > 0.42 ? Math.exp(-(tau - 0.42) * 9) * 3 : 0; ctx.translate((Math.sin(tau * 91)) * tr, Math.cos(tau * 77) * tr);
  // tarja em diagonal atrás
  { const k = ss(0.02, 0.28, tau), q = 1 - sai, h = alt + 14, inc = 16, x0 = -10, x1 = W + 10; ctx.globalAlpha = ga * 0.80 * q; ctx.fillStyle = '#16142a'; ctx.beginPath(); ctx.moveTo(x0, y - 7 + inc / 2); ctx.lineTo(x0 + (x1 - x0) * k, y - 7 - inc / 2 * k); ctx.lineTo(x0 + (x1 - x0) * k, y - 7 + h - inc / 2 * k); ctx.lineTo(x0, y - 7 + h + inc / 2); ctx.fill(); ctx.globalAlpha = ga * q; ctx.fillStyle = cor; for (const [yy, hh] of [[y - 9.5, 1.6], [y - 7 + h + 1, 1.6]]) { ctx.beginPath(); ctx.moveTo(x1, yy - inc / 2); ctx.lineTo(x1 - (x1 - x0) * k, yy + inc / 2 * k); ctx.lineTo(x1 - (x1 - x0) * k, yy + hh + inc / 2 * k); ctx.lineTo(x1, yy + hh - inc / 2); ctx.fill(); } }
  L.forEach((w, i) => { const a = tau - 0.20 - i * 0.13, k = ss(0, 0.20, a), s = tam[i]; y += s * 0.46; if (a > 0) { const e = 1 + 1.7 * (1 - k) ** 2, dx = sai * W * (i % 2 ? 1 : -1) * 1.1; ctx.save(); ctx.globalAlpha = ga * k * (1 - sai); ctx.translate(W / 2 + dx, y); ctx.rotate(-0.045); ctx.scale(e, e); fonte(ctx, s); ctx.lineWidth = s * 0.16; ctx.strokeStyle = '#0c0a18'; ctx.strokeText(w, 0, 0); const g = ctx.createLinearGradient(0, -s / 2, 0, s / 2); g.addColorStop(0, '#fff6e0'); g.addColorStop(0.55, '#ffe2ae'); g.addColorStop(0.56, cor); g.addColorStop(1, cor); ctx.fillStyle = g; ctx.fillText(w, 0, 0); const br = ss(0, 1, (a - 0.35) / 0.5); if (br > 0 && br < 1) { ctx.globalAlpha *= 0.85 * Math.sin(Math.PI * br); ctx.globalCompositeOperation = 'lighter'; ctx.beginPath(); const X = (br * 1.4 - 0.7) * W; ctx.moveTo(X, -s); ctx.lineTo(X + 14, -s); ctx.lineTo(X - 2, s); ctx.lineTo(X - 16, s); ctx.save(); ctx.clip(); ctx.fillStyle = '#ffffff'; ctx.fillText(w, 0, 0); ctx.restore(); } ctx.restore(); } y += s * 0.46; });
  if (frase && tau > 0.8) { ctx.globalAlpha = ga * ss(0.8, 1.1, tau) * (1 - sai); fonte(ctx, 8.5); ctx.lineWidth = 2.6; ctx.strokeStyle = '#0c0a18'; const txt = frase.slice(0, Math.floor((tau - 0.8) * 45)); ctx.strokeText(txt, W / 2, y + 16); ctx.fillStyle = '#fbf1dc'; ctx.fillText(txt, W / 2, y + 16); }
  ctx.restore();
}

// ---------- 4. manobra em dupla ----------
export const DUPLA = { CONVITE: 700, CRUZA: 0.62, ONDA: 0.48, DURA: 1.7, RECARGA: 20000, DANO_CHEFE: 15, DANO: 20, RAIO: 86, VEL: 330 };   // tempos em ms (CONVITE, RECARGA) e s
// deslocamento de cada nave: cruzam em X, giram uma em volta da outra e voltam
export function cruzar(u, dx, dy, lado) { if (u < 0 || u > DUPLA.CRUZA) return null; const k = u / DUPLA.CRUZA, s = Math.sin(Math.PI * k); return { x: dx * s, y: dy * s + lado * 11 * Math.sin(2 * Math.PI * k), giro: k }; }
// anel do convite em volta da nave que chamou (x, y = tela; e = escala)
export function convite(ctx, x, y, e, k, cor, meu) {   // k: 1 = acabou de chamar, 0 = acabou o tempo
  const r = (11 + 15 * k) * e, ga = ctx.globalAlpha; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  LZ.ponto(ctx, x, y, r * 1.25, cor, 0.30 * k + 0.1); ctx.globalAlpha = ga * (meu ? 0.55 : 0.95); ctx.strokeStyle = cor; ctx.lineWidth = 1.5 * e; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.8 * e; ctx.beginPath(); ctx.arc(x, y, 12 * e, -1.57, -1.57 + 6.283 * k); ctx.stroke(); ctx.restore();
  if (!meu) { ctx.save(); fonte(ctx, 8); ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.strokeStyle = '#16142a'; const Y = y - r - 3; ctx.strokeText('ESQUIVA JUNTO!', x, Y); ctx.fillStyle = Math.floor(performance.now() / 90) % 2 ? '#ffffff' : '#ffe14a'; ctx.fillText('ESQUIVA JUNTO!', x, Y); ctx.restore(); }
}
// a onda: estouro em anel nas duas cores e uma meia-lua subindo a tela. proj(x, y) => [sx, sy, escala]; u = segundos desde que ela nasceu
export function onda(ctx, proj, x, y, u, c1, c2) {
  const [sx, sy, e] = proj(x, y), k = u / 0.42; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; const ga = ctx.globalAlpha;
  if (k < 1) { LZ.ponto(ctx, sx, sy, 46 * e * (0.5 + k), '#ffffff', (1 - k) * 0.95); for (const [c, d] of [[c1, 0], [c2, 0.16], ['#ffffff', 0.08]]) { const q = cl(k - d, 0, 1); ctx.globalAlpha = ga * (1 - q); ctx.strokeStyle = c; ctx.lineWidth = (6 - 4 * q) * e; ctx.beginPath(); ctx.arc(sx, sy, DUPLA.RAIO * Math.sqrt(q) * e, 0, 7); ctx.stroke(); } }
  const v = u * DUPLA.VEL, Y = y - 6 - v, al = cl(1.15 - u / 1.05, 0, 1); if (al > 0) { const [fx, fy, f] = proj(x, Y), R = (20 + v * 0.16) * f;
    for (const [c, lw, a0, a1, a] of [[c1, 9, Math.PI * 1.12, Math.PI * 1.52, 0.5], [c2, 9, Math.PI * 1.48, Math.PI * 1.88, 0.5], [c1, 4, Math.PI * 1.14, Math.PI * 1.5, 1], [c2, 4, Math.PI * 1.5, Math.PI * 1.86, 1], ['#ffffff', 1.8, Math.PI * 1.18, Math.PI * 1.82, 1]]) { ctx.globalAlpha = ga * al * a; ctx.strokeStyle = c; ctx.lineWidth = lw * f * 0.8; ctx.beginPath(); ctx.arc(fx, fy + R, R, a0, a1); ctx.stroke(); }
    for (let i = 0; i < 16; i++) { const q = (i * 0.618) % 1, w = Math.PI * (1.14 + 0.72 * q), d = ((i * 0.377 + u * 3) % 1); LZ.ponto(ctx, fx + Math.cos(w) * R, fy + R + Math.sin(w) * R + d * 26 * f, (3.6 - 2.6 * d) * f, i % 2 ? c1 : c2, al * (1 - d)); } }
  ctx.restore();
}
