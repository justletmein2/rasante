// A fase do espaço vista de cima: céu estrelado, Júpiter e os anéis, o buraco de minhoca (túnel) e a outra galáxia.
// Usado pelo cima3d.js no lugar do relevo. fr = quanto da fase já passou (0..1; 1 = o chefão chegou).
import { hh, cor, mix, cl, ss } from './art3d.js';
export const TRECHO = { ANEL: 0.30, MINHOCA: 0.58, GALAXIA: 0.68 };   // onde cada parte começa
export const LUZ = { luz: { solDir: [-0.55, 0.62, 0.50], sol: [0.66, 0.60, 0.50], sombra: [0.26, 0.29, 0.44], ceuLuz: [0.40, 0.46, 0.60], rebote: [0.10, 0.12, 0.18], ar: '#050914', arK: 0, hemi: [0xbcd0ff, 0x4a4a68, 1.7], solLuz: 0xfff0dc, solForca: 2.8 }, espaco: true, agua: ['#000000', '#000000', '#000000', '#000000'], espuma: '#000000', rio: 0, faixas: [] };
// céu: só depende da direção. uGal 0 = o nosso, 1 = a outra galáxia
const CEU = `precision highp float; varying vec3 vD; uniform float uGal,uT; uniform sampler2D uTinta;
float h(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float est(vec3 d,float e,float lim){ vec3 q=d*e, i=floor(q), f=fract(q)-.5; float r=h(i); vec3 o=(vec3(h(i+3.1),h(i+7.7),h(i+1.3))-.5)*.6; float l=length(f-o); return step(lim,r)*smoothstep(.16,.0,l)*(.35+.65*h(i+9.)); }
void main(){ vec3 d=normalize(vD); vec2 uv=d.xz/(1.15+abs(d.y)); float n=texture2D(uTinta,uv*.55+.1).g, n2=texture2D(uTinta,uv*1.3-.2).g, n3=texture2D(uTinta,uv*.27+.6).g; float s=est(d,46.,.90)+est(d,95.,.93)*.8+est(d,170.,.95)*.5;
 vec3 a=vec3(.014,.022,.052)+vec3(.05,.07,.13)*smoothstep(.45,.75,n*.6+n3*.4); float via=exp(-pow((uv.x*.7+uv.y*.6+.1+(n-.5)*.4)*2.6,2.)); a+=vec3(.16,.17,.25)*via*(.35+n2*.9)*(1.-smoothstep(.52,.62,n3)*.8);
 vec3 b=mix(vec3(.010,.060,.085),vec3(.05,.27,.30),smoothstep(.38,.66,n*.55+n3*.45)); b=mix(b,vec3(.78,.28,.20),smoothstep(.55,.74,n3*.5+n2*.5)*.55); b+=vec3(1.,.72,.36)*pow(max(n*.5+n2*.5-.48,0.)*3.2,2.)*.6; b*=.72;
 // espiral
 vec2 g=uv-vec2(.10,-.30); g.y*=1.7; float r=length(g), an=atan(g.y,g.x); float br=pow(.5+.5*sin(an*2.+log(r+.02)*5.5-uT*.02),2.); b+=vec3(1.,.90,.72)*exp(-r*24.)*1.1+vec3(.40,.85,.90)*br*exp(-r*6.4)*(.4+n2)*.85;
 gl_FragColor=vec4(mix(a,b,uGal)+s*mix(vec3(.95,.97,1.),vec3(1.,.95,.85),uGal),1.); }`;
export function ceu(T, minha, tinta, gal = 0) {
  const mat = minha(new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { uGal: { value: gal }, uT: { value: 0 }, uTinta: { value: null } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }', fragmentShader: CEU }));
  mat.uniforms.uTinta.value = tinta; const m = new T.Mesh(minha(new T.IcosahedronGeometry(100, 3)), mat); m.frustumCulled = false; m.renderOrder = -100; return m;
}
// boca do buraco de minhoca: disco girando com borda de luz
export function boca(T, minha, tinta) {
  const mat = minha(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uT: { value: 0 }, uA: { value: 1 }, uTinta: { value: null } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 vU; uniform float uT,uA; uniform sampler2D uTinta; void main(){ float r=length(vU), a=atan(vU.y,vU.x); if(r>1.) discard; float e=a/6.2832+log(r+.03)*.55; vec4 t1=texture2D(uTinta,vec2(e*2.+uT*.10,r*.5-uT*.35)), t2=texture2D(uTinta,vec2(e*3.-uT*.06,r*.9-uT*.6)); float br=smoothstep(.42,.72,t1.r*.5+t2.r*.5); vec3 c=mix(vec3(.02,.10,.16),vec3(.20,.78,.86),br); c+=vec3(1.,.82,.50)*smoothstep(.80,.92,r)*(1.-smoothstep(.94,1.,r))*1.3; c+=vec3(1.,.96,.85)*exp(-r*7.)*1.4; float al=(1.-smoothstep(.93,1.,r))*mix(.96,1.,br); gl_FragColor=vec4(c,al*uA); }' }));
  mat.uniforms.uTinta.value = tinta; const m = new T.Mesh(minha(new T.CircleGeometry(1, 48)), mat); m.renderOrder = -20; m.visible = false; return m;
}
// buraco negro do último chefão: o mapa de luz curvada vem pronto (img/buraco.png, assado por fonte/efeitos/buraco.py); aqui o disco gira e brilha
export function buraco(T, minha, tinta) {
  const tx = minha(new T.CanvasTexture(document.createElement('canvas'))); tx.generateMipmaps = false; tx.minFilter = tx.magFilter = T.LinearFilter; tx.flipY = false; const im = new Image(); im.onload = () => { tx.image = im; tx.needsUpdate = true; m.userData.ok = true; }; im.src = 'img/buraco.png';
  const mat = minha(new T.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, uniforms: { uT: { value: 0 }, uA: { value: 1 }, uMapa: { value: tx }, uTinta: { value: null } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vU; uniform float uT,uA; uniform sampler2D uMapa,uTinta;
vec3 pan(float j){ return texture2D(uMapa,vec2(vU.x,(j+clamp(1.-vU.y,.004,.996))/3.)).rgb; }
vec4 disco(vec3 q,float dop){ float r=q.r*16.; vec2 u=q.gb*2.-1.; float a=atan(u.y,u.x)/6.28318; float w=uT*.55; float n1=texture2DLodEXT(uTinta,vec2(a*2.-w*.55,r*.11),0.).r, n2=texture2DLodEXT(uTinta,vec2(a*3.-w*.36,r*.33+.4),0.).g, n3=texture2DLodEXT(uTinta,vec2(a-w*.25,r*.70),0.).r; float n=n1*.4+n2*.35+n3*.25;
 float d=smoothstep(2.3,3.0,r)*(1.-smoothstep(5.5,11.2,r)); d*=mix(1.,smoothstep(.30,.62,n),smoothstep(3.2,7.5,r)*.85); float b=pow(3.1/max(r,2.6),1.65)*(.72+n*.72)*(1.12-.34*dop);
 vec3 c=mix(vec3(.62,.10,.025),vec3(1.,.40,.11),smoothstep(.16,.46,b)); c=mix(c,vec3(1.,.74,.42),smoothstep(.42,.74,b)); c=mix(c,vec3(1.,.97,.92),smoothstep(.68,1.02,b)); return vec4(c*(.45+b*1.15),d); }
void main(){ vec3 q1=pan(0.),q2=pan(1.),q3=pan(2.); vec4 a=disco(q1,q3.b), b=disco(q2,.4); vec2 p=(vU-.5)*vec2(25.6,16.); float R=length(p); float fr=smoothstep(.45,.25,q1.b)*smoothstep(6.4,3.2,q1.r*16.)*step(.12,q1.r)*smoothstep(5.5,2.,R); a.rgb=mix(a.rgb,vec3(1.,.95,.89),fr*.85); a.a=max(a.a,fr*.9);
 float al=max(a.a,max(smoothstep(.35,.75,q3.r),smoothstep(3.25,2.85,R))); vec3 c=a.rgb*a.a+b.rgb*b.a*(1.-a.a)*(1.-q3.r*.0); al=max(al,b.a*.92); c+=vec3(1.,.80,.56)*pow(q3.g,2.2)*.85*(1.-a.a*.6);
 float n=texture2D(uTinta,p*.035+uT*.012).g; vec2 e=vec2(p.x*.98+p.y*.19,p.y*.98-p.x*.19); float g=exp(-length(e*vec2(.24,.46)))*(.55+n*.9)*(1.-smoothstep(.2,.7,q3.r)); float beira=smoothstep(0.,.12,vU.x)*smoothstep(1.,.88,vU.x)*smoothstep(0.,.16,vU.y)*smoothstep(1.,.84,vU.y); c+=vec3(1.,.30,.10)*g*.95; al=max(al,g*.55); c=min(c,vec3(1.)); gl_FragColor=vec4(c,al)*uA*beira; }` }));
  mat.uniforms.uTinta.value = tinta; const m = new T.Mesh(minha(new T.PlaneGeometry(25.6, 16)), mat); m.renderOrder = -5; m.visible = false; m.frustumCulled = false; return m;
}
// pedra do espaço, no formato de vértice do cima3d
export function pedraEspacial(T, sem) {
  const g0 = new T.IcosahedronGeometry(1, 2), p = g0.attributes.position, n = p.count, P = [], N = [], C = new Uint8Array(n * 4), A = new Uint8Array(n * 4), furos = [0, 1, 2, 3].map(i => { const a = hh(sem, i, 1) * 6.283, b = Math.acos(hh(sem, i, 2) * 2 - 1); return [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a), 0.30 + hh(sem, i, 3) * 0.28]; });
  const rai = (x, y, z) => { let r = 1 + 0.20 * Math.sin(x * 2.3 + sem) * Math.cos(y * 2.1 - sem) + 0.13 * Math.sin(z * 4.1 + x * 3 + sem * 2) + 0.06 * Math.sin(y * 8 + sem) * Math.sin(x * 7); for (const f of furos) { const d = Math.hypot(x - f[0], y - f[1], z - f[2]) / f[3]; if (d < 1.25) r += d < 1 ? -0.17 * (1 - d * d) : 0.05 * (1.25 - d) * 4; } return r; };
  for (let i = 0; i < n; i += 3) { const v = [0, 1, 2].map(k => { const x = p.getX(i + k), y = p.getY(i + k), z = p.getZ(i + k), r = rai(x, y, z); return [x * r, y * r * 0.86, z * r]; }), [a, b, c] = v, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], q = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...q) || 1, s = 0.90 + hh(sem, i, 9) * 0.2;
    v.forEach((o, k) => { P.push(...o); N.push(q[0] / l, q[1] / l, q[2] / l); const j = (i + k) * 4, e = Math.hypot(...o); C[j] = 158 * s; C[j + 1] = 142 * s; C[j + 2] = 136 * s; C[j + 3] = 0; A[j] = 255 * cl(0.35 + (e - 0.72) * 1.7, 0.3, 1); A[j + 1] = hh(sem, i, 5) * 255; A[j + 2] = e > 1.12 ? 200 : 0; }); }
  g0.dispose(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('cor4', new T.BufferAttribute(C, 4, true)); g.setAttribute('aux', new T.BufferAttribute(A, 4, true)); return g;
}

export function criar(T, cena, minha, tinta, matVoo) {
  const sky = ceu(T, minha, tinta), U = sky.material.uniforms; cena.add(sky);
  // Júpiter: faixas que correm, mancha vermelha e a noite de um lado
  const jm = minha(new T.ShaderMaterial({ uniforms: { uT: { value: 0 }, uTinta: { value: null }, uSol: { value: new T.Vector3(-0.72, 0.45, 0.52).normalize() } }, vertexShader: 'varying vec3 vN,vP; void main(){ vN=normalize(mat3(modelMatrix)*normal); vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vN,vP; uniform float uT; uniform sampler2D uTinta; uniform vec3 uSol; void main(){ vec3 p=normalize(vP); float la=p.z*.94+p.x*.34, lo=atan(p.x*.94-p.z*.34,p.y)/6.2832; float o=texture2D(uTinta,vec2(lo*3.+uT*.004,la*2.2)).g-.5, o2=texture2D(uTinta,vec2(lo*7.-uT*.006,la*5.)).r-.5; float y=la+o*.055+o2*.02, f=sin(y*17.)*.5+.5, f2=sin(y*39.+1.)*.5+.5; vec3 c=mix(vec3(.70,.47,.33),vec3(.95,.86,.72),smoothstep(.25,.75,f)); c=mix(c,vec3(.58,.36,.27),smoothstep(.62,.9,f2)*.55); c*=1.+o2*.35; vec2 m=vec2((lo+.03)*9.5,(la-.30)*2.6); float e=length(m*vec2(1.,1.7)); c=mix(c,vec3(.80,.30,.20)*(1.+o2),smoothstep(.34,.24,e)); c=mix(c,vec3(.97,.90,.78),smoothstep(.05,.0,abs(e-.36))*.5); float nl=dot(normalize(vN),uSol), l=smoothstep(-.12,.75,nl); vec3 V=normalize(cameraPosition-(modelMatrix_*vec4(vP,1.)).xyz); gl_FragColor=vec4(c*(.035+l*1.0)+vec3(.9,.55,.35)*pow(1.-abs(dot(normalize(vN),V)),3.)*(.05+l*.4),1.); }`.replace('uniform float uT;', 'uniform float uT; uniform mat4 modelMatrix_;') }));
  jm.uniforms.uTinta.value = tinta; const jup = new T.Mesh(minha(new T.SphereGeometry(1, 64, 40)), jm); jm.uniforms.modelMatrix_ = { value: jup.matrixWorld }; jup.renderOrder = -40; cena.add(jup);
  // anéis: um disco enorme de pó e gelo, com falhas
  const am = minha(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uA: { value: 0 }, uTinta: { value: null }, uCen: { value: new T.Vector3() } }, vertexShader: 'varying vec2 vQ; varying vec3 vW; void main(){ vQ=position.xy; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 vQ; varying vec3 vW; uniform float uA; uniform sampler2D uTinta; void main(){ float r=length(vQ); if(r<1.||r>2.) discard; float u=r-1.; float a=texture2D(uTinta,vec2(u*1.9,.31)).b, b=texture2D(uTinta,vec2(u*7.3,.72)).g, g=texture2D(uTinta,vW.xz*.021).r, g2=texture2D(uTinta,vW.xz*.09).r; float d=smoothstep(.30,.62,a*.6+b*.4)*smoothstep(0.,.06,u)*smoothstep(1.,.86,u); d*=1.-smoothstep(.03,.0,abs(u-.58))*.95; vec3 c=mix(vec3(.55,.45,.40),vec3(.96,.90,.80),b*.6+a*.4)*(.62+g*.35+g2*.35); gl_FragColor=vec4(c,d*uA*(.45+.5*g2)); }' }));
  am.uniforms.uTinta.value = tinta; const anel = new T.Mesh(minha(new T.RingGeometry(1, 2, 96, 1)), am); anel.renderOrder = -30; cena.add(anel);
  // túnel: um quadro só na tela inteira, atrás das naves
  const tm = minha(new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uT: { value: 0 }, uA: { value: 0 }, uB: { value: 0 }, uAsp: { value: 0.5 }, uTinta: { value: null } }, vertexShader: 'varying vec2 vU; void main(){ vU=position.xy; gl_Position=vec4(position.xy,.9999,1.); }',
    fragmentShader: 'varying vec2 vU; uniform float uT,uA,uB,uAsp; uniform sampler2D uTinta; void main(){ vec2 q=vec2(vU.x*uAsp,vU.y-.30); q+=vec2(sin(uT*.9),cos(uT*.7))*.05; float r=length(q)+.02, a=atan(q.y,q.x)/6.2832, z=.32/r; float e=a+sin(z*.6+uT*.5)*.05+z*.03; float t1=texture2D(uTinta,vec2(e*3.,z*.30+uT*1.1)).r, t2=texture2D(uTinta,vec2(e*8.,z*.12+uT*1.9)).r, t3=texture2D(uTinta,vec2(e*2.+.4,z*.16+uT*.6)).g; float br=smoothstep(.48,.72,t1*.55+t2*.45); vec3 c=mix(vec3(.010,.055,.10),vec3(.06,.36,.44),smoothstep(.36,.62,t3)); c+=vec3(.38,.88,.92)*br*(.35+.5*smoothstep(.05,.8,r)); c+=vec3(1.,.62,.32)*smoothstep(.60,.78,t2)*smoothstep(.55,.70,t3)*.8; c*=smoothstep(.0,.20,r)*.85+.15; c+=vec3(1.,.95,.84)*exp(-r*mix(16.,2.2,uB))*1.7; gl_FragColor=vec4(c,uA); }' }));
  tm.uniforms.uTinta.value = tinta; const tun = new T.Mesh(minha(new T.PlaneGeometry(2, 2)), tm); tun.frustumCulled = false; tun.renderOrder = -10; cena.add(tun);
  // poeira passando: risquinhos em várias profundidades (dão a velocidade)
  const NP = 420, pos = new Float32Array(NP * 6), dd = new Float32Array(NP * 4); for (let i = 0; i < NP; i++) for (const k of [0, 1]) { const j = i * 2 + k; pos.set([(hh(i, 1, 4) - 0.5) * 2, hh(i, 2, 4), hh(i, 3, 4)], j * 3); dd.set([k, hh(i, 4, 4)], j * 2); }
  const pg = minha(new T.BufferGeometry()); pg.setAttribute('position', new T.BufferAttribute(pos, 3)); pg.setAttribute('dd', new T.BufferAttribute(dd, 2));
  const pm = minha(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uZ: { value: 0 }, uR: { value: 1.5 }, uC: { value: new T.Vector3() }, uCor: { value: new T.Vector3(0.8, 0.9, 1) } }, vertexShader: 'attribute vec2 dd; uniform float uZ,uR; uniform vec3 uC; varying float vA; void main(){ float f=position.y; vec3 p=vec3(position.x*(170.+f*330.),uC.y-40.-f*420.,0.); float L=520.+f*600.; p.z=uC.z+130.-mod(position.z*L-uZ*(1.-f*.35),L)-dd.x*uR*(1.+dd.y); p.x+=uC.x; vA=(1.-dd.x)*(.25+.75*dd.y)*(1.-f*.5); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }', fragmentShader: 'varying float vA; uniform vec3 uCor; void main(){ gl_FragColor=vec4(uCor*vA,1.); }' }));
  const po = new T.LineSegments(pg, pm); po.frustumCulled = false; po.renderOrder = -15; cena.add(po);
  const bn = buraco(T, minha, tinta); cena.add(bn);
  const b1 = boca(T, minha, tinta); cena.add(b1); const b2 = boca(T, minha, tinta); cena.add(b2);
  // pedras (asteroides) e gelo dos anéis
  const rochas = [3, 8, 14, 21].map(s => { const m = new T.InstancedMesh(minha(pedraEspacial(T, s)), matVoo, 60); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.setColorAt(0, new T.Color(1, 1, 1)); m.count = 0; m.frustumCulled = false; cena.add(m); minha({ dispose: () => m.dispose() }); return m; });
  let zP = 0, tA = null;
  return { rochas, b2,
    // E: { fr, t, camY, zc (z do centro da tela), W, H, bocaFinal: { x, z, r, a } }
    atualizar(E) {
      const { fr, t, zc, ALT } = E, dt = tA == null ? 0 : cl(t - tA, 0, 0.1); tA = t; const M = TRECHO, tu = ss(M.MINHOCA, M.MINHOCA + 0.012, fr) * (1 - ss(M.GALAXIA - 0.008, M.GALAXIA, fr)), gal = fr > (M.MINHOCA + M.GALAXIA) / 2 ? 1 : 0;
      U.uGal.value = gal; U.uT.value = t; zP += dt * (90 + 500 * tu); pm.uniforms.uZ.value = zP % 1e5; pm.uniforms.uR.value = 3 + 70 * tu; pm.uniforms.uC.value.set(0, ALT, zc); pm.uniforms.uCor.value.set(...(gal ? [0.75, 1, 0.95] : [0.8, 0.9, 1]));
      // Júpiter cresce no horizonte, passa por baixo durante os anéis e fica pra trás
      const j = cl(fr / M.MINHOCA, 0, 1), R = 330; jup.visible = anel.visible = !gal; jm.uniforms.uT.value = t; jup.position.set(mix(230, -60, ss(0, 0.9, j)), ALT - 760, zc + mix(-980, 330, Math.pow(j, 1.15))); jup.scale.setScalar(R);
      am.uniforms.uA.value = ss(0.10, 0.32, fr) * (1 - ss(M.MINHOCA - 0.03, M.MINHOCA, fr)); anel.position.set(mix(jup.position.x, 640, ss(0.14, M.ANEL + 0.02, fr)), ALT - mix(420, 52, ss(0.12, M.ANEL + 0.03, fr)), mix(jup.position.z - 60, zc - 120 + 260 * cl((fr - M.ANEL) / 0.28, 0, 1), ss(0.14, M.ANEL + 0.02, fr))); anel.scale.setScalar(R * 1.32); anel.rotation.set(-Math.PI / 2, 0, t * 0.02);
      // a boca aparece lá na frente e engole a tela
      const e = ss(M.MINHOCA - 0.075, M.MINHOCA + 0.004, fr); b1.visible = e > 0 && !gal && tu < 1; b1.material.uniforms.uT.value = t; b1.position.set(0, ALT - 60, zc + mix(-330, -30, e * e)); b1.rotation.x = -Math.PI / 2 + 0.35; b1.scale.setScalar(2 + 300 * e * e * e + 40 * e);
      tun.visible = tu > 0; tm.uniforms.uA.value = tu; tm.uniforms.uT.value = t; tm.uniforms.uAsp.value = E.W / E.H; tm.uniforms.uB.value = ss(M.GALAXIA - 0.03, M.GALAXIA - 0.004, fr);
      const f = E.bocaFinal; b2.visible = !!f && f.r > 0.5; if (b2.visible) { b2.material.uniforms.uT.value = t * 1.6; b2.position.set(f.x, ALT - 6, f.z); b2.rotation.x = -Math.PI / 2 + 0.25; b2.scale.setScalar(f.r); }
      // buraco negro: placa virada pra câmera, empurrada pra trás das naves sem mudar de lugar na tela
      const N = E.negro; bn.visible = !!N && N.k > 0.01 && !!bn.userData.ok; if (bn.visible) { const c = E.cam.position, p = bn.position.set(N.x, ALT, N.z).sub(c), f = 1 + 75 / p.length(); p.multiplyScalar(f).add(c); bn.quaternion.copy(E.cam.quaternion); bn.scale.setScalar(N.esc * f * N.k); bn.material.uniforms.uT.value = t; bn.material.uniforms.uA.value = Math.min(1, N.k * 1.6); }
      return { tu, clarao: 1 - cl(Math.abs(fr - M.GALAXIA) / 0.012, 0, 1) };
    } };
}
