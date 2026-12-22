// ESTUDO DE ARTE do Rasante (não faz parte do jogo): o mesmo voo pelo cânion em dois caminhos visuais.
// Realista: malha fina, sombra e oclusão pré-calculadas, reflexo de verdade na água, metal com reflexo do céu.
// Refinado: a identidade facetada do jogo com regra única de luz, paleta fechada e HUD da mesma família.
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const P = 640, ROWS = 84, PLAT = 10, TAU = Math.PI * 2;
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, ss = (a, b, v) => { v = cl((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const wrap = (v, n) => ((v % n) + n) % n;
// ---------- ruído que se repete (o cânion é um circuito de 640 que emenda) ----------
const hs = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function ruido(x, y, px, py, s) {   // gradiente, período px/py em células
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const g = (i, j) => { const a = hs(wrap(xi + i, px), py ? wrap(yi + j, py) : yi + j, s) * TAU; return Math.cos(a) * (fx - i) + Math.sin(a) * (fy - j); };
  return mix(mix(g(0, 0), g(1, 0), u), mix(g(0, 1), g(1, 1), u), v) * 1.5;
}
function fbm(x, y, px, py, s, o) { let v = 0, a = 0.5; for (let i = 0; i < o; i++) { v += a * ruido(x, y, px, py, s + i); x *= 2; y *= 2; px *= 2; py *= 2; a *= 0.5; } return v; }
const cx = z => 15 * Math.sin(TAU * z / P * 2) + 8 * Math.sin(TAU * z / P * 5 + 1);

// ---------- forma do cânion ----------
const SOL = new T.Vector3(0.66, 0.66, -0.36).normalize();
const topo = [], lat = [];
function parede(l, z, y) {   // distância do meio do rio até a rocha, na altura y
  const u = z / P, s = l * 50 + 7;
  const l1 = 19 + 7 * ruido(u * 8, 0.5, 8, 0, s + 1), l2 = 37 + 8 * ruido(u * 6, 0.5, 6, 0, s + 2);
  let d = 12.5 + 3 * ruido(u * 10, 0.2, 10, 0, s + 3);
  d += y < 3 ? Math.max(y, -3) * 1.5 : 4.5 + (y - 3) * 0.13;
  d += ss(l1 - 1.3, l1 + 1.3, y) * (4 + 3 * ruido(u * 12, 0.7, 12, 0, s + 4)) + ss(l2 - 1.3, l2 + 1.3, y) * (6 + 4 * ruido(u * 10, 0.7, 10, 0, s + 5));
  const k = ss(1, 9, y);
  d += k * 6.5 * ruido(u * 14, y * 0.012, 14, 0, s + 6);                                   // contrafortes grandes
  d -= k * 3.4 * Math.pow(1 - Math.abs(ruido(u * 44, y * 0.02, 44, 0, s + 7)), 3);          // caneluras verticais
  d += k * 1.1 * ruido(0.5, y * 0.55, 4, 0, s + 8) + k * 0.7 * ruido(u * 90, y * 0.9, 90, 0, s + 9);  // camadas duras e moles
  d += (0.25 + k * 0.7) * fbm(u * 160, y * 0.25, 160, 0, s + 10, 3);
  return d;
}
function prepararForma() {
  for (const l of [0, 1]) {
    const Tp = new Float32Array(P), X = new Float32Array(P * (ROWS + 1));
    for (let z = 0; z < P; z++) { Tp[z] = 54 + 15 * ruido(z / P * 9, 0.3, 9, 0, l * 50 + 90) + 5 * ruido(z / P * 40, 0.3, 40, 0, l * 50 + 91); for (let r = 0; r <= ROWS; r++) X[z * (ROWS + 1) + r] = parede(l, z, -3 + (Tp[z] + 3) * r / ROWS); }
    topo.push(Tp); lat.push(X);
  }
}
function latEm(l, z, y) {
  z = wrap(z, P); const a = Math.floor(z) % P, f = z - Math.floor(z), b = (a + 1) % P, tp = mix(topo[l][a], topo[l][b], f);
  if (y > tp) return 1e3;
  const r = cl((y + 3) / (tp + 3) * ROWS, 0, ROWS - 0.001), i = Math.floor(r), g = r - i, X = lat[l], n = ROWS + 1;
  return mix(mix(X[a * n + i], X[a * n + i + 1], g), mix(X[b * n + i], X[b * n + i + 1], g), f);
}
function sombra(x, y, z) {   // 1 = sol, 0 = sombra (marcha até o sol pela forma do cânion)
  let m = 1;
  for (let t = 1.5; t < 130; t *= 1.13) { const X = x + SOL.x * t, Y = y + SOL.y * t, Z = z + SOL.z * t; if (Y > 78) break; const d = X - cx(Z), g = latEm(d < 0 ? 0 : 1, Z, Y) - Math.abs(d); m = Math.min(m, 0.5 + g / t * 9); if (m <= 0) return 0; }
  return cl(m, 0, 1);
}
const DIRS = []; for (let i = 0; i < 9; i++) { const y = 0.15 + 0.8 * (i + 0.5) / 9, a = i * 2.4, r = Math.sqrt(1 - y * y); DIRS.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
function ceuVisto(x, y, z) { let v = 0; for (const [a, b, c] of DIRS) { let livre = 1; for (let t = 2; t < 70; t *= 1.55) { const X = x + a * t, Z = z + c * t, d = X - cx(Z); if (latEm(d < 0 ? 0 : 1, Z, y + b * t) < Math.abs(d)) { livre = 0; break; } } v += livre; } return v / 9; }

// ---------- textura de detalhe que se repete: normal (RG), altura (B), manchas (A) ----------
function texDetalhe() {
  const N = 512, h = new Float32Array(N * N), d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N; const w = fbm(u * 6, v * 6, 6, 6, 5, 2); const c = Math.abs(ruido(u * 9 + w, v * 9 + w, 9, 9, 61)); h[y * N + x] = 0.55 * fbm(u * 7 + w * 0.6, v * 7, 7, 7, 11, 6) + 0.22 * Math.min(1, c * 7) + 0.12 * ruido(u * 90, v * 90, 90, 90, 31); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    d[i * 4] = cl(128 - dx * 900, 0, 255); d[i * 4 + 1] = cl(128 - dy * 900, 0, 255); d[i * 4 + 2] = cl(120 + h[i] * 230, 0, 255); d[i * 4 + 3] = cl(128 + 210 * fbm(x / N * 4, y / N * 4, 4, 4, 77, 4), 0, 255);
  }
  const t = new T.DataTexture(d, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

const U = { uT: { value: 0 }, uSol: { value: SOL }, uDet: { value: null }, uRef: { value: null }, uTela: { value: new T.Vector2() }, uMir: { value: 1 }, uNave: { value: new T.Vector3() } };
const GLSL = `precision highp float; uniform float uT; uniform vec3 uSol; uniform sampler2D uDet;
vec3 filme(vec3 c){ c*=.80; float lm=dot(c,vec3(.25,.6,.15)); c=max(mix(vec3(lm),c,1.12),0.); c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=clamp(c,0.,1.); return pow(c,vec3(1./2.2)); }
vec3 ceuReal(vec3 d){ float h=max(d.y,0.); vec3 c=mix(vec3(.80,.70,.60),vec3(.085,.205,.47),pow(h,.45)); float s=max(dot(d,uSol),0.);
  vec2 q=d.xz/(d.y+.16)*.09; float n=texture2D(uDet,q+uT*.0006).a*.65+texture2D(uDet,q*vec2(2.9,1.3)).a*.35; c=mix(c,vec3(1.05,.95,.86),smoothstep(.52,.86,n)*.6*smoothstep(.0,.25,h));
  return c+vec3(1.,.72,.42)*(pow(s,6.)*.22+pow(s,60.)*.5+smoothstep(.9994,.9997,s)*18.); }
`;
const mats = {};
// ---------- 1) REALISTA ----------
function rochaReal() {
  return new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide, vertexShader: `attribute vec2 luz; uniform float uMir; varying vec3 vP,vN,vW; varying vec2 vL;
    void main(){ vec4 p=vec4(position,1.); vec3 n=normal;
    #ifdef USE_INSTANCING
      p=instanceMatrix*p; n=normalize(mat3(instanceMatrix)*n);
    #endif
      vP=p.xyz; vN=n; vL=luz; vec4 w=modelMatrix*p; vW=w.xyz; w.y*=uMir; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: GLSL + `uniform float uMir; varying vec3 vP,vN,vW; varying vec2 vL;
    void main(){ if(uMir<0.&&vW.y<-.05) discard;
      vec3 n=normalize(vN); vec3 a=abs(n); a=pow(a,vec3(4.)); a/=a.x+a.y+a.z;
      vec4 g1=texture2D(uDet,vP.zy*.05), g2=texture2D(uDet,vP.zy*.25+.3), t1=texture2D(uDet,vP.xz*.0625), t2=texture2D(uDet,vP.xz*.25), f1=texture2D(uDet,vP.xy*.05);
      vec4 g=g1*(a.x)+t1*a.y+f1*a.z; vec4 f=g2*(1.-a.y)+t2*a.y;
      vec2 b=(g.rg-.5)*1.3+(f.rg-.5)*.95; n=normalize(n+(a.y>.5?vec3(b.x,0.,b.y):vec3(b.x*.35,b.y,b.x)));
      // arenito: camadas finas com ondulação, verniz escuro escorrendo, areia nas prateleiras
      float y=vP.y+(g.a-.5)*2.4+sin(vP.z*.0393)*1.3; float s1=texture2D(uDet,vec2(.13,y*.021)).b, s2=texture2D(uDet,vec2(.71,y*.11)).b;
      vec3 c=mix(vec3(.235,.078,.040),vec3(.41,.185,.095),smoothstep(.36,.66,s1)); c=mix(c,vec3(.56,.36,.235),smoothstep(.58,.74,s2)*.6); c=mix(c,vec3(.17,.06,.038),smoothstep(.44,.34,s2)*.6); c*=.55+.85*f.b; c*=.72+.56*g.b;
      float v=texture2D(uDet,vec2(vP.z*.03125,vP.y*.004)).a; c=mix(c,vec3(.085,.05,.045),smoothstep(.56,.8,v)*.62*(1.-a.y));
      float ar=smoothstep(.5,.82,vN.y+(f.b-.5)*.45); c=mix(c,vec3(.40,.235,.14)*(.75+.5*f.b),ar);
      float mol=1.-smoothstep(.2,1.5,vP.y+(f.b-.5)); c*=mix(1.,.42,mol);
      float sh=smoothstep(.25,.75,vL.x+(g.b-.5)*.35), ao=vL.y*mix(.55,1.1,g.b); float nl=max(dot(n,uSol),0.);
      vec3 L=vec3(1.,.72,.47)*4.6*nl*sh; L+=mix(vec3(.30,.40,.62),vec3(.40,.50,.72),n.y*.5+.5)*(.07+.80*ao);
      L+=vec3(.52,.21,.10)*(.42*(1.-ao)+.14)*(1.-.4*a.y);   // luz que rebate da parede da frente
      vec3 col=c*L; float dist=length(vW-cameraPosition); vec3 d=normalize(vW-cameraPosition);
      col=mix(col,vec3(.62,.55,.52)+vec3(.5,.33,.16)*pow(max(dot(d,uSol),0.),5.),1.-exp(-dist*.00085));   // ar entre você e o fundo: bem de leve
      gl_FragColor=vec4(filme(col),1.); }` });
}
function aguaReal() {
  return new T.ShaderMaterial({ uniforms: U, vertexShader: `attribute float beira; varying vec3 vP,vW; varying float vB; void main(){ vP=position; vB=beira; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: GLSL + `uniform sampler2D uRef; uniform vec2 uTela; uniform vec3 uNave; varying vec3 vP,vW; varying float vB;
    void main(){ vec2 q=vP.xz; float fl=uT*.9;
      vec2 a=texture2D(uDet,q*vec2(.0625,.025)+vec2(0.,fl*.05)).rg-.5, b=texture2D(uDet,q*vec2(.1875,.1)+vec2(.3,fl*.13)).rg-.5, c=texture2D(uDet,q*.5+vec2(-fl*.05,fl*.21)).rg-.5;
      float dist=length(vW-cameraPosition), pt=1./(1.+dist*.018); vec2 nn=(a*.55+b*.5+c*.35*pt)*.42; vec3 n=normalize(vec3(nn.x,1.,nn.y));
      vec3 V=normalize(cameraPosition-vW); float fr=.025+.975*pow(1.-max(dot(n,V),0.),5.);
      vec2 uv=gl_FragCoord.xy/uTela; vec3 r=texture2D(uRef,clamp(uv+nn*vec2(.30,.55)*pt,.002,.998)).rgb; r=pow(r,vec3(2.2)); r=r/(1.02-r*.72)*.95;
      float fundo=smoothstep(0.,7.5,vB); vec3 leito=vec3(.30,.21,.13)*(.55+.9*texture2D(uDet,q*.125+nn*.25).b);
      vec3 corpo=mix(leito*vec3(.62,.80,.62),vec3(.018,.062,.050),1.-exp(-fundo*3.6)); float tv=texture2D(uDet,q*.03125+vec2(0.,fl*.02)).a; corpo*=.65+.8*tv; corpo+=vec3(.012,.035,.026)*pow(max(nn.y*3.+.3,0.),2.);
      vec3 H=normalize(V+uSol); float br=pow(max(dot(normalize(vec3(nn.x*1.5,1.,nn.y*1.5)),H),0.),420.)*8.;
      vec3 col=mix(corpo,r,clamp(fr*1.5+.07,0.,1.))+vec3(1.,.8,.55)*br;
      float es=texture2D(uDet,q*.25+vec2(0.,fl*.16)).b*texture2D(uDet,q*.0625+vec2(.4,fl*.07)).b; float mb=(1.-smoothstep(.0,1.4,vB))*.55; col=mix(col,vec3(.72,.70,.66),smoothstep(.33,.52,es*.75+mb)*smoothstep(1.9,.2,vB)*.8);
      gl_FragColor=vec4(filme(col),1.); }` });
}
const ceuMat = f => new T.ShaderMaterial({ uniforms: U, side: T.BackSide, depthWrite: false, vertexShader: `uniform float uMir; varying vec3 vD; void main(){ vD=position; vec4 w=modelMatrix*vec4(position,1.); w.y*=uMir; gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z=gl_Position.w*.99999; }`, fragmentShader: GLSL + `varying vec3 vD; void main(){ vec3 d=normalize(vD); ${f} }` });

// ---------- 2) REFINADO: uma regra só de luz e uma paleta fechada pra tudo ----------
const PAL = `const vec3 TINTA=vec3(.075,.07,.16), AMEIXA=vec3(.27,.125,.235), CORAL=vec3(.80,.33,.22), TERRA=vec3(.66,.235,.19), CREME=vec3(.985,.80,.56), LARANJA=vec3(1.,.50,.16), AGUA=vec3(.10,.52,.55), FUNDA=vec3(.055,.30,.40), ESPUMA=vec3(.93,.97,.90);
vec3 regra(vec3 cor,float luz){ vec3 s=mix(cor*AMEIXA*2.1,AMEIXA,.42); vec3 m=mix(cor*vec3(.80,.60,.66),AMEIXA,.12); vec3 c=mix(s,m,smoothstep(.10,.30,luz)); return mix(c,cor*vec3(1.10,1.02,.92)+vec3(.05,.03,.0),smoothstep(.46,.66,luz)); }
`;
function rochaRef() {
  return new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide, vertexShader: `attribute vec4 fac; varying vec3 vP,vN; varying vec4 vF; void main(){ vP=position; vN=normal; vF=fac; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`,
  fragmentShader: GLSL + PAL + `varying vec3 vP,vN; varying vec4 vF;
    void main(){ vec3 n=normalize(vN); float y=vP.y+vF.z*1.2+sin(vP.z*.0589)*1.6; float b=fract(y/15.), aa=fwidth(y/15.)*1.2;
      vec3 c=mix(CORAL,TERRA,smoothstep(.42-aa,.42+aa,b)); c=mix(c,vec3(.93,.52,.34),smoothstep(.80-aa,.80+aa,b)*(1.-smoothstep(.90-aa,.90+aa,b)));
      c=mix(c,CREME,smoothstep(.60,.72,n.y)); c*=1.+(vF.z-.5)*.10;
      float luz=(dot(n,uSol)*.62+.30)*vF.x+.06; luz+=(vF.w-.5)*.10;
      vec3 k=regra(c,luz); k=mix(k*vec3(.70,.66,.86),k,smoothstep(-2.,20.,vP.y)*.75+.25*vF.y);         // o pé da parede esfria e escurece
      k+=vec3(.05,.10,.10)*(1.-smoothstep(0.,9.,vP.y))*(1.-vF.x*.5);                                 // luz do rio subindo
      gl_FragColor=vec4(k,1.); }` });
}
function aguaRef() {
  return new T.ShaderMaterial({ uniforms: U, vertexShader: `attribute float beira; attribute vec3 centro; uniform float uT; varying vec3 vP,vW; varying float vB,vT; void main(){ vP=position; vB=beira;
      vT=.5+.5*sin(centro.x*.9+centro.z*.31+uT*1.7)*sin(centro.z*.47-centro.x*.35+uT*2.3); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: GLSL + PAL + `uniform vec3 uNave; varying vec3 vP,vW; varying float vB,vT;
    void main(){ vec3 c=mix(FUNDA,AGUA,smoothstep(8.,1.5,vB)); c=mix(c,c*1.22+vec3(.0,.03,.03),smoothstep(.55,.60,vT)*.55); c=mix(c,c*.84,smoothstep(.36,.30,vT)*.5);
      vec3 V=normalize(cameraPosition-vW); float sol=pow(max(dot(reflect(-V,vec3(0.,1.,0.)),uSol),0.),10.); c=mix(c,CREME,smoothstep(.80,.82,vT)*smoothstep(.45,.75,sol)*.9);
      c=mix(c,CORAL*.62,smoothstep(.45,1.,1.-V.y)*.38);                                                        // a parede tinge o rio ao longe
      float on=texture2D(uDet,vP.xz*vec2(.0625,.03125)+vec2(0.,uT*.07)).a; float e=vB-(on-.5)*2.6; float aa=fwidth(e);
      float es=1.-smoothstep(.75-aa,.75+aa,e); es=max(es,(1.-smoothstep(.13,.13+aa,abs(e-1.55)))*.75); c=mix(c,ESPUMA,es);
      vec2 q=vW.xz-uNave.xz; float ab=abs(abs(q.x)-(.7+q.y*.17)), wk=(1.-smoothstep(.10,.10+fwidth(q.x)*1.5,ab-.012*q.y))*step(1.,q.y)*(1.-smoothstep(12.,34.,q.y)); c=mix(c,ESPUMA,wk*.75);   // esteira
      float sb=smoothstep(2.6,1.8,length((q-vec2(-3.,1.))*vec2(1.,.8))); c=mix(c,FUNDA*.62,sb*.6);
      gl_FragColor=vec4(c,1.); }` });
}
const solido = (cor, brilho = 0) => new T.ShaderMaterial({ uniforms: { ...U, uCor: { value: cor }, uBri: { value: brilho } }, side: T.DoubleSide, vertexShader: `varying vec3 vN,vW; void main(){ vec4 p=vec4(position,1.); vec3 n=normal;
    #ifdef USE_INSTANCING
      p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
    #endif
      vec4 w=modelMatrix*p; vW=w.xyz; vN=normalize(mat3(modelMatrix)*n); gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: GLSL + PAL + `uniform vec3 uCor; uniform float uBri; varying vec3 vN,vW; void main(){ vec3 n=normalize(cross(dFdx(vW),dFdy(vW))); vec3 V=normalize(cameraPosition-vW); if(dot(n,V)<0.) n=-n;
      vec3 k=regra(uCor,dot(n,uSol)*.55+.42); k+=CREME*smoothstep(.62,.9,1.-dot(n,V))*.35; gl_FragColor=vec4(mix(k,uCor,uBri),1.); }` });

// ---------- montagem ----------
function geo(attrs, idx) { const g = new T.BufferGeometry(); for (const [n, a, t] of attrs) g.setAttribute(n, new T.BufferAttribute(a, t)); if (idx) g.setIndex(new T.BufferAttribute(idx, 1)); return g; }
const CH = 80, real = new T.Group(), ref = new T.Group(), moveis = [];
function posR(l, z, r) {   // linha r da parede (depois do topo vira platô)
  const zz = wrap(z, P), tp = topo[l][zz], s = l ? 1 : -1, n = ROWS + 1;
  if (r <= ROWS) return [cx(z) + s * lat[l][zz * n + r], -3 + (tp + 3) * r / ROWS, -z];
  const k = r - ROWS; return [cx(z) + s * (lat[l][zz * n + ROWS] + k * k * 0.9 + k), tp + 1.2 * ruido(zz / P * 30, k * 0.4, 30, 0, 200 + l) * Math.min(1, k / 2) + k * 0.12, -z];
}
// (z do mundo = -z do trajeto; por isso o sol e o trajeto usam o mesmo sinal trocado aqui)
function montarReal(k) {
  const R = ROWS + PLAT + 1, N = CH + 1, nv = N * R * 2, p = new Float32Array(nv * 3), no = new Float32Array(nv * 3), lz = new Float32Array(nv * 2), idx = new Uint32Array(CH * (R - 1) * 12); let v = 0, q = 0;
  const a = new T.Vector3(), b = new T.Vector3();
  for (const l of [0, 1]) for (let i = 0; i < N; i++) for (let r = 0; r < R; r++, v++) {
    const z = k * CH + i, c = posR(l, z, r), z0 = posR(l, z - 1, r), z1 = posR(l, z + 1, r), r0 = posR(l, z, Math.max(0, r - 1)), r1 = posR(l, z, Math.min(R - 1, r + 1));
    p.set([c[0], c[1], -(i)], v * 3); a.set(z1[0] - z0[0], z1[1] - z0[1], -2); b.set(r1[0] - r0[0], r1[1] - r0[1], 0); a.cross(b).normalize(); if (l === 0) { if (a.x < 0 && a.y < 0.5) a.negate(); } else if (a.x > 0 && a.y < 0.5) a.negate(); if (a.y < -0.6) a.negate(); no.set([a.x, a.y, a.z], v * 3);
    const X = c[0] + a.x * 0.8, Y = c[1] + a.y * 0.8, Z = -z + a.z * 0.8; lz[v * 2] = sombraM(X, Y, Z); lz[v * 2 + 1] = r % 2 && r > 1 ? -1 : ceuM(X, Y, Z);
    if (i < CH && r < R - 1) { idx.set([v, v + 1, v + R, v + 1, v + R + 1, v + R], q); q += 6; }
  }
  for (let i = 0; i < nv; i++) if (lz[i * 2 + 1] < 0) lz[i * 2 + 1] = (lz[i * 2 - 1] + (lz[i * 2 + 3] >= 0 ? lz[i * 2 + 3] : lz[i * 2 - 1])) / 2;
  const G = geo([['position', p, 3], ['normal', no, 3], ['luz', lz, 2]], idx), m = new T.Mesh(G, mats.rochaReal); m.userData.k = k; m.userData.soFrente = true; real.add(m); moveis.push(m);
  // versão com 1/6 dos triângulos só pro reflexo (ninguém nota na água)
  const ib = []; for (const l of [0, 1]) for (let i = 0; i < CH; i += 2) for (let r = 0; r + 3 < R; r += 3) { const o = l * N * R + i * R + r; ib.push(o, o + 3, o + 2 * R, o + 3, o + 2 * R + 3, o + 2 * R); }
  const g2 = new T.BufferGeometry(); for (const a of ['position', 'normal', 'luz']) g2.setAttribute(a, G.attributes[a]); g2.setIndex(ib); const m2 = new T.Mesh(g2, mats.rochaReal); m2.userData.k = k; m2.userData.soReflexo = true; m2.visible = false; real.add(m2); moveis.push(m2);
}
const sombraM = (x, y, z) => sombraZ(x, y, z), ceuM = (x, y, z) => ceuVisto(x, y, -z);
function sombraZ(x, y, z) {
  let m = 1;
  for (let t = 1.2; t < 130; t *= 1.13) { const Y = y + SOL.y * t; if (Y > 80) break; const Z = -(z + SOL.z * t), d = x + SOL.x * t - cx(Z), g = latEm(d < 0 ? 0 : 1, Z, Y) - Math.abs(d); m = Math.min(m, 0.5 + g / t * 8); if (m <= 0) return 0; }
  return cl(m, 0, 1);
}
function montarRef(k) {
  const NL = 10, p = [], no = [], fa = [], a = new T.Vector3(), b = new T.Vector3(), n = new T.Vector3();
  const alt = [-3, 1.2, 8, 17, 19.5, 28, 36, 38.5, 48, 1e3];
  const pt = (l, i, r) => {   // malha grossa: poucos planos grandes, com quinas
    const c = wrap(i, 64), s = l ? 1 : -1, j = m => hs(c, r * 7 + l, m) - 0.5, z = i * 10 + (r === 0 || r > NL ? 0 : j(1) * 5);
    const tp = topo[l][wrap(Math.round(z), P)], y = r >= NL - 1 ? tp : Math.min(tp - (NL - 1 - r) * 0.6, alt[r] + (r > 1 ? 9 * ruido(i / 8, 0.4, 8, 0, 300 + l) + j(2) * 2 : 0));
    let d = r > 0 ? (latEm(l, z, Math.min(y, tp - 0.5)) + latEm(l, z + 4, Math.min(y, tp - 0.5)) + latEm(l, z - 4, Math.min(y, tp - 0.5))) / 3 + j(3) * 2.4 : 11; if (r === 4 || r === 7) d += 3.2; if (r === 3 || r === 6) d -= 0.8; if (r === 1) d = Math.max(d, 13.5); if (r === NL) d += 60;
    return [cx(z) + s * d, y + (r === NL ? 3 + j(4) * 5 : 0), -z];
  };
  for (const l of [0, 1]) for (let i = k * 8; i < k * 8 + 8; i++) for (let r = 0; r < NL; r++) {
    const A = pt(l, i, r), B = pt(l, i + 1, r), C = pt(l, i + 1, r + 1), D = pt(l, i, r + 1), dg = hs(wrap(i, 64), r, 9 + l) < 0.5;
    for (const t of dg ? [[A, B, C], [A, C, D]] : [[A, B, D], [B, C, D]]) {
      a.set(t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]); b.set(t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]); n.crossVectors(a, b).normalize(); if ((l ? n.x > 0 : n.x < 0) && Math.abs(n.y) < 0.8 || n.y < -0.8) n.negate();
      const g = [0, 1, 2].map(e => (t[0][e] + t[1][e] + t[2][e]) / 3), sh = sombraZ(g[0] + n.x * 2.5, g[1] + n.y * 2.5, g[2] + n.z * 2.5), ao = ceuM(g[0] + n.x * 2, g[1] + n.y * 2, g[2] + n.z * 2), rr = hs(wrap(i, 64), r * 3 + l, dg ? 5 : 6), f = p.length / 3;
      t.forEach((c, e) => { p.push(c[0], c[1], c[2] + k * CH); no.push(n.x, n.y, n.z); fa.push(sh > 0.5 ? 1 : 0.12, ao, rr, e === 2 ? 1 : 0.2); });
    }
  }
  const m = new T.Mesh(geo([['position', new Float32Array(p), 3], ['normal', new Float32Array(no), 3], ['fac', new Float32Array(fa), 4]]), mats.rochaRef); m.userData.k = k; ref.add(m); moveis.push(m);
}
function montarAgua(k) {
  { const NX = 16, p = [], be = [], idx = []; for (let i = 0; i <= CH; i += 2) for (let j = 0; j <= NX; j++) { const z = k * CH + i, w0 = latEm(0, z, 0.0) + 0.6, w1 = latEm(1, z, 0.0) + 0.6, x = mix(-w0, w1, j / NX); p.push(cx(z) + x, 0, -i); be.push(Math.min(x + w0, w1 - x) - 0.6); if (i < CH && j < NX) { const v = i / 2 * (NX + 1) + j; idx.push(v, v + 1, v + NX + 1, v + 1, v + NX + 2, v + NX + 1); } }
    const m = new T.Mesh(geo([['position', new Float32Array(p), 3], ['beira', new Float32Array(be), 1]], new Uint32Array(idx)), mats.aguaReal); m.userData.k = k; m.userData.agua = true; mats.aguaReal.side = T.DoubleSide; real.add(m); moveis.push(m); }
  { const NX = 9, p = [], be = [], ce = [], pt = (i, j) => { const z = k * CH + i * 4, zz = wrap(z, P) / 4, w = 15, dentro = j > 0 && j < NX && i > 0 && i < CH / 4, x = mix(-w, w, j / NX) + (dentro ? (hs(zz, j, 41) - 0.5) * 2.2 : 0), dz = dentro ? (hs(zz, j, 42) - 0.5) * 2.6 : 0; return [cx(z) + x, 0, -i * 4 + dz, Math.min(x + latRef(0, z), latRef(1, z) - x)]; };
    for (let i = 0; i < CH / 4; i++) for (let j = 0; j < NX; j++) { const A = pt(i, j), B = pt(i + 1, j), C = pt(i + 1, j + 1), D = pt(i, j + 1); for (const t of (i + j) % 2 ? [[A, B, C], [A, C, D]] : [[A, B, D], [B, C, D]]) { const g = [0, 1, 2].map(e => (t[0][e] + t[1][e] + t[2][e]) / 3); g[2] -= k * CH; for (const c of t) { p.push(c[0], c[1], c[2]); be.push(c[3]); ce.push(...g); } } }
    mats.aguaRef.side = T.DoubleSide; const m = new T.Mesh(geo([['position', new Float32Array(p), 3], ['beira', new Float32Array(be), 1], ['centro', new Float32Array(ce), 3]]), mats.aguaRef); m.userData.k = k; ref.add(m); moveis.push(m); }
}
const latRef = (l, z) => 11 + (13.8 - 11) * 3 / 4.2 + 0.0 * z + l * 0;
function montarPedras(k) {
  const M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), s = new T.Vector3();
  const gA = new T.IcosahedronGeometry(1, 3), pa = gA.attributes.position; for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); const d = 1 + 0.35 * ruido(v.x * 1.6 + 9, v.y * 1.6 + v.z * 1.3 + 9, 99, 99, 70) + 0.12 * ruido(v.x * 5 + 30, v.y * 5 - v.z * 4 + 30, 99, 99, 71); v.multiplyScalar(d); v.y = cl(v.y, -0.6, 0.62 + 0.1 * v.x); pa.setXYZ(i, v.x, v.y, v.z); } gA.computeVertexNormals(); const gA2 = toCreasedNormals(gA, 0.6);
  gA2.setAttribute('luz', new T.BufferAttribute(new Float32Array(gA2.attributes.position.count * 2).map((_, i) => i % 2 ? 0.55 : 0.8), 2));
  const gB = new T.IcosahedronGeometry(1, 0), L = [], tufos = [];
  for (let i = 0; i < 16; i++) { const z = k * CH + hs(k, i, 81) * CH, l = hs(k, i, 82) < 0.5 ? 0 : 1, t = 0.6 + Math.pow(hs(k, i, 83), 3) * 3, w = latEm(l, z, 0.2), d = w - 0.5 - hs(k, i, 84) * 3.2; L.push([cx(z) + (l ? 1 : -1) * d, 0.1, -z + k * CH, t, hs(k, i, 85) * 6]); }
  for (let i = 0; i < 46; i++) { const z = k * CH + hs(k, Math.floor(i / 3), 91) * CH + hs(k, i, 97) * 5, l = hs(k, i, 92) < 0.5 ? 0 : 1; let y = 1.6 + hs(k, i, 93) * 50; let best = null; for (let c = 0; c < 26; c++, y += 0.7) { if (y > topo[l][wrap(Math.round(z), P)] - 1) break; const a = latEm(l, z, y), b = latEm(l, z, y + 0.7); if (b - a > 0.95) { best = [cx(z) + (l ? 1 : -1) * (b + 0.4), y + 0.55, -z + k * CH, 0.4 + hs(k, i, 94) * 0.6, hs(k, i, 95) * 6]; break; } } if (best) tufos.push(best); }
  for (const [G, ge, mt, amp, lista] of [[real, gA2, mats.rochaReal, 1, L], [ref, gB, mats.pedraRef, 1.05, L], [real, mats.gTufo, mats.tufo, 1.5, tufos], [ref, gB, mats.mato, 1.25, tufos.filter((_, i) => i % 3 < 2)]]) {
    if (!lista.length) continue; const m = new T.InstancedMesh(ge, mt, lista.length); lista.forEach(([x, y, z, t, a], i) => { e.set(mt === mats.tufo ? 0 : a * 0.1, a, 0); m.setMatrixAt(i, M.compose(v.set(x, y, z), q.setFromEuler(e), s.set(t * amp, t * amp * (mt === mats.tufo ? 0.9 : 0.75), t * amp))); }); m.userData.k = k; m.frustumCulled = false; if (mt === mats.tufo) m.userData.soFrente = true; G.add(m); moveis.push(m);
  }
}
function materialTufo() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  for (let i = 0; i < 1500; i++) { const a = -Math.PI * hs(i, 1, 3), r = Math.sqrt(hs(i, 2, 3)), px = 64 + Math.cos(a) * r * 50 * (0.75 + 0.25 * hs(i % 23, 6, 3)), py = 120 + Math.sin(a) * r * 74 * (0.7 + 0.3 * hs(i % 17, 5, 3)), g = 38 + r * 34 + hs(i, 3, 3) * 46, q = 2 + hs(i, 4, 3) * 4; x.fillStyle = `rgb(${g * 1.02 | 0},${g | 0},${g * 0.62 | 0})`; x.beginPath(); x.ellipse(px, py, q, q * 0.5, hs(i, 7, 3) * 3, 0, 7); x.fill(); }
  const t = new T.CanvasTexture(c); mats.gTufo = (() => { const p = [], uv = [], ix = []; for (let j = 0; j < 3; j++) { const a = j * Math.PI / 3, C = Math.cos(a), S = Math.sin(a), v = j * 4; p.push(-C, -0.15, -S, C, -0.15, S, C, 1.6, S, -C, 1.6, -S); uv.push(0, 0, 1, 0, 1, 1, 0, 1); ix.push(v, v + 1, v + 2, v, v + 2, v + 3); } return geo([['position', new Float32Array(p), 3], ['uv', new Float32Array(uv), 2]], new Uint32Array(ix)); })();
  return new T.ShaderMaterial({ uniforms: { ...U, uMapa: { value: t } }, side: T.DoubleSide, vertexShader: `varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.); }`, fragmentShader: GLSL + `uniform sampler2D uMapa; varying vec2 vU; void main(){ vec4 c=texture2D(uMapa,vU); if(c.a<.45) discard; vec3 k=pow(c.rgb,vec3(2.2))*vec3(1.1,1.0,.8)*(.5+1.6*vU.y); gl_FragColor=vec4(filme(k),1.); }` });
}

// ---------- palco ----------
const cv = document.getElementById('tela'), ren = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
ren.outputColorSpace = T.LinearSRGBColorSpace; ren.toneMapping = T.NoToneMapping; ren.autoClear = false; ren.info.autoReset = false;
const cena = new T.Scene(), cam = new T.PerspectiveCamera(62, 1, 0.5, 1400), rt = new T.WebGLRenderTarget(64, 64);
U.uRef.value = rt.texture; U.uDet.value = texDetalhe();
mats.rochaReal = rochaReal(); mats.aguaReal = aguaReal(); mats.rochaRef = rochaRef(); mats.aguaRef = aguaRef();
mats.pedraRef = solido(new T.Vector3(0.72, 0.28, 0.21)); mats.mato = solido(new T.Vector3(0.30, 0.45, 0.30)); mats.tufo = materialTufo();
const esf = new T.SphereGeometry(900, 48, 32);
const ceuR = new T.Mesh(esf, ceuMat('gl_FragColor=vec4(filme(ceuReal(d)),1.);'));
const ceuB = new T.Mesh(esf, ceuMat(PAL.replace(/const vec3/, 'vec3') + ''.concat('')));
ceuB.material.fragmentShader = GLSL + PAL + `varying vec3 vD; float serra(float a,float k,float s){ float f=a*k; float i=floor(f); float h=fract(sin(i*91.7+s)*4375.5), g=fract(sin((i+1.)*91.7+s)*4375.5), u=fract(f); return mix(h,g,smoothstep(.86,.97,u)); }
  void main(){ vec3 d=normalize(vD); float h=d.y; vec3 c=mix(vec3(.99,.76,.50),vec3(.96,.58,.42),smoothstep(.02,.22,h)); c=mix(c,vec3(.42,.36,.55),smoothstep(.16,.62,h)); c=mix(c,vec3(.17,.17,.36),smoothstep(.5,1.,h));
    float s=dot(d,uSol); c=mix(c,vec3(1.,.93,.76),smoothstep(.9905,.9912,s)); c=mix(c,vec3(1.,.80,.52),smoothstep(.955,.99,s)*.45);
    float a=atan(d.x,-d.z); c=mix(c,vec3(.90,.50,.40),step(h,.05+.10*serra(a,7.,1.))); c=mix(c,vec3(.72,.34,.33),step(h,.02+.09*serra(a,11.,5.)));
    gl_FragColor=vec4(c,1.); }`;
ceuR.renderOrder = ceuB.renderOrder = -10; ceuR.frustumCulled = ceuB.frustumCulled = false; real.add(ceuR); ref.add(ceuB); cena.add(real, ref);

// nave: o mesmo modelo do jogo, com dois acabamentos
const nave = new T.Group(), nReal = new T.Group(), nRef = new T.Group(); cena.add(nave); nave.add(nReal, nRef);
const luzSol = new T.DirectionalLight(0xffd9a8, 4.2), luzCeu = new T.HemisphereLight(0x8fb0e0, 0x8a4a2a, 0.5); luzSol.position.copy(SOL).multiplyScalar(50); cena.add(luzSol, luzCeu);
const saida = `#include <dithering_fragment>\n gl_FragColor.rgb=pow(clamp((gl_FragColor.rgb*(2.51*gl_FragColor.rgb+.03))/(gl_FragColor.rgb*(2.43*gl_FragColor.rgb+.59)+.14),0.,1.),vec3(1./2.2));`;
new GLTFLoader().load('../modelos/jato_a.glb', g => {
  const b = new T.Box3().setFromObject(g.scene), c = b.getCenter(new T.Vector3()), e = 6.2 / b.getSize(new T.Vector3()).x;
  { const v = new T.Vector3(); let w = null; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (!o.isMesh) return; const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); if (!w || v.x > w.x) w = v.clone(); } }); w.sub(c).multiplyScalar(e); lD.position.set(w.x, w.y, w.z + 0.2); lE.position.set(-w.x, w.y, w.z + 0.2); }
  const copia = (alvo, f) => { const r = g.scene.clone(true); r.position.copy(c).multiplyScalar(-e); r.scale.setScalar(e); r.traverse(o => { if (o.isMesh) f(o); }); alvo.add(r); };
  const pm = new T.PMREMGenerator(ren), cs = new T.Scene(); const cm = ceuMat('vec3 c=ceuReal(d); c=min(c,vec3(5.)); if(d.y<.16) c=mix(vec3(.05,.13,.12),vec3(.34,.16,.09),smoothstep(-.4,.1,d.y)); gl_FragColor=vec4(c,1.);'); cs.add(new T.Mesh(new T.SphereGeometry(50, 32, 24), cm)); const env = pm.fromScene(cs, 0, 1, 100).texture;
  const L = new T.Color(1, 0.42, 0.10);
  copia(nReal, o => { const m = o.material.clone(), pint = /^Pintura/.test(m.name); if (pint) m.color.copy(L).multiplyScalar(1.15); else m.color.multiplyScalar(0.8); m.metalness = pint ? 0.35 : 0.72; m.roughness = pint ? 0.34 : 0.40; m.envMap = env; m.envMapIntensity = 1.1; m.flatShading = false; m.side = T.DoubleSide; o.geometry = toCreasedNormals(o.geometry, 0.55);
    m.onBeforeCompile = s => { s.uniforms.uDet = U.uDet; s.vertexShader = 'varying vec3 vQ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position;'); s.fragmentShader = 'uniform sampler2D uDet; varying vec3 vQ;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n float gs=texture2D(uDet,vQ.xz*.22).b; roughnessFactor=clamp(roughnessFactor+(gs-.5)*.55,.12,1.); vec2 pn=abs(fract(vQ.xz*vec2(.9,.6))-.5); float jt=smoothstep(.492,.499,max(pn.x,pn.y)); diffuseColor.rgb*=(.80+.4*gs)*(1.-.55*jt);').replace('#include <dithering_fragment>', saida); }; o.material = m; });
  const paleta = { p: solido(new T.Vector3(1.0, 0.47, 0.14)), e: solido(new T.Vector3(0.20, 0.21, 0.36)), v: solido(new T.Vector3(0.45, 0.86, 0.86), 0.4) };
  copia(nRef, o => { const m = o.material, l = m.color.r * 0.3 + m.color.g * 0.6 + m.color.b * 0.1; o.material = /^Pintura/.test(m.name) ? paleta.p : /idro|abine|lass/.test(m.name) ? paleta.v : m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0.1 ? solido(new T.Vector3(1, 0.86, 0.55), 1) : l > 0.45 ? solido(new T.Vector3(0.86, 0.82, 0.80)) : paleta.e; });
});
// fogo da turbina e pisca-piscas
function brilho(cor) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.2, cor); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); nave.add(s); return s; }
const fogo = [brilho('#ff9a3c'), brilho('#ff9a3c')], lE = brilho('#ff3040'), lD = brilho('#2dff7a'); fogo[0].position.set(-0.45, 0, 3.3); fogo[1].position.set(0.45, 0, 3.3); lE.position.set(-3, 0, 1.2); lD.position.set(3, 0, 1.2);

// ---------- laço ----------
let modo = 'real', px = 0, ph = 0, ax = 0, ah = 0, escala = 1, ms = 16, ult = 0, fN = 0, fT = 0, s = 30, ruimT = 0;
const parado = new URLSearchParams(location.search).get('s');
function tamanho() { const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(devicePixelRatio, 1.75) * escala; ren.setPixelRatio(1); ren.setSize(Math.round(w * d), Math.round(h * d), false); cam.aspect = w / h; cam.fov = w < h ? 66 : 50; cam.updateProjectionMatrix(); U.uTela.value.set(Math.round(w * d), Math.round(h * d)); rt.setSize(Math.round(w * d * 0.45), Math.round(h * d * 0.45)); }
export function trocar(m) { modo = m; document.body.dataset.modo = m; real.visible = nReal.visible = m === 'real'; ref.visible = nRef.visible = m === 'ref'; ms = 16; ruimT = 0; escala = 1; tamanho(); document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m)); }
function quadro(ag) {
  requestAnimationFrame(quadro); if (document.hidden) return;
  const d = ag - ult; ult = ag; const dt = Math.min(0.05, d / 1000), t = ag / 1000; if (modo === 'hoje') return;
  if (d < 250) { ms += (d - ms) * 0.05; if (ms > 21) { ruimT += d; if (ruimT > 1300 && escala > 0.5) { escala = Math.max(0.5, escala - 0.15); ruimT = 0; ms = 16; tamanho(); } } else ruimT = 0; }
  fN++; if (ag - fT > 500) { document.getElementById('fps').textContent = Math.round(fN * 1000 / (ag - fT)) + ' quadros/s · nitidez ' + Math.round(escala * 100) + '%'; fN = 0; fT = ag; }
  if (parado != null) s = +parado; else s += dt * 34; U.uT.value = t;
  px += (ax - px) * Math.min(1, dt * 5); ph += (ah - ph) * Math.min(1, dt * 5);
  for (const m of moveis) { const b = m.userData.k * CH; m.position.z = -(b + Math.round((s + P / 2 - 100 - b) / P) * P); const fr = -s - m.position.z; m.userData.longe = fr > 400 || fr < -(CH + 25); if (modo === 'ref') m.visible = !m.userData.longe; }
  // (os trechos repetem a cada 640: o deslocamento lateral também é periódico, então emenda sozinho)
  const x = cx(s) + px * 6.5, y = 7.5 + ph * 4, x1 = cx(s + 10), curva = (cx(s + 14) - 2 * cx(s) + cx(s - 14)) * 0.10, yaw = -Math.atan2(cx(s + 6) - cx(s - 6), 12);
  nave.position.set(x, y + Math.sin(t * 1.7) * 0.15, -s); nave.rotation.set((ah - ph) * 0.35, yaw, cl(-curva - (ax - px) * 0.9, -0.9, 0.9) + Math.sin(t * 1.1) * 0.03, 'YXZ'); U.uNave.value.copy(nave.position);
  const xs = cx(s - 15); cam.position.set(mix(xs, x, 0.45), 12.2 + ph * 2.2, -s + 15.5); cam.lookAt(mix(cx(s + 24), x, 0.35), 5.4 + ph * 1.5, -s - 24); cam.updateMatrixWorld();
  ceuR.position.copy(cam.position); ceuB.position.copy(cam.position); ceuR.position.y = 0; ceuB.position.y = cam.position.y;
  const sb = sombraZ(x, y, -s); luzSol.intensity += (4.2 * sb - luzSol.intensity) * Math.min(1, dt * 8);
  const f = 1.1 + 0.25 * Math.sin(t * 40); fogo.forEach(q => q.scale.setScalar(f)); const pi = Math.sin(t * 5.2) > 0 ? 0.95 : 0.4; lE.scale.setScalar(pi); lD.scale.setScalar(pi);
  ren.info.reset();
  if (modo === 'real') {   // reflexo: o mesmo mundo de cabeça pra baixo, em resolução menor
    U.uMir.value = -1; real.children.forEach(m => { const u = m.userData; m.visible = !(u.agua || u.soFrente) && !(u.longe && u.k != null); }); const y0 = nave.position.y; nave.scale.y = -1; nave.position.y = -y0;
    ren.setRenderTarget(rt); ren.clear(); ren.render(cena, cam); ren.setRenderTarget(null);
    U.uMir.value = 1; real.children.forEach(m => { m.visible = !m.userData.soReflexo && !m.userData.longe; }); nave.scale.y = 1; nave.position.y = y0;
  }
  ren.clear(); ren.render(cena, cam);
}
const toque = e => { const r = cv.getBoundingClientRect(); ax = cl((e.clientX - r.left) / r.width * 2.4 - 1.2, -1, 1); ah = cl(1.3 - (e.clientY - r.top) / r.height * 2.2, -1, 1); };
cv.addEventListener('pointerdown', toque); cv.addEventListener('pointermove', e => { if (e.pressure > 0 || e.buttons) toque(e); });
addEventListener('resize', tamanho); addEventListener('keydown', e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (k) { ax = cl(ax + k[0] * 0.4, -1, 1); ah = cl(ah + k[1] * 0.4, -1, 1); } });
document.querySelectorAll('nav button').forEach(b => b.addEventListener('click', () => trocar(b.dataset.m)));
(async () => {
  const pausa = () => new Promise(r => setTimeout(r)), bar = document.getElementById('prog'); await pausa(); prepararForma();
  for (let k = 0; k < P / CH; k++) { montarReal(k); montarRef(k); montarAgua(k); montarPedras(k); bar.style.width = (k + 1) / (P / CH) * 100 + '%'; await pausa(); }
  trocar(new URLSearchParams(location.search).get('m') || 'real'); document.getElementById('carga').remove(); window.__est = { ren, trocar }; requestAnimationFrame(quadro);
})();
