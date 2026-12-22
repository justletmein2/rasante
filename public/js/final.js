// O último chefão (a verdadeira Nave-Mãe): 4 fases de luta vistas de cima, com 3 corridas pelas trincheiras no meio.
// A barra dele cai um pedaço a cada fase e um pedação quando um gerador explode. Tudo é conta do relógio da etapa + semente.
import { hh } from './art3d.js';
import * as TR from './trincheira3d.js';
export const FOLEGO = [0.20, 0.16, 0.14, 0.08];   // quanto da barra é luta em cada fase
export const GERADOR = 0.14;                        // quanto cada gerador tira
export const CHEGADA = 6;                           // segundos que ela leva pra entrar
export const TOPO = 56;
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
export function pos(tau, W) { const k = cl(tau / CHEGADA, 0, 1), y = -105 + (TOPO + 105) * (1 - (1 - k) ** 3), q = Math.max(0, tau - CHEGADA); return [W / 2 + Math.sin(q * 0.31) * 13, y + Math.sin(q * 0.52) * 5]; }
// ---------- canhões de raio (kamehameha): i = 0 esquerdo, 1 direito, 2 do meio ----------
export const ONDE = [[-69, 30], [69, 30], [0, 45]];
export const quantos = fase => fase === 0 ? 2 : 3;
export const CARGA = 1.9, TIRO = 1.6, LARG = 9;
// estado do canhão i, u = segundos desde o começo da fase de luta: { modo: 0 parado, 1 carregando, 2 atirando; k: 0..1; ang }
export function canhao(i, u, fase, sem, extremo) {
  const n = quantos(fase), per = [10.5, 9.6, 8.6, 7.4][fase] - (extremo ? 1.2 : 0), v = u - 2.2 - i * per / n; if (v < 0) return { modo: 0, k: 0, ang: 0 };
  const c = Math.floor(v / per), ph = v - c * per, r = z => hh(c * 7 + i, sem % 99991, fase * 10 + z); if (ph > CARGA + TIRO) return { modo: 0, k: 0, ang: 0 };
  const base = i === 2 ? (r(1) - 0.5) * 0.9 : (i ? 1 : -1) * (0.10 - r(1) * 0.75), lado = r(2) < 0.5 ? -1 : 1, varre = (0.16 + 0.07 * fase) * (extremo ? 1.35 : 1);   // ângulo pra direita da tela (0 = reto pra baixo)
  if (ph < CARGA) return { modo: 1, k: ph / CARGA, ang: base - lado * varre };
  const k = (ph - CARGA) / TIRO; return { modo: 2, k, ang: base - lado * varre + lado * varre * 2 * k };
}
// o raio que sai de (x, y) no ângulo ang acerta (px, py)?
export function raioPega(x, y, ang, px, py, larg) { const dx = px - x, dy = py - y, a = dx * Math.sin(ang) + dy * Math.cos(ang); return a > 6 && Math.abs(dx * Math.cos(ang) - dy * Math.sin(ang)) < larg; }
export const larguraRaio = (k, extremo) => LARG * (extremo ? 1.2 : 1) * Math.min(1, k * 9) * Math.min(1, (1 - k) * 7);
// ---------- tiros comuns (a cada 0,25 s): cada fase tem um jeito ----------
export function disparo(k, fase, x, y, alvo, bala, v, tipo, giro) {
  const [tx, ty] = alvo, mira = (ox, oy) => Math.atan2(ty - oy, tx - ox), c = k % 48;
  if (fase === 0) {
    if (c < 20) { if (k % 5 === 0) { tipo('tracante'); for (const o of [-34, 34]) [-0.2, 0, 0.2].forEach(d => bala(x + o, y + 14, mira(x + o, y + 14) + d, v)); } }
    else if (c < 40) { if (k % 3 === 0) { tipo('acido'); giro(k % 2 ? 1 : -1); for (let i = 0; i < 9; i++) bala(x, y + 12, Math.PI * (0.08 + 0.84 * i / 8) + (k % 6 ? 0.05 : -0.05), v * 0.8); } }
  } else if (fase === 1) {
    if (c < 24) { tipo('orbe'); const a = Math.PI / 2 + Math.sin(k * 0.31) * 1.15; for (const o of [-34, 34]) bala(x + o, y + 14, o < 0 ? a : Math.PI - a, v * 0.95); if (k % 8 === 0) { tipo('agulha'); [-0.3, 0, 0.3].forEach(d => bala(x, y + 20, mira(x, y + 20) + d, v)); } }
    else if (c < 42 && k % 4 === 0) { tipo('plasma'); giro(k % 8 ? 1 : -1); for (let i = 0; i < 16; i++) bala(x, y + 8, i / 16 * 6.283 + k * 0.13, v * 0.8); }
  } else if (fase === 2) {
    if (c < 22) { if (k % 2 === 0) { tipo('ciano'); const a = Math.PI * (0.14 + 0.72 * ((k * 0.07) % 1)); for (const o of [-46, 0, 46]) bala(x + o, y + 12, a, v * 0.9); } }
    else if (c < 44) { if (k % 5 === 0) { tipo('roxo'); for (let i = 0; i < 12; i++) bala(x, y + 10, Math.PI * (0.04 + 0.92 * i / 11), v * 1.05); } if (k % 6 === 3) { tipo('tracante'); for (const o of [-40, 40]) bala(x + o, y + 14, mira(x + o, y + 14), v * 1.1); } }
  } else {   // agonia: tudo ao mesmo tempo
    if (k % 3 === 0) { tipo('acido'); giro(k % 2 ? 1 : -1); for (let i = 0; i < 7; i++) bala(x, y + 12, Math.PI * (0.1 + 0.8 * i / 6) + Math.sin(k) * 0.12, v * 0.9); }
    if (k % 7 === 0) { tipo('tracante'); for (const o of [-34, 34]) [-0.12, 0.12].forEach(d => bala(x + o, y + 14, mira(x + o, y + 14) + d, v * 1.05)); }
  }
}
// casco comprido em meia-lua
export const noCasco = (dx, dy, f = 1) => Math.hypot(dx / (30 * f), (dy - 2) / (48 * f)) < 1 || (Math.abs(dx) < 82 * f && Math.abs(dy - (Math.abs(dx) > 60 ? 8 : -18 + Math.abs(dx) * 0.10)) < 15 * f);

// ---------- estado (J.fin): { fase, modo: 'luta' | 'corrida', ini, d0 } ----------
export const novo = ini => ({ fase: 0, modo: 'luta', ini, d0: 0, prep: -1, ok: false });
export function vida(F, hp, bruto, t) {   // vida que resta, dado o dano total somado de todo mundo
  let v = 1; for (let j = 0; j < F.fase; j++) v -= FOLEGO[j] + GERADOR;
  if (F.modo === 'corrida') { v -= FOLEGO[F.fase]; const k = cl((t - F.ini - TR.EXPLODE(F.fase)) / 1.4, 0, 1); return Math.max(0, v - GERADOR * k) * hp; }
  return Math.max(0, v - cl((bruto - F.d0) / hp, 0, FOLEGO[F.fase])) * hp;
}
export const cansou = (F, hp, bruto) => F.modo === 'luta' && F.fase < 3 && (bruto - F.d0) / hp >= FOLEGO[F.fase];
export const duracao = TR.duracao;

// ---------- buraco negro: abre no meio da tela, engole todos os tiros (dela e nossos) e tenta puxar as naves ----------
export const BURACO = { dura: 7, abre: 1.3, fecha: 0.6, ESC: 5.1, HORIZ: 12.5, PRETO: 17, ENGOLE: 125, ALCANCE: 210 };   // ESC: tamanho na tela; HORIZ: onde a nave morre; PRETO: onde o tiro some; ENGOLE: daqui o tiro não escapa; ALCANCE: até onde já entorta
export function buraco(u, fase, sem, extremo, W, H) {   // u = segundos desde o começo da fase de luta
  const B = BURACO, per = [21, 18, 16, 14][fase] - (extremo ? 2 : 0), v = u - (fase === 3 ? 4.5 : 7); if (v < 0) return null;
  const c = Math.floor(v / per), a = v - c * per, dura = B.dura + (extremo ? 1.5 : 0); if (a > dura) return null; const r = z => hh(c * 13 + fase, sem % 99991, 70 + z), s = x => x * x * (3 - 2 * x);
  return { id: fase * 100 + c, x: W * (0.28 + 0.44 * r(1)) + Math.sin(a * 0.7) * 5, y: H * (0.44 + 0.13 * r(2)), a, k: s(cl(a / B.abre, 0, 1)) * s(cl((dura - a) / B.fecha, 0, 1)), esc: B.ESC, extremo, fechando: dura - a < B.fecha + 0.35 };
}
// puxão na nave (unidades por segundo): forte de perto, mas sempre dá pra escapar
export function puxao(N, x, y) { const dx = N.x - x, dy = N.y - y, d = Math.hypot(dx, dy) || 1, f = (15 + 47 * Math.pow(cl(1 - d / 175, 0, 1), 1.5)) * N.k * (N.extremo ? 1.1 : 1); return [dx / d * f, dy / d * f, d]; }
// rodamoinho: quem chega perto entra em órbita e desce em espiral; devolve true quando o tiro encosta no preto (some na hora)
export function engole(N, b, dt, lento) {
  const B = BURACO, dx = N.x - b.x, dy = N.y - b.y, d = Math.hypot(dx, dy) || 1; if (N.k < 0.2) return false; if (Math.hypot(dx, dy * 0.85) < B.PRETO * N.k) return true;
  if (b.preso || d < B.ENGOLE * N.k) {
    b.preso = true; b.guia = false; const q = cl((d - B.PRETO) / (B.ENGOLE - B.PRETO), 0, 1), v = 150 + 90 * (1 - q), den = 0.27 + 0.24 * q + 0.4 * cl((46 - d) / 30, 0, 1) + (N.fechando ? 1.2 : 0), pt = b.pt = (b.pt || 0) + dt, k = 1 - Math.exp(-dt * ((lento ? 6 : 9) + 900 * pt * pt)), r2 = Math.max(0, d - den * v * dt), g = Math.atan2(-dy, -dx) + v / d * dt, h = Math.max(dt, 1e-4); if (Math.hypot(Math.cos(g), Math.sin(g) * 0.85) * r2 < B.PRETO * N.k) return true;   // conta em ângulo e raio: em celular lento o tiro não fica preso girando
    b.vx += ((N.x + Math.cos(g) * r2 - b.x) / h - b.vx) * k; b.vy += ((N.y + Math.sin(g) * r2 - b.y) / h - b.vy) * k;
    const T = b.tr || (b.tr = []); if ((b.trT = (b.trT || 0) - dt) <= 0) { b.trT = 0.022; T.push(b.x, b.y); if (T.length > 26) T.splice(0, 2); }
  } else if (d < B.ALCANCE) { const f = (lento ? 170 : 900) * N.k * (1 - d / B.ALCANCE); b.vx += dx / d * f * dt; b.vy += dy / d * f * dt; }
  return false;
}
// o raio do canhão também não escapa: devolve a distância onde ele morre dentro do buraco (ou null)
export function cortaRaio(N, x, y, ang) { if (!N || N.k < 0.4) return null; const dx = N.x - x, dy = N.y - y, a = dx * Math.sin(ang) + dy * Math.cos(ang); return a > 6 && Math.abs(dx * Math.cos(ang) - dy * Math.sin(ang)) < 25 ? a : null; }
