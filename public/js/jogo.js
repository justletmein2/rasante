// Rasante: nave de rolagem vertical (estilo Twin Cobra), cooperativo até 4 jogadores.
// Como o multiplayer funciona:
// - O roteiro de inimigos e o chão saem da MESMA semente pra todo mundo, e a posição de cada inimigo
//   é uma conta em cima do relógio da etapa. Assim todo mundo vê os inimigos no mesmo lugar sem trocar mensagem.
// - Cada um manda a posição do próprio avião (estado/{uid}) e quanto de dano já deu em cada inimigo (dano/{uid}).
//   A vida de um inimigo = vida inicial − soma do dano de todos.
// - Só o meu avião leva tiro na minha tela (os tiros dos inimigos miram em alguém da equipe).
import * as rede from './rede.js';
import * as C from './camera.js';
import * as N3 from './nave3d.js';
import * as CB from './cabine.js';
import * as SN from './sons.js';
// modelos novos (fonte/naves), aprovados: os arquivos terminam em 2; ?arte=1 mostra os antigos
const NOVOS = new URLSearchParams(location.search).get('arte') === '1' ? '' : '2';
for (const [n, a] of [['naveb', 'nave_b'], ['jatoa', 'jato_a'], ['foguetec', 'foguete_c'], ['discob', 'disco_b'], ['droneb', 'drone_b'], ['monob', 'monomotor_b'], ['morcego', 'morcego']]) N3.carregar(n, `modelos/${a}${NOVOS}.glb`);
N3.carregar('navec', 'modelos/nave_c.glb'); if (NOVOS) { N3.carregar('kamikaze', 'modelos/kamikaze.glb'); new FontFace('Chakra', 'url(estudo/chakra-700.woff2)').load().then(f => document.fonts.add(f)).catch(() => {}); }
['fortaleza', 'tufao', 'serp_cabeca', 'serp_gomo', 'mae'].forEach(n => N3.carregar('c_' + n, `modelos/chefes/${n}${n === 'mae' || new URLSearchParams(location.search).get('visao') === '2' ? NOVOS : ''}.glb`));
import * as V3 from './cima3d.js';
import * as T2 from './tiros2d.js';
import * as NV from './nuvens.js';
import * as A from './arte.js';
import { criarMusica } from './musica.js';
import * as CF from './chefes.js';
import * as CL from './clima.js';
import * as LJ from './loja.js';
import * as PL from './pilotos.js';
import * as PO from './porta.js';
import * as PS from './perseguicao.js';
import * as LZ from './luzes.js';

const PREVIA = !rede.LOCAL && !/(^|\.)github\.io$|^localhost$|^127\./.test(location.hostname);
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PARAMS = new URLSearchParams(location.search);

// ---------- mundo ----------
const W = 192;                  // largura em pixels de verdade (o resto é ampliado)
let H = 340;
const CH = 128;                 // altura de cada pedaço de chão
const VEL = 24;                 // rolagem do chão (px/s)
// recorte de teste (?recorte=cidade): começa direto na etapa da Serpente, na cidade, com o chefão chegando rápido
// ?recorte=cidade (Serpente na cidade) ou ?recorte=canion (Nave-Mãe no cânion)
const RECORTES = { cidade: { tema: 3, etapa: 3 }, canion: { tema: 1, etapa: 4 }, fiorde: { tema: 2, etapa: 2 } }, RECORTE = RECORTES[PARAMS.get('recorte')] || null;
// arte nova da perseguição (aprovada pelo Lucas em 22/12/2026): ligada pra todo mundo; ?arte=1 mostra a antiga
const ARTE2 = PARAMS.get('arte') !== '1';
// vista de cima em 3D (cima3d.js): em teste, só com ?visao=2
const VISAO2 = PARAMS.get('visao') === '2', cimaHD = () => VISAO2 && V3.pronta();
if (VISAO2) V3.preparar();
// ?visao=2&paisagem=canion : começa direto naquela paisagem (só pra ver a arte)
const PAISAGEM = VISAO2 ? { arquipelago: 0, canion: 1, fiorde: 2, cidade: 3, vulcao: 4 }[PARAMS.get('paisagem')] ?? null : null;
const DUR = (rede.LOCAL && +PARAMS.get('dur')) || (RECORTE ? 7 : 96); // segundos até o chefão
const ETAPAS = 4; // a campanha: uma etapa por chefão, depois vitória
const ARMAS = ['laranja', 'azul', 'verde'];
const NOME_ARMA = { laranja: 'LEQUE', azul: 'LASER', verde: 'MÍSSIL' };

const cv = $('tela');
let ctx = cv.getContext('2d');
let FY = 0.9;              // achatamento das coisas deitadas (câmera inclinada)
const MARG = 80;           // o chão é gerado mais largo que a tela (lá no fundo se vê mais dos lados)
let SPR = null; // sprites prontos

function rng(semente) {
  let a = semente >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hs = (s, n = 0) => { let h = 2166136261 ^ n; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- estado geral ----------
let PERFIL = { tag: '', look: null, xp: 0 };
let AV = null;
const M = { code: null, host: false, meta: null, players: {}, sair: null, sairPartida: null, rodadaVista: 0, partida: { estado: {}, dano: {}, pegos: {} } };
let J = null;      // partida
let fase = 'inicio';
let somLigado = true, musicaLigada = true;
try { somLigado = localStorage.getItem('rs_som') !== '0'; musicaLigada = localStorage.getItem('rs_musica') !== '0'; } catch {}

// ---------- música ----------
// Se existir public/musica.mp3, toca o MP3 em loop; senão, a trilha sintetizada (musica.js).
let MP3 = null, SYN = null;
let musicaQuer = false; // a partida está rolando?
fetch('musica.mp3', { method: 'HEAD' }).then(r => {
  if (r.ok && /audio|mpeg|octet/.test(r.headers.get('content-type') || '')) {
    MP3 = new Audio('musica.mp3'); MP3.loop = true; MP3.volume = 0.45; MP3.preload = 'auto';
    if (SYN) SYN.parar();
    if (musicaQuer && musicaLigada) MP3.play().catch(() => {});
  }
}).catch(() => {});
// trilha do menu e do hangar: public/musica-menu.mp3 (se existir), toca fora da partida
let MENU = null;
// 1º tenta o arquivo do próprio site; se não tiver, toca direto do servidor da Suno (streaming)
const MENU_SUNO = 'https://cdn1.suno.ai/52b29050-fdb3-40fc-b4e2-387d99133c86.mp3';
const MENU_SUNO2 = 'https://audiopipe.suno.ai/?item_id=52b29050-fdb3-40fc-b4e2-387d99133c86';
function prepararMenu(src) {
  const a = new Audio(); a.loop = true; a.volume = 0.4; a.preload = 'auto';
  a.addEventListener('error', () => {
    if (MENU !== a) return;
    a.pause(); MENU = null;
    if (src === MENU_SUNO) prepararMenu(MENU_SUNO2);  // 2ª tentativa: outro endereço da Suno
  });
  a.src = src; MENU = a; trilhaMenu();
}
fetch('musica/menu.mp3', { method: 'HEAD' }).then(r => (r.ok && /audio|mpeg|octet/.test(r.headers.get('content-type') || '')) ? r : fetch('musica-menu.mp3', { method: 'HEAD' })).then(r => {
  const ok = r.ok && /audio|mpeg|octet/.test(r.headers.get('content-type') || '');
  prepararMenu(ok ? r.url : MENU_SUNO);
}).catch(() => prepararMenu(MENU_SUNO));
function trilhaMenu() {
  if (!MENU) return;
  const foraDoJogo = !['jogo', 'fimjogo'].includes(fase);
  if (foraDoJogo && musicaLigada) MENU.play().catch(() => {}); else MENU.pause();
}
// navegador só deixa tocar som depois que a pessoa toca na tela
addEventListener('pointerdown', () => { if (MENU && MENU.paused) trilhaMenu(); });
window.__rsMenu = () => !!MENU && !MENU.paused;
// uma música por paisagem: public/musica/<nome>.mp3 (se não existir, toca a geral)
const FAIXAS = ['arquipelago', 'canion', 'fiorde', 'cidade', 'vulcao'], faixa = {};
// música que deveria estar tocando agora: a do chefão (se ele já chegou e o arquivo existir) ou a da paisagem
function musicaAgora() {
  if (!J) return null;
  if (J.alertou && !J.chefeMorto) { const c = 'chefe_' + CF.chefeDaEtapa(J.etapa); if (faixaDe(c) || faixa[c] === null) return faixa[c] ? c : FAIXAS[J.tema]; }
  return FAIXAS[J.tema];
}
function faixaDe(s) {
  if (typeof s === 'number') s = FAIXAS[s];
  if (!s) return null;
  if (faixa[s] === undefined) {
    faixa[s] = null;
    fetch(`musica/${s}.mp3`, { method: 'HEAD' }).then(r => {
      if (r.ok && /audio|mpeg|octet/.test(r.headers.get('content-type') || '')) {
        const a = new Audio(`musica/${s}.mp3`); a.loop = true; a.volume = 0.45; a.preload = 'auto'; faixa[s] = a;
        if (musicaQuer && J && musicaAgora() === s) tocarMusica(true, true);
      } else faixa[s] = false;
    }).catch(() => { faixa[s] = false; });
  }
  return faixa[s] || null;
}
let tocandoAgora = null;
function tocarMusica(on, doComeco) {
  musicaQuer = on;
  const quer = on && musicaLigada;
  const nome = musicaAgora(), F = nome ? faixaDe(nome) : null;
  tocandoAgora = nome;
  for (const s in faixa) if (faixa[s] && faixa[s] !== F) faixa[s].pause();
  if (F) { if (MP3) MP3.pause(); if (SYN) SYN.parar(); if (doComeco) F.currentTime = 0; if (quer) F.play().catch(() => {}); else F.pause(); return; }
  if (MP3) { if (doComeco) MP3.currentTime = 0; if (quer) MP3.play().catch(() => {}); else MP3.pause(); return; }
  const a = audio(); if (!a) return;
  if (!SYN) SYN = criarMusica(a, a.destination);
  if (quer) SYN.tocar(doComeco); else SYN.parar();
}
function alternarMusica() {
  musicaLigada = !musicaLigada;
  try { localStorage.setItem('rs_musica', musicaLigada ? '1' : '0'); } catch {}
  $('btnClima').textContent = 'Clima extremo: ' + (climaSolo ? 'sim' : 'não');
  $('btnMusica').textContent = 'Música: ' + (musicaLigada ? 'sim' : 'não');
  $('btnMusicaJogo').classList.toggle('desligado', !musicaLigada);
  tocarMusica(musicaQuer);
  trilhaMenu();
}

function mostrar(id) {
  setTimeout(trilhaMenu, 0);
  ['telaInicio', 'telaComo', 'telaSala', 'telaFim', 'telaPorta'].forEach(t => { $(t).hidden = t !== id; });
  $('hud').hidden = id !== null;
}
let toastT = 0;
function toast(msg, ms = 2200) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, ms); }
const bonecoSVG = (look, tam) => (AV && look ? AV.avatarSVG(look, tam, {}) : '');
const meuNome = () => PERFIL.tag || ($('nome').value.trim() || 'Piloto');
const publico = () => ({ name: meuNome().slice(0, 14), look: PERFIL.look || null, aviao: { ...MEU_AVIAO, ...LJ.visual(HG) } });

// ---------- carteira e desbloqueios do porta-aviões ----------
let HG = LJ.VAZIO();
try {
  const salvo = JSON.parse(localStorage.getItem('rs_hangar') || 'null');
  if (salvo && (salvo.v || 1) < LJ.TEMPORADA) localStorage.setItem('rs_hangar_antes', JSON.stringify(salvo));   // cópia do hangar antigo, por garantia
  HG = LJ.normalizar(salvo);
} catch {}
let BONUS = LJ.bonus(HG);
function salvarHangar() {
  BONUS = LJ.bonus(HG);
  try { localStorage.setItem('rs_hangar', JSON.stringify(HG)); } catch {}
  if (PERFIL.tag && rede.conectado && rede.conectado()) rede.salvarPerfil({ rasante: HG }).catch(() => {});
}
// transforma os pontos ainda não guardados em créditos (1 a cada 10 pontos)
function depositar() {
  if (!J) return 0;
  const p = J.p, ganho = Math.max(0, Math.floor((p.pts - (p.ptsBanco || 0)) / 10));
  p.ptsBanco = (p.ptsBanco || 0) + ganho * 10;
  if (ganho) { HG.cr += ganho; HG.total += ganho; salvarHangar(); }
  return ganho;
}

// ---------- meu avião (hangar) e os pilotos ----------
let MEU_AVIAO = { modelo: 'auto', cor: 'laranja' }; // 'auto' = a nave que combina com o boneco
try { const v = JSON.parse(localStorage.getItem('rs_aviao') || 'null'); if (v && (v.modelo === 'auto' || A.MODELOS[v.modelo]) && A.CORES_AVIAO[v.cor]) MEU_AVIAO = v; } catch {}
const modeloReal = (modelo, look) => (A.MODELOS[modelo] ? modelo : A.modeloDoBoneco(look));
function cfgAviao(uid) {
  if (!J || uid === J.eu) return { modelo: modeloReal(MEU_AVIAO.modelo, PERFIL.look), cor: MEU_AVIAO.cor };
  const pl = M.players[uid] || {}, a = pl.aviao || {};
  const idx = Math.max(0, J.ids.indexOf(uid));
  return { modelo: modeloReal(a.modelo, pl.look), cor: A.CORES_AVIAO[a.cor] ? a.cor : A.PADRAO_COR[idx % 4] };
}
const meuKit = () => A.aviao(modeloReal(MEU_AVIAO.modelo, PERFIL.look), MEU_AVIAO.cor, LJ.visual(HG));
const visDe = uid => (!J || uid === J.eu ? LJ.visual(HG) : (((M.players[uid] || {}).aviao) || {}));
const kitDe = uid => { const c = cfgAviao(uid); return A.aviao(c.modelo, c.cor, visDe(uid)); };
const corHex = uid => kitDe(uid).cor;

// ---------- tamanho da tela ----------
// QT = pixels da tela por unidade do jogo. Normal: CAM.Q (o filtro de pixel). Na perseguição com a arte nova: a nitidez do aparelho.
let QT = C.CAM.Q;
function medirTela(q) {
  QT = q; cv.width = Math.round(W * q); cv.height = Math.round(H * q);
  ctx = cv.getContext('2d'); ctx.setTransform(q, 0, 0, q, 0, 0); ctx.imageSmoothingEnabled = false;
  cv.style.imageRendering = q > C.CAM.Q ? 'auto' : '';
}
// na vista de cima nova o chão fica bem mais longe da nave: é isso que dá a sensação de altitude
function altitude() { const a = cimaHD() ? 66 : 34; if (C.CAM.ALT !== a) { C.configurar(W, H, { ALT: a }); nuv = null; } }
function nitidezDaTela() {
  altitude();
  const q = (camLigada() && PS.arte2()) || cimaHD() ? clamp((cv.clientWidth || W * 2) * Math.min(devicePixelRatio || 1, 3) / W, C.CAM.Q, 3.6) : C.CAM.Q;
  if (Math.abs(q - QT) > 0.01) { medirTela(q); PS.setNitidez(q); V3.setNitidez(q); }
}
function ajustar() {
  const vw = innerWidth, vh = innerHeight;
  const asp = vh / vw;
  if (!J) H = asp > 1.3 ? clamp(Math.round(W * asp), 300, 420) : 340;
  C.configurar(W, H); FY = C.achata();
  medirTela(QT);
  const esc2 = Math.min(vw / W, vh / H);
  $('caixa').style.width = Math.floor(W * esc2) + 'px';
  $('caixa').style.height = Math.floor(H * esc2) + 'px';
  nuv = null;
}
addEventListener('resize', ajustar);

// ---------- som (efeitos curtinhos, gerados na hora) ----------
let AC = null;
function audio() { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch {} if (AC && AC.state === 'suspended') AC.resume(); return AC; }
function som(tipo, forca = 1) {
  if (!somLigado) return; const a = audio(); if (!a) return;
  const t = a.currentTime, g = a.createGain(); g.connect(a.destination);
  if (tipo === 'boom' || tipo === 'bomba') {
    const dur = tipo === 'bomba' ? 1.2 : 0.35 + 0.3 * forca;
    const buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
    const s = a.createBufferSource(); s.buffer = buf;
    const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(tipo === 'bomba' ? 900 : 1400, t); f.frequency.exponentialRampToValueAtTime(80, t + dur);
    s.connect(f); f.connect(g); g.gain.setValueAtTime(0.18 * Math.min(2, forca) * (tipo === 'bomba' ? 2 : 1), t);
    s.start(t);
  } else if (tipo === 'item') {
    const o = a.createOscillator(); o.type = 'square'; o.connect(g);
    [660, 880, 1320].forEach((f, i) => o.frequency.setValueAtTime(f, t + i * 0.06));
    g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.start(t); o.stop(t + 0.26);
  } else if (tipo === 'tiro') {
    const o = a.createOscillator(); o.type = 'square'; o.connect(g);
    o.frequency.setValueAtTime(1400, t); o.frequency.exponentialRampToValueAtTime(500, t + 0.04);
    g.gain.setValueAtTime(0.012, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.05); o.start(t); o.stop(t + 0.06);
  } else if (tipo === 'alerta') {
    const o = a.createOscillator(); o.type = 'sawtooth'; o.connect(g);
    for (let i = 0; i < 6; i++) o.frequency.setValueAtTime(i % 2 ? 520 : 760, t + i * 0.22);
    g.gain.setValueAtTime(0.04, t); g.gain.setValueAtTime(0.04, t + 1.2); g.gain.exponentialRampToValueAtTime(0.001, t + 1.35); o.start(t); o.stop(t + 1.4);
  } else if (tipo === 'mergulho' || tipo === 'subida' || tipo === 'raspa') {   // vento do mergulho / da subida / metal raspando
    const dur = tipo === 'raspa' ? 1.3 : 2.7, buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) { const u = i / d.length; d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (tipo === 'raspa' ? 0.4 + 0.6 * Math.abs(Math.sin(u * 60 + Math.sin(u * 23) * 4)) : 1); }
    const s = a.createBufferSource(); s.buffer = buf; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = tipo === 'raspa' ? 5 : 1.1; const [f0, f1, f2] = tipo === 'raspa' ? [2600, 3400, 2200] : tipo === 'subida' ? [700, 1500, 380] : [380, 2100, 900];
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.65); f.frequency.exponentialRampToValueAtTime(f2, t + dur); s.connect(f); f.connect(g); g.gain.setValueAtTime((tipo === 'raspa' ? 0.13 : 0.26) * forca, t); s.start(t);
  } else if (tipo === 'radio') {   // chiadinho de rádio antes da fala
    const dur = 0.13, buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (i < d.length * 0.7 ? 1 : 0.3);
    const s = a.createBufferSource(); s.buffer = buf; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3; f.frequency.value = 1900; s.connect(f); f.connect(g); g.gain.setValueAtTime(0.10, t); s.start(t);
  } else if (tipo === 'giro') {
    const dur = 0.35, buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / d.length);
    const s = a.createBufferSource(); s.buffer = buf;
    const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(3000, t + dur);
    s.connect(f); f.connect(g); g.gain.setValueAtTime(0.12, t); s.start(t);
  } else if (tipo === 'vidro') {   // vidro estilhaçando (baixinho)
    const dur = 0.3, buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const s = a.createBufferSource(); s.buffer = buf; const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3200;
    s.connect(f); f.connect(g); g.gain.setValueAtTime(0.05, t); s.start(t);
    for (let i = 0; i < 4; i++) { const o = a.createOscillator(), gi = a.createGain(), t0 = t + 0.02 + Math.random() * 0.18; o.type = 'sine'; o.frequency.value = 3000 + Math.random() * 4000; o.connect(gi); gi.connect(a.destination); gi.gain.setValueAtTime(0.012, t0); gi.gain.exponentialRampToValueAtTime(0.0003, t0 + 0.12); o.start(t0); o.stop(t0 + 0.13); }
  } else if (tipo === 'alarme') {   // alarme de carro lá longe
    const o = a.createOscillator(), f = a.createBiquadFilter(); o.type = 'square'; f.type = 'lowpass'; f.frequency.value = 1400; o.connect(f); f.connect(g);
    for (let i = 0; i < 16; i++) o.frequency.setValueAtTime(i % 2 ? 900 : 1250, t + i * 0.16);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.012, t + 0.3); g.gain.setValueAtTime(0.012, t + 2.2); g.gain.linearRampToValueAtTime(0.0001, t + 2.6); o.start(t); o.stop(t + 2.6);
  } else if (tipo === 'morte') {
    const o = a.createOscillator(); o.type = 'triangle'; o.connect(g);
    o.frequency.setValueAtTime(600, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.6);
    g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.65); o.start(t); o.stop(t + 0.7);
  }
}

// ---------- roteiro de inimigos de uma etapa (igual pra todo mundo) ----------
const TIPO = {
  caca: { hp: 3, r: 6, pts: 100 },
  kami: { hp: 2, r: 6, pts: 150 },
  port: { hp: 7, r: 6, pts: 500 },
  heli: { hp: 13, r: 8, pts: 300 },
  bomb: { hp: 36, r: 12, pts: 800 },
  chefe: { hp: 400, r: 22, pts: 10000 },
  tanq: { hp: 6, r: 6, pts: 200 },
  barco: { hp: 9, r: 6, pts: 300 },
};
function gerarRoteiro(semente, etapa, n, facil = false) {
  // facil: etapa 1 sem clima extremo — pensada pra quem está jogando pela primeira vez
  const r = rng(semente + etapa * 7919);
  const L = [];
  const dif = 1 + (etapa - 1) * 0.22;
  const hpM = (1 + 0.55 * (n - 1)) * (1 + 0.22 * (etapa - 1)) * (facil ? 0.75 : 1);
  let t = facil ? 4.5 : 3.2, w = 0;
  const add = (tipo, t0, mov, extra = {}) => {
    const base = TIPO[tipo];
    L.push({ id: `a${etapa}x${L.length}`, tipo, t0, mov, hp: Math.ceil(base.hp * hpM), r: base.r, pts: base.pts, ...extra });
  };
  const nada = { n: 0 };
  while (t < DUR - 5) {
    const fr = t / DUR;
    const op = ['fila', 'fila', 'lados', 'v'];
    if (t > (facil ? 25 : 10)) op.push('heli', facil ? 'fila' : 'kami');
    if (t > (facil ? 50 : 22)) op.push('bomb', 'heli', 'fila');
    if (fr > 0.5 && !facil) op.push('kami', 'lados', 'bomb', 'v');
    if (fr > 0.6 && facil) op.push('kami', 'lados');
    const q = op[Math.floor(r() * op.length)];
    w++;
    const atira = r() < (facil ? 0.15 + fr * 0.2 : 0.35 + fr * 0.4);
    if (q === 'fila') {
      const x0 = 30 + r() * (W - 60), A2 = 18 + r() * 40, ph = r() * 6;
      for (let i = 0; i < 5; i++) add('caca', t + i * 0.38, 'mergulho', { x0, A: A2, w: 1.6 + r() * 0.3, ph, v: 70 + 10 * dif, fogo: atira && i % 2 === 0 ? { p: 'mira', ini: 0.9 + r() * 0.5, per: 9, n: 1 } : nada });
    } else if (q === 'v') {
      const xc = 50 + r() * (W - 100);
      for (let i = 0; i < 5; i++) { const off = (i - 2); add('caca', t + Math.abs(off) * 0.22, 'curva', { x0: xc + off * 16, dx: off * 28, T: 4.2, yMax: H * 0.5, fogo: atira && off === 0 ? { p: 'mira3', ini: 1.4, per: 9, n: 1 } : nada }); }
    } else if (q === 'lados') {
      const lado = r() < 0.5 ? 1 : -1, y0 = 40 + r() * H * 0.3;
      for (let i = 0; i < 4; i++) add('caca', t + i * 0.42, 'lado', { lado, y0: y0 + i * 6, v: 80, fogo: atira && i === 1 ? { p: 'mira', ini: 1.2, per: 9, n: 1 } : nada });
    } else if (q === 'heli') {
      const k = r() < 0.4 ? 2 : 1;
      for (let i = 0; i < k; i++) add('heli', t + i * 0.8, 'heli', { x0: k === 2 ? (i ? W * 0.72 : W * 0.28) : 40 + r() * (W - 80), yP: 55 + r() * 60, fica: 6 + r() * 2, saiLado: r() < 0.5 ? -1 : 1, fogo: { p: facil ? 'mira' : 'mira3', ini: 1.8, per: (facil ? 2.6 : 1.7) / Math.min(1.5, dif), n: facil ? 2 : 4 } });
    } else if (q === 'kami') {
      const k = 3 + Math.floor(r() * 3);
      for (let i = 0; i < k; i++) add('kami', t + i * 0.35, 'kami', { x0: 20 + r() * (W - 40), alvoX: 20 + r() * (W - 40), fogo: nada });
    } else if (q === 'bomb') {
      add('bomb', t, 'bomb', { x0: 50 + r() * (W - 100), v: 15, drop: r() < 0.5 ? 'bomba' : null, fogo: { p: 'anel', ini: 2.4, per: 2.4 / Math.min(1.4, dif), n: 5, k: 10 } });
    }
    t += (2.5 + r() * 2.2) / Math.min(1.7, dif * (0.85 + fr * 0.55)) * (facil ? 1.45 : 1);
  }
  // portadores (vermelhos): soltam os itens
  let np = 0;
  for (let tp = 7; tp < DUR - 6; tp += (facil ? 8 : 10) + r() * 4) {
    np++;
    const drop = ['arma', 'escudo', 'arma', 'ala', 'bomba', 'arma', 'furia', 'arma', 'vida', 'escudo'][(np - 1) % 10];
    add('port', tp, 'curva', { x0: 40 + r() * (W - 80), dx: (r() - 0.5) * 60, T: 6, yMax: H * 0.42, drop, fogo: nada });
  }
  // chefão
  const chefe = TIPO.chefe;
  const qual = CF.chefeDaEtapa(etapa);
  L.push({ id: `chefe${etapa}`, tipo: 'chefe', chefe: qual, t0: DUR, mov: 'chefe', hp: Math.ceil(CF.HP[qual] * hpM * (facil ? 0.85 : 1)), r: chefe.r, pts: chefe.pts, fogo: { p: 'chefe', ini: 3.2, per: 0.25, n: 99999 } });
  for (const a of CF.ajudantes(qual, DUR, W)) add(a.tipo, a.t0, a.mov, { ...a, doChefe: `chefe${etapa}` });
  L.sort((a, b) => a.t0 - b.t0);
  for (const e of L) e.dur = duracao(e);
  return L;
}
function duracao(e) {
  switch (e.mov) {
    case 'mergulho': return (H + 40) / e.v;
    case 'curva': return e.T;
    case 'lado': return (W + 40) / e.v;
    case 'heli': return 1.6 + e.fica + 2.5;
    case 'kami': return 0.7 + (H + 40) / 150;
    case 'bomb': return (H + 60) / e.v;
    case 'chefe': return 1e9;
  }
  return 10;
}
// posição de um inimigo τ segundos depois de aparecer (conta pura: igual em todo celular)
// A câmera inclinada enxerga longe pra cima (o topo da tela fica ~150 px acima do y=0 do plano) e um pouco pra fora dos lados.
// Então cada inimigo "existe" PRE segundos antes do t0 dele, vindo de fora da tela pela mesma direção em que entraria.
const PRE = 1.8;
function pos(e, tau) {
  if (tau >= 0) return posBase(e, tau);
  const [x0, y0] = posBase(e, 0), [x1, y1] = posBase(e, 0.15);
  let dx = x0 - x1, dy = y0 - y1; const d = Math.hypot(dx, dy);
  if (d < 1e-3) { dx = 0; dy = -1; } else { dx /= d; dy /= d; }
  const vel = Math.max(d / 0.15, (H * 0.6) / PRE);
  return [x0 + dx * -tau * vel, y0 + dy * -tau * vel];
}
function posBase(e, tau) {
  switch (e.mov) {
    case 'mergulho': return [e.x0 + e.A * Math.sin(tau * e.w + e.ph), -14 + e.v * tau];
    case 'curva': { const k = clamp(tau / e.T, 0, 1); return [e.x0 + e.dx * k, -16 + (e.yMax + 16) * Math.sin(Math.PI * k)]; }
    case 'lado': return [e.lado > 0 ? -16 + e.v * tau : W + 16 - e.v * tau, e.y0 + 14 * Math.sin(tau * 2.2)];
    case 'heli': {
      if (tau < 1.6) { const k = tau / 1.6; return [e.x0, -16 + (e.yP + 16) * (1 - (1 - k) * (1 - k))]; }
      if (tau < 1.6 + e.fica) { const q = tau - 1.6; return [e.x0 + Math.sin(q * 0.9) * 14, e.yP + Math.sin(q * 1.7) * 4]; }
      const q = tau - 1.6 - e.fica; return [e.x0 + Math.sin(e.fica * 0.9) * 14 + e.saiLado * q * q * 30, e.yP + q * 20];
    }
    case 'kami': {
      if (tau < 0.7) return [e.x0, -14 + 40 * (tau / 0.7)];
      const q = tau - 0.7, dx = e.alvoX - e.x0, dy = H + 40, d = Math.hypot(dx, dy);
      return [e.x0 + dx / d * 150 * q, 26 + dy / d * 150 * q];
    }
    case 'bomb': return [e.x0 + Math.sin(tau * 0.6) * 18, -30 + e.v * tau];
    case 'chefe': {
      if (e.chefe && e.chefe !== 'fortaleza') return CF.pos(e.chefe, tau, W, H);
      if (tau < 3) { const k = tau / 3; return [W / 2, -40 + 112 * (1 - (1 - k) * (1 - k))]; }
      const q = tau - 3; return [W / 2 + Math.sin(q * 0.45) * (W / 2 - 40), 72 + Math.sin(q * 0.9) * 12];
    }
  }
  return [0, 0];
}

// ---------- chão (pedaços gerados conforme a câmera anda) ----------
function chaoDe(cena, k) {
  let p = cena.pedacos.get(k);
  if (!p) {
    p = A.gerarPedacoHD(k, cena.semente, cena.tema, W, CH, MARG, C.CAM.Q, VISAO2);
    cena.pedacos.set(k, p);
    if (cena.onPedaco) cena.onPedaco(k, p);
    if (cena.pedacos.size > 14) { const menor = Math.min(...cena.pedacos.keys()); cena.pedacos.delete(menor); }
  }
  return p;
}
// trecho do mundo que aparece na tela (com a câmera inclinada, vai bem mais pra frente)
function faixaVisivel(S) { const topo = C.linhaDoChao(0)[0]; return [S + H - (H + 20), S + H - topo + 10, topo]; }
// chão: cada faixa da tela pega uma linha do mapa, mais larga quanto mais longe
function desenharChao(cena, S, tempo) {
  const Q = C.CAM.Q, passo = 2 / Q;
  ctx.imageSmoothingEnabled = true;
  let ant = C.linhaDoChao(0);
  for (let sy = 0; sy < H; sy += passo) {
    const L0 = ant, L1 = C.linhaDoChao(Math.min(H, sy + passo)); ant = L1;
    if (!L0) continue;
    const yA = L0[0], larg = L0[1], wy = S + H - yA;
    const k = Math.floor(wy / CH), p = chaoDe(cena, k); if (p.dados) { p.dados = false; p.c = A.gerarPedacoHD(k, cena.semente, cena.tema, W, CH, MARG, C.CAM.Q).c; }
    const jj = (k + 1) * CH - wy;
    const dy = Math.max(1 / Q, Math.abs((L1 ? L1[0] : yA) - yA));
    ctx.drawImage(p.c, (W / 2 - larg / 2 + MARG) * Q, jj * Q, larg * Q, Math.min(p.c.height - jj * Q, Math.max(1, dy * Q)), 0, sy, W, passo + 0.06);
  }
  // névoa da distância
  const TM = A.TEMAS[cena.tema] || A.TEMAS[0];
  const ceu = TM.noite ? '8,14,34' : TM.lava ? '40,22,20' : '182,212,236';
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.5); g.addColorStop(0, `rgba(${ceu},.55)`); g.addColorStop(1, `rgba(${ceu},0)`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.5);
  ctx.imageSmoothingEnabled = false;
}
// desenha algo que está no plano (x, y) e na altura z (0 = chão), com a perspectiva da câmera
function noPlano(x, y, z, fn) {
  const [sx, sy, e] = C.proj(x, y, z);
  ctx.save(); ctx.translate(sx, sy); ctx.scale(e, e * FY); ctx.translate(-x, -y);
  if (z > 0 && y < -10) ctx.globalAlpha *= clamp((y + 80) / 70, 0, 1); // longe: vai aparecendo da névoa
  fn(); ctx.restore();
}
// brilho (halo de luz somada) dos tiros: um sprite redondo por cor, desenhado direto na tela
const HALO = {};
function haloDe(cor) {
  if (HALO[cor]) return HALO[cor];
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.18, cor); g.addColorStop(0.5, cor + '55'); g.addColorStop(1, cor + '00');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return (HALO[cor] = c);
}
function brilhoTiro(x, y, z, cor, raio, a = 1) {
  const [sx, sy, e] = C.proj(x, y, z), r = raio * e, ga = ctx.globalAlpha, go = ctx.globalCompositeOperation, sm = ctx.imageSmoothingEnabled;
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ga * a; ctx.imageSmoothingEnabled = true;
  ctx.drawImage(haloDe(cor), sx - r, sy - r, r * 2, r * 2);
  ctx.globalCompositeOperation = go; ctx.globalAlpha = ga; ctx.imageSmoothingEnabled = sm;
}
// ---------- inimigos "fotografados" dos modelos 3D: cada folha tem 16 ângulos (quadro 0 = nariz pra baixo) ----------
const FOLHAS = { gomo: { esc: 1.6, pu: 4.3, arq: 'chefe_gomo' }, caca: { esc: 0.9, pu: 2.4 }, port: { esc: 0.9, pu: 2.5 }, kami: { esc: 1.1, pu: 3.0 }, heli: { esc: 0.9, pu: 3.6 }, bomb: { esc: 0.62, pu: 3.4 }, tanq: { esc: 1.15, pu: 2.9 }, canhao: { esc: 1.5, pu: 2.9 }, barco: { esc: 0.9, pu: 3.4 }, torre: { esc: 1.5, pu: 2.9, arq: 'torre_aa' } };
const FOLHA = {};
for (const [n, f] of Object.entries(FOLHAS)) { const im = new Image(); im.onload = () => { FOLHA[n] = { img: im, larg: f.pu * 10.4 / f.esc }; }; im.src = `img/inim/${f.arq || 'inim_' + n}.png`; }
function tingir(im, cor) { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = cor; x.fillRect(0, 0, c.width, c.height); return c; }
function desenharFolha(n, x, y, ang, modo = 'img', k = 1) {
  const f = FOLHA[n]; if (!f) return false;
  const i = ((Math.round(ang / (Math.PI / 8)) % 16) + 16) % 16, im = f[modo] || (f[modo] = tingir(f.img, modo === 'flash' ? '#ffffff' : '#000000'));
  const w = f.larg * k, h = w / FY, sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true;
  ctx.drawImage(im, i * 128, 0, 128, 128, x - w / 2, y - h / 2, w, h); ctx.imageSmoothingEnabled = sm; return true;
}
const anguloPara = (x, y, tx, ty) => Math.atan2(-(tx - x), ty - y);   // mesma regra do angInim (0 = pra baixo)
function nuvensDaCena(cena, S) { const [a, b] = faixaVisivel(S); return NV.nuvensNoTrecho(cena.semente + 7, a - 220, b + 260, W); }
const tintaNuvem = cena => { const T = A.TEMAS[cena.tema] || {}; return T.noite ? '#1c2640' : T.lava ? '#3a302e' : null; };
let nuv = null;
const nuvTinta = {};
// à noite as nuvens ficam azul-escuras; no vulcão viram fumaça cinza
function nuvemDaCena(img, cor) {
  if (!cor) return img;
  const k = cor + img.width;
  if (!nuvTinta[k]) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = 0.72; x.fillStyle = cor; x.fillRect(0, 0, c.width, c.height); nuvTinta[k] = c; }
  return nuvTinta[k];
}
const corNuvem = () => (J && A.TEMAS[J.tema] ? (A.TEMAS[J.tema].noite ? '#2a3550' : A.TEMAS[J.tema].lava ? '#4a3e3c' : null) : null);
function desenharNuvens(S, sombra) {
  if (!nuv) nuv = A.nuvens(W, 420, 77);
  const NH = 420, off = ((S * 1.7) % NH + NH) % NH;
  if (sombra) {
    ctx.globalAlpha = 0.16;
    for (let y = off - NH; y < H; y += NH) ctx.drawImage(nuv.sombra, 10, Math.round(y + 16));
  } else {
    ctx.globalAlpha = 0.72;
    const img = nuvemDaCena(nuv.c, corNuvem());
    for (let y = off - NH; y < H; y += NH) ctx.drawImage(img, 0, Math.round(y));
  }
  ctx.globalAlpha = 1;
}

let nuvAlta = null;
function desenharNuvensAltas(S) {
  if (!nuvAlta) nuvAlta = A.nuvens(W, 420, 913);
  const NH = 840, off = ((S * 3.4) % NH + NH) % NH;
  ctx.globalAlpha = 0.33;
  const img = nuvemDaCena(nuvAlta.c, corNuvem());
  for (let y = off - NH; y < H; y += NH) ctx.drawImage(img, -W / 2, Math.round(y), W * 2, NH);
  ctx.globalAlpha = 1;
}
// ---------- desenho de sprites ----------
function desenhar(img, x, y, ang = 0) {
  const w = A.LW(img), h = A.LH(img), sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true;
  if (!ang) ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
  else { ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore(); }
  ctx.imageSmoothingEnabled = sm;
}
function linhaPx(x0, y0, ang, len, cor) {
  ctx.fillStyle = cor;
  for (let i = 0; i <= len; i++) ctx.fillRect(Math.round(x0 + Math.cos(ang) * i), Math.round(y0 + Math.sin(ang) * i), 1, 1);
}

// ---------- tela de fundo dos menus (o mar passando) ----------
const VIT = { semente: 4242, tema: 0, pedacos: new Map(), t0: performance.now() };

// =====================================================================
//                              PARTIDA
// =====================================================================
function novaPartida({ semente, inicio, online, ids, etapa = 1, clima = false }) {
  ajustar();
  $('treino').hidden = true; ['btnGiro', 'btnBomba'].forEach(b => $(b).classList.remove('destaque'));
  const eu = online ? rede.meuId() : 'eu';
  ids = ids || [eu];
  J = {
    clima, online, ids, eu, euIdx: Math.max(0, ids.indexOf(eu)), semente, etapa, inicio,
    p: { x: W / 2, y: H - 40, vivo: true, vidas: 3, bombas: 3, arma: 'laranja', nivel: 1, inv: 0, morteEm: 0, pts: 0, kills: 0, bombaN: 0, cd: 0, cdM: 0, fora: false, escudo: false, alaAte: 0, furiaAte: 0, cdAla: 0, ala: [{ x: W / 2, y: H }, { x: W / 2, y: H }], giroAte: 0, giroCd: 0, giroDir: 1, ultDir: 1, ultDx: 0, ultDy: -1, giroTipo: 'giro', ptsBanco: 0, ptsEtapa: 0, apoioT: 1, trasT: 0, rastroT: 0 },
    rem: {}, balas: [], balasRem: [], balasInim: [], claroes: [], part: [], ondas: [], crateras: [],
    itens: new Map(), pegos: new Set(), mortos: new Set(), meuDano: {}, danoPend: {}, ultHit: {}, flash: {},
    chao: new Map(), tUlt: null, fim: false, chefeMorto: 0, alertou: false, envT: 0, danoT: 0, hudT: 0, fade: 1, tremer: 0,
    pausa: 0, toques: null, teclas: {},
  };
  BONUS = LJ.bonus(HG);
  J.p.vidas += BONUS.vidaExtra;
  comecarEtapa(etapa, inicio);
  fase = 'jogo'; mostrar(null);
  tocarMusica(true, true);
  $('pausa').hidden = true; $('fora').hidden = true;
  montarEquipe();
}
function comecarEtapa(etapa, inicio) {
  J.etapa = etapa; J.inicio = inicio;
  J.tema = RECORTE ? RECORTE.tema : PAISAGEM != null && !J.online ? PAISAGEM : A.temaDaEtapa(J.semente, etapa); faixaDe(J.tema); faixaDe('chefe_' + CF.chefeDaEtapa(etapa));
  J.facil = etapa === 1 && !J.clima;
  if (J.online && etapa === 1 && !jaFez('rs_treino')) setTimeout(() => { if (J && J.online) iniciarTreino(true); }, 50);
  J.roteiro = gerarRoteiro(J.semente, etapa, J.ids.length, J.facil);
  J.cena = { semente: J.semente + etapa * 101, tema: J.tema, pedacos: new Map(), onPedaco: (k, p) => criarTerrestres(k, p) };
  J.chao.clear(); J.mortos.clear(); J.itens.clear(); J.balasInim = []; J.crateras = []; J.quedas = []; J.ultPartes = null;
  J.climaTipo = J.clima ? CL.climaDaEtapa(J.semente, etapa, J.tema) : null; J.avisouClima = false; J.raioVisto = 0;
  J.chefeMorto = 0; J.alertou = false; J.tUlt = null; J.fade = 1; J.mostrouEtapa = false;
  J.cam = {}; J.p.h = 0; PS.terminar();   // estágio de perseguição: zera a cada etapa
  const p = J.p;
  if (p.vidas <= 0) { p.vidas = 2; p.vivo = false; p.morteEm = 0; } // quem estava fora volta
  p.fora = false; $('fora').hidden = true;
  if (!p.vivo) { p.morteEm = -1e9; }
  p.x = W / 2 + (J.euIdx - (J.ids.length - 1) / 2) * 28; p.y = H - 60; p.inv = agoraMs() + 4000;
  // o que foi comprado no porta-aviões vale a partir do começo de cada etapa
  BONUS = LJ.bonus(HG);
  p.bombas = Math.max(p.bombas, 3 + BONUS.bombasExtra);
  if (BONUS.blindagem) p.escudo = true;
  p.ptsEtapa = p.pts;
  J.portaAberta = false;
  if (fase === 'porta') { fase = 'jogo'; mostrar(null); tocarMusica(true); montarEquipe(); }
}
function criarTerrestres(k, p) {
  if (k < 2 || (J && J.treino)) return;
  const dif = J.facil ? 0.35 : Math.min(1, 0.45 + J.etapa * 0.12);
  p.spots.forEach((s, i) => {
    if (A.hash2(k, i, J.semente + 5) > dif * (s.tipo === 'tanq' ? 0.55 : 0.7)) return;
    const id = `g${J.etapa}x${k}x${i}`, base = TIPO[s.tipo];
    const hpM = (1 + 0.55 * (J.ids.length - 1)) * (1 + 0.22 * (J.etapa - 1));
    J.chao.set(id, { id, tipo: s.tipo, wx: s.x, wy: p.wy0 - s.j, hp: Math.ceil(base.hp * hpM), r: base.r, pts: base.pts, ang: Math.floor(A.hash2(i, k, 9) * 4) * Math.PI / 2, per: (J.facil ? 3.6 : 2.4) + A.hash2(k, i, 3) * 1.2, ph: A.hash2(i, k, 4) * 3, chao: true });
  });
}
const agoraMs = () => (J && J.online ? rede.agora() : Date.now());
const tempoEtapa = () => (agoraMs() - J.inicio) / 1000;
const rolagem = t => t * VEL + (J && J.rolX || 0);   // rolX: o quanto o chão andou durante o treino
const telaY = (wy, S) => S + H - wy;

function vidaDe(e) {
  let d = J.meuDano[e.id] || 0;
  const dr = M.partida.dano || {};
  if (J.online) for (const uid of J.ids) if (uid !== J.eu && dr[uid] && dr[uid][e.id]) d += dr[uid][e.id];
  return e.hp - d;
}
function danificar(e, d) {
  if (J.mortos.has(e.id)) return;
  J.meuDano[e.id] = (J.meuDano[e.id] || 0) + d;
  J.danoPend[e.id] = Math.round(J.meuDano[e.id] * 10) / 10;
  J.ultHit[e.id] = agoraMs();
  const agoraP = performance.now();
  if (!(J.flash[e.id] > agoraP - 90)) J.flash[e.id] = agoraP + 45; // pisca, mas não fica branco direto
  J.p.pts += Math.round(d * 10);
}

// ---------- quem está vivo na equipe (pra mirar) ----------
function alvos() {
  const L = [];
  if (J.p.vivo) L.push([J.p.x, J.p.y]);
  for (const uid of J.ids) { if (uid === J.eu) continue; const r = J.rem[uid]; if (r && r.v) L.push([r.x, r.y]); }
  return L;
}
function alvoPara(id, k) {
  const L = alvos();
  if (!L.length) return [W / 2, H + 50];
  return L[Math.floor(hs(id, k) * L.length) % L.length];
}
// tipo visual do tiro inimigo: quem atira escolhe antes de chamar balaInim (J.tipoBala)
function balaInim(x, y, ang, v) {
  const k = J.deChao ? 'flak' : (J.tipoBala || 'orbe'), g = J.giroBala || (J.parBala = -(J.parBala || 1));
  if (k === 'acido') ang -= 0.36 * g * (J.facil ? 0.6 : 1);   // sai aberto e a curva traz de volta pro alvo
  J.balasInim.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, zc: J.deChao ? performance.now() : 0, k, g, al: J.miraBala, nasc: performance.now() });
  // clarão na boca do canhão (um por lugar)
  if (J.claroes.length < 30 && !J.claroes.some(c => Math.abs(c.x - x) < 3 && Math.abs(c.y - y) < 3 && performance.now() - c.t < 60)) J.claroes.push({ x, y, t: performance.now(), k, z: J.deChao ? 0 : C.CAM.ALT });
}
// visual de cada tipo: cor do brilho, forma e tamanho (unidades do jogo)
// REGRA (Lucas, dez/2026): cada COR tem um jeito de andar, e nenhuma cor parece com cenário, luz de poste ou com os tiros dos jogadores.
//   rosa = vai reto · violeta = freia e dispara · limão = faz curva · vermelho = corrige a mira no começo · azul-escuro = ondula
const BALAS = {
  orbe: { cor: '#ff1f9c', forma: 'orbe', tam: 5.4, luz: 6, mov: 'reta' },
  agulha: { cor: '#ad48ff', forma: 'losango', tam: 5.2, luz: 7, mov: 'dardo' },
  ciano: { cor: '#3a5cff', forma: 'agulha', tam: 5.4, luz: 7, mov: 'onda' },
  tracante: { cor: '#ff2038', forma: 'agulha', tam: 4.8, luz: 6, mov: 'mira' },
  plasma: { cor: '#c8ff14', forma: 'plasma', tam: 6, luz: 7, mov: 'curva' },
  acido: { cor: '#c8ff14', forma: 'acido', tam: 6, luz: 7, mov: 'curva' },
  roxo: { cor: '#ad48ff', forma: 'losango', tam: 6, luz: 8, mov: 'dardo' },
  flak: { cor: '#ff2038', forma: 'agulha', tam: 4.6, luz: 6, mov: 'mira' },
};
const girar = (b, a) => { const c = Math.cos(a), s = Math.sin(a), x = b.vx; b.vx = x * c - b.vy * s; b.vy = x * s + b.vy * c; };
// anda um tiro inimigo (o vento entra depois). ox/oy = desvio lateral do quadro, só de quem ondula
function andarBala(b, dt) {
  const B = BALAS[b.k || 'orbe'], f = J.facil ? 0.6 : 1; b.t = (b.t || 0) + dt; const t = b.t; b.ox = b.oy = 0;
  if (B.mov === 'dardo') { if (b.vx0 == null) { b.vx0 = b.vx; b.vy0 = b.vy; } const e = q => clamp(q, 0, 1) ** 2 * (3 - 2 * clamp(q, 0, 1)), k = 1 - 0.72 * e(t / 0.5) + (0.72 + 0.75 * f) * e((t - 0.85) / 0.35); b.vx = b.vx0 * k; b.vy = b.vy0 * k; }
  else if (B.mov === 'curva') girar(b, (b.k === 'acido' ? 0.5 : 0.85) * f * (b.g || 1) * Math.exp(-t / 1.6) * dt);
  else if (B.mov === 'mira' && t < 0.95 && b.al) { const [tx, ty] = alvoPara(b.al[0], b.al[1]); let d = Math.atan2(ty - b.y, tx - b.x) - Math.atan2(b.vy, b.vx); d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 1.3) girar(b, clamp(d, -0.75 * f * dt, 0.75 * f * dt)); }
  else if (B.mov === 'onda') { const v = Math.hypot(b.vx, b.vy) || 1, q = 44 * f * Math.cos(t * 6.2) * (b.g || 1); b.ox = -b.vy / v * q; b.oy = b.vx / v * q; }
  b.x += (b.vx + b.ox) * dt; b.y += (b.vy + b.oy) * dt;
}
const SPRB = {};
function spriteBala(k) {
  if (SPRB[k]) return SPRB[k];
  const B = BALAS[k], c = document.createElement('canvas'), N = 48; c.width = c.height = N; const x = c.getContext('2d'), m = N / 2;
  const grad = (r0, r1, stops) => { const g = x.createRadialGradient(m, m, r0, m, m, r1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
  if (B.forma === 'agulha') {   // fuso comprido apontando pra cima (gira com a direção)
    x.save(); x.translate(m, m); x.scale(0.38, 1);
    x.fillStyle = grad(0, m, [[0, '#ffffff'], [0.26, '#ffffff'], [0.42, B.cor], [0.72, B.cor], [1, B.cor + '00']]); x.beginPath(); x.arc(0, 0, m, 0, 7); x.translate(-m, -m); x.fill(); x.restore();
  } else if (B.forma === 'losango') {
    x.translate(m, m); x.rotate(Math.PI / 4);
    x.fillStyle = B.cor; x.fillRect(-14, -14, 28, 28); x.fillStyle = '#f3dcff'; x.fillRect(-8, -8, 16, 16); x.fillStyle = '#ffffff'; x.fillRect(-4, -4, 8, 8);
    x.strokeStyle = '#4a1580'; x.lineWidth = 2; x.strokeRect(-14, -14, 28, 28);
  } else if (B.forma === 'plasma') {
    x.fillStyle = grad(0, m, [[0, '#ffffff'], [0.25, '#f4ffc0'], [0.5, B.cor], [0.8, '#5c8a00'], [1, '#5c8a0000']]); x.fillRect(0, 0, N, N);
    x.strokeStyle = '#fff6d0'; x.lineWidth = 3; x.beginPath(); x.arc(m, m, m * 0.62, 0.2, 1.6); x.stroke(); x.beginPath(); x.arc(m, m, m * 0.62, 3.3, 4.7); x.stroke();
  } else if (B.forma === 'acido') {
    x.fillStyle = grad(0, m * 0.9, [[0, '#f2ffd6'], [0.4, B.cor], [0.85, '#4f8a00'], [1, '#4f8a0000']]); x.beginPath(); x.arc(m, m, m * 0.9, 0, 7); x.fill();
    x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.arc(m - 7, m - 7, 5, 0, 7); x.fill();
  } else {   // orbe
    x.fillStyle = grad(0, m, [[0, '#ffffff'], [0.32, '#ffe1ea'], [0.55, B.cor], [0.78, '#9a0f3a'], [1, '#9a0f3a00']]); x.fillRect(0, 0, N, N);
  }
  return (SPRB[k] = c);
}

function dispararInimigo(e, x, y, k, t) {
  let v = 60 * (1 + 0.08 * (J.etapa - 1)) * (J.facil ? 0.8 : 1);
  // chefão: tiros mais rápidos e, abaixo da metade da vida, entra "com raiva"
  const raiva = e.tipo === 'chefe' && vidaDe(e) < e.hp * 0.5;
  if (e.tipo === 'chefe') v *= (J.facil ? 1.05 : 1.2) * (raiva ? 1.1 : 1);
  const [tx, ty] = alvoPara(e.id, k);
  const a = Math.atan2(ty - y, tx - x);
  const f = e.fogo; J.miraBala = [e.id, k]; J.giroBala = f.p === 'anel' ? (k % 2 ? -1 : 1) : 0;
  J.tipoBala = e.tipo === 'heli' ? 'ciano' : e.tipo === 'chefe' ? ({ tufao: 'ciano', serpente: 'acido', mae: 'roxo' }[e.chefe] || 'tracante') : f.p === 'mira3' ? 'agulha' : f.p === 'anel' ? 'plasma' : 'orbe';
  if (f.p === 'mira') balaInim(x, y, a, v);
  else if (f.p === 'mira3') [-0.26, 0, 0.26].forEach(d => balaInim(x, y, a + d, v));
  else if (f.p === 'anel') for (let i = 0; i < f.k; i++) balaInim(x, y, i / f.k * Math.PI * 2 + k * 0.3, v * 0.85);
  else if (f.p === 'chefe' && e.chefe && e.chefe !== 'fortaleza') CF.disparo(e.chefe, k, t - e.t0, x, y - 4, [tx, ty], balaInim, v, W, H, raiva);
  else if (f.p === 'chefe') {
    // a Fortaleza atira a cada 0,5 s (com raiva, a cada 0,25 s); as 4 torres também atiram sozinhas
    if (k % 3 === 1) J.tipoBala = 'tracante', [[-15, -1], [15, -1], [-5, -9], [5, -9]].forEach(([dx, dy], i) => { if ((k + i) % (raiva ? 1 : 2) === 0) balaInim(x + dx, y + dy, Math.atan2(ty - y - dy, tx - x - dx), v * 1.05); });
    if (k % 2 && !raiva) return; k >>= raiva ? 0 : 1;
    const c = k % 12;
    J.tipoBala = c >= 4 && c <= 10 ? 'plasma' : 'tracante';
    if (c < 4) { [-20, 20].forEach(dx => [-0.24, -0.08, 0.08, 0.24].forEach(d => balaInim(x + dx, y + 6, Math.atan2(ty - y, tx - x - dx) + d, v))); }
    else if (c < 8) { J.giroBala = 1; for (let i = 0; i < 10; i++) balaInim(x, y + 4, i / 10 * Math.PI * 2 + k * 0.33, v * 0.85); J.giroBala = -1; if (raiva) for (let i = 0; i < 10; i++) balaInim(x, y + 4, -i / 10 * Math.PI * 2 - k * 0.33, v * 0.7); }
    else if (c === 8 || c === 10) { const n = raiva ? 26 : 20; J.giroBala = c === 8 ? 1 : -1; for (let i = 0; i < n; i++) balaInim(x, y, i / n * Math.PI * 2 + c * 0.1, v * 0.8); }
    else { [-0.42, -0.21, 0, 0.21, 0.42].forEach(d => balaInim(x, y + 10, a + d, v * 1.15)); }
  }
}

// ---------- armas ----------
function atirar(p, lista, visual, x, y) {
  const lv = p.nivel;
  const B = (dx, ang, tipo, dmg, extra = {}) => lista.push({ x: x + dx, y: y - 8, vx: Math.sin(ang) * 300, vy: -Math.cos(ang) * 300, tipo, dmg, ...extra });
  if (p.arma === 'laranja') {
    p.cd = 0.11;
    if (lv === 1) { B(-3, 0, 'l', 1); B(3, 0, 'l', 1); }
    else if (lv === 2) { B(-3, 0, 'l', 1); B(3, 0, 'l', 1); B(-5, -0.18, 'l', 1); B(5, 0.18, 'l', 1); }
    else { B(-3, 0, 'l', 1); B(3, 0, 'l', 1); [0.14, 0.28].forEach(a => { B(-5, -a, 'l', 1); B(5, a, 'l', 1); }); if (lv >= 4) { B(-7, -0.5, 'l', 1); B(7, 0.5, 'l', 1); } }
  } else if (p.arma === 'azul') {
    p.cd = 0.075;
    const larg = [0, 2, 3, 3, 4][lv], dmg = [0, 0.9, 1.1, 0.9, 1][lv];
    const xs = lv <= 2 ? [0] : lv === 3 ? [-4, 4] : [-7, 0, 7];
    xs.forEach(dx => lista.push({ x: x + dx, y: y - 10, vx: 0, vy: -360, tipo: 'z', dmg, larg, fura: new Set() }));
  } else {
    p.cd = 0.13;
    if (lv >= 3) { B(-2, 0, 'l', 1); B(2, 0, 'l', 1); } else B(0, 0, 'l', 1);
    p.cdM -= 0.13;
    if (p.cdM <= 0) {
      p.cdM = lv === 1 ? 0.5 : 0.36;
      const n = [0, 2, 2, 4, 6][lv];
      for (let i = 0; i < n; i++) {
        const lado = i % 2 ? 1 : -1, an = lado * (0.5 + Math.floor(i / 2) * 0.35);
        lista.push({ x: x + lado * 6, y: y, vx: Math.sin(an) * 90, vy: -Math.cos(an) * 90, tipo: 'm', dmg: 2, vida: 2.2, guia: !visual });
      }
    }
  }
  if (p.furiaAte > agoraMs() || p.fu) { p.cd *= 0.55; if (p.cdM > 0.2) p.cdM *= 0.6; }
  if (!visual) {
    p.cd /= BONUS.cadencia;
    if (BONUS.dano !== 1) for (let i = lista.length - 1; i >= 0 && lista[i].nova !== false; i--) { if (lista[i].mult) break; lista[i].dmg *= BONUS.dano; lista[i].mult = 1; }
    if (BONUS.lateral) { B(-6, -0.55, 'l', 0.7 * BONUS.dano, { mult: 1 }); B(6, 0.55, 'l', 0.7 * BONUS.dano, { mult: 1 }); }
  }
  if (!visual && Math.random() < 0.3) som('tiro');
}

// ---------- itens ----------
function soltarItem(e, x, y) {
  const tipo = e.drop === 'arma' ? 'arma' : e.drop;
  if (!tipo) return;
  const id = 'i' + e.id;
  if (J.pegos.has(id)) return;
  J.itens.set(id, { id, tipo, x, y, vx: (hs(id) < 0.5 ? -1 : 1) * 22, vy: 16, nasceu: agoraMs(), ph: Math.floor(hs(id, 2) * 3) });
}
function corItem(it) {
  if (it.tipo !== 'arma') return it.tipo;
  return ARMAS[(Math.floor(tempoEtapa() / 1.8) + it.ph) % 3];
}
function pegar(it) {
  const p = J.p, c = corItem(it);
  J.itens.delete(it.id); J.pegos.add(it.id);
  if (J.online && M.code) rede.pegarItem(M.code, it.id).catch(() => {});
  som('item');
  if (c === 'bomba') { p.bombas = Math.min(6, p.bombas + 1); texto(it.x, it.y, 'BOMBA!'); }
  else if (c === 'escudo') { p.escudo = true; texto(it.x, it.y, 'ESCUDO!'); }
  else if (c === 'ala') { p.alaAte = agoraMs() + 20000; p.ala = [{ x: p.x, y: p.y }, { x: p.x, y: p.y }]; texto(it.x, it.y, 'ALAS!'); }
  else if (c === 'furia') { p.furiaAte = agoraMs() + 8000; texto(it.x, it.y, 'FÚRIA!'); }
  else if (c === 'vida') { p.vidas = Math.min(6, p.vidas + 1); texto(it.x, it.y, '+1 VIDA'); }
  else {
    if (p.arma === c) { p.nivel = Math.min(4, p.nivel + 1); texto(it.x, it.y, p.nivel === 4 ? 'NÍVEL MÁX!' : 'FORÇA +1'); }
    else { p.arma = c; texto(it.x, it.y, NOME_ARMA[c]); }
    p.pts += 500;
  }
  atualizarHud(true);
}
function texto(x, y, s) { J.part.push({ tipo: 'txt', x, y, s, vida: 1.1, max: 1.1 }); }

// ---------- explosões e partículas ----------
function explodir(x, y, tam = 1, chao = false) {
  J.part.push({ tipo: 'exp', x, y, vida: 0.5 + tam * 0.15, max: 0.5 + tam * 0.15, tam, vy: chao ? VEL : 6, chao });
  const n = 6 + tam * 6;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 20 + Math.random() * 60 * tam;
    J.part.push({ tipo: 'p', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + (chao ? VEL : 0), vida: 0.4 + Math.random() * 0.5, max: 0.9, cor: Math.random() < 0.5 ? '#ffb347' : Math.random() < 0.5 ? '#ff6a1a' : '#4a5060' });
  }
  if (tam >= 2) { J.tremer = Math.max(J.tremer, 0.25 * tam); J.ondas.push({ x, y, r: 2, vida: 0.45, choque: true }); }
  som('boom', tam);
}
// Onda de choque (hangar): apaga os tiros inimigos num raio em volta de quem caiu
function ondaDeChoque(x, y) {
  J.balasInim = J.balasInim.filter(b => { if (Math.hypot(b.x - x, b.y - y) > 62) return true; J.part.push({ tipo: 'p', x: b.x, y: b.y, vx: (b.x - x) * 1.5, vy: (b.y - y) * 1.5, vida: 0.35, max: 0.35, cor: '#9ff0ff' }); return false; });
  J.ondas.push({ x, y, r: 4, vida: 0.7, choque: true }, { x, y, r: 14, vida: 0.6, choque: true }); som('giro');
}
function matar(e, x, y) {
  J.mortos.add(e.id);
  const porMim = J.ultHit[e.id] && agoraMs() - J.ultHit[e.id] < 700;
  if (porMim) { J.p.pts += e.pts; J.p.kills++; if (BONUS.onda && e.tipo !== 'chefe' && (J.p.abates = (J.p.abates || 0) + 1) > 10) { J.p.abates = 0; ondaDeChoque(x, y); } }
  if (VISAO2 && !e.chao && e.tipo !== 'chefe' && e.t0 != null) { const u = tempoEtapa() - e.t0, [x1, y1] = pos(e, u), [x2, y2] = pos(e, u + 0.1); (J.quedas = J.quedas || []).push({ tipo: e.tipo, x, y, ang: angSuave(e, tempoEtapa()), vx: (x2 - x1) * 10, vy: (y2 - y1) * 10, id: 0, sem: Math.floor(Math.random() * 9999) }); if (J.quedas.length > 14) J.quedas.shift(); }
  if (e.tipo === 'chefe') {
    J.chefeMorto = agoraMs();
    for (let i = 0; i < 9; i++) setTimeout(() => { if (J) explodir(x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 40, 2); }, i * 220);
    J.p.pts += 5000;
    banner(`ETAPA ${J.etapa} CONCLUÍDA`, J.etapa >= ETAPAS ? 'o último chefão caiu!' : 'voltando pro porta-aviões…', 3200);
    setTimeout(fimDaEtapa, 3600);
    return;
  }
  if (camLigada() && !e.chao) PS.estouroNoPlano(x, y, (J.p.h || 0) * 0.85, 1.3);
  if (e.chao) { J.crateras.push({ wx: e.wx, wy: e.wy }); explodir(x, y, 1, true); }
  else explodir(x, y, e.tipo === 'bomb' ? 2 : 1);
  if (e.drop) soltarItem(e, x, y);
}
function fimDaEtapa() {
  if (!J || J.fim) return;
  if (J.etapa >= ETAPAS) { terminar(true); return; }
  if (!J.online) abrirPorta('campanha');
  else if (M.host) rede.atualizarMeta(M.code, { porta: J.etapa }).catch(() => {});
}
function proximaEtapa() {
  if (!J || J.fim) return;
  const ini = agoraMs() + 4200;
  if (J.online) rede.atualizarMeta(M.code, { etapa: J.etapa + 1, inicio: ini, porta: 0 }).catch(() => {});
  else comecarEtapa(J.etapa + 1, ini);
}

// ---------- esquiva ----------
function esquivar() {
  const p = J && J.p, agora = J ? agoraMs() : 0;
  if (!p || !p.vivo || fase !== 'jogo' || J.pausa || (tempoEtapa() < 0 && !J.treino) || agora < p.giroCd) return;
  const tipo = BONUS.manobra in LJ.MANOBRAS ? BONUS.manobra : 'giro', MN = LJ.MANOBRAS[tipo];
  p.giroTipo = tipo; p.giroIni = agora;
  p.giroAte = agora + MN.dur; p.giroCd = agora + MN.cd * BONUS.recarga; p.giroDir = p.ultDir || 1;
  p.inv = Math.max(p.inv, p.giroAte + (tipo === 'salto' ? 150 : 0));
  // direção da manobra: pra onde o avião estava indo (ou pra frente)
  const n = Math.hypot(p.ultDx, p.ultDy) || 1;
  p.giroVx = (p.ultDx || 0) / n; p.giroVy = (p.ultDy || -1) / n;
  if (tipo === 'salto') {
    brilho(p.x, p.y, '#7fe3ff');
    const nx = clamp(p.x + p.giroVx * 52, 8, W - 8), ny = clamp(p.y + p.giroVy * 52, 14, H - 12);
    if (camLigada()) { p.h = clamp((p.h || 0) - p.giroVy * 0.85, -1, 1); if (J.toques) J.toques.px += nx - p.x; p.x = nx; }   // na perseguição, pular pra frente/trás vira subir/descer
    else { if (J.toques) { J.toques.px += nx - p.x; J.toques.py += ny - p.y; } p.x = nx; p.y = ny; }
    brilho(p.x, p.y, '#ffffff');
  }
  som('giro');
}
function brilho(x, y, cor) { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; J.part.push({ tipo: 'p', x, y, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, vida: 0.35, max: 0.35, cor }); } }
// rastro atrás do avião (aparência comprada no porta-aviões)
function soltarRastro(tipo, x, y) {
  if (!tipo || tipo === 'nenhum') return;
  const q = { tipo: 'rastro', r: tipo, x: x + (Math.random() - 0.5) * 2, y: y + 10, vx: 0, vy: VEL + 30, vida: 0.7, max: 0.7 };
  if (tipo === 'arcoiris') { q.cor = ['#ff3b3b', '#ff9f1a', '#ffe14d', '#3ddc6b', '#3aa0ff', '#9b6bff'][Math.floor(performance.now() / 60) % 6]; q.vida = q.max = 0.5; }
  else if (tipo === 'faiscas') { q.cor = Math.random() < 0.5 ? '#fff08a' : '#ffb347'; q.vx = (Math.random() - 0.5) * 30; q.vida = q.max = 0.45; }
  else if (tipo === 'coracoes') { q.cor = '#ff3d7f'; q.vida = q.max = 0.9; q.vx = (Math.random() - 0.5) * 12; }
  else q.cor = '#e8eef5';
  J.part.push(q);
}

// ---------- bomba ----------
function soltarBomba() {
  const p = J && J.p;
  if (!p || !p.vivo || p.bombas <= 0 || fase !== 'jogo' || J.pausa || (tempoEtapa() < 0 && !J.treino)) return;
  p.bombas--; p.bombaN++;
  efeitoBomba(p.x, p.y, true);
  atualizarHud(true);
}
function efeitoBomba(x, y, minha) {
  J.ondas.push({ x, y, r: 0, vida: 1.1 });
  J.balasInim = [];
  if (camLigada()) { PS.bomba(tempoEtapa()); if (minha) PS.estouroNoPlano(x, y, J.p.h || 0, 3); }   // na perseguição a bomba some com os ataques do chefão
  J.tremer = 0.5;
  som('bomba');
  if (minha) {
    J.p.inv = Math.max(J.p.inv, agoraMs() + 1500);
    const t = tempoEtapa(), S = rolagem(t);
    for (const e of ativos(t)) { const [ex, ey] = pos(e, t - e.t0); if (ey > -10 && ey < H + 10) danificar(e, e.tipo === 'chefe' ? 30 : 40); }
    for (const g of J.chao.values()) { const gy = telaY(g.wy, S); if (gy > -10 && gy < H + 10 && !J.mortos.has(g.id)) danificar(g, 40); }
  }
}

function ativos(t) {
  const L = [];
  for (const e of J.roteiro) {
    if (e.t0 - PRE > t) break;
    if (t < e.t0 + e.dur && !J.mortos.has(e.id)) L.push(e);
  }
  return L;
}

// ---------- morrer / voltar ----------
function morrer() {
  const p = J.p;
  if (rede.LOCAL && PARAMS.has('imortal')) { p.inv = agoraMs() + 500; return; }
  // chefão já caiu: ninguém morre no caminho de volta pro porta-aviões
  if (J.chefeMorto) { p.inv = agoraMs() + 500; return; }
  if (p.escudo) {
    p.escudo = false; p.inv = agoraMs() + 1200; som('item');
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; J.part.push({ tipo: 'p', x: p.x + Math.cos(a) * 11, y: p.y + Math.sin(a) * 11, vx: Math.cos(a) * 50, vy: Math.sin(a) * 50, vida: 0.4, max: 0.4, cor: '#7fe3ff' }); }
    texto(p.x, p.y - 12, 'ESCUDO QUEBROU');
    atualizarHud(true); return;
  }
  p.vivo = false; p.morteEm = agoraMs(); p.vidas--;
  if (camLigada()) PS.estouroNoPlano(p.x, p.y, p.h || 0, 2);
  explodir(p.x, p.y, 2); som('morte');
  if (p.vidas <= 0) {
    p.fora = true;
    const outrosVivos = J.ids.some(uid => uid !== J.eu && J.rem[uid] && (J.rem[uid].vi > 0 || J.rem[uid].v));
    if (J.online && outrosVivos) $('fora').hidden = false;
  }
  atualizarHud(true);
}
function renascer() {
  const p = J.p;
  p.vivo = true; p.x = W / 2; p.y = camLigada() ? J.cam.yFix : H - 56; p.h = 0; p.inv = agoraMs() + 2600;
  if (!BONUS.arsenal) p.nivel = Math.max(1, p.nivel - 1); p.bombas = Math.max(p.bombas, 3); p.alaAte = 0; p.furiaAte = 0;
  atualizarHud(true);
}


// ---------- estágio de perseguição (a cena 3D fica em perseguicao.js) ----------
// Começa GATILHO segundos depois que o chefão chega (conta do relógio da etapa: igual em todo celular).
// Acaba quando o chefão perde PERDA da vida máxima desde o começo do estágio. No grupo, quem decide é o
// comandante da sala: ele grava meta.camChefe = { r: rodada, e: etapa, fim: hora (relógio da etapa) } e
// todo mundo acaba no mesmo instante.
const GATILHO = (rede.LOCAL && +PARAMS.get('gatilho')) || (RECORTE ? 3 : PS.CFG.GATILHO);
// paisagens onde a perseguição já está pronta (as outras entram conforme forem refeitas no capricho)
const TEMAS_PERSEGUICAO = new Set([3, 1, 2]);   // 3 = Cidade à noite, 1 = Cânion, 2 = Fiorde
const camLigada = () => !!(J && J.cam && J.cam.on);
const chefeDoRoteiro = () => J.roteiro.find(e => e.tipo === 'chefe');
function passoCamera(t) {
  const K = J.cam; if (!K || J.treino || K.acabou || !TEMAS_PERSEGUICAO.has(J.tema)) return false;
  const ch = chefeDoRoteiro(); if (!ch) return false;
  const tIni = ch.t0 + GATILHO, p = J.p;
  // prepara a cena 3D no alerta do chefão, pra não engasgar na hora
  if (!K.prep && t > ch.t0 - 4.5 && t < tIni) {
    K.prep = true; K.n = J.ids.length; PS.setTempos(CB.duracao(K.n));
    SN.carregar(audio()); CB.preparar({ tema: J.tema, fora: true, chao: mapaFundo(ch.t0), eu: Math.max(0, J.ids.indexOf(J.eu)), pilotos: J.ids.map(uid => ({ look: uid === J.eu ? PERFIL.look : (M.players[uid] || {}).look, vis: visDe(uid), kit: { ...kitDe(uid) } })) }).then(ok => { K.cab = ok; }, e => { console.warn('cabine', e); });
    PS.preparar({ arte2: ARTE2, tema: J.tema, tipo: ch.chefe || 'fortaleza', semente: J.semente, etapa: J.etapa, naves: J.ids.map(uid => ({ uid, kit: kitDe(uid) })) })
      .then(ok => { if (J && J.cam === K) K.pronto = ok; });
  }
  if (t < tIni) return false;
  const morto = J.mortos.has(ch.id) || !!J.chefeMorto;
  if (K.tIni == null) {
    if (morto || t > tIni + 3) { K.acabou = true; return false; }   // o chefão já caiu, ou chegou tarde (entrou na sala depois)
    K.tIni = tIni; K.hp0 = vidaDe(ch); K.yFix = p.vivo ? p.y : H - 56;
    K.on = !!K.pronto && PS.pronto();   // se o 3D não deu, a luta segue normal (sem o estágio)
    if (K.on) {
      for (const b of J.balasInim) for (let i = 0; i < 4; i++) { const a = Math.random() * 7; J.part.push({ tipo: 'p', x: b.x, y: b.y, vx: Math.cos(a) * 40, vy: Math.sin(a) * 40, vida: 0.3, max: 0.3, cor: '#fff3c4' }); }
      J.balasInim = []; J.balas = []; J.balasRem = [];
      p.h = 0; p.y = K.yFix;
      PS.comecar({ tIni, yFix: K.yFix });
    }
  }
  // fim do estágio (calculado mesmo por quem ficou sem 3D, pra o comandante sempre avisar)
  if (K.tFim == null) {
    const perdeu = () => vidaDe(ch) <= K.hp0 - PS.CFG.PERDA * ch.hp;
    let fim = null;
    if (morto) fim = t;
    else if (J.online) {
      const mc = M.meta && M.meta.camChefe;
      if (mc && mc.r === M.rodadaVista && mc.e === J.etapa && typeof mc.fim === 'number') fim = mc.fim;
      else if (M.host && perdeu()) { fim = t + PS.CFG.LIDER; rede.atualizarMeta(M.code, { camChefe: { r: M.rodadaVista, e: J.etapa, fim } }).catch(() => {}); }
    } else if (perdeu()) fim = t;
    if (fim != null) { K.tFim = Math.max(fim, tIni); K.curta = morto; }
  }
  if (K.on && !K.avisou && K.tFim == null && t > tIni + PS.tempos().entra) { K.avisou = true; banner('PERSEGUIÇÃO!', 'arraste pros lados e pra cima/baixo', 2200); }
  K.k = PS.janela(t, K.tIni, K.tFim, K.curta);
  const acabou = K.tFim != null && t >= K.tFim + (K.curta ? PS.CURTA : PS.tempos().sai);
  if (acabou || (K.on && PS.falhou())) {   // câmera de volta (ou o 3D caiu no meio): segue a luta normal
    K.acabou = true;
    if (K.on) { p.y = K.yFix; p.h = 0; if (J.toques) J.toques.alvoX = J.toques.alvoY = null; }
    K.on = false; K.k = 0; PS.terminar();
    return false;
  }
  return K.on;
}
// ---------- a "fenda": close do piloto no cockpit enquanto a câmera troca (entrada e saída da perseguição) ----------
// Em grupo aparecem TODOS os pilotos lado a lado e cada um fala uma linha (na ordem dos jogadores, igual em todo celular).
// Com mais de um, depois da troca de câmera a fenda sobe pro alto da tela (sem escurecer) e o papo termina lá, com o jogo rolando.
const FALA = {
  entra: {
    fortaleza: ['A Fortaleza tá descendo! Atrás dela!', 'Vou pela esquerda, {p}!', 'Olha o tamanho disso!', 'Esquadrão, comigo!'],
    tufao: ['O Tufão mergulhou! Atrás dele!', 'Tô na sua cola, {p}!', 'Cuidado com o laser!', 'Ninguém fica pra trás!'],
    serpente: ['Oh não! A Serpente está descendo a altitude!', 'Não perde ela de vista, {p}!', 'Que bicho gigante!', 'Vamos cortar essa cobra!'],
    mae: ['A Nave-Mãe tá baixando! Vamos atrás!', 'Fica esperto, {p}!', 'Eu cubro vocês!', 'Hoje ela cai!'],
  },
  sai: {
    fortaleza: ['A Fortaleza tá voltando pra cima! De volta à formação{a}!', 'Boa, {p}! Mandou bem!', 'Ainda não acabou!', 'Todo mundo inteiro? Bora!'],
    tufao: ['O Tufão tá voltando pra cima! De volta à formação{a}!', 'Essa foi por pouco, {p}!', 'Ele tá mais fraco!', 'Mais um pouco e ele cai!'],
    serpente: ['A Serpente tá voltando pro alto! De volta à formação{a}!', 'Que voo, {p}!', 'Ela tá vazando óleo!', 'Termina o serviço!'],
    mae: ['A Nave-Mãe tá subindo de novo! De volta à formação{a}!', 'Valeu a cobertura, {p}!', 'Ela sentiu essa!', 'Último esforço!'],
  },
};
const POR_FALA = 1.35;   // segundos a mais por piloto que fala
function pilotosDaFenda() {
  const ids = J && J.online && J.ids && J.ids.length ? J.ids.slice(0, 4) : [J ? J.eu : 'eu'];
  return ids.map(u => {
    const eu = !J || u === J.eu, pl = eu ? null : (M.players[u] || {});
    return { look: eu ? PERFIL.look : pl.look, nome: ((eu ? meuNome() : pl.name) || 'parceiro').slice(0, 10) };
  });
}
function desenharFenda(t, tempo) {   // plano B: só aparece se o cockpit 3D não ligar neste aparelho
  const K = J && J.cam; if (!K || !K.pronto || J.treino || K.curta || K.cab) return;
  const ch = chefeDoRoteiro(); if (!ch) return;
  const TP = PS.tempos(), tIni = ch.t0 + GATILHO, pil = pilotosDaFenda(), n = pil.length, extra = 0;
  let a = null, fala;
  if (K.tFim != null && t >= K.tFim) { a = t - K.tFim; fala = FALA.sai; if (a > TP.sai) return; a -= 0.25; }
  else if (!K.acabou) { a = t - tIni; fala = FALA.entra; if (a < 0 || a > TP.entra) return; a -= 0.25; }
  if (a == null) return;
  const dur0 = (fala === FALA.sai ? TP.sai : TP.entra) - 0.3, dur = dur0 + extra;
  const abre = clamp((a + 0.25) / 0.25, 0, 1) * clamp((dur - a) / 0.25, 0, 1);
  if (abre <= 0) return;
  // m: 0 = fenda grande no meio (cobrindo a troca de câmera); 1 = faixa no alto (o jogo aparece embaixo)
  const m = 0, mm = m * m * (3 - 2 * m);
  const ab = abre * abre * (3 - 2 * abre), cy = H * (0.44 + (0.19 - 0.44) * mm), hB = H * (0.32 + (0.17 - 0.32) * mm) * ab, sk = 12 * (1 - mm * 0.5);
  ctx.save();
  // escurece o resto da tela (a câmera está trocando ali atrás)
  ctx.globalAlpha = 0.72 * ab * (1 - mm); ctx.fillStyle = '#04060c'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  ctx.beginPath(); ctx.moveTo(0, cy - hB / 2 + sk); ctx.lineTo(W, cy - hB / 2 - sk); ctx.lineTo(W, cy + hB / 2 - sk); ctx.lineTo(0, cy + hB / 2 + sk); ctx.closePath();
  ctx.save(); ctx.clip();
  const g = ctx.createLinearGradient(0, cy - hB / 2, 0, cy + hB / 2); g.addColorStop(0, '#0d1530'); g.addColorStop(1, '#1b2a4a'); ctx.fillStyle = g; ctx.fillRect(0, cy - hB / 2 - sk, W, hB + sk * 2);
  ctx.fillStyle = 'rgba(160,200,255,.25)';
  for (let i = 0; i < 14; i++) { const yy = cy - hB / 2 + ((i * 37) % 100) / 100 * hB, xx = ((i * 53 + tempo * 420) % (W + 60)) - 30; ctx.fillRect(W - xx, yy, 18 + (i % 3) * 10, 1); }
  // quem está falando agora
  const per = dur / n, j = Math.min(n - 1, Math.max(0, Math.floor(a / per))), aj = a - j * per;
  const base = cy + hB / 2, wPan = n === 1 ? W * 0.5 : W / n;
  for (let i = 0; i < n; i++) {
    const px = n === 1 ? W * 0.25 : wPan * (i + 0.5);
    // cockpit de cada um
    ctx.strokeStyle = '#2c3a5c'; ctx.lineWidth = n > 2 ? 2 : 3; ctx.beginPath(); ctx.ellipse(px, base + 6, wPan * 0.46, hB * 0.95, 0, Math.PI, 0); ctx.stroke();
    ctx.strokeStyle = 'rgba(200,230,255,.18)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px - wPan * 0.3, base - hB * 0.7); ctx.lineTo(px - wPan * 0.1, base - hB * 0.92); ctx.stroke();
    const P = PL.piloto(pil[i].look), q = P.quadros[PL.quadro(tempo + 0.3 + i * 0.7)], fala_ = i === j;
    if (q) {
      const hq = hB * (n > 2 ? 0.86 : 0.95), wq = hq * q.width / q.height, sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = fala_ || n === 1 ? 1 : 0.72;
      ctx.drawImage(q, Math.round(px - wq / 2), Math.round(base - hq + 2 + Math.sin(tempo * (fala_ ? 16 : 9) + i) * (fala_ ? 1 : 0.6)), Math.round(wq), Math.round(hq));
      ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = sm;
    }
    ctx.fillStyle = '#121a2e'; ctx.fillRect(px - wPan * 0.5, base - hB * 0.16, wPan, hB * 0.2);
    for (let l = 0; l < (n > 2 ? 3 : 5); l++) { ctx.fillStyle = ['#ff4a5a', '#3fff8a', '#ffd23a', '#36e7ff'][(l + i + Math.floor(tempo * 3)) % 4]; ctx.globalAlpha = 0.5 + 0.5 * ((l + Math.floor(tempo * 6)) % 2); ctx.fillRect(px - wPan * 0.4 + l * 9, base - hB * 0.1, 4, 2); }
    ctx.globalAlpha = 1;
    if (n > 1) { ctx.fillStyle = fala_ ? '#ffd27a' : 'rgba(255,255,255,.55)'; ctx.font = '6px Silkscreen, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(pil[i].nome, px, base - 1); }
  }
  // texto da fala (vai aparecendo); {p} = nome de quem falou antes
  const lista = fala[ch.chefe || 'fortaleza'] || [''], frase = (lista[j % lista.length] || '').replace('{p}', pil[(j + n - 1) % n].nome).replace('{a}', n > 1 ? ', amigos' : '');
  const txt = frase.slice(0, Math.max(0, Math.floor((aj + 0.1) * 40)));
  const escreve = (bx, by, bw) => {
    ctx.fillStyle = '#14161c'; ctx.font = '7px Silkscreen, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    const palavras = txt.split(' '); let linha = '', yy = by + 4;
    for (const w of palavras) { const tt = linha ? linha + ' ' + w : w; if (ctx.measureText(tt).width > bw - 8) { ctx.fillText(linha, bx + 4, yy); yy += 9; linha = w; } else linha = tt; }
    if (linha) ctx.fillText(linha, bx + 4, yy);
  };
  if (n === 1 && ab > 0.6) {   // sozinho: balão do lado do piloto, como antes
    const bx = W * 0.48, bw = W * 0.49, by = cy - hB * 0.38, bh = hB * 0.62;
    ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, bw, bh, 4) : ctx.rect(bx, by, bw, bh); ctx.fill();
    ctx.beginPath(); ctx.moveTo(bx, by + bh * 0.55); ctx.lineTo(bx - 7, by + bh * 0.7); ctx.lineTo(bx, by + bh * 0.75); ctx.fill();
    escreve(bx, by, bw);
  }
  ctx.restore();
  ctx.strokeStyle = '#ff8a2a'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, cy - hB / 2 + sk); ctx.lineTo(W, cy - hB / 2 - sk); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, cy + hB / 2 + sk); ctx.lineTo(W, cy + hB / 2 - sk); ctx.stroke();
  if (n > 1 && ab > 0.6) {   // em grupo: balão embaixo da fenda, com a ponta apontando pra quem fala
    const bw = W * 0.86, bx = (W - bw) / 2, by = cy + hB / 2 + sk + 8, bh = 24, sx = wPan * (j + 0.5);
    ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, bw, bh, 4) : ctx.rect(bx, by, bw, bh); ctx.fill();
    ctx.beginPath(); ctx.moveTo(clamp(sx - 5, bx + 4, bx + bw - 14), by); ctx.lineTo(sx, by - 8 - sk * 0.5); ctx.lineTo(clamp(sx + 5, bx + 10, bx + bw - 4), by); ctx.fill();
    escreve(bx, by, bw);
  }
  ctx.restore();
}
// ---------- cenas do cockpit (cabine.js): qual está passando agora, desenho, fala, sons e o botão de pular ----------
function cenaAgora(t) {
  const K = J && J.cam; if (!K || !K.on || !K.cab || J.treino || K.tIni == null) return null; const TP = PS.tempos();
  if (K.tFim != null && t >= K.tFim) { const a = t - K.tFim; return !K.curta && a < TP.sai ? { tipo: 'sai', a, dur: TP.sai } : null; }
  const a = t - K.tIni; return a >= 0 && a < TP.entra ? { tipo: 'entra', a, dur: TP.entra } : null;
}
// pedaço do mapa (visto de cima, pequeno) que vira o chão borrado no fundo da cabine
function mapaFundo(t0) {
  try { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), k0 = Math.floor((rolagem(t0) + H) / CH); for (let i = 0; i < 2; i++) { const p = A.gerarPedacoHD(k0 + i, J.cena.semente, J.cena.tema, W, CH, MARG, 0.75); x.drawImage(p.c, 0, 128 * (1 - i), 256, 128); } return c; } catch (e) { console.warn('mapa do fundo', e); return null; }
}
const cobre = C => Math.min(1, C.a / 0.20, (C.dur - C.a) / 0.28);   // quanto a cena tapa o jogo (entra e sai com um corte rápido)
function desenharCena(C_, tempo, alfa) {
  const { tipo, a } = C_, K = J.cam, ch = chefeDoRoteiro(); if (!CB.desenhar(ctx, tipo, a, tempo, W, H, Math.min(QT, 2.6), alfa)) return;
  const [modo, u] = CB.trecho(tipo, a), s = K.sons || (K.sons = {}), toca = (k, som_, f) => { if (!s[tipo + k]) { s[tipo + k] = 1; som(som_, f); } };
  if (SN.pronto()) sonsDaCena(tipo, modo, u, s);
  else if (modo === 'mergulho') toca('m', 'mergulho'); else if (modo === 'aperto') { toca('a', 'mergulho', 0.7); if (u > 1.05) toca('r', 'raspa'); if (u > 2.4) toca('b', 'boom', 1.4); } else if (modo === 'subida') toca('s', 'subida');
  // faixas pretas de cinema
  const fx = H * 0.045 * Math.min(1, a / 0.4, (C_.dur - a) / 0.3); ctx.save(); ctx.globalAlpha = alfa; ctx.fillStyle = '#07060f'; ctx.fillRect(0, 0, W, fx); ctx.fillRect(0, H - fx, W, fx);
  const f = CB.fala(tipo, a), pil = pilotosDaFenda(), n = pil.length;
  if (n > 1 && (modo === 'fala' || modo === 'mergulho' || modo === 'alivio')) for (let i = 0; i < n; i++) { const y0 = H * i / n, h = H / n; if (f && f.i !== i) { ctx.fillStyle = 'rgba(7,6,15,.34)'; ctx.fillRect(0, y0, W, h); } if (i) { ctx.fillStyle = '#07060f'; ctx.fillRect(0, y0 - 0.9, W, 1.8); } ctx.font = '700 7px Chakra, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.strokeStyle = '#16142a'; const Y = Math.max(y0 + 5, fx + 4); ctx.strokeText(pil[i].nome, 6, Y); ctx.fillStyle = f && f.i === i ? '#ffd27a' : '#fbe3bf'; ctx.fillText(pil[i].nome, 6, Y); }
  if (f) {
    const L = FALA[tipo][ch.chefe || 'fortaleza'] || [''], frase = f.uau ? 'Uau! Foi por pouco!' : (L[f.i % L.length] || '').replace('{p}', pil[(f.i + n - 1) % n].nome).replace('{a}', n > 1 ? ', amigos' : '');
    toca('f' + f.i + (f.uau ? 'u' : ''), 'radio'); const txt = frase.slice(0, Math.max(0, Math.floor((f.a - 0.12) * 44))); if (txt) {
      ctx.font = '700 10px Chakra, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; const bw = W * 0.88, quebra = q => { const o = []; let l = ''; for (const w of q.split(' ')) { const t2 = l ? l + ' ' + w : w; if (ctx.measureText(t2).width > bw - 18) { o.push(l); l = w; } else l = t2; } if (l) o.push(l); return o; }, todas = quebra(frase), ls = quebra(txt);
      const bh = 10 + todas.length * 12, base = n > 1 ? H * (f.i + 1) / n - 5 : H * 0.90, bx = (W - bw) / 2, by = Math.min(base, H - fx - 4) - bh, e = Math.min(1, f.a / 0.14); ctx.globalAlpha = alfa * e;
      ctx.fillStyle = '#16142a'; ctx.beginPath(); ctx.moveTo(bx + 6, by - 1.5); ctx.lineTo(bx + bw + 1.5, by - 1.5); ctx.lineTo(bx + bw - 4, by + bh + 1.5); ctx.lineTo(bx - 1.5, by + bh + 1.5); ctx.fill(); ctx.fillStyle = '#fbf1dc'; ctx.beginPath(); ctx.moveTo(bx + 7, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw - 5.5, by + bh); ctx.lineTo(bx, by + bh); ctx.fill(); ctx.beginPath(); ctx.moveTo(W / 2 - 6, by + 0.5); ctx.lineTo(W / 2 + 1, by - 7); ctx.lineTo(W / 2 + 6, by + 0.5); ctx.fill();
      ctx.fillStyle = '#1c1830'; ls.forEach((l, i) => ctx.fillText(l, bx + 10, by + 11 + i * 12)); }
  }
  ctx.restore();
}
// sons gravados: o motor acompanha o voo (dentro da cabine é abafado; na câmera lenta ele desacelera junto) e o resto tem hora marcada em sons.js
let patAnt = 0;
function sonsDaCena(tipo, modo, u, feitos) {
  if (!somLigado || J.pausa) { patAnt = CB.patadas.n; return; } const a = audio(); if (!a) return;
  const v = CB.voo(modo, u), lenta = modo === 'aperto' && u > 1.05 && u < 2.33, fora = modo === 'aperto' || modo === 'subida', sobe = modo === 'subida' ? Math.sin(Math.PI * clamp(u / 3, 0, 1)) : 0, desce = modo === 'mergulho' ? clamp((u - 0.4) / 1.5, 0, 1) : 0;
  const some = modo === 'aperto' && u > 2.6 ? clamp((u - 2.6) / 0.6, 0, 1) : 0;   // a nave passou pela câmera e foi embora
  SN.ronco(a, (fora ? 0.44 : 0.36 + 0.10 * desce) * (lenta ? 0.7 : 1) * (1 - 0.35 * Math.min(1, v.nev)) * (1 - 0.85 * some), lenta ? 0.55 : 0.9 + 0.5 * desce + 0.45 * sobe + (modo === 'aperto' ? 0.35 * (1 - some) : 0), lenta ? 900 : fora ? 5200 : 1300 + 1800 * desce);
  SN.deixas(a, feitos, tipo, modo, u);
  if (CB.patadas.n !== patAnt) { patAnt = CB.patadas.n; SN.tocar(a, 'chaveiro', 0.35, 0.95 + Math.random() * 0.25); }
}
// pular a cena (só sozinho): adianta o relógio da etapa até o fim dela
$('btnPular').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!J || J.online || J.pausa) return; const C_ = cenaAgora(tempoEtapa()); if (C_ && C_.dur - C_.a > 0.5) SN.parar(AC, true); if (C_ && C_.dur - C_.a > 0.5) J.inicio -= (C_.dur - C_.a - 0.30) * 1000; });
let cenaNaTela = false;
function marcarCena(on) { if (on === cenaNaTela) return; cenaNaTela = on; document.body.classList.toggle('cena', on); $('btnPular').hidden = !on || !J || J.online; if (!on) SN.parar(AC, false); }

// o que a cena 3D precisa saber neste instante
function cenaPS(t, tempo) {
  const K = J.cam, ch = chefeDoRoteiro(), p = J.p, agora = agoraMs();
  const tau = t - ch.t0, tipo = ch.chefe || 'fortaleza';
  if (ch.x == null) [ch.x, ch.y] = pos(ch, tau);
  const naves = [];
  for (const uid of J.ids) {
    const kit = kitDe(uid);
    if (uid === J.eu) {
      const girando = agora < p.giroAte;
      naves.push({ uid, eu: true, kit, x: p.x, y: p.y, h: p.h || 0, vivo: p.vivo, pisca: !girando && agora < p.inv && Math.floor(tempo * 14) % 2, bank: p.bank, giro: girando ? Math.max(0.001, 1 - (p.giroAte - agora) / (p.giroAte - p.giroIni)) : 0, giroDir: p.giroDir, mn: p.giroTipo, escudo: p.escudo });
    } else {
      const r = J.rem[uid]; if (!r) continue;
      const durR = (LJ.MANOBRAS[r.mn] || LJ.MANOBRAS.giro).dur, gp = r.g && r.giroIni ? clamp((performance.now() - r.giroIni) / durR, 0, 1) : 1;
      naves.push({ uid, kit, nome: ((M.players[uid] || {}).name || '').slice(0, 10), x: r.x, y: r.y, h: r.h || 0, vivo: !!r.v, bank: r.bank, giro: gp < 1 ? Math.max(0.001, gp) : 0, giroDir: r.giroDir, mn: r.mn, escudo: r.es });
    }
  }
  const ajudantes = [];
  for (const e of ativos(t)) if (e.tipo !== 'chefe' && e.x != null && !(e.doChefe && J.mortos.has(e.doChefe)) && e.y > -30 && e.y < H + 20) ajudantes.push({ e, x: e.x, y: e.y, tipo: e.tipo });
  return {
    t, tFim: K.tFim, k: K.k, tempo, semente: J.semente, etapa: J.etapa, maeAberta: CF.maeAberta,
    chefe: { e: ch, tipo, x: ch.x, y: ch.y, tau, morto: J.mortos.has(ch.id) || !!J.chefeMorto, aberta: tipo === 'mae' && CF.maeAberta(tau), gomos: tipo === 'serpente' ? CF.gomos(tau, W, H) : null },
    clima: J.climaTipo ? J.fc || 0 : 0,
    eu: { x: p.x, h: p.h || 0, vivo: p.vivo, inv: agora < p.inv, reflexo: agora < p.giroAte && p.giroTipo === 'reflexo' },
    naves, ajudantes,
    itens: [...J.itens.values()].map(it => ({ x: it.x, y: it.y, img: SPR.itens[corItem(it)] })).filter(i => i.img),
    raios: J.climaTipo === 'tempestade' && J.fc > 0 ? CL.raios(J.climaTipo, t, J.semente, J.fc, W, H) : [],
  };
}

// =====================================================================
//                            LAÇO DO JOGO
// =====================================================================
let ultQuadro = performance.now();
// contador de quadros por segundo na tela: abra o jogo com ?fps=1 (mostra "· 3D" durante a perseguição)
const FPS = PARAMS.get('fps') === '1' ? Object.assign(document.createElement('div'), { id: 'fps' }) : null;
if (FPS) { Object.assign(FPS.style, { position: 'fixed', left: '6px', top: '6px', zIndex: 99, font: '12px monospace', color: '#fff', background: 'rgba(0,0,0,.55)', padding: '2px 6px', borderRadius: '4px', pointerEvents: 'none' }); document.body.appendChild(FPS); }
let fpsN = 0, fpsT0 = 0, fpsPior = 0, fpsUlt = 0;
function contarFps(agora) {
  if (fpsUlt) fpsPior = Math.max(fpsPior, agora - fpsUlt); fpsUlt = agora; fpsN++;
  if (!fpsT0) fpsT0 = agora;
  if (agora - fpsT0 >= 500) {
    const f = fpsN * 1000 / (agora - fpsT0);
    FPS.textContent = `${f.toFixed(0)} FPS · pior quadro ${fpsPior.toFixed(0)} ms${camLigada() ? ' · 3D' : ''}`;
    fpsN = 0; fpsT0 = agora; fpsPior = 0;
  }
}
function quadro(agora) {
  const dt = Math.min(0.05, (agora - ultQuadro) / 1000); ultQuadro = agora;
  // o próximo quadro é pedido ANTES: se algo der erro num quadro, o jogo segue em vez de congelar
  requestAnimationFrame(quadro);
  try {
    if (J && (fase === 'jogo' || fase === 'fimjogo')) { if (!J.pausa) atualizar(dt); desenharJogo(dt); }
    else desenharVitrine();
    if (FPS) contarFps(agora);
  } catch (e) { console.error(e); try { ctx.restore(); ctx.globalAlpha = 1; } catch {} }
}

function atualizar(dt) {
  if (J.treino) atualizarTreino(dt);
  const t = tempoEtapa(), S = rolagem(t), agora = agoraMs(), p = J.p;
  if (J.tUlt == null) J.tUlt = t;
  const t0 = J.tUlt; J.tUlt = t;

  // contagem
  const cont = $('contagem');
  if (t < 0) { cont.hidden = !!J.treino; cont.textContent = t < -3 ? '' : Math.ceil(-t); }
  else if (t < 1) { cont.hidden = false; cont.textContent = 'JÁ!'; }
  else cont.hidden = true;
  if (t >= 0 && !J.mostrouEtapa) { J.mostrouEtapa = true; banner(`ETAPA ${J.etapa}`, A.TEMAS[J.tema].nome, 2200); }
  // troca pra música do chefão quando ele chega, e volta pra da fase quando ele cai
  if (musicaQuer && musicaAgora() !== tocandoAgora) tocarMusica(true, true);
  if (t > DUR - 4.5 && !J.alertou) { J.alertou = true; const q = CF.chefeDaEtapa(J.etapa); banner('ALERTA: ' + CF.NOME[q].toUpperCase(), CF.DICA[q], 3800, true); som('alerta'); }
  // clima
  const fc = J.climaTipo ? CL.forca(t) : 0, [vento, ventoY] = fc ? CL.vento(J.climaTipo, t, fc, J.semente) : [0, 0];
  J.fc = fc;
  if (J.climaTipo && t > 7.5 && !J.avisouClima) { J.avisouClima = true; const c = CL.CLIMAS[J.climaTipo]; banner(c.nome + '!', c.dica, 3000); }
  if (J.climaTipo === 'tempestade') for (const r of CL.raios(J.climaTipo, t, J.semente, fc, W, H)) {
    if (r.aviso || r.u > 0.1 || J.raioVisto === r.id) continue;
    J.raioVisto = r.id; som('boom', 0.9); J.tremer = Math.max(J.tremer, 0.35);
    J.crateras.push({ wx: r.x, wy: rolagem(t) + H - r.y });
    if (p.vivo && agora > p.inv && Math.hypot(p.x - r.x, p.y - r.y) < 13) morrer();
    // o raio também acerta inimigos (só um celular conta, pra não somar dano repetido)
    if (J.euIdx === 0) for (const e of ativos(t)) if (e.x != null && e.tipo !== 'chefe' && Math.hypot(e.x - r.x, e.y - r.y) < 16) danificar(e, 30);
  }

  const CC = passoCamera(t);   // true durante o estágio de perseguição

  // meu avião
  if (p.vivo) {
    const k = J.teclas; let dx = 0, dy = 0;
    if (k.ArrowLeft || k.a) dx--; if (k.ArrowRight || k.d) dx++; if (k.ArrowUp || k.w) dy--; if (k.ArrowDown || k.s) dy++;
    const gelo = J.climaTipo === 'nevasca' && fc > 0.2;
    J.gelo = gelo;
    if (gelo && J.toques && J.toques.alvoX != null) { // no gelo o avião vai atrás do dedo, escorregando
      p.x += (J.toques.alvoX - p.x) * Math.min(1, dt * 3.2); p.y += (J.toques.alvoY - p.y) * Math.min(1, dt * 3.2);
    }
    if (gelo) { // no gelo o avião embala e demora pra parar
      p.vx = (p.vx || 0) + ((dx ? dx * 105 : 0) - (p.vx || 0)) * Math.min(1, dt * 2.2);
      p.vy = (p.vy || 0) + ((dy ? dy * 105 : 0) - (p.vy || 0)) * Math.min(1, dt * 2.2);
      p.x += p.vx * dt; p.y += p.vy * dt;
    } else if (dx || dy) { const n = Math.hypot(dx, dy); p.x += dx / n * 115 * dt; p.y += dy / n * 115 * dt; }
    if (dx) p.ultDir = dx;
    if (dx || dy) { p.ultDx = dx; p.ultDy = dy; }
    // vento empurra (e o dedo acompanha)
    if (vento || ventoY) { p.x += vento * dt; p.y += ventoY * dt; if (J.toques) { J.toques.px += vento * dt; J.toques.py += ventoY * dt; } }
    // manobras
    if (agora < p.giroAte) {
      const resto = (p.giroAte - agora) / (p.giroAte - p.giroIni || 1);
      let ddx = 0, ddy = 0;
      if (p.giroTipo === 'giro') ddx = p.giroDir * 170 * dt * resto;
      else if (p.giroTipo === 'turbo') { ddx = p.giroVx * 330 * dt * resto; ddy = p.giroVy * 330 * dt * resto; if (Math.random() < 0.7) J.part.push({ tipo: 'fantasma', x: p.x, y: p.y, vida: 0.22, max: 0.22 }); }
      p.x += ddx; p.y += ddy; if (J.toques) { J.toques.px += ddx; J.toques.py += ddy; }
    }
    p.x = clamp(p.x, 8, W - 8); p.y = clamp(p.y, 14, H - 12);
    if (CC) { // perseguição: mexer pra cima/baixo na tela vira subir/descer; a linha do avião fica parada
      const K = J.cam, dy = p.y - K.yFix;
      if (Math.abs(dy) < 30) p.h = clamp((p.h || 0) - dy * PS.CFG.KH, -1, 1);
      if (J.toques) { J.toques.py -= dy; if (J.toques.alvoY != null) J.toques.alvoY -= dy; }
      p.y = K.yFix;
      if (K.tFim != null && t >= K.tFim + PS.ESPERA_SAIDA) p.h *= Math.max(0, 1 - dt * 2.5);   // na volta da câmera, desce pra altura normal
    }
    p.bank = (p.bank || 0) + (clamp((p.x - (p.xAnt ?? p.x)) / Math.max(dt, 0.001) / 320, -0.35, 0.35) - (p.bank || 0)) * Math.min(1, dt * 10); p.xAnt = p.x;
    // alas (aviõezinhos ajudantes)
    if (agora < p.alaAte) {
      p.ala.forEach((a, i) => { const ox = i ? 16 : -16; a.x += (p.x + ox - a.x) * Math.min(1, dt * 9); a.y += (p.y + 6 - a.y) * Math.min(1, dt * 9); });
      p.cdAla -= dt;
      if (p.cdAla <= 0 && t >= 0) { p.cdAla = 0.2; p.ala.forEach(a => J.balas.push({ x: a.x, y: a.y - 4, vx: 0, vy: -300, tipo: 'l', dmg: 0.8 })); }
    }
    const atiraManobra = !(agora < p.giroAte && !LJ.MANOBRAS[p.giroTipo].atira);
    if ((t >= 0 || J.treino) && atiraManobra) { p.cd -= dt; if (p.cd <= 0) atirar(p, J.balas, false, p.x, p.y); }
    // mísseis de apoio
    if (BONUS.apoio && t >= 0) {
      p.apoioT -= dt;
      if (p.apoioT <= 0) { p.apoioT = 1.5; for (let i = 0; i < BONUS.apoio; i++) J.balas.push({ x: p.x + (i ? 8 : -8), y: p.y, vx: (i ? 1 : -1) * 70, vy: -60, tipo: 'm', dmg: 2.5 * BONUS.dano, vida: 2.4, guia: true, mult: 1 }); }
    }
    // rastro
    p.rastroT -= dt;
    if (p.rastroT <= 0) { p.rastroT = 0.035; soltarRastro(LJ.visual(HG).rastro, p.x, p.y); }
  } else if (!p.fora && agora - p.morteEm > 1600) renascer();
  else if (p.fora && J.ids.length > 1 && !J.online) {} // (só acontece online)

  const cenaOn = CC && cenaAgora(t); if (cenaOn) { p.inv = Math.max(p.inv, agora + 700); J.balasRem = []; }   // durante a cena ninguém atira nem se machuca
  if (CC) { const nb = J.balas.splice(0); if (p.vivo && !cenaOn) PS.atirar(nb, p.x, p.y, p.h || 0, true); }

  // aviões dos outros (vão deslizando até a última posição recebida)
  for (const uid of J.ids) {
    if (uid === J.eu) continue;
    const r = J.rem[uid]; if (!r) continue;
    const rx0 = r.x, n0 = J.balasRem.length;
    r.h = (r.h || 0) + ((r.th || 0) - (r.h || 0)) * Math.min(1, dt * 12);
    r.x += (r.tx - r.x) * Math.min(1, dt * 12); r.y += (r.ty - r.y) * Math.min(1, dt * 12);
    r.bank = (r.bank || 0) + (clamp((r.x - rx0) / Math.max(dt, 0.001) / 320, -0.35, 0.35) - (r.bank || 0)) * Math.min(1, dt * 10);
    if (r.v && t >= 0) { r.cd = (r.cd || 0) - dt; if (r.cd <= 0) atirar(r, J.balasRem, true, r.x, r.y); }
    if (r.v) { r.rastroT = (r.rastroT || 0) - dt; if (r.rastroT <= 0) { r.rastroT = 0.05; soltarRastro(visDe(uid).rastro, r.x, r.y); } }
    if (r.v && r.al && t >= 0) { r.cdAla = (r.cdAla || 0) - dt; if (r.cdAla <= 0) { r.cdAla = 0.2; [-16, 16].forEach(ox => J.balasRem.push({ x: r.x + ox, y: r.y + 2, vx: 0, vy: -300, tipo: 'l', dmg: 0 })); } }
    if (CC) { const nr = J.balasRem.splice(n0); if (!cenaOn) PS.atirar(nr, r.x, r.y, r.h, false); }
  }

  // inimigos no ar
  const vivos = ativos(t);
  const alvosTiro = [];
  for (const e of vivos) {
    if (e.doChefe && J.mortos.has(e.doChefe)) continue;
    const tau = t - e.t0, [x, y] = pos(e, tau);
    e.x = x; e.y = y; e.tau = tau;
    alvosTiro.push(e);
    const f = e.fogo;
    if (f && f.n && !CC && y > 4 && y < H * 0.72 && x > 0 && x < W) {   // na perseguição os inimigos não atiram
      const a0 = t0 - e.t0, a1 = tau;
      const k0 = Math.max(0, Math.floor((a0 - f.ini) / f.per) + 1), k1 = Math.min(f.n - 1, Math.floor((a1 - f.ini) / f.per));
      for (let k = k0; k <= k1; k++) if (f.ini + k * f.per > a0) dispararInimigo(e, x, y + 4, k, t);
    }
    // trombou em mim
    const especial = e.tipo === 'chefe' && e.chefe !== 'fortaleza';
    if (p.vivo && agora > p.inv && !(CC && e.tipo === 'chefe') && (especial ? CF.toca(e.chefe, e, p.x, p.y, tau, W, H) : Math.hypot(p.x - x, p.y - y) < e.r * 0.7 + 3)) { morrer(); if (e.tipo !== 'chefe') danificar(e, 99); }
  }
  // inimigos no chão
  for (const g of J.chao.values()) {
    g.x = g.wx + (g.tipo === 'barco' ? Math.sin(t * 0.4 + g.ph) * 10 : 0);
    g.y = telaY(g.wy, S);
    if (g.y > H + 30) { J.chao.delete(g.id); continue; }
    if (g.y < -12 || J.mortos.has(g.id)) continue;
    alvosTiro.push(g);
    if (!CC && g.y > 8 && g.y < H * 0.7) {   // inimigos de chão ficam parados durante a perseguição
      const k0 = Math.floor((t0 - g.ph) / g.per), k1 = Math.floor((t - g.ph) / g.per);
      if (k1 > k0 && t > 0) { J.deChao = true; dispararInimigo({ id: g.id, fogo: { p: 'mira' } }, g.x, g.y, k1, t); J.deChao = false; }
    }
  }

  // meus tiros
  const moveBalas = (lista, colide) => {
    for (let i = lista.length - 1; i >= 0; i--) {
      const b = lista[i];
      if (b.tipo === 'm') {
        b.vida -= dt;
        if (b.guia) {
          let melhor = null, md = 1e9;
          for (const e of alvosTiro) { const d = Math.hypot(e.x - b.x, e.y - b.y); if (d < md && e.y > -5) { md = d; melhor = e; } }
          const vel = Math.min(220, Math.hypot(b.vx, b.vy) + 260 * dt);
          let a = Math.atan2(b.vy, b.vx);
          if (melhor) { const want = Math.atan2(melhor.y - b.y, melhor.x - b.x); let da = want - a; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; a += clamp(da, -6 * dt, 6 * dt); }
          else a += clamp(-Math.PI / 2 - a, -3 * dt, 3 * dt);
          b.vx = Math.cos(a) * vel; b.vy = Math.sin(a) * vel;
        } else { b.vy -= 200 * dt; b.vx *= 0.96; }
        if (Math.random() < 0.5) J.part.push({ tipo: 'p', x: b.x, y: b.y + 3, vx: 0, vy: 10, vida: 0.3, max: 0.3, cor: '#9aa3b4' });
      }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y < -16 || b.y > H + 10 || b.x < -10 || b.x > W + 10 || (b.vida != null && b.vida <= 0)) { lista.splice(i, 1); continue; }
      if (!colide) continue;
      for (const e of alvosTiro) {
        if (J.mortos.has(e.id)) continue;
        if (e.tipo === 'chefe' && e.chefe !== 'fortaleza') {
          const m = CF.acerto(e.chefe, e, b.x, b.y, e.tau, W, H);
          if (m == null) continue;
          if (b.fura && b.fura.has(e.id)) continue;
          if (m > 0) danificar(e, b.dmg * m);
          J.part.push({ tipo: 'p', x: b.x, y: b.y, vx: (Math.random() - .5) * 50, vy: -25, vida: 0.15, max: 0.15, cor: m > 0.5 ? '#fff3a8' : '#9aa3b4' });
          if (b.fura && m > 0) b.fura.add(e.id); else { lista.splice(i, 1); break; }
          continue;
        }
        const rx = e.r + (b.larg || 1.5), ry = e.r + (b.tipo === 'z' ? 6 : 2);
        if (Math.abs(b.x - e.x) < rx && Math.abs(b.y - e.y) < ry) {
          if (b.fura) { if (b.fura.has(e.id)) continue; b.fura.add(e.id); danificar(e, b.dmg); }
          else { danificar(e, b.dmg); lista.splice(i, 1); J.part.push({ tipo: 'p', x: b.x, y: b.y, vx: (Math.random() - .5) * 40, vy: -20, vida: 0.15, max: 0.15, cor: '#fff3a8' }); break; }
        }
      }
    }
  };
  moveBalas(J.balas, true);
  moveBalas(J.balasRem, false);
  if (CC) PS.atualizar(dt, cenaPS(t, performance.now() / 1000), { danificar, som, acertouMe: () => { if (p.vivo && agoraMs() > p.inv) morrer(); } });

  // quem morreu (pelo dano somado de todo mundo)
  for (const e of alvosTiro) if (!J.mortos.has(e.id) && vidaDe(e) <= 0) matar(e, e.x, e.y);

  // tiros dos inimigos
  for (let i = J.balasInim.length - 1; i >= 0; i--) {
    const b = J.balasInim[i];
    andarBala(b, dt); b.x += vento * 0.5 * dt; b.y += ventoY * 0.35 * dt;
    if (p.vivo && p.giroTipo === 'reflexo' && agora < p.giroAte && Math.hypot(b.x - p.x, b.y - p.y) < 21) {
      J.balasInim.splice(i, 1);
      J.balas.push({ x: b.x, y: b.y, vx: -b.vx * 2.2, vy: -Math.abs(b.vy) * 2.2 - 80, tipo: 'l', dmg: 2 * BONUS.dano, mult: 1 });
      J.part.push({ tipo: 'p', x: b.x, y: b.y, vx: 0, vy: -20, vida: 0.2, max: 0.2, cor: '#7fe3ff' });
      continue;
    }
    if (b.x < -8 || b.x > W + 8 || b.y < -8 || b.y > H + 8) { J.balasInim.splice(i, 1); continue; }
    if (p.vivo && agora > p.inv && Math.abs(b.x - p.x) < 3.2 && Math.abs(b.y - (p.y + 1)) < 3.2) { J.balasInim.splice(i, 1); morrer(); }
  }

  // itens
  for (const it of J.itens.values()) {
    const idade = (agora - it.nasceu) / 1000;
    it.x += it.vx * dt; it.y += it.vy * dt;
    if (BONUS.ima && p.vivo) { const d = Math.hypot(p.x - it.x, p.y - it.y); if (d < 75) { it.x += (p.x - it.x) / d * 110 * dt; it.y += (p.y - it.y) / d * 110 * dt; } }
    if (idade < 12) { if (it.x < 8 || it.x > W - 8) it.vx *= -1; if (it.y > H - 30 && it.vy > 0) it.vy *= -1; if (it.y < 30 && it.vy < 0) it.vy *= -1; }
    if (it.y > H + 20 || it.x < -20 || it.x > W + 20) { J.itens.delete(it.id); continue; }
    if (p.vivo && Math.hypot(it.x - p.x, it.y - p.y) < 11) pegar(it);
  }

  // partículas
  for (let i = J.part.length - 1; i >= 0; i--) {
    const q = J.part[i]; q.vida -= dt;
    if (q.vida <= 0) { J.part.splice(i, 1); continue; }
    if (q.tipo === 'p' || q.tipo === 'rastro') { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.97; }
    else if (q.tipo === 'exp') q.y += q.vy * dt;
    else if (q.tipo === 'txt') q.y -= 18 * dt;
    else if (q.tipo === 'fantasma') q.y += VEL * dt;
  }
  for (let i = J.ondas.length - 1; i >= 0; i--) { const o = J.ondas[i]; o.vida -= dt; o.r += 240 * dt; if (o.vida <= 0) J.ondas.splice(i, 1); }
  J.tremer = Math.max(0, J.tremer - dt);
  J.fade = Math.max(0, J.fade - dt * 1.5);

  // rede
  if (J.online) {
    J.envT -= dt; J.danoT -= dt;
    if (J.envT <= 0) {
      J.envT = 0.1;
      rede.enviarEstado(M.code, { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, v: p.vivo ? 1 : 0, vi: p.vidas, pts: p.pts, a: ARMAS.indexOf(p.arma), n: p.nivel, bo: p.bombaN, k: p.kills, e: J.etapa, es: p.escudo ? 1 : 0, al: agora < p.alaAte ? 1 : 0, fu: agora < p.furiaAte ? 1 : 0, g: agora < p.giroAte ? 1 : 0, gd: p.giroDir, mn: p.giroTipo, ...(CC ? { h: Math.round((p.h || 0) * 100) / 100 } : {}) }).catch(() => {});
    }
    if (J.danoT <= 0 && Object.keys(J.danoPend).length) { J.danoT = 0.15; rede.enviarDano(M.code, J.danoPend).catch(() => {}); J.danoPend = {}; }
  }

  // fim de jogo: ninguém mais no ar
  if (!J.fim) {
    const euFora = p.fora;
    const outrosFora = J.ids.every(uid => uid === J.eu || !J.rem[uid] || (J.rem[uid].vi <= 0 && !J.rem[uid].v) || (M.players[uid] && M.players[uid].online === false));
    if (euFora && outrosFora && agora - p.morteEm > 1800 && !J.chefeMorto) terminar();
  }

  J.hudT -= dt; if (J.hudT <= 0) { J.hudT = 0.2; atualizarHud(); }
  const cdG = clamp((p.giroCd - agora) / 2200, 0, 1);
  if (Math.abs((J.cdGVisto ?? -1) - cdG) > 0.04 || (cdG === 0 && J.cdGVisto !== 0)) { J.cdGVisto = cdG; $('btnGiro').style.setProperty('--cd', (cdG * 100).toFixed(0) + '%'); $('btnGiro').classList.toggle('pronto', cdG === 0); }
}

function desenharJogo(dt) {
  const t = tempoEtapa(), C_ = cenaAgora(t), tempo = performance.now() / 1000; marcarCena(!!C_);
  const k = C_ ? cobre(C_) : 0;
  if (k >= 1) { nitidezDaTela(); J.nCena = (J.nCena || 0) + 1; if (C_.tipo === 'entra' && C_.a > 0.5 && C_.a < 1.6 && J.nCena % 5 === 0) PS.desenhar(ctx, cenaPS(t, tempo), 0.004);   // vai montando o cenário da perseguição por trás
    desenharCena(C_, tempo, 1); return; }
  desenharJogo0(dt); if (C_ && k > 0) desenharCena(C_, tempo, k);
}
function desenharJogo0(dt) {
  nitidezDaTela();
  const t = tempoEtapa(), S = rolagem(t), agora = agoraMs(), tempo = performance.now() / 1000, ALT = C.CAM.ALT;
  ctx.save();
  if (J.tremer > 0) ctx.translate((Math.random() - 0.5) * 4 * J.tremer * 4, (Math.random() - 0.5) * 4 * J.tremer * 4);
  // perseguição: cA = quanto da imagem 3D cobre a tela (0 = visão normal, 1 = só a cena 3D)
  const CK = camLigada() ? J.cam : null, cA = CK ? clamp(CK.k / 0.35, 0, 1) : 0;
  const vivos = ativos(t), p = J.p;
  if (cA < 1 && cimaHD() && desenharCima(t, S, tempo, dt, vivos)) {} else
  if (cA < 1) {   // mundo 2D (fica de fora quando a cena 3D cobre a tela toda)
  desenharChao(J.cena, S, tempo);
  const nuvs = nuvensDaCena(J.cena, S), [, , yTopo] = faixaVisivel(S);
  NV.desenharSombras(ctx, nuvs, telaY, S);
  // crateras
  for (const c of J.crateras) { const y = telaY(c.wy, S); if (y > yTopo && y < H + 10) noPlano(c.wx, y, 0, () => desenhar(SPR.cratera, c.wx, y)); }
  // chão: tanques e barcos
  for (const g of J.chao.values()) {
    if (J.mortos.has(g.id) || g.y == null || g.y < yTopo || g.y > H + 14) continue;
    noPlano(g.x, g.y, 0, () => {
      const k = SPR.ini[g.tipo], fl = J.flash[g.id] > performance.now(), modo = fl ? 'flash' : 'img';
      if (g.tipo === 'barco') {
        ctx.fillStyle = '#d8f3ff';
        for (let i = 0; i < 6; i++) if (A.hash2(i, Math.floor(tempo * 6), g.wx) > 0.4) ctx.fillRect(Math.round(g.x - 2 + (i % 3) * 2 - (i > 2 ? 1 : 0) * (i - 3)), Math.round(g.y - 12 - i * 2), 1, 1);
        if (desenharFolha('barco', g.x, g.y, Math.PI, modo)) return;
        desenhar(fl ? k.flash : k.img, g.x, g.y, Math.PI);
      } else if (FOLHA.torre && FOLHA.tanq && FOLHA.canhao) {
        // canhão antiaéreo: ora em cima de um tanque, ora numa base de sacos de areia; a torre gira e mira em quem estiver perto
        const [tx, ty] = alvoPara(g.id, 0), base = A.hash2(Math.floor(g.wx), Math.floor(g.wy), 11) < 0.45;
        if (base) desenharFolha('canhao', g.x, g.y, 0, modo); else desenharFolha('tanq', g.x, g.y, g.ang, modo);
        desenharFolha('torre', g.x, g.y - 1, anguloPara(g.x, g.y, tx, ty), modo);
        return;
      } else desenhar(fl ? k.flash : k.img, g.x, g.y, g.ang);
      const [tx, ty] = alvoPara(g.id, 0);
      ctx.fillStyle = '#14161c'; ctx.fillRect(Math.round(g.x - 2), Math.round(g.y - 2), 4, 4);
      ctx.fillStyle = g.tipo === 'barco' ? '#7a8294' : '#86955a'; ctx.fillRect(Math.round(g.x - 1), Math.round(g.y - 1), 2, 2);
      linhaPx(g.x, g.y, Math.atan2(ty - g.y, tx - g.x), 6, '#14161c');
    });
  }
  // objetos altos (palmeiras, faróis, pilares, prédios, vulcões...): com altura de verdade
  {
    const [wyA, wyB] = faixaVisivel(S), lista = [];
    for (let k = Math.floor(wyA / CH); k <= Math.floor(wyB / CH); k++) {
      const ped = J.cena.pedacos.get(k); if (!ped || !ped.props) continue;
      for (const pr of ped.props) { const y = telaY(ped.wy0 - pr.j, S); if (y > yTopo - 6 && y < H + 30) lista.push([pr, y]); }
    }
    lista.sort((p, q) => p[1] - q[1]);
    ctx.imageSmoothingEnabled = true;
    for (const [pr, y] of lista) A.sombraProp3D(ctx, pr, C.proj, pr.x, y, FY);
    for (const [pr, y] of lista) A.prop3D(ctx, pr, C.proj, pr.x, y, tempo, FY);
    ctx.imageSmoothingEnabled = false;
  }
  // cidade à noite: holofotes varrendo o chão
  if (A.TEMAS[J.tema].noite) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const hx = W / 2 + Math.sin(tempo * (0.35 + i * 0.13) + i * 2.1) * (W * 0.45), hy = H * 0.45 + Math.sin(tempo * (0.27 + i * 0.09) + i) * (H * 0.4);
      noPlano(hx, hy, 0, () => {
        const g = ctx.createRadialGradient(hx, hy, 2, hx, hy, 34);
        g.addColorStop(0, 'rgba(255,240,190,.32)'); g.addColorStop(1, 'rgba(255,240,190,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(hx, hy, 34, 26, 0, 0, Math.PI * 2); ctx.fill();
      });
    }
    ctx.restore();
  }
  // vulcão: brasas subindo
  if (A.TEMAS[J.tema].lava) {
    for (let i = 0; i < 26; i++) {
      const u = (tempo * 0.35 + A.hash2(i, 1, 9)) % 1, bx = A.hash2(i, Math.floor(tempo * 0.35 + A.hash2(i, 1, 9)), 3) * W, by = A.hash2(i, Math.floor(tempo * 0.35 + A.hash2(i, 1, 9)), 4) * H;
      const [X, Y, e] = C.proj(bx, by, u * 90);
      ctx.globalAlpha = 1 - u; ctx.fillStyle = u < 0.4 ? '#fff08a' : '#ff6a1a'; const s = (u > 0.6 ? 1.6 : 1) * e; ctx.fillRect(X, Y, s, s);
    }
    ctx.globalAlpha = 1;
  }
  // fumaça subindo das crateras novas
  for (const c of J.crateras) {
    const y = telaY(c.wy, S); if (y < yTopo || y > H + 10) continue;
    c.idade = (c.idade || 0) + dt;
    if (c.idade < 5) for (let i = 0; i < 4; i++) {
      const u = ((c.idade * 0.9 + i / 4) % 1), [sx, sy, e] = C.proj(c.wx + Math.sin(i + c.idade * 2) * 2, y, u * 26);
      const s = (2 + u * 6) * e; ctx.fillStyle = `rgba(60,60,70,${(1 - u) * 0.45 * (1 - c.idade / 5)})`; ctx.beginPath(); ctx.arc(sx, sy, s / 2, 0, 7); ctx.fill();
    }
  }
  // sombras de quem voa: pequenas, clarinhas e longe (eles voam alto)
  const sombraEm = (img, x, y, ang, k = 0.5) => noPlano(x + 7, y + 9, 0, () => { ctx.translate(x + 7, y + 9); ctx.scale(k, k); ctx.translate(-(x + 7), -(y + 9)); desenhar(img, x + 7, y + 9, ang); });
  ctx.globalAlpha = 0.2;
  for (const e of vivos) {
    if (e.x == null || (e.doChefe && J.mortos.has(e.doChefe))) continue;
    if (e.tipo === 'chefe' && e.chefe !== 'fortaleza') { noPlano(e.x + 7, e.y + 9, 0, () => { ctx.translate(e.x, e.y); ctx.scale(0.6, 0.6); ctx.translate(-e.x, -e.y); CF.sombra(ctx, e.chefe, e, t - e.t0, W, H); }); continue; }
    const k = SPR.ini[e.tipo === 'kami' ? 'caca' : e.tipo], an = angInim(e, t);
    if (FOLHA[e.tipo]) { noPlano(e.x + 7, e.y + 9, 0, () => { ctx.translate(e.x + 7, e.y + 9); ctx.scale(0.5, 0.5); ctx.translate(-(e.x + 7), -(e.y + 9)); desenharFolha(e.tipo, e.x + 7, e.y + 9, an, 'sombra'); }); continue; }
    sombraEm(k.sombra, e.x, e.y, an, e.tipo === 'chefe' ? 0.6 : 0.5);
  }
  for (const uid of J.ids) { const r = uid === J.eu ? (J.p.vivo ? J.p : null) : (J.rem[uid] && J.rem[uid].v ? J.rem[uid] : null); if (r) sombraEm(kitDe(uid).sombra, r.x, r.y, 0); }
  ctx.globalAlpha = 1;
  // itens
  for (const it of J.itens.values()) {
    const idade = (agora - it.nasceu) / 1000;
    if (idade > 11 && Math.floor(tempo * 8) % 2) continue;
    const iy = it.y + Math.sin(tempo * 5) * 1.5;
    noPlano(it.x, iy, ALT, () => desenhar(SPR.itens[corItem(it)], it.x, iy));
  }
  // inimigos no ar
  for (const e of vivos) {
    if (e.x == null || (e.doChefe && J.mortos.has(e.doChefe))) continue;
    noPlano(e.x, e.y, ALT, () => {
      if (e.tipo === 'chefe' && e.chefe !== 'fortaleza') { CF.desenhar(ctx, e.chefe, e, t - e.t0, tempo, J.flash[e.id] > performance.now(), W, H); return; }
      const k = SPR.ini[e.tipo === 'kami' ? 'caca' : e.tipo], fl = J.flash[e.id] > performance.now();
      if (e.tipo === 'chefe') {
        const rot = {}; [[-15, -1], [15, -1], [-5, -9], [5, -9]].forEach(([dx, dy], i) => { const [tx, ty] = alvoPara(e.id, i); rot['Torre' + i] = Math.PI / 2 - Math.atan2(ty - e.y - dy, tx - e.x - dx); });
        e.d3 = chefe3D('fortaleza', e.x, e.y, { flash: fl, tempo, rot });
        if (e.d3) return;
      }
      if (!(FOLHA[e.tipo] && desenharFolha(e.tipo, e.x, e.y, angInim(e, t), fl ? 'flash' : 'img'))) desenhar(fl ? k.flash : k.img, e.x, e.y, angInim(e, t));
      if (e.tipo === 'heli') { ctx.save(); ctx.translate(Math.round(e.x), Math.round(e.y - 1)); ctx.globalAlpha *= 0.14; ctx.fillStyle = '#dfe6ee'; ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill(); ctx.globalAlpha /= 0.14; ctx.rotate(tempo * 22); ctx.fillStyle = 'rgba(210,218,230,.8)'; ctx.fillRect(-15, 0, 30, 1); ctx.fillRect(0, -15, 1, 30); ctx.restore(); }
      if (e.tipo === 'chefe' && !e.d3) desenharChefe(e, t, tempo);
      if (e.tipo === 'kami' && t - e.t0 < 0.7 && Math.floor(tempo * 10) % 2) { ctx.fillStyle = '#ff3b6b'; ctx.fillRect(Math.round(e.x) - 1, Math.round(e.y) + 8, 2, 2); }
    });
  }
  // rastros e "fantasmas" do turbo
  for (const q of J.part) {
    if (q.tipo === 'rastro') {
      const a = q.vida / q.max;
      noPlano(q.x, q.y, ALT, () => {
        ctx.globalAlpha = a * (q.r === 'fumaca' ? 0.55 : 0.9); ctx.fillStyle = q.cor;
        if (q.r === 'fumaca') { const s = 2 + (1 - a) * 5; ctx.beginPath(); ctx.arc(q.x, q.y, s / 2, 0, 7); ctx.fill(); }
        else if (q.r === 'arcoiris') ctx.fillRect(q.x - 2, q.y, 5, 2);
        else if (q.r === 'coracoes') { const X = q.x, Y = q.y; ctx.fillRect(X - 1, Y, 1, 1); ctx.fillRect(X + 1, Y, 1, 1); ctx.fillRect(X - 1, Y + 1, 3, 1); ctx.fillRect(X, Y + 2, 1, 1); }
        else ctx.fillRect(q.x, q.y, 1, 1);
      });
    } else if (q.tipo === 'fantasma') noPlano(q.x, q.y, ALT, () => { ctx.globalAlpha = (q.vida / q.max) * 0.35; desenhar(kitDe(J.eu).img, q.x, q.y); });
  }
  ctx.globalAlpha = 1;
  // aviões da equipe
  for (const uid of J.ids) {
    if (uid === J.eu) continue;
    const r = J.rem[uid]; if (!r || !r.v) continue;
    const durR = (LJ.MANOBRAS[r.mn] || LJ.MANOBRAS.giro).dur;
    const gp = r.g && r.giroIni ? clamp((performance.now() - r.giroIni) / durR, 0, 1) : 1;
    noPlano(r.x, r.y, ALT, () => { ctx.globalAlpha = 0.85; desenharPiloto(uid, r.x, r.y, tempo, false, { escudo: r.es, ala: r.al ? [{ x: r.x - 16, y: r.y + 6 }, { x: r.x + 16, y: r.y + 6 }] : null, furia: r.fu, giro: gp < 1 ? Math.max(0.001, gp) : 0, giroDir: r.giroDir, mn: r.mn, bank: r.bank }); });
  }
  if (p.vivo) {
    const girando = agora < p.giroAte;
    const piscando = !girando && agora < p.inv && Math.floor(tempo * 14) % 2;
    if (!piscando) noPlano(p.x, p.y, ALT, () => desenharPiloto(J.eu, p.x, p.y, tempo, true, { escudo: p.escudo, ala: agora < p.alaAte ? p.ala : null, furia: agora < p.furiaAte, giro: girando ? Math.max(0.001, 1 - (p.giroAte - agora) / (p.giroAte - p.giroIni)) : 0, giroDir: p.giroDir, mn: p.giroTipo, bank: p.bank }));
  }
  // meus tiros e dos amigos: se o alvo à frente está no chão, o tiro desce até ele
  const alvosChao = [...J.chao.values()].filter(g => !J.mortos.has(g.id) && g.y != null && g.y > -20 && g.y < H);
  const zTiro = b => { let z = ALT; for (const g of alvosChao) { const d = b.y - g.y; if (d > -4 && d < 80 && Math.abs(g.x - b.x) < (g.r || 6) + 8) z = Math.min(z, ALT * clamp(d / 80, 0, 1)); } return z; };
  const desenhaBalas = (lista, alpha) => {
    if (lista.length < 120) for (const b of lista) brilhoTiro(b.x + 4, b.y + 5, 0, b.tipo === 'z' ? '#3fa8ff' : b.tipo === 'm' ? '#5dff8a' : '#ff9a2e', 13, 0.1 * alpha);
    for (const b of lista) { const zt = zTiro(b); ctx.globalAlpha = alpha; brilhoTiro(b.x, b.y, zt, b.tipo === 'z' ? '#3fa8ff' : b.tipo === 'm' ? '#5dff8a' : '#ff9a2e', b.tipo === 'z' ? 7 + (b.larg || 4) * 0.8 : b.tipo === 'm' ? 6.5 : 5.5, 0.8); noPlano(b.x, b.y, zt, () => {
      ctx.globalAlpha = alpha;
      if (b.tipo === 'l') { const a = Math.atan2(b.vx, -b.vy); desenhar(SPR.tiros.leque, b.x, b.y, Math.abs(a) > 0.05 ? a : 0); }
      else if (b.tipo === 'z') { ctx.fillStyle = '#2f9bff'; ctx.fillRect(b.x - b.larg / 2 - 1, b.y - 6, b.larg + 2, 12); ctx.fillStyle = '#dff4ff'; ctx.fillRect(b.x - b.larg / 2, b.y - 6, b.larg, 12); }
      else if (b.tipo === 'm') desenhar(SPR.tiros.missil, b.x, b.y, Math.atan2(b.vy, b.vx) + Math.PI / 2);
    }); }
    ctx.globalAlpha = 1;
  };
  desenhaBalas(J.balasRem, 0.55);
  desenhaBalas(J.balas, 1);
  // explosões e partículas
  for (const q of J.part) {
    if (q.tipo === 'exp') {
      const f = Math.min(SPR.exp.length - 1, Math.floor((1 - q.vida / q.max) * SPR.exp.length));
      const s = q.tam >= 2 ? 2 : 1, img = SPR.exp[f];
      noPlano(q.x, q.y, q.chao ? 0 : ALT, () => { ctx.imageSmoothingEnabled = true; ctx.drawImage(img, q.x - 16 * s, q.y - 16 * s, 32 * s, 32 * s); ctx.imageSmoothingEnabled = false; });
    } else if (q.tipo === 'p') { const [sx, sy, e] = C.proj(q.x, q.y, ALT); ctx.fillStyle = q.cor; ctx.fillRect(sx, sy, e, e); }
  }
  // nuvens (acima dos aviões; as baixas a gente atravessa)
  ctx.imageSmoothingEnabled = true;
  const dentro = NV.desenharNuvens(ctx, nuvs, telaY, S, tintaNuvem(J.cena), H, p.x, p.y);
  if (p.vivo) NV.veu(ctx, dentro, W, H, tempo);
  ctx.imageSmoothingEnabled = false;
  }
  if (cA > 0) PS.desenhar(ctx, cenaPS(t, tempo), cA);
  // clima por cima do mundo (na perseguição, o "buraco" da neblina fica onde o avião aparece na cena 3D)
  const [ppx, ppy] = cA > 0.5 ? PS.telaEu() : C.proj(p.x, p.y, ALT);
  if (J.climaTipo && J.fc > 0) CL.desenhar(ctx, J.climaTipo, t, J.fc, tempo, W, H, ppx, ppy, J.semente, VEL, cA > 0.5);
  luzesPorCima(t, tempo, cA);
  // tiros inimigos por cima de tudo (os que saem do chão vão subindo até a altura dos aviões)
  const nebl = (J.climaTipo === 'neblina' || J.climaTipo === 'areia' || J.climaTipo === 'cinzas') && J.fc > 0;
  const agoraP = performance.now();
  // clarões na boca dos canhões
  for (let i = J.claroes.length - 1; i >= 0; i--) {
    const c = J.claroes[i], f = (agoraP - c.t) / 140;
    if (f >= 1) { J.claroes.splice(i, 1); continue; }
    brilhoTiro(c.x, c.y, c.z, BALAS[c.k].cor, 9 * (1 - f * 0.4), (1 - f) * 0.9);
  }
  // luz que os tiros jogam no chão (bem fraquinha, larga)
  if (J.balasInim.length < 160) for (const b of J.balasInim) if (!b.zc) brilhoTiro(b.x + 4, b.y + 5, 0, BALAS[b.k || 'orbe'].cor, 15, 0.13);
  for (const b of J.balasInim) {
    const z = b.zc ? ALT * clamp((agoraP - b.zc) / 380, 0, 1) : ALT, B = BALAS[b.k || 'orbe'], idade = (agoraP - (b.nasc || 0)) / 1000;
    if (nebl) ctx.globalAlpha = CL.visibilidade(J.climaTipo, J.fc, Math.hypot(b.x - p.x, b.y - p.y));
    const pulso = 1 + 0.18 * Math.sin(idade * 18 + b.x);
    brilhoTiro(b.x, b.y, z, B.cor, B.luz * pulso, 0.85);
    noPlano(b.x, b.y, z, () => {
      const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true;
      const go = ctx.globalCompositeOperation;
      // rastro de luz atrás do tiro
      if (B.forma === 'agulha' || B.forma === 'plasma') {
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = B.cor; ctx.lineCap = 'round';
        const ga = ctx.globalAlpha; ctx.globalAlpha = ga * 0.45; ctx.lineWidth = B.forma === 'plasma' ? 2.5 : 1.6;
        ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.09, b.y - b.vy * 0.09); ctx.stroke(); ctx.globalAlpha = ga; ctx.globalCompositeOperation = go;
      }
      const hd = cimaHD(), im = hd ? T2.inimigo(B.forma, B.cor) : spriteBala(b.k || 'orbe'), t = B.tam * (B.forma === 'acido' ? pulso : 1) * (hd ? 2.0 : 1);
      ctx.save(); ctx.translate(b.x, b.y);
      if (B.forma === 'agulha') { ctx.rotate(Math.atan2(b.vy + (b.oy || 0), b.vx + (b.ox || 0)) + Math.PI / 2); hd ? ctx.drawImage(im, -t / 2, -t / 2, t, t) : ctx.drawImage(im, -t / 2, -t * 0.9, t, t * 1.8); }
      else { if (B.forma === 'plasma' || B.forma === 'losango') ctx.rotate(idade * (B.forma === 'plasma' ? 9 : 5)); ctx.drawImage(im, -t / 2, -t / 2, t, t); }
      ctx.restore(); ctx.imageSmoothingEnabled = sm;
    });
  }
  ctx.globalAlpha = 1;
  // ondas da bomba
  for (const o of J.ondas) {
    if (cA < 0.5) noPlano(o.x, o.y, ALT, () => {
      if (o.choque) { ctx.globalAlpha = o.vida * 1.6; ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(o.x, o.y, Math.max(0, o.r * 0.6), 0, Math.PI * 2); ctx.stroke(); return; }
      ctx.globalAlpha = Math.min(1, o.vida * 1.4);
      ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(o.x, o.y, Math.max(0, o.r), 0, Math.PI * 2); ctx.stroke();
      if (o.r > 3) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(o.x, o.y, o.r - 3, 0, Math.PI * 2); ctx.stroke(); }
    });
    if (!o.choque) { ctx.globalAlpha = Math.max(0, o.vida - 0.6) * 0.5; ctx.fillStyle = '#ff6a1a'; ctx.fillRect(0, 0, W, H); }
  }
  ctx.globalAlpha = 1;
  // textos flutuantes
  ctx.font = '8px Silkscreen, monospace'; ctx.textAlign = 'center';
  for (const q of J.part) if (q.tipo === 'txt') { const [sx, sy] = cA > 0.5 ? [PS.telaEu()[0], PS.telaEu()[1] - 16 - (q.max - q.vida) * 18] : C.proj(q.x, q.y, ALT); ctx.globalAlpha = Math.min(1, q.vida * 2); ctx.fillStyle = '#000'; ctx.fillText(q.s, sx + 0.5, sy + 0.5); ctx.fillStyle = '#ffd27a'; ctx.fillText(q.s, sx, sy); }
  ctx.globalAlpha = 1;
  // barra de vida do chefão
  const chefe = vivos.find(e => e.tipo === 'chefe');
  if (chefe) {
    if (cimaHD()) {
      const v = clamp(vidaDe(chefe) / chefe.hp, 0, 1), x0 = 36, x1 = W - 36, y = H - 9, P = (a, b, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(a + 2.5, y); ctx.lineTo(b + 2.5, y); ctx.lineTo(b, y + 4); ctx.lineTo(a, y + 4); ctx.fill(); };
      ctx.save(); ctx.fillStyle = '#16142a'; ctx.beginPath(); ctx.moveTo(x0 + 1.2, y - 1.2); ctx.lineTo(x1 + 4.6, y - 1.2); ctx.lineTo(x1 + 1, y + 5.2); ctx.lineTo(x0 - 2.4, y + 5.2); ctx.fill(); P(x0, x0 + (x1 - x0) * v, v < 0.5 ? '#ff4a3c' : '#ff7a2a'); ctx.fillStyle = '#ffffff55'; ctx.fillRect(x0 + 2.4, y + 0.3, (x1 - x0) * v, 0.8);
      ctx.font = '700 8px Chakra, monospace'; ctx.textAlign = 'center'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.strokeStyle = '#16142a'; const nm = CF.NOME[chefe.chefe || 'fortaleza'].toUpperCase(); ctx.strokeText(nm, W / 2, y - 4); ctx.fillStyle = '#fbe3bf'; ctx.fillText(nm, W / 2, y - 4); ctx.restore();
    } else {
    const v = clamp(vidaDe(chefe) / chefe.hp, 0, 1); ctx.fillStyle = '#14161c'; ctx.fillRect(30, H - 7, W - 60, 4); ctx.fillStyle = '#e8344e'; ctx.fillRect(31, H - 6, (W - 62) * v, 2);
    ctx.font = '8px Silkscreen, monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText(CF.NOME[chefe.chefe || 'fortaleza'].toUpperCase(), W / 2 + 0.5, H - 10.5); ctx.fillStyle = '#f3ead8'; ctx.fillText(CF.NOME[chefe.chefe || 'fortaleza'].toUpperCase(), W / 2, H - 11); }
  }
  ctx.restore();
  desenharFenda(t, tempo);
  if (J.fade > 0) { ctx.globalAlpha = J.fade; ctx.fillStyle = '#0b1226'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
}
// ---------- vista de cima em 3D: monta a lista do que existe agora, manda desenhar e põe tiros/itens por cima ----------
const telaFalsa = document.createElement('canvas').getContext('2d');
function angSuave(e, t) { if (e.tipo === 'chefe' || e.tipo === 'bomb' || e.tipo === 'heli') return 0; const u = t - e.t0, [x1, y1] = pos(e, u), [x2, y2] = pos(e, u + 0.08); return Math.atan2(x1 - x2, y2 - y1); }
function desenharCima(t, S, tempo, dt, vivos) {
  const p = J.p, agora = agoraMs(), ALT = C.CAM.ALT, pf = performance.now(), [wyA, wyB, topo] = faixaVisivel(S), voando = [], partes = [];
  for (const e of vivos) {
    if (e.x == null || (e.doChefe && J.mortos.has(e.doChefe))) continue; const fl = J.flash[e.id] > pf;
    if (e.tipo === 'chefe') {
      const rot = {}; if (!e.chefe || e.chefe === 'fortaleza') { [[-15, -1], [15, -1], [-5, -9], [5, -9]].forEach(([dx, dy], i) => { const [tx, ty] = alvoPara(e.id, i); rot['Torre' + i] = Math.PI / 2 - Math.atan2(ty - e.y - dy, tx - e.x - dx); }); partes.push({ parte: 'fortaleza', x: e.x, y: e.y, o: { flash: fl, rot } }); }
      else { CF.usar3D((parte, x, y, o) => { partes.push({ parte, x, y, o }); return true; }); CF.desenhar(telaFalsa, e.chefe, e, t - e.t0, tempo, fl, W, H); CF.usar3D(chefe3D); }
      continue;
    }
    if (e.y < topo - 20) continue; const a = angSuave(e, t), a2 = angSuave(e, t + 0.12); let d = Math.atan2(Math.sin(a2 - a), Math.cos(a2 - a)); voando.push({ tipo: e.tipo, x: e.x, y: e.y, ang: a, rola: clamp(d * 3 + Math.sin(a) * 0.25, -0.8, 0.8), flash: fl });
  }
  // chefão derrubado: despenca inteiro, em chamas
  if (partes.length) J.ultPartes = { L: partes.map(q => ({ ...q })), u: 0 }; else if (J.ultPartes) { const q = J.ultPartes; q.u += dt / 3.1; if (J.chefeMorto && q.u < 1) for (const a of q.L) partes.push({ ...a, y: a.y + q.u * q.u * 26, cai: Math.min(0.999, q.u) }); }
  J.quedas = (J.quedas || []).filter(q => (q.id += dt) < V3.QUEDA * 1.25 + V3.POSQUEDA);
  const chao = []; for (const g of J.chao.values()) { if (J.mortos.has(g.id) || g.y == null || g.y < topo || g.y > H + 14) continue; const [tx, ty] = alvoPara(g.id, 0); chao.push({ g, tipo: g.tipo, x: g.x, y: g.y, ang: g.ang, base: A.hash2(Math.floor(g.wx), Math.floor(g.wy), 11) < 0.45, mira: anguloPara(g.x, g.y, tx, ty), flash: J.flash[g.id] > pf }); }
  for (const c of J.crateras) c.idade = (c.idade || 0) + dt;
  const naves = []; for (const uid of J.ids) {
    if (uid === J.eu) { const gir = agora < p.giroAte; naves.push({ uid, eu: true, kit: kitDe(uid), x: p.x, y: p.y, vivo: p.vivo, pisca: !gir && agora < p.inv && Math.floor(tempo * 14) % 2, bank: p.bank, giro: gir ? Math.max(0.001, 1 - (p.giroAte - agora) / (p.giroAte - p.giroIni)) : 0, giroDir: p.giroDir, mn: p.giroTipo, escudo: p.escudo, ala: agora < p.alaAte ? p.ala : null, furia: agora < p.furiaAte }); continue; }
    const r = J.rem[uid]; if (!r || !r.v) continue; const dr = (LJ.MANOBRAS[r.mn] || LJ.MANOBRAS.giro).dur, gp = r.g && r.giroIni ? clamp((pf - r.giroIni) / dr, 0, 1) : 1; naves.push({ uid, kit: kitDe(uid), x: r.x, y: r.y, vivo: true, bank: r.bank, giro: gp < 1 ? Math.max(0.001, gp) : 0, giroDir: r.giroDir, mn: r.mn, escudo: r.es, ala: r.al ? [{ x: r.x - 16, y: r.y + 6 }, { x: r.x + 16, y: r.y + 6 }] : null, furia: r.fu });
  }
  const alvos = chao, zTiro = b => { let z = ALT; for (const g of alvos) { const d = b.y - g.y; if (d > -4 && d < 80 && Math.abs(g.x - b.x) < 15) z = Math.min(z, mistura(g.alt || 2, ALT, clamp(d / 80, 0, 1))); } return z; };
  const misseis = []; for (const L of [J.balasRem, J.balas]) for (const b of L) if (b.tipo === 'm') misseis.push({ x: b.x, y: b.y, z: ALT, vx: b.vx, vy: b.vy });
  const ok = V3.desenhar(ctx, { tema: J.cena.tema, semente: J.cena.semente, S, tempo, pedaco: k => chaoDe(J.cena, k), voando, chao, naves, partesChefe: partes, exps: J.part.filter(q => q.tipo === 'exp'), crateras: J.crateras, quedas: J.quedas, VEL, nuvens: nuvensDaCena(J.cena, S), eu: p.vivo ? p : { x: -999, y: -999 }, misseis });
  if (!ok) return false;
  const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true;
  const carimba = (im, x, y, z, w, h, ang = 0, a = 1) => { const [sx, sy, e] = C.proj(x, y, z); ctx.save(); ctx.globalAlpha *= a * (y < -10 ? clamp((y + 90) / 70, 0, 1) : 1); ctx.translate(sx, sy); ctx.scale(e, e * FY); if (ang) ctx.rotate(ang); ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore(); };
  // laser do Tufão e outros efeitos do chefão que não são peça 3D
  for (const e of vivos) if (e.tipo === 'chefe' && e.chefe && e.chefe !== 'fortaleza' && e.x != null) { if (e.chefe !== 'tufao') { CF.usar3D(() => true); noPlano(e.x, e.y, ALT, () => CF.desenhar(ctx, e.chefe, e, t - e.t0, tempo, false, W, H)); CF.usar3D(chefe3D); continue; }
    const l = CF.tufaoLaser(t - e.t0); if (!l) continue; const [x0, y0, k0] = C.proj(e.x, e.y + 19, ALT), [x1, y1, k1] = C.proj(e.x, H + 60, ALT), feixe = (r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x0 - r * k0, y0); ctx.lineTo(x0 + r * k0, y0); ctx.lineTo(x1 + r * k1, y1); ctx.lineTo(x1 - r * k1, y1); ctx.fill(); };
    if (l === 1) { if (Math.floor(tempo * 12) % 2) feixe(0.6, '#ff5a4a'); LZ.ponto(ctx, x0, y0, 9 + 3 * Math.sin(tempo * 30), '#ff5a4a', 0.9); }
    else { const p = 1 + 0.08 * Math.sin(tempo * 50); ctx.globalCompositeOperation = 'lighter'; feixe(11 * p, 'rgba(255,60,50,.22)'); feixe(8 * p, 'rgba(255,70,50,.35)'); ctx.globalCompositeOperation = 'source-over'; feixe(5.5, '#ff4a3c'); feixe(3.6 * p, '#ffb08a'); feixe(1.9, '#ffffff'); LZ.ponto(ctx, x0, y0, 17 * p, '#ff6a4a', 1); } }
  // itens
  for (const it of J.itens.values()) { const idade = (agora - it.nasceu) / 1000; if (idade > 11 && Math.floor(tempo * 8) % 2) continue; const I = A.ITENS[corItem(it)], q = 1 + Math.sin(tempo * 5) * 0.05, [sx, sy, e] = C.proj(it.x, it.y + Math.sin(tempo * 3) * 1.5, ALT); ctx.drawImage(T2.item(I), sx - 10 * e * q, sy - 10 * e * q, 20 * e * q, 20 * e * q); }
  // rastros
  for (const q of J.part) if (q.tipo === 'rastro') { const a = q.vida / q.max, [sx, sy, e] = C.proj(q.x, q.y, ALT); ctx.globalAlpha = a * (q.r === 'fumaca' ? 0.5 : 0.85); ctx.fillStyle = q.cor; ctx.beginPath(); ctx.arc(sx, sy, (q.r === 'fumaca' ? 1 + (1 - a) * 2.5 : q.r === 'arcoiris' ? 1.6 : 0.8) * e, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  // extras das naves: escudo, alas, fúria
  for (const n of naves) { if (!n.vivo) continue; const [sx, sy, e] = C.proj(n.x, n.y, ALT), cor = corHex(n.uid);
    if (n.ala) for (const a of n.ala) { const [ax, ay, k] = C.proj(a.x, a.y, ALT); LZ.ponto(ctx, ax, ay + 3 * k, 4 * k, '#ff9a3c', 0.8); ctx.fillStyle = '#16142a'; ctx.beginPath(); ctx.moveTo(ax, ay - 5 * k); ctx.lineTo(ax + 4.4 * k, ay + 3 * k); ctx.lineTo(ax - 4.4 * k, ay + 3 * k); ctx.fill(); ctx.fillStyle = cor; ctx.beginPath(); ctx.moveTo(ax, ay - 3.4 * k); ctx.lineTo(ax + 3 * k, ay + 2.1 * k); ctx.lineTo(ax - 3 * k, ay + 2.1 * k); ctx.fill(); }
    if (n.furia) for (let i = 0; i < 4; i++) LZ.ponto(ctx, sx + (A.hash2(i, Math.floor(tempo * 14), 3) - 0.5) * 16 * e, sy + (6 + A.hash2(i, Math.floor(tempo * 14), 5) * 9) * e, 3 * e, i % 2 ? '#ff3d7f' : '#ffb347', 0.8);
    if (n.escudo || (n.giro && n.mn === 'reflexo')) { const r = (n.mn === 'reflexo' && n.giro ? 18 : 12.5) * e, g = ctx.createRadialGradient(sx, sy, r * 0.55, sx, sy, r); g.addColorStop(0, 'rgba(90,220,255,0)'); g.addColorStop(0.85, 'rgba(90,220,255,.28)'); g.addColorStop(1, 'rgba(190,245,255,.85)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, r * (1 + 0.02 * Math.sin(tempo * 9)), 0, 7); ctx.fill(); }
  }
  // tiros nossos
  const balas = (L, a) => { for (const b of L) { if (b.tipo === 'm') { LZ.ponto(ctx, ...C.proj(b.x - b.vx * 0.02, b.y - b.vy * 0.02, ALT).slice(0, 2), 4.5, '#5dff8a', 0.8 * a); continue; } const z = zTiro(b); if (b.tipo === 'z') carimba(T2.laser(), b.x, b.y, z, 5 + b.larg * 2.3, 36, 0, a); else carimba(T2.leque(), b.x, b.y, z, 6.4, 13.5, Math.atan2(b.vx, -b.vy), a); } };
  balas(J.balasRem, 0.55); balas(J.balas, 1);
  // faíscas
  ctx.globalCompositeOperation = 'lighter'; for (const q of J.part) if (q.tipo === 'p') { const [sx, sy, e] = C.proj(q.x, q.y, ALT), a = clamp(q.vida / q.max * 1.6, 0, 1); ctx.globalAlpha = a; ctx.fillStyle = q.cor; ctx.beginPath(); ctx.arc(sx, sy, (0.5 + a * 0.45) * e, 0, 7); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = sm; return true;
}
const mistura = (a, b, k) => a + (b - a) * k;
function angInim(e, t) {
  if (e.tipo === 'chefe' || e.tipo === 'bomb' || e.tipo === 'heli') return 0;
  const tau = t - e.t0, [x1, y1] = pos(e, tau), [x2, y2] = pos(e, tau + 0.06);
  const a = Math.atan2(x1 - x2, y2 - y1);
  return Math.round(a / (Math.PI / 8)) * (Math.PI / 8);
}
// pisca-piscas das naves e brilho dos tiros, somados DEPOIS das nuvens, da noite e do clima: nada escurece eles
function luzesPorCima(t, tempo, cA) {
  if (cA > 0) PS.desenharLuzes(ctx, cenaPS(t, tempo), cA);
  if (cA >= 1) return;
  const ALT = C.CAM.ALT, p = J.p, agora = agoraMs(), ga = ctx.globalAlpha; ctx.globalAlpha = 1 - cA;
  // sem clima os tiros já brilham sozinhos; com clima (ou à noite) o brilho é refeito por cima
  const f = J.climaTipo ? J.fc || 0 : 0, aT = Math.max(A.TEMAS[J.tema].noite ? 0.3 : 0, f * 0.85);
  if (aT > 0.05) for (const [lista, k] of [[J.balasRem, 0.5], [J.balas, 1]]) for (const b of lista) {
    const [sx, sy, e] = C.proj(b.x, b.y, ALT), cor = b.tipo === 'z' ? '#3fa8ff' : b.tipo === 'm' ? '#5dff8a' : '#ff9a2e';
    LZ.ponto(ctx, sx, sy, (b.tipo === 'z' ? 5 + (b.larg || 4) * 0.8 : 5) * e, cor, aT * k);
  }
  J.ids.forEach((uid, i) => {
    const eu = uid === J.eu, r = eu ? p : J.rem[uid]; if (!r || !(eu ? p.vivo : r.v)) return;
    const girando = eu && agora < p.giroAte;
    if (eu && !girando && agora < p.inv && Math.floor(tempo * 14) % 2) return;   // piscando depois de renascer: as luzes piscam junto
    const k = kitDe(uid), larg = (k.m3d && N3.largura(k.m3d) || 7) * 21.6 / 10.4 * (k.tam3d || 1) / 2 * 0.9;
    const giro = girando && p.giroTipo === 'giro' ? (1 - (p.giroAte - agora) / (p.giroAte - p.giroIni)) * Math.PI * 2 * (p.giroDir || 1) : (r.bank || 0) * 1.3;
    const dx = Math.cos(giro) * larg, dz = Math.sin(giro) * larg, em = (x, y, z) => C.proj(r.x + x, r.y + y, ALT + z);
    LZ.nave(ctx, { esq: em(-dx, 2, dz), dir: em(dx, 2, -dz), cima: em(0, -1, 1), cauda: em(0, 9, 0) }, 3.4, tempo, i, 0.9);
  });
  ctx.globalAlpha = ga;
}
let ROT = null; // inclinação/giro da nave 3D no quadro atual
function desenharJato(uid, x, y, tempo, eu) {
  const k = kitDe(uid);
  if (k.m3d && N3.pronto(k.m3d)) {
    const r = ROT || {};
    N3.desenhar(ctx, k.m3d, x, y + (r.dy || 0), 21.6 * (r.esc || 1) * (k.tam3d || 1), { cor: k.cor, cor2: k.cor2, ...k.vis, roll: r.roll || 0, pitch: r.pitch || 0, tempo, fy: FY });
    if (eu && J && J.ids.length > 1) { ctx.fillStyle = k.cor; ctx.fillRect(Math.round(x) - 1, Math.round(y) + 9, 3, 1); }
    return;
  }
  // fogo da turbina
  const f = Math.floor(tempo * 20) % 2, cauda = Math.round(y) + Math.ceil(A.LH(k.img) / 2);
  if (!k.helice && !k.semFogo) {
    const g = k.fogoGrande ? 2 : 0;
    ctx.fillStyle = f ? '#ffb347' : '#fff08a'; ctx.fillRect(Math.round(x) - 1 - (g >> 1), cauda - 1, 3 + g, 2 + f + g);
    ctx.fillStyle = '#ff6a1a'; ctx.fillRect(Math.round(x), cauda + 1 + f + g, 1, 2 + g);
  }
  A.desenharAviao(ctx, k, x, y, tempo);
  if (eu && J.ids.length > 1) { ctx.fillStyle = k.cor; ctx.fillRect(Math.round(x) - 1, cauda + 5, 3, 1); }
}
// avião + extras: escudo, alas, fúria e o giro da esquiva
function desenharPiloto(uid, x, y, tempo, eu, ex) {
  const cor = corHex(uid);
  const k3 = kitDe(uid);
  if (k3.m3d && N3.pronto(k3.m3d)) {
    // nave 3D: inclina e gira de verdade em vez de achatar o desenho
    let roll = (ex.bank || 0) * 1.3, pitch = 0, esc = 1, dy = 0;
    if (ex.giro && ex.mn === 'looping') { const sobe = Math.sin(ex.giro * Math.PI); pitch = -ex.giro * Math.PI * 2; esc = 1 + sobe * 0.6; dy = -sobe * 6; }
    else if (ex.giro && (!ex.mn || ex.mn === 'giro')) roll = ex.giro * Math.PI * 2 * (ex.giroDir || 1);
    if (ex.furia) { ctx.fillStyle = Math.floor(tempo * 16) % 2 ? '#ff3d7f' : '#ffb347'; for (let i = 0; i < 3; i++) ctx.fillRect(x + (A.hash2(i, Math.floor(tempo * 12), 3) - 0.5) * 14, y + 6 + A.hash2(i, Math.floor(tempo * 12), 5) * 8, 1, 2); }
    if (ex.ala) ex.ala.forEach(a => { ctx.fillStyle = '#14161c'; ctx.fillRect(a.x - 3, a.y - 2, 7, 5); ctx.fillStyle = cor; ctx.fillRect(a.x - 2, a.y - 1, 5, 3); });
    const ga = ctx.globalAlpha;
    if (ex.giro && ex.mn === 'salto' && ex.giro < 0.25) ctx.globalAlpha = ga * 0.35;
    ROT = { roll, pitch, esc, dy }; desenharJato(uid, x, y, tempo, eu); ROT = null;
    ctx.globalAlpha = ga;
    if (ex.giro && ex.mn === 'reflexo') { const r = 18 + Math.sin(tempo * 30) * 1.5; ctx.strokeStyle = 'rgba(127,227,255,.95)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = 'rgba(127,227,255,.15)'; ctx.fill(); }
    if (ex.giro && ex.mn === 'turbo') { ctx.fillStyle = '#fff08a'; ctx.fillRect(x - 1, y + 12, 3, 6); ctx.fillStyle = '#ff6a1a'; ctx.fillRect(x, y + 18, 1, 4); }
    if (ex.escudo) { ctx.strokeStyle = Math.floor(tempo * 6) % 2 ? 'rgba(127,227,255,.9)' : 'rgba(191,243,255,.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.stroke(); }
    return;
  }
  if (ex.furia) { ctx.fillStyle = Math.floor(tempo * 16) % 2 ? '#ff3d7f' : '#ffb347'; for (let i = 0; i < 3; i++) ctx.fillRect(Math.round(x + (A.hash2(i, Math.floor(tempo * 12), 3) - 0.5) * 14), Math.round(y + 6 + A.hash2(i, Math.floor(tempo * 12), 5) * 8), 1, 2); }
  if (ex.ala) ex.ala.forEach(a => {
    ctx.fillStyle = '#14161c'; ctx.fillRect(Math.round(a.x - 3), Math.round(a.y - 2), 7, 5); ctx.fillRect(Math.round(a.x - 2), Math.round(a.y - 3), 5, 7);
    ctx.fillStyle = cor; ctx.fillRect(Math.round(a.x - 2), Math.round(a.y - 1), 5, 3); ctx.fillRect(Math.round(a.x - 1), Math.round(a.y - 2), 3, 5);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(a.x - 1), Math.round(a.y - 1), 1, 1);
  });
  if (ex.giro && ex.mn === 'looping') {
    // sobe (fica maior, sombra longe) e dá uma volta no ar
    const sobe = Math.sin(ex.giro * Math.PI), s = 1 + sobe * 0.8;
    ctx.save(); ctx.globalAlpha *= 0.3; ctx.translate(Math.round(x + 10 + sobe * 22), Math.round(y + 14 + sobe * 26)); ctx.scale(1 - sobe * 0.3, 1 - sobe * 0.3);
    const k = kitDe(uid); desenhar(k.sombra, 0, 0); ctx.restore();
    ctx.save(); ctx.translate(Math.round(x), Math.round(y - sobe * 6)); ctx.scale(s, s * Math.cos(ex.giro * Math.PI * 2)); desenharJato(uid, 0, 0, tempo, false); ctx.restore();
  } else if (ex.giro && ex.mn === 'reflexo') {
    desenharJato(uid, x, y, tempo, eu);
    const r = 18 + Math.sin(tempo * 30) * 1.5;
    ctx.strokeStyle = 'rgba(127,227,255,.95)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(Math.round(x) + 0.5, Math.round(y) + 0.5, r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(127,227,255,.15)'; ctx.fill();
  } else if (ex.giro && ex.mn === 'salto') {
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * (ex.giro < 0.25 ? 0.35 : 1); desenharJato(uid, x, y, tempo, eu); ctx.globalAlpha = ga;
    ctx.fillStyle = '#7fe3ff'; for (let i = 0; i < 4; i++) ctx.fillRect(Math.round(x + (A.hash2(i, Math.floor(tempo * 20), 1) - 0.5) * 20), Math.round(y + (A.hash2(i, Math.floor(tempo * 20), 2) - 0.5) * 20), 1, 1);
  } else if (ex.giro && ex.mn === 'turbo') {
    desenharJato(uid, x, y, tempo, eu);
    ctx.fillStyle = '#fff08a'; ctx.fillRect(Math.round(x) - 1, Math.round(y) + 10, 3, 6); ctx.fillStyle = '#ff6a1a'; ctx.fillRect(Math.round(x), Math.round(y) + 16, 1, 4);
  } else if (ex.giro) {
    const sx = Math.max(0.15, Math.abs(Math.cos(ex.giro * Math.PI * 2)));
    ctx.save(); const ga = ctx.globalAlpha;
    [2, 1].forEach(k => { ctx.globalAlpha = ga * 0.18 * k; ctx.save(); ctx.translate(Math.round(x - ex.giroDir * k * 7), Math.round(y)); ctx.scale(sx, 1); desenharJato(uid, 0, 0, tempo, false); ctx.restore(); });
    ctx.globalAlpha = ga; ctx.translate(Math.round(x), Math.round(y)); ctx.scale(sx, 1); desenharJato(uid, 0, 0, tempo, false); ctx.restore();
  } else if (ex.bank && Math.abs(ex.bank) > 0.03) {
    // inclinando na curva: a asa de dentro "abaixa" (fica mais estreita)
    ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(1 - Math.abs(ex.bank), 1); desenharJato(uid, 0, 0, tempo, eu); ctx.restore();
  } else desenharJato(uid, x, y, tempo, eu);
  if (ex.escudo) {
    ctx.strokeStyle = Math.floor(tempo * 6) % 2 ? 'rgba(127,227,255,.9)' : 'rgba(191,243,255,.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(Math.round(x) + 0.5, Math.round(y) + 0.5, 12, 0, Math.PI * 2); ctx.stroke();
  }
}
// chefões em 3D ao vivo: largura no jogo (unidades lógicas) de cada um
const CHEFE3D = { fortaleza: ['c_fortaleza', 54], tufao: ['c_tufao', 40], cabeca: ['c_serp_cabeca', 19], mae: ['c_mae', 64] };
function chefe3D(parte, x, y, o = {}) {
  if (parte === 'gomo') return desenharFolha('gomo', x, y, o.ang || 0);
  const c = CHEFE3D[parte]; if (!c || !N3.pronto(c[0])) return false;
  const larg = c[1] * 10.4 / (N3.largura(c[0]) || 10);
  const op = { tempo: o.tempo || 0, fy: FY, flash: o.flash, cam: 35 };
  if (parte === 'fortaleza' || parte === 'tufao') op.yaw = Math.PI;
  if (parte === 'cabeca') op.yaw = Math.PI - (o.ang || 0);
  if (parte === 'mae') { op.giro = o.giro; op.ocultar = o.aberta ? ['Escudo', 'Tampa'] : ['Nucleo']; }
  if (o.rot) op.rot = o.rot;
  return N3.desenhar(ctx, c[0], x, y, larg, op);
}
CF.usar3D(chefe3D);
function desenharChefe(e, t, tempo) {
  // 4 canhões que giram atrás do alvo + luzes piscando
  [[-15, -1], [15, -1], [-5, -9], [5, -9]].forEach(([dx, dy], i) => {
    const cx = e.x + dx, cy = e.y + dy, [tx, ty] = alvoPara(e.id, i);
    ctx.fillStyle = '#14161c'; ctx.fillRect(Math.round(cx - 3), Math.round(cy - 3), 6, 6);
    ctx.fillStyle = '#7a8294'; ctx.fillRect(Math.round(cx - 2), Math.round(cy - 2), 4, 4);
    linhaPx(cx, cy, Math.atan2(ty - cy, tx - cx), 7, '#14161c');
  });
  if (Math.floor(tempo * 3) % 2) { ctx.fillStyle = '#ff3b6b'; ctx.fillRect(Math.round(e.x - 23), Math.round(e.y - 5), 2, 2); ctx.fillRect(Math.round(e.x + 22), Math.round(e.y - 5), 2, 2); }
}

// ---------- vitrine dos menus ----------
function desenharVitrine() {
  const tempo = (performance.now() - VIT.t0) / 1000;
  const S = tempo * 30 + 200;
  desenharChao(VIT, S, tempo);
  const nuvs = nuvensDaCena(VIT, S);
  NV.desenharSombras(ctx, nuvs, telaY, S);
  if (SPR) {
    const x = W / 2 + Math.sin(tempo * 0.7) * 50, y = H * 0.72 + Math.sin(tempo * 1.3) * 10;
    const kv = meuKit();
    ctx.globalAlpha = 0.2; noPlano(x + 7, y + 9, 0, () => { ctx.translate(x + 7, y + 9); ctx.scale(0.5, 0.5); ctx.translate(-(x + 7), -(y + 9)); desenhar(kv.sombra, x + 7, y + 9); }); ctx.globalAlpha = 1;
    noPlano(x, y, C.CAM.ALT, () => {
      const f = Math.floor(tempo * 20) % 2;
      ctx.fillStyle = f ? '#ffb347' : '#fff08a'; ctx.fillRect(Math.round(x) - 1, Math.round(y) + 9, 3, 2 + f);
      if (!(kv.m3d && N3.desenhar(ctx, kv.m3d, x, y, 21.6 * (kv.tam3d || 1), { cor: kv.cor, cor2: kv.cor2, ...kv.vis, roll: Math.cos(tempo * 0.7) * 0.35, tempo, fy: FY }))) A.desenharAviao(ctx, kv, x, y, tempo);
    });
  }
  ctx.imageSmoothingEnabled = true; NV.desenharNuvens(ctx, nuvs, telaY, S, null, H, -999, -999); ctx.imageSmoothingEnabled = false;
}

// ---------- painel ----------
const icones = {};
function iconeDaNave() {
  const k = meuKit(), ch = k.m3d + k.cor; if (!cimaHD() || !k.m3d || !N3.pronto(k.m3d)) return k.img.toDataURL(); if (icones[ch]) return icones[ch];
  const c = document.createElement('canvas'); c.width = c.height = 72; N3.desenhar(c.getContext('2d'), k.m3d, 36, 36, 78, { cor: k.cor, cor2: k.cor2, ...k.vis, cam: 20 }); return (icones[ch] = c.toDataURL());
}
function atualizarHud(forcar) {
  if (!J) return;
  const p = J.p;
  $('pts').textContent = p.pts.toLocaleString('pt-BR');
  const kv = p.vidas + '|' + p.bombas + '|' + MEU_AVIAO.modelo + MEU_AVIAO.cor;
  if (forcar || $('vidas').dataset.k !== kv) {
    $('vidas').dataset.k = kv;
    $('vidas').innerHTML = Array.from({ length: Math.max(0, p.vidas - (p.vivo ? 1 : 0)) }, () => `<img src="${iconeDaNave()}" alt="">`).join('');
    $('bombas').innerHTML = Array.from({ length: p.bombas }, () => '<i>B</i>').join('');
    $('nBomba').textContent = p.bombas;
    $('btnBomba').classList.toggle('vazio', p.bombas <= 0);
  }
  const ag = agoraMs(), efs = [];
  if (p.escudo) efs.push('<b class="ef es">ESCUDO</b>');
  if (ag < p.alaAte) efs.push(`<b class="ef al">ALAS ${Math.ceil((p.alaAte - ag) / 1000)}</b>`);
  if (ag < p.furiaAte) efs.push(`<b class="ef fu">FÚRIA ${Math.ceil((p.furiaAte - ag) / 1000)}</b>`);
  $('efeitos').innerHTML = efs.join('');
  if (cimaHD()) { document.body.classList.add('hd'); $('arma').innerHTML = `${NOME_ARMA[p.arma]} ${[1, 2, 3, 4].map(i => `<u class="${i <= p.nivel ? 'on' : ''}"></u>`).join('')}`; }
  else $('arma').textContent = `${NOME_ARMA[p.arma]} ${'▮'.repeat(p.nivel)}${'▯'.repeat(4 - p.nivel)}`;
  $('arma').style.color = A.ITENS[p.arma].claro;
  if (J.online) {
    for (const uid of J.ids) {
      if (uid === J.eu) continue;
      const el = document.querySelector(`.mate[data-u="${uid}"]`); if (!el) continue;
      const r = J.rem[uid] || {};
      el.querySelector('.pt').textContent = (r.pts || 0).toLocaleString('pt-BR');
      el.querySelector('.vi').textContent = '♥'.repeat(Math.max(0, r.vi ?? 3));
      el.classList.toggle('fora', !r.v && (r.vi ?? 3) <= 0);
    }
  }
}
function montarEquipe() {
  const eq = $('equipe'); eq.innerHTML = '';
  if (!J.online) return;
  for (const uid of J.ids) {
    if (uid === J.eu) continue;
    const pl = M.players[uid] || {};
    eq.insertAdjacentHTML('beforeend', `<div class="mate" data-u="${esc(uid)}" style="border-left-color:${corHex(uid)}"><div class="av">${bonecoSVG(pl.look, 22) || '🙂'}</div><div>${esc((pl.name || '?').slice(0, 8))}<br><span class="pt">0</span> <span class="vi"></span></div></div>`);
  }
}
let bannerT = 0;
function banner(txt, sub, ms, alerta) {
  const b = $('banner'); b.innerHTML = esc(txt) + (sub ? `<small>${esc(sub)}</small>` : ''); b.hidden = false; b.classList.toggle('alerta', !!alerta);
  clearTimeout(bannerT); bannerT = setTimeout(() => { b.hidden = true; }, ms);
}

// ---------- fim ----------
function terminar(vitoria) {
  if (!J || J.fim) return;
  J.fim = true; fase = 'fimjogo'; J.vitoria = !!vitoria;
  J.creditosRun = (J.creditosRun || 0) + depositar();
  setTimeout(() => { if (!J || J.fim) tocarMusica(false); }, 1200);
  setTimeout(() => { if (J && J.fim) { fase = 'fim'; desenharFim(); mostrar('telaFim'); dicaHangar(); } }, 1400);
  ganharXP(Math.min(20, 3 + J.etapa * 2 + Math.floor(J.p.pts / 20000) + (vitoria ? 5 : 0)));
}
function desenharFim() {
  const etapa = J.etapa;
  $('fimTitulo').textContent = J.vitoria ? 'MISSÃO CUMPRIDA!' : 'FIM DE JOGO';
  $('fimSub').textContent = (J.vitoria ? `Os ${ETAPAS} chefões caíram!` : `Chegou até a etapa ${etapa} de ${ETAPAS} (${A.TEMAS[A.temaDaEtapa(J.semente, etapa)].nome})`) + ` · +${(J.creditosRun || 0).toLocaleString('pt-BR')} créditos pro hangar`;
  const linhas = [];
  for (const uid of J.ids) {
    const eu = uid === J.eu, r = eu ? J.p : (J.rem[uid] || {});
    const pl = eu ? publico() : (M.players[uid] || {});
    linhas.push({ uid, nome: pl.name || '?', look: pl.look, pts: r.pts || 0, kills: (eu ? r.kills : r.k) || 0, on: eu || !M.players[uid] || M.players[uid].online !== false });
  }
  linhas.sort((a, b) => b.pts - a.pts);
  $('fimLista').innerHTML = linhas.map((l, i) => `<div class="jog ${l.on ? '' : 'off'}" style="border-left-color:${corHex(l.uid)}"><div class="av">${bonecoSVG(l.look, 40) || (i === 0 ? '🏆' : '✈️')}</div><div class="nm">${esc(l.nome)}<small>${l.kills} derrubados</small></div><span class="pt">${l.pts.toLocaleString('pt-BR')}</span></div>`).join('');
  const posso = !J.online || M.host;
  $('btnDeNovo').hidden = !posso; $('fimEspera').hidden = posso;
}
async function ganharXP(n) {
  if (!PERFIL.tag || !rede.conectado()) return;
  try {
    const p = await rede.lerPerfil();
    const xp = ((p && p.xp) || 0) + n;
    // terminar uma partida aqui libera roupinha nova pro boneco (vale em todos os jogos)
    const ach = { ...((p && p.ach) || {}) }, novoItem = !ach.j_rasante;
    ach.j_rasante = true;
    await rede.salvarPerfil({ xp, ach }); PERFIL.ach = ach;
    if (novoItem) setTimeout(() => toast('🎁 Item novo pro boneco: Gorro e cachecol de aviador!'), 3600); PERFIL.xp = xp;
    setTimeout(() => toast(`+${n} XP pro seu boneco ⭐`), 1500);
  } catch {}
}
function sairDaPartida() {
  SN.parar(AC, true);
  tocarMusica(false);
  if (J && J.online) { rede.enviarEstado(M.code, { x: 0, y: 0, v: 0, vi: 0, pts: J.p.pts, a: 0, n: 1, bo: 0, k: J.p.kills }).catch(() => {}); }
  J = null;
  if (M.code) { fase = 'sala'; mostrar('telaSala'); desenharSala(); } else { fase = 'inicio'; mostrar('telaInicio'); }
}

// =====================================================================
//                              CONTROLES
// =====================================================================
const caixa = $('caixa');
caixa.addEventListener('pointerdown', e => {
  if (!J || fase !== 'jogo' || e.target.closest('button')) return;
  audio();
  const r = caixa.getBoundingClientRect(), k = W / r.width;
  J.toques = { id: e.pointerId, fx: e.clientX, fy: e.clientY, px: J.p.x, py: J.p.y, k };
  try { caixa.setPointerCapture(e.pointerId); } catch {}
});
caixa.addEventListener('pointermove', e => {
  const T = J && J.toques; if (!T || T.id !== e.pointerId || !J.p.vivo) return;
  const s = 1.25;
  const nx = T.px + (e.clientX - T.fx) * T.k * s, ny = T.py + (e.clientY - T.fy) * T.k * s;
  if (Math.abs(nx - J.p.x) > 0.6) J.p.ultDir = Math.sign(nx - J.p.x);
  if (Math.hypot(nx - J.p.x, ny - J.p.y) > 1) { J.p.ultDx = nx - J.p.x; J.p.ultDy = ny - J.p.y; }
  T.alvoX = clamp(nx, 8, W - 8); T.alvoY = clamp(ny, 14, H - 12);
  if (J.gelo) return;
  J.p.x = clamp(nx, 8, W - 8); J.p.y = clamp(ny, 14, H - 12);
  // se bateu na borda, a referência acompanha (não fica "preso")
  if (J.p.x !== nx) T.px = J.p.x - (e.clientX - T.fx) * T.k * s;
  if (J.p.y !== ny) T.py = J.p.y - (e.clientY - T.fy) * T.k * s;
});
['pointerup', 'pointercancel'].forEach(ev => caixa.addEventListener(ev, e => { if (J && J.toques && J.toques.id === e.pointerId) J.toques = null; }));
$('btnBomba').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); soltarBomba(); });
$('btnGiro').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); esquivar(); });
addEventListener('keydown', e => {
  if (!J || fase !== 'jogo') return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'a', 's', 'd'].includes(k)) { J.teclas[k] = true; e.preventDefault(); audio(); }
  else if (k === 'x' || k === ' ' || k === 'b') { soltarBomba(); e.preventDefault(); }
  else if (k === 'Shift' || k === 'c' || k === 'z') { esquivar(); e.preventDefault(); }
  else if ((k === 'p' || k === 'Escape') && !J.online) pausar(!J.pausa);
});
addEventListener('keyup', e => { if (!J) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; J.teclas[k] = false; });
function pausar(on) {
  if (!J || J.online || fase !== 'jogo') return;
  if (on && !J.pausa) { J.pausa = Date.now(); $('pausa').hidden = false; tocarMusica(false); }
  else if (!on && J.pausa) { J.inicio += Date.now() - J.pausa; J.p.inv += Date.now() - J.pausa; for (const it of J.itens.values()) it.nasceu += Date.now() - J.pausa; J.pausa = 0; J.tUlt = null; $('pausa').hidden = true; ultQuadro = performance.now(); tocarMusica(true); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden && J && !J.online) pausar(true); });
$('btnContinuar').onclick = () => pausar(false);
$('btnDesistir').onclick = () => { $('treino').hidden = true; tocarMusica(false); J = null; fase = 'inicio'; mostrar('telaInicio'); };
$('btnSairJogo').onclick = () => {
  if (J && !J.online) { pausar(true); return; }
  if (confirm('Sair da partida? Seu avião sai da equipe.')) sairDaPartida();
};

// =====================================================================
//                         SOZINHO E SALAS
// =====================================================================
let climaSolo = false;
try { climaSolo = localStorage.getItem('rs_clima') === '1'; } catch {}
function comecarSolo(treino) {
  M.code = null;
  novaPartida({ semente: Math.floor(Math.random() * 1e9), inicio: Date.now() + 3200, online: false, clima: RECORTE ? false : climaSolo, ...(RECORTE ? { etapa: RECORTE.etapa } : PAISAGEM ? { etapa: 2 } : {}) });
  if (!RECORTE && PAISAGEM == null && (treino || !jaFez('rs_treino'))) iniciarTreino(false);
}
// =====================================================================
//                    TREINO (primeira vez) E DICAS
// =====================================================================
const jaFez = k => { try { return !!localStorage.getItem(k); } catch { return true; } };
const marcar = k => { try { localStorage.setItem(k, '1'); } catch {} };
const TOQUE = matchMedia('(pointer: coarse)').matches;
const PASSOS = [
  { tit: 'MOVER', txt: TOQUE ? 'Arraste o dedo em qualquer lugar da tela: a nave vai junto. Experimente voar pra todo lado!' : 'Use as setas (ou W A S D) pra voar pra todo lado.', feito: T => T.dist > 160 },
  { tit: 'ATIRAR', txt: 'Você não precisa apertar nada pra atirar: a nave atira sozinha o tempo todo. Seu trabalho é se posicionar embaixo dos inimigos e fugir dos tiros.', feito: T => T.tempo > 4.5 },
  { tit: 'ESQUIVAR', txt: TOQUE ? 'Toque no botão azul ↻. A nave dá um giro rápido pro lado e, durante o giro, nada acerta ela. Atravesse esses tiros rosa girando! Depois o botão leva uns 2 segundos pra recarregar.' : 'Aperte Shift (ou C). A nave dá um giro rápido pro lado e, durante o giro, nada acerta ela. Atravesse esses tiros rosa girando! Depois leva uns 2 segundos pra recarregar.',
    botao: 'btnGiro', tiros: 'mira', feito: T => T.giros >= 2 },
  { tit: 'BOMBA', txt: (TOQUE ? 'Toque no botão vermelho B. ' : 'Aperte X (ou espaço). ') + 'A bomba explode a tela toda: apaga todos os tiros inimigos e machuca todo mundo que estiver nela, inclusive o chefão. Você tem poucas, então guarde pra quando apertar!',
    botao: 'btnBomba', tiros: 'anel', feito: T => T.bombas >= 1 && T.depois > 1.5 },
  { tit: 'ITENS', txt: 'Os aviões VERMELHOS soltam itens. A letra da arma troca de cor sozinha: laranja = Leque, azul = Laser, verde = Míssil. Pegar a mesma cor deixa a arma mais forte. Também tem B (bomba), + (vida), S (escudo), A (ajudantes) e F (fúria).', ok: true },
];
function iniciarTreino(online) {
  if (!J) return;
  J.treino = online ? null : { passo: -1, dist: 0, tempo: 0, giros: 0, bombas: 0, depois: 0, tiroT: 0 };
  J.dicasOnline = online ? { passo: 0, t: 0 } : null;
  $('treino').hidden = false;
  if (online) mostrarPasso(0, true); else avancarTreino();
}
function mostrarPasso(i, online) {
  const P = PASSOS[i];
  $('treinoPasso').textContent = `TREINO ${i + 1}/${PASSOS.length}`;
  $('treinoTit').textContent = P.tit; $('treinoTxt').textContent = P.txt;
  $('treinoOk').hidden = !(P.ok || online); $('treinoOk').textContent = i === PASSOS.length - 1 ? (online ? 'Entendi' : 'Bora pra fase 1!') : 'Próximo';
  $('treinoPular').hidden = !!online;
  ['btnGiro', 'btnBomba'].forEach(b => $(b).classList.toggle('destaque', P.botao === b));
}
function avancarTreino() {
  const T = J && J.treino; if (!T) return;
  T.passo++; T.tempo = 0; T.depois = 0;
  if (T.passo >= PASSOS.length) { fimTreino(); return; }
  mostrarPasso(T.passo, false); som('item');
}
function fimTreino() {
  marcar('rs_treino');
  $('treino').hidden = true; ['btnGiro', 'btnBomba'].forEach(b => $(b).classList.remove('destaque'));
  if (!J) return;
  if (J.treino) { J.treino = null; J.balasInim = []; J.p.bombas = Math.max(J.p.bombas, 3); J.p.giroCd = 0; J.p.inv = agoraMs() + 3600; J.inicio = agoraMs() + 3200; J.tUlt = null; atualizarHud(true); }
  J.dicasOnline = null;
}
function atualizarTreino(dt) {
  const T = J.treino, p = J.p, P = PASSOS[T.passo];
  J.inicio = agoraMs() + 3200; J.tUlt = null;            // o relógio da etapa fica parado antes da largada...
  J.rolX = (J.rolX || 0) + VEL * dt;                       // ...mas o chão continua passando
  p.inv = Math.max(p.inv, agoraMs() + 400);                // no treino nada mata
  T.tempo += dt;
  if (T.px != null) T.dist += Math.hypot(p.x - T.px, p.y - T.py); T.px = p.x; T.py = p.y;
  if (p.giroIni && p.giroIni !== T.ultGiro) { T.ultGiro = p.giroIni; if (T.passo === 2) T.giros++; }
  if (p.bombaN !== T.ultBomba) { if (T.ultBomba != null && T.passo === 3) { T.bombas++; p.bombas = 3; } T.ultBomba = p.bombaN; }
  if (T.bombas) T.depois += dt;
  // tiros de mentira pra treinar
  if (P && P.tiros && (T.tiroT -= dt) <= 0) {
    if (P.tiros === 'mira') { T.tiroT = 1.1; const x0 = 30 + Math.random() * (W - 60), a = Math.atan2(p.y - 10, p.x - x0); [-0.2, 0, 0.2].forEach(d => J.balasInim.push({ x: x0, y: 10, vx: Math.cos(a + d) * 70, vy: Math.sin(a + d) * 70, zc: 0 })); }
    else { T.tiroT = 1.6; const x0 = 40 + Math.random() * (W - 80); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; J.balasInim.push({ x: x0, y: 150, vx: Math.cos(a) * 45, vy: Math.sin(a) * 45, zc: 0 }); } }
  }
  if (P && !P.ok && P.feito(T)) { if (!T.okEm) T.okEm = T.tempo; if (T.tempo - T.okEm > 0.6) { T.okEm = 0; avancarTreino(); } }
}
$('treinoOk').onclick = () => {
  if (J && J.treino) avancarTreino();
  else if (J && J.dicasOnline) { const D = J.dicasOnline; D.passo++; if (D.passo >= PASSOS.length) fimTreino(); else mostrarPasso(D.passo, true); }
};
$('treinoPular').onclick = () => fimTreino();
$('btnTutorial').onclick = () => { audio && audio(); comecarSolo(true); };
// explicação do hangar: aparece uma vez, na primeira vez que a pessoa morre ou vence uma etapa
function dicaHangar() {
  if (jaFez('rs_dicaHangar')) return;
  marcar('rs_dicaHangar');
  $('dicaTit').textContent = 'COMO FICAR MAIS FORTE';
  $('dicaTxt').innerHTML = '<p>Cada <b>10 pontos</b> que você faz viram <b>1 crédito</b>. Eles ficam guardados pra sempre, mesmo quando você perde.</p>'
    + '<p>Gaste os créditos no <b>Hangar</b> (no porta-aviões entre as fases, ou no botão ⚓ do menu):</p>'
    + '<p>• <b>Ataque</b>: mais dano, tiro mais rápido, canhões laterais, tiro traseiro, mísseis automáticos.<br>• <b>Defesa</b>: mais bombas, escudo no começo, vida extra, ímã de itens.<br>• <b>Manobras</b>: troque o giro por turbo, looping, salto ou escudo-reflexo.<br>• <b>Visual</b>: pinturas, rastros, emblemas e peças pra nave.</p>'
    + '<p>Tudo que você compra continua valendo nas próximas partidas.</p>';
  $('dica').hidden = false;
}
$('dicaOk').onclick = () => { $('dica').hidden = true; };
const linkSala = code => location.origin + location.pathname + '?sala=' + code + (rede.LOCAL ? '&local=1' : '');
async function garantirNome() {
  if (PERFIL.tag) return true;
  const n = $('nome').value.trim();
  if (n.length < 2) { $('nome').hidden = false; $('nome').focus(); toast('Escreve seu nome primeiro 🙂'); return false; }
  try { localStorage.setItem('rs-nome', n); } catch {}
  return true;
}
async function criarSala() {
  if (PREVIA) { toast('Aqui é só a prévia 🙂 As salas funcionam no jogo publicado.', 3200); return; }
  if (!(await garantirNome())) return;
  try { await rede.conectar(); const code = await rede.criarSala(); await entrar(code); }
  catch (e) { toast('Não deu pra criar a sala: ' + (e.message || e), 3000); }
}
async function entrar(code) {
  if (PREVIA) { toast('Aqui é só a prévia 🙂 As salas funcionam no jogo publicado.', 3200); return; }
  code = (code || '').toUpperCase().trim();
  if (!/^[A-Z]{4}$/.test(code)) { toast('O código tem 4 letras'); return; }
  if (!(await garantirNome())) return;
  try {
    await rede.conectar();
    const meta = await rede.lerMeta(code);
    if (!meta) { toast('Não achei essa sala 🤔'); return; }
    if (M.sair) M.sair();
    M.code = code; M.rodadaVista = meta.status === 'playing' ? meta.rodada : 0;
    try { history.replaceState(null, '', '?sala=' + code + (rede.LOCAL ? '&local=1' : '')); } catch {}
    M.sair = await rede.entrarSala(code, publico(), st => { M.meta = st.meta; M.players = st.players; atualizouSala(); });
    if (M.sairPartida) M.sairPartida();
    M.sairPartida = rede.ouvirPartida(code, (st, k) => { M.partida = st; recebeuPartida(k); });
    fase = 'sala'; mostrar('telaSala'); desenharSala();
    if (meta.status === 'playing') toast('A partida já começou: você entra na próxima 😉', 3000);
  } catch (e) { toast('Não deu pra entrar: ' + (e.message || e), 3000); }
}
function sairSala() {
  if (M.sair) M.sair(); if (M.sairPartida) M.sairPartida();
  Object.assign(M, { code: null, meta: null, players: {}, sair: null, sairPartida: null });
  tocarMusica(false); J = null; fase = 'inicio';
  try { history.replaceState(null, '', location.pathname + (rede.LOCAL ? '?local=1' : '')); } catch {}
  desenharEu(); mostrar('telaInicio');
}
function recebeuPartida(k) {
  if (!J || !J.online) return;
  const st = M.partida;
  if (k === 'estado') {
    for (const [uid, e] of Object.entries(st.estado || {})) {
      if (uid === J.eu || !J.ids.includes(uid)) continue;
      let r = J.rem[uid];
      if (!r) r = J.rem[uid] = { x: e.x, y: e.y, cd: 0, cdM: 0 };
      if (!r.v && e.v) { r.x = e.x; r.y = e.y; }
      if (r.v && !e.v) explodir(r.x, r.y, 2);
      if (r.bo != null && e.bo > r.bo) efeitoBomba(e.x, e.y, false);
      if (e.g && !r.g) r.giroIni = performance.now();
      Object.assign(r, { tx: e.x, ty: e.y, v: e.v, vi: e.vi, pts: e.pts, arma: ARMAS[e.a] || 'laranja', nivel: e.n || 1, bo: e.bo, k: e.k, es: e.es, al: e.al, fu: e.fu, g: e.g, giroDir: e.gd || 1, mn: e.mn || 'giro', th: e.h || 0 });
    }
  } else if (k === 'pegos') {
    for (const [id, uid] of Object.entries(st.pegos || {})) { if (uid !== J.eu) { J.itens.delete(id); J.pegos.add(id); } }
  }
}
function atualizouSala() {
  const meta = M.meta; if (!meta) return;
  M.host = meta.host === rede.meuId();
  const hostOn = M.players[meta.host] && M.players[meta.host].online;
  if (!hostOn && !M.host && M.players[rede.meuId()]) {
    const on = Object.entries(M.players).filter(([, p]) => p.online).map(([id]) => id).sort();
    if (on[0] === rede.meuId()) rede.atualizarMeta(M.code, { host: rede.meuId() }).catch(() => {});
  }
  if (meta.status === 'playing' && meta.rodada !== M.rodadaVista) {
    M.rodadaVista = meta.rodada;
    if ((meta.ids || []).includes(rede.meuId())) { novaPartida({ semente: meta.semente, inicio: meta.inicio, online: true, ids: meta.ids, etapa: meta.etapa || 1, clima: !!meta.clima }); return; }
  }
  if (J && J.online && meta.status === 'playing' && meta.rodada === M.rodadaVista && (meta.etapa || 1) !== J.etapa && !J.fim) comecarEtapa(meta.etapa, meta.inicio);
  if (J && J.online && !J.fim && meta.porta && meta.porta === J.etapa && !J.portaAberta && (fase === 'jogo' || fase === 'fimjogo')) abrirPorta('campanha');
  if (fase === 'porta') desenharPortaUI();
  if (fase === 'sala') desenharSala();
  if (fase === 'fim') desenharFim();
}
function ordemJogadores() {
  return Object.entries(M.players).filter(([, p]) => p.online).sort((a, b) => (a[1].entrou || 0) - (b[1].entrou || 0)).map(([id]) => id);
}
function desenharSala() {
  if (!M.meta) return;
  $('salaCodigo').textContent = M.code;
  const ids = ordemJogadores();
  $('listaJog').innerHTML = ids.map((id, i) => {
    const p = M.players[id];
    const av = p.aviao && A.CORES_AVIAO[p.aviao.cor] ? A.CORES_AVIAO[p.aviao.cor].o : A.CORES_AVIAO[A.PADRAO_COR[i % 4]].o;
    return `<div class="jog" style="border-left-color:${av}"><div class="av">${bonecoSVG(p.look, 40) || '🙂'}</div><div class="nm">${esc(p.name)}${id === M.meta.host ? ' <small>comandante</small>' : ''}${id === rede.meuId() ? ' <small>você</small>' : ''}</div></div>`;
  }).join('');
  $('btnComecar').hidden = !M.host; $('salaEspera').hidden = M.host;
  $('btnClimaSala').textContent = 'Clima extremo: ' + (M.meta.clima ? 'sim' : 'não');
  $('btnClimaSala').disabled = !M.host;
}
async function comecarOnline() {
  if (!M.host) return;
  const ids = ordemJogadores().slice(0, 4);
  await rede.limparPartida(M.code);
  await rede.atualizarMeta(M.code, { status: 'playing', rodada: (M.meta.rodada || 0) + 1, semente: Math.floor(Math.random() * 1e9), inicio: rede.agora() + 3800, etapa: 1, ids });
}

// ---------- início ----------
function desenharEu() {
  const svg = bonecoSVG(PERFIL.look, 56);
  $('eu').innerHTML = PERFIL.tag ? `<div class="rosto">${svg || '🙂'}</div><div><b>${esc(PERFIL.tag)}</b><small>seu boneco · toque pra personalizar ✏️</small></div>` : '';
  $('eu').hidden = !PERFIL.tag; $('nome').hidden = !!PERFIL.tag; $('btnBoneco').hidden = !!PERFIL.tag;
}
async function personalizar() {
  let ed = null;
  try { ed = await import(new URL('../../forma-palavras/js/boneco-editor.js', import.meta.url).href); } catch {}
  if (!ed) { toast(PREVIA ? 'Na prévia não dá pra montar o boneco 🙂' : 'Não consegui abrir agora 😕 Confere a internet?', 2600); return; }
  if (!PREVIA) try { await rede.conectar(); } catch {}
  const r = await ed.abrirEditorBoneco({
    perfil: { ...PERFIL, tag: PERFIL.tag || $('nome').value.trim() }, pedirNome: !PERFIL.tag,
    salvar: async ({ look, tag }) => {
      if (rede.conectado()) {
        if (tag && tag !== PERFIL.tag && !(await rede.reservarTag(tag, PERFIL.tag))) return 'Esse nome já tem dono 😬 Tenta outro';
        await rede.salvarPerfil(tag ? { look, tag } : { look });
      }
      PERFIL = { ...PERFIL, look, tag: tag || PERFIL.tag };
      return null;
    },
  });
  if (!r) return;
  desenharEu();
  if (M.code) rede.atualizarEu(M.code, publico()).catch(() => {});
  toast('Boneco salvo! Vale em todos os jogos ✨', 2400);
}

// ---------- porta-aviões ----------
const PORTA = { modo: 'menu', aba: 'nave', ganho: 0, ptsEtapa: 0, volta: 'inicio' };
const TELA_DA_FASE = { inicio: 'telaInicio', sala: 'telaSala', fim: 'telaFim' };
function abrirPorta(modo) {
  PORTA.modo = modo;
  if (modo === 'menu') PORTA.volta = fase in TELA_DA_FASE ? fase : 'inicio';
  else {
    PORTA.ptsEtapa = J.p.pts - J.p.ptsEtapa;
    PORTA.ganho = depositar();
    J.creditosRun = (J.creditosRun || 0) + PORTA.ganho;
    J.portaAberta = true; J.teclas = {}; J.toques = null;
    tocarMusica(false);
    if (J.online && M.code) rede.atualizarEu(M.code, { pronto: 0 }).catch(() => {});
    som('item');
  }
  fase = 'porta'; mostrar('telaPorta');
  if (modo !== 'menu') dicaHangar();
  $('telaPorta').scrollTop = 0;
  desenharPortaUI(true);
  requestAnimationFrame(animarPorta);
}
function animarPorta() {
  if (fase !== 'porta') return;
  const cvP = $('portaCv'); if (cvP.width !== 1280) { cvP.width = 1280; cvP.height = 800; }
  if (PORTA.aba === 'cockpit' && CB.vitrine(cvP.getContext('2d'), performance.now() / 1000, 768, 480, 1280, 800)) { requestAnimationFrame(animarPorta); return; }
  if (!PORTA.cv) PORTA.cv = Object.assign(document.createElement('canvas'), { width: 320, height: 200 });
  const x = PORTA.cv.getContext('2d'), t = performance.now() / 1000;
  const amigos = J && J.online ? J.ids.filter(u => u !== J.eu).map((u, i) => ({ kit: kitDe(u), piloto: PL.piloto((M.players[u] || {}).look), quadro: PL.quadro(t + i * 1.3 + 0.7) })) : [];
  // naves 3D estacionadas no convés (com sombra suave embaixo), girando devagarinho
  const n3 = (c, kit, X, Y, L, i) => {
    if (!kit.m3d || !N3.pronto(kit.m3d)) return false;
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(X, Y + L * 0.16, L * 0.42, L * 0.1, 0, 0, 7); c.fill();
    return N3.desenhar(c, kit.m3d, X, Y, L * (kit.tam3d || 1), { cor: kit.cor, cor2: kit.cor2, ...kit.vis, tempo: t + i, cam: 64, yaw: Math.sin(t * 0.5 + i) * 0.35 });
  };
  PO.desenhar(x, t, { kit: meuKit(), piloto: PL.piloto(PERFIL.look), quadro: PL.quadro(t), amigos, n3 });
  A.alisarCena(PORTA.cv, cvP.getContext('2d'));
  requestAnimationFrame(animarPorta);
}
const fmt = n => Math.floor(n).toLocaleString('pt-BR');
function prontos() { return J.ids.filter(u => u === (M.meta && M.meta.host) || ((M.players[u] || {}).pronto === J.etapa)).length; }
function desenharPortaUI(ganhoNovo) {
  if (fase !== 'porta') return;
  const camp = PORTA.modo === 'campanha' && J;
  $('portaCred').textContent = fmt(HG.cr);
  if (camp) {
    const prox = J.etapa + 1, q = CF.chefeDaEtapa(prox);
    $('portaTitulo').textContent = `ETAPA ${J.etapa} CONCLUÍDA`;
    $('portaSub').textContent = `Próxima: etapa ${prox} de ${ETAPAS} · ${A.TEMAS[A.temaDaEtapa(J.semente, prox)].nome} · chefão: ${CF.NOME[q]}`;
  } else { $('portaTitulo').textContent = 'HANGAR DO PORTA-AVIÕES'; $('portaSub').textContent = 'Gaste os créditos que você ganhou voando (1 a cada 10 pontos)'; }
  if (ganhoNovo && camp) { const g = $('portaGanho'); g.innerHTML = `+${fmt(PORTA.ganho)} créditos<small>${fmt(PORTA.ptsEtapa)} pontos nesta etapa</small>`; g.hidden = false; g.style.animation = 'none'; void g.offsetWidth; g.style.animation = ''; }
  else if (!camp) $('portaGanho').hidden = true;
  // abas
  $('portaAbas').innerHTML = LJ.CATEGORIAS.map(c => `<button data-aba="${c.id}" class="${c.id === PORTA.aba ? 'sel' : ''}">${c.nome}</button>`).join('');
  $('portaLista').innerHTML = PORTA.aba === 'nave' ? listaNave() : PORTA.aba === 'visual' ? listaVisual() : PORTA.aba === 'cockpit' ? listaCockpit() : LJ.ITENS.filter(i => i.cat === PORTA.aba).map(cartao).join('');
  $('telaPorta').classList.toggle('noCockpit', PORTA.aba === 'cockpit');
  if (PORTA.aba === 'cockpit') prepararVitrine();
  // botões de baixo
  const ok = $('btnPortaOk'), sair = $('btnPortaSair'), espera = $('portaEspera');
  espera.hidden = true; ok.disabled = false; sair.hidden = false;
  if (!camp) { ok.textContent = 'Pronto'; sair.hidden = true; }
  else if (!J.online) { ok.textContent = `Decolar ▸ etapa ${J.etapa + 1}`; sair.textContent = 'Sair'; }
  else if (M.host) { ok.textContent = `Decolar (${prontos()}/${J.ids.length} prontos)`; sair.textContent = 'Sair'; }
  else {
    const eu = (M.players[rede.meuId()] || {}).pronto === J.etapa;
    ok.textContent = eu ? 'Pronto ✓' : 'Estou pronto'; sair.textContent = 'Sair';
    espera.hidden = !eu; espera.textContent = 'Esperando o comandante decolar…';
  }
}
function pips(it, n) { return it.niveis.length > 1 ? `<div class="pips">${it.niveis.map((_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>` : ''; }
function botaoItem(it) {
  const n = LJ.nivel(HG, it.id), preco = LJ.precoProximo(HG, it.id);
  if (it.equip && n) return HG.eq[it.equip] === it.id ? '<button class="btn equipado" disabled>Equipado</button>' : `<button class="btn" data-equipar="${it.id}">Equipar</button>`;
  if (preco == null) return '<button class="btn equipado" disabled>Máximo</button>';
  return `<button class="btn laranja ${HG.cr < preco ? 'caro' : ''}" data-comprar="${it.id}">◆ ${fmt(preco)}</button>`;
}
function previa(it) {
  if (!['pintura', 'emblema', 'peca'].includes(it.equip)) return '';
  const vis = { ...LJ.visual(HG), [it.equip]: it.id.slice(2) };
  const kt = A.aviao(modeloReal(MEU_AVIAO.modelo, PERFIL.look), MEU_AVIAO.cor, vis);
  if (kt.m3d && N3.pronto(kt.m3d)) { const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
    N3.desenhar(x, kt.m3d, 48, 48, 96 * 0.95, { cor: kt.cor, cor2: kt.cor2, ...kt.vis, cam: 50, yaw: 0.5 }); return `<img alt="" src="${c.toDataURL()}">`; }
  return `<img alt="" src="${kt.img.toDataURL()}">`;
}
function cartao(it) {
  const n = LJ.nivel(HG, it.id), eq = it.equip && HG.eq[it.equip] === it.id;
  return `<div class="item ${n ? 'tem' : ''} ${eq ? 'eq' : ''}">${previa(it)}<div class="info"><b>${esc(it.nome)}</b>${it.desc ? `<small>${esc(it.desc)}</small>` : ''}${pips(it, n)}</div>${botaoItem(it)}</div>`;
}
// ---- aba Cockpit: a cena de cima do hangar vira a cabine de verdade, e os penduricalhos vão pra esquerda ou pra direita ----
const AMOSTRA = { a_vermelha: '#d23c3c', a_azul: '#3f78d0', a_verde: '#4aa765', a_amarela: '#f2c230', a_rosa: '#ff4fa8', a_roxa: '#8a5ad0', a_branca: '#f2ede2', a_preta: '#3a3844', a_dourada: '#e0ac34', c_marrom: '#7a4a30', c_preto: '#33313c', c_vermelho: '#a8323a', c_azul: '#3a5a94', c_creme: '#e6d3b0', c_rosa: '#f08fb4', n_cinza: '#3a4058', n_madeira: '#7a4a26', n_carbono: '#22242c', n_branco: '#d9dde6', n_roxo: '#4a3278', n_dourado: '#b88a24', l_ambar: '#ffb13d', l_azul: '#46c8ff', l_verde: '#5dff8a', l_rosa: '#ff6fb8', l_arcoiris: 'linear-gradient(90deg,#ffd23a,#36e7ff,#ff5ad2)' };
function prepararVitrine() { CB.preparar({ tema: 0, fora: false, chao: null, pilotos: [{ look: PERFIL.look, vis: LJ.visual(HG), kit: { ...meuKit() } }] }).then(ok => { if (ok && !PORTA.icones) { PORTA.icones = {}; for (const it of LJ.ITENS) if (it.slots) PORTA.icones[it.id] = CB.icone(it.id); if (fase === 'porta' && PORTA.aba === 'cockpit') { const y = $('telaPorta').scrollTop; $('portaLista').innerHTML = listaCockpit(); $('telaPorta').scrollTop = y; } } }, () => {}); }
function cartaoCockpit(it) {
  const n = LJ.nivel(HG, it.id), ic = PORTA.icones && PORTA.icones[it.id], fig = AMOSTRA[it.id] ? `<i class="amostra" style="background:${AMOSTRA[it.id]}"></i>` : ic ? `<img class="mimo" alt="" src="${ic}">` : '<i class="amostra"></i>';
  const usa = it.slots && it.slots.some(s => HG.eq[s] === it.id), eq = it.equip ? HG.eq[it.equip] === it.id : usa, lados = s => ({ pend1: 'Esq.', pend2: 'Dir.', mimo: HG.eq.mimo === it.id ? 'Tirar' : 'Pôr' }[s]);
  const bt = it.slots && n ? `<div class="lados">${it.slots.map(s => `<button class="btn ${HG.eq[s] === it.id ? 'laranja' : ''}" data-pend="${it.id}" data-slot="${s}">${lados(s)}</button>`).join('')}</div>` : botaoItem(it);
  return `<div class="item ${n ? 'tem' : ''} ${eq ? 'eq' : ''}">${fig}<div class="info"><b>${esc(it.nome)}</b></div>${bt}</div>`;
}
function listaCockpit() {
  const g = (nome, L) => `<div class="grupo">${nome}</div>` + L.map(cartaoCockpit).join('');
  return g('PRA PENDURAR (UM DE CADA LADO)', LJ.ITENS.filter(i => i.slots && i.slots[0] === 'pend1')) + g('EM CIMA DO PAINEL', LJ.ITENS.filter(i => i.slots && i.slots[0] === 'mimo')) + LJ.GRUPOS_COCKPIT.map(([k, nome]) => g(nome.toUpperCase(), LJ.ITENS.filter(i => i.equip === k))).join('');
}
function listaVisual() {
  return LJ.GRUPOS_VISUAIS.map(([g, nome]) => `<div class="grupo">${nome.toUpperCase()}</div>` + LJ.ITENS.filter(i => i.equip === g).map(cartao).join('')).join('');
}
function listaNave() {
  const combina = A.MODELOS[A.modeloDoBoneco(PERFIL.look)].nome;
  return `<div class="grupo">MODELO</div><div class="grade"><button class="btn auto ${MEU_AVIAO.modelo === 'auto' ? 'sel' : ''}" data-m="auto">★ Combina com o boneco (${esc(combina)})</button>${Object.entries(A.MODELOS).map(([k, m]) => `<button class="btn ${MEU_AVIAO.modelo === k ? 'sel' : ''}" data-m="${k}">${m.nome}</button>`).join('')}</div>
    <div class="grupo">COR</div><div class="cores">${Object.entries(A.CORES_AVIAO).map(([k, c]) => `<button class="cor ${MEU_AVIAO.cor === k ? 'sel' : ''}" data-c="${k}" aria-label="${c.nome}" style="background:linear-gradient(135deg, ${c.y} 0 30%, ${c.o} 30%)"></button>`).join('')}</div>`;
}
function mudouVisual() {
  try { localStorage.setItem('rs_aviao', JSON.stringify(MEU_AVIAO)); } catch {}
  if (M.code) rede.atualizarEu(M.code, publico()).catch(() => {});
}
$('portaAbas').onclick = e => { const b = e.target.closest('[data-aba]'); if (!b) return; PORTA.aba = b.dataset.aba; desenharPortaUI(); };
$('portaLista').onclick = e => {
  const pe = e.target.closest('[data-pend]'); if (pe) { LJ.pendurar(HG, pe.dataset.pend, pe.dataset.slot); salvarHangar(); mudouVisual(); som('item'); const y = $('telaPorta').scrollTop; desenharPortaUI(); $('telaPorta').scrollTop = y; return; }
  const m = e.target.closest('[data-m]'), c = e.target.closest('[data-c]'), comp = e.target.closest('[data-comprar]'), eq = e.target.closest('[data-equipar]');
  if (m) { MEU_AVIAO = { ...MEU_AVIAO, modelo: m.dataset.m }; mudouVisual(); }
  else if (c) { MEU_AVIAO = { ...MEU_AVIAO, cor: c.dataset.c }; mudouVisual(); }
  else if (comp) {
    const id = comp.dataset.comprar, preco = LJ.precoProximo(HG, id);
    if (preco == null) return;
    if (HG.cr < preco) { toast(`Faltam ${fmt(preco - HG.cr)} créditos 💸`); return; }
    LJ.comprar(HG, id); salvarHangar(); som('item'); toast(`${LJ.porId[id].nome}: comprado! ✨`);
    if (LJ.porId[id].cat === 'visual' || LJ.porId[id].cat === 'cockpit' || LJ.porId[id].equip) mudouVisual();
  } else if (eq) { LJ.equipar(HG, eq.dataset.equipar); salvarHangar(); mudouVisual(); }
  else return;
  const y = $('telaPorta').scrollTop; desenharPortaUI(); $('telaPorta').scrollTop = y;
};
$('btnPortaOk').onclick = () => {
  audio();
  if (PORTA.modo !== 'campanha' || !J) { fase = PORTA.volta; mostrar(TELA_DA_FASE[fase] || 'telaInicio'); if (fase === 'sala') desenharSala(); if (fase === 'inicio') desenharEu(); return; }
  if (!J.online || M.host) { proximaEtapa(); return; }
  const eu = (M.players[rede.meuId()] || {}).pronto === J.etapa;
  rede.atualizarEu(M.code, { pronto: eu ? 0 : J.etapa }).catch(() => {});
};
$('btnPortaSair').onclick = () => { if (confirm('Sair da campanha? Os créditos que você ganhou ficam guardados.')) sairDaPartida(); };
$('btnHangar').onclick = $('btnHangar2').onclick = () => abrirPorta('menu');
$('btnFimHangar').onclick = () => abrirPorta('menu');

$('eu').onclick = () => personalizar();
$('btnBoneco').onclick = () => personalizar();
$('btnSolo').onclick = () => { audio(); comecarSolo(); };
$('btnCriar').onclick = () => criarSala();
$('btnEntrar').onclick = () => entrar($('codigo').value);
$('codigo').addEventListener('keydown', e => { if (e.key === 'Enter') entrar($('codigo').value); });
$('btnComo').onclick = () => mostrar('telaComo');
$('btnComoOk').onclick = () => mostrar('telaInicio');
$('btnSom').onclick = () => { somLigado = !somLigado; if (!somLigado) SN.parar(AC, true); try { localStorage.setItem('rs_som', somLigado ? '1' : '0'); } catch {} $('btnSom').textContent = 'Efeitos: ' + (somLigado ? 'sim' : 'não'); };
$('btnMusica').onclick = () => alternarMusica();
// trocar os botões de esquiva e bomba de lado (salvo no aparelho)
function aplicarLados() {
  const t = localStorage.getItem('rs_lados') === 'trocado';
  document.body.classList.toggle('trocados', t);
  $('btnLados').textContent = t ? 'Botões: bomba ◂ · esquiva ▸' : 'Botões: esquiva ◂ · bomba ▸';
}
$('btnLados').onclick = () => { try { localStorage.setItem('rs_lados', localStorage.getItem('rs_lados') === 'trocado' ? 'normal' : 'trocado'); } catch {} aplicarLados(); };
aplicarLados();
$('btnMusicaJogo').onclick = () => alternarMusica();
$('btnCopiar').onclick = async () => { try { await navigator.clipboard.writeText(`Bora voar no Rasante! Sala ${M.code}: ${linkSala(M.code)}`); toast('Convite copiado!'); } catch { toast(linkSala(M.code), 4000); } };
$('btnComecar').onclick = () => { audio(); comecarOnline().catch(e => toast('Não deu: ' + (e.message || e))); };
$('btnSairSala').onclick = () => sairSala();
$('btnClimaSala').onclick = () => { if (M.host && M.meta) rede.atualizarMeta(M.code, { clima: !M.meta.clima }).catch(() => {}); };
$('btnClima').onclick = () => { climaSolo = !climaSolo; try { localStorage.setItem('rs_clima', climaSolo ? '1' : '0'); } catch {} $('btnClima').textContent = 'Clima extremo: ' + (climaSolo ? 'sim' : 'não'); };
$('btnDeNovo').onclick = () => { audio(); if (!J || !J.online) comecarSolo(); else comecarOnline().catch(() => {}); };
$('btnFimSair').onclick = () => { if (M.code) sairSala(); else { J = null; fase = 'inicio'; mostrar('telaInicio'); } };

async function iniciar() {
  SPR = A.suavizarTudo({ jatos: A.jatos(), ini: A.inimigos(), tiros: A.tiros(), itens: A.itens(), exp: A.explosoes(), cratera: A.cratera() });
  const jt = document.querySelector('.jatinho').getContext('2d'); jt.imageSmoothingEnabled = false; jt.drawImage(SPR.jatos[0].img, 1, 0, A.LW(SPR.jatos[0].img), A.LH(SPR.jatos[0].img));
  $('btnSom').textContent = 'Efeitos: ' + (somLigado ? 'sim' : 'não');
  $('btnMusica').textContent = 'Música: ' + (musicaLigada ? 'sim' : 'não');
  $('btnMusicaJogo').classList.toggle('desligado', !musicaLigada);
  try { $('nome').value = localStorage.getItem('rs-nome') || ''; } catch {}
  ajustar();
  mostrar('telaInicio');
  requestAnimationFrame(quadro);
  try { AV = await import(new URL('../../forma-palavras/js/avatar.js', import.meta.url).href); } catch { AV = null; }
  if (!PREVIA) try {
    await rede.conectar();
    const p = await rede.lerPerfil();
    if (p && p.tag) PERFIL = { ...PERFIL, ...p };
    if (p && p.rasante) { HG = LJ.juntar(HG, LJ.normalizar(p.rasante)); BONUS = LJ.bonus(HG); if (JSON.stringify(LJ.normalizar(HG)) !== JSON.stringify(p.rasante)) salvarHangar(); else try { localStorage.setItem('rs_hangar', JSON.stringify(HG)); } catch {} }
  } catch (e) { console.warn('Sem conexão com o servidor', e); }
  $('linkPortal').hidden = PREVIA; $('notaPrevia').hidden = !PREVIA;
  desenharEu();
  const sala = PARAMS.get('sala');
  if (sala) { $('codigo').value = sala.toUpperCase(); entrar(sala); }
}
iniciar();

// pra testes automáticos
window.__rs = { V3, andarBala, CB, get BONUS() { return BONUS; }, esquivar, get HG() { return HG; }, abrirPorta, matarChefe: () => { const e = J.roteiro.find(x => x.tipo === 'chefe'); J.meuDano[e.id] = e.hp + 1; },  pular: (n, tema) => { comecarEtapa(n, agoraMs() + 300); if (tema != null) { J.tema = tema; J.cena.tema = tema; J.cena.pedacos.clear(); J.chao.clear(); } }, dar: tipo => pegar({ id: 'teste' + Math.random(), tipo, x: J.p.x, y: J.p.y, ph: 0 }), get J() { return J; }, set perfil(p) { PERFIL = { ...PERFIL, ...p }; }, get AV() { return AV; }, M, soltarBomba, pausar, get fase() { return fase; }, get cam() { return J && J.cam; }, PS };
if (RECORTE) {
  setTimeout(() => toast('RECORTE DE TESTE: toque em Decolar · perseguição ' + (RECORTE.tema === 1 ? 'no cânion' : RECORTE.tema === 2 ? 'no fiorde' : 'na cidade'), 7000), 1500);
  // diagnóstico no canto: versão e se o 3D ligou (se falhar, mostra o motivo)
  const dg = Object.assign(document.createElement('div'), { id: 'diag' });
  Object.assign(dg.style, { position: 'fixed', left: '4px', bottom: '2px', zIndex: 99, font: '10px monospace', color: '#9fe', background: 'rgba(0,0,0,.55)', padding: '1px 4px', pointerEvents: 'none', maxWidth: '96vw' });
  document.body.appendChild(dg);
  let gl = 'sem WebGL'; try { const c = document.createElement('canvas'); gl = c.getContext('webgl2') ? 'webgl2' : c.getContext('webgl') ? 'webgl1' : 'sem WebGL'; } catch {}
  setInterval(() => { dg.textContent = `recorte v7 · ${gl} · naves 3D: ${N3.pronto('naveb') || N3.pronto('jatoa') ? 'ok' : 'não'}${N3.diag.perdido ? ' (perdido)' : ''}${N3.diag.erro ? ' · ' + N3.diag.erro : ''}${PS.erro() ? ' · perseg: ' + PS.erro() : ''}`; }, 700);
}
