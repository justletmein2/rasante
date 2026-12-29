// Rasante: nave de rolagem vertical (estilo Twin Cobra), cooperativo até 4 jogadores.
// Como o multiplayer funciona:
// - O roteiro de inimigos e o chão saem da MESMA semente pra todo mundo, e a posição de cada inimigo
//   é uma conta em cima do relógio da etapa. Assim todo mundo vê os inimigos no mesmo lugar sem trocar mensagem.
// - Cada um manda a posição do próprio avião (estado/{uid}) e quanto de dano já deu em cada inimigo (dano/{uid}).
//   A vida de um inimigo = vida inicial − soma do dano de todos.
// - Só o meu avião leva tiro na minha tela (os tiros dos inimigos miram em alguém da equipe).
import * as rede from './rede.js';
import * as C from './camera.js';
import * as AR_ from './armas.js';
import * as N3 from './nave3d.js';
import * as CB from './cabine.js';
import * as SN from './sons.js';
import * as CP from './campanha.js';
import * as FN from './final.js';
import * as TR from './trincheira3d.js';
import { TRECHO } from './espaco3d.js';
// modelos novos (fonte/naves), aprovados: os arquivos terminam em 2; ?arte=1 mostra os antigos
const NOVOS = new URLSearchParams(location.search).get('arte') === '1' ? '' : '2';
for (const [n, a] of [['naveb', 'nave_b'], ['jatoa', 'jato_a'], ['foguetec', 'foguete_c'], ['discob', 'disco_b'], ['droneb', 'drone_b'], ['monob', 'monomotor_b'], ['morcego', 'morcego']]) N3.carregar(n, `modelos/${a}${NOVOS}.glb`);
N3.carregar('navec', 'modelos/nave_c.glb'); if (NOVOS) { N3.carregar('kamikaze', 'modelos/kamikaze.glb'); new FontFace('Chakra', 'url(estudo/chakra-700.woff2)').load().then(f => document.fonts.add(f)).catch(() => {}); }
['fortaleza', 'tufao', 'serp_cabeca', 'serp_gomo', 'mae'].forEach(n => N3.carregar('c_' + n, `modelos/chefes/${n}${NOVOS}.glb`));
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
import * as H3 from './hangar3d.js';
import * as CV3 from './conves3d.js';
import { ICONE, figura, medalha } from './icones.js';
import * as PS from './perseguicao.js';
import * as LZ from './luzes.js';
import * as DR from './drama.js';
import * as RG from './resgate.js';
import * as MD from './medalhas.js';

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
const RECORTES = { cidade: { tema: 3, etapa: 3 }, canion: { tema: 1, etapa: 4 }, fiorde: { tema: 2, etapa: 2 }, recife: { tema: 0, etapa: 1 }, vulcao: { tema: 4, etapa: 3 } }, RECORTE = RECORTES[PARAMS.get('recorte')] || null;
// arte nova da perseguição (aprovada pelo Lucas em 22/12/2026): ligada pra todo mundo; ?arte=1 mostra a antiga
const ARTE2 = PARAMS.get('arte') !== '1';
// vista de cima em 3D (cima3d.js): ligada pra todo mundo desde 22/12/2026. ?visao=1 mostra a antiga; ?visao=2 força a nova.
// NUNCA trocar sozinho: quem escolhe é a pessoa, no botão "Gráficos" (pause e menu), guardado em rs_graficos.
const VISAO_ = PARAMS.get('visao'), GRAF = () => { try { return localStorage.getItem('rs_graficos'); } catch { return null; } };
let VISAO2 = VISAO_ === '2' || (VISAO_ !== '1' && ARTE2 && GRAF() !== 'antigos'); const cimaHD = () => (VISAO2 || !!J && J.tema === 5) && V3.pronta();   // a fase do espaço só existe em 3D
if (VISAO2) V3.preparar();
// ?visao=2&paisagem=canion : começa direto naquela paisagem (só pra ver a arte)
const PAISAGEM = PARAMS.has('paisagem') ? { arquipelago: 0, canion: 1, fiorde: 2, cidade: 3, vulcao: 4 }[PARAMS.get('paisagem')] ?? null : null;
const durDe = etapa => (rede.LOCAL && +PARAMS.get('dur')) || (RECORTE ? 7 : etapa === 5 ? 138 : 96);
let DUR = durDe(1); // segundos até o chefão (a fase do espaço é mais comprida)
const ETAPAS = CP.ETAPAS; // a campanha está em campanha.js
const FINAL_ = () => !!J && J.etapa === ETAPAS;   // está na fase do espaço?
const ARMAS = AR_.NOMES, NOME_ARMA = AR_.TITULO;
// tem mais alguém na partida agora? (o Elo só existe em grupo)
const emGrupo = () => !!J && J.online && J.ids.some(u => u !== J.eu && (M.players[u] || {}).online);
// as armas que aparecem na letra que troca de cor: as 3 que a pessoa levou do hangar. Sozinho, o Elo dá lugar a uma clássica
function roda() { const L = HG.armas || AR_.PADRAO; return emGrupo() ? L : L.map(a => a === 'elo' ? AR_.PADRAO.find(q => !L.includes(q)) || 'laranja' : a); }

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
const FAIXAS = ['arquipelago', 'canion', 'fiorde', 'cidade', 'vulcao', 'galaxia'], faixa = {};
// música que deveria estar tocando agora: a do chefão (se ele já chegou e o arquivo existir) ou a da paisagem
function musicaAgora() {
  if (!J) return null;
  if (J.alertou) { const c = 'chefe_' + CF.chefeDaEtapa(J.etapa); if (faixaDe(c) || faixa[c] === null) if (faixa[c]) return c; }
  if (J.tema === 5 && !faixaDe('galaxia') && faixa.galaxia === false) return FAIXAS[4];
  return FAIXAS[J.tema];
}
function faixaDe(s) {
  if (typeof s === 'number') s = FAIXAS[s];
  if (!s) return null;
  if (faixa[s] === undefined) {
    faixa[s] = null; const inteira = s.startsWith('chefe_');   // a do chefão baixa inteira antes: na vitória ela pula pro final na hora, sem depender da internet
    fetch(`musica/${s}.mp3`, { method: inteira ? 'GET' : 'HEAD' }).then(async r => {
      if (r.ok && /audio|mpeg|octet/.test(r.headers.get('content-type') || '')) {
        const a = new Audio(inteira ? URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' })) : `musica/${s}.mp3`); a.dataset.nome = s; a.loop = true; a.volume = 0.45; a.preload = 'auto'; faixa[s] = a;
        if (musicaQuer && J && musicaAgora() === s) tocarMusica(true, true);
      } else faixa[s] = false;
    }).catch(() => { faixa[s] = false; });
  }
  return faixa[s] || null;
}
// o chefão caiu: a música pula pro final e acaba junto com a volta pro hangar (tempos em campanha.js)
function musicaFinal(q) {
  const F = faixa['chefe_' + q]; if (!F) return;
  try { F.loop = false; F.currentTime = CP.FINAL[q][0]; } catch {}
}
let tocandoAgora = null;
// nas cenas do cockpit a música fica abafada (como se viesse de fora da cabine) e bem mais baixa; na volta ela abre de novo
const ABAFA = { volume: 0.45, corte: 700, fecha: 0.22, abre: 0.7 };
function abafarMusica(on) {
  const a = AC, F = tocandoAgora && faixa[tocandoAgora]; if (!a || (on && (a.state !== 'running' || !F))) return;
  if (on && !F.no) try { const s = a.createMediaElementSource(F), f = a.createBiquadFilter(), g = a.createGain(); f.type = 'lowpass'; f.Q.value = 0.8; f.frequency.value = 20000; s.connect(f); f.connect(g); g.connect(a.destination); F.no = { f, g }; } catch (e) { console.warn('abafar', e); return; }
  const t = a.currentTime; for (const s in faixa) { const n = faixa[s] && faixa[s].no; if (!n) continue; const q = on && faixa[s] === F, d = q ? ABAFA.fecha : ABAFA.abre;
    for (const [p, v] of [[n.f.frequency, q ? ABAFA.corte : 20000], [n.g.gain, q ? ABAFA.volume : 1]]) { const v0 = p.value; p.cancelScheduledValues(t); p.setValueAtTime(v0, t); p.exponentialRampToValueAtTime(v, t + d); } }
}
function tocarMusica(on, doComeco) {
  musicaQuer = on;
  const quer = on && musicaLigada;
  const nome = musicaAgora(), F = nome ? faixaDe(nome) : null;
  tocandoAgora = nome;
  for (const s in faixa) if (faixa[s] && faixa[s] !== F) faixa[s].pause();
  if (F) { if (F.no) audio(); if (MP3) MP3.pause(); if (SYN) SYN.parar(); if (doComeco) { F.currentTime = 0; F.loop = true; } if (quer && !(J && J.vit && F.ended)) F.play().catch(() => {}); else F.pause(); return; }
  if (MP3) { if (doComeco) MP3.currentTime = 0; if (quer) MP3.play().catch(() => {}); else MP3.pause(); return; }
  const a = audio(); if (!a) return;
  if (!SYN) SYN = criarMusica(a, a.destination);
  if (quer) SYN.tocar(doComeco); else SYN.parar();
}
function alternarMusica() {
  musicaLigada = !musicaLigada;
  try { localStorage.setItem('rs_musica', musicaLigada ? '1' : '0'); } catch {}
  desenharOpcoes();
  tocarMusica(musicaQuer);
  trilhaMenu();
}

const TELAS = ['telaInicio', 'telaComo', 'telaOpc', 'telaSala', 'telaFim', 'telaPorta']; let telaAtual = 'telaInicio', medirMenu = 0;
function mostrar(id) {
  setTimeout(trilhaMenu, 0);
  TELAS.forEach(t => { $(t).hidden = t !== id; }); telaAtual = id; medirMenu = 0;
  $('hud').hidden = id !== null;
}
let toastT = 0;
function toast(msg, ms = 2200) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, ms); }
const bonecoSVG = (look, tam) => (AV && look ? AV.avatarSVG(look, tam, {}) : '');
const meuNome = () => PERFIL.tag || ($('nome').value.trim() || 'Piloto');
// ---------- quem não curte o fundo do mar ----------
// Se alguém da partida desligou o mergulho (Opções) ou tem a conta nesta lista, a perseguição debaixo d'água é pulada pra todo mundo
// e a luta segue normal na superfície. A lista guarda só a marca do e-mail (rede.marcaDoEmail), nunca o e-mail: o código é público.
const SEM_MERGULHO = ['18f27a68baf934b2afe8494a37f4b3fd9373404341b7e41916ae5c63dad1e35e'];
let marcaEmail = ''; try { marcaEmail = localStorage.getItem('rs_marca') || ''; } catch {} const euMergulho = () => HG.mar != null ? HG.mar === 1 : !SEM_MERGULHO.includes(marcaEmail);
const pulaMar = () => J.tema === 0 && J.ids.some(uid => uid === J.eu ? !euMergulho() : !!(M.players[uid] || {}).seco);
const publico = () => ({ ...(euMergulho() ? { seco: null } : { seco: 1 }), name: meuNome().slice(0, 14), look: PERFIL.look || null, aviao: { ...MEU_AVIAO, ...LJ.visual(HG) } });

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
// opções (na tela inicial e no pause são os mesmos botões, marcados com data-op)
const OPCOES = {
  musica: () => ['Música', musicaLigada ? 'Ligada' : 'Desligada', musicaLigada], som: () => ['Efeitos sonoros', somLigado ? 'Ligados' : 'Desligados', somLigado],
  mar: () => ['Mergulho no mar', euMergulho() ? 'Ligado' : 'Desligado', euMergulho()],
  graf: () => ['Gráficos', VISAO2 ? 'Novos' : 'Antigos', VISAO2], lados: () => ['Botões na tela', document.body.classList.contains('trocados') ? 'Bomba à esquerda' : 'Bomba à direita', true],
};
function desenharOpcoes() { for (const b of document.querySelectorAll('[data-op]')) { const [n, v, on] = OPCOES[b.dataset.op](); b.innerHTML = `<span>${n}</span><em class="${on ? 'on' : ''}">${v}</em>`; } $('btnMusicaJogo').classList.toggle('desligado', !musicaLigada); }
function trocarMar() { HG.mar = euMergulho() ? 0 : 1; salvarHangar(); desenharOpcoes(); if (M.code) rede.atualizarEu(M.code, publico()).catch(() => {}); }
function trocarGraficos() {
  VISAO2 = !VISAO2; try { localStorage.setItem('rs_graficos', VISAO2 ? 'novos' : 'antigos'); localStorage.removeItem('rs_fundo_leve'); } catch {}
  if (VISAO2) V3.preparar(); desenharOpcoes(); if (J) { nitidezDaTela(); document.body.classList.toggle('hd', cimaHD()); atualizarHud(true); }
}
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
function audio() { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch {} if (AC && AC.state !== 'running') AC.resume(); return AC; }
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
  } else if (tipo === 'raio' || tipo === 'fogo' || tipo === 'elo') {   // estalo elétrico, sopro de fogo e zunido do elo (bem baixinhos: tocam o tempo todo)
    const ag = performance.now(); if (tipo === 'fogo') { if (ag - (som.fogo || 0) < 190) return; som.fogo = ag; }
    const [dur, f0, f1, q, v] = { raio: [0.11, 4200, 1500, 1.4, 0.05 * forca], fogo: [0.3, 620, 900, 0.7, 0.035], elo: [0.22, 900, 2600, 6, 0.05] }[tipo], buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) { const u = i / d.length; d[i] = (Math.random() * 2 - 1) * (tipo === 'raio' ? (1 - u) * (Math.random() < 0.55 ? 1 : 0.1) : Math.sin(Math.PI * u)); }
    const s = a.createBufferSource(); s.buffer = buf; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); s.connect(f); f.connect(g); g.gain.setValueAtTime(v, t); s.start(t);
  } else if (tipo === 'tim' || tipo === 'pega') {   // ricochete e bumerangue de volta na mão
    const ag = performance.now(); if (tipo === 'tim') { if (ag - (som.tim || 0) < 90) return; som.tim = ag; }
    const o = a.createOscillator(); o.type = 'triangle'; o.connect(g); const f = tipo === 'tim' ? 2100 + Math.random() * 900 : 700; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(tipo === 'tim' ? f * 0.8 : 1300, t + 0.07); g.gain.setValueAtTime(tipo === 'tim' ? 0.016 : 0.045, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.1); o.start(t); o.stop(t + 0.11);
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
  aste: { hp: 8, r: 8, pts: 100 }, gelo: { hp: 2, r: 4.5, pts: 40 }, sonda: { hp: 16, r: 8, pts: 400 }, arma: { hp: 95, r: 11, pts: 3000 },
};
// ---------- fase do espaço: asteroides, anéis de Júpiter, buraco de minhoca e a outra galáxia ----------
function roteiroEspaco(semente, n, clima) {
  const r = rng(semente + 5 * 7919), L = [], dif = 1.9 + (clima ? 0.45 : 0), hpM = (1 + 0.55 * (n - 1)) * 1.8 * (clima ? 1.3 : 1), nada = { n: 0 }, T = TRECHO;
  const add = (tipo, t0, mov, x = {}) => { const b = TIPO[tipo]; L.push({ id: `a5x${L.length}`, tipo, t0, mov, r: b.r, pts: b.pts, ...x, hp: Math.ceil((x.hp || b.hp) * hpM) }); };
  const pedra = (t0, x0, R, v, vx = 0, tipo = 'aste') => add(tipo, t0, 'deriva', { x0, vx, v, r: R, hp: tipo === 'gelo' ? 1.2 : R * R * 0.14, sem: r(), pts: Math.round(R * 14), fogo: nada });
  const fila = (t, fogo) => { const x0 = 30 + r() * (W - 60), A2 = 18 + r() * 40, ph = r() * 6; for (let i = 0; i < 5; i++) add('caca', t + i * 0.34, 'mergulho', { x0, A: A2, w: 1.8, ph, v: 88, fogo: fogo && i % 2 === 0 ? { p: 'mira', ini: 0.8 + r() * 0.4, per: 9, n: 1 } : nada }); };
  const ve = t => { const xc = 50 + r() * (W - 100); for (let i = 0; i < 5; i++) { const o = i - 2; add('caca', t + Math.abs(o) * 0.2, 'curva', { x0: xc + o * 16, dx: o * 28, T: 3.8, yMax: H * 0.5, fogo: o % 2 === 0 ? { p: 'mira3', ini: 1.2, per: 9, n: 1 } : nada }); } };
  const sondas = (t, k) => { for (let i = 0; i < k; i++) add('sonda', t + i * 0.7, 'heli', { x0: W * (i + 1) / (k + 1), yP: 50 + r() * 60, fica: 6, saiLado: i % 2 ? 1 : -1, fogo: { p: i % 2 ? 'anel' : 'mira3', ini: 1.5, per: 1.7, n: 3, k: 8 } }); };
  const kamis = (t, k) => { for (let i = 0; i < k; i++) add('kami', t + i * 0.3, 'kami', { x0: 20 + r() * (W - 40), alvoX: 20 + r() * (W - 40), fogo: nada }); };
  const bombs = t => add('bomb', t, 'bomb', { x0: 50 + r() * (W - 100), v: 17, drop: r() < 0.5 ? 'bomba' : null, fogo: { p: 'anel', ini: 2, per: 1.7, n: 6, k: 12 } });
  // 1) cinturão de asteroides
  for (let t = 2.5; t < DUR * T.ANEL; t += 0.62 + r() * 0.5) { const g = r(); pedra(t, r() * W, g > 0.86 ? 17 + r() * 5 : 6 + g * 8, 42 + r() * 40, (r() - 0.5) * 34); }
  for (let t = 10; t < DUR * T.ANEL - 2; t += 7 + r() * 2) r() < 0.5 ? fila(t, true) : kamis(t, 4);
  // 2) anéis de Júpiter: paredes de gelo com uma passagem que anda
  { let vao = W / 2; for (let t = DUR * T.ANEL + 2.5; t < DUR * T.MINHOCA - 3; t += 2.5) { vao = clamp(vao + (r() - 0.5) * 110, 34, W - 34); for (let x = 6; x < W; x += 12.5) if (Math.abs(x - vao) > 25) pedra(t + r() * 0.35, x + (r() - 0.5) * 5, 4 + r() * 3.4, 74, 0, 'gelo'); } }
  for (let t = DUR * T.ANEL + 5; t < DUR * T.MINHOCA - 5; t += 6.5 + r() * 2) [() => ve(t), () => sondas(t, 2), () => fila(t, true)][Math.floor(r() * 3)]();
  // 3) dentro do buraco de minhoca: fragmentos vindo muito rápido
  for (let t = DUR * (T.MINHOCA + 0.02); t < DUR * T.GALAXIA - 1.6; t += 0.30) pedra(t, 10 + r() * (W - 20), 4 + r() * 5, 185 + r() * 60, (r() - 0.5) * 30, r() < 0.5 ? 'gelo' : 'aste');
  // 4) a outra galáxia: a guarda de elite
  for (let t = DUR * T.GALAXIA + 2; t < DUR - 6; t += (2.1 + r() * 1.4) / (dif / 1.9)) [() => ve(t), () => sondas(t, 2 + (r() < 0.4 ? 1 : 0)), () => fila(t, true), () => kamis(t, 6), () => bombs(t)][Math.floor(r() * 5)]();
  let np = 0; for (let t = 6; t < DUR - 6; t += 9 + r() * 3) { if (t > DUR * T.MINHOCA - 1 && t < DUR * T.GALAXIA) continue; add('port', t, 'curva', { x0: 40 + r() * (W - 80), dx: (r() - 0.5) * 60, T: 6, yMax: H * 0.42, drop: ['arma', 'escudo', 'arma', 'bomba', 'ala', 'vida', 'arma', 'furia', 'escudo', 'vida'][np++ % 10], fogo: nada }); }
  L.push({ id: 'chefe5', tipo: 'chefe', chefe: 'final', t0: DUR, mov: 'chefe', hp: Math.ceil(CF.HP.final * hpM), r: 22, pts: 50000, fogo: { p: 'chefe', ini: FN.CHEGADA + 1.2, per: 0.25, n: 99999 } });
  for (let i = 0; i < 40; i++) add('port', DUR + 16 + i * 15, 'curva', { x0: i % 2 ? 30 : W - 30, dx: i % 2 ? 60 : -60, T: 6, yMax: H * 0.56, drop: ['escudo', 'arma', 'bomba', 'vida', 'furia', 'ala'][i % 6], doChefe: 'chefe5', fogo: nada });
  L.sort((a, b) => a.t0 - b.t0); for (const e of L) e.dur = duracao(e); return L;
}
function gerarRoteiro(semente, etapa, n, facil = false, clima = false) {
  if (etapa === ETAPAS) return roteiroEspaco(semente, n, clima);
  // facil: etapa 1 sem clima extremo — pensada pra quem está jogando pela primeira vez
  const r = rng(semente + etapa * 7919);
  const L = [];
  const dif = 1 + (etapa - 1) * 0.22 + (clima ? 0.45 : 0);   // no clima extremo os inimigos são mais agressivos
  const hpM = (1 + 0.55 * (n - 1)) * (1 + 0.22 * (etapa - 1)) * (facil ? 0.75 : 1) * (clima ? 1.3 : 1);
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
  L.push({ id: `chefe${etapa}`, tipo: 'chefe', chefe: qual, t0: DUR, mov: 'chefe', hp: Math.ceil(CF.HP[qual] * hpM * (facil ? 1.23 : 1)), r: chefe.r, pts: chefe.pts, fogo: { p: 'chefe', ini: 3.2, per: 0.25, n: 99999 } });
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
    case 'deriva': return (H + 150) / e.v;
    case 'chefe': case 'arma': return 1e9;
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
    case 'deriva': return [e.x0 + e.vx * tau, -40 + e.v * tau];
    case 'arma': { const [x, y] = FN.pos(tau, W); return [x + FN.ONDE[e.i][0], y + FN.ONDE[e.i][1]]; }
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
    p = cena.tema === 5 ? { hs: null, spots: [], props: [], wy0: (k + 1) * CH, dados: true } : A.gerarPedacoHD(k, cena.semente, cena.tema, W, CH, MARG, C.CAM.Q, VISAO2);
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
function nuvensDaCena(cena, S) { if (cena.tema === 5) return []; const [a, b] = faixaVisivel(S); return NV.nuvensNoTrecho(cena.semente + 7, a - 220, b + 260, W); }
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

// =====================================================================
//                              PARTIDA
// =====================================================================
function novaPartida({ semente, inicio, online, ids, etapa = 1, clima = false, tema = null }) {
  ajustar();
  $('treino').hidden = true; ['btnGiro', 'btnBomba'].forEach(b => $(b).classList.remove('destaque'));
  const eu = online ? rede.meuId() : 'eu';
  ids = ids || [eu];
  J = {
    clima, online, ids, eu, euIdx: Math.max(0, ids.indexOf(eu)), semente, etapa, inicio,
    p: { x: W / 2, y: H - 40, vivo: true, vidas: 3, bombas: 3, arma: (HG.armas || AR_.PADRAO).find(a => a !== 'elo'), nivel: 1, inv: 0, morteEm: 0, pts: 0, kills: 0, bombaN: 0, cd: 0, cdM: 0, fora: false, escudo: false, alaAte: 0, furiaAte: 0, cdAla: 0, ala: [{ x: W / 2, y: H }, { x: W / 2, y: H }], giroAte: 0, giroCd: 0, giroDir: 1, ultDir: 1, ultDx: 0, ultDy: -1, giroTipo: 'giro', ptsBanco: 0, ptsEtapa: 0, apoioT: 1, trasT: 0, rastroT: 0 },
    rem: {}, balas: [], balasRem: [], balasInim: [], claroes: [], part: [], ondas: [], crateras: [],
    itens: new Map(), pegos: new Set(), mortos: new Set(), meuDano: {}, danoPend: {}, ultHit: {}, flash: {},
    chao: new Map(), tUlt: null, fim: false, chefeMorto: 0, alertou: false, envT: 0, danoT: 0, hudT: 0, fade: 1, tremer: 0,
    pausa: 0, toques: null, teclas: {},
  };
  BONUS = LJ.bonus(HG);
  J.p.vidas += BONUS.vidaExtra; J.temaLivre = tema;
  if (etapa > 1 || clima) J.p.nivel = clima || etapa >= 4 ? 3 : 2;   // quem pula fases não começa com a arma no nível 1
  comecarEtapa(etapa, inicio); J.temaLivre = null;
  fase = 'jogo'; mostrar(null);
  tocarMusica(true, true);
  $('pausa').hidden = true; $('fora').hidden = true;
  montarEquipe();
}
function comecarEtapa(etapa, inicio, clima = J.clima) {
  J.etapa = etapa; J.inicio = inicio; J.clima = clima; DUR = durDe(etapa); J.vit = null; J.negro = null; J.negroId = null; J.premio = null; J.fin = null; J.armas = [];
  J.tema = RECORTE ? RECORTE.tema : PAISAGEM != null && !J.online ? PAISAGEM : J.temaLivre != null && etapa !== ETAPAS ? J.temaLivre : A.temaDaEtapa(J.semente, etapa); faixaDe(J.tema); faixaDe('chefe_' + CF.chefeDaEtapa(etapa)); if (somLigado) SN.carregar(audio());
  J.facil = etapa === 1 && !J.clima;
  if (J.online && etapa === 1 && !jaFez('rs_treino')) setTimeout(() => { if (J && J.online) iniciarTreino(true); }, 50);
  if (etapa >= 4) { V3.preparar(); if (!N3.pronto('c_final')) N3.carregar('c_final', 'modelos/chefes/final2.glb'); }
  if (etapa === ETAPAS) J.fin = FN.novo(DUR + FN.CHEGADA);
  J.roteiro = gerarRoteiro(J.semente, etapa, J.ids.length, J.facil, J.clima);
  J.cena = { semente: J.semente + etapa * 101, tema: J.tema, pedacos: new Map(), onPedaco: (k, p) => criarTerrestres(k, p) };
  J.chao.clear(); J.mortos.clear(); J.itens.clear(); J.balasInim = []; J.crateras = []; J.quedas = []; J.ultPartes = null; J.avaria = 0; J.entrou = 0; J.golpe = null; J.dupla = null; J.apresenta = false; J.raspao = { n: 0, ate: 0, txt: 0, seg: 0, ult: 0 }; J.lento = J.lentoAlvo = 0; J.lentoEm = -1e9; J.p.lm = 0; for (const u in J.rem || {}) J.rem[u].lm = 0; J.caiu = J.apanhou = J.bombou = false; J.p.pq = null; J.p.pqId = 0;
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
const tempoEtapa = () => (agoraMs() - J.inicio - (J.lento || 0)) / 1000;
// ---------- câmera lenta do raspão na perseguição (pedido do Lucas, 26/12/2026) ----------
// O relógio da etapa é o mesmo pra todos, então a lentidão também tem que ser: cada raspão atrasa o relógio de TODO mundo no mesmo tanto.
// J.lentoAlvo = atraso total combinado (soma dos raspões de todos); J.lento vai até lá aos poucos, e é essa subida que se vê como câmera lenta.
const LENTO = { DUR: 500, K: 0.32, PAUSA: 2000 };   // ms de câmera lenta, velocidade durante ela, e intervalo mínimo entre duas
function pedirLento() { const p = J.p, ag = performance.now(); if (!camLigada() || cenaNaTela || J.vit || J.lento < J.lentoAlvo || ag - (J.lentoEm || -1e9) < LENTO.PAUSA) return; p.lm = (p.lm || 0) + 1; J.envT = 0; somarLento(); }
function somarLento() { let n = J.p.lm || 0; for (const uid of J.ids) if (uid !== J.eu && J.rem[uid]) n += J.rem[uid].lm || 0; const a = n * LENTO.DUR * (1 - LENTO.K); if (a > J.lentoAlvo) { J.lentoAlvo = a; J.lentoEm = performance.now(); } }
function passoLento(dt) { if (!(J.lento < J.lentoAlvo)) return dt; const q = Math.min(J.lentoAlvo - J.lento, dt * 1000 * (1 - LENTO.K)); J.lento += q; return Math.max(0.001, dt - q / 1000); }
const rolagem = t => t * VEL + (J && J.rolX || 0);   // rolX: o quanto o chão andou durante o treino
const telaY = (wy, S) => S + H - wy;

function brutoDe(e) {   // dano somado de todo mundo
  let d = J.meuDano[e.id] || 0; const dr = M.partida.dano || {};
  if (J.online) for (const uid of J.ids) if (uid !== J.eu && dr[uid] && dr[uid][e.id]) d += dr[uid][e.id];
  return d;
}
function vidaDe(e) {
  const d = brutoDe(e);
  if (e.chefe === 'final' && J.fin) return FN.vida(J.fin, e.hp, d, tempoEtapa());
  return e.hp - d;
}
// Chefão não pode evaporar (26/12/2026: com o míssil no nível 4 o da etapa 1 caía em 8 s, antes de a perseguição começar aos 10 s).
// 1) antes da perseguição ele não passa de METADE da vida (ela começa sozinha assim que ele cai pra CEDO); 2) na etapa 1, dano acima de um
// ritmo (por segundo e por jogador) vale só uma parte: arma fraca não muda nada, arma forte ainda é melhor, mas não apaga o chefão.
const CEDO = 0.7, PISO = 0.5, RITMO = { cima: [16, 0.35], perseguicao: [8, 0.03] };
function danoNoChefe(e, d) {
  if (J.facil && !J.treino) { const [r, resto] = RITMO[camLigada() ? 'perseguicao' : 'cima'], ag = performance.now(); J.folga = Math.min(r, (J.folga == null ? r : J.folga) + r * Math.max(0, ag - (J.folgaEm || ag)) / 1000); J.folgaEm = ag; const cheio = Math.min(d, J.folga); J.folga -= cheio; d = cheio + (d - cheio) * resto; }
  const K = J.cam; if (K && K.prep && !K.acabou && K.tIni == null && !J.treino && e.chefe !== 'final') d = Math.max(0, Math.min(d, vidaDe(e) - e.hp * PISO));
  return d;
}
function danificar(e, d) {
  if (J.mortos.has(e.id) || (e.chefe === 'final' && J.fin && J.fin.modo === 'corrida')) return;
  if (e.tipo === 'chefe') d = danoNoChefe(e, d);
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
  if (b.preso) { b.t = (b.t || 0) + dt; b.ox = b.oy = 0; b.x += b.vx * dt; b.y += b.vy * dt; return; }   // o buraco negro pegou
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
  let v = 60 * (1 + 0.08 * (J.etapa - 1)) * (J.facil ? 0.8 : 1) * (J.clima ? 1.25 : 1.18);
  // chefão: tiros mais rápidos e, abaixo da metade da vida, entra "com raiva"
  const raiva = e.tipo === 'chefe' && vidaDe(e) < e.hp * (J.clima ? 0.75 : 0.5);
  if (e.tipo === 'chefe') v *= (J.facil ? 1.05 : 1.2) * (raiva ? 1.1 : 1);
  const [tx, ty] = alvoPara(e.id, k);
  const a = Math.atan2(ty - y, tx - x);
  if (e.chefe === 'final') { const F = J.fin, u = t - F.ini; if (F.modo !== 'luta' || u < 1.2) return; J.miraBala = [e.id, k]; J.giroBala = 0; FN.disparo(k, F.fase, x, y - 4, [tx, ty], balaInim, 60 * (J.clima ? 1.5 : 1.28), q => { J.tipoBala = q; }, g => { J.giroBala = g; }); return; }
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
  const quantos0 = lista.length, B = (dx, ang, tipo, dmg, extra = {}) => lista.push({ x: x + dx, y: y - 8, vx: Math.sin(ang) * 300, vy: -Math.cos(ang) * 300, tipo, dmg, ...extra });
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
  } else if (p.arma !== 'verde') {
    const uid = p === J.p ? J.eu : J.ids.find(u => J.rem[u] === p), par = p.arma === 'elo' ? parceiroDe(uid, x, y) : null;
    AR_.atirar(p, lista, x, y, B, {
      par,
      raio: (dmg, saltos) => { if (camLigada()) lista.push({ x, y: y - 8, vx: 0, vy: -300, tipo: 'r', dmg, saltos, larg: 20 }); else raioEmCadeia(x, y, dmg * (visual ? 0 : BONUS.dano), saltos, visual); },
      onda: dmg => { lista.push({ x: (x + par.x) / 2, y: (y + par.y) / 2 - 8, dx: (par.x - x) / 2, dy: (par.y - y) / 2, vx: 0, vy: -250, tipo: 'e', dmg, forca: 1, fura: new Set(), h: ((p.h || 0) + (par.h || 0)) / 2 }); if (!visual) som('elo'); },
    });
    if (!visual && p.arma === 'chama') som('fogo');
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
    if (BONUS.dano !== 1) for (let i = lista.length - 1; i >= quantos0; i--) { lista[i].dmg *= BONUS.dano; lista[i].mult = 1; }
    if (BONUS.lateral) { B(-6, -0.55, 'l', 0.7 * BONUS.dano, { mult: 1 }); B(6, 0.55, 'l', 0.7 * BONUS.dano, { mult: 1 }); }
  }
  if (!visual && Math.random() < 0.3) som('tiro');
}

// ---------- armas novas: raio em cadeia e elo (armas.js) ----------
// fere um alvo num ponto; nos chefões especiais vale a mesma conta dos tiros (escudo, casco, cabeça...)
function ferir(e, d, x, y) {
  if (e.tipo === 'chefe' && e.chefe !== 'fortaleza') { const m = CF.acerto(e.chefe, e, x, y, e.tau, W, H); if (m == null) return false; if (m > 0) danificar(e, d * m); return true; }
  danificar(e, d); return true;
}
const alvosDoRaio = () => (J.alvosTiro || []).filter(e => !J.mortos.has(e.id) && e.x != null && e.y > -4 && e.y < H && e.x > -4 && e.x < W + 4);
function raioEmCadeia(x, y, dmg, saltos, visual) {
  const R = AR_.RAIO, L = alvosDoRaio(), pts = [[x, y - 8, false]]; let px = x, py = y - 8, d = dmg; const ja = new Set();
  for (let i = 0; i <= saltos; i++) {
    let me = null, md = 1e9; for (const e of L) { if (ja.has(e.id)) continue; const dx = e.x - px, dy = e.y - py, q = Math.hypot(dx, dy) - e.r * 0.6; if (i ? q > R.PULO : dy > 4 || Math.abs(dx) > R.LADO + e.r || q > R.LONGE) continue; const nota = i ? q : q + Math.abs(dx) * 1.2; if (nota < md) { md = nota; me = e; } }
    if (!me) break; ja.add(me.id); px = me.x; py = me.y; pts.push([px, py, !!me.wy]);
    if (!visual) ferir(me, d, px, py); for (let k = 0; k < 3; k++) J.part.push({ tipo: 'p', x: px, y: py, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90, vida: 0.2, max: 0.2, cor: '#fff7a8' }); d *= R.PERDE;
  }
  if (pts.length < 2) pts.push([x + (Math.random() - 0.5) * 26, y - 40 - Math.random() * 14, false]);   // sem ninguém na frente: só uma faísca curta
  (J.arcos = J.arcos || []).push({ pts, em: performance.now(), a: visual ? 0.55 : 1 }); if (J.arcos.length > 24) J.arcos.shift(); if (!visual) som('raio', pts.length > 2 ? 1 : 0.5);
}
// a nave viva mais perto daquela pessoa (o outro lado do elo)
function parceiroDe(uid, x, y) {
  let me = null, md = 1e9; for (const u of J.ids) { if (u === uid) continue; const q = u === J.eu ? J.p : J.rem[u]; if (!q || !(u === J.eu ? q.vivo : q.v)) continue; const d = Math.hypot(q.x - x, q.y - y); if (d < md) { md = d; me = { uid: u, x: q.x, y: q.y, h: q.h || 0 }; } }
  return me;
}
function elos() {
  if (!J || J.ids.length < 2) return []; const L = [];
  for (const u of J.ids) { const q = u === J.eu ? J.p : J.rem[u]; if (!q || q.arma !== 'elo' || !(u === J.eu ? q.vivo : q.v)) continue; const b = parceiroDe(u, q.x, q.y); if (b) L.push({ uid: u, x: q.x, y: q.y, b, n: q.nivel - 1 }); }
  return L;
}
// o feixe queima quem encostar e corta tiros inimigos (uns tantos por segundo, igual pros dois lados do elo)
function passoElo(dt) {
  if (J.p.arma === 'elo' && !emGrupo()) { J.p.arma = roda()[0]; atualizarHud(true); }   // ficou sozinho no meio da partida
  J.eloCorta = J.eloCorta || {};
  for (const E of elos()) {
    if (E.uid === J.eu) { J.p.eloT = (J.p.eloT || 0) + dt; if (J.p.eloT >= 0.1) { const d = AR_.ELO.FEIXE[E.n] * J.p.eloT * BONUS.dano; J.p.eloT = 0; for (const e of alvosDoRaio()) { const [x, y, q] = AR_.noSegmento(E.x, E.y, E.b.x, E.b.y, e.x, e.y); if (q < e.r + 2.5 && ferir(e, d, x, y)) J.part.push({ tipo: 'p', x, y, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, vida: 0.2, max: 0.2, cor: '#dfe8ff' }); } } }
    let c = Math.min(2, (J.eloCorta[E.uid] || 0) + AR_.ELO.CORTA[E.n] * dt);
    for (let i = J.balasInim.length - 1; i >= 0 && c >= 1; i--) { const b = J.balasInim[i]; if (b.preso) continue; const q = AR_.noSegmento(E.x, E.y, E.b.x, E.b.y, b.x, b.y); if (q[2] > 3.6 + Math.hypot(b.vx, b.vy) * dt * 0.6) continue; c--; J.balasInim.splice(i, 1); for (let k = 0; k < 4; k++) J.part.push({ tipo: 'p', x: b.x, y: b.y, vx: (Math.random() - 0.5) * 80, vy: (Math.random() - 0.5) * 80, vida: 0.25, max: 0.25, cor: '#dfe8ff' }); }
    J.eloCorta[E.uid] = c;
  }
}
// raios e feixes por cima das nuvens e do clima. cA = quanto da tela já é a perseguição
function desenharArcos(tempo, cA) {
  const ag = performance.now(), ALT = C.CAM.ALT; J.arcos = (J.arcos || []).filter(q => ag - q.em < 150); if (cenaAgora(tempoEtapa())) return; const ga = ctx.globalAlpha;
  if (cA < 1) { ctx.globalAlpha = ga * (1 - cA); for (const q of J.arcos) { const P = q.pts.map(([x, y, chao]) => C.proj(x, y, chao ? 2 : ALT)); AR_.relampago(ctx, P, 1.5, '#ffe92e', q.a * (1 - (ag - q.em) / 190), 1 + Math.floor(ag / 45) % 997); LZ.ponto(ctx, P[P.length - 1][0], P[P.length - 1][1], 8, '#ffe92e', 0.8 * q.a * (1 - (ag - q.em) / 150)); } }
  for (const E of elos()) { const a = cA > 0.5 ? PS.telaDe(E.uid) : C.proj(E.x, E.y - 1, ALT), b = cA > 0.5 ? PS.telaDe(E.b.uid) : C.proj(E.b.x, E.b.y - 1, ALT); if (a && b) { ctx.globalAlpha = ga; AR_.feixe(ctx, a, b, 1.3 + E.n * 0.25, tempo, E.uid === J.eu ? 1 : 0.8); } }
  ctx.globalAlpha = ga;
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
  const R = roda(), n = Math.floor(tempoEtapa() / 1.8) + it.ph; return R[(n % R.length + R.length) % R.length];
}
function pegar(it) {
  const p = J.p, c = corItem(it);
  J.itens.delete(it.id); J.pegos.add(it.id); feito('ima');
  if (J.online && M.code) rede.pegarItem(M.code, it.id).catch(() => {});
  som('item');
  if (c === 'bomba') { p.bombas = Math.min(6, p.bombas + 1); texto(it.x, it.y, 'BOMBA!'); }
  else if (c === 'escudo') { p.escudo = true; texto(it.x, it.y, 'ESCUDO!'); }
  else if (c === 'ala') { p.alaAte = agoraMs() + 20000; p.ala = [{ x: p.x, y: p.y }, { x: p.x, y: p.y }]; texto(it.x, it.y, 'ALAS!'); }
  else if (c === 'furia') { p.furiaAte = agoraMs() + 8000; texto(it.x, it.y, 'FÚRIA!'); }
  else if (c === 'vida') { p.vidas = Math.min(6, p.vidas + 1); texto(it.x, it.y, '+1 VIDA'); }
  else {
    if (p.arma === c) { p.nivel = Math.min(4, p.nivel + 1); texto(it.x, it.y, p.nivel === 4 ? 'NÍVEL MÁX!' : 'FORÇA +1'); }
    else { p.arma = c; p.cdM = 0; texto(it.x, it.y, NOME_ARMA[c]); }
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
  if (porMim) { J.p.pts += e.pts; J.p.kills++; feito('cacador'); if (BONUS.onda && e.tipo !== 'chefe' && (J.p.abates = (J.p.abates || 0) + 1) > 10) { J.p.abates = 0; ondaDeChoque(x, y); } }
  if (VISAO2 && J.tema !== 5 && !e.chao && e.tipo !== 'chefe' && e.t0 != null) { const u = tempoEtapa() - e.t0, [x1, y1] = pos(e, u), [x2, y2] = pos(e, u + 0.1); (J.quedas = J.quedas || []).push({ tipo: e.tipo, x, y, ang: angSuave(e, tempoEtapa()), vx: (x2 - x1) * 10, vy: (y2 - y1) * 10, id: 0, sem: Math.floor(Math.random() * 9999) }); if (J.quedas.length > 14) J.quedas.shift(); }
  if (e.tipo === 'chefe') {
    J.chefeMorto = agoraMs();
    for (let i = 0; i < 9; i++) setTimeout(() => { if (J) explodir(x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 40, 2); }, i * 220);
    J.p.pts += 5000; J.balasInim = [];
    vencerChefe(e, x, y); golpeFinal();
    return;
  }
  if (e.tipo === 'arma') { for (let i = 0; i < 5; i++) setTimeout(() => { if (J) explodir(x + (Math.random() - 0.5) * 22, y + (Math.random() - 0.5) * 18, 1.8); }, i * 130); J.tremer = 0.6; som('bomba'); }
  if (camLigada() && !e.chao) PS.estouroNoPlano(x, y, (J.p.h || 0) * 0.85, 1.3);
  if (e.chao) { J.crateras.push({ wx: e.wx, wy: e.wy }); explodir(x, y, 1, true); }
  else explodir(x, y, e.tipo === 'bomb' ? 2 : e.tipo === 'aste' ? Math.max(0.7, e.r / 9) : e.tipo === 'gelo' ? 0.5 : 1);
  if (e.drop) soltarItem(e, x, y);
}
// o chefão caiu: ganha o item dele, a música pula pro final e a volta pro hangar acontece no último acorde
function vencerChefe(e, x, y) {
  const q = e.chefe || 'fortaleza', k = CP.premio(J.etapa, J.clima), novo = k === 'livre' ? CP.LIVRE : CP.PASSES[k];
  J.vit = { t0: tempoEtapa(), dur: CP.tempoFinal(q), q, x, y }; J.premio = { k, it: novo, x, y, pego: false };
  CP.ganhar(HG.itens, k); salvarHangar();   // guarda na hora (se fechar o jogo no meio da festa, não perde)
  musicaFinal(q);
  feito('primeira'); if (!J.apanhou && J.etapa >= 2) feito('intocavel'); if (!J.caiu) feito('perfeito'); if (!J.bombou) feito('firme'); if (J.etapa === ETAPAS) { feito('espaco'); if (J.clima) feito('heroi'); } if (J.clima) feito('tempestade');
  if (!FINAL_()) banner(`ETAPA ${J.etapa} CONCLUÍDA`, `${CF.NOME[q]} caiu!`, 3000);
}
function atualizarVitoria(t, dt) {
  const V = J.vit, u = t - V.t0, p = J.p, Q = J.premio, falta = V.dur - u;
  if (FINAL_()) atualizarFimDela(t, u, V);
  const ti = FINAL_() ? V.dur * 0.66 : J.golpe ? CB.GOLPE + 0.3 : 2.6;
  if (Q && !Q.pego && u > ti) {   // o item sai dos destroços e vem até a nave
    const a = u - ti, tx = p.vivo ? p.x : W / 2, ty = p.vivo ? p.y - 12 : H * 0.6, k = Math.min(1, dt * (a < 1 ? 1.2 : 1 + a * a * 1.4)); Q.vis = true;
    Q.x += ((a < 1 ? W / 2 : tx) - Q.x) * k; Q.y += ((a < 1 ? H * 0.42 : ty) - Q.y) * k;
    if (a > 1 && (Math.hypot(Q.x - tx, Q.y - ty) < 9 || a > 3.6)) { Q.pego = true; Q.vis = false; som('item'); for (let i = 0; i < 26; i++) { const g = i / 26 * 6.283; J.part.push({ tipo: 'p', x: tx, y: ty, vx: Math.cos(g) * 80, vy: Math.sin(g) * 80, vida: 0.6, max: 0.6, cor: Q.it.cor }); } banner('VOCÊ GANHOU', Q.it.nome, Math.max(1800, (falta - 1.6) * 1000)); }
  }
  if (falta < 1.9 && !V.sai) { V.sai = true; V.vel = 0; som('giro'); }   // acelera e sai de cena pelo alto
  if (falta < 0.8) J.fade = Math.max(J.fade, clamp(1 - falta / 0.8, 0, 1) + dt * 1.5);
  if (u >= V.dur && !V.fim) { V.fim = true; fimDaEtapa(); }
}
function fimDaEtapa() {
  if (!J || J.fim) return;
  if (!CP.proxima(J.etapa, J.clima)) { terminar(true); return; }
  if (!J.online) abrirPorta('campanha');
  else if (M.host) rede.atualizarMeta(M.code, { porta: J.etapa }).catch(() => {});
}
function proximaEtapa() {
  if (!J || J.fim) return;
  const ini = agoraMs() + 4200, px = CP.proxima(J.etapa, J.clima);
  if (J.online) rede.atualizarMeta(M.code, { ...px, inicio: ini, porta: 0, tema: null }).catch(() => {});
  else comecarEtapa(px.etapa, ini, px.clima);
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
  // manobra em dupla: se um amigo acabou de esquivar (o anel dele ainda está aceso), as duas naves se juntam
  if (J.online && !J.vit && agora > (J.duCd || 0) && !cenaNaTela) { const par = J.ids.find(uid => uid !== J.eu && J.rem[uid] && convidando(uid)); if (par) { p.duN = (p.duN || 0) + 1; p.duC = par; J.envT = 0; comecarDupla(J.eu, par, true); } }
}
function brilho(x, y, cor) { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; J.part.push({ tipo: 'p', x, y, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, vida: 0.35, max: 0.35, cor }); } }
// rastro atrás do avião (aparência comprada no porta-aviões)
function soltarRastro(tipo, x, y) {
  if (!tipo || tipo === 'nenhum') return;
  const q = { tipo: 'rastro', r: tipo, x: x + (Math.random() - 0.5) * 2, y: y + 10, vx: 0, vy: VEL + 30, vida: 0.7, max: 0.7 };
  if (tipo === 'arcoiris') { q.cor = ['#ff3b3b', '#ff9f1a', '#ffe14d', '#3ddc6b', '#3aa0ff', '#9b6bff'][Math.floor(performance.now() / 60) % 6]; q.vida = q.max = 0.5; }
  else if (tipo === 'faiscas') { q.cor = Math.random() < 0.5 ? '#fff08a' : '#ffb347'; q.vx = (Math.random() - 0.5) * 30; q.vida = q.max = 0.45; }
  else if (tipo === 'cometa') { q.cor = ['#ffffff', '#bfeaff', '#5fb8ff', '#2f7dff'][Math.floor(Math.random() * 4)]; q.vx = (Math.random() - 0.5) * 9; q.vida = q.max = 0.55; }
  else if (tipo === 'fita') { const f = performance.now() / 130; for (const s of [-1, 1]) J.part.push({ ...q, x: x + s * Math.sin(f) * 5, cor: s > 0 ? '#ff8a2a' : '#46c8ff', vida: 0.6, max: 0.6 }); return; }
  else if (tipo === 'coracoes') { q.cor = '#ff3d7f'; q.vida = q.max = 0.9; q.vx = (Math.random() - 0.5) * 12; }
  else q.cor = '#e8eef5';
  J.part.push(q);
}

// ---------- momentos de cinema (contas e desenhos em drama.js) ----------
const COR_NOME = { fortaleza: '#ff8a2a', tufao: '#36c8f0', serpente: '#3ad6b8', mae: '#b86bff', final: '#ff4a3c' };
// tiro passou raspando: zunido do lado certo, risco de luz e pontos (emendou outro em seguida, vale mais)
function raspou(lado, x, y) {
  const p = J.p, R = J.raspao, ag = agoraMs(); if (!p.vivo || J.vit || J.treino) return;
  R.seg = ag - R.ult < 3000 ? R.seg + 1 : 1; R.ult = ag; feito('nervos'); feito('porumfio', R.seg);
  R.n = ag < R.ate ? Math.min(DR.RASPAO.MAX, R.n + 1) : 1; R.ate = ag + DR.RASPAO.JANELA; const g = DR.RASPAO.PONTOS * R.n; p.pts += g; J.zuns = (J.zuns || []).filter(z => z.v > 0); J.zuns.push({ lado, v: 1 }); if (J.zuns.length > 6) J.zuns.shift();
  if (somLigado) SN.tocar(audio(), 'zun', 0.55 + 0.08 * R.n, 0.94 + 0.06 * R.n + Math.random() * 0.06, clamp(lado, -1, 1) * 0.8);
  if (ag > R.txt) { R.txt = ag + 260; texto(clamp(p.x + lado * 16, 30, W - 30), p.y - 13, `RASPOU! +${g}`); }
}
// cada degrau de vida perdido arranca placas do chefão
function passoDrama(t, dt) {
  const ch = chefeDoRoteiro(); for (const z of J.zuns || []) z.v -= dt * 3.4;
  if (ch && !J.chefeMorto && t > ch.t0 - 0.05) {
    const tipo = ch.chefe || 'fortaleza', tau = t - ch.t0, f = vidaDe(ch) / ch.hp;
    J.apresenta = tau < 2.5 && tipo !== 'final';   // na apresentação ninguém morre
    if (!J.entrou && tau < 1.5) { J.entrou = 1; }
    if (J.entrou === 1 && tau > 0.42) { J.entrou = 2; sn('impacto', 0.95); J.tremer = Math.max(J.tremer, 0.5); if (tipo === 'mae') J.clarao = 0.7; }
    if (tau < 1.3 && tipo !== 'final' && ch.x != null && !camLigada()) chegando(tipo, ch, tau);
    if (tipo !== 'final') { const n = DR.nivelAvaria(f); if (n > J.avaria) { J.avaria = n; soltarPlacas(ch, tipo, n); } }
  }
  if (J.dupla) passoDupla(dt);
}
function chegando(tipo, ch, tau) {
  const agua = [0, 1, 2].includes(J.tema), cor = tipo === 'fortaleza' ? '#ffffff' : tipo === 'mae' ? '#d9a8ff' : agua ? '#e4faff' : J.tema === 4 ? '#ffb347' : '#e8d8c0', n = tipo === 'mae' ? (tau < 0.7 ? 3 : 0) : 5;
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 30 + Math.random() * 90, q = tipo === 'mae' ? -1 : 1, r0 = q < 0 ? 60 : 4; J.part.push({ tipo: 'p', x: ch.x + Math.cos(a) * r0, y: ch.y + Math.sin(a) * r0 * 0.7, vx: Math.cos(a) * v * q, vy: Math.sin(a) * v * q * 0.8, vida: 0.6, max: 0.6, cor }); }
  if (tipo !== 'mae' && Math.random() < dt60()) J.ondas.push({ x: ch.x, y: ch.y, r: 6, vida: 0.5, choque: true });
}
const dt60 = () => 0.14;
function soltarPlacas(ch, tipo, n) {
  const x = ch.x || W / 2, y = ch.y || 70, L = (DR.AVARIA[tipo] || [])[Math.min(n, DR.AVARIA[tipo].length) - 1] || [0, 0]; sn('explosao', 0.55, 1.15);
  if (camLigada()) { PS.despedacar(n); return; }
  for (let i = 0; i < 3; i++) setTimeout(() => { if (J && !J.chefeMorto) explodir((ch.x || x) + L[0] + (Math.random() - 0.5) * 16, (ch.y || y) + L[1] + (Math.random() - 0.5) * 12, 1.2); }, i * 110);
  J.tremer = Math.max(J.tremer, 0.35); if (cimaHD()) (J.quedas = J.quedas || []).push({ tipo: 'placa', x: x + L[0], y: y + L[1], ang: 0, vx: 0, vy: 0, id: 0, sem: Math.floor(Math.random() * 9999), cor: { fortaleza: '#8a7a4a', tufao: '#5f7a72', serpente: '#5c6684', mae: '#6a5a86' }[tipo] });
}
// acrescenta fogo, inclinação e o jeito de chegar às peças 3D do chefão
function drama3D(e, partes, t, tempo) {
  const tipo = e.chefe || 'fortaleza', f = clamp(vidaDe(e) / e.hp, 0, 1), tau = t - e.t0, T_ = DR.torto(f, tempo, tipo), gs = partes.filter(q => q.parte === 'gomo'), ng = gs.length || 1; let j = 0;
  for (const q of partes) { const o = q.o = { ...(q.o || {}) }, gomo = q.parte === 'gomo', id = gomo ? ++j : 0; o.k = o.k ?? 1; o.rola = (o.rola || 0) + T_.rola * (gomo ? Math.sin(id * 1.3) : 1); o.incl = (o.incl || 0) + T_.incl; o.dy = (o.dy || 0) + T_.dy * (gomo ? 0.4 : 1); q.x += T_.dx * (gomo ? 0.3 : 1);
    o.fumo = gomo ? (DR.gomoQueima(ng - id, ng, f) ? [[0, 0, 0.55]] : o.fumo) : DR.fumos(tipo, f, tipo === 'serpente' ? 0.7 : 1).concat(o.fumo || []);
    const C_ = DR.chegada(tipo, tau, id); if (C_) { o.k *= C_.some ? 0.001 : C_.k; o.dy += C_.dy; o.rola += C_.rola; o.incl += C_.incl; } }
}
function golpeFinal() {   // o último tiro: câmera lenta girando em volta do chefão (cena em cabine.js)
  const K = J.cam || {}; if (FINAL_() || !K.cab || !CB.pronta()) return; J.golpe = { t0: performance.now(), mar: J.tema === 0 && camLigada() };
}
// ---------- manobra em dupla ----------
const convidando = uid => { const r = J.rem[uid]; return !!(r && r.v && r.giroIni && performance.now() - r.giroIni < DR.DUPLA.CONVITE) && agoraMs() > (J.duCd || 0); };
function comecarDupla(a, b, minha) {
  if (!J || !J.ids.includes(a) || !J.ids.includes(b) || J.vit) return; const ag = agoraMs();
  if (J.dupla && J.dupla.u < 1.5) { if (J.dupla.dono && a !== J.eu && a < J.eu) J.dupla.dono = false; return; }   // os dois apertaram juntos: vale uma só
  const P = q => q === J.eu ? J.p : J.rem[q] || J.p; J.dupla = { a, b, u: 0, dono: minha, ca: corHex(a), cb: corHex(b), x: (P(a).x + P(b).x) / 2, y: (P(a).y + P(b).y) / 2, ax: P(a).x, ay: P(a).y, bx: P(b).x, by: P(b).y, bateu: new Set() };
  if (J.dupla.ca === J.dupla.cb) J.dupla.cb = '#7fe3ff'; sn('dupla', 0.95);
  if (a === J.eu || b === J.eu) { J.duCd = ag + DR.DUPLA.RECARGA; J.p.inv = Math.max(J.p.inv, ag + 1300); banner('MANOBRA EM DUPLA!', '', 1100); feito('sintonia'); }
}
function cruzando(uid) { const D_ = J && J.dupla; if (!D_ || (uid !== D_.a && uid !== D_.b)) return [0, 0]; const s = uid === D_.a ? 1 : -1, q = DR.cruzar(D_.u, (D_.bx - D_.ax) * s, (D_.by - D_.ay) * s, s); return q ? [q.x, q.y] : [0, 0]; }
function passoDupla(dt) {
  const D_ = J.dupla, u0 = D_.u; D_.u += dt; const v = D_.u - DR.DUPLA.ONDA; if (D_.u > DR.DUPLA.ONDA + DR.DUPLA.DURA) { J.dupla = null; return; } if (v < 0) return;
  if (u0 < DR.DUPLA.ONDA) { J.tremer = Math.max(J.tremer, 0.45); if (camLigada()) { PS.bomba(tempoEtapa()); PS.estouroNoPlano(D_.x, D_.y, J.p.h || 0, 2.4); } }
  const R = DR.DUPLA.RAIO * Math.sqrt(clamp(v / 0.42, 0, 1)), yF = D_.y - 6 - v * DR.DUPLA.VEL, larg = 34 + v * 60;
  J.balasInim = J.balasInim.filter(b => { if (Math.hypot(b.x - D_.x, b.y - D_.y) > R && !(Math.abs(b.x - D_.x) < larg && b.y > yF && b.y < D_.y)) return true; J.part.push({ tipo: 'p', x: b.x, y: b.y, vx: 0, vy: -40, vida: 0.3, max: 0.3, cor: Math.random() < 0.5 ? D_.ca : D_.cb }); return false; });
  if (!D_.dono) return; const t = tempoEtapa();   // só quem completou a dupla conta o dano (senão contaria duas vezes)
  for (const e of ativos(t)) { if (D_.bateu.has(e.id)) continue; const [ex, ey] = pos(e, t - e.t0), r = e.r + 6; if (ey < -10) continue; const cam_ = camLigada() && e.tipo === 'chefe'; if (cam_ ? v > 0.32 : Math.abs(ex - D_.x) < larg + r && ey + r > yF && ey < D_.y + 10) { D_.bateu.add(e.id); danificar(e, e.tipo === 'chefe' ? DR.DUPLA.DANO_CHEFE : DR.DUPLA.DANO); J.part.push({ tipo: 'exp', x: ex, y: ey, vida: 0.5, max: 0.5, tam: 1.4, vy: 0 }); } }
  const S = rolagem(t); for (const g of J.chao.values()) { const gy = telaY(g.wy, S); if (J.mortos.has(g.id) || D_.bateu.has(g.id) || gy < yF || gy > D_.y || Math.abs((g.x || 0) - D_.x) > larg) continue; D_.bateu.add(g.id); danificar(g, DR.DUPLA.DANO); }
}
function desenharDrama(t, tempo, cA) {
  const ALT = C.CAM.ALT, p = J.p, naTela = (x, y) => C.proj(x, y, ALT), pf = performance.now();
  // riscos de luz do raspão, dos lados da nave
  if (p.vivo) for (const z of J.zuns || []) if (z.v > 0) { const [x, y, e] = cA > 0.5 ? [...PS.telaEu(), 1.6] : naTela(p.x, p.y), X = x + z.lado * (9 + 4 * (1 - z.v)) * e, h = 15 * e * (0.5 + z.v); LZ.risco(ctx, X, y - h, X, y + h, 1.6 * e, '#7ff0ff', z.v); LZ.ponto(ctx, X, y, 9 * e, '#bff8ff', z.v * 0.7); }
  { const ch = chefeDoRoteiro(), tau = ch ? t - ch.t0 : -1; if (ch && cA < 0.5 && tau >= 0 && tau < 1.7 && ch.x != null && ch.chefe !== 'final') { const [x, y, e] = naTela(ch.x, ch.y), q = ch.chefe || 'fortaleza'; DR.espirro(ctx, x, y, e, q, tau, q !== 'serpente' ? '#ffffff' : J.tema === 4 ? '#ff9a3c' : J.tema === 3 ? '#c8c2d4' : '#e6f8ff'); } }
  if (!J.online) return;
  // paraquedas de quem caiu: anel com o tempo, nome e a seta de quem pode salvar
  if (cA < 0.5) for (const a of noAr(agoraMs())) { const [x, y, e] = naTela(a.x, a.y); if (!cimaHD()) RG.desenhar2D(ctx, x, y, e, a.q, a.cor, (P => P.quadros[0])(PL.piloto(a.look))); ctx._larg = W; RG.marca(ctx, x, y, e, a.q, a.cor, a.eu ? 'VOCÊ' : `PEGA ${nomeCurto(a.uid).toUpperCase()}!`, a.eu, p.vivo ? naTela(p.x, p.y) : null); }
  // convite pra manobra em dupla (some se a recarga ainda não voltou)
  if (!J.vit && agoraMs() > (J.duCd || 0) && !J.dupla) for (const uid of J.ids) {
    const eu = uid === J.eu, r = eu ? p : J.rem[uid]; if (!r || !(eu ? p.vivo : r.v)) continue; const k = 1 - (eu ? (agoraMs() - (p.giroIni || -1e9)) : pf - (r.giroIni || -1e9)) / DR.DUPLA.CONVITE; if (k <= 0 || k > 1) continue;
    const q = cA > 0.5 ? PS.telaDe(uid) : naTela(r.x, r.y); if (q) DR.convite(ctx, q[0], q[1], cA > 0.5 ? 1.25 : q[2], k, corHex(uid), eu); }
  const D_ = J.dupla; if (D_) { const v = D_.u - DR.DUPLA.ONDA, pr = cA > 0.5 ? PS.projPlano : naTela;
    if (v < 0) { for (const uid of [D_.a, D_.b]) { const r = uid === J.eu ? p : J.rem[uid] || p, o = cruzando(uid), q = cA > 0.5 ? PS.telaDe(uid) : naTela(r.x + o[0], r.y + o[1]); if (q) { const c = uid === D_.a ? D_.ca : D_.cb; D_['r' + uid] = (D_['r' + uid] || []).concat([[q[0], q[1]]]).slice(-14); const L = D_['r' + uid]; for (let i = 1; i < L.length; i++) LZ.risco(ctx, L[i - 1][0], L[i - 1][1], L[i][0], L[i][1], 3 * i / L.length, c, i / L.length); LZ.ponto(ctx, q[0], q[1], 17, c, 0.8); } } }
    else DR.onda(ctx, pr, D_.x, D_.y, v, D_.ca, D_.cb); }
}

// ---------- bomba ----------
function soltarBomba() {
  const p = J && J.p;
  if (!p || !p.vivo || p.bombas <= 0 || fase !== 'jogo' || J.pausa || (tempoEtapa() < 0 && !J.treino)) return;
  p.bombas--; p.bombaN++; J.bombou = true;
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
  if (J.armas.length) for (const e of J.armas) if (!J.mortos.has(e.id)) L.push(e);
  return L;
}

// ---------- morrer / voltar ----------
function morrer() {
  const p = J.p;
  if (rede.LOCAL && PARAMS.has('imortal')) { p.inv = agoraMs() + 500; return; }
  // chefão já caiu: ninguém morre no caminho de volta pro porta-aviões
  if (J.chefeMorto) { p.inv = agoraMs() + 500; return; }
  if (J.apresenta) return;
  if (tempoEtapa() >= DUR) J.apanhou = true;
  if (p.escudo) {
    p.escudo = false; p.inv = agoraMs() + 1200; som('item');
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; J.part.push({ tipo: 'p', x: p.x + Math.cos(a) * 11, y: p.y + Math.sin(a) * 11, vx: Math.cos(a) * 50, vy: Math.sin(a) * 50, vida: 0.4, max: 0.4, cor: '#7fe3ff' }); }
    texto(p.x, p.y - 12, 'ESCUDO QUEBROU');
    atualizarHud(true); return;
  }
  p.vivo = false; p.morteEm = agoraMs(); p.vidas--; J.caiu = true;
  if (camLigada()) PS.estouroNoPlano(p.x, p.y, p.h || 0, 2);
  explodir(p.x, p.y, 2); som('morte');
  if (podeEjetar()) ejetar(); else if (p.vidas <= 0) ficarFora();
  atualizarHud(true);
}
function ficarFora() {
  const p = J.p; p.fora = true; const outrosVivos = J.ids.some(uid => uid !== J.eu && J.rem[uid] && (J.rem[uid].vi > 0 || J.rem[uid].v));
  if (J.online && outrosVivos) $('fora').hidden = false;
}
// ---------- resgate do parceiro (contas e desenho em resgate.js): só em grupo e fora do clima extremo ----------
const nomeCurto = uid => ((M.players[uid] || {}).name || 'parceiro').slice(0, 10);
const quemSalva = () => J.ids.filter(uid => uid !== J.eu && J.rem[uid] && J.rem[uid].v && J.rem[uid].e === J.etapa && !((M.players[uid] || {}).online === false));
const podeEjetar = () => J.online && !J.clima && !J.treino && !J.vit && !camLigada() && !cenaNaTela && quemSalva().length > 0;
function ejetar() {
  const p = J.p, L = quemSalva(); p.pq = RG.abrir(p.x, p.y, agoraMs(), p.vidas <= 0, W, H); p.pqId = p.pq.t0; J.envT = 0; sn('paraquedas', 0.9);
  banner('SEGURA FIRME!', L.length === 1 ? `${nomeCurto(L[0])} pode te pegar no ar` : 'um parceiro pode te pegar no ar', 1900);
}
function resgatado(uid) {   // me pegaram: volto do lado de quem me salvou, com a vida de volta
  const p = J.p, r = J.rem[uid] || p, niv = p.nivel; p.vidas++; p.pq = null; p.fora = false; $('fora').hidden = true; renascer(); p.nivel = niv;
  moverPara(clamp((r.tx ?? r.x) + (r.x < W / 2 ? 20 : -20), 10, W - 10), clamp(r.ty ?? r.y, 20, H - 16)); p.inv = agoraMs() + RG.INV; J.envT = 0; festaResgate(p.x, p.y); banner('VOCÊ VOLTOU!', `${nomeCurto(uid)} te salvou`, 1700);
}
function moverPara(x, y) { const p = J.p; p.x = x; p.y = y; p.xAnt = x; if (J.toques) J.toques.recomeca = true; }
function festaResgate(x, y) { sn('resgate', 0.95); J.ondas.push({ x, y, r: 3, vida: 0.5, choque: true }); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, v = 40 + (i % 3) * 26; J.part.push({ tipo: 'p', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: 0.7, max: 0.7, cor: ['#ffffff', '#ffe08a', '#7ff0ff'][i % 3] }); } }
function passoResgate(ag) {
  const p = J.p; if (!J.online) return;
  if (p.pq) {
    if (p.vivo) p.pq = null;
    else if (J.vit || camLigada() || cenaNaTela) { p.pq = null; if (J.vit) { if (p.vidas <= 0) p.fora = true; } else { p.vidas = Math.max(1, p.vidas); renascer(); } }   // a perseguição começou com ele no ar: ninguém fica de fora por isso
    else if (!quemSalva().length && ag - p.morteEm > 1600 || ag > p.pq.t0 + p.pq.dur + RG.ESPERA) { p.pq = null; J.envT = 0; if (p.vidas > 0) renascer(); else ficarFora(); }
  }
  if (!p.vivo || J.vit || camLigada()) return;
  for (const uid of J.ids) { const r = J.rem[uid]; if (uid === J.eu || !r || r.v || !RG.aberto(r.pq, ag) || r.pego === r.pq.t0) continue; const q = RG.lugar(r.pq, ag); if (q.u < 0.5 || Math.hypot(q.x - p.x, q.y - p.y) > RG.RAIO) continue;
    r.pego = r.pq.t0; p.rg = [uid, r.pq.t0]; J.envT = 0; p.pts += RG.PONTOS; p.inv = Math.max(p.inv, ag + RG.INV); festaResgate(q.x, q.y); texto(q.x, q.y - 14, `+${RG.PONTOS}`); banner('RESGATE!', `${nomeCurto(uid)} está de volta`, 1600); feito('anjo'); }
}
// quem está no ar agora, com o lugar já calculado
function noAr(ag) { const L = []; if (!J.online || J.clima) return L; for (const uid of J.ids) { const eu = uid === J.eu, r = eu ? J.p : J.rem[uid]; if (!r || (eu ? r.vivo : r.v) || !RG.aberto(r.pq, ag) || (!eu && r.pego === r.pq.t0)) continue; const q = RG.lugar(r.pq, ag); L.push({ uid, eu, x: q.x, y: q.y, q, cor: corHex(uid), look: eu ? PERFIL.look : (M.players[uid] || {}).look }); } return L; }
// ---------- medalhas (medalhas.js): somar progresso e avisar na hora ----------
const filaMed = [];
function feito(id, n = 1) {
  if (!J || J.treino || PARAMS.has('recorte')) return; const m = MD.somar(HG, id, n); if (!m) return; salvarHangar(); filaMed.push(m); if (filaMed.length === 1) avisarMedalha();
}
function avisarMedalha() {
  const m = filaMed[0], d = $('medAviso'); if (!m) return; if (cenaNaTela) { setTimeout(avisarMedalha, 600); return; }
  d.innerHTML = `${medalha(m.ic, true)}<div><small>Medalha</small><b>${esc(m.nome)}</b><span>Ganhou: ${esc(MD.lista(m.premios.map(p => LJ.porId[p].nome)))}</span></div>`; d.hidden = false; d.style.animation = 'none'; void d.offsetWidth; d.style.animation = ''; sn('medalha', 0.9);
  setTimeout(() => { d.hidden = true; filaMed.shift(); if (filaMed.length) setTimeout(avisarMedalha, 350); }, 4200);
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
const TEMAS_PERSEGUICAO = new Set(ARTE2 ? [0, 1, 2, 3, 4] : [1, 2, 3]);   // 0 = Arquipélago (debaixo d'água), 1 = Cânion, 2 = Fiorde, 3 = Cidade à noite, 4 = Vulcão
const camLigada = () => !!(J && J.cam && J.cam.on);
const chefeDoRoteiro = () => J.roteiro.find(e => e.tipo === 'chefe');
// ---------- o último chefão: fases de luta e corridas pelas trincheiras (contas em final.js) ----------
function criarArmas() {   // os canhões de raio voltam a cada fase
  const F = J.fin, hpM = J.roteiro.find(e => e.tipo === 'chefe').hp / CF.HP.final; J.armas = [];
  for (let i = 0; i < FN.quantos(F.fase); i++) J.armas.push({ id: `arma${F.fase}x${i}`, tipo: 'arma', i, fase: F.fase, t0: DUR, mov: 'arma', dur: 1e9, r: TIPO.arma.r, pts: TIPO.arma.pts, hp: Math.ceil(TIPO.arma.hp * hpM * (F.fase === 3 ? 0.7 : 1)), fogo: { n: 0 }, doChefe: 'chefe5' });
}
function passoCorrida(t) {
  const F = J.fin, K = J.cam, p = J.p, ch = chefeDoRoteiro(); if (!F || J.chefeMorto || t < DUR - 6) { if (K.on) { K.on = false; K.cine = false; PS.terminar(); } return false; }
  if (F.prep < F.fase && F.fase < 3 && F.modo === 'luta') {   // monta a próxima trincheira com antecedência
    F.prep = F.fase; F.ok = false; const f = F.fase; SN.carregar(audio()); PS.setTempos({ entra: TR.ENTRA, sai: 0 });
    setTimeout(() => { if (J && J.fin === F) PS.preparar({ arte2: true, tema: 5, tipo: 'trincheira', semente: J.semente, etapa: 5, fase: f, naves: J.ids.map(uid => ({ uid, kit: kitDe(uid) })) }).then(ok => { if (J && J.fin === F && F.prep === f) F.ok = ok; }); }, 60);
  }
  if (t < DUR) return false;
  if (!J.armas.length || J.armas[0].fase !== F.fase) criarArmas();
  if (F.modo === 'luta') {
    if (J.online) {   // quem manda na hora da corrida é o comandante, pra todo mundo entrar junto
      const m = M.meta && M.meta.fin; if (m && m.r === M.rodadaVista && !!m.c === !!J.clima && m.p === F.fase) { F.modo = 'corrida'; F.ini = m.ini; F.d0 = m.d0; }
      else if (M.host && !F.mandei && FN.cansou(F, ch.hp, brutoDe(ch))) { F.mandei = true; rede.atualizarMeta(M.code, { fin: { r: M.rodadaVista, c: J.clima ? 1 : 0, p: F.fase, ini: Math.round((t + 1.4) * 100) / 100, d0: Math.round(brutoDe(ch) * 10) / 10 } }).catch(() => { F.mandei = false; }); }
    } else if (FN.cansou(F, ch.hp, brutoDe(ch))) { F.modo = 'corrida'; F.ini = t + 1.4; F.d0 = brutoDe(ch); }
    if (F.modo === 'corrida') { banner('ELA ABRIU A GUARDA!', 'entra na trincheira!', 1600); som('alerta'); }
    return false;
  }
  if (t < F.ini) { if (J.balasInim.length) J.balasInim = []; return false; }
  const u = t - F.ini, dur = FN.duracao(F.fase);
  if (u >= dur) {   // de volta pra luta vista de cima
    F.fase++; F.modo = 'luta'; F.ini = F.ini + dur; F.mandei = false; J.clarao = 1; J.p.inv = agoraMs() + 2500; p.h = 0; if (J.toques) J.toques.alvoX = J.toques.alvoY = null;
    K.on = K.cine = false; K.k = 0; PS.terminar(); criarArmas(); return false;
  }
  if (!K.on && F.ok && PS.pronto() && u < dur - 2) { K.on = true; K.k = 1; K.tIni = F.ini; K.tFim = F.ini + TR.ENTRA + TR.FASES[F.fase].corre; K.yFix = H - 74; J.balasInim = []; J.balas = []; J.balasRem = []; p.y = K.yFix; p.h = 0; if (J.toques) { J.toques.alvoX = J.toques.alvoY = null; J.toques.py = K.yFix; } PS.comecar({ tIni: F.ini, yFix: K.yFix }); J.clarao = 1; }
  if (K.on && PS.falhou()) { K.on = false; F.ok = false; }
  const uc = u - TR.ENTRA - TR.FASES[F.fase].corre; K.cine = K.on && (u < TR.ENTRA || uc > 0); K.uc = uc;
  if (K.on && u > TR.ENTRA && K.banF !== F.fase) { K.banF = F.fase; banner(`GERADOR ${F.fase + 1} DE 3`, TOQUE ? 'arraste pros lados e pra cima/baixo' : 'mexa pros lados e pra cima/baixo', 2200); }
  if (uc > 0.45 && F.tiroF !== F.fase) { F.tiroF = F.fase; som('giro'); } if (uc > 1.7 && F.boomF !== F.fase) { F.boomF = F.fase; sn('explosao', 1); J.tremer = 0.8; }
  if (K.on && somLigado) SN.ronco(audio(), 0.34, 0.95 + 0.16 * F.fase + (uc > 3.3 ? 0.3 : 0), 4200, kitDe(J.eu).m3d);
  return K.on;
}
// perseguição: rajada de vento ao dobrar a esquina/curva (vem do lado da parede de dentro) e ao passar por um arco (dos dois lados, mais curta e aguda)
let ventoN = 0;
function ventoDaParede(tipo, lado, forca) { if (!somLigado || cenaNaTela) return; ventoN = (ventoN + 1 + Math.floor(Math.random() * 2)) % 3; SN.tocar(audio(), 'op/esquina_' + (ventoN + 1), 0.55 + 0.45 * forca, (tipo === 'arco' ? 1.12 : 0.94) + Math.random() * 0.14, lado * 0.55); }
const sn = (nome, vol = 1, vel = 1) => { if (somLigado && !SN.tocar(audio(), nome, vol, vel)) som(nome === 'explosao' ? 'bomba' : 'giro'); };
// buraco negro do último chefão (contas em final.js): J.negro existe enquanto ele está aberto
function passoBuraco(t, dt) {
  const F = J.fin, p = J.p, N = F && F.modo === 'luta' && F.fase < 4 && t > F.ini && !J.chefeMorto && !J.vit ? FN.buraco(t - F.ini, F.fase, J.semente, J.clima, W, H) : null; J.negro = N;
  if (!N) { if (J.negroId != null) for (const L of [J.balas, J.balasRem, J.balasInim]) for (let i = L.length - 1; i >= 0; i--) if (L[i].preso) L.splice(i, 1); return; }   // fechou: leva junto o que estava girando
  if (J.negroId !== N.id) { J.negroId = N.id; sn('carrega', 0.9, 0.55); setTimeout(() => { if (J && J.negro) sn('mergulho', 1, 0.55); }, 900); if (!J.viuNegro) { J.viuNegro = true; banner('BURACO NEGRO!', 'não deixa ele te puxar', 1800, true); $('banner').style.top = '17%'; } }
  J.tremer = Math.max(J.tremer, 0.10 * N.k);
  for (const L of [J.balas, J.balasRem, J.balasInim]) for (let i = L.length - 1; i >= 0; i--) { const b = L[i]; if (!FN.engole(N, b, dt, L === J.balasInim)) continue; L.splice(i, 1); if (J.part.length < 260) { const a = Math.random() * 6.283; J.part.push({ tipo: 'p', x: N.x + Math.cos(a) * 18, y: N.y + Math.sin(a) * 18, vx: -Math.sin(a) * 60, vy: Math.cos(a) * 40, vida: 0.22, max: 0.22, cor: '#ffd9a0' }); } }
  if (p.vivo) { const [x, y, d] = FN.puxao(N, p.x, p.y); p.x += x * dt; p.y += y * dt; if (J.toques) { J.toques.px += x * dt; J.toques.py += y * dt; if (J.toques.alvoX != null) { J.toques.alvoX += x * dt; J.toques.alvoY += y * dt; } } if (d < FN.BURACO.HORIZ * 0.9 && N.k > 0.6 && agoraMs() > p.inv) morrer(); }
}
function poeiraDoBuraco(tempo, plano) {   // luz e poeira espiralando pra dentro; plano = sem 3D, desenha o buraco aqui mesmo
  const N = J.negro; if (!N) return; const ALT = C.CAM.ALT;
  if (plano) { const [x, y, k] = C.proj(N.x, N.y, ALT), R = FN.BURACO.HORIZ * 1.1 * k * N.k + 0.1; ctx.save(); ctx.translate(x, y); ctx.rotate(-0.19); const g = ctx.createRadialGradient(0, 0, R * 0.9, 0, 0, R * 2.1); g.addColorStop(0, '#fff3e0'); g.addColorStop(0.3, '#ff9a48'); g.addColorStop(1, 'rgba(200,50,15,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 2.1, 0, 7); ctx.fill(); ctx.save(); ctx.scale(1, 0.13); ctx.beginPath(); ctx.arc(0, 0, R * 4, 0, 7); const g2 = ctx.createRadialGradient(0, 0, R, 0, 0, R * 4); g2.addColorStop(0, '#fff3e0'); g2.addColorStop(0.35, '#ff9a48'); g2.addColorStop(1, 'rgba(200,50,15,0)'); ctx.fillStyle = g2; ctx.fill(); ctx.restore(); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill(); ctx.fillStyle = '#fff3e0'; ctx.beginPath(); ctx.ellipse(0, R * 0.12, R * 1.05, R * 0.16, 0, 0, 7); ctx.fill(); ctx.restore(); }
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (let i = 0; i < 30; i++) {
    const v = (tempo * (0.30 + A.hash2(i, 1, 5) * 0.25) + A.hash2(i, 2, 5)) % 1, em = q => { const R = 21 + 84 * Math.pow(1 - q, 1.4) * (0.6 + A.hash2(i, 3, 5) * 0.6), a = i * 2.4 + 7 * q * q + q * 2; return C.proj(N.x + Math.cos(a) * R, N.y + Math.sin(a) * R * 0.8, ALT); };
    ctx.strokeStyle = i % 4 ? '#ff8a45' : '#ffd9b0'; let [xa, ya, k] = em(v);
    for (let n = 1; n <= 5; n++) { const [x, y] = em(Math.max(0, v - n * 0.013)); ctx.globalAlpha = Math.min(1, v * 4) * Math.min(1, (1 - v) * 6) * N.k * 0.6 * (1 - (n - 1) / 5); ctx.lineWidth = (0.55 - n * 0.08) * k; ctx.beginPath(); ctx.moveTo(xa, ya); ctx.lineTo(x, y); ctx.stroke(); xa = x; ya = y; }
  }
  ctx.lineCap = 'butt';
  for (const L of [J.balas, J.balasRem, J.balasInim]) for (const b of L) if (b.preso && b.tr && b.tr.length > 2) {   // rastro dos tiros no rodamoinho
    const T = b.tr, n = T.length / 2; ctx.strokeStyle = L === J.balasInim ? BALAS[b.k || 'orbe'].cor : b.tipo === 'z' ? '#5ab4ff' : b.tipo === 'm' ? '#7dff8a' : '#ffb04a';
    for (let i = 1; i <= n; i++) { const [xa, ya] = C.proj(T[i * 2 - 2], T[i * 2 - 1], ALT), [x, y, k] = i < n ? C.proj(T[i * 2], T[i * 2 + 1], ALT) : C.proj(b.x, b.y, ALT); ctx.globalAlpha = i / n * 0.42; ctx.lineWidth = (0.3 + i / n * 1.2) * k; ctx.beginPath(); ctx.moveTo(xa, ya); ctx.lineTo(x, y); ctx.stroke(); }
  }
  ctx.globalAlpha = 1; ctx.lineCap = 'butt'; ctx.globalCompositeOperation = 'source-over';
}
// raios dos canhões: som e acerto no meu avião
function raiosDoFinal(t) {
  const F = J.fin; if (!F || F.modo !== 'luta' || J.chefeMorto || t < DUR) return; const p = J.p;
  CF.setCasco(J.armas.some(e => !J.mortos.has(e.id)) ? 0.35 : 1);   // com os canhões de pé, o casco quase não sente
  for (const e of J.armas) { if (J.mortos.has(e.id) || e.x == null) continue; const c = FN.canhao(e.i, t - F.ini, F.fase, J.semente, J.clima); if (c.modo !== e.modoAnt) { if (c.modo === 1) sn('carrega', 0.8); if (c.modo === 2) { sn('raio', 1); J.tremer = Math.max(J.tremer, 0.5); } e.modoAnt = c.modo; } e.raio = c; const co = FN.cortaRaio(J.negro, e.x, e.y, c.ang); c.corta = co;
    if (c.modo === 2 && p.vivo && agoraMs() > p.inv && (co == null || (p.x - e.x) * Math.sin(c.ang) + (p.y - e.y) * Math.cos(c.ang) < co) && FN.raioPega(e.x, e.y, c.ang, p.x, p.y, FN.larguraRaio(c.k, J.clima) + 1.5)) morrer(); }
}
function desenharRaios(tempo) {   // por cima da vista 3D: bola de energia juntando luz e o raio enorme
  const F = J.fin; if (!F || F.modo !== 'luta' || J.chefeMorto) return; const ALT = C.CAM.ALT;
  for (const e of J.armas) { const c = e.raio; if (!c || !c.modo || J.mortos.has(e.id)) continue; const [x0, y0, k0] = C.proj(e.x, e.y + 5, ALT), D = H + 90, N = c.corta != null && J.negro, xe = N ? N.x : e.x + Math.sin(c.ang) * D, ye = N ? N.y : e.y + Math.cos(c.ang) * D, [x1, y1, k1] = C.proj(xe, Math.min(ye, H + 90), ALT), cs = Math.cos(c.ang);
    const faixa_ = (r, cor) => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l; ctx.fillStyle = cor; ctx.beginPath(); ctx.moveTo(x0 + nx * r * k0, y0 + ny * r * k0); const q = N ? 0.02 : 1; ctx.lineTo(x1 + nx * r * k1 * q, y1 + ny * r * k1 * q); ctx.lineTo(x1 - nx * r * k1 * q, y1 - ny * r * k1 * q); ctx.lineTo(x0 - nx * r * k0, y0 - ny * r * k0); ctx.fill(); };
    if (c.modo === 1) { const k = c.k; if (k > 0.35 && (k < 0.8 || Math.floor(tempo * 16) % 2)) { ctx.globalAlpha = 0.28 + k * 0.4; faixa_(0.7 + k * 0.5, '#8ff0ff'); ctx.globalAlpha = 1; }
      ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 16; i++) { const v = (tempo * 1.5 + i * 0.618) % 1, a = i * 2.4 + tempo, R = (1 - v) * (26 + 16 * k) * k0; LZ.ponto(ctx, x0 + Math.cos(a) * R, y0 + Math.sin(a) * R * 0.8, (1 + v * 2.4) * k0, '#6fe8ff', v * (0.3 + k)); } ctx.globalCompositeOperation = 'source-over';
      const R = (3 + 9 * k + Math.sin(tempo * 40) * 0.8) * k0; LZ.ponto(ctx, x0, y0, R * 2.6, '#3ad0ff', 0.9); ctx.fillStyle = '#eafdff'; ctx.beginPath(); ctx.arc(x0, y0, R * 0.62, 0, 7); ctx.fill(); }
    else { const w = FN.larguraRaio(c.k, J.clima), q = 1 + 0.07 * Math.sin(tempo * 55), n = w / 9; ctx.globalCompositeOperation = 'lighter'; faixa_(w * 1.9 * q, 'rgba(40,150,255,.20)'); faixa_(w * 1.4 * q, 'rgba(60,190,255,.34)'); ctx.globalCompositeOperation = 'source-over'; faixa_(w, '#4fd2ff'); faixa_(w * 0.74 * q, '#aef1ff'); faixa_(w * 0.44, '#ffffff');
      ctx.strokeStyle = 'rgba(230,252,255,.9)'; ctx.lineWidth = 1.1; for (let i = 0; i < 3; i++) { ctx.beginPath(); for (let j = 0; j <= 22; j++) { const u = j / 22, a = u * 15 - tempo * 26 + i * 2.1, l = Math.hypot(x1 - x0, y1 - y0) || 1, d = (N ? 1 - u * 0.9 : 1) * Math.sin(a) * w * 1.15 * (k0 + (k1 - k0) * u); ctx.lineTo(x0 + (x1 - x0) * u - (y1 - y0) / l * d, y0 + (y1 - y0) * u + (x1 - x0) / l * d); } ctx.stroke(); }
      LZ.ponto(ctx, x0, y0, 34 * n * q * k0, '#5fd8ff', 1); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x0, y0, w * 1.25 * q * k0, 0, 7); ctx.fill(); }
  }
  // vidinha de cada canhão
  for (const e of J.armas) if (!J.mortos.has(e.id) && e.x != null && J.ultHit[e.id] && agoraMs() - J.ultHit[e.id] < 1500) { const [x, y, k] = C.proj(e.x, e.y - 9, ALT), v = clamp(vidaDe(e) / e.hp, 0, 1); ctx.fillStyle = '#16142a'; ctx.fillRect(x - 9 * k, y, 18 * k, 2.6); ctx.fillStyle = '#7fe8ff'; ctx.fillRect(x - 8.5 * k, y + 0.5, 17 * k * v, 1.6); }
}
const FALA_GER = ['Um já era! Faltam dois.', 'Mais um! Só falta o último!', 'Foi o último! Agora é ela ou a gente!'];
function balaoCorrida() {   // depois da explosão alguém comemora
  const K = J.cam, a = (K.uc || 0) - 3.5; if (!K.cine || a < 0 || a > 2.4) return; const pil = pilotosDaFenda(), i = J.fin.fase % pil.length, txt = FALA_GER[J.fin.fase], n = Math.floor(a * 40), nome = pil.length > 1 ? pil[i].nome : '', bw = W * 0.88, bx = (W - bw) / 2, by = H * 0.80;
  ctx.save(); ctx.globalAlpha = Math.min(1, a / 0.14, (2.4 - a) / 0.2); ctx.fillStyle = '#16142a'; ctx.beginPath(); ctx.moveTo(bx + 5, by - 1.5); ctx.lineTo(bx + bw + 1.5, by - 1.5); ctx.lineTo(bx + bw - 4, by + 25.5); ctx.lineTo(bx - 1.5, by + 25.5); ctx.fill(); ctx.fillStyle = '#fbf1dc'; ctx.beginPath(); ctx.moveTo(bx + 6.5, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw - 5, by + 24); ctx.lineTo(bx, by + 24); ctx.fill();
  ctx.fillStyle = '#1c1830'; ctx.font = '700 9px Chakra, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(txt.slice(0, n), bx + 10, by + 12.5); if (nome) { ctx.font = '700 7px Chakra, monospace'; ctx.fillStyle = '#ffd27a'; ctx.strokeStyle = '#16142a'; ctx.lineWidth = 2; ctx.strokeText(nome, bx + 8, by - 6); ctx.fillText(nome, bx + 8, by - 6); } ctx.restore();
}
// o fim: na 1ª volta ela foge pelo buraco de minhoca; no clima extremo ela explode de verdade
function poseFinal(u, dur) {
  const s = u / dur, o = { k: 1, dx: 0, dy: 0, incl: 0, some: false, boca: null };
  if (!J.clima) { const a = clamp((s - 0.16) / 0.22, 0, 1), b = clamp((s - 0.36) / 0.24, 0, 1), f = clamp((s - 0.62) / 0.08, 0, 1); o.boca = { x: W / 2, y: -34, r: 74 * a * a * (3 - 2 * a) * (1 - f) }; o.dy = -104 * b * b * b; o.k = 1 - 0.93 * b * b * b * b; o.dx = Math.sin(u * 31) * (1 - b) * 1.4; o.some = b >= 1; }
  else { const a = clamp(s / 0.46, 0, 1); o.dx = Math.sin(u * 40) * (0.6 + a * 2.2); o.dy = -a * a * 8; o.incl = a * a * 0.22; o.some = s > 0.47; }
  return o;
}
function atualizarFimDela(t, u, V) {   // explosões, falas e clarões na hora certa
  const s = u / V.dur, em = (k, f) => { if (s >= k && !V['e' + k]) { V['e' + k] = 1; f(); } };
  if (!J.clima) { em(0.05, () => banner('ELA ESTÁ FUGINDO!', 'um buraco de minhoca!', 2600, true)); em(0.17, () => sn('carrega', 1, 0.7)); em(0.38, () => sn('arranca', 1, 0.8)); em(0.60, () => { J.clarao = 0.9; sn('explosao', 0.9); }); }
  else { em(0.46, () => { J.clarao = 1.6; J.tremer = 1.4; sn('explosao', 1.3, 0.8); for (let i = 0; i < 34; i++) { const a = i * 2.4, R = Math.sqrt(i) * 14; setTimeout(() => { if (J) explodir(V.x + Math.cos(a) * R * 1.3, V.y + Math.sin(a) * R * 0.8, 2.6); }, i * 26); } for (let i = 0; i < 3; i++) J.ondas.push({ x: V.x, y: V.y, r: -i * 26, vida: 1.6 + i * 0.12, choque: true }); }); em(0.54, () => banner('NAVE-MÃE DESTRUÍDA!', 'o clima da Terra está voltando ao normal', 3400)); }
  if (s < (J.clima ? 0.46 : 0.5) && u > (V.prox || 0)) { V.prox = u + (J.clima ? mistura(0.26, 0.07, s / 0.46) : 0.24); const a = Math.random() * 6.3, q = Math.random(); explodir(V.x + Math.cos(a) * 64 * q, V.y + Math.sin(a) * 22 * q - (J.clima ? 0 : 0), 1 + Math.random() * 1.2); if (Math.random() < 0.4) som('boom', 1.2); }
}
function passoCamera(t) {
  if (FINAL_()) return passoCorrida(t);
  const K = J.cam; if (!K || J.treino || K.acabou || !TEMAS_PERSEGUICAO.has(J.tema)) return false;
  const ch = chefeDoRoteiro(); if (!ch) return false;
  const tIni0 = ch.t0 + GATILHO, p = J.p;
  // prepara a cena 3D no alerta do chefão, pra não engasgar na hora
  if (!K.prep && t > ch.t0 - 4.5 && t < tIni0) {
    K.prep = true; K.n = J.ids.length; PS.setTempos(CB.duracao(K.n));
    const seco = pulaMar(); SN.carregar(audio()); CB.preparar({ seco, tema: J.tema, chefe: ch.chefe || 'fortaleza', fora: true, chao: mapaFundo(ch.t0), eu: Math.max(0, J.ids.indexOf(J.eu)), pilotos: J.ids.map(uid => ({ look: uid === J.eu ? PERFIL.look : (M.players[uid] || {}).look, vis: visDe(uid), kit: { ...kitDe(uid) } })) }).then(ok => { K.cab = ok; }, e => { console.warn('cabine', e); });
    if (seco) K.acabou = true;   // sem mergulho: não tem perseguição (o cockpit fica pronto só pro golpe final, que é no céu)
    else PS.preparar({ facil: J.facil && J.tema === 0 && ARTE2, arte2: ARTE2, tema: J.tema, tipo: ch.chefe || 'fortaleza', semente: J.semente, etapa: J.etapa, naves: J.ids.map(uid => ({ uid, kit: kitDe(uid) })) })
      .then(ok => { if (J && J.cam === K) K.pronto = ok; });
  }
  if (K.cedo == null && K.tIni == null && t < tIni0) {   // apanhou muito: a perseguição começa antes (no grupo o comandante marca a hora pra todos)
    const mc = J.online && M.meta && M.meta.camChefe;
    if (mc && mc.r === M.rodadaVista && mc.e === J.etapa && typeof mc.ini === 'number') K.cedo = Math.min(mc.ini, tIni0);
    else if (K.pronto && t > ch.t0 + 3.4 && !J.mortos.has(ch.id) && vidaDe(ch) <= ch.hp * CEDO && (!J.online || M.host)) { K.cedo = Math.min(t + (J.online ? PS.CFG.LIDER : 0), tIni0); if (J.online) rede.atualizarMeta(M.code, { camChefe: { r: M.rodadaVista, e: J.etapa, ini: K.cedo } }).catch(() => {}); }
  }
  const tIni = K.cedo != null ? K.cedo : tIni0;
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
    const perdeu = () => { const fc_ = J.facil && J.tema === 0 && ARTE2; return vidaDe(ch) <= K.hp0 - (fc_ ? PS.FACIL.PERDA : PS.perda(ch.chefe || 'fortaleza', J.tema)) * ch.hp; };
    let fim = null;
    if (morto) fim = t;
    else if (J.online) {
      const mc = M.meta && M.meta.camChefe;
      if (mc && mc.r === M.rodadaVista && mc.e === J.etapa && typeof mc.fim === 'number') fim = mc.fim;
      else if (M.host && perdeu()) { fim = t + PS.CFG.LIDER; rede.atualizarMeta(M.code, { camChefe: { r: M.rodadaVista, e: J.etapa, fim } }).catch(() => {}); }
    } else if (perdeu()) fim = t;
    if (fim != null) { K.tFim = Math.max(fim, tIni); K.curta = morto || vidaDe(ch) <= 0; }
  }
  if (K.on && !K.avisou && K.tFim == null && t > tIni + PS.tempos().entra) { K.avisou = true; if (!(J.facil && J.tema === 0)) banner('PERSEGUIÇÃO!', TOQUE ? 'arraste pros lados e pra cima/baixo' : 'mexa pros lados e pra cima/baixo', 2200); }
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
    fortaleza: ['A Fortaleza tá descendo! Atrás dela!', 'Não esquece das manobras evasivas, {p}!', 'Olha o tamanho disso!', 'Esquadrão, comigo!'],
    tufao: ['O Tufão mergulhou! Atrás dele!', 'Se apertar, dá um dodge, {p}!', 'Cuidado com o laser!', 'Ninguém fica pra trás!'],
    serpente: ['Oh não! A Serpente está descendo a altitude!', 'Olho nas manobras evasivas, {p}!', 'Que bicho gigante!', 'Vamos cortar essa cobra!'],
    mae: ['A Nave-Mãe tá baixando! Vamos atrás!', 'Fica esperto e usa a esquiva, {p}!', 'Eu cubro vocês!', 'Hoje ela cai!'],
  },
  sai: {
    fortaleza: ['A Fortaleza tá voltando pra cima! De volta à formação{a}!', 'Boa, {p}! Mandou bem!', 'Ainda não acabou!', 'Todo mundo inteiro? Bora!'],
    tufao: ['O Tufão tá voltando pra cima! De volta à formação{a}!', 'Essa foi por pouco, {p}!', 'Ele tá mais fraco!', 'Mais um pouco e ele cai!'],
    serpente: ['A Serpente tá voltando pro alto! De volta à formação{a}!', 'Que voo, {p}!', 'Ela tá vazando óleo!', 'Termina o serviço!'],
    mae: ['A Nave-Mãe tá subindo de novo! De volta à formação{a}!', 'Valeu a cobertura, {p}!', 'Ela sentiu essa!', 'Último esforço!'],
  },
};
// sozinho, depois da primeira frase, o piloto lembra da esquiva
const LEMBRETE = { fortaleza: 'Não posso esquecer das manobras evasivas!', tufao: 'Se apertar, é só dar um dodge!', serpente: 'Não posso esquecer das manobras evasivas!', mae: 'Dedo pronto na manobra evasiva!' };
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
  const TP = PS.tempos(), tIni = K.tIni != null ? K.tIni : ch.t0 + GATILHO, pil = pilotosDaFenda(), n = pil.length, extra = 0;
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
    if (n > 1) { ctx.fillStyle = fala_ ? '#ffd27a' : 'rgba(255,255,255,.55)'; ctx.font = '700 6px Chakra, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(pil[i].nome, px, base - 1); }
  }
  // texto da fala (vai aparecendo); {p} = nome de quem falou antes
  const lista = fala[ch.chefe || 'fortaleza'] || [''], frase = (lista[j % lista.length] || '').replace('{p}', pil[(j + n - 1) % n].nome).replace('{a}', n > 1 ? ', amigos' : '');
  const txt = frase.slice(0, Math.max(0, Math.floor((aj + 0.1) * 40)));
  const escreve = (bx, by, bw) => {
    ctx.fillStyle = '#14161c'; ctx.font = '700 7px Chakra, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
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
  if (J && J.golpe) { const a = (performance.now() - J.golpe.t0) / 1000; if (a < CB.GOLPE) return { tipo: 'golpe', a, dur: CB.GOLPE }; }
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
  const { tipo, a } = C_, K = J.cam || {}, ch = chefeDoRoteiro(); if (tipo === 'golpe') CB.golpeEm(J.golpe.mar); if (!CB.desenhar(ctx, tipo, a, tempo, W, H, Math.min(QT * PS.qualidade(), 2.6), alfa)) return;
  const [modo, u] = CB.trecho(tipo, a), s = K.sons || (K.sons = {}), toca = (k, som_, f) => { if (!s[tipo + k]) { s[tipo + k] = 1; som(som_, f); } };
  if (tipo === 'golpe') { const g_ = J.golpe; for (const [q, n, v, r] of [[0, 'lento', 0.95, 1], [0.05, 'explosao', 0.9, 0.7], [CB.ESTOURO, 'impacto', 1, 1], [CB.ESTOURO + 0.05, 'explosao', 1, 0.85], [CB.ESTOURO + 0.15, 'op/escapa_c', 0.9, 1]]) if (a >= q && !g_['s' + q]) { g_['s' + q] = 1; if (a - q < 0.35) sn(n, v, r); } }
  else if (SN.pronto()) sonsDaCena(tipo, modo, u, s);
  else if (modo === 'mergulho') toca('m', 'mergulho'); else if (modo === 'aperto') { toca('a', 'mergulho', 0.7); if (u > 1.05) toca('r', 'raspa'); if (u > 2.4) toca('b', 'boom', 1.4); } else if (modo === 'subida') toca('s', 'subida');
  // faixas pretas de cinema
  const fx = H * 0.045 * Math.min(1, a / 0.4, (C_.dur - a) / 0.3); ctx.save(); ctx.globalAlpha = alfa; ctx.fillStyle = '#07060f'; ctx.fillRect(0, 0, W, fx); ctx.fillRect(0, H - fx, W, fx);
  const f = CB.fala(tipo, a), pil = pilotosDaFenda(), n = pil.length;
  if (n > 1 && (modo === 'fala' || modo === 'mergulho' || modo === 'alivio')) for (let i = 0; i < n; i++) { const y0 = H * i / n, h = H / n; if (f && f.i !== i) { ctx.fillStyle = 'rgba(7,6,15,.34)'; ctx.fillRect(0, y0, W, h); } if (i) { ctx.fillStyle = '#07060f'; ctx.fillRect(0, y0 - 0.9, W, 1.8); } ctx.font = '700 7px Chakra, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.strokeStyle = '#16142a'; const Y = Math.max(y0 + 5, fx + 4); ctx.strokeText(pil[i].nome, 6, Y); ctx.fillStyle = f && f.i === i ? '#ffd27a' : '#fbe3bf'; ctx.fillText(pil[i].nome, 6, Y); }
  if (f) {
    const L = FALA[tipo][ch.chefe || 'fortaleza'] || [''], frase = f.uau ? 'Uau! Foi por pouco!' : f.lembrete ? LEMBRETE[ch.chefe || 'fortaleza'] || LEMBRETE.fortaleza : (L[f.i % L.length] || '').replace('{p}', pil[(f.i + n - 1) % n].nome).replace('{a}', n > 1 ? ', amigos' : '');
    toca('f' + f.i + (f.uau ? 'u' : f.lembrete ? 'l' : ''), 'radio'); const txt = frase.slice(0, Math.max(0, Math.floor((f.a - 0.12) * 44))); if (txt) {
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
  const v = CB.voo(modo, u), lenta = modo === 'aperto' && u > 1.05 && u < 2.33, fora = ['fuga', 'aperto', 'foguete', 'subida'].includes(modo), sobe = modo === 'subida' ? Math.sin(Math.PI * clamp(u / 3, 0, 1)) : modo === 'foguete' ? clamp(u / 0.7, 0, 1) : 0, desce = modo === 'mergulho' ? clamp((u - 0.4) / 1.5, 0, 1) : 0;
  const some = modo === 'aperto' && u > 2.6 ? clamp((u - 2.6) / 0.6, 0, 1) : 0;   // a nave passou pela câmera e foi embora
  SN.ronco(a, (fora ? 0.44 : 0.36 + 0.10 * desce) * (lenta ? 0.7 : 1) * (1 - 0.35 * Math.min(1, v.nev)) * (1 - 0.85 * some), lenta ? 0.55 : 0.9 + 0.5 * desce + 0.45 * sobe + (modo === 'aperto' ? 0.35 * (1 - some) : 0), lenta ? 1100 : fora ? 6000 : 2600 + 2400 * desce, kitDe(J.eu).m3d);
  SN.deixas(a, feitos, tipo, modo === 'fuga' && (chefeDoRoteiro() || {}).chefe === 'mae' ? 'salto' : modo, u);
  if (J.tema === 0) SN.deixas(a, feitos, tipo, 'mar_' + modo, u);
  if (CB.patadas.n !== patAnt) { patAnt = CB.patadas.n; SN.tocar(a, 'chaveiro', 0.35, 0.95 + Math.random() * 0.25); }
}
// pular a cena (só sozinho): adianta o relógio da etapa até o fim dela
$('btnPular').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!J || J.online || J.pausa) return; const C_ = cenaAgora(tempoEtapa()); if (C_ && C_.dur - C_.a > 0.5) SN.parar(AC, true); if (C_ && C_.tipo === 'golpe') { J.golpe.t0 -= 9000; return; } if (C_ && C_.dur - C_.a > 0.5) J.inicio -= (C_.dur - C_.a - 0.30) * 1000; });
let cenaNaTela = false;
function marcarCena(on, semPular) { if (on === cenaNaTela) return; cenaNaTela = on; document.body.classList.toggle('cena', on); $('btnPular').hidden = !on || !J || J.online || semPular; if (!on) SN.parar(AC, false); abafarMusica(on && !semPular && !(J && J.golpe)); }

// clima extremo debaixo d'água: não chove nem tem névoa ali; a água fica turva e escura em volta da nave
function turvar(px, py, f, tempo) { const r = 74 + 4 * Math.sin(tempo * 1.3), g = ctx.createRadialGradient(px, py - 12, r * 0.55, px, py - 12, r * 2.3); g.addColorStop(0, 'rgba(4,40,62,0)'); g.addColorStop(1, `rgba(4,36,58,${(0.66 * f).toFixed(2)})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
// o que a cena 3D precisa saber neste instante
function cenaPS(t, tempo) {
  const K = J.cam, ch = chefeDoRoteiro(), p = J.p, agora = agoraMs();
  const tau = t - ch.t0, tipo = ch.chefe === 'final' ? 'trincheira' : ch.chefe || 'fortaleza';
  if (ch.x == null) [ch.x, ch.y] = pos(ch, tau);
  const naves = [];
  for (const uid of J.ids) {
    const kit = kitDe(uid);
    if (uid === J.eu) {
      const girando = agora < p.giroAte;
      const D_ = cruzando(uid); naves.push({ uid, eu: true, kit, x: p.x + D_[0], y: p.y, h: clamp((p.h || 0) + D_[1] / 26, -1.3, 1.3), vivo: p.vivo, pisca: !girando && agora < p.inv && Math.floor(tempo * 14) % 2, bank: p.bank, giro: girando ? Math.max(0.001, 1 - (p.giroAte - agora) / (p.giroAte - p.giroIni)) : 0, giroDir: p.giroDir, mn: p.giroTipo, escudo: p.escudo });
    } else {
      const r = J.rem[uid]; if (!r) continue;
      const durR = (LJ.MANOBRAS[r.mn] || LJ.MANOBRAS.giro).dur, gp = r.g && r.giroIni ? clamp((performance.now() - r.giroIni) / durR, 0, 1) : 1;
      naves.push({ uid, kit, nome: ((M.players[uid] || {}).name || '').slice(0, 10), x: r.x + cruzando(uid)[0], y: r.y, h: clamp((r.h || 0) + cruzando(uid)[1] / 26, -1.3, 1.3), vivo: !!r.v, bank: r.bank, giro: gp < 1 ? Math.max(0.001, gp) : 0, giroDir: r.giroDir, mn: r.mn, escudo: r.es });
    }
  }
  const ajudantes = [];
  if (tipo !== 'trincheira') for (const e of ativos(t)) if (e.tipo !== 'chefe' && e.x != null && !(e.doChefe && J.mortos.has(e.doChefe)) && e.y > -30 && e.y < H + 20) ajudantes.push({ e, x: e.x, y: e.y, tipo: e.tipo });
  return {
    t, tFim: K.tFim, k: K.k, tempo, semente: J.semente, etapa: J.etapa, maeAberta: CF.maeAberta,
    chefe: { f: clamp(vidaDe(ch) / ch.hp, 0, 1), e: ch, tipo, x: ch.x, y: ch.y, tau, morto: J.mortos.has(ch.id) || !!J.chefeMorto, aberta: tipo === 'mae' && CF.maeAberta(tau), gomos: tipo === 'serpente' ? CF.gomos(tau, W, H) : null },
    clima: J.climaTipo ? J.fc || 0 : 0,
    eu: { x: p.x, h: p.h || 0, vivo: p.vivo, inv: agora < p.inv, reflexo: agora < p.giroAte && p.giroTipo === 'reflexo' },
    naves, ajudantes,
    itens: [...J.itens.values()].map(it => ({ x: it.x, y: it.y, img: SPR.itens[corItem(it)] })).filter(i => i.img),
    raios: CL.comRaios(J.climaTipo) && J.fc > 0 ? CL.raios(J.climaTipo, t, J.semente, J.fc, W, H) : [],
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
    if (J && (fase === 'jogo' || fase === 'fimjogo')) { if (!J.pausa) atualizar(passoLento(dt)); if (CV3.lancando()) desenharConves(agora / 1000); else { if (!cvSome) esconderConves(); desenharJogo(dt); } }
    else if (fase !== 'porta') { if (!CV3.falhou()) desenharConves(agora / 1000); }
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
  if (FINAL_()) { const fr = t / DUR, i = fr >= 1 ? 4 : fr >= TRECHO.GALAXIA ? 3 : fr >= TRECHO.MINHOCA ? 2 : fr >= TRECHO.ANEL ? 1 : 0; if (t > 3 && i !== J.trechoV && i < 4) { J.trechoV = i; banner(...[['CINTURÃO DE ASTEROIDES', 'abra caminho'], ['ANÉIS DE JÚPITER', 'ache a passagem no gelo'], ['BURACO DE MINHOCA', 'segura!'], ['OUTRA GALÁXIA', 'ela está em algum lugar por aqui']][i], 2600); if (i === 2) sn('mergulho', 1, 0.7); if (i === 3) { J.clarao = 1.3; sn('explosao', 0.7); } } if (i === 2) J.tremer = Math.max(J.tremer, 0.16); }
  J.clarao = Math.max(0, (J.clarao || 0) - dt * 1.3);
  // troca pra música do chefão quando ele chega, e volta pra da fase quando ele cai
  if (musicaQuer && musicaAgora() !== tocandoAgora) tocarMusica(true, true);
  if (t > DUR - 4.5 && !J.alertou) { J.alertou = true; const q = CF.chefeDaEtapa(J.etapa); banner('ALERTA: ' + CF.NOME[q].toUpperCase(), CF.DICA[q], 3800, true); som('alerta'); }
  // clima
  const fc = J.climaTipo && !(J.fin && J.fin.modo === 'corrida') && !J.vit ? CL.forca(t) : 0, [vento, ventoY] = fc ? CL.vento(J.climaTipo, t, fc, J.semente) : [0, 0];
  J.fc = fc;
  if (J.climaTipo && t > 7.5 && !J.avisouClima) { J.avisouClima = true; const c = CL.CLIMAS[J.climaTipo]; banner(c.nome + '!', c.dica, 3000); }
  if (CL.comRaios(J.climaTipo) && !(J.fin && J.fin.modo === 'corrida')) for (const r of CL.raios(J.climaTipo, t, J.semente, fc, W, H)) {
    if (r.aviso || r.u > 0.1 || J.raioVisto === r.id) continue;
    J.raioVisto = r.id; som('boom', 0.9); J.tremer = Math.max(J.tremer, 0.35);
    if (J.tema !== 5) J.crateras.push({ wx: r.x, wy: rolagem(t) + H - r.y });
    if (p.vivo && agora > p.inv && Math.hypot(p.x - r.x, p.y - r.y) < 13) morrer();
    // o raio também acerta inimigos (só um celular conta, pra não somar dano repetido)
    if (J.euIdx === 0) for (const e of ativos(t)) if (e.x != null && e.tipo !== 'chefe' && Math.hypot(e.x - r.x, e.y - r.y) < 16) danificar(e, 30);
  }

  if (J.vit) atualizarVitoria(t, dt);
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
    if (J.vit && J.vit.sai) { J.vit.vel += 520 * dt; J.vit.dy = (J.vit.dy || 0) + J.vit.vel * dt; J.vit.yB = J.vit.yB ?? p.y; p.y = J.vit.yB - J.vit.dy; if (J.toques) J.toques = null; }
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
  } else if (!p.fora && !p.pq && agora - p.morteEm > 1600) renascer();
  else if (p.fora && J.ids.length > 1 && !J.online) {} // (só acontece online)

  const cenaOn = CC && (cenaAgora(t) || J.cam.cine); if (cenaOn) { p.inv = Math.max(p.inv, agora + 700); J.balasRem = []; }   // durante a cena ninguém atira nem se machuca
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
    const especial = e.tipo === 'chefe' && e.chefe !== 'fortaleza'; if (CC && FINAL_()) continue;
    if (p.vivo && agora > p.inv && !(CC && e.tipo === 'chefe') && (especial ? CF.toca(e.chefe, e, p.x, p.y, tau, W, H) : Math.hypot(p.x - x, p.y - y) < e.r * 0.7 + 3)) { morrer(); if (e.tipo !== 'chefe') danificar(e, 99); }
  }
  raiosDoFinal(t);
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

  J.alvosTiro = alvosTiro; if (!CC) passoElo(dt); else if (p.arma === 'elo' && !emGrupo()) p.arma = roda()[0];
  if (J.fin) passoBuraco(t, dt);
  // meus tiros
  const moveBalas = (lista, colide) => {
    for (let i = lista.length - 1; i >= 0; i--) {
      const b = lista[i];
      if (b.tipo === 'm' && !b.preso) {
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
      if (!b.preso && b.tipo !== 'l' && b.tipo !== 'z' && b.tipo !== 'm') {
        const r = AR_.andar(b, dt, W, H); if (r === 'fim' || r === 'pego') { lista.splice(i, 1); if (r === 'pego' && colide) som('pega'); continue; }
        if (r === 'quica') { if (colide) som('tim'); for (let k = 0; k < 3; k++) J.part.push({ tipo: 'p', x: b.x, y: b.y, vx: Math.sign(b.vx) * Math.random() * 50, vy: (Math.random() - 0.5) * 60, vida: 0.18, max: 0.18, cor: '#ffe6a0' }); }
      }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (!b.preso && (b.y < -16 || b.y > H + 10 || b.x < -10 || b.x > W + 10 || (b.vida != null && b.vida <= 0))) { lista.splice(i, 1); continue; }
      if (!colide) continue;
      for (const e of alvosTiro) {
        if (J.mortos.has(e.id)) continue;
        const [bx, by] = b.tipo === 'e' ? AR_.noSegmento(b.x - b.dx, b.y - b.dy, b.x + b.dx, b.y + b.dy, e.x, e.y) : [b.x, b.y];   // a onda do elo é larga: vale o ponto dela mais perto do alvo
        if (e.tipo === 'chefe' && e.chefe !== 'fortaleza') {
          const m = CF.acerto(e.chefe, e, bx, by, e.tau, W, H);
          if (m == null) continue;
          if (b.fura && b.fura.has(e.id)) continue;
          if (m > 0) danificar(e, b.dmg * m);
          J.part.push({ tipo: 'p', x: b.x, y: b.y, vx: (Math.random() - .5) * 50, vy: -25, vida: 0.15, max: 0.15, cor: m > 0.5 ? '#fff3a8' : '#9aa3b4' });
          if (b.fura && m > 0) b.fura.add(e.id); else { lista.splice(i, 1); break; }
          continue;
        }
        const rx = e.r + (b.larg || 1.5), ry = e.r + (b.tipo === 'z' ? 6 : b.larg || 2);
        if (Math.abs(bx - e.x) < rx && Math.abs(by - e.y) < ry) {
          if (b.fura) { if (b.fura.has(e.id)) continue; b.fura.add(e.id); danificar(e, b.dmg); }
          else { danificar(e, b.dmg); lista.splice(i, 1); J.part.push({ tipo: 'p', x: b.x, y: b.y, vx: (Math.random() - .5) * 40, vy: -20, vida: 0.15, max: 0.15, cor: '#fff3a8' }); break; }
        }
      }
    }
  };
  moveBalas(J.balas, true);
  moveBalas(J.balasRem, false);
  if (CC) PS.atualizar(dt, cenaPS(t, performance.now() / 1000), { danificar, som, pontos: n => { p.pts += n; }, acertouMe: () => { if (p.vivo && agoraMs() > p.inv) morrer(); }, vento: ventoDaParede, quase: lado => { raspou(lado, p.x + lado * 9, p.y); pedirLento(); }, arco: () => feito('agulha') });
  passoDrama(t, dt); passoResgate(agora);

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
    if (!b.preso && (b.x < -8 || b.x > W + 8 || b.y < -8 || b.y > H + 8)) { J.balasInim.splice(i, 1); continue; }
    if (p.vivo && agora > p.inv && Math.abs(b.x - p.x) < 3.2 && Math.abs(b.y - (p.y + 1)) < 3.2) { J.balasInim.splice(i, 1); morrer(); continue; }
    if (p.vivo && !b.rasp) { const d = Math.hypot(b.x - p.x, b.y - p.y - 1); if (d < DR.RASPAO.PERTO && agora > p.inv && agora > p.giroAte) { b.perto = true; b.lado = Math.sign(b.x - p.x) || 1; } else if (b.perto && d > DR.RASPAO.PERTO + 2) { b.rasp = true; raspou(b.lado, b.x, b.y); } }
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
      rede.enviarEstado(M.code, { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, v: p.vivo ? 1 : 0, vi: p.vidas, pts: p.pts, a: ARMAS.indexOf(p.arma), n: p.nivel, bo: p.bombaN, k: p.kills, e: J.etapa, es: p.escudo ? 1 : 0, al: agora < p.alaAte ? 1 : 0, fu: agora < p.furiaAte ? 1 : 0, g: agora < p.giroAte ? 1 : 0, gd: p.giroDir, mn: p.giroTipo, ...(p.duN ? { du: p.duN, dc: p.duC } : {}), ...(p.pq ? { pq: RG.naRede(p.pq) } : {}), ...(p.rg ? { rg: p.rg } : {}), ...(p.lm ? { lm: [M.rodadaVista || 0, p.lm] } : {}), ...(CC ? { h: Math.round((p.h || 0) * 100) / 100 } : {}) }).catch(() => {});
    }
    if (J.danoT <= 0 && Object.keys(J.danoPend).length) { J.danoT = 0.15; rede.enviarDano(M.code, J.danoPend).catch(() => {}); J.danoPend = {}; }
  }

  // fim de jogo: ninguém mais no ar
  if (!J.fim) {
    const euFora = p.fora;
    const outrosFora = J.ids.every(uid => uid === J.eu || !J.rem[uid] || (J.rem[uid].vi <= 0 && !J.rem[uid].v && !RG.aberto(J.rem[uid].pq, agora - RG.ESPERA * 2)) || (M.players[uid] && M.players[uid].online === false));
    if (euFora && outrosFora && agora - p.morteEm > 1800 && !J.chefeMorto) terminar();
  }

  J.hudT -= dt; if (J.hudT <= 0) { J.hudT = 0.2; atualizarHud(); }
  const cdG = clamp((p.giroCd - agora) / 2200, 0, 1);
  if (Math.abs((J.cdGVisto ?? -1) - cdG) > 0.04 || (cdG === 0 && J.cdGVisto !== 0)) { if (cdG === 0 && J.cdGVisto > 0 && p.vivo && !cenaNaTela && !J.vit) sn('op/pronta', 0.55); J.cdGVisto = cdG; $('btnGiro').style.setProperty('--cd', (cdG * 100).toFixed(0) + '%'); $('btnGiro').classList.toggle('pronto', cdG === 0); }
}

function desenharJogo(dt) {
  const t = tempoEtapa(), C_ = cenaAgora(t), tempo = performance.now() / 1000; marcarCena(!!C_ || !!(J.cam && J.cam.cine), !C_);
  const k = C_ ? cobre(C_) : 0;
  if (k >= 1) { nitidezDaTela(); J.nCena = (J.nCena || 0) + 1; if (C_.tipo === 'entra' && C_.a > 0.5 && C_.a < 1.6 && J.nCena % 5 === 0) PS.desenhar(ctx, cenaPS(t, tempo), 0.004);   // vai montando o cenário da perseguição por trás
    desenharCena(C_, tempo, 1); return; }
  desenharJogo0(dt); if (C_ && k > 0) desenharCena(C_, tempo, k);
}
// plano B da fase do espaço (o 3D ainda carregando ou não deu): estrelas e formas simples
function desenharEspaco2D(vivos, tempo) {
  ctx.fillStyle = '#060a18'; ctx.fillRect(0, 0, W, H); for (let i = 0; i < 90; i++) { ctx.fillStyle = i % 3 ? '#7f8fb8' : '#ffffff'; ctx.fillRect(A.hash2(i, 1, 7) * W, (A.hash2(i, 2, 7) * H + tempo * (10 + i % 4 * 14)) % H, 1, 1 + i % 4 * 0.6); }
  const ALT = C.CAM.ALT, bola = (x, y, r, c) => noPlano(x, y, ALT, () => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); });
  for (const e of vivos) { if (e.x == null) continue; if (e.tipo === 'chefe') { noPlano(e.x, e.y, ALT, () => chefe3D('final', e.x, e.y, { tempo })); continue; } bola(e.x, e.y, e.r, { aste: '#8a7c78', gelo: '#bfe4f2', arma: '#4fd2ff' }[e.tipo] || '#c2463c'); }
  poeiraDoBuraco(tempo, true); desenharRaios(tempo); for (const b of J.balas) bola(b.x, b.y, 1.6, '#ffc46a'); for (const it of J.itens.values()) noPlano(it.x, it.y, ALT, () => desenhar(SPR.itens[corItem(it)], it.x, it.y));
  for (const uid of J.ids) { const eu = uid === J.eu, r = eu ? J.p : J.rem[uid]; if (r && (eu ? r.vivo : r.v)) noPlano(r.x, r.y, ALT, () => desenharPiloto(uid, r.x, r.y, tempo, eu, { bank: r.bank })); }
  for (const q of J.part) if (q.tipo === 'exp') bola(q.x, q.y, 6 * q.tam * (1 - q.vida / q.max * 0.5), '#ffb347');
}
function desenharJogo0(dt) {
  nitidezDaTela();
  const t = tempoEtapa(), S = rolagem(t), agora = agoraMs(), tempo = performance.now() / 1000, ALT = C.CAM.ALT;
  ctx.save();
  if (J.tremer > 0) ctx.translate((Math.random() - 0.5) * 4 * J.tremer * 4, (Math.random() - 0.5) * 4 * J.tremer * 4);
  // perseguição: cA = quanto da imagem 3D cobre a tela (0 = visão normal, 1 = só a cena 3D)
  const CK = camLigada() ? J.cam : null, cA = CK ? clamp(CK.k / 0.35, 0, 1) : 0;
  const vivos = ativos(t), p = J.p;
  if (cA < 1 && cimaHD() && desenharCima(t, S, tempo, dt, vivos)) { if (J.tema === 5) { poeiraDoBuraco(tempo); desenharRaios(tempo); } } else
  if (cA < 1 && J.tema === 5) desenharEspaco2D(vivos, tempo); else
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
        else if (q.r === 'cometa' || q.r === 'fita') ctx.fillRect(q.x - 1, q.y - 1, 2, 2); else ctx.fillRect(q.x, q.y, 1, 1);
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
    if (lista.length < 120) for (const b of lista) brilhoTiro(b.x + 4, b.y + 5, 0, AR_.cor(b), 13, 0.1 * alpha);
    for (const b of lista) { const zt = zTiro(b); ctx.globalAlpha = alpha; if ('cbqe'.includes(b.tipo)) { tiroNovo(b, zt, alpha); continue; } brilhoTiro(b.x, b.y, zt, AR_.cor(b), b.tipo === 'z' ? 7 + (b.larg || 4) * 0.8 : b.tipo === 'm' ? 6.5 : 5.5, 0.8); noPlano(b.x, b.y, zt, () => {
      ctx.globalAlpha = alpha;
      if (b.tipo === 'l' && b.cor) { ctx.fillStyle = b.cor; ctx.fillRect(b.x - 1.5, b.y - 3, 3, 6); ctx.fillStyle = '#fff'; ctx.fillRect(b.x - 0.5, b.y - 3, 1, 5); } else if (b.tipo === 'l') { const a = Math.atan2(b.vx, -b.vy); desenhar(SPR.tiros.leque, b.x, b.y, Math.abs(a) > 0.05 ? a : 0); }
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
  if (J.climaTipo && J.fc > 0 && cA > 0.5 && PS.noMar()) turvar(ppx, ppy, J.fc, tempo); else if (J.climaTipo && J.fc > 0) CL.desenhar(ctx, J.climaTipo, t, J.fc, tempo, W, H, ppx, ppy, J.semente, VEL, cA > 0.5);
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
        const ga = ctx.globalAlpha, lg = B.forma === 'plasma' ? 2.5 : 1.6, cp = Math.hypot(b.vx, b.vy) * 0.09; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ga * 0.45;   // rastro já pronto, só carimbado (traçar na hora custava o dobro)
        ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx) + Math.PI / 2); ctx.drawImage(T2.rastro(B.cor), -lg / 2, -lg / 2, lg, cp + lg); ctx.restore();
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
  ctx.font = '700 8px Chakra, monospace'; ctx.textAlign = 'center';
  for (const q of J.part) if (q.tipo === 'txt') { const [sx, sy] = cA > 0.5 ? [PS.telaEu()[0], PS.telaEu()[1] - 16 - (q.max - q.vida) * 18] : C.proj(q.x, q.y, ALT); ctx.globalAlpha = Math.min(1, q.vida * 2); ctx.fillStyle = '#000'; ctx.fillText(q.s, sx + 0.5, sy + 0.5); ctx.fillStyle = '#ffd27a'; ctx.fillText(q.s, sx, sy); }
  ctx.globalAlpha = 1;
  desenharDrama(t, tempo, cA);
  // o item do chefão flutuando até a nave
  if (J.premio && J.premio.vis) { const Q = J.premio; if (!Q.im) { Q.im = new Image(); Q.im.src = 'data:image/svg+xml,' + encodeURIComponent(iconeItem(Q.it).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" ')); } const [x, y, k] = C.proj(Q.x, Q.y + Math.sin(tempo * 4) * 2, ALT), R = 13 * k; LZ.ponto(ctx, x, y, R * 2.3 * (1 + 0.1 * Math.sin(tempo * 7)), Q.it.cor, 0.9); if (Q.im.complete && Q.im.naturalWidth) ctx.drawImage(Q.im, x - R, y - R, R * 2, R * 2); }
  // barra de vida do chefão
  const chefe = vivos.find(e => e.tipo === 'chefe');
  if (chefe) {
    if (cimaHD()) {
      const v = clamp(vidaDe(chefe) / chefe.hp, 0, 1), x0 = 36, x1 = W - 36, y = H - 9, P = (a, b, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(a + 2.5, y); ctx.lineTo(b + 2.5, y); ctx.lineTo(b, y + 4); ctx.lineTo(a, y + 4); ctx.fill(); };
      ctx.save(); ctx.fillStyle = '#16142a'; ctx.beginPath(); ctx.moveTo(x0 + 1.2, y - 1.2); ctx.lineTo(x1 + 4.6, y - 1.2); ctx.lineTo(x1 + 1, y + 5.2); ctx.lineTo(x0 - 2.4, y + 5.2); ctx.fill(); P(x0, x0 + (x1 - x0) * v, v < 0.5 ? '#ff4a3c' : '#ff7a2a'); ctx.fillStyle = '#ffffff55'; ctx.fillRect(x0 + 2.4, y + 0.3, (x1 - x0) * v, 0.8); if (chefe.chefe === 'final') { let a = 1; ctx.fillStyle = '#16142a'; for (let j = 0; j < 3; j++) { a -= FN.FOLEGO[j]; ctx.fillRect(x0 + 1.2 + (x1 - x0) * a, y, 1, 4); a -= FN.GERADOR; ctx.fillRect(x0 + 1.2 + (x1 - x0) * a, y, 1, 4); } }
      ctx.font = '700 8px Chakra, monospace'; ctx.textAlign = 'center'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.strokeStyle = '#16142a'; const nm = CF.NOME[chefe.chefe || 'fortaleza'].toUpperCase(); ctx.strokeText(nm, W / 2, y - 4); ctx.fillStyle = '#fbe3bf'; ctx.fillText(nm, W / 2, y - 4); ctx.restore();
    } else {
    const v = clamp(vidaDe(chefe) / chefe.hp, 0, 1); ctx.fillStyle = '#14161c'; ctx.fillRect(30, H - 7, W - 60, 4); ctx.fillStyle = '#e8344e'; ctx.fillRect(31, H - 6, (W - 62) * v, 2);
    ctx.font = '700 8px Chakra, monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText(CF.NOME[chefe.chefe || 'fortaleza'].toUpperCase(), W / 2 + 0.5, H - 10.5); ctx.fillStyle = '#f3ead8'; ctx.fillText(CF.NOME[chefe.chefe || 'fortaleza'].toUpperCase(), W / 2, H - 11); }
  }
  ctx.restore();
  { const c = chefe && !J.vit && !J.treino ? t - chefe.t0 : -1; if (chefe && c < DR.ENTRADA) DR.desenharNome(ctx, W, H, c, CF.NOME[chefe.chefe || 'fortaleza'], CF.DICA[chefe.chefe || 'fortaleza'], COR_NOME[chefe.chefe || 'fortaleza']); }
  desenharFenda(t, tempo); if (J.fin) balaoCorrida();
  if (J.clarao > 0) { ctx.globalAlpha = Math.min(1, J.clarao); ctx.fillStyle = '#fffaf0'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  if (J.fade > 0) { ctx.globalAlpha = J.fade; ctx.fillStyle = '#0b1226'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
}
// ---------- vista de cima em 3D: monta a lista do que existe agora, manda desenhar e põe tiros/itens por cima ----------
const telaFalsa = document.createElement('canvas').getContext('2d');
function angSuave(e, t) { if (e.tipo === 'chefe' || e.tipo === 'bomb' || e.tipo === 'heli' || e.mov === 'deriva' || e.tipo === 'sonda') return 0; const u = t - e.t0, [x1, y1] = pos(e, u), [x2, y2] = pos(e, u + 0.08); return Math.atan2(x1 - x2, y2 - y1); }
function desenharCima(t, S, tempo, dt, vivos) {
  const p = J.p, agora = agoraMs(), ALT = C.CAM.ALT, pf = performance.now(), [wyA, wyB, topo] = faixaVisivel(S), voando = [], partes = [];
  for (const e of vivos) {
    if (e.x == null || (e.doChefe && J.mortos.has(e.doChefe))) continue; const fl = J.flash[e.id] > pf;
    if (e.tipo === 'arma') continue;
    if (e.chefe === 'final') { const F = J.fin, mortas = J.armas.filter(a => J.mortos.has(a.id)), falta = [0, 1, 2].filter(i => !J.armas.some(a => a.i === i)); partes.push({ parte: 'final', x: e.x, y: e.y, o: { flash: fl || J.armas.some(a => J.flash[a.id] > pf), k: 1, ocultar: [...mortas.map(a => a.i), ...falta].map(i => 'Canhao' + i).concat('-'), fumo: [...mortas.map(a => [FN.ONDE[a.i][0], FN.ONDE[a.i][1] - 8, 1]), ...Array.from({ length: F ? F.fase + (F.modo === 'corrida' ? 0 : 0) : 0 }, (_, i) => [[-32, -8], [28, -17], [-5, 8]][i].concat(1.5))] } }); continue; }
    if (e.tipo === 'chefe') {
      const rot = {}; if (!e.chefe || e.chefe === 'fortaleza') { [[-15, -1], [15, -1], [-5, -9], [5, -9]].forEach(([dx, dy], i) => { const [tx, ty] = alvoPara(e.id, i); rot['Torre' + i] = Math.PI / 2 - Math.atan2(ty - e.y - dy, tx - e.x - dx); }); partes.push({ parte: 'fortaleza', x: e.x, y: e.y, o: { flash: fl, rot } }); }
      else { CF.usar3D((parte, x, y, o) => { partes.push({ parte, x, y, o }); return true; }); CF.desenhar(telaFalsa, e.chefe, e, t - e.t0, tempo, fl, W, H); CF.usar3D(chefe3D); }
      drama3D(e, partes, t, tempo); continue;
    }
    if (e.y < topo - 20) continue; const a = angSuave(e, t), a2 = angSuave(e, t + 0.12); let d = Math.atan2(Math.sin(a2 - a), Math.cos(a2 - a)); voando.push({ tipo: e.tipo, r: e.r, sem: e.sem, x: e.x, y: e.y, ang: a, rola: clamp(d * 3 + Math.sin(a) * 0.25, -0.8, 0.8), flash: fl });
  }
  // chefão derrubado: despenca inteiro, em chamas
  let boca = null; if (J.tema === 5 && J.vit) { const V = J.vit, q = poseFinal(t - V.t0, V.dur); boca = q.boca; if (!q.some) partes.push({ parte: 'final', x: V.x + q.dx, y: V.y + q.dy, o: { k: q.k, incl: q.incl, ocultar: ['Canhao'], fumo: [[-69, 22, 1.4 * q.k], [69, 22, 1.4 * q.k], [0, 28, 1.6 * q.k], [-32, -8, 1.8 * q.k], [28, -17, 1.8 * q.k]] } }); }
  if (J.tema === 5) {} else if (partes.length) J.ultPartes = { L: partes.map(q => ({ ...q })), u: 0 }; else if (J.ultPartes) { const q = J.ultPartes; q.u += dt / 3.1; if (J.chefeMorto && q.u < 1) for (const a of q.L) partes.push({ ...a, y: a.y + q.u * q.u * 26, cai: Math.min(0.999, q.u) }); }
  J.quedas = (J.quedas || []).filter(q => (q.id += dt) < V3.QUEDA * 1.25 + V3.POSQUEDA);
  const chao = []; for (const g of J.chao.values()) { if (J.mortos.has(g.id) || g.y == null || g.y < topo || g.y > H + 14) continue; const [tx, ty] = alvoPara(g.id, 0); chao.push({ g, tipo: g.tipo, x: g.x, y: g.y, ang: g.ang, base: A.hash2(Math.floor(g.wx), Math.floor(g.wy), 11) < 0.45, mira: anguloPara(g.x, g.y, tx, ty), flash: J.flash[g.id] > pf }); }
  J.crateras = J.crateras.filter(c => telaY(c.wy, S) < H + 40); for (const c of J.crateras) c.idade = (c.idade || 0) + dt;   // as que já passaram somem da lista
  const naves = []; for (const uid of J.ids) {
    if (uid === J.eu) { const gir = agora < p.giroAte; const D_ = cruzando(uid); naves.push({ uid, eu: true, kit: kitDe(uid), x: p.x + D_[0], y: p.y + D_[1], vivo: p.vivo, pisca: !gir && agora < p.inv && Math.floor(tempo * 14) % 2, bank: p.bank, giro: gir ? Math.max(0.001, 1 - (p.giroAte - agora) / (p.giroAte - p.giroIni)) : 0, giroDir: p.giroDir, mn: p.giroTipo, escudo: p.escudo, ala: agora < p.alaAte ? p.ala : null, furia: agora < p.furiaAte }); continue; }
    const r = J.rem[uid]; if (!r || !r.v) continue; const dr = (LJ.MANOBRAS[r.mn] || LJ.MANOBRAS.giro).dur, gp = r.g && r.giroIni ? clamp((pf - r.giroIni) / dr, 0, 1) : 1; const D_ = cruzando(uid); naves.push({ uid, kit: kitDe(uid), x: r.x + D_[0], y: r.y + D_[1], vivo: true, bank: r.bank, giro: gp < 1 ? Math.max(0.001, gp) : 0, giroDir: r.giroDir, mn: r.mn, escudo: r.es, ala: r.al ? [{ x: r.x - 16, y: r.y + 6 }, { x: r.x + 16, y: r.y + 6 }] : null, furia: r.fu });
  }
  const alvos = chao, zTiro = b => { let z = ALT; for (const g of alvos) { const d = b.y - g.y; if (d > -4 && d < 80 && Math.abs(g.x - b.x) < 15) z = Math.min(z, mistura(g.alt || 2, ALT, clamp(d / 80, 0, 1))); } return z; };
  const misseis = []; for (const L of [J.balasRem, J.balas]) for (const b of L) if (b.tipo === 'm') misseis.push({ x: b.x, y: b.y, z: ALT, vx: b.vx, vy: b.vy });
  const ok = V3.desenhar(ctx, { tema: J.cena.tema, semente: J.cena.semente, S, tempo, pedaco: k => chaoDe(J.cena, k), voando, chao, naves, partesChefe: partes, exps: J.part.filter(q => q.tipo === 'exp'), crateras: J.crateras, quedas: J.quedas, VEL, nuvens: nuvensDaCena(J.cena, S), paras: noAr(agora), fr: clamp(t / DUR, 0, 1), boca, negro: J.negro, eu: p.vivo ? p : { x: -999, y: -999 }, misseis });
  if (!ok) return false;
  const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true;
  const carimba = (im, x, y, z, w, h, ang = 0, a = 1) => { const [sx, sy, e] = C.proj(x, y, z); ctx.save(); ctx.globalAlpha *= a * (y < -10 ? clamp((y + 90) / 70, 0, 1) : 1); ctx.translate(sx, sy); ctx.scale(e, e * FY); if (ang) ctx.rotate(ang); ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore(); };
  // laser do Tufão e outros efeitos do chefão que não são peça 3D
  for (const e of vivos) if (e.tipo === 'chefe' && e.chefe && e.chefe !== 'fortaleza' && e.chefe !== 'final' && e.x != null) { if (e.chefe !== 'tufao') { CF.usar3D(() => true); noPlano(e.x, e.y, ALT, () => CF.desenhar(ctx, e.chefe, e, t - e.t0, tempo, false, W, H)); CF.usar3D(chefe3D); continue; }
    const l = CF.tufaoLaser(t - e.t0); if (!l) continue; const [x0, y0, k0] = C.proj(e.x, e.y + 19, ALT), [x1, y1, k1] = C.proj(e.x, H + 60, ALT), feixe = (r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x0 - r * k0, y0); ctx.lineTo(x0 + r * k0, y0); ctx.lineTo(x1 + r * k1, y1); ctx.lineTo(x1 - r * k1, y1); ctx.fill(); };
    if (l === 1) { if (Math.floor(tempo * 12) % 2) feixe(0.6, '#ff5a4a'); LZ.ponto(ctx, x0, y0, 9 + 3 * Math.sin(tempo * 30), '#ff5a4a', 0.9); }
    else { const p = 1 + 0.08 * Math.sin(tempo * 50); ctx.globalCompositeOperation = 'lighter'; feixe(11 * p, 'rgba(255,60,50,.22)'); feixe(8 * p, 'rgba(255,70,50,.35)'); ctx.globalCompositeOperation = 'source-over'; feixe(5.5, '#ff4a3c'); feixe(3.6 * p, '#ffb08a'); feixe(1.9, '#ffffff'); LZ.ponto(ctx, x0, y0, 17 * p, '#ff6a4a', 1); } }
  // itens
  for (const it of J.itens.values()) { const idade = (agora - it.nasceu) / 1000; if (idade > 11 && Math.floor(tempo * 8) % 2) continue; const I = A.ITENS[corItem(it)], q = 1 + Math.sin(tempo * 5) * 0.05, [sx, sy, e] = C.proj(it.x, it.y + Math.sin(tempo * 3) * 1.5, ALT); ctx.drawImage(T2.item(I), sx - 10 * e * q, sy - 10 * e * q, 20 * e * q, 20 * e * q); }
  // rastros
  for (const q of J.part) if (q.tipo === 'rastro') { const a = q.vida / q.max, [sx, sy, e] = C.proj(q.x, q.y, ALT); ctx.globalAlpha = a * (q.r === 'fumaca' ? 0.5 : 0.85); ctx.fillStyle = q.cor; ctx.beginPath(); ctx.arc(sx, sy, (q.r === 'fumaca' ? 1 + (1 - a) * 2.5 : q.r === 'arcoiris' ? 1.6 : q.r === 'cometa' ? 0.5 + a * 2.2 : q.r === 'fita' ? 1.5 : 0.8) * e, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  // extras das naves: escudo, alas, fúria
  for (const n of naves) { if (!n.vivo) continue; const [sx, sy, e] = C.proj(n.x, n.y, ALT), cor = corHex(n.uid);
    if (n.ala) for (const a of n.ala) { const [ax, ay, k] = C.proj(a.x, a.y, ALT); LZ.ponto(ctx, ax, ay + 3 * k, 4 * k, '#ff9a3c', 0.8); ctx.fillStyle = '#16142a'; ctx.beginPath(); ctx.moveTo(ax, ay - 5 * k); ctx.lineTo(ax + 4.4 * k, ay + 3 * k); ctx.lineTo(ax - 4.4 * k, ay + 3 * k); ctx.fill(); ctx.fillStyle = cor; ctx.beginPath(); ctx.moveTo(ax, ay - 3.4 * k); ctx.lineTo(ax + 3 * k, ay + 2.1 * k); ctx.lineTo(ax - 3 * k, ay + 2.1 * k); ctx.fill(); }
    if (n.furia) for (let i = 0; i < 4; i++) LZ.ponto(ctx, sx + (A.hash2(i, Math.floor(tempo * 14), 3) - 0.5) * 16 * e, sy + (6 + A.hash2(i, Math.floor(tempo * 14), 5) * 9) * e, 3 * e, i % 2 ? '#ff3d7f' : '#ffb347', 0.8);
    if (n.escudo || (n.giro && n.mn === 'reflexo')) { const r = (n.mn === 'reflexo' && n.giro ? 18 : 12.5) * e, g = ctx.createRadialGradient(sx, sy, r * 0.55, sx, sy, r); g.addColorStop(0, 'rgba(90,220,255,0)'); g.addColorStop(0.85, 'rgba(90,220,255,.28)'); g.addColorStop(1, 'rgba(190,245,255,.85)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, r * (1 + 0.02 * Math.sin(tempo * 9)), 0, 7); ctx.fill(); }
  }
  // tiros nossos
  const balas = (L, a) => { for (const b of L) { if (b.tipo === 'm') { LZ.ponto(ctx, ...C.proj(b.x - b.vx * 0.02, b.y - b.vy * 0.02, ALT).slice(0, 2), 4.5, '#5dff8a', 0.8 * a); continue; } const z = zTiro(b); if ('cbqe'.includes(b.tipo)) { tiroNovo(b, b.tipo === 'e' ? ALT : z, a); continue; } if (b.tipo === 'z') carimba(T2.laser(), b.x, b.y, z, 5 + b.larg * 2.3, b.preso ? 16 : 36, Math.atan2(b.vx, -b.vy), a); else carimba(T2.leque(b.cor), b.x, b.y, z, 6.4, 13.5, Math.atan2(b.vx, -b.vy), a); } };
  balas(J.balasRem, 0.55); balas(J.balas, 1);
  // faíscas
  ctx.globalCompositeOperation = 'lighter'; for (const q of J.part) if (q.tipo === 'p') { const [sx, sy, e] = C.proj(q.x, q.y, ALT), a = clamp(q.vida / q.max * 1.6, 0, 1); ctx.globalAlpha = a; ctx.fillStyle = q.cor; ctx.beginPath(); ctx.arc(sx, sy, (0.5 + a * 0.45) * e, 0, 7); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = sm; return true;
}
const mistura = (a, b, k) => a + (b - a) * k;
function tiroNovo(b, z, a) {
  const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true;
  AR_.desenhar(ctx, b, (x, y) => C.proj(x, y, z), a, (im, w, h, ang, al) => { const [sx, sy, e] = C.proj(b.x, b.y, z), ga = ctx.globalAlpha; ctx.save(); ctx.globalAlpha = al; ctx.translate(sx, sy); ctx.scale(e, e * FY); ctx.rotate(ang); ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore(); ctx.globalAlpha = ga; }, T2.leque('#ffb020'));
  ctx.imageSmoothingEnabled = sm;
}
function angInim(e, t) {
  if (e.tipo === 'chefe' || e.tipo === 'bomb' || e.tipo === 'heli') return 0;
  const tau = t - e.t0, [x1, y1] = pos(e, tau), [x2, y2] = pos(e, tau + 0.06);
  const a = Math.atan2(x1 - x2, y2 - y1);
  return Math.round(a / (Math.PI / 8)) * (Math.PI / 8);
}
// pisca-piscas das naves e brilho dos tiros, somados DEPOIS das nuvens, da noite e do clima: nada escurece eles
function luzesPorCima(t, tempo, cA) {
  if (cA > 0) PS.desenharLuzes(ctx, cenaPS(t, tempo), cA);
  desenharArcos(tempo, cA);
  if (cA >= 1) return;
  const ALT = C.CAM.ALT, p = J.p, agora = agoraMs(), ga = ctx.globalAlpha; ctx.globalAlpha = 1 - cA;
  // sem clima os tiros já brilham sozinhos; com clima (ou à noite) o brilho é refeito por cima
  const f = J.climaTipo ? J.fc || 0 : 0, aT = Math.max(A.TEMAS[J.tema].noite ? 0.3 : 0, f * 0.85);
  if (aT > 0.05) for (const [lista, k] of [[J.balasRem, 0.5], [J.balas, 1]]) for (const b of lista) {
    const [sx, sy, e] = C.proj(b.x, b.y, ALT), cor = AR_.cor(b); if (b.tipo === 'e') { tiroNovo(b, ALT, aT * k); continue; }
    LZ.ponto(ctx, sx, sy, (b.tipo === 'z' ? 5 + (b.larg || 4) * 0.8 : 5) * e, cor, aT * k);
  }
  J.ids.forEach((uid, i) => {
    const eu = uid === J.eu, r = eu ? p : J.rem[uid]; if (!r || !(eu ? p.vivo : r.v)) return;
    const girando = eu && agora < p.giroAte;
    if (eu && !girando && agora < p.inv && Math.floor(tempo * 14) % 2) return;   // piscando depois de renascer: as luzes piscam junto
    const k = kitDe(uid), larg = (k.m3d && N3.largura(k.m3d) || 7) * 21.6 / 10.4 * (k.tam3d || 1) / 2 * 0.9;
    const giro = girando && p.giroTipo === 'giro' ? (1 - (p.giroAte - agora) / (p.giroAte - p.giroIni)) * Math.PI * 2 * (p.giroDir || 1) : (r.bank || 0) * 1.3;
    const dx = Math.cos(giro) * larg, dz = Math.sin(giro) * larg, D_ = cruzando(uid), em = (x, y, z) => C.proj(r.x + D_[0] + x, r.y + D_[1] + y, ALT + z);
    LZ.nave(ctx, { esq: em(-dx, 2, dz), dir: em(dx, 2, -dz), cima: em(0, -1, 1), cauda: em(0, 9, 0) }, 3.4, tempo, i, 0.9);
  });
  ctx.globalAlpha = ga;
}
let ROT = null; // inclinação/giro da nave 3D no quadro atual
function desenharJato(uid, x, y, tempo, eu) {
  const k = kitDe(uid);
  if (k.m3d && N3.pronto(k.m3d)) {
    const r = ROT || {};
    if (!k.semFogo && LZ.temDiamantes((k.vis || {}).rastro)) LZ.diamantes(ctx, [x, y + (r.dy || 0) + 8], [x, y + (r.dy || 0) + 27], 1.7, k.vis.rastro, tempo);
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
const CHEFE3D = { fortaleza: ['c_fortaleza', 54], tufao: ['c_tufao', 40], cabeca: ['c_serp_cabeca', 19], mae: ['c_mae', 64], final: ['c_final', 188] };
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

// ---------- menus: o convés do porta-aviões em 3D (conves3d.js) ----------
const cvC = $('conves'), cxC = cvC.getContext('2d'); let cvSome = 0, livreMenu = [0, .2, 1, .6];
function esconderConves() { cvSome = 1; cvC.classList.add('sai'); }
function quemNoConves() {   // eu primeiro, depois os amigos da sala
  const eu = { look: PERFIL.look, kit: meuKit() }; if (!M.code || !['sala', 'fim'].includes(fase)) return [eu];
  return [eu, ...ordemJogadores().filter(u => u !== rede.meuId()).map((u, i) => { const p = M.players[u] || {}, a = p.aviao || {}; return { look: p.look, kit: A.aviao(modeloReal(a.modelo, p.look), A.CORES_AVIAO[a.cor] ? a.cor : A.PADRAO_COR[(i + 1) % 4], a) }; })];
}
let tVestir = 0;
function desenharConves(t) {
  if (cvSome && !CV3.lancando()) { cvSome = 0; cvC.classList.remove('sai'); }
  const d = Math.min(devicePixelRatio || 1, 2), cw = cvC.clientWidth, ch = cvC.clientHeight; if (!cw || document.hidden) return;
  if (t - tVestir > .4 && !CV3.lancando()) { tVestir = t; CV3.vestir(quemNoConves()).catch(e => console.warn('convés', e)); }
  // parte da tela sem interface: é onde a nave fica
  if (t - medirMenu > .3 && telaAtual) { medirMenu = t; const f = document.querySelector('#' + telaAtual + ' .folha'); if (f) { const r = f.getBoundingClientRect(), mc = telaAtual === 'telaInicio' ? document.querySelector('.marca').getBoundingClientRect().bottom / ch : .10; livreMenu = r.width < cw * .7 ? [r.right / cw, .12, 1, .98] : [0, Math.min(mc, .34), 1, Math.max(.36, Math.min(1, r.top / ch + .035))]; } }
  if (CV3.lancando()) livreMenu = [0, .2, 1, .8];
  if (!CV3.pronta()) return; const w = Math.round(cw * d), h = Math.round(ch * d); if (cvC.width !== w || cvC.height !== h) { cvC.width = w; cvC.height = h; }
  if (CV3.desenhar(cxC, w, h, performance.now() / 1000, fase, livreMenu) && !cvC.classList.contains('ok')) cvC.classList.add('ok');
}
function decolarDoConves() { if (!RECORTE && CV3.lancar()) { cvSome = 0; cvC.classList.remove('sai'); sn('op/subida_a', .9); } }
for (const id of ['telaInicio', 'telaSala', 'telaFim']) $(id).addEventListener('click', e => { if (e.target.closest('button, a, input, .folha, .eu')) return; if (CV3.tocarEm(e.clientX / innerWidth, e.clientY / innerHeight)) som('item'); });
addEventListener('pointerdown', () => { if (somLigado) SN.carregar(audio()); }, { once: true });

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
  document.body.classList.toggle('hd', cimaHD()); $('arma').innerHTML = `${NOME_ARMA[p.arma]} ${[1, 2, 3, 4].map(i => `<u class="${i <= p.nivel ? 'on' : ''}"></u>`).join('')}`;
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
  const b = $('banner'); b.style.top = ''; b.innerHTML = esc(txt) + (sub ? `<small>${esc(sub)}</small>` : ''); b.hidden = false; b.classList.toggle('alerta', !!alerta);
  clearTimeout(bannerT); bannerT = setTimeout(() => { b.hidden = true; }, ms);
}

// ---------- fim ----------
function terminar(vitoria) {
  if (!J || J.fim) return;
  J.fim = true; fase = 'fimjogo'; J.vitoria = !!vitoria;
  J.creditosRun = (J.creditosRun || 0) + depositar();
  setTimeout(() => { if (!J || J.fim) tocarMusica(false); }, 1200);
  setTimeout(() => { if (J && J.fim) { fase = 'fim'; desenharFim(); mostrar('telaFim'); if (J.vitoria) contar('vitoria'); else dicaHangar(); } }, 1400);
  ganharXP(Math.min(20, 3 + J.etapa * 2 + Math.floor(J.p.pts / 20000) + (vitoria ? 5 : 0)));
}
function desenharFim() {
  const etapa = J.etapa;
  $('fimTitulo').textContent = J.vitoria ? 'Missão cumprida!' : 'Fim de jogo';
  $('fimSub').textContent = (J.vitoria ? 'A Nave-Mãe caiu e o clima da Terra voltou ao normal!' : `Chegou até a ${CP.rotulo(etapa, J.clima).toLowerCase()} (${A.TEMAS[J.tema].nome})`);
  $('fimCred').textContent = `+${(J.creditosRun || 0).toLocaleString('pt-BR')} créditos`; if (J.vitoria) CV3.comemorar();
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
  if (e.pointerType === 'mouse') return;   // o mouse tem o jeito dele, logo abaixo
  if (!J || fase !== 'jogo' || e.target.closest('button')) return;
  audio();
  const r = caixa.getBoundingClientRect(), k = W / r.width;
  J.toques = { id: e.pointerId, fx: e.clientX, fy: e.clientY, px: J.p.x, py: J.p.y, k };
  try { caixa.setPointerCapture(e.pointerId); } catch {}
});
caixa.addEventListener('pointermove', e => {
  const T = J && J.toques; if (!T || T.id !== e.pointerId || !J.p.vivo) return;
  const s = 1.25; if (T.recomeca) { T.recomeca = false; T.fx = e.clientX; T.fy = e.clientY; T.px = J.p.x; T.py = J.p.y; T.alvoX = T.alvoY = null; }   // voltou do resgate com o dedo na tela: segue dali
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
// ---------- mouse (27/12/2026, pedido do Lucas: sem precisar segurar botão) ----------
// A nave vai pra onde o cursor está. O que empurra a nave (vento, buraco negro, esquiva) vira uma diferença entre ela e o cursor,
// que só some conforme o mouse anda: com o mouse parado o empurrão vale igual ao do dedo.
const RATO = { on: false, x: null, y: null };
const jogandoAgora = () => !!J && fase === 'jogo' && !J.pausa;
function alvoDoRato(cx, cy, cam) {
  const r = caixa.getBoundingClientRect(), u = (cx - r.left) / r.width, v = (cy - r.top) / r.height;
  if (cam) return [clamp(W / 2 + (u - 0.5) * W * 1.15, 8, W - 8), clamp((0.5 - v) * 2.8, -1, 1)];   // perseguição: lado e altura
  const [x, y] = C.planoDeVoo(clamp(u, 0, 1) * W, clamp(v, 0, 1) * H); return [clamp(x, 8, W - 8), clamp(y, 14, H - 12)];
}
addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') RATO.on = false; }, true);
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  const ax = RATO.x, ay = RATO.y, d = ax == null ? 0 : Math.hypot(e.clientX - ax, e.clientY - ay); RATO.on = true; RATO.x = e.clientX; RATO.y = e.clientY;
  caixa.style.cursor = jogandoAgora() ? 'none' : '';
  if (!d || !jogandoAgora() || !J.p.vivo || (J.vit && J.vit.sai)) return;
  const p = J.p, cam = camLigada(), A0 = alvoDoRato(ax, ay, cam), A1 = alvoDoRato(e.clientX, e.clientY, cam);
  const resto = Math.max(0, 1 - d / caixa.getBoundingClientRect().height * 9), v0 = cam ? p.h || 0 : p.y;
  const nx = clamp(A1[0] + (p.x - A0[0]) * resto, 8, W - 8), nv = cam ? clamp(A1[1] + (v0 - A0[1]) * resto, -1, 1) : clamp(A1[1] + (v0 - A0[1]) * resto, 14, H - 12);
  const dx = nx - p.x, dy = cam ? (v0 - nv) / PS.CFG.KH : nv - p.y;
  if (Math.abs(dx) > 0.6) p.ultDir = Math.sign(dx);
  if (Math.hypot(dx, dy) > 1) { p.ultDx = dx; p.ultDy = dy; }
  if (cam) p.h = nv;
  if (J.gelo) { J.toques = { rato: true, px: nx, py: p.y, alvoX: A1[0], alvoY: cam ? J.cam.yFix : A1[1] }; return; }   // no gelo ela vai atrás, escorregando
  J.toques = null; p.x = nx; if (!cam) p.y = nv;
});
addEventListener('mousedown', e => {   // esquerdo esquiva, direito solta a bomba
  if (!RATO.on || !jogandoAgora() || (e.target.closest && e.target.closest('button, a, input'))) return;
  audio(); if (e.button === 0) esquivar(); else if (e.button === 2) soltarBomba(); e.preventDefault();
});
addEventListener('contextmenu', e => { if (jogandoAgora()) e.preventDefault(); });
$('btnBomba').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); soltarBomba(); });
$('btnGiro').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); esquivar(); });
addEventListener('keydown', e => {
  if (!J || fase !== 'jogo') return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'a', 's', 'd'].includes(k)) { J.teclas[k] = true; if (J.toques && J.toques.rato) J.toques = null; e.preventDefault(); audio(); }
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
// por onde a próxima partida começa: null = do início; { passe: 'n2' } = gasta um item; { livre, etapa, clima, tema } = Bússola do Universo
let COMECO = null;
function comeco() {
  const d = { etapa: 1, clima: false, tema: null };
  if (COMECO && COMECO.passe && HG.itens[COMECO.passe]) return { ...d, ...CP.PASSES[COMECO.passe].destino };
  if (COMECO && COMECO.livre && HG.itens.livre) return { etapa: COMECO.etapa, clima: COMECO.clima, tema: COMECO.tema };
  return d;
}
function gastarPasse() {
  if (!COMECO || !COMECO.passe) return; const k = COMECO.passe; COMECO = null;
  if (HG.itens[k]) { if (--HG.itens[k] <= 0) delete HG.itens[k]; salvarHangar(); }
}
function desenharComeco() {   // aviso no menu e na sala de onde a partida vai começar
  const c = comeco(), tem = COMECO && (c.etapa > 1 || c.clima || c.tema != null), usa = tem && COMECO.passe ? CP.PASSES[COMECO.passe].nome : 'Bússola do Universo';
  for (const id of ['comecoSolo', 'comecoSala']) { const el = $(id), dono = id === 'comecoSolo' || M.host; el.hidden = !tem || !dono; if (tem) el.innerHTML = `<span>Começa na <b>${CP.rotulo(c.etapa, c.clima)}</b><small>${COMECO.passe ? 'gasta 1 ' : ''}${esc(usa)}</small></span><button class="miniX" data-tirar="1" aria-label="Começar do início">✕</button>`; }
}
const TESTE = rede.LOCAL && PARAMS.has('etapa') ? { etapa: +PARAMS.get('etapa'), clima: PARAMS.get('clima') === '1' } : null;   // ?local=1&etapa=5&clima=1
function comecarSolo(treino) {
  M.code = null; decolarDoConves();
  novaPartida({ semente: Math.floor(Math.random() * 1e9), inicio: Date.now() + 3200, online: false, ...(TESTE || comeco()), ...(RECORTE ? { etapa: RECORTE.etapa } : PAISAGEM ? { etapa: 2 } : {}) });
  gastarPasse(); desenharComeco();
  if (!RECORTE && PAISAGEM == null && J.etapa === 1 && !J.clima && (treino || !jaFez('rs_treino'))) iniciarTreino(false);
}
// =====================================================================
//                    TREINO (primeira vez) E DICAS
// =====================================================================
const jaFez = k => { try { return !!localStorage.getItem(k); } catch { return true; } };
const marcar = k => { try { localStorage.setItem(k, '1'); } catch {} };
const TOQUE = matchMedia('(pointer: coarse)').matches;
const PASSOS = [
  { tit: 'MOVER', txt: TOQUE ? 'Arraste o dedo em qualquer lugar da tela: a nave vai junto. Experimente voar pra todo lado!' : 'Mexa o mouse: a nave vai atrás dele, sem precisar segurar botão. Ou use as setas (ou W A S D).', feito: T => T.dist > 160 },
  { tit: 'ATIRAR', txt: 'Você não precisa apertar nada pra atirar: a nave atira sozinha o tempo todo. Seu trabalho é se posicionar embaixo dos inimigos e fugir dos tiros.', feito: T => T.tempo > 4.5 },
  { tit: 'ESQUIVAR', txt: TOQUE ? 'Toque no botão azul ↻. A nave dá um giro rápido pro lado e, durante o giro, nada acerta ela. Atravesse esses tiros rosa girando! Depois o botão leva uns 2 segundos pra recarregar.' : 'Clique com o botão esquerdo (ou aperte Shift). A nave dá um giro rápido pro lado e, durante o giro, nada acerta ela. Atravesse esses tiros rosa girando! Depois leva uns 2 segundos pra recarregar.',
    botao: 'btnGiro', tiros: 'mira', feito: T => T.giros >= 2 },
  { tit: 'BOMBA', txt: (TOQUE ? 'Toque no botão vermelho B. ' : 'Clique com o botão direito (ou aperte espaço). ') + 'A bomba explode a tela toda: apaga todos os tiros inimigos e machuca todo mundo que estiver nela, inclusive o chefão. Você tem poucas, então guarde pra quando apertar!',
    botao: 'btnBomba', tiros: 'anel', feito: T => T.bombas >= 1 && T.depois > 1.5 },
  { tit: 'ITENS', txt: 'Os aviões VERMELHOS soltam itens. A letra da arma troca sozinha entre as 3 que você leva do hangar: espere a que você quer. Pegar a mesma de novo deixa a arma mais forte. Também tem B (bomba), + (vida), S (escudo), A (ajudantes) e F (fúria).', ok: true },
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
    + '<p>• <b>Armas</b>: compre novas e escolha as 3 que vai levar.<br>• <b>Ataque</b>: mais dano, tiro mais rápido, canhões laterais, tiro traseiro, mísseis automáticos.<br>• <b>Defesa</b>: mais bombas, escudo no começo, vida extra, ímã de itens.<br>• <b>Manobras</b>: troque o giro por turbo, looping, salto ou escudo-reflexo.<br>• <b>Visual</b>: pinturas, rastros, emblemas e peças pra nave.</p>'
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
      if (e.du && e.du !== r.du) { if (r.du != null || e.du === 1) comecarDupla(uid, e.dc, false); r.du = e.du; } else if (r.du == null) r.du = e.du || 0;
      Object.assign(r, { tx: e.x, ty: e.y, v: e.v, vi: e.vi, pts: e.pts, arma: ARMAS[e.a] || 'laranja', nivel: clamp(e.n || 1, 1, 4), bo: e.bo, k: e.k, es: e.es, al: e.al, fu: e.fu, g: e.g, giroDir: e.gd || 1, mn: e.mn || 'giro', th: e.h || 0, e: e.e, pq: RG.daRede(e.pq) });
      if (e.lm && e.e === J.etapa && e.lm[0] === (M.rodadaVista || 0) && e.lm[1] > (J.rem[uid].lm || 0)) { J.rem[uid].lm = e.lm[1]; somarLento(); }
      if (e.rg && e.rg[0] === J.eu && e.rg[1] === J.p.pqId && !J.p.vivo && !J.vit) { J.p.pqId = 0; resgatado(uid); }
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
    if ((meta.ids || []).includes(rede.meuId())) { if (fase === 'sala' || fase === 'fim') decolarDoConves(); novaPartida({ semente: meta.semente, inicio: meta.inicio, online: true, ids: meta.ids, etapa: meta.etapa || 1, clima: !!meta.clima, tema: meta.tema ?? null }); return; }
  }
  if (J && J.online && meta.status === 'playing' && meta.rodada === M.rodadaVista && ((meta.etapa || 1) !== J.etapa || !!meta.clima !== !!J.clima) && !J.fim) comecarEtapa(meta.etapa, meta.inicio, !!meta.clima);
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
    return `<div class="vaga" style="--c:${av}"><div class="av">${bonecoSVG(p.look, 46) || '🙂'}</div><b>${esc(p.name)}</b><small>${id === M.meta.host ? 'Comandante' : id === rede.meuId() ? 'Você' : 'Na pista'}</small></div>`;
  }).join('') + '<div class="vaga livre"><div class="av">+</div><b>Vaga</b></div>'.repeat(Math.max(0, 4 - ids.length));
  $('btnComecar').hidden = !M.host; $('salaEspera').hidden = M.host;
  desenharComeco();
}
async function comecarOnline() {
  if (!M.host) return;
  const ids = ordemJogadores().slice(0, 4);
  await rede.limparPartida(M.code);
  await rede.atualizarMeta(M.code, { status: 'playing', rodada: (M.meta.rodada || 0) + 1, semente: Math.floor(Math.random() * 1e9), inicio: rede.agora() + 3800, porta: 0, ...comeco(), ids });
  gastarPasse();
}

// ---------- início ----------
function desenharEu() {
  desenharComeco();
  const svg = bonecoSVG(PERFIL.look, 56);
  $('eu').innerHTML = PERFIL.tag ? `<div class="rosto">${svg || '🙂'}</div><div><b>${esc(PERFIL.tag)}</b><small>Personalizar boneco</small></div>` : '';
  $('eu').hidden = !PERFIL.tag; $('nome').hidden = !!PERFIL.tag; $('btnBoneco').hidden = !!PERFIL.tag; $('quemSou').hidden = !!PERFIL.tag; $('hgSaldo').textContent = `${fmt(HG.cr)} créditos`;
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
const PORTA = { modo: 'menu', aba: 'nave', ganho: 0, ptsEtapa: 0, volta: 'inicio', sub: { visual: 'pintura', cockpit: 'pend1' }, sel: null };
const TELA_DA_FASE = { inicio: 'telaInicio', sala: 'telaSala', fim: 'telaFim' };
// telas de história (depois que a Nave-Mãe foge e no final de verdade)
function contar(qual, depois) {
  const H_ = CP.HISTORIA[qual]; let i = -1;
  const passo = () => { i++; if (i >= H_.paginas.length) { $('historia').hidden = true; if (depois) depois(); return; } $('histTit').textContent = H_.titulo; $('histTxt').textContent = H_.paginas[i]; $('histTxt').style.animation = 'none'; void $('histTxt').offsetWidth; $('histTxt').style.animation = ''; $('histPasso').textContent = `${i + 1} de ${H_.paginas.length}`; $('histOk').textContent = i === H_.paginas.length - 1 ? H_.botao : 'Continuar'; };
  $('histOk').onclick = passo; $('historia').className = qual; $('historia').hidden = false; passo();
}
function abrirPorta(modo) {
  if (modo === 'campanha' && FINAL_() && !J.contou) { J.contou = true; contar('fuga'); }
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
  PORTA.sel = null; $('portaLista').scrollTop = 0;
  desenharPortaUI(true);
  requestAnimationFrame(animarPorta);
}
// a nave como ela fica com o item que está sendo experimentado (mesmo sem comprar)
function kitVendo() {
  const it = LJ.porId[PORTA.sel], v = LJ.visual(HG); if (!it || !['visual', 'cockpit'].includes(it.cat)) return { kit: meuKit(), vis: v };
  const id = it.id.slice(2), vis = { ...v }; if (it.equip) vis[it.equip] = id; else if (!it.slots.some(s => vis[s] === id)) vis[it.slots.find(s => vis[s] === 'nenhum') || it.slots[0]] = id;
  return { kit: A.aviao(modeloReal(MEU_AVIAO.modelo, PERFIL.look), MEU_AVIAO.cor, vis), vis };
}
function vestirHangar() {
  const amigos = J && J.online && PORTA.modo === 'campanha' ? J.ids.filter(u => u !== J.eu).map(u => ({ look: (M.players[u] || {}).look, kit: kitDe(u) })) : [];
  H3.vestir({ look: PERFIL.look, kit: kitVendo().kit, amigos }).catch(e => console.warn('hangar', e));
}
function animarPorta() {
  if (fase !== 'porta') return; requestAnimationFrame(animarPorta); if (document.hidden) return;
  const cvP = $('portaCv'), d = Math.min(devicePixelRatio || 1, 2), w = Math.round(cvP.clientWidth * d), h = Math.round(cvP.clientHeight * d), t = performance.now() / 1000; if (!w || !h) return;
  const x = cvP.getContext('2d'), mede = () => { if (cvP.width !== w || cvP.height !== h) { cvP.width = w; cvP.height = h; } };
  if (PORTA.aba === 'cockpit' && CB.pronta()) { mede(); if (CB.vitrine(x, t, w, h)) return; }
  if (H3.pronta()) {
    mede(); const it = LJ.porId[PORTA.sel], { kit: k, vis: vv } = kitVendo(); if (!PORTA.navePronta && N3.pronto(k.m3d)) { PORTA.navePronta = true; H3.trocarNave(k); }
    H3.desenhar(x, w, h, t, PORTA.aba === 'visual' ? PORTA.sub.visual : PORTA.aba === 'medalhas' ? (it && it.cat === 'visual' ? it.equip : it && it.cat === 'manobra' ? 'manobra' : 'itens') : PORTA.aba === 'cockpit' ? 'itens' : PORTA.aba, { manobra: PORTA.aba === 'manobra' || PORTA.aba === 'medalhas' && it && it.cat === 'manobra' ? (it && it.equip === 'manobra' ? it.id : HG.eq.manobra).slice(2) : null, rastro: vv.rastro }); return;
  }
  if (!H3.falhou()) return;   // ainda montando: fica o degradê do fundo
  if (cvP.width !== 1280) { cvP.width = 1280; cvP.height = 800; }   // sem 3D neste aparelho: a cena antiga em pixel
  if (!PORTA.cv) PORTA.cv = Object.assign(document.createElement('canvas'), { width: 320, height: 200 });
  const amigos = J && J.online ? J.ids.filter(u => u !== J.eu).map((u, i) => ({ kit: kitDe(u), piloto: PL.piloto((M.players[u] || {}).look), quadro: PL.quadro(t + i * 1.3 + 0.7) })) : [];
  PO.desenhar(PORTA.cv.getContext('2d'), t, { kit: meuKit(), piloto: PL.piloto(PERFIL.look), quadro: PL.quadro(t), amigos, n3: () => false });
  A.alisarCena(PORTA.cv, x);
}
{ // arrastar gira a nave; tocar no piloto faz ele acenar
  const c = $('portaCv'); let px = null, andou = 0;
  c.addEventListener('pointerdown', e => { px = e.clientX; andou = 0; try { c.setPointerCapture(e.pointerId); } catch {} });
  c.addEventListener('pointermove', e => { if (px == null) return; const d = e.clientX - px; px = e.clientX; andou += Math.abs(d); H3.girar(d * 0.012); });
  c.addEventListener('pointerup', e => { if (px != null && andou < 8 && PORTA.aba !== 'cockpit') { const r = c.getBoundingClientRect(); if (H3.tocarEm((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)) som('item'); } px = null; }); c.addEventListener('pointercancel', () => { px = null; });
}
const fmt = n => Math.floor(n).toLocaleString('pt-BR');
function prontos() { return J.ids.filter(u => u === (M.meta && M.meta.host) || ((M.players[u] || {}).pronto === J.etapa)).length; }
function desenharPortaUI(ganhoNovo) {
  if (fase !== 'porta') return;
  const camp = PORTA.modo === 'campanha' && J;
  $('portaCred').textContent = fmt(HG.cr);
  if (camp) {
    const px = CP.proxima(J.etapa, J.clima), prox = px.etapa, q = CF.chefeDaEtapa(prox);
    $('portaTitulo').textContent = `Etapa ${J.etapa} concluída`;
    $('portaSub').textContent = `A seguir: ${A.TEMAS[A.temaDaEtapa(J.semente, prox)].nome}${px.clima ? ' com clima extremo' : ''}. Chefão: ${CF.NOME[q]}`;
  } else { $('portaTitulo').textContent = 'Hangar'; $('portaSub').textContent = ''; }
  if (ganhoNovo && camp) { const g = $('portaGanho'); g.innerHTML = `+${fmt(PORTA.ganho)} créditos<small>${fmt(PORTA.ptsEtapa)} pontos nesta etapa</small>`; g.hidden = false; g.style.animation = 'none'; void g.offsetWidth; g.style.animation = ''; }
  else if (!camp) $('portaGanho').hidden = true;
  const medNovas = PORTA.aba === 'medalhas' ? 0 : MD.quantas(HG) - (+localStorage.getItem('rs_medVistas') || 0);
  const nIt = Object.keys(HG.itens).filter(k => k !== 'livre').reduce((a, k) => a + HG.itens[k], 0), pos = $('portaLista').scrollTop, mesma = PORTA.vista === PORTA.aba + (PORTA.sub[PORTA.aba] || '');
  $('portaAbas').innerHTML = LJ.CATEGORIAS.map(c => `<button data-aba="${c.id}" class="${c.id === PORTA.aba ? 'sel' : ''}" aria-pressed="${c.id === PORTA.aba}">${ICONE[c.id]}${c.nome}${c.id === 'itens' && nIt ? `<em>${nIt}</em>` : c.id === 'medalhas' && medNovas > 0 ? `<em>${medNovas}</em>` : ''}</button>`).join('');
  { const n = $('portaAbas'), b = n.querySelector('.sel'); if (b) n.scrollLeft = b.offsetLeft - (n.clientWidth - b.offsetWidth) / 2; }   // 8 abas: no celular a fila corre pro lado
  const subs = SUBS[PORTA.aba]; $('hgSubs').innerHTML = subs ? subs.map(([k, n]) => `<button data-sub="${k}" class="${PORTA.sub[PORTA.aba] === k ? 'sel' : ''}" aria-pressed="${PORTA.sub[PORTA.aba] === k}">${n}</button>`).join('') : '';
  if (PORTA.aba === 'medalhas') { PORTA.med = PORTA.med || (MD.MEDALHAS.find(m => !MD.tem(HG, m.id)) || MD.MEDALHAS[0]).id; const L = MD.porMedalha[PORTA.med].premios; if (!L.includes(PORTA.sel)) PORTA.sel = L[0]; try { localStorage.setItem('rs_medVistas', MD.quantas(HG)); } catch {} }
  else if (PORTA.aba === 'nave' || PORTA.aba === 'itens') PORTA.sel = null; else if (!itensDaVista().some(i => i.id === PORTA.sel)) PORTA.sel = (itensDaVista().find(emUso) || itensDaVista()[0]).id;
  $('portaLista').innerHTML = PORTA.aba === 'nave' ? listaNave() : PORTA.aba === 'itens' ? listaItens(camp) : PORTA.aba === 'medalhas' ? listaMedalhas() : `${PORTA.aba === 'armas' ? '<div class="hgTt">Você leva 3. Elas aparecem na letra que os aviões vermelhos soltam.</div>' : ''}<div class="vit">${itensDaVista().map(cartao).join('')}</div>`;
  $('portaLista').scrollTop = mesma ? pos : 0; PORTA.vista = PORTA.aba + (PORTA.sub[PORTA.aba] || '');
  desenharFicha(); if (PORTA.aba === 'cockpit') prepararVitrine(); PORTA.navePronta = N3.pronto(meuKit().m3d); vestirHangar();
  // botões de baixo
  const ok = $('btnPortaOk'), sair = $('btnPortaSair'), espera = $('portaEspera');
  espera.hidden = true; ok.disabled = false; sair.hidden = false;
  if (!camp) { ok.textContent = 'Pronto'; sair.hidden = true; }
  else if (!J.online) { ok.textContent = `Decolar pra etapa ${CP.proxima(J.etapa, J.clima).etapa}`; sair.textContent = 'Sair'; }
  else if (M.host) { ok.textContent = `Decolar (${prontos()}/${J.ids.length} prontos)`; sair.textContent = 'Sair'; }
  else {
    const eu = (M.players[rede.meuId()] || {}).pronto === J.etapa;
    ok.textContent = eu ? 'Pronto ✓' : 'Estou pronto'; sair.textContent = 'Sair';
    espera.hidden = !eu; espera.textContent = 'Esperando o comandante decolar…';
  }
}
const SUBS = { visual: LJ.GRUPOS_VISUAIS.map(([k, n]) => [k, n]), cockpit: [['pend1', 'Pendurar'], ['mimo', 'Mascote'], ...LJ.GRUPOS_COCKPIT] };
const itensDaVista = () => { const g = PORTA.sub[PORTA.aba]; return LJ.ITENS.filter(i => i.cat === PORTA.aba && (!SUBS[PORTA.aba] || i.equip === g || (i.slots && i.slots[0] === g))); };
const emUso = it => it.arma ? HG.armas.includes(it.arma) : it.equip ? HG.eq[it.equip] === it.id : !!it.slots && it.slots.some(s => HG.eq[s] === it.id);
const pips = (it, n) => `<span class="pips">${it.niveis.map((_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
const AMOSTRA = { a_vermelha: '#d23c3c', a_azul: '#3f78d0', a_verde: '#4aa765', a_amarela: '#f2c230', a_rosa: '#ff4fa8', a_roxa: '#8a5ad0', a_branca: '#f2ede2', a_preta: '#3a3844', a_dourada: '#e0ac34', c_marrom: '#7a4a30', c_preto: '#33313c', c_vermelho: '#a8323a', c_azul: '#3a5a94', c_creme: '#e6d3b0', c_rosa: '#f08fb4', n_cinza: '#3a4058', n_madeira: '#7a4a26', n_carbono: '#22242c', n_branco: '#d9dde6', n_roxo: '#4a3278', n_dourado: '#b88a24', n_tempestade: 'linear-gradient(120deg,#24406e 55%,#9fdcff)', l_aurora: 'linear-gradient(90deg,#6dffc8,#7fc8ff,#ffb0e6)', l_ambar: '#ffb13d', l_azul: '#46c8ff', l_verde: '#5dff8a', l_rosa: '#ff6fb8', l_arcoiris: 'linear-gradient(90deg,#ffd23a,#36e7ff,#ff5ad2)' };
// foto da nave com um item, pra vitrine (guardada, porque desenhar as naves de novo a cada toque engasga)
const fotos = {};
function fotoNave(kt, extra = '') {
  const ch = JSON.stringify([kt.m3d, kt.cor, kt.vis, extra]); if (fotos[ch]) return fotos[ch]; if (!kt.m3d || !N3.pronto(kt.m3d)) return kt.img.toDataURL();
  const c = document.createElement('canvas'); c.width = 224; c.height = 150; N3.desenhar(c.getContext('2d'), kt.m3d, 112, 80, 214 * Math.min(1.1, kt.tam3d || 1), { cor: kt.cor, cor2: kt.cor2, ...kt.vis, cam: 48, yaw: 2.6 }); return (fotos[ch] = c.toDataURL());
}
function fig(it) {
  if (['pintura', 'emblema', 'peca'].includes(it.equip) && !it.id.endsWith('_nenhum')) return `<img alt="" src="${fotoNave(A.aviao(modeloReal(MEU_AVIAO.modelo, PERFIL.look), MEU_AVIAO.cor, { pintura: 'lisa', emblema: 'nenhum', peca: 'nenhum', [it.equip]: it.id.slice(2) }))}">`;
  if (it.slots) { const ic = PORTA.icones && PORTA.icones[it.id]; return ic ? `<img class="mimo" alt="" src="${ic}">` : ''; }
  return figura(it.id, AMOSTRA[it.id]) || '';
}
function cartao(it) {
  const n = LJ.nivel(HG, it.id), preco = LJ.precoProximo(HG, it.id), uso = emUso(it), cosm = it.equip || it.slots || it.arma;
  const st = cosm ? (uso ? '<span class="st">Em uso</span>' : n ? '<span class="st meu">Seu</span>' : it.med ? '<span class="st prem">Medalha</span>' : `<span class="st"><i></i>${fmt(preco)}</span>`) : `<span class="st">${it.niveis.length > 1 ? pips(it, n) : ''}${preco == null ? (it.niveis.length > 1 ? '' : 'Instalado') : `<span><i></i>${fmt(preco)}</span>`}</span>`;
  return `<button class="pc ${uso ? 'uso' : ''} ${PORTA.sel === it.id && !uso ? 'vendo' : ''} ${preco != null && !(cosm && n) && HG.cr < preco ? 'semCr' : ''}" data-id="${it.id}" aria-pressed="${PORTA.sel === it.id}"><span class="fg">${fig(it)}</span><span class="nm">${esc(it.nome.replace(/^(Pintura|Rastro de|Rastro|Emblema|Almofada|Painel|Couro|Luzes) (.)/, (_, a, b) => b.toUpperCase()))}</span>${st}</button>`;
}
function desenharFicha() {
  if (PORTA.aba === 'medalhas') { fichaMedalha(); return; }
  const it = LJ.porId[PORTA.sel], f = $('hgFicha'); f.hidden = !it; $('hgSelo').hidden = true; if (!it) return;
  const n = LJ.nivel(HG, it.id), preco = LJ.precoProximo(HG, it.id), cosm = it.equip || it.slots || it.arma, falta = preco != null && HG.cr < preco; $('hgSelo').hidden = !cosm || !!it.arma || !!n;
  let b; if (it.arma && n && !emUso(it)) b = `<div class="hgTroca"><small>Levar no lugar de</small><div class="hgLados">${HG.armas.map((a, i) => `<button class="hgBt" data-troca="${it.arma}" data-pos="${i}">${esc(LJ.porId['w_' + a].nome)}</button>`).join('')}</div></div>`;
  else if (it.slots && n) b = `<div class="hgLados">${it.slots.map(s => `<button class="hgBt ${HG.eq[s] === it.id ? 'on' : ''}" aria-pressed="${HG.eq[s] === it.id}" data-pend="${it.id}" data-slot="${s}">${{ pend1: 'Esquerda', pend2: 'Direita', mimo: HG.eq.mimo === it.id ? 'Tirar' : 'Pôr no painel' }[s]}</button>`).join('')}</div>`;
  else if (it.med && !n) b = `<button class="hgBt" data-irmed="${it.med}">Ver medalha</button>`; else if (cosm && n && it.equip && !emUso(it)) b = `<button class="hgBt forte" data-id="${it.id}">Usar</button>`;
  else if (cosm && n) b = '<span class="hgUso">Em uso</span>'; else if (preco == null) b = '<span class="hgUso">No máximo</span>';
  else b = `<button class="hgBt ${falta ? 'falta' : 'forte'}" data-comprar="${it.id}"><i></i>${falta ? `Faltam ${fmt(preco - HG.cr)}` : `${n ? 'Melhorar' : 'Comprar'} por ${fmt(preco)}`}</button>`;
  const niv = it.niveis.length > 1 ? `Nível ${n} de ${it.niveis.length}. ` : ''; f.innerHTML = `<div class="tx"><b>${esc(it.nome)}</b><small>${niv}${it.med && !n ? `Não está à venda. Ganhe com a medalha ${esc(MD.porMedalha[it.med].nome)}. ` : ''}${esc(it.desc || (n ? '' : 'Só aparência, pra ver nas cenas do cockpit.'))}</small></div>${b}`;
}
// aba Cockpit: a cena de cima vira a cabine de verdade, já com o item que está sendo experimentado
function prepararVitrine() { const v = kitVendo(); CB.preparar({ tema: 0, fora: false, chao: null, pilotos: [{ look: PERFIL.look, vis: v.vis, kit: { ...meuKit() } }] }).then(ok => { if (ok && !PORTA.icones) { PORTA.icones = {}; for (const it of LJ.ITENS) if (it.slots) PORTA.icones[it.id] = CB.icone(it.id); if (fase === 'porta' && PORTA.aba === 'cockpit') { const L = $('portaLista'), y = L.scrollTop; L.innerHTML = `<div class="vit">${itensDaVista().map(cartao).join('')}</div>`; L.scrollTop = y; } } }, () => {}); }
// ---- aba Itens: o que os chefões deixaram. No hangar do menu dá pra gastar um deles e começar já na fase seguinte ----
const DESENHO = {   // desenhinhos dos itens (viewBox 48)
  fortaleza: c => `<circle cx="24" cy="24" r="15" fill="#3a3f55"/><circle cx="24" cy="24" r="15" fill="none" stroke="${c}" stroke-width="3"/>${[0, 60, 120, 180, 240, 300].map(a => `<path d="M24 24 L20 11 L28 11Z" fill="${c}" transform="rotate(${a} 24 24)"/>`).join('')}<circle cx="24" cy="24" r="4.5" fill="#fff4dc"/>`,
  tufao: c => `${[0, 120, 240].map(a => `<path d="M24 24 C19 17 20 8 26 5 C29 12 28 19 24 24Z" fill="${c}" transform="rotate(${a} 24 24)"/>`).join('')}<circle cx="24" cy="24" r="4.5" fill="#fff4dc"/>`,
  serpente: c => `<path d="M24 5 C34 11 38 20 36 29 C34 37 29 42 24 44 C19 42 14 37 12 29 C10 20 14 11 24 5Z" fill="${c}"/><path d="M24 11 L24 39 M17 21 L24 26 L31 21 M16 29 L24 34 L32 29" stroke="#2c4a2a" stroke-width="2.6" fill="none"/>`,
  mae: c => `<path d="M12 28 A14 14 0 0 1 32 10Z" fill="${c}"/><path d="M22 19 L31 12" stroke="#fff4dc" stroke-width="3"/><circle cx="33" cy="10.5" r="3.2" fill="#fff4dc"/><path d="M20 28 L15 43 L31 43 L25 27Z" fill="#6a7090"/>`,
  final: c => `<path d="M26 3 L36 19 L30 45 L15 34 L12 17Z" fill="${c}"/><path d="M26 3 L22 22 L30 45 L36 19Z" fill="#fff4dc" opacity=".5"/><circle cx="20" cy="26" r="1.8" fill="#fff"/><circle cx="27" cy="14" r="1.4" fill="#fff"/>`,
  livre: c => `<circle cx="24" cy="24" r="18" fill="#1d2b52"/><circle cx="24" cy="24" r="18" fill="none" stroke="${c}" stroke-width="3"/><path d="M24 9 L29 24 L24 39 L19 24Z" fill="${c}"/><path d="M24 9 L29 24 L19 24Z" fill="#ff7a4a"/><circle cx="24" cy="24" r="2.6" fill="#1d2b52"/>`,
};
const iconeItem = it => `<svg class="itemIc${it.extremo ? ' ele' : ''}" viewBox="0 0 48 48" aria-hidden="true">${DESENHO[it.forma](it.cor)}</svg>`;
function listaItens(camp) {
  const L = Object.values(CP.PASSES), tem = L.filter(i => HG.itens[i.id]), h = [];
  if (HG.itens.livre) {
    const c = COMECO && COMECO.livre ? COMECO : { etapa: 1, clima: false, tema: null }, on = !!(COMECO && COMECO.livre), bt = (a, v, n, sel) => `<button class="${sel ? 'sel' : ''}" aria-pressed="${!!sel}" data-liv="${a}" data-v="${v}">${n}</button>`;
    h.push(`<div class="itL ${on ? 'on' : ''}">${iconeItem(CP.LIVRE)}<div class="tx"><b>${CP.LIVRE.nome}</b><small>Nunca se gasta. Escolha a fase que quiser.</small></div>${camp ? '' : `<button class="hgBt ${on ? 'on' : 'forte'}" data-liv="on" data-v="${on ? 0 : 1}">${on ? 'Ligada' : 'Ligar'}</button>`}</div>`);
    if (on && !camp) h.push('<div class="hgTt">Chefão</div><div class="opc">' + CF.CHEFES.map((q, i) => bt('etapa', i + 1, CF.NOME[q], c.etapa === i + 1)).join('') + '</div>' + (c.etapa < ETAPAS ? '<div class="hgTt">Paisagem</div><div class="opc">' + bt('tema', -1, 'Sorteada', c.tema == null) + A.TEMAS.slice(0, 5).map((t, i) => bt('tema', i, t.nome, c.tema === i)).join('') + '</div>' : '') + '<div class="hgTt">Clima</div><div class="opc">' + bt('clima', 0, 'Normal', !c.clima) + bt('clima', 1, 'Extremo', c.clima) + '</div>');
  }
  if (HG.itens.livre) h.push('<div class="hgTt">Itens dos chefões</div>');
  if (!tem.length) h.push('<p class="vazioItens">Cada chefão que você derruba deixa um item. Use aqui, antes de decolar, pra começar já na fase seguinte. Ele some quando é usado.</p>');
  for (const i of tem) { const on = COMECO && COMECO.passe === i.id; h.push(`<div class="itL ${on ? 'on' : ''}">${iconeItem(i)}<div class="tx"><b>${esc(i.nome)}${HG.itens[i.id] > 1 ? ` ×${HG.itens[i.id]}` : ''}</b><small>Começa na ${CP.rotulo(i.destino.etapa, i.destino.clima).toLowerCase()}</small></div>${camp ? '' : `<button class="hgBt ${on ? 'on' : 'forte'}" data-passe="${i.id}">${on ? 'Vai usar' : 'Usar'}</button>`}</div>`); }
  if (tem.length && camp) h.push('<p class="vazioItens">Guardado! Vale pra próxima partida: abra o hangar pelo menu, escolha o item e decole.</p>');
  if (tem.length && !camp) h.push(`<p class="vazioItens">${M.code && !M.host ? 'Na sala, vale o item de quem criou a sala.' : 'O item só é gasto na hora de decolar.'}</p>`);
  return h.join('');
}
// ---- aba Medalhas: tocar numa mostra o que falta e já experimenta o prêmio na nave ----
function listaMedalhas() {
  return `<div class="hgTt">${MD.quantas(HG)} de ${MD.MEDALHAS.length} medalhas</div><div class="vit">${MD.MEDALHAS.map(m => { const ok = MD.tem(HG, m.id), n = (HG.med || {})[m.id] || 0; return `<button class="pc md ${ok ? 'ganha' : ''} ${PORTA.med === m.id ? 'vendo' : ''}" data-med="${m.id}" aria-pressed="${PORTA.med === m.id}"><span class="fg">${medalha(m.ic, ok)}</span><span class="nm">${esc(m.nome)}</span>${ok ? '<span class="st">Conquistada</span>' : `<span class="mdB"><i style="width:${n / m.meta * 100}%"></i></span><span class="mdN">${fmt(n)} de ${fmt(m.meta)}</span>`}</button>`; }).join('')}</div>`;
}
function fichaMedalha() {
  const m = MD.porMedalha[PORTA.med], f = $('hgFicha'), ok = MD.tem(HG, m.id), it = LJ.porId[PORTA.sel]; f.hidden = false; $('hgSelo').hidden = ok || !['visual', 'manobra'].includes(it.cat);
  f.innerHTML = `<div class="tx"><b>${esc(m.desc)}${m.grupo ? ' (em grupo)' : ''}</b><small>${ok ? 'Prêmio' : 'Dá de prêmio'}: ${m.premios.length > 1 ? '</small><div class="premios">' + m.premios.map(p => `<button data-premio="${p}" aria-pressed="${p === it.id}">${esc(LJ.porId[p].nome)}</button>`).join('') + '</div>' : esc(it.nome) + '</small>'}</div>${ok ? (emUso(it) ? '<span class="hgUso">Em uso</span>' : `<button class="hgBt forte" data-usar="${it.id}">Usar</button>`) : ''}`;
}
function listaNave() {
  const auto = A.modeloDoBoneco(PERFIL.look), foto = m => fotoNave(A.aviao(m, MEU_AVIAO.cor, LJ.visual(HG))), nome = m => A.MODELOS[m].nome.replace(' (3D)', '');
  const q = (k, m, n) => `<button class="pc ${MEU_AVIAO.modelo === k ? 'uso' : ''}" data-m="${k}" aria-pressed="${MEU_AVIAO.modelo === k}"><span class="fg"><img alt="" src="${foto(m)}"></span><span class="nm">${n}</span></button>`;
  return `<div class="hgTt">Cor</div><div class="cores">${Object.entries(A.CORES_AVIAO).map(([k, c]) => `<button class="cor ${MEU_AVIAO.cor === k ? 'sel' : ''}" data-c="${k}" aria-label="${c.nome}" aria-pressed="${MEU_AVIAO.cor === k}" style="background:linear-gradient(115deg, ${c.y} 0 34%, ${c.o} 34%)"></button>`).join('')}</div>
    <div class="hgTt">Modelo</div><div class="vit">${q('auto', auto, 'Combina com o piloto')}${Object.keys(A.MODELOS).map(k => q(k, k, esc(nome(k)))).join('')}</div>`;
}
function mudouVisual() {
  try { localStorage.setItem('rs_aviao', JSON.stringify(MEU_AVIAO)); } catch {}
  if (M.code) rede.atualizarEu(M.code, publico()).catch(() => {});
}
$('portaAbas').onclick = e => { const b = e.target.closest('[data-aba]'); if (!b) return; PORTA.aba = b.dataset.aba; PORTA.sel = null; desenharPortaUI(); };
$('hgSubs').onclick = e => { const b = e.target.closest('[data-sub]'); if (!b) return; PORTA.sub[PORTA.aba] = b.dataset.sub; PORTA.sel = null; desenharPortaUI(); };
$('portaLista').onclick = $('hgFicha').onclick = e => {
  const ps = e.target.closest('[data-passe]'), lv = e.target.closest('[data-liv]');
  if (ps || lv) {
    if (ps) COMECO = COMECO && COMECO.passe === ps.dataset.passe ? null : { passe: ps.dataset.passe };
    else { const a = lv.dataset.liv, v = +lv.dataset.v; if (a === 'on') COMECO = v ? { livre: true, etapa: 1, clima: false, tema: null } : null; else COMECO[a] = a === 'clima' ? !!v : a === 'tema' ? (v < 0 ? null : v) : v; }
    som('item'); desenharComeco(); desenharPortaUI(); return;
  }
  const md = e.target.closest('[data-med],[data-irmed]'); if (md) { const id = md.dataset.med || md.dataset.irmed; PORTA.aba = 'medalhas'; PORTA.med = id; if (!MD.porMedalha[id].premios.includes(PORTA.sel)) PORTA.sel = null; desenharPortaUI(); return; }
  const pr = e.target.closest('[data-premio]'); if (pr) { PORTA.sel = pr.dataset.premio; desenharPortaUI(); return; }
  const us = e.target.closest('[data-usar]'); if (us) { for (const id of [us.dataset.usar]) { const it = LJ.porId[id]; if (it.equip) LJ.equipar(HG, id); else if (!emUso(it)) LJ.pendurar(HG, id, it.slots.find(s => !HG.eq[s] || HG.eq[s].endsWith('nenhum')) || it.slots[0]); } salvarHangar(); mudouVisual(); som('item'); H3.comemorar(); desenharPortaUI(); return; }
  const tr = e.target.closest('[data-troca]'); if (tr) { LJ.levar(HG, tr.dataset.troca, +tr.dataset.pos); salvarHangar(); som('item'); H3.comemorar(); desenharPortaUI(); return; }
  const pe = e.target.closest('[data-pend]'); if (pe) { LJ.pendurar(HG, pe.dataset.pend, pe.dataset.slot); salvarHangar(); mudouVisual(); som('item'); desenharPortaUI(); return; }
  const m = e.target.closest('[data-m]'), c = e.target.closest('[data-c]'), comp = e.target.closest('[data-comprar]'), pc = e.target.closest('[data-id]');
  if (m) { MEU_AVIAO = { ...MEU_AVIAO, modelo: m.dataset.m }; mudouVisual(); }
  else if (c) { MEU_AVIAO = { ...MEU_AVIAO, cor: c.dataset.c }; mudouVisual(); }
  else if (comp) {
    const id = comp.dataset.comprar, preco = LJ.precoProximo(HG, id);
    if (preco == null) return;
    if (HG.cr < preco) { toast(`Faltam ${fmt(preco - HG.cr)} créditos 💸`); return; }
    LJ.comprar(HG, id); salvarHangar(); som('item'); H3.comemorar(); toast(`${LJ.porId[id].nome}: ${LJ.nivel(HG, id) > 1 ? 'melhorado' : 'comprado'}!`);
    if (LJ.porId[id].cat === 'visual' || LJ.porId[id].cat === 'cockpit' || LJ.porId[id].equip) mudouVisual();
  } else if (pc) {   // tocar já experimenta; se é seu, já veste
    const it = LJ.porId[pc.dataset.id]; PORTA.sel = it.id; if (it.equip && LJ.nivel(HG, it.id) && HG.eq[it.equip] !== it.id) { LJ.equipar(HG, it.id); salvarHangar(); mudouVisual(); som('item'); }
  }
  else return;
  desenharPortaUI();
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
function alternarSom() { somLigado = !somLigado; if (!somLigado) SN.parar(AC, true); try { localStorage.setItem('rs_som', somLigado ? '1' : '0'); } catch {} desenharOpcoes(); }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-op]'); if (b) ({ musica: alternarMusica, som: alternarSom, graf: trocarGraficos, lados: trocarLados, mar: trocarMar })[b.dataset.op](); });
$('btnOpc').onclick = () => mostrar('telaOpc'); $('btnOpcOk').onclick = () => mostrar('telaInicio');
// trocar os botões de esquiva e bomba de lado (salvo no aparelho)
function aplicarLados() {
  const t = localStorage.getItem('rs_lados') === 'trocado';
  document.body.classList.toggle('trocados', t);
  desenharOpcoes();
}
function trocarLados() { try { localStorage.setItem('rs_lados', localStorage.getItem('rs_lados') === 'trocado' ? 'normal' : 'trocado'); } catch {} aplicarLados(); }
aplicarLados();
$('btnMusicaJogo').onclick = () => alternarMusica();
$('btnCopiar').onclick = async () => { if (TOQUE && navigator.share) { try { await navigator.share({ text: `Bora voar no Rasante! Sala ${M.code}: ${linkSala(M.code)}` }); return; } catch (e) { if (e && e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(`Bora voar no Rasante! Sala ${M.code}: ${linkSala(M.code)}`); toast('Convite copiado!'); } catch { toast(linkSala(M.code), 4000); } };
$('btnComecar').onclick = () => { audio(); comecarOnline().catch(e => toast('Não deu: ' + (e.message || e))); };
$('btnSairSala').onclick = () => sairSala();
for (const id of ['comecoSolo', 'comecoSala']) $(id).onclick = e => { if (e.target.closest('[data-tirar]')) { COMECO = null; desenharComeco(); } };
$('btnDeNovo').onclick = () => { audio(); if (!J || !J.online) comecarSolo(); else comecarOnline().catch(() => {}); };
$('btnFimSair').onclick = () => { if (M.code) sairSala(); else { J = null; fase = 'inicio'; mostrar('telaInicio'); } };

async function iniciar() {
  SPR = A.suavizarTudo({ jatos: A.jatos(), ini: A.inimigos(), tiros: A.tiros(), itens: A.itens(), exp: A.explosoes(), cratera: A.cratera() });
  desenharOpcoes();
  try { $('nome').value = localStorage.getItem('rs-nome') || ''; } catch {}
  ajustar();
  mostrar('telaInicio');
  requestAnimationFrame(quadro);
  try { AV = await import(new URL('../../forma-palavras/js/avatar.js', import.meta.url).href); } catch { AV = null; }
  if (!PREVIA) try {
    await rede.conectar();
    marcaEmail = await rede.marcaDoEmail().catch(() => marcaEmail); try { localStorage.setItem('rs_marca', marcaEmail); } catch {}
    const p = await rede.lerPerfil();
    if (p && p.tag) PERFIL = { ...PERFIL, ...p };
    if (p && p.rasante) { HG = LJ.juntar(HG, LJ.normalizar(p.rasante)); BONUS = LJ.bonus(HG); if (JSON.stringify(LJ.normalizar(HG)) !== JSON.stringify(p.rasante)) salvarHangar(); else try { localStorage.setItem('rs_hangar', JSON.stringify(HG)); } catch {} }
    desenharOpcoes(); if (M.code) rede.atualizarEu(M.code, publico()).catch(() => {});
  } catch (e) { console.warn('Sem conexão com o servidor', e); }
  $('linkPortal').hidden = PREVIA; $('notaPrevia').hidden = !PREVIA;
  desenharEu();
  const sala = PARAMS.get('sala');
  if (sala) { $('codigo').value = sala.toUpperCase(); entrar(sala); }
}
iniciar();

// pra testes automáticos
window.__rs = { roda, corItem, elos, emGrupo, raioEmCadeia, posChefe: () => { const c = chefeDoRoteiro(); return pos(c, tempoEtapa() - c.t0); }, morrer, feito, pedirLento, tempoEtapa, get faixa() { return faixa; }, V3, andarBala, CB, get BONUS() { return BONUS; }, esquivar, get HG() { return HG; }, abrirPorta, CP, FN, get FO() { return BONUS; }, contar, comecarEtapa, get COMECO() { return COMECO; }, matarChefe: () => { const e = J.roteiro.find(x => x.tipo === 'chefe'); J.meuDano[e.id] = e.hp + 1; },  pular: (n, tema) => { comecarEtapa(n, agoraMs() + 300); if (tema != null) { J.tema = tema; J.cena.tema = tema; J.cena.pedacos.clear(); J.chao.clear(); } }, dar: tipo => pegar({ id: 'teste' + Math.random(), tipo, x: J.p.x, y: J.p.y, ph: 0 }), get J() { return J; }, set perfil(p) { PERFIL = { ...PERFIL, ...p }; }, get AV() { return AV; }, M, soltarBomba, pausar, terminar, CV3, get fase() { return fase; }, get cam() { return J && J.cam; }, PS };
if (RECORTE) {
  setTimeout(() => toast('RECORTE DE TESTE: toque em Decolar · perseguição ' + ['no recife', 'no cânion', 'no fiorde', 'na cidade', 'no vulcão'][RECORTE.tema], 7000), 1500);
  // diagnóstico no canto: versão e se o 3D ligou (se falhar, mostra o motivo)
  const dg = Object.assign(document.createElement('div'), { id: 'diag' });
  Object.assign(dg.style, { position: 'fixed', left: '4px', bottom: '2px', zIndex: 99, font: '10px monospace', color: '#9fe', background: 'rgba(0,0,0,.55)', padding: '1px 4px', pointerEvents: 'none', maxWidth: '96vw' });
  document.body.appendChild(dg);
  let gl = 'sem WebGL'; try { const c = document.createElement('canvas'); gl = c.getContext('webgl2') ? 'webgl2' : c.getContext('webgl') ? 'webgl1' : 'sem WebGL'; } catch {}
  setInterval(() => { dg.textContent = `recorte v7 · ${gl} · naves 3D: ${N3.pronto('naveb') || N3.pronto('jatoa') ? 'ok' : 'não'}${N3.diag.perdido ? ' (perdido)' : ''}${N3.diag.erro ? ' · ' + N3.diag.erro : ''}${PS.erro() ? ' · perseg: ' + PS.erro() : ''}`; }, 700);
}
