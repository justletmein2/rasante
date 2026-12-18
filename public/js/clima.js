// Climas extremos (opcional, liga no menu ou na sala). Cada etapa tem um clima, e tudo é conta em cima
// do relógio da etapa: o vento e os raios acontecem igual pra todo mundo.
// Perspectiva: a câmera está EM CIMA, olhando pro chão. A chuva e a neve caem "pra longe" da câmera:
// cada gota anda um pouco em direção ao centro da tela, encolhe e respinga no chão (que rola com o cenário).

const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export const CLIMAS = {
  tempestade: { nome: 'TEMPESTADE', dica: 'fuja dos círculos no chão: ali vai cair raio!' },
  neblina: { nome: 'NEBLINA', dica: 'você só enxerga perto do seu avião' },
  areia: { nome: 'TEMPESTADE DE AREIA', dica: 'ventania forte e quase nada de visão' },
  nevasca: { nome: 'NEVASCA', dica: 'o avião escorrega no gelo' },
  cinzas: { nome: 'CHUVA DE CINZAS', dica: 'brasas no ar e quase nada de visão' },
};
export function climaDaEtapa(semente, etapa, tema) {
  const proprio = ['tempestade', 'areia', 'nevasca', 'tempestade', 'cinzas'][tema] || 'tempestade';
  return hash(semente, etapa * 31) < 0.3 ? 'neblina' : proprio;
}
export function forca(t) {
  if (t < 8) return 0;
  return Math.min(1, (t - 8) / 6) * (0.8 + 0.2 * Math.sin(t * 0.23));
}
export function vento(tipo, t, f) {
  if (tipo === 'tempestade') return f * (Math.sin(t * 0.31) * 30 + Math.sin(t * 1.7) * 10);
  if (tipo === 'areia') return f * (0.6 + 0.4 * Math.sin(t * 0.5)) * 52 * (Math.sin(t * 0.07 + 1) >= 0 ? 1 : -1);
  if (tipo === 'nevasca') return f * Math.sin(t * 0.2) * 18;
  if (tipo === 'cinzas') return f * Math.sin(t * 0.25 + 2) * 22;
  return 0;
}
// raios: a cada 1,1 s pode cair um. Primeiro aparece o círculo de aviso (1 s), depois o golpe.
const PER_RAIO = 1.1, AVISO = 1.0;
export function raios(tipo, t, semente, f, W, H) {
  if (tipo !== 'tempestade' || f < 0.35) return [];
  const L = [];
  const s1 = Math.floor((t + AVISO) / PER_RAIO);
  for (let s = s1 - 2; s <= s1; s++) {
    if (hash(s, semente) < 0.45) continue;
    const tg = s * PER_RAIO;              // hora do golpe
    const u = t - tg;                     // < 0: aviso; 0..0.35: golpe
    if (u < -AVISO || u > 0.35) continue;
    L.push({ x: 18 + hash(s, semente + 1) * (W - 36), y: 30 + hash(s, semente + 2) * (H - 90), aviso: u < 0, u, id: s });
  }
  return L;
}
export function clarao(tipo, t, semente, f, W, H) {
  return raios(tipo, t, semente, f, W, H).some(r => !r.aviso && r.u < 0.08) ? 1 : 0;
}
export function raioVisao(tipo, f) { return tipo === 'neblina' ? 64 - 20 * f : tipo === 'areia' ? 92 - 22 * f : tipo === 'cinzas' ? 84 - 20 * f : 9999; }
export function visibilidade(tipo, f, d) {
  if (tipo !== 'neblina' && tipo !== 'areia' && tipo !== 'cinzas') return 1;
  const r = raioVisao(tipo, f);
  return Math.max(0.3, Math.min(1, 1 - (d - r) / 40));
}

// ---------- desenho ----------
let buraco = null, geada = null;
function camadaComBuraco(W, H, cor, a) {
  if (!buraco || buraco.width !== W || buraco.height !== H) { buraco = document.createElement('canvas'); buraco.width = W; buraco.height = H; }
  const x = buraco.getContext('2d');
  x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H);
  x.fillStyle = cor; x.globalAlpha = a; x.fillRect(0, 0, W, H); x.globalAlpha = 1;
  return x;
}
function furar(x, px, py, r) {
  x.globalCompositeOperation = 'destination-out';
  const g = x.createRadialGradient(px, py, r * 0.4, px, py, r);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
  x.globalCompositeOperation = 'source-over';
}
// gotas/flocos caindo pra longe da câmera
function queda(n, tempo, W, H, cfg) {
  const cx = W / 2, cy = H * 0.45;
  for (let i = 0; i < n; i++) {
    const per = cfg.per * (0.8 + hash(i, 5) * 0.4);
    const ciclo = Math.floor((tempo + hash(i, 1) * per) / per), u = ((tempo + hash(i, 1) * per) % per) / per;
    const sx = hash(i, ciclo * 3 + 1) * (W + 20) - 10, sy = hash(i, ciclo * 3 + 2) * (H + 40) - 10 - per * cfg.cai * cfg.chao * 3.5;
    const ex = sx + (cx - sx) * cfg.perto + cfg.vento * 0.25, ey = sy + (cy - sy) * cfg.perto + cfg.desce;
    // o avião voa pra frente: o ar (e a chuva nele) fica pra trás junto com o chão.
    // gota perto da câmera passa mais rápido que o chão (paralaxe), no chão anda igual ao cenário.
    const arrasto = (k) => per * cfg.cai * cfg.chao * (k + 5 * (k - k * k / 2));  // velocidade: 6x o chão no alto → 1x no chão
    const fim = arrasto(1);
    if (u < cfg.cai) {
      const k = u / cfg.cai, k2 = Math.max(0, k - cfg.rastro);
      const d2 = arrasto(k2), d = arrasto(k);
      // trilha da gota mostra o movimento pra trás
      const ra = Math.min(d - d2, 14);
      cfg.gota(sx + (ex - sx) * k2, sy + (ey - sy) * k2 + d - ra, sx + (ex - sx) * k, sy + (ey - sy) * k + d, k, i);
    } else if (cfg.respingo) cfg.respingo(ex, ey + fim + (u - cfg.cai) * per * cfg.chao, (u - cfg.cai) / (1 - cfg.cai), i);
  }
}
export function desenhar(ctx, tipo, t, f, tempo, W, H, px, py, semente, VEL = 24, semRaios = false) {
  if (f <= 0) return;
  const v = vento(tipo, t, f);
  if (tipo === 'tempestade') {
    ctx.fillStyle = `rgba(6,10,26,${0.58 * f})`; ctx.fillRect(0, 0, W, H);
    // chuva: riscos que encolhem rumo ao chão e viram respingo
    queda(Math.floor(230 * f), tempo, W, H, {
      per: 0.45, cai: 0.62, perto: 0.18, desce: 8, rastro: 0.45, vento: v, chao: VEL,
      gota: (x0, y0, x1, y1, k) => {
        // risco em pixels nítidos: mais grosso perto da câmera (começo da queda)
        ctx.fillStyle = k < 0.35 ? 'rgba(225,238,255,.9)' : 'rgba(190,212,255,.75)';
        const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0))), g = k < 0.3 ? 2 : 1;
        for (let s2 = 0; s2 <= n; s2++) ctx.fillRect(Math.round(x0 + (x1 - x0) * s2 / n), Math.round(y0 + (y1 - y0) * s2 / n), g, 1);
      },
      respingo: (x, y, k) => {
        const r = 1 + k * 3; ctx.fillStyle = `rgba(200,225,255,${0.8 * (1 - k)})`;
        ctx.fillRect(Math.round(x - r), Math.round(y), 1, 1); ctx.fillRect(Math.round(x + r), Math.round(y), 1, 1);
        ctx.fillRect(Math.round(x), Math.round(y - r * 0.6), 1, 1); ctx.fillRect(Math.round(x), Math.round(y + r * 0.6), 1, 1);
      },
    });
    // raios: círculo de aviso no chão e depois o golpe (visto de cima: um clarão ramificado)
    for (const r of (semRaios ? [] : raios(tipo, t, semente, f, W, H))) {   // na perseguição os raios são desenhados em 3D
      if (r.aviso) {
        const k = 1 + r.u / AVISO, pisca = Math.floor(tempo * (6 + k * 14)) % 2;
        ctx.strokeStyle = pisca ? 'rgba(255,240,140,.95)' : 'rgba(255,80,90,.8)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(Math.round(r.x) + 0.5, Math.round(r.y) + 0.5, 14 - k * 4, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = `rgba(255,240,140,${0.12 + k * 0.18})`; ctx.fill();
      } else {
        const a = Math.max(0, 1 - r.u / 0.35);
        ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 2;
        for (let b = 0; b < 6; b++) {
          let x = r.x, y = r.y; ctx.beginPath(); ctx.moveTo(x, y);
          const ang = b / 6 * Math.PI * 2 + hash(r.id, b) * 0.8;
          for (let s = 0; s < 5; s++) { x += Math.cos(ang) * 6 + (hash(r.id, b * 9 + s) - 0.5) * 8; y += Math.sin(ang) * 6 + (hash(r.id, b * 7 + s) - 0.5) * 8; ctx.lineTo(x, y); }
          ctx.stroke(); ctx.lineWidth = 1;
        }
        ctx.fillStyle = `rgba(255,255,230,${a})`; ctx.beginPath(); ctx.arc(r.x, r.y, 6 + r.u * 30, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (clarao(tipo, t, semente, f, W, H)) { ctx.fillStyle = 'rgba(235,240,255,.55)'; ctx.fillRect(0, 0, W, H); }
  } else if (tipo === 'areia') {
    // camada perto do chão (rola com o cenário) e camada perto da câmera (rápida e grossa)
    const dir = v >= 0 ? 1 : -1;
    const x = camadaComBuraco(W, H, '#e2a050', 0.62 * f);
    x.fillStyle = 'rgba(250,214,150,.5)';
    for (let i = 0; i < 40; i++) { const y = (hash(i, 5) * H + tempo * VEL) % H, xx = (((hash(i, 8) * W + dir * tempo * 60) % W) + W) % W; x.fillRect(Math.round(xx), Math.round(y), 10 + Math.round(hash(i, 2) * 16), 2); }
    furar(x, px, py, raioVisao(tipo, f));
    ctx.drawImage(buraco, 0, 0);
    ctx.fillStyle = 'rgba(255,225,170,.75)';
    for (let i = 0; i < 60 * f; i++) {
      const y = hash(i, 15) * H, vel = 180 + hash(i, 16) * 200;
      const xx = (((hash(i, 18) * (W + 40) + dir * tempo * vel) % (W + 40)) + (W + 40)) % (W + 40) - 20;
      ctx.fillRect(Math.round(xx), Math.round(y), 3 + Math.round(hash(i, 12) * 5), hash(i, 13) > 0.7 ? 2 : 1);
    }
  } else if (tipo === 'nevasca') {
    const branco = 0.14 + 0.32 * Math.max(0, Math.sin(t * 0.55)) * f;
    ctx.fillStyle = `rgba(235,242,250,${branco + 0.08 * f})`; ctx.fillRect(0, 0, W, H);
    // flocos caindo pra longe (encolhem) e flocos grandes passando perto da câmera
    queda(Math.floor(110 * f), tempo, W, H, {
      per: 2.2, cai: 0.85, perto: 0.12, desce: 4, rastro: 0, vento: v * 4, chao: VEL,
      gota: (x0, y0, x1, y1, k, i) => { const s = k < 0.4 ? 2 : 1; ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(x1 + Math.sin(tempo * 2 + i) * 2), Math.round(y1), s, s); },
      respingo: (x, y, k) => { ctx.fillStyle = `rgba(255,255,255,${0.6 * (1 - k)})`; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); },
    });
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 14 * f; i++) {
      const vel = 140 + hash(i, 21) * 90, y = ((hash(i, 22) * H + tempo * vel) % (H + 10)) - 5;
      const x = (((hash(i, 23) * W + v * tempo * 2 + Math.sin(tempo + i) * 10) % W) + W) % W;
      ctx.fillRect(Math.round(x), Math.round(y), 3, 3);
    }
    // geada nas bordas da tela
    if (!geada || geada.width !== W || geada.height !== H) {
      geada = document.createElement('canvas'); geada.width = W; geada.height = H;
      const g = geada.getContext('2d'), gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.65);
      gr.addColorStop(0, 'rgba(230,242,252,0)'); gr.addColorStop(1, 'rgba(230,242,252,.85)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.fillStyle = '#ffffff'; for (let i = 0; i < 260; i++) { const a = hash(i, 1) * Math.PI * 2, d = 0.42 + hash(i, 2) * 0.12; g.fillRect(Math.round(W / 2 + Math.cos(a) * W * d * 1.15), Math.round(H / 2 + Math.sin(a) * H * d * 1.1), 1, 1); }
    }
    ctx.globalAlpha = f; ctx.drawImage(geada, 0, 0); ctx.globalAlpha = 1;
  } else if (tipo === 'cinzas') {
    // fumaça escura avermelhada fechando a visão + cinza caindo + brasas
    const x = camadaComBuraco(W, H, '#2a1a18', 0.8 * f);
    x.fillStyle = `rgba(120,40,20,${0.25 * f})`; x.fillRect(0, 0, W, H);
    furar(x, px, py, raioVisao(tipo, f));
    ctx.drawImage(buraco, 0, 0);
    queda(Math.floor(120 * f), tempo, W, H, {
      per: 2.4, cai: 0.9, perto: 0.12, desce: 3, rastro: 0, vento: v * 4, chao: VEL,
      gota: (x0, y0, x1, y1, k, i) => { ctx.fillStyle = i % 9 === 0 ? (Math.floor(tempo * 8 + i) % 2 ? '#ffb347' : '#ff6a1a') : '#6a625e'; const s = k < 0.4 ? 2 : 1; ctx.fillRect(Math.round(x1 + Math.sin(tempo * 1.5 + i) * 2), Math.round(y1), s, s); },
    });
  } else if (tipo === 'neblina') {
    const x = camadaComBuraco(W, H, '#c8d2de', 0.94 * f);
    // bancos de névoa baixos (rolam com o chão) e altos (mais rápidos)
    x.fillStyle = `rgba(240,244,248,${0.45 * f})`;
    for (let i = 0; i < 7; i++) x.fillRect(0, ((hash(i, 11) * H + tempo * VEL) % (H + 30)) - 15, W, 5 + i % 3 * 4);
    x.fillStyle = `rgba(255,255,255,${0.3 * f})`;
    for (let i = 0; i < 4; i++) x.fillRect(0, ((hash(i, 13) * H + tempo * 70) % (H + 40)) - 20, W, 10 + i % 2 * 8);
    furar(x, px, py, raioVisao(tipo, f));
    ctx.drawImage(buraco, 0, 0);
  }
}
