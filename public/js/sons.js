// Sons gravados das cenas do cockpit (arquivos em public/sons, montados por fonte/sons/montar.py com sons livres CC0).
// Cada som tem hora marcada dentro da cena (DEIXAS); o motor é um laço que muda de tom e volume a cada quadro.
const NOMES = ['motor', 'tchunf1', 'tchunf2', 'swoosh', 'nuvem', 'mergulho', 'puxada', 'raspa', 'escapa', 'entravao', 'arranca', 'chaveiro', 'carrega', 'raio', 'explosao'];
export const VOLUME = 0.55;   // volume geral das cenas
// [segundo dentro do trecho, som, volume, velocidade]
export const DEIXAS = {
  fala: [],
  mergulho: [[0.02, 'tchunf1', 0.8, 1], [0.06, 'swoosh', 0.6, 1], [0.30, 'mergulho', 0.75, 1], [0.94, 'tchunf2', 0.75, 1], [1.00, 'nuvem', 0.7, 1], [1.95, 'puxada', 1, 1], [2.50, 'swoosh', 0.7, 1.15]],
  aperto: [[0, 'entravao', 0.85, 1], [0.60, 'tchunf1', 0.7, 1.1], [1.05, 'raspa', 1.1, 1], [2.33, 'escapa', 1, 1]],
  alivio: [],
  subida: [[0, 'tchunf1', 0.7, 0.9], [0.05, 'arranca', 0.9, 1], [1.20, 'nuvem', 0.8, 0.95], [1.84, 'nuvem', 0.5, 1.2], [2.05, 'tchunf2', 0.55, 0.9]],
};
const buf = {}; let pedido = null, saida = null, motor = null;
export function carregar(ac) {
  if (pedido || !ac) return pedido;
  return pedido = Promise.all(NOMES.map(async n => {
    try { const r = await fetch(new URL('../sons/' + n + '.mp3', import.meta.url)); if (!r.ok) return; const d = await r.arrayBuffer(); buf[n] = await new Promise((ok, erro) => { const q = ac.decodeAudioData(d, ok, erro); if (q && q.catch) q.catch(erro); }); } catch {}
  }));
}
export const pronto = () => !!buf.motor && !!buf.tchunf1;
function caminho(ac) {   // tudo passa por um volume geral + um limitador, pra não estourar por cima da música
  if (saida) return saida.g; const g = ac.createGain(), c = ac.createDynamicsCompressor(); g.gain.value = VOLUME; c.threshold.value = -12; c.ratio.value = 6; c.attack.value = 0.003; c.release.value = 0.18; g.connect(c); c.connect(ac.destination); saida = { g, c }; return g;
}
export function tocar(ac, nome, vol = 1, vel = 1) {
  if (!ac || !buf[nome]) return false; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[nome]; s.playbackRate.value = vel; g.gain.value = vol; s.connect(g); g.connect(caminho(ac)); s.start(); return true;
}
// toca o que estiver na hora. feitos = objeto que lembra o que já tocou; atraso > 0,35 s = passou da hora, fica mudo
export function deixas(ac, feitos, tipo, modo, u) {
  (DEIXAS[modo] || []).forEach(([t, nome, vol, vel], i) => { const k = tipo + modo + i; if (u < t || feitos[k]) return; feitos[k] = 1; if (u - t < 0.35) tocar(ac, nome, vol, vel); });
}
// motor: chamado a cada quadro da cena. Se parar de ser chamado (pausa, saiu do jogo), ele mesmo se apaga em meio segundo
export function ronco(ac, vol, tom, abafa) {
  if (!ac || !buf.motor) return; const t = ac.currentTime;
  if (!motor) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf.motor; s.loop = true; s.loopStart = 0.5; s.loopEnd = 4.5; f.type = 'lowpass'; f.frequency.value = abafa; g.gain.value = 0; s.playbackRate.value = tom; s.connect(f); f.connect(g); g.connect(caminho(ac)); s.start(0, 0.5); motor = { s, f, g }; }
  const { s, f, g } = motor; s.playbackRate.setTargetAtTime(tom, t, 0.07); f.frequency.setTargetAtTime(abafa, t, 0.06);
  g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(vol, t, 0.08); g.gain.setTargetAtTime(0, t + 0.4, 0.08);
}
// corta = some com tudo na hora (pular, sair, desligar os efeitos); sem corta, só o motor vai embora e as caudas terminam
export function parar(ac, corta) {
  if (!ac) return; const t = ac.currentTime;
  if (motor) { const m = motor; motor = null; m.g.gain.cancelScheduledValues(t); m.g.gain.setTargetAtTime(0, t, corta ? 0.04 : 0.16); m.s.stop(t + (corta ? 0.25 : 1)); }
  if (corta && saida) { const q = saida; saida = null; q.g.gain.setTargetAtTime(0, t, 0.05); setTimeout(() => q.c.disconnect(), 500); }
}
