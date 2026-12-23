// Sons gravados das cenas do cockpit (arquivos em public/sons, montados por fonte/sons/montar.py com sons livres CC0).
// Cada som tem hora marcada dentro da cena (DEIXAS); o motor é um laço que muda de tom e volume a cada quadro.
const NOMES = ['motor', 'tchunf1', 'tchunf2', 'swoosh', 'nuvem', 'mergulho', 'puxada', 'raspa', 'escapa', 'entravao', 'arranca', 'chaveiro', 'carrega', 'raio', 'explosao', 'paraquedas', 'resgate', 'medalha', 'zun', 'impacto', 'lento', 'dupla', 'tchbum', 'saiagua',
  'op/virada_a', 'op/mergulho_c', 'op/nuvem_a', 'op/puxada_a', 'op/vao_a', 'op/raspao_a', 'op/escapa_c', 'op/subida_a', 'op/motor_a', 'op/motor_b', 'op/motor_c', 'op/motor_d', 'op/esquina_1', 'op/esquina_2', 'op/esquina_3', 'op/pronta'];   // op/ = escolhidos pelo Lucas em estudo/sons.html (22/12)
// motor de fundo de cada nave: a turbina, b zumbido de energia, c ronco grave de foguete, d motor de arcade. [arquivo, afinação]
const MOTOR = { jatoa: ['a', 1], naveb: ['a', 1], morcego: ['a', 1], discob: ['b', 1], droneb: ['b', 1.4], foguetec: ['c', 1], monob: ['d', 1] };
export const motorDa = nave => MOTOR[nave] || MOTOR.jatoa;
export const VOLUME = 0.68;   // volume geral das cenas
// [segundo dentro do trecho, som, volume, velocidade]
export const DEIXAS = {
  fala: [],
  mergulho: [[0.02, 'op/virada_a', 0.85, 1], [0.30, 'op/mergulho_c', 0.85, 1], [1.00, 'op/nuvem_a', 0.85, 1], [1.95, 'op/puxada_a', 0.85, 1]],
  // o chefão escapa: sobe (jato puxando) ou carrega e salta (quântico); na volta, ele cai do outro lado
  fuga: [[0.30, 'op/puxada_a', 0.75, 0.80], [1.45, 'op/virada_a', 0.60, 0.85], [2.30, 'op/mergulho_c', 0.55, 1.05]],
  salto: [[0.05, 'carrega', 0.90, 0.85], [0.98, 'raio', 0.95, 1], [1.72, 'raio', 0.75, 0.80], [2.35, 'op/mergulho_c', 0.45, 0.90]],
  aperto: [[0, 'op/vao_a', 0.85, 1], [1.05, 'op/raspao_a', 0.85, 1], [2.33, 'op/escapa_c', 0.85, 1]],
  alivio: [],
  // Arquipélago: a nave entra no mar no meio do mergulho e salta pra fora na disparada
  mar_mergulho: [[1.76, 'tchbum', 1, 1]], mar_foguete: [[0.44, 'saiagua', 1, 1]],
  foguete: [[0.02, 'op/subida_a', 0.90, 1], [0.42, 'op/virada_a', 0.70, 1.10]],
  subida: [[0.35, 'op/nuvem_a', 0.80, 1], [1.60, 'op/nuvem_a', 0.70, 0.90]],
};
const buf = {}; let pedido = null, saida = null, motor = null;
export function carregar(ac) {
  if (pedido || !ac) return pedido;
  return pedido = Promise.all(NOMES.map(async n => {
    try { const r = await fetch(new URL('../sons/' + n + '.mp3', import.meta.url)); if (!r.ok) return; const d = await r.arrayBuffer(); buf[n] = await new Promise((ok, erro) => { const q = ac.decodeAudioData(d, ok, erro); if (q && q.catch) q.catch(erro); }); } catch {}
  }));
}
export const pronto = () => !!buf['op/motor_a'] && !!buf['op/virada_a'];
function caminho(ac) {   // tudo passa por um volume geral + um limitador, pra não estourar por cima da música
  if (saida) return saida.g; const g = ac.createGain(), c = ac.createDynamicsCompressor(); g.gain.value = VOLUME; c.threshold.value = -12; c.ratio.value = 6; c.attack.value = 0.003; c.release.value = 0.18; g.connect(c); c.connect(ac.destination); saida = { g, c }; return g;
}
export function tocar(ac, nome, vol = 1, vel = 1, pan = 0) {   // pan: -1 esquerda, 1 direita
  if (!ac || !buf[nome]) return false; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[nome]; s.playbackRate.value = vel; g.gain.value = vol; s.connect(g); if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(caminho(ac)); } else g.connect(caminho(ac)); s.start(); return true;
}
// toca o que estiver na hora. feitos = objeto que lembra o que já tocou; atraso > 0,35 s = passou da hora, fica mudo
export function deixas(ac, feitos, tipo, modo, u) {
  (DEIXAS[modo] || []).forEach(([t, nome, vol, vel], i) => { const k = tipo + modo + i; if (u < t || feitos[k]) return; feitos[k] = 1; if (u - t < 0.35) tocar(ac, nome, vol, vel); });
}
// motor: chamado a cada quadro da cena. Se parar de ser chamado (pausa, saiu do jogo), ele mesmo se apaga em meio segundo
export function ronco(ac, vol, tom, abafa, nave) {
  const [q, af] = motorDa(nave), b = buf['op/motor_' + q] || buf.motor; if (!ac || !b) return; const t = ac.currentTime; tom *= af;
  if (motor && motor.b !== b) parar(ac, false);
  if (!motor) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopStart = 0.5; s.loopEnd = 4.5; f.type = 'lowpass'; f.frequency.value = abafa; g.gain.value = 0; s.playbackRate.value = tom; s.connect(f); f.connect(g); g.connect(caminho(ac)); s.start(0, 0.5); motor = { s, f, g, b }; }
  const { s, f, g } = motor; s.playbackRate.setTargetAtTime(tom, t, 0.07); f.frequency.setTargetAtTime(abafa, t, 0.06);
  g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(vol, t, 0.08); g.gain.setTargetAtTime(0, t + 0.4, 0.08);
}
// corta = some com tudo na hora (pular, sair, desligar os efeitos); sem corta, só o motor vai embora e as caudas terminam
export function parar(ac, corta) {
  if (!ac) return; const t = ac.currentTime;
  if (motor) { const m = motor; motor = null; m.g.gain.cancelScheduledValues(t); m.g.gain.setTargetAtTime(0, t, corta ? 0.04 : 0.16); m.s.stop(t + (corta ? 0.25 : 1)); }
  if (corta && saida) { const q = saida; saida = null; q.g.gain.setTargetAtTime(0, t, 0.05); setTimeout(() => q.c.disconnect(), 500); }
}
