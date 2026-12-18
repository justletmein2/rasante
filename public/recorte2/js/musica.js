// Trilha do Rasante feita no próprio navegador (Web Audio), no molde do "take 2" do Suno:
// rock de sintetizador anos 80, 140 BPM, Mi menor. Intro → verso → refrão → verso → refrão → ponte → refrão,
// e depois volta pro verso (a intro só toca uma vez).
// Se um dia existir public/musica.mp3, o jogo usa o MP3 no lugar desta.

const BPM = 140;
const PASSO = 60 / BPM / 4; // semicolcheia
const f = m => 440 * Math.pow(2, (m - 69) / 12);

// acordes: nota grave (MIDI) e se é menor
const AC = {
  Em: [40, 1], C: [36, 0], D: [38, 0], G: [43, 0], Am: [45, 1], B: [35, 0], Bm: [35, 1],
};
// seções: acordes por compasso + melodia [passo dentro da seção, nota MIDI, duração em passos]
const SECOES = {
  intro: { ac: ['Em', 'C', 'D', 'Em'], tipo: 'intro' },
  verso: { ac: ['Em', 'Em', 'C', 'D', 'Em', 'Em', 'C', 'B'], tipo: 'verso',
    mel: [ // contracanto curto do sintetizador nos compassos 4 e 8
      [56, 71, 2], [58, 74, 2], [60, 76, 4], [120, 75, 2], [122, 78, 2], [124, 83, 4],
    ] },
  refrao: { ac: ['C', 'D', 'Em', 'Em', 'C', 'D', 'G', 'B'], tipo: 'refrao',
    mel: [
      [0, 76, 6], [6, 74, 2], [8, 72, 4], [12, 74, 4],
      [16, 78, 4], [20, 76, 2], [22, 74, 2], [24, 69, 8],
      [32, 71, 4], [36, 76, 4], [40, 79, 6], [46, 78, 2],
      [48, 76, 16],
      [64, 79, 4], [68, 76, 4], [72, 79, 4], [76, 81, 4],
      [80, 81, 6], [86, 79, 2], [88, 78, 4], [92, 74, 4],
      [96, 79, 4], [100, 78, 4], [104, 76, 4], [108, 74, 4],
      [112, 75, 8], [120, 78, 4], [124, 83, 4],
    ] },
  ponte: { ac: ['Am', 'Am', 'C', 'C', 'D', 'D', 'B', 'B'], tipo: 'ponte',
    mel: [
      [0, 69, 8], [8, 72, 8], [16, 76, 8], [24, 74, 8],
      [32, 76, 8], [40, 79, 8], [48, 76, 8], [56, 72, 8],
      [64, 74, 8], [72, 78, 8], [80, 81, 16],
      [96, 83, 16], [112, 75, 8], [120, 78, 8],
    ] },
};
const ORDEM = ['intro', 'verso', 'refrao', 'verso', 'refrao', 'ponte', 'refrao'];
const VOLTA = 1; // depois do fim, volta pra cá (o verso)

// monta a música inteira em compassos
const COMP = [];
const INICIO_SECAO = [];
ORDEM.forEach((nome, si) => {
  INICIO_SECAO[si] = COMP.length;
  const s = SECOES[nome];
  s.ac.forEach((a, i) => COMP.push({ nome, s, i, n: s.ac.length, ac: AC[a] }));
});
const TOTAL = COMP.length * 16;
const VOLTA_PASSO = INICIO_SECAO[VOLTA] * 16;

export function criarMusica(ac, destino) {
  const mestre = ac.createGain(); mestre.gain.value = 0;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.2;
  mestre.connect(comp); comp.connect(destino);

  // ruído branco (bateria, efeitos)
  const ruido = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  { const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

  // reverb "gated" dos anos 80 (só na caixa): cauda cheia que corta seco
  const rev = ac.createConvolver();
  { const n = Math.floor(ac.sampleRate * 0.32), b = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (i < n * 0.8 ? 0.6 : 0.6 * (1 - (i - n * 0.8) / (n * 0.2))); }
    rev.buffer = b; }
  const revG = ac.createGain(); revG.gain.value = 0.55; rev.connect(revG); revG.connect(mestre);

  // eco do solo
  const eco = ac.createDelay(1); eco.delayTime.value = PASSO * 3;
  const ecoFb = ac.createGain(); ecoFb.gain.value = 0.32;
  const ecoG = ac.createGain(); ecoG.gain.value = 0.3;
  eco.connect(ecoFb); ecoFb.connect(eco); eco.connect(ecoG); ecoG.connect(mestre);

  // distorção da "guitarra"
  const dist = ac.createWaveShaper();
  { const k = 28, n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); } dist.curve = c; dist.oversample = '2x'; }
  const gtrF = ac.createBiquadFilter(); gtrF.type = 'lowpass'; gtrF.frequency.value = 2600; gtrF.Q.value = 0.8;
  const gtrG = ac.createGain(); gtrG.gain.value = 0.12;
  dist.connect(gtrF); gtrF.connect(gtrG); gtrG.connect(mestre);

  // ---------- instrumentos ----------
  const env = (g, t, a, pico, dur, sol = 0) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(pico, t + a);
    if (sol) { g.gain.setValueAtTime(pico, t + dur - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + sol); }
    else g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  };
  function bumbo(t, forca = 1) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    env(g, t, 0.002, 0.9 * forca, 0.32);
    o.connect(g); g.connect(mestre); o.start(t); o.stop(t + 0.35);
  }
  function caixa(t, forca = 1) {
    const s = ac.createBufferSource(); s.buffer = ruido;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.7;
    const g = ac.createGain(); env(g, t, 0.001, 0.5 * forca, 0.18);
    s.connect(bp); bp.connect(g); g.connect(mestre); g.connect(rev);
    const o = ac.createOscillator(), g2 = ac.createGain(); o.type = 'triangle';
    o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(160, t + 0.08);
    env(g2, t, 0.001, 0.35 * forca, 0.1); o.connect(g2); g2.connect(mestre); g2.connect(rev);
    s.start(t, Math.random() * 0.5); s.stop(t + 0.2); o.start(t); o.stop(t + 0.12);
  }
  function chimbal(t, aberto) {
    const s = ac.createBufferSource(); s.buffer = ruido;
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7500;
    const g = ac.createGain(); env(g, t, 0.001, aberto ? 0.12 : 0.08, aberto ? 0.22 : 0.04);
    s.connect(hp); hp.connect(g); g.connect(mestre); s.start(t, Math.random() * 0.5); s.stop(t + 0.25);
  }
  function prato(t) {
    const s = ac.createBufferSource(); s.buffer = ruido;
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 4500;
    const g = ac.createGain(); env(g, t, 0.002, 0.2, 1.6);
    s.connect(hp); hp.connect(g); g.connect(mestre); s.start(t); s.stop(t + 1.7);
  }
  function tom(t, freq) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.55, t + 0.25);
    env(g, t, 0.002, 0.5, 0.28); o.connect(g); g.connect(mestre); g.connect(rev); o.start(t); o.stop(t + 0.3);
  }
  function baixo(t, m, dur) {
    const o = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.value = f(m);
    lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(1400, t); lp.frequency.exponentialRampToValueAtTime(260, t + dur);
    env(g, t, 0.004, 0.32, dur);
    o.connect(lp); lp.connect(g); g.connect(mestre); o.start(t); o.stop(t + dur + 0.02);
  }
  function guitarra(t, m, dur, abafada) {
    const g = ac.createGain();
    env(g, t, 0.003, 1, abafada ? Math.min(dur, PASSO * 1.1) : dur, abafada ? 0 : 0.08);
    g.connect(dist);
    [0, 7, 12].forEach((iv, k) => [-6, 6].forEach(det => {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f(m + iv); o.detune.value = det + k;
      o.connect(g); o.start(t); o.stop(t + dur + 0.12);
    }));
  }
  function metais(t, m, menor, dur, vol = 0.07) {
    const lp = ac.createBiquadFilter(), g = ac.createGain();
    lp.type = 'lowpass'; lp.Q.value = 2; lp.frequency.setValueAtTime(400, t); lp.frequency.exponentialRampToValueAtTime(3200, t + 0.09); lp.frequency.exponentialRampToValueAtTime(1300, t + dur);
    env(g, t, 0.03, vol, dur, 0.12);
    lp.connect(g); g.connect(mestre);
    [0, menor ? 3 : 4, 7, 12].forEach(iv => [-8, 8].forEach(det => {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f(m + iv); o.detune.value = det;
      o.connect(lp); o.start(t); o.stop(t + dur + 0.2);
    }));
  }
  function solo(t, m, dur) {
    const o = ac.createOscillator(), o2 = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = f(m); o2.frequency.value = f(m); o2.detune.value = 7;
    // vibrato que entra depois de um tempinho, como guitarra segurando a nota
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 5.8;
    lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(dur > 0.4 ? 14 : 0, t + Math.min(dur, 0.5));
    lfo.connect(lg); lg.connect(o.detune); lg.connect(o2.detune);
    lp.type = 'lowpass'; lp.frequency.value = 3400; lp.Q.value = 1.5;
    env(g, t, 0.01, 0.075, dur, 0.06);
    o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(mestre); g.connect(eco);
    [o, o2, lfo].forEach(x => { x.start(t); x.stop(t + dur + 0.1); });
  }
  function arpejo(t, m) {
    const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
    o.type = 'square'; o.frequency.value = f(m); lp.type = 'lowpass'; lp.frequency.value = 2200;
    env(g, t, 0.003, 0.05, PASSO * 0.9);
    o.connect(lp); lp.connect(g); g.connect(mestre); g.connect(eco); o.start(t); o.stop(t + PASSO);
  }
  function subida(t, dur) { // ruído subindo antes do verso
    const s = ac.createBufferSource(); s.buffer = ruido; s.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3; bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(6000, t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.02);
    s.connect(bp); bp.connect(g); g.connect(mestre); s.start(t); s.stop(t + dur + 0.05);
  }

  // ---------- um passo (semicolcheia) da música ----------
  function tocar(p, t) {
    const b = COMP[p >> 4], q = p & 15, [raiz, menor] = b.ac;
    const tipo = b.s.tipo, ult = b.i === b.n - 1, pri = b.i === 0;
    const passoSec = b.i * 16 + q;
    const terca = menor ? 3 : 4;
    if (tipo === 'intro') {
      const notas = [raiz + 24, raiz + 24 + terca, raiz + 31, raiz + 36];
      arpejo(t, notas[[0, 1, 2, 3, 2, 1][q % 6] ?? 0]);
      if (q === 0) metais(t, raiz + 24, menor, PASSO * 16, 0.045);
      if (b.i >= 2 && (q === 0 || q === 8)) bumbo(t, 0.7);
      if (ult && q === 0) subida(t, PASSO * 16);
      if (ult && q >= 12) tom(t, [220, 180, 150, 120][q - 12]);
      return;
    }
    // bateria
    if (tipo === 'ponte') {
      if (q === 0 || q === 10) bumbo(t);
      if (q === 8) caixa(t);
      if (q % 4 === 0) chimbal(t, false);
    } else {
      if (q === 0 || q === 8 || (q === 10 && tipo === 'refrao') || (q === 6 && b.i % 2)) bumbo(t);
      if (q === 4 || q === 12) caixa(t);
      if (q % 2 === 0) chimbal(t, tipo === 'refrao' && q === 14);
    }
    if (pri && q === 0 && tipo !== 'verso') prato(t);
    if (ult && q >= 12) { tom(t, [240, 200, 160, 130][q - 12]); if (q === 15) caixa(t, 0.7); }
    // baixo em colcheias (a nota da batida)
    if (q % 2 === 0) baixo(t, raiz + (q === 14 && tipo !== 'ponte' ? 12 : 0), PASSO * 1.8);
    // guitarra: abafada no verso, acordes abertos no refrão e na ponte
    if (tipo === 'verso') { if (q % 2 === 0) guitarra(t, raiz + 12, PASSO * 2, true); }
    else if (tipo === 'refrao') { if (q === 0 || q === 8) guitarra(t, raiz + 12, PASSO * 7.5, false); }
    else if (tipo === 'ponte') { if (q === 0) guitarra(t, raiz + 12, PASSO * 15, false); }
    // metais
    if (tipo === 'refrao' && (q === 0)) metais(t, raiz + 24, menor, PASSO * 6);
    if (tipo === 'verso' && b.i % 4 === 3 && (q === 0 || q === 6)) metais(t, raiz + 24, menor, PASSO * 3, 0.06);
    if (tipo === 'ponte' && q === 0 && b.i % 2 === 0) metais(t, raiz + 24, menor, PASSO * 30, 0.05);
    // melodia
    if (b.s.mel) for (const [ps, m, d] of b.s.mel) if (ps === passoSec) solo(t, m, d * PASSO);
  }

  let timer = null, prox = 0, passo = 0, vol = 0.5;
  function agendar() {
    while (prox < ac.currentTime + 0.18) {
      tocar(passo, prox);
      prox += PASSO; passo++;
      if (passo >= TOTAL) passo = VOLTA_PASSO;
    }
  }
  return {
    tocar(doComeco) {
      if (doComeco) passo = 0;
      if (timer) return;
      prox = ac.currentTime + 0.06;
      mestre.gain.cancelScheduledValues(ac.currentTime);
      mestre.gain.setTargetAtTime(vol, ac.currentTime, 0.05);
      agendar(); timer = setInterval(agendar, 25);
    },
    parar() {
      if (timer) clearInterval(timer); timer = null;
      mestre.gain.cancelScheduledValues(ac.currentTime);
      mestre.gain.setTargetAtTime(0, ac.currentTime, 0.04);
    },
    get tocando() { return !!timer; },
    // pra gravar num arquivo (OfflineAudioContext): agenda tudo de uma vez
    agendarTudo(seg) { mestre.gain.value = vol; let p = 0; for (let t = 0.05; t < seg; t += PASSO) { tocar(p, t); p++; if (p >= TOTAL) p = VOLTA_PASSO; } },
  };
}
