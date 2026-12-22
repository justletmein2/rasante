// CÂNION no nível da referência do Lucas. Rochas esculpidas fora do jogo (fonte/cenario/canion.py) e carimbadas às
// centenas pela placa de vídeo (InstancedMesh): perto com quina quebrada, longe na versão leve. O trajeto do rio, as
// larguras e os arcos-obstáculo são os MESMOS do canion3d.js, então a jogabilidade não muda.
import { gerarTrajeto } from './canion3d.js';
import { hh, cor, mix, cl, suave1, Malha, palco, MACIO, FRAG0 } from './art3d.js';

const PASSO = 40, FRENTE = 480, ATRAS = 70, PERTO = 150, SOMBRA = 110;
let pecas = null;
fetch('modelos/canion.json').then(r => r.json()).then(j => { pecas = j; }).catch(() => {});
export const pronta = () => !!pecas;
const dec = (s, C) => { const r = atob(s), u = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return new C(u.buffer); };

const LUZ = { solDir: [-0.60, 0.66, 0.42], sol: [0.82, 0.80, 0.56], sombra: [0.43, 0.34, 0.47], ceuLuz: [0.62, 0.52, 0.58], rebote: [0.30, 0.20, 0.12], ar: '#f7d6a2', arK: 0.90, solLuz: 0xffd6a0, solForca: 3.3, hemi: [0xffe6cc, 0x8a5a58, 1.9] };

const VERT = `attribute vec4 aux; attribute float tom; varying vec3 vP,vN,vI; varying vec4 vA; varying float vT;
#include <common>
#include <shadowmap_pars_vertex>
void main(){
#include <beginnormal_vertex>
#include <defaultnormal_vertex>
#include <begin_vertex>
#include <project_vertex>
#include <worldpos_vertex>
#include <shadowmap_vertex>
 vA=vec4(aux.x*12.75,aux.yzw); vT=tom; mat3 iM=mat3(instanceMatrix); vP=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz; vN=normalize(iM*(normal/vec3(dot(iM[0],iM[0]),dot(iM[1],iM[1]),dot(iM[2],iM[2]))));
 #ifdef USE_INSTANCING_COLOR
 vI=instanceColor;
 #else
 vI=vec3(1.);
 #endif
}`;
const FRAG = FRAG0 + `varying vec3 vP,vN,vI; varying vec4 vA; varying float vT;
void main(){ vec3 n=normalize(vN), V=normalize(cameraPosition-vP); float dist=length(cameraPosition-vP), ao=vA.y, y=vP.y-uG; int tp=int(vA.x+.5); vec3 an=abs(n);
 // pinceladas: cada lasca foi "pintada" num sentido
 vec2 uv=an.y>.62?vP.xz:(an.x>an.z?vP.zy:vP.xy); float g=vA.z*1.6-.8, cg=cos(g), sg=sin(g); vec2 ur=mat2(cg,sg,-sg,cg)*uv; float p1=texture2D(uTinta,ur*vec2(.050,.110)).r, p2=texture2D(uTinta,ur*vec2(.13,.26)+.3).r, m=texture2D(uTinta,uv*.017+.37).g, m2=texture2D(uTinta,uv*.061).g; float pin=p1*.62+p2*.38;
 float nl=dot(n,uSolDir), sh=getShadowMask(); vec3 b; float luz;
 if(tp==4){ b=mix(vec3(.36,.33,.17),vec3(.74,.66,.33),vA.z)*mix(.45,1.1,ao); vec3 c=b*(uCeu*.62+uSol*(.22+.78*sh)*.8); c=mix(c,uAr,uArK*(1.-exp(-max(dist-70.,0.)*.0042))); gl_FragColor=vec4(joelho(c),1.); return; }
 if(tp==1){ b=mix(vec3(.76,.50,.34),vec3(.88,.60,.41),smoothstep(.3,.7,m2)); b*=1.+(pin-.5)*.34; b=mix(b,vec3(.70,.40,.27),smoothstep(.56,.70,m)*.55); luz=smoothstep(-.02,.70,nl)*sh; }
 else {
  b=mix(vec3(.585,.305,.215),vec3(.745,.435,.300),clamp(vT*.75+vA.z*.35,0.,1.)); b=mix(b,vec3(.60,.305,.245),smoothstep(.55,.75,m)*.6);
  // camadas da rocha: faixas horizontais finas, umas claras e umas escuras, que seguem o mundo (passam de um bloco pro outro)
  float yy=y+sin(vP.x*.045+vP.z*.038)*2.2+(m-.5)*3.6; float f=texture2D(uTinta,vec2(vP.x*.0011+vP.z*.0009,yy*.0075)).b, f2=texture2D(uTinta,vec2(vP.x*.0016-vP.z*.0012+.5,yy*.021+.3)).b; float lat=1.-smoothstep(.55,.85,an.y);
  b=mix(b,b*vec3(.80,.72,.78),smoothstep(.47,.38,f)*lat); float far=1.-smoothstep(90.,260.,dist)*.75; b=mix(b,b*1.10+vec3(.045,.040,.034),smoothstep(.54,.59,f)*(1.-smoothstep(.63,.68,f))*lat*far*.75); b=mix(b,b*1.08+vec3(.03,.025,.02),smoothstep(.60,.66,f2)*lat*far*.45);
  b*=1.+(pin-.5)*.60+(m2-.5)*.24; luz=smoothstep(-.03,.56,nl)*sh; }
 b*=vI;
 // sombra pintada: roxo frio nos vãos, rebote quente vindo da parede iluminada do outro lado
 vec3 amb=mix(uSomb*vec3(.86,.78,.96),uCeu*1.08,n.y*.5+.5); float reb=max(dot(n,normalize(vec3(-uSolDir.x,.12,-uSolDir.z*.4))),0.), fre=max(dot(n,normalize(vec3(.25,.15,.95))),0.); amb+=vec3(.21,.105,.055)*reb+vec3(.12,.075,.085)*fre; amb*=mix(vec3(.24,.17,.32),vec3(1.),smoothstep(.02,.95,ao));
 vec3 c=b*(amb+uSol*luz*mix(.78,1.,ao)); c+=b*vec3(.05,.13,.13)*(1.-smoothstep(0.,9.,y))*(.6-.4*n.y);
 // quina gasta: risco claro, forte na luz e discreto na sombra
 float q=vA.w*smoothstep(.30,.62,pin+.12); c+=q*(b*.30+vec3(.05,.035,.03)+uSol*.17*luz);
 c+=b*vec3(.10,.055,.02)*smoothstep(12.,70.,y);
 vec3 dc=uChefe.xyz-vP; float ld=length(dc); c+=(b*.8+.08)*uChefeCor*max(dot(n,dc/ld)*.7+.3,0.)*pow(max(1.-ld/uChefe.w,0.),2.);
 float ar=1.-exp(-max(dist-62.,0.)*.0062); c=mix(c,mix(uAr*vec3(.90,.76,.70),uAr,smoothstep(10.,80.,y)),uArK*ar); gl_FragColor=vec4(joelho(c),1.); }`;

const AGUA_V = `attribute vec3 rio; varying vec3 vP,vR;
#include <common>
#include <shadowmap_pars_vertex>
void main(){
#include <beginnormal_vertex>
#include <defaultnormal_vertex>
#include <begin_vertex>
#include <project_vertex>
#include <worldpos_vertex>
#include <shadowmap_vertex>
 vR=rio; vP=(modelMatrix*vec4(position,1.)).xyz; }`;
// uRio: R pinceladas brancas da correnteza, G facetas (triângulos), B manchas largas, A pinceladas curtas
const AGUA_F = FRAG0 + `varying vec3 vP,vR; uniform sampler2D uRio;
void main(){ vec3 V=normalize(cameraPosition-vP); float dist=length(cameraPosition-vP), sh=getShadowMask(), bd=vR.z; float t=uT*7.; vec2 q=vec2(vR.x,vR.y+t);
 float ond=sin(q.y*.055)*2.2+sin(q.y*.021+1.)*3.; vec2 a=vec2((q.x+ond)/36.,q.y/84.), b=vec2((q.x-ond*.6)/25.+.4,(vR.y+t*1.35)/61.+.3); vec4 A=texture2D(uRio,a), B=texture2D(uRio,b), D=texture2D(uRio,vec2(q.x/58.+.2,q.y/140.));
 float man=D.b*.6+A.b*.4, tri=texture2D(uRio,vec2((q.x+ond)/50.+.13,q.y/118.+.2)).g*.66+B.g*.34; vec3 c=mix(vec3(.16,.37,.42),vec3(.255,.505,.515),smoothstep(.34,.60,man)); c=mix(c,vec3(.45,.66,.62),smoothstep(.56,.72,man)*.7);
 c*=.82+tri*.36; c=mix(vec3(.62,.74,.58),c,smoothstep(-.4,3.8,bd+(tri-.5)*2.4)); c*=.92+.16*A.a;
 c*=mix(vec3(.80,.76,.88),vec3(1.14,1.10,1.0),sh); c+=vec3(.95,.82,.55)*smoothstep(.74,.80,tri)*sh*.12;
 // reflexo da parede quente, mais forte de raspão
 float fr=pow(1.-max(V.y,0.),3.); c=mix(c,mix(vec3(.58,.36,.29),vec3(.96,.82,.62),smoothstep(.2,.9,fr)),fr*.46);
 // correnteza: pinceladas brancas curvas, mais juntas perto da margem
 float jun=mix(1.,.30,smoothstep(1.5,7.,bd)), lo=1.-smoothstep(120.,300.,dist); float w=max(A.r*jun*1.25,B.r*jun*.8); c=mix(c,vec3(.86,.96,.92)*mix(vec3(.70,.74,.90),vec3(1.05),sh),smoothstep(.16,.62,w)*.78*(.35+.65*lo));
 float an=texture2D(uTinta,vec2(vR.x*.05,vR.y*.045+uT*.02)).g-.5, e=bd+an*2.2; float fw=fwidth(e); float es=1.-smoothstep(.34-fw,.34+fw,e); es=max(es,(1.-smoothstep(.12,.12+fw*1.5,abs(e-1.25-.35*sin(uT*.9+vR.y*.12))))*smoothstep(.34,.55,A.a)); es=max(es,(1.-smoothstep(.07,.07+fw*1.5,abs(e-2.3)))*smoothstep(.45,.6,B.a)*.8); c=mix(c,vec3(.93,.97,.90)*mix(vec3(.74,.76,.90),vec3(1.05),sh),es*.92);
 vec3 dc=uChefe.xyz-vP; float ld=length(dc); c+=uChefeCor*pow(max(1.-ld/uChefe.w,0.),2.)*(.35+.6*tri);
 c=mix(c,uAr*vec3(.90,.95,.95),uArK*.62*(1.-exp(-max(dist-62.,0.)*.0062))); gl_FragColor=vec4(joelho(c),1.); }`;

let dadosRio = null;
export function texRio(T) {
  const W = 512, H = 1024;
  if (!dadosRio) {
    const nova = f => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); f(x); return x.getImageData(0, 0, W, H).data; };
    const volta = (x, f) => { for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { x.save(); x.translate(ox, oy); f(); x.restore(); } };
    // pincelada que afina nas pontas e faz curva
    const risco = (x, px, py, l, lg, c1, c2, fa) => { const N = 14, a = [], b = []; for (let i = 0; i <= N; i++) { const u = i / N, X = px + Math.sin(u * 3.1 + fa) * c1 + Math.sin(u * 6.5 + fa * 2) * c2, Y = py + u * l, w = lg * Math.sin(Math.PI * Math.pow(u, 0.8)) * 0.5; a.push([X - w, Y]); b.unshift([X + w, Y]); } x.beginPath(); a.concat(b).forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.fill(); };
    const r = nova(x => { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); for (let k = 0; k < 30; k++) { const cx = hh(k, 1, 9) * W, cy = hh(k, 2, 9) * H, n = 1 + Math.floor(hh(k, 3, 9) * 4), fa = hh(k, 4, 9) * 6.3, c1 = 10 + hh(k, 5, 9) * 34, l0 = 60 + hh(k, 6, 9) * 190; for (let i = 0; i < n; i++) { const v = 130 + hh(k, i, 10) * 125 | 0; x.fillStyle = `rgb(${v},${v},${v})`; const dx = (i - n / 2) * (9 + hh(k, i, 11) * 8), dy = (hh(k, i, 12) - 0.5) * 70, l = l0 * (0.5 + hh(k, i, 13) * 0.6), lg = 3 + hh(k, i, 14) * hh(k, i, 15) * 11; volta(x, () => risco(x, cx + dx, cy + dy, l, lg, c1, 5, fa)); } } });
    const g = nova(x => { const nx = 11, ny = 22, P = (i, j) => { const a = ((i % nx) + nx) % nx, b = ((j % ny) + ny) % ny; return [(i + (hh(a, b, 21) - 0.5) * 0.85) * W / nx, (j + (hh(a, b, 22) - 0.5) * 0.85) * H / ny]; }; for (let j = -1; j <= ny; j++) for (let i = -1; i <= nx; i++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1), ii = (i + nx) % nx, jj = (j + ny) % ny, m = hh(ii, jj, 23) < 0.5; (m ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]).forEach((t, e) => { const v = 40 + hh(ii * 2 + e, jj, 24) * 190 | 0; x.fillStyle = x.strokeStyle = `rgb(${v},${v},${v})`; x.beginPath(); t.forEach((p, k) => k ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); x.fill(); x.stroke(); }); } });
    const s = nova(x => { x.fillStyle = '#808080'; x.fillRect(0, 0, W, H); for (let i = 0; i < 1500; i++) { const v = hh(i, 1, 31) * 255 | 0; x.fillStyle = `rgba(${v},${v},${v},.4)`; const px = hh(i, 2, 31) * W, py = hh(i, 3, 31) * H; volta(x, () => { if (px > -90) risco(x, px, py, 20 + hh(i, 4, 31) * 60, 3 + hh(i, 5, 31) * 7, 8, 2, hh(i, 6, 31) * 6); }); } });
    const gr = (X, Y, p, q, z) => { const xi = Math.floor(X), yi = Math.floor(Y), fx = X - xi, fy = Y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = (i, j) => hh((xi + i) % p, (yi + j) % q, z); return mix(mix(w(0, 0), w(1, 0), u), mix(w(0, 1), w(1, 1), u), v); };
    const d = dadosRio = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; d[i] = r[i]; d[i + 1] = g[i]; d[i + 2] = 255 * (gr(x / W * 4, y / H * 5, 4, 5, 41) * 0.6 + gr(x / W * 9, y / H * 11, 9, 11, 42) * 0.4); d[i + 3] = s[i]; }
  }
  const t = new T.DataTexture(dadosRio, W, H, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

function pintarCeu(T, sem) {
  const W = 2048, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, H);
  [[0, '#dcbd92'], [0.4, '#ecd3a6'], [0.72, '#fbe9c0'], [0.9, '#fdeec9'], [1, '#fbdfae']].forEach(([p, k]) => g.addColorStop(p, k)); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 420; i++) { const v = hh(i, 6, sem) < 0.5; x.fillStyle = v ? 'rgba(255,248,226,.055)' : 'rgba(214,170,120,.045)'; x.save(); x.translate(hh(i, 1, sem) * W, hh(i, 2, sem) * H * 0.9); x.rotate(-0.5 + hh(i, 3, sem) * 0.7); x.fillRect(-90, -10, 90 + hh(i, 4, sem) * 190, 10 + hh(i, 5, sem) * 34); x.restore(); }
  for (let k = 0; k < 3; k++) { let p = -40; while (p < W) { const w = 46 + hh(p | 0, k, sem) * 120, h = 90 + hh(p | 0, k + 5, sem) * 170 - k * 26, y = H - h, C = [['#f3d6a8', '#ecca9a'], ['#ecc496', '#e2b487'], ['#e2ae82', '#d69c72']][k]; x.fillStyle = C[0]; x.beginPath(); x.moveTo(p - 8, H); x.lineTo(p + w * 0.05, y + h * 0.35); x.lineTo(p + w * 0.10, y + h * 0.04); x.lineTo(p + w * 0.30, y); x.lineTo(p + w * 0.82, y - 4 + hh(p | 0, 7, sem) * 16); x.lineTo(p + w * 0.93, y + h * 0.28); x.lineTo(p + w + 8, H); x.fill(); x.fillStyle = C[1]; x.beginPath(); x.moveTo(p + w * 0.52, y); x.lineTo(p + w * 0.82, y); x.lineTo(p + w * 0.93, y + h * 0.28); x.lineTo(p + w + 8, H); x.lineTo(p + w * 0.62, H); x.lineTo(p + w * 0.56, y + h * 0.4); x.fill(); p += w * (0.9 + hh(p | 0, 9, sem) * (1.3 - k * 0.3)); } }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = 1000; return t;
}

export function criar(T, cena, sem, G, minha) {
  const TR = gerarTrajeto(sem), A = palco(T, cena, G, minha, LUZ), U = A.U; A.sol.shadow.mapSize.set(2048, 2048); A.sol.shadow.normalBias = 0.25;
  const matRocha = A.material(VERT, FRAG), matAgua = A.material(AGUA_V, AGUA_F, { uRio: { value: null } }); matAgua.uniforms.uRio.value = minha(texRio(T));
  cena.background = new T.Color(0xdcbd92);
  const ceu = new T.Mesh(minha(new T.CylinderGeometry(900, 900, 760, 40, 1, true)), minha(new T.MeshBasicMaterial({ map: minha(pintarCeu(T, sem % 777)), side: 1, depthWrite: false, toneMapped: false, fog: false }))); ceu.material.map.repeat.set(2, 1); ceu.renderOrder = -10; ceu.position.y = G + 330; cena.add(ceu);
  const fundoChao = new T.Mesh(minha(new T.PlaneGeometry(6000, 6000)), minha(new T.MeshBasicMaterial({ color: 0xc98f66, toneMapped: false }))); fundoChao.rotation.x = -Math.PI / 2; fundoChao.position.y = G - 0.7; cena.add(fundoChao);
  // ---- carimbos: uma malha por peça e por nível de detalhe ----
  const CAP = { torre: 70, terr: 110, pedra: 200, massa: 60, arcoA: 4, arcoB: 4, ponteA: 4, ponteB: 4 }, carimbos = {}, cr = new T.Color();
  for (const nome in pecas) for (const nv of ['perto', 'longe']) {
    const d = pecas[nome][nv], g = minha(new T.BufferGeometry()), a5 = dec(d.a, Uint8Array), n = a5.length / 5, aux = new Uint8Array(n * 4), tom = new Uint8Array(n * 4), p3 = dec(d.p, Int16Array), n3 = dec(d.n, Int8Array), p4 = new Int16Array(n * 4), n4 = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) { aux[i * 4] = a5[i * 5] * 20; aux[i * 4 + 1] = a5[i * 5 + 1]; aux[i * 4 + 2] = a5[i * 5 + 2]; aux[i * 4 + 3] = a5[i * 5 + 3]; tom[i * 4] = a5[i * 5 + 4]; for (let e = 0; e < 3; e++) { p4[i * 4 + e] = p3[i * 3 + e]; n4[i * 4 + e] = n3[i * 3 + e]; } }
    const inter = (arr, k, norm) => new T.InterleavedBufferAttribute(new T.InterleavedBuffer(arr, 4), k, 0, norm);
    g.setAttribute('position', inter(p4, 3, false)); g.setAttribute('normal', inter(n4, 3, true)); g.setAttribute('aux', new T.BufferAttribute(aux, 4, true)); g.setAttribute('tom', inter(tom, 1, true)); g.setIndex(new T.BufferAttribute(dec(d.i, Uint16Array), 1));
    const m = new T.InstancedMesh(g, matRocha, CAP[nome.replace(/\d$/, '')]); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.setColorAt(0, cr.setRGB(1, 1, 1)); m.frustumCulled = false; m.count = 0; m.receiveShadow = true; m.castShadow = false;
    if (nv === 'longe') { const z = new T.InstancedMesh(g, matRocha, m.instanceMatrix.count); z.instanceMatrix.setUsage(T.DynamicDrawUsage); z.frustumCulled = false; z.count = 0; z.castShadow = true; z.userData.n = 0; z.onBeforeShadow = () => { z.count = z.userData.n; }; z.onAfterShadow = () => { z.count = 0; }; cena.add(z); minha({ dispose: () => z.dispose() }); (carimbos[nome] = carimbos[nome] || {}).sombra = z; }
    cena.add(m); minha({ dispose: () => m.dispose() }); (carimbos[nome] = carimbos[nome] || {})[nv] = m;
  }
  // espuma em volta das pedras que ficam na água
  const espuma = (() => { const pos = [], N = 26; for (const [r0, lg, k] of [[1.02, 0.12, 0.85], [1.22, 0.045, 0.55], [1.42, 0.03, 0.35]]) for (let i = 0; i < N; i++) { if (hh(i >> 1, r0 * 100, 7) > k) continue; const P = (j, r) => { const a = j / N * 6.2832; return [Math.cos(a) * r * (1 + (hh(j % N, r0 * 100, 8) - 0.5) * 0.09), 0, Math.sin(a) * r * 0.9 * (1 + (hh(j % N, r0 * 100, 8) - 0.5) * 0.09)]; }, w0 = lg * (0.4 + hh(i, 1, 9)), w1 = lg * (0.4 + hh(i + 1, 1, 9)), a = P(i, r0), b = P(i, r0 + w0), c = P(i + 1, r0 + w1), d = P(i + 1, r0); pos.push(...a, ...c, ...b, ...a, ...d, ...c); } const g = minha(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); const m = new T.InstancedMesh(g, minha(new T.MeshBasicMaterial({ color: 0xe6f2e6, transparent: true, opacity: 0.8, side: T.DoubleSide, toneMapped: false, depthWrite: false })), 160); m.frustumCulled = false; m.count = 0; cena.add(m); return m; })();

  const n = TR.n, idx = s => cl(Math.floor(s), 0, n - 1), fr = s => { const i = cl(Math.floor(s), 0, n - 2), k = cl(s - i, 0, 1); return [mix(TR.X[i], TR.X[i + 1], k), mix(TR.Z[i], TR.Z[i + 1], k), TR.TX[i], TR.TZ[i]]; };
  const pt = (s, x) => { const f = fr(s); return [f[0] - f[3] * x, f[1] + f[2] * x]; };
  const folga = (x, z, s) => { let m = 1e9; for (let q = Math.max(0, Math.floor(s) - 210); q < Math.min(n, s + 210); q += 4) { const d = Math.hypot(x - TR.X[q], z - TR.Z[q]) - TR.HW[q]; if (d < m) m = d; } return m; };
  const curva = s => { const a = fr(s - 6), b = fr(s + 6); return Math.atan2(a[2] * b[3] - a[3] * b[2], a[2] * b[2] + a[3] * b[3]) / 12; };
  const margem = (l, s) => TR.HW[idx(s)] * 0.80 + (suave1(s / 13, 71 + l) - 0.5) * 4.5;
  const ang = s => { const f = fr(s); return Math.atan2(f[2], f[3]); };
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), PV = new T.Vector3(), SV = new T.Vector3(), EY = new T.Vector3(0, 1, 0);
  const pick = (r, L) => L[Math.floor(r * L.length) % L.length];
  const trechos = new Map(), kMax = Math.floor(n / PASSO) - 2;
  function montar(k) {
    const L = [], E = [], por = (nome, x, y, z, sx, sy, sz, yaw, tinta, s) => { M4.compose(PV.set(x, y, z), Q.setFromAxisAngle(EY, yaw), SV.set(sx / 200, sy / 200, sz / 200)); L.push({ nome, m: M4.clone(), c: tinta, s }); };
    const cores = r => { const a = 0.90 + r(7) * 0.20, b = (r(8) - 0.5) * 0.10; return [a * (1 + b), a, a * (1 - b)]; };
    for (const l of [0, 1]) {
      const lado = l ? 1 : -1;
      const fila = (passo, d, z0, f) => { const m = Math.max(1, Math.round(PASSO / passo)); for (let i = 0; i < m; i++) { const s = k * PASSO + (i + 0.5) * PASSO / m, est = 1 - curva(s) * lado * d(s), v = est > 1.4 ? Math.min(3, Math.ceil(est / 1.4)) : est < 0.45 && i % 2 ? 0 : 1; for (let q = 0; q < v; q++) { const s2 = s + ((q + 0.5) / v - 0.5) * PASSO / m, r = z => hh(k * 97 + i * 7 + q, l * 13 + z0, z + sem % 991), [x, z] = pt(s2, lado * (d(s2) + (r(90) - 0.5) * 2.4)); f(x, z, s2, r); } } };
      fila(10, s => TR.HW[idx(s)] + 8.2, 5, (x, z, s, r) => { const e = Math.min(1.12 + r(1) * 0.2, (folga(x, z, s) + 1.8) / 8.6); if (e < 0.42) return; const al = 0.62 + 0.85 * suave1(s / 46, 11 + l + sem % 97); por('terr' + Math.floor(r(2) * 6), x, G, z, e, al * (0.85 + r(3) * 0.4), e * (0.9 + r(4) * 0.2), r(5) * 6.283, cores(r), s); });
      fila(22, s => TR.HW[idx(s)] + 25, 6, (x, z, s, r) => { const e = Math.min(1 + r(1) * 0.22, (folga(x, z, s) - 3) / 16.5); if (e < 0.4) return; por('torre' + Math.floor(r(2) * 5), x, G, z, e, (0.55 + 0.95 * suave1(s / 30, 31 + l + sem % 89)) * (0.85 + r(3) * 0.3), e, r(5) * 6.283, cores(r), s); });
      fila(26, s => TR.HW[idx(s)] + 50, 7, (x, z, s, r) => { if (folga(x, z, s) < 27) return; por('massa' + Math.floor(r(2) * 3), x, G, z, 1 + r(1) * 0.2, 0.45 + r(3) * 0.75, 1 + r(4) * 0.2, r(5) * 6.283, cores(r), s); });
      // pedregulhos na beira, muitos pequenos e uns enormes, meio dentro d'água
      for (let i = 0; i < 9; i++) { const r = z => hh(k * 61 + i, l * 17 + 3, z + sem % 991), s = k * PASSO + r(1) * PASSO, t = 0.55 + r(2) * 1.5 + (r(3) < 0.30 ? 1.6 + r(4) * 3.6 : 0), w = margem(l, s) - 0.6 + r(5) * 3 + (t > 3 ? 1.6 : 0), [x, z] = pt(s, lado * w); por('pedra' + Math.floor(r(6) * 4), x, G, z, t, t * (0.85 + r(9) * 0.4), t, r(10) * 6.283, cores(r), s); if (w < margem(l, s) + 2.4) E.push([x, z, t * 1.02, r(10) * 6.283]); }
    }
    for (const o of TR.obst) if (Math.floor(o.s / PASSO) === k) { const f = fr(o.s), alto = o.tipo === 'alto'; por((alto ? 'arco' : 'ponte') + (o.k % 2 ? 'A' : 'B'), f[0], G, f[1], (TR.HW[idx(o.s)] + 13) / 28, 1, 1, Math.atan2(-f[2], -f[3]), [1.02, 1, 0.98], o.s); }
    // praia e água
    const g = new T.Group(), B = Malha(), areia = cor('#cf9460'), areia2 = cor('#dba56e'), molhada = cor('#96613f'), up = [0, 1, 0], P = (q, y) => [q[0], y, q[1]];
    for (const l of [0, 1]) { const lado = l ? 1 : -1; for (let i = 0; i < 10; i++) { const s0 = k * PASSO + i * 4, s1 = s0 + 4, Lp = (s, d) => pt(s, lado * d), w0 = margem(l, s0) - 0.6, w1 = margem(l, s1) - 0.6, e0 = TR.HW[idx(s0)] + 6, e1 = TR.HW[idx(s1)] + 6; B.quad(P(Lp(s0, w0), G - 0.3), P(Lp(s1, w1), G - 0.3), P(Lp(s1, w1 + 1.6), G + 0.35), P(Lp(s0, w0 + 1.6), G + 0.35), molhada, molhada, areia, areia, MACIO, 1, 0.5, 0, up); B.quad(P(Lp(s0, w0 + 1.6), G + 0.35), P(Lp(s1, w1 + 1.6), G + 0.35), P(Lp(s1, e1), G + 1.7), P(Lp(s0, e0), G + 1.7), areia, areia, areia2, areia2, MACIO, [1, 1, 0.7, 0.7], 0.5, 0, up); } }
    g.add(A.malha(B, A.solido, false)); g.add(agua(k)); cena.add(g); trechos.set(k, { g, L, E });
  }
  function agua(k) {
    const pos = [], rio = [], nor = [], NX = 6, st = 5, P = (i, j) => { const s = k * PASSO + i * st, W0 = margem(0, s), W1 = margem(1, s), x = mix(-W0 - 1.2, W1 + 1.2, j / NX), [a, b] = pt(s, x); return [a, G, b, x, s, Math.min(x + W0, W1 - x)]; };
    for (let i = 0; i < PASSO / st; i++) for (let j = 0; j < NX; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); for (const t of [[a, b, c], [a, c, d]]) { const ccw = (t[1][2] - t[0][2]) * (t[2][0] - t[0][0]) - (t[1][0] - t[0][0]) * (t[2][2] - t[0][2]); for (const v of ccw < 0 ? [t[0], t[2], t[1]] : t) { pos.push(v[0], v[1], v[2]); rio.push(v[3], v[4], v[5]); nor.push(0, 1, 0); } } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('rio', new T.Float32BufferAttribute(rio, 3)); g.computeBoundingSphere(); const m = new T.Mesh(g, matAgua); m.receiveShadow = true; return m;
  }
  let sFeito = null; const this_ = { leve: false };
  function carimbar(s) {
    sFeito = s; for (const n in carimbos) for (const v in carimbos[n]) { const m = carimbos[n][v]; m.count = 0; m.userData.n = 0; }
    const T_ = []; for (const [, t] of trechos) for (const o of t.L) { const d = Math.abs(o.s - s); T_.push([d, o]); } T_.sort((a, b) => a[0] - b[0]);
    for (const [d, o] of T_) { const lim = (/^massa/.test(o.nome) ? 90 : PERTO) * (this_.leve ? 0.6 : 1), m = carimbos[o.nome][d < lim ? 'perto' : 'longe']; if (m.count >= m.instanceMatrix.count) continue; m.setMatrixAt(m.count, o.m); m.setColorAt(m.count, cr.setRGB(...o.c)); m.count++; if (d < SOMBRA) { const z = carimbos[o.nome].sombra; if (z.userData.n < z.instanceMatrix.count) z.setMatrixAt(z.userData.n++, o.m); } }
    for (const n in carimbos) for (const v in carimbos[n]) { const m = carimbos[n][v]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.visible = (m.count || m.userData.n) > 0; }
    let e = 0; for (const [, t] of trechos) for (const [x, z, r, y] of t.E) if (e < 160) espuma.setMatrixAt(e++, M4.compose(PV.set(x, G + 0.06, z), Q.setFromAxisAngle(EY, y), SV.set(r, 1, r))); espuma.count = e; espuma.instanceMatrix.needsUpdate = true;
  }
  function atualizar(s, tempo) {
    const k0 = Math.max(0, Math.floor((s - ATRAS) / PASSO)), k1 = Math.min(kMax, Math.floor((s + FRENTE) / PASSO)); let mudou = sFeito == null || Math.abs(s - sFeito) > 20, feitos = 0;
    for (let k = k0; k <= k1 && (feitos < 1 || k * PASSO < s + FRENTE - 90); k++) if (!trechos.has(k)) { montar(k); feitos++; mudou = true; }
    for (const [k, t] of trechos) if (k < k0) { cena.remove(t.g); t.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); trechos.delete(k); mudou = true; }
    if (mudou) carimbar(s);
    if (tempo != null) U.uT.value = tempo % 1000; const f = fr(s); A.seguir(f[0], f[1], f[2], f[3]); fundoChao.position.x = f[0]; fundoChao.position.z = f[1];
  }
  atualizar(TR.S0, 0);
  const meia = s => TR.HW[idx(s)];
  return {
    tipo: 'canion', arte: 2, hd: true, S0: TR.S0, obst: TR.obst, ceu, atualizar, fr, meia, U, sol: A.sol, folgar(l) { this_.leve = l; },
    parede: (s, y) => meia(s) + (y != null && y > G + 15 ? 13 : 3), curvatura: curva,
    tetoCam(s) { let t = 1e9; for (const o of TR.obst) { if (o.tipo !== 'alto') continue; const d = Math.abs(s - o.s); if (d < 22) t = Math.min(t, G + 11.5 - 3.2 + Math.max(0, d - 8) * 2.6); } return t; },
    ponto(s, x, d) { const f = fr(s + d); return [f[0] - f[3] * x, f[1] + f[2] * x, Math.atan2(-f[2], -f[3])]; },
    // câmera da referência: horizonte a 1/3 da tela, chefão lá no alto (CHEFE_ALT), nave no terço de baixo
    cam: { VEL: 115, CAM_ANG: 11, CAM_ALT: 17, CAM_DIST: 34, DIST_CHEFE: 84, CAM_FOV: 64, CHEFE_ALT: 22 }, luzChefe: 260,
  };
}
