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
  solar: { nome: 'TEMPESTADE SOLAR', dica: 'fuja dos círculos: ali vai cair uma descarga!' },
};
export const comRaios = tipo => tipo === 'tempestade' || tipo === 'solar';
export function climaDaEtapa(semente, etapa, tema) {
  if (tema === 5) return 'solar';
  const proprio = ['tempestade', 'areia', 'nevasca', 'tempestade', 'cinzas'][tema] || 'tempestade';
  return hash(semente, etapa * 31) < 0.3 ? 'neblina' : proprio;
}
export function forca(t) {
  if (t < 8) return 0;
  return Math.min(1, (t - 8) / 6) * (0.8 + 0.2 * Math.sin(t * 0.23));
}
// vento em qualquer direção (x, y): a cada ~9-14 s sopra pra outro lado (sorteado pela semente, igual em todos os celulares),
// com a virada suave (o vento amaina antes de mudar) e rajadas por cima. Só depende do relógio da etapa.
const FORCA = { solar: 34, tempestade: 40, areia: 54, nevasca: 20, cinzas: 24 }, TROCA = 11.5;
const quando = (k, s) => (k + 0.5 * (hash(k, s + 5) - 0.5)) * TROCA;
function rumo(k, s) {   // o rumo novo nunca é parecido com o anterior: vira de 70° a 180°
  let a = hash(3, s + 9) * 6.283; for (let i = 1; i <= k; i++) a += (1.2 + hash(i, s + 11) * 1.95) * (hash(i, s + 13) < 0.5 ? 1 : -1);
  const m = 0.72 + 0.28 * hash(k, s + 17); return [Math.cos(a) * m, Math.sin(a) * m];
}
export function vento(tipo, t, f, semente = 0) {
  const F = FORCA[tipo]; if (!F || f <= 0) return [0, 0];
  const s = (semente >>> 0) % 100003; let k = Math.max(0, Math.floor(t / TROCA)); if (t < quando(k, s) && k > 0) k--; else if (t >= quando(k + 1, s)) k++;
  let [x, y] = rumo(k, s); const u = (t - quando(k, s)) / 2.8;
  if (k > 0 && u < 1) { const [x0, y0] = rumo(k - 1, s), e = u * u * (3 - 2 * u); x = x0 + (x - x0) * e; y = y0 + (y - y0) * e; }
  const r = f * F * (0.74 + 0.20 * Math.sin(t * 0.9 + s) + 0.16 * Math.sin(t * 2.3 + s * 2) * Math.sin(t * 0.41));
  return [x * r, y * r * 0.62];   // pra frente e pra trás empurra menos que pros lados
}
// raios: a cada 1,1 s pode cair um. Primeiro aparece o círculo de aviso (1 s), depois o golpe.
const PER_RAIO = 1.1, AVISO = 1.0;
export function raios(tipo, t, semente, f, W, H) {
  if (!comRaios(tipo) || f < 0.35) return [];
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
// quanto o vento já arrastou o ar até agora (vai somando quadro a quadro: assim a mudança de rumo nunca dá salto)
const AR = { x: 0, y: 0, dx: 1, dy: 0, t: 0 };
function soprar(vx, vy, tempo) { const dt = Math.max(0, Math.min(0.1, tempo - AR.t)); AR.t = tempo; AR.x += vx * dt; AR.y += vy * dt; const l = Math.hypot(vx, vy); if (l > 1.5) { AR.dx = vx / l; AR.dy = vy / l; } return l; }
const volta = (v, n) => ((v % n) + n) % n;
// gotas/flocos caindo pra longe da câmera, inclinados pelo vento
function queda(n, tempo, W, H, cfg) {
  const cx = W / 2, cy = H * 0.45;
  for (let i = 0; i < n; i++) {
    const per = cfg.per * (0.8 + hash(i, 5) * 0.4), ciclo = Math.floor((tempo + hash(i, 1) * per) / per), u = ((tempo + hash(i, 1) * per) % per) / per;
    const vx = cfg.vento[0], vy = cfg.vento[1], ar = k => per * cfg.cai * cfg.chao * (k + 5 * (k - k * k / 2));   // o ar fica pra trás; perto da câmera passa mais rápido que o chão
    const sx = hash(i, ciclo * 3 + 1) * (W + 60) - 30 - vx * 0.5, sy = hash(i, ciclo * 3 + 2) * (H + 40) - 10 - per * cfg.cai * cfg.chao * 3.5 - vy * 0.5;
    const em = k => [sx + (cx - sx) * cfg.perto * k + vx * k, sy + (cy - sy) * cfg.perto * k + cfg.desce * k + vy * k + ar(k)];
    if (u < cfg.cai) { const k = u / cfg.cai, [x1, y1] = em(k); let [x0, y0] = em(Math.max(0, k - (cfg.rastro || 0))); const l = Math.hypot(x1 - x0, y1 - y0); if (l > 17) { x0 = x1 - (x1 - x0) * 17 / l; y0 = y1 - (y1 - y0) * 17 / l; } cfg.gota(x0, y0, x1, y1, k, i); }
    else if (cfg.respingo) { const [ex, ey] = em(1); cfg.respingo(ex, ey + (u - cfg.cai) * per * cfg.chao, (u - cfg.cai) / (1 - cfg.cai), i); }
  }
}
const bola = (ctx, x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
// riscos de ventania: seguem o rumo do vento, compridos quando a rajada é forte
function ventania(ctx, W, H, n, cor, vel, comp, larg, sem, forca) { ctx.strokeStyle = cor; ctx.lineCap = 'round'; for (let i = 0; i < n; i++) { const q = vel * (0.7 + hash(i, sem) * 0.7), x = volta(hash(i, sem + 1) * (W + 60) + AR.x * q, W + 60) - 30, y = volta(hash(i, sem + 2) * (H + 60) + AR.y * q / 0.62, H + 60) - 30, l = comp * (0.4 + hash(i, sem + 3) * 0.8) * forca; ctx.lineWidth = larg * (0.6 + hash(i, sem + 4) * 0.7); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - AR.dx * l, y - AR.dy * l / 0.62 * 0.8); ctx.stroke(); } }
export function desenhar(ctx, tipo, t, f, tempo, W, H, px, py, semente, VEL = 24, semRaios = false) {
  if (f <= 0) return;
  const v = vento(tipo, t, f, semente), sopro = soprar(v[0], v[1], tempo);
  if (comRaios(tipo)) {
    const sol = tipo === 'solar'; if (!sol) { ctx.fillStyle = `rgba(6,10,26,${0.52 * f})`; ctx.fillRect(0, 0, W, H); } else { ctx.globalCompositeOperation = 'lighter'; const g = ctx.createLinearGradient(0, 0, W, H * 0.6); g.addColorStop(0, `rgba(255,150,60,${0.20 * f})`); g.addColorStop(1, 'rgba(255,90,40,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ventania(ctx, W, H, Math.floor(46 * f), 'rgba(255,190,110,.55)', 5, 26, 0.8, 43, Math.max(0.5, Math.min(1.4, sopro / 24))); ctx.globalCompositeOperation = 'source-over'; }
    // chuva: riscos que encolhem rumo ao chão, deitam pro lado do vento e viram respingo
    ctx.lineCap = 'round';
    if (!sol) queda(Math.floor(210 * f), tempo, W, H, {
      per: 0.45, cai: 0.62, perto: 0.18, desce: 8, rastro: 0.42, vento: [v[0] * 0.95, v[1] * 0.95], chao: VEL,
      gota: (x0, y0, x1, y1, k) => { ctx.strokeStyle = k < 0.35 ? 'rgba(225,238,255,.80)' : 'rgba(190,212,255,.55)'; ctx.lineWidth = 1.15 - k * 0.7; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); },
      respingo: (x, y, k) => { ctx.strokeStyle = `rgba(200,225,255,${0.55 * (1 - k)})`; ctx.lineWidth = 0.4; ctx.beginPath(); ctx.ellipse(x, y, 0.6 + k * 2.2, 0.4 + k * 1.4, 0, 0, 7); ctx.stroke(); },
    });
    if (sopro > 12 && !sol) ventania(ctx, W, H, 14, `rgba(205,222,255,${0.20 * f})`, 6, 34, 0.8, 41, Math.min(1.2, sopro / 28));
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
    // poeira perto do chão e riscos de areia perto da câmera, todos correndo pro lado que o vento sopra
    const x = camadaComBuraco(W, H, '#e2a050', 0.62 * f), F = Math.max(0.3, Math.min(1.3, sopro / 34));
    ventania(x, W, H, 46, 'rgba(250,214,150,.42)', 1.6, 34, 2.4, 51, F);
    furar(x, px, py, raioVisao(tipo, f));
    ctx.drawImage(buraco, 0, 0);
    ventania(ctx, W, H, Math.floor(64 * f), 'rgba(255,228,176,.72)', 5.2, 13, 0.9, 61, F);
  } else if (tipo === 'nevasca') {
    const branco = 0.14 + 0.32 * Math.max(0, Math.sin(t * 0.55)) * f;
    ctx.fillStyle = `rgba(235,242,250,${branco + 0.08 * f})`; ctx.fillRect(0, 0, W, H);
    // flocos caindo pra longe (encolhem) e flocos grandes passando perto da câmera
    queda(Math.floor(110 * f), tempo, W, H, {
      per: 2.2, cai: 0.85, perto: 0.12, desce: 4, rastro: 0, vento: [v[0] * 3.4, v[1] * 3.4], chao: VEL,
      gota: (x0, y0, x1, y1, k, i) => { ctx.fillStyle = '#ffffff'; bola(ctx, x1 + Math.sin(tempo * 2 + i) * 2, y1, 1.15 - k * 0.65); },
    });
    // flocos grandes perto da câmera: passam pra trás e são levados pelo vento
    ctx.fillStyle = 'rgba(255,255,255,.88)';
    for (let i = 0; i < 16 * f; i++) bola(ctx, volta(hash(i, 23) * (W + 20) + AR.x * 7 + Math.sin(tempo + i) * 8, W + 20) - 10, volta(hash(i, 22) * (H + 20) + AR.y * 9 + tempo * (110 + hash(i, 21) * 80), H + 20) - 10, 1.3 + hash(i, 24) * 0.7);
    if (sopro > 5) ventania(ctx, W, H, 18, `rgba(255,255,255,${0.30 * f})`, 9, 26, 1.1, 71, Math.min(1.2, sopro / 14));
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
      per: 2.4, cai: 0.9, perto: 0.12, desce: 3, rastro: 0, vento: [v[0] * 3.4, v[1] * 3.4], chao: VEL,
      gota: (x0, y0, x1, y1, k, i) => { ctx.fillStyle = i % 9 === 0 ? (Math.floor(tempo * 8 + i) % 2 ? '#ffb347' : '#ff6a1a') : '#6a625e'; bola(ctx, x1 + Math.sin(tempo * 1.5 + i) * 2, y1, 1.2 - k * 0.6); },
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
