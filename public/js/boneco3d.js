// Pilotos em 3D facetado (mesma direção de arte dos cenários de art3d.js). Os modelos saem de fonte/bonecos/esculpir.py:
// peças separadas por grupo (cabeça, olhos, orelhas, rabo, asas...) e por material, então dá pra animar e trocar as cores.
import { cor, contornar, FRAG0 } from './art3d.js';
// material: [cor padrão, jeito de reagir à luz, quanto a superfície é lisa (0 = facetas, 1 = lisa)]
const FOSCO = 0, PELE = 1, COURO = 2, METAL = 3, VIDRO = 4, PELO = 5, OLHO = 6, ACESO = 7;
export const MATERIAIS = {
  pele: ['#f0ae84', PELE, 0.80], corado: ['#ee8a72', PELE, 1], boca: ['#7a3436', PELE, 1], bocaEsc: ['#4a1c2a', FOSCO, 1], lingua: ['#f0697e', PELE, 0.8], linguaEsc: ['#b83d56', PELE, 1], cabelo: ['#6b3a26', PELO, 0.30], olho: ['#1d1626', OLHO, 1], olhoV: ['#d92e4d', OLHO, 1], brilho: ['#ffffff', ACESO, 1],
  couro: ['#8a4d2f', COURO, 0.35], couroClaro: ['#b87347', COURO, 0.45], couroEsc: ['#53301f', COURO, 0.40], sola: ['#33262a', FOSCO, 0.2], aro: ['#e2862c', METAL, 0.55], lente: ['#63c3dc', VIDRO, 1], metal: ['#d9c7a4', METAL, 0.5],
  macacao: ['#ea6b26', FOSCO, 0.30], bolso: ['#c9551d', FOSCO, 0.2], arnes: ['#2d3558', FOSCO, 0.30], cachecol: ['#fbf3e4', FOSCO, 0.40], lenco: ['#d8402f', FOSCO, 0.40], emblema: ['#ffd35c', METAL, 0.8], pelo: ['#fdf8ef', PELO, 0.62], peloSombra: ['#eadfd2', PELO, 0.35], focinho: ['#2a2029', OLHO, 1],
  roxo: ['#7d5aa8', PELE, 0.50], roxoClaro: ['#a98acb', PELE, 0.60], roxoEsc: ['#4e3474', PELE, 0.40], rosa: ['#ee8fa6', PELE, 0.60], rosaEsc: ['#c25f80', PELE, 0.8], presa: ['#fff7e6', FOSCO, 1], asa: ['#432d63', COURO, 0.15], forro: ['#b3243f', FOSCO, 0.15], rubi: ['#ff3d5c', VIDRO, 0.2],
};
const VERT = `attribute vec3 cor; attribute vec4 aux; varying vec3 vC,vP,vN; varying vec4 vA; varying vec3 vO;
#include <common>
#include <shadowmap_pars_vertex>
void main(){
#include <beginnormal_vertex>
#include <defaultnormal_vertex>
#include <begin_vertex>
#include <project_vertex>
#include <worldpos_vertex>
#include <shadowmap_vertex>
 vC=cor; vA=aux; vO=position; vP=(modelMatrix*vec4(position,1.)).xyz; vN=normalize(mat3(modelMatrix)*normal); }`;
const FRAG = FRAG0 + `varying vec3 vC,vP,vN,vO; varying vec4 vA;
void main(){ vec3 n=normalize(vN), V=normalize(cameraPosition-vP); int tp=int(vA.x+.5); float ao=vA.y; vec3 a=abs(n); vec2 uv=a.y>.62?vO.xz:(a.x>a.z?vO.zy:vO.xy);
 float pin=texture2D(uTinta,uv*.42).r*.6+texture2D(uTinta,uv*1.1).r*.4, m=texture2D(uTinta,uv*.16).g; vec3 b=vC; float f=tp==1?.10:tp==5?.16:tp==2?.42:tp==0?.26:.06; b*=1.+(pin-.5)*f*1.5+(m-.5)*f; b*=.965+.07*vA.z;
 float nl=dot(n,uSolDir), sh=getShadowMask(); float luz=(tp==1||tp==5)?smoothstep(-.28,.66,nl)*mix(.30,1.,sh):smoothstep(-.04,.60,nl)*sh; vec3 amb=mix(uSomb,uCeu,n.y*.5+.5)*mix(.38,1.,ao);
 vec3 c=b*(amb+uSol*luz*mix(.72,1.,ao)); c+=b*uReb*(.5-.5*n.y)*ao; if(tp==1) c+=b*vec3(.20,.05,.03)*(1.-abs(luz*2.-1.))*.8;          // a pele esquenta na passagem da luz pra sombra
 float fr=pow(1.-max(dot(n,V),0.),3.); vec3 R=reflect(-V,n); float e=max(dot(R,uSolDir),0.);
 c+=uAr*fr*(tp==5?.34:.22)*(.35+.65*ao); if(tp==2) c+=uSol*pow(e,14.)*.20*sh; if(tp==3){ c+=b*uSol*pow(e,9.)*.9*sh; c+=mix(vec3(.12,.10,.16),uAr,smoothstep(-.1,.7,R.y))*b*.45; }
 if(tp==4){ vec3 ceu=mix(vec3(.10,.16,.30),vec3(.95,.86,.70),smoothstep(-.2,.75,R.y+.18*sin(R.x*7.))); c=mix(b*.62,ceu,.30+.45*fr)+b*.18; c+=vec3(1.)*pow(e,40.)*.9+vec3(1.)*smoothstep(.50,.56,R.x*.6+R.y*.55)*(1.-smoothstep(.64,.70,R.x*.6+R.y*.55))*.35; }
 if(tp==6){ c=b*(.55+.6*max(n.y*.5+.5,0.))+vec3(.35,.30,.42)*smoothstep(.1,-.9,n.y)*.35+uAr*fr*.35+vec3(1.)*pow(e,50.)*.6; } if(tp==7) c=b;
 gl_FragColor=vec4(joelho(c),1.); }`;
const bin = (s, C) => { const r = atob(s), u = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return new C(u.buffer); };

export const carregarBoneco = async url => (await fetch(url)).json();
// palco = resultado de art3d.palco(); cores = { material: '#hex' } pra trocar
export function criarBoneco(T, dados, palco, minha, cores = {}, traco = 2.2) {
  const mat = palco.material(VERT, FRAG, {}, { side: T.DoubleSide }), raiz = new T.Group(), G = {}, juntas = {};
  for (const p of dados.partes) {
    const M = MATERIAIS[p.m] || MATERIAIS.pele, c = cor(cores[p.m] || M[0]), P = bin(p.p, Int16Array), N = bin(p.n, Int8Array), A = bin(p.a, Uint8Array), I = bin(p.i, Uint16Array), J = juntas[p.g] || (juntas[p.g] = { pos: [], nor: [], co: [], aux: [] }), pv = dados.pivos[p.g] || (p.g === 'olhos' ? dados.pivos.palpebra : [0, 0, 0]), k = M[2];
    for (let i = 0; i < I.length; i += 3) {
      const q = [0, 1, 2].map(e => [0, 1, 2].map(d => P[I[i + e] * 3 + d] / 6000)), u = [0, 1, 2].map(d => q[1][d] - q[0][d]), v = [0, 1, 2].map(d => q[2][d] - q[0][d]); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n); if (l < 1e-9) continue; n = n.map(x => x / l);
      const r = Math.abs(Math.sin(I[i] * 12.9 + I[i + 1] * 78.2)) % 1;
      for (let e = 0; e < 3; e++) { const w = I[i + e], s = [0, 1, 2].map(d => n[d] * (1 - k) + N[w * 3 + d] / 127 * k), h = Math.hypot(...s) || 1; J.pos.push(q[e][0] - pv[0], q[e][1] - pv[1], q[e][2] - pv[2]); J.nor.push(s[0] / h, s[1] / h, s[2] / h); J.co.push(...c); J.aux.push(M[1], A[w] / 255, r, 0); }
    }
  }
  const cab = dados.pivos.cabeca, noGrupo = { olhos: 1, orelhaE: 1, orelhaD: 1 };
  for (const g of ['corpo', 'cabeca', ...Object.keys(juntas).filter(k => k !== 'corpo' && k !== 'cabeca')]) {
    const J = juntas[g]; if (!J) continue; const geo = minha(new T.BufferGeometry()); for (const [a, b, n] of [['position', J.pos, 3], ['normal', J.nor, 3], ['cor', J.co, 3], ['aux', J.aux, 4]]) geo.setAttribute(a, new T.Float32BufferAttribute(b, n));
    const o = new T.Group(), m = new T.Mesh(geo, mat), pv = dados.pivos[g] || (g === 'olhos' ? dados.pivos.palpebra : [0, 0, 0]); m.castShadow = g !== 'olhos'; m.receiveShadow = true; o.add(m); G[g] = o; m.name = g;
    if (noGrupo[g]) { o.position.set(pv[0] - cab[0], pv[1] - cab[1], pv[2] - cab[2]); G.cabeca.add(o); } else { o.position.set(...pv); raiz.add(o); }
  }
  const contorno = contornar(T, raiz, minha, traco, '#1b1422'); raiz.traverse(o => { if (o.name === 'Contorno' && o.parent.name === 'olhos') o.visible = false; });
  // parado, mas vivo: respira, pisca, olha em volta; 'festa' (0..1) é a reação ao toque
  function animar(t, festa = 0, olhar = [0, 0]) {
    const r = Math.sin(t * 2.1), pi = t % 3.7, fecha = pi < 0.14 ? Math.sin(pi / 0.14 * Math.PI) : 0, pulo = Math.abs(Math.sin(t * 7)) * festa;
    raiz.position.y = pulo * 0.28; G.corpo.scale.set(1 + r * 0.006, 1 + r * 0.012, 1 + r * 0.008);
    G.cabeca.position.y = cab[1] + r * 0.018; G.cabeca.rotation.set(olhar[1] * 0.25 + Math.sin(t * 0.7) * 0.03, olhar[0] * 0.45 + Math.sin(t * 0.53) * 0.07, Math.sin(t * 0.9) * 0.035 + Math.sin(t * 7) * 0.08 * festa);
    G.olhos.scale.y = Math.max(0.08, 1 - fecha);
    if (G.cachecol) G.cachecol.rotation.set(Math.sin(t * 2.6) * 0.07, Math.sin(t * 1.9) * 0.10, Math.sin(t * 3.1) * 0.10 + 0.05);
    if (G.cauda) G.cauda.rotation.set(0, 0, Math.sin(t * (6 + festa * 9)) * (0.16 + festa * 0.3));
    for (const [g, s] of [['orelhaE', -1], ['orelhaD', 1]]) if (G[g]) G[g].rotation.set(0, 0, G.cauda ? s * (Math.abs(Math.sin(t * 7)) * 0.5 * festa + Math.sin(t * 1.7 + s) * 0.03) : s * -(0.06 * festa * Math.sin(t * 20) + (t % 5.3 < 0.25 ? 0.12 * Math.sin(t % 5.3 / 0.25 * Math.PI) : 0)));
    for (const [g, s] of [['bracoE', -1], ['bracoD', 1]]) if (G[g]) G[g].rotation.set(0, 0, s * (Math.sin(t * 2.1) * 0.03 + 0.02) + (s > 0 ? festa * (1.72 + Math.sin(t * 13) * 0.22) : 0));
    for (const [g, s] of [['asaE', -1], ['asaD', 1]]) if (G[g]) { G[g].rotation.set(0, s * festa * 1.05, s * (festa * (0.75 + Math.sin(t * 9) * 0.22) + Math.sin(t * 2.1) * 0.012)); }
  }
  return { raiz, grupos: G, animar, contorno };
}
