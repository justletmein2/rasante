// Pilotos em pixel art, um pra cada tipo de boneco, com as cores do boneco da pessoa.
// Pessoa, alien e robô: de frente, de macacão. Gato e cachorros: de lado, de quatro patas, com gorro de
// aviador, óculos, cachecol e coletinho. Passarinho: de lado, em pé. Drácula (morcego): de frente,
// com as asas fechadas feito capa.
// Cada piloto tem 3 quadros: 0 normal, 1 piscando, 2 mexendo (aceno, rabinho, cachecol, capa).

const K = '#14161c';
const MACACAO = '#f07a2a', MACACAO_ESC = '#c65a17', CINTO = '#1d2742';
const COURO = '#7a4a2a', COURO_CL = '#a8683a', LENTE = '#7fe3ff', ARMACAO = '#2b2f3a', CACHECOL = '#f3ead8', CACHECOL_SOM = '#d6cbb6';
const BOTA = '#2b2f3a', LUVA = '#3a2a20';

const PELE = { p1: '#ffe0c7', p2: '#f6c7a1', p3: '#e0a47a', p4: '#c07f55', p5: '#8d5a3b', p6: '#5e3a27', verde: '#9be37a', azul: '#7cc8ff' };
const CABELO = { preto: '#2a1f1a', castanho: '#6b3f22', loiro: '#f2c94c', ruivo: '#d9622b', grisalho: '#c9c9d4', rosa: '#ff7eb6', azulc: '#36b6ff', verdec: '#2fd47a', roxo: '#8f6bff', arcoiris: '#ff7eb6' };
const CABELO_LONGO = ['longo', 'rabo', 'chiquinha', 'trancas', 'dreads', 'ladolongo', 'meiolongo', 'ondulado', 'cacheado', 'blackpower', 'chanel', 'repicado'];
const ALIEN = { verde: '#8ee36b', azul: '#79c7ff', roxo: '#b28cff', rosa: '#ff9fd0', laranja: '#ffb05c', prata: '#c9d1de', neon: '#4dff7a', galaxia: '#2c2f6e', dourado: '#e8b923' };
const ROBO = { prata: '#c9d1de', azul: '#7fb8e6', vermelho: '#f0727a', amarelo: '#ffd35c', verde: '#7fdc9a', rosa: '#ffadd6', preto: '#3b3f4f', cobre: '#d08a5a', dourado: '#e8b923' };
const GATOS = {
  laranja: { base: '#f4a259', claro: '#fde3c4' }, cinza: { base: '#a3a8b6', claro: '#e6e8ee' }, preto: { base: '#2f2b3a', claro: '#4a4558' },
  branco: { base: '#fbfaf7', claro: '#ffffff' }, frajola: { base: '#2f2b3a', claro: '#fbfaf7', frajola: true },
  siames: { base: '#f3e6d2', claro: '#fbf3e6', ponta: '#5a4033' }, rajado: { base: '#c9a27a', claro: '#f1e2cf', listras: '#7d5b3d' },
  tricolor: { base: '#fbfaf7', claro: '#ffffff', manchas: true }, rosa: { base: '#ffb3d1', claro: '#ffe3ef' }, lilas: { base: '#c4b0ff', claro: '#ece5ff' },
  galaxia: { base: '#26305e', claro: '#3d4a8a', estrelas: true }, dourado: { base: '#e8b923', claro: '#fff1b3' },
};
const AVES = {
  sanhaco: { cabeca: '#a9bfd0', corpo: '#9db4c6', asa: '#4f8fb8', barriga: '#c9d7e2' },
  maritaca: { cabeca: '#5bbd4a', corpo: '#4caf50', asa: '#2e8b3e', barriga: '#93d66e', anel: '#f3efe0' },
  sabia: { cabeca: '#8b7860', corpo: '#8b7860', asa: '#6e5c47', barriga: '#e08a3c', anel: '#f2c14e' },
};

function escurecer(h, k = 0.78) { const n = parseInt(h.slice(1), 16); const f = v => Math.round(v * k).toString(16).padStart(2, '0'); return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255); }
function tela(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; }
const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// pincel com formas simples
function pincel(x) {
  return {
    r(cor, X, Y, W = 1, H = 1) { x.fillStyle = cor; x.fillRect(X, Y, W, H); },
    elip(cor, cx, cy, rx, ry) { x.fillStyle = cor; for (let j = Math.floor(cy - ry); j <= Math.ceil(cy + ry); j++) for (let i = Math.floor(cx - rx); i <= Math.ceil(cx + rx); i++) if (((i - cx) / rx) ** 2 + ((j - cy) / ry) ** 2 <= 1) x.fillRect(i, j, 1, 1); },
    tri(cor, pts) { x.fillStyle = cor; x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(p => x.lineTo(p[0], p[1])); x.closePath(); x.fill(); },
  };
}
// contorno escuro de 1 pixel em volta de tudo (estilo adesivo, combina com o jogo)
function contornar(c) {
  const x = c.getContext('2d'), w = c.width, h = c.height;
  const id = x.getImageData(0, 0, w, h), d = id.data, op = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) op[i] = d[i * 4 + 3] > 100 ? 1 : 0;
  for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 0 && d[i * 4 + 3] <= 100) d[i * 4 + 3] = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const p = j * w + i; if (op[p]) continue;
    if ((i > 0 && op[p - 1]) || (i < w - 1 && op[p + 1]) || (j > 0 && op[p - w]) || (j < h - 1 && op[p + w])) { d[p * 4] = 20; d[p * 4 + 1] = 22; d[p * 4 + 2] = 28; d[p * 4 + 3] = 255; }
  }
  x.putImageData(id, 0, 0);
  return c;
}

// ---------- gorro de aviador + óculos (cabeça redonda de frente) ----------
function gorroFrente(P, cx, topo, larg, orelhas = true) {
  const l = Math.floor(larg / 2);
  P.elip(COURO, cx, topo + 4, l + 0.5, 4.5);
  P.r(COURO, cx - l, topo + 4, larg + 1, 3);
  P.r(COURO_CL, cx - l + 2, topo + 1, 3, 1);
  if (orelhas) { P.r(COURO, cx - l - 1, topo + 6, 2, 5); P.r(COURO, cx + l, topo + 6, 2, 5); }
  // óculos na testa
  P.r(ARMACAO, cx - l + 1, topo + 5, larg - 1, 1);
  [cx - 3, cx + 2].forEach(gx => { P.r(ARMACAO, gx - 1, topo + 4, 4, 3); P.r(LENTE, gx, topo + 5, 2, 1); P.r('#ffffff', gx, topo + 5, 1, 1); });
}

// ---------- humanoides (pessoa, alien, robô) ----------
function humano(look, f, tipo) {
  const [c, x] = tela(32, 41), P = pincel(x);
  x.translate(0, 5); // espaço em cima pras antenas do alien
  const cx = 16;
  let pele = PELE[look.pele] || PELE.p2;
  if (tipo === 'alien') pele = ALIEN[look.corAlien] || ALIEN.verde;
  if (tipo === 'robo') pele = ROBO[look.corRobo] || ROBO.prata;
  // pernas e botas
  P.r(MACACAO, 12, 27, 3, 5); P.r(MACACAO, 17, 27, 3, 5); P.r(MACACAO_ESC, 14, 27, 1, 5);
  P.r(BOTA, 11, 32, 4, 3); P.r(BOTA, 17, 32, 4, 3);
  // tronco
  P.r(MACACAO, 10, 17, 12, 11); P.r(MACACAO_ESC, 15, 18, 1, 9);
  P.r(CINTO, 10, 25, 12, 1); P.r('#ffd35c', 15, 25, 2, 1);
  P.tri(CINTO, [[10, 17], [12, 17], [16, 24], [15, 25]]); P.tri(CINTO, [[22, 17], [20, 17], [16, 24], [17, 25]]);
  P.r('#2f9bff', 18, 19, 2, 2); // remendo no peito
  // braços (quadro 2: acenando)
  P.r(MACACAO, 8, 18, 2, 7); P.r(LUVA, 8, 25, 2, 2);
  if (f === 2) { P.r(MACACAO, 22, 11, 2, 8); P.r(LUVA, 22, 9, 2, 2); }
  else { P.r(MACACAO, 22, 18, 2, 7); P.r(LUVA, 22, 25, 2, 2); }
  // cachecol
  P.r(CACHECOL, 11, 15, 10, 3); P.r(CACHECOL_SOM, 11, 17, 10, 1);
  if (f === 2) { P.r(CACHECOL, 21, 15, 5, 2); P.r(CACHECOL, 25, 14, 3, 2); }
  else { P.r(CACHECOL, 21, 16, 4, 2); P.r(CACHECOL, 24, 17, 3, 2); }
  // cabelo comprido aparecendo por baixo do gorro
  if (tipo === 'pessoa' && CABELO_LONGO.includes(look.cabelo)) {
    const ch = CABELO[look.corCabelo] || CABELO.castanho;
    P.r(ch, 9, 9, 2, 9); P.r(ch, 21, 9, 2, 9);
  }
  // cabeça
  if (tipo === 'robo') {
    P.r(pele, 10, 4, 12, 11); P.r('#ffffff', 11, 5, 3, 1);
    P.r(K, 11, 9, 10, 3); P.r(LENTE, 12, 10, 8, 1); P.r('#ffffff', f === 1 ? 19 : 13, 10, 1, 1);
    P.r(K, 13, 13, 6, 1); P.r(pele, 14, 13, 1, 1); P.r(pele, 17, 13, 1, 1);
    P.r(ARMACAO, 9, 7, 1, 3); P.r(ARMACAO, 22, 7, 1, 3); // parafusos
    gorroFrente(P, cx, -3, 12, false);
  } else {
    const largo = tipo === 'alien' ? 7.5 : 6.5;
    P.elip(pele, cx - 0.5, 10, largo, 6);
    // olhos
    const olhos = tipo === 'alien' ? (look.modeloAlien === 'ciclope' ? [cx - 1] : look.modeloAlien === 'tresolhos' ? [cx - 5, cx - 1, cx + 3] : [cx - 5, cx + 3]) : [cx - 4, cx + 2];
    olhos.forEach(ox => {
      if (f === 1) P.r(K, ox, 12, 2, 1);
      else if (tipo === 'alien') { P.r(K, ox, 10, 2, 3); P.r('#ffffff', ox, 10, 1, 1); }
      else { P.r(K, ox, 11, 2, 2); P.r('#ffffff', ox, 11, 1, 1); }
    });
    P.r(K, cx - 2, 14, 3, 1); P.r(K, cx - 3, 13, 1, 1); P.r(K, cx + 1, 13, 1, 1); // sorriso
    if (tipo === 'pessoa') { P.r('#ff9a9a', cx - 6, 13, 2, 1); P.r('#ff9a9a', cx + 4, 13, 2, 1); }
    if (tipo === 'alien' && (look.modeloAlien === 'antenas' || !look.modeloAlien)) { P.r(K, cx - 5, -3, 1, 4); P.r(K, cx + 4, -3, 1, 4); P.r('#ff6bd5', cx - 6, -5, 2, 2); P.r('#ff6bd5', cx + 4, -5, 2, 2); }
    gorroFrente(P, cx, -2, tipo === 'alien' ? 15 : 13, true);
    if (tipo === 'pessoa' && look.cabelo !== 'careca' && look.cabelo !== 'raspado') {
      const ch = CABELO[look.corCabelo] || CABELO.castanho;
      P.r(ch, cx - 6, 7, 4, 1); P.r(ch, cx + 2, 7, 4, 1); P.r(ch, cx - 6, 8, 2, 1); // franjinha saindo do gorro
    }
  }
  return contornar(c);
}

// ---------- quadrúpedes (gato, caramelo, maltês), de lado olhando pra direita ----------
function quadrupede(look, f, tipo) {
  const [c, x] = tela(44, 32), P = pincel(x);
  let base, claro, esc, g = {};
  if (tipo === 'gato') { g = GATOS[look.pelagem] || GATOS.laranja; base = g.base; claro = g.claro; esc = g.ponta || g.listras || base; }
  else if (tipo === 'caramelo') { base = '#d99a4e'; claro = '#f6d7a7'; esc = '#a8682c'; }
  else { base = '#fbf8f2'; claro = '#ffffff'; esc = '#e6dccd'; }
  const pata = g.frajola ? '#fbfaf7' : (g.ponta || claro);
  // rabo (atrás do corpo)
  if (tipo === 'gato') {
    const s = f === 2 ? 2 : 0;
    P.r(g.ponta || base, 8, 20, 3, 2); P.r(g.ponta || base, 6, 15, 3, 6); P.r(g.ponta || base, 5 + s, 9, 3, 7); P.r(g.ponta || base, 6 + s, 7, 3, 3);
  } else if (tipo === 'caramelo') {
    if (f === 2) { P.r(base, 8, 15, 3, 3); P.r(base, 6, 11, 3, 5); } else { P.r(base, 7, 17, 3, 3); P.r(base, 4, 14, 4, 3); }
  } else { P.elip(base, 8, 15, 4, 3.5); P.r(esc, 6, 16, 3, 1); }
  // patas de trás e da frente (as de longe um pouco mais escuras)
  const longe = tipo === 'gato' ? (g.ponta || escurecer(base)) : esc;
  [12, 27].forEach(px => P.r(longe, px + 2, 22, 3, 7));
  [[11], [26]].forEach(([px]) => { P.r(base, px, 22, 3, 7); P.r(pata, px, 28, 4, 2); });
  // corpo
  P.elip(base, 19, 20, 11, 5.5);
  P.elip(claro, 21, 23, 7, 2.5);
  if (g.frajola) P.elip('#fbfaf7', 27, 21, 3, 3);
  if (g.listras) for (let i = 12; i < 28; i += 3) P.r(g.listras, i, 15, 1, 4);
  if (g.manchas) { P.elip('#f0a050', 14, 18, 3, 2); P.elip('#3a3340', 22, 17, 2.5, 2); }
  if (g.estrelas) for (let i = 0; i < 6; i++) P.r('#ffffff', 10 + Math.floor(hash(i, 3) * 18), 16 + Math.floor(hash(i, 7) * 7), 1, 1);
  // coletinho de piloto nas costas
  P.r(MACACAO, 13, 14, 12, 5); P.r(MACACAO_ESC, 13, 18, 12, 1); P.r(CINTO, 18, 14, 2, 6); P.r('#ffd35c', 18, 18, 2, 1);
  // cabeça
  const hx = 32, hy = 12;
  P.elip(base, hx, hy, 6.5, 6);
  if (g.ponta) P.elip(g.ponta, hx + 2, hy + 2, 3.5, 3);
  // orelhas
  if (tipo === 'gato') {
    P.tri(g.ponta || base, [[hx - 5, hy - 3], [hx - 4, hy - 10], [hx - 1, hy - 5]]);
    P.tri(g.ponta || base, [[hx + 1, hy - 5], [hx + 4, hy - 10], [hx + 5, hy - 3]]);
    P.r('#ff9ac8', hx + 3, hy - 7, 1, 2);
  } else if (tipo === 'caramelo') {
    P.tri(esc, [[hx - 5, hy - 4], [hx - 1, hy - 6], [hx - 6, hy + 3]]);
  }
  // focinho, nariz, olho, boca
  if (tipo === 'gato') { P.r(claro, hx + 3, hy + 1, 4, 3); P.r('#ff7aa8', hx + 6, hy + 1, 1, 1); P.r(K, hx + 5, hy + 3, 2, 1); }
  else { P.elip(claro, hx + 5, hy + 2, 3.5, 2.5); P.r(K, hx + 8, hy, 2, 2); P.r(K, hx + 5, hy + 4, 3, 1); if (f === 2) P.r('#ff7aa8', hx + 6, hy + 5, 2, 2); }
  if (f === 1) P.r(K, hx + 1, hy + 1, 3, 1); else { P.r(K, hx + 1, hy - 1, 2, 3); P.r('#ffffff', hx + 1, hy - 1, 1, 1); }
  // gorro de couro (orelhas do gato saem por cima)
  P.elip(COURO, hx - 0.5, hy - 4, 5.5, 3);
  P.r(COURO_CL, hx - 3, hy - 6, 3, 1);
  if (tipo === 'gato') { P.tri(g.ponta || base, [[hx - 5, hy - 5], [hx - 4, hy - 10], [hx - 2, hy - 6]]); P.tri(g.ponta || base, [[hx + 2, hy - 6], [hx + 4, hy - 10], [hx + 5, hy - 5]]); P.r('#ff9ac8', hx + 3, hy - 7, 1, 2); }
  P.r(COURO, hx - 5, hy - 3, 2, 5); // tira da orelha
  // óculos na testa
  P.r(ARMACAO, hx - 2, hy - 3, 7, 1); P.r(ARMACAO, hx + 2, hy - 4, 4, 3); P.r(LENTE, hx + 3, hy - 3, 2, 1); P.r('#ffffff', hx + 3, hy - 3, 1, 1);
  // orelhas compridas da maltesinha (por cima do gorro, caindo)
  if (tipo === 'maltes') {
    const comp = { curtas: 5, medias: 8, compridas: 11, super: 13, gigantes: 15 }[look.orelhas] || 8;
    P.elip(esc, hx - 4, hy + comp / 2 - 1, 2.5, comp / 2 + 1); P.elip(base, hx - 4, hy + comp / 2 - 2, 2, comp / 2);
  }
  // cachecol voando pra trás
  P.r(CACHECOL, hx - 6, hy + 4, 5, 3); P.r(CACHECOL_SOM, hx - 6, hy + 6, 5, 1);
  if (f === 2) { P.r(CACHECOL, hx - 11, hy + 3, 6, 2); P.r(CACHECOL, hx - 14, hy + 2, 3, 2); }
  else { P.r(CACHECOL, hx - 11, hy + 5, 6, 2); P.r(CACHECOL, hx - 14, hy + 6, 3, 2); }
  return contornar(c);
}

// ---------- passarinho, de lado ----------
function passaro(look, f) {
  const [c, x] = tela(34, 34), P = pincel(x);
  const a = AVES[look.plumagem] || AVES.sanhaco;
  P.r('#e8a23c', 14, 26, 1, 5); P.r('#e8a23c', 18, 26, 1, 5); P.r('#e8a23c', 13, 30, 3, 1); P.r('#e8a23c', 17, 30, 3, 1); // perninhas
  P.tri(a.asa, [[6, 22], [2, 27], [9, 25]]); // cauda
  P.elip(a.corpo, 15, 20, 8, 7);
  P.elip(a.barriga, 18, 23, 5, 4);
  P.elip(a.asa, 12, 20, f === 2 ? 5 : 6, f === 2 ? 3 : 4); // asa (quadro 2: abrindo)
  if (f === 2) P.tri(a.asa, [[8, 18], [3, 13], [12, 17]]);
  P.elip(a.cabeca, 20, 11, 6, 5.5);
  P.tri('#e8a23c', [[25, 10], [29, 12], [25, 13]]);
  if (a.anel) P.elip(a.anel, 22, 11, 2, 2);
  if (f === 1) P.r(K, 21, 11, 2, 1); else { P.r(K, 22, 10, 1, 2); P.r('#ffffff', 22, 10, 1, 1); }
  // gorro + óculos
  P.elip(COURO, 19.5, 7, 5.5, 3); P.r(COURO_CL, 17, 5, 3, 1); P.r(COURO, 14, 8, 2, 5);
  P.r(ARMACAO, 17, 8, 7, 1); P.r(ARMACAO, 21, 7, 4, 3); P.r(LENTE, 22, 8, 2, 1); P.r('#ffffff', 22, 8, 1, 1);
  // cachecol
  P.r(CACHECOL, 15, 15, 8, 3); P.r(CACHECOL_SOM, 15, 17, 8, 1);
  if (f === 2) { P.r(CACHECOL, 9, 13, 6, 2); P.r(CACHECOL, 6, 12, 3, 2); } else { P.r(CACHECOL, 9, 15, 6, 2); P.r(CACHECOL, 6, 16, 3, 2); }
  return contornar(c);
}

// ---------- Drácula (morcego), de frente, asas fechadas como capa ----------
function morcego(look, f) {
  const [c, x] = tela(34, 36), P = pincel(x);
  const cor = '#6b5b8e', esc = '#4a3d66', rosa = '#f2a7c3';
  const abre = f === 2 ? 3 : 0;
  // capa (asas fechadas) com a borda recortada
  P.tri(esc, [[16, 13], [5 - abre, 18], [6 - abre, 33], [26 + abre, 33], [27 + abre, 18]]);
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 5; i++) P.tri('#000', [[6 - abre + i * 4.4, 34], [8.2 - abre + i * 4.4, 30], [10.4 - abre + i * 4.4, 34]]);
  x.globalCompositeOperation = 'source-over';
  [7 - abre, 25 + abre].forEach(px => P.r('#3a2f52', px, 19, 1, 12));
  // barriga e pezinhos
  P.elip(cor, 16, 25, 5, 7); P.r(K, 13, 32, 2, 2); P.r(K, 17, 32, 2, 2);
  // colete de piloto por baixo da capa
  P.r(MACACAO, 12, 19, 9, 6); P.r(CINTO, 16, 19, 1, 6); P.r('#ffd35c', 15, 23, 3, 1);
  // cabeça e orelhonas (saem pelo gorro)
  P.elip(cor, 16, 11, 6, 5.5);
  P.tri(cor, [[10, 9], [8, 0], [14, 6]]); P.tri(cor, [[22, 9], [24, 0], [18, 6]]);
  P.tri(rosa, [[10, 7], [9, 2], [12, 6]]); P.tri(rosa, [[22, 7], [23, 2], [20, 6]]);
  if (f === 1) { P.r(K, 12, 11, 2, 1); P.r(K, 18, 11, 2, 1); } else { P.r(K, 12, 10, 2, 2); P.r(K, 18, 10, 2, 2); P.r('#ffffff', 12, 10, 1, 1); P.r('#ffffff', 18, 10, 1, 1); }
  P.r(K, 15, 13, 3, 1); P.r('#ffffff', 15, 14, 1, 1); P.r('#ffffff', 17, 14, 1, 1); // presinhas
  // gorro + óculos
  P.elip(COURO, 15.5, 6, 5, 2.5); P.r(COURO_CL, 13, 4, 3, 1);
  P.r(ARMACAO, 11, 7, 10, 1); [13, 18].forEach(gx => { P.r(ARMACAO, gx - 1, 6, 4, 3); P.r(LENTE, gx, 7, 2, 1); P.r('#ffffff', gx, 7, 1, 1); });
  // cachecol
  P.r(CACHECOL, 11, 16, 11, 2); P.r(f === 2 ? CACHECOL : CACHECOL_SOM, 21, 17, 4, 2);
  return contornar(c);
}

// ---------- pilotos desenhados com o PixelLab (img/pilotos/*.png) ----------
// Cada imagem tem cores "de fábrica"; aqui as partes certas são repintadas com as cores do boneco.
const IMGS = {};
const IA_URL = new URL('../img/pilotos/', import.meta.url).href;
function imagem(tipo) {
  if (!(tipo in IMGS)) {
    IMGS[tipo] = null;
    const im = new Image();
    im.onload = () => { IMGS[tipo] = im; };
    im.src = IA_URL + tipo + '.png';
  }
  return IMGS[tipo];
}
const hex2rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2;
  if (M === m) return [0, 0, l];
  const d = M - m, s = l > 0.5 ? d / (2 - M - m) : d / (M + m);
  const h = M === r ? (g - b) / d + (g < b ? 6 : 0) : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hsl2rgb(h, s, l) {
  const f = n => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return [f(0), f(8), f(4)];
}
// repinta os pixels que passam no teste `qual(h,s,l)` com a cor alvo, mantendo a luz e a sombra
function repintar(c, qual, alvo, ref, area) {
  const x = c.getContext('2d'), id = x.getImageData(0, 0, c.width, c.height), d = id.data;
  const [th, ts, tl] = rgb2hsl(...hex2rgb(alvo));
  for (let p = 0; p < d.length; p += 4) {
    if (d[p + 3] < 10) continue;
    if (area) { const py = (p / 4 / c.width) | 0; if (py < area[0] || py > area[1]) continue; }
    const [h, s, l] = rgb2hsl(d[p], d[p + 1], d[p + 2]);
    if (!qual(h, s, l)) continue;
    const nl = Math.max(0.04, Math.min(0.97, tl * (l / ref)));
    const [r, g, b] = hsl2rgb(th, ts, nl);
    d[p] = r; d[p + 1] = g; d[p + 2] = b;
  }
  x.putImageData(id, 0, 0);
}
function pilotoIA(L) {
  const t = L.tipo || 'pessoa';
  const im = imagem(t);
  if (!im) return null;
  const [c, x] = tela(im.width, im.height);
  x.drawImage(im, 0, 0);
  // pele da pessoa (tons claros e alaranjados, longe do marrom escuro do gorro)
  // pele da pessoa: só na altura do rosto (o macacão tem o mesmo tom de laranja)
  if (t === 'pessoa' && PELE[L.pele] && L.pele !== 'p2') repintar(c, (h, s, l) => h >= 10 && h <= 32 && s > 0.45 && l > 0.52, PELE[L.pele], 0.77, [12, 30]);
  if (t === 'alien' && ALIEN[L.corAlien] && L.corAlien !== 'verde') repintar(c, (h, s, l) => h >= 70 && h <= 150 && s > 0.3, ALIEN[L.corAlien], 0.55);
  if (t === 'robo' && ROBO[L.corRobo] && L.corRobo !== 'prata') repintar(c, (h, s, l) => h >= 190 && h <= 240 && s < 0.35 && l > 0.35 && l < 0.85, ROBO[L.corRobo], 0.6);
  if (t === 'gato' && GATOS[L.pelagem] && L.pelagem !== 'laranja') repintar(c, (h, s, l) => h >= 18 && h <= 42 && s > 0.55 && l > 0.35, GATOS[L.pelagem].base, 0.6);
  if (t === 'passaro' && AVES[L.plumagem] && L.plumagem !== 'sanhaco') repintar(c, (h, s, l) => h >= 185 && h <= 235 && s > 0.12 && l < 0.85, AVES[L.plumagem].corpo, 0.55);
  return c;
}

const cache = new Map();
// quadros do piloto do boneco (look). Sem boneco, piloto humano padrão.
// Usa o desenho do PixelLab assim que a imagem carrega; até lá (ou se falhar), o desenho feito por código.
export function piloto(look) {
  const L = look || { tipo: 'pessoa', pele: 'p2', cabelo: 'curto', corCabelo: 'castanho' };
  const k = JSON.stringify([L.tipo, L.pele, L.cabelo, L.corCabelo, L.corAlien, L.modeloAlien, L.corRobo, L.pelagem, L.orelhas, L.plumagem]);
  const cIA = cache.get(k);
  if (cIA && cIA.ia) return cIA;
  const ia = pilotoIA(L);
  if (ia) { const v = { quadros: [ia, ia, ia], deLado: false, ia: true }; cache.set(k, v); return v; }
  if (!cache.has(k)) {
    const t = L.tipo || 'pessoa';
    let fazer;
    if (t === 'gato' || t === 'caramelo' || t === 'maltes') fazer = f => quadrupede(L, f, t);
    else if (t === 'passaro') fazer = f => passaro(L, f);
    else if (t === 'morcego') fazer = f => morcego(L, f);
    else fazer = f => humano(L, f, ['alien', 'robo'].includes(t) ? t : 'pessoa');
    cache.set(k, { quadros: [0, 1, 2].map(fazer), deLado: ['gato', 'caramelo', 'maltes', 'passaro'].includes(t) });
  }
  return cache.get(k);
}
// qual quadro mostrar agora (pisca de vez em quando, mexe de vez em quando)
export function quadro(tempo) {
  const c = tempo % 4;
  if (c > 3.75) return 1;
  if (c > 1.5 && c < 2.3) return Math.floor(tempo * 5) % 2 ? 2 : 0;
  return 0;
}
