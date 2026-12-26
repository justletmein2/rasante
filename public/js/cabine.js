// Cenas do cockpit (pedido do Lucas, "câmera do Top Gun Maverick"): a câmera fica presa no painel, olhando pro piloto, e o MUNDO é que gira atrás dele.
// Entrada da perseguição: fala -> gira, manobra e mergulha. Saída: o chefão escapa por cima (ou num salto quântico) -> passagem apertada (câmera de fora) -> fala
// -> a nave dispara pra cima, vista de fora -> câmera de GoPro na asa subindo até as nuvens, com o chefão furando as nuvens atrás.
// O fundo é um desenho só, borrado de propósito (um shader de tela cheia que calcula céu, nuvens, chão e paredes a partir da altitude e da inclinação): leve pro celular.
// Tudo é conta em cima do tempo da cena; só os penduricalhos e o balanço da cabeça são física de verdade, quadro a quadro.
import * as LZ from './luzes.js';
import * as N3 from './nave3d.js';
import { palco, Malha, cor, mix, mixC, cl, ss, hh, ROCHA, MACIO, GELO } from './art3d.js';
import { criarMassa, GLSL_CHAO } from './massa3d.js';
import { cenaDeSaida, GLSL_AGUA } from './recife3d.js';
import { criarBoneco, carregarBoneco, doLook } from './boneco3d.js';

const DIR = new URL('../modelos/pilotos/', import.meta.url).href, arq = {}, ler = n => arq[n] || (arq[n] = carregarBoneco(DIR + n + '.json'));
// ---------- duração das cenas (s). n = quantos pilotos falam ----------
export const POR_FALA = 1.3, FALA1 = 2.1, MANOBRA = 2.7, APERTO = 3.3, FALA2 = 3.3, SUBIDA = 3.5, FUGA = 3.1, FOGUETE = 1.45;
export const GOLPE = 3.35, ESTOURO = 1.95;   // golpe final: duração da cena e o instante do estouro grande
let golpeMar = false; export const golpeEm = m => { golpeMar = m; };
export const SOLO2 = 1.5;   // sozinho, o piloto fala uma segunda frase (o lembrete da esquiva)
const exE = n => n === 1 ? SOLO2 : (n - 1) * POR_FALA;
export const duracao = n => ({ entra: FALA1 + exE(n) + MANOBRA, sai: FUGA + APERTO + FALA2 + (n - 1) * POR_FALA + FOGUETE + SUBIDA });

// ---------- céu, luz e chão de cada paisagem: [lá em cima, lá embaixo] ----------
const TEMA = [
  { topo: '#3f86c4', hor: '#cfe6ee', nuv: '#fbfaf6', som: '#a9b6d0', baixo: '#8fc3cc', par: ['#8f7a5e', '#b39a74'], solC: [0.70, 0.62, 0.42], ceu: [0.56, 0.58, 0.68], solB: 0.9 },
  { topo: '#5a7fae', hor: '#f6d7a6', nuv: '#fff1dc', som: '#cda08c', baixo: '#e8b27c', par: ['#8e4a34', '#c98250'], solC: [0.76, 0.60, 0.38], ceu: [0.58, 0.50, 0.58], solB: 0.75 },
  { topo: '#4c84ac', hor: '#d8e8ee', nuv: '#ffffff', som: '#9fb6cc', baixo: '#a8c8d4', par: ['#4f7f96', '#cfe4ec'], solC: [0.56, 0.52, 0.44], ceu: [0.58, 0.66, 0.78], solB: 0.75 },
  { topo: '#0d1734', hor: '#3a4a7c', nuv: '#6d7cab', som: '#28345c', baixo: '#241f38', par: ['#1b2036', '#2b3050'], solC: [0.60, 0.64, 0.80], ceu: [0.52, 0.52, 0.68], solB: 0.45, noite: 1 },
  { topo: '#331c2a', hor: '#c9552f', nuv: '#6e4344', som: '#35202a', baixo: '#8e3420', par: ['#3d3542', '#574a54'], lava: 1, solC: [0.70, 0.52, 0.38], ceu: [0.52, 0.42, 0.50], solB: 0.6 },
];
const SOL_MUNDO = [-0.52, 0.72, 0.62];

const FUNDO_V = 'varying vec3 vD; uniform mat4 uInvP; uniform mat3 uCamR,uR; void main(){ vec4 q=uInvP*vec4(position.xy,1.,1.); vD=uR*(uCamR*(q.xyz/q.w)); gl_Position=vec4(position.xy,.99999,1.); }';
const FUNDO_F = `varying vec3 vD; uniform vec3 uTopo,uHor,uNuv,uSom,uBaixo,uP0,uP1,uSolM,uPos; uniform float uNoite,uNev,uPar,uT,uBor; uniform sampler2D uChao,uTinta; uniform float uReal; uniform vec3 uAgua,uMarg; uniform float uMar,uSup,uOce,uLava;
${GLSL_CHAO}
${GLSL_AGUA}
float nn(vec2 p){ return texture2D(uTinta,p).g*.62+texture2D(uTinta,p*2.3+.31).g*.38; }
// debaixo d'água: areia com a teia de luz, o espelho da superfície lá em cima, recife borrado dos lados e bolhas
vec3 mar(vec3 d,float h){ vec3 w=corAgua(d), c=w;
 if(d.y>0.){ float k=(uSup-h)/max(d.y,.02); vec2 p=uPos.xz+d.xz*k; vec2 e=(texture2D(uTinta,p*.0035+uT*.004).gb-.5)*.5; float a=texture2D(uTinta,p*.0075+e+vec2(uT*.010,0.)).a; vec3 s=mix(vec3(.05,.46,.80),vec3(.80,.97,1.),smoothstep(.15,.95,d.y+e.x*.5)); s+=vec3(.75,.95,.92)*a*a*.65; c=mix(s,w,1.-exp(-k*.0042)); }
 if(uPar>.01) for(int i=0;i<2;i++){ float W=i==0?95.:42., k=W/max(abs(d.x),1e-3), y=h+d.y*k, z=uPos.z+d.z*k; if(k>700.) continue; float sd=sign(d.x), al=(i==0?86.:58.)*(.45+1.1*texture2D(uTinta,vec2(z*.0032+sd*.3+float(i)*.2,.4)).g), a=smoothstep(al+9.,al-9.,y)*uPar; if(a<.003) continue; vec2 q=vec2(z,y); float n1=texture2D(uTinta,q*.013+sd*.2).g, n2=texture2D(uTinta,q*.021+.5).g; vec3 r=mix(vec3(.13,.19,.30),vec3(.22,.29,.42),n1); float lj=fract(y/17.+n2*.6+floor(z/31.)*.37); r=mix(r,vec3(.70,.61,.47),smoothstep(.86,.94,lj)*smoothstep(1.,.97,lj)); r=mix(r,vec3(.95,.38,.42),smoothstep(.56,.64,n1)*smoothstep(.45,.9,lj)); r=mix(r,vec3(.40,.66,.26),smoothstep(.57,.66,n2)*smoothstep(.35,.8,lj)); r=mix(r,vec3(.66,.36,.86),smoothstep(.42,.36,n2)*smoothstep(.6,.95,lj)*.8); r*=.7+.35*clamp(y/al,0.,1.)+.35*texture2D(uTinta,q*.02+uT*.01).a; r*=exp(-k*vec3(.0042,.0011,.0007)); c=mix(c,mix(r,w,1.-exp(-k*.0060)),a); }
 float ra=texture2D(uTinta,vec2(d.x/(d.y*.4+.8)*.30+uT*.006,.27)).g; c+=vec3(.55,.95,.95)*smoothstep(.50,.72,ra)*smoothstep(-.35,.7,d.y)*.22;
 if(uBor>.9) for(int i=0;i<2;i++){ vec2 e=vec2(atan(d.y,d.x)*(i==0?2.6:4.1),log(1.03-min(abs(d.z),1.)+.02)*(i==0?2.6:4.0)+uT*(i==0?3.2:4.6)), id=floor(e), f=fract(e)-.5; vec2 o=fract(sin(vec2(dot(id,vec2(12.9,78.2)),dot(id,vec2(39.3,11.1))))*43758.5); float r=.07+.16*o.x*o.y, l=length((f-(o-.5)*.5)*vec2(1.,.85)); c+=vec3(.75,.98,1.)*step(.45,o.x)*(smoothstep(r,r*.82,l)*.16+smoothstep(r*.20,0.,abs(l-r*.86))*.55); }
 return c; }
void main(){ vec3 d=normalize(vD); float h=uPos.y, bx=clamp(1.-h/160.,0.,1.); if(uMar>.5){ vec3 c=mar(d,h); float f=texture2D(uTinta,vec2(atan(d.y,d.x)*.9,log(1.05-min(abs(d.z),1.))*.16+uT*1.9)).g; c=mix(c,mix(vec3(.72,.93,.97),vec3(1.),smoothstep(.4,.6,f)),clamp(uNev*(.75+f*.6),0.,1.)); gl_FragColor=vec4(min(c,1.),1.); return; } vec3 hor=mix(uHor,uBaixo,bx*.65), c=mix(hor,uTopo,pow(clamp(d.y*1.15,0.,1.),.62));
 float s=max(dot(d,uSolM),0.); c+=mix(vec3(1.,.86,.62),vec3(.55,.62,.9),uNoite)*(pow(s,9.)*.22+pow(s,240.)*(uNoite>.5?.5:1.4));
 if(uNoite>.5&&d.y>0.){ vec2 g=d.xz/(d.y+.25)*26.; vec2 f=fract(g)-.5; float r=fract(sin(dot(floor(g),vec2(12.9,78.2)))*43758.5); c+=vec3(.8,.85,1.)*smoothstep(.16,.02,length(f))*step(.93,r)*.55*d.y; }
 // duas camadas de nuvens fofas (planos na altura 330 e 760)
 for(int i=0;i<2;i++){ float H=i==0?760.:330., k=(H-h)/(abs(d.y)<.015?.015*sign(d.y+1e-4):d.y); if(k>0.&&k<5200.){ vec2 p=uPos.xz+d.xz*k; float n=nn(p*.00055+float(i)*.37), w=.13*(1.-smoothstep(150.,1100.,k)), a=smoothstep(.50-uBor*.05-w,.66+uBor*.06+w,n)*(1.-smoothstep(2400.,5200.,k)), l=smoothstep(.48,.78,nn(p*.00055+float(i)*.37+vec2(-.012,.010))); vec3 q=mix(uNuv,uSom,(h<H?.62:.18)*(.4+.6*l)); c=mix(c,q,a*.94*smoothstep(30.,220.,abs(H-h))); } }
 if(d.y<0.){ float k=-h/d.y; vec2 p=uPos.xz+d.xz*k; vec3 g=texture2D(uChao,p*.0034,uBor*2.5).rgb; g=mix(g,g*mix(.75,1.2,texture2D(uTinta,p*.02).r),bx); if(uOce>.5) g=mix(g,chaoMar(p,k,d,uSolM,uHor,uTinta,uT),uReal>.5?1.:smoothstep(330.,90.,h)); else if(uReal>.5) g=uNoite>.5?chaoCidade(p,k,uT):chaoTerra(p,k,uP0,uP1,uAgua,uMarg,uTinta,uT); if(h<330.){ c=mix(g,hor,1.-exp(-k*.0011)); } else { float kn=(330.-h)/d.y; vec2 pn=uPos.xz+d.xz*kn; float w=.13*(1.-smoothstep(150.,1100.,kn)), a=smoothstep(.50-uBor*.05-w,.66+uBor*.06+w,nn(pn*.00055+.37)); g=mix(g,hor,1.-exp(-k*.00055)); c=mix(g,mix(uNuv,uSom,.15),a*.94*smoothstep(30.,220.,h-330.)*(1.-smoothstep(2400.,5200.,kn))); }
   if(uNoite>.5&&uReal<.5){ vec2 q=p*.055, f=fract(q)-.5; float r=fract(sin(dot(floor(q),vec2(41.3,17.7)))*9341.5); c+=vec3(1.,.70,.34)*smoothstep(.40,.0,length(f))*step(.62,r)*.62*exp(-k*.0016); } }
 // paredes dos dois lados (prédios, rocha ou gelo), só quando está baixo
 if(uPar>.01) for(int i=0;i<2;i++){ float W=i==0?150.:46., k=W/max(abs(d.x),1e-3), y=h+d.y*k, z=uPos.z+d.z*k; if(k>1600.) continue; float sd=sign(d.x), q=z/(i==0?74.:38.)+sd*7.3+float(i)*3.1, id=floor(q), f=fract(q), r=fract(sin(id*78.233+sd*3.7+float(i))*43758.5), r2=fract(sin((id+1.)*78.233+sd*3.7+float(i))*43758.5);
   float al=(i==0?150.:88.)*mix(r,r2,smoothstep(.5-.02-uBor*.12,.5+.02+uBor*.12,f))*.75+(i==0?70.:42.), B=2.+uBor*7.+k*.012; float a=smoothstep(al+B,al-B,y)*smoothstep(-6.,0.,y)*uPar*(1.-smoothstep(900.,1600.,k)); if(a<.003) continue;
   float n=texture2D(uTinta,vec2(z*.004,y*.011)).b; vec3 w=mix(uP0,uP1,smoothstep(.35,.65,n)*(uNoite>.5?.6:1.)+(uNoite>.5?0.:.25*clamp(y/al,0.,1.))); w*=mix(.55,1.,clamp(y/40.,0.,1.));
   if(uNoite>.5){ vec2 g=vec2(z/7.5,y/8.5), e=fract(g)-.5; float o=fract(sin(dot(floor(g),vec2(12.98,78.23))+sd)*43758.5); w+=mix(vec3(1.,.72,.36),vec3(.5,.85,1.),step(.8,fract(o*7.)))*smoothstep(.46,.10,length(e))*step(.60,o)*.85; w+=vec3(1.,.55,.2)*exp(-max(y,0.)*.07)*.55; }
   c=mix(c,mix(w,hor,1.-exp(-k*.0016)),a); }
 { vec2 e=vec2(atan(d.y,d.x)*.9,log(1.02-min(abs(d.z),1.)+.03)*.16+uT*1.9); float f=texture2D(uTinta,e).g*.6+texture2D(uTinta,e*vec2(2.,1.7)+.4).g*.4, nv=clamp(uNev*1.25*smoothstep(.30,.62,f)+uNev*.42,0.,1.); c=mix(c,mix(uSom,uNuv,smoothstep(.34,.66,f)),nv); }
 gl_FragColor=vec4(c,1.); }`;

// ---------- estado ----------
let T = null, ren = null, P = null, cena = null, fora = null, cam = null, fundo = null, fundoF = null, U = null, ok = false, pedindo = null, D = null, dados = null, erroC = null;
let massa = null, chefe = null, recife = null; const clar = [], fios = [], jatos = []; let cone = null;
let pilotos = [], lixo = [], ap = null, mini = null, naveK = null, tUlt = null, chaveD = '', nQ = 0;
const minha = o => { lixo.push(o); return o; }, Vv = (...a) => new T.Vector3(...a);
// o hangar 3D (hangar3d.js) usa o mesmo renderizador, pra não abrir mais uma janela WebGL no celular
export async function base() { await iniciar(); return ok ? { T, ren } : null; }
export const pronta = () => ok && !!D; export const erro = () => erroC;

async function iniciar() {
  if (ok || pedindo) return pedindo; return (pedindo = (async () => { try {
    T = await N3.three(); dados = { cabine: await ler('cabine'), mimos: await ler('mimos') };
    ren = new T.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: true, alpha: false, powerPreference: 'high-performance' }); ren.setPixelRatio(1); ren.outputColorSpace = T.SRGBColorSpace; ren.toneMapping = T.ACESFilmicToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = 1; ren.autoClear = false;
    ren.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; }); ren.domElement.addEventListener('webglcontextrestored', () => { ok = true; chaveD = ''; });
    cam = new T.PerspectiveCamera(72, 1, 0.1, 400); ok = true; } catch (e) { erroC = String(e && e.message || e); } })());
}
const filtrar = (J, re) => ({ pivos: J.pivos, partes: J.partes.filter(p => re.test(p.g)) });
const COURO = { marrom: ['#7a4a30', '#5a3422'], preto: ['#33313c', '#201e28'], vermelho: ['#a8323a', '#74202a'], creme: ['#e6d3b0', '#b89a6c'], azul: ['#3a5a94', '#263c68'], rosa: ['#f08fb4', '#c2608a'] };
const ALMOFADA = { vermelha: ['#d23c3c', '#8f2230'], azul: ['#3f78d0', '#274d92'], verde: ['#4aa765', '#2c6e42'], amarela: ['#f2c230', '#b98a14'], rosa: ['#ff4fa8', '#d62e84'], roxa: ['#8a5ad0', '#59359a'], branca: ['#f2ede2', '#b9ae9a'], preta: ['#3a3844', '#1f1d28'], dourada: ['#e0ac34', '#96690f'] };
const PAINEL = { cinza: ['#3a4058', '#4a5168'], madeira: ['#7a4a26', '#c49a4a'], carbono: ['#22242c', '#33363f'], branco: ['#d9dde6', '#a4abbc'], dourado: ['#b88a24', '#f0cc5a'], roxo: ['#4a3278', '#7a58b4'], tempestade: ['#24406e', '#9fdcff'] };
const LUZES = { ambar: ['#ffb13d', '#5dffb0', '#ff5a4a'], azul: ['#46c8ff', '#8fe6ff', '#3f7dff'], verde: ['#5dff8a', '#c6ff5a', '#2fe0a0'], rosa: ['#ff6fb8', '#ffb0dc', '#c86bff'], arcoiris: ['#ffd23a', '#36e7ff', '#ff5ad2'], aurora: ['#6dffc8', '#7fc8ff', '#ffb0e6'] };
// encaixe de cada bicho no banco: [escala, sobe, vai pra trás]
const BANCO = { pessoa: [0.84, 0.30, -0.05], alien: [0.81, 0.32, -0.05], robo: [0.82, 0.32, -0.05], morcego: [0.86, 0.40, -0.03], passaro: [0.90, 0.18, -0.03], maltes: [0.97, 0.40, -0.66], caramelo: [0.97, 0.38, -0.62], gato: [0.97, 0.38, -0.62] };

async function montarPiloto(q) {   // q = { look, vis (hangar), kit }
  const L = doLook(q.look), bicho = ['maltes', 'caramelo', 'gato'].includes(L.tipo), J = await ler(L.tipo + '_s'), v = q.vis || {}, am = ALMOFADA[v.almofada] || ALMOFADA.vermelha, g = new T.Group(), B = BANCO[L.tipo], b = criarBoneco(T, J, P, minha, { ...L.cores, almofada: am[0], almofadaEsc: am[1] }, 1.5, L.modelo), cs = COURO[v.couro] || COURO.marrom, pn = PAINEL[v.painel] || PAINEL.cinza, lz = LUZES[v.luz] || LUZES.ambar;
  const quad = bicho, corNave = (q.kit && q.kit.cor) || '#e8762c';
  const c = criarBoneco(T, dados.cabine, P, minha, { estofado: cs[0], estofadoEsc: cs[1], painelC: pn[0], moldura: pn[1], luzA: lz[0], luzB: lz[1], luzC: lz[2], fusel: corNave }, 0); g.add(c.raiz);
  const cx = new T.Group(); cx.add(b.raiz); cx.scale.setScalar(B[0]); cx.position.set(0, B[1], B[2]); g.add(cx); if (L.modelo && L.modelo.cabecudo) b.grupos.cabeca.scale.set(1.08, 1.12, 1.08);
  // penduricalhos: dois na barra da frente da capota e um em cima do painel
  const pend = []; [['pend1', -0.50], ['pend2', 0.50]].forEach(([s, x]) => { const id = v[s]; if (!id || id === 'nenhum') return; const m = criarBoneco(T, filtrar(dados.mimos, new RegExp('^k_' + id + '$')), P, minha, {}, 1.1), o = new T.Group(); o.add(m.raiz); o.position.set(x, D && (D.pilotos.length > 1 || !D.fora) ? 3.06 : 3.38, 1.66); o.scale.setScalar(0.66); g.add(o); pend.push({ o, p: Vv(0, -1, 0), v: Vv(0, 0, 0), giro: 0, vg: 0 }); });
  let bib = null; if (v.mimo && v.mimo !== 'nenhum') { const m = criarBoneco(T, filtrar(dados.mimos, new RegExp('^b_' + v.mimo + '(_c)?$')), P, minha, {}, 1.1), o = new T.Group(); o.add(m.raiz); o.position.set(0.40, 1.12, 1.80); o.rotation.y = -0.25; o.scale.setScalar(0.80); g.add(o); bib = { o, x: 0, z: 0, vx: 0, vz: 0, cab: m.grupos['b_' + v.mimo + '_c'] || null, m }; }
  cena.add(g); return { g, b, c, cx, B, quad, tipo: L.tipo, pend, bib, luz: cor(lz[0]), cab: { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0 }, q };
}
function limpar() { for (const o of lixo) try { o.dispose(); } catch {} lixo = []; pilotos = []; ap = mini = naveK = cone = pedC = massa = chefe = null; D = null; }
// d = { tema, chao (canvas do mapa) ou null, pilotos: [{look, vis, kit, nome}], sai: true se vai precisar das cenas de fora }
export async function preparar(d) {
  await iniciar(); if (!ok) return false; const ch = JSON.stringify([d.tema, !!d.seco, d.chefe, d.fora, d.eu, !!d.chao, d.pilotos.map(p => [p.look, p.vis, p.kit && [p.kit.m3d, p.kit.cor, p.kit.vis]])]); if (ch === chaveD && D) return true; limpar(); chaveD = ch;
  const t = TEMA[d.tema] || TEMA[0]; cena = new T.Scene(); P = palco(T, cena, 0, minha, { solDir: SOL_MUNDO, sol: t.solC, sombra: [0.36, 0.33, 0.48], ceuLuz: t.ceu, rebote: [0.12, 0.10, 0.10], ar: t.hor, arK: 0, hemi: [0xffffff, 0x888888, 1] });
  Object.assign(P.sol.shadow.camera, { left: -3.6, right: 3.6, top: 3.6, bottom: -3.6, near: 1, far: 30 }); P.sol.shadow.camera.updateProjectionMatrix(); P.sol.shadow.mapSize.set(1024, 1024); P.sol.shadow.normalBias = 0.03; P.sol.shadow.bias = -0.0008;
  let tx; if (d.chao) { tx = minha(new T.CanvasTexture(d.chao)); } else { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); for (let i = 0; i < 400; i++) { x.fillStyle = i % 2 ? t.par[0] : t.baixo; x.fillRect(hh(i, 1) * 64 - 6, hh(i, 2) * 64 - 6, 14, 14); } tx = minha(new T.CanvasTexture(c)); } tx.wrapS = tx.wrapT = 1002; tx.minFilter = T.LinearMipmapLinearFilter; tx.generateMipmaps = true;
  const v3 = h => ({ value: Vv(...cor(h)) }); U = { uTopo: v3(t.topo), uHor: v3(t.hor), uNuv: v3(t.nuv), uSom: v3(t.som), uBaixo: v3(t.baixo), uP0: v3(t.par[0]), uP1: v3(t.par[1]), uSolM: { value: Vv(...SOL_MUNDO).normalize() }, uPos: { value: Vv(0, 600, 0) }, uNoite: { value: t.noite || 0 }, uNev: { value: 0 }, uPar: { value: 0 }, uT: { value: 0 }, uBor: { value: 1 }, uChao: { value: tx }, uReal: { value: 0 }, uAgua: v3(d.tema === 2 ? '#1f6f86' : d.tema === 4 ? '#ff7420' : '#2a9a92'), uMarg: v3(d.tema === 2 ? '#e4f0f4' : d.tema === 4 ? '#5a2018' : '#e8c48a'), uMar: { value: 0 }, uSup: { value: 184 }, uOce: { value: d.tema === 0 ? 1 : 0 }, uLava: { value: d.tema === 4 ? 1 : 0 }, uG: { value: 0 }, uTinta: { value: P.tinta }, uInvP: { value: new T.Matrix4() }, uCamR: { value: new T.Matrix3() }, uR: { value: new T.Matrix3() } };
  const mf = minha(new T.ShaderMaterial({ uniforms: U, vertexShader: FUNDO_V, fragmentShader: FUNDO_F, depthTest: false, depthWrite: false })), pg = minha(new T.PlaneGeometry(2, 2)); fundo = new T.Mesh(pg, mf); fundo.frustumCulled = false; fundo.renderOrder = -10; cena.add(fundo);
  D = { ...d, t }; const L = []; for (const q of d.pilotos) L.push(await montarPiloto(q)); if (chaveD !== ch) return false; pilotos = L;
  if (d.fora) { fora = new T.Scene(); fundoF = fundo.clone(); fundoF.frustumCulled = false; fora.add(fundoF); await montarFora(d, t); }
  tUlt = null; ren.setSize(64, 128, false); for (const p of pilotos) p.g.visible = true; pintarDentro(pose('fala', 0.5), 0, 0, 64, 128); if (d.fora && naveK) { pintarFuga(0.6, 0, 64, 128); pintarAsa(3.2, 0, 64, 128); clar.length = fios.length = jatos.length = 0; } return true;   // compila os shaders já aqui, pra não engasgar na hora
}

// ---------- voo: inclinação da nave e altitude em cada instante de cada cena ----------
// a nave aponta pra +z; a câmera do painel olha pra -z. roda X positivo = nariz pra baixo
// Arquipélago: a perseguição é debaixo d'água. TCHBUM = instante do mergulho em que a nave entra no mar
const eMar = () => !!(D && D.tema === 0 && !D.seco), TCHBUM = 1.80;
const bump = (x, c, l) => Math.exp(-(((x - c) / l) ** 2));
function pose(modo, u) {   // u = segundos dentro do trecho
  let cai = 0, rola = 0, guina = 0, alt = 620, tr = 0.10, par = 0, vel = 150;
  if (modo === 'fala') { rola = Math.sin(u * 0.9) * 0.10; cai = Math.sin(u * 0.7 + 1) * 0.03; }
  else if (modo === 'mergulho') {
    rola = Math.sin(0) + Math.PI * 1.0 * ss(0.05, 0.72, u) + Math.PI * ss(0.95, 1.65, u) - 0.22 * bump(u, -0.02, 0.16); cai = 1.22 * ss(0.42, 1.05, u) - 1.36 * ss(1.72, 2.28, u) + 0.14 * ss(2.25, 2.6, u); guina = 0.5 * ss(0.4, 1.4, u);
    const k = ss(0.45, 2.30, u); alt = mix(620, 34, k ** 0.9); par = ss(1.2, 1.9, u); tr = 0.12 + 0.35 * ss(0.4, 1.2, u) + 0.9 * bump(u, 2.02, 0.28); vel = 170;
    if (eMar()) { alt = u < TCHBUM ? mix(620, 2, ss(0.45, TCHBUM + 0.12, u) ** 0.9) : 52 - 8 * ss(TCHBUM, 2.6, u); par = u < TCHBUM ? 0 : 1; tr += 1.1 * bump(u, TCHBUM + 0.06, 0.16); }
  } else if (modo === 'alivio') { alt = 46 + u * 3; rola = 0.30 * Math.exp(-u * 1.5) * Math.cos(u * 5) - 0.20 * ss(FALA2 - 0.55, FALA2, u); par = 1 - ss(0.2, 1.1, u) * 0.75; tr = 0.10 + 0.5 * Math.exp(-u * 2.4); cai = -0.05 - 0.30 * ss(FALA2 - 0.5, FALA2, u); vel = 200; }
  else if (modo === 'fuga') { alt = 44; vel = 120; tr = 0.2; }
  else if (modo === 'foguete') { alt = 40 + 190 * ss(0.1, FOGUETE, u) ** 1.4; tr = 0.4; vel = 200; cai = -1.2 * ss(0.05, 0.6, u); }
  else if (modo === 'subida') { cai = -1.17 + 1.13 * ss(2.0, 3.0, u); rola = -0.20 - 0.62 * bump(u, 0.9, 0.75) + 0.20 * ss(2, 3, u); alt = mix(205, 660, ss(-0.9, 2.9, u) ** 1.2); tr = 0.34 - 0.26 * ss(2.0, 2.9, u); vel = 190; }
  if (eMar() && modo === 'alivio') par = 1;
  if (eMar() && modo === 'mergulho' && u > TCHBUM - 0.4) return { cai, rola, guina, alt, tr, par, vel, nev: 1.35 * bump(u, TCHBUM + 0.04, 0.13) + 0.5 * bump(u, TCHBUM + 0.25, 0.2), sub: u >= TCHBUM };
  return { cai, rola, guina, alt, tr, par, vel, sub: eMar() && (modo === 'alivio' || modo === 'fuga'), nev: 1.0 * bump(alt, 335, 60) + 0.8 * bump(alt, 560, 26) * (modo === 'subida' || modo === 'mergulho' ? 1 : 0) };
}
const quat = p => new T.Quaternion().setFromEuler(new T.Euler(p.cai, p.guina, 0, 'YXZ')).multiply(new T.Quaternion().setFromAxisAngle(Vv(0, 0, 1), p.rola));
// a força que o piloto (e o penduricalho) sente, no referencial da nave: gravidade menos a aceleração do voo
function forca(modo, u) { const e = 0.05, V0 = 26, f = d => Vv(0, 0, 1).applyQuaternion(quat(pose(modo, Math.max(0, u + d)))).multiplyScalar(V0), a = f(e).sub(f(-e)).multiplyScalar(1 / (2 * e)); const g = Vv(0, -9.8, 0).sub(a).applyQuaternion(quat(pose(modo, u)).invert()); const l = g.length(); return l > 62 ? g.multiplyScalar(62 / l) : g; }
const tremor = (t, k, s) => [Math.sin(t * 61 + s) * 0.5 + Math.sin(t * 97 + s * 2) * 0.5, Math.sin(t * 73 + s * 3) * 0.6 + Math.sin(t * 113 + s) * 0.4].map(v => v * k);

function fisica(p, G, dt, tr, t, i) {
  const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; for (let s = 0; s < n; s++) { const tt = t + s * h, [jx, jy] = tremor(tt, tr * 16, i);
    for (const q of p.pend) { const ax = G.x + jx, ay = G.y + jy, az = G.z - jx * 0.6, L = 0.62; q.v.x += (ax / L - q.v.x * 1.5) * h; q.v.y += (ay / L - q.v.y * 1.5) * h; q.v.z += (az / L - q.v.z * 1.5) * h; q.p.addScaledVector(q.v, h).normalize(); const r = q.v.dot(q.p); q.v.addScaledVector(q.p, -r); if (q.p.y > 0.55) q.p.y = 0.55; q.vg += (-q.giro * 9 - q.vg * 0.9 + q.v.x * 5 + jx * 0.5) * h; q.giro += q.vg * h; }
    if (p.bib) { const b = p.bib; b.vx += (-b.x * 210 - b.vx * 5 + (G.z + jy) * 2.4) * h; b.vz += (-b.z * 210 - b.vz * 5 - (G.x + jx) * 2.4) * h; b.x += b.vx * h; b.z += b.vz * h; }
    const c = p.cab; c.vx += (-c.x * 120 - c.vx * 13 - (G.x + jx * 0.5) * 1.25) * h; c.vz += (-c.z * 120 - c.vz * 13 + (G.z) * 1.0) * h; c.vy += (-c.y * 150 - c.vy * 14 + (G.y + 9.8 + jy * 0.35) * 0.62) * h; c.x += c.vx * h; c.y += c.vy * h; c.z += c.vz * h; }
}
const lim = (v, m) => cl(v, -m, m), BAIXO = [0, -1, 0]; let qT = null;
function aplicar(p, t, u, falando, susto, i) {
  p.b.animar(t + i * 1.7, 0, [Math.sin(t * 0.6 + i) * 0.35, -0.05 + susto * 0.2]); const G = p.b.grupos, c = p.cab, fx = lim(c.x, 0.42), fz = lim(c.z, 0.30), fy = lim(c.y, 0.30);
  p.cx.rotation.set(fz * 0.45, 0, fx * 0.55); p.cx.position.set(-fx * 0.35, p.B[1] + fy * 0.22, p.B[2]); G.corpo.scale.y *= 1 + fy * 0.10;
  G.cabeca.rotation.z += fx * 0.75; G.cabeca.rotation.x += fz * 0.9 - fy * 0.55 + (falando ? Math.sin(t * 15) * 0.045 + Math.sin(t * 9.3) * 0.03 : 0); G.cabeca.rotation.y += -fx * 0.4; G.cabeca.position.y += fy * 0.10 + (falando ? Math.abs(Math.sin(t * 12)) * 0.03 : 0);
  if (G.pernaE) for (const [g, s, f] of [['pernaE', -1, 1.9], ['pernaD', 1, 2.3]]) if (G[g]) G[g].rotation.set(lim(-fy * 1.6, 0.5) + Math.sin(t * f) * 0.05, s * -0.05, lim(-fx * 0.5, 0.3));
  for (const g of ['olhos', 'olhos2']) if (G[g]) { G[g].scale.x = G[g].scale.z = 1; if (susto > 0) G[g].scale.y = Math.max(G[g].scale.y, 1) * (1 + 0.18 * susto); }
  for (const [g, s] of [['bracoE', -1], ['bracoD', 1]]) if (G[g]) { if (p.quad) { G[g].scale.set(1, 1, 1); G[g].rotation.set(Math.sin(t * 1.3 + s) * 0.04, 0, lim(-fx * 0.7, 0.4) + s * lim(fy * 0.9, 0.6)); } else G[g].rotation.set(p.tipo === 'morcego' ? 0 : -1.05, 0, p.tipo === 'morcego' ? 0 : s * -0.30 - fx * 0.2); }
  if (p.c.grupos.manche) p.c.grupos.manche.rotation.set(lim(-fy * 0.9 + c.vz * 0.02, 0.35), 0, lim(fx * 1.1, 0.4));
  segurar(p, G); if (p.tipo === 'gato') patada(p, t);
  if (!qT) qT = { q: new T.Quaternion(), a: Vv(...BAIXO) }; for (const q of p.pend) { q.o.quaternion.setFromUnitVectors(qT.a, q.p).multiply(new T.Quaternion().setFromAxisAngle(qT.a, q.giro)); }
  if (p.bib) { p.bib.o.rotation.set(lim(p.bib.x, 0.5), -0.25, lim(p.bib.z, 0.5)); if (p.bib.cab) p.bib.cab.rotation.set(lim(p.bib.x * 1.6 + Math.sin(t * 7) * 0.08, 0.6), 0, lim(p.bib.z * 1.6, 0.6)); }
}
// uma mão no manche: o braço direito do piloto aponta pro punho do manche e acompanha quando ele mexe (o passarinho usa a asa)
const MAO = { pessoa: [-0.33, -0.74, 0.24], alien: [-0.33, -0.74, 0.24], robo: [-0.33, -0.74, 0.24], morcego: [0.09, -0.34, 0.40], gato: [-0.30, -0.80, 0.32], caramelo: [-0.30, -0.80, 0.32], maltes: [-0.30, -0.80, 0.32], passaro: [-0.12, -0.74, -0.22] }; let hA = null, hB = null, hM = null;
function segurar(p, G) {
  const br = G.bracoE || G.asaE, mc = p.c.grupos.manche, d = MAO[p.tipo]; if (!br || !mc || !d) return; hA = hA || Vv(0, 0, 0); hB = hB || Vv(0, 0, 0); hM = hM || new T.Matrix4();
  mc.updateMatrix(); p.cx.updateMatrix(); hA.set(-0.05, 0.74, 0.02).applyMatrix4(mc.matrix).applyMatrix4(hM.copy(p.cx.matrix).invert()).sub(br.position); hB.set(...d); const L0 = hB.length(), L = hA.length(); br.quaternion.setFromUnitVectors(hB.normalize(), hA.normalize()); br.scale.setScalar(cl(L / L0, 0.8, p.tipo === 'morcego' ? 1.75 : 1.4));
}
// o gato não se aguenta: quando um penduricalho balança, ele se estica e dá umas patadinhas (e a patada empurra o penduricalho de verdade)
export const patadas = { n: 0 };   // conta as patadas, pro jogo tocar o barulhinho
const DIR0 = [[-0.30, -0.78, 0.28], [0.30, -0.78, 0.28]]; let vT = null, vD = null;
function patada(p, t) {
  if (!p.pend.length) return; if (!p.gat) p.gat = { t0: -9, q: null, k: 0, ult: -1 }; const A_ = p.gat, G = p.b.grupos;
  if (!A_.q && t - A_.t0 > 3.0) for (const q of p.pend) if (q.v.length() > 1.5) { A_.q = q; A_.t0 = t; A_.ult = -1; break; }
  const u = t - A_.t0, D_ = 1.75, k = A_.q ? ss(0, 0.22, u) * (1 - ss(D_ - 0.35, D_, u)) : 0; if (A_.q && u >= D_) { A_.q = null; A_.t0 = t; } if (k <= 0) return;
  const lado = A_.q.o.position.x < 0 ? 0 : 1, s = lado ? 1 : -1, br = G[lado ? 'bracoD' : 'bracoE'], fase = (u - 0.18) * 3.4, n = Math.floor(fase), f = fase - n, bate = u > 0.18 && u < D_ - 0.3 ? Math.sin(cl(f / 0.55, 0, 1) * Math.PI) : 0;
  if (bate > 0.9 && n !== A_.ult) { A_.ult = n; patadas.n++; A_.q.v.x += s * 4.6 * (n % 2 ? -1 : 1); A_.q.v.z -= 2.2; A_.q.vg += 9; }
  vT = vT || Vv(0, 0, 0); vD = vD || Vv(0, 0, 0); const px = A_.q.p; vT.set(s * (0.38 + bate * 0.10) + px.x * 0.25, 1.22 + bate * 0.30 + (px.y + 1) * 0.3, 0.72 + bate * 0.34).normalize(); vD.set(...DIR0[lado]).normalize(); br.quaternion.slerp(new T.Quaternion().setFromUnitVectors(vD, vT), k); br.scale.setScalar(1 + 0.30 * k + bate * 0.10 * k);
  p.cx.position.z += 0.34 * k; p.cx.rotation.x += 0.10 * k; p.cx.rotation.z -= s * 0.07 * k; G.cabeca.rotation.y += s * 0.42 * k; G.cabeca.rotation.x += -0.26 * k + bate * 0.05; for (const g of ['olhos', 'olhos2']) if (G[g]) G[g].scale.multiplyScalar(1 + 0.14 * k);
}
// luz: o sol é do mundo; na cabine ele corre pelo rosto conforme a nave gira. Embaixo a luz é a da paisagem, com sombras de prédio/rocha passando rápido
const vS = { a: null };
function iluminar(ps, q, t, pal, U_, pq) {
  const inv = q.clone().invert(), dir = (vS.a || (vS.a = Vv(0, 0, 0))).set(...SOL_MUNDO).normalize().applyQuaternion(inv); if (dir.z < 0.05 && pq === 'dentro') dir.z = dir.z * 0.35 + 0.05; dir.normalize();
  const bx = 1 - ss(60, 300, ps.alt), n1 = Math.sin(t * 21) * 0.5 + Math.sin(t * 34.7 + 1) * 0.5, passa = bx * ps.par * ss(-0.25, 0.35, n1), forte = mix(1.12, pal.solB, bx) * (1 - passa * 0.72) * (1 - ps.nev * 0.55);
  U_.uSolDir.value.copy(dir); U_.uSol.value.set(...pal.solC).multiplyScalar(forte); const am = 1 + ps.nev * 0.45 - bx * 0.12; U_.uCeu.value.set(...pal.ceu).multiplyScalar(am); U_.uSomb.value.set(0.36, 0.33, 0.48).multiplyScalar(am * (pal.noite ? 0.9 : 1));
  if (pal.noite && bx > 0.01) { const pst = bx * (0.5 + 0.5 * Math.sin(t * 17)) ** 3; U_.uSol.value.x += 0.62 * pst; U_.uSol.value.y += 0.36 * pst; U_.uSol.value.z += 0.10 * pst; } if (ps.sub) { const cz = 0.80 + 0.42 * Math.max(0, Math.sin(t * 3.1) * Math.sin(t * 5.3 + 1)) + 0.12 * Math.sin(t * 11); U_.uSol.value.set(0.70, 0.78, 0.66).multiplyScalar(cz); U_.uCeu.value.set(0.54, 0.68, 0.76); U_.uSomb.value.set(0.30, 0.42, 0.54); } return dir;
}
function mundo(ps, q, t, z, bor, x = 0, real = 0) { U.uPos.value.set(x, ps.alt, z); U.uMar.value = ps.sub ? 1 : 0; U.uReal.value = real; U.uNev.value = ps.nev; U.uPar.value = ps.par; U.uT.value = t % 100; U.uBor.value = bor; U.uR.value.setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(q)); U.uInvP.value.copy(cam.projectionMatrixInverse); U.uCamR.value.setFromMatrix4(cam.matrixWorld); }
let zAc = 0;
let ABRE = 1.2;   // quanto a câmera da cabine abre pra mostrar o entorno (1 = enquadramento antigo)
function pintarDentro(ps, t, i, w, h, x = 0, y = 0, baixo = 0) {
  const asp = w / h, fv = Math.max(2 * Math.atan(1.62 / 3.6), 2 * Math.atan(1.42 / 3.6 / asp)) * 57.2958, q = quat(ps), [jx, jy] = tremor(t, ps.tr * 0.020, i), p = pilotos[i];
  cam.fov = asp > 0.8 ? fv * 1.10 : fv; cam.aspect = asp; cam.near = 0.1; cam.far = 60; cam.up.set(0, 1, 0); cam.position.set(jx, 2.62 + jy, 3.55); cam.fov = 2 * Math.atan(Math.tan(cam.fov / 114.5916) * (baixo ? 1 : ABRE)) * 57.2958; cam.fov *= 1 + baixo * 0.6; cam.lookAt(jx * 0.4, (asp > 0.8 ? 2.16 : 2.30) - baixo, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  pilotos.forEach((o, k) => { o.g.visible = k === i; }); mundo(ps, q, t, zAc, 1); const d = iluminar(ps, q, t, D.t, P.U, 'dentro'); P.U.uReb.value.set(p.luz[0] * 0.16, p.luz[1] * 0.13, p.luz[2] * 0.13); P.sol.target.position.set(0, 1.9, 0); P.sol.position.copy(d).multiplyScalar(12).add(P.sol.target.position);
  ren.setViewport(x, y, w, h); ren.setScissor(x, y, w, h); ren.setScissorTest(true); ren.clear(); ren.render(cena, cam); ren.setScissorTest(false);
}

// ---------- cenas de fora: a passagem apertada e a câmera na asa ----------
async function montarFora(d, t) {
  const eu = d.pilotos[d.eu || 0], hemi = new T.HemisphereLight(0xffffff, 0x6a6a80, t.noite ? 1.5 : 1.9), sol = new T.DirectionalLight(t.noite ? 0xbcc8ff : 0xfff0d8, t.noite ? 1.6 : 2.7); fora.add(hemi, sol, sol.target); fora.userData = { hemi, sol, hF: hemi.intensity, sF: sol.intensity };
  naveK = N3.clonar((eu.kit && eu.kit.m3d) || 'jatoa') || N3.clonar('jatoa'); const eixo = new T.Group(), g = new T.Group(); g.add(eixo); fora.add(g); eixo.rotation.y = Math.PI; eixo.add(naveK.raiz); naveK.raiz.position.set(0, 0, 0); naveK.raiz.rotation.set(0, 0, 0); naveK.raiz.scale.setScalar(1); naveK.g = g;
  // cabine da nave: some o vidro pintado e entra uma bolha transparente com o piloto dentro
  naveK.raiz.updateMatrixWorld(true); const cx = new T.Box3(), v = Vv(0, 0, 0), inv = g.matrixWorld.clone().invert(); naveK.raiz.traverse(o => { if (o.isMesh && /^Vidro/.test(o.material.name)) { const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i++) cx.expandByPoint(v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv)); o.userData.vidro = true; } });
  if (cx.isEmpty()) cx.set(Vv(-.4, .3, .5), Vv(.4, .9, 2)); const ce = cx.getCenter(Vv(0, 0, 0)), r = 0.72, drone = cx.max.y - cx.min.y < 0.3; const yb = drone ? 0.25 : cx.min.y + 0.05, zb = drone ? 0.2 : ce.z; naveK.cab = [0, yb, zb];
  const pal = palcoFora(t), L = doLook(eu.look), quad = ['maltes', 'caramelo', 'gato'].includes(L.tipo), J = await ler(L.tipo + (quad ? '_s' : '')), b = criarBoneco(T, J, pal, minha, L.cores, 1.1, L.modelo), s = 0.60; mini = { b, pal, quad }; const m = new T.Group(); m.add(b.raiz); m.scale.setScalar(s); const cy = quad ? 1.97 : L.tipo === 'morcego' ? 2.2 : 2.38; m.position.set(0, yb + 0.52 - cy * s, zb - (quad ? 0.78 * s : 0)); if (quad) for (const k in b.grupos) if (!['cabeca', 'olhos', 'orelhaE', 'orelhaD'].includes(k)) b.grupos[k].visible = false; g.add(m); mini.g = m;
  const vid = minha(new T.MeshStandardMaterial({ color: 0xbfe6f4, transparent: true, opacity: 0.20, roughness: 0.08, metalness: 0.3, depthWrite: false })), bo = new T.Mesh(minha(new T.SphereGeometry(1, 20, 12, 0, 6.2832, 0, 1.75)), vid); bo.scale.set(r, 1.18, 1.25); bo.position.set(0, yb, zb); bo.renderOrder = 5; g.add(bo);
  const aro = minha(new T.MeshStandardMaterial({ color: 0x3a4058, roughness: 0.5, metalness: 0.4 })), an = new T.Mesh(minha(new T.TorusGeometry(1, 0.055, 6, 28)), aro); an.rotation.x = Math.PI / 2; an.scale.set(r * 1.03, 1.29, 1); an.position.set(0, yb + 0.05, zb); g.add(an); const ar2 = new T.Mesh(minha(new T.TorusGeometry(1, 0.04, 6, 20, Math.PI)), aro); ar2.scale.set(r * 1.01, 1.17, 1); ar2.position.set(0, yb, zb + 0.42); g.add(ar2);
  recife = null; if (d.tema === 0 && !d.seco) { recife = cenaDeSaida(T, minha, vao); fora.add(recife.g); ap = { g: new T.Group() }; } else ap = montarAperto(d.tema, t, pal); massa = criarMassa(T, d.tema, U, minha); fora.add(massa); montarChefe(d.chefe); if (recife) { recife.molhar(naveK.raiz); if (chefe) { recife.molhar(chefe.K.raiz); chefe.gomos.forEach(q => recife.molhar(q.K.raiz)); } }
  const fa = new T.InstancedMesh(minha(new T.IcosahedronGeometry(1, 0)), minha(new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })), 160), po = new T.InstancedMesh(minha(new T.IcosahedronGeometry(1, 0)), minha(new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true })), 90); for (const m2 of [fa, po]) { m2.frustumCulled = false; m2.setColorAt(0, new T.Color(1, 1, 1)); m2.count = 0; fora.add(m2); minha({ dispose: () => m2.dispose() }); } ap.fa = fa; ap.po = po;
}
let pF = null; function palcoFora(t) { pF = palco(T, fora, 0, minha, { solDir: SOL_MUNDO, sol: t.solC, sombra: [0.34, 0.31, 0.46], ceuLuz: t.ceu, rebote: t.lava ? [0.62, 0.20, 0.06] : [0.14, 0.10, 0.08], ar: t.hor, arK: 0, hemi: [0xffffff, 0x888888, 0.01], solForca: 0.01 }); Object.assign(pF.sol.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 140 }); pF.sol.shadow.camera.updateProjectionMatrix(); pF.sol.shadow.mapSize.set(1024, 1024); pF.sol.shadow.normalBias = 0.15; return pF; }
// corredor que vai fechando até caber só a nave de lado, e abre de novo
const vao = z => mix(mix(15, 2.7, ss(10, 46, z)), 17, ss(108, 128, z));
function montarAperto(tema, t, pal) {
  const M = Malha(), g = new T.Group(), jan = [], cid = tema === 3 || tema == null, r = (a, b) => hh(a, b, 91); const C0 = cor(t.par[0]), C1 = cor(t.par[1]);
  if (!cid) { const gelo = tema === 2, tp = gelo ? GELO : ROCHA, a = gelo ? cor('#6fb4cc') : C0, b = gelo ? cor('#cdeaf2') : C1; let k = 0; for (let z = -146; z < 190; z += 7) for (const s of [-1, 1]) for (let y = -26, j = 0; y < 34; j++) { const h = 9 + r(k, 1) * 9, rx = 9 + r(k, 2) * 4, x = s * (vao(z) + rx * 0.90 + (j % 2) * 0.5 + r(k, 3) * (z > 40 && z < 110 ? 0.9 : 3)); M.pedra({ x, z: z + (r(k, 4) - 0.5) * 3, y0: y, y1: y + h, rx, rz: 5.6, n: 7, c: mixC(a, b, r(k, 5)), cb: mixC(a, b, r(k, 5) * 0.6), topo: mixC(b, [1, 1, 1], gelo ? 0.5 : 0.12), tipo: tp, bis: 0.9, jit: 0.16, sem: k * 3 + 1, ao0: 0.55 }); y += h - 1; k++; }
    for (const [z, y, x, rx, h] of [[64, 9, 0.4, 7, 7], [86, -17, -0.5, 7, 8], [100, 10, 0.2, 8, 6]]) M.pedra({ x, z, y0: y, y1: y + h, rx, rz: 4, n: 8, c: mixC(a, b, 0.5), topo: b, tipo: tp, bis: 1, jit: 0.2, sem: z, ao0: 0.7 });
  } else { let k = 0; const caixa = (x0, x1, y0, y1, z0, z1, c) => { const Q = (a, b, c_, d, n) => M.quad(a, b, c_, d, c, c, c, c, MACIO, [0.6, 0.6, 1, 1], hh(k++, 2), 0, n); Q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]); Q([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0]); Q([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1]); Q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]); Q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]); };
    const PA = ['#3a2f3c', '#2f3550', '#44352f', '#2c4048', '#3c3852'].map(cor); for (const s of [-1, 1]) for (let z = -170, i = 0; z < 190; i++) { const L = 15 + r(i, s + 5) * 9, zc = z + L / 2, x = s * vao(zc), al = 20 + r(i, s + 9) * 26, c = PA[Math.floor(r(i, s + 3) * 5)]; caixa(Math.min(x, x + s * 16), Math.max(x, x + s * 16), -34, al, z, z + L - 0.5, c); caixa(Math.min(x - s * 0.3, x + s * 16.2), Math.max(x - s * 0.3, x + s * 16.2), al, al + 0.9, z - 0.2, z + L - 0.3, c.map(v => v * 0.5));
        for (let y = -32; y < al - 2.5; y += 3.3) { caixa(Math.min(x - s * 0.14, x), Math.max(x - s * 0.14, x), y - 0.35, y - 0.1, z, z + L - 0.5, mixC(c, [1, 1, 1], 0.08)); for (let w = z + 1.2; w < z + L - 2; w += 2.5) jan.push([x - s * 0.03, y + 1.2, w + 0.6, s, r(Math.round(w * 7), Math.round(y * 3) + s)]); } z += L; }
    // andaimes, passarela e cabos atravessando o vão
    for (const [z, y] of [[60, 8.5], [83, -9.5], [101, 9.5]]) { caixa(-5, 5, y, y + 0.7, z, z + 2.2, cor('#b06a2c')); caixa(-5, 5, y + 1.8, y + 2.0, z, z + 0.25, cor('#e0b040')); for (let x = -4; x <= 4; x += 2) caixa(x, x + 0.18, y + 0.7, y + 1.9, z, z + 0.2, cor('#e0b040')); }
    for (const z of [54, 72, 94]) for (const y of [6.3 + hh(z, 1) * 3, -7 - hh(z, 2) * 3]) caixa(-6, 6, y, y + 0.09, z, z + 0.09, cor('#14121c')); }
  g.add(pal.malha(M)); if (jan.length) { const m = new T.InstancedMesh(minha(new T.PlaneGeometry(1.5, 1.9)), minha(new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })), jan.length), o = new T.Object3D(), c = new T.Color(); jan.forEach(([x, y, z, s, q], i) => { o.position.set(x - s * 0.02, y, z); o.rotation.y = -s * Math.PI / 2; o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (q > 0.66) c.set(q > 0.93 ? '#8fd8e8' : q > 0.8 ? '#ffd48a' : '#d99a54'); else c.set('#151a2e'); m.setColorAt(i, c); }); m.frustumCulled = false; g.add(m); minha({ dispose: () => m.dispose() }); }
  fora.add(g); return { g };
}
let pedC = null, oT = null, cT = null; const por = (m, x, y, z, s, r, g, b, e = 0) => { if (m.count >= m.instanceMatrix.count) return; oT = oT || new T.Object3D(); cT = cT || new T.Color(); oT.position.set(x, y, z); oT.rotation.set(e, e * 1.7, 0); oT.scale.set(s, s, s); oT.updateMatrix(); m.setMatrixAt(m.count, oT.matrix); m.setColorAt(m.count, cT.setRGB(r, g, b)); m.count++; }, fechar = m => { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; };
function vestirNave(t) { const k = D.pilotos[D.eu || 0].kit || {}; N3.ajustarClone(naveK, { ...(k.vis || {}), cor: k.cor, cor2: k.cor2, tempo: t, piso: D.t.noite ? 0.26 : 0.10 }); naveK.raiz.traverse(o => { if (o.userData.vidro) o.visible = false; }); mini.b.animar(t); }
function renderFora(w, h, d) { const F = fora.userData; F.sol.position.copy(d).multiplyScalar(60).add(naveK.g.position); F.sol.target.position.copy(naveK.g.position); if (recife && recife.g.visible) { cam.updateMatrixWorld(); recife.ver(cam); } ren.setViewport(0, 0, w, h); ren.clear(); ren.render(fora, cam); }
function chamas(t, q0) { const a = Vv(0, 0, 0); if (recife && recife.g.visible) { for (const b of naveK.bocais) { b.getWorldPosition(a); const f = Vv(0, 0, -1).applyQuaternion(q0); clarao(a.x + f.x * 0.3, a.y + f.y * 0.3, a.z + f.z * 0.3, b.scale.x * 1.5, '#7feaff', 0.55); bolhasEm(7, 8 + b.id % 5, t, 2.2, (i, v, r) => [a.x + f.x * v * 9 + (r(1) - 0.5) * v * 1.4, a.y + f.y * v * 9 + (r(2) - 0.5) * v * 1.4 + v * v * 1.5, a.z + f.z * v * 9, (0.05 + r(3) * 0.16) * (0.6 + v), 0.8 * (1 - v)]); } return; } const dia = (((D.pilotos[D.eu || 0].kit || {}).vis) || {}).rastro; for (const b of naveK.bocais) { b.getWorldPosition(a); const f = Vv(0, 0, -1).applyQuaternion(q0); if (LZ.temDiamantes(dia)) { const p = q => { const v = q.clone().project(cam); return v.z > 1 ? null : [v.x * 0.5 + 0.5, 0.5 - v.y * 0.5]; }, A_ = p(a), B_ = p(a.clone().addScaledVector(f, 3 + b.scale.x * 7)); if (A_ && B_) jatos.push([A_, B_, b.scale.x * 0.95 / (2 * a.distanceTo(cam.position) * Math.tan(cam.fov * Math.PI / 360)), dia, t]); } for (let i = 0; i < 6; i++) { const u = i / 6, s = b.scale.x * (0.42 - u * 0.30) * (0.9 + 0.2 * Math.sin(t * 50 + i)); por(ap.fa, a.x + f.x * u * 2.6, a.y + f.y * u * 2.6, a.z + f.z * u * 2.6, Math.max(0.03, s * 0.8), 1, 0.92 - u * 0.5, 0.65 - u * 0.55); } } }
// debaixo d'água nada solta fogo: bolhas (anéis claros em 2D) no lugar das faíscas, e nuvem de areia
function bolhasEm(n, sem, t, vel, f) { for (let i = 0; i < n; i++) { const v = (t * vel + hh(i, sem)) % 1, c = Math.floor(t * vel + hh(i, sem)), q = f(i, v, k => hh(i * 7 + k, c, sem)); if (q) clarao(q[0], q[1], q[2], q[3], '#d8fbff', q[4], 1); } }
function raspaMar(t, u, x, y, z) {
  bolhasEm(34, 5, t, 1.1, (i, v, r) => [x + (r(1) - 0.5) * 3 + (r(2) - 0.5) * v * 5, y + (r(3) - 0.5) * 2 + v * v * 6, z - 5 - v * 24, (0.10 + r(4) * r(4) * 0.5) * (0.5 + v), 0.75 * (1 - v)]);
  if (z > 40 && z < 116) bolhasEm(40, 6, t, u > 1.05 && u < 2.35 ? 1.4 : 2.6, (i, v, r) => { const s = i % 2 ? 1 : -1; return [x + s * (vao(z) - 0.2 - v * r(5) * 2.4), y + (r(2) - 0.5) * 3.4 + v * 5, z - 1 - v * 8, 0.08 + r(4) * 0.30, 0.9 * (1 - v)]; });
  if (z > 50) for (let i = 0; i < 46; i++) { const v = (t * 0.8 + hh(i, 11)) % 1, s = i % 2 ? 1 : -1, z0 = Math.min(z, 124) - 3 - hh(i, 13) * 16, C_ = [[1, .56, .48], [.95, .76, .42], [.72, .52, .92], [.86, .82, .66]][i % 4]; por(ap.po, s * (vao(z0) - 0.5 - v * 1.4), (hh(i, 12) - 0.5) * 14 - v * 3, z0, (0.08 + hh(i, 14) ** 2 * 0.34) * (1 - v * 0.5), ...C_, i + t * 2); }
}
// a passagem apertada: 3 tomadas (atrás da nave, de frente em câmera lenta, e do lado de fora quando ela escapa)
function pintarAperto(u, t, w, h) {
  const z = u < 1.05 ? mix(-26, 34, (u / 1.05) ** 0.92) : u < 2.35 ? mix(50, 88, (u - 1.05) / 1.30) : mix(96, 186, (u - 2.35) / 0.95), rola = Math.PI / 2 * ss(12, 42, z) * (1 - ss(112, 128, z)) + Math.sin(t * 9) * 0.03, x = 0.35 * Math.sin(z * 0.13) * (1 - ss(108, 125, z)), y = 0.6 * Math.sin(z * 0.09), sub = -0.10 * ss(118, 140, z);
  const g = naveK.g; g.position.set(x, y, z); g.quaternion.setFromEuler(new T.Euler(sub, 0, rola, 'YXZ')); ap.g.visible = true; cam.aspect = w / h; cam.near = 0.3; cam.far = 1500; cam.up.set(0, 1, 0); const j = tremor(t, 0.05 + 0.12 * ss(30, 50, z), 3);
  if (u < 1.05) { cam.fov = 74; cam.position.set(1.8 + j[0], 3.6 + j[1], z - 12.5); cam.lookAt(x * 0.5, 0.6, z + 14); } else if (u < 2.35) { const k = (u - 1.05) / 1.3; cam.fov = 66; cam.position.set(mix(0.9, -0.7, k) + j[0], mix(-4.6, -1.2, k) + j[1], z + mix(13.5, 10.0, k)); cam.lookAt(x, y + 0.4, z); } else { const k = (u - 2.35) / 0.95; cam.fov = 62; cam.position.set(6.4, 2.2, 142); const q = Vv(x, y, Math.min(z, 176)); cam.lookAt(q.x * 0.6, q.y + 0.2, k < 0.62 ? q.z : mix(q.z, 176, k)); }
  cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const ps = { alt: 44, nev: 0, par: 0, sub: eMar() }, q0 = new T.Quaternion(); chao(null, 44); mundo({ ...ps, alt: 44 + cam.position.y }, q0, t, cam.position.z, 0.35, cam.position.x, 1); { const k = ss(2.35, 3.3, u); porChefe(t, [0, 5 + 46 * k * k, 214 + 95 * k], -0.7 * k); } const d = iluminar({ alt: 60, nev: 0, par: 0.25, sub: eMar() }, q0, t, D.t, pF.U, 'fora'), F = fora.userData; F.sol.intensity = F.sF * 0.8; F.hemi.intensity = F.hF; pF.sol.target.position.set(0, 0, z + 6); pF.sol.position.copy(d).multiplyScalar(70).add(pF.sol.target.position);
  vestirNave(t); ap.fa.count = ap.po.count = 0; g.updateMatrixWorld(true); chamas(t, g.quaternion);
  if (eMar()) { raspaMar(t, u, x, y, z); fechar(ap.fa); fechar(ap.po); renderFora(w, h, d); return; }
  if (z > 44 && z < 112) for (let i = 0; i < 70; i++) { const v = (t * (u < 2.35 && u > 1.05 ? 1.6 : 3.2) + hh(i, 1)) % 1, s = i % 2 ? 1 : -1, c = Math.floor(t * 1.6 + hh(i, 1)), y0 = (hh(i, c, 2) - 0.5) * 3; por(ap.fa, x + s * (vao(z) - 0.15 - v * hh(i, 5) * 2.2), y + y0 + (hh(i, c, 3) - 0.35) * v * 5, z - 1 - v * 9, 0.075 * (1 - v) + 0.015, 1, 0.80 - v * 0.4, 0.35 - v * 0.3); }   // faíscas raspando
  if (z > 50) for (let i = 0; i < 60; i++) { const v = (t * 0.9 + hh(i, 11)) % 1, s = i % 2 ? 1 : -1, z0 = Math.min(z, 124) - 3 - hh(i, 13) * 16, big = z > 112 ? 1.9 : 1, cz = 0.75 + hh(i, 4) * 0.4, pc = pedC || (pedC = cor(D.t.par[1])); por(ap.po, s * (vao(z0) - 0.5 - v * 1.4) * (z > 118 ? 0.6 : 1), (hh(i, 12) - 0.5) * 14 - v * 5, z0 + (z > 112 ? v * 14 : 0), (0.10 + hh(i, 14) ** 2 * 0.42) * big * (1 - v * 0.55), pc[0] * cz + 0.05, pc[1] * cz + 0.05, pc[2] * cz + 0.05, i + t * 3); }
  fechar(ap.fa); fechar(ap.po); renderFora(w, h, d);
}
// ---------- o mundo de verdade em volta das cenas de fora ----------
// q = inclinação da nave (quando a câmera está presa nela, é o mundo que gira); alt = altura da nave; z = quanto ela já andou
function chao(q, alt, z = 0, seco = false) {
  if (recife) { recife.g.visible = !seco; recife.g.position.set(0, -alt, 0); recife.U.uG.value = seco ? -1e4 : -alt; recife.U.uT.value = U.uT.value; recife.U.uSeco.value = seco ? 1 : 0; massa.visible = seco; if (!seco) return; }
  massa.visible = true; if (q) { const i = q.clone().invert(); massa.quaternion.copy(i); massa.position.set(0, -alt, -z).applyQuaternion(i); } else { massa.quaternion.identity(); massa.position.set(0, -alt, -z); } }
// chefão das cenas de fora: LARG = largura (a nave tem uns 9)
const LARG_CH = { fortaleza: 25, tufao: 19, serpente: 11, mae: 28 }, COR_CH = { fortaleza: '#ffab4a', tufao: '#5fe4ff', serpente: '#5fe4ff', mae: '#c77dff' }, NG = 9;
function montarChefe(tipo) {
  chefe = null; tipo = tipo || 'fortaleza'; const K = N3.clonar('c_' + (tipo === 'serpente' ? 'serp_cabeca' : tipo)); if (!K) return; const peca = (K_, larg) => { const g = new T.Group(), e = new T.Group(); e.rotation.y = Math.PI; e.add(K_.raiz); K_.raiz.position.set(0, 0, 0); K_.raiz.rotation.set(0, 0, 0); K_.raiz.scale.setScalar(larg / (K_.larg || 10)); g.add(e); g.visible = false; fora.add(g); return { K: K_, g }; };
  chefe = { tipo, ...peca(K, LARG_CH[tipo]), gomos: [] }; if (tipo === 'serpente') for (let i = 0; i < NG; i++) { const k = N3.clonar('c_serp_gomo'); if (!k) break; chefe.gomos.push(peca(k, 8.2 - i * 0.25)); }
}
// põe o chefão em p (null = escondido); pit = nariz (negativo = pra cima); gira = rotação do mundo (câmera na asa); rastro(i) = posição do gomo i
function porChefe(t, p, pit = 0, gira = null, rastro = null, est = [1, 1, 1], rola = 0) {
  if (!chefe) return; pit *= { fortaleza: 0.6, tufao: 0.45, serpente: 1, mae: 0.5 }[chefe.tipo]; chefe.g.visible = !!p; for (const g of chefe.gomos) g.g.visible = !!p; if (!p) return; const e = new T.Quaternion().setFromEuler(new T.Euler(pit, 0, rola, 'YXZ')); chefe.g.position.set(...p); chefe.g.quaternion.copy(e); if (gira) chefe.g.quaternion.premultiply(gira); chefe.g.scale.set(...est);
  N3.ajustarClone(chefe.K, { tempo: t, giro: -t * 0.8, piso: D.t.noite ? 0.24 : 0.12, ocultar: chefe.tipo === 'mae' ? ['Nucleo'] : undefined });
  chefe.gomos.forEach((g, i) => { let q; if (rastro) q = rastro(i + 1); else { const o = Vv(Math.sin(t * 3 - i * 0.7) * 1.6, Math.sin(t * 2.4 - i * 0.6) * 1.0, 0).add(Vv(0, 0, -(8 + i * 5.6)).applyQuaternion(e)); if (gira) o.applyQuaternion(gira); q = [p[0] + o.x, p[1] + o.y, p[2] + o.z]; } g.g.position.set(...q); g.g.quaternion.copy(chefe.g.quaternion); N3.ajustarClone(g.K, { tempo: t, piso: D.t.noite ? 0.24 : 0.12 }); });
}
// clarões desenhados por cima, em 2D: [x, y, z, raio, cor, força, anel]
const clarao = (x, y, z, r, c, a, anel = 0) => { if (a <= 0.01) return; const v = Vv(x, y, z).project(cam); if (v.z > 1) return; const px = Vv(x, y, z).distanceTo(cam.position); clar.push([v.x * 0.5 + 0.5, 0.5 - v.y * 0.5, r / (2 * px * Math.tan(cam.fov * Math.PI / 360)), c, a, anel]); };
// fio contínuo (vapor da asa, fogo do motor): pts = [[x, y, z, grossura, força]]
const fio = (pts, c, add = false) => fios.push([pts.map(([x, y, z, l, a]) => { const v = Vv(x, y, z), px = v.distanceTo(cam.position); v.project(cam); return v.z > 1 ? null : [v.x * 0.5 + 0.5, 0.5 - v.y * 0.5, l / (2 * px * Math.tan(cam.fov * Math.PI / 360)), a]; }), c, add]);
function pintarClaroes(ctx, W, H) {
  const ga = ctx.globalAlpha; ctx.save(); ctx.lineCap = 'butt';
  for (const [L, c, add] of fios) { ctx.globalCompositeOperation = add ? 'lighter' : 'source-over'; ctx.strokeStyle = c; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i]; if (!a || !b) continue; ctx.globalAlpha = ga * b[3]; ctx.lineWidth = Math.max(0.3, b[2] * H); ctx.beginPath(); ctx.moveTo(a[0] * W, a[1] * H); ctx.lineTo(b[0] * W, b[1] * H); ctx.stroke(); } }
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, r0, c, a, anel] of clar) { const r = Math.max(1, r0 * H); ctx.globalAlpha = ga * Math.min(1, a); if (anel) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(0.6, r * 0.07); ctx.beginPath(); ctx.ellipse(x * W, y * H, r, r * anel, 0, 0, 7); ctx.stroke(); } else { const g = ctx.createRadialGradient(x * W, y * H, 0, x * W, y * H, r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.22, c); g.addColorStop(1, c + '00'); ctx.fillStyle = g; ctx.fillRect(x * W - r, y * H - r, r * 2, r * 2); } }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = ga; for (const [a, b, l, tipo, t] of jatos) LZ.diamantes(ctx, [a[0] * W, a[1] * H], [b[0] * W, b[1] * H], Math.max(1, l * H), tipo, t);
  ctx.restore();
}
function luzFora(t, alvo, par = 0.12, q0 = new T.Quaternion(), ps = { alt: 200, nev: 0, par }) { const d = iluminar(ps, q0, t, D.t, pF.U, 'fora'), F = fora.userData; F.sol.intensity = F.sF * 0.9; F.hemi.intensity = F.hF; pF.sol.target.position.set(...alvo); pF.sol.position.copy(d).multiplyScalar(70).add(pF.sol.target.position); return d; }

// a fuga: o chefão não cabe no aperto. Fortaleza, Tufão e Serpente sobem e passam POR CIMA; a Nave-Mãe dá um salto quântico. Depois descem do outro lado, e a sua nave encara o vão.
const CORTE = 1.45;
function viaChefe(u) {   // caminho por cima dos prédios
  if (u < CORTE) { const k = ss(0.30, CORTE, u); return [Math.sin(u * 2.4) * 1.5 * (1 - k), 3 + 74 * k ** 1.5, -66 + 46 * u + 22 * u * u * 0.5]; }
  const v = (u - CORTE) / (FUGA - CORTE); return [0, 56 + 15 * Math.sin(Math.min(1, v * 1.5) * Math.PI) - 52 * ss(0.50, 0.97, v), mix(-4, 172, v ** 0.94)];
}
function pintarFuga(u, t, w, h) {
  const g = naveK.g, B = u >= CORTE, salto = chefe && chefe.tipo === 'mae', zN = -112 + 38 * u + (B ? 6 : 0), yN = 1.2 * Math.sin(u * 1.9), rN = Math.sin(u * 2.3) * 0.16; g.position.set(Math.sin(u * 1.4) * 1.2, yN, zN); g.quaternion.setFromEuler(new T.Euler(0, 0, rN, 'YXZ')); ap.g.visible = true;
  const j = tremor(t, B ? 0.05 : 0.10, 4); cam.aspect = w / h; cam.near = 0.4; cam.far = 1500; cam.up.set(0, 1, 0); ap.fa.count = ap.po.count = 0;
  let p = viaChefe(u), pit = 0, est = [1, 1, 1], luzes = null;
  if (salto) {
    if (!B) { const c = ss(0.15, 0.95, u), some = ss(0.98, 1.16, u); p = [Math.sin(u * 2) * 1.5 * (1 - c), 9 + 3 * c + (Math.random() - 0.5) * 0.5 * c, -62 + 34 * u]; est = [1 - 0.96 * some, 1 + 5 * some, 1 - 0.96 * some]; luzes = [c, some, 0]; if (some >= 1) p = null; }
    else { const v = (u - CORTE) / (FUGA - CORTE), vem = ss(0.20, 0.31, v); p = vem > 0 ? [0, 60 - 54 * ss(0.42, 0.98, v), 132 + 40 * ss(0.4, 1, v)] : null; est = [0.04 + 0.96 * vem, 1 + 5 * (1 - vem), 0.04 + 0.96 * vem]; luzes = [0, 0, v]; }
  } else { const e = 0.03, a = viaChefe(Math.max(B ? CORTE : 0, u - e)), b = viaChefe(Math.min(B ? FUGA : CORTE - 0.001, u + e)); pit = -Math.atan2(b[1] - a[1], Math.max(1e-3, b[2] - a[2])); }
  if (!B) { cam.fov = 72; const q = p || [0, 12, -20], k = salto ? 0.35 : ss(0.3, 1.3, u) * 0.80; cam.position.set(3.4 + j[0], 3.2 + j[1], zN - 16); cam.lookAt(1.2, mix(3.5, Math.min(q[1], 62) * 0.72, k), zN + 34); }
  else { const v = (u - CORTE) / (FUGA - CORTE), q = salto ? [0, 40, 60 + 74 * ss(0, 0.3, v)] : p; cam.fov = 60; if (eMar()) cam.position.set(20 - 8 * v + j[0], 78 - 8 * v + j[1], -92 + 30 * v); else cam.position.set(24 - 10 * v + j[0], 104 - 10 * v + j[1], -118 + 26 * v); cam.lookAt(0, mix(4, q[1], 0.42), mix(zN, q[2], 0.55)); }
  cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const q0 = new T.Quaternion(); chao(null, 44); mundo({ alt: 44 + cam.position.y, nev: 0, par: 0, sub: eMar() }, q0, t, cam.position.z, 0.35, cam.position.x, 1);
  const d = luzFora(t, B ? [0, 20, p ? p[2] - 10 : 90] : [0, 0, zN + 18], 0.12, undefined, { alt: 200, nev: 0, par: 0.12, sub: eMar() }); porChefe(t, p, pit, null, chefe && chefe.tipo === 'serpente' ? i => { const a = u - i * 0.072, b = viaChefe(B ? Math.max(CORTE, a) : Math.max(0, a)); if (B && a < CORTE) b[2] -= (CORTE - a) * 115; if (!B && a < 0) b[2] += a * 60; return [b[0] + Math.sin(t * 4 - i * 0.8) * 1.4, b[1], b[2]]; } : null, est, Math.sin(u * 3) * 0.05);
  vestirNave(t); g.updateMatrixWorld(true); chamas(t, g.quaternion);
  const c = eMar() && !salto ? '#7feaff' : COR_CH[(chefe || {}).tipo] || '#ffab4a'; if (eMar() && p) bolhasEm(26, 12, t, 0.9, (i, v, r) => [p[0] + (r(1) - 0.5) * 20, p[1] + (r(2) - 0.5) * 7 + v * v * 12, p[2] - 8 - v * 34, (0.3 + r(3) * r(3) * 1.6) * (0.5 + v), 0.7 * (1 - v)]);
  if (p && !salto) { clarao(p[0], p[1] - 2, p[2] - 7, 9, c, 0.26 + 0.06 * Math.sin(t * 40)); if (!B && !eMar()) for (let i = 0; i < 26; i++) { const v = (t * 1.5 + hh(i, 41)) % 1, a = viaChefe(Math.max(0, u - v * 0.35)); if (u > 0.35) por(ap.po, a[0] + (hh(i, 42) - 0.5) * 12, a[1] - 3 - v * 12, a[2] - v * 6, (0.5 + v * 1.7) * (1 - v), 0.72, 0.72, 0.80, i); } }
  if (salto && luzes) { const [cg, some, v] = luzes; if (!B) { const q = [0, 12, -62 + 34 * Math.min(u, 1.1)]; if (some < 1) { for (let i = 0; i < 3; i++) { const f = (u * 1.9 + i / 3) % 1; clarao(q[0], q[1], q[2], 34 * (1 - f) + 4, c, cg * f * 0.9, 0.34); } clarao(q[0], q[1], q[2], 10 + 16 * cg, c, cg * 0.75); } const e = u - 1.10; if (e > 0) { clarao(q[0], q[1], q[2], 40 * (1 - e * 1.6), c, 1.1 - e * 3.2); clarao(q[0], q[1], q[2], 8 + e * 190, '#e6c8ff', 0.9 - e * 2.6, 0.32); } for (let i = 0; i < 40 * cg; i++) { const f = (t * 1.6 + hh(i, 51)) % 1, a = hh(i, 52) * 6.28, r = 30 * (1 - f) + 3; if (some < 1) por(ap.fa, q[0] + Math.cos(a) * r, q[1] + (hh(i, 53) - 0.5) * 16 * (1 - f), q[2] + Math.sin(a) * r, 0.10 + 0.22 * f, 0.86, 0.62, 1); } }
    else { const e = (v - 0.20) * (FUGA - CORTE), q = [0, 60, 132]; if (e > -0.28 && e < 0) clarao(...q, 12 + 30 * (e / 0.28 + 1), c, (e / 0.28 + 1) * 0.8); if (e >= 0) { clarao(...q, 58 * (1 - e * 0.9), c, 1.2 - e * 1.9); clarao(...q, 10 + e * 170, '#e6c8ff', 1 - e * 1.5, 0.45); clarao(...q, 6 + e * 110, c, 0.9 - e * 1.6, 0.45); } if (p) clarao(p[0], p[1] - 3, p[2], 17, c, 0.30); } }
  fechar(ap.fa); fechar(ap.po); renderFora(w, h, d);
}
// a disparada: a câmera espera em cima dos telhados, a nave sai da rua, passa raspando e some no céu deixando vapor
const viaFoguete = u => { const k = Math.max(0, u - 0.12), s = 112 * k + 48 * k * k; const ang = 1.24 * ss(0.0, 0.62, u); return [mix(-3, 5, ss(0, 1.2, u)), -14 + s * Math.sin(ang) * 0.94, -72 + s * Math.cos(ang * 0.80) * 0.62, ang]; };
// a nave rompe a superfície do mar: coluna de água, coroa de respingos e anéis de espuma. NIVEL = altura do mar nesta cena
const NIVEL = 30; let tSai = null;
function respingo(u, t) {
  if (tSai == null) for (tSai = 0; tSai < 1.4 && viaFoguete(tSai)[1] < NIVEL; tSai += 0.005); const e = u - tSai, [X, , Z] = viaFoguete(tSai);
  if (e < 0) { const k = Math.max(0, 1 + e / 0.4); clarao(X, NIVEL, Z, 5 + 9 * k, '#bff6ff', 0.7 * k * k); bolhasEm(16, 15, t, 3, (i, v, r) => [X + (r(1) - 0.5) * 12 * k, NIVEL, Z + (r(2) - 0.5) * 12 * k, 0.3 + v, 0.7 * k * (1 - v)]); return; }
  for (let i = 0; i < 3; i++) clarao(X, NIVEL, Z, 5 + (e + 0.05) * (46 - i * 13), '#eafcff', (0.60 - e * 0.55) * (1 - i * 0.25), 0.22); clarao(X, NIVEL + 6, Z, 11, '#dffaff', 0.55 - e * 1.6);
  for (let i = 0; i < 160; i++) { const a = hh(i, 61) * 6.283, alto = i < 85, v = alto ? 5 + hh(i, 62) * 10 : 13 + hh(i, 62) * 13, vy = alto ? 34 + hh(i, 63) * 52 : 15 + hh(i, 63) * 22, y = NIVEL + vy * e - 34 * e * e; if (y < NIVEL - 0.5) continue; const s = (0.16 + hh(i, 64) ** 3 * 1.05) * (1 - e * 0.45), b = 0.72 + 0.28 * hh(i, 65); por(ap.fa, X + Math.cos(a) * v * e, y, Z + Math.sin(a) * v * e + vy * e * 0.12, Math.max(0.05, s), b * 0.93, b * 0.99, 1, i + t * 4); }
}
// cone de vapor (pedido do Lucas, 26/12/2026): perto da velocidade do som o ar em volta da nave condensa num instante, num leque de névoa
// que nasce no meio da fuselagem, abre até passar das asas e acaba de repente atrás. k = 0..1 (some), ab = quanto abriu
const CONE_V = 'attribute vec2 aS; varying vec2 vS; varying vec3 vN,vV; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); vS=aS; vN=normalize(normalMatrix*normal); vV=normalize(-p.xyz); gl_Position=projectionMatrix*p; }';
const CONE_F = `uniform float uK,uT,uD; uniform vec3 uC; varying vec2 vS; varying vec3 vN,vV; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float r2(vec2 p,float m){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float x1=mod(i.x+1.,m); return mix(mix(h(vec2(mod(i.x,m),i.y)),h(vec2(x1,i.y)),f.x),mix(h(vec2(mod(i.x,m),i.y+1.)),h(vec2(x1,i.y+1.)),f.x),f.y); }
 void main(){ float a=vS.x, s=vS.y, risca=r2(vec2(a*44.,s*1.6-uT*5.),44.)*.55+r2(vec2(a*110.,s*3.-uT*9.),110.)*.45, nuv=r2(vec2(a*12.,s*3.5-uT*4.),12.); float beira=.80+.13*r2(vec2(a*26.,uT*7.),26.)+.07*r2(vec2(a*90.,uT*12.),90.); float d=smoothstep(.02,.42,s)*(1.-smoothstep(beira-.16,beira,s)); d*=.55+.50*smoothstep(.25,.85,risca)+.75*nuv*nuv; d*=mix(.55,1.25,smoothstep(.55,.92,s)); float f=1.-abs(dot(normalize(vN),normalize(vV))); d*=.72+.75*f*f; gl_FragColor=vec4(uC*(.86+.22*risca),clamp(d*uD*uK,0.,.92)); }`;
function criarCone() {
  const g = new T.Group(), NA = 72, NS = 22, U_ = { uK: { value: 0 }, uT: { value: 0 }, uC: { value: new T.Color(1, 1, 1) } };
  for (const [R, z0, z1, exp, dens] of [[7.0, 1.9, -2.5, 0.62, 0.95], [5.0, 0.4, -2.2, 0.70, 0.60]]) { const pos = [], as = [], ix = []; for (let i = 0; i <= NA; i++) for (let j = 0; j <= NS; j++) { const a = i / NA * 6.28318, s = j / NS, r = 0.5 + (R - 0.5) * s ** exp; pos.push(Math.cos(a) * r, Math.sin(a) * r * 0.86, mix(z0, z1, s ** 1.5)); as.push(i / NA, s); if (i < NA && j < NS) { const q = i * (NS + 1) + j; ix.push(q, q + NS + 1, q + 1, q + 1, q + NS + 1, q + NS + 2); } }
    const G_ = minha(new T.BufferGeometry()); G_.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G_.setAttribute('aS', new T.Float32BufferAttribute(as, 2)); G_.setIndex(ix); G_.computeVertexNormals(); const m = new T.Mesh(G_, minha(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { ...U_, uD: { value: dens } }, vertexShader: CONE_V, fragmentShader: CONE_F }))); m.frustumCulled = false; m.renderOrder = 20; g.add(m); }
  g.visible = false; g.userData.U = U_; return g;
}
function porCone(k, ab, t) { if (!cone) { cone = criarCone(); naveK.g.add(cone); } cone.visible = k > 0.01; if (!cone.visible) return; const L = (naveK.meia || 4) / 4.4, U_ = cone.userData.U; cone.scale.set(L * ab, L * ab, 0.75 + 0.25 * ab); U_.uK.value = k; U_.uT.value = t; if (D.t.noite) U_.uC.value.setRGB(0.66, 0.74, 0.92); else U_.uC.value.setRGB(0.97, 0.98, 1); }
function pintarFoguete(u, t, w, h) {
  const g = naveK.g, [x, y, z, ang] = viaFoguete(u), rola = -0.35 * ss(0.2, 0.6, u) + 6.283 * ss(0.55, 1.45, u); g.position.set(x, y, z); g.quaternion.setFromEuler(new T.Euler(-ang, 0.10, 0, 'YXZ')).multiply(new T.Quaternion().setFromAxisAngle(Vv(0, 0, 1), rola)); ap.g.visible = true;
  const perto = Math.exp(-(((u - 0.62) / 0.20) ** 2)), j = tremor(t, 0.05 + 0.55 * perto, 6); cam.aspect = w / h; cam.near = 0.3; cam.far = 1500; cam.up.set(0, 1, 0); cam.fov = mix(58, 70, perto); if (eMar()) { if (tSai == null) respingo(-9, t); const e = ss(0.12, 0.75, u - tSai); cam.position.set(17 + j[0], NIVEL + 7 + j[1], -26 + 4 * u); cam.lookAt(x, mix(NIVEL + 9, y + 2, e), mix(viaFoguete(tSai)[2], z, e)); } else { cam.position.set(12 + j[0], 41 + j[1], -40 + 4 * u); cam.lookAt(x, y + 2, z); } cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const M_ = eMar(); chao(null, M_ ? -NIVEL : 44, 0, true); const q0 = new T.Quaternion(); mundo({ alt: (M_ ? -NIVEL : 44) + cam.position.y, nev: 0, par: 0 }, q0, t, cam.position.z, 0.35, cam.position.x, 1); const d = luzFora(t, [x, y, z], 0.0); g.visible = !M_ || y > NIVEL + 0.5; porChefe(t, null);
  vestirNave(t); ap.fa.count = ap.po.count = 0; if (M_) respingo(u, t); g.updateMatrixWorld(true); if (g.visible) chamas(t, g.quaternion); const tr = Vv(0, 0, -1).applyQuaternion(g.quaternion);
  if (g.visible) clarao(x + tr.x * 5, y + tr.y * 5, z + tr.z * 5, 5 + 1.5 * Math.sin(t * 60), '#ff9a3c', D.t.noite ? 0.55 : 0.32);
  // dois fios de vapor saindo das pontas das asas, e o jato no meio
  const F = [[], [], []]; for (let i = 0; i < 48; i++) { const a = u - 0.012 - i * 0.012; if (a < 0.10) break; const [px, py, pz, an] = viaFoguete(a), v = i / 48; if (M_ && py < NIVEL + 1) break; const ro = -0.35 * ss(0.2, 0.6, a) + 6.283 * ss(0.55, 1.45, a), e = Vv(1, 0, 0).applyAxisAngle(Vv(0, 0, 1), ro).applyAxisAngle(Vv(1, 0, 0), -an), at = Vv(0, 0, -1).applyAxisAngle(Vv(1, 0, 0), -an); for (const s of [-1, 1]) F[s < 0 ? 0 : 1].push([px + e.x * s * 4.4, py + e.y * s * 4.4, pz + e.z * s * 4.4, 0.22 + v * 0.9, 0.75 * (1 - v)]); F[2].push([px + at.x * 5, py + at.y * 5, pz + at.z * 5, 1.0 * (1 - v) ** 2 + 0.1, (D.t.noite ? 0.80 : 0.5) * (1 - v) ** 2]); }
  { const i = M_ ? tSai + 0.10 : 0.34, v = u - i; porCone(ss(0, 0.14, v) * (1 - ss(0.62, 0.86, v)) * (0.90 + 0.10 * Math.sin(t * 83)), 0.35 + 0.65 * ss(0, 0.30, v) + 0.35 * ss(0.60, 0.86, v), t); }
  fio(F[0], '#e8ecf8'); fio(F[1], '#e8ecf8'); fio(F[2], '#ff8a2c', true);
  fechar(ap.fa); fechar(ap.po); renderFora(w, h, d); g.visible = true;
}
// ---------- golpe final: o tempo quase para, a câmera gira em volta do chefão explodindo e a sua nave sai do meio do fogo ----------
function pintarGolpe(u, t, w, h) {
  const g = naveK.g, M_ = golpeMar && !!recife, lento = u < 0.12 ? u * 3 : u < ESTOURO ? 0.36 + (u - 0.12) * 0.20 : 0.726 + (u - ESTOURO) * 1.15, e = u - ESTOURO, tipo = (chefe || {}).tipo || 'fortaleza', L = LARG_CH[tipo], c = M_ ? '#7feaff' : COR_CH[tipo], fogo = M_ ? '#bff6ff' : '#ffa544';
  ap.g.visible = false; if (recife) { recife.g.visible = false; recife.U.uSeco.value = M_ ? 0 : 1; recife.U.uG.value = M_ ? -120 : -1e4; } massa.visible = false;
  // câmera: gira devagar em volta e vai chegando perto; no estouro ela é empurrada pra trás
  const vol = 2.75 - 1.65 * ss(0, 2.6, u) - 0.12 * u, R = (L * 1.35 + 13) * (1 - 0.20 * ss(0, ESTOURO, u) + 0.42 * ss(0, 0.5, e)) * (w < h ? cl(0.95 * h / w, 1.25, 1.55) : 0.95), tr = 0.10 + 1.4 * Math.exp(-Math.max(0, e) * 5) * (e > 0 ? 1 : 0) + 0.5 * Math.exp(-u * 7), j = tremor(t, tr, 9);
  cam.aspect = w / h; cam.near = 0.3; cam.far = 1500; cam.up.set(0, 1, 0); cam.fov = 58; cam.position.set(Math.sin(vol) * R + j[0], 5 - 7 * ss(0, 2.4, u) + j[1], Math.cos(vol) * R);
  // a nave sai do fogo na direção da câmera, passa raspando e vai embora
  const k = Math.max(0, e + 0.12), dir = Vv(Math.sin(0.76), -0.01, Math.cos(0.76)), lad = Vv(dir.z, 0, -dir.x), s = -7 + 22 * k + 13 * k * k, pn = dir.clone().multiplyScalar(s).addScaledVector(lad, 1.6 * ss(0.3, 1.5, k)).add(Vv(0, -1.5 + 2.2 * k, 0)); g.visible = e > -0.10; g.position.copy(pn); g.quaternion.setFromUnitVectors(Vv(0, 0, 1), dir).multiply(new T.Quaternion().setFromAxisAngle(Vv(0, 0, 1), 6.283 * ss(0.15, 1.35, k) + 0.25));
  const al = Vv(0, 0.5, 0).lerp(pn, 0.62 * ss(0.1, 1.0, e)); cam.lookAt(al); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const q0 = new T.Quaternion(), ps = { alt: M_ ? 100 : 470, nev: 0, par: 0, sub: M_ }; mundo({ ...ps, alt: ps.alt + cam.position.y }, q0, t * 0.3, cam.position.z, 0.5, cam.position.x, 1); U.uSup.value = M_ ? 190 : 184;
  const d = luzFora(t, [0, 0, 0], 0, undefined, { ...ps, alt: M_ ? 100 : 300 }), F = fora.userData, cl_ = Math.exp(-Math.max(0, e) * 3) * (e > 0 ? 1 : 0); F.hemi.intensity = F.hF * (1 + 1.6 * cl_);
  // o chefão tomba, treme e incha antes de sumir no clarão
  const vivo_ = e < 0.06, cai = ss(0.1, ESTOURO, u); porChefe(t * 0.35, vivo_ ? [Math.sin(t * 47) * 0.22 * cai, -3.5 * cai * cai, Math.cos(t * 53) * 0.22 * cai] : null, 0.35 * cai, null, tipo === 'serpente' ? i => { const a = i * 0.62; return [Math.sin(a + 0.5) * 7 * Math.min(1, i / 3), Math.sin(i * 0.8) * 1.6 - cai * i * 0.7, -4 - i * 3.6]; } : null, [1, 1, 1].map(v => v * (1 + 0.07 * ss(ESTOURO - 0.35, ESTOURO, u))), 0.55 * cai);
  vestirNave(t); ap.fa.count = ap.po.count = 0; g.updateMatrixWorld(true); if (g.visible) chamas(t, g.quaternion);
  // estouros em fila pelo corpo dele, cada um nasce, cresce e apaga em câmera lenta
  if (vivo_) for (let i = 0; i < 13; i++) { const n = u - i * 0.145; if (n < 0) continue; const v = n / 0.95; if (v > 1) continue; const x = (hh(i, 71) - 0.5) * L * 0.85, y = (hh(i, 72) - 0.4) * L * 0.18 - 3 * cai, z = (hh(i, 73) - 0.5) * L * 0.6, r = (2.5 + hh(i, 74) * 3) * Math.sqrt(v); clarao(x, y, z, r * 2.3, fogo, 0.95 * (1 - v)); for (let q = 0; q < 6; q++) { const a = hh(i, q, 75) * 6.283, b = hh(i, q, 76) * 3 - 1.5, D_ = r * 1.1; bola(x + Math.cos(a) * Math.cos(b) * D_, y + Math.sin(b) * D_, z + Math.sin(a) * Math.cos(b) * D_, r * (0.55 + hh(i, q, 77) * 0.4) * (1 - v * 0.35), v, M_, i + q); } }
  if (u < 0.35) clarao(0, 0, 0, L * 1.6, '#ffffff', 1 - u / 0.35);
  // rachaduras de luz vazando antes do estouro
  { const q = ss(ESTOURO - 0.8, ESTOURO, u) * (vivo_ ? 1 : 0); for (let i = 0; i < 9 && q > 0; i++) { const a = i * 0.7 + 0.3 + t * 0.05, l = L * (0.35 + 0.9 * q) * (0.6 + hh(i, 81) * 0.7); fio([[0, -3 * cai, 0, 1.6 * q, 1], [Math.cos(a) * l, Math.sin(a) * l * 0.8, Math.sin(a * 2) * l * 0.4, 0.1, 0.9 * q]], c, true); } clarao(0, -3 * cai, 0, L * 0.5 * q, '#ffffff', q); }
  if (e >= 0) {
    clarao(0, 0, 0, L * 2.0, '#ffffff', 1.1 - e * 7); clarao(0, 0, 0, L * (0.7 + e * 0.8), fogo, 0.75 - e * 0.75); clarao(0, 0, 0, 6 + e * L * 3.4, '#ffffff', 0.95 - e * 1.1, 0.30); clarao(0, 0, 0, 4 + e * L * 2.4, c, 0.9 - e * 0.9, 0.30);
    for (let i = 0; i < 85; i++) { const a = hh(i, 91) * 6.283, b = Math.asin(hh(i, 92) * 2 - 1), v = L * (0.35 + hh(i, 93) * 0.85), q = (1 - Math.exp(-e * 2.6)) / 1.0, vi = cl(e / (1.1 + hh(i, 94) * 1.1), 0, 1); if (vi >= 1) continue; bola(Math.cos(a) * Math.cos(b) * v * q, Math.sin(b) * v * q * 0.8 + e * 1.5, Math.sin(a) * Math.cos(b) * v * q, (2.4 + hh(i, 95) * 4.6) * L / 22 * (0.45 + 0.75 * Math.sqrt(vi)) * (1 - vi * vi * 0.75), vi, M_, i); }
    const pc = cor(tipo === 'fortaleza' ? '#9a8a52' : tipo === 'mae' ? '#7a6a96' : '#66728e'); for (let i = 0; i < 44; i++) { const a = hh(i, 101) * 6.283, b = Math.asin(hh(i, 102) * 1.7 - 0.7), v = L * (0.9 + hh(i, 103) * 1.9), z = 0.6 + hh(i, 104) * 0.5; por(ap.po, Math.cos(a) * Math.cos(b) * v * e, Math.sin(b) * v * e - 9 * e * e, Math.sin(a) * Math.cos(b) * v * e, (0.25 + hh(i, 105) ** 2 * 1.1), pc[0] * z, pc[1] * z, pc[2] * z, i + e * (3 + hh(i, 106) * 8)); }
    // fumaça arrastada pela nave
    const F_ = [[], []]; for (let i = 0; i < 26; i++) { const k2 = k - i * 0.022; if (k2 < 0) break; const s2 = -7 + 22 * k2 + 13 * k2 * k2, ro = 6.283 * ss(0.15, 1.35, k2) + 0.25, p2 = dir.clone().multiplyScalar(s2 - 2).addScaledVector(lad, 1.6 * ss(0.3, 1.5, k2)).add(Vv(0, -1.5 + 2.2 * k2, 0)); for (const s3 of [-1, 1]) { const o = lad.clone().multiplyScalar(-Math.cos(ro) * 4.2 * s3).add(Vv(0, Math.sin(ro) * 4.2 * s3, 0)).add(p2); F_[s3 < 0 ? 0 : 1].push([o.x, o.y, o.z, 0.12 + i * 0.03, 0.75 * (1 - i / 26) * cl((o.distanceTo(cam.position) - 10) / 16, 0, 1)]); } } fio(F_[0], '#f4ecdf'); fio(F_[1], '#f4ecdf');
  }
  void lento; fechar(ap.fa); fechar(ap.po); renderFora(w, h, d); g.visible = true; F.hemi.intensity = F.hF;
}
// bola de fogo facetada (ou de água batida, embaixo d'água): v = idade 0..1
const FOGO_ = [[1, 0.97, 0.80], [1, 0.80, 0.34], [1, 0.50, 0.12], [0.78, 0.20, 0.07], [0.26, 0.17, 0.18], [0.20, 0.17, 0.20]], ESPUMA_ = [[1, 1, 1], [0.88, 0.98, 1], [0.66, 0.93, 1], [0.46, 0.82, 0.95], [0.34, 0.70, 0.86], [0.28, 0.62, 0.80]];
function bola(x, y, z, r, v, M_, s) { const L = M_ ? ESPUMA_ : FOGO_, f = cl(v * 1.15 + (hh(s, 7, 7) - 0.5) * 0.25, 0, 0.999) * (L.length - 1), i = Math.floor(f), c = mixC(L[i], L[i + 1], f - i); por(v < (M_ ? 0.22 : 0.55) ? ap.fa : ap.po, x, y, z, Math.max(0.05, r), ...c, s); }
// GoPro colada na asa, virada pro cockpit
function pintarAsa(u, t, w, h) {
  const ps = pose('subida', u), q = quat(ps), g = naveK.g; g.position.set(0, 0, 0); g.quaternion.identity(); ap.g.visible = false; const L = naveK.meia || 4, [jx, jy] = tremor(t, ps.tr * 0.05, 5), [, yb, zb] = naveK.cab, ax = -Math.min(L * 0.86, 4.6);
  cam.fov = 72; cam.aspect = w / h; cam.near = 0.12; cam.far = 1500; cam.up.set(0, 1, 0); const alta = naveK.ancoras.asa[1] > yb - 0.15; cam.position.set((alta ? -2.5 : Math.max(ax, -3.3)) + jx, (alta ? naveK.ancoras.asa[1] + 1.75 : yb + 1.25) + jy, zb + (alta ? 2.5 : 1.9)); cam.lookAt(0.30, yb + 0.42, zb - 0.35); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); zAc += 0; const zN = 60 + u * 190, pc = cam.position.clone().applyQuaternion(q); chao(q, ps.alt, zN, true); if (eMar()) massa.updateMatrixWorld(true); mundo({ ...ps, alt: ps.alt + pc.y }, q, t, zN + pc.z, 0.5, pc.x, 1);
  { const k = ss(1.55, 3.3, u), iq = q.clone().invert(), p = Vv(52 + 14 * k, mix(-88, 21, k), -59 + 22 * k); if (u > 1.5) porChefe(t, p.applyQuaternion(iq).toArray(), -0.9 * (1 - k * 0.7), iq); else porChefe(t, null); }
  const d = iluminar(ps, q, t, D.t, pF.U, 'fora'), F = fora.userData, cl_ = pF.U.uSol.value; F.sol.intensity = F.sF * (cl_.x / D.t.solC[0]); F.hemi.intensity = F.hF * (1 + ps.nev * 0.7); pF.sol.target.position.set(0, 0, 0); pF.sol.position.copy(d).multiplyScalar(60);
  vestirNave(t); const G = forca('subida', u); mini.b.grupos.cabeca.rotation.x += lim(-(G.y + 9.8) * 0.012, 0.35); mini.b.grupos.cabeca.rotation.y += 0.35 * Math.sin(u * 1.6); ap.fa.count = ap.po.count = 0; g.updateMatrixWorld(true); chamas(t, g.quaternion); const nv = 0.25 + ps.nev; for (let i = 0; i < 46 * nv; i++) { const v = (t * 2.6 + hh(i, 21)) % 1, a = hh(i, 22) * 6.283, r = 3.4 + hh(i, 23) * 7; const x = 0.5 + Math.cos(a) * r, y = 1 + Math.sin(a) * r; if (x < ax + 1.2 && Math.abs(y - yb - 1.5) < 2) continue; por(ap.po, x, y, mix(26, -22, v), 0.10 + hh(i, 24) * 0.30 * nv, 0.95, 0.96, 1, i); }
  fechar(ap.fa); fechar(ap.po); renderFora(w, h, d);
}

// ---------- quadro ----------
// tipo 'entra' | 'sai'; a = segundos desde o começo da cena. Devolve quem está falando ({ i, txt 0..1 }) pro jogo escrever a fala
export function fala(tipo, a) { if (tipo === 'golpe') return null; const n = D.pilotos.length; if (tipo === 'entra') { if (n === 1) return a > FALA1 + SOLO2 + 0.4 ? null : a < FALA1 ? { i: 0, a } : { i: 0, a: a - FALA1, lembrete: true }; if (a > FALA1 + (n - 1) * POR_FALA) return null; const i = Math.min(n - 1, Math.max(0, Math.floor((a - (FALA1 - POR_FALA)) / POR_FALA))); return { i, a: i ? a - (FALA1 - POR_FALA) - i * POR_FALA : a }; }
  const b = a - FUGA - APERTO, tot = FALA2 + (n - 1) * POR_FALA; if (b < 0 || b > tot) return null; if (b < 1.15) return { i: 0, a: b, uau: true }; const c = b - 1.15, i = Math.min(n - 1, Math.floor(Math.max(0, c - (FALA2 - 1.15 - POR_FALA)) / POR_FALA)); return { i, a: i ? c - (FALA2 - 1.15 - POR_FALA) - i * POR_FALA : c }; }
export const voo = (modo, u) => { const p = pose(modo, u); return { alt: p.alt, tr: p.tr, nev: p.nev }; };   // pro som do motor
export const trecho = (tipo, a) => { if (tipo === 'golpe') return ['golpe', a]; const n = D ? D.pilotos.length : 1, ex = (n - 1) * POR_FALA; if (tipo === 'entra') return a < FALA1 + exE(n) ? ['fala', a] : ['mergulho', a - FALA1 - exE(n)]; if (a < FUGA) return ['fuga', a]; a -= FUGA; if (a < APERTO) return ['aperto', a]; a -= APERTO; if (a < FALA2 + ex) return ['alivio', Math.max(0, a - (a > 1 ? Math.min(ex, a - 1) : 0))]; a -= FALA2 + ex; return a < FOGUETE ? ['foguete', a] : ['subida', a - FOGUETE]; };
export function desenhar(ctx, tipo, a, tempo, W, H, nit, alpha = 1) {
  if (!pronta() || !pilotos.length) return false; const w = Math.round(W * nit), h = Math.round(H * nit); if (ren.domElement.width !== w || ren.domElement.height !== h) ren.setSize(w, h, false);
  const dt = tUlt == null ? 0.016 : cl(tempo - tUlt, 0, 0.1); tUlt = tempo; nQ++; const [modo, u] = trecho(tipo, a);
  if (cone) cone.visible = false; clar.length = fios.length = jatos.length = 0; const deFora = { fuga: pintarFuga, aperto: pintarAperto, foguete: pintarFoguete, subida: pintarAsa, golpe: pintarGolpe }[modo];
  if (deFora && naveK) deFora(u, tempo, w, h);
  else { const f = fala(tipo, a), n = pilotos.length; pilotos.forEach((p, i) => { const ui = Math.max(0, u - i * 0.10), ps = pose(modo, ui), G = forca(modo, ui); if (i === 0) zAc += ps.vel * dt * Math.cos(ps.cai); fisica(p, G, dt, ps.tr, tempo, i); aplicar(p, tempo, u, f && f.i === i, modo === 'alivio' ? Math.exp(-u * 0.9) : modo === 'mergulho' ? ss(0.3, 1, u) * (1 - ss(2.2, 2.7, u)) : 0, i); const y0 = Math.round(h * (n - 1 - i) / n), y1 = Math.round(h * (n - i) / n); pintarDentro(ps, tempo, i, w, y1 - y0, 0, y0); }); }
  ctx.save(); ctx.globalAlpha *= alpha; ctx.imageSmoothingEnabled = true; ctx.drawImage(ren.domElement, 0, 0, W, H); pintarClaroes(ctx, W, H); ctx.restore(); return true;
}
// vitrine do hangar: a cabine balançando de leve e, de vez em quando, uma manobra
export function vitrine(ctx, tempo, w, h, dw = w, dh = h) {
  if (!pronta() || !pilotos.length) return false; if (ren.domElement.width !== w || ren.domElement.height !== h) ren.setSize(w, h, false); const dt = tUlt == null ? 0.016 : cl(tempo - tUlt, 0, 0.1); tUlt = tempo; const c = tempo % 7, ps = pose('fala', tempo), p = pilotos[0]; ps.rola += 0.75 * Math.sin(ss(3, 5.4, c) * 6.283) ; ps.alt = 480; const G = Vv(0, -9.8, 0).applyQuaternion(quat(ps).invert()); G.x += 9 * bump(c, 3.6, 0.35) - 9 * bump(c, 4.8, 0.35); zAc += 150 * dt; fisica(p, G, dt, 0.10, tempo, 0); aplicar(p, tempo, 0, false, 0, 0); pintarDentro(ps, tempo, 0, w, h, 0, 0, 0.30); ctx.imageSmoothingEnabled = true; ctx.drawImage(ren.domElement, 0, 0, dw, dh); return true;
}
// figurinha de um penduricalho pra lista do hangar
export function icone(id) {
  if (!pronta()) return ''; const m = criarBoneco(T, filtrar(dados.mimos, new RegExp('^' + id + '(_c)?$')), P, minha, {}, 1.6), k = id[0] === 'k'; for (const p of pilotos) p.g.visible = false; fundo.visible = false; cena.add(m.raiz); m.raiz.rotation.y = 0.35;
  ren.setSize(96, 96, false); cam.fov = 30; cam.aspect = 1; cam.near = 0.1; cam.far = 20; cam.position.set(0, k ? -0.35 : 0.42, 1.75); cam.lookAt(0, k ? -0.46 : 0.26, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); iluminar({ alt: 600, nev: 0, par: 0 }, new T.Quaternion(), 0, D.t, P.U, 'dentro'); ren.setViewport(0, 0, 96, 96); ren.setClearColor(0x242142, 1); ren.clear(); ren.render(cena, cam); const c = document.createElement('canvas'); c.width = c.height = 96; c.getContext('2d').drawImage(ren.domElement, 0, 0); cena.remove(m.raiz); fundo.visible = true; return c.toDataURL();
}
