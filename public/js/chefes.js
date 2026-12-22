import * as A from './arte.js';
import * as FN from './final.js';
// Chefões do Rasante. Um por etapa, em rodízio: Fortaleza → Tufão → Serpente de Aço → Nave-Mãe.
// Tudo aqui é conta em cima de "tau" (segundos desde que o chefão apareceu), então todo celular
// vê o chefão no mesmo lugar, atirando no mesmo ritmo.
// A Fortaleza (o bombardeiro de 4 motores) continua desenhada no jogo.js; aqui ficam os outros três.

export const CHEFES = ['fortaleza', 'tufao', 'serpente', 'mae', 'final'];
export const NOME = { fortaleza: 'Fortaleza Voadora', tufao: 'Tufão', serpente: 'Serpente de Aço', mae: 'Nave-Mãe', final: 'A Verdadeira Nave-Mãe' };
export const DICA = {   // SEM entregar ponto fraco (pedido do Lucas): quem joga descobre sozinho ou ouvindo a música do chefão
  fortaleza: 'ela não veio sozinha de canhões',
  tufao: 'segura firme, piloto',
  serpente: 'alguma coisa enorme se mexe nas nuvens',
  mae: 'o céu escureceu de repente',
  final: 'era ela o tempo todo',
};
export const HP = { fortaleza: 540, tufao: 580, serpente: 620, mae: 500, final: 1500 };
export const chefeDaEtapa = etapa => CHEFES[(etapa - 1) % CHEFES.length];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function tela(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; }
function pintar(img, cor) { const [c, x] = tela(img.width, img.height); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = cor; x.fillRect(0, 0, c.width, c.height); return c; }
const kit = img => ({ img, flash: pintar(img, '#ffffff'), sombra: pintar(img, '#000000') });
const K = '#14161c', E = '#55603a', ED = '#3a4228', EL = '#86955a', G = '#4a5060', GL = '#7a8294', GD = '#2b2f3a', O = '#ff6a1a', Y = '#ffb347';

// ---------- sprites (desenhados uma vez) ----------
let SPR = null;
function sprites() {
  if (SPR) return SPR;
  // Tufão: helicóptero de carga com 2 rotores, nariz pra baixo (25 x 41)
  const [t, tx] = tela(25, 41);
  const r = (c, x, y, w, h) => { tx.fillStyle = c; tx.fillRect(x, y, w, h); };
  r(K, 9, 1, 7, 39); r(E, 10, 2, 5, 37); r(EL, 11, 2, 1, 36); r(ED, 14, 2, 1, 37);   // corpo
  r(K, 0, 16, 25, 6); r(E, 1, 17, 23, 4); r(EL, 1, 17, 23, 1);                       // asinhas
  [1, 20].forEach(x => { r(K, x - 1, 14, 6, 10); r(GD, x, 15, 4, 8); r(O, x + 1, 23, 2, 1); }); // casulos de foguete
  r(O, 10, 10, 5, 1); r(O, 10, 28, 5, 1);                                              // faixas
  r(K, 9, 33, 7, 6); r('#7fe3ff', 10, 34, 5, 4); r('#ffffff', 10, 34, 1, 1);           // cabine
  r(GD, 11, 6, 3, 3); r(GD, 11, 28, 3, 3);                                             // eixos dos rotores
  // Serpente: cabeça (17 x 15) e gomo (11 x 11)
  const [h, hx] = tela(17, 15);
  const q = (c, x, y, w, hh) => { hx.fillStyle = c; hx.fillRect(x, y, w, hh); };
  q(K, 2, 0, 13, 13); q(K, 0, 3, 17, 7); q(G, 3, 1, 11, 11); q(G, 1, 4, 15, 5); q(GL, 4, 1, 9, 2);
  q(K, 4, 11, 3, 4); q(K, 10, 11, 3, 4); q('#e8eef5', 5, 12, 1, 2); q('#e8eef5', 11, 12, 1, 2); // presas
  q(K, 3, 6, 4, 3); q(K, 10, 6, 4, 3); q(O, 4, 7, 2, 1); q(O, 11, 7, 2, 1); q(Y, 4, 7, 1, 1); q(Y, 11, 7, 1, 1); // olhos
  q(GD, 7, 3, 3, 6);
  const [s, sx] = tela(11, 11);
  const g = (c, x, y, w, hh) => { sx.fillStyle = c; sx.fillRect(x, y, w, hh); };
  g(K, 2, 0, 7, 11); g(K, 0, 2, 11, 7); g(K, 1, 1, 9, 9); g(G, 2, 1, 7, 9); g(G, 1, 2, 9, 7); g(GL, 2, 1, 5, 1); g(GD, 2, 8, 7, 1);
  g(K, 4, 4, 3, 3); g(O, 5, 5, 1, 1);
  // Nave-Mãe: disco grande (59 x 35)
  const [m, mx] = tela(59, 35);
  const id = mx.createImageData(59, 35);
  const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const cs = { k: hex(K), d: hex(GD), g: hex(G), l: hex(GL), o: hex(O) };
  for (let j = 0; j < 35; j++) for (let i = 0; i < 59; i++) {
    const d = Math.hypot((i - 29) / 29.4, (j - 17) / 17.4);
    if (d > 1) continue;
    let c = d > 0.93 ? cs.k : d > 0.82 ? cs.l : d > 0.62 ? ((Math.floor(Math.atan2(j - 17, i - 29) * 8 / Math.PI) + 16) % 2 ? cs.g : cs.d) : d > 0.55 ? cs.k : cs.d;
    if (d > 0.82 && d <= 0.93 && j > 17) c = cs.g;
    if (d > 0.7 && d < 0.75 && (i + j) % 6 === 0) c = cs.o;
    const p = (j * 59 + i) * 4; id.data[p] = c[0]; id.data[p + 1] = c[1]; id.data[p + 2] = c[2]; id.data[p + 3] = 255;
  }
  mx.putImageData(id, 0, 0);
  SPR = A.suavizarTudo({ tufao: kit(t), cabeca: kit(h), gomo: kit(s), mae: kit(m) });
  return SPR;
}

// ---------- movimento ----------
const entrar = (tau, dur, yAlvo, y0 = -40) => { const k = clamp(tau / dur, 0, 1); return y0 + (yAlvo - y0) * (1 - (1 - k) * (1 - k)); };
function fasesTufao(q) { // ciclo de 9 s: 5,5 s andando e atirando, depois para, mira e solta o laser
  const c = Math.floor(q / 9), ph = q - c * 9;
  const qe = c * 6.5 + (ph < 5.5 ? ph : ph < 8 ? 5.5 : ph - 2.5);
  return { ph, qe };
}
let casco = 1; export const setCasco = v => { casco = v; };   // quanto o casco do último chefão sofre agora (o jogo decide)
export function pos(tipo, tau, W, H) {
  if (tipo === 'final') return FN.pos(tau, W);
  if (tipo === 'tufao') {
    if (tau < 3) return [W / 2, entrar(tau, 3, 70)];
    const { qe } = fasesTufao(tau - 3);
    return [W / 2 + Math.sin(qe * 0.55) * (W / 2 - 30), 70 + Math.sin(qe * 1.1) * 16];
  }
  if (tipo === 'serpente') return cabecaSerpente(tau, W, H);
  if (tipo === 'mae') {
    if (tau < 4) return [W / 2, entrar(tau, 4, 76, -50)];
    const q = tau - 4; return [W / 2 + Math.sin(q * 0.35) * 30, 76 + Math.sin(q * 0.7) * 8];
  }
  return [W / 2, 70];
}
function cabecaSerpente(tau, W, H) {
  const x = W / 2 + Math.sin(tau * 0.9) * (W / 2 - 22);
  const yP = Math.min(H * 0.55, 100) + Math.sin(tau * 1.35) * 55;
  if (tau < 3) { const k = tau / 3; return [x, -30 + (yP + 30) * k]; }
  return [x, yP];
}
const GOMOS = 10;
export function gomos(tau, W, H) { const L = []; for (let i = 1; i <= GOMOS; i++) L.push(cabecaSerpente(tau - i * 0.17, W, H)); return L; }
export const maeAberta = tau => tau > 4 && ((tau - 4) % 7) >= 4.5;
const maeTorres = (tau, x, y) => { const L = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + tau * 0.8; L.push([x + Math.cos(a) * 25, y + Math.sin(a) * 12, a]); } return L; };
export const tufaoLaser = tau => { if (tau < 3) return 0; const { ph } = fasesTufao(tau - 3); return ph >= 6.8 && ph < 8 ? 2 : ph >= 5.8 && ph < 6.8 ? 1 : 0; };

// ---------- tiros (chamado a cada 0,25 s do chefão: k = número do passo) ----------
// raiva = chefão com menos da metade da vida: atira mais e mais rápido
export function disparo(tipo, k, tau, x, y, alvo, bala, v, W, H, raiva = false) {
  const [tx, ty] = alvo;
  const mira = (ox, oy) => Math.atan2(ty - oy, tx - ox);
  if (tipo === 'tufao') {
    if (tau < 3) return;
    const { ph } = fasesTufao(tau - 3);
    if (ph < 5.5) {
      if (raiva || k % 2 === 0) [-0.12, 0.12].forEach(d => bala(x, y + 18, mira(x, y + 18) + d, v * 1.15));   // rajada dupla do nariz
      if (k % (raiva ? 4 : 6) === 3) [-0.6, -0.3, 0, 0.3, 0.6].forEach(d => { bala(x - 19, y + 4, Math.PI / 2 + d, v * 0.85); bala(x + 19, y + 4, Math.PI / 2 + d, v * 0.85); });
    } else if (ph >= 6.8 && ph < 7.3) { const n = raiva ? 22 : 16; for (let i = 0; i < n; i++) bala(x, y, i / n * Math.PI * 2 + k * 0.2, v * 0.75); }
    else if (raiva && k % 3 === 0) bala(x, y + 18, mira(x, y + 18), v * 1.2);   // nem no laser ele para
  } else if (tipo === 'serpente') {
    if (tau < 3) return;
    const L = gomos(tau, W, H);
    const i = k % (GOMOS + 1);
    if (i < GOMOS) { const [gx, gy] = L[i]; if (gy > 0) bala(gx, gy, mira(gx, gy), v * 0.95); }
    if (raiva) { const [gx, gy] = L[(k * 3 + 5) % GOMOS]; if (gy > 0) [-0.25, 0.25].forEach(d => bala(gx, gy, mira(gx, gy) + d, v * 0.9)); }
    if (k % (raiva ? 8 : 12) === 0) [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75].forEach(d => bala(x, y + 7, mira(x, y) + d, v * 1.05));
  } else if (tipo === 'mae') {
    if (tau < 4) return;
    const ab = maeAberta(tau);
    const T = maeTorres(tau, x, y);
    if (!ab) { // espiral saindo das torres
      (raiva ? [k % 8, (k + 3) % 8, (k + 5) % 8] : [k % 8, (k + 4) % 8]).forEach(i => { const [px, py, a] = T[i]; bala(px, py, a, v * 0.8); });
      if (k % 6 === 0) [-0.2, 0, 0.2].forEach(d => bala(x, y + 10, mira(x, y) + d, v));
    } else {
      const ph = (tau - 4) % 7;
      const n = raiva ? 22 : 18;
      if (ph < 4.75) for (let i = 0; i < n; i++) bala(x, y, i / n * Math.PI * 2 + k * 0.13, v * 0.75);
      else if (raiva || k % 2 === 0) [-0.3, -0.15, 0, 0.15, 0.3].forEach(d => bala(x, y + 6, mira(x, y) + d, v * 1.05));
    }
  }
}

// ---------- dano: devolve o multiplicador (0 = bateu no escudo/blindagem) ou null (errou) ----------
export function acerto(tipo, e, bx, by, tau, W, H) {
  const dx = bx - e.x, dy = by - e.y;
  if (tipo === 'final') return FN.noCasco(dx, dy) ? casco : null;
  if (tipo === 'tufao') {
    if (Math.abs(dx) < 7 && Math.abs(dy) < 21) return 1;
    if (Math.abs(dx) < 13 && dy > -5 && dy < 3) return 1;
    return null;
  }
  if (tipo === 'serpente') {
    if (Math.abs(dx) < 9 && Math.abs(dy) < 8) return 1;
    for (const [gx, gy] of gomos(tau, W, H)) if (Math.abs(bx - gx) < 6 && Math.abs(by - gy) < 6) return 0.3;
    return null;
  }
  if (tipo === 'mae') {
    const d = Math.hypot(dx / 30, dy / 18);
    if (d > 1) return null;
    if (maeAberta(tau)) return Math.hypot(dx, dy) < 10 ? 1.5 : 0.25;
    return 0;
  }
  return null;
}
// trombar no chefão (ou no laser) mata
export function toca(tipo, e, px, py, tau, W, H) {
  const dx = px - e.x, dy = py - e.y;
  if (tipo === 'final') return FN.noCasco(dx, dy, 0.8);
  if (tipo === 'tufao') {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 20) return true;
    if (tufaoLaser(tau) === 2 && Math.abs(dx) < 6 && dy > 18) return true;
    return false;
  }
  if (tipo === 'serpente') {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 7) return true;
    return gomos(tau, W, H).some(([gx, gy]) => Math.abs(px - gx) < 5 && Math.abs(py - gy) < 5);
  }
  if (tipo === 'mae') return Math.hypot(dx / 28, dy / 16) < 1;
  return false;
}

// ---------- desenho ----------
function blit(ctx, img, x, y) { const w = img.lw || img.width, h = img.lh || img.height, sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true; ctx.drawImage(img, Math.round(x - w / 2), Math.round(y - h / 2), w, h); ctx.imageSmoothingEnabled = sm; }
export function sombra(ctx, tipo, e, tau, W, H) {
  const S = sprites();
  if (tipo === 'tufao') blit(ctx, S.tufao.sombra, e.x + 20, e.y + 26);
  else if (tipo === 'serpente') { gomos(tau, W, H).forEach(([gx, gy]) => blit(ctx, S.gomo.sombra, gx + 14, gy + 18)); blit(ctx, S.cabeca.sombra, e.x + 14, e.y + 18); }
  else if (tipo === 'mae') blit(ctx, S.mae.sombra, e.x + 22, e.y + 28);
}
export function desenhar(ctx, tipo, e, tau, tempo, piscando, W, H) {
  const S = sprites();
  if (tipo === 'tufao') {
    const l = tufaoLaser(tau);
    if (l === 1 && Math.floor(tempo * 12) % 2) { ctx.fillStyle = '#ff3b6b'; ctx.fillRect(Math.round(e.x), Math.round(e.y + 20), 1, H); }
    if (l === 2) {
      ctx.fillStyle = '#ff3b6b'; ctx.fillRect(Math.round(e.x - 5), Math.round(e.y + 18), 11, H);
      ctx.fillStyle = '#ffd0dc'; ctx.fillRect(Math.round(e.x - 2), Math.round(e.y + 18), 5, H);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(e.x), Math.round(e.y + 18), 1, H);
    }
    if (D3 && D3('tufao', e.x, e.y, { flash: piscando, tempo })) return;
    blit(ctx, piscando ? S.tufao.flash : S.tufao.img, e.x, e.y);
    // dois rotores enormes girando
    [-12, 10].forEach((oy, i) => {
      ctx.save(); ctx.translate(Math.round(e.x), Math.round(e.y + oy)); ctx.rotate(tempo * (i ? -18 : 18));
      ctx.fillStyle = 'rgba(215,222,232,.7)'; ctx.fillRect(-18, 0, 36, 1); ctx.fillRect(0, -18, 1, 36); ctx.restore();
    });
  } else if (tipo === 'serpente') {
    const L = gomos(tau, W, H);
    if (D3) {
      for (let i = L.length - 1; i >= 0; i--) { const [ax, ay] = i + 1 < L.length ? L[i + 1] : cabecaSerpente(tau - (i + 2) * 0.17, W, H); D3('gomo', L[i][0], L[i][1], { ang: angPara(ax, ay, L[i][0], L[i][1]) }) || blit(ctx, S.gomo.img, L[i][0], L[i][1]); }
      if (D3('cabeca', e.x, e.y, { ang: angPara(L[0][0], L[0][1], e.x, e.y), flash: piscando, tempo })) return;
    } else for (let i = L.length - 1; i >= 0; i--) blit(ctx, S.gomo.img, L[i][0], L[i][1]);
    blit(ctx, piscando ? S.cabeca.flash : S.cabeca.img, e.x, e.y);
  } else if (tipo === 'mae') {
    const ab = maeAberta(tau);
    if (D3 && D3('mae', e.x, e.y, { aberta: ab, giro: -tau * 0.8, flash: piscando, tempo })) return;
    blit(ctx, piscando ? S.mae.flash : S.mae.img, e.x, e.y);
    // núcleo: fechado (escudo) ou aberto (brilhando)
    if (ab) {
      const pulso = Math.floor(tempo * 10) % 2;
      ctx.fillStyle = K; ctx.fillRect(Math.round(e.x - 7), Math.round(e.y - 6), 15, 13);
      ctx.fillStyle = pulso ? '#ff3b6b' : '#ff6a1a'; ctx.fillRect(Math.round(e.x - 6), Math.round(e.y - 5), 13, 11);
      ctx.fillStyle = '#fff08a'; ctx.fillRect(Math.round(e.x - 3), Math.round(e.y - 2), 7, 5);
    } else {
      ctx.strokeStyle = 'rgba(127,227,255,.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(Math.round(e.x) + 0.5, Math.round(e.y) + 0.5, 31, 19, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = GD; ctx.fillRect(Math.round(e.x - 6), Math.round(e.y - 5), 13, 11);
      ctx.fillStyle = '#7fe3ff'; ctx.fillRect(Math.round(e.x - 1), Math.round(e.y - 1), 3, 3);
    }
    for (const [px, py] of maeTorres(tau, e.x, e.y)) {
      ctx.fillStyle = K; ctx.fillRect(Math.round(px - 2), Math.round(py - 2), 5, 5);
      ctx.fillStyle = ab ? GL : O; ctx.fillRect(Math.round(px - 1), Math.round(py - 1), 3, 3);
    }
  }
}

// ---------- versão 3D (o jogo liga): D3(parte, x, y, opções) devolve true se desenhou ----------
let D3 = null;
export function usar3D(fn) { D3 = fn; }
const angPara = (x, y, tx, ty) => Math.atan2(-(tx - x), ty - y);   // 0 = olhando pra baixo

// ---------- ajudantes do chefão (entram no roteiro da etapa) ----------
export function ajudantes(tipo, t0, W) {
  const L = [];
  if (tipo === 'tufao') for (let i = 0; i < 10; i++) L.push({ tipo: 'heli', t0: t0 + 6 + i * 9, mov: 'heli', x0: i % 2 ? W * 0.18 : W * 0.82, yP: 120, fica: 5, saiLado: i % 2 ? -1 : 1, fogo: { p: 'mira3', ini: 1.8, per: 1.8, n: 3 } });
  if (tipo === 'mae') for (let i = 0; i < 12; i++) L.push({ tipo: 'kami', t0: t0 + 8 + i * 6, mov: 'kami', x0: (i * 47) % (W - 40) + 20, alvoX: ((i * 71) % (W - 40)) + 20, fogo: { n: 0 } });
  return L;
}
