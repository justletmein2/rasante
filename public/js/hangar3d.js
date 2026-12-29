// Hangar do porta-aviões em 3D: a nave flutuando na plataforma, o piloto do lado e a porta aberta pro pôr do sol.
// Usa o renderizador do cockpit (cabine.js) e os mesmos bonecos e naves do jogo. A câmera muda conforme a aba; arrastar gira a nave, tocar no piloto faz ele reagir.
import * as LZ from './luzes.js';
import * as N3 from './nave3d.js';
import * as CB from './cabine.js';
import { palco, Malha, cor, mix, cl, ss, hh, MACIO } from './art3d.js';
import { criarBoneco, carregarBoneco, doLook } from './boneco3d.js';

const DIR = new URL('../modelos/pilotos/', import.meta.url).href, arq = {}, ler = n => arq[n] || (arq[n] = carregarBoneco(DIR + n + '.json'));
let T = null, ren = null, cena = null, cam = null, P = null, pronto_ = false, pedindo = null, falhou_ = false;
let nave = null, eu = null, amigos = [], bolha = null, fumos = [], prato = null, luzes = [], chEu = '', chAm = '';
let giro = 0, alvo = 0, solto = 0, festaEm = -9, festa = 0, vista = null, tUlt = null, telaEu = null;
export const pronta = () => pronto_ && !!eu; export const falhou = () => falhou_;
const V = (...a) => new T.Vector3(...a);

// câmera de cada aba: [ângulo em volta, altura do olhar, distância, alvo x, alvo y, ângulo da nave, campo de visão]
const VISTAS = {
  nave: [0.10, 0.20, 16.6, -0.5, 2.05, 2.58, 32], itens: [-0.10, 0.10, 9.8, -2.7, 1.95, 2.58, 32], armas: [0.40, 0.16, 12.6, 0.9, 2.25, 3.05, 32], ataque: [0.40, 0.16, 12.6, 0.9, 2.25, 3.05, 32], defesa: [-0.30, 0.34, 13.8, 0.7, 2.15, 2.15, 32],
  manobra: [0.0, 0.20, 19.8, 0.3, 2.9, 0.50, 32], pintura: [0.30, 0.52, 13.6, 0.9, 2.05, 2.62, 32], emblema: [0.24, 0.80, 11.8, 1.0, 2.1, 2.75, 32], peca: [0.30, 0.34, 13.2, 0.9, 2.15, 2.60, 32], rastro: [0.10, 0.34, 18.0, 0.0, 2.2, 0.85, 34],
};
const NAVE_POS = [1.15, 2.35, 0], EU_POS = [-3.35, 0, 2.5];

function construir() {
  const M = Malha(), F = Malha(), c = h => cor(h), sobe = [0, 1, 0];
  const caixa = (x, y, z, sx, sy, sz, k, o = {}) => { const a = c(k), t = o.topo ? c(o.topo) : a.map(v => Math.min(1, v * 1.12)), b = a.map(v => v * 0.72), X = [x - sx / 2, x + sx / 2], Y = [y, y + sy], Z = [z - sz / 2, z + sz / 2], p = (i, j, l) => [X[i], Y[j], Z[l]], R = o.r != null ? o.r : hh(x * 9, y * 7, z * 5), L = o.lata ? 1 : 0;
    for (const [q, f, u, v] of [[[p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)], [0, 0, 1], b, a], [[p(0, 0, 0), p(1, 0, 0), p(1, 1, 0), p(0, 1, 0)], [0, 0, -1], b, a], [[p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)], [-1, 0, 0], b, a], [[p(1, 0, 0), p(1, 0, 1), p(1, 1, 1), p(1, 1, 0)], [1, 0, 0], b, a], [[p(0, 1, 0), p(1, 1, 0), p(1, 1, 1), p(0, 1, 1)], sobe, t, t]]) M.quad(...q, u, u, v, v, MACIO, [0.72, 0.72, 1, 1], R, L * 0.4, f); };
  // chão: chapas grandes, mais claras perto da porta (o reflexo do pôr do sol)
  for (let i = -8; i < 8; i++) for (let j = -9; j < 8; j++) { const x0 = i * 2.4, z0 = j * 2.4, k = 0.93 + hh(i, j, 3) * 0.12, q = (x, z) => { const s = Math.exp(-((x - 1) ** 2) / 60) * ss(8, -18, z); return [mix(0.205, 0.62, s * 0.80) * k, mix(0.205, 0.38, s * 0.80) * k, mix(0.315, 0.34, s * 0.7) * k]; }, g = 0.035, a = [x0 + g, 0, z0 + g], b = [x0 + 2.4 - g, 0, z0 + g], d = [x0 + 2.4 - g, 0, z0 + 2.4 - g], e = [x0 + g, 0, z0 + 2.4 - g]; F.quad(a, b, d, e, q(a[0], a[2]), q(b[0], b[2]), q(d[0], d[2]), q(e[0], e[2]), MACIO, 1, hh(i, j), 0, sobe); }
  F.quad([-22, -0.03, -24], [22, -0.03, -24], [22, -0.03, 22], [-22, -0.03, 22], c('#15142a'), c('#15142a'), c('#15142a'), c('#15142a'), MACIO, 1, .5, 0, sobe);
  const faixa = (x0, z0, x1, z1, w, k, y = 0.012) => { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), nx = -dz / l * w / 2, nz = dx / l * w / 2, h = c(k); F.quad([x0 + nx, y, z0 + nz], [x1 + nx, y, z1 + nz], [x1 - nx, y, z1 - nz], [x0 - nx, y, z0 - nz], h, h, h, h, MACIO, 1, .5, 0, sobe); };
  for (const s of [-1, 1]) faixa(1.15 + s * 5.6, 12, 1.15 + s * 5.6, -15.6, 0.16, '#f2a33a'); for (let i = 0; i < 7; i++) faixa(1.15, -5.2 - i * 1.6, 1.15, -6.1 - i * 1.6, 0.26, '#f7e6c4');
  // plataforma da nave
  const N = 40, X = NAVE_POS[0], pt = (a, r, y) => [X + Math.cos(a) * r, y, Math.sin(a) * r];
  for (let i = 0; i < N; i++) { const a = i / N * 6.2832, b = (i + 1) / N * 6.2832, m = (a + b) / 2, k1 = c(i % 2 ? '#3b3d5e' : '#434669'), k2 = c('#575b82'), z = c(Math.floor(i / 2) % 2 ? '#f59a2e' : '#26233c');
    F.tri([X, .16, 0], pt(a, 3.35, .16), pt(b, 3.35, .16), k1, k1, k1, MACIO, 1, .5, 0, sobe); F.quad(pt(a, 3.35, .16), pt(b, 3.35, .16), pt(b, 3.72, .16), pt(a, 3.72, .16), z, z, z, z, MACIO, 1, .5, 0, sobe); F.quad(pt(a, 3.72, .16), pt(b, 3.72, .16), pt(b, 3.95, 0), pt(a, 3.95, 0), k2, k2, k2, k2, MACIO, 1, .5, 1, [Math.cos(m), 1, Math.sin(m)]); }
  // paredes com costelas, prateleiras e armários
  for (const s of [-1, 1]) { const px = s * 11.5;
    caixa(px + s * .4, 0, -4, .8, 13, 26, '#2f2c4c'); for (let i = 0; i < 7; i++) { caixa(px - s * .25, 0, -15 + i * 3.8, .55, 12, .7, '#474468', { r: .5 }); caixa(px - s * .55, 0, -15 + i * 3.8, .5, .8, 1.1, '#5a5680'); }
    caixa(px - s * .12, 3.7, -4, .3, .35, 26, '#f08a34'); }
  // moldura da porta e trilhos do teto
  caixa(-9.0, 0, -15.8, 4.6, 13, 1.0, '#38355a'); caixa(10.6, 0, -15.8, 3.6, 13, 1.0, '#38355a'); caixa(1.0, 9.0, -15.8, 24, 4, 1.0, '#38355a');
  for (let i = 0; i < 12; i++) { const k = c(i % 2 ? '#f59a2e' : '#221f36'); for (const [x, s] of [[-6.66, 1], [8.76, -1]]) { const y = i * .75; M.quad([x, y, -15.25], [x - s * .5, y + .35, -15.25], [x - s * .5, y + 1.10, -15.25], [x, y + .75, -15.25], k, k, k, k, MACIO, 1, .5, 0, [0, 0, 1]); } }
  for (let i = 0; i < 5; i++) { caixa(0, 10.2, -13 + i * 5, 23, .5, .6, '#37345a'); for (const s of [-1, 1]) caixa(s * 4.2 + 1, 9.92, -13 + i * 5, 2.6, .22, .5, '#fff0cf'); }
  // coisas de hangar: caixas, tambores, bancada, carrinho de mísseis e escada
  caixa(-9.3, 0, -9.6, 2.6, 1.7, 2.2, '#8a5a3c'); caixa(-9.5, 1.7, -9.8, 1.8, 1.3, 1.7, '#b57a45'); caixa(-9.0, 0, -6.4, 1.8, 1.5, 1.7, '#5f7a4c'); caixa(-9.0, .55, -6.4, 1.86, .3, 1.76, '#f2c86a');
  for (const [x, z, k] of [[-9.6, -3.6, '#c4413a'], [-8.3, -3.9, '#3f78b8'], [-9.0, -2.6, '#c4413a']]) { M.cone(x, 0, 1.75, z, .55, .55, 10, c(k).map(v => v * .7), c(k), MACIO, x); for (const y of [.5, 1.15]) M.cone(x, y, y + .12, z, .60, .60, 10, c('#e9dcc0'), c('#e9dcc0'), MACIO, x); const L = c(k).map(v => v * 1.1); for (let i = 0; i < 10; i++) { const a = i * .6283 + x, b = a + .6283; M.tri([x, 1.75, z], [x + Math.cos(a) * .55, 1.75, z + Math.sin(a) * .55], [x + Math.cos(b) * .55, 1.75, z + Math.sin(b) * .55], L, L, L, MACIO, 1, .5, 0, sobe); } }
  caixa(9.6, 0, -8.5, 2.2, 3.6, 3.4, '#a8423c'); for (let i = 0; i < 4; i++) { caixa(8.42, .25 + i * .85, -8.5, .12, .7, 3.1, '#c4544a'); caixa(8.32, .55 + i * .85, -8.5, .12, .10, 1.1, '#f0dcb8'); } caixa(9.6, 3.6, -9.2, 1.0, .7, 1.2, '#4b5a86'); caixa(9.4, 3.6, -7.7, .7, .45, .7, '#f0c04a');
  caixa(8.7, .55, -3.4, 1.9, .18, 3.4, '#5b5f86'); for (const [a, b] of [[-.7, -1.3], [.7, -1.3], [-.7, 1.3], [.7, 1.3]]) M.cone(8.7 + a, 0, .55, -3.4 + b, .22, .22, 8, c('#1d1a2c'), c('#1d1a2c'), MACIO, 1);
  for (let i = 0; i < 3; i++) { const x = 8.1 + i * .6, y = 1.0, z = -3.4, R = .22, S = (q, r) => Array.from({ length: 8 }, (_, m) => [x + Math.cos(m * .7854) * r, y + Math.sin(m * .7854) * r, q]), w = c('#ece4d4'), v = c('#e0483c'); M.fita([S(z - 1.7, .01), S(z - 1.25, R)], () => [v, v, MACIO, 0]); M.fita([S(z - 1.25, R), S(z + 1.4, R)], () => [w, w, MACIO, 0]); M.fita([S(z + 1.0, R * 1.02), S(z + 1.2, R * 1.02)], () => [v, v, MACIO, 0]); caixa(x, y - .03, z + 1.25, .95, .06, .4, '#c9c2b6'); }
  // cabos de força pendurados no alto
  for (let k = 0; k < 3; k++) { const z = -11 + k * 4.4, S = u => { const x = mix(-11, 11.5, u), y = 9.7 - Math.sin(u * Math.PI) * (.7 + k * .25); return [[x, y - .06, z - .05], [x, y + .06, z], [x, y - .06, z + .05]]; }; M.fita(Array.from({ length: 13 }, (_, i) => S(i / 12)), () => [c('#1b182c'), c('#1b182c'), MACIO, 0]); }
  return [M, F];
}
// céu do fim de tarde e o mar, pintados numa textura só
function ceu() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 640; const x = cv.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 430), R = n => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };
  [[0, '#4c4f92'], [.34, '#a5648f'], [.62, '#ec8b6a'], [.84, '#ffc074'], [1, '#ffe6a6']].forEach(([p, k]) => g.addColorStop(p, k)); x.fillStyle = g; x.fillRect(0, 0, 1024, 430);
  const sol = x.createRadialGradient(560, 392, 8, 560, 392, 300); sol.addColorStop(0, 'rgba(255,250,214,1)'); sol.addColorStop(.17, 'rgba(255,240,180,.95)'); sol.addColorStop(.20, 'rgba(255,214,130,.45)'); sol.addColorStop(1, 'rgba(255,190,110,0)'); x.fillStyle = sol; x.fillRect(200, 60, 720, 372);
  for (let i = 0; i < 30; i++) { const px = R(i) * 1024, py = 60 + R(i + 50) * 270, w = 90 + R(i + 9) * 230; for (let k = 0; k < 8; k++) { x.fillStyle = k < 3 ? 'rgba(128,78,128,.24)' : 'rgba(255,206,160,.24)'; const a = px + (R(i * 7 + k) - .5) * w, s = 9 + R(i * 5 + k) * 22; x.beginPath(); for (let v = 0; v < 6; v++) x.lineTo(a + Math.cos(v * 1.05) * s * 2.1, py - (k < 3 ? 0 : 8) + Math.sin(v * 1.05) * s * .5); x.fill(); } }
  const m = x.createLinearGradient(0, 428, 0, 640); m.addColorStop(0, '#c98d7a'); m.addColorStop(.25, '#5c6796'); m.addColorStop(1, '#31406f'); x.fillStyle = m; x.fillRect(0, 428, 1024, 212);
  for (let i = 0; i < 150; i++) { const v = R(i + 8), y = 431 + v * v * 200, s = 1 + v * 3; x.fillStyle = Math.abs(R(i + 3) - .5) < .5 ? 'rgba(255,222,160,.55)' : '#fff'; x.fillRect(560 + (R(i + 3) - .5) * (70 + v * 420), y, 14 + R(i) * 50, s); }
  x.fillStyle = '#4a4470'; for (const [a, k] of [[330, 1], [820, .7]]) { x.beginPath(); [[0, 0], [70, 0], [62, 9], [8, 9]].forEach(([p, q]) => x.lineTo(a + p * k, 422 + q * k)); x.fill(); x.fillRect(a + 26 * k, 408 * 1 + (1 - k) * 10, 16 * k, 14 * k + 4); x.fillRect(a + 33 * k, 396 + (1 - k) * 16, 3 * k, 14); }
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
}
export async function iniciar() {
  if (pronto_ || pedindo) return pedindo; return (pedindo = (async () => { try {
    const b = await CB.base(); if (!b) throw Error(CB.erro() || 'sem 3D'); ({ T, ren } = b); cena = new T.Scene(); cam = new T.PerspectiveCamera(32, 1, 0.5, 160); const id = o => o;
    P = palco(T, cena, 0, id, { solDir: [-0.50, 0.86, 0.72], sol: [0.72, 0.56, 0.40], sombra: [0.40, 0.33, 0.50], ceuLuz: [0.60, 0.53, 0.66], rebote: [0.20, 0.12, 0.10], ar: '#ffb676', arK: 0, hemi: [0xffe6d0, 0x54486e, 1.5], solLuz: 0xffe6c4, solForca: 2.7 });
    const S = P.sol.shadow; Object.assign(S.camera, { left: -9, right: 9, top: 9, bottom: -8, near: 1, far: 60 }); S.camera.updateProjectionMatrix(); S.mapSize.set(1024, 1024); S.normalBias = 0.05; S.bias = -0.0008; P.sol.position.copy(P.dir).multiplyScalar(26).add(V(0, 1, 0)); P.sol.target.position.set(0, 1, 0);
    const contra = new T.DirectionalLight(0xff9a50, 2.4); contra.position.set(2, 5, -14); cena.add(contra);   // a luz do pôr do sol recortando a nave por trás
    const [M, F] = construir(), mm = P.malha(M, P.solido, false), mf = P.malha(F, P.solido, false); cena.add(mm, mf);
    const fd = new T.Mesh(new T.PlaneGeometry(76, 47.5), new T.MeshBasicMaterial({ map: ceu(), toneMapped: false })); fd.position.set(-3.5, 10.5, -62); cena.add(fd);
    // anel de luz da plataforma e o feixe que segura a nave
    prato = new T.Mesh(new T.RingGeometry(1.7, 1.9, 48), new T.MeshBasicMaterial({ color: 0x8fe6ff, transparent: true, opacity: .9, toneMapped: false })); prato.rotation.x = -Math.PI / 2; prato.position.set(NAVE_POS[0], .175, 0); cena.add(prato);
    const fx = new T.Mesh(new T.CylinderGeometry(1.5, 1.85, 1.7, 40, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uT: P.U.uT }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; uniform float uT; void main(){ float a=pow(1.-vU.y,2.2)*(.20+.07*sin(vU.y*26.-uT*5.)); gl_FragColor=vec4(vec3(.35,.78,1.)*a,1.); }' })); fx.position.set(NAVE_POS[0], 1.02, 0); cena.add(fx); luzes.push(fx);
    // raios de sol entrando pela porta
    const rg = new T.BufferGeometry(), rp = [], ru = []; for (let i = 0; i < 5; i++) { const x = -4.4 + i * 2.7, w = .8 + (i % 2) * .7, q = [[x, 8.8, -15.2, 0, 0], [x + w, 8.8, -15.2, 1, 0], [x + w - 2.6, .1, 3.5, 1, 1], [x - 2.6, .1, 3.5, 0, 1]]; for (const k of [0, 1, 2, 0, 2, 3]) { rp.push(q[k][0], q[k][1], q[k][2]); ru.push(q[k][3], q[k][4]); } }
    rg.setAttribute('position', new T.Float32BufferAttribute(rp, 3)); rg.setAttribute('uv', new T.Float32BufferAttribute(ru, 2)); const raios = new T.Mesh(rg, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uT: P.U.uT }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; uniform float uT; void main(){ float a=smoothstep(0.,.35,vU.x)*smoothstep(1.,.65,vU.x)*pow(1.-vU.y,1.3)*.13; gl_FragColor=vec4(vec3(1.,.70,.42)*a,1.); }' })); cena.add(raios);
    bolha = new T.Mesh(new T.IcosahedronGeometry(1, 3), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uA: { value: 0 } }, vertexShader: 'varying vec3 vN,vV; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-p.xyz); gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec3 vN,vV; uniform float uA; void main(){ float f=pow(1.-abs(dot(vN,vV)),2.); gl_FragColor=vec4(vec3(.45,.88,1.)*(f*1.1+.08)*uA,1.); }' })); cena.add(bolha);
    pronto_ = true; } catch (e) { falhou_ = true; console.warn('hangar 3D:', e); } })());
}
async function porPiloto(look, x, z, ry, k = 1) { const L = doLook(look), b = criarBoneco(T, await ler(L.tipo), P, o => o, L.cores, 1.6, L.modelo), g = new T.Group(); g.add(b.raiz); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(k * (L.tipo === 'morcego' ? .92 : 1)); return { b, g, tipo: L.tipo }; }
const tirar = o => { if (!o) return; cena.remove(o.g); o.g.traverse(m => { if (m.isMesh && m.geometry && o.b) m.geometry.dispose(); }); };
// d = { look, kit, amigos: [{ look, kit }] }: troca só o que mudou
export async function vestir(d) {
  await iniciar(); if (!pronto_) return; const a = JSON.stringify(d.look || {});
  if (a !== chEu) { chEu = a; const n = await porPiloto(d.look, EU_POS[0], EU_POS[2], .26, .98); if (chEu !== a) return; tirar(eu); eu = n; cena.add(eu.g); if (['gato', 'caramelo', 'maltes', 'passaro'].includes(eu.tipo)) eu.g.rotation.y = -.30; }
  trocarNave(d.kit); const b = JSON.stringify((d.amigos || []).map(q => [q.look, q.kit.m3d, q.kit.cor, q.kit.vis]));
  if (b !== chAm) { chAm = b; const L = await Promise.all((d.amigos || []).slice(0, 3).map(async (q, i) => { const lado = [[-5.2, -8.6, .5], [8.2, -7.6, -.5], [2.6, -12.4, 0]][i], p = await porPiloto(q.look, lado[0] + (i ? -1.9 : 2.3), lado[1] + 2.6, lado[2] * .4, .92), K = N3.pronto(q.kit.m3d) ? N3.clonar(q.kit.m3d) : null; if (K) { const g = new T.Group(); g.add(K.raiz); K.raiz.position.set(0, 0, 0); g.position.set(lado[0], 1.7, lado[1]); g.rotation.y = Math.PI + lado[2]; g.scale.setScalar(4.6 / K.larg); N3.vestirClone(K, q.kit.m3d, q.kit.vis, q.kit.cor); sombrear(g); p.nave = { g, K, kit: q.kit }; cena.add(g); } return p; })); if (chAm !== b) return; for (const q of amigos) { tirar(q); if (q.nave) cena.remove(q.nave.g); } amigos = L; for (const q of L) cena.add(q.g); }
}
const sombrear = g => g.traverse(o => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true; } });
export function trocarNave(kit) {
  if (!pronto_ || !kit || !kit.m3d || !N3.pronto(kit.m3d)) return;
  if (!nave || nave.nome !== kit.m3d) { if (nave) cena.remove(nave.g); const K = N3.clonar(kit.m3d), g = new T.Group(), e = new T.Group(); e.add(K.raiz); K.raiz.position.set(0, 0, 0); K.raiz.rotation.set(0, 0, 0); K.raiz.scale.setScalar(1); g.add(e); e.scale.setScalar(6.9 * Math.min(1.08, kit.tam3d || 1) / K.larg); g.position.set(...NAVE_POS); cena.add(g); sombrear(g); nave = { nome: kit.m3d, K, g, e, ch: '', troca: agora() }; }
  const ch = JSON.stringify([kit.vis, kit.cor]); if (ch !== nave.ch) { if (nave.ch) nave.pulso = agora(); nave.ch = ch; N3.vestirClone(nave.K, kit.m3d, kit.vis, kit.cor); sombrear(nave.g); } nave.kit = kit;
}
const agora = () => performance.now() / 1000;
export function girar(d) { alvo += d; solto = agora(); }
export function tocarEm(fx, fy) { if (!telaEu) return false; const [x, y, r] = telaEu; if (Math.abs(fx - x) > r * .75 || Math.abs(fy - y) > r * 1.25) return false; festaEm = agora(); return true; }
export const comemorar = () => { festaEm = agora(); };

// manobras: devolve o que a nave faz no segundo u de um laço de 2,6 s
function manobra(q, u, e, g) {
  let x = 0, y = 0, z = 0, rx = 0, rz = 0, k = 1, b = 0; const s = (a, c) => ss(a, c, u);
  if (q === 'giro') { rz = -s(.35, 1.1) * Math.PI * 2; x = Math.sin(s(.35, 1.1) * Math.PI) * 1.3; y = Math.sin(s(.35, 1.1) * Math.PI) * .5; }
  else if (q === 'turbo') { const f = s(.35, .75) - s(1.5, 2.3); z = -f * 3.6; rx = (s(.3, .5) - s(.7, 1.0)) * .22; }
  else if (q === 'looping') { const a = s(.25, 1.7) * Math.PI * 2; rx = a; y = (1 - Math.cos(a)) * 1.55; z = -Math.sin(a) * 1.9; }
  else if (q === 'salto') { k = u < .55 ? 1 - s(.35, .55) : s(.95, 1.15) * (1 - s(2.2, 2.35)) + (u > 2.35 ? s(2.4, 2.6) : 0); z = u > .55 && u < 2.35 ? -2.6 : 0; b = Math.max(1 - Math.abs(u - .5) * 6, 1 - Math.abs(u - 1.02) * 6, 0); }
  else if (q === 'reflexo') b = s(.3, .5) * (1 - s(1.7, 2.0));
  e.position.set(0, y, 0); e.rotation.set(rx, 0, rz); g.userData.dz = z; g.userData.dx = x; e.userData.k = Math.max(.001, k); return [b, q === 'salto'];
}
const RASTRO = { cometa: ['#ffffff', '#bfeaff', '#5fb8ff', '#2f7dff'], fita: ['#ff8a2a', '#46c8ff'], fumaca: ['#f2ede4', '#cfc8d4'], faiscas: ['#fff2a8', '#ffb347', '#ff7a2a'], coracoes: ['#ff4f8b', '#ff8fb4'], arcoiris: ['#ff4a4a', '#ff9a2a', '#ffe14d', '#4fe07a', '#4aa8ff', '#a06bff'] };
function rastro(ctx, tipo, W, H, t, dt) {   // desenhado em 2D por cima, saindo dos bocais
  const v = V(0, 0, 0), proj = p => { v.copy(p).project(cam); return [(v.x * .5 + .5) * W, (.5 - v.y * .5) * H]; }, C = RASTRO[tipo]; if (!C) { fumos = []; return; }
  const bocais = nave.K.bocais && nave.K.bocais.length ? nave.K.bocais : [nave.K.raiz], tras = V(0, 0, 1).transformDirection(nave.e.matrixWorld), n = Math.min(6, Math.ceil(dt * 60));
  for (let i = 0; i < n && fumos.length < 240; i++) { const b = bocais[Math.floor(Math.random() * bocais.length)], p = b.getWorldPosition(V(0, 0, 0)); fumos.push({ p: p.add(V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.18)), v: tras.clone().multiplyScalar(4.6 + Math.random()).add(V(Math.random() - .5, (Math.random() - .5) * .5, Math.random() - .5).multiplyScalar(tipo === 'faiscas' ? 1.6 : .5)), a: 0, m: tipo === 'faiscas' ? .7 : 1.25, s: tipo === 'fita' ? i % 2 : null, c: tipo === 'fita' ? C[i % 2] : tipo === 'arcoiris' ? C[Math.floor(t * 14) % C.length] : C[Math.floor(Math.random() * C.length)], r: .6 + Math.random() * .6 }); }
  for (let i = fumos.length - 1; i >= 0; i--) { const f = fumos[i]; f.a += dt / f.m; if (f.a >= 1) { fumos.splice(i, 1); continue; } f.p.addScaledVector(f.v, dt); const pr = proj(f.p), k = H / 340, x = pr[0] + (f.s == null ? 0 : (f.s ? 1 : -1) * Math.sin(f.a * 9 - t * 5) * 13 * k), y = pr[1], r = f.r * k * (tipo === 'fumaca' ? 5 + f.a * 13 : tipo === 'faiscas' ? 2.6 * (1 - f.a) + .5 : tipo === 'coracoes' ? 6.5 : tipo === 'cometa' ? 7.5 * (1 - f.a) + .6 : tipo === 'fita' ? 3.6 : 6 + f.a * 4); ctx.globalAlpha = (1 - f.a) * (tipo === 'fumaca' ? .42 : .95); ctx.fillStyle = f.c; if (tipo === 'coracoes') N3.desenharEmblema(ctx, 'coracao', x, y, r); else { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); } }
  ctx.globalAlpha = 1;
}
function jato(ctx, tipo, W, H, t) {   // o jato com os diamantes de choque, na cor do rastro
  if (!LZ.temDiamantes(tipo)) return; const v = V(0, 0, 0), pr = p => { v.copy(p).project(cam); return [(v.x * .5 + .5) * W, (.5 - v.y * .5) * H]; }, tras = V(0, 0, 1).transformDirection(nave.e.matrixWorld), s = V(0, 0, 0);
  for (const b of nave.K.bocais || []) { const p = b.getWorldPosition(V(0, 0, 0)); b.getWorldScale(s); const a = pr(p), c = pr(p.clone().addScaledVector(tras, 1.5 + s.x * 3.4)), l = Math.abs(pr(p.clone().add(V(0, s.x * .8, 0)))[1] - a[1]); LZ.diamantes(ctx, a, c, Math.max(1, l), tipo, t); }
}
// aba = qual câmera usar; o = { manobra, rastro, folga: pedaço de baixo coberto pela interface (0..1) }
export function desenhar(ctx, w, h, t, aba, o = {}) {
  if (!pronta()) return false; const dt = tUlt == null ? .016 : cl(t - tUlt, 0, .1); tUlt = t;
  if (ren.domElement.width !== w || ren.domElement.height !== h) ren.setSize(w, h, false);
  const D = VISTAS[aba] || VISTAS.nave; if (!vista) vista = [...D]; const k = 1 - Math.exp(-dt * 4.2); for (let i = 0; i < 7; i++) vista[i] += (D[i] - vista[i]) * k;
  if (t - solto > 5) alvo += (Math.round(alvo / 6.2832) * 6.2832 - alvo) * (1 - Math.exp(-dt * 1.5)); giro += (alvo - giro) * (1 - Math.exp(-dt * 10));
  const [ang, alt, dist, tx, ty, gn, fov] = vista, asp = w / h, m = Math.max(1, 1.18 / asp) * (amigos.length && aba === 'nave' ? 1.16 : 1), d = dist * m; cam.fov = fov; cam.aspect = asp; const b = ang + Math.sin(t * .17) * .035; cam.position.set(tx + Math.sin(b) * Math.cos(alt) * d, ty + Math.sin(alt) * d, Math.cos(b) * Math.cos(alt) * d); cam.lookAt(tx, ty, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  festa += ((t - festaEm < 2.2 ? 1 : 0) - festa) * (1 - Math.exp(-dt * 12)); eu.b.animar(t, festa, [.1, 0]); amigos.forEach((q, i) => { q.b.animar(t + i * 1.7 + .8, 0, [0, 0]); if (q.nave) { q.nave.g.position.y = 1.7 + Math.sin(t * 1.1 + i) * .06; N3.ajustarClone(q.nave.K, { ...q.nave.kit.vis, cor: q.nave.kit.cor, cor2: q.nave.kit.cor2, tempo: t, piso: .10 }); } });
  if (nave) {
    const { K, g, e, kit } = nave, S = 6.9 * Math.min(1.08, kit.tam3d || 1) / K.larg, [esc, some] = manobra(o.manobra, t % 2.6, e, g), chega = ss(0, .5, t - nave.troca), pu = nave.pulso ? Math.max(0, 1 - (t - nave.pulso) * 3) : 0, a = gn + giro + Math.sin(t * .4) * .10;
    g.rotation.set(Math.sin(t * .9) * .015, a, Math.sin(t * .75) * .03); const dz = g.userData.dz, dx = g.userData.dx; g.position.set(NAVE_POS[0] + Math.sin(a) * dz + Math.cos(a) * dx, NAVE_POS[1] + Math.sin(t * 1.2) * .08 + (1 - chega) * 1.6, NAVE_POS[2] + Math.cos(a) * dz - Math.sin(a) * dx); e.scale.setScalar(S * e.userData.k * (.6 + .4 * chega) * (1 + pu * .05));
    N3.ajustarClone(K, { ...kit.vis, cor: kit.cor, cor2: kit.cor2, tempo: t, piso: .10 + pu * .35 }); bolha.visible = esc > .01; if (bolha.visible) { bolha.position.copy(g.position); bolha.scale.setScalar(some ? 2.2 + (1 - esc) * 2.2 : 4.1); bolha.material.uniforms.uA.value = esc; }
  } else bolha.visible = false;
  prato.material.opacity = .65 + .3 * Math.sin(t * 2.4); P.U.uT.value = t; for (const q of [eu, ...amigos]) if (q.b.contorno) { q.b.contorno.uniforms.uTela.value.set(w, h); q.b.contorno.uniforms.uPx.value = Math.max(1, h / 340 * 1.1); }
  ren.setViewport(0, 0, w, h); ren.setClearColor(0x15142a, 1); ren.clear(); ren.render(cena, cam); ctx.imageSmoothingEnabled = true; ctx.drawImage(ren.domElement, 0, 0, w, h);
  const c1 = V(eu.g.position.x, 1.6, eu.g.position.z).project(cam), c2 = V(eu.g.position.x, 3.1, eu.g.position.z).project(cam); telaEu = [c1.x * .5 + .5, .5 - c1.y * .5, Math.abs(c2.y - c1.y) * .5];
  if (nave && aba === 'rastro') { nave.g.updateMatrixWorld(true); rastro(ctx, o.rastro, w, h, t, dt); jato(ctx, o.rastro, w, h, t); } else fumos = [];
  return true;
}
