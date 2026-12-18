// Cena do porta-aviões (entre as etapas e no hangar do menu), em pixel art 320 x 200.
// A câmera está em cima do convés, olhando pra proa: o convés some em perspectiva rumo ao pôr do sol.

export const PW = 320, PH = 200;
const VPX = 172, VPY = 92;          // ponto de fuga (horizonte)
const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16);
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function tela(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; }

// projeção: (x lateral, z profundidade >= 1) -> tela
const px = (xm, z) => VPX + xm / z;
const py = z => VPY + (PH - VPY) / z;

let FUNDO = null;
// céu + mar + convés parados (desenhados uma vez)
function fundo() {
  if (FUNDO) return FUNDO;
  const [c, x] = tela(PW, PH);
  const id = x.createImageData(PW, PH), d = id.data;
  const ceu = ['#0b1226', '#152043', '#26305e', '#4a3f6e', '#8a4a5c', '#d8613a', '#ff8a3d', '#ffc06a'].map(rgb);
  const mar = ['#2a3f7a', '#1d3168', '#152657', '#0f1d47', '#0b1638'].map(rgb);
  const grad = (cs, t) => { t = Math.max(0, Math.min(cs.length - 1.001, t)); const i = Math.floor(t), f = t - i; return cs[i].map((v, k) => v + (cs[i + 1][k] - v) * f); };
  for (let j = 0; j < PH; j++) for (let i = 0; i < PW; i++) {
    const p = (j * PW + i) * 4;
    const cc = j < VPY ? grad(ceu, Math.pow(j / VPY, 1.6) * (ceu.length - 1)) : grad(mar, Math.pow((j - VPY) / (PH - VPY), 0.7) * (mar.length - 1));
    d[p] = cc[0]; d[p + 1] = cc[1]; d[p + 2] = cc[2]; d[p + 3] = 255;
  }
  x.putImageData(id, 0, 0);
  // sol se pondo à esquerda, com faixas
  const sx = 58, sy = VPY;
  for (let j = -22; j <= 0; j++) for (let i = -22; i <= 22; i++) {
    if (i * i + j * j > 22 * 22) continue;
    const yy = sy + j;
    if (j > -9 && ((-j) % 4 === 0 || (-j) % 4 === 1 && j > -4)) continue; // faixas
    x.fillStyle = j < -14 ? '#fff2b0' : j < -7 ? '#ffd27a' : '#ffad4f';
    x.fillRect(sx + i, yy, 1, 1);
  }
  // navios de escolta no horizonte
  x.fillStyle = '#1a2040';
  [[22, 6], [112, 4]].forEach(([nx, w]) => { x.fillRect(nx, VPY - 2, w * 3, 2); x.fillRect(nx + w, VPY - 4, w, 2); x.fillRect(nx + w + 1, VPY - 6, 1, 2); });
  // convés em perspectiva
  const zFim = 7.5, meia = 150;
  for (let j = Math.ceil(py(zFim)); j < PH; j++) {
    const z = (PH - VPY) / (j - VPY);
    const xa = px(-meia, z), xb = px(meia * 1.15, z);
    for (let i = Math.max(0, Math.floor(xa)); i < Math.min(PW, Math.ceil(xb)); i++) {
      const xm = (i - VPX) * z;
      const borda = Math.abs(xm + meia) < 5 * z ** 0.3 || Math.abs(xm - meia * 1.15) < 5 * z ** 0.3;
      let cor = (z > 4 ? '#3b414f' : z > 2 ? '#454c5c' : '#4f5668');
      if (hash(Math.floor(xm / 18), Math.floor(z * 6)) > 0.93 && z < 5) cor = '#3d4352'; // marcas de pneu
      if (borda) cor = '#2b2f3a';
      x.fillStyle = cor; x.fillRect(i, j, 1, 1);
    }
  }
  // proa (fim do convés)
  const yp = Math.round(py(zFim));
  x.fillStyle = '#e8eef5'; x.fillRect(Math.round(px(-meia, zFim)), yp, Math.round(px(meia * 1.15, zFim) - px(-meia, zFim)), 1);
  // faixa central tracejada amarela e linhas brancas de pouso
  const linha = (xm, z0, z1, cor, w = 1.6) => {
    for (let z = z0; z < z1; z += 0.01) { const X = px(xm, z), Y = py(z); x.fillStyle = cor; x.fillRect(Math.round(X - w / z), Math.round(Y), Math.max(1, Math.round(2 * w / z)), 1); }
  };
  for (let k = 0; k < 14; k++) { const z0 = 1 + k * 0.5; linha(-10, z0, z0 + 0.22, '#f2c21b', 2.6); }
  linha(-meia + 14, 1, zFim, '#e8eef5', 1.4); linha(meia * 1.15 - 14, 1, zFim, '#e8eef5', 1.4);
  // pista de catapulta
  linha(-60, 1.2, zFim, '#2f3542', 3);
  // círculo de pouso de helicóptero perto da ilha
  for (let t = 0; t < 360; t += 2) { const z = 2.0 + Math.sin(t * Math.PI / 180) * 0.12, xm = 110 + Math.cos(t * Math.PI / 180) * 20; x.fillStyle = '#c9cfd8'; x.fillRect(Math.round(px(xm, z)), Math.round(py(z)), 1, 1); }
  FUNDO = c;
  return c;
}

// ilha de comando (prédio do porta-aviões) com perspectiva
function ilha(ctx, tempo) {
  const z0 = 2.3, z1 = 3.6, xm = 168, alt = 120;
  const xa = px(xm, z0), xb = px(xm + 36, z0), ya = py(z0);
  const xc = px(xm, z1), yc = py(z1);
  const topo0 = ya - alt / z0, topo1 = yc - alt / z1;
  // lateral (some em perspectiva)
  ctx.fillStyle = '#2f3542';
  ctx.beginPath(); ctx.moveTo(xa, ya); ctx.lineTo(xc, yc); ctx.lineTo(xc, topo1); ctx.lineTo(xa, topo0); ctx.closePath(); ctx.fill();
  // frente
  ctx.fillStyle = '#4a5060'; ctx.fillRect(Math.round(xa), Math.round(topo0), Math.round(xb - xa), Math.round(ya - topo0));
  ctx.fillStyle = '#5b6474'; ctx.fillRect(Math.round(xa), Math.round(topo0), Math.round(xb - xa), 2);
  // janelas acesas
  for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) {
    const on = hash(r * 7 + k, Math.floor(tempo / 3)) > 0.25;
    ctx.fillStyle = on ? '#ffc06a' : '#1d2230';
    ctx.fillRect(Math.round(xa + 3 + k * 4), Math.round(topo0 + 6 + r * 9), 2, 3);
  }
  ctx.fillStyle = '#1d2230'; ctx.fillRect(Math.round(xa + 2), Math.round(topo0 + 2), Math.round(xb - xa - 4), 3);
  ctx.fillStyle = '#7fe3ff'; ctx.fillRect(Math.round(xa + 3), Math.round(topo0 + 3), Math.round(xb - xa - 6), 1);
  // mastro, radar girando e luz piscando
  const mx = Math.round((xa + xb) / 2), mt = Math.round(topo0);
  ctx.fillStyle = '#2b2f3a'; ctx.fillRect(mx, mt - 22, 1, 22); ctx.fillRect(mx - 4, mt - 14, 9, 1);
  const r = Math.cos(tempo * 2.2) * 7;
  ctx.fillStyle = '#c9cfd8'; ctx.fillRect(Math.round(mx - Math.abs(r)), mt - 18, Math.max(1, Math.round(Math.abs(r) * 2)), 2);
  if (Math.floor(tempo * 1.5) % 2) { ctx.fillStyle = '#ff3b6b'; ctx.fillRect(mx, mt - 24, 1, 2); }
  // bandeirinha
  ctx.fillStyle = '#ff6a1a'; ctx.fillRect(mx + 1, mt - 22 + (Math.floor(tempo * 4) % 2), 4, 2);
}

// sprite visto "deitado" no convés (achatado pela perspectiva)
function noConves(ctx, img, xc, yc, sx, sy) {
  const iw = img.lw || img.width, ih = img.lh || img.height; ctx.drawImage(img, Math.round(xc - iw * sx / 2), Math.round(yc - ih * sy / 2), iw * sx, ih * sy);
}

// opts: { kit: avião do jogador, sombra, piloto: {quadros, deLado}, quadro, amigos: [{kit, piloto}] }
export function desenhar(ctx, tempo, opts) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(fundo(), 0, 0);
  // reflexo do sol no mar, tremendo
  for (let j = VPY + 1; j < PH; j += 2) {
    const z = (j - VPY) / (PH - VPY);
    if (z > 0.75) break;
    const w = 4 + z * 26, xo = 58 + Math.sin(tempo * 3 + j) * 2;
    if (hash(j, Math.floor(tempo * 6)) < 0.25) continue;
    ctx.fillStyle = j < VPY + 12 ? '#ffd27a' : '#ff8a3d';
    ctx.fillRect(Math.round(xo - w / 2 + (hash(j, 9) - 0.5) * 8), j, Math.round(w * (0.4 + hash(j, Math.floor(tempo * 4)) * 0.6)), 1);
  }
  // brilhinhos no mar e ondas
  for (let i = 0; i < 40; i++) {
    const j = VPY + 3 + Math.floor(hash(i, 1) * 100), x0 = Math.floor(hash(i, 2) * 150);
    if (hash(i, Math.floor(tempo * 3)) > 0.6) { ctx.fillStyle = '#9fc4ff'; ctx.fillRect(x0, j, 2 + Math.floor((j - VPY) / 25), 1); }
  }
  // nuvens fininhas com a borda iluminada
  for (let k = 0; k < 5; k++) {
    const w = 30 + hash(k, 4) * 40, y = 18 + hash(k, 5) * 48, x0 = ((hash(k, 6) * PW + tempo * (2 + k)) % (PW + w)) - w;
    ctx.fillStyle = '#3a2f52'; ctx.fillRect(Math.round(x0), Math.round(y), Math.round(w), 2);
    ctx.fillRect(Math.round(x0 + w * 0.2), Math.round(y - 2), Math.round(w * 0.45), 2);
    ctx.fillStyle = '#ff8a3d'; ctx.fillRect(Math.round(x0 + 2), Math.round(y + 2), Math.round(w - 6), 1);
  }
  // gaivotas
  for (let k = 0; k < 3; k++) {
    const x0 = ((tempo * (14 + k * 5) + k * 110) % (PW + 40)) - 20, y = 30 + k * 14 + Math.sin(tempo * 2 + k) * 4, a = Math.floor(tempo * 6 + k) % 2;
    ctx.fillStyle = '#14161c'; ctx.fillRect(Math.round(x0 - 3), Math.round(y - a), 3, 1); ctx.fillRect(Math.round(x0 + 1), Math.round(y - a), 3, 1); ctx.fillRect(Math.round(x0), Math.round(y), 1, 1);
  }
  ilha(ctx, tempo);
  // aviões dos amigos estacionados mais longe (com pilotinho do lado)
  (opts.amigos || []).slice(0, 3).forEach((a, i) => {
    const z = [1.9, 2.9, 3.4][i], xm = [75, -125, 55][i];
    const X = px(xm, z), Y = py(z);
    if (!(opts.n3 && opts.n3(ctx, a.kit, X, Y, 58, i))) { ctx.globalAlpha = 0.35; noConves(ctx, a.kit.sombra, X + 3, Y + 3, 2, 1.5); ctx.globalAlpha = 1;
    noConves(ctx, a.kit.img, X, Y, 2, 1.5); }
    if (a.piloto) { const q = a.piloto.quadros[a.quadro || 0], f = q.width >= 60 ? 0.5 : 0.75, w = Math.round(q.width * f), h = Math.round(q.height * f); ctx.drawImage(q, Math.round(X + (a.kit.img.lw || a.kit.img.width) + 2), Math.round(Y + 6 - h), w, h); }
  });
  // tripulação no convés (coletes amarelos, acenando)
  [[30, 2.2], [-120, 2.9], [120, 1.9]].forEach(([xm, z], i) => {
    const X = Math.round(px(xm, z)), Y = Math.round(py(z)), a = Math.floor(tempo * 3 + i) % 2;
    ctx.fillStyle = '#14161c'; ctx.fillRect(X - 1, Y - 8, 3, 8);
    ctx.fillStyle = i === 1 ? '#e8344e' : '#f2c21b'; ctx.fillRect(X - 1, Y - 6, 3, 3);
    ctx.fillStyle = '#f2c29b'; ctx.fillRect(X, Y - 8, 1, 1);
    ctx.fillStyle = '#ffb347'; ctx.fillRect(X + 2, Y - 9 + a, 1, 3); ctx.fillRect(X - 2, Y - 6 - a, 1, 3);
  });
  // vapor da catapulta
  for (let k = 0; k < 8; k++) {
    const vida = (tempo * 0.6 + k / 8) % 1, z = 1.25 + k * 0.08;
    const X = px(-60, z) + Math.sin(k + tempo) * 3, Y = py(z) - vida * 18;
    ctx.globalAlpha = (1 - vida) * 0.5; ctx.fillStyle = '#e8eef5'; ctx.fillRect(Math.round(X), Math.round(Y), 2 + Math.round(vida * 4), 2); ctx.globalAlpha = 1;
  }
  // o avião do jogador no convés
  if (opts.kit) {
    const z = 1.55, X = px(-60, z), Y = py(z) - 4;
    if (!(opts.n3 && opts.n3(ctx, opts.kit, X, Y, 96, -1))) { ctx.globalAlpha = 0.4; noConves(ctx, opts.kit.sombra, X + 6, Y + 5, 3, 2); ctx.globalAlpha = 1;
    noConves(ctx, opts.kit.img, X, Y, 3, 2); }
    // luzinha da cabine e do motor
    if (Math.floor(tempo * 2) % 2) { ctx.fillStyle = '#ff3b6b'; ctx.fillRect(Math.round(X - (opts.kit.img.lw || opts.kit.img.width) * 1.5), Math.round(Y), 2, 1); ctx.fillStyle = '#7dff8a'; ctx.fillRect(Math.round(X + (opts.kit.img.lw || opts.kit.img.width) * 1.5 - 2), Math.round(Y), 2, 1); }
  }
  // luzes nas bordas do convés, piscando em sequência rumo à proa
  for (let k = 0; k < 12; k++) {
    const z = 1.1 + k * 0.55, on = (Math.floor(tempo * 6) - k) % 6 === 0;
    ctx.fillStyle = on ? '#fff08a' : '#8a6a2a';
    [-150, 172].forEach(xm => ctx.fillRect(Math.round(px(xm, z)), Math.round(py(z)) - 1, k < 3 ? 2 : 1, 1));
  }
  // o piloto, em primeiro plano
  if (opts.piloto) {
    const q = opts.piloto.quadros[opts.quadro || 0];
    const s = q.width >= 60 ? 1 : 2, X = 64, Y = PH - 6; // os desenhos do PixelLab já vêm grandes
    const resp = Math.round(Math.sin(tempo * 2.4) * 0.6 + 0.4); // respirando
    ctx.globalAlpha = 0.35; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(X, Y + 1, q.width * 0.8, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    ctx.drawImage(q, Math.round(X - q.width * s / 2), Math.round(Y - q.height * s + resp), q.width * s, q.height * s - resp);
  }
}
