// Estágio de perseguição na luta contra o chefão.
// Uns segundos depois que o chefão chega, a câmera desce pra trás e um pouco acima dos aviões, com o chefão
// lá na frente, num cenário 3D de verdade (um cânion, uma avenida, um vale de lava...). Os tiros dos inimigos
// param; o chefão passa a lançar ataques que vêm na direção da tela, sempre com aviso antes. Você só mexe pros
// lados e pra cima/baixo; os aviões continuam atirando sozinhos. Quando o chefão perde uma parte da vida,
// a câmera volta e a luta segue como antes.
// Tudo que importa pro grupo (quando começa, quais ataques, de onde saem) é conta em cima do relógio da etapa
// e da semente, igual ao resto do jogo. O fim é decidido pelo comandante da sala (jogo.js grava meta.camChefe).
// Este arquivo cuida da cena 3D: montar, mexer, desenhar e conferir acertos. Quem decide quando começa e
// acaba é o jogo.js.
import * as N3 from './nave3d.js';
import * as C from './camera.js';
import * as CI from './cidade3d.js';
import * as CA from './canion3d.js';
import * as LZ from './luzes.js';
import * as AR from './armas.js';
import * as DR from './drama.js';
import * as M3 from './mundo3d.js';
import * as GA from './garganta.js';
import * as TR from './trincheira3d.js';
import * as RE from './recife3d.js';
import * as LA from './lava3d.js';

// ---------- números ajustáveis ----------
export const CFG = {
  GATILHO: 10,       // segundos depois que o chefão aparece até a câmera começar a descer
  TRANSICAO: 1.5,    // segundos que a câmera leva pra ir (e pra voltar)
  PERDA: 0.30,       // o estágio acaba quando o chefão perde esta fração da vida MÁXIMA (0,30 = 30%). É o ÚNICO jeito de sair (fora o chefão cair)
  LIDER: 0.4,        // folga (s) que o comandante dá ao avisar o fim, pra todo mundo acabar no mesmo instante
  CAM_ANG: 8,        // graus que a câmera olha pra baixo
  CAM_ALT: 16,       // altura da câmera acima dos aviões
  CAM_DIST: 46,      // distância da câmera atrás dos aviões
  CAM_FOV: 60,       // abertura vertical da câmera (graus)
  CAM_SEGUE: 0.25,   // quanto a câmera acompanha o seu avião (0 = fica parada)
  DIST_CHEFE: 110,   // distância do chefão à frente dos aviões
  VEL: 70,           // velocidade do cenário passando
  CURVA: 0.0008,     // quanto o corredor faz curva (0 = reto)
  RES: 1.6,          // pixels por unidade do jogo na imagem 3D (mais = mais nítido e mais pesado)
  LAT: 10.8,         // até onde o avião vai pros lados (a tela estreita pode diminuir)
  ALTV: 11,          // quanto o avião sobe e desce
  NAVE: 7,           // largura do avião na perseguição
  CHEFE: 0.75,       // tamanho do chefão na perseguição (1 = igual à luta normal)
  PERIODO: 1.7,      // segundos entre um ataque e o próximo
  AVISO: 0.9,        // segundos de aviso antes do ataque sair do chefão
  AVISO_PERTO: 0.5,  // o anel vermelho só aparece nestes últimos segundos antes do tiro chegar em você
  VOO: 1.4,          // segundos que o ataque leva do chefão até os aviões
  R_ORBE: 1.4,       // raio de cada bola de energia
  R_NAVE: 1.6,       // raio do "corpo" do avião pra levar dano (menor que o desenho, pra ser justo)
  R_BARRA: 0.95,      // meia espessura das barras de laser
  TIRO: 320,         // velocidade dos seus tiros
  KH: 1 / 45,        // quanto o dedo/seta precisa andar pra subir ou descer (por unidade da tela)
};
// câmera e distâncias da cidade (perseguição pelas ruas)
const CIDADE = { VEL: 106,   /* era 125: o Lucas achou rápido demais (-15%) */ CAM_FOV: 68, CAM_ANG: 13, CAM_ALT: 13, CAM_DIST: 30, DIST_CHEFE: 78, RES: 2.0, CHAO: 15, GOMO_ESP: 8 };
const camOb = { k: 0, y: null };
let sObsPrev = null, MAPA = null, REMAP = null, s0 = 0, CX = CIDADE;   // CX: números da paisagem atual (cidade + ajustes do cânion)   // MAPA: a cidade (null nas outras paisagens); REMAP: corredor -> mundo
const COR_CHEFE = { fortaleza: 0xffa22e, tufao: 0x36e7ff, serpente: 0x36e7ff, mae: 0xc45bff, trincheira: 0xff5a2e };
const MODELO = { fortaleza: ['c_fortaleza', 54], tufao: ['c_tufao', 40], serpente: ['c_serp_cabeca', 19], mae: ['c_mae', 64] };
// caixa (meia largura, meia altura) do chefão pra levar tiro, na perseguição
const CAIXA = { fortaleza: [20, 7], tufao: [15, 7], serpente: [7, 6], mae: [24, 8] };

const hh = (a, b, c = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const suave = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;

// 0 = câmera normal, 1 = câmera da perseguição
// a Serpente na cidade atira bolas 15% menores (pedido do Lucas)
const tiroK = () => (MAPA && !MAPA.obst && D && D.tipo === 'serpente') ? 0.85 : 1;
export const ESPERA_SAIDA = 0.45;   // a fenda com o piloto abre antes da câmera começar a voltar
const velAtual = () => MAPA ? CX.VEL : CFG.VEL;
const andou = tc => MAPA && MAPA.anda ? MAPA.anda(tc) : tc * velAtual();
// duração das cenas do cockpit na entrada e na saída (vem do cabine.js; depende de quantos pilotos falam, igual em todo celular)
let TMP = { entra: 5, sai: 10 };
export const setTempos = o => { TMP = o; }; export const tempos = () => TMP;
export const CURTA = 1.75;   // saída sem cena (o chefão caiu no meio da perseguição)
// a troca de câmera acontece escondida atrás da cena: liga logo no começo da entrada e desliga no finzinho da saída
export function janela(t, tIni, tFim, curta) {
  if (t < tIni + 0.35) return 0;
  if (tFim == null) return 1;
  return curta ? 1 - suave((t - tFim - 0.2) / 1.5) : t < tFim + TMP.sai - 0.45 ? 1 : 0;
}

// ---------- ataques do chefão (conta em cima do relógio + semente: igual em todo celular) ----------
const FAIXAS = [-0.75, -0.25, 0.25, 0.75];
const GRADE = [-1, -1 / 3, 1 / 3, 1];          // grade que cobre até os cantos (não dá pra se esconder no canto)
const cantos = orbe => [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([u, v]) => orbe(u, v));
function padrao(tipo, i, semente, etapa) {
  const r = n => hh(semente + etapa * 7919, i, n);
  const O = [];
  const orbe = (u, v, raio = 1) => O.push({ f: 'o', u, v, raio });
  const barraH = v => O.push({ f: 'h', v }), barraV = u => O.push({ f: 'v', u });
  if (tipo === 'trincheira') { const q = Math.floor(r(1) * 4), a = Math.floor(r(2) * 4), b = Math.floor(r(3) * 4); if (q === 0) for (let x = 0; x < 4; x++) orbe(GRADE[x], GRADE[(a + x) % 4], 1.1); else if (q === 1) { barraV(FAIXAS[a]); orbe(-GRADE[a], GRADE[b]); } else if (q === 2) { barraH(FAIXAS[a]); orbe(GRADE[b], -GRADE[a]); } else for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) if (x !== a % 3 && y !== b % 3) orbe(x - 1, y - 1, 1.3); return O; }
  const duas = () => { const a = Math.floor(r(2) * 4); let b = Math.floor(r(3) * 3); if (b >= a) b++; return [FAIXAS[a], FAIXAS[b]]; };
  const anel = (cu, cv, R, n, pula = -1, larg = 0) => { for (let j = 0; j < n; j++) { if (pula >= 0 && ((j - pula + n) % n) < larg) continue; const a = j / n * Math.PI * 2 + r(9); orbe(cu + Math.cos(a) * R, cv + Math.sin(a) * R); } };
  if (tipo === 'fortaleza') {
    const q = Math.floor(r(1) * 3);
    if (q === 0) { const a = Math.floor(r(2) * 4), b = Math.floor(r(3) * 4); for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) if (x !== a || y !== b) orbe(GRADE[x], GRADE[y], 1.2); }   // parede de bolas com um buraco
    else if (q === 1) duas().forEach(barraH);
    else duas().forEach(barraV);
  } else if (tipo === 'tufao') {
    const q = Math.floor(r(1) * 4);
    const L5 = [-0.85, -0.4, 0, 0.4, 0.85], f5 = n => L5[Math.floor(r(n) * 5)];
    if (q === 0) barraH(f5(2));
    else if (q === 1) barraV(f5(2));
    else if (q === 2) { barraH(f5(2)); barraV(f5(3)); }                       // cruz
    else if (r(4) < 0.5) { barraH(-0.85); barraH(0.85); } else { barraV(-0.85); barraV(0.85); }   // nas beiradas: fuja pro meio
  } else if (tipo === 'serpente') {
    const q = Math.floor(r(1) * 3);
    if (q === 0) { anel(0, 0, 0.82, 10); cantos(orbe); }   // anel: o lugar seguro é o meio
    else if (q === 1) { anel(r(2) < 0.5 ? -0.3 : 0.3, r(3) < 0.5 ? -0.3 : 0.3, 0.62, 9); cantos(orbe); }
    else { const s = r(2) < 0.5 ? 1 : -1; for (let j = 0; j < 7; j++) { const u = -1 + j / 3; orbe(u, u * s); } }
  } else {
    const q = Math.floor(r(1) * 3);
    if (q === 0) { orbe(0, 0, 2.2); [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].forEach(([u, v]) => orbe(u, v)); }
    else if (q === 1) { orbe(0, 0, 1.6); anel(0, 0, 0.85, 12, Math.floor(r(2) * 12), 3); cantos(orbe); }
    else { const usados = new Set(); for (let j = 0; usados.size < 7 && j < 40; j++) { const c = Math.floor(r(10 + j) * 16); if (usados.has(c)) continue; usados.add(c); orbe(GRADE[c % 4], GRADE[c >> 2], 1.2); } }
  }
  return O;
}
// 1ª perseguição do jogo (Arquipélago, volta normal): ensina sozinha, sem nenhuma palavra. Poucos ataques, lentos e com aviso comprido;
// e bater num arco só solta bolhas. Sem limite de tempo e sem trilha/guia no caminho: o Lucas achou demais (23/12/2026)
// quanto da vida máxima o chefão perde até o estágio acabar (26/12/2026: medido com nave seguindo o chefão; a Serpente balança muito e a
// Nave-Mãe só leva dano com o núcleo aberto, então com 30% demorava minutos, e o Lucas achou a cidade repetitiva de tão longa)
const PERDA_CH = { serpente: 0.17, mae: 0.10 };
export const perda = (tipo, tema) => (PERDA_CH[tipo] || CFG.PERDA) * (tema === 3 ? 0.8 : 1);
export const FACIL = { ESPERA: 4.2, PERIODO: 4.4, VOO: 2.1, AVISO_PERTO: 1.05, PERDA: 0.35 };
const facil = () => !!(D && D.facil), per = () => facil() ? FACIL.PERIODO : CFG.PERIODO, voo = () => facil() ? FACIL.VOO : CFG.VOO, avisoPerto = () => facil() ? FACIL.AVISO_PERTO : CFG.AVISO_PERTO;
// primeiro uma bola no meio (saia do meio), depois a metade de um lado, depois a parte de baixo (suba), depois a de cima (desça)
const LICOES = [[[0, 0, 1.5]], [[-0.8, 0, 1.3], [-0.15, 0, 1.3]], [[0.8, 0, 1.3], [0.15, 0, 1.3]], [[-0.7, -0.7, 1.2], [0, -0.7, 1.2], [0.7, -0.7, 1.2]], [[-0.7, 0.7, 1.2], [0, 0.7, 1.2], [0.7, 0.7, 1.2]]];
const licao = i => LICOES[i % LICOES.length].map(([u, v, raio]) => ({ f: 'o', u, v, raio }));
const baseAtaques = tIni => tIni + TMP.entra + (facil() ? FACIL.ESPERA : 0.3) + CFG.AVISO;
// ataques que existem agora (do aviso até passarem dos aviões)
function ataquesEm(tipo, semente, etapa, tIni, tFim, t) {
  const b = baseAtaques(tIni), L = [];
  const i0 = Math.max(0, Math.floor((t - b - voo() - 0.6) / per())), i1 = Math.floor((t + CFG.AVISO - b) / per());
  for (let i = i0; i <= i1; i++) {
    const tL = b + i * per();
    if (tFim != null && tL >= tFim) break;
    if (MAPA && MAPA.livreEm && !MAPA.livreEm(tL + CFG.VOO - tIni)) continue;   // nas trincheiras: nunca junto com um pilar
    L.push({ i, tL, tC: tL + voo(), partes: facil() ? licao(i) : padrao(tipo, i, semente, etapa) });
  }
  return L;
}

// ---------- estado do módulo ----------
let luzChefe = null; let euTela = null; const camYaw = { v: null, t: 0, d: 0 };
// derrapada da câmera na esquina fechada: LADO = quanto escapa pra fora, OLHA = quanto olha pra dentro da curva, DEITA = inclinação (radianos), RESPOSTA = rapidez
const DERRAPA = { LADO: 7, OLHA: 3, DEITA: 0.17, RESPOSTA: 7, NAVE: 0.5 };
let T = null, ren = null, cena = null, cam = null, perdido = false, ok = false;
let W = 192, H = 340, lat = CFG.LAT, ALT = 34;
// tela mais estreita (celular comprido): o quadro dos ataques encolhe por igual (largura, altura e tamanhos)
let esc = 1, ALTV_ = CFG.ALTV, R_ORBE_ = CFG.R_ORBE, R_NAVE_ = CFG.R_NAVE, R_BARRA_ = CFG.R_BARRA, NAVE_ = CFG.NAVE;
let D = null;            // dados da etapa: { tema, tipo, semente, etapa }
let E = null;            // estado do estágio em andamento: { tIni, yFix, ... }
let meus = [];           // geometrias/materiais criados aqui (pra liberar depois)
let cen = null;          // cenário 3D
let boss = null;         // chefão 3D
const naves = new Map(); // uid -> { K, chave, escudo }
let P = null;            // "pools" de malhas (tiros, ataques, avisos...)
let tiros = [], fx = [], limpezas = [], limpos = new Set(), tPrev = null, ultTela = [0, 0];

let erroPS = null;
export const erro = () => erroPS || (perdido ? 'contexto 3D perdido' : null);
export const pronto = () => ok && !perdido;
export const falhou = () => perdido;

function criarRenderer(liso) {
  const c = document.createElement('canvas');
  ren = new T.WebGLRenderer({ canvas: c, antialias: !!liso, alpha: false, powerPreference: 'high-performance' });
  ren.setPixelRatio(1); ren.outputColorSpace = T.SRGBColorSpace; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.0;
  c.addEventListener('webglcontextlost', e => { e.preventDefault(); perdido = true; ok = false; });
  c.addEventListener('webglcontextrestored', () => { perdido = false; ok = !!cena; });
  cam = new T.PerspectiveCamera(CFG.CAM_FOV, W / H, 1, 3000);
}
// qualidade automática: se o celular não acompanha, a imagem 3D fica um pouco menos nítida em vez de travar
let qual = 1, msMedio = 16, tQuadro = 0, tRuim = 0;
export const travarQualidade = q => { qual = q; travada = true; };
let travada = false;
function medirQuadro() {
  if (travada) return;
  const ag = performance.now(), d = ag - tQuadro; tQuadro = ag;
  if (d > 250) { tRuim = 0; return; }        // pausa, troca de aba: não conta
  msMedio += (d - msMedio) * 0.06;
  if (msMedio > 27) { if (!tRuim) tRuim = ag; else if (ag - tRuim > 1200 && qual > 0.6) { qual = qual > 0.9 ? 0.8 : 0.6; tRuim = 0; msMedio = 20; } } else tRuim = 0;
}
export const qualidade = () => qual;
export const peso = () => ren && ren.info.render;
// arte nova (referências do Lucas): imagem 3D na nitidez da tela do jogo, com sombra de verdade
let nitidez = 3, nQuadro = 0; export const setNitidez = q => { nitidez = q; };
export const arte2 = () => !!(MAPA && MAPA.arte === 2);
function dimensionar() {
  const p = C.params();
  const RES = (arte2() ? nitidez : MAPA ? CX.RES : CFG.RES) * qual;
  if (ren && (p.W !== W || p.H !== H || ren.domElement.width !== Math.round(p.W * RES))) {
    W = p.W; H = p.H; ren.setSize(Math.round(W * RES), Math.round(H * RES), false);
  }
  W = p.W; H = p.H; ALT = C.CAM.ALT;
  lat = Math.min(CFG.LAT, 0.72 * CFG.CAM_DIST * Math.tan(CFG.CAM_FOV / 2 * Math.PI / 180) * W / H);
  esc = lat / CFG.LAT; ALTV_ = CFG.ALTV * esc; R_ORBE_ = CFG.R_ORBE * esc * tiroK(); R_NAVE_ = CFG.R_NAVE * esc; R_BARRA_ = CFG.R_BARRA * esc * tiroK(); NAVE_ = CFG.NAVE * esc;
}
const minha = o => { meus.push(o); return o; };
function liberar() {
  for (const o of meus) try { o.dispose(); } catch {}
  meus = [];
}

// prepara tudo antes (no alerta do chefão), pra não travar na hora. Devolve false se o 3D não der.
export async function preparar(d) {
  try {
    T = await N3.three();
    if (!T) return false;
    if (!ren) criarRenderer(d.arte2);
    if (perdido) return false;
    dimensionar();
    D = d;
    montarCena(d);
    dimensionar();
    posicionar(estadoVazio(), 0);
    ren.compile(cena, cam);
    ok = true;
    return true;
  } catch (e) { console.warn('perseguição 3D indisponível:', e); erroPS = String(e && e.message || e).slice(0, 80); ok = false; return false; }
}

// ---------- montagem da cena ----------
function geoBase(g) { g.translate(0, 0.5, 0); return minha(g); }
function inst(geo, mat, n, cores = true) {
  const m = new T.InstancedMesh(geo, mat, n);
  m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.count = 0;
  if (cores) { const c = new T.Color(1, 1, 1); for (let i = 0; i < n; i++) m.setColorAt(i, c); }
  cena.add(m); return m;
}
function texturaCanvas(w, h, f, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h);
  const t = minha(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace;
  if (rep) { t.wrapS = t.wrapT = 1000; /* RepeatWrapping */ t.repeat.set(rep[0], rep[1]); }
  return t;
}
const TEMA3D = [
  { // Arquipélago: entre rochedos e ilhas, mar azul
    ceu: 0x9fd4f2, chao: ['#1b5fc6', '#2f80dc', '#0e43a8', '#58a8ee'], luz: [0xffffff, 0x3a5a7a, 1.1, 0xfff4e0, 1.8], meia: 30,
  },
  { // Cânion: paredes de rocha vermelha, rio lá embaixo
    ceu: 0xe8b07a, chao: ['#c28a52', '#dca86c', '#9c6a3e', '#c28a52'], faixa: ['#1665a6', '#2a80bf', '#0f4f8c', '#4a9fd4'], larguraFaixa: 34, luz: [0xffe8c8, 0x6a3a20, 1.1, 0xffd9a0, 1.9], meia: 28,
  },
  { // Fiorde: cânion de gelo sobre água escura
    ceu: 0xb9cfe0, chao: ['#0f3a5e', '#1a5076', '#0a2846', '#2d6a8e'], luz: [0xe8f2ff, 0x3a4a5a, 1.1, 0xffffff, 1.5], meia: 30, part: [0xffffff, 0.55],
  },
  { // Cidade à noite: avenida entre prédios acesos
    ceu: 0x0b1430, chao: ['#1e2230', '#262b3a', '#1a1d28', '#2f3542'], faixa: 'rua', larguraFaixa: 46, luz: [0x6a7aa8, 0x101420, 0.8, 0x9fb0ff, 0.7], meia: 28,
  },
  { // Vulcão: vale de lava entre rochas pretas
    ceu: 0x3a1812, chao: ['#241c1e', '#30262a', '#1a1416', '#3e2e2a'], faixa: 'lava', larguraFaixa: 38, luz: [0xffb080, 0x401008, 0.9, 0xff9a60, 1.3], meia: 30, part: [0xffa040, 0.8],
  },
];
function ruido(x, w, h, cores, n = 260, tam = [2, 6]) {
  x.fillStyle = cores[0]; x.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { x.fillStyle = cores[1 + (i % (cores.length - 1))]; const s = tam[0] + hh(i, 3, 7) * (tam[1] - tam[0]); x.fillRect(hh(i, 1, 7) * w, hh(i, 2, 7) * h, s * (1 + hh(i, 4, 7) * 2), s * 0.6); }
}

function montarCena(d) {
  liberar();
  cena = new T.Scene();
  const TM = TEMA3D[d.tema] || TEMA3D[0];
  MAPA = null; REMAP = null; luzChefe = null; camYaw.v = null; camYaw.t = 0; camYaw.p = null; camYaw.d = 0;
  if (d.tema === 5) {   // corrida por dentro da Nave-Mãe
    MAPA = TR.criar(T, cena, (d.semente + d.fase * 977) >>> 0, C.CAM.ALT - CIDADE.CHAO, minha, { fase: d.fase, lat, altv: ALTV_, ALT: C.CAM.ALT }); CX = { ...CIDADE, ...MAPA.cam }; cen = null;
  } else if (d.arte2 && (d.tema === 0 || d.tema === 4)) {   // Arquipélago: por baixo d'água; Vulcão: rio de lava em erupção
    MAPA = (d.tema ? LA : RE).criar(T, cena, (d.semente + d.etapa * 31) >>> 0, C.CAM.ALT - CIDADE.CHAO, minha); CX = { ...CIDADE, ...MAPA.cam }; cen = null;
    luzChefe = new T.PointLight(COR_CHEFE[d.tipo] || 0x40e0ff, MAPA.luzChefe || 300, 90, 2); cena.add(luzChefe);
  } else if (d.tema === 3 || d.tema === 1 || d.tema === 2) {   // cidade (ruas tortas) e cânion: sem névoa, as curvas tampam a visão
    if (d.tema === 3) {
      cena.add(new T.HemisphereLight(d.arte2 ? 0xa8b8dc : 0x8aa0d8, d.arte2 ? 0x8a5a38 : 0x4a4660, d.arte2 ? 1.9 : 3.6));   // paredes escuras (nada de fachada iluminada); as janelas acesas dão vida
      const lua = new T.DirectionalLight(0xc4d2f4, d.arte2 ? 1.5 : 2.2); lua.position.set(-40, 120, 60); cena.add(lua); cena.add(lua.target);
    }
    MAPA = d.arte2 && d.tema === 1 && GA.pronta() ? GA.criar(T, cena, (d.semente + d.etapa * 31) >>> 0, C.CAM.ALT - CIDADE.CHAO, minha) : d.arte2 && d.tema !== 3 ? M3.criar(T, cena, (d.semente + d.etapa * 31) >>> 0, C.CAM.ALT - CIDADE.CHAO, minha, d.tema === 2 ? 'fiorde' : 'canion', ren) : (d.tema === 3 ? CI : CA).criar(T, cena, (d.semente + d.etapa * 31) >>> 0, C.CAM.ALT - CIDADE.CHAO, minha, d.tema === 3 ? !!d.arte2 : d.tema === 2 ? 'fiorde' : 'canion');
    CX = MAPA.cam ? { ...CIDADE, ...MAPA.cam } : CIDADE;
    luzChefe = new T.PointLight(COR_CHEFE[d.tipo] || 0x40e0ff, MAPA.luzChefe || 420, 90, 2); cena.add(luzChefe);
    cen = null;
  } else {
    CX = CIDADE;
    cena.background = new T.Color(TM.ceu);
    cena.fog = new T.Fog(TM.ceu, 120, 420);
    const [hc, hg, hi, sc, si] = TM.luz;
    cena.add(new T.HemisphereLight(hc, hg, hi));
    const sol = new T.DirectionalLight(sc, si); sol.position.set(-60, 120, 40); cena.add(sol); cena.add(sol.target);
    cen = montarCenario(d.tema, TM, d.semente + d.etapa * 31);
  }
  if (ren) { ren.shadowMap.enabled = arte2() && !!MAPA.sol; ren.shadowMap.type = 1; }
  tintas = [];
  boss = montarChefe(d.tipo);
  if (arte2() && boss) { if (boss.K) vestir(boss.K.raiz, boss.K.novo || d.tipo === 'mae' ? 0.7 : 1.4); if (boss.gomosK) boss.gomosK.forEach(g => vestir(g.raiz, 1.4)); if (d.tipo === 'serpente') for (const r of [boss.K, ...(boss.gomosK || [])]) if (r && !r.novo) r.raiz.traverse(o => { if (o.isMesh && !o.userData.contorno && !r.luzes.includes(o.material)) o.material.color.multiplyScalar(0.42); }); }
  if (MAPA && MAPA.molhar && boss) { if (boss.K) MAPA.molhar(boss.K.raiz); if (boss.gomosK) boss.gomosK.forEach(g => MAPA.molhar(g.raiz)); }
  montarPools();
  naves.clear();
  for (const nv of d.naves) navePara(nv.uid, nv.kit);
}

// ---------- cenário ----------
const FATIA = 16, ATRAS = 4, FRENTE = 28;
function montarCenario(tema, TM, sem) {
  const N = ATRAS + FRENTE + 1;
  const box = geoBase(new T.BoxGeometry(1, 1, 1)), cil = geoBase(new T.CylinderGeometry(1, 1, 1, 7)), cone = geoBase(new T.ConeGeometry(1, 1, 6)), ico = minha(new T.IcosahedronGeometry(1, 0));
  const lamb = (o = {}) => minha(new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true, ...o }));
  const R = { tema, sem, partes: [] };
  // chão grande (água, areia, rocha) com textura que rola
  const texChao = texturaCanvas(64, 64, (x, w, h) => ruido(x, w, h, TM.chao), [24, 30]);
  const chaoMat = minha(tema === 4 ? new T.MeshLambertMaterial({ map: texChao }) : new T.MeshLambertMaterial({ map: texChao }));
  const chao = new T.Mesh(minha(new T.PlaneGeometry(1600, 2000)), chaoMat);
  chao.rotation.x = -Math.PI / 2; chao.position.set(0, 0, -700); cena.add(chao);
  R.texChao = texChao; R.chao = chao;
  // faixa no meio (rio, rua, lava) que acompanha a curva
  if (TM.faixa) {
    const NS = 40, pos = new Float32Array((NS + 1) * 2 * 3), uv = new Float32Array((NS + 1) * 2 * 2), idx = [];
    for (let j = 0; j <= NS; j++) { uv.set([0, j / 4, 1, j / 4], j * 4); if (j < NS) { const a = j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = minha(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx);
    g.attributes.position.setUsage(T.DynamicDrawUsage);
    let tex, mat;
    if (TM.faixa === 'rua') {
      tex = texturaCanvas(32, 64, (x, w, h) => { ruido(x, w, h, ['#262b3a', '#2f3542', '#1e2230'], 120, [1, 3]); x.fillStyle = '#ffd27a'; x.fillRect(w / 2 - 1, 0, 2, h * 0.55); x.fillStyle = '#e8eef5'; x.fillRect(1, 0, 1, h); x.fillRect(w - 2, 0, 1, h); });
      mat = minha(new T.MeshLambertMaterial({ map: tex, emissive: 0x202533, emissiveIntensity: 1 }));
    } else if (TM.faixa === 'lava') {
      tex = texturaCanvas(32, 64, (x, w, h) => { ruido(x, w, h, ['#ff8a1a', '#ffc23a', '#e8501a', '#fff08a'], 160, [2, 7]); });
      mat = minha(new T.MeshBasicMaterial({ map: tex, toneMapped: false }));
    } else {
      tex = texturaCanvas(32, 64, (x, w, h) => ruido(x, w, h, TM.faixa, 160, [1, 4]));
      mat = minha(new T.MeshLambertMaterial({ map: tex }));
    }
    tex.wrapS = tex.wrapT = 1000;
    const m = new T.Mesh(g, mat); m.frustumCulled = false; cena.add(m);
    R.faixa = { g, NS, larg: TM.larguraFaixa, tex };
  }
  const n = N * 2;
  if (tema === 0) {        // arquipélago
    R.corpo = inst(cil, lamb(), n); R.topo = inst(cil, lamb(), n); R.ilha = inst(cil, lamb(), N); R.mato = inst(cil, lamb(), N);
  } else if (tema === 1) { // cânion
    R.corpo = inst(box, lamb(), n); R.topo = inst(box, lamb(), n); R.borda = inst(box, lamb(), n);
  } else if (tema === 2) { // fiorde
    R.corpo = inst(box, lamb(), n); R.topo = inst(box, lamb({ color: 0xffffff }), n); R.pico = inst(cone, lamb(), n); R.ilha = inst(box, lamb({ color: 0xf2f8ff }), N * 2);
  } else if (tema === 3) { // cidade à noite
    const jan = texturaCanvas(16, 32, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); for (let j = 0; j < 14; j++) for (let i = 0; i < 6; i++) if (hh(i, j, 77) < 0.42) { x.fillStyle = hh(i, j, 78) < 0.3 ? '#9fd3ff' : '#ffd27a'; x.fillRect(1 + i * 2.5, 1 + j * 2.2, 1.4, 1.2); } });
    R.corpo = inst(box, lamb({ emissiveMap: jan, emissive: 0xffffff, emissiveIntensity: 1.1 }), n);
    R.topo = inst(box, lamb(), n);
    R.poste = inst(cil, lamb({ color: 0x4a5060 }), n); R.lampada = inst(minha(new T.SphereGeometry(1, 6, 4)), minha(new T.MeshBasicMaterial({ color: 0xffe9a8, toneMapped: false })), n, false);
  } else {                 // vulcão
    R.corpo = inst(ico, lamb(), n * 2); R.pico = inst(cone, lamb(), n);
  }
  // partículas (neve, brasas)
  if (TEMA3D[tema].part) {
    const NP = 160, pos = new Float32Array(NP * 3), g = minha(new T.BufferGeometry());
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.attributes.position.setUsage(T.DynamicDrawUsage);
    const pm = minha(new T.PointsMaterial({ color: TEMA3D[tema].part[0], size: TEMA3D[tema].part[1], sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
    const pts = new T.Points(g, pm); pts.frustumCulled = false; cena.add(pts);
    R.part = { g, NP };
  }
  R.cor = new T.Color(); R.m = new T.Matrix4(); R.v = new T.Vector3();
  return R;
}
const PAL = {
  0: { rocha: [0x7d7a6e, 0x5c5a52, 0xa29e8e], mato: [0x46a03a, 0x2f7a2e, 0x6cc24a], areia: 0xe2cc8c },
  1: { rocha: [0xa04c2a, 0xc8653a, 0x7a3a22, 0xe0854e], topo: [0xe8a860, 0xd08a4a, 0xf6c886] },
  2: { gelo: [0x8e96a2, 0xb8c4d0, 0x6a727e], pico: [0xdce5ee, 0xb8c4d0] },
  3: { predio: [0x262b3a, 0x2f3542, 0x3a3f4c], topo: [0x4a5060, 0x3a3f4c] },
  4: { rocha: [0x241c1e, 0x30262a, 0x3e2e2a, 0x1a1416], pico: [0x30262a, 0x46383a] },
};
const pick = (L, r) => L[Math.floor(r * L.length) % L.length];
function colocar(im, i, x, y, z, sx, sy, sz, ry, cor, R) {
  const m = R.m; m.makeRotationY(ry); m.scale(R.v.set(sx, sy, sz)); m.setPosition(x, y, z);
  im.setMatrixAt(i, m); if (cor != null && im.instanceColor) im.setColorAt(i, R.cor.setHex(cor));
}
// dist: quanto o cenário já andou; curva(d): desvio lateral a d unidades à frente dos aviões
function atualizarCenario(R, dist, ZS, curva, tempo) {
  const k0 = Math.floor(dist / FATIA) - ATRAS, P = PAL[R.tema], MEIA = TEMA3D[R.tema].meia, s0 = R.sem;
  const cont = {}; const usa = nome => (cont[nome] = (cont[nome] || 0) + 1) - 1;
  for (let k = k0; k <= k0 + ATRAS + FRENTE; k++) {
    const d0 = k * FATIA - dist;
    for (const s of [-1, 1]) {
      const r = n => hh(k * 2 + (s > 0 ? 1 : 0), s0, n);
      const d = d0 + r(9) * FATIA * 0.6, z = ZS - d, cx = curva(d);
      if (R.tema === 0) {
        const raio = 6 + r(2) * 8, x = cx + s * (MEIA + raio * 0.6 + r(1) * 12), alt = 18 + r(3) * 45;
        colocar(R.corpo, usa('corpo'), x, 0, z, raio, alt, raio, r(4) * 3, pick(P.rocha, r(5)), R);
        colocar(R.topo, usa('topo'), x, alt, z, raio * 0.92, 2.5 + r(6) * 2, raio * 0.92, r(4) * 3, pick(P.mato, r(7)), R);
      } else if (R.tema === 1) {
        const w = 12 + r(1) * 14, x = cx + s * (MEIA + w / 2 + r(2) * 3), alt = 40 + r(3) * 55;
        colocar(R.corpo, usa('corpo'), x, 0, z, w, alt, FATIA * 1.15, (r(4) - 0.5) * 0.25, pick(P.rocha, r(5)), R);
        colocar(R.topo, usa('topo'), x + s * w * 0.2, alt, z, w * 0.6, 8 + r(6) * 18, FATIA * 0.9, (r(4) - 0.5) * 0.3, pick(P.rocha, r(8)), R);
        colocar(R.borda, usa('borda'), x - s * w * 0.35, 0, z, w * 0.5, 6 + r(7) * 8, FATIA * 1.1, 0, pick(P.topo, r(6)), R);
      } else if (R.tema === 2) {
        const w = 12 + r(1) * 12, x = cx + s * (MEIA + w / 2 + r(2) * 4), alt = 35 + r(3) * 50, ry = (r(4) - 0.5) * 0.5;
        colocar(R.corpo, usa('corpo'), x, 0, z, w, alt, FATIA * 1.05, ry, pick(P.gelo, r(5)), R);
        colocar(R.topo, usa('topo'), x, alt, z, w * 1.02, 3 + r(6) * 2, FATIA * 1.07, ry, null, R);
        if (r(7) < 0.5) colocar(R.pico, usa('pico'), x + s * 2, alt + 3, z, w * 0.4, 10 + r(8) * 14, w * 0.4, r(4) * 3, pick(P.pico, r(6)), R);
      } else if (R.tema === 3) {
        const w = 10 + r(1) * 9, x = cx + s * (MEIA + w / 2 + r(2) * 3), alt = 30 + r(3) * 65;
        colocar(R.corpo, usa('corpo'), x, 0, z, w, alt, FATIA * 0.78, 0, pick(P.predio, r(5)), R);
        colocar(R.topo, usa('topo'), x, alt, z, w * 0.7, 2 + r(6) * 5, FATIA * 0.5, 0, pick(P.topo, r(7)), R);
        const xp = cx + s * (MEIA - 3);
        colocar(R.poste, usa('poste'), xp, 0, ZS - d0, 0.35, 10, 0.35, 0, null, R);
        colocar(R.lampada, usa('lampada'), xp - s * 0.8, 10, ZS - d0, 0.7, 0.45, 0.7, 0, null, R);
      } else {
        for (let q = 0; q < 2; q++) {
          const sc = 8 + r(1 + q) * 9, x = cx + s * (MEIA + sc * 0.5 + r(2 + q) * 10 + q * 9), zz = z - q * FATIA * 0.45;
          colocar(R.corpo, usa('corpo'), x, sc * 0.4, zz, sc, sc * (0.7 + r(3 + q) * 1.3), sc, r(4 + q) * 6, pick(P.rocha, r(5 + q)), R);
        }
        if (r(8) < 0.35) colocar(R.pico, usa('pico'), cx + s * (MEIA + 14 + r(6) * 8), 0, z, 6, 24 + r(7) * 30, 6, 0, pick(P.pico, r(5)), R);
      }
    }
    // coisas no meio, baixas (abaixo de onde os aviões voam)
    const rm = n => hh(k, s0 + 99, n), dm = d0 + FATIA * 0.5, zm = ZS - dm, cm = curva(dm);
    if (R.tema === 0 && rm(1) < 0.3) {
      const raio = 5 + rm(2) * 5, x = cm + (rm(3) - 0.5) * 36;
      colocar(R.ilha, usa('ilha'), x, 0, zm, raio, 2.2, raio, 0, P.areia, R);
      colocar(R.mato, usa('mato'), x, 2.2, zm, raio * 0.7, 2 + rm(4) * 3, raio * 0.7, rm(5) * 3, pick(P.mato, rm(6)), R);
    } else if (R.tema === 2 && rm(1) < 0.45) {
      for (let q = 0; q < 2; q++) { const w = 3 + rm(2 + q) * 6; colocar(R.ilha, usa('ilha'), cm + (rm(4 + q) - 0.5) * 44, 0, zm - q * 6, w, 0.7, w * 0.8, rm(6 + q) * 3, null, R); }
    }
  }
  for (const nome of ['corpo', 'topo', 'borda', 'pico', 'ilha', 'mato', 'poste', 'lampada']) {
    const im = R[nome]; if (!im) continue;
    im.count = cont[nome] || 0; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }
  // chão rolando
  R.chao.position.z = ZS - 700;   // o chão acompanha a linha dos aviões
  R.texChao.offset.y = dist / (2000 / 30);
  if (R.faixa) {
    const F = R.faixa, a = F.g.attributes.position.array;
    for (let j = 0; j <= F.NS; j++) {
      const d = -60 + j * (520 / F.NS), z = ZS - d, cx = curva(d);
      a.set([cx - F.larg / 2, 0.2, z, cx + F.larg / 2, 0.2, z], j * 6);
    }
    F.g.attributes.position.needsUpdate = true;
    F.tex.offset.y = dist / (520 / F.NS * 4);
  }
  if (R.part) {
    const a = R.part.g.attributes.position.array, sobe = R.tema === 4;
    for (let i = 0; i < R.part.NP; i++) {
      const bx = (hh(i, 1, 5) - 0.5) * 90, by = hh(i, 2, 5) * 70, bz = hh(i, 3, 5) * 260;
      const zz = ((bz + dist * 1.0) % 260), yy = sobe ? (by + tempo * (6 + hh(i, 4, 5) * 10)) % 70 : 70 - ((70 - by + tempo * (5 + hh(i, 4, 5) * 6)) % 70);
      const d = 220 - zz;
      a[i * 3] = bx + curva(Math.max(0, d)) + Math.sin(tempo + i) * 2; a[i * 3 + 1] = yy; a[i * 3 + 2] = ZS - d;
    }
    R.part.g.attributes.position.needsUpdate = true;
  }
}

// sombra nos modelos (arte nova)
let tintas = [];
function vestir(raiz) { raiz.traverse(o => { if (o.isMesh && !o.userData.contorno) { o.castShadow = true; const m = o.material; if (m.metalness != null && !m.transparent) { m.metalness *= 0.25; m.roughness = Math.max(0.5, m.roughness); } } }); }
// ---------- chefão ----------
function montarChefe(tipo) {
  if (tipo === 'trincheira') return null;
  const B = { tipo, K: null, larg: 1, gomos: null };
  const [nome, largJogo] = MODELO[tipo];
  const K = N3.clonar(nome);
  if (K) { B.K = K; B.escN = largJogo / (K.larg || 10); cena.add(K.raiz); }
  else { const m = new T.Mesh(minha(new T.BoxGeometry(largJogo, 8, 20)), minha(new T.MeshLambertMaterial({ color: 0x5a6070 }))); B.caixa = m; B.escN = 1; cena.add(m); }
  if (tipo === 'serpente') {
    const L = []; for (let j = 0; j < 10; j++) { const g = N3.clonar('c_serp_gomo'); if (!g) break; L.push(g); cena.add(g.raiz); }
    if (L.length === 10) B.gomosK = L;
    else B.gomos = inst(minha(new T.SphereGeometry(1, 10, 8)), minha(new T.MeshStandardMaterial({ color: 0x8a909a, metalness: 0.6, roughness: 0.35 })), 10, false);
  }
  return B;
}
// posição do chefão na perseguição (tc = segundos desde o começo do estágio)
const MOV = { fortaleza: [0.37, 0.23], tufao: [0.61, 0.43], serpente: [0.83, 0.57], mae: [0.29, 0.47] };
const distChefe = () => MAPA ? CX.DIST_CHEFE : CFG.DIST_CHEFE;
const espGomo = () => MAPA ? CX.GOMO_ESP : 5;
// arco no caminho do chefão: ele sobe e passa por cima (senão atravessaria a pedra). frente = distância à frente dos aviões
function porCima(y, tc, frente) {
  if (!MAPA || !MAPA.obst) return y;
  const s = MAPA.S0 + tc * velAtual() + frente; let b = 0;
  for (const o of MAPA.obst) { if (o.s < s - 90) continue; if (o.s > s + 90) break; b = Math.max(b, suave(1.25 - Math.abs(o.s - s) / 72)); }
  return lerp(y, Math.max(y, ALT + 18), b);
}
function chefeAqui(tipo, tc, ZS) { const c = vooChefe(tipo, tc, ZS); c[1] = porCima(c[1], tc, ZS - c[2]); const a = altoChefe(); if (a) c[1] = Math.max(c[1], ALT + 5 + (c[1] - ALT - 5) * 0.75) + a; return c; }
const altoChefe = () => (MAPA && MAPA.hd && CX.CHEFE_ALT) || 0;
// gomo j da Serpente (0 = cabeça): faz a mesma onda com atraso, mais à frente no corredor
function gomoAqui(j, tc, ZS) {
  const c = vooChefe('serpente', tc - j * 0.17, ZS); c[2] -= j * espGomo(); c[1] = porCima(c[1], tc, ZS - c[2]); return c;
}
function vooChefe(tipo, tc, ZS) {
  const f = MOV[tipo] || MOV.fortaleza;
  if (tipo === 'serpente') {   // ondula como dragão chinês: a onda corre pelo corpo (os gomos usam tc atrasado)
    const ox = Math.sin(tc * 0.83) * 0.45 * lat + Math.sin(tc * 3.1) * 0.5 * lat, oy = Math.sin(tc * 3.1 + 1.3) * 0.75 * ALTV_ + Math.sin(tc * 0.57 + 1) * 0.3 * ALTV_;
    return [ox, ALT + 6 + oy, ZS - (MAPA ? CX.DIST_CHEFE : CFG.DIST_CHEFE)];
  }
  // voo solto, de helicóptero: várias ondas de ritmos diferentes somadas (nunca repete igual), sobe e desce bastante,
  // chega mais perto e se afasta; a inclinação vem da velocidade (veja inclChefe)
  const a = AMP_CHEFE[tipo] || 1;
  const x = (0.5 * Math.sin(tc * f[0]) + 0.25 * Math.sin(tc * f[0] * 2.3 + 1.7) + 0.12 * Math.sin(tc * 1.9 + 0.4)) * lat * a;
  const y = ALT + 5 + (0.55 * Math.sin(tc * f[1] + 1) + 0.3 * Math.sin(tc * f[1] * 2.7 + 2.1) + 0.12 * Math.sin(tc * 2.3)) * ALTV_ * a;
  const z = ZS - (MAPA ? CX.DIST_CHEFE : CFG.DIST_CHEFE) + (9 * Math.sin(tc * 0.29 + 0.5) + 3 * Math.sin(tc * 0.83)) * a;
  return [x, y, z];
}
const AMP_CHEFE = { fortaleza: 0.6, tufao: 1, mae: 0.8 };
// inclinação do chefão pela velocidade: deita pro lado da curva, abaixa o nariz quando acelera, levanta quando sobe
function inclChefe(tipo, tc, ZS) {
  const A = chefeAqui(tipo, tc - 0.06, ZS), B = chefeAqui(tipo, tc + 0.06, ZS), vx = (B[0] - A[0]) / 0.12, vy = (B[1] - A[1]) / 0.12, vz = (B[2] - A[2]) / 0.12;
  const forte = tipo === 'tufao' ? 1 : 0.6;
  return { roll: clamp(-vx * 0.05, -0.55, 0.55) * forte, pit: (clamp(vy * 0.03, -0.3, 0.3) + clamp(vz * 0.025, -0.25, 0.25)) * forte, yaw: clamp(vx * 0.02, -0.25, 0.25) * forte };
}
// partes do chefão que levam tiro: [x, y, z, meia largura, meia altura, multiplicador(x, y)]
function partesChefe(tipo, tc, tau, ZS, maeAberta) {
  if (tipo === 'trincheira') { const s = MAPA.S0 + andou(tc); return MAPA.torres.filter(t => t.viva && t.s > s && t.s < s + 170).map(t => ({ x: t.x, y: t.y, z: ZS - (t.s - s), hw: 2.7, hh: 2.7, mult: () => 0, torre: t })); }
  const [x, y, z] = chefeAqui(tipo, tc, ZS), [hw, hh2] = CAIXA[tipo];
  if (tipo === 'mae') {
    const ab = maeAberta(tau);
    return [{ x, y, z, hw, hh: hh2, mult: (bx, by) => !ab ? 0 : Math.hypot(bx - x, (by - y) * 2) < 11 ? 1.5 : 0.25, elipse: true }];
  }
  const L = [{ x, y, z, hw, hh: hh2, mult: () => 1 }];
  if (tipo === 'serpente') for (let j = 1; j <= 10; j++) { const [gx, gy, gz] = gomoAqui(j, tc, ZS); L.push({ x: gx, y: gy, z: gz, hw: 3, hh: 3, mult: () => 0.3 }); }
  return L;
}

// ---------- tiros, ataques e avisos ----------
function montarPools() {
  const basic = o => minha(new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false, ...o }));
  const brilho = o => basic({ transparent: true, opacity: 0.35, blending: T.AdditiveBlending, depthWrite: false, ...o });
  const esf = minha(new T.SphereGeometry(1, 12, 8)), esf2 = minha(new T.SphereGeometry(1, 8, 6)), caixa = minha(new T.BoxGeometry(1, 1, 1));
  // na arte nova o brilho é uma plaquinha macia virada pra câmera (na imagem nítida, a bola transparente parecia um disco duro)
  const maciez = arte2() ? { map: texturaCanvas(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.25, '#8a8a8a'); g.addColorStop(0.6, '#262626'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }), opacity: 0.95 } : null, geoH = maciez ? minha(new T.PlaneGeometry(2, 2)) : esf2;
  P = {
    orbe: inst(esf, basic(), 90), halo: inst(geoH, brilho(maciez || {}), 100),
    barra: inst(caixa, basic(), 20), barraHalo: inst(caixa, brilho({ opacity: 0.3 }), 20),
    aviso: inst(minha(new T.RingGeometry(0.72, 1, 28)), basic({ transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide }), 90),
    avisoBarra: inst(minha(new T.PlaneGeometry(1, 1)), basic({ transparent: true, opacity: 0.28, depthWrite: false, side: T.DoubleSide }), 20),
    tiro: inst(caixa, basic({ fog: true }), 420), tiroHalo: inst(geoH, brilho(maciez ? { ...maciez, opacity: 0.6 } : { opacity: 0.32 }), 420),
    fogo: inst(minha(new T.PlaneGeometry(2, 2)), basic({ map: texturaCanvas(64, 64, x => { const g = x.createRadialGradient(32, 34, 0, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.92)'); g.addColorStop(0.7, 'rgba(225,215,205,.5)'); g.addColorStop(1, 'rgba(190,180,170,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false }), 360),   // labaredas do lança-chamas
    ajCorpo: inst(arte2() ? minha(new T.IcosahedronGeometry(0.62, 0)) : caixa, minha(new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true })), 30),
    ajAsa: inst(caixa, minha(new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true })), 30),
    ajLuz: inst(esf2, basic({ fog: true }), 30),
    raio: inst(geoBase(new T.CylinderGeometry(1, 1, 1, 10, 1, true)), brilho({ opacity: 0.4, side: T.DoubleSide }), 6),
    item: [], itemMat: new Map(),
    escudoMat: brilho({ color: 0x7fe3ff, opacity: 0.25 }),
    bolha: mar() ? inst(minha(new T.PlaneGeometry(2, 2)), basic({ map: texturaCanvas(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 30); g.addColorStop(0, 'rgba(210,248,255,.10)'); g.addColorStop(0.62, 'rgba(210,248,255,.20)'); g.addColorStop(0.86, 'rgba(235,254,255,.92)'); g.addColorStop(1, 'rgba(225,252,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.ellipse(22, 20, 7, 4.5, -0.7, 0, 7); x.fill(); }), transparent: true, depthWrite: false }), NBOLHA) : null,
    m: new T.Matrix4(), q: new T.Quaternion(), v: new T.Vector3(), s: new T.Vector3(), cor: new T.Color(),
  };
  P.planoItem = minha(new T.PlaneGeometry(1, 1));
}
const qYaw = { q: null, eixo: null };
function yawQ(a) { if (!qYaw.q) { qYaw.q = new T.Quaternion(); qYaw.eixo = new T.Vector3(0, 1, 0); } return qYaw.q.setFromAxisAngle(qYaw.eixo, a); }
// leva um objeto do corredor pro mundo da cidade (posição e, se girar, a direção da rua)
function fixar(o, girar = true) {
  if (!REMAP) return;
  const w = REMAP(o.position.x, o.position.y, o.position.z); o.position.set(w[0], w[1], w[2]);
  if (girar) o.quaternion.premultiply(yawQ(w[3]));
}
const qTmp = { q: null };
function por(im, i, x, y, z, sx, sy, sz, cor, q, mundo = false) {
  let qq = q || P.q.set(0, 0, 0, 1);
  if (REMAP && !mundo) { const w = REMAP(x, y, z); x = w[0]; z = w[2]; if (!qTmp.q) qTmp.q = new T.Quaternion(); qq = qTmp.q.copy(yawQ(w[3])).multiply(qq); }
  P.v.set(x, y, z); P.s.set(sx, sy, sz); P.m.compose(P.v, qq, P.s); im.setMatrixAt(i, P.m);
  if (cor != null && im.instanceColor) im.setColorAt(i, typeof cor === 'number' ? P.cor.setHex(cor) : cor);
}
function fechar(im, n) { im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }

// aviões: um clone do modelo de cada um (ou um cone, se o modelo não carregou)
function navePara(uid, kit) {
  const chave = (kit && kit.m3d) || 'jatoa';
  let n = naves.get(uid);
  if (n && n.chave === chave) { if (n.K && !n.K.raiz.parent) cena.add(n.K.raiz); if (!n.escudo.parent) cena.add(n.escudo); return n; }
  const K = N3.clonar(chave) || N3.clonar('jatoa');
  let raiz, larg;
  if (K) { raiz = K.raiz; larg = K.larg || 6; }
  else { const g = new T.ConeGeometry(1.5, 5, 6); g.rotateX(-Math.PI / 2); raiz = new T.Mesh(g, new T.MeshLambertMaterial({ color: (kit && kit.cor) || '#ff6a1a' })); larg = 3; }
  const escudo = new T.Mesh(minha(new T.SphereGeometry(1, 14, 10)), P.escudoMat);
  n = { K, raiz, larg, chave, escudo, tam3d: (kit && kit.tam3d) || 1 };
  if (K && arte2()) vestir(raiz, 1.8);
  if (K && MAPA && MAPA.molhar) MAPA.molhar(raiz);
  naves.set(uid, n); cena.add(raiz); cena.add(escudo);
  return n;
}

// ---------- o estágio ----------
// começar: zera tiros e efeitos. yFix = linha (no plano do jogo) onde os aviões ficam durante o estágio.
export function comecar(o) {
  sObsPrev = null; camOb.k = 0; camOb.y = null;
  dimensionar();
  E = { tIni: o.tIni, yFix: o.yFix, ZS: o.yFix, tipo: D ? D.tipo : o.tipo };
  tiros = []; fx = []; limpezas = []; limpos = new Set(); tPrev = null;
}
export function terminar() { E = null; tiros = []; fx = []; }
export const ativo = () => !!E;
// vento da perseguição: avisa o jogo (cb.vento(tipo, lado, força)) quando a rua/o cânion dobra logo à frente e quando a nave passa por um arco.
// 'curva': lado 1 = vira pra direita, uma vez por curva; 'arco': por baixo do alto ou por cima da ponte
const VENTO = { CEDO: 0.26, OLHA: 34, DESCANSO: 40 };   // CEDO: segundos antes, porque o som leva isso pra chegar no auge
const virada = (m, s) => { const a = m.fr(s - VENTO.OLHA / 2), b = m.fr(s + VENTO.OLHA / 2); return Math.atan2(a[2] * b[3] - a[3] * b[2], a[2] * b[2] + a[3] * b[3]); };
let venS = null, venC = -999, venA = null;
export function rajadas(m, de, ate, cedo, avisa) {
  const min = m.obst ? 0.48 : 0.42, pausa = m.obst ? 78 : VENTO.DESCANSO;
  for (let s = Math.ceil(de); s <= ate; s++) {
    const q = s + cedo; if (m.obst) for (const o of m.obst) if (o !== venA && q >= o.s && q - o.s < 12) { venA = o; venC = s; avisa('arco', 0, 1, s); }
    if (s - venC < pausa) continue; const v = virada(m, q), a = Math.abs(v); if (a < min || a < Math.abs(virada(m, q + 2)) || a < Math.abs(virada(m, q - 2))) continue;   // só no meio da curva, onde ela é mais fechada
    venC = s; avisa('curva', v > 0 ? 1 : -1, Math.min(1, a / (m.obst ? 0.85 : 1.25)), s);
  }
}
export const mapa = () => MAPA; export const diagCam = () => ({ s0, k: E ? 1 : 0, x: cam.position.x, y: cam.position.y, z: cam.position.z, d: camYaw.d, eu: euTela, chefeX: chefeX / sl(), chefeH: (chefeY - ALT - altoChefe()) / ALTV_, tiros: tiros.length });
let chefeX = 0, chefeY = 0;   // onde o chefão está pros lados (testes)
// (testes) pra onde levar a nave pra um tiro reto acertar o chefão agora, contando a curva: [posição, erro que sobra]
export function mira() { if (!MAPA || !E) return [0, 0]; const S = MAPA.S0 + andou((tPrev || 0) - E.tIni), D = distChefe(), v = velAtual(), tt = (D - 3) / Math.max(40, CFG.TIRO - v), b = MAPA.fr(S + D + v * tt), bx = b[0] - b[3] * chefeX, bz = b[1] + b[2] * chefeX; let m = [0, 1e9]; for (let u = -CFG.LAT; u <= CFG.LAT; u += 0.4) { const w = REMAP(u, 0, E.ZS - 3), sy = Math.sin(w[3]), cy = Math.cos(w[3]), dx = bx - w[0], dz = bz - w[2], e = Math.abs(dx * cy - dz * sy); if (e < m[1]) m = [u, e]; } return [m[0] / sl(), m[1]]; }
const sl = () => lat / (W / 2 - 8);
export const mapX = px => (px - W / 2) * sl();
const KZ = () => CFG.DIST_CHEFE * 0.95 / Math.max(60, E.yFix - 20);
const mapZ = py => E.ZS - (E.yFix - py) * KZ();
export const altura = h => ALT + h * ALTV_;

// bomba: some com os ataques que estiverem no ar
export function bomba(t) { if (E) limpezas.push(t); }

const DESVIO = 0.75, MISSIL = { V: 255, ACEL: 420, VIDA: 3.2, FRENTE: 24 };   // V: velocidade final do míssil no mundo (as naves já andam a ~106: com os 144 de antes ele quase não alcançava o chefão)
// tiros que o jogo criou no plano (lista2D) -> tiros 3D saindo do avião
export function atirar(lista, ox, oy, h, meu) {
  if (!E) return;
  const s = sl(), X0 = mapX(ox), Y0 = altura(h);
  // na curva, o tiro sai apontado pra onde a rua leva o chefão (senão quase tudo batia no prédio da esquina, 26/12/2026);
  // quem mira pros lados continua sendo o jogador, e prédio no meio do caminho ainda para o tiro
  let des = 0; if (MAPA && REMAP && MAPA.tipo !== 'trincheira') { const D_ = distChefe(), v = velAtual(), a = MAPA.ponto(s0, 0, 3), b = MAPA.ponto(s0, 0, D_ + v * (D_ - 3) / Math.max(60, CFG.TIRO - v)); let d = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])) - a[2]; d -= Math.round(d / 6.28318) * 6.28318; des = clamp(d, -DESVIO, DESVIO); }
  for (const b of lista) {
    if (b.tras || b.vy > 0) continue;   // tiro pra trás não tem o que acertar aqui
    const vz = b.tipo === 'm' ? -CFG.TIRO * 0.45 : b.tipo === 'z' ? -CFG.TIRO * 1.15 : b.tipo === 'r' ? -CFG.TIRO * 2.2 : -CFG.TIRO;
    if (b.dono) b.dono.bum[b.mao] = performance.now() + 850;   // bumerangue: aqui a ida e a volta viram um acerto só, dobrado
    // mantém o MESMO desenho da arma de antes da perseguição: o espaço entre as balas (em proporção à nave)
    // e o ângulo do leque (a mesma abertura do tiro no plano, não "achatada" pela escala)
    const ang = b.vx / Math.max(1, Math.abs(b.vy)), afast = NAVE_ / 15;
    const T3 = { x: X0 + (b.x - ox) * afast, y: Y0 + (b.tipo === 'm' ? 0.6 : 0), z: E.ZS - 3 + (b.y - oy) * 0.3, vx: ang * -vz * (b.tipo === 'm' ? 0.6 : 1), vy: altoChefe() * -vz / distChefe(), vz, tipo: b.tipo, dmg: b.dmg, larg: b.tipo === 'r' ? 46 : b.tipo === 'c' ? 18 : b.larg || 0, fura: b.fura ? new Set() : null, guia: !!b.guia || b.tipo === 'm', vida: b.tipo === 'm' && MAPA ? MISSIL.VIDA : b.tipo === 'c' || b.tipo === 'q' ? 1.6 : b.vida != null ? b.vida : 1.6, meu, cor: b.cor, quica: b.quica || 0, saltos: b.saltos || 0, meia: 0, sem: b.sem || Math.random() };
    if (b.tipo === 'c') T3.dmg *= 0.5;   // o chefão nunca está de pertinho aqui: o jato vai longe, mas perde força
    if (b.tipo === 'b') T3.dmg *= 2;
    if (b.tipo === 'e') { T3.x = mapX(b.x); T3.y = altura(b.h || 0); T3.meia = Math.abs(b.dx) * s; }
    if (MAPA && REMAP) {   // na cidade o tiro vai RETO no mundo (só o teleguiado faz curva): na esquina ele passa e explode nos prédios
      const w = REMAP(T3.x, T3.y, T3.z), sy = Math.sin(w[3] + des), cy = Math.cos(w[3] + des), f = -T3.vz;
      Object.assign(T3, { mundo: true, wx: w[0], wy: T3.y, wz: w[2], wvx: -sy * f + cy * T3.vx, wvz: -cy * f - sy * T3.vx, sG: s0 + (E.ZS - T3.z) });
    }
    tiros.push(T3);
  }
  if (tiros.length > 400) tiros.splice(0, tiros.length - 400);
}

let impactos = 0, ultVidro = 0;
// ---------- debaixo d'água (Arquipélago): nada pega fogo ----------
// estouro = onda de choque + bolhas; faísca = bolhinhas; tiro = quente, ferve a água e deixa um rastro de bolhas
const NBOLHA = 1100, mar = () => !!(MAPA && MAPA.mar);
const FRIAS = ['#e8fdff', '#a8f0ff', '#62d8f2'];
function borbulhar(x, y, z, n, vel = 8, tam = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, b = Math.random() * 3.14 - 1.57, v = vel * (0.3 + Math.random()), m = 0.7 + Math.random() * 1.1; addFx({ t: 'b', x: x + (Math.random() - 0.5) * tam, y: y + (Math.random() - 0.5) * tam, z: z + (Math.random() - 0.5) * tam, vx: Math.cos(a) * Math.cos(b) * v, vy: Math.sin(b) * v, vz: Math.sin(a) * Math.cos(b) * v, g: -13, arrasto: 2.6, vida: m, max: m, tam: (0.16 + Math.random() * Math.random() * 0.75) * tam }); } }
function onda(x, y, z, tam) { addFx({ t: 'onda', x, y, z, vida: 0.55, max: 0.55, tam }); }
// efeito novo: na cidade ele fica preso no lugar do MUNDO onde aconteceu (senão "voaria" junto com a gente)
function addFx(o) {
  if (REMAP) {
    const w = REMAP(o.x, o.y, o.z), sy = Math.sin(w[3]), cy = Math.cos(w[3]), vx = o.vx || 0, f = -(o.vz || 0);
    o.x = w[0]; o.z = w[2]; o.vx = -sy * f + cy * vx; o.vz = -cy * f - sy * vx; o.w = true;
  }
  fx.push(o);
}
// tiro na janela: clarão, estilhaços de vidro caindo, papéis flutuando (e o barulhinho de vidro)
function quebrarJanela(x, y, z, cb, grande = false) {
  if (MAPA && MAPA.obst) return quebrarRocha(x, y, z, cb, grande);
  const s = -Math.sign(x);   // pra fora da fachada (pro meio da rua)
  addFx({ t: 'exp', x, y, z, vida: grande ? 0.6 : 0.35, max: grande ? 0.6 : 0.35, tam: grande ? 1.6 : 0.7, cor: '#ffb347' });
  if (grande) for (let i = 0; i < 6; i++) addFx({ t: 'p', x, y, z, vx: s * (6 + Math.random() * 16), vy: 4 + Math.random() * 14, vz: (Math.random() - 0.5) * 14, g: 30, vida: 0.5 + Math.random() * 0.4, max: 0.9, cor: Math.random() < 0.5 ? '#ffb347' : '#ff6a1a', tam: 1.1 });
  for (let i = 0; i < 14; i++) addFx({ t: 'p', x, y: y + (Math.random() - 0.5) * 2, z: z + (Math.random() - 0.5) * 2, vx: s * (4 + Math.random() * 14), vy: 2 + Math.random() * 10, vz: (Math.random() - 0.5) * 10, g: 38, vida: 0.7 + Math.random() * 0.5, max: 1.2, cor: Math.random() < 0.7 ? '#cfefff' : '#8fd0ff', tam: 0.7 });
  for (let i = 0; i < 6; i++) addFx({ t: 'p', x, y, z: z + (Math.random() - 0.5) * 3, vx: s * (2 + Math.random() * 6), vy: 3 + Math.random() * 5, vz: (Math.random() - 0.5) * 6, g: 5, arrasto: 1.6, vida: 1.6 + Math.random() * 1.2, max: 2.8, cor: Math.random() < 0.8 ? '#f4f1e8' : '#e8e0c8', tam: 1.5, papel: true });
  const ag = performance.now();
  if (cb && cb.som && ag - ultVidro > 110) { ultVidro = ag; cb.som('vidro'); if (Math.random() < 0.06) cb.som('alarme'); }
}
// tiro na parede do cânion: estouro, lascas de pedra caindo e nuvem de poeira
function quebrarRocha(x, y, z, cb, grande) {
  const s = -Math.sign(x);
  if (mar()) {   // coral: onda, bolhas, pedacinhos coloridos que caem devagar e areia que levanta
    onda(x, y, z, grande ? 0.5 : 0.3); borbulhar(x + s, y, z, grande ? 9 : 5, 9, 1);
    for (let i = 0; i < 8; i++) addFx({ t: 'p', x, y, z: z + (Math.random() - 0.5) * 2, vx: s * (3 + Math.random() * 9), vy: 1 + Math.random() * 6, vz: (Math.random() - 0.5) * 8, g: 7, arrasto: 1.5, vida: 0.9 + Math.random() * 0.6, max: 1.5, cor: ['#ff8a7a', '#ffc46a', '#e08ae0', '#8af0d0'][i % 4], tam: 0.8 });
    for (let i = 0; i < 3; i++) addFx({ t: 'p', x, y, z: z + (Math.random() - 0.5) * 3, vx: s * (1 + Math.random() * 2), vy: 0.5 + Math.random() * 2, vz: (Math.random() - 0.5) * 3, g: -0.2, arrasto: 1.2, vida: 1.2 + Math.random() * 0.8, max: 2, cor: '#7fc0dc', tam: 2.4, poeira: true });
    const ag = performance.now(); if (cb && cb.som && ag - ultVidro > 140) { ultVidro = ag; cb.som('boom', 0.25); } return;
  }
  addFx({ t: 'exp', x, y, z, vida: grande ? 0.55 : 0.35, max: grande ? 0.55 : 0.35, tam: grande ? 1.5 : 0.7, cor: '#ffb347' });
  for (let i = 0; i < 12; i++) addFx({ t: 'p', x, y, z: z + (Math.random() - 0.5) * 2, vx: s * (4 + Math.random() * 12), vy: 3 + Math.random() * 10, vz: (Math.random() - 0.5) * 10, g: 40, vida: 0.7 + Math.random() * 0.5, max: 1.2, cor: (MAPA.tipo === 'fiorde' ? ['#e8f8ff', '#9fd8f2', '#5eaed8'] : MAPA.tipo === 'lava' ? ['#ff8a2a', '#5a4a4c', '#ffd23c'] : ['#a8502e', '#c46a3c', '#7a3a22'])[i % 3], tam: 1 });
  for (let i = 0; i < 5; i++) addFx({ t: 'p', x, y, z: z + (Math.random() - 0.5) * 3, vx: s * (1 + Math.random() * 3), vy: 1 + Math.random() * 3, vz: (Math.random() - 0.5) * 3, g: -0.5, arrasto: 1.2, vida: 1.2 + Math.random() * 0.8, max: 2, cor: MAPA.tipo === 'fiorde' ? '#f4fbff' : MAPA.tipo === 'lava' ? '#4a2a26' : '#e2c49a', tam: 3.2, poeira: true });
  const ag = performance.now();
  if (cb && cb.som && ag - ultVidro > 140) { ultVidro = ag; cb.som('boom', 0.35); }
}
function faisca(x, y, z, cor, n = 4, vel = 14) {
  if (mar()) return borbulhar(x, y, z, Math.ceil(n * 0.7), vel * 0.6, 0.8);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI - Math.PI / 2; addFx({ t: 'p', x, y, z, vx: Math.cos(a) * Math.cos(b) * vel, vy: Math.sin(b) * vel, vz: Math.sin(a) * Math.cos(b) * vel, vida: 0.25 + Math.random() * 0.2, max: 0.45, cor }); }
}
function estouro(x, y, z, tam = 1, cor = '#ffb347') {
  if (mar()) { onda(x, y, z, tam * 1.3); borbulhar(x, y, z, Math.round(12 * tam), 13 * Math.sqrt(tam), 1.2 * Math.sqrt(tam)); return; }
  addFx({ t: 'exp', x, y, z, vida: 0.5, max: 0.5, tam, cor });
  faisca(x, y, z, cor, 8 * tam, 20 * tam);
}

// a cada quadro: tiros 3D, acertos no chefão e nos ajudantes, ataques do chefão no seu avião.
// S = o que o jogo sabe agora (veja montar no jogo.js); cb = { danificar(e, d), acertouMe() }
export function atualizar(dt, S, cb) {
  if (!E) return;
  impactos = 0;
  const t = S.t, tc = t - E.tIni, ZS = E.ZS, sNow = MAPA ? MAPA.S0 + andou(tc) : 0;
  if (MAPA && MAPA.tipo !== 'trincheira' && cb.vento) {
    if (venS == null || sNow < venS || sNow - venS > 60) { venS = sNow; venC = -999; venA = null; }
    rajadas(MAPA, venS, sNow, velAtual() * VENTO.CEDO, (tipo, lado, f) => { const eu = S.naves.find(n => n.eu), perto = eu ? clamp(Math.abs(mapX(eu.x)) / Math.max(1, MAPA.meia(sNow)), 0, 1) : 0.5; cb.vento(tipo, lado, tipo === 'arco' ? 1 : f * (0.65 + 0.35 * perto)); });   // colado na parede sopra mais forte
    venS = sNow;
  }
  // chefão
  const ch = S.chefe;
  const partes = ch && !ch.morto ? partesChefe(E.tipo, tc, ch.tau, ZS, S.maeAberta) : []; if (partes.length) { chefeX = partes[0].x; chefeY = partes[0].y; }
  const ajud = S.ajudantes.map(a => ({ e: a.e, x: mapX(a.x), z: mapZ(a.y), r: 2.4 }));
  for (let i = tiros.length - 1; i >= 0; i--) {
    const b = tiros[i];
    b.vida -= dt;
    if (b.guia && partes.length && !b.mundo) {      // míssil vai atrás do chefão
      const alvo = partes[0];
      b.vx += clamp((alvo.x - b.x) * 3 - b.vx, -60, 60) * dt * 3; b.vy += clamp((alvo.y - b.y) * 3 - b.vy, -60, 60) * dt * 3;
      b.vz = Math.max(-CFG.TIRO * 0.9, b.vz - 220 * dt);
    }
    const z0 = b.z;
    let fora = false;
    if (b.mundo) {
      // anda reto no mundo; o teleguiado vira atrás do chefão
      if (b.guia && partes.length && REMAP) {
        // segue a rua (mira um ponto logo à frente dela, não através dos prédios) e só no fim vai direto no chefão
        const a = partes[0], falta = b.z - a.z, zA = Math.max(a.z, b.z - MISSIL.FRENTE), k = clamp(1 - (falta - MISSIL.FRENTE) / 60, 0.15, 1), w = REMAP(b.x + (a.x - b.x) * k, a.y, zA), dx = w[0] - b.wx, dz = w[2] - b.wz, l = Math.hypot(dx, dz) || 1, v = Math.min(MISSIL.V, Math.hypot(b.wvx, b.wvz) + MISSIL.ACEL * dt), g = Math.min(1, dt * 9);
        b.wvx += (dx / l * v - b.wvx) * g; b.wvz += (dz / l * v - b.wvz) * g; b.vy += clamp((a.y - b.wy) * 3 - b.vy, -60, 60) * dt * 3;
      }
      b.wx += b.wvx * dt; b.wz += b.wvz * dt; b.wy += b.vy * dt;
      // onde ele está no "corredor" (pra conferir acerto no chefão e nos prédios)
      let mel = b.sG, md = 1e9;
      for (let q = b.sG - 4, fim = b.sG + 8 + Math.hypot(b.wvx, b.wvz) * dt * 1.2; q <= fim; q += 0.5) { const f = MAPA.fr(q), d = (b.wx - f[0]) ** 2 + (b.wz - f[1]) ** 2; if (d < md) { md = d; mel = q; } }
      const f = MAPA.fr(mel); b.sG = mel;
      b.x = (b.wx - f[0]) * -f[3] + (b.wz - f[1]) * f[2]; b.y = b.wy; b.z = ZS - (mel - sNow);
      const lim = MAPA.parede ? MAPA.parede(mel, b.y) : MAPA.meia(mel) + CI.CID.CALC;
      if (Math.abs(b.x) > lim && b.quica > 0) {   // ricochete: devolve a parte da velocidade que ia pra parede
        const nx = -f[3], nz = f[2], v = b.wvx * nx + b.wvz * nz; if (v * b.x > 0) { b.wvx -= 2 * v * nx; b.wvz -= 2 * v * nz; b.quica--; b.dmg *= 1.25; } b.x = Math.sign(b.x) * lim * 0.98; b.wx = f[0] - f[3] * b.x; b.wz = f[1] + f[2] * b.x; faisca(b.x, b.y, b.z, '#ffe6a0', 3); if (b.meu && cb.som) cb.som('tim');
      } else if (Math.abs(b.x) > lim) { fora = true; if (impactos < 4) { impactos++; quebrarJanela(Math.sign(b.x) * lim, b.y, b.z, cb, true); } }
    } else { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; }
    fora = fora || b.vida <= 0 || b.z < ZS - CFG.DIST_CHEFE - 70;
    if (!fora) {
      for (const pt of partes) {
        if (!(z0 > pt.z && b.z <= pt.z)) continue;
        if (b.fura && b.fura.has(pt)) continue;
        const dx = b.x - pt.x, dy = b.y - pt.y, lx = pt.hw + (b.larg || 0) * 0.12 + (b.meia || 0);
        const dentro = pt.elipse ? Math.hypot(dx / lx, dy / pt.hh) < 1 : Math.abs(dx) < lx && Math.abs(dy) < pt.hh;
        if (!dentro) continue;
        if (pt.torre) { if (b.meu) { pt.torre.hp -= b.dmg; if (pt.torre.hp <= 0 && pt.torre.viva) { pt.torre.viva = false; estouro(pt.x, pt.y, pt.z, 1.6, '#ffb347'); if (cb.som) cb.som('boom', 0.8); if (cb.pontos) cb.pontos(150); } } faisca(b.x, b.y, pt.z + 1, '#fff3a8', 2); fora = true; break; }
        const fo = (b.meia || 0) + ('rce'.includes(b.tipo) ? (b.larg || 0) * 0.12 : 0), m = pt.mult(b.x + clamp(pt.x - b.x, -fo, fo), b.y);   // tiro largo: vale a parte dele que pega mais no meio
        if (b.meu && m > 0 && ch && ch.e) cb.danificar(ch.e, b.dmg * m);
        faisca(b.x, b.y, pt.z + 1, m > 0.5 ? '#fff3a8' : '#9aa3b4', b.meu ? 3 : 2);
        if (b.saltos && b.meu) for (const a of [...ajud].sort((p, q) => Math.hypot(p.x - b.x, p.z - pt.z) - Math.hypot(q.x - b.x, q.z - pt.z)).slice(0, b.saltos)) { cb.danificar(a.e, b.dmg * 0.7); faisca(a.x, b.y, a.z, '#fff7a8', 4); }   // o raio salta pros ajudantes
        if (b.fura && m > 0) b.fura.add(pt); else { fora = true; break; }
      }
    }
    if (!fora && b.meu) {
      for (const a of ajud) {
        if (!(z0 > a.z && b.z <= a.z) || Math.abs(b.x - a.x) > a.r + (b.larg || 0) * 0.12 + (b.meia || 0)) continue;
        if (b.fura) { if (b.fura.has(a.e)) continue; b.fura.add(a.e); cb.danificar(a.e, b.dmg); }
        else { cb.danificar(a.e, b.dmg); faisca(b.x, b.y, a.z, '#fff3a8', 3); fora = true; break; }
      }
    }
    if (fora) tiros.splice(i, 1);
  }
  // ataques do chefão: só o meu avião confere acerto (cada celular cuida do seu, como no resto do jogo)
  const L = ch && !ch.morto ? ataquesEm(E.tipo, S.semente, S.etapa, E.tIni, S.tFim, t) : [];
  const tp = tPrev == null ? t : tPrev; tPrev = t;
  const eu = S.eu, mx = mapX(eu.x), my = altura(eu.h);
  let acertou = false;
  for (const A of L) {
    const sumiu = limpezas.some(lt => lt >= A.tL && lt < A.tC);
    if (sumiu) {
      if (!limpos.has(A.i)) { limpos.add(A.i); const pos = posAtaque(A, Math.min(t, A.tC), ZS, tc); for (const q of pos) estouro(q.x, q.y, q.z, 0.6, '#fff3c4'); }
      continue;
    }
    if (!(tp < A.tC && t >= A.tC) || acertou || !eu.vivo || (eu.inv && !eu.reflexo)) continue;
    for (const q of A.partes) {
      const u = q.u, v = q.v;
      if (q.f === 'o') { if (Math.hypot(mx - u * lat, my - (ALT + v * ALTV_)) < R_ORBE_ * (q.raio || 1) + R_NAVE_) { acertou = true; break; } }
      else if (q.f === 'h') { if (Math.abs(my - (ALT + v * ALTV_)) < R_BARRA_ + R_NAVE_ * 0.7) { acertou = true; break; } }
      else if (Math.abs(mx - u * lat) < R_BARRA_ + R_NAVE_) { acertou = true; break; }
    }
  }
  // arcos de pedra do cânion: passou pela linha do arco na altura errada = bateu
  if (MAPA && MAPA.obst) {
    const sA = sObsPrev == null ? sNow : sObsPrev; sObsPrev = sNow;
    for (const o of MAPA.obst) {
      if (!(sA < o.s && sNow >= o.s)) continue;
      const bate = o.tipo === 'alto' ? eu.h > -CA.ARCO.H_LIMITE : eu.h < CA.ARCO.H_LIMITE;
      if (bate && facil()) { onda(mx, my, ZS, 0.9); borbulhar(mx, my, ZS, 10, 9, 1); continue; }
      if (bate && eu.vivo && !eu.inv && !acertou) { acertou = true; quebrarRocha(mx * 0.5, my, ZS, cb, true); }
      if (!bate && eu.vivo && cb.arco) cb.arco();
    }
  }
  // trincheira: bateu num pilar, numa viga ou numa torre
  if (MAPA && MAPA.pilares) {
    const sA = sObsPrev == null ? sNow : sObsPrev; sObsPrev = sNow; const pu = mx / lat, pv = (my - ALT) / ALTV_, ru = R_NAVE_ * 0.72 / lat, rv = R_NAVE_ * 0.5 / ALTV_;
    for (const o of MAPA.pilares) { if (sNow < o.s || sA >= o.s + 3.4 || acertou || !eu.vivo || eu.inv) continue; if (o.R.some(([a, b, c, d]) => pu > a - ru && pu < b + ru && pv > c - rv && pv < d + rv)) { acertou = true; faisca(mx, my, ZS, '#ffd27a', 14, 26); } }
    for (const o of MAPA.torres) if (o.viva && sA < o.s && sNow >= o.s && eu.vivo && !eu.inv && Math.hypot(mx - o.x, my - o.y) < 2.6) { o.viva = false; acertou = true; estouro(o.x, o.y, ZS, 1.4); }
  }
  // passou raspando
  if (!acertou && cb.quase && eu.vivo && !eu.inv) for (const A of L) { if (!(tp < A.tC && t >= A.tC)) continue; let me = null; for (const q of A.partes) { const dx = mx - q.u * lat, dy = my - (ALT + q.v * ALTV_), f = q.f === 'o' ? Math.hypot(dx, dy) - R_ORBE_ * (q.raio || 1) - R_NAVE_ : (q.f === 'h' ? Math.abs(dy) : Math.abs(dx)) - R_BARRA_ - R_NAVE_; if (f < 1.7 * esc && (me == null || f < me[0])) me = [f, q.f === 'h' ? 0 : -Math.sign(dx) || 1]; } if (me) cb.quase(me[1] || (Math.random() < 0.5 ? -1 : 1)); }
  avariar(dt, S);
  // escudo-reflexo: o ataque que ia acertar volta no chefão
  if (acertou && eu.reflexo) { estouro(mx, my, ZS - 3, 0.9, '#7fe3ff'); if (S.chefe && S.chefe.e && !S.chefe.morto && E.tipo !== 'trincheira') cb.danificar(S.chefe.e, 6); }
  else if (acertou && !eu.inv) { estouro(mx, my, ZS, 1.2, '#ff6a1a'); cb.acertouMe(); }
  // efeitos
  for (let i = fx.length - 1; i >= 0; i--) { const q = fx[i]; q.vida -= dt; if (q.vida <= 0) { fx.splice(i, 1); continue; } if (q.t === 'p' || q.t === 'b') { if (q.g) q.vy -= q.g * dt; if (q.arrasto) { const k = Math.max(0, 1 - q.arrasto * dt); q.vx *= k; q.vz *= k; q.vy = q.t === 'b' ? Math.min(q.vy, 9) : Math.max(q.vy, -4); } q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; } }
}
// chefão machucado: fogo e fumaça (ou bolhas) saindo dos pontos avariados, e placas arrancadas a cada degrau
let tAva = 0;
const pontoDoChefe = (dx, dz) => { const o = boss && (boss.K ? boss.K.raiz : boss.caixa); if (!o || !o.visible) return null; const s = boss.tipo === 'mae' ? 1 : -1, v = P.vA || (P.vA = new T.Vector3()); v.set(dx * s / boss.escN, 2.2 / boss.escN, dz * s / boss.escN); return o.localToWorld(v); };
const soltarNoMundo = o => { fx.push({ ...o, w: true }); };
function avariar(dt, S) {
  const c = S.chefe; if (!c || c.morto || c.f == null || E.tipo === 'trincheira') return; tAva -= dt; if (tAva > 0) return; tAva = 0.07;
  for (const [dx, dz, k] of DR.fumos(E.tipo, c.f)) { const v = pontoDoChefe(dx, dz); if (!v) return; const r = () => Math.random() - 0.5, vel = velAtual() * 0.55, f = MAPA && REMAP ? MAPA.fr(s0 + distChefe()) : [0, 0, 0, -1], m = 0.7 + Math.random() * 0.5;
    if (mar()) { for (let i = 0; i < 2; i++) soltarNoMundo({ t: 'b', x: v.x + r() * 2, y: v.y + r(), z: v.z + r() * 2, vx: f[2] * vel + r() * 5, vy: 3, vz: f[3] * vel + r() * 5, g: -13, arrasto: 1.6, vida: 1, max: 1, tam: 0.3 + Math.random() * 0.9 }); continue; }
    soltarNoMundo({ t: 'p', poeira: true, x: v.x + r() * 2, y: v.y, z: v.z + r() * 2, vx: f[2] * vel + r() * 4, vy: 5 + Math.random() * 4, vz: f[3] * vel + r() * 4, g: -2, vida: m, max: m, cor: Math.random() < 0.5 ? '#2c2830' : '#4a4048', tam: 3.4 * k });
    if (Math.random() < 0.55) soltarNoMundo({ t: 'exp', x: v.x + r() * 1.5, y: v.y, z: v.z + r() * 1.5, vx: 0, vy: 0, vz: 0, vida: 0.26, max: 0.26, tam: 0.42 * k, cor: '#ff8a2a' }); }
}
export function despedacar(n) {
  if (!E || !boss) return; const L = DR.AVARIA[E.tipo] || [[0, 0]], a = L[Math.min(n, L.length) - 1], v = pontoDoChefe(a[0], a[1]); if (!v) return; const f = MAPA && REMAP ? MAPA.fr(s0 + distChefe()) : [0, 0, 0, -1], vel = velAtual() * 0.8, r = () => Math.random() - 0.5, cs = { fortaleza: ['#8a7a4a', '#5c5232'], tufao: ['#5f7a72', '#3c4e4a'], serpente: ['#5c6684', '#3a4056'], mae: ['#7a6a96', '#4a3e62'] }[E.tipo];
  if (mar()) { soltarNoMundo({ t: 'onda', x: v.x, y: v.y, z: v.z, vida: 0.55, max: 0.55, tam: 2 }); for (let i = 0; i < 26; i++) soltarNoMundo({ t: 'b', x: v.x + r() * 4, y: v.y + r() * 3, z: v.z + r() * 4, vx: f[2] * vel + r() * 26, vy: r() * 16, vz: f[3] * vel + r() * 26, g: -13, arrasto: 1.6, vida: 1.4, max: 1.4, tam: 0.3 + Math.random() }); }
  else soltarNoMundo({ t: 'exp', x: v.x, y: v.y, z: v.z, vx: 0, vy: 0, vz: 0, vida: 0.6, max: 0.6, tam: 2, cor: '#ffb347' });
  for (let i = 0; i < 12; i++) soltarNoMundo({ t: 'p', placa: 5 + Math.random() * 9, x: v.x, y: v.y, z: v.z, vx: f[2] * vel + r() * 34, vy: 6 + Math.random() * 16, vz: f[3] * vel + r() * 34, g: mar() ? 9 : 34, vida: 1.1 + Math.random() * 0.6, max: 1.7, cor: cs[i % 2], tam: 1.3 + Math.random() * 1.7 });
}
// onde está cada nave na tela, e um ponto do plano do jogo (pra manobra em dupla)
export { telaDaNave as telaDe };
function telaDaNave(uid) { const n = naves.get(uid); if (!n || !telaDe || !n.raiz.visible) return null; const q = telaDe(n.raiz.position.x, n.raiz.position.y, n.raiz.position.z); return q ? [q[0], q[1], 1.4] : null; }
export function projPlano(px, py) { if (!telaDe || !E) return [W / 2, H / 2, 1]; const d = clamp((E.yFix - py) / Math.max(60, E.yFix - 20), 0, 1.4), w = noMundo(mapX(px), altura(0), E.ZS - d * distChefe()), q = telaDe(...w); return q ? [q[0], q[1], clamp(q[2] * 0.42, 0.5, 2)] : [W / 2, H / 2, 1]; }
// onde estão as peças de um ataque no instante t (antes da curva do cenário)
function posAtaque(A, t, ZS, tc) {
  const k = (t - A.tL) / voo(), [bx, by, bz] = chefeAqui(E.tipo, A.tL - E.tIni, ZS), L = [];
  for (const q of A.partes) {
    const ex = q.f === 'h' ? 0 : q.u * lat, ey = q.f === 'v' ? ALT : ALT + q.v * ALTV_;
    L.push({ q, x: lerp(bx, ex, k), y: lerp(by, ey, k), z: lerp(bz, ZS, k), ex, ey });
  }
  return L;
}

// ---------- luzes por cima de tudo (veja luzes.js) ----------
let luzNaves = [], brilhos = [], riscos = [], telaDe = null;
const noMundo = (x, y, z) => { if (!REMAP) return [x, y, z]; const w = REMAP(x, y, z); return [w[0], w[1], w[2]]; };
const hexs = {}; const css = n => hexs[n] || (hexs[n] = '#' + n.toString(16).padStart(6, '0'));
// chamada pelo jogo DEPOIS do clima: nada do que está aqui escurece
export function desenharLuzes(ctx, S, alpha) {
  if (!telaDe || !ok || perdido) return;
  ctx.save(); ctx.globalAlpha = alpha;
  // sem clima, o brilho dos tiros já está na cena 3D (e os prédios tampam); com clima, ele é refeito por cima
  const fc = Math.min(1, (S.clima || 0) * 1.2);
  if (fc > 0.05) ctx.globalAlpha = alpha * fc;
  if (fc > 0.05) for (const b of brilhos) { const p = telaDe(b[0], b[1], b[2]); if (p) LZ.ponto(ctx, p[0], p[1], clamp(b[3] * p[2], 1.2, 40), b[4], b[5]); }
  if (fc > 0.05) for (const q of riscos) { const a = telaDe(...q[0]), b = telaDe(...q[1]); if (a && b) LZ.risco(ctx, a[0], a[1], b[0], b[1], clamp(q[2] * (a[2] + b[2]) / 2, 0.8, 14), q[3], q[4]); }
  ctx.globalAlpha = alpha;
  const v = new T.Vector3(), varios = luzNaves.length > 1;
  luzNaves.forEach(({ n, a }, i) => {
    const A = (n.K && n.K.ancoras) || { asa: [n.larg / 2, 0, 0.5], cauda: [0, 0, 2.5], cima: 0.8 };
    const em = (x, y, z) => { v.set(x, y, z); n.raiz.localToWorld(v); return telaDe(v.x, v.y, v.z); };
    n.raiz.updateMatrixWorld(true);
    const esq = em(-A.asa[0], A.asa[1], A.asa[2]), dir = em(A.asa[0], A.asa[1], A.asa[2]), cima = em(0, A.cima, 0), cauda = em(0, A.cauda[1] * 0.5, A.cauda[2] + 0.5);
    if (!esq || !dir || !cima || !cauda) return;
    if (n.K && n.K.novo && n.K.bocais.length) for (const b of n.K.bocais) {   // uma chama por bocal, do tamanho dele
      const w = b.getWorldPosition(v), x0 = w.x, y0 = w.y, z0 = w.z; b.getWorldScale(v); const r = v.x, p0 = telaDe(x0, y0, z0); v.set(0, 0, n.larg * (0.34 + r * 0.75) * (1 + 0.10 * Math.sin(S.tempo * 41 + b.id))); const q1 = v.clone().transformDirection(n.raiz.matrixWorld).multiplyScalar(v.z * n.raiz.scale.x), p1 = telaDe(x0 + q1.x, y0 + q1.y, z0 + q1.z); if (p0 && p1) { LZ.chama(ctx, p0, p1, Math.max(0.8, p0[2] * r * 0.85), 1, mar()); const dia = ((a.kit || {}).vis || {}).rastro; if (LZ.temDiamantes(dia) && !mar()) { const p2 = telaDe(x0 + q1.x * 1.7, y0 + q1.y * 1.7, z0 + q1.z * 1.7); if (p2) LZ.diamantes(ctx, p0, p2, Math.max(1, p0[2] * r * 0.95), dia, S.tempo); } }
    } else if (arte2() && !(n.K && n.K.novo)) for (const u of [-0.17, 0.17]) { const p0 = em(u * n.larg, A.cauda[1] * 0.5, A.cauda[2] - 0.1), p1 = em(u * n.larg, A.cauda[1] * 0.5, A.cauda[2] + n.larg * (0.95 + 0.12 * Math.sin(S.tempo * 37 + u * 9))); if (p0 && p1) LZ.chama(ctx, p0, p1, Math.max(1, p0[2] * 0.42), 1, mar()); }
    LZ.nave(ctx, { esq, dir, cima, cauda }, clamp(cima[2] * 1.7, 4, 12) * (MAPA && MAPA.hd ? 0.62 : 1), S.tempo, i, 1, mar());
    if (varios && S.k > 0.9) {   // em grupo: seta em cima da sua, nome em cima dos amigos
      const x = cima[0], y = Math.min(cima[1], esq[1], dir[1]) - 9;
      if (a.eu) { const pulo = Math.sin(S.tempo * 6); ctx.fillStyle = '#14161c'; ctx.beginPath(); ctx.moveTo(x - 6, y - 7 + pulo); ctx.lineTo(x + 6, y - 7 + pulo); ctx.lineTo(x, y + 1 + pulo); ctx.fill(); ctx.fillStyle = '#ffe14a'; ctx.beginPath(); ctx.moveTo(x - 4, y - 6 + pulo); ctx.lineTo(x + 4, y - 6 + pulo); ctx.lineTo(x, y - 1 + pulo); ctx.fill(); }
      else if (a.nome) { ctx.font = '700 6px Chakra, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillStyle = '#14161c'; ctx.fillText(a.nome, x + 0.6, y + 0.6); ctx.fillStyle = '#ffffff'; ctx.fillText(a.nome, x, y); }
    }
  });
  ctx.restore();
}

// ---------- desenho ----------
const tmpA = { pos: null, quat: null };
function estadoVazio() { return { t: 0, k: 0, tempo: 0, naves: [], ajudantes: [], itens: [], raios: [], chefe: null, eu: { x: W / 2, h: 0, vivo: true } }; }
let curv = 0;
const curva = d => curv * d * d;
// posiciona tudo (k = mistura entre câmera normal e perseguição)
function posicionar(S, dist) {
  const p = C.params(), k = S.k, ZS = E ? E.ZS : p.yRef, tc = E ? S.t - E.tIni : 0;
  curv = MAPA ? 0 : CFG.CURVA * (Math.sin(tc * 0.21 + (D ? D.semente % 7 : 0)) * 0.8 + Math.sin(tc * 0.09 + 1.3) * 0.4) * k;
  if (MAPA) { s0 = MAPA.S0 + dist; REMAP = (x, y, z) => { const w = MAPA.ponto(s0, x, ZS - z); return [w[0], y, w[1], w[2]]; }; MAPA.atualizar(s0, S.tempo); }
  else REMAP = null;
  const bend = (x, z) => x + curva(Math.max(0, ZS - z));
  // câmera
  const eu = S.eu, mx = mapX(eu.x), my = altura(eu.h);
  const pN = new T.Vector3(0, ALT + p.hp, p.yRef + p.Y0), dN = new T.Vector3(0, -p.ca, -p.sa);
  const CA_ = MAPA ? CX : CFG, ang = CA_.CAM_ANG * Math.PI / 180;
  const pC = new T.Vector3(mx * CFG.CAM_SEGUE, ALT + CA_.CAM_ALT + (my - ALT) * CFG.CAM_SEGUE, ZS + CA_.CAM_DIST), dC = new T.Vector3(0, -Math.sin(ang), -Math.cos(ang));
  // na cidade, a câmera vai atrás pelos trilhos da rua e olha pra um ponto à frente no trajeto
  const mundo = v => { if (!REMAP) return v; const w = REMAP(v.x, v.y, v.z); return v.set(w[0], w[1], w[2]); };
  const alvoN = mundo(pN.clone().add(dN.clone().multiplyScalar(60)));
  let alvoC;
  if (MAPA) {   // câmera atrás da nave, virando com atraso suave nas esquinas (a nave fica sempre no quadro)
    const agoraC = performance.now(), dtc = camYaw.t ? Math.min(0.1, (agoraC - camYaw.t) / 1000) : 1; camYaw.t = agoraC;
    const w0 = REMAP(pC.x, ALT, ZS); let alvoYaw = w0[3];
    if (MAPA.hd) { const f = REMAP(0, ALT, ZS - 58), g = Math.atan2(w0[0] - f[0], w0[2] - f[2]); alvoYaw += Math.atan2(Math.sin(g - alvoYaw), Math.cos(g - alvoYaw)) * 0.8; }   // olha pra onde o rio vai (e o chefão fica mais tempo no quadro)
    if (camYaw.v == null) camYaw.v = alvoYaw;
    let dy = alvoYaw - camYaw.v; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); camYaw.v += dy * Math.min(1, dtc * 5);
    // embalo nas esquinas fechadas da cidade: a câmera derrapa pra fora, deita junto e volta (números em DERRAPA)
    const emb = MAPA.embalo ? MAPA.embalo(s0) : 0; camYaw.d += (emb - camYaw.d) * (1 - Math.exp(-dtc * DERRAPA.RESPOSTA)); const der = camYaw.d; if (!MAPA.embalo) camYaw.d = 0;
    const sy = Math.sin(camYaw.v), cy = Math.cos(camYaw.v), tras = CA_.CAM_DIST, frente = 16, queda = Math.tan(ang) * (tras + frente);
    // balanço de "câmera na mão" + tranco quando algo explode
    const tt = agoraC / 1000, sacode = Math.min(1.2, fx.length / 60);
    const bx = Math.sin(tt * 1.3) * 0.9 + Math.sin(tt * 3.7) * 0.3 + (Math.random() - 0.5) * sacode, by = Math.sin(tt * 0.9 + 1) * 0.7 + (Math.random() - 0.5) * sacode * 0.6;
    const querP = new T.Vector3(w0[0] + sy * tras + cy * (bx + der * DERRAPA.LADO), pC.y + by, w0[2] + cy * tras - sy * (bx + der * DERRAPA.LADO));
    const querA = new T.Vector3(w0[0] - sy * frente - cy * der * DERRAPA.OLHA, pC.y - queda, w0[2] - cy * frente + sy * der * DERRAPA.OLHA);
    // a câmera vai atrás com atraso (não gruda perfeitamente na nave)
    // o atraso vale pra posição RELATIVA à nave (senão, na velocidade da cidade, a câmera ficaria pra trás)
    const nave = new T.Vector3(w0[0], 0, w0[2]); querP.sub(nave); querA.sub(nave);
    if (!camYaw.p) { camYaw.p = querP.clone(); camYaw.a = querA.clone(); }
    camYaw.p.lerp(querP, 1 - Math.exp(-dtc * 4.5)); camYaw.a.lerp(querA, 1 - Math.exp(-dtc * 6));
    pC.copy(camYaw.p).add(nave); alvoC = camYaw.a.clone().add(nave);
    // nunca deixa a câmera entrar num prédio: se ela saiu da rua (na esquina), puxa de volta pra dentro
    { let mq = s0, md = 1e9; for (let q = s0 - 70; q <= s0 + 10; q += 1) { const f = MAPA.fr(q), d = (pC.x - f[0]) ** 2 + (pC.z - f[1]) ** 2; if (d < md) { md = d; mq = q; } }
      const f = MAPA.fr(mq), dx = pC.x - f[0], dz = pC.z - f[1], d = Math.hypot(dx, dz), lim = MAPA.meia(mq) + (MAPA.obst ? 0 : 1.5);
      if (d > lim) { pC.x = f[0] + dx / d * lim; pC.z = f[1] + dz / d * lim; }
      // arco de pedra chegando: assim que o aviso aparece, a câmera já vai pra baixo (arco alto) ou pro alto
      // (ponte baixa) e fica lá até o arco passar por ela; depois volta devagar
      if (MAPA.obst) {
        const G = ALT - CIDADE.CHAO, o = MAPA.obst.find(q => q.s > mq - 3 && (q.s - s0) / velAtual() < 1.7);
        const quer = o ? (o.tipo === 'alto' ? G + CA.ARCO.BAIXO_ALTO - 3.2 : pC.y + 7) : null;
        if (o) camOb.y = quer;
        camOb.k += ((o ? 1 : 0) - camOb.k) * Math.min(1, dtc * (o ? 4 : 1.6));
        if (camOb.k > 0.001 && camOb.y != null) {
          const dd = (camOb.y - pC.y) * camOb.k; pC.y += dd;
          // embaixo: olha mais reto, mirando na altura do avião (senão ele some no alto da tela); em cima: só acompanha
          if (o ? o.tipo === 'alto' : camOb.alto) alvoC.y += (my + 2.5 - alvoC.y) * camOb.k; else alvoC.y += dd * 0.7;   // embaixo olha um pouco pra cima, pra ver o arco chegando
        }
        if (o) camOb.alto = o.tipo === 'alto';
      }
      if (MAPA.tetoCam) { const teto = MAPA.tetoCam(mq); if (pC.y > teto) { const dd = pC.y - teto; pC.y = teto; alvoC.y -= dd * 0.7; } } }
  } else alvoC = pC.clone().add(dC.clone().multiplyScalar(60));
  mundo(pN);
  cam.up.set(0, 1, 0);
  cam.position.copy(pN); cam.lookAt(alvoN); const qN = cam.quaternion.clone();
  cam.position.copy(pC); cam.lookAt(alvoC); if (camYaw.d) cam.rotateZ(camYaw.d * DERRAPA.DEITA); const qC = cam.quaternion.clone();
  const NV = MAPA && MAPA.nave ? MAPA.nave(tc) : null; if (NV && NV.cam) { pC.y += NV.cam; cam.position.copy(pC); cam.lookAt(alvoC.x, alvoC.y + NV.y * 0.92, alvoC.z); qC.copy(cam.quaternion); }
  cam.position.lerpVectors(pN, pC, k); cam.quaternion.slerpQuaternions(qN, qC, k);
  cam.fov = lerp(C.CAM.fov, MAPA ? CX.CAM_FOV : CFG.CAM_FOV, k); cam.aspect = W / H; cam.near = lerp(20, 1, k); cam.far = lerp(3000, MAPA ? 1500 : 600, k); cam.updateProjectionMatrix();
  if (cena.fog) { cena.fog.near = lerp(700, 120, k); cena.fog.far = lerp(1800, 420, k); }
  if (MAPA && MAPA.cinema) { MAPA.cinema(tc, S.tempo); const c = MAPA.camera(tc, s0, S.tempo); if (c) { cam.position.set(...c.pos); cam.lookAt(...c.alvo); cam.fov = c.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); } }
  if (MAPA && MAPA.ceu) MAPA.ceu.position.set(cam.position.x, MAPA.ceu.position.y, cam.position.z);
  if (MAPA) { cam.updateMatrixWorld(); const w = MAPA.ponto(s0, mx, 0), q = new T.Vector3(w[0], my, w[2] ?? w[1]); q.z = w[1]; q.project(cam); euTela = [q.x, q.y, w[0], w[1]]; }
  // cenário
  if (cen) atualizarCenario(cen, dist, ZS, curva, S.tempo);
  // aviões
  for (const n of naves.values()) { n.raiz.visible = false; n.escudo.visible = false; }
  luzNaves = []; brilhos = []; riscos = [];
  let nAmigo = 0;
  for (const a of S.naves) {
    const n = navePara(a.uid, a.kit || {});   // (cria na hora se alguém entrou depois)
    if (!a.vivo || a.pisca) continue;
    const Xc = mapX(a.x), Yc = altura(a.h), Xn = a.x - W / 2, Zn = a.y;
    const x = lerp(Xn, Xc, k), z = lerp(Zn, ZS - (a.eu ? 0 : 6 + 5 * nAmigo++), k); let y = lerp(ALT, Yc, k);   // amigos um pouco à frente: a sua nave nunca fica tapada
    const escN = 21.6 * (n.tam3d || 1) / 10.4, escC = NAVE_ / n.larg * (MAPA && MAPA.hd ? 1.22 : 1);
    let roll = (a.bank || 0) * 1.3, pitch = 0;
    if (a.giro && (!a.mn || a.mn === 'giro')) roll = a.giro * Math.PI * 2 * (a.giroDir || 1);
    let esZ = 1, esX = 1; const arco = a.giro ? Math.sin(a.giro * Math.PI) : 0;
    if (a.giro && a.mn === 'looping') pitch = -a.giro * Math.PI * 2;
    else if (a.giro && a.mn === 'turbo') { esZ = 1 + 0.55 * arco; esX = 1 - 0.18 * arco; pitch = -0.18 * arco; if (mar()) borbulhar(x, y, z + 4, 2, 6, 1); else if (Math.random() < 0.8) addFx({ t: 'p', x: x + (Math.random() - 0.5) * 3, y: y + (Math.random() - 0.5), z: z + 4, vx: 0, vy: 0, vz: 70, vida: 0.28, max: 0.28, cor: Math.random() < 0.5 ? '#ffd27a' : '#7fe3ff', tam: 0.35 }); }
    else if (a.giro && a.mn === 'salto') { const s0 = a.giro < 0.35 ? 1 - a.giro / 0.35 : Math.min(1, (a.giro - 0.35) / 0.3); esX = 0.05 + 0.95 * s0; esZ = 1 + (1 - s0) * 1.2; if (Math.random() < 0.7) addFx({ t: 'p', x: x + (Math.random() - 0.5) * 5, y: y + (Math.random() - 0.5) * 3, z, vx: 0, vy: 0, vz: 20, vida: 0.3, max: 0.3, cor: '#7fe3ff', tam: 0.4 }); }
    if (MAPA) roll += clamp(MAPA.curvatura(s0 + ZS - z) * 14 - (MAPA.embalo ? MAPA.embalo(s0 + ZS - z) * DERRAPA.NAVE : 0), -1, 1) * k;   // deita pro lado de DENTRO da curva
    if (NV) { y += NV.y; pitch += NV.nariz; }
    n.raiz.visible = true; n.raiz.position.set(x, y, z); n.raiz.rotation.set(pitch, 0, -roll); n.raiz.scale.setScalar(lerp(escN, escC, k)); fixar(n.raiz);
    if (n.K) N3.ajustarClone(n.K, { ...((a.kit || {}).vis || {}), cor: (a.kit || {}).cor, cor2: (a.kit || {}).cor2, tempo: S.tempo, piso: D && D.tema === 3 ? (arte2() ? 0.16 : 0.38) : 0.12 });
    if (esX !== 1 || esZ !== 1) { n.raiz.scale.x *= esX; n.raiz.scale.z *= esZ; }
    const refl = a.giro && a.mn === 'reflexo'; if (a.escudo || refl) { n.escudo.visible = true; n.escudo.position.set(x, y, z); n.escudo.scale.setScalar(lerp(12, NAVE_ * 0.75, k) * (refl ? 1.15 + 0.25 * arco : 1)); fixar(n.escudo, false); }
    luzNaves.push({ n, a });
    if (a.eu) tmpA.pos = [n.raiz.position.x, n.raiz.position.y, n.raiz.position.z];
  }
  // chefão
  const ch = S.chefe;
  if (boss) {
    const o = boss.K ? boss.K.raiz : boss.caixa;
    o.visible = !!ch && !ch.morto;
    if (ch && !ch.morto) {
      const [cx, cy, cz] = chefeAqui(boss.tipo, tc, ZS);
      const x = lerp(ch.x - W / 2, bend(cx, cz), k), y = lerp(ALT, cy, k), z = lerp(ch.y, cz, k);
      o.position.set(x, y, z); o.scale.setScalar(boss.escN * lerp(1, CFG.CHEFE, k));
      let yaw = boss.tipo === 'mae' ? 0 : Math.PI, pit = 0;
      if (boss.tipo === 'serpente') {   // a cabeça acompanha a curva do corpo
        const esp = espGomo(), [x1, y1] = gomoAqui(1, tc, ZS);
        yaw += Math.atan2(cx - x1, esp) * k; pit = -Math.atan2(cy - y1, esp) * k;
      }
      let roll = Math.sin(tc * 0.7) * 0.08 * k;
      if (altoChefe() && boss.tipo === 'mae') pit -= 0.13 * k;
      if (boss.tipo !== 'serpente') { const I = inclChefe(boss.tipo, tc, ZS); pit += I.pit * k; yaw += I.yaw * k; roll = I.roll * k + Math.sin(tc * 1.7) * 0.03 * k; }
      if (ch.f != null) { const TO = DR.torto(ch.f, S.tempo, boss.tipo); roll += TO.rola * k; pit += TO.incl * k; o.position.y += TO.dy * 0.5 * k; }
      o.rotation.set(pit, yaw, roll); fixar(o);
      if (luzChefe) luzChefe.position.set(o.position.x, o.position.y + 6, o.position.z);
      if (arte2() && MAPA.U) { MAPA.U.uChefe.value.set(o.position.x, o.position.y - 3, o.position.z, 48); const q = P.cor.setHex(COR_CHEFE[boss.tipo]); MAPA.U.uChefeCor.value.set(q.r, q.g, q.b).multiplyScalar(0.8); }
      if (boss.K) N3.ajustarClone(boss.K, { piso: MAPA && MAPA.hd ? 0.22 : null, tempo: S.tempo, giro: boss.tipo === 'mae' ? -ch.tau * 0.8 : 0, ocultar: boss.tipo === 'mae' ? (ch.aberta ? ['Escudo', 'Tampa'] : ['Nucleo']) : undefined });
      if (boss.gomosK) {
        const es = boss.escN * lerp(1, CFG.CHEFE, k), esp = espGomo();
        boss.gomosK.forEach((G, j0) => {
          const j = j0 + 1, g = ch.gomos[j0] || [ch.x, ch.y], [gx, gy, gz] = gomoAqui(j, tc, ZS);
          G.raiz.visible = true; G.raiz.position.set(lerp(g[0] - W / 2, bend(gx, gz), k), lerp(ALT, gy, k), lerp(g[1], gz, k)); const [xa, ya] = gomoAqui(j - 1, tc, ZS), [xb, yb] = gomoAqui(j + 1, tc, ZS); G.raiz.rotation.set(-Math.atan2(ya - yb, esp * 2) * k, Math.PI + Math.atan2(xa - xb, esp * 2) * k, 0); G.raiz.scale.setScalar(es * (1 - j * 0.03)); fixar(G.raiz);
          N3.ajustarClone(G, { tempo: S.tempo + j * 0.3 });
        });
      }
      if (boss.gomos) {
        const es = boss.escN * lerp(1, CFG.CHEFE, k);
        for (let j = 1; j <= 10; j++) {
          const g = ch.gomos[j - 1] || [ch.x, ch.y], [gx, gy, gz] = gomoAqui(j, tc, ZS);
          por(boss.gomos, j - 1, lerp(g[0] - W / 2, bend(gx, gz), k), lerp(ALT, gy, k), lerp(g[1], gz, k), 5.2 * es / boss.escN * 0.5, 5.2 * es / boss.escN * 0.5, 5.2 * es / boss.escN * 0.5);
        }
        fechar(boss.gomos, 10);
      }
    } else { if (boss.gomos) fechar(boss.gomos, 0); if (boss.gomosK) boss.gomosK.forEach(G => { G.raiz.visible = false; }); }
  }
  // ajudantes (helicópteros, kamikazes): mesmo lugar do plano do jogo, na altura do seu avião
  let na = 0, na3 = 0; if (!P.kam) P.kam = []; P.kam.forEach(K => { K.raiz.visible = false; });
  const yAj = altura(eu.h * 0.85);
  for (const a of S.ajudantes) {
    if (na >= 30) break;
    const Xc = mapX(a.x), Zc = mapZ(a.y), Xn = a.x - W / 2, x = lerp(Xn, bend(Xc, Zc), k), y = lerp(ALT, yAj, k), z = lerp(a.y, Zc, k);
    const s = lerp(1.6, 1, k), heli = a.tipo === 'heli';
    if (!heli && MAPA && MAPA.hd && N3.pronto('kamikaze') && na3 < 10) {   // modelo novo
      let K = P.kam[na3]; if (!K) { K = P.kam[na3] = N3.clonar('kamikaze'); vestir(K.raiz, 1); if (MAPA.molhar) MAPA.molhar(K.raiz); cena.add(K.raiz); } na3++;
      const o = K.raiz; o.visible = true; o.position.set(x, y, z); o.rotation.set(0, Math.PI, Math.sin(S.tempo * 3 + na3) * 0.35); o.scale.setScalar(1.15 * s); fixar(o); N3.ajustarClone(K, { tempo: S.tempo + na3, piso: 0.15 }); a._3 = [x, y, z]; continue;
    }
    por(P.ajCorpo, na, x, y, z, 1.6 * s, 1.3 * s, 4.4 * s, heli ? 0x4a5446 : 0x8a2a2a);
    por(P.ajAsa, na, x, y + (heli ? 0.9 * s : 0), z + (heli ? 0 : 0.6), (heli ? 6.5 : 5.2) * s, 0.2 * s, (heli ? 6.5 : 1.4) * s, heli ? 0x9aa3b4 : 0x5a1a1a, heli ? P.q.setFromAxisAngle(P.v.set(0, 1, 0), S.tempo * 20) : null);
    por(P.ajLuz, na, x, y + 0.3, z + 2.3 * s, 0.45, 0.45, 0.45, Math.floor(S.tempo * 6) % 2 ? 0xff3b6b : 0xffd27a);
    a._3 = [x, y, z]; na++;
  }
  fechar(P.ajCorpo, na); fechar(P.ajAsa, na); fechar(P.ajLuz, na);
  // itens: plaquinhas viradas pra câmera
  P.item.forEach(m => { m.visible = false; });
  let ni = 0;
  for (const it of S.itens) {
    if (ni >= 8) break;
    let m = P.item[ni]; if (!m) { m = new T.Mesh(P.planoItem, null); cena.add(m); P.item.push(m); }
    let mat = P.itemMat.get(it.img);
    if (!mat) { const tx = minha(new T.CanvasTexture(it.img)); tx.colorSpace = T.SRGBColorSpace; tx.magFilter = T.NearestFilter; mat = minha(new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false })); P.itemMat.set(it.img, mat); }
    m.material = mat; m.visible = true;
    const Xc = mapX(it.x), Zc = mapZ(it.y);
    m.position.set(lerp(it.x - W / 2, bend(Xc, Zc), k), lerp(ALT, yAj, k), lerp(it.y, Zc, k)); fixar(m, false); m.quaternion.copy(cam.quaternion); m.scale.setScalar(lerp(10, 3.2, k));
    ni++;
  }
  // raios da tempestade: coluna de aviso e o golpe
  let nr = 0;
  for (const r of S.raios) {
    if (nr >= 6) break;
    const Xc = mapX(r.x), Zc = mapZ(r.y), x = lerp(r.x - W / 2, bend(Xc, Zc), k), z = lerp(r.y, Zc, k);
    const pisca = Math.floor(S.tempo * 14) % 2;
    por(P.raio, nr, x, 0, z, 13 * sl() * lerp(4, 1, k) + 0.4, r.aviso ? 90 : 140, 13 * KZ() + 0.4, r.aviso ? (pisca ? 0xfff08c : 0xff505a) : 0xffffff);
    nr++;
  }
  fechar(P.raio, nr);
  // ataques do chefão e avisos
  let no = 0, nb = 0, nv = 0, nvb = 0;
  const cor = mar() ? 0xff3f63 : COR_CHEFE[E ? E.tipo : 'fortaleza'] || 0xffffff;   // debaixo d'água o laranja parecia fogo
  if (E && ch && !ch.morto) {
    for (const A of ataquesEm(E.tipo, S.semente, S.etapa, E.tIni, S.tFim, S.t)) {
      if (limpezas.some(lt => lt >= A.tL && lt < A.tC)) continue;
      const voando = S.t >= A.tL, pis = Math.floor(S.tempo * 10) % 2;
      // aviso: onde vai passar (no plano dos aviões) + quanto falta (o anel vai fechando)
      if (S.t < A.tC && A.tC - S.t < avisoPerto()) {   // aviso só quando o tiro já está chegando (o anel fecha até o impacto)
        const falta = clamp((A.tC - S.t) / avisoPerto(), 0, 1);
        for (const q of A.partes) {
          if (q.f === 'o') { if (nv < 90) por(P.aviso, nv++, bend(q.u * lat, ZS), ALT + q.v * ALTV_, ZS, R_ORBE_ * (q.raio || 1) * (1 + falta * 1.2), R_ORBE_ * (q.raio || 1) * (1 + falta * 1.2), 1, pis ? 0xffffff : 0xff3b4e); }
          else if (nvb < 20) { const hz = q.f === 'h'; por(P.avisoBarra, nvb++, bend(hz ? 0 : q.u * lat, ZS), hz ? ALT + q.v * ALTV_ : ALT, ZS, hz ? lat * 2.6 : (R_BARRA_ * 2 + 0.6), hz ? (R_BARRA_ * 2 + 0.6) : ALTV_ * 2.8, 1, pis ? 0xffffff : 0xff3b4e); }
        }
      }
      if (!voando) continue;
      for (const pq of posAtaque(A, S.t, ZS, S.t - E.tIni)) {
        const q = pq.q, x = bend(pq.x, pq.z);
        if (pq.z > ZS + 3) continue;   // já passou dos aviões: some (não enche a tela)
        if (q.f === 'o') { if (no < 90) { const r = R_ORBE_ * (q.raio || 1); por(P.orbe, no, x, pq.y, pq.z, r * 0.55, r * 0.55, r * 0.55, 0xe8fdff); if (arte2()) placa(P.halo, no, ...noMundo(x, pq.y, pq.z), r * 2.4, cor); else por(P.halo, no, x, pq.y, pq.z, r * 1.15, r * 1.15, r * 1.15, cor); no++; brilhos.push([...noMundo(x, pq.y, pq.z), r * 1.5, css(cor), 0.45]); } }
        else if (nb < 20) {
          const hz = q.f === 'h', sx = hz ? lat * 2.6 : R_BARRA_ * 1.4, sy = hz ? R_BARRA_ * 1.4 : ALTV_ * 2.8;
          por(P.barra, nb, x, pq.y, pq.z, sx, sy, 1.6, 0xffffff); por(P.barraHalo, nb, x, pq.y, pq.z, sx + 1.6, sy + 1.6, 2.6, cor); nb++;
          riscos.push([noMundo(x - (hz ? sx / 2 : 0), pq.y - (hz ? 0 : sy / 2), pq.z), noMundo(x + (hz ? sx / 2 : 0), pq.y + (hz ? 0 : sy / 2), pq.z), R_BARRA_ * 1.4, css(cor), 0.5]);
        }
      }
    }
  }
  let nh = no;
  if (arte2() && ch && !ch.morto && boss && boss.K && boss.tipo === 'mae') {   // propulsores roxos embaixo: miolo claro e jato que desce
    const o = boss.K.raiz, e = o.scale.x, w = P.vJ || (P.vJ = new T.Vector3()); o.updateMatrixWorld();
    for (let j = 0; j < 7; j++) { const a = (j * 60 + 30) * Math.PI / 180, q = j === 6 ? 0 : 3.35, pul = 0.92 + 0.08 * Math.sin(S.tempo * 9 + j), r = (j === 6 ? 1.5 : 0.8) * e * pul; w.set(Math.sin(a) * q, j === 6 ? -1.0 : -0.75, Math.cos(a) * q); o.localToWorld(w);
      placa(P.halo, nh++, w.x, w.y, w.z, r * 0.85, 0x8a48e0); if (nh < 99) por(P.halo, nh++, w.x, w.y - r * 1.25, w.z, r * 0.5, r * 1.7, 1, 0x6a34c0, cam.quaternion, true); }
  }
  fechar(P.orbe, no); fechar(P.halo, nh); fechar(P.barra, nb); fechar(P.barraHalo, nb); fechar(P.aviso, nv); fechar(P.avisoBarra, nvb);
  // tiros (os seus e os dos amigos)
  let nt = 0; nHalo = 0; nFogo = 0; const quente = mar() ? 0xfff6d8 : 0xffc46a, morno = mar() ? 0xb8e4e8 : 0xb07a3a;
  for (const b of tiros) {
    if (nt >= 410) break;
    if ('rcbqe'.includes(b.tipo) || b.cor) { nt = tiroNovo(b, nt, bend, S.tempo); continue; }
    if (b.mundo) {
      const q = yawQ(Math.atan2(b.wvx, b.wvz)), cr = b.meu ? (b.tipo === 'z' ? 0x8fd3ff : b.tipo === 'm' ? 0x9dffb0 : quente) : (b.tipo === 'z' ? 0x3f7fbf : b.tipo === 'm' ? 0x4f9f6a : morno);
      const [sx, sy, sz] = b.tipo === 'z' ? [0.25 + b.larg * 0.14, 0.3 + b.larg * 0.05, 26] : b.tipo === 'm' ? [0.45, 0.45, 1.8] : [0.35, 0.35, 3];
      por(P.tiro, nt++, b.wx, b.wy, b.wz, sx, sy, sz, cr, q, true);
      brilhaTiro(b, b.wx, b.wy, b.wz, b.wvx, b.wvz); continue;
    }
    const x = bend(b.x, b.z);
    brilhaTiro(b, x, b.y, b.z, 0, -1);
    if (b.tipo === 'z') por(P.tiro, nt++, x, b.y, b.z, 0.25 + b.larg * 0.14, 0.3 + b.larg * 0.05, 26, b.meu ? 0x8fd3ff : 0x3f7fbf);
    else if (b.tipo === 'm') por(P.tiro, nt++, x, b.y, b.z, 0.45, 0.45, 1.8, b.meu ? 0x9dffb0 : 0x4f9f6a);
    else por(P.tiro, nt++, x, b.y, b.z, 0.35, 0.35, 3, b.meu ? quente : morno);
  }
  fechar(P.tiro, nt); fechar(P.tiroHalo, nHalo); fechar(P.fogo, nFogo);
  if (P.bolha) {   // água fervendo no caminho dos tiros: cada bolha nasce onde o tiro passou e fica ali, crescendo e subindo
    let nB = 0; const PAS = 5.5, lim = tiros.length > 70 ? 7 : 13;
    for (const b of tiros) { if (!b.mundo) continue; const vh = Math.hypot(b.wvx, b.wvz, b.vy) || 1; b.rB = b.rB || Math.floor(Math.random() * 999) + 1; if (b.wx0 == null) { b.wx0 = b.wx; b.wy0 = b.wy; b.wz0 = b.wz; b.an = 0; } const an = Math.hypot(b.wx - b.wx0, b.wy - b.wy0, b.wz - b.wz0), q0 = Math.floor(an / PAS);
      for (let j = 0; j < lim && q0 - j >= 0 && nB < NBOLHA; j++) { const q = q0 - j, at = an - q * PAS, id = at / vh, u = at / (lim * PAS), r1 = hh(q, b.rB, 1), r2 = hh(q, b.rB, 2), k2 = at / an || 0, X = lerp(b.wx, b.wx0, k2), Y = lerp(b.wy, b.wy0, k2), Z = lerp(b.wz, b.wz0, k2), R = (0.26 + r1 * r1 * 1.05) * Math.min(1, 0.35 + id * 9) * (1 - u * u) * (b.tipo === 'z' ? 1.25 : b.tipo === 'm' ? 1.3 : 1); placaCor(P.bolha, nB++, X + (r2 - 0.5) * (0.5 + id * 7), Y + id * (2 + r1 * 5) + (hh(q, b.rB, 3) - 0.5) * 0.8, Z + (hh(q, b.rB, 4) - 0.5) * (0.5 + id * 7), R); } }
    // cavitação atrás dos motores
    for (const { n } of luzNaves) { const bs = n.K && n.K.bocais.length ? n.K.bocais : [null]; for (const bo of bs) { const w = P.vB || (P.vB = new T.Vector3()); if (bo) bo.getWorldPosition(w); else { w.set(0, 0, 2.5); n.raiz.localToWorld(w); } const dz = n.raiz.getWorldDirection(P.vC || (P.vC = new T.Vector3())); for (let j = 0; j < 12 && nB < NBOLHA; j++) { const u = (hh(j, 3, 9) + S.tempo * (2.1 + hh(j, 4, 9))) % 1, l = u * 13, a = hh(j, 5, 9) * 6.28 + S.tempo * 2, e = 0.10 + u * 1.1; placaCor(P.bolha, nB++, w.x + dz.x * l + Math.cos(a) * e, w.y + dz.y * l + Math.sin(a) * e + u * u * 1.6, w.z + dz.z * l + Math.sin(a) * e * 0.5, (0.10 + hh(j, 6, 9) * 0.30) * (0.5 + u) * (1 - u * u)); } } }
    for (const q of fx) if (q.t === 'b' && nB < NBOLHA) placaCor(P.bolha, nB++, q.x + Math.sin(q.vida * 9 + q.tam * 40) * 0.25, q.y, q.z, q.tam * Math.min(1, q.vida * 3) * (1.25 - 0.45 * q.vida / q.max));
    fechar(P.bolha, nB);
  }
  return bend;
}

const placaCor = (im, i, x, y, z, r) => { P.v.set(x, y, z); P.s.set(r, r, 1); P.m.compose(P.v, cam.quaternion, P.s); im.setMatrixAt(i, P.m); };
const placa = (im, i, x, y, z, r, c) => por(im, i, x, y, z, r, r, 1, c, cam.quaternion, true);
let nHalo = 0, nFogo = 0;
// tiros das armas novas (armas.js) no cenário 3D
const numCor = {}; const num = c => numCor[c] ?? (numCor[c] = parseInt(c.slice(1), 16));
function tiroNovo(b, nt, bend, tempo) {
  const w = !!b.mundo, x = w ? b.wx : bend(b.x, b.z), y = w ? b.wy : b.y, z = w ? b.wz : b.z, vx = w ? b.wvx : 0, vz = w ? b.wvz : -1, q = w ? yawQ(Math.atan2(vx, vz)).clone() : null, a = b.meu ? 0.9 : 0.5, cor = AR.cor(b), fraco = b.meu ? 1 : 0.6;
  const bloco = (dx, dy, dz, sx, sy, sz, c, qq = q) => { P.cor.setHex(num(c)).multiplyScalar(fraco); const l = Math.hypot(vx, vz) || 1, ux = vx / l, uz = vz / l; por(P.tiro, nt++, x + ux * dz - uz * dx, y + dy, z + uz * dz + ux * dx, sx, sy, sz, P.cor.clone(), qq, w); };
  const halo = (r, c, dy = 0) => { if (nHalo < 420) placa(P.tiroHalo, nHalo++, x, y + dy, z, r, num(c)); brilhos.push([x, y, z, r * 0.5, c, a]); };
  if (b.tipo === 'c') {   // jato contínuo: labaredas coladas do tiro até o anterior (debaixo d'água é água fervendo)
    const id = 1.6 - b.vida, vel = w ? Math.hypot(b.wvx, b.wvz) : -b.vz, l = Math.hypot(vx, vz) || 1, ux = vx / l, uz = vz / l, frio = mar();
    for (let j = 13; j >= 0 && nFogo < 360; j--) { const t = id - j * 0.0051; if (t < 0) continue; const u = clamp(t / 0.42, 0, 1), s = b.sem * 40 + j * 1.7, k = 0.1 + u * 1.5, r = 0.85 + Math.sqrt(u) * 2.5 + u * 1.3, c = frio ? (u < 0.25 ? '#ffffff' : u < 0.6 ? '#a8f2ff' : '#4fc4ee') : AR.calor(u * 2.1 + (hh(j, Math.floor(b.sem * 99), 5) - 0.5) * 0.4), d = (id - t) * vel;
      P.cor.setHex(num(c)).multiplyScalar(b.meu ? 1 : 0.75); placa(P.fogo, nFogo++, x - ux * d + Math.sin(s) * k, y - b.vy * (id - t) + Math.cos(s * 1.3) * k, z - uz * d + Math.sin(s * 0.7) * k, r, P.cor); }
    const u = clamp(id / 0.42, 0, 1); halo(2.4 + u * 4.5, frio ? '#7fe9ff' : AR.calor(0.4 + u)); return nt;
  }
  if (b.tipo === 'e') { const m = Math.max(1, b.meia); bloco(0, 0, 0, m * 2, 0.16, 0.7, '#ffffff'); bloco(0, 0, -0.6, m * 2.1, 0.5, 0.35, '#7f9cff'); for (const k of [-1, 0, 1]) { const l = Math.hypot(vx, vz) || 1; if (nHalo < 420) placa(P.tiroHalo, nHalo++, x - vz / l * k * m, y, z + vx / l * k * m, 2.2, 0x9fb6ff); } return nt; }
  if (b.tipo === 'b') { const g = tempo * 21 + b.sem * 6; for (const s of [-1, 1]) { const an = g + s * 0.62; bloco(Math.sin(an) * 1.15, 0, Math.cos(an) * 1.15, 0.65, 0.3, 2.9, '#6ff0ff', (P.qB || (P.qB = new T.Quaternion())).setFromAxisAngle(qYaw.eixo, (w ? Math.atan2(vx, vz) : Math.PI) + an).clone()); } halo(2.8, cor); return nt; }
  if (b.tipo === 'r') { for (let j = 0; j < 5; j++) bloco((Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.6, -j * 3.4, 0.24, 0.24, 4.2, j ? '#ffe92e' : '#ffffff'); halo(3.6, cor); return nt; }
  bloco(0, 0, 0, 0.36, 0.36, b.tipo === 'q' ? 3.6 : 3, b.tipo === 'q' ? '#ffd36a' : cor); halo(2.5, cor); return nt;
}
function brilhaTiro(b, x, y, z, vx, vz) {
  const a = b.meu ? 0.8 : 0.4, cor = b.tipo === 'z' ? '#3fa8ff' : b.tipo === 'm' ? '#5dff8a' : mar() ? '#a8f4ff' : '#ff9a2e';
  if (b.tipo === 'z') { const l = Math.hypot(vx, vz) || 1, ux = vx / l * 13, uz = vz / l * 13; riscos.push([[x - ux, y, z - uz], [x + ux, y, z + uz], 0.4 + (b.larg || 4) * 0.12, cor, a]); }
  else brilhos.push([x, y, z, b.tipo === 'm' ? 1.5 : 1.2, cor, a]);
  if (nHalo < 420 && arte2()) placa(P.tiroHalo, nHalo++, x, y, z, b.tipo === 'z' ? 2.2 + (b.larg || 4) * 0.2 : 2.6, b.tipo === 'z' ? 0x3fa8ff : b.tipo === 'm' ? 0x5dff8a : mar() ? 0x8fe8ff : 0xff9a2e);
  else if (nHalo < 420) { const g = b.tipo === 'z' ? 0.5 + (b.larg || 4) * 0.12 : 0.95; por(P.tiroHalo, nHalo++, x, y, z, g, g, b.tipo === 'z' ? 14 : 2.4, b.tipo === 'z' ? 0x3fa8ff : b.tipo === 'm' ? 0x5dff8a : 0xff9a2e, vx || vz !== -1 ? yawQ(Math.atan2(vx, vz)) : null, true); }
}
// desenha a cena 3D no canvas do jogo (alpha: mistura com a visão normal, na transição)
const vP = { v: null };
export function desenhar(ctx, S, alpha) {
  if (!ok || perdido || !cena) return false;
  medirQuadro(); dimensionar(); if (MAPA && MAPA.folgar) MAPA.folgar(qual < 1);
  const dist = E ? andou(S.t - E.tIni) : 0;
  tmpA.pos = null;
  posicionar(S, dist);
  if (arte2()) for (const m of tintas) { m.uniforms.uTela.value.set(ren.domElement.width, ren.domElement.height); m.uniforms.uPx.value = ren.domElement.width / 480 * 1.15; }
  if (arte2() && MAPA.sol) { nQuadro++; ren.shadowMap.autoUpdate = false; ren.shadowMap.needsUpdate = qual === 1 || nQuadro % 2 === 0; }   // celular apertado: sombra dia sim, dia não
  ren.render(cena, cam);
  const sm = ctx.imageSmoothingEnabled;
  ctx.save(); ctx.globalAlpha = alpha; ctx.imageSmoothingEnabled = true;
  ctx.drawImage(ren.domElement, 0, 0, W, H);
  // efeitos por cima (faíscas e estouros, projetados na tela)
  if (!vP.v) vP.v = new T.Vector3();
  const v = vP.v, F = (H / 2) / Math.tan(cam.fov / 2 * Math.PI / 180);
  const tela = (x, y, z) => { v.set(x, y, z).project(cam); if (v.z > 1) return null; return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, F / Math.max(1, cam.position.distanceTo(P.v.set(x, y, z)))]; };
  telaDe = tela;
  ctx.globalCompositeOperation = 'lighter';
  for (const q of fx) {
    const w = q.w ? [q.x, q.y, q.z] : REMAP ? REMAP(q.x, q.y, q.z) : [q.x + curva(Math.max(0, (E ? E.ZS : 0) - q.z)), q.y, q.z], pt = tela(w[0], w[1], w[2]); if (!pt) continue;
    const a = q.vida / q.max;
    if (q.t === 'b') continue;   // bolhas estão na cena 3D
    if (q.t === 'onda') { const u = 1 - a, r = (0.6 + 7.5 * Math.sqrt(u)) * q.tam * pt[2]; ctx.globalAlpha = alpha * a * a * 0.8; const g = ctx.createRadialGradient(pt[0], pt[1], 0, pt[0], pt[1], r * 0.75); g.addColorStop(0, 'rgba(235,255,255,.95)'); g.addColorStop(0.35, 'rgba(120,235,250,.5)'); g.addColorStop(1, 'rgba(40,170,220,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pt[0], pt[1], r * 0.75, 0, 7); ctx.fill(); ctx.strokeStyle = '#d8fbff'; ctx.lineWidth = Math.max(0.5, 0.55 * a * q.tam * pt[2]); ctx.beginPath(); ctx.arc(pt[0], pt[1], r, 0, 7); ctx.stroke(); continue; }
    if (q.t === 'p') { ctx.globalAlpha = alpha * Math.min(1, a * 1.5); ctx.fillStyle = q.cor; const s = Math.max(1, 0.8 * pt[2] * (q.tam || 1)); if (q.placa) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = alpha * Math.min(1, a * 3); ctx.save(); ctx.translate(pt[0], pt[1]); ctx.rotate(q.vida * q.placa); const f_ = Math.abs(Math.cos(q.vida * q.placa * 0.8)) * 0.8 + 0.15; ctx.fillStyle = q.cor; ctx.fillRect(-s * 0.7, -s * 0.5 * f_, s * 1.4, s * f_); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(-s * 0.7, -s * 0.5 * f_, s * 1.4, s * f_ * 0.3); ctx.restore(); ctx.globalCompositeOperation = 'lighter'; } else if (q.papel) { const w = Math.abs(Math.sin(q.vida * 9)) * s + 0.5; ctx.fillRect(pt[0] - w / 2, pt[1] - s * 0.35, w, s * 0.7); } else if (q.poeira) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = alpha * a * 0.45; ctx.beginPath(); ctx.arc(pt[0], pt[1], s * (1.6 - a), 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; } else ctx.fillRect(pt[0] - s / 2, pt[1] - s / 2, s, s); }
    else { const r = (1 - a) * 6 * q.tam * pt[2] + 2; ctx.globalAlpha = alpha * a; const g = ctx.createRadialGradient(pt[0], pt[1], 0, pt[0], pt[1], r); g.addColorStop(0, '#fff8d0'); g.addColorStop(0.4, q.cor); g.addColorStop(1, 'rgba(255,90,20,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pt[0], pt[1], r, 0, 7); ctx.fill(); }
  }
  ctx.restore(); ctx.imageSmoothingEnabled = sm;
  avisoArco(ctx, S, alpha);
  // onde o seu avião aparece na tela (o clima usa pra abrir o "buraco" da neblina)
  if (tmpA.pos) { const pt = tela(tmpA.pos[0], tmpA.pos[1], tmpA.pos[2]); if (pt) ultTela = [pt[0], pt[1]]; }
  return true;
}
export const telaEu = () => ultTela; export const noMar = () => mar();
// placa piscando quando um arco de pedra está chegando: SOBE (ponte baixa) ou DESCE (arco alto)
function avisoArco(ctx, S, alpha) {
  if (!MAPA || !MAPA.obst || !E || S.k < 0.9) return;
  const o = MAPA.obst.find(q => q.s > s0 - 2); if (!o) return;
  const falta = (o.s - s0) / velAtual(); if (falta > 1.7 || falta < -0.05) return;
  const sobe = o.tipo === 'baixo', ok = sobe ? S.eu.h >= CA.ARCO.H_LIMITE : S.eu.h <= -CA.ARCO.H_LIMITE;
  const pisca = Math.floor(performance.now() / 120) % 2 === 0, y = H * (arte2() ? 0.115 : 0.2), cx = W / 2;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.fillStyle = ok ? 'rgba(20,120,60,0.85)' : (pisca ? 'rgba(200,30,40,0.9)' : 'rgba(120,10,20,0.9)');
  if (arte2()) {
    const bw = 124, bh = 24, x0 = cx - bw / 2, y0 = y - bh / 2, inc = 7, cs = ok ? '#2fa56a' : '#ff7a2a', f = d => { ctx.beginPath(); ctx.moveTo(x0 + inc - d, y0 - d); ctx.lineTo(x0 + bw + d, y0 - d); ctx.lineTo(x0 + bw - inc + d, y0 + bh + d); ctx.lineTo(x0 - d, y0 + bh + d); ctx.closePath(); ctx.fill(); };
    ctx.fillStyle = cs; f(1.6); ctx.fillStyle = pisca && !ok ? '#ff7a2a' : '#16142a'; f(0); ctx.fillStyle = pisca && !ok ? '#16142a' : '#fbe3bf'; ctx.font = '700 15px Chakra, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ok ? 'SEGURA AÍ' : sobe ? 'SOBE' : 'DESCE', cx, y + 1);
    if (!ok) for (const l of [-1, 1]) for (let j = 0; j < 2; j++) { const X = cx + l * 42, Y = y + (sobe ? -1 : 1) * (j * 5 - 4), d = sobe ? -1 : 1; ctx.beginPath(); ctx.moveTo(X - 5, Y); ctx.lineTo(X, Y + d * 5); ctx.lineTo(X + 5, Y); ctx.lineTo(X + 5, Y - d * 2.5); ctx.lineTo(X, Y + d * 2.5); ctx.lineTo(X - 5, Y - d * 2.5); ctx.fill(); }
  } else {
  const bw = Math.min(W * 0.7, 150), bh = 30;
  ctx.fillRect(cx - bw / 2, y - bh / 2, bw, bh);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(cx - bw / 2 + 1, y - bh / 2 + 1, bw - 2, bh - 2);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(ok ? 'ISSO! SEGURA' : (sobe ? '▲ SOBE! ▲' : '▼ DESCE! ▼'), cx, y); }
  // seta grande do lado do avião
  if (!ok && ultTela) { const [px, py] = ultTela, d = sobe ? -1 : 1, a = 0.5 + 0.5 * Math.sin(performance.now() / 70);
    ctx.globalAlpha = alpha * (0.6 + a * 0.4); ctx.fillStyle = '#ffe14a'; ctx.beginPath();
    const yy = py + d * (34 + a * 6); ctx.moveTo(px, yy + d * 14); ctx.lineTo(px - 12, yy); ctx.lineTo(px - 5, yy); ctx.lineTo(px - 5, yy - d * 12); ctx.lineTo(px + 5, yy - d * 12); ctx.lineTo(px + 5, yy); ctx.lineTo(px + 12, yy); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
// um estouro no lugar de um avião ou ajudante que caiu (posição no plano do jogo)
export function estouroNoPlano(px, py, h, tam = 1.4) { if (E) estouro(mapX(px), altura(h), mapZ(py), tam); }
