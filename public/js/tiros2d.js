// Desenhos novos dos tiros e dos itens (vista de cima nova): formas limpas, miolo claro, borda escura pra ler bem em qualquer chão.
const guarda = {};
const tela = (k, w, h, f) => guarda[k] || (guarda[k] = (() => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; })());
const ell = (x, cx, cy, rx, ry, s) => { x.fillStyle = s; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, 7); x.fill(); };
const brilho = (x, cx, cy, r, c, a = 'cc') => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, c + a); g.addColorStop(0.4, c + '55'); g.addColorStop(1, c + '00'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
// gota comprida apontando pra cima (y=0)
const gota = (x, cx, y0, y1, w, s) => { x.fillStyle = s; x.beginPath(); x.moveTo(cx, y0); x.bezierCurveTo(cx + w * 1.15, y0 + (y1 - y0) * 0.22, cx + w, y0 + (y1 - y0) * 0.55, cx, y1); x.bezierCurveTo(cx - w, y0 + (y1 - y0) * 0.55, cx - w * 1.15, y0 + (y1 - y0) * 0.22, cx, y0); x.fill(); };
const clarear = (c, k) => '#' + [1, 3, 5].map(i => { const v = parseInt(c.slice(i, i + 2), 16); return Math.round(v + (255 - v) * k).toString(16).padStart(2, '0'); }).join('');
export const leque = cor => tela('leque' + (cor || ''), 64, 128, x => { x.save(); x.scale(1, 2); brilho(x, 32, 28, 32, cor || '#ff8a2a', '99'); x.restore(); gota(x, 32, 14, 116, 12, cor || '#ff7a1e'); gota(x, 32, 18, 92, 8.5, cor ? clarear(cor, 0.5) : '#ffc24a'); gota(x, 32, 22, 70, 5.2, '#fffbe6'); });
export const laser = () => tela('laser', 64, 64, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0); [[0, '#2f8cff00'], [0.2, '#2f8cff66'], [0.34, '#46b4ff'], [0.42, '#d6f4ff'], [0.5, '#ffffff'], [0.58, '#d6f4ff'], [0.66, '#46b4ff'], [0.8, '#2f8cff66'], [1, '#2f8cff00']].forEach(([p, c]) => g.addColorStop(p, c)); x.fillStyle = g; x.fillRect(0, 0, w, h); });
const FORMAS = {
  orbe(x, c) { brilho(x, 48, 48, 46, c, 'aa'); ell(x, 48, 48, 25, 25, '#2a0a24'); ell(x, 48, 48, 22, 22, c); ell(x, 48, 48, 11, 11, '#ffc4e6'); ell(x, 47, 46, 6.5, 6.5, '#ffffff'); },
  agulha(x, c) { brilho(x, 48, 48, 46, c, '88'); gota(x, 48, 3, 95, 21, '#ffffff'); gota(x, 48, 8, 89, 17, c); gota(x, 48, 13, 52, 6, '#ffffff'); },
  plasma(x, c) { brilho(x, 48, 48, 47, c, 'cc'); x.save(); x.translate(48, 48); for (let i = 0; i < 6; i++) { x.rotate(Math.PI / 3); x.fillStyle = '#7fb800'; x.beginPath(); x.moveTo(-7, -20); x.lineTo(6, -35); x.lineTo(9, -18); x.fill(); } x.restore(); ell(x, 48, 48, 25, 25, '#1c2a04'); ell(x, 48, 48, 22.5, 22.5, c); ell(x, 48, 48, 15, 15, '#eaff9a'); ell(x, 48, 48, 6, 6, '#ffffff'); },
  acido(x, c) { brilho(x, 48, 48, 46, c, '99'); ell(x, 48, 48, 27, 27, '#1c2a04'); ell(x, 48, 48, 24, 24, '#83bf00'); ell(x, 48, 46, 19, 18, c); ell(x, 40, 38, 7, 6, '#f6ffe2'); ell(x, 57, 56, 3.5, 3.5, '#eaffc8'); },
  losango(x, c) { brilho(x, 48, 48, 47, c, 'bb'); const L = (r, s) => { x.fillStyle = s; x.beginPath(); x.moveTo(48, 48 - r * 1.25); x.lineTo(48 + r, 48); x.lineTo(48, 48 + r * 1.25); x.lineTo(48 - r, 48); x.fill(); }; L(27, '#ffffff'); L(23.5, c); x.fillStyle = '#c58aff'; x.beginPath(); x.moveTo(48, 19); x.lineTo(71, 48); x.lineTo(48, 48); x.fill(); x.fillStyle = '#5f12c4'; x.beginPath(); x.moveTo(48, 77); x.lineTo(71, 48); x.lineTo(48, 48); x.fill(); L(8, '#ffffff'); },
};
export const inimigo = (forma, cor) => tela('i' + forma + cor, 96, 96, x => FORMAS[forma](x, cor));
export const rastro = cor => tela('ra' + cor, 16, 64, x => { x.strokeStyle = cor; x.lineCap = 'round'; x.lineWidth = 15; x.beginPath(); x.moveTo(8, 8); x.lineTo(8, 56); x.stroke(); });
// itens: medalhão de seis lados lapidado com a letra
export const item = I => tela('it' + I.letra + I.cor + (document.fonts && document.fonts.check('700 40px Chakra') ? 1 : 0), 160, 160, x => {
  const P = (r, i) => [80 + Math.cos(i * Math.PI / 3 - Math.PI / 2) * r, 80 + Math.sin(i * Math.PI / 3 - Math.PI / 2) * r], hexa = (r, s) => { x.fillStyle = s; x.beginPath(); for (let i = 0; i < 6; i++) x.lineTo(...P(r, i)); x.fill(); };
  brilho(x, 80, 80, 80, I.cor, 'dd'); hexa(62, '#16142a'); hexa(57, '#fff4dc');
  for (let i = 0; i < 6; i++) { const k = [1.18, 0.98, 0.72, 0.62, 0.82, 1.08][i], n = parseInt(I.cor.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(v => Math.min(255, v * k) | 0); x.fillStyle = `rgb(${c})`; x.beginPath(); x.moveTo(...P(51, i)); x.lineTo(...P(51, i + 1)); x.lineTo(...P(37, i + 1)); x.lineTo(...P(37, i)); x.fill(); }
  hexa(37, I.cor); x.fillStyle = '#ffffff30'; x.beginPath(); x.moveTo(...P(37, 5)); x.lineTo(...P(37, 0)); x.lineTo(...P(37, 1)); x.lineTo(80, 84); x.fill();
  x.font = '700 52px Chakra, monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#16142a'; x.fillText(I.letra, 82, 87); x.fillStyle = '#ffffff'; x.fillText(I.letra, 80, 83);
});
