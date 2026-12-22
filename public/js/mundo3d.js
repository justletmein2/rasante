// Cânion e Fiorde da perseguição, refeitos pelas referências do Lucas (usa o motor de art3d.js).
// O trajeto, as larguras e os arcos-obstáculo são os MESMOS do canion3d.js: a jogabilidade não muda, só a arte.
import { gerarTrajeto, ARCO } from './canion3d.js';
import { hh, cor, mix, mixC, cl, ss, suave1, Malha, palco, ROCHA, MACIO, GELO, QUEDA, PLANTA, FRAG0 } from './art3d.js';

const PASSO = 40, FRENTE = 400, ATRAS = 90;
const PALETA = {
  canion: { solDir: [-0.62, 0.72, 0.18], sol: [0.94, 0.72, 0.46], sombra: [0.40, 0.285, 0.42], ceuLuz: [0.56, 0.43, 0.50], rebote: [0.34, 0.24, 0.15], ar: '#f0c99a', arK: 0.42, solLuz: 0xffd9a6, solForca: 3.0, hemi: [0xffe2c4, 0x7a4a52, 1.5] },
  fiorde: { solDir: [0.58, 0.66, 0.42], sol: [0.55, 0.48, 0.37], sombra: [0.46, 0.57, 0.68], ceuLuz: [0.66, 0.75, 0.84], rebote: [0.05, 0.20, 0.23], ar: '#d3e6ef', arK: 0.40, solLuz: 0xfff0d8, solForca: 2.6, hemi: [0xe4f2ff, 0x2f6272, 1.6] },
};
const C = {
  rocha: ['#a8533a', '#b25d3e', '#9a4a36', '#ba6a47', '#a5523c'].map(cor), rochaPe: ['#743a36', '#693438'].map(cor), areia: cor('#dca066'), areia2: cor('#e6b27a'), molhada: cor('#a8714a'), moita: ['#a39a52', '#8b8a4a', '#b5a05c'].map(cor),
  gelo: ['#8accdf', '#a3d9e6', '#74bfd8', '#b8e3ea'].map(cor), geloPe: ['#2c7c9a', '#3b8ea6', '#256f90'].map(cor), neve: cor('#f3f8fb'), neveLado: cor('#dfeaf2'), pedra: ['#6f625b', '#7d6e64', '#645852'].map(cor), pedraPe: cor('#4a4240'), pinho: ['#2f5a4c', '#26493f'].map(cor),
};
const pick = (L, r) => L[Math.floor(r * L.length) % L.length];

const AGUA_V = `attribute vec3 rio; attribute float rnd; varying vec3 vP,vR; varying float vF;
#include <common>
#include <shadowmap_pars_vertex>
void main(){
#include <beginnormal_vertex>
#include <defaultnormal_vertex>
#include <begin_vertex>
#include <project_vertex>
#include <worldpos_vertex>
#include <shadowmap_vertex>
 vR=rio; vF=rnd; vP=(modelMatrix*vec4(position,1.)).xyz; }`;
// rio = (lado, distância ao longo, distância até a margem)
const AGUA_F = FRAG0 + `varying vec3 vP,vR; varying float vF; uniform float uGelo; uniform vec3 uNave;
float linha(float v,float e){ float f=abs(fract(v)-.5); float w=fwidth(v)*1.1; return smoothstep(e+w,e,f); }
void main(){ vec3 V=normalize(cameraPosition-vP); float dist=length(cameraPosition-vP), sh=getShadowMask(); vec2 q=vec2(vR.x,vR.y+uT*(uGelo>.5?2.6:7.5));
 vec2 wp=texture2D(uTinta,q*vec2(.022,.010)).gb-.5; vec4 a=texture2D(uTinta,q*vec2(.030,.0085)+wp*.16), m=texture2D(uTinta,q*vec2(.012,.006)+.4), fi=texture2D(uTinta,q*vec2(.11,.05)+wp*.3); float pin=texture2D(uTinta,q*vec2(.05,.022)).r, bd=vR.z+(a.g-.5)*2.4; vec3 c;
 if(uGelo<.5){ c=mix(vec3(.070,.335,.375),vec3(.155,.545,.545),smoothstep(.36,.62,m.g)); c=mix(vec3(.46,.70,.60),c,smoothstep(.3,4.6,bd)); c*=.94+vF*.13; c*=1.+(pin-.5)*.30;
   // correnteza: pinceladas curvas e compridas no sentido do rio, aos punhados (nunca linhas fechadas)
   vec2 fl=vec2(q.x*.115+wp.x*1.5+sin(q.y*.045)*.35,q.y*.0125); float k1=texture2D(uTinta,fl).g, k2=texture2D(uTinta,fl*vec2(2.3,1.9)+.3).g, r1=k1*.6+k2*.4, lg=1.-smoothstep(110.,260.,dist);
   float mk=smoothstep(.50,.62,texture2D(uTinta,q*vec2(.028,.011)+.7).g); float l=linha(r1*4.2,.045)*mk*smoothstep(.44,.52,k2)*lg; c=mix(c,vec3(.82,.95,.90),l*.72);
   c=mix(c,vec3(.30,.68,.67),smoothstep(.53,.57,r1)*.40); c=mix(c,vec3(.055,.27,.33),smoothstep(.44,.40,r1)*.45);
   c*=mix(vec3(.60,.62,.80),vec3(1.10,1.06,.96),sh); c+=vec3(.95,.80,.52)*smoothstep(.70,.80,fi.r*.55+a.r*.45)*sh*.26; }
 else { c=mix(vec3(.030,.150,.205),vec3(.060,.285,.325),smoothstep(.35,.65,m.g)); vec3 raso=vec3(.20,.56,.55); float w=texture2D(uTinta,vP.xz*.05+vec2(uT*.012,uT*.008)).a, w2=texture2D(uTinta,vP.xz*.061-vec2(uT*.010,-uT*.013)).a; float rz=1.-smoothstep(.4,7.5,bd); c=mix(c,raso,rz*.62); c+=vec3(.55,.92,.85)*(w*.5+w2*.5)*rz*.62*(.45+.55*sh);
   c*=1.+(pin-.5)*.36; c+=vec3(.30,.48,.55)*smoothstep(.60,.72,fi.g)*.14; c*=mix(vec3(.72,.80,.92),vec3(1.08),sh); }
 float fr=pow(1.-max(V.y,0.),3.5); c=mix(c,uAr*(uGelo>.5?vec3(.62,.82,.90):vec3(.80,.72,.62)),fr*.42);
 float an=texture2D(uTinta,vec2(vR.x*.05,vR.y*.045+uT*.02)).g-.5, e=vR.z+an*2.6; float w=fwidth(e); float es=(1.-smoothstep(.30-w,.30+w,e)); es=max(es,(1.-smoothstep(.10,.10+w*1.4,abs(e-1.15-.35*sin(uT*.9+vR.y*.12))))*smoothstep(.40,.52,fi.g)); es=max(es,(1.-smoothstep(.07,.07+w*1.4,abs(e-2.1)))*smoothstep(.52,.62,fi.g)*.7); c=mix(c,(uGelo>.5?vec3(.90,.97,1.):vec3(.88,.96,.90))*(.84+.18*sh),es*.9);
 vec3 dc=uChefe.xyz-vP; float ld=length(dc); c+=uChefeCor*pow(max(1.-ld/uChefe.w,0.),2.)*.55;
 c=mix(c,uAr,uArK*.8*(1.-exp(-dist*.0062))); gl_FragColor=vec4(joelho(c),1.); }`;
// gelo dos arcos: mostra o que está ATRÁS, entortado (cópia da tela), com borda acesa, veios, bolhas e arco-íris fino
const ARCOG_V = `attribute vec3 cor; attribute vec4 aux; varying vec3 vC,vP,vN; varying vec4 vA; void main(){ vC=cor; vA=aux; vP=(modelMatrix*vec4(position,1.)).xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const ARCOG_F = `uniform sampler2D uTinta,uFundo; uniform vec2 uTela; uniform vec3 uSolDir; uniform float uT; varying vec3 vC,vP,vN; varying vec4 vA;
void main(){ vec3 n=normalize(vN), V=normalize(cameraPosition-vP); if(dot(n,V)<0.) n=-n; vec2 uv=gl_FragCoord.xy/uTela; vec3 nv=(viewMatrix*vec4(n,0.)).xyz; vec2 d=nv.xy*(.050+.03*vA.z);
 vec3 f; f.r=texture2D(uFundo,uv-d*.92).r; f.g=texture2D(uFundo,uv-d).g; f.b=texture2D(uFundo,uv-d*1.08).b; float fr=pow(1.-abs(dot(n,V)),2.4);
 vec2 p=abs(n.y)>.6?vP.xz:(abs(n.x)>abs(n.z)?vP.zy:vP.xy); vec3 c=f*vec3(.60,.93,1.02)*.86+vC*.24; float v=texture2D(uTinta,p*vec2(.014,.02)+vA.z).a; c+=vec3(.8,.96,1.)*smoothstep(.70,1.,v)*.22; float b=texture2D(uTinta,p*.33).r; c+=smoothstep(.66,.74,b)*.12;
 c+=vec3(.62,.90,1.)*fr*.62; vec3 ir=.5+.5*cos(6.2832*(fr*1.7+vec3(0.,.33,.67))); c+=ir*smoothstep(.35,.8,fr)*.16; vec3 R=reflect(-V,n); c+=vec3(1.,.95,.84)*pow(max(dot(R,uSolDir),0.),18.)*1.1; c+=vA.w*vec3(.30,.36,.38); c*=.93+.14*vA.z;
 vec3 e=max(c-.8,0.); gl_FragColor=vec4(min(c,.8)+e/(1.+e*2.),1.); }`;

function pintarCeu(T, gelo, sem) {
  const W = 2048, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, H);
  (gelo ? [[0, '#8fbfdc'], [0.45, '#bfdcea'], [0.8, '#e2eff3'], [1, '#f1f5f1']] : [[0, '#ecd0a4'], [0.45, '#f6e2ba'], [0.8, '#fbeac4'], [1, '#f6d3a0']]).forEach(([p, k]) => g.addColorStop(p, k)); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) { x.fillStyle = gelo ? 'rgba(255,255,255,.035)' : 'rgba(255,246,220,.05)'; x.save(); x.translate(hh(i, 1, sem) * W, hh(i, 2, sem) * H * 0.8); x.rotate(-0.25 + hh(i, 3, sem) * 0.3); x.fillRect(-90, -8, 120 + hh(i, 4, sem) * 160, 8 + hh(i, 5, sem) * 22); x.restore(); }
  if (gelo) for (let k = 0; k < 2; k++) { let p = -60; while (p < W) { const w = 150 + hh(p, k, sem) * 240, h = 90 + k * 10 + hh(p, k + 4, sem) * 130, pi = p + w * (0.35 + hh(p, 6, sem) * 0.3), y = H - h; x.fillStyle = k ? '#a9c6d8' : '#c6dbe7'; x.beginPath(); x.moveTo(p, H); x.lineTo(p + w * 0.22, H - h * 0.55); x.lineTo(pi, y); x.lineTo(p + w * 0.8, H - h * 0.5); x.lineTo(p + w, H); x.fill(); x.fillStyle = k ? '#eef5f8' : '#f4f9fb'; x.beginPath(); x.moveTo(pi, y); x.lineTo(p + w * 0.8, H - h * 0.5); x.lineTo(p + w, H); x.lineTo(pi + w * 0.12, H); x.lineTo(pi + w * 0.02, H - h * 0.6); x.fill(); p += w * 0.62; } }
  else for (let k = 0; k < 2; k++) { let p = -40; while (p < W) { const w = 60 + hh(p, k, sem) * 130, h = 120 + hh(p, k + 5, sem) * 190 - k * 40, y = H - h; x.fillStyle = k ? '#e0a87c' : '#efc79a'; x.beginPath(); x.moveTo(p - 8, H); x.lineTo(p + w * 0.07, y + h * 0.3); x.lineTo(p + w * 0.12, y); x.lineTo(p + w * 0.8, y - 6 + hh(p, 7, sem) * 14); x.lineTo(p + w * 0.9, y + h * 0.25); x.lineTo(p + w + 8, H); x.fill(); x.fillStyle = k ? '#d2946b' : '#e6b88a'; x.beginPath(); x.moveTo(p + w * 0.55, y); x.lineTo(p + w * 0.8, y); x.lineTo(p + w * 0.9, y + h * 0.25); x.lineTo(p + w + 8, H); x.lineTo(p + w * 0.6, H); x.fill(); p += w * (0.8 + hh(p, 9, sem) * 0.9); } }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = 1000; return t;
}

export function criar(T, cena, sem, G, minha, estilo = 'canion', ren = null) {
  const gelo = estilo === 'fiorde', PL = PALETA[estilo], TR = gerarTrajeto(sem), A = palco(T, cena, G, minha, PL), U = A.U;
  U.uGelo = { value: gelo ? 1 : 0 }; U.uNave = { value: new T.Vector3() };
  const matAgua = A.material(AGUA_V, AGUA_F, { uGelo: U.uGelo, uNave: U.uNave });
  let fundo = null; const uTela = { value: new T.Vector2(1, 1) }, uFundo = { value: null };
  const matArco = gelo ? minha(new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, uniforms: { uTinta: U.uTinta, uSolDir: U.uSolDir, uT: U.uT, uTela, uFundo }, vertexShader: ARCOG_V, fragmentShader: ARCOG_F })) : null;
  cena.background = new T.Color(gelo ? 0xe6f0f3 : 0xf8dfb4);
  const ceu = new T.Mesh(minha(new T.CylinderGeometry(900, 900, 760, 40, 1, true)), minha(new T.MeshBasicMaterial({ map: minha(pintarCeu(T, gelo, sem % 777)), side: 1, depthWrite: false, toneMapped: false, fog: false }))); ceu.material.map.repeat.set(2, 1); ceu.renderOrder = -10; ceu.position.y = G + 330; cena.add(ceu);
  const fundoChao = new T.Mesh(minha(new T.PlaneGeometry(6000, 6000)), minha(new T.MeshBasicMaterial({ color: gelo ? 0x2b6474 : 0xb87c55, toneMapped: false }))); fundoChao.rotation.x = -Math.PI / 2; fundoChao.position.y = G - 0.7; cena.add(fundoChao);

  const n = TR.n, idx = s => cl(Math.floor(s), 0, n - 1), fr = s => { const i = cl(Math.floor(s), 0, n - 2), k = cl(s - i, 0, 1); return [mix(TR.X[i], TR.X[i + 1], k), mix(TR.Z[i], TR.Z[i + 1], k), TR.TX[i], TR.TZ[i]]; };
  const pt = (s, x) => { const f = fr(s); return [f[0] - f[3] * x, f[1] + f[2] * x]; };
  const folga = (x, z, s) => { let m = 1e9; for (let q = Math.max(0, Math.floor(s) - 210); q < Math.min(n, s + 210); q += 4) { const d = Math.hypot(x - TR.X[q], z - TR.Z[q]) - TR.HW[q]; if (d < m) m = d; } return m; };
  const curva = s => { const a = fr(s - 6), b = fr(s + 6); return Math.atan2(a[2] * b[3] - a[3] * b[2], a[2] * b[2] + a[3] * b[3]) / 12; };
  const margem = (l, s) => TR.HW[idx(s)] * (gelo ? 1.0 : 0.80) + (gelo ? 1.6 : 0) + (suave1(s / 13, 71 + l) - 0.5) * (gelo ? 1.6 : 4.5);
  // percorre a parede de um lado, numa certa distância, sem abrir buraco no lado de fora das curvas
  function fila(k, l, passo, d, f) {
    const lado = l ? 1 : -1, m = Math.max(1, Math.round(PASSO / passo));
    for (let i = 0; i < m; i++) { const s = k * PASSO + (i + 0.5) * PASSO / m, est = 1 - curva(s) * lado * d(s), v = est > 1.35 ? Math.min(3, Math.ceil(est / 1.35)) : est < 0.45 && i % 2 ? 0 : 1; for (let q = 0; q < v; q++) { const s2 = s + ((q + 0.5) / v - 0.5) * PASSO / m, r = z => hh(k * 97 + i * 7 + q, l * 13 + 5 + passo, z + sem % 991); const D = d(s2) + (r(90) - 0.5) * 2, [x, z] = pt(s2, lado * D); f(x, z, s2, r, D, lado, Math.min(1.35, Math.max(1, est / Math.max(1, v)))); } }
  }
  const ang = (s, lado) => { const f = fr(s); return Math.atan2(f[3], f[2]); };

  // ---------- CÂNION ----------
  function* trechoCanion(k, M) {
    for (const l of [0, 1]) {
      yield;
      const alt = s => 5 + 9.5 * ss(0.25, 0.8, suave1(s / 46, 11 + l + sem % 97));
      // terraço junto do rio: blocões baixos com tampo de areia
      fila(k, l, 8, s => TR.HW[idx(s)] + 7.4, (x, z, s, r, D, lado, e) => {
        const f = folga(x, z, s), R = Math.min(8.2 + r(1) * 2.6, f + 1.2) * Math.min(1.2, e); if (R < 3.2) return; const h = alt(s) + (r(2) - 0.5) * 2.2, c = pick(C.rocha, r(3)), sd = Math.floor(r(4) * 1e6), duas = h > 9 && r(5) < 0.6;
        if (duas) { const hm = h * (0.45 + r(6) * 0.15); M.pedra({ x, z, y0: G - 1, y1: G + hm, rx: R * 1.02, rot: r(7) * 6, n: 7, c, cb: pick(C.rochaPe, r(8)), topo: C.areia, tipoTopo: MACIO, bis: 1.1, sem: sd }); M.pedra({ x: x + (r(9) - 0.5), z: z + (r(10) - 0.5), y0: G + hm - 0.3, y1: G + h, rx: R * 0.93, rot: r(11) * 6, n: 7, c: pick(C.rocha, r(12)), cb: mixC(c, C.rochaPe[0], 0.45), topo: C.areia, tipoTopo: MACIO, bis: 1.2, sem: sd + 1, ao0: 0.7 }); }
        else M.pedra({ x, z, y0: G - 1, y1: G + h, rx: R, rot: r(7) * 6, n: 7, c, cb: pick(C.rochaPe, r(8)), topo: C.areia, tipoTopo: MACIO, bis: 1.8, jit: 0.27, sem: sd });
        for (let i = 0; i < 3; i++) if (r(20 + i) < 0.55) { const a = r(24 + i) * 6.3, q = R * 0.55 * r(28 + i); M.tufo(x + Math.cos(a) * q, G + h, z + Math.sin(a) * q, 0.9 + r(32 + i) * 1.1, pick(C.moita, r(36 + i)), r(40 + i) * 6); }
        if (r(44) < 0.35) { const t = 0.7 + r(45) * 1.6; M.pedra({ x: x + (r(46) - 0.5) * R, z: z + (r(47) - 0.5) * R, y0: G + h - 0.2, y1: G + h + t * 1.2, rx: t, n: 6, c: pick(C.rocha, r(48)), bis: t * 0.45, jit: 0.3, sem: sd + 5 }); }
        // pedregulho grande encostado no pé, meio dentro d'água
        if (r(50) < 0.5) { const t = 1.6 + r(51) * r(51) * 4.4, w = margem(l, s) + 0.4 + r(52) * 1.6, [bx, bz] = pt(s + (r(53) - 0.5) * 6, lado * w); M.pedra({ x: bx, z: bz, y0: G - 0.8, y1: G + t * (0.8 + r(54) * 0.5), rx: t, rz: t * (0.75 + r(55) * 0.3), rot: r(56) * 6, n: 7, c: pick(C.rocha, r(57)), cb: C.rochaPe[0], bis: t * 0.5, jit: 0.26, incl: 0.22, sem: sd + 9 }); }
      });
      yield;
      // torres: pilhas de blocos com sulco entre eles; umas inclinam pra cima do rio
      fila(k, l, 16, s => TR.HW[idx(s)] + 24, (x, z, s, r, D, lado, e) => {
        const f = folga(x, z, s), R = Math.min(12.5 + r(1) * 4.5, f - 4.5) * Math.min(1.25, e); if (R < 5) return; const H = 34 + 46 * suave1(s / 34, 31 + l + sem % 89), f2 = fr(s), nx = f2[3] * lado, nz = -f2[2] * lado; let y = G - 1, i = 0, rr = R;
        while (y < G + H && i < 5) { const h = i === 0 ? 17 + r(60) * 10 : 10 + r(60 + i) * 19, sd = Math.floor(r(70 + i) * 1e6), av = r(75 + i) < 0.28 && y > G + 30 ? 2.2 : 0; M.pedra({ x: x + nx * av, z: z + nz * av, y0: y, y1: y + h, rx: rr + av * 0.6, rz: rr * (0.85 + r(80 + i) * 0.25), rot: r(85 + i) * 6, n: r(87 + i) < 0.5 ? 5 : 6, jit: 0.27, incl: 0.14, c: pick(C.rocha, r(90 + i)), cb: mixC(pick(C.rocha, r(90 + i)), C.rochaPe[1], i ? 0.35 : 0.8), topo: C.areia, tipoTopo: MACIO, bis: 2.3, sem: sd, ao0: 0.5 }); y += h - 0.4; rr *= 0.80 + r(95 + i) * 0.20; i++; }
        if (r(100) < 0.5) M.tufo(x + nx * rr * 0.5, y + 0.3, z + nz * rr * 0.5, 1.6, C.moita[0], r(101) * 6);
      });
      yield;
      fila(k, l, 20, s => TR.HW[idx(s)] + 45, (x, z, s, r) => { const f = folga(x, z, s); if (f < 20) return; const H = 62 + r(1) * 46, R = 15 + r(2) * 5; M.pedra({ x, z, y0: G - 1, y1: G + H * 0.62, rx: R, rot: r(3) * 6, n: 7, c: pick(C.rocha, r(4)), cb: C.rochaPe[0], topo: C.areia, tipoTopo: MACIO, bis: 2.2, sem: Math.floor(r(5) * 1e6) }); M.pedra({ x, z, y0: G + H * 0.61, y1: G + H, rx: R * 0.78, rot: r(6) * 6, n: 7, c: pick(C.rocha, r(7)), topo: C.areia, tipoTopo: MACIO, bis: 2.2, sem: Math.floor(r(8) * 1e6) }); });
      yield;
      // praia
      const lado = l ? 1 : -1; for (let i = 0; i < 10; i++) { const s0 = k * PASSO + i * 4, s1 = s0 + 4, L = (s, d) => pt(s, lado * d), w0 = margem(l, s0) - 0.6, w1 = margem(l, s1) - 0.6, e0 = TR.HW[idx(s0)] + 5, e1 = TR.HW[idx(s1)] + 5, P = (q, y) => [q[0], y, q[1]], up = [0, 1, 0]; M.quad(P(L(s0, w0), G - 0.3), P(L(s1, w1), G - 0.3), P(L(s1, w1 + 1.6), G + 0.35), P(L(s0, w0 + 1.6), G + 0.35), C.molhada, C.molhada, C.areia, C.areia, MACIO, 1, 0.5, 0, up); M.quad(P(L(s0, w0 + 1.6), G + 0.35), P(L(s1, w1 + 1.6), G + 0.35), P(L(s1, e1), G + 1.5), P(L(s0, e0), G + 1.5), C.areia, C.areia, C.areia2, C.areia2, MACIO, [1, 1, 0.7, 0.7], 0.5, 0, up);
        if (hh(k, i * 3 + l, 61) < 0.35) { const q = L(s0 + 2, w0 + 1.8 + hh(k, i, 62) * 3); M.tufo(q[0], G + 0.6, q[1], 0.8 + hh(k, i, 63) * 0.8, pick(C.moita, hh(k, i, 64)), i); } }
    }
  }
  // ---------- FIORDE ----------
  const capa = (M, x, z, y, R, sd, l, s, r, esp = 2.4) => {   // tampa grossa de neve com pingentes virados pro rio
    const t = M.pedra({ x, z, y0: y - 1.1, y1: y + esp, rx: R * 1.015, n: 7, rot: hh(sd, 1, 1) * 6, c: C.neve, cb: C.neveLado, topo: C.neve, tipo: MACIO, bis: esp * 0.62, jit: 0.13, sem: sd + 3, ao0: 0.8, pe: 0.98 }), f = fr(s), nx = f[3] * l, nz = -f[2] * l;
    if (esp < 2.9 && hh(sd, 2, 2) < 0.75) for (let i = 0; i < 9; i++) { const a = Math.atan2(nz, nx) + (i / 8 - 0.5) * 2.1 + (hh(sd, i, 3) - 0.5) * 0.2, q = R * (0.97 + hh(sd, i, 7) * 0.05), h = 1.2 + hh(sd, i, 4) * hh(sd, i, 5) * 6.5; M.cone(x + Math.cos(a) * q, y + 0.1, y - h, z + Math.sin(a) * q, 0.32 + h * 0.05, 0.02, 4, cor('#d5f0f8'), cor('#8fd0e6'), GELO, i); }
    return t;
  };
  const pinheiro = (M, x, y, z, t, sd) => { M.cone(x, y - 0.3, y + t * 0.25, z, t * 0.06, t * 0.05, 5, cor('#4a382e'), cor('#4a382e'), PLANTA, sd); for (let i = 0; i < 4; i++) { const b = y + t * (0.16 + i * 0.2), r = t * (0.30 - i * 0.062), c = pick(C.pinho, hh(sd * 9, i, 1)); M.cone(x, b, b + t * 0.30, z, r, r * 0.12, 6, c, mixC(c, C.neve, 0.35), PLANTA, sd + i); M.cone(x, b + t * 0.10, b + t * 0.315, z, r * 0.76, 0.02, 6, C.neve, C.neve, MACIO, sd + i + 0.4); } };
  function pilha(M, x, z, R, H, s, l, r, base) {   // gelo, faixa de rocha com neve, gelo... e a tampa
    let y = G - 1, i = 0, rr = R; const top = G + H;
    while (y < top - 2 && i < 7) {
      const roc = i > 0 && r(60 + i) < (base ? 0.45 : 0.36), h = Math.min(top - y, roc ? 3.6 + r(70 + i) * 3.6 : (i ? 7 : 6) + r(70 + i) * (base ? 5 : 16)), sd = Math.floor(r(80 + i) * 1e6), jx = (r(90 + i) - 0.5) * 1.4;
      if (roc) { const nb = 1 + Math.floor(r(100 + i) * 2); for (let b = 0; b < nb; b++) { M.pedra({ x: x + jx, z, y0: y - 0.2, y1: y + h, rx: rr * (0.99 - b * 0.02), n: 7, rot: r(110 + i + b) * 6, c: pick(C.pedra, r(115 + b + i)), cb: C.pedraPe, topo: C.neve, tipoTopo: MACIO, bis: 1.1, jit: 0.22, sem: sd + b }); y += h; M.pedra({ x: x + jx, z, y0: y - 0.15, y1: y + 0.55, rx: rr * 0.99, n: 7, rot: r(120 + i + b) * 6, c: C.neve, tipo: MACIO, bis: 0.3, jit: 0.14, sem: sd + b + 7, ao0: 0.9 }); y += 0.4; } }
      else { M.pedra({ x: x + jx, z, y0: y - 0.2, y1: y + h, rx: rr, rz: rr * (0.9 + r(130 + i) * 0.2), n: 6, rot: r(135 + i) * 6, c: pick(C.gelo, r(140 + i)), cb: pick(C.geloPe, r(145 + i)), topo: C.neve, tipo: GELO, tipoTopo: MACIO, bis: 1.0, jit: 0.24, sem: sd, ao0: 0.8 }); y += h; }
      rr *= 0.90 + r(150 + i) * 0.09; i++;
    }
    const sd = Math.floor(r(160) * 1e6); capa(M, x, z, y, rr * 1.02, sd, l, s, r, base ? 2.3 : 3.0); return [y + (base ? 2.2 : 2.9), rr];
  }
  function* trechoFiorde(k, M) {
    for (const l of [0, 1]) {
      yield;
      const alt = s => 5 + 10 * ss(0.2, 0.85, suave1(s / 38, 11 + l + sem % 97));
      fila(k, l, 9, s => TR.HW[idx(s)] + 7.6, (x, z, s, r, D, lado, e) => { const f = folga(x, z, s), R = Math.min(9 + r(1) * 2.4, f + 1.0) * Math.min(1.2, e); if (R < 3.2) return; const [y, rr] = pilha(M, x, z, R, alt(s) + r(2) * 2, s, lado, r, true); const m = Math.floor(r(170) * 3.4); if (r(171) < 0.42) for (let i = 0; i < m; i++) { const a = r(172 + i) * 6.3; pinheiro(M, x + Math.cos(a) * rr * 0.5, y - 0.2, z + Math.sin(a) * rr * 0.5, 4 + r(180 + i) * 3.5, Math.floor(r(185 + i) * 999)); } });
      yield;
      fila(k, l, 13, s => TR.HW[idx(s)] + 21, (x, z, s, r, D, lado, e) => { const f = folga(x, z, s), R = Math.min(10 + r(1) * 3, f - 4) * Math.min(1.25, e); if (R < 5) return; const H = 24 + 30 * suave1(s / 27, 31 + l + sem % 89), [y, rr] = pilha(M, x, z, R, H, s, lado, r, false); if (r(171) < 0.5) for (let i = 0; i < 3; i++) { const a = r(172 + i) * 6.3; pinheiro(M, x + Math.cos(a) * rr * 0.5, y - 0.2, z + Math.sin(a) * rr * 0.5, 5.5 + r(180 + i) * 4, Math.floor(r(185 + i) * 999)); }
        if (r(200) < 0.24) {   // cachoeira
          const F = fr(s), nx = F[3] * lado, nz = -F[2] * lado, w = 1.8 + r(201) * 1.8, q = R * 1.02 + 0.6, yt = G + H * (0.7 + r(202) * 0.25), W = cor('#d8f1f8'); for (let i = 0; i < 4; i++) { const a = -w + i * w / 2, b = a + w / 2, P = (o, y, d) => [x + nx * (q + d) + F[2] * o, y, z + nz * (q + d) + F[3] * o]; M.quad(P(a, G, 1.6), P(b, G, 1.6), P(b, yt, -0.8), P(a, yt, -0.8), W, W, W, W, QUEDA, 1, 0.5, 0, [nx, 0.1, nz]); } }
      });
      yield;
      fila(k, l, 20, s => TR.HW[idx(s)] + 43, (x, z, s, r, D, lado) => { if (folga(x, z, s) < 19) return; pilha(M, x, z, 15 + r(1) * 5, 52 + r(2) * 44, s, lado, r, false); });
    }
    for (let i = 0; i < 7; i++) {   // placas de gelo boiando
      const r = z => hh(k * 31 + i, 5, z + sem % 991), s = k * PASSO + r(1) * PASSO, w = TR.HW[idx(s)] * 0.86, [x, z] = pt(s, (r(2) * 2 - 1) * w), t = 0.7 + r(3) * r(3) * 3.4; M.pedra({ x, z, y0: G - 0.4, y1: G + 0.35 + t * 0.16, rx: t, rz: t * (0.75 + r(4) * 0.3), rot: r(5) * 6, n: 6 + Math.floor(r(6) * 2), c: cor('#8ccde0'), cb: cor('#5fb0cb'), topo: C.neve, tipo: MACIO, bis: 0.22, jit: 0.18, incl: 0.03, sem: Math.floor(r(7) * 1e6), ao0: 0.9 });
    }
  }
  // ---------- arcos ----------
  function arco(o, M, MG) {
    const f = fr(o.s), meia = TR.HW[idx(o.s)], W = meia + 13, N = 14, alto = o.tipo === 'alto', secs = [], tops = [], q = gelo ? MG : M;
    for (let i = 0; i <= N; i++) {
      const t = -1 + 2 * i / N, x = t * W, fora = Math.max(0, (Math.abs(x) - meia) / 13), j = z => hh(o.k * 17 + i, z, 5) - 0.5; let yb, yt;
      if (alto) { yb = G + ARCO.BAIXO_ALTO + 0.6 + 5.2 * (1 - t * t) - fora * fora * 13 + j(1); yt = G + 22 + 2.2 * (1 - t * t) - fora * 2 + j(2) * 1.4; } else { yt = G + ARCO.TOPO_BAIXO - 2.2 + 1.6 * (1 - t * t) + j(2) * 0.7; yb = G + 4 + 5.2 * (1 - t * t) - fora * 9 + j(1); }
      yb = Math.max(G - 1, yb); const w = 4.4 + 2.6 * t * t + j(3) * 1.3, ym = mix(yb, yt, 0.42), P = (u, y) => [f[0] - f[3] * (x + (u ? j(4 + u) * 0.8 : 0)) + f[2] * u, y, f[1] + f[2] * (x + (u ? j(4 + u) * 0.8 : 0)) + f[3] * u];
      secs.push([P(-w * 0.55, yb), P(w * 0.55, yb + j(6) * 0.8), P(w, ym + j(7) * 1.4), P(w * 0.94, yt - 1.3), P(w * 0.66, yt), P(-w * 0.66, yt + j(8) * 0.5), P(-w * 0.94, yt - 1.3 + j(9) * 0.6), P(-w, ym + j(10) * 1.4)]); tops.push([x, yt]);
    }
    if (gelo) {
      const T1 = ['#bfeaf6', '#8fd6ec', '#6cc3e2', '#d4f3fa'].map(cor); MG.fita(secs, (i, m) => { const c = T1[Math.floor(hh(i + o.k, m, 21) * 4)]; return [c, c, GELO, m === 3 || m === 6 ? 1 : 0]; });
      const up = (p, d) => [p[0], p[1] + d, p[2]]; for (let i = 0; i < N; i++) { const a = secs[i], b = secs[i + 1], e = d => mix(0.12, 0.6, hh(i + d, o.k, 23)), h0 = e(0), h1 = e(1); if (hh(i, o.k, 24) < 0.8) { M.quad(up(a[5], h0), up(a[4], h0), up(b[4], h1), up(b[5], h1), C.neve, C.neve, C.neve, C.neve, MACIO, 1, 0.5, 0, [0, 1, 0]); M.quad(a[5], up(a[5], h0), up(b[5], h1), b[5], C.neveLado, C.neve, C.neve, C.neveLado, MACIO, 1, 0.5, 0, [-f[2], 0, -f[3]]); M.quad(a[4], up(a[4], h0), up(b[4], h1), b[4], C.neveLado, C.neve, C.neve, C.neveLado, MACIO, 1, 0.5, 0, [f[2], 0, f[3]]); } }
    } else {
      q.fita(secs, (i, m) => { const c = pick(C.rocha, hh(i + o.k, m, 21)), b = m === 0; return m === 4 ? [C.areia, C.areia, MACIO, 0] : b ? [mixC(c, C.rochaPe[1], 0.55), mixC(c, C.rochaPe[1], 0.55), ROCHA, 0, 0.65] : [c, c, ROCHA, m === 3 || m === 5 ? 1 : 0]; });
      for (let i = 1; i < N; i++) if (hh(i, o.k, 31) < 0.45) { const [x, y] = tops[i], u = (hh(i, o.k, 32) - 0.5) * 5; M.tufo(f[0] - f[3] * x + f[2] * u, y, f[1] + f[2] * x + f[3] * u, 1.1, pick(C.moita, hh(i, o.k, 33)), i); }
    }
    for (const l of [-1, 1]) {   // ombros: onde o arco nasce, um bloco de cada lado
      const x = l * (W + 1), sd = o.k * 7 + l + 3, [bx, bz] = pt(o.s, x), H = alto ? 21 : 15.5; if (gelo) { M.pedra({ x: bx, z: bz, y0: G - 1, y1: G + H, rx: 7, n: 7, c: C.gelo[1], cb: C.geloPe[0], topo: C.neve, tipo: GELO, tipoTopo: MACIO, bis: 1.2, sem: sd }); capa(M, bx, bz, G + H, 7, sd, l, o.s, null, 1.6); } else { M.pedra({ x: bx, z: bz, y0: G - 1, y1: G + H * 0.55, rx: 8, n: 7, c: C.rocha[0], cb: C.rochaPe[0], bis: 1.3, sem: sd }); M.pedra({ x: bx, z: bz, y0: G + H * 0.54, y1: G + H + 0.6, rx: 7.2, n: 7, rot: 1, c: C.rocha[3], cb: C.rocha[2], topo: C.areia, tipoTopo: MACIO, bis: 1.4, sem: sd + 1 }); }
    }
  }
  function agua(k) {
    const pos = [], rio = [], rnd = [], nor = [], NX = 7, st = 5; const P = (i, j) => { const s = k * PASSO + i * st, W0 = margem(0, s), W1 = margem(1, s), u = j / NX, d = j > 0 && j < NX && i > 0 && i < PASSO / st, x = mix(-W0 - 1.2, W1 + 1.2, u) + (d ? (hh(k * 9 + i, j, 3) - 0.5) * 2.4 : 0), s2 = s + (d ? (hh(k * 9 + i, j, 4) - 0.5) * 3 : 0), [a, b] = pt(s2, x); return [a, G, b, x, s2, Math.min(x + W0, W1 - x)]; };
    for (let i = 0; i < PASSO / st; i++) for (let j = 0; j < NX; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); ((i + j) % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]).forEach((t, e) => { const f = hh(k * 100 + i, j * 2 + e, 8); let o = t; const cr = (t[1][2] - t[0][2]) * (t[2][0] - t[0][0]) - (t[1][0] - t[0][0]) * (t[2][2] - t[0][2]); if (cr < 0) o = [t[0], t[2], t[1]]; for (const v of o) { pos.push(v[0], v[1], v[2]); rio.push(v[3], v[4], v[5]); nor.push(0, 1, 0); rnd.push(f); } }); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('rio', new T.Float32BufferAttribute(rio, 3)); g.setAttribute('rnd', new T.Float32BufferAttribute(rnd, 1)); g.computeBoundingSphere(); return A.malha(g, matAgua, false);
  }
  let obra = null, alvo = 0;
  const pedacos = new Map(), kMax = Math.floor(n / PASSO) - 2;
  // cada trecho é montado aos pedaços (uma fileira por quadro), pra não dar soluço no celular
  function* montar(k) {
    const M = Malha(), MG = Malha(), g = new T.Group(); yield* (gelo ? trechoFiorde : trechoCanion)(k, M); yield;
    for (const o of TR.obst) if (Math.floor(o.s / PASSO) === k) arco(o, M, MG);
    g.add(A.malha(M)); yield; g.add(agua(k));
    if (!MG.vazio()) { const m = A.malha(MG, matArco, false); m.renderOrder = 6; m.onBeforeRender = r => { const c = r.domElement; if (!fundo || fundo.image.width !== c.width || fundo.image.height !== c.height) { if (fundo) fundo.dispose(); fundo = minha(new T.FramebufferTexture(c.width, c.height)); uFundo.value = fundo; uTela.value.set(c.width, c.height); } r.copyFramebufferToTexture(fundo); }; g.add(m); }
    cena.add(g); pedacos.set(k, g);
  }
  function atualizar(s, tempo) {
    const k0 = Math.max(0, Math.floor((s - ATRAS) / PASSO)), k1 = Math.min(kMax, Math.floor((s + FRENTE) / PASSO)); 
    // quanto mais a frente pronta encolhe (celular lento), mais fileiras por quadro; nunca deixa a vista vazia
    for (let passos = 0; passos < 200; passos++) {
      if (!obra) { let k = k0; while (k <= k1 && pedacos.has(k)) k++; if (k > k1) break; alvo = k; obra = montar(k); }
      const falta = s + FRENTE - alvo * PASSO; if (passos >= (falta > 150 ? 200 : falta > 90 ? 5 : falta > 55 ? 2 : 1)) break;
      if (obra.next().done) obra = null;
    }
    for (const [k, g] of pedacos) if (k < k0) { cena.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); pedacos.delete(k); }
    if (tempo != null) U.uT.value = tempo % 1000; const f = fr(s); A.seguir(f[0], f[1], f[2], f[3]); fundoChao.position.x = f[0]; fundoChao.position.z = f[1];
  }
  for (let k = Math.max(0, Math.floor((TR.S0 - ATRAS) / PASSO)); k <= Math.floor((TR.S0 + FRENTE) / PASSO); k++) for (const _ of montar(k)) ;
  const meia = s => TR.HW[idx(s)];
  return {
    tipo: estilo, arte: 2, S0: TR.S0, obst: TR.obst, ceu, atualizar, fr, meia, U, sol: A.sol,
    parede: (s, y) => meia(s) + (y != null && y > G + 15 ? 13 : 3), curvatura: curva,
    tetoCam(s) { let t = 1e9; for (const o of TR.obst) { if (o.tipo !== 'alto') continue; const d = Math.abs(s - o.s); if (d < 22) t = Math.min(t, G + ARCO.BAIXO_ALTO - 3.2 + Math.max(0, d - 8) * 2.6); } return t; },
    ponto(s, x, d) { const f = fr(s + d); return [f[0] - f[3] * x, f[1] + f[2] * x, Math.atan2(-f[2], -f[3])]; },
    cam: { VEL: 115, CAM_ANG: 22, CAM_ALT: 20, CAM_DIST: 33, DIST_CHEFE: 84, CAM_FOV: 64 }, luzChefe: 260,
  };
}
