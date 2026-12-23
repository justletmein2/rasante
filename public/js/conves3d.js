// Tela inicial, sala e fim de jogo: o convés do porta-aviões no pôr do sol, com a sua nave na pista e o piloto do lado.
// Na sala, cada amigo que entra estaciona a nave dele. Na hora de jogar, todo mundo decola (lancar()).
// Usa o renderizador do cockpit (cabine.js), igual ao hangar3d.js.
import * as N3 from './nave3d.js';
import * as CB from './cabine.js';
import { palco, Malha, cor, mix, cl, ss, hh, MACIO } from './art3d.js';
import { criarBoneco, carregarBoneco, doLook } from './boneco3d.js';

const DIR = new URL('../modelos/pilotos/', import.meta.url).href, arq = {}, ler = n => arq[n] || (arq[n] = carregarBoneco(DIR + n + '.json'));
let T = null, ren = null, cena = null, cam = null, P = null, pronto_ = false, pedindo = null, falhou_ = false, mar = null, fundo = null, vapor = [], fogos = [], balizas = null;
let gente = [], pedido = 0, chave = '', saida = -1, festaEm = -9, telaEu = null, incSol = null, tUlt = null, vista = null;
let escala = 1, mede = { n: 0, s: 0 };
export const pronta = () => pronto_ && !!gente[0]; export const falhou = () => falhou_;
const V = (...a) => new T.Vector3(...a), agora = () => performance.now() / 1000;
// vagas no convés: x, z e giro da nave; onde fica o piloto (x, z)
const VAGAS = [[0.9, 0, 0.40, -3.9, 2.4], [-5.4, -10.5, 0.32, -9.3, -8.4], [8.6, -9.5, 0.20, 4.9, -7.6], [1.6, -21.5, 0.24, -2.3, -19.5]];
const SOL = [-9, 8.2, -150];

function construir() {
  const M = Malha(), F = Malha(), c = h => cor(h), sobe = [0, 1, 0];
  const caixa = (x, y, z, sx, sy, sz, k, topo) => { const a = c(k), t = topo ? c(topo) : a.map(v => Math.min(1, v * 1.15)), b = a.map(v => v * .7), X = [x - sx / 2, x + sx / 2], Y = [y, y + sy], Z = [z - sz / 2, z + sz / 2], p = (i, j, l) => [X[i], Y[j], Z[l]], R = hh(x * 9, y * 7, z * 5);
    for (const [q, f, u, v] of [[[p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)], [0, 0, 1], b, a], [[p(0, 0, 0), p(1, 0, 0), p(1, 1, 0), p(0, 1, 0)], [0, 0, -1], b, a], [[p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)], [-1, 0, 0], b, a], [[p(1, 0, 0), p(1, 0, 1), p(1, 1, 1), p(1, 1, 0)], [1, 0, 0], b, a], [[p(0, 1, 0), p(1, 1, 0), p(1, 1, 1), p(0, 1, 1)], sobe, t, t]]) M.quad(...q, u, u, v, v, MACIO, [.75, .75, 1, 1], R, 0, f); };
  // piso: chapas com o reflexo do sol correndo pela pista
  const borda = z => z < -30 ? mix(15, 9.5, cl((-30 - z) / 32, 0, 1)) : 15;
  for (let j = -21; j < 26; j++) for (let i = -5; i < 5; i++) { const z0 = j * 3, z1 = z0 + 3, g = .03, k = .94 + hh(i, j, 3) * .11, px = (u, z) => u / 5 * borda(z);
    const q = (x, z) => { const s = Math.exp(-((x - z * .19 + 1.4) ** 2) / mix(16, 90, cl((z + 60) / 70, 0, 1))) * ss(16, -52, z); return [mix(.215, .98, s * .78) * k, mix(.205, .62, s * .74) * k, mix(.330, .46, s * .66) * k]; };
    const a = [px(i, z0) + g, 0, z0 + g], b = [px(i + 1, z0) - g, 0, z0 + g], d = [px(i + 1, z1) - g, 0, z1 - g], e = [px(i, z1) + g, 0, z1 - g]; F.quad(a, b, d, e, q(a[0], a[2]), q(b[0], b[2]), q(d[0], d[2]), q(e[0], e[2]), MACIO, 1, hh(i, j), 0, sobe); }
  const esc = c('#17142a'); F.quad([-14.9, -.02, 78], [14.9, -.02, 78], [14.9, -.02, -30], [-14.9, -.02, -30], esc, esc, esc, esc, MACIO, 1, .5, 0, sobe); F.quad([-14.9, -.02, -30], [14.9, -.02, -30], [9.4, -.02, -63], [-9.4, -.02, -63], esc, esc, esc, esc, MACIO, 1, .5, 0, sobe);
  const faixa = (x0, z0, x1, z1, w, k, y = .014) => { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), nx = -dz / l * w / 2, nz = dx / l * w / 2, h = c(k); F.quad([x0 + nx, y, z0 + nz], [x1 + nx, y, z1 + nz], [x1 - nx, y, z1 - nz], [x0 - nx, y, z0 - nz], h, h, h, h, MACIO, 1, .5, 0, sobe); };
  // pintura da pista: catapulta no meio, faixas da borda e o tracejado
  for (const s of [-1, 1]) { faixa(1.3 + s * 4.7, 77, .4 + s * 4.7, -62, .20, '#f4e4c4'); faixa(s * 13.6, 77, s * 13.6, -30, .28, '#f2a33a'); faixa(s * 13.6, -30, s * 8.5, -62, .28, '#f2a33a'); }
  faixa(1.3, 77, .4, -62, .34, '#0f0d1e'); for (let i = 0; i < 13; i++) { const z = -5.4 - i * 4.3; faixa(1.9, z, 1.88, z - 2.2, .24, '#ffd58a'); faixa(-.1, z, -.12, z - 2.2, .24, '#ffd58a'); }
  // defletor de jato atrás da nave, e o lançador
  caixa(.9, 0, -3.0, .7, .22, 1.3, '#e0483c');
  // ilha do porta-aviões (torre), do lado direito
  caixa(11.6, 0, -30, 5.2, 6.2, 12, '#3f3c62'); caixa(11.4, 6.2, -30.5, 4.4, 3.0, 8.6, '#4a466e'); caixa(11.2, 9.2, -31, 3.4, 2.0, 5.4, '#3f3c62'); caixa(11.2, 11.2, -31, 1.1, 5.2, 1.1, '#332f52'); caixa(11.2, 13.4, -31, 5.4, .28, .5, '#332f52'); caixa(11.2, 15.0, -31, 3.4, .24, .4, '#332f52'); caixa(12.4, 9.2, -34.5, 2.4, 4.6, 2.4, '#332f52', '#1d1a30');
  for (let i = 0; i < 5; i++) caixa(9.75 + i * .86, 7.6, -26.12, .62, .8, .14, '#ffd98c', '#ffd98c'); for (let i = 0; i < 6; i++) caixa(9.12, 7.6, -27 - i * 1.3, .14, .8, .9, '#ffb765', '#ffb765'); for (let i = 0; i < 4; i++) caixa(9.8 + i * .9, 9.9, -28.2, .6, .7, .14, '#ffe6ac', '#ffe6ac');
  caixa(9.0, 1.6, -30, .16, 2.9, 5.2, '#f08a34');
  // carrinhos, caixas e mísseis esperando na beirada
  caixa(-12.0, 0, -2.6, 1.7, 1.2, 1.7, '#8a5a3c'); caixa(-11.9, 1.2, -2.7, 1.2, .9, 1.2, '#b57a45'); caixa(-12.3, 0, -.2, 1.4, .9, 1.4, '#5f7a4c');
  caixa(11.6, .5, -3.2, 1.6, .16, 3.0, '#5b5f86'); for (const [a, b] of [[-.6, -1.1], [.6, -1.1], [-.6, 1.1], [.6, 1.1]]) M.cone(11.6 + a, 0, .5, -3.2 + b, .2, .2, 8, c('#1d1a2c'), c('#1d1a2c'), MACIO, 1);
  for (let i = 0; i < 2; i++) { const x = 11.2 + i * .75, S = (q, r) => Array.from({ length: 8 }, (_, m) => [x + Math.cos(m * .7854) * r, .92 + Math.sin(m * .7854) * r, q]), w = c('#ece4d4'), v = c('#e0483c'); M.fita([S(-5.1, .01), S(-4.6, .24)], () => [v, v, MACIO, 0]); M.fita([S(-4.6, .24), S(-1.7, .24)], () => [w, w, MACIO, 0]); }
  return [M, F];
}
// céu pintado: degradê, sol baixo e bancos de nuvens lapidadas com a barriga acesa
function ceu() {
  const L = 2048, A = 1024, H = 820, cv = document.createElement('canvas'); cv.width = L; cv.height = A; const x = cv.getContext('2d'), R = n => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };
  const g = x.createLinearGradient(0, 0, 0, H); [[0, '#2c2f6b'], [.30, '#5a4c92'], [.55, '#b0608c'], [.75, '#ef8a63'], [.90, '#ffc074'], [1, '#ffe9ae']].forEach(([p, k]) => g.addColorStop(p, k)); x.fillStyle = g; x.fillRect(0, 0, L, A);
  const sx = L / 2 + SOL[0] / 300 * L, sy = H - 48, s = x.createRadialGradient(sx, sy, 10, sx, sy, 560); s.addColorStop(0, 'rgba(255,253,228,1)'); s.addColorStop(.085, 'rgba(255,250,214,1)'); s.addColorStop(.10, 'rgba(255,226,150,.60)'); s.addColorStop(.35, 'rgba(255,190,120,.26)'); s.addColorStop(1, 'rgba(255,170,110,0)'); x.fillStyle = s; x.fillRect(0, 0, L, H);
  const poli = (a, b, r, f, n = 7, ach = .62) => { x.beginPath(); for (let v = 0; v < n; v++) { const q = v / n * 6.283 + f, k = r * (.86 + R(f * 91 + v) * .28); x.lineTo(a + Math.cos(q) * k, b + Math.sin(q) * k * ach); } x.fill(); };
  const banco = (cx, cy, w, h, sem, k) => {   // sombra roxa em cima, corpo rosado, borda de baixo dourada
    const N = 54, bola = []; for (let i = 0; i < N; i++) { const u = i / (N - 1) * 2 - 1, cume = .35 + .65 * Math.abs(Math.sin(u * 4.1 + sem)), alt = (1 - Math.abs(u) ** 1.7) * h * cume; bola.push([cx + u * w + (R(sem + i) - .5) * w * .05, cy - alt * R(sem + i * 3), h * (.17 + R(sem + i * 7) * .22) * (1.15 - Math.abs(u) * .8)]); }
    bola.sort((a, b) => a[1] - b[1]); const [e, m, l] = k;
    x.fillStyle = l; for (const [a, b, r] of bola) poli(a + Math.sign(sx - a) * r * .10, b + r * .13, r, a, 9, .56); x.fillStyle = m; for (const [a, b, r] of bola) poli(a, b, r, a, 9, .56); x.fillStyle = e; for (const [a, b, r] of bola) if (b < cy - h * .14) poli(a - Math.sign(sx - a) * r * .12, b - r * .12, r * .74, a + 1, 9, .5);
  };
  const longe = ['#8d5f97', '#c4747f', '#ffc48c'], perto = ['#5b4c8c', '#96608f', '#ff9f70'];
  [[260, 560, 250, 88], [780, 640, 210, 58], [1420, 610, 260, 80], [1820, 520, 250, 110], [1090, 520, 160, 46]].forEach(([a, b, w, h], i) => banco(a, b, w, h, i * 50 + 3, longe)); [[90, 380, 300, 120], [1660, 330, 330, 130], [760, 330, 210, 64], [1240, 210, 240, 70], [420, 160, 220, 58]].forEach(([a, b, w, h], i) => banco(a, b, w, h, i * 60 + 400, perto));
  for (let i = 0; i < 26; i++) { x.fillStyle = 'rgba(255,214,160,.30)'; const a = R(i + 700) * L, b = 690 + R(i + 740) * 90, w = 60 + R(i + 760) * 170; x.fillRect(a, b, w, 3 + R(i) * 5); }
  // navios da escolta no horizonte
  x.fillStyle = '#6b4a78'; for (const [a, k] of [[560, 1.1], [1320, 1.5], [1520, .8]]) { x.beginPath(); [[0, -9], [84, -9], [74, 3], [9, 3]].forEach(([p, q]) => x.lineTo(a + p * k, H + q * k)); x.fill(); x.fillRect(a + 28 * k, H - 24 * k, 22 * k, 18 * k); x.fillRect(a + 37 * k, H - 40 * k, 3 * k, 18 * k); }
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.wrapS = 1002; t.repeat.x = 3; t.offset.x = 1;   // 1002 = espelhado: o céu continua pros lados em tela larga
  return t;
}
export async function iniciar() {
  if (pronto_ || pedindo) return pedindo; return (pedindo = (async () => { try {
    const b = await CB.base(); if (!b) throw Error(CB.erro() || 'sem 3D'); ({ T, ren } = b); cena = new T.Scene(); cam = new T.PerspectiveCamera(34, 1, .5, 1800);
    P = palco(T, cena, 0, o => o, { solDir: [-0.55, 0.80, 0.62], sol: [.70, .54, .44], sombra: [.42, .34, .52], ceuLuz: [.62, .52, .66], rebote: [.24, .14, .12], ar: '#ffb676', arK: 0, hemi: [0xffdcc8, 0x5a4a78, 1.55], solLuz: 0xffdcc0, solForca: 2.5 });
    const S = P.sol.shadow; Object.assign(S.camera, { left: -12, right: 12, top: 12, bottom: -10, near: 1, far: 70 }); S.camera.updateProjectionMatrix(); S.mapSize.set(1024, 1024); S.normalBias = .05; S.bias = -.0008; P.sol.position.copy(P.dir).multiplyScalar(30).add(V(-1, 1, -2)); P.sol.target.position.set(-1, 1, -2);
    const contra = new T.DirectionalLight(0xff9448, 3.4); contra.position.set(-5, 6, -20); cena.add(contra);
    const [M, F] = construir(), cv = P.malha(F, P.solido, false); cena.add(P.malha(M, P.solido, true), cv);
    const fd = new T.Mesh(new T.PlaneGeometry(900, 150), new T.MeshBasicMaterial({ map: ceu(), toneMapped: false, depthWrite: false, depthTest: false })); fd.position.z = -150; fd.renderOrder = -2; fundo = fd; cena.add(fd);   // o horizonte fica na altura da câmera
    // mar: cacos de água com o caminho do sol
    mar = new T.Mesh(new T.PlaneGeometry(1500, 1500), new T.ShaderMaterial({ uniforms: { uT: P.U.uT, uTinta: { value: P.tinta }, uCam: { value: V(0, 0, 0) } }, vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec3 vW; uniform float uT; uniform vec3 uCam; uniform sampler2D uTinta; void main(){ vec2 p=vW.xz; float z=max(0.,20.-p.y), d=1.-exp(-z/240.); float n=texture2D(uTinta,p*vec2(.010,.026)+vec2(uT*.004,uT*.011)).g*.6+texture2D(uTinta,p*vec2(.023,.061)-vec2(uT*.006,-uT*.013)).b*.4;
        vec3 c=mix(vec3(.135,.165,.36),vec3(.93,.60,.47),pow(d,1.8)); c=mix(c,c*1.35+vec3(.10,.05,.04),smoothstep(.50,.56,n)*(1.-d*.6)); c=mix(c,c*.78,smoothstep(.44,.38,n)*.8); float x=(p.x-uCam.x-(uCam.y-p.y)*uCam.z)/(7.+z*.07); float s=exp(-x*x)*smoothstep(.55-.20*exp(-x*x),.60,n+.10*d); c=mix(c,vec3(1.,.87,.60),s*.95); c=mix(c,vec3(1.,.80,.56),smoothstep(.80,1.,d)*.80); gl_FragColor=vec4(c,1.); }` })); mar.rotation.x = -Math.PI / 2; mar.position.set(0, -13, -710); cena.add(mar);
    // luzinhas da borda da pista
    const bp = []; for (const s of [-1, 1]) for (let i = 0; i < 15; i++) { const z = 9 - i * 4.8; bp.push(.9 + s * 5.3 - (9 - z) * .0065, .16, z); } const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(bp, 3));
    balizas = new T.Points(bg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: P.U.uT, uK: { value: 1 } }, vertexShader: 'varying float vA; uniform float uT,uK; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); vA=.55+.75*pow(max(0.,sin(uT*3.+position.z*.22)),6.); gl_PointSize=uK/-p.z; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-r),2.4)*vA+smoothstep(.30,.16,r)*.9; gl_FragColor=vec4(vec3(.50,.86,1.)*a,1.); }' })); cena.add(balizas);
    // vapor da catapulta
    const vc = document.createElement('canvas'); vc.width = vc.height = 64; const vx = vc.getContext('2d'), vg = vx.createRadialGradient(32, 32, 2, 32, 32, 31); vg.addColorStop(0, 'rgba(255,236,220,.9)'); vg.addColorStop(1, 'rgba(255,220,210,0)'); vx.fillStyle = vg; vx.fillRect(0, 0, 64, 64); const vt = new T.CanvasTexture(vc), vg2 = new T.PlaneGeometry(1, 1);
    for (let i = 0; i < 16; i++) { const s = new T.Mesh(vg2, new T.MeshBasicMaterial({ map: vt, transparent: true, depthWrite: false, opacity: 0, toneMapped: false })); s.userData.f = i / 16; cena.add(s); vapor.push(s); }
    for (let i = 0; i < 48; i++) { const g = new T.Mesh(vg2, new T.MeshBasicMaterial({ map: vt, color: 0xff9a3c, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); g.visible = false; cena.add(g); fogos.push(g); }
    pronto_ = true; } catch (e) { falhou_ = true; console.warn('convés 3D:', e); } })());
}
const sombrear = g => g.traverse(o => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true; } });
async function montar(q, i) {
  const [x, z, a, px, pz] = VAGAS[i], L = doLook(q.look), b = criarBoneco(T, await ler(L.tipo), P, o => o, L.cores, 1.6, L.modelo), g = new T.Group(); g.add(b.raiz); g.position.set(px, 0, pz); g.rotation.y = -px * .02 + .22; g.scale.setScalar(.98 * (L.tipo === 'morcego' ? .92 : 1));
  const r = { b, g, i, q, vaga: VAGAS[i], chegou: agora() }; nave(r); return r;
}
function nave(r) {   // a nave pode carregar depois do boneco
  const k = r.q.kit; if (r.n || !k.m3d || !N3.pronto(k.m3d)) return; const K = N3.clonar(k.m3d), n = new T.Group(); n.add(K.raiz); K.raiz.position.set(0, 0, 0); K.raiz.rotation.set(0, 0, 0); K.raiz.scale.setScalar(1); n.scale.setScalar(6.6 * Math.min(1.08, k.tam3d || 1) / K.larg); N3.vestirClone(K, k.m3d, k.vis, k.cor); sombrear(n); r.n = n; r.K = K; if (r.naCena) cena.add(n);
}
const tirar = r => { cena.remove(r.g); if (r.n) cena.remove(r.n); r.g.traverse(m => { if (m.isMesh && m.geometry) m.geometry.dispose(); }); };
// lista = [{ look, kit }], o primeiro sou eu. Só refaz quem mudou.
export async function vestir(lista) {
  await iniciar(); if (!pronto_) return; const ch = lista.slice(0, 4).map(q => JSON.stringify([q.look, q.kit.m3d, q.kit.cor, q.kit.vis])), tudo = ch.join('|'); if (tudo === chave) return; chave = tudo; const n = ++pedido;
  const novo = await Promise.all(ch.map((c, i) => gente[i] && gente[i].ch === c ? gente[i] : montar(lista[i], i).then(r => { r.ch = c; if (gente[i]) r.chegou = -9; return r; }))); if (n !== pedido) return;
  for (const r of gente) if (!novo.includes(r)) tirar(r); for (const r of novo) if (!r.naCena) { r.naCena = true; cena.add(r.g); if (r.n) cena.add(r.n); } gente = novo;
}
export const DECOLAGEM = 1.55;   // segundos
export function lancar() { if (!pronta()) return false; saida = agora(); return true; }
export const diag = () => ({ tri: ren.info.render.triangles, cham: ren.info.render.calls, escala });
export const lancando = () => { if (saida < 0) return false; if (agora() - saida < DECOLAGEM) return true; saida = -1; return false; };
export const nitido = () => { escala = 1; mede.n = -1e9; };   // só pra foto de teste
export const comemorar = () => { festaEm = agora(); };
export function tocarEm(fx, fy) { if (!telaEu) return false; const [x, y, r, a] = telaEu; if (Math.abs(fx - x) > r * .8 / a || Math.abs(fy - y) > r * 1.3) return false; festaEm = agora(); return true; }

// modo: 'inicio' | 'sala' | 'fim'; livre = [esquerda, cima, direita, baixo] da área sem interface (0..1), pra centralizar a nave nela
export function desenhar(ctx, W, H, t, modo, livre) {
  if (!pronta()) return false; const bruto = tUlt == null ? .016 : t - tUlt, dt = cl(bruto, 0, .1); tUlt = t;
  // se o celular não acompanha, a cena fica um pouco menos nítida em vez de engasgar
  if (bruto < .5) { mede.s += bruto; if (++mede.n >= 40) { const q = mede.s / mede.n; if (q > .026 && escala > .72) escala *= .86; mede = { n: 0, s: 0 }; } }
  const w = Math.round(W * escala), h = Math.round(H * escala); if (ren.domElement.width !== w || ren.domElement.height !== h) ren.setSize(w, h, false);
  const [e, c, d, b] = livre, lw = (d - e) * W, lh = (b - c) * H, voo = saida >= 0 ? t - saida : -1, grupo = gente.length > 1 ? 1 : 0;
  // distância pra nave caber na área livre
  const fov = 34, meia = Math.tan(fov * Math.PI / 360), precisaW = [12.9, 15.8, 19.8, 20.2][gente.length - 1] * H / lw, precisaH = (grupo ? 11 : 7.6) * H / lh, dist = Math.max(precisaW, precisaH) / (2 * meia), alvo = [.19 - grupo * .07, dist, [-1.4, -2.7, -.6, -.6][gente.length - 1], grupo ? 3.0 : 2.35, (e + d) / 2 - .5, (c + b) / 2 - .5, grupo * 3.6];
  if (!vista || Math.abs(vista[1] - dist) > 40) vista = [...alvo]; const k = 1 - Math.exp(-dt * 3.6); alvo.forEach((v, i) => { vista[i] += (v - vista[i]) * k; });
  const [ang0, D, tx, ty, ox, oy, altG] = vista, ang = ang0 + Math.sin(t * .16) * .03, sobeC = voo > 0 ? ss(0, DECOLAGEM, voo) : 0;
  cam.fov = fov; cam.aspect = w / h; cam.position.set(tx + Math.sin(ang) * D, 2.7 + D * .045 + altG, Math.cos(ang) * D); { const n = gente[0].n, q = voo > 0 && n ? ss(.35, 1.1, voo) * .8 : 0; cam.lookAt(mix(tx, n ? n.position.x : 0, q), mix(ty, n ? n.position.y : 0, q) + sobeC * 1.2, mix(0, n ? n.position.z : 0, q)); } if (voo > 0) { const q = Math.exp(-voo * 2.2) * .10; cam.position.x += Math.sin(voo * 61) * q; cam.position.y += Math.sin(voo * 73) * q; }
  cam.setViewOffset(w, h, -ox * w, -oy * h, w, h); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // o sol fica sempre no mesmo ponto da tela, entre o piloto e a nave; o brilho no mar aponta pra ele
  const q0 = V((e + d) - 1 - .16 * lw / W * 2, 0, .5).unproject(cam).sub(cam.position), inc = voo > 0 && incSol != null ? incSol : (incSol = q0.x / -q0.z); fundo.position.set(cam.position.x + inc * (cam.position.z + 150) - SOL[0], cam.position.y - (cam.position.y + 13) / (1460 + cam.position.z) * (cam.position.z + 150) * .92 + 150 * (820 / 1024 - .5), -150); mar.material.uniforms.uCam.value.set(cam.position.x, cam.position.z, inc);
  const festa = Math.max(0, Math.min(1, (t - festaEm) * 8, (2.2 - (t - festaEm)) * 5));
  for (const r of gente) {
    nave(r); const [x, z, a, px, pz] = r.vaga, chega = ss(0, .9, t - r.chegou), f = voo - r.i * .12;
    r.b.animar(t + r.i * 1.7, r.i ? (modo === 'fim' ? festa : 0) : festa, [.1, 0]);
    // na decolagem o piloto pula pra dentro da nave
    const pulo = voo >= 0 ? ss(0, .26, voo) : 0; r.g.visible = pulo < 1; r.g.position.set(mix(px, x, pulo), Math.sin(pulo * Math.PI) * 1.6 + pulo * 1.6, mix(pz, z, pulo)); r.g.scale.setScalar(Math.max(.02, chega * (1 - pulo * .6) * .98 * (r.b && r.q.look && r.q.look.tipo === 'dracula' ? .92 : 1)));
    if (!r.n) continue; const u = Math.max(0, f - .30), corre = u * u * 74, alto = Math.max(0, u - .34), y = 1.62 + Math.sin(t * 1.15 + r.i * 2) * .07 + alto * alto * 17;
    r.n.position.set(x + Math.sin(-a) * corre * (r.i ? .25 : .10), y + (1 - chega) * 9, z - corre - (1 - chega) * 14 * (r.i ? 1 : 0)); r.n.rotation.set(Math.sin(t * .8 + r.i) * .012 + ss(0, .5, alto) * .34 - (f > .1 && f < .34 ? .05 : 0), a * (voo >= 0 ? 1 - ss(0, .4, voo) : 1), Math.sin(t * .7 + r.i) * .025 + ss(.1, .8, alto) * (r.i % 2 ? .5 : -.35));
    N3.ajustarClone(r.K, { ...r.q.kit.vis, cor: r.q.kit.cor, cor2: r.q.kit.cor2, tempo: t, piso: .10 + (f > 0 ? .15 : 0) });
  }
  let nf = 0; for (const r of gente) if (r.n) { r.n.updateMatrixWorld(true); const f = ss(.12, .42, voo - r.i * .12), tras = V(0, 0, 1).transformDirection(r.n.matrixWorld);
    for (const bc of (r.K.bocais || []).slice(0, 4)) { const p0 = bc.getWorldPosition(V(0, 0, 0)); for (let j = 0; j < 3 && nf < fogos.length; j++) { const g = fogos[nf++], tr = 1 + Math.sin(t * 47 + j * 2 + nf) * .12; g.visible = voo > 0 ? r.n.visible : j === 0; g.position.copy(p0).addScaledVector(tras, .12 + j * .85 * f); g.quaternion.copy(cam.quaternion); g.scale.setScalar((.60 + f * (.95 - j * .26)) * tr); g.material.opacity = (.30 + f * .45) * (1 - j * .22); } } }
  for (; nf < fogos.length; nf++) fogos[nf].visible = false;
  for (const s of vapor) { const u = (t * .17 + s.userData.f) % 1, i = s.userData.f * 16, forte = voo > 0 ? 1 + ss(.1, .5, voo) * 2.4 : 1; s.position.set(.9 + (hh(i, 3, 1) - .5) * 1.0 + u * 2.6, .25 + u * 1.7 * forte, voo > 0 ? 1.5 - hh(i, 5, 2) * 5 : -4 - hh(i, 5, 2) * 26); s.quaternion.copy(cam.quaternion); s.scale.setScalar((1.0 + u * 3.6) * (forte * .5 + .5)); s.material.opacity = Math.min(1, u * 5) * (1 - u) * (voo > 0 ? .26 : .19) * Math.min(forte, 1.6); }
  balizas.material.uniforms.uK.value = h * 1.05; P.U.uT.value = t; for (const r of gente) if (r.b.contorno) { r.b.contorno.uniforms.uTela.value.set(w, h); r.b.contorno.uniforms.uPx.value = Math.max(1, h / 700); }
  ren.setViewport(0, 0, w, h); ren.setClearColor(0x2c2f6b, 1); ren.clear(); ren.render(cena, cam); ctx.imageSmoothingEnabled = true; ctx.drawImage(ren.domElement, 0, 0, W, H);
  const o = gente[0].g.position, c1 = V(o.x, 1.6, o.z).project(cam), c2 = V(o.x, 3.1, o.z).project(cam); telaEu = [c1.x * .5 + .5, .5 - c1.y * .5, Math.abs(c2.y - c1.y) * .5, W / H];
  return true;
}
