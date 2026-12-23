// Motor de arte comum dos cenários da perseguição (direção de arte das referências do Lucas):
// volumes grandes LAPIDADOS com quina iluminada, sombra de verdade (mapa de sombra do sol), sombra fria x luz quente,
// pincelada na superfície, brilho só no que importa. As cores são escritas direto como aparecem na tela (sem conversão).
export const hh = (a, b, c = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const cor = h => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
export const mix = (a, b, k) => a + (b - a) * k;
export const mixC = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
export const cl = (v, a, b) => Math.max(a, Math.min(b, v));
export const ss = (a, b, v) => { v = cl((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const escC = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export function suave1(x, s) { const i = Math.floor(x), f = x - i; return mix(hh(i, s, 1), hh(i + 1, s, 1), f * f * (3 - 2 * f)); }   // ruído 1D macio, 0..1
// tipos de superfície (o shader trata cada um do seu jeito)
export const ROCHA = 0, MACIO = 1, GELO = 2, QUEDA = 3, PLANTA = 4, FACHADA = 5;

// ---------- montador: triângulos com cor e 4 números extras (tipo, oclusão, sorteio, quina) ----------
export function Malha() {
  const pos = [], nor = [], co = [], aux = [];
  function tri(a, b, c, ca, cb, cc, tipo, ao, rnd, quina, fora) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-5) return; nx /= l; ny /= l; nz /= l;
    if (fora && nx * fora[0] + ny * fora[1] + nz * fora[2] < 0) { [b, c] = [c, b]; [cb, cc] = [cc, cb]; if (ao.length) ao = [ao[0], ao[2], ao[1]]; nx = -nx; ny = -ny; nz = -nz; }
    pos.push(...a, ...b, ...c); nor.push(nx, ny, nz, nx, ny, nz, nx, ny, nz); co.push(...ca, ...cb, ...cc);
    for (let i = 0; i < 3; i++) aux.push(tipo, ao.length ? ao[i] : ao, rnd, quina);
  }
  const quad = (a, b, c, d, ca, cb, cc, cd, tipo, ao, rnd, quina, fora) => { const v = ao.length ? ao : [ao, ao, ao, ao]; tri(a, b, c, ca, cb, cc, tipo, [v[0], v[1], v[2]], rnd, quina, fora); tri(a, c, d, ca, cc, cd, tipo, [v[0], v[2], v[3]], rnd, quina, fora); };
  // bloco lapidado: prisma irregular com quina cortada em cima (que pega luz) e um leve pé embaixo
  function pedra(o) {
    const { x, z, y0, y1, rx, rz = rx, rot = 0, n = 7, c, cb = c, topo = c, tipo = ROCHA, tipoTopo = tipo, bis = 1, jit = 0.22, sem = 1, dx = 0, dz = 0, incl = 0.06, ao0 = 0.6, pe = 0.95 } = o;
    const A = [], h = y1 - y0, meio = h > 9, aneis = meio ? [[y0, pe], [y0 + bis, 1], [y0 + h * (0.4 + hh(sem, 7, 7) * 0.25), 1.03 - hh(sem, 8, 7) * 0.1], [y1 - bis, 0.96], [y1, 0]] : [[y0, pe], [y0 + Math.min(bis, h * 0.3), 1], [y1 - Math.min(bis, h * 0.45), 0.97], [y1, 0]];
    const cr = Math.cos(rot), sr = Math.sin(rot), ti = (hh(sem, 3, 5) - 0.5) * incl * 2, tj = (hh(sem, 4, 5) - 0.5) * incl * 2;
    aneis.forEach(([y, e], j) => {
      const an = [], u = (y - y0) / h, ult = j === aneis.length - 1;
      for (let i = 0; i < n; i++) {
        const a = (i + (hh(sem, i, 1) - 0.5) * 0.7) / n * Math.PI * 2, q = 1 + (hh(sem, i, 2) - 0.5) * 2 * jit + (j ? (hh(sem, i * 9 + j, 3) - 0.5) * jit * 0.5 : 0);
        let ex = Math.cos(a) * rx * q, ez = Math.sin(a) * rz * q;
        if (ult) { const l = Math.hypot(ex, ez), k = Math.max(0.25, 1 - bis * (0.9 + hh(sem, i, 6) * 0.9) / l) * 0.96; ex *= k; ez *= k; } else { ex *= e; ez *= e; }
        const lx = ex * cr - ez * sr + dx * u, lz = ex * sr + ez * cr + dz * u;
        an.push([x + lx, y + (j >= aneis.length - 2 ? ex * ti + ez * tj + (ult ? 0 : (hh(sem, i, 8) - 0.7) * bis * 0.7) : 0), z + lz]);
      }
      A.push(an);
    });
    const N = A.length;
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < n; i++) {
      const i2 = (i + 1) % n, a = A[j][i], b = A[j][i2], cc = A[j + 1][i2], d = A[j + 1][i], v = 0.93 + hh(sem, i * 5 + j, 9) * 0.14, ult = j === N - 2;
      const u0 = j / (N - 1), u1 = (j + 1) / (N - 1), c0 = escC(mixC(cb, c, u0), v), c1 = escC(mixC(cb, c, u1), v), a0 = mix(ao0, 1, u0), a1 = mix(ao0, 1, u1);
      const fora = [(a[0] + b[0]) / 2 - x - dx * u0, ult ? 2 : 0, (a[2] + b[2]) / 2 - z - dz * u0];
      quad(a, b, cc, d, c0, c0, c1, c1, tipo, [a0, a0, a1, a1], hh(sem, i + j * 13, 10), ult ? 1 : 0, fora);
    }
    const T = A[N - 1], m = [0, 1, 2].map(e => T.reduce((s, p) => s + p[e], 0) / n);
    for (let i = 0; i < n; i++) { const v = 0.97 + hh(sem, i, 11) * 0.06, k = escC(topo, v); tri(m, T[i], T[(i + 1) % n], k, k, k, tipoTopo, 1, hh(sem, i, 12), 0, [0, 1, 0]); }
    return { topo: T, meio: m, base: A[0] };
  }
  // tubo facetado ao longo de uma linha de seções (arcos)
  function fita(secs, f) {   // secs: [[pontos]], f(i, m, normalY) => [corA, corB, tipo, quina]
    for (let i = 0; i < secs.length - 1; i++) { const A = secs[i], B = secs[i + 1], n = A.length, ca = [0, 1, 2].map(e => A.reduce((s, p) => s + p[e], 0) / n);
      for (let m = 0; m < n; m++) { const m2 = (m + 1) % n, k = f(i, m), fo = [0, 1, 2].map(e => (A[m][e] + A[m2][e]) / 2 - ca[e]); quad(A[m], A[m2], B[m2], B[m], k[0], k[0], k[1], k[1], k[2], k[4] == null ? 1 : k[4], hh(i, m, 77), k[3], fo); } }
  }
  function cone(x, y0, y1, z, r0, r1, n, c0, c1, tipo, sem) { for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + sem, b = (i + 1) / n * 6.2832 + sem, P = (q, r, y) => [x + Math.cos(q) * r, y, z + Math.sin(q) * r], m = (a + b) / 2; quad(P(a, r0, y0), P(b, r0, y0), P(b, r1, y1), P(a, r1, y1), c0, c0, c1, c1, tipo, 1, hh(i, sem * 99, 3), 0, [Math.cos(m), 0.2, Math.sin(m)]); } }
  function tufo(x, y, z, t, c, sem) {   // moita espinhuda (como na referência do cânion)
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + sem, l = t * (0.7 + hh(sem * 77, i, 4) * 0.7), dx = Math.cos(a), dz = Math.sin(a), w = 0.10 * t, k = escC(c, 0.75 + hh(i, sem * 31, 5) * 0.5); tri([x - dz * w, y, z + dx * w], [x + dz * w, y, z - dx * w], [x + dx * l * 0.75, y + l, z + dz * l * 0.75], escC(k, 0.6), escC(k, 0.6), k, PLANTA, 1, 0.5, 0, [0, 1, 0]); }
  }
  return {
    tri, quad, pedra, fita, cone, tufo, vazio: () => !pos.length, n: () => pos.length / 9,
    geo(T) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('cor', new T.Float32BufferAttribute(co, 3)); g.setAttribute('aux', new T.Float32BufferAttribute(aux, 4)); g.computeBoundingSphere(); return g; },
  };
}

// ---------- textura de tinta: R pinceladas, G manchas, B camadas, A teia de luz na água ----------
let dadosTinta = null;
export function texTinta(T) {
  const N = 512;
  if (!dadosTinta) {
    const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#808080'; x.fillRect(0, 0, N, N);
    for (let i = 0; i < 2600; i++) { const px = hh(i, 1, 3) * N, py = hh(i, 2, 3) * N, l = 14 + hh(i, 3, 3) * 46, w = 3 + hh(i, 4, 3) * 9, a = (hh(i, 5, 3) - 0.5) * 1.1 + (hh(i, 7, 3) < 0.3 ? 1.3 : 0), g = 88 + hh(i, 6, 3) * 80 | 0; x.fillStyle = `rgba(${g},${g},${g},.34)`; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { if (px + ox < -60 || px + ox > N + 60 || py + oy < -60 || py + oy > N + 60) continue; x.save(); x.translate(px + ox, py + oy); x.rotate(a); x.fillRect(-l / 2, -w / 2, l, w); x.restore(); } }
    const pin = x.getImageData(0, 0, N, N).data, d = (dadosTinta = new Uint8Array(N * N * 4));
    const gr = (X, Y, p, s, px = p) => { const xi = Math.floor(X), yi = Math.floor(Y), fx = X - xi, fy = Y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = (i, j) => hh((xi + i) % px, (yi + j) % p, s); return mix(mix(w(0, 0), w(1, 0), u), mix(w(0, 1), w(1, 1), u), v); };
    const V = 9, pt = []; for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) pt.push([i + hh(i, j, 51), j + hh(i, j, 52)]);
    for (let y = 0; y < N; y++) for (let X = 0; X < N; X++) {
      const i = (y * N + X) * 4, u = X / N, v = y / N; d[i] = pin[i];
      d[i + 1] = 255 * (gr(u * 5, v * 5, 5, 21) * 0.5 + gr(u * 11, v * 11, 11, 22) * 0.28 + gr(u * 23, v * 23, 23, 23) * 0.22);
      d[i + 2] = 255 * (gr(u * 4, v * 32, 32, 31, 4) * 0.6 + gr(u * 8, v * 80, 80, 32, 8) * 0.4);
      const wu = u * V + (gr(u * 9, v * 9, 9, 41) - 0.5) * 0.9, wv = v * V + (gr(u * 9, v * 9, 9, 42) - 0.5) * 0.9, ci = Math.floor(wu), cj = Math.floor(wv); let a = 9, b = 9;
      for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) { const I = ci + q, J = cj + r, p = pt[((J + V) % V) * V + (I + V) % V], dx = p[0] + Math.floor(I / V) * V - wu, dy = p[1] + Math.floor(J / V) * V - wv, e = dx * dx + dy * dy; if (e < a) { b = a; a = e; } else if (e < b) b = e; }
      const bo = Math.sqrt(b) - Math.sqrt(a); d[i + 3] = 255 * Math.pow(cl(1 - bo / 0.34, 0, 1), 2.4);
    }
  }
  const t = new T.DataTexture(dadosTinta, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// ---------- shaders ----------
const VERT = `attribute vec3 cor; attribute vec4 aux; varying vec3 vC,vP,vN; varying vec4 vA;
#include <common>
#include <shadowmap_pars_vertex>
void main(){
#include <beginnormal_vertex>
#include <defaultnormal_vertex>
#include <begin_vertex>
#include <project_vertex>
#include <worldpos_vertex>
#include <shadowmap_vertex>
 vC=cor; vA=aux; vP=(modelMatrix*vec4(position,1.)).xyz; vN=normalize(mat3(modelMatrix)*normal); }`;
export const FRAG0 = `uniform vec3 uSolDir,uSol,uSomb,uCeu,uReb,uAr; uniform float uArK,uT,uG; uniform sampler2D uTinta; uniform vec4 uChefe; uniform vec3 uChefeCor;
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
vec3 joelho(vec3 c){ vec3 e=max(c-.78,0.); return min(c,.78)+e/(1.+e*2.2); }
`;
const FRAG = FRAG0 + `varying vec3 vC,vP,vN; varying vec4 vA;
void main(){ vec3 n=normalize(vN), V=normalize(cameraPosition-vP); float dist=length(cameraPosition-vP); int tp=int(vA.x+.5); vec3 an=abs(n);
 vec2 uv=an.y>.62?vP.xz:(an.x>an.z?vP.zy:vP.xy); vec4 t1=texture2D(uTinta,uv*.085), t2=texture2D(uTinta,uv*.021+.37); float pin=t1.r*.6+texture2D(uTinta,uv*.21).r*.4;
 vec3 b=vC; float ao=vA.y, y=vP.y-uG;
 if(tp==0){ float yy=y+sin(vP.x*.05+vP.z*.041)*2.4+(t2.g-.5)*5.; float f=texture2D(uTinta,vec2(vP.x*.0009+vP.z*.0008,yy*.0062)).b; b=mix(b*vec3(.84,.76,.80),b,smoothstep(.32,.48,f)); b=mix(b,b*1.10+vec3(.045,.036,.028),smoothstep(.57,.61,f)*(1.-smoothstep(.68,.72,f))*(1.-an.y)); b*=1.+(pin-.5)*.62+(t2.g-.5)*.42; }
 else if(tp==1) b*=1.+(pin-.5)*.18+(t2.g-.5)*.12;
 else if(tp==2) b*=1.+(pin-.5)*.10+(t2.g-.5)*.16;
 float nl=dot(n,uSolDir), sh=getShadowMask(); float luz=smoothstep(-.02,.62,nl)*sh;
 vec3 amb=mix(uSomb,uCeu,n.y*.5+.5)*mix(.62,1.,ao); vec3 c;
 if(tp==4){ c=b*(uCeu*.75+uSol*(.25+.75*sh)*.9); }
 else { c=b*(amb+uSol*luz); c+=b*uReb*(1.-smoothstep(0.,26.,y))*(1.-luz)*(.5-.5*n.y+.35); c+=vA.w*(.03+.17*luz)*uSol; }
 if(tp==2){   // gelo: faixas de gelo velho mais azul, luz que entra e volta, teia de luz só perto da água, borda que acende
   float fx=texture2D(uTinta,vec2(vP.x*.0008+vP.z*.0007,(y+sin(vP.x*.06+vP.z*.05)*1.4)*.0105)).b; c*=mix(vec3(.66,.84,.93),vec3(1.),smoothstep(.36,.52,fx)); c+=vec3(.05,.07,.07)*smoothstep(.60,.70,fx);
   float dentro=.5+.5*dot(-V,uSolDir); c+=vec3(.02,.09,.12)*(1.-luz)*(.5+dentro); float w=texture2D(uTinta,uv*.034+vec2(uT*.010,uT*.006)).a, w2=texture2D(uTinta,uv*.043-vec2(uT*.008,-uT*.011)+.4).a;
   c+=vec3(.50,.88,.95)*(w*.5+w2*.5)*.46*exp(-max(y,0.)*.24); float v=texture2D(uTinta,uv*vec2(.006,.012)+vA.z*3.).a; c+=vec3(.75,.93,1.)*smoothstep(.72,1.,v)*.12;
   float fr=pow(1.-abs(dot(n,V)),3.); c+=vec3(.55,.82,.95)*fr*.26; vec3 R=reflect(-V,n); c+=vec3(1.,.96,.86)*pow(max(dot(R,uSolDir),0.),26.)*sh*.65; }
 else if(tp==3){ float f=texture2D(uTinta,vec2((vP.x+vP.z)*.10,vP.y*.018+uT*.55)).r, f2=texture2D(uTinta,vec2((vP.x-vP.z)*.23+.3,vP.y*.03+uT*.9)).g; c=mix(vec3(.42,.72,.84),vec3(.95,.99,1.),smoothstep(.40,.62,f*.55+f2*.45))*(.92+.16*sh); }
 vec3 dc=uChefe.xyz-vP; float ld=length(dc); c+=(b*.8+.1)*uChefeCor*max(dot(n,dc/ld)*.7+.3,0.)*pow(max(1.-ld/uChefe.w,0.),2.);
 c=mix(c,uAr,uArK*(1.-exp(-dist*.0062))); gl_FragColor=vec4(joelho(c),1.); }`;

// ---------- palco: sol com sombra, uniforms e materiais. P = paleta da paisagem ----------
export function palco(T, cena, G, minha, P) {
  const v3 = a => new T.Vector3(...(typeof a === 'string' ? cor(a) : a)), dir = new T.Vector3(...P.solDir).normalize();
  const sol = new T.DirectionalLight(P.solLuz || 0xffffff, P.solForca || 2.6); sol.castShadow = true;
  const S = sol.shadow; S.mapSize.set(1536, 1536); Object.assign(S.camera, { left: -105, right: 105, top: 105, bottom: -105, near: 10, far: 420 }); S.camera.updateProjectionMatrix(); S.bias = -0.0008; S.normalBias = 0.35;
  cena.add(sol, sol.target, new T.HemisphereLight(P.hemi[0], P.hemi[1], P.hemi[2]));
  const tinta = minha(texTinta(T)), U = { uSolDir: { value: dir }, uSol: { value: v3(P.sol) }, uSomb: { value: v3(P.sombra) }, uCeu: { value: v3(P.ceuLuz) }, uReb: { value: v3(P.rebote) }, uAr: { value: v3(P.ar) }, uArK: { value: P.arK }, uT: { value: 0 }, uG: { value: G }, uTinta: { value: null }, uChefe: { value: new T.Vector4(0, -999, 0, 1) }, uChefeCor: { value: new T.Vector3() } };
  const material = (vs, fs, extra = {}, op = {}) => { const m = minha(new T.ShaderMaterial({ uniforms: { ...T.UniformsUtils.merge([T.UniformsLib.lights]), ...U, ...extra }, vertexShader: vs, fragmentShader: fs, lights: true, ...op })); m.uniforms.uTinta.value = tinta; return m; };
  U.uTinta.value = tinta;
  const solido = material(VERT, FRAG);
  const malha = (M, mat = solido, sombra = true) => { const m = new T.Mesh(minha(M.geo ? M.geo(T) : M), mat); m.castShadow = sombra; m.receiveShadow = true; return m; };
  // a "janela" da sombra acompanha a nave (em passos inteiros, senão a borda da sombra treme)
  const px = 210 / 1536, A = new T.Vector3(), B = new T.Vector3(), q = new T.Vector3();
  B.crossVectors(new T.Vector3(0, 1, 0), dir).normalize(); A.crossVectors(dir, B);
  function seguir(x, z, tx, tz) { q.set(x + tx * 62, G + 12, z + tz * 62); const a = q.dot(B), b = q.dot(A), c = q.dot(dir); q.copy(B).multiplyScalar(Math.round(a / px) * px).addScaledVector(A, Math.round(b / px) * px).addScaledVector(dir, c); sol.target.position.copy(q); sol.position.copy(q).addScaledVector(dir, 210); }
  return { U, sol, solido, material, malha, seguir, tinta, dir };
}
// contorno de tinta: a silhueta do modelo um pouquinho maior, atrás dele (as naves da folha do Lucas têm esse traço)
const suavizados = new WeakMap();
export function contornar(T, raiz, minha, px = 1.6, tinta = '#14121f') {
  const mats = [], alvo = []; raiz.traverse(o => { if (o.isMesh && !/^(Escudo|Rotor|Prop)/.test(o.name) && !(o.material && o.material.transparent)) alvo.push(o); });
  const mat = minha(new T.ShaderMaterial({ side: T.BackSide, uniforms: { uPx: { value: px }, uTela: { value: new T.Vector2(480, 900) }, uCor: { value: new T.Vector3(...cor(tinta)) } }, vertexShader: 'attribute vec3 nS; uniform float uPx; uniform vec2 uTela; void main(){ vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*nS); vec2 d=normalize((projectionMatrix*vec4(n,0.)).xy+1e-5); p.xy+=d*uPx*2./uTela*p.w; p.z+=.0004*p.w; gl_Position=p; }', fragmentShader: 'uniform vec3 uCor; void main(){ gl_FragColor=vec4(uCor,1.); }' }));
  for (const o of alvo) {
    let g = suavizados.get(o.geometry);
    if (!g) { const p = o.geometry.attributes.position, n = o.geometry.attributes.normal, m = new Map(), ch = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 200)).join(); for (let i = 0; i < p.count; i++) { const k = ch(i), v = m.get(k) || [0, 0, 0]; v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); m.set(k, v); } const a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = m.get(ch(i)), l = Math.hypot(...v) || 1; a[i * 3] = v[0] / l; a[i * 3 + 1] = v[1] / l; a[i * 3 + 2] = v[2] / l; } g = new T.BufferGeometry(); g.setAttribute('position', p); g.setAttribute('nS', new T.BufferAttribute(a, 3)); if (o.geometry.index) g.setIndex(o.geometry.index); suavizados.set(o.geometry, g); }
    const c = new T.Mesh(g, mat); c.name = 'Contorno'; c.userData.contorno = true; o.add(c);
  }
  mats.push(mat); return mat;
}
