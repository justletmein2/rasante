// Cenas do cockpit (pedido do Lucas, "câmera do Top Gun Maverick"): a câmera fica presa no painel, olhando pro piloto, e o MUNDO é que gira atrás dele.
// Entrada da perseguição: fala -> gira, manobra e mergulha. Saída: passagem apertada (câmera de fora) -> fala -> câmera de GoPro na asa subindo até as nuvens.
// O fundo é um desenho só, borrado de propósito (um shader de tela cheia que calcula céu, nuvens, chão e paredes a partir da altitude e da inclinação): leve pro celular.
// Tudo é conta em cima do tempo da cena; só os penduricalhos e o balanço da cabeça são física de verdade, quadro a quadro.
import * as N3 from './nave3d.js';
import { palco, Malha, cor, mix, mixC, cl, ss, hh, ROCHA, MACIO, GELO } from './art3d.js';
import { criarBoneco, carregarBoneco, doLook } from './boneco3d.js';

const DIR = new URL('../modelos/pilotos/', import.meta.url).href, arq = {}, ler = n => arq[n] || (arq[n] = carregarBoneco(DIR + n + '.json'));
// ---------- duração das cenas (s). n = quantos pilotos falam ----------
export const POR_FALA = 1.3, FALA1 = 2.1, MANOBRA = 2.7, APERTO = 3.3, FALA2 = 3.3, SUBIDA = 3.5;
export const SOLO2 = 1.5;   // sozinho, o piloto fala uma segunda frase (o lembrete da esquiva)
const exE = n => n === 1 ? SOLO2 : (n - 1) * POR_FALA;
export const duracao = n => ({ entra: FALA1 + exE(n) + MANOBRA, sai: APERTO + FALA2 + (n - 1) * POR_FALA + SUBIDA });

// ---------- céu, luz e chão de cada paisagem: [lá em cima, lá embaixo] ----------
const TEMA = [
  { topo: '#3f86c4', hor: '#cfe6ee', nuv: '#fbfaf6', som: '#a9b6d0', baixo: '#8fc3cc', par: ['#5f8a4c', '#a5714e'], solC: [0.70, 0.62, 0.42], ceu: [0.56, 0.58, 0.68], solB: 0.9 },
  { topo: '#5a7fae', hor: '#f6d7a6', nuv: '#fff1dc', som: '#cda08c', baixo: '#e8b27c', par: ['#8e4a34', '#c98250'], solC: [0.76, 0.60, 0.38], ceu: [0.58, 0.50, 0.58], solB: 0.75 },
  { topo: '#4c84ac', hor: '#d8e8ee', nuv: '#ffffff', som: '#9fb6cc', baixo: '#a8c8d4', par: ['#4f7f96', '#cfe4ec'], solC: [0.56, 0.52, 0.44], ceu: [0.58, 0.66, 0.78], solB: 0.75 },
  { topo: '#0d1734', hor: '#3a4a7c', nuv: '#6d7cab', som: '#28345c', baixo: '#241f38', par: ['#1b2036', '#2b3050'], solC: [0.60, 0.64, 0.80], ceu: [0.52, 0.52, 0.68], solB: 0.45, noite: 1 },
  { topo: '#4a3448', hor: '#c8745a', nuv: '#8a6a6a', som: '#4a363e', baixo: '#7a3a34', par: ['#3a2c38', '#5a4048'], solC: [0.70, 0.52, 0.38], ceu: [0.52, 0.42, 0.50], solB: 0.6 },
];
const SOL_MUNDO = [-0.52, 0.72, 0.62];

const FUNDO_V = 'varying vec3 vD; uniform mat4 uInvP; uniform mat3 uCamR,uR; void main(){ vec4 q=uInvP*vec4(position.xy,1.,1.); vD=uR*(uCamR*(q.xyz/q.w)); gl_Position=vec4(position.xy,.99999,1.); }';
const FUNDO_F = `varying vec3 vD; uniform vec3 uTopo,uHor,uNuv,uSom,uBaixo,uP0,uP1,uSolM,uPos; uniform float uNoite,uNev,uPar,uT,uBor; uniform sampler2D uChao,uTinta;
float nn(vec2 p){ return texture2D(uTinta,p).g*.62+texture2D(uTinta,p*2.3+.31).g*.38; }
void main(){ vec3 d=normalize(vD); float h=uPos.y, bx=clamp(1.-h/160.,0.,1.); vec3 hor=mix(uHor,uBaixo,bx*.65), c=mix(hor,uTopo,pow(clamp(d.y*1.15,0.,1.),.62));
 float s=max(dot(d,uSolM),0.); c+=mix(vec3(1.,.86,.62),vec3(.55,.62,.9),uNoite)*(pow(s,9.)*.22+pow(s,240.)*(uNoite>.5?.5:1.4));
 if(uNoite>.5&&d.y>0.){ vec2 g=d.xz/(d.y+.25)*26.; vec2 f=fract(g)-.5; float r=fract(sin(dot(floor(g),vec2(12.9,78.2)))*43758.5); c+=vec3(.8,.85,1.)*smoothstep(.16,.02,length(f))*step(.93,r)*.55*d.y; }
 // duas camadas de nuvens fofas (planos na altura 330 e 760)
 for(int i=0;i<2;i++){ float H=i==0?760.:330., k=(H-h)/(abs(d.y)<.015?.015*sign(d.y+1e-4):d.y); if(k>0.&&k<5200.){ vec2 p=uPos.xz+d.xz*k; float n=nn(p*.00055+float(i)*.37), w=.13*(1.-smoothstep(150.,1100.,k)), a=smoothstep(.50-uBor*.05-w,.66+uBor*.06+w,n)*(1.-smoothstep(2400.,5200.,k)), l=smoothstep(.48,.78,nn(p*.00055+float(i)*.37+vec2(-.012,.010))); vec3 q=mix(uNuv,uSom,(h<H?.62:.18)*(.4+.6*l)); c=mix(c,q,a*.94*smoothstep(30.,220.,abs(H-h))); } }
 if(d.y<0.){ float k=-h/d.y; vec2 p=uPos.xz+d.xz*k; vec3 g=texture2D(uChao,p*.0034,uBor*2.5).rgb; g=mix(g,g*mix(.75,1.2,texture2D(uTinta,p*.02).r),bx); if(h<330.){ c=mix(g,hor,1.-exp(-k*.0011)); } else { float kn=(330.-h)/d.y; vec2 pn=uPos.xz+d.xz*kn; float w=.13*(1.-smoothstep(150.,1100.,kn)), a=smoothstep(.50-uBor*.05-w,.66+uBor*.06+w,nn(pn*.00055+.37)); g=mix(g,hor,1.-exp(-k*.00055)); c=mix(g,mix(uNuv,uSom,.15),a*.94*smoothstep(30.,220.,h-330.)*(1.-smoothstep(2400.,5200.,kn))); }
   if(uNoite>.5){ vec2 q=p*.055, f=fract(q)-.5; float r=fract(sin(dot(floor(q),vec2(41.3,17.7)))*9341.5); c+=vec3(1.,.70,.34)*smoothstep(.40,.0,length(f))*step(.62,r)*.62*exp(-k*.0016); } }
 // paredes dos dois lados (prédios, rocha ou gelo), só quando está baixo
 if(uPar>.01) for(int i=0;i<2;i++){ float W=i==0?150.:46., k=W/max(abs(d.x),1e-3), y=h+d.y*k, z=uPos.z+d.z*k; if(k>1600.) continue; float sd=sign(d.x), q=z/(i==0?74.:38.)+sd*7.3+float(i)*3.1, id=floor(q), f=fract(q), r=fract(sin(id*78.233+sd*3.7+float(i))*43758.5), r2=fract(sin((id+1.)*78.233+sd*3.7+float(i))*43758.5);
   float al=(i==0?150.:88.)*mix(r,r2,smoothstep(.5-.02-uBor*.12,.5+.02+uBor*.12,f))*.75+(i==0?70.:42.), B=2.+uBor*7.+k*.012; float a=smoothstep(al+B,al-B,y)*smoothstep(-6.,0.,y)*uPar*(1.-smoothstep(900.,1600.,k)); if(a<.003) continue;
   float n=texture2D(uTinta,vec2(z*.004,y*.011)).b; vec3 w=mix(uP0,uP1,smoothstep(.35,.65,n)*(uNoite>.5?.6:1.)+(uNoite>.5?0.:.25*clamp(y/al,0.,1.))); w*=mix(.55,1.,clamp(y/40.,0.,1.));
   if(uNoite>.5){ vec2 g=vec2(z/7.5,y/8.5), e=fract(g)-.5; float o=fract(sin(dot(floor(g),vec2(12.98,78.23))+sd)*43758.5); w+=mix(vec3(1.,.72,.36),vec3(.5,.85,1.),step(.8,fract(o*7.)))*smoothstep(.46,.10,length(e))*step(.60,o)*.85; w+=vec3(1.,.55,.2)*exp(-max(y,0.)*.07)*.55; }
   c=mix(c,mix(w,hor,1.-exp(-k*.0016)),a); }
 { vec2 e=vec2(atan(d.y,d.x)*.9,log(1.02-min(abs(d.z),1.)+.03)*.16+uT*1.9); float f=texture2D(uTinta,e).g*.6+texture2D(uTinta,e*vec2(2.,1.7)+.4).g*.4, nv=clamp(uNev*1.25*smoothstep(.30,.62,f)+uNev*.42,0.,1.); c=mix(c,mix(uSom,uNuv,smoothstep(.34,.66,f)),nv); } gl_FragColor=vec4(c,1.); }`;

// ---------- estado ----------
let T = null, ren = null, P = null, cena = null, fora = null, cam = null, fundo = null, fundoF = null, U = null, ok = false, pedindo = null, D = null, dados = null, erroC = null;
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
const PAINEL = { cinza: ['#3a4058', '#4a5168'], madeira: ['#7a4a26', '#c49a4a'], carbono: ['#22242c', '#33363f'], branco: ['#d9dde6', '#a4abbc'], dourado: ['#b88a24', '#f0cc5a'], roxo: ['#4a3278', '#7a58b4'] };
const LUZES = { ambar: ['#ffb13d', '#5dffb0', '#ff5a4a'], azul: ['#46c8ff', '#8fe6ff', '#3f7dff'], verde: ['#5dff8a', '#c6ff5a', '#2fe0a0'], rosa: ['#ff6fb8', '#ffb0dc', '#c86bff'], arcoiris: ['#ffd23a', '#36e7ff', '#ff5ad2'] };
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
function limpar() { for (const o of lixo) try { o.dispose(); } catch {} lixo = []; pilotos = []; ap = mini = naveK = pedC = null; D = null; }
// d = { tema, chao (canvas do mapa) ou null, pilotos: [{look, vis, kit, nome}], sai: true se vai precisar das cenas de fora }
export async function preparar(d) {
  await iniciar(); if (!ok) return false; const ch = JSON.stringify([d.tema, d.fora, d.eu, !!d.chao, d.pilotos.map(p => [p.look, p.vis, p.kit && [p.kit.m3d, p.kit.cor, p.kit.vis]])]); if (ch === chaveD && D) return true; limpar(); chaveD = ch;
  const t = TEMA[d.tema] || TEMA[0]; cena = new T.Scene(); P = palco(T, cena, 0, minha, { solDir: SOL_MUNDO, sol: t.solC, sombra: [0.36, 0.33, 0.48], ceuLuz: t.ceu, rebote: [0.12, 0.10, 0.10], ar: t.hor, arK: 0, hemi: [0xffffff, 0x888888, 1] });
  Object.assign(P.sol.shadow.camera, { left: -3.6, right: 3.6, top: 3.6, bottom: -3.6, near: 1, far: 30 }); P.sol.shadow.camera.updateProjectionMatrix(); P.sol.shadow.mapSize.set(1024, 1024); P.sol.shadow.normalBias = 0.03; P.sol.shadow.bias = -0.0008;
  let tx; if (d.chao) { tx = minha(new T.CanvasTexture(d.chao)); } else { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); for (let i = 0; i < 400; i++) { x.fillStyle = i % 2 ? t.par[0] : t.baixo; x.fillRect(hh(i, 1) * 64 - 6, hh(i, 2) * 64 - 6, 14, 14); } tx = minha(new T.CanvasTexture(c)); } tx.wrapS = tx.wrapT = 1002; tx.minFilter = T.LinearMipmapLinearFilter; tx.generateMipmaps = true;
  const v3 = h => ({ value: Vv(...cor(h)) }); U = { uTopo: v3(t.topo), uHor: v3(t.hor), uNuv: v3(t.nuv), uSom: v3(t.som), uBaixo: v3(t.baixo), uP0: v3(t.par[0]), uP1: v3(t.par[1]), uSolM: { value: Vv(...SOL_MUNDO).normalize() }, uPos: { value: Vv(0, 600, 0) }, uNoite: { value: t.noite || 0 }, uNev: { value: 0 }, uPar: { value: 0 }, uT: { value: 0 }, uBor: { value: 1 }, uChao: { value: tx }, uTinta: { value: P.tinta }, uInvP: { value: new T.Matrix4() }, uCamR: { value: new T.Matrix3() }, uR: { value: new T.Matrix3() } };
  const mf = minha(new T.ShaderMaterial({ uniforms: U, vertexShader: FUNDO_V, fragmentShader: FUNDO_F, depthTest: false, depthWrite: false })), pg = minha(new T.PlaneGeometry(2, 2)); fundo = new T.Mesh(pg, mf); fundo.frustumCulled = false; fundo.renderOrder = -10; cena.add(fundo);
  D = { ...d, t }; const L = []; for (const q of d.pilotos) L.push(await montarPiloto(q)); if (chaveD !== ch) return false; pilotos = L;
  if (d.fora) { fora = new T.Scene(); fundoF = fundo.clone(); fundoF.frustumCulled = false; fora.add(fundoF); await montarFora(d, t); }
  tUlt = null; ren.setSize(64, 128, false); for (const p of pilotos) p.g.visible = true; pintarDentro(pose('fala', 0.5), 0, 0, 64, 128); return true;   // compila os shaders já aqui, pra não engasgar na hora
}

// ---------- voo: inclinação da nave e altitude em cada instante de cada cena ----------
// a nave aponta pra +z; a câmera do painel olha pra -z. roda X positivo = nariz pra baixo
const bump = (x, c, l) => Math.exp(-(((x - c) / l) ** 2));
function pose(modo, u) {   // u = segundos dentro do trecho
  let cai = 0, rola = 0, guina = 0, alt = 620, tr = 0.10, par = 0, vel = 150;
  if (modo === 'fala') { rola = Math.sin(u * 0.9) * 0.10; cai = Math.sin(u * 0.7 + 1) * 0.03; }
  else if (modo === 'mergulho') {
    rola = Math.sin(0) + Math.PI * 1.0 * ss(0.05, 0.72, u) + Math.PI * ss(0.95, 1.65, u) - 0.22 * bump(u, -0.02, 0.16); cai = 1.22 * ss(0.42, 1.05, u) - 1.36 * ss(1.72, 2.28, u) + 0.14 * ss(2.25, 2.6, u); guina = 0.5 * ss(0.4, 1.4, u);
    const k = ss(0.45, 2.30, u); alt = mix(620, 34, k ** 0.9); par = ss(1.2, 1.9, u); tr = 0.12 + 0.35 * ss(0.4, 1.2, u) + 0.9 * bump(u, 2.02, 0.28); vel = 170;
  } else if (modo === 'alivio') { alt = 46 + u * 3; rola = 0.30 * Math.exp(-u * 1.5) * Math.cos(u * 5) - 0.20 * ss(FALA2 - 0.55, FALA2, u); par = 1 - ss(0.2, 1.1, u) * 0.75; tr = 0.10 + 0.5 * Math.exp(-u * 2.4); cai = -0.05 - 0.30 * ss(FALA2 - 0.5, FALA2, u); vel = 200; }
  else if (modo === 'subida') { cai = -0.25 - 0.92 * ss(0, 0.7, u) + 1.15 * ss(2.05, 3.0, u); rola = -0.20 - 0.55 * bump(u, 0.9, 0.7) + 0.20 * ss(2, 3, u); const k = ss(0.15, 2.75, u); alt = mix(52, 660, k ** 1.25); par = 0.25 * (1 - ss(0.2, 0.9, u)); tr = 0.30 - 0.22 * ss(2.2, 3, u); vel = 190; }
  return { cai, rola, guina, alt, tr, par, vel, nev: 1.0 * bump(alt, 335, 60) + 0.8 * bump(alt, 560, 26) * (modo === 'subida' || modo === 'mergulho' ? 1 : 0) };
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
  if (pal.noite && bx > 0.01) { const pst = bx * (0.5 + 0.5 * Math.sin(t * 17)) ** 3; U_.uSol.value.x += 0.62 * pst; U_.uSol.value.y += 0.36 * pst; U_.uSol.value.z += 0.10 * pst; } return dir;
}
function mundo(ps, q, t, z, bor) { U.uPos.value.set(0, ps.alt, z); U.uNev.value = ps.nev; U.uPar.value = ps.par; U.uT.value = t % 100; U.uBor.value = bor; U.uR.value.setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(q)); U.uInvP.value.copy(cam.projectionMatrixInverse); U.uCamR.value.setFromMatrix4(cam.matrixWorld); }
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
  ap = montarAperto(d.tema, t, pal);
  const fa = new T.InstancedMesh(minha(new T.IcosahedronGeometry(1, 0)), minha(new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })), 160), po = new T.InstancedMesh(minha(new T.IcosahedronGeometry(1, 0)), minha(new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true })), 90); for (const m2 of [fa, po]) { m2.frustumCulled = false; m2.setColorAt(0, new T.Color(1, 1, 1)); m2.count = 0; fora.add(m2); minha({ dispose: () => m2.dispose() }); } ap.fa = fa; ap.po = po;
}
let pF = null; function palcoFora(t) { pF = palco(T, fora, 0, minha, { solDir: SOL_MUNDO, sol: t.solC, sombra: [0.34, 0.31, 0.46], ceuLuz: t.ceu, rebote: [0.14, 0.10, 0.08], ar: t.hor, arK: 0, hemi: [0xffffff, 0x888888, 0.01], solForca: 0.01 }); Object.assign(pF.sol.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 140 }); pF.sol.shadow.camera.updateProjectionMatrix(); pF.sol.shadow.mapSize.set(1024, 1024); pF.sol.shadow.normalBias = 0.15; return pF; }
// corredor que vai fechando até caber só a nave de lado, e abre de novo
const vao = z => mix(mix(15, 2.7, ss(10, 46, z)), 17, ss(108, 128, z));
function montarAperto(tema, t, pal) {
  const M = Malha(), g = new T.Group(), jan = [], cid = tema === 3 || tema == null, r = (a, b) => hh(a, b, 91); const C0 = cor(t.par[0]), C1 = cor(t.par[1]);
  if (!cid) { const gelo = tema === 2, tp = gelo ? GELO : ROCHA, a = gelo ? cor('#6fb4cc') : C0, b = gelo ? cor('#cdeaf2') : C1; let k = 0; for (let z = -34; z < 190; z += 7) for (const s of [-1, 1]) for (let y = -26, j = 0; y < 34; j++) { const h = 9 + r(k, 1) * 9, rx = 9 + r(k, 2) * 4, x = s * (vao(z) + rx * 0.90 + (j % 2) * 0.5 + r(k, 3) * (z > 40 && z < 110 ? 0.9 : 3)); M.pedra({ x, z: z + (r(k, 4) - 0.5) * 3, y0: y, y1: y + h, rx, rz: 5.6, n: 7, c: mixC(a, b, r(k, 5)), cb: mixC(a, b, r(k, 5) * 0.6), topo: mixC(b, [1, 1, 1], gelo ? 0.5 : 0.12), tipo: tp, bis: 0.9, jit: 0.16, sem: k * 3 + 1, ao0: 0.55 }); y += h - 1; k++; }
    for (const [z, y, x, rx, h] of [[64, 9, 0.4, 7, 7], [86, -17, -0.5, 7, 8], [100, 10, 0.2, 8, 6]]) M.pedra({ x, z, y0: y, y1: y + h, rx, rz: 4, n: 8, c: mixC(a, b, 0.5), topo: b, tipo: tp, bis: 1, jit: 0.2, sem: z, ao0: 0.7 });
  } else { let k = 0; const caixa = (x0, x1, y0, y1, z0, z1, c) => { const Q = (a, b, c_, d, n) => M.quad(a, b, c_, d, c, c, c, c, MACIO, [0.6, 0.6, 1, 1], hh(k++, 2), 0, n); Q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]); Q([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0]); Q([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1]); Q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]); Q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]); };
    const PA = ['#3a2f3c', '#2f3550', '#44352f', '#2c4048', '#3c3852'].map(cor); for (const s of [-1, 1]) for (let z = -40, i = 0; z < 190; i++) { const L = 15 + r(i, s + 5) * 9, zc = z + L / 2, x = s * vao(zc), al = 20 + r(i, s + 9) * 26, c = PA[Math.floor(r(i, s + 3) * 5)]; caixa(Math.min(x, x + s * 16), Math.max(x, x + s * 16), -34, al, z, z + L - 0.5, c); caixa(Math.min(x - s * 0.3, x + s * 16.2), Math.max(x - s * 0.3, x + s * 16.2), al, al + 0.9, z - 0.2, z + L - 0.3, mixC(c, [1, 1, 1], 0.12));
        for (let y = -32; y < al - 2.5; y += 3.3) { caixa(Math.min(x - s * 0.14, x), Math.max(x - s * 0.14, x), y - 0.35, y - 0.1, z, z + L - 0.5, mixC(c, [1, 1, 1], 0.08)); for (let w = z + 1.2; w < z + L - 2; w += 2.5) jan.push([x - s * 0.03, y + 1.2, w + 0.6, s, r(Math.round(w * 7), Math.round(y * 3) + s)]); } z += L; }
    // andaimes, passarela e cabos atravessando o vão
    for (const [z, y] of [[60, 8.5], [83, -9.5], [101, 9.5]]) { caixa(-5, 5, y, y + 0.7, z, z + 2.2, cor('#b06a2c')); caixa(-5, 5, y + 1.8, y + 2.0, z, z + 0.25, cor('#e0b040')); for (let x = -4; x <= 4; x += 2) caixa(x, x + 0.18, y + 0.7, y + 1.9, z, z + 0.2, cor('#e0b040')); }
    for (const z of [54, 72, 94]) for (const y of [6.3 + hh(z, 1) * 3, -7 - hh(z, 2) * 3]) caixa(-6, 6, y, y + 0.09, z, z + 0.09, cor('#14121c')); }
  g.add(pal.malha(M)); if (jan.length) { const m = new T.InstancedMesh(minha(new T.PlaneGeometry(1.5, 1.9)), minha(new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })), jan.length), o = new T.Object3D(), c = new T.Color(); jan.forEach(([x, y, z, s, q], i) => { o.position.set(x - s * 0.02, y, z); o.rotation.y = -s * Math.PI / 2; o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (q > 0.66) c.set(q > 0.93 ? '#8fd8e8' : q > 0.8 ? '#ffd48a' : '#d99a54'); else c.set('#151a2e'); m.setColorAt(i, c); }); m.frustumCulled = false; g.add(m); minha({ dispose: () => m.dispose() }); }
  fora.add(g); return { g };
}
let pedC = null, oT = null, cT = null; const por = (m, x, y, z, s, r, g, b, e = 0) => { if (m.count >= m.instanceMatrix.count) return; oT = oT || new T.Object3D(); cT = cT || new T.Color(); oT.position.set(x, y, z); oT.rotation.set(e, e * 1.7, 0); oT.scale.set(s, s, s); oT.updateMatrix(); m.setMatrixAt(m.count, oT.matrix); m.setColorAt(m.count, cT.setRGB(r, g, b)); m.count++; }, fechar = m => { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; };
function vestirNave(t) { const k = D.pilotos[D.eu || 0].kit || {}; N3.ajustarClone(naveK, { ...(k.vis || {}), cor: k.cor, cor2: k.cor2, tempo: t, piso: D.t.noite ? 0.26 : 0.10 }); naveK.raiz.traverse(o => { if (o.userData.vidro) o.visible = false; }); mini.b.animar(t); }
function renderFora(w, h, d) { const F = fora.userData; F.sol.position.copy(d).multiplyScalar(60).add(naveK.g.position); F.sol.target.position.copy(naveK.g.position); ren.setViewport(0, 0, w, h); ren.clear(); ren.render(fora, cam); }
function chamas(t, q0) { const a = Vv(0, 0, 0); for (const b of naveK.bocais) { b.getWorldPosition(a); const f = Vv(0, 0, -1).applyQuaternion(q0); for (let i = 0; i < 6; i++) { const u = i / 6, s = b.scale.x * (0.42 - u * 0.30) * (0.9 + 0.2 * Math.sin(t * 50 + i)); por(ap.fa, a.x + f.x * u * 2.6, a.y + f.y * u * 2.6, a.z + f.z * u * 2.6, Math.max(0.03, s * 0.8), 1, 0.92 - u * 0.5, 0.65 - u * 0.55); } } }
// a passagem apertada: 3 tomadas (atrás da nave, de frente em câmera lenta, e do lado de fora quando ela escapa)
function pintarAperto(u, t, w, h) {
  const z = u < 1.05 ? mix(-26, 34, (u / 1.05) ** 0.92) : u < 2.35 ? mix(50, 88, (u - 1.05) / 1.30) : mix(96, 186, (u - 2.35) / 0.95), rola = Math.PI / 2 * ss(12, 42, z) * (1 - ss(112, 128, z)) + Math.sin(t * 9) * 0.03, x = 0.35 * Math.sin(z * 0.13) * (1 - ss(108, 125, z)), y = 0.6 * Math.sin(z * 0.09), sub = -0.10 * ss(118, 140, z);
  const g = naveK.g; g.position.set(x, y, z); g.quaternion.setFromEuler(new T.Euler(sub, 0, rola, 'YXZ')); ap.g.visible = true; cam.aspect = w / h; cam.near = 0.3; cam.far = 420; cam.up.set(0, 1, 0); const j = tremor(t, 0.05 + 0.12 * ss(30, 50, z), 3);
  if (u < 1.05) { cam.fov = 74; cam.position.set(1.8 + j[0], 3.6 + j[1], z - 12.5); cam.lookAt(x * 0.5, 0.6, z + 14); } else if (u < 2.35) { const k = (u - 1.05) / 1.3; cam.fov = 66; cam.position.set(mix(0.9, -0.7, k) + j[0], mix(-4.6, -1.2, k) + j[1], z + mix(13.5, 10.0, k)); cam.lookAt(x, y + 0.4, z); } else { const k = (u - 2.35) / 0.95; cam.fov = 62; cam.position.set(6.4, 2.2, 142); const q = Vv(x, y, Math.min(z, 176)); cam.lookAt(q.x * 0.6, q.y + 0.2, k < 0.62 ? q.z : mix(q.z, 176, k)); }
  cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const ps = { alt: 44, nev: 0, par: 0 }, q0 = new T.Quaternion(); mundo(ps, q0, t, z * 2, 0.35); const d = iluminar({ alt: 60, nev: 0, par: 0.25 }, q0, t, D.t, pF.U, 'fora'), F = fora.userData; F.sol.intensity = F.sF * 0.8; F.hemi.intensity = F.hF; pF.sol.target.position.set(0, 0, z + 6); pF.sol.position.copy(d).multiplyScalar(70).add(pF.sol.target.position);
  vestirNave(t); ap.fa.count = ap.po.count = 0; g.updateMatrixWorld(true); chamas(t, g.quaternion);
  if (z > 44 && z < 112) for (let i = 0; i < 70; i++) { const v = (t * (u < 2.35 && u > 1.05 ? 1.6 : 3.2) + hh(i, 1)) % 1, s = i % 2 ? 1 : -1, c = Math.floor(t * 1.6 + hh(i, 1)), y0 = (hh(i, c, 2) - 0.5) * 3; por(ap.fa, x + s * (vao(z) - 0.15 - v * hh(i, 5) * 2.2), y + y0 + (hh(i, c, 3) - 0.35) * v * 5, z - 1 - v * 9, 0.075 * (1 - v) + 0.015, 1, 0.80 - v * 0.4, 0.35 - v * 0.3); }   // faíscas raspando
  if (z > 50) for (let i = 0; i < 60; i++) { const v = (t * 0.9 + hh(i, 11)) % 1, s = i % 2 ? 1 : -1, z0 = Math.min(z, 124) - 3 - hh(i, 13) * 16, big = z > 112 ? 1.9 : 1, cz = 0.75 + hh(i, 4) * 0.4, pc = pedC || (pedC = cor(D.t.par[1])); por(ap.po, s * (vao(z0) - 0.5 - v * 1.4) * (z > 118 ? 0.6 : 1), (hh(i, 12) - 0.5) * 14 - v * 5, z0 + (z > 112 ? v * 14 : 0), (0.10 + hh(i, 14) ** 2 * 0.42) * big * (1 - v * 0.55), pc[0] * cz + 0.05, pc[1] * cz + 0.05, pc[2] * cz + 0.05, i + t * 3); }
  fechar(ap.fa); fechar(ap.po); renderFora(w, h, d);
}
// GoPro colada na asa, virada pro cockpit
function pintarAsa(u, t, w, h) {
  const ps = pose('subida', u), q = quat(ps), g = naveK.g; g.position.set(0, 0, 0); g.quaternion.identity(); ap.g.visible = false; const L = naveK.meia || 4, [jx, jy] = tremor(t, ps.tr * 0.05, 5), [, yb, zb] = naveK.cab, ax = -Math.min(L * 0.86, 4.6);
  cam.fov = 72; cam.aspect = w / h; cam.near = 0.12; cam.far = 400; cam.up.set(0, 1, 0); const alta = naveK.ancoras.asa[1] > yb - 0.15; cam.position.set((alta ? -2.5 : Math.max(ax, -3.3)) + jx, (alta ? naveK.ancoras.asa[1] + 1.75 : yb + 1.25) + jy, zb + (alta ? 2.5 : 1.9)); cam.lookAt(0.30, yb + 0.42, zb - 0.35); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); zAc += 0; mundo(ps, q, t, 4000 + u * 190, 0.5);
  const d = iluminar(ps, q, t, D.t, pF.U, 'fora'), F = fora.userData, cl_ = pF.U.uSol.value; F.sol.intensity = F.sF * (cl_.x / D.t.solC[0]); F.hemi.intensity = F.hF * (1 + ps.nev * 0.7); pF.sol.target.position.set(0, 0, 0); pF.sol.position.copy(d).multiplyScalar(60);
  vestirNave(t); const G = forca('subida', u); mini.b.grupos.cabeca.rotation.x += lim(-(G.y + 9.8) * 0.012, 0.35); mini.b.grupos.cabeca.rotation.y += 0.35 * Math.sin(u * 1.6); ap.fa.count = ap.po.count = 0; g.updateMatrixWorld(true); chamas(t, g.quaternion); const nv = 0.25 + ps.nev; for (let i = 0; i < 46 * nv; i++) { const v = (t * 2.6 + hh(i, 21)) % 1, a = hh(i, 22) * 6.283, r = 3.4 + hh(i, 23) * 7; const x = 0.5 + Math.cos(a) * r, y = 1 + Math.sin(a) * r; if (x < ax + 1.2 && Math.abs(y - yb - 1.5) < 2) continue; por(ap.po, x, y, mix(26, -22, v), 0.10 + hh(i, 24) * 0.30 * nv, 0.95, 0.96, 1, i); }
  fechar(ap.fa); fechar(ap.po); renderFora(w, h, d);
}

// ---------- quadro ----------
// tipo 'entra' | 'sai'; a = segundos desde o começo da cena. Devolve quem está falando ({ i, txt 0..1 }) pro jogo escrever a fala
export function fala(tipo, a) { const n = D.pilotos.length; if (tipo === 'entra') { if (n === 1) return a > FALA1 + SOLO2 + 0.4 ? null : a < FALA1 ? { i: 0, a } : { i: 0, a: a - FALA1, lembrete: true }; if (a > FALA1 + (n - 1) * POR_FALA) return null; const i = Math.min(n - 1, Math.max(0, Math.floor((a - (FALA1 - POR_FALA)) / POR_FALA))); return { i, a: i ? a - (FALA1 - POR_FALA) - i * POR_FALA : a }; }
  const b = a - APERTO, tot = FALA2 + (n - 1) * POR_FALA; if (b < 0 || b > tot) return null; if (b < 1.15) return { i: 0, a: b, uau: true }; const c = b - 1.15, i = Math.min(n - 1, Math.floor(Math.max(0, c - (FALA2 - 1.15 - POR_FALA)) / POR_FALA)); return { i, a: i ? c - (FALA2 - 1.15 - POR_FALA) - i * POR_FALA : c }; }
export const voo = (modo, u) => { const p = pose(modo, u); return { alt: p.alt, tr: p.tr, nev: p.nev }; };   // pro som do motor
export const trecho = (tipo, a) => { const n = D ? D.pilotos.length : 1, ex = (n - 1) * POR_FALA; if (tipo === 'entra') return a < FALA1 + exE(n) ? ['fala', a] : ['mergulho', a - FALA1 - exE(n)]; if (a < APERTO) return ['aperto', a]; if (a < APERTO + FALA2 + ex) return ['alivio', Math.max(0, a - APERTO - (a - APERTO > 1 ? Math.min(ex, a - APERTO - 1) : 0))]; return ['subida', a - APERTO - FALA2 - ex]; };
export function desenhar(ctx, tipo, a, tempo, W, H, nit, alpha = 1) {
  if (!pronta() || !pilotos.length) return false; const w = Math.round(W * nit), h = Math.round(H * nit); if (ren.domElement.width !== w || ren.domElement.height !== h) ren.setSize(w, h, false);
  const dt = tUlt == null ? 0.016 : cl(tempo - tUlt, 0, 0.1); tUlt = tempo; nQ++; const [modo, u] = trecho(tipo, a);
  if (modo === 'aperto' && naveK) pintarAperto(u, tempo, w, h); else if (modo === 'subida' && naveK) pintarAsa(u, tempo, w, h);
  else { const f = fala(tipo, a), n = pilotos.length; pilotos.forEach((p, i) => { const ui = Math.max(0, u - i * 0.10), ps = pose(modo, ui), G = forca(modo, ui); if (i === 0) zAc += ps.vel * dt * Math.cos(ps.cai); fisica(p, G, dt, ps.tr, tempo, i); aplicar(p, tempo, u, f && f.i === i, modo === 'alivio' ? Math.exp(-u * 0.9) : modo === 'mergulho' ? ss(0.3, 1, u) * (1 - ss(2.2, 2.7, u)) : 0, i); const y0 = Math.round(h * (n - 1 - i) / n), y1 = Math.round(h * (n - i) / n); pintarDentro(ps, tempo, i, w, y1 - y0, 0, y0); }); }
  ctx.save(); ctx.globalAlpha *= alpha; ctx.imageSmoothingEnabled = true; ctx.drawImage(ren.domElement, 0, 0, W, H); ctx.restore(); return true;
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
