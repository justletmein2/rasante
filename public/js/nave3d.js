// Naves em 3D de verdade (modelos .glb feitos no Blender), desenhadas por cima do jogo 2D.
// Um único renderizador WebGL pequeno: a cada nave, ajusta cor/inclinação, renderiza e "carimba" no canvas do jogo.
let T = null, ren = null, cena = null, cam = null, carregando = null;
const modelos = {};           // nome -> { raiz, pintura: [materiais], luzes: [materiais] }
const TAM = 224;              // pixels do quadradinho onde a nave é renderizada
const VISTA = 5.2;            // meia-largura da vista (unidades do modelo)

// diagnóstico (o recorte de teste mostra na tela): por que o 3D não ligou
// peça de vários materiais vira grupo + filhos com o mesmo nome: só o grupo gira
const raizDe = (o, re) => re.test(o.name) && !(o.parent && re.test(o.parent.name));
export const diag = { erro: null, perdido: false };
async function iniciar() {
  if (carregando) return carregando;
  carregando = (async () => {
    try { T = await import('./vendor/three-gltf.min.js'); } catch (e) { diag.erro = 'three: ' + (e && e.message || e); throw e; }
    const c = document.createElement('canvas'); c.width = c.height = TAM;
    c.addEventListener('webglcontextlost', e => { e.preventDefault(); diag.perdido = true; });
    c.addEventListener('webglcontextrestored', () => { diag.perdido = false; });
    try { ren = new T.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }); } catch (e) { diag.erro = 'WebGL: ' + (e && e.message || e); throw e; }
    ren.setClearColor(0x000000, 0); ren.outputColorSpace = T.SRGBColorSpace; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 0.9;
    cena = new T.Scene();
    cena.add(new T.HemisphereLight(0xdfe9ff, 0x2a2f3a, 1.2));
    const sol = new T.DirectionalLight(0xffffff, 2.6); sol.position.set(-4, 8, -3); cena.add(sol);   // sol no alto, à esquerda
    cam = new T.OrthographicCamera(-VISTA, VISTA, VISTA, -VISTA, 0.1, 100);
    // mesma inclinação da câmera do jogo: olha pra frente (-Z do modelo) e pra baixo, 35° fora da vertical
    olharDe(35);
  })();
  return carregando;
}
let angCam = null;
function olharDe(graus) { // câmera inclinada 'graus' fora da vertical, olhando pra frente (-Z do modelo)
  if (angCam === graus) return; angCam = graus;
  const a = graus * Math.PI / 180; cam.position.set(0, Math.cos(a) * 20, Math.sin(a) * 20); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0);
}
export function carregar(nome, url) {
  if (modelos[nome]) return;
  modelos[nome] = null;
  iniciar().then(() => new T.GLTFLoader().load(url, g => {
    const raiz = g.scene, pintura = [], luzes = [], rotores = [];
    const caixa = new T.Box3().setFromObject(raiz), centro = caixa.getCenter(new T.Vector3());
    if (!/^torre/.test(nome)) raiz.position.sub(centro);   // 'torre*' gira em volta da origem do modelo (o pivô do canhão)
    const pivo = new T.Group(); pivo.add(raiz);
    const giros = [], nomeados = [];
    raiz.traverse(o => { if (raizDe(o, /^Giro/)) giros.push(o); if (o.name) nomeados.push(o); });
    raiz.traverse(o => { if (raizDe(o, /^Rotor/)) rotores.push(o); if (raizDe(o, /^Prop/)) { o.userData.prop = true; rotores.push(o); } });
    raiz.traverse(o => { if (!o.isMesh) return; const m = o.material;
      if (/^Pintura/.test(m.name)) { m.userData.base = m.color.clone(); pintura.push(m); }
      if (/^Escudo/.test(m.name)) { m.transparent = true; m.opacity = 0.32; m.depthWrite = false; }
      if (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.1) { m.userData.brilho = m.emissiveIntensity || 1; luzes.push(m); } });
    const novo = nomeados.some(o => /^Bocal/.test(o.name)) || /2\.glb/.test(url), T_CH = /mae2/.test(url) ? 1.5 : 1;
    for (const m of pintura) prepararPintura(m, novo);
    if (novo) raiz.traverse(o => { if (o.isMesh && /^(Casco|Rubro|Cinza|Escuro|Placa|Azul|Ouro)/.test(o.material.name) && !o.material.userData.chapa) { o.material.userData.chapa = [o.scale.x === 1 && o.parent ? o.parent.scale.x : o.scale.x, T_CH]; chapear(o.material, ...o.material.userData.chapa); } });
    const tam = new T.Box3().setFromObject(raiz).getSize(new T.Vector3());
    modelos[nome] = { larg: tam.x, raiz: pivo, pintura, luzes, rotores, giros, nomeados, ancoras: ancorasDe(raiz), extras: {}, novo };
  }, undefined, () => { modelos[nome] = false; }));
}
// ---------- extras do hangar: peça, emblema e pintura nas naves 3D ----------
// pontos de encaixe achados na própria malha: ponta da asa, nariz, cauda
function ancorasDe(raiz) {
  raiz.updateMatrixWorld(true);
  const pts = [], v = new T.Vector3();
  raiz.traverse(o => { if (!o.isMesh || /^(Rotor|Prop)/.test(o.name)) return; const a = o.geometry.attributes.position;
    for (let i = 0; i < a.count; i += 1) pts.push(v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).clone()); });
  let asa = pts[0], nariz = pts[0], cauda = pts[0], cima = -1e9;
  for (const p of pts) { if (p.x > asa.x) asa = p; if (p.z < nariz.z) nariz = p; if (p.z > cauda.z) cauda = p; if (p.y > cima) cima = p.y; }
  const meia = Math.max(asa.x, 0.8);
  // topo da superfície num ponto (x, z): a maior altura entre os vértices por perto
  const topo = (x, z, r = 0.45) => { let y = -1e9; for (const p of pts) if (Math.abs(p.x - x) < r && Math.abs(p.z - z) < r * 1.6) y = Math.max(y, p.y); return y > -1e9 ? y : 0; };
  const ex = meia * 0.9, ez = asa.z - 0.15, emX = meia * 0.55;
  let emZ = asa.z * 0.6; { let melhor = -1e9; for (const p of pts) if (Math.abs(p.x - emX) < 0.4 && p.y > melhor) { melhor = p.y; emZ = p.z; } }
  const tx = Math.min(meia * 0.35, 1.0), tz = cauda.z - 0.5, zm = nariz.z + (cauda.z - nariz.z) * 0.70;
  return { meio: [0, topo(0, zm, 0.45), zm], meia, asa: [ex, topo(ex, ez, 0.6) - 0.1, ez], canhao: [meia * 0.6, topo(meia * 0.6, ez) - 0.05, ez - 0.3], nariz: [nariz.x, nariz.y, nariz.z],
    emblema: [emX, topo(emX, emZ, 0.35) + 0.03, emZ], cauda: [tx, topo(tx, tz, 0.5), tz], cima };
}
let MAT = null;
function materiais() {
  if (MAT) return MAT;
  return (MAT = { escuro: new T.MeshStandardMaterial({ color: 0x1b1d24, metalness: 0.5, roughness: 0.45 }), metal: new T.MeshStandardMaterial({ color: 0x9aa3b2, metalness: 0.7, roughness: 0.3 }),
    tinta: new T.MeshStandardMaterial({ color: 0xff8a2a, metalness: 0.25, roughness: 0.45 }), branco: new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.6 }) });
}
function peca(M, tipo) {
  if (M.extras[tipo] !== undefined) return M.extras[tipo];
  const g = new T.Group(), A = M.ancoras, m = materiais(), s = Math.min(1.4, Math.max(0.7, A.meia / 3.2));
  const malha = (geo, mat, x, y, z, rx = 0, rz = 0) => { const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); g.add(o); return o; };
  for (const lado of (tipo === 'antena' ? [1] : [1, -1])) {
    if (tipo === 'tanques') { const [x, y, z] = A.asa, X = x * lado;
      malha(new T.CylinderGeometry(0.28 * s, 0.28 * s, 1.5 * s, 10), m.tinta, X, y - 0.2 * s, z, Math.PI / 2);
      malha(new T.SphereGeometry(0.28 * s, 10, 8), m.tinta, X, y - 0.2 * s, z - 0.75 * s); malha(new T.ConeGeometry(0.28 * s, 0.6 * s, 10), m.escuro, X, y - 0.2 * s, z + 1.05 * s, Math.PI / 2);
      malha(new T.BoxGeometry(0.08, 0.25 * s, 0.6 * s), m.escuro, X, y - 0.02, z); }
    else if (tipo === 'canhoes') { const [x, y, z] = A.canhao, X = x * lado;
      malha(new T.CylinderGeometry(0.1 * s, 0.1 * s, 2.2 * s, 8), m.escuro, X, y - 0.1, z - 1.0 * s, Math.PI / 2);
      malha(new T.CylinderGeometry(0.16 * s, 0.16 * s, 0.35 * s, 8), m.metal, X, y - 0.1, z - 2.05 * s, Math.PI / 2);
      malha(new T.CylinderGeometry(0.2 * s, 0.2 * s, 0.7 * s, 8), m.tinta, X, y - 0.1, z + 0.1, Math.PI / 2); }
    else if (tipo === 'antena') { const [x, y, z] = A.nariz;
      malha(new T.CylinderGeometry(0.05 * s, 0.07 * s, 1.4 * s, 6), m.metal, x, y, z - 0.65 * s, Math.PI / 2);
      malha(new T.SphereGeometry(0.1 * s, 8, 6), m.branco, x, y, z - 1.4 * s); }
    else if (tipo === 'farois') { const [x, y, z] = A.canhao, X = x * lado; malha(new T.CylinderGeometry(0.21 * s, 0.13 * s, 0.55 * s, 12), m.escuro, X, y + 0.20 * s, z - 0.55 * s, -Math.PI / 2); malha(new T.CylinderGeometry(0.23 * s, 0.23 * s, 0.10 * s, 12), m.metal, X, y + 0.20 * s, z - 0.84 * s, Math.PI / 2); malha(new T.SphereGeometry(0.175 * s, 12, 8), m.farol || (m.farol = new T.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xffe08a, emissiveIntensity: 2.2 })), X, y + 0.20 * s, z - 0.86 * s); }
    else if (tipo === 'asinhas') { const [, y0, zb] = A.meio, pm = m.pena || (m.pena = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0x8fa0c0, emissiveIntensity: 0.28, roughness: 0.7, side: T.DoubleSide })); for (let i = 0; i < 6; i++) { const a = (0.30 + i * 0.235), L = (1.75 - i * 0.17) * s, w = 0.20 * s, g2 = new T.SphereGeometry(1, 10, 6); g2.scale(L / 2, 0.055 * s, w); g2.translate(L / 2, 0, 0); const o = malha(g2, pm, lado * 0.30 * s, y0 + 0.14 * s - i * 0.012, zb + i * 0.13 * s); o.rotation.set(0, lado > 0 ? -a + 0.45 : Math.PI + a - 0.45, 0); o.rotateZ(0.34 - i * 0.05); } }
    else if (tipo === 'coroa') { if (lado < 0) continue; const ou = m.ouro || (m.ouro = new T.MeshStandardMaterial({ color: 0xffc53a, emissive: 0x8a4a00, emissiveIntensity: 0.35, metalness: 0.35, roughness: 0.35 })), ru = m.rubi || (m.rubi = new T.MeshStandardMaterial({ color: 0xff3050, emissive: 0xc01030, emissiveIntensity: 0.6 })), y = A.meio[1] + 0.02 * s, z = A.meio[2], R = 0.50 * s; malha(new T.CylinderGeometry(R, R * 0.94, 0.24 * s, 20, 1, true), ou, 0, y + 0.10 * s, z).material.side = T.DoubleSide; malha(new T.TorusGeometry(R * 0.96, 0.055 * s, 8, 24), ou, 0, y, z, Math.PI / 2); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, cx = Math.cos(a) * R, cz = z + Math.sin(a) * R; malha(new T.ConeGeometry(0.17 * s, 0.42 * s, 4), ou, cx, y + 0.38 * s, cz); malha(new T.SphereGeometry(0.075 * s, 8, 6), i % 2 ? ru : m.branco, cx, y + 0.62 * s, cz); } }
    else if (tipo === 'aletas') { const [x, y, z] = A.cauda;
      malha(new T.BoxGeometry(0.1, 1.3 * s, 1.1 * s), m.tinta, x * lado + 0.45 * lado * s, y + 0.4 * s, z, 0, -0.75 * lado);
      malha(new T.BoxGeometry(0.12, 0.35 * s, 0.7 * s), m.escuro, x * lado + 0.85 * lado * s, y + 0.8 * s, z + 0.2, 0, -0.75 * lado); }
  }
  return (M.extras[tipo] = g.children.length ? g : null);
}
const EMB = { asas: '#ffd35c', caveira: '#f6f1e4', estrela: '#ffe27a', raio: '#ffe27a', coracao: '#ff3d7f', patinha: '#ffffff' };
// desenha o emblema em tamanho grande (x, y = centro; r = raio): serve pra asa e pra lista do hangar
export function desenharEmblema(x, tipo, cx, cy, r) {
  const p = new Path2D(), P = (a, b) => [cx + a * r, cy + b * r];
  if (tipo === 'estrela') { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? 0.42 : 0.95; p.lineTo(...P(Math.cos(a) * k, Math.sin(a) * k)); } p.closePath(); }
  else if (tipo === 'raio') { [[0.30, -0.98], [-0.62, 0.14], [-0.06, 0.14], [-0.30, 0.98], [0.64, -0.24], [0.08, -0.24]].forEach(q => p.lineTo(...P(...q))); p.closePath(); }
  else if (tipo === 'coracao') { p.moveTo(...P(0, 0.88)); p.bezierCurveTo(...P(-1.25, 0.02), ...P(-0.92, -0.92), ...P(-0.40, -0.78)); p.bezierCurveTo(...P(-0.16, -0.74), ...P(0, -0.52), ...P(0, -0.36)); p.bezierCurveTo(...P(0, -0.52), ...P(0.16, -0.74), ...P(0.40, -0.78)); p.bezierCurveTo(...P(0.92, -0.92), ...P(1.25, 0.02), ...P(0, 0.88)); }
  else if (tipo === 'patinha') { const e = (a, b, u, v, g) => { const q = new Path2D(); q.ellipse(...P(a, b), u * r, v * r, g, 0, 7); p.addPath(q); }; e(0, 0.36, 0.50, 0.42, 0); e(-0.66, -0.10, 0.20, 0.29, -0.4); e(0.66, -0.10, 0.20, 0.29, 0.4); e(-0.25, -0.56, 0.21, 0.31, -0.12); e(0.25, -0.56, 0.21, 0.31, 0.12); }
  else if (tipo === 'asas') { for (const s of [-1, 1]) { const q = new Path2D(); q.moveTo(...P(s * 0.16, -0.20)); q.bezierCurveTo(...P(s * 0.50, -0.62), ...P(s * 0.85, -0.62), ...P(s * 1.10, -0.42)); q.lineTo(...P(s * 0.86, -0.18)); q.lineTo(...P(s * 0.90, -0.06)); q.lineTo(...P(s * 0.62, 0.10)); q.lineTo(...P(s * 0.64, 0.22)); q.lineTo(...P(s * 0.16, 0.34)); q.closePath(); p.addPath(q); } const c = new Path2D(); c.ellipse(...P(0, 0.06), r * 0.30, r * 0.38, 0, 0, 7); p.addPath(c); }
  else if (tipo === 'caveira') { const c = new Path2D(); c.ellipse(...P(0, -0.20), r * 0.66, r * 0.62, 0, 0, 7); p.addPath(c); const m = new Path2D(); m.rect(cx - r * 0.36, cy + r * 0.18, r * 0.72, r * 0.52); p.addPath(m); }
  else return; x.lineJoin = 'round'; x.strokeStyle = '#15131f'; x.lineWidth = r * 0.30; x.stroke(p); x.fillStyle = EMB[tipo]; x.fill(p);
  if (tipo === 'asas') { x.fillStyle = '#c8322e'; x.beginPath(); x.ellipse(...P(0, 0.06), r * 0.19, r * 0.26, 0, 0, 7); x.fill(); }
  if (tipo === 'caveira') { x.fillStyle = '#15131f'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(...P(s * 0.27, -0.14), r * 0.18, r * 0.21, 0, 0, 7); x.fill(); } x.beginPath(); x.moveTo(...P(0, 0.06)); x.lineTo(...P(0.10, 0.24)); x.lineTo(...P(-0.10, 0.24)); x.fill(); for (const a of [-0.13, 0.13]) x.fillRect(cx + (a - 0.03) * r, cy + r * 0.42, r * 0.06, r * 0.28); }
}
function texEmblema(tipo) { const c = document.createElement('canvas'); c.width = c.height = 128; desenharEmblema(c.getContext('2d'), tipo, 64, 64, 50); const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.generateMipmaps = true; tx.minFilter = T.LinearMipmapLinearFilter; return tx; }
function emblema(M, tipo) {
  const ch = 'emb_' + tipo; if (M.extras[ch] !== undefined) return M.extras[ch];
  if (!EMB[tipo]) return (M.extras[ch] = null);
  const tx = texEmblema(tipo);
  const mat = new T.MeshBasicMaterial({ map: tx, transparent: true, side: T.DoubleSide, depthWrite: false });
  const g = new T.Group(), A = M.ancoras, s = Math.min(1.2, Math.max(0.6, A.meia / 3.4)) * 1.05;
  for (const lado of [1, -1]) { const o = new T.Mesh(new T.PlaneGeometry(s, s), mat); o.rotation.x = -Math.PI / 2; o.position.set(A.emblema[0] * lado, A.emblema[1], A.emblema[2]); g.add(o); }
  return (M.extras[ch] = g);
}
// chapas: emendas finas e cada chapa num tom, calculadas na posição da peça (modelos novos, os que têm 'Bocal')
const CHAPAS = `
float hc(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5453);}
vec2 chapa(vec3 q, vec3 n, float t){ vec3 a=abs(n); vec2 u=a.y>.6?q.xz:(a.x>a.z?q.zy:q.xy); vec2 g=vec2(1.25,.92)*t; float l=floor(u.y/g.y); u.x+=hc(vec2(l,3.))*g.x; vec2 c=floor(u/g), f=(u/g-c)*g; vec2 e=min(f,g-f); float d=min(e.x,e.y), w=max(fwidth(u.x),fwidth(u.y)); float r=(1.-smoothstep(.014*t,.014*t+w*1.3,d))*clamp(.05*t/w,0.,1.); return vec2(r,.90+.18*hc(c+l)); }
`;
function chapear(m, esc, t) {
  m.onBeforeCompile = sh => { sh.uniforms.uEsc = { value: esc };
    sh.vertexShader = 'uniform float uEsc; varying vec3 vQ, vNL;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position * uEsc; vNL = normal;');
    sh.fragmentShader = 'varying vec3 vQ, vNL;\n' + CHAPAS + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n{ vec2 k = chapa(vQ, vNL, ${t.toFixed(2)}); diffuseColor.rgb *= k.y * (1. - .5 * k.x); }`); };
  m.customProgramCacheKey = () => 'chapa' + t.toFixed(2);
}
// pintura: desenho calculado na própria posição de cada ponto da nave (não precisa de mapa de textura)
const PADROES = { ouro: 6, relampago: 7, tigre: 8, galaxia: 9, lisa: 0, listras: 1, xadrez: 2, camuflagem: 3, chamas: 4, estrelas: 5 };
function prepararPintura(m, novo) {
  const u = m.userData.u = { uPad: { value: 0 }, uCor2: { value: new T.Color(0xffffff) }, uInv: { value: new T.Matrix4() }, uMeia: { value: 3 }, uPiso: { value: 0 } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = (novo ? 'varying vec3 vNL;\n' : '') + 'uniform mat4 uInv;\nvarying vec3 vPL;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPL = (uInv * modelMatrix * vec4(position, 1.0)).xyz;' + (novo ? ' vNL = normal;' : ''));
    sh.fragmentShader = (novo ? 'varying vec3 vNL;\n' + CHAPAS : '') + 'uniform int uPad; uniform vec3 uCor2; uniform float uMeia; uniform float uPiso;\nvarying vec3 vPL;\nfloat hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 q = vPL / uMeia * 3.0; vec3 c = diffuseColor.rgb; ${novo ? 'c /= max(vColor.rgb, vec3(.02));' : ''}
        if (uPad == 1) { float a = abs(q.x); if (a < 0.38 || (a > 0.62 && a < 0.82)) c = uCor2; }
        else if (uPad == 2) { if (mod(floor(q.x * 1.6) + floor(q.z * 1.6), 2.0) < 1.0) c = vec3(0.92); else c = vec3(0.08); }
        else if (uPad == 3) { float n = sin(q.x * 2.3 + sin(q.z * 1.7)) + sin(q.z * 2.9 + q.x * 1.1) + 0.6 * sin((q.x + q.z) * 4.1);
          c = n > 0.9 ? vec3(0.17,0.24,0.12) : n > -0.2 ? vec3(0.33,0.42,0.2) : n > -1.0 ? vec3(0.45,0.38,0.22) : vec3(0.22,0.2,0.14); }
        else if (uPad == 4) { float l = q.x * 2.6 + .35 * sin(q.z * 2.2), li = abs(fract(l) - .5) * 2.0, alt = .55 + .75 * hh(vec2(floor(l), 3.0)), f = q.z + .10 + alt * (1.0 - li * li) - .55; if (f > 0.0) c = f < .16 ? vec3(.42,.02,.02) : mix(vec3(1.0,.20,.03), vec3(1.0,.84,.16), clamp((f - .16) * .85, 0.0, 1.0)); }
        else if (uPad == 5) { c = vec3(0.07,0.1,0.28); vec2 cel = floor(q.xz * 3.0); if (hh(cel) > 0.82 && length(fract(q.xz * 3.0) - 0.5) < 0.16) c = vec3(1.0,0.97,0.8); }
        else if (uPad == 6) { float b = sin(q.x * 1.5 + q.z * 2.1) * .5 + .5, b2 = smoothstep(.86, 1.0, sin(q.x * 2.2 - q.z * 3.1 + 1.0)); c = mix(vec3(.62,.30,.0), vec3(1.0,.60,.05), b) + vec3(.20,.26,.20) * b2; }
        else if (uPad == 7) { c = mix(vec3(.030,.045,.13), vec3(.06,.11,.27), smoothstep(-3.0, 3.0, q.z)); float d = 9.0; for (int k = 0; k < 3; k++) { float fk = float(k), z = q.z * 1.5 + fk * 2.7, s = floor(z), f = fract(z), a = hh(vec2(s, fk)) - .5, b = hh(vec2(s + 1.0, fk)) - .5; d = min(d, abs(q.x - (fk - 1.0) * 1.55 - mix(a, b, f) * 1.5)); } c = mix(c, vec3(.35,.72,1.0), smoothstep(.34, .05, d) * .55); c = mix(c, vec3(1.0,.98,.72), smoothstep(.115, .065, d)); }
        else if (uPad == 8) { float w = q.z * 2.5 + .75 * sin(abs(q.x) * 2.3) + .30 * sin(q.x * 7.0 + q.z * 3.0), l = abs(fract(w * .5) - .5) * 2.0, g = .30 + .26 * sin(abs(q.x) * 3.4 + floor(w * .5) * 2.1); c = mix(vec3(1.0,.50,.09), vec3(1.0,.80,.46), smoothstep(.9, .1, abs(q.x)) * .7); if (l < g) c = vec3(.07,.045,.05); }
        else if (uPad == 9) { float n = sin(q.x * 1.3 + sin(q.z * 1.9 + .6) * 1.4) + sin(q.z * 1.6 - q.x * .8 + 1.3), m = sin(q.x * 2.7 - q.z * 1.4) + .6 * sin(q.z * 4.3 + q.x * 2.0); c = vec3(.022,.035,.12); c = mix(c, vec3(.06,.36,.52), smoothstep(-.2, 1.5, n) * .9); c = mix(c, vec3(.95,.30,.38), smoothstep(.75, 1.7, n + m * .30) * .85); c = mix(c, vec3(1.0,.80,.52), smoothstep(1.45, 2.1, n + m * .34)); for (int k = 0; k < 2; k++) { vec2 e = q.xz * (3.2 + float(k) * 2.6), cel = floor(e); float r = hh(cel + float(k) * 7.0); if (r > .80) c += vec3(1.0,.96,.86) * smoothstep(.17, .05, length(fract(e) - .5)) * (r - .6) * 2.2; } }
        ${novo ? 'vec2 k = chapa(vPL, vNL, 1.0); c *= k.y * (1. - .45 * k.x) * vColor.rgb;' : ''} diffuseColor.rgb = c; }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uPiso;');
  };
  m.customProgramCacheKey = () => 'pintura3d' + (novo ? 'n' : '');
}
export const pronto = nome => !!modelos[nome];
export const largura = nome => modelos[nome] ? modelos[nome].larg : 0;   // largura do modelo (unidades)
// desenha a nave centrada em (x, y), com 'larg' unidades do jogo de largura total do quadradinho
export function desenhar(ctx, nome, x, y, larg, o = {}) {
  const M = modelos[nome]; if (!M) return false;
  if (o.cor) for (const m of M.pintura) m.color.set(o.cor);
  const t = o.tempo || 0;
  for (const m of M.luzes) m.emissiveIntensity = m.userData.brilho * (0.85 + 0.35 * Math.sin(t * 6));
  M.rotores.forEach((r, i) => { if (r.userData.prop) r.rotation.z = t * 40; else r.rotation.y = t * 38 * (i % 2 ? 1 : -1) + i; });  // hélices girando
  // peças que giram devagar (anel de torres...): 'giro' em radianos
  for (const g of M.giros) g.rotation.y = (o.giro || 0) * (/Contra/.test(g.name) ? -1 : 1);
  // peças que a gente esconde por nome (ex.: escudo aberto/fechado, rotor que é desenhado à parte)
  if (o.ocultar) for (const n of M.nomeados) n.visible = !o.ocultar.some(pre => n.name.startsWith(pre));
  else for (const n of M.nomeados) n.visible = true;
  // peças que giram sozinhas em volta do próprio eixo (ex.: torres de canhão mirando)
  if (o.rot) for (const n of M.nomeados) if (n.name in o.rot) n.rotation.y = o.rot[n.name];
  olharDe(o.cam || 35);
  M.raiz.rotation.set(o.pitch || 0, o.yaw || 0, -(o.roll || 0));   // roll: inclina nas curvas / gira na esquiva
  M.raiz.scale.setScalar(o.escala || 1);
  // extras do hangar (peça, emblema, pintura)
  const ex = [];
  if (o.peca && o.peca !== 'nenhum') { const p = peca(M, o.peca); if (p) ex.push(p); }
  if (o.emblema && o.emblema !== 'nenhum') { const e = emblema(M, o.emblema); if (e) ex.push(e); }
  const raizM = M.raiz;   // as âncoras estão no espaço do pivô
  if (ex.length) { if (MAT) MAT.tinta.color.set(o.cor || '#ff8a2a'); ex.forEach(e => raizM.add(e)); }
  if (M.pintura.length) { M.raiz.updateMatrixWorld(true); const inv = M.raiz.matrixWorld.clone().invert();
    for (const m of M.pintura) { const u = m.userData.u; if (!u) continue; u.uPad.value = PADROES[o.pintura] || 0; u.uCor2.value.set(o.cor2 || '#ffffff'); u.uInv.value.copy(inv); u.uMeia.value = M.ancoras.meia; } }
  cena.add(M.raiz); ren.render(cena, cam); cena.remove(M.raiz);
  ex.forEach(e => raizM.remove(e));
  const alt = larg * (o.fy ? 1 / o.fy : 1);
  const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true;
  ctx.drawImage(ren.domElement, x - larg / 2, y - alt / 2, larg, alt);
  if (o.flash) { const go = ctx.globalCompositeOperation, ga = ctx.globalAlpha; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ga * 0.4; ctx.drawImage(ren.domElement, x - larg / 2, y - alt / 2, larg, alt); ctx.globalCompositeOperation = go; ctx.globalAlpha = ga; }
  ctx.imageSmoothingEnabled = sm;
  return true;
}

// ---------- para o estágio de perseguição (cena 3D inteira) ----------
// o módulo three já carregado (ou null se o WebGL/arquivo falhar)
export async function three() { await iniciar(); return T; }
// cópia independente de um modelo, com materiais próprios (a pintura com desenho continua funcionando)
export function clonar(nome) {
  const M = modelos[nome]; if (!M) return null;
  const raiz = M.raiz.clone(true), pintura = [], luzes = [], rotores = [], giros = [], nomeados = [], foscos = [];
  raiz.traverse(o => {
    if (o.name) nomeados.push(o);
    if (raizDe(o, /^Giro/)) giros.push(o);
    if (raizDe(o, /^Rotor/)) rotores.push(o);
    if (raizDe(o, /^Prop/)) { o.userData.prop = true; rotores.push(o); }
    if (!o.isMesh) return;
    const velho = o.material, m = velho.clone(); o.material = m;
    if (/^Pintura/.test(m.name)) { m.userData = {}; prepararPintura(m, M.novo); pintura.push(m); }
    else if (m.userData.chapa) chapear(m, ...m.userData.chapa);
    if (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.1) { m.userData.brilho = m.emissiveIntensity || 1; luzes.push(m); }
    else if (m.emissive && !/^Pintura/.test(m.name)) foscos.push(m);
  });
  return { raiz, pintura, luzes, rotores, giros, nomeados, larg: M.larg, meia: M.ancoras.meia, ancoras: M.ancoras, foscos, novo: M.novo, bocais: nomeados.filter(o => /^Bocal/.test(o.name)) };
}
// atualiza cor/pintura/hélices de um clone (chamar antes de renderizar)
// põe peça e emblema do hangar num clone (o jogo desenha os dele em 'desenhar'); chame de novo quando mudar
export function vestirClone(K, nome, vis = {}, cor = '#ff8a2a') {
  const M = modelos[nome]; if (!M) return; for (const e of K.extras || []) K.raiz.remove(e); K.extras = [];
  for (const g of [vis.peca && vis.peca !== 'nenhum' ? peca(M, vis.peca) : null, vis.emblema && vis.emblema !== 'nenhum' ? emblema(M, vis.emblema) : null]) { if (!g) continue; const c = g.clone(true); c.traverse(o => { if (!o.isMesh) return; o.castShadow = true; if (o.material === materiais().tinta) { o.material = materiais().tinta.clone(); o.material.color.set(cor); } }); K.raiz.add(c); K.extras.push(c); }
}
export function ajustarClone(K, o = {}) {
  if (o.cor) for (const m of K.pintura) m.color.set(o.cor);
  const t = o.tempo || 0;
  for (const m of K.luzes) m.emissiveIntensity = m.userData.brilho * (0.85 + 0.35 * Math.sin(t * 6));
  // 'piso' de luz: a nave tem um mínimo de brilho próprio, pra não sumir em cenário escuro
  if (o.piso != null && K.piso !== o.piso) { K.piso = o.piso; for (const m of K.foscos) { m.emissive.copy(m.color); m.emissiveIntensity = o.piso; } for (const m of K.pintura) m.userData.u.uPiso.value = o.piso; }
  K.rotores.forEach((r, i) => { if (r.userData.prop) r.rotation.z = t * 40; else r.rotation.y = t * 38 * (i % 2 ? 1 : -1) + i; });
  for (const g of K.giros) g.rotation.y = (o.giro || 0) * (/Contra/.test(g.name) ? -1 : 1);
  if (o.ocultar) for (const n of K.nomeados) n.visible = !o.ocultar.some(pre => n.name.startsWith(pre));
  if (K.pintura.length) {
    K.raiz.updateMatrixWorld(true); const inv = K.raiz.matrixWorld.clone().invert();
    for (const m of K.pintura) { const u = m.userData.u; if (!u) continue; u.uPad.value = PADROES[o.pintura] || 0; u.uCor2.value.set(o.cor2 || '#ffffff'); u.uInv.value.copy(inv); u.uMeia.value = K.meia; }
  }
}
