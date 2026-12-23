// O mundo de verdade das cenas de saída da perseguição: cidade (quarteirões com janelas acesas), mesas de rocha ou paredões de gelo,
// carimbados numa malha só (InstancedMesh, 1 desenho). Coordenadas do mundo: chão em y = 0, a avenida / o rio passa em x = 0.
// Antes o fundo era só um desenho borrado de pontinhos, e a cidade parecia transparente (Lucas, 23/12/2026).
import { hh, cl, ss, mix } from './art3d.js';
export const PASSO = 64, RUA = 18;   // tamanho do quarteirão e largura da rua (o chão do shader usa os mesmos números)
export const rio = z => { const d = z - 50; return 95 * Math.sin(d * 0.005) * ss(170, 520, Math.abs(d)); };
// pedaços de shader divididos com o fundo (cabine.js)
export const GLSL_CHAO = `
float hs(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float rioX(float z){ float d=z-50.; return 95.*sin(d*.005)*smoothstep(170.,520.,abs(d)); }
vec3 chaoCidade(vec2 p,float k,float t){ vec2 q=p/64., f=(fract(q+.5)-.5)*64., id=floor(q+.5); float w=.6+k*.0022; vec2 m=vec2(mix(9.,15.,step(abs(id.x),.5)*step(-190.,p.y)*step(p.y,250.)),9.); vec2 r=1.-smoothstep(m-w,m+w,abs(f)); float rua=max(r.x,r.y); vec3 c=mix(vec3(.074,.066,.105),vec3(.115,.088,.115),rua);
 float per=exp(-k*.0020); vec2 g=vec2(fract(p.y/21.)-.5,fract(p.x/21.)-.5)*21.; vec2 a=vec2(abs(abs(f.x)-8.),abs(abs(f.y)-8.)); c+=vec3(1.,.60,.24)*(exp(-(a.x*a.x+g.x*g.x)*.020)*r.x+exp(-(a.y*a.y+g.y*g.y)*.020)*r.y)*.62;
 c+=vec3(1.,.62,.28)*rua*.10;
 for(int i=0;i<2;i++){ float s=i==0?1.:-1.; vec2 e=i==0?vec2(f.x,p.y):vec2(f.y,p.x), ig=i==0?vec2(id.x,1.):vec2(id.y,2.); for(int j=0;j<2;j++){ float l=j==0?1.:-1., v=e.y*l-t*(26.+8.*hs(ig)), n=floor(v/17.), o=hs(vec2(n,ig.x*3.+ig.y+l)); vec2 u=vec2(e.x-l*3.6,(fract(v/17.)-.5)*17.); float m=step(.42,o)*exp(-(u.x*u.x*.55+u.y*u.y*.22)/(1.+k*.0016)); c+=mix(vec3(1.,.16,.10),vec3(1.,.93,.78),j==0?1.:0.)*m*1.25*(i==0?r.x:r.y); } }
 float lg=smoothstep(420.,1300.,k); return mix(c,vec3(.135,.115,.150)+vec3(.16,.11,.05)*hs(floor(p/16.))*(1.-lg*.6),lg*.86); }
vec3 chaoTerra(vec2 p,float k,vec3 a,vec3 b,vec3 agua,vec3 margem,sampler2D tx,float t){ float n=texture2D(tx,p*.0045).g, n2=texture2D(tx,p*.022+.3).r; vec3 c=mix(a,b,smoothstep(.34,.66,n))*mix(.82,1.12,n2); float d=abs(p.x-rioX(p.y))-(17.+6.*sin(p.y*.021)+(n-.5)*14.), w=1.+k*.003; c=mix(c,margem,1.-smoothstep(5.-w,5.+w,d)); vec3 g=agua*mix(.80,1.25,texture2D(tx,vec2(p.x*.02,p.y*.008-t*.05)).g); g+=vec3(.55)*smoothstep(.60,.72,texture2D(tx,vec2(p.x*.035,p.y*.012-t*.09)).b)*.30;
 if(agua.r>.9){ float v=texture2D(tx,vec2(p.x*.026,p.y*.011-t*.045)).g*.6+texture2D(tx,vec2(p.x*.070,p.y*.034-t*.12)).g*.4; g=mix(vec3(.85,.17,.03),vec3(1.,.70,.22),smoothstep(.42,.66,v)); g=mix(g,vec3(.17,.075,.075),smoothstep(.50,.40,v)*smoothstep(0.,-9.,d)*.92); c+=vec3(1.,.30,.06)*exp(-max(d,0.)*.05)*.35; }
 return mix(c,g,1.-smoothstep(-w,w,d)); }
// mar aberto visto de cima: ondulação, espuma e brilho do sol
vec3 chaoMar(vec2 p,float k,vec3 d,vec3 sol,vec3 fundo,sampler2D tx,float t){ vec2 a=texture2D(tx,p*.0062+vec2(t*.010,t*.006)).gb-.5, b=texture2D(tx,p*.021-vec2(t*.021,-t*.013)).gb-.5; float lg=exp(-k*.0012); vec3 n=normalize(vec3((a.x+b.x)*.55*lg,1.,(a.y+b.y)*.55*lg)); float f=pow(1.-max(dot(-d,n),0.),4.); vec3 c=mix(vec3(.030,.235,.360),vec3(.060,.420,.500),smoothstep(-.25,.30,a.x+b.x*.6)); float raso=smoothstep(.56,.70,texture2D(tx,p*.0016+.4).g); c=mix(c,vec3(.16,.66,.66),raso*.75); c=mix(c,fundo,f*.75); c+=vec3(1.,.95,.80)*pow(max(dot(reflect(d,n),sol),0.),60.)*.9; float pe=exp(-k*.012); vec2 e3=(texture2D(tx,p*.030+t*.02).gb-.5); c=mix(c,c*(.72+.75*texture2D(tx,p*.060+e3*.4-t*.03).g),pe); c+=vec3(.55,.62,.62)*(smoothstep(.80,.98,texture2D(tx,p*.013+e3*.1+vec2(t*.012,0.)).a)*.30*lg*(1.-pe)+smoothstep(.72,.95,texture2D(tx,p*.055+e3*.35+vec2(t*.03,0.)).a)*smoothstep(.50,.62,texture2D(tx,p*.02).g)*.55*pe); return c; }
`;
const VERT = `attribute vec4 aS; attribute float aI; varying vec3 vP; flat varying vec4 vS; varying float vY; varying vec2 vC;
float h1(float a,float b){ return fract(sin(a*12.9898+b*78.233)*43758.5453); }
void main(){ vec3 p=position; vS=aS; vY=position.y; vC=position.xz; if(aS.y>.5){ float r=.78+.38*h1(aI,aS.x)-.10*h1(aI+31.,aS.x)*step(.4,p.y); p.xz*=r; p.y+= (h1(aI+7.,aS.x)-.5)*.10*step(.3,p.y)*step(p.y,.95); }
 vec4 w=instanceMatrix*vec4(p,1.); vP=w.xyz; gl_Position=projectionMatrix*modelViewMatrix*w; }`;
const FRAG = `varying vec3 vP; flat varying vec4 vS; varying float vY; varying vec2 vC; uniform vec3 uHor,uBaixo,uNuv,uSom,uSolM,uPos,uP0,uP1,uTopoR; uniform float uNev,uT,uNoite,uBor,uLava; uniform sampler2D uTinta;
float nn(vec2 p){ return texture2D(uTinta,p).g*.62+texture2D(uTinta,p*2.3+.31).g*.38; } float hs(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){ vec3 n=normalize(cross(dFdx(vP),dFdy(vP))), v=uPos-vP; float k=length(v); n=dot(n,v)<0.?-n:n; float l=dot(n,uSolM); vec3 c;
 if(vS.y<.5){ float s=vS.x, teto=step(.6,n.y); vec3 a=mix(mix(vec3(.16,.13,.19),vec3(.12,.15,.24),step(.33,fract(s*3.1))),vec3(.11,.17,.21),step(.70,fract(s*7.7))); c=a*(.62+.50*max(l,0.)+.16*step(.5,abs(n.x)));
  float u=abs(n.x)>.5?vP.z:vP.x; vec2 q=vec2(u/2.9,vP.y/3.5), f=abs(fract(q)-.5), id=floor(q), w=fwidth(q); float o=hs(id+floor(s*97.)), ac=step(.60-.18*fract(s*13.),o), m=smoothstep(.30+w.x,.30-w.x,f.x)*smoothstep(.33+w.y,.33-w.y,f.y), lod=smoothstep(.35,1.1,max(w.x,w.y));
  vec3 luz=mix(vec3(1.,.74,.40),vec3(.52,.86,.96),step(.80,fract(o*17.)))*(.62+.45*fract(o*29.)); vec3 fach=mix(a*.35,luz,ac); c=mix(mix(c,fach,m*.95),c*.72+vec3(1.,.76,.46)*.20,lod)*(1.-teto)+c*teto;
  if(teto>.5){ vec2 b=.5-abs(vC); float bd=min(b.x*vS.z,b.y*vS.w); c=mix(a*.95,a*1.9,1.-smoothstep(.7,1.3,bd)); vec2 g=vP.xz/6.; float cx=step(.74,hs(floor(g)+s))*step(max(abs(fract(g.x)-.5),abs(fract(g.y)-.5)),.34)*step(2.,bd); c=mix(c,a*2.3,cx); c+=vec3(1.,.12,.08)*step(.86,fract(s*41.))*exp(-dot(vC,vC)*160.)*(.6+.6*sin(uT*3.+s*20.)); }
  else c+=vec3(1.,.56,.22)*exp(-vP.y*.075)*.55; }
 else { float g=vS.y-1., e=vP.y+(nn(vP.xz*.004)-.5)*22., fx=fract(e/13.); vec3 r=mix(uP0,uP1,smoothstep(.25,.35,fx)*(1.-smoothstep(.62,.80,fx))*.75+.20*nn(vP.xy*.01)); r=mix(r,uTopoR,smoothstep(.45,.80,n.y)*(.55+.45*g)); r=mix(r,uTopoR,g*smoothstep(.62,.74,vY+.16*(nn(vP.xz*.02+vP.y*.01)-.5))*.55); c=r*(.56+.70*max(l,0.)+.12*n.y)+vec3(.045,.008,.03)*(1.-max(l,0.))*(1.-g); c*=mix(.55,1.,smoothstep(0.,34.,vP.y)); c+=vec3(1.05,.32,.06)*uLava*exp(-max(vP.y,0.)*.055)*.62; }
 c=mix(c,mix(uHor,uBaixo,.35),(1.-exp(-k*.00042))*.80);
 // camada de nuvens entre a câmera e o chão
 if(uPos.y>330.&&vP.y<330.){ float q=(uPos.y-330.)/max(uPos.y-vP.y,1.); vec2 pn=mix(uPos.xz,vP.xz,q); float kn=q*k, w=.13*(1.-smoothstep(150.,1100.,kn)), a=smoothstep(.50-uBor*.05-w,.66+uBor*.06+w,nn(pn*.00055+.37)); c=mix(c,mix(uNuv,uSom,.15),a*.94*smoothstep(30.,220.,uPos.y-330.)*(1.-smoothstep(2400.,5200.,kn))); }
 c=mix(c,uNuv,clamp(uNev*1.05,0.,1.)*smoothstep(4.,60.,k)); gl_FragColor=vec4(c,1.); }`;

export function criarMassa(T, tema, U, minha) {
  const cid = tema === 3 || tema == null, L = [];
  // corredor da passagem apertada: ali quem manda são as paredes próprias da cena
  const livre = (x, z, r) => Math.abs(x) - r < 33 && z > -190 && z < 250;
  if (tema === 0) for (let i = -9; i < 10; i++) for (let j = -9; j < 17; j++) {   // Arquipélago: ilhas espalhadas no mar
    const x = i * 92 + (hh(i, j, 2) - 0.5) * 60, z = j * 92 + (hh(i, j, 1) - 0.5) * 60; if (hh(i, j, 4) > 0.20 || Math.abs(x) < 88) continue; const r = 18 + hh(i, j, 3) * 26; L.push([x, z, r * 2.1, 16 + hh(i, j, 6) * 42, r * 2.1 * (0.8 + hh(i, j, 7) * 0.5), hh(i, j, 8) * 6.28, hh(i, j, 9) * 37, 1]);
  } else if (cid) for (let i = -13; i < 13; i++) for (let j = -17; j < 23; j++) for (let q = 0; q < 4; q++) {
    const x = i * PASSO + 32 + (q % 2 ? 1 : -1) * 11.6, z = j * PASSO + 32 + (q > 1 ? 1 : -1) * 11.6, s = hh(i, j, q + 11), perto = Math.abs(x) < 170 && z > -210 && z < 290; if (hh(i, j, 77) < 0.05) continue; if (livre(x, z, 0)) continue;
    let h = 34 + hh(i, j, 5) * 46 + s * 34 + (hh(i, j, q + 31) > 0.90 ? 60 + s * 60 : 0); if (perto) h = Math.min(h, 60 + s * 22); L.push([x, z, 22 - hh(i, q, j) * 3, h, 22 - hh(j, q, i) * 3, 0, s + i * 0.13 + j * 0.07, 0]);
  } else for (let i = -14; i < 15; i++) for (let j = -18; j < 25; j++) {
    const z = j * 54 + (hh(i, j, 1) - 0.5) * 26, x0 = i * 54 + (hh(i, j, 2) - 0.5) * 26, dr = Math.abs(x0 - rio(z)), r = 30 + hh(i, j, 3) * 13; if (dr < 27 + r * 0.85 || livre(x0, z, r * 0.9) || (Math.abs(x0) - r < 26 && z > -300 && z < 470)) continue; if (hh(i, j, 4) < 0.10 && dr > 120) continue;
    const alto = 1 - 0.45 * ss(140, 520, dr), h = (54 + hh(i, j, 6) * 46) * alto; L.push([x0, z, r * 2.1, h, r * 2.1 * (0.85 + hh(i, j, 7) * 0.4), hh(i, j, 8) * 6.28, hh(i, j, 9) * 37, tema === 2 ? 2 : 1]);
  }
  let g; if (cid) { g = new T.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); g.setAttribute('aI', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1)); }
  else { const N = 9, A = [[0, 0.52], [0.38, 0.47], [0.40, 0.43], [0.80, 0.40], [0.84, 0.36], [1, 0.33]], p = [], id = [], pt = (q, a) => [Math.cos(a / N * 6.28318) * A[q][1], A[q][0], Math.sin(a / N * 6.28318) * A[q][1]], tri = (...v) => v.forEach(([q, a]) => { p.push(...(q < 0 ? [0, 1, 0] : pt(q, a))); id.push(q < 0 ? 0 : a % N); }); for (let a = 0; a < N; a++) { for (let q = 0; q < A.length - 1; q++) { tri([q, a], [q + 1, a], [q, a + 1]); tri([q, a + 1], [q + 1, a], [q + 1, a + 1]); } tri([A.length - 1, a], [-1, 0], [A.length - 1, a + 1]); } g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aI', new T.Float32BufferAttribute(id, 1)); }
  minha(g); const aS = new Float32Array(L.length * 4), topo = { value: new T.Vector3(...(tema === 0 ? [0.36, 0.60, 0.30] : tema === 4 ? [0.34, 0.27, 0.31] : tema === 2 ? [0.80, 0.89, 0.96] : [0.88, 0.60, 0.38])) };
  const m = new T.InstancedMesh(g, minha(new T.ShaderMaterial({ uniforms: { ...U, uTopoR: topo }, vertexShader: VERT, fragmentShader: FRAG, side: 2 })), L.length), o = new T.Object3D();
  L.forEach(([x, z, sx, sy, sz, a, s, tp], i) => { o.position.set(x, 0, z); o.rotation.set(0, a, 0); o.scale.set(sx, sy, sz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); aS.set([s, tp, sx, sz], i * 4); }); const at = new T.BufferAttribute(aS, 4); at.isInstancedBufferAttribute = true; at.meshPerAttribute = 1; g.setAttribute('aS', at); /* o pacote do three não traz a InstancedBufferAttribute */ m.frustumCulled = false; m.matrixAutoUpdate = true; m.visible = false; minha({ dispose: () => m.dispose() }); return m;
}
