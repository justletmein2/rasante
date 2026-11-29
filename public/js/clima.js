// Climas extremos (opcional, liga no menu ou na sala). Cada etapa tem um clima, e tudo é conta em cima
// do relógio da etapa: o vento e os raios acontecem igual pra todo mundo.

const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export const CLIMAS = {
  tempestade: { nome: 'TEMPESTADE', dica: 'raios, chuva e vento empurrando o avião' },
  neblina: { nome: 'NEBLINA', dica: 'você só enxerga perto do seu avião' },
  areia: { nome: 'TEMPESTADE DE AREIA', dica: 'ventania forte e pouca visão' },
  nevasca: { nome: 'NEVASCA', dica: 'o avião escorrega no gelo' },
};
// o clima combina com a paisagem, mas às vezes vem neblina no lugar
export function climaDaEtapa(semente, etapa, tema) {
  const proprio = ['tempestade', 'areia', 'nevasca'][tema] || 'tempestade';
  return hash(semente, etapa * 31) < 0.3 ? 'neblina' : proprio;
}
// força do clima (0 a 1): começa aos 8 s e vai e volta em ondas
export function forca(t) {
  if (t < 8) return 0;
  return Math.min(1, (t - 8) / 6) * (0.78 + 0.22 * Math.sin(t * 0.23));
}
// vento em px/s (positivo = pra direita)
export function vento(tipo, t, f) {
  if (tipo === 'tempestade') return f * Math.sin(t * 0.31) * 32;
  if (tipo === 'areia') return f * (0.6 + 0.4 * Math.sin(t * 0.5)) * 46 * (Math.sin(t * 0.07 + 1) >= 0 ? 1 : -1);
  if (tipo === 'nevasca') return f * Math.sin(t * 0.2) * 16;
  return 0;
}
// clarão de raio (0 a 1)
export function raio(tipo, t, semente, f) {
  if (tipo !== 'tempestade' || f < 0.3) return 0;
  const s = Math.floor(t / 0.8), fr = t / 0.8 - s;
  if (hash(s, semente) < 0.9) return 0;
  return fr < 0.06 ? 1 : fr < 0.16 ? 0.4 : fr < 0.22 ? 0.8 : 0;
}
// quanto um ponto longe do meu avião aparece na neblina (pros tiros dos inimigos)
export function raioVisao(tipo, f) { return tipo === 'neblina' ? 62 - 18 * f : 9999; }
export function visibilidade(tipo, f, d) {
  if (tipo !== 'neblina') return 1;
  const r = raioVisao(tipo, f);
  return Math.max(0.3, Math.min(1, 1 - (d - r) / 40));
}

let neb = null;
// desenha o clima por cima do jogo (antes dos tiros inimigos e do painel)
export function desenhar(ctx, tipo, t, f, tempo, W, H, px, py, semente) {
  if (f <= 0) return;
  if (tipo === 'tempestade') {
    ctx.fillStyle = `rgba(6,10,26,${0.45 * f})`; ctx.fillRect(0, 0, W, H);
    const v = vento(tipo, t, f);
    ctx.fillStyle = 'rgba(205,225,255,.8)';
    const n = Math.floor(90 * f);
    for (let i = 0; i < n; i++) {
      const x0 = hash(i, 7) * (W + 40) - 20, vel = 260 + hash(i, 9) * 120;
      const y = ((hash(i, 3) * H + tempo * vel) % (H + 20)) - 10;
      const x = x0 + (v / 260) * y;
      for (let k = 0; k < 5; k++) ctx.fillRect(Math.round(x + (v / 260) * k), Math.round(y + k), 1, 1);
    }
    const r = raio(tipo, t, semente, f);
    if (r) { ctx.fillStyle = `rgba(235,240,255,${0.65 * r})`; ctx.fillRect(0, 0, W, H); }
  } else if (tipo === 'areia') {
    ctx.fillStyle = `rgba(232,170,86,${0.5 * f})`; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = `rgba(250,214,150,${0.18 * f})`; ctx.fillRect(0, 0, W, H);
    const v = vento(tipo, t, f), dir = v >= 0 ? 1 : -1;
    ctx.fillStyle = 'rgba(245,205,140,.6)';
    for (let i = 0; i < 50 * f; i++) {
      const y = hash(i, 5) * H, vel = 120 + hash(i, 6) * 160;
      const x = (((hash(i, 8) * (W + 40) + dir * tempo * vel) % (W + 40)) + (W + 40)) % (W + 40) - 20;
      ctx.fillRect(Math.round(x), Math.round(y), 4 + Math.round(hash(i, 2) * 6), 1);
    }
  } else if (tipo === 'nevasca') {
    const branco = 0.18 + 0.16 * Math.max(0, Math.sin(t * 0.6)) * f;
    ctx.fillStyle = `rgba(235,242,250,${branco * f + 0.06})`; ctx.fillRect(0, 0, W, H);
    const v = vento(tipo, t, f);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 90 * f; i++) {
      const vel = 25 + hash(i, 4) * 40;
      const y = ((hash(i, 1) * H + tempo * vel) % (H + 6)) - 3;
      const x = (((hash(i, 2) * W + v * tempo * 0.6 + Math.sin(tempo * 2 + i) * 4) % W) + W) % W;
      ctx.fillRect(Math.round(x), Math.round(y), hash(i, 3) > 0.7 ? 2 : 1, hash(i, 3) > 0.7 ? 2 : 1);
    }
  } else if (tipo === 'neblina') {
    if (!neb || neb.width !== W || neb.height !== H) { neb = document.createElement('canvas'); neb.width = W; neb.height = H; }
    const x = neb.getContext('2d');
    x.globalCompositeOperation = 'source-over';
    x.clearRect(0, 0, W, H);
    x.fillStyle = `rgba(200,210,222,${0.92 * f})`; x.fillRect(0, 0, W, H);
    // faixas de névoa passando
    x.fillStyle = `rgba(235,240,246,${0.35 * f})`;
    for (let i = 0; i < 6; i++) x.fillRect(0, ((hash(i, 11) * H + tempo * 18) % (H + 30)) - 15, W, 6 + i % 3 * 4);
    const r = raioVisao(tipo, f);
    x.globalCompositeOperation = 'destination-out';
    const g = x.createRadialGradient(px, py, r * 0.45, px, py, r);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
    ctx.drawImage(neb, 0, 0);
  }
}
