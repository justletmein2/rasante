// Perseguição no VULCÃO (pedido do Lucas, 23/12/2026): garganta de colunas de basalto, rio de lava com crosta boiando, cascatas de lava,
// vulcões em erupção no horizonte, bombas de lava caindo e brasas no ar. A lava é a luz de baixo; o céu em brasa é a luz de cima.
import { hh, cor, mix, mixC, cl, ss, suave1, Malha, texTinta } from './art3d.js';
import { criarVale, fitaArco, pick } from './vale3d.js';

const LUZ = [-0.35, 0.72, -0.60];
const COMUM = `uniform sampler2D uTinta; uniform float uT,uG; uniform vec4 uChefe; uniform vec3 uChefeCor;
vec3 quente(float t){ t=clamp(t,0.,1.); vec3 c=mix(vec3(.10,.012,.010),vec3(.72,.075,.020),smoothstep(.05,.38,t)); c=mix(c,vec3(1.,.36,.045),smoothstep(.34,.62,t)); c=mix(c,vec3(1.,.72,.20),smoothstep(.60,.84,t)); return mix(c,vec3(1.,.95,.66),smoothstep(.84,1.,t)); }
vec3 corCeu(vec3 d){ float y=d.y; vec3 c=mix(vec3(.93,.36,.12),vec3(.50,.13,.11),smoothstep(-.02,.17,y)); c=mix(c,vec3(.165,.070,.105),smoothstep(.13,.42,y)); return mix(c,vec3(.070,.050,.085),smoothstep(.40,.85,y)); }
vec3 noAr(vec3 c,vec3 w,float d){ float a=1.-exp(-max(d-50.,0.)*.0034); vec3 v=(w-cameraPosition)/max(d,.01); return mix(c,mix(corCeu(vec3(v.x,max(v.y,0.)*.8+.03,v.z)),vec3(.52,.15,.09),.35),a*.55); }
vec3 dobra(vec3 c){ vec3 e=max(c-.80,0.); return min(c,.80)+e/(1.+e*2.); }
`;
const VERT = `attribute vec3 cor; attribute vec4 aux; varying vec3 vC,vP,vN,vL; varying vec4 vA; varying float vR;
void main(){ mat4 M=modelMatrix;
#ifdef USE_INSTANCING
 M=modelMatrix*instanceMatrix;
#endif
 vec4 w=M*vec4(position,1.); mat3 R=mat3(M); vN=normalize(R*(normal/vec3(dot(R[0],R[0]),dot(R[1],R[1]),dot(R[2],R[2])))); vP=w.xyz; vL=position; vA=aux; vC=cor; vR=fract(M[3].x*.173+M[3].z*.091);
#ifdef USE_INSTANCING_COLOR
 vC*=instanceColor;
#endif
 gl_Position=projectionMatrix*viewMatrix*w; }`;
// aux: x = tipo (0 basalto, 1 crosta/cinza, 2 lava que escorre, 3 brasa), y = oclusão, z = sorteio da face, w = quina
const FRAG = COMUM + `varying vec3 vC,vP,vN,vL; varying vec4 vA; varying float vR; uniform vec3 uSolDir;
void main(){ vec3 n=normalize(vN), V=cameraPosition-vP; float d=length(V); V/=d; if(!gl_FrontFacing) n=-n; int tp=int(vA.x+.5); vec3 an=abs(n); float y=vP.y-uG;
 vec2 uv=an.y>.62?vP.xz:(an.x>an.z?vP.zy:vP.xy); float pin=texture2D(uTinta,uv*vec2(.13,.05)).r*.6+texture2D(uTinta,uv*.27).r*.4, mn=texture2D(uTinta,uv*.021+.3).g; vec3 c;
 if(tp==2){ float q=vP.y*.045+uT*.42; vec2 p=vec2(uv.x*.16,q*.55); float w=texture2D(uTinta,p*vec2(.6,.5)).g-.5, f=texture2D(uTinta,p+vec2(w*.5,0.)).g*.65+texture2D(uTinta,p*vec2(2.1,1.7)+vec2(w,uT*.05)).g*.35; c=quente(smoothstep(.30,.70,f)*.50+.32)*1.04; }
 else { vec3 b=vC*(.80+pin*.42+(mn-.5)*.35)*(.90+vA.z*.20);
  if(an.y<.55){ float jt=texture2D(uTinta,vec2(uv.x*.05,floor(vP.y*.18+vA.z*5.)*.37)).g; b*=1.-.30*smoothstep(.09,.0,abs(fract(vP.y*.18+vA.z*5.)-.5)*(1.+jt)); } else b=mix(b,vec3(.300,.262,.275),smoothstep(.40,.62,mn)*.55);
  float nl=dot(n,uSolDir), lu=smoothstep(-.15,.95,nl); vec3 amb=mix(vec3(.50,.26,.24),vec3(.52,.40,.52),n.y*.5+.5);
  c=b*(amb*mix(.35,1.,vA.y)+vec3(1.05,.56,.34)*lu*mix(.5,1.,vA.y));
  // luz da lava, subindo do rio: mais forte embaixo e nas faces viradas pra ela, tremendo devagar
  float tr=.88+.12*sin(uT*1.7+vP.x*.05+vP.z*.04), al=exp(-max(y,0.)*.095); c+=(b*1.35+.02)*vec3(1.22,.34,.07)*al*(.55+.45*max(-n.y,0.)+.35*(1.-an.y))*tr*mix(.5,1.,vA.y);
  if(tp==1){ float r=texture2D(uTinta,vP.xz*.09+vR).a; c+=quente(r*.9)*smoothstep(.55,.92,r)*.9*step(.3,n.y); }
  // rachaduras em brasa no pé da parede
  float k=texture2D(uTinta,uv*vec2(.030,.019)+.13).a, rc=smoothstep(.62,.95,k)*smoothstep(26.,1.,y)*step(.40,texture2D(uTinta,uv*.012+.6).g); c=mix(c,quente(.45+.45*k)*(.85+.15*sin(uT*2.3+vP.x)),rc*.95);
  c+=vA.w*b*vec3(1.,.62,.42)*.7; if(tp==3) c=quente(.5+.35*mn)*1.0; }
 float fr=pow(1.-abs(dot(n,V)),3.); if(tp<2) c+=vec3(.50,.17,.08)*fr*.30;
 vec3 dc=uChefe.xyz-vP; float ld=length(dc); c+=(vC+.06)*uChefeCor*max(dot(n,dc/ld)*.7+.3,0.)*pow(max(1.-ld/uChefe.w,0.),2.)*1.4;
 c=noAr(c,vP,d); gl_FragColor=vec4(dobra(c),1.); }`;
const RIO_V = `attribute vec3 rio; varying vec3 vP,vR; void main(){ vR=rio; vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
// rio = (lado, distância ao longo, distância até a margem). Placas de crosta escura boiando, com a lava viva nas rachaduras
const RIO_F = COMUM + `varying vec3 vP,vR;
vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
void main(){ vec3 V=cameraPosition-vP; float d=length(V); V/=d; float bd=vR.z; vec2 q=vec2(vR.x,vR.y+uT*8.5); vec2 wp=texture2D(uTinta,q*vec2(.020,.011)).gb-.5;
 vec2 g=q*vec2(.150,.085)+wp*2.6; vec2 ip=floor(g), fp=fract(g); float a=9.,b=9.; vec2 id=vec2(0.); for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 o=vec2(float(i),float(j)), r=o+h2(ip+o)*.86+.07-fp; float e=dot(r,r); if(e<a){ b=a; a=e; id=ip+o; } else if(e<b) b=e; }
 float borda=sqrt(b)-sqrt(a), hs=h2(id+3.).x, f1=texture2D(uTinta,q*vec2(.045,.018)+wp*.5).g, f2=texture2D(uTinta,q*vec2(.13,.055)-wp*.4).g, viva=f1*.62+f2*.38;
 float larg=mix(.08,.30,smoothstep(.42,.66,texture2D(uTinta,q*vec2(.010,.0045)+.2).g)); larg=mix(larg,.50,smoothstep(3.,.4,bd)*.6); float w=fwidth(borda)*1.3; float cr=smoothstep(larg-w,larg+.10+w,borda+(f2-.5)*.22);
 float t=.34+.46*smoothstep(.30,.70,viva)+.10*(1.-smoothstep(0.,larg+.05,borda)); vec3 lava=quente(t)*1.10;
 vec3 pl=mix(vec3(.105,.072,.085),vec3(.205,.135,.135),hs)*(.72+.6*texture2D(uTinta,q*.16).r); pl=mix(vec3(.62,.10,.03),pl,smoothstep(larg,larg+.24,borda)); pl+=quente(.5)*smoothstep(.66,.95,texture2D(uTinta,q*vec2(.05,.03)+hs).a)*.55; pl+=vec3(.55,.20,.10)*pow(1.-max(V.y,0.),3.)*.35;
 vec3 c=mix(lava,pl,cr); c=mix(c,vec3(.15,.075,.075)*(.7+.6*f2)+quente(.55)*smoothstep(.62,.95,texture2D(uTinta,q*.05).a)*.8,smoothstep(3.4,.8,bd+(viva-.5)*9.)); vec3 dc=uChefe.xyz-vP; float ld=length(dc); c+=uChefeCor*pow(max(1.-ld/uChefe.w,0.),2.)*.35; c=noAr(c,vP,d); gl_FragColor=vec4(dobra(c),1.); }`;

const PED = ['#514b5c', '#5c5364', '#443f50', '#665a66'].map(cor), PE = ['#3a2529', '#33232a'].map(cor), TOPO = cor('#6d5c60'), CINZA = cor('#7a6a6c');
const esc = (c, k) => c.map(v => v * k);
function modelos(T, mat) {
  const G = f => { const M = Malha(); f(M); return M.geo(T); }, S = {};
  // feixe de colunas de basalto (seis lados), cada uma com sua altura: cabe em 1 x 1 x 1
  for (let v = 0; v < 6; v++) S['feixe' + v] = { cap: 70, geo: G(M => {
    const R = 0.150, dx = R * 1.5, dz = R * Math.sqrt(3); let i = 0;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const x = a * dx, z = (b + (a & 1 ? 0.5 : 0)) * dz, l = Math.hypot(x, z); if (l > 0.47 + hh(v, i, 9) * 0.05) { i++; continue; }
      const h = cl(1.04 - l * l * 1.7 * (0.5 + hh(v, 3, 3)) - hh(v, i, 1) * 0.28, 0.16, 1), c = pick(PED, hh(v, i, 2)), k = 0.86 + hh(v, i, 4) * 0.26, tx = (hh(v, i, 5) - 0.5) * 0.03, tz = (hh(v, i, 6) - 0.5) * 0.03, q = R * 0.975, P = (j, r, y) => { const w = j / 6 * 6.2832; return [x + Math.cos(w) * r + tx * y, y, z + Math.sin(w) * r + tz * y]; };
      for (let j = 0; j < 6; j++) { const m = (j + 0.5) / 6 * 6.2832, fo = [Math.cos(m), 0, Math.sin(m)], sr = hh(v * 31 + i, j, 7), ym = h * (0.38 + sr * 0.3), o = l > 0.3 && Math.cos(m) * x + Math.sin(m) * z > 0 ? 1 : 0.45; M.quad(P(j, q, -0.04), P(j + 1, q, -0.04), P(j + 1, q, ym), P(j, q, ym), esc(pick(PE, sr), k), esc(pick(PE, sr), k), esc(c, k), esc(c, k), 0, [0.35 * o, 0.35 * o, o, o], sr, 0, fo); M.quad(P(j, q, ym), P(j + 1, q, ym), P(j + 1, q, h - 0.012), P(j, q, h - 0.012), esc(c, k), esc(c, k), esc(c, k * 1.12), esc(c, k * 1.12), 0, [o, o, 1, 1], sr, 0, fo); M.quad(P(j, q, h - 0.012), P(j + 1, q, h - 0.012), P(j + 1, q * 0.86, h), P(j, q * 0.86, h), esc(TOPO, 1.1), esc(TOPO, 1.1), TOPO, TOPO, 0, 1, sr, 0.45, [fo[0], 1, fo[2]]); M.tri([x + tx * h, h, z + tz * h], P(j, q * 0.86, h), P(j + 1, q * 0.86, h), TOPO, CINZA, CINZA, 0, 1, sr, 0, [0, 1, 0]); }
      i++; } }) };
  for (let v = 0; v < 3; v++) S['bloco' + v] = { cap: 150, longe: 230, geo: G(M => M.pedra({ x: 0, z: 0, y0: -0.2, y1: 0.7, rx: 0.5, rz: 0.42, n: 7, c: PED[v], cb: PE[0], topo: TOPO, bis: 0.12, jit: 0.3, incl: 0.3, sem: v * 5 + 3, ao0: 0.5 })) };
  // agulha torta (paredão do fundo)
  for (let v = 0; v < 3; v++) S['agulha' + v] = { cap: 60, geo: G(M => { M.pedra({ x: 0, z: 0, y0: -0.05, y1: 0.55, rx: 0.5, rz: 0.44, n: 7, c: PED[2], cb: PE[1], topo: TOPO, bis: 0.06, jit: 0.26, incl: 0.12, dx: 0.05, sem: v + 11, ao0: 0.4 }); M.pedra({ x: 0.06, z: 0.03, y0: 0.5, y1: 0.82, rx: 0.34, rz: 0.30, n: 6, c: PED[0], cb: PE[1], topo: TOPO, bis: 0.05, jit: 0.3, incl: 0.3, dx: 0.04, sem: v + 21, ao0: 0.5 }); M.pedra({ x: 0.10, z: 0.03, y0: 0.78, y1: 1.05, rx: 0.19, n: 5, c: PED[3], cb: PED[2], topo: TOPO, bis: 0.05, jit: 0.3, incl: 0.4, sem: v + 31, ao0: 0.6 }); }) };
  // tora queimada: tronco torto com brasa nas pontas
  S.tronco = { cap: 40, longe: 170, geo: G(M => { const g = (a, d, l, r, n, s) => { const b = a.map((q, i) => q + d[i] * l), N = 5, P = (o, R, j) => [o[0] + Math.cos(j / N * 6.283) * R, o[1], o[2] + Math.sin(j / N * 6.283) * R]; for (let j = 0; j < N; j++) M.quad(P(a, r, j), P(a, r, j + 1), P(b, r * 0.62, j + 1), P(b, r * 0.62, j), [0.13, 0.09, 0.09], [0.13, 0.09, 0.09], [0.20, 0.13, 0.12], [0.20, 0.13, 0.12], n ? 0 : 3, 1, hh(s, j, 1), 0, [Math.cos((j + 0.5) / N * 6.28), 0.1, Math.sin((j + 0.5) / N * 6.28)]); if (n) for (let i = 0; i < 2 + (n > 1 ? 1 : 0); i++) { const w = hh(s, i, 2) * 6.28, k = 0.7 + hh(s, i, 3) * 0.4; g(b, [Math.cos(w) * k, 0.75, Math.sin(w) * k], l * 0.62, r * 0.6, n - 1, s * 3 + i); } }; g([0, -0.05, 0], [0.08, 1, 0.04], 0.45, 0.06, 2, 5); }) };
  for (const k in S) S[k].mat = mat; return S;
}

export function criar(T, cena, sem, G, minha) {
  const U = { uTinta: { value: minha(texTinta(T)) }, uT: { value: 0 }, uG: { value: G }, uSolDir: { value: new T.Vector3(...LUZ).normalize() }, uChefe: { value: new T.Vector4(0, -999, 0, 1) }, uChefeCor: { value: new T.Vector3() } };
  const mat = minha(new T.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, side: T.DoubleSide })), matRio = minha(new T.ShaderMaterial({ uniforms: U, vertexShader: RIO_V, fragmentShader: RIO_F, side: T.DoubleSide }));
  cena.background = new T.Color(0x3a1616); cena.add(new T.HemisphereLight(0xc09aa8, 0xff6a24, 2.1)); const sol = new T.DirectionalLight(0xffb488, 1.9); cena.add(sol, sol.target);
  const lava = [0.9, 0.3, 0.05];
  const vale = criarVale(T, cena, sem, G, minha, {
    FRENTE: 340, ATRAS: 60, modelos: modelos(T, mat),
    *montar(k, V) {
      const { meia, margem, folga, pt, fr, fila, PASSO } = V, Ml = Malha();
      for (const l of [0, 1]) {
        const lado = l ? 1 : -1;
        fila(k, l, 9, s => meia(s) + 7.2, 5, (x, z, s, r) => { const R = Math.min(13 + r(1) * 5, (folga(x, z, s) + 1.2) * 2); if (R < 4) return; const h = 7 + 13 * suave1(s / 40, 11 + l + sem % 97) + r(3) * 4; V.por('feixe' + Math.floor(r(2) * 6), x, G - 0.4, z, [R, h, R], Math.floor(r(4) * 6) * 1.0472 + r(8) * 0.3, [0.9 + r(5) * 0.22, 0.9 + r(5) * 0.2, 0.92 + r(7) * 0.18], s); });
        yield;
        fila(k, l, 15, s => meia(s) + 21, 6, (x, z, s, r) => { const R = Math.min(21 + r(1) * 7, (folga(x, z, s) - 3) * 2); if (R < 8) return; const h = 26 + 34 * suave1(s / 30, 31 + l + sem % 89) + r(3) * 7; V.por('feixe' + Math.floor(r(2) * 6), x, G - 0.6, z, [R, h, R], r(4) * 6.283, [0.80 + r(5) * 0.18, 0.80 + r(5) * 0.16, 0.86 + r(7) * 0.14], s);
          if (r(20) < 0.26) {   // cascata de lava escorrendo do paredão até o rio, com a base brilhando
            const F = fr(s), nx = F[3] * lado, nz = -F[2] * lado, w = 1.3 + r(21) * 1.7, q = R * 0.5 + 0.5, yt = G + h * (0.55 + r(22) * 0.25), n = 5, D = meia(s) + 21 - q - margem(l, s) + 0.6, L0 = u => u < 0.55 ? [q + 0.2, mix(yt, G + 9, u / 0.55)] : [mix(q + 0.6, D + q, (u - 0.55) / 0.45), G + 9 - 8.6 * Math.sqrt((u - 0.55) / 0.45)], P = (j, i) => { const u = i / 8, [o, y] = L0(u), a = (j / n - 0.5) * 2, e = w * (0.6 + 0.9 * u) + (hh(k * 9 + i, j, 5) - 0.5) * 0.5, ab = Math.cos(a * 1.4) * 0.6; return [x + nx * (o + ab) + F[2] * a * e, y + (u > 0.55 ? 0.6 * ab : 0), z + nz * (o + ab) + F[3] * a * e]; };
            for (let i = 0; i < 8; i++) for (let j = 0; j < n; j++) Ml.quad(P(j, i), P(j + 1, i), P(j + 1, i + 1), P(j, i + 1), lava, lava, lava, lava, 2, 1, 0.5, 0, [nx, 0.4, nz]);
          } });
        yield;
        fila(k, l, 21, s => meia(s) + 43, 7, (x, z, s, r) => { if (folga(x, z, s) < 20) return; const R = 30 + r(1) * 10; V.por('agulha' + Math.floor(r(2) * 3), x, G - 1, z, [R, 52 + r(3) * 44, R], r(4) * 6.283, [0.72, 0.68, 0.76], s); });
        for (let i = 0; i < 8; i++) { const r = z => hh(k * 61 + i, l * 17 + 3, z + sem % 991), s = k * PASSO + r(1) * PASSO, t = 1.4 + r(2) * r(2) * 5, w = margem(l, s) + 0.2 + r(5) * 2.6 + t * 0.2, [x, z] = pt(s, lado * w); V.por('bloco' + Math.floor(r(6) * 3), x, G, z, t, r(7) * 6.283, [1, 0.96, 1], s); if (r(9) < 0.16) { const [a, b] = pt(s + 3, lado * (meia(s) + 2)); V.por('tronco', a, G + 0.3, b, 7 + r(10) * 5, r(11) * 6, [1, 1, 1], s); } }
        yield;
      }
      // rio de lava
      const pos = [], rio = [], NX = 6, st = 5, P = (i, j) => { const s = k * PASSO + i * st, W = meia(s) + 4, x = (j / NX * 2 - 1) * W, [a, b] = pt(s, x); return [a, G, b, x, s, W - 3.2 - Math.abs(x)]; };
      for (let i = 0; i < PASSO / st; i++) for (let j = 0; j < NX; j++) for (const v of [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i, j), P(i + 1, j + 1), P(i + 1, j)]) { pos.push(v[0], v[1], v[2]); rio.push(v[3], v[4], v[5]); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('rio', new T.Float32BufferAttribute(rio, 3)); g.computeBoundingSphere(); V.g.add(new T.Mesh(g, matRio)); if (!Ml.vazio()) V.g.add(new T.Mesh(Ml.geo(T), mat));
    },
    arco(b, V) {
      const M = Malha(), Z = fitaArco(b, V, M, (i, m) => { const q = pick(PED, hh(i + b.k, m, 21)); return m === 0 ? [PE[0], PE[0], 0, 0, 0.8] : m === 4 ? [TOPO, TOPO, 0, 0] : [q, q, 0, m === 3 || m === 5 ? 0.6 : 0]; }), f = Z.f, up = (p, d) => [p[0], p[1] + d, p[2]];
      // fios de lava escorrendo do arco (dos lados, longe de onde a nave passa) e por cima dele
      for (let i = 1; i < 14; i++) { const [x, yt, yb, w] = Z.tops[i], P = (xx, u, y) => [f[0] - f[3] * xx + f[2] * u, y, f[1] + f[2] * xx + f[3] * u]; if (hh(i, b.k, 3) < 0.5) { const h = 1.5 + hh(i, b.k, 4) * 5, e = 0.35 + hh(i, b.k, 5) * 0.7, u = -w * 1.02; M.quad(P(x - e, -w * 0.62, yt + 0.12), P(x + e, -w * 0.62, yt + 0.12), P(x + e * 0.8, u, yt - 1.2), P(x - e * 0.8, u, yt - 1.2), lava, lava, lava, lava, 2, 1, 0.5, 0, [-f[2], 1, -f[3]]); M.quad(P(x - e * 0.8, u - 0.1, yt - 1.2), P(x + e * 0.8, u - 0.1, yt - 1.2), P(x + 0.1, u - 0.2, yt - 1.2 - h), P(x - 0.1, u - 0.2, yt - 1.2 - h), lava, lava, lava, lava, 2, 1, 0.5, 0, [-f[2], 0, -f[3]]); } void yb; void up; }
      V.g.add(new T.Mesh(M.geo(T), mat));
      for (const l of [-1, 1]) { const [x, z] = V.pt(b.s, l * (Z.W + 1)); V.por('feixe' + ((b.k + l + 6) % 6), x, G - 0.5, z, [18, Z.alto ? 27 : 20, 18], b.k, [1, 0.97, 1], b.s); }
    },
    quadro(s, tempo, f) { if (tempo != null) { U.uT.value = tempo % 1000; animar(s, tempo, f); } sol.position.set(f[0] + LUZ[0] * 90, G + 100, f[1] + LUZ[2] * 90); sol.target.position.set(f[0], G, f[1]); },
  });
  // ---------- céu em brasa: vulcões no horizonte, coluna de fumaça e fontes de lava ----------
  const ceu = new T.Group(); ceu.position.y = G; cena.add(ceu);
  const VULC = []; for (let i = 0; i < 6; i++) VULC.push([-0.05 + (i ? (i % 2 ? 1 : -1) * (0.55 + Math.floor((i - 1) / 2) * 0.62 + hh(sem % 977, i, 1) * 0.2) : (hh(sem % 977, 0, 2) - 0.5) * 0.3), i ? 0.13 + hh(sem % 977, i, 3) * 0.10 : 0.52, i ? 0.20 + hh(sem % 977, i, 4) * 0.12 : 0.50]);   // [direção, altura, meia largura]
  const abob = new T.Mesh(minha(new T.SphereGeometry(900, 40, 24)), minha(new T.ShaderMaterial({ uniforms: { ...U, uV: { value: VULC.map(v => new T.Vector3(...v)) } }, side: 1, depthWrite: false, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: COMUM + `varying vec3 vD; uniform vec3 uV[6];
void main(){ vec3 d=normalize(vD); float az=atan(d.x,-d.z), y=d.y/max(length(d.xz),.001); vec3 c=corCeu(d); vec2 p=vec2(az*.22,d.y*.5);
 float n1=texture2D(uTinta,p*vec2(1.6,1.1)+vec2(uT*.0012,-uT*.0006)).g, n2=texture2D(uTinta,p*vec2(4.1,3.0)+n1*.35-vec2(uT*.002,0.)).g, nu=n1*.62+n2*.38; float m=smoothstep(.44,.62,nu+d.y*.10); c=mix(c,mix(vec3(.30,.105,.105),vec3(.105,.070,.100),smoothstep(.05,.45,d.y)),m*.85); c+=vec3(1.,.36,.10)*smoothstep(.53,.45,abs(nu-.02))*0.; c+=vec3(.95,.34,.10)*smoothstep(.06,.0,abs(nu-.50))*(1.-smoothstep(.10,.55,d.y))*.22;
 for(int i=5;i>=0;i--){ vec3 v=uV[i]; float x=az-v.x; x=atan(sin(x),cos(x)); float cone=v.y*pow(max(1.-abs(x)/v.z,0.),1.55), boca=v.y*.86; float h=min(cone,boca)+(texture2D(uTinta,vec2(x*1.6+float(i),.3)).g-.5)*.022*step(.001,cone);
  // coluna de fumaça acesa por baixo
  float sy=(y-boca)/(.95-boca), sw=v.y*(.13+.62*pow(max(sy,0.),.8)); float fx=x-.10*sy*sy; float f2=texture2D(uTinta,vec2(fx*2.4,y*1.7-uT*.020)+float(i)*.31).g*.6+texture2D(uTinta,vec2(fx*5.6,y*4.-uT*.045)).g*.4; float fu=smoothstep(1.,.45,abs(fx)/sw+(f2-.5)*1.5)*smoothstep(0.,.03,sy)*smoothstep(1.35,.35,sy); vec3 cf=mix(vec3(.135,.085,.105),vec3(.34,.18,.17),smoothstep(.42,.62,f2)); cf=mix(cf,vec3(1.,.42,.10),exp(-sy*7.)*smoothstep(.40,.60,f2)); c=mix(c,cf,fu*.94);
  // clarão e jato da erupção
  float pu=.75+.25*sin(uT*2.1+float(i)*2.); float gl=exp(-length(vec2(x,(y-boca)*.8))/(v.y*.30)); c+=vec3(1.,.40,.09)*gl*.75*pu; float ja=texture2D(uTinta,vec2(x*7./v.y*.12,y*2.6-uT*.32)+float(i)).g; float jh=(y-boca)/(v.y*.62*pu); float j2=smoothstep(.13+.45*jh,.0,abs(x)/v.y*2.1+(ja-.5)*.30)*smoothstep(1.,.2,jh)*step(0.,jh); c=mix(c,quente(.62+.5*(1.-jh)*ja*1.6),clamp(j2*1.6,0.,1.));
  if(y<h){ float k=1.-smoothstep(0.,v.y,y); vec3 r=mix(vec3(.150,.082,.100),vec3(.38,.135,.095),k*.75); r*=.82+.42*texture2D(uTinta,vec2(x*3.5,y*2.3)).g+.20*sign(x)*step(abs(x),v.z)*-1.; 
   float ve=0.; for(int q=0;q<3;q++){ float fq=float(q)-1.; float cx=fq*(.030+(boca-y)*.52)+(texture2D(uTinta,vec2(y*1.7+fq,float(i)*.2)).g-.5)*.10*(1.-y/boca); ve=max(ve,smoothstep(.012*v.y*3.+.003,0.,abs(x-cx))*smoothstep(0.,.02,boca-y)); } r=mix(r,quente(.62+.3*texture2D(uTinta,vec2(x*4.,y*3.+uT*.02)).g),ve); r=mix(r,vec3(.80,.27,.09),exp(-y*17.)*.65); c=r; }
 }
 gl_FragColor=vec4(dobra(c),1.); }` })));
  abob.renderOrder = -10; abob.frustumCulled = false; ceu.add(abob);
  // ---------- brasas, bombas de lava e fumacinha ----------
  const texBola = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.3, '#fff'); g.addColorStop(0.5, '#777'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return minha(new T.CanvasTexture(c)); })();
  const NB = 190, matB = minha(new T.MeshBasicMaterial({ map: texBola, color: 0xffffff, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })), brasas = new T.InstancedMesh(minha(new T.PlaneGeometry(1, 1)), matB, NB); brasas.frustumCulled = false; brasas.renderOrder = 6; for (let i = 0; i < NB; i++) brasas.setColorAt(i, new T.Color(1, 1, 1)); cena.add(brasas); minha({ dispose: () => brasas.dispose() });
  const NQ = 7, bombas = new T.InstancedMesh(minha(new T.IcosahedronGeometry(1, 0)), minha(new T.MeshBasicMaterial({ color: 0xff8a2a, toneMapped: false })), NQ); bombas.frustumCulled = false; cena.add(bombas); minha({ dispose: () => bombas.dispose() });
  const O = new T.Object3D(), cr = new T.Color(); let cam = null; brasas.onBeforeRender = (r, c, k) => { cam = k; };
  function animar(s, t) {
    const V = vale.V, Q = cam ? cam.quaternion : O.quaternion; let n = 0; const placa = (x, y, z, sx, sy, c, k) => { if (n >= NB) return; O.position.set(x, y, z); O.quaternion.copy(Q); O.scale.set(sx, sy, 1); O.updateMatrix(); brasas.setMatrixAt(n, O.matrix); brasas.setColorAt(n++, cr.set(c).multiplyScalar(k)); };
    // bombas: saem de trás do paredão, fazem um arco e caem no rio com respingo. Só enfeite (caem na beirada, não machucam)
    let q = 0; const F0 = V.fr(s); for (let i = 0; i < NQ; i++) { const per = 3.4 + i * 0.47, k = Math.floor(t / per + i * 0.37), u = (t / per + i * 0.37) % 1, r = z => hh(k, i * 7 + 1, z), alvo = Math.floor((s + (1 - u) * per * 115) / 1) + 60 + r(1) * 130, base = bombas.userData[i] && bombas.userData[i][0] === k ? bombas.userData[i][1] : (bombas.userData[i] = [k, alvo])[1], lado = r(2) < 0.5 ? -1 : 1, [x1, z1] = V.pt(base, lado * V.meia(base) * (0.62 + r(3) * 0.25)), [x0, z0] = V.pt(base + 40, lado * (V.meia(base) + 60)); const v = Math.min(1, u / 0.72); if (u < 0.72) { const x = mix(x0, x1, v), z = mix(z0, z1, v), y = G + mix(70, 0, v) + Math.sin(v * Math.PI) * 42, e = 1.1 + r(4) * 1.3; O.position.set(x, y, z); O.rotation.set(t * 5 + i, t * 3, 0); O.scale.setScalar(e); O.updateMatrix(); bombas.setMatrixAt(q++, O.matrix); placa(x, y, z, e * 6, e * 6, '#ff7a24', 0.8); for (let j = 1; j < 6; j++) { const w = v - j * 0.018; placa(mix(x0, x1, w), G + mix(70, 0, w) + Math.sin(w * Math.PI) * 42, mix(z0, z1, w), e * (3.4 - j * 0.45), e * (3.4 - j * 0.45), '#ff5a18', 0.6 - j * 0.09); } } else { const w = (u - 0.72) / 0.28 * per * 0.28 / 0.9; if (w < 1) for (let j = 0; j < 7; j++) { const a = j * 0.9 + i, vv = 5 + hh(k, j, 5) * 7; placa(x1 + Math.cos(a) * vv * w, G + 0.5 + (10 + hh(k, j, 6) * 12) * w - 19 * w * w, z1 + Math.sin(a) * vv * w, 1.9 * (1 - w), 1.9 * (1 - w), '#ffa03c', 1 - w); } } void F0; }
    bombas.count = q; bombas.instanceMatrix.needsUpdate = true;
    for (let i = 0; n < NB; i++) { const r = z => hh(i, 41, z), P3 = 210, d = ((r(1) * P3 - s) % P3 + P3) % P3 - 25, sC = s + d, u = (t * (0.10 + r(2) * 0.16) + r(3)) % 1, [x, z] = V.pt(sC, (r(4) * 2 - 1) * (V.meia(sC) + 6) + Math.sin(t * 1.3 + i) * 2), e = (0.16 + r(5) * 0.34) * (1 - u * 0.6); placa(x, G + u * 52, z, e * 1.8, e * 1.8, r(6) < 0.3 ? '#ffd27a' : '#ff7a2a', Math.min(1, (1 - u) * 2) * (0.6 + 0.4 * Math.sin(t * 9 + i * 3))); }
    brasas.count = n; brasas.instanceMatrix.needsUpdate = true; brasas.instanceColor.needsUpdate = true;
  }
  vale.atualizar(vale.mapa.S0, 0);
  return { ...vale.mapa, tipo: 'lava', ceu, U, cam: { VEL: 112, CAM_ANG: 13, CAM_ALT: 17, CAM_DIST: 34, DIST_CHEFE: 84, CAM_FOV: 66, CHEFE_ALT: 12 }, luzChefe: 220 };
}
