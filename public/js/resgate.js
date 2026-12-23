// Resgate do parceiro (pedido do Lucas, 23/12/2026): em grupo, SÓ nas fases sem clima extremo. Quem é derrubado ejeta e fica
// pendurado no paraquedas; se um parceiro encostar a tempo, ele volta na hora, com a vida de volta e a arma do mesmo nível.
// O lugar do paraquedas é uma conta do relógio (igual em todo celular): na rede vai só [começo, x, y, duração].
import { cor as corDe } from './art3d.js';
export const TEMPO = 4000, TEMPO_ULTIMA = 7500;   // ms no ar: com vida sobrando / quando era a última
export const ESPERA = 700;                        // folga da rede: quem caiu espera mais isso antes de desistir
export const RAIO = 17, PONTOS = 500, INV = 2800;
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
export const abrir = (x, y, ag, ultima, W, H) => ({ t0: Math.round(ag), x: Math.round(cl(x, 24, W - 24)), y: Math.round(cl(y, 74, H - 84)), dur: ultima ? TEMPO_ULTIMA : TEMPO });
export const naRede = q => [q.t0, q.x, q.y, q.dur];
export const daRede = a => (a && a[3] ? { t0: a[0], x: a[1], y: a[2], dur: a[3] } : null);
export const aberto = (q, ag) => !!q && ag < q.t0 + q.dur;
export function lugar(q, ag) { const u = cl((ag - q.t0) / 1000, 0, 9); return { x: q.x + Math.sin(u * 1.15) * 10, y: q.y + u * 5, u, k: cl(1 - (ag - q.t0) / q.dur, 0, 1), giro: Math.sin(u * 2.1) * 0.26 }; }

// ---------- em 3D (vista de cima nova): copa listrada, cordas e o boneco balançando ----------
export function montar3D(T, boneco, hex) {
  const g = new T.Group(), bal = new T.Group(), copa = new T.Group(), c1 = new T.Color(...corDe(hex)), c2 = new T.Color(0.98, 0.95, 0.88), lixo = [], N = 8, pos = [], col = [];
  const R = 2.35, ALT = 1.55, pt = (a, v) => { const f = 1 + 0.045 * Math.cos((a * N / 6.2832 % 1) * 6.2832), r = Math.sin(v * 1.5) * R * f; return [Math.cos(a) * r, Math.cos(v * 1.5) * ALT, Math.sin(a) * r]; };
  for (let i = 0; i < N * 3; i++) for (let j = 0; j < 5; j++) { const a = i / (N * 3) * 6.2832, b = (i + 1) / (N * 3) * 6.2832, v = j / 5, w = (j + 1) / 5, C = Math.floor(i / 3) % 2 ? c1 : c2; for (const q of [pt(a, v), pt(b, w), pt(a, w), pt(a, v), pt(b, v), pt(b, w)]) { pos.push(...q); col.push(C.r, C.g, C.b); } }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const mt = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.85, emissive: 0x2a2420, emissiveIntensity: 0.6 }), mc = new T.MeshStandardMaterial({ color: 0xf4ead2, emissive: 0x6a6252, emissiveIntensity: 0.5 }); lixo.push(geo, mt, mc);
  copa.add(new T.Mesh(geo, mt)); copa.position.y = 3.75; bal.add(copa);
  for (let i = 0; i < N; i++) { const a = i / N * 6.2832, x = Math.cos(a) * R * 0.99, z = Math.sin(a) * R * 0.99, y = 3.84, s = i % 2 ? 0.26 : -0.26, dx = x - s, dy = y - 1.55, L = Math.hypot(dx, dy, z), cg = new T.CylinderGeometry(0.022, 0.022, L, 4); lixo.push(cg); const o = new T.Mesh(cg, mc); o.position.set((x + s) / 2, (y + 1.55) / 2, z / 2); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(dx, dy, z).normalize()); bal.add(o); }
  if (boneco) { boneco.raiz.scale.setScalar(0.92); const c = new T.Group(); c.add(boneco.raiz); bal.add(c); } bal.position.y = -5; const eixo = new T.Group(); eixo.position.y = 5 - 2.3; eixo.add(bal); g.add(eixo);
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = false; });
  return { g, soltar: () => lixo.forEach(o => o.dispose()), mexer(q, t) {   // q = lugar(): abre com um tranco, balança e acena
    const ab = cl((q.u - 0.12) / 0.35, 0, 1), pulo = ab < 1 ? ab : 1 + 0.16 * Math.exp(-(q.u - 0.47) * 5) * Math.cos((q.u - 0.47) * 16); copa.scale.set(Math.max(0.05, pulo), Math.max(0.3, 1.5 - 0.5 * pulo), Math.max(0.05, pulo));
    eixo.rotation.set(Math.sin(q.u * 1.7 + 1) * 0.10, Math.sin(q.u * 0.8) * 0.5, q.giro); if (boneco) boneco.animar(t, 0.75); } };
}
// ---------- em 2D (gráficos antigos) ----------
export function desenhar2D(ctx, x, y, e, q, hex, img) {
  const ab = cl((q.u - 0.12) / 0.35, 0.05, 1), r = 13 * e * ab; ctx.save(); ctx.translate(x, y - 16 * e); ctx.rotate(q.giro); ctx.strokeStyle = '#f4ead2'; ctx.lineWidth = 0.7 * e; ctx.beginPath(); for (const k of [-1, -0.4, 0.4, 1]) { ctx.moveTo(k * r, 0); ctx.lineTo(k * 2 * e, 16 * e); } ctx.stroke();
  for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? hex : '#f8f1e0'; ctx.beginPath(); ctx.moveTo(0, -r * 0.8); ctx.quadraticCurveTo((i - 3) / 3 * r * 1.15, -r * 0.7, (i - 3) / 3 * r, 0); ctx.quadraticCurveTo((i - 2.5) / 3 * r, r * 0.16, (i - 2) / 3 * r, 0); ctx.quadraticCurveTo((i - 2) / 3 * r * 1.15, -r * 0.7, 0, -r * 0.8); ctx.fill(); }
  if (img) { const s = 13 * e, k = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true; ctx.drawImage(img, -s / 2, 13 * e, s, s); ctx.imageSmoothingEnabled = k; } ctx.restore();
}
// anel com o tempo que falta, nome em cima e, se a minha nave está longe, a seta apontando pra lá
export function marca(ctx, x, y, e, q, hex, txt, meu, nave) {
  const R = 23 * e, pul = 1 + 0.05 * Math.sin(q.u * 9), pressa = q.k < 0.35 && Math.floor(q.u * 8) % 2, c = pressa ? '#ff5a4a' : '#fff4dc'; ctx.save(); ctx.lineCap = 'round';
  ctx.globalAlpha *= 0.9; ctx.strokeStyle = 'rgba(18,14,36,.55)'; ctx.lineWidth = 3.6 * e; ctx.beginPath(); ctx.arc(x, y, R * pul, 0, 6.2832); ctx.stroke();
  ctx.strokeStyle = c; ctx.lineWidth = 2 * e; ctx.beginPath(); ctx.arc(x, y, R * pul, -1.5708, -1.5708 + 6.2832 * q.k); ctx.stroke();
  if (txt) { const s = 9.5; ctx.font = `700 ${s}px Chakra, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(txt).width / 2 + 5, W = ctx._larg || 192, X = cl(x, w + 3, W - w - 3), Y = y - R * 1.0 - 9 * e; ctx.fillStyle = hex; ctx.beginPath(); ctx.moveTo(X - w, Y - 6.5); ctx.lineTo(X + w - 3, Y - 6.5); ctx.lineTo(X + w, Y - 3); ctx.lineTo(X + w, Y + 6.5); ctx.lineTo(X - w + 3, Y + 6.5); ctx.lineTo(X - w, Y + 3); ctx.fill(); ctx.fillStyle = '#17132a'; ctx.fillText(txt, X, Y + 0.6); }
  if (!meu && nave) { const dx = x - nave[0], dy = y - nave[1], d = Math.hypot(dx, dy); if (d > R + 24 * nave[2]) { ctx.translate(nave[0], nave[1]); ctx.rotate(Math.atan2(dy, dx)); ctx.translate((17 + 2 * Math.sin(q.u * 10)) * nave[2], 0); ctx.scale(nave[2], nave[2]); ctx.fillStyle = c; ctx.strokeStyle = '#17132a'; ctx.lineWidth = 1.2; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(0, -5.5); ctx.lineTo(2.4, 0); ctx.lineTo(0, 5.5); ctx.closePath(); ctx.stroke(); ctx.fill(); } }
  ctx.restore();
}
