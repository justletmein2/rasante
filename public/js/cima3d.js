// VISTA DE CIMA em 3D de verdade, no mesmo nível de arte da perseguição (ligada pra todos em 22/12/2026; ?visao=1 mostra a antiga).
// Só a ARTE muda: relevo, posições e regras continuam vindo do jogo (alturas de arte.js, plano 192 x H, câmera de camera.js).
// Mundo 3D: x = x do plano - W/2; y = altura (0 = água); z = -(distância percorrida). A câmera anda, o mapa fica parado.
import * as N3 from './nave3d.js';
import * as C from './camera.js';
import * as A from './arte.js';
import * as LZ from './luzes.js';
import { hh, cor, mix, mixC, cl, ss, palco, FRAG0 } from './art3d.js';
import * as CID from './cidadecima.js';
import * as ESP from './espaco3d.js';
import { texRio } from './garganta.js';
import { criarBoneco, carregarBoneco, doLook } from './boneco3d.js';
import * as RG from './resgate.js';
const paras = new Map(), bonecos = {};   // paraquedas do resgate: o boneco 3D de quem caiu

const CH = 128, M = 80, ST = 4;
// tipos de superfície (o 4º número da cor de cada vértice)
const ROCHA = 0, AREIA = 1, GRAMA = 2, NEVE = 4, GELO = 5, VULC = 10, ASFALTO = 11, CALCADA = 12;
let pacote = null, corpoBin = null;
fetch('modelos/cima.bin').then(r => r.arrayBuffer()).then(b => { const n = new DataView(b).getUint32(0, true); pacote = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); corpoBin = b.slice(4 + n); }).catch(e => { erroV = 'pacote ' + e; });
export const pronta = () => !!pacote && ok;
let erroV = null, ok = false, pedindo = false; export const erro = () => erroV;

// ---------- paleta e relevo de cada paisagem ----------
// faixas: [altura do tampo, tipo do tampo, 2 cores do tampo, tipo da parede, 2 cores da parede]
const PAIS = [
  { luz: { solDir: [-0.52, 0.74, 0.40], sol: [0.60, 0.55, 0.36], sombra: [0.34, 0.33, 0.50], ceuLuz: [0.54, 0.55, 0.64], rebote: [0.16, 0.12, 0.06], ar: '#cfe3e6', arK: 0.30, hemi: [0xeaf2ff, 0x8a7a68, 2.0], solLuz: 0xffeed2, solForca: 3.0 },
    agua: ['#14596f', '#1f8394', '#3fb3b0', '#9fe0c8'], espuma: '#f4fbf0', rio: 1.2,
    faixas: [[0.35, AREIA, '#d9b17c', '#e6c290', AREIA, '#b98a5c', '#c99a68'], [4.2, GRAMA, '#6d9150', '#7fa059', ROCHA, '#a5714e', '#b9835a'], [8.6, GRAMA, '#4a7042', '#5a7e49', ROCHA, '#94664c', '#a87858'], [15, ROCHA, '#a8917e', '#b9a18a', ROCHA, '#9a8070', '#ab9080']] },
  { luz: { solDir: [-0.55, 0.70, 0.44], sol: [0.66, 0.58, 0.38], sombra: [0.38, 0.30, 0.45], ceuLuz: [0.56, 0.47, 0.55], rebote: [0.18, 0.11, 0.06], ar: '#f0c894', arK: 0.40, hemi: [0xffe6cc, 0x8a5a58, 1.9], solLuz: 0xffd6a0, solForca: 3.2 },
    agua: ['#23606c', '#2f8289', '#4fa79f', '#a8d2b8'], espuma: '#edf6ea', rio: 7,
    faixas: [[0.35, AREIA, '#cf9a62', '#dfae72', AREIA, '#96613f', '#a8714a'], [7, AREIA, '#bf7c50', '#cc8a5a', ROCHA, '#97503a', '#ae6244'], [14, AREIA, '#b26c48', '#c27a50', ROCHA, '#8a4434', '#a2563c'], [21, AREIA, '#d09a66', '#dca974', ROCHA, '#a05a40', '#b66c48']] },
  { luz: { solDir: [-0.50, 0.66, 0.52], sol: [0.40, 0.36, 0.27], sombra: [0.38, 0.47, 0.63], ceuLuz: [0.55, 0.63, 0.76], rebote: [0.05, 0.14, 0.17], ar: '#d3e6ef', arK: 0.38, hemi: [0xe4f2ff, 0x4f7282, 1.9], solLuz: 0xfff0d8, solForca: 2.6 },
    agua: ['#0f3a4c', '#1a5a6c', '#37868f', '#8fcfd6'], espuma: '#eefaff', rio: 1.0,
    faixas: [[0.8, ROCHA, '#77798a', '#898b9a', ROCHA, '#53586a', '#62687a'], [5.4, NEVE, '#e8f0f6', '#f7fafc', GELO, '#6fb9d2', '#93d2e2'], [11, NEVE, '#e2ecf4', '#f4f9fc', ROCHA, '#6d7284', '#7f8596'], [18, NEVE, '#eef5fa', '#ffffff', GELO, '#7cc2d8', '#a4dce8']] },
  { luz: { solDir: [-0.48, 0.70, 0.46], sol: [0.34, 0.36, 0.48], sombra: [0.30, 0.27, 0.42], ceuLuz: [0.46, 0.44, 0.58], rebote: [0.34, 0.20, 0.08], ar: '#1a2140', arK: 0.55, hemi: [0xa8b8e4, 0x5a4a58, 1.7], solLuz: 0xb8c8ff, solForca: 1.6 }, noite: true,
    agua: ['#0b1734', '#10224a', '#183460', '#2c5280'], espuma: '#7f9cc4', rio: 1.0,
    faixas: [[1.0, GRAMA, '#2b4440', '#324c44', ROCHA, '#3a3f56', '#474d66']] },
  { luz: { solDir: [-0.50, 0.68, 0.46], sol: [0.62, 0.50, 0.38], sombra: [0.42, 0.34, 0.46], ceuLuz: [0.60, 0.50, 0.56], rebote: [0.55, 0.20, 0.04], ar: '#5a3038', arK: 0.45, hemi: [0xffd0b0, 0x8a3a28, 1.8], solLuz: 0xffc49a, solForca: 2.6 }, lava: true,
    agua: ['#ffd45a', '#f07a1c', '#c8401a', '#5a2030'], espuma: '#2c1622', rio: 2.2,
    faixas: [[1.3, VULC, '#453c4c', '#514656', VULC, '#2e2632', '#3a303e'], [6, VULC, '#574d5e', '#64596a', VULC, '#382e3e', '#443848'], [12, VULC, '#6b6072', '#786c7e', VULC, '#3e3444', '#4c4050'], [18, VULC, '#54485a', '#605264', VULC, '#362c3a', '#423646']] },
];

PAIS[5] = ESP.LUZ;   // fase do espaço: sem relevo, o fundo é o espaco3d.js
let esp = null;

// ---------- shaders ----------
const VERT = `attribute vec4 cor4; attribute vec4 aux; varying vec3 vP,vN,vC,vI; varying vec4 vA; varying float vT;
#include <common>
#include <shadowmap_pars_vertex>
void main(){
#include <beginnormal_vertex>
#include <defaultnormal_vertex>
#include <begin_vertex>
#include <project_vertex>
#include <worldpos_vertex>
#include <shadowmap_vertex>
 vA=aux; vC=cor4.rgb; vT=cor4.a*12.75; vec4 pw=vec4(position,1.); vec3 nw=normal;
 #ifdef USE_INSTANCING
 mat3 iM=mat3(instanceMatrix); pw=instanceMatrix*pw; nw=iM*(nw/vec3(dot(iM[0],iM[0]),dot(iM[1],iM[1]),dot(iM[2],iM[2])));
 #endif
 vP=(modelMatrix*pw).xyz; vN=normalize(mat3(modelMatrix)*nw);
 #ifdef USE_INSTANCING_COLOR
 vI=instanceColor;
 #else
 vI=vec3(1.);
 #endif
}`;
const FRAG = FRAG0 + `varying vec3 vP,vN,vC,vI; varying vec4 vA; varying float vT; uniform float uNoite,uLava,uVoo,uAlfa; uniform vec2 uCam; uniform vec3 uEu;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
void main(){ vec3 n=normalize(vN), V=normalize(cameraPosition-vP); int tp=int(vT+.5); float ao=vA.x, y=vP.y; vec3 an=abs(n), b=vC*vI;
 if(tp==8){ gl_FragColor=vec4(b*1.15,1.); return; }
 vec2 uv=an.y>.62?vP.xz:(an.x>an.z?vP.zy:vP.xy); float g=vA.y*1.6-.8, cg=cos(g), sg=sin(g); vec2 ur=mat2(cg,sg,-sg,cg)*uv; float p1=texture2D(uTinta,ur*vec2(.035,.075)).r, p2=texture2D(uTinta,ur*vec2(.09,.19)+.3).r, m=texture2D(uTinta,uv*.011+.37).g, m2=texture2D(uTinta,uv*.045).g; float pin=p1*.6+p2*.4;
 float nl=dot(n,uSolDir), sh=uVoo>.5?1.:getShadowMask(), luz=smoothstep(-.03,.60,nl)*sh; vec3 so=vec3(0.);
 if(tp==0||tp==10){ float yy=y+sin(vP.x*.06+vP.z*.05)*.9+(m-.5)*2.; float f=texture2D(uTinta,vec2(vP.x*.0014+vP.z*.0012,yy*.026)).b, lat=1.-smoothstep(.55,.85,an.y); b=mix(b,b*vec3(.80,.74,.80),smoothstep(.47,.38,f)*lat); b=mix(b,b*1.10+.035,smoothstep(.54,.60,f)*(1.-smoothstep(.64,.70,f))*lat*.8); b*=1.+(pin-.5)*.62+(m2-.5)*.30; }
 else if(tp==1){ b*=1.+(pin-.5)*.30+(m2-.5)*.22; b=mix(b,b*vec3(.86,.78,.72),smoothstep(.54,.68,m)*.5); }
 else if(tp==2){ float cp=texture2D(uTinta,vP.xz*vec2(.021,.026)).g, t2=texture2D(uTinta,vP.xz*vec2(.17,.10)).r; b=mix(b*vec3(.74,.84,.72),b,smoothstep(.36,.54,cp)); b=mix(b,b*vec3(1.16,1.10,.86)+vec3(.03,.02,0.),smoothstep(.56,.66,cp)); b*=1.+(t2-.5)*.55+(pin-.5)*.28; }
 else if(tp==3){ b*=1.+(pin-.5)*.36; luz=smoothstep(-.35,.70,nl)*mix(.45,1.,sh); }
 else if(tp==4){ b*=1.+(pin-.5)*.10+(m2-.5)*.10; luz=smoothstep(-.10,.62,nl)*sh; }
 else if(tp==5){ float fx=texture2D(uTinta,vec2(vP.x*.0012+vP.z*.0010,(y+sin(vP.x*.09)*.8)*.045)).b; b*=mix(vec3(.68,.85,.93),vec3(1.06),smoothstep(.36,.54,fx)); b*=1.+(pin-.5)*.18; float fr=pow(1.-abs(dot(n,V)),3.); so+=vec3(.40,.62,.70)*fr*.3+vec3(.03,.09,.12)*(1.-luz); }
 else if(tp==6){   // prédios: janelas em grade, umas acesas; térreo com vitrine
   if(an.y<.5){ vec2 q=vec2(dot(vP.xz,normalize(vec2(-n.z,n.x)+1e-5)),y)/vec2(1.35,1.75), id=floor(q), f=fract(q); vec2 lado=vec2(floor(vA.y*97.),1.); float s=h21(id+lado*7.3+floor(an.x*2.)*3.), s2=h21(id*1.7+lado+3.), jan=step(.18,f.x)*step(f.x,.82)*step(.22,f.y)*step(f.y,.80); vec3 ac=mix(vec3(1.,.78,.42),s2>.72?vec3(.55,.92,.95):vec3(1.,.90,.66),s2); b*=1.+(pin-.5)*.26; b=mix(b,b*vec3(.40,.44,.62),jan); so+=jan*step(.76,s)*ac*(.34+.34*s2)*(.75+.25*f.y); } else b*=1.+(pin-.5)*.3; }
 else if(tp==7){ float e=texture2D(uTinta,uv*vec2(.05,.11)).r; b*=.93+.14*e; vec3 R=reflect(-V,n); so+=uSol*pow(max(dot(R,uSolDir),0.),18.)*.16*sh; }
 else if(tp==11){ b=vec3(.150,.165,.235)*(1.+(pin-.5)*.7+(m2-.5)*.4); so+=smoothstep(.55,.70,texture2D(uTinta,vP.xz*.017).g)*vec3(.03,.05,.10); }
 else if(tp==12) b*=1.+(pin-.5)*.35;
 if(tp==9){ float l=smoothstep(-.55,.85,nl)*.75+.25*n.y; vec3 c=mix(uSomb*vec3(1.0,1.08,1.12)+.26,vec3(1.,.985,.95)*mix(1.,.42,uNoite)*mix(vec3(1.),vec3(.62,.50,.52),uLava),clamp(l,0.,1.)); c*=vI; float d=length(vec2(vP.x-uEu.x,(vP.z-uEu.z)*.8)); if(uNoite>.5) c*=vec3(.62,.72,1.02); float a=vP.y<uEu.y-6.?mix(.80,.62,uNoite):mix(.14,.80,smoothstep(26.,74.,d)); gl_FragColor=vec4(joelho(c),a); return; }
 vec3 amb=mix(uSomb*vec3(.88,.82,.98),uCeu*1.06,n.y*.5+.5); float reb=max(dot(n,normalize(vec3(-uSolDir.x,.12,-uSolDir.z*.3))),0.), fre=max(dot(n,normalize(vec3(.2,.2,.95))),0.); amb+=vec3(.15,.09,.055)*reb*(1.-uNoite*.7)+vec3(.09,.075,.085)*fre; amb*=mix(vec3(.30,.24,.40),vec3(1.),smoothstep(.02,.95,ao));
 if(uVoo>.5) amb=amb*1.12+.10; vec3 c=b*(amb+uSol*luz*mix(.8,1.,ao)); c+=b*uReb*exp(-max(y,0.)*mix(.35,.16,uLava))*(.7-.5*n.y)*(1.-luz*.6)*2.; if(uLava>.5) c+=vec3(.9,.28,.05)*exp(-max(y,0.)*.55)*(1.-an.y)*.5;
 float q=vA.z*smoothstep(.28,.60,pin+.14); c+=q*(b*.26+vec3(.03,.025,.025)+uSol*.15*luz); c+=so;
 vec3 dc=uChefe.xyz-vP; float ld=length(dc); c+=(b*.7+.05)*uChefeCor*max(dot(n,dc/ld)*.6+.4,0.)*pow(max(1.-ld/uChefe.w,0.),2.);
 float far=clamp((uCam.x-vP.z)/uCam.y,0.,1.); if(uVoo<.5){ float lm=dot(c,vec3(.30,.55,.15)); c=mix(vec3(lm),c,.80); c=mix(c,vec3(lm*.5+.16),.16)*mix(.84,.94,uNoite); c=mix(c,uAr,uArK*far*far*.7); } else { c*=1.10; c+=vec3(.62,.66,.78)*pow(1.-max(dot(n,V),0.),2.5)*.55; } gl_FragColor=vec4(joelho(c),1.); }`;
const AGUA_V = `attribute float mar; varying vec3 vP; varying float vM;
#include <common>
#include <shadowmap_pars_vertex>
void main(){
#include <beginnormal_vertex>
#include <defaultnormal_vertex>
#include <begin_vertex>
#include <project_vertex>
#include <worldpos_vertex>
#include <shadowmap_vertex>
 vM=mar; vP=(modelMatrix*vec4(position,1.)).xyz; }`;
const AGUA_F = FRAG0 + `varying vec3 vP; varying float vM; uniform sampler2D uRio; uniform vec3 uA0,uA1,uA2,uA3,uEsp; uniform float uRit,uLava,uNoite; uniform vec2 uCam;
void main(){ float sh=getShadowMask(), t=uT*uRit; vec2 w=vec2(vP.x,-vP.z), q=w+vec2(sin(w.y*.035+uT*.12)*2.6,t); float bd=vM;
 vec4 A=texture2D(uRio,vec2(q.x/62.,q.y/138.)), B=texture2D(uRio,vec2((q.x-q.y*.12)/43.+.4,(w.y+t*1.5)/96.+.3)), D=texture2D(uRio,vec2(q.x/104.+.2,q.y/240.)); float man=D.b*.6+A.b*.4, tri=texture2D(uRio,vec2(q.x/86.+.13,q.y/200.+.2)).g*.62+B.g*.38; vec3 c;
 float far=clamp((uCam.x-vP.z)/uCam.y,0.,1.);
 if(uLava>.5){ // lava: placas de crosta escura boiando no clarão
   float pl=smoothstep(.44,.54,tri*.55+man*.55+smoothstep(7.,0.,bd)*.10); c=mix(uA1,uA2,smoothstep(.35,.62,man)); c=mix(c,uA0,smoothstep(.60,.74,B.b)*.7); c*=.80+tri*.34; c=mix(c,uA3*mix(.6,1.1,tri),pl*.92); float v=max(A.r,B.r); c+=vec3(1.,.55,.16)*smoothstep(.2,.7,v)*.30; c=mix(c,uEsp,smoothstep(1.3,.2,bd)*.75); c*=.94+.10*sin(uT*1.7+w.x*.05+w.y*.03); c=mix(c,uAr,uArK*far*far*.6); gl_FragColor=vec4(joelho(c),1.); return; }
 c=mix(uA0,uA1,smoothstep(.36,.62,man+smoothstep(26.,6.,bd)*.22)); c=mix(c,uA2,smoothstep(13.,2.5,bd+(tri-.5)*7.)); c=mix(c,uA3,smoothstep(3.8,.2,bd+(tri-.5)*2.2)*.85); c*=.80+tri*.40; c*=.93+.14*A.a;
 c*=mix(vec3(.62,.66,.84),vec3(1.08,1.06,1.),sh); c+=(uNoite>.5?vec3(.10,.10,.14):vec3(.95,.92,.72))*smoothstep(.73,.80,tri)*sh*.13;
 float lo=1.-far*.6, w1=max(A.r*mix(.95,.34,smoothstep(3.,16.,bd)),B.r*mix(.7,.20,smoothstep(3.,16.,bd))); c=mix(c,uEsp*mix(vec3(.74,.78,.92),vec3(1.),sh),smoothstep(.15,.60,w1)*.62*lo);
 float an=texture2D(uTinta,w*.030+uT*.008).g-.5, e=bd+an*3.2, on=.5+.5*sin(uT*.8+w.x*.07+w.y*.05), fw=fwidth(e); float es=1.-smoothstep(.55-fw,.55+fw,e); es=max(es,(1.-smoothstep(.16,.16+fw*1.5,abs(e-1.4-on*.9)))*smoothstep(.36,.55,A.a)*.95); es=max(es,(1.-smoothstep(.10,.10+fw*1.5,abs(e-3.3-on*.7)))*smoothstep(.46,.62,B.a)*.65); c=mix(c,uEsp*mix(vec3(.76,.80,.94),vec3(1.),sh),es*(uNoite>.5?.45:.92));
 if(uNoite>.5) c+=vec3(1.,.66,.30)*smoothstep(12.,0.,bd)*pow(texture2D(uTinta,vec2(w.x*.05,w.y*.012+uT*.01)).r,3.)*.75;
 vec3 dc=uChefe.xyz-vP; float ld=length(dc); c+=uChefeCor*pow(max(1.-ld/uChefe.w,0.),2.)*(.25+.4*tri); c=mix(c,uAr,uArK*far*far*.8); gl_FragColor=vec4(joelho(c),1.); }`;

// ---------- estado ----------
let T = null, ren = null, cena = null, cam = null, P = null, pal = null, U = null, matNuvem = null, matMapa = null, matVoo = null, matAgua = null, matPoca = null, matSombra = null;
let W = 192, H = 340, nitidez = 3, chave = '', lixo = [], trechos = new Map(), carimbos = {}, naves = new Map(), chefes = new Map(), sFeito = '', telaDe = null, nQ = 0, puffs = null, brilhos = null, tintas = [], qual = 1, ms = 16, tAnt = 0, tRuim = 0;
const minha = o => { lixo.push(o); return o; };
export const setNitidez = q => { nitidez = q; };
export const diag = () => ({ erroV, info: ren && ren.info.render, qual, trechos: trechos.size, peso: Object.entries(carimbos).map(([k, m]) => [k, m.count, m.count * m.geometry.index.count / 3 | 0]).sort((a, b) => b[2] - a[2]).slice(0, 9), chao: [...trechos.values()].reduce((s, q) => s + q.g.children.reduce((a, c) => a + c.geometry.attributes.position.count / 3, 0), 0) });
let travada = false; export const travarQualidade = q => { qual = q; travada = true; };

export async function preparar() {
  if (ok || pedindo) return; pedindo = true;
  try {
    T = await N3.three(); const c = document.createElement('canvas'); ren = new T.WebGLRenderer({ canvas: c, antialias: true, alpha: false, powerPreference: 'high-performance' }); ren.setPixelRatio(1); ren.outputColorSpace = T.SRGBColorSpace; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1; ren.shadowMap.enabled = true; ren.shadowMap.type = 1;
    c.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; }); c.addEventListener('webglcontextrestored', () => { chave = ''; ok = true; });
    cam = new T.PerspectiveCamera(50, 1, 20, 3000); ok = true;
  } catch (e) { erroV = String(e && e.message || e); }
}

// ---------- modelos do pacote ----------
const geos = {};
function geoDe(nome, parte) {
  const k = nome + '/' + parte; if (geos[k]) return geos[k]; const q = pacote[nome] && pacote[nome].partes[parte]; if (!q) return null;
  const g = new T.BufferGeometry(), b = new T.InterleavedBuffer(new Uint8Array(corpoBin, q.v, q.nv * 20), 20), p16 = new Int16Array(corpoBin.slice(q.v, q.v + q.nv * 20)), pos = new Float32Array(q.nv * 3), u8 = new Uint8Array(corpoBin, q.v, q.nv * 20), nor = new Int8Array(q.nv * 4), c4 = new Uint8Array(q.nv * 4), a4 = new Uint8Array(q.nv * 4);
  for (let i = 0; i < q.nv; i++) { for (let e = 0; e < 3; e++) { pos[i * 3 + e] = p16[i * 10 + e] * q.esc; nor[i * 4 + e] = (u8[i * 20 + 8 + e] << 24) >> 24; } for (let e = 0; e < 4; e++) { c4[i * 4 + e] = u8[i * 20 + 12 + e]; a4[i * 4 + e] = u8[i * 20 + 16 + e]; } }
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(nor, 4), 3, 0, true)); g.setAttribute('cor4', new T.BufferAttribute(c4, 4, true)); g.setAttribute('aux', new T.BufferAttribute(a4, 4, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(corpoBin.slice(q.i, q.i + q.ni * 2)), 1));
  // normal média por posição, pro contorno de tinta
  const m = new Map(), ch = i => Math.round(pos[i * 3] * 50) + ',' + Math.round(pos[i * 3 + 1] * 50) + ',' + Math.round(pos[i * 3 + 2] * 50); for (let i = 0; i < q.nv; i++) { const v = m.get(ch(i)) || [0, 0, 0]; for (let e = 0; e < 3; e++) v[e] += nor[i * 4 + e]; m.set(ch(i), v); } const ns = new Float32Array(q.nv * 3); for (let i = 0; i < q.nv; i++) { const v = m.get(ch(i)), l = Math.hypot(...v) || 1; for (let e = 0; e < 3; e++) ns[i * 3 + e] = v[e] / l; } g.setAttribute('nS', new T.BufferAttribute(ns, 3));
  g.userData.pivo = q.pivo; return (geos[k] = g);
}
function carimbo(nome, parte, cap, voo, traco) {   // malha repetida pela placa de vídeo; voo: sem sombra no chão
  const k = nome + '/' + parte; if (carimbos[k]) return carimbos[k]; const g = geoDe(nome, parte); if (!g) return null;
  const m = new T.InstancedMesh(g, nome.slice(0, 5) === 'nuvem' ? matNuvem : voo ? matVoo : matMapa, cap); if (nome.slice(0, 5) === 'nuvem') m.renderOrder = 8; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.setColorAt(0, new T.Color(1, 1, 1)); m.frustumCulled = false; m.count = 0; m.castShadow = !voo && nome.slice(0, 5) !== 'nuvem'; m.receiveShadow = !voo; m.name = k; cena.add(m); minha({ dispose: () => m.dispose() });
  if (nome.slice(0, 5) === 'nuvem') { const mt = matNuvem.clone(); mt.colorWrite = false; mt.transparent = false; mt.depthWrite = true; minha(mt); const c = new T.InstancedMesh(g, mt, cap); c.renderOrder = 7; c.instanceMatrix = m.instanceMatrix; c.frustumCulled = false; c.count = 0; cena.add(c); m.userData.traco = c; }
  return (carimbos[k] = m);
}
const tmp = {};
function por(m, x, y, z, ex, ey, ez, sx, sy = sx, sz = sx, r = 1, g = 1, b = 1) {
  if (!m || m.count >= m.instanceMatrix.count) return; tmp.p.set(x, y, z); tmp.q.setFromEuler(tmp.e.set(ex, ey, ez)); tmp.s.set(sx, sy, sz); m.setMatrixAt(m.count, tmp.m.compose(tmp.p, tmp.q, tmp.s)); m.setColorAt(m.count, tmp.c.setRGB(r, g, b)); m.count++;
}
const zerar = m => { m.count = 0; };
const fechar = m => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.visible = m.count > 0; if (m.userData.traco) { m.userData.traco.count = m.count; m.userData.traco.visible = m.count > 0; } };

// ---------- montar a paisagem ----------
let D = null;   // { tema, semente }
function montar(d) {
  for (const o of lixo) try { o.dispose(); } catch {} lixo = []; for (const q of paras.values()) if (q.M) q.M.soltar(); paras.clear(); trechos.clear(); obra = null; carimbos = {}; naves.clear(); chefes.clear(); tintas = []; sFeito = ''; D = d; cena = new T.Scene(); pal = PAIS[d.tema] || PAIS[0];
  if (!tmp.m) Object.assign(tmp, { m: new T.Matrix4(), p: new T.Vector3(), q: new T.Quaternion(), s: new T.Vector3(), e: new T.Euler(), c: new T.Color(), v: new T.Vector3() });
  P = palco(T, cena, 0, minha, pal.luz); U = P.U; const S = P.sol.shadow; S.mapSize.set(2048, 2048); Object.assign(S.camera, { left: -265, right: 265, top: 265, bottom: -265, near: 10, far: 700 }); S.camera.updateProjectionMatrix(); S.bias = -0.0006; S.normalBias = 0.5;
  const v3 = h => ({ value: new T.Vector3(...cor(h)) }), ex = { uNoite: { value: pal.noite ? 1 : 0 }, uLava: { value: pal.lava ? 1 : 0 }, uCam: { value: new T.Vector2(0, 600) }, uEu: { value: new T.Vector3(0, 0, 999) }, uAlfa: { value: 1 } }; U.uCam = ex.uCam; U.uEu = ex.uEu;
  matMapa = P.material(VERT, FRAG, { ...ex, uVoo: { value: 0 } }, { side: T.DoubleSide, shadowSide: T.DoubleSide }); matVoo = P.material(VERT, FRAG, { ...ex, uVoo: { value: 1 } });
  matNuvem = P.material(VERT, FRAG, { ...ex, uVoo: { value: 1 } }, { transparent: true });
  matAgua = P.material(AGUA_V, AGUA_F, { uRio: { value: null }, uA0: v3(pal.agua[0]), uA1: v3(pal.agua[1]), uA2: v3(pal.agua[2]), uA3: v3(pal.agua[3]), uEsp: v3(pal.espuma), uRit: { value: pal.rio }, uLava: ex.uLava, uNoite: ex.uNoite, uCam: ex.uCam }); sCar = -1e9; matAgua.uniforms.uRio.value = minha(texRio(T));
  // sombra de quem voa: mancha macia e discreta (pedido do Lucas)
  const manchinha = (f) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); f(g); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return minha(new T.CanvasTexture(c)); }, plano = minha(new T.PlaneGeometry(2, 2)); plano.rotateX(-Math.PI / 2);
  matSombra = new T.InstancedMesh(plano, minha(new T.MeshBasicMaterial({ map: manchinha(g => { g.addColorStop(0, 'rgba(18,14,44,.42)'); g.addColorStop(0.55, 'rgba(18,14,44,.30)'); g.addColorStop(1, 'rgba(18,14,44,0)'); }), transparent: true, depthTest: false, depthWrite: false, toneMapped: false })), 90); matSombra.frustumCulled = false; matSombra.renderOrder = 4; matSombra.setColorAt(0, new T.Color(1, 1, 1)); cena.add(matSombra);
  // brilhos no chão e nas luzes (somam)
  const plano2 = minha(new T.PlaneGeometry(2, 2)); brilhos = new T.InstancedMesh(plano2, minha(new T.MeshBasicMaterial({ map: manchinha(g => { g.addColorStop(0, '#fff'); g.addColorStop(0.2, '#8c8c8c'); g.addColorStop(0.55, '#262626'); g.addColorStop(1, '#000'); }), blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })), 460); brilhos.frustumCulled = false; brilhos.renderOrder = 6; brilhos.setColorAt(0, new T.Color(1, 1, 1)); cena.add(brilhos);
  matPoca = minha(new T.MeshBasicMaterial({ map: manchinha(g => { g.addColorStop(0, '#8a8a8a'); g.addColorStop(0.3, '#4c4c4c'); g.addColorStop(0.65, '#161616'); g.addColorStop(1, '#000'); }), blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
  // explosões: bolas de fumaça lapidadas
  puffs = new T.InstancedMesh(minha(new T.IcosahedronGeometry(1, 1)), P.material('varying vec3 vN,vI; void main(){ mat3 iM=mat3(instanceMatrix); vN=normalize(iM*normal); vI=instanceColor; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', 'uniform vec3 uSolDir; varying vec3 vN,vI; vec3 joelho(vec3 c){ vec3 e=max(c-.78,0.); return min(c,.78)+e/(1.+e*2.2); } void main(){ vec3 n=normalize(vN); float l=smoothstep(-.4,.8,dot(n,uSolDir)), br=smoothstep(1.2,2.2,vI.r+vI.g); vec3 c=mix(vI*mix(vec3(.62,.52,.70),vec3(1.1),l),vI*1.05,br); gl_FragColor=vec4(joelho(c),1.); }'), 900); puffs.instanceMatrix.setUsage(T.DynamicDrawUsage); puffs.setColorAt(0, new T.Color(1, 1, 1)); puffs.frustumCulled = false; cena.add(puffs);
  cena.background = new T.Color(pal.luz.ar); esp = pal.espaco ? ESP.criar(T, cena, minha, P.tinta, matVoo) : null;
}

// ---------- relevo: patamares com parede lapidada (contorno tirado das alturas do jogo) ----------
const und = (u, w) => Math.sin(u * 0.21 + w * 0.13) * 0.22 + Math.sin(u * 0.07 - w * 0.19) * 0.30;
function limiares() { const t = A.TEMAS[D.tema]; if (D.tema === 3) return [t.mar]; return [t.mar, t.bandas[1][0], t.bandas[2][0], t.bandas[3][0]]; }
function Buf() { const p = [], n = [], c = [], a = []; return { p, n, c, a, tri(A_, B_, C_, col, tipo, ao, rnd, q, fora) { let ux = B_[0] - A_[0], uy = B_[1] - A_[1], uz = B_[2] - A_[2], vx = C_[0] - A_[0], vy = C_[1] - A_[1], vz = C_[2] - A_[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-6) return; nx /= l; ny /= l; nz /= l; if (nx * fora[0] + ny * fora[1] + nz * fora[2] < 0) { [B_, C_] = [C_, B_]; ao = [ao[0], ao[2], ao[1]]; nx = -nx; ny = -ny; nz = -nz; } p.push(...A_, ...B_, ...C_); for (let i = 0; i < 3; i++) { n.push(nx * 127, ny * 127, nz * 127, 0); c.push(col[0] * 255, col[1] * 255, col[2] * 255, tipo * 20); a.push(ao[i] * 255, rnd * 255, q * 255, 0); } }, malha(mat) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Int8Array(n), 4), 3, 0, true)); g.setAttribute('cor4', new T.BufferAttribute(new Uint8Array(c), 4, true)); g.setAttribute('aux', new T.BufferAttribute(new Uint8Array(a), 4, true)); g.computeBoundingSphere(); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; } }; }
const CIMA = [0, 1, 0];
export function alturaEm(ped, u, j) { if (esp) return 0;   // altura do tampo num ponto do pedaço (pra pôr tanque, palmeira...)
  if (!ped.hs) return 0; const h = ped.hs[(Math.round(j) + 1) * ped.GW + Math.round(u) + M + 1], L = limiares(); let b = -1; for (let i = 0; i < L.length; i++) if (h >= L[i]) b = i; return b < 0 ? 0 : (PAIS[D.tema].faixas[b] || [0])[0];
}
// aos pedacinhos (yield), pra não travar um quadro inteiro: quem chama decide quanto fazer por vez
function* montarTrecho(k, ped) {
  const g = new T.Group(), L = limiares(), F = pal.faixas, NX = (W + 2 * M) / ST, NZ = CH / ST, h = (a, b) => ped.hs[(CH - b * ST + 1) * ped.GW + a * ST + 1], sem = D.semente, R = Buf();
  const grad = (u, w) => { const i = cl(Math.round(u + M), 1, W + 2 * M - 1), j = cl(Math.round(ped.wy0 - w), 1, CH - 1), f = (x, y) => ped.hs[(y + 1) * ped.GW + x + 1]; return [(f(i + 1, j) - f(i - 1, j)) / 2, (f(i, j - 1) - f(i, j + 1)) / 2]; };
  const pt = (a, b) => [a * ST - M, k * CH + b * ST];
  for (let q = 0; q < F.length; q++) { const f = F[q];
    const thr = L[q], prox = L[q + 1] || 9, y0 = q ? F[q - 1][0] - 0.5 : -1.6, [yb, tT, c0, c1, tP, p0, p1] = f, cT = [cor(c0), cor(c1)], cP = [cor(p0), cor(p1)], alt = yb - y0;
    const yT = (u, w, hv) => yb + (tT === ASFALTO ? 0 : und(u, w) * (q ? 0.8 : 0.35) + Math.min(1, Math.max(0, (hv - thr) / (prox - thr))) * (q ? 0.9 : 0.6));
    // borda: cada ponto do contorno tem sempre os mesmos deslocamentos (senão abriria buraco entre um pedaço e outro)
    const borda = (u, w) => { const [gx, gw] = grad(u, w), l = Math.hypot(gx, gw) || 1, ox = -gx / l, ow = -gw / l, r = z => hh(Math.round(u * 8), Math.round(w * 8), z + q * 7), yt = yT(u, w, thr), X = u - W / 2, Z = -w, P_ = (o, y) => [X + ox * o, y, Z - ow * o]; const inc = tP === AREIA ? 2.4 : 0.20; return { fora: [ox, 0.12, -ow], A: P_(0, yt), B: P_(0.42, yt - Math.min(0.55, alt * 0.2)), C: P_(alt * inc * (0.35 + r(1) * 0.7) + 0.4, y0 + alt * (0.38 + r(2) * 0.26)), E: P_(alt * inc * 1.15 + 0.6 + r(3) * 0.9, y0) }; };
    for (let b = 0; b < NZ; b++) { if (b % 4 === 0) yield; for (let a = 0; a < NX; a++) {
      const co = [[a, b], [a + 1, b], [a + 1, b + 1], [a, b + 1]], hv = co.map(([i, j]) => h(i, j)), den = hv.map(v => v >= thr); if (!den.some(Boolean) || hv.every(v => v >= prox + 0.004)) continue;
      const poli = []; for (let i = 0; i < 4; i++) { const i2 = (i + 1) % 4, A_ = pt(...co[i]), B_ = pt(...co[i2]); if (den[i]) poli.push({ u: A_[0], w: A_[1], h: hv[i] }); if (den[i] !== den[i2]) { const s = (thr - hv[i]) / (hv[i2] - hv[i]); poli.push({ u: mix(A_[0], B_[0], s), w: mix(A_[1], B_[1], s), h: thr, corte: den[i] ? 1 : 2 }); } }
      const V = poli.map(o => [o.u - W / 2, yT(o.u, o.w, o.h), -o.w]), ao = poli.map(o => q < F.length - 1 ? mix(0.55, 1, ss(0, 0.014, prox - o.h)) : 1), id = hh(k * 64 + b, a, 5 + q);
      for (let i = 1; i < V.length - 1; i++) { const v = hh(k * 64 + b, a * 3 + i, 9 + q); let cc = mixC(cT[0], cT[1], v); if (!q && tT === AREIA) cc = mixC(cor(p1), cc, ss(0, 0.012, (poli[0].h + poli[i].h + poli[i + 1].h) / 3 - thr)); R.tri(V[0], V[i], V[i + 1], cc, tT, [ao[0], ao[i], ao[i + 1]], id, 0, CIMA); }
      for (let i = 0; i < poli.length; i++) if (poli[i].corte === 1) { let j = (i + 1) % poli.length; if (poli[j].corte !== 2) continue; const p = borda(poli[i].u, poli[i].w), s = borda(poli[j].u, poli[j].w), v = hh(k * 64 + b, a, 21 + q), v2 = hh(k * 64 + b, a, 22 + q), cl_ = tT === GRAMA ? mixC(cT[1], [1, 0.95, 0.6], 0.12) : mixC(cT[1], [1, 1, 1], 0.10), cA = mixC(cP[0], cP[1], v), cB = mixC(cP[0], cP[1], v2), fo = p.fora;
        R.tri(p.A, p.B, s.B, cl_, tT === ASFALTO ? 12 : tT, [1, 1, 1], v, 1, fo); R.tri(p.A, s.B, s.A, cl_, tT === ASFALTO ? 12 : tT, [1, 1, 1], v, 1, fo);
        R.tri(p.B, p.C, s.C, cA, tP, [1, 0.86, 0.86], v, 0, fo); R.tri(p.B, s.C, s.B, cB, tP, [1, 0.86, 1], v2, 0, fo); R.tri(p.C, p.E, s.E, cB, tP, [0.84, 0.42, 0.42], v2, 0, fo); R.tri(p.C, s.E, s.C, cA, tP, [0.84, 0.42, 0.84], v, 0, fo); }
    } }
  }
  yield; if (R.p.length) g.add(R.malha(matMapa));
  // água (ou lava): só onde existe, com a distância até a margem em cada ponto
  { const pos = [], mar = [], nor = [], mz = L[0], dist = (a, b) => { const hv = h(a, b), [u, w] = pt(a, b), [gx, gw] = grad(u, w); return cl((mz - hv) / Math.max(Math.hypot(gx, gw), 0.0022), -3, 34); }; for (let b = 0; b < NZ; b++) { if (b % 6 === 0) yield; for (let a = 0; a < NX; a++) { const c = [[a, b], [a + 1, b], [a + 1, b + 1], [a, b + 1]]; if (c.every(([i, j]) => h(i, j) > mz + 0.012)) continue; const v = c.map(([i, j]) => { const [u, w] = pt(i, j); return [u - W / 2, 0, -w, dist(i, j)]; }); for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(v[i][0], v[i][1], v[i][2]); mar.push(v[i][3]); nor.push(0, 1, 0); } } } if (pos.length) { const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); G.setAttribute('mar', new T.Float32BufferAttribute(mar, 1)); G.computeBoundingSphere(); const m = new T.Mesh(G, matAgua); m.receiveShadow = true; g.add(m); } }
  const O = enfeitar(k, ped); if (O.lajes.p.length) g.add(O.lajes.malha(matMapa)); if (O.pocas) g.add(pocasDe(O.pocas)); cena.add(g); return { g, O: O.lista, luzes: O.luzes, vias: O.vias || [] };
}
// objetos: os do jogo (palmeira, pilar, prédio...) nos mesmos lugares, e enfeites a mais que não mudam nenhuma regra
function enfeitar(k, ped) {
  const lista = [], luzes = [], lajes = Buf(), L = limiares(), tema = D.tema, sem = D.semente, hE = (u, j) => ped.hs[(Math.round(j) + 1) * ped.GW + Math.round(u) + M + 1], fx = v => { let b = -1; for (let i = 0; i < L.length; i++) if (v >= L[i]) b = i; return b; }, base = b => b < 0 ? 0 : pal.faixas[b][0];
  const bota = (nome, u, j, b, s = 1, sy = s, dy = 0) => { const wy = ped.wy0 - j, r = hh(Math.round(u * 4), Math.round(wy * 4), 3), t = 0.92 + hh(Math.round(u), Math.round(wy), 6) * 0.16; lista.push([nome, u - W / 2, base(b) + dy + (b > 0 ? 0.3 : 0), -wy, nome.startsWith('predio') ? Math.floor(r * 4) * Math.PI / 2 : r * 6.283, s, sy, t]); };
  const livre = (u, j, d) => ped.spots.every(s => Math.hypot(s.x - u, s.j - j) > d);
  const pick = (v, n) => Math.floor(v * 977) % n;
  if (tema !== 3) for (const p of ped.props) { const b = fx(hE(p.x, p.j)), r = hh(p.x, Math.round(ped.wy0 - p.j), 8), r2 = hh(p.x, Math.round(ped.wy0 - p.j), 9);
    if (p.tipo === 'palmeira') bota('palmeira' + pick(r, 3), p.x, p.j, b, 0.82 + r2 * 0.3); else if (p.tipo === 'pinheiro') bota('pinheiro' + pick(r, 2), p.x, p.j, b, 0.85 + r2 * 0.35); else if (p.tipo === 'pilar') r < 0.38 ? bota('pilar' + pick(r, 3), p.x, p.j, b, 1.05 + r2 * 0.35, 0.62 + r2 * 0.12) : r < 0.6 && bota('rochaL' + pick(r, 3), p.x, p.j, b, 0.8 + r2 * 1.2);
    else if (p.tipo === 'farol') bota('farol', p.x, p.j, b, 0.9); else if (p.tipo === 'iceberg') bota('iceberg' + pick(r, 2), p.x, p.j, -1, 0.9 + r2 * 0.5); else if (p.tipo === 'vulcao') { if (r < 0.5) bota('vulcao' + pick(r, 2), p.x, p.j, b, 0.95, 0.85, -0.6); else bota('rochaV' + pick(r, 3), p.x, p.j, b, 0.9 + r2 * 0.7); } else if (p.tipo === 'rocha') bota('rochaV' + pick(r, 3), p.x, p.j, b, 0.7 + r2 * 0.6); }
  if (tema !== 3) for (let j = 4; j < CH; j += 8) for (let u = -M + 4; u < W + M - 4; u += 8) {
    const wy = ped.wy0 - j, r = z => hh(Math.round(u + 500), Math.round(wy), z + 40), uu = u + (r(1) - 0.5) * 6, jj = cl(j + (r(2) - 0.5) * 6, 1, CH - 1), hv = hE(uu, jj), b = fx(hv), q = r(3), folga = b >= 0 ? Math.min(hv - L[b], (L[b + 1] || 9) - hv) : L[0] - hv; if (wy < 90 || !livre(uu, jj, 11)) continue;
    if (tema === 0) { if (b === 2 && folga > 0.004) { if (q < 0.66) bota('mata' + pick(q, 3), uu, jj, b, 1.0 + r(4) * 0.6); } else if (b === 1 && folga > 0.005) { if (q < 0.13) bota('mata' + pick(q, 3), uu, jj, b, 0.6 + r(4) * 0.4); else if (q < 0.30) bota('arbusto' + pick(q, 2), uu, jj, b, 0.9 + r(4) * 0.7); else if (q < 0.33) bota('rocha' + pick(q, 3), uu, jj, b, 0.45 + r(4) * 0.4); else if (q < 0.345 && folga > 0.012) bota('cabana0', uu, jj, b, 0.85); } else if (b === 3) { if (q < 0.45) bota('rocha' + pick(q, 3), uu, jj, b, 0.7 + r(4) * 0.9); } else if (b === 0) { if (q < 0.05) bota('rocha' + pick(q, 3), uu, jj, b, 0.4 + r(4) * 0.4); else if (q < 0.07) bota('cabana1', uu, jj, b, 0.7); else if (q < 0.14) bota('palmeira' + pick(q, 3), uu, jj, b, 0.7 + r(4) * 0.25); } else if (folga < 0.03 && q < 0.055) bota('rocha' + pick(q, 3), uu, jj, -1, 0.5 + r(4) * 0.7); }
    else if (tema === 1) { if (b >= 1 && folga > 0.004) { if (q < 0.10) bota('rochaL' + pick(q, 3), uu, jj, b, 0.6 + r(4) * r(4) * 2.4); else if (q < 0.15) bota('cacto0', uu, jj, b, 0.7 + r(4) * 0.4); else if (q < 0.24) bota('arbusto0', uu, jj, b, 0.5 + r(4) * 0.4); } else if (b === 0) { if (q < 0.16) bota('rochaL' + pick(q, 3), uu, jj, b, 0.4 + r(4) * 0.7); } else if (b < 0 && folga < 0.03 && q < 0.10) bota('rochaL' + pick(q, 3), uu, jj, -1, 0.5 + r(4) * 0.7); }
    else if (tema === 2) { if (b >= 1 && folga > 0.004) { if (q < 0.10) bota('rochaF' + pick(q, 3), uu, jj, b, 0.5 + r(4) * 0.8); else if (b === 1 && q < 0.24) bota('pinheiro' + pick(q, 2), uu, jj, b, 0.6 + r(4) * 0.4); } else if (b === 0) { if (q < 0.18) bota('rochaF' + pick(q, 3), uu, jj, b, 0.4 + r(4) * 0.6); } else if (b < 0) { if (q < 0.028) bota('iceberg' + pick(q, 2), uu, jj, -1, 0.35 + r(4) * 0.5); else if (folga < 0.03 && q < 0.07) bota('rochaF' + pick(q, 3), uu, jj, -1, 0.5 + r(4) * 0.6); } }
    else if (tema === 4) { if (b >= 0 && folga > 0.004) { if (q < 0.10) bota('rochaV' + pick(q, 3), uu, jj, b, 0.5 + r(4) * 0.9); else if (q < 0.14 && b < 3) bota('seca0', uu, jj, b, 0.8 + r(4) * 0.4); } else if (b < 0 && q < 0.03) bota('rochaV' + pick(q, 3), uu, jj, -1, 0.5 + r(4) * 0.6); }
  }
  let extra = {}; if (tema === 3) { const c = CID.gerar({ k, CH, W, M, sem, alt: (x, w) => A.alturaDoChao(3, x, w, sem, W), mar: L[0], spots: ped.spots, wy0: ped.wy0, Buf, lista }); extra = { lajes: c.B, pocas: c.pocas, vias: c.vias }; }
  for (const o of lista) if (o[0] === 'farol') luzes.push([o[1], o[2] + 14.6, o[3], 1.8]);
  return { lista, luzes, lajes, ...extra };
}

// ---------- desenhar um quadro ----------
function navePara(uid, kit) {
  const ch = (kit && kit.m3d) || 'jatoa'; let n = naves.get(uid); if (n && n.ch === ch) return n; if (n) cena.remove(n.K.raiz); const K = N3.clonar(ch) || N3.clonar('jatoa'); if (!K) return null; vestir(K.raiz, 1.5); cena.add(K.raiz); n = { K, ch, larg: K.larg || 7, tam: (kit && kit.tam3d) || 1 }; naves.set(uid, n); return n;
}
function vestir(raiz) { raiz.traverse(o => { if (o.isMesh && !o.userData.contorno) { const m = o.material; if (m.metalness != null && !m.transparent) { m.metalness *= 0.25; m.roughness = Math.max(0.5, m.roughness); } } }); }
const MCH = { fortaleza: ['c_fortaleza', 54], tufao: ['c_tufao', 40], cabeca: ['c_serp_cabeca', 25], gomo: ['c_serp_gomo', 17], mae: ['c_mae', 64], final: ['c_final', 188] }, CORCH = { fortaleza: [1, 0.6, 0.2], tufao: [0.2, 0.9, 1], cabeca: [0.2, 0.9, 1], mae: [0.75, 0.35, 1], final: [1, 0.45, 0.25] };
const LARG = { caca: 16.5, port: 17.5, kami: 11, heli: 15, bomb: 30, sonda: 18, tanq: 9.4, canhao: 13, torre: 5.6, barco: 6.4, missil: 2.4 }, LMOD = { caca: 7.7, port: 7.3, kami: 5.1, heli: 5.6, bomb: 12.7, sonda: 5.4, tanq: 2.7, canhao: 4.4, torre: 1.9, barco: 2.3, missil: 1 };
const rampa = (u, r) => { const L = [[1.6, 1.5, 1.1], [1.5, 1.05, 0.35], [1.30, 0.62, 0.16], [1.0, 0.36, 0.12], [0.50, 0.30, 0.27], [0.44, 0.38, 0.40]], f = cl(u * 1.15 + (r - 0.5) * 0.3, 0, 0.999) * (L.length - 1), i = Math.floor(f); return mixC(L[i], L[i + 1], f - i); };

// poças de luz dos postes, deitadas na rua (uma malha só por trecho)
function pocasDe(L) { const g = new T.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2); const m = new T.InstancedMesh(g, matPoca, Math.max(1, L.length)); L.forEach((p, i) => { m.setMatrixAt(i, tmp.m.compose(tmp.p.set(p[0] - W / 2, p[2], -p[1]), tmp.q.identity(), tmp.s.set(p[3], 1, p[3]))); m.setColorAt(i, tmp.c.setRGB(p[4], p[5], p[6])); }); m.count = L.length; m.frustumCulled = false; m.renderOrder = 3; minha({ dispose: () => m.dispose() }); return m; }
// placas arrancadas do chefão: rodopiam, soltam fumaça e caem
function placas(q, F) {
  const { ALT, zDe, t } = F, c = cor(q.cor || '#77788a'), h = z => hh(q.sem, z, 23);
  for (let i = 0; i < 9; i++) { const d = 1.5 + h(i) * 0.9; if (q.id > d) continue; const a = h(20 + i) * 6.283, f = 18 + h(30 + i) * 46, fr = (1 - Math.exp(-q.id * 1.6)) / 1.6, w = q.id / d, em = (s, w2) => [q.x + Math.cos(a) * f * s, q.y + Math.sin(a) * f * s * 0.8 + F.vel * q.id * w2 * 0.6], [x, y] = em(fr, w), Y = v => mix(ALT + 5 * Math.sin(Math.min(1, v * 3) * 3.14), 1, Math.pow(v, 1.7)), r = (1.5 + h(40 + i) * 3.0) * (1 - w * 0.35), g = 1.25 - w * 0.55;
    por(puffs, x - W / 2, Y(w), zDe(y), q.id * (4 + h(50 + i) * 7), q.id * 3 + i, q.id * (3 + h(60 + i) * 6), r * 1.5, r * 0.22, r, c[0] * g, c[1] * g, c[2] * g);
    if (i % 2 === 0) for (let j = 1; j < 7; j++) { const a2 = q.id - j * 0.055; if (a2 < 0) break; const [qx, qy] = em((1 - Math.exp(-a2 * 1.6)) / 1.6, a2 / d); por(puffs, qx - W / 2, Y(a2 / d), zDe(qy), i, j, t, r * (0.62 - j * 0.07), undefined, undefined, ...rampa(0.08 + j * 0.15, h(70 + j))); } }
}
// um destroço: q = { tipo, x, y, ang, vx, vy, id (s de vida), sem }
export const QUEDA = 1.9, POSQUEDA = 0.9; const CORPO = { caca: '#6a6488', port: '#90404a', kami: '#5a4a90', heli: '#7a7058', bomb: '#66688a' };
function destroco(q, F) {
  if (q.tipo === 'placa') return placas(q, F);
  const { ALT, zDe, chaoY, din, luz, t } = F, s = LARG[q.tipo] / LMOD[q.tipo], dur = QUEDA * (q.tipo === 'bomb' ? 1.25 : 1), h = z => hh(q.sem, z, 21), giro = h(1) < 0.5 ? -1 : 1;
  const em = (a, vx = 0, vy = 0) => { const u = cl(a / dur, 0, 1), f = (1 - Math.exp(-a * 1.3)) / 1.3; return [q.x + (q.vx * 0.8 + vx) * f, q.y + (q.vy * 0.8 + vy) * f + F.vel * a * u * 0.7, u]; };
  const [x, y, u] = em(Math.min(q.id, dur)), base = chaoY(cl(x, -M + 2, W + M - 2), y), alt = v => mix(ALT, base + 0.6, Math.pow(v, 1.75));
  if (q.id < dur) {
    const nm = q.tipo === 'kami' ? 'kamikaze' : q.tipo, k = 1 - u * 0.62, X = x - W / 2, Y = alt(u), Z = zDe(y); por(din(nm, 'corpo', 40, true), X, Y, Z, u * 2.6 * giro + Math.sin(q.id * 5) * 0.2, Math.PI - q.ang + giro * u * 5.5, u * 4.2 * giro, s * 0.96, undefined, undefined, k, k * 0.9, k * 0.88);
    luz(X, Y + 1, Z, 9 * s * (0.8 + 0.2 * Math.sin(t * 37 + q.sem)), [0.75, 0.34, 0.10]);
    for (let i = 0; i < 20; i++) { const a = q.id - (i + 0.35) * 0.055; if (a < 0) break; const [sx, sy, su] = em(a), v = i / 20, r = LARG[q.tipo] * (0.10 + v * 0.17) * (0.75 + h(40 + i) * 0.5) * (1 - v * v * 0.55); por(puffs, sx - W / 2 + (h(50 + i) - 0.5) * 2.4, alt(su) + 1.5 + v * 5, zDe(sy + F.vel * (q.id - a) * su * 0.5) + (h(70 + i) - 0.5) * 2.4, i, i * 2, 0, r, undefined, undefined, ...rampa(0.12 + v * 1.25, h(60 + i))); }
  } else {   // bateu: na água levanta espuma, no chão poeira e fogo
    const v = cl((q.id - dur) / POSQUEDA, 0, 1), y2 = y + F.vel * (q.id - dur), agua = base <= 0.05 && !pal.lava; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + h(80) * 6, d = (1.5 + 5.5 * Math.sqrt(v)) * (0.6 + h(81 + i) * 0.6), r = 2.1 * (1 - v) * (0.6 + h(95 + i) * 0.7); por(puffs, x - W / 2 + Math.cos(a) * d, base + 1 + v * 3 * h(110 + i), zDe(y2) + Math.sin(a) * d, i, i, 0, r, undefined, undefined, ...(agua ? [0.86, 0.95, 0.98] : rampa(0.25 + v * 0.75, h(120 + i)))); } if (!agua) luz(x - W / 2, base + 2, zDe(y2), 13 * (1 - v), [0.9, 0.42, 0.14]);
  }
  // pedaços soltos (asa, chapa, cauda), cada um com a sua queda
  const c = cor(CORPO[q.tipo] || '#555566'); for (let i = 0; i < (q.tipo === 'bomb' ? 9 : 5); i++) { const d2 = dur * (0.72 + h(130 + i) * 0.5); if (q.id > d2) continue; const a = h(140 + i) * 6.283, f = 16 + h(150 + i) * 34, [px, py] = em(q.id, Math.cos(a) * f, Math.sin(a) * f), w = q.id / d2, r = LARG[q.tipo] * (0.045 + h(160 + i) * 0.05), g = 1.7 - w * 0.9; por(puffs, px - W / 2, mix(ALT, 1, Math.pow(w, 1.7)), zDe(py), q.id * (5 + h(170 + i) * 6), q.id * 4 * giro + i, q.id * (3 + h(180 + i) * 5), r * 1.7, r * 0.28, r * 0.8, c[0] * g + 0.05, c[1] * g + 0.05, c[2] * g + 0.05); if (i % 2 === 0) for (let j = 1; j < 6; j++) { const a2 = q.id - j * 0.05; if (a2 < 0) break; const [qx, qy] = em(a2, Math.cos(a) * f, Math.sin(a) * f); por(puffs, qx - W / 2, mix(ALT, 1, Math.pow(a2 / d2, 1.7)), zDe(qy), i, j, 0, r * (0.5 - j * 0.06), undefined, undefined, ...rampa(0.15 + j * 0.16, 0.5)); } }
}
// metade da largura do chão que aparece na linha y do plano
let sCar = -1e9, chaoAnt = -1, obra = null; const meiaLarg = y => { const p = C.params(), Yf = p.Y0 + (p.yRef - y); return (Yf * p.sa + (C.CAM.ALT + p.hp) * p.ca) / p.F * W / 2; };
// E: { tema, semente, S, tempo, dt, pedaco(k), voando[], chao[], naves[], partesChefe[], exps[], crateras[], nuvens[], eu:{x,y,vivo}, misseis[] }
export function desenhar(ctx, E, alpha = 1) {
  if (!pronta()) return false; const p = C.params(); W = p.W; H = p.H;
  const ag = performance.now(), dm = ag - tAnt; tAnt = ag; if (!travada && dm < 250) { ms += (dm - ms) * 0.06; if (ms > (qual > 0.6 ? 27 : 34)) { if (!tRuim) tRuim = ag; else if (ag - tRuim > 1200 && qual > 0.5) { qual = qual > 0.9 ? 0.8 : qual > 0.7 ? 0.6 : 0.48; tRuim = 0; ms = 20; } } else tRuim = 0; }
  const ch = E.tema + '/' + E.semente; if (ch !== chave) { montar({ tema: E.tema, semente: E.semente }); chave = ch; }
  const rw = Math.round(W * nitidez * qual), rh = Math.round(H * nitidez * qual); if (ren.domElement.width !== rw || ren.domElement.height !== rh) ren.setSize(rw, rh, false);
  const S = E.S, Zc = -S - H, zDe = y => y + Zc, topo = C.linhaDoChao(0)[0], ALT = C.CAM.ALT, t = E.tempo;
  // câmera igual à do jogo
  cam.fov = C.CAM.fov; cam.aspect = W / H; cam.position.set(0, ALT + p.hp, zDe(p.yRef + p.Y0)); cam.up.set(0, 1, 0); cam.lookAt(0, cam.position.y - p.ca * 100, cam.position.z - p.sa * 100); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  U.uCam.value.set(zDe(H * 0.35), H * 0.35 - topo + 40); U.uT.value = t % 1000; U.uEu.value.set(E.eu.x - W / 2, ALT, zDe(E.eu.y));
  const mirarSol = () => { const zc = zDe((H + topo) / 2 - 7), px = 530 / 2048, d = P.dir, B = tmp.v.clone().crossVectors(CIMAv(), d).normalize(), A_ = tmp.v.clone().crossVectors(d, B), q = tmp.v.clone().set(0, 8, zc), a = q.dot(B), b = q.dot(A_), c = q.dot(d); q.copy(B).multiplyScalar(Math.round(a / px) * px).addScaledVector(A_, Math.round(b / px) * px).addScaledVector(d, c); P.sol.target.position.copy(q); P.sol.position.copy(q).addScaledVector(d, 330); P.sol.updateMatrixWorld(); P.sol.target.updateMatrixWorld(); };
  // trechos do mapa
  const k0 = Math.floor((S - 24) / CH), k1 = Math.floor((S + H - topo + 14) / CH); let mudou = false, feitos = 0, refaz = false;
  // o que já aparece tem que estar pronto agora; o próximo lá de cima vai sendo montado aos poucos (uns 2,5 ms por quadro)
  if (!esp) for (let k = k0; k <= k1 + 1; k++) if (!trechos.has(k)) {
    if (!obra || obra.k !== k) obra = { k, g: montarTrecho(k, E.pedaco(k)) }; const lim = k <= k1 ? 1e9 : 2.5, i0 = performance.now(); let q; do q = obra.g.next(); while (!q.done && performance.now() - i0 < lim);
    if (!q.done) break; trechos.set(k, q.value); obra = null; mudou = true; if (k > k1) break; }
  if (!esp && !obra) A.adiantar(k1 + 2, E.semente, E.tema, W, CH, M, 4);
  for (const [k, q] of trechos) if (k < k0 || k > k1 + 3) { cena.remove(q.g); q.g.traverse(o => o.geometry && o.geometry.dispose()); trechos.delete(k); mudou = true; }
  if (mudou || Math.abs(S - sCar) > 26) { sCar = S; refaz = true;
    const usados = new Set(); for (const n in carimbos) if (!carimbos[n].userData.vivo) zerar(carimbos[n]);
    for (const [, q] of trechos) for (const o of q.O) { const yv = o[3] - Zc; if (yv > H + 22 || yv < topo - 62 || Math.abs(o[1]) > 14 + meiaLarg(Math.max(topo, yv - 30))) continue; const m = carimbo(o[0], 'corpo', /^mata|^arbusto|^palmeira/.test(o[0]) ? 700 : 260); if (m) { por(m, o[1], o[2], o[3], 0, o[4], 0, o[5], o[6], o[5], o[7], o[7], o[7]); usados.add(m); } }
    for (const n in carimbos) if (!carimbos[n].userData.vivo) fechar(carimbos[n]);
  }
  // ---- o que se mexe ----
  const din = (n, parte, cap, voo) => { const m = carimbo(n, parte, cap, voo, true); if (m && !m.userData.vivo) m.userData.vivo = true; return m; }; for (const n in carimbos) if (carimbos[n].userData.vivo) zerar(carimbos[n]); zerar(matSombra); zerar(brilhos); zerar(puffs);
  const Y = Math.PI, nm = { kami: 'kamikaze' }, chaoY = (x, y) => { if (esp || y > H + 60 || y < topo - 70) return 0;   /* fora da tela não calcula: o pedaço do mapa já foi jogado fora e refazer custa caro */ const wy = S + H - y, k = Math.floor(wy / CH), q = E.pedaco(k); return q && q.hs ? alturaEm(q, cl(x, -M + 2, W + M - 2), cl(q.wy0 - wy, 0, CH - 1)) : 0; };
  const mancha = (x, y, r) => esp ? 0 : por(matSombra, x + 17 - W / 2, 0.6 + chaoY(x + 17, y + 20), zDe(y + 20), 0, 0, 0, r * 0.8, 1, r * 0.8, 1, 1, 1);
  const luz = (x, y, z, r, c) => { if (brilhos.count < 460) { tmp.p.set(x, y, z); tmp.s.set(r, r, r); brilhos.setMatrixAt(brilhos.count, tmp.m.compose(tmp.p, cam.quaternion, tmp.s)); brilhos.setColorAt(brilhos.count, tmp.c.setRGB(...c)); brilhos.count++; } };
  if (esp) { E.esp = esp.atualizar({ cam, negro: E.negro ? { ...E.negro, x: E.negro.x - W / 2, z: zDe(E.negro.y) } : null, fr: E.fr, t, zc: zDe(H * 0.45), ALT, W, H, bocaFinal: E.boca ? { x: E.boca.x - W / 2, z: zDe(E.boca.y), r: E.boca.r } : null }); esp.rochas.forEach(zerar);
    for (const e of E.voando) if (e.tipo === 'aste' || e.tipo === 'gelo') { const g = e.tipo === 'gelo', q = Math.floor(e.sem * 4) % 4, v = 0.4 + e.sem * 0.9, f = e.flash ? 1.8 : g ? 1.25 : 0.82 + e.sem * 0.3, s = e.r * (g ? 1.0 : 1.05); por(esp.rochas[q], e.x - W / 2, ALT - 1, zDe(e.y), t * v + e.sem * 9, t * v * 0.7 + e.sem * 5, e.sem * 6, s * (1 + e.sem * 0.12), s, s, ...(g ? [f * 1.02, f * 1.28, f * 1.42] : [f, f * 0.98, f * 0.96])); }
    esp.rochas.forEach(fechar); }
  for (const e of E.voando) { if (e.tipo === 'aste' || e.tipo === 'gelo') continue; const n = nm[e.tipo] || e.tipo, s = LARG[e.tipo] / LMOD[e.tipo], f = e.flash ? 1.7 : 1, x = e.x - W / 2, z = zDe(e.y), m = din(n, 'corpo', 40, true), yw = Y - e.ang, r = e.rola || 0; por(m, x, ALT, z, 0, yw, r, s, s, s, f, f, f); mancha(e.x, e.y, LARG[e.tipo] * 0.42);
    const pc = pacote[n]; if (pc && pc.partes.Rotor0) { const pv = pc.partes.Rotor0.pivo, c = Math.cos(yw), q = Math.sin(yw); por(din(n, 'Rotor0', 40, true), x + (pv[0] * c + pv[2] * q) * s, ALT + pv[1] * s, z + (-pv[0] * q + pv[2] * c) * s, 0, t * 26 + e.x, 0, s, s, s, f, f, f); }
    if (pc && pc.bocais) for (const b of pc.bocais) { const c = Math.cos(yw), q = Math.sin(yw), X = b[0] * s, Z = (b[2] + 0.25) * s; luz(x + X * c + Z * q, ALT + b[1] * s, z - X * q + Z * c, b[3] * s * (2.0 + 0.4 * Math.sin(t * 40 + X)), e.tipo === 'bomb' || e.tipo === 'kami' ? [0.55, 0.25, 0.9] : [0.95, 0.42, 0.16]); } }
  for (const g of E.chao) { const y = chaoY(g.x, g.y), x = g.x - W / 2, z = zDe(g.y), f = g.flash ? 1.7 : 1; g.alt = y;
    if (g.tipo === 'barco') { const s = LARG.barco / LMOD.barco; por(din('barco', 'corpo', 16), x, -0.1 + Math.sin(t * 1.6 + g.x) * 0.15, z, Math.sin(t * 1.3 + g.x) * 0.02, 0, Math.sin(t * 1.1) * 0.03, s, s, s, f, f, f); g.alt = 2.5; for (let i = 0; i < 5; i++) { const u = (t * 0.7 + i / 5) % 1; for (const l of [-1, 1]) por(puffs, x + l * (1.6 + u * 5), 0.05, z + 6 + u * 17, 0, i, 0, 0.5 + (1 - u) * 0.8, 0.12, 0.9 + (1 - u), 0.92, 0.97, 0.98); } }
    else { const s = LARG.tanq / LMOD.tanq; if (g.base) por(din('canhao', 'corpo', 24), x, y, z, 0, g.x, 0, LARG.canhao / LMOD.canhao, undefined, undefined, f, f, f); else por(din('tanq', 'corpo', 24), x, y, z, 0, Y - g.ang, 0, s, s, s, f, f, f); por(din('torre', 'corpo', 40), x, y + (g.base ? 0.9 : 2.7), z, 0, Y - g.mira, 0, LARG.torre / LMOD.torre, undefined, undefined, f, f, f); g.alt = y + 4; } }
  for (const b of E.misseis) por(din('missil', 'corpo', 60, true), b.x - W / 2, b.z, zDe(b.y), 0, Math.atan2(-b.vx, -b.vy), 0, LARG.missil, undefined, undefined, 1, 1, 1);
  // crateras e fumaça
  for (const c of E.crateras) { const y = S + H - c.wy; if (y < topo || y > H + 20) continue; const yy = chaoY(c.wx, y), x = c.wx - W / 2, z = -c.wy; por(matSombra, x, yy + 0.7, z, 0, 0, 0, 6.5, 1, 6.5); if ((c.idade || 0) < 6) for (let i = 0; i < 5; i++) { const u = ((c.idade || 0) * 0.6 + i / 5) % 1, k = 1 - (c.idade || 0) / 6; por(puffs, x + Math.sin(i * 2 + u * 3) * 1.4 + u * 5, yy + 1 + u * 20, z, i, u * 2, 0, (1.0 + u * 2.6) * k, undefined, undefined, ...mixC([0.26, 0.20, 0.28], [0.52, 0.47, 0.55], u)); } }
  // explosões
  for (const q of E.exps) { const u = 1 - q.vida / q.max, n = Math.round(7 + q.tam * 6), y0 = q.chao ? chaoY(q.x, q.y) + 2 : ALT, sd = Math.floor(q.x * 13 + q.max * 999) | 0, ez = 1 - (1 - u) * (1 - u); for (let i = 0; i < n; i++) { const a = hh(sd, i, 1) * 6.283, e = hh(sd, i, 2) * 1.5 - 0.2, d = (2.2 + hh(sd, i, 3) * 6.5) * q.tam * ez, r = z => hh(sd, i, z), uu = cl(u * 1.12 - r(4) * 0.12, 0, 1), s = (1.6 + r(5) * 2.5) * q.tam * Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(uu, 0.55) * 0.98 + 0.02)), 0.7); if (s < 0.05) continue; por(puffs, q.x - W / 2 + Math.cos(a) * Math.cos(e) * d, y0 + Math.sin(e) * d + u * 3, zDe(q.y) + Math.sin(a) * Math.cos(e) * d, r(6) * 6, r(7) * 6, 0, s, undefined, undefined, ...rampa(u, r(8))); } if (u < 0.5) luz(q.x - W / 2, y0, zDe(q.y), (9 + 16 * u) * q.tam, mixC([1.2, 0.85, 0.45], [0, 0, 0], u * 2)); }
  // destroços: quem morreu no ar despenca em chamas, encolhe com a distância e só some quando bate lá embaixo
  for (const q of E.quedas) destroco(q, { ALT, zDe, chaoY, din, luz, t, vel: E.VEL });
  // carros na cidade: só os faróis, pequenininhos lá embaixo
  for (const [, q] of trechos) for (const v of q.vias) for (let i = 0; i < (v.av ? 4 : 1); i++) { const s = i % 2 ? -1 : 1, u = (t * (v.av ? 9 : 6) / v.l + v.f + i * 0.31) % 1, w = s > 0 ? u : 1 - u, x = mix(v.a[0], v.b[0], w) + v.n[0] * v.o * s, z = mix(v.a[1], v.b[1], w) - v.n[1] * v.o * s; if (z > zDe(H + 8) || z < zDe(topo)) continue; const e = Math.min(1, Math.sin(u * Math.PI) * 3), dx = (v.b[0] - v.a[0]) / v.l * s, dz = (v.b[1] - v.a[1]) / v.l * s; luz(x + dx, v.y, z + dz, 1.3 * e, [1, 0.92, 0.72]); luz(x - dx, v.y, z - dz, 0.9 * e, [1, 0.16, 0.10]); }
  // luzes da cidade / farol
  for (const [, q] of trechos) for (const l of q.luzes) if (l[2] < zDe(H + 10) && l[2] > zDe(topo)) luz(l[0], l[1], l[2], (l[3] || 1) * 2.6, [0.75, 0.52, 0.26]);
  if (pal.lava) for (let i = 0; i < 30; i++) { const c = Math.floor(t * 0.35 + hh(i, 1, 9)), u = (t * 0.35 + hh(i, 1, 9)) % 1; luz((hh(i, c, 3) - 0.5) * W * 1.2, u * 80, zDe(hh(i, c, 4) * H * 1.3 - H * 0.3), 0.7 + (1 - u) * 0.9, [1 - u * 0.5, 0.5 * (1 - u), 0.1]); }
  // nuvens
  for (const n of E.nuvens) { const i = n.id & 3 ? (n.id & 1) : 2, m = carimbo('nuvem' + i, 'corpo', 14, true); if (!m) continue; m.userData.vivo = true; const s = n.r / 13; if (hh(n.id, 9, 9) < 0.72 && n.tipo !== 'torre') { n.z = 20 + hh(n.id, 8, 9) * 14; por(matSombra, n.x + 14 - W / 2, 0.5, -n.wy + 18, 0, 0, 0, n.r * 1.5, 1, n.r * 1.1); } else n.z += ALT - 34; por(m, n.x - W / 2, n.z, -n.wy, 0, hh(n.id, 1, 1) * 6, 0, s, s, s); if (n.tipo === 'torre') por(m, n.x - W / 2 + 4, n.z + 11 * s, -n.wy + 2, 0, hh(n.id, 2, 1) * 6, 0, s * 0.72, s * 0.8, s * 0.72); por(matSombra, n.x + 26 - W / 2, 0.8, -n.wy + 26, 0, 0, 0, n.r * 1.7, 1, n.r * 1.2); }
  // naves do time
  for (const n of naves.values()) n.K.raiz.visible = false; const vistas = [];
  for (const a of E.naves) { if (!a.vivo || a.pisca) continue; const n = navePara(a.uid, a.kit || {}); if (!n) continue; let roll = (a.bank || 0) * 1.3, pitch = 0, es = 1, dy = 0; if (a.giro && a.mn === 'looping') { const b = Math.sin(a.giro * Math.PI); pitch = -a.giro * Math.PI * 2; es = 1 + b * 0.5; dy = b * 10; } else if (a.giro && (!a.mn || a.mn === 'giro')) roll = a.giro * Math.PI * 2 * (a.giroDir || 1);
    const o = n.K.raiz; o.visible = true; o.position.set(a.x - W / 2, ALT + dy, zDe(a.y)); o.rotation.set(pitch, 0, -roll); o.scale.setScalar(21.6 * n.tam / 10.4 * 0.97 * es); N3.ajustarClone(n.K, { ...((a.kit || {}).vis || {}), cor: (a.kit || {}).cor, cor2: (a.kit || {}).cor2, tempo: t, piso: pal.noite ? 0.30 : 0.10 }); mancha(a.x, a.y, 7.5); vistas.push([n, a]); }
  for (const q of paras.values()) if (q.M) q.M.g.visible = false;
  for (const a of E.paras || []) { let q = paras.get(a.uid); if (!q) { q = {}; paras.set(a.uid, q); const c0 = cena, L = doLook(a.look), pronto = d => { if (cena !== c0) return; q.M = RG.montar3D(T, d && criarBoneco(T, d, P, minha, L.cores, 0, L.modelo), a.cor); q.M.g.rotation.x = -0.98; q.M.g.scale.setScalar(8.2); cena.add(q.M.g); }; (bonecos[L.tipo] || (bonecos[L.tipo] = carregarBoneco('modelos/pilotos/' + L.tipo + '.json'))).then(pronto, () => pronto(null)); }
    if (!q.M) continue; q.M.g.visible = true; q.M.g.position.set(a.x - W / 2, ALT + 3 + 16 * Math.sin(Math.PI * Math.min(1, a.q.u / 0.7)) * (a.q.u < 0.7 ? 1 : 0), zDe(a.y)); q.M.mexer(a.q, t); mancha(a.x, a.y, 5); }
  // chefão: as partes vêm do próprio jogo (posição, giro, torres, escudo)
  for (const c of chefes.values()) c.raiz.visible = false; U.uChefe.value.w = 1; const conta = {};
  for (const q of E.partesChefe) { const [nome, larg] = MCH[q.parte] || []; if (!nome) continue; const i = conta[q.parte] = (conta[q.parte] || 0) + 1, id = q.parte + i; let K = chefes.get(id); if (!K) { K = N3.clonar(nome); if (!K) continue; vestir(K.raiz, 1.2); cena.add(K.raiz); chefes.set(id, K); }
    const o = K.raiz, op = q.o || {}; o.visible = true; const cai = q.cai || 0; if (cai >= 1) { o.visible = false; continue; } o.position.set(q.x - W / 2, ALT * (1 - cai * cai * 0.97) - (q.parte === 'gomo' ? 1 : 0), zDe(q.y)); o.scale.setScalar(larg / (K.larg || 10)); o.rotation.set(0, q.parte === 'mae' || q.parte === 'final' ? 0 : q.parte === 'fortaleza' || q.parte === 'tufao' ? Math.PI : Math.PI - (op.ang || 0), 0); if (cai) { o.rotation.x = cai * cai * 1.1; o.rotation.z = Math.sin(id.length) * cai * 0.9; for (let i = 0; i < (q.parte === 'gomo' ? 3 : 14); i++) { const h_ = hh(i, id.charCodeAt(0), 4), g = larg * 0.4; por(puffs, q.x - W / 2 + (h_ - 0.5) * g * 2, o.position.y + 3 + h_ * 9 * (0.4 + ((t * 1.7 + h_ * 7) % 1)), zDe(q.y) + (hh(i, 2, 5) - 0.5) * g * 2, i, i, 0, (1.2 + h_ * 2.6) * (1 - cai * 0.3), undefined, undefined, ...rampa(((t * 1.7 + h_ * 7) % 1), h_)); } } N3.ajustarClone(K, { tempo: t, giro: op.giro, piso: op.flash ? 1.1 : pal.noite ? 0.42 : 0.16, ocultar: q.parte === 'mae' ? (op.aberta ? ['Escudo', 'Tampa'] : ['Nucleo']) : op.ocultar }); if (op.k != null) { o.scale.multiplyScalar(op.k); o.rotation.x += op.incl || 0; o.rotation.z += op.rola || 0; o.position.y += op.dy || 0; } if (op.fumo) for (const [fx, fz, fk] of op.fumo) for (let i = 0; i < 6; i++) { const u = (t * 0.8 + i / 6 + fx) % 1; por(puffs, q.x - W / 2 + fx + u * 3, o.position.y + 5 + u * 13, zDe(q.y) + fz - u * 5, i, u * 3, 0, (1.4 + u * 3.6) * fk, undefined, undefined, ...rampa(0.2 + u * 0.8, hh(i, 4, 4))); } if (op.rot) for (const m of K.nomeados) if (m.name in op.rot && !(m.parent && m.parent.name === m.name)) m.rotation.y = op.rot[m.name];
    if (q.parte !== 'gomo') { mancha(q.x, q.y, larg * 0.42); U.uChefe.value.set(q.x - W / 2, ALT - 4, zDe(q.y), 70); U.uChefeCor.value.set(...CORCH[q.parte]).multiplyScalar(0.4); } else mancha(q.x, q.y, 6); }
  for (const n in carimbos) if (carimbos[n].userData.vivo) fechar(carimbos[n]); [matSombra, brilhos, puffs].forEach(fechar);

  // a sombra do cenário fica parada no mundo: só refaz quando a lista de objetos muda (a cada ~1 s) ou quando algo do chão aparece, anda ou some
  nQ++; let cs = E.chao.length; for (const g of E.chao) cs += g.tipo === 'barco' ? Math.round(g.x / 3) : 0; ren.shadowMap.autoUpdate = false; ren.shadowMap.needsUpdate = refaz || cs !== chaoAnt || nQ < 4; chaoAnt = cs; if (ren.shadowMap.needsUpdate) mirarSol(); ren.render(cena, cam);
  ctx.save(); ctx.globalAlpha *= alpha; ctx.imageSmoothingEnabled = true; ctx.drawImage(ren.domElement, 0, 0, W, H);
  // chamas dos motores das naves do time
  const v = tmp.v, tela = (o, x, y, z) => { v.set(x, y, z); o.localToWorld(v); return C.proj(v.x + W / 2, v.z - Zc, v.y); };
  for (const [n, nv] of vistas) { const dia = ((nv.kit || {}).vis || {}).rastro; n.K.raiz.updateMatrixWorld(true); for (const b of n.K.bocais) { const w = b.getWorldPosition(new T.Vector3()); n.K.raiz.worldToLocal(w); const r = b.scale.x, a = tela(n.K.raiz, w.x, w.y, w.z), e = tela(n.K.raiz, w.x, w.y, w.z + n.larg * (0.26 + r * 0.7) * (1 + 0.12 * Math.sin(t * 41 + b.id))); LZ.chama(ctx, a, e, Math.max(0.7, r * 1.9)); if (LZ.temDiamantes(dia)) LZ.diamantes(ctx, a, [a[0] + (e[0] - a[0]) * 1.9, a[1] + (e[1] - a[1]) * 1.9], Math.max(0.8, r * 2.3), dia, t); } }
  ctx.restore(); return true;
}
let cimaV = null; const CIMAv = () => cimaV || (cimaV = new T.Vector3(0, 1, 0));
