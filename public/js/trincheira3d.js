// As 3 corridas por dentro da Nave-Mãe: um corredor de metal a céu aberto, com pilares e vigas pra desviar, torres pra derrubar e,
// no fundo, um gerador que a esquadrilha explode numa ceninha. Mesma "interface" da cidade e do cânion (ponto, fr, meia, parede, atualizar...).
// Tudo sai da semente e do relógio: é igual em todos os celulares.
import { hh, cor, mix, mixC, cl, ss, palco, Malha, MACIO } from './art3d.js';
import { ceu } from './espaco3d.js';
export const FASES = [ { vel: 100, corre: 25, passo: 1.55, atk: true }, { vel: 114, corre: 28, passo: 1.34, atk: true }, { vel: 128, corre: 31, passo: 1.16, atk: true } ];
export const ENTRA = 2.6, CENA = 6.2;   // mergulho na entrada; explosão do gerador no fim
export const duracao = f => ENTRA + FASES[f].corre + CENA;
export const EXPLODE = f => ENTRA + FASES[f].corre + 1.7;   // quando o gerador estoura (a barra do chefão despenca)
// obstáculos em retângulos (u: lado -1..1, v: altura -1..1; 9 = até a parede). Sempre sobra um caminho largo.
const G9 = 9;
const TIPOS = {
  pilar: r => { const u = [-0.62, 0, 0.62][Math.floor(r(1) * 3)]; return [[u - 0.26, u + 0.26, -G9, G9]]; },
  dois: r => r(1) < 0.5 ? [[-0.98, -0.52, -G9, G9], [0.52, 0.98, -G9, G9]] : r(2) < 0.5 ? [[-0.95, -0.5, -G9, G9], [-0.18, 0.26, -G9, G9]] : [[0.5, 0.95, -G9, G9], [-0.26, 0.18, -G9, G9]],
  viga: r => { const v = [-0.6, 0, 0.6][Math.floor(r(1) * 3)]; return [[-G9, G9, v - 0.27, v + 0.27]]; },
  metade: r => r(1) < 0.5 ? [[-G9, -0.02, -G9, G9]] : [[0.02, G9, -G9, G9]],
  teto: r => r(1) < 0.5 ? [[-G9, G9, 0.05, G9]] : [[-G9, G9, -G9, -0.05]],
  cruz: () => [[-0.2, 0.2, -G9, G9], [-G9, G9, -0.2, 0.2]],
  janela: r => { const a = r(1) < 0.5, b = r(2) < 0.5; return [a ? [-G9, -0.05, -G9, G9] : [0.05, G9, -G9, G9], b ? [-G9, G9, 0.12, G9] : [-G9, G9, -G9, -0.12]]; },
};
const MENU = [['pilar', 'viga', 'teto', 'metade', 'pilar'], ['pilar', 'dois', 'viga', 'teto', 'cruz', 'metade'], ['dois', 'cruz', 'janela', 'teto', 'viga', 'metade', 'janela']];

// d: { fase, semente, lat, altv, ALT }
export function criar(T, cena, sem, G, minha, d) {
  const F = FASES[d.fase], S0 = 60, { lat, altv, ALT } = d, MEIA = lat + 6.5, TOPO = ALT + altv + 13, VEL = F.vel, sG = S0 + VEL * (ENTRA + F.corre) + 190, N = Math.ceil(sG + 420);
  const P = palco(T, cena, G, minha, { solDir: [-0.42, 0.80, 0.30], sol: [0.62, 0.50, 0.40], sombra: [0.25, 0.27, 0.40], ceuLuz: [0.36, 0.42, 0.52], rebote: [0.42, 0.14, 0.08], ar: '#0a141c', arK: 0.55, hemi: [0xb8d4e4, 0x6a4a48, 1.7], solLuz: 0xffe2c8, solForca: 2.4 });
  const sky = ceu(T, minha, P.tinta, 1); cena.add(sky);
  // trajeto: retas longas com curvas suaves
  const X = new Float32Array(N), Z = new Float32Array(N), TX = new Float32Array(N), TZ = new Float32Array(N), q1 = hh(sem, 1, 1) * 6, q2 = hh(sem, 2, 1) * 6;
  { let x = 0, z = 0; for (let s = 0; s < N; s++) { const a = 0.34 * Math.sin(s * 0.0052 + q1) + 0.20 * Math.sin(s * 0.0117 + q2), k = 1 - ss(sG - 330, sG - 200, s), y = a * k; X[s] = x; Z[s] = z; TX[s] = Math.sin(y); TZ[s] = -Math.cos(y); x += TX[s]; z += TZ[s]; } }
  const fr = s => { s = cl(s, 0, N - 2); const i = Math.floor(s), k = s - i; return [X[i] + (X[i + 1] - X[i]) * k, Z[i] + (Z[i + 1] - Z[i]) * k, TX[i], TZ[i]]; };
  const ponto = (s, x, dd = 0) => { const f = s + dd, [px, pz, tx, tz] = fr(f), e = f > N - 2 ? f - N + 2 : f < 0 ? f : 0; return [px - tz * x + tx * e, pz + tx * x + tz * e, Math.atan2(-tx, -tz)]; };
  // obstáculos: trechos de pilares alternando com trechos livres, onde a nave atira de volta e tem torres
  const obst = [], torres = [], livres = []; let tt = ENTRA + 1.6, blo = 0; const fim = ENTRA + F.corre - 1.2; let ant = '';
  while (tt < fim) {
    const n = 3 + Math.floor(hh(sem, blo, 5) * 2); for (let i = 0; i < n && tt < fim; i++) { const k = blo * 10 + i, r = z => hh(sem, k, 20 + z), L = MENU[d.fase]; let tp = L[Math.floor(r(9) * L.length)]; if (tp === ant) tp = L[(L.indexOf(tp) + 1 + Math.floor(r(8) * (L.length - 1))) % L.length]; ant = tp; obst.push({ s: S0 + VEL * tt, t: tt, tipo: tp, R: TIPOS[tp](r) }); tt += F.passo; }
    const t0 = tt + 0.2, dur = 4.6; if (t0 + dur < fim) { livres.push([t0 + 0.7, t0 + dur]); for (let i = 0; i < 4 + d.fase; i++) { const r = z => hh(sem, blo * 10 + i, 60 + z); torres.push({ id: torres.length, s: S0 + VEL * (t0 + 0.9 + i * (dur - 0.6) / (4 + d.fase)), x: (i % 2 ? 1 : -1) * (0.25 + r(1) * 0.65) * lat, y: ALT + (r(2) * 1.5 - 0.85) * altv, hp: 7, viva: true }); } } tt = t0 + dur + 0.4; blo++;
  }
  // ---- montagem aos pedaços ----
  const CK = 40, pedacos = new Map(), cM = ['#4c5264', '#5b6072', '#3c4152', '#6b6f80'].map(cor), cR = cor('#a8382f'), cA = cor('#e0a23a'), cE = cor('#20232f'), luzes = [];
  const geoL = minha(new T.BoxGeometry(1, 1, 1)), matL = minha(new T.MeshBasicMaterial({ toneMapped: false })), im = new T.InstancedMesh(geoL, matL, 900); im.frustumCulled = false; im.setColorAt(0, new T.Color(1, 1, 1)); cena.add(im); minha({ dispose: () => im.dispose() });
  const caixa = (M, s0, s1, x0, x1, y0, y1, c, ao = 1, quina = 0) => {
    const V = (s, x, y) => { const p = ponto(s, x); return [p[0], y, p[1]]; }, a = [V(s0, x0, y0), V(s0, x1, y0), V(s0, x1, y1), V(s0, x0, y1), V(s1, x0, y0), V(s1, x1, y0), V(s1, x1, y1), V(s1, x0, y1)], [, , tx, tz] = fr((s0 + s1) / 2), f = (i, j, k, l, fo, k1, q = 0, e = 1) => M.quad(a[i], a[j], a[k], a[l], ...[0, 1, 2, 3].map(() => c.map(v => v * e)), MACIO, k1, hh(s0 * 3 | 0, (x0 * 7 | 0) + (y0 * 5 | 0), 2), q, fo), lado = [-tz, 0, tx], fren = [-tx, 0, -tz];
    f(0, 1, 2, 3, fren, [ao * 0.7, ao * 0.7, ao, ao], quina); f(0, 4, 7, 3, lado.map(v => -v), [ao * 0.7, ao * 0.7, ao, ao], quina); f(1, 5, 6, 2, lado, [ao * 0.7, ao * 0.7, ao, ao], quina); f(3, 2, 6, 7, [0, 1, 0], ao, quina, 1.08); if (y0 > G + 0.5) f(0, 1, 5, 4, [0, -1, 0], ao * 0.6);
  };
  function montar(k) {
    const M = Malha(), g = new T.Group(), L = [], s0 = k * CK, r = (a, b) => hh(k * 131 + a, sem % 9973, b), gen = Math.abs(s0 + CK / 2 - sG) < 75, meia = gen ? MEIA + 24 : MEIA, chao = G - 1;
    // piso: calha funda no meio com luz, chapas dos lados
    for (let i = 0; i < 2; i++) { const a = s0 + i * 20, b = a + 20; caixa(M, a, b, -meia - 1, -3.4, chao - 4, chao + r(i, 1) * 0.7, cM[(k + i) & 3], 0.85); caixa(M, a, b, 3.4, meia + 1, chao - 4, chao + r(i, 2) * 0.7, cM[(k + i + 1) & 3], 0.85); caixa(M, a, b, -3.4, 3.4, chao - 6, chao - 2.2, cE, 0.7); for (const x of [-3.15, 3.15]) L.push([a + 10, x, chao - 0.5, 0.28, 0.22, 20, 1.0, 0.26, 0.14]); if (r(i, 50) < 0.6) caixa(M, a + 2, a + 8 + r(i, 51) * 6, -3.4, 3.4, chao - 1.7, chao - 0.7, cM[(i + k) & 3], 0.9, 1); }
    for (const x of [-1.5, 0, 1.5]) caixa(M, s0, s0 + CK, x - 0.4, x + 0.4, chao - 2.4, chao - 1.8, x ? cM[3] : cR, 0.8);   // canos no fundo da calha
    for (let i = 0; i < 11; i++) { const a = s0 + r(i, 3) * 34, x = (r(i, 4) < 0.5 ? -1 : 1) * mix(4.5, meia - 2, r(i, 5)); caixa(M, a, a + 2 + r(i, 6) * 5, x - 1.4 - r(i, 7), x + 1.4 + r(i, 8), chao, chao + 0.8 + r(i, 9) * 1.8, cM[Math.floor(r(i, 10) * 4)], 0.9, r(i, 11) < 0.3 ? 1 : 0); }
    // paredes: painéis em camadas, nervuras, dutos e frisos de luz
    for (const l of [-1, 1]) { const o = l > 0 ? 50 : 0, X_ = (a, b) => l > 0 ? [a, b] : [-b, -a], alt = TOPO - chao;
      for (let i = 0; i < 4; i++) { const a = s0 + i * 10; for (let j = 0; j < 3; j++) { const rec = r(o + i * 4 + j, 12) * 1.5, y0 = chao + alt * [0, 0.34, 0.68][j], y1 = chao + alt * [0.33, 0.67, 1][j]; caixa(M, a, a + 9.6, ...X_(meia + rec, meia + 5), y0, y1, cM[Math.floor(r(o + i * 4 + j, 13) * 4)], [0.62, 0.85, 1][j]); if (r(o + i * 4 + j, 14) < 0.42) { const yb = mix(y0, y1, 0.3 + r(o + i, 15) * 0.4); caixa(M, a + 1.5, a + 7.5, ...X_(meia + rec - 0.7, meia + rec), yb, yb + 1.6, cM[Math.floor(r(o + i + j, 16) * 4)], 0.95, 1); } if (r(o + i * 4 + j, 17) < 0.40) L.push([a + 4.8, l * (meia + rec - 0.06), mix(y0, y1, 0.78), 0.12, 0.22, 3 + r(o + i + j, 18) * 4, ...(r(o + i + j, 19) < 0.7 ? [1.0, 0.72, 0.36] : [0.40, 0.95, 1.0])]); } }
      for (let i = 0; i < 3; i++) { const y = chao + alt * [0.12, 0.52, 0.86][i], e = 0.35 + r(o + i, 40) * 0.35; caixa(M, s0, s0 + CK, ...X_(meia - 0.5 - e, meia - 0.2), y, y + e * 1.6, i === 1 ? cR : cM[(k + i) & 3], 0.95, 1); }
      for (let i = 0; i < 16; i++) { const a = s0 + r(o + i, 41) * 36, y = chao + alt * r(o + i, 42) * 0.93, w = 0.8 + r(o + i, 43) * 2.6, h = 0.6 + r(o + i, 44) * 2.2, f = 0.3 + r(o + i, 45) * 1.1; caixa(M, a, a + w, ...X_(meia - f, meia + 1), y, y + h, r(o + i, 46) < 0.10 ? cA : cM[Math.floor(r(o + i, 47) * 4)], 1, 1); }
      { const a = s0 + 4 + r(o, 48) * 24, y = chao + alt * (0.2 + r(o, 49) * 0.45); for (let j = 0; j < 5; j++) caixa(M, a + j * 1.7, a + j * 1.7 + 0.8, ...X_(meia - 0.55, meia + 0.2), y, y + 5, cE, 0.8); L.push([a + 4, l * (meia - 0.1), y + 2.5, 0.1, 4.2, 7.4, 0.62, 0.20, 0.10]); }
      caixa(M, s0, s0 + 1.6, ...X_(meia - 1.1, meia + 5), chao, TOPO + 0.6, cE, 0.9, 1); caixa(M, s0 + 20, s0 + 21.2, ...X_(meia - 0.8, meia + 5), chao, TOPO, cM[2], 0.9, 1); caixa(M, s0, s0 + CK, ...X_(meia - 0.5, meia + 0.4), chao + alt * 0.30, chao + alt * 0.30 + 1.1, cM[3], 0.8, 1); caixa(M, s0, s0 + CK, ...X_(meia - 0.7, meia + 6), TOPO, TOPO + 1.3, r(o, 20) < 0.25 ? cR : cM[1], 1, 1);
      for (let i = 0; i < 4; i++) L.push([s0 + 5 + i * 10, l * (meia - 0.72), TOPO + 0.65, 0.1, 0.30, 1.4, 1.0, 0.34, 0.24]);
      // superfície da nave do lado de fora: blocos baixos até longe
      caixa(M, s0, s0 + CK, ...X_(meia + 5, meia + 150), TOPO - 4, TOPO - 0.2, cM[(k + 2) & 3], 1); for (let i = 0; i < 6; i++) { const a = s0 + r(o + i, 21) * 30, x = meia + 10 + r(o + i, 22) * r(o + i, 22) * 110, w = 3 + r(o + i, 23) * 11, h = 1.5 + r(o + i, 24) * r(o + i, 27) * 15; caixa(M, a, a + 4 + r(o + i, 25) * 12, ...X_(x, x + w), TOPO - 0.2, TOPO + h, cM[Math.floor(r(o + i, 26) * 4)], 1, 1); if (h > 5) L.push([a + 3, l * (x + 0.0), TOPO + h * 0.6, 0.2, 0.35, 3, 1.0, 0.70, 0.34]); } }
    // obstáculos deste pedaço
    for (const o of obst) if (o.s >= s0 && o.s < s0 + CK) for (const [u0, u1, v0, v1] of o.R) { const x0 = u0 < -5 ? -MEIA - 1 : u0 * lat, x1 = u1 > 5 ? MEIA + 1 : u1 * lat, y0 = v0 < -5 ? chao : ALT + v0 * altv, y1 = v1 > 5 ? TOPO + 1.4 : ALT + v1 * altv, e = 3.4; caixa(M, o.s, o.s + e, x0, x1, y0, y1, cM[1], 1, 1); const pe = v0 < -5 && v1 > 5;
      // listras de aviso e luzes nas bordas de quem voa
      if (pe) for (let y = y0 + 2; y < y1 - 1; y += 5) caixa(M, o.s - 0.35, o.s + e + 0.2, x0 - 0.18, x1 + 0.18, y, y + 1.5, y % 2 < 1 ? cA : cR, 1, 1); else for (let x = x0 + 1; x < x1 - 1; x += 4.4) caixa(M, o.s - 0.35, o.s + e + 0.2, x, x + 1.5, y0 - 0.18, y1 + 0.18, cA, 1, 1);
      const ln = (x, y, w, h) => L.push([o.s - 0.5, x, y, w, h, 0.3, 1.0, 0.42, 0.20]); if (u0 > -5) ln(x0 + 0.15, (y0 + y1) / 2, 0.24, y1 - y0); if (u1 < 5) ln(x1 - 0.15, (y0 + y1) / 2, 0.24, y1 - y0); if (v0 > -5) ln((x0 + x1) / 2, y0 + 0.15, x1 - x0, 0.24); if (v1 < 5) ln((x0 + x1) / 2, y1 - 0.15, x1 - x0, 0.24); }
    for (const t of torres) if (t.s >= s0 && t.s < s0 + CK) caixa(M, t.s - 0.5, t.s + 0.5, t.x - 0.5, t.x + 0.5, chao, t.y - 1.2, cM[2], 0.9, 1);
    if (gen && s0 <= sG + 62 && s0 + CK > sG + 62) caixa(M, sG + 62, sG + 72, -MEIA - 28, MEIA + 28, chao, TOPO + 10, cM[0], 0.8, 1);
    g.add(P.malha(M)); cena.add(g); pedacos.set(k, { g, L });
  }
  // ---- gerador ----
  const Gg = new T.Group(), [gx, gz, gy] = ponto(sG, 0); Gg.position.set(gx, ALT - 2, gz); Gg.rotation.y = gy; cena.add(Gg);
  { const M = Malha(), b = cM[1], c = cM[3]; for (const [y0, y1, r0, r1, k] of [[G - ALT + 1, -9, 10, 8, b], [-9, -7, 8.8, 8.8, cR], [8, 10, 8.8, 8.8, cR], [10, 16, 8, 11, b], [16, 19, 11, 10, c]]) M.cone(0, y0, y1, 0, r0, r1, 14, k, k, MACIO, 0.3); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, X_ = Math.cos(a) * 8, Z_ = Math.sin(a) * 8; M.cone(X_, -8, 9, Z_, 0.8, 0.8, 6, c, c, MACIO, i); } Gg.add(P.malha(M)); }
  const nuc = new T.Mesh(minha(new T.IcosahedronGeometry(5.2, 2)), minha(new T.MeshBasicMaterial({ color: 0xa8f4ff, toneMapped: false }))); Gg.add(nuc); const aneis = [6.6, 7.4].map((R, i) => { const m = new T.Mesh(minha(new T.TorusGeometry(R, 0.45, 6, 28)), minha(new T.MeshLambertMaterial({ color: 0xb8803a, flatShading: true }))); Gg.add(m); return m; });
  // torres: base e canos (somem quando caem)
  const tc = new T.InstancedMesh(minha(new T.IcosahedronGeometry(1.7, 0)), minha(new T.MeshLambertMaterial({ color: 0x9a3a30, flatShading: true })), Math.max(1, torres.length)), tb = new T.InstancedMesh(minha(new T.BoxGeometry(0.5, 0.5, 3)), minha(new T.MeshLambertMaterial({ color: 0x343846, flatShading: true })), Math.max(1, torres.length * 2)); for (const m of [tc, tb]) { m.frustumCulled = false; cena.add(m); minha({ dispose: () => m.dispose() }); }
  // bolas de fogo do gerador
  const fogo = new T.InstancedMesh(minha(new T.IcosahedronGeometry(1, 1)), minha(new T.ShaderMaterial({ vertexShader: 'varying vec3 vN,vI; void main(){ vN=normalize(mat3(instanceMatrix)*normal); vI=instanceColor; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vN,vI; void main(){ float l=smoothstep(-.5,.9,dot(normalize(vN),normalize(vec3(-.42,.8,.3)))), q=smoothstep(1.4,2.6,vI.r+vI.g); vec3 c=vI*mix(vec3(.55,.42,.50),vec3(1.08,1.02,.96),mix(l,1.,q*.6)); gl_FragColor=vec4(min(c,vec3(1.)),1.); }' })), 160); fogo.frustumCulled = false; fogo.count = 0; fogo.setColorAt(0, new T.Color(1, 1, 1)); cena.add(fogo); minha({ dispose: () => fogo.dispose() });
  const o = new T.Object3D(), c3 = new T.Color(); let kA = null;
  const tFim = ENTRA + F.corre;
  // quanto já andou: velocidade constante e, na ceninha, chega perto, espera, e sai por cima
  const anda = tc => tc <= tFim ? VEL * tc : VEL * tFim + (u => u < 1.7 ? 84 * u - 14 * u * u : u < 3.3 ? 102.3 + 70 * (u - 1.7) : 214.3 + 22 * (u - 3.3) + 3 * (u - 3.3) ** 2)(tc - tFim);
  function atualizar(s, tempo) {
    const k0 = Math.floor((s - 60) / CK), k1 = Math.floor((s + 330) / CK); let feitos = 0; for (let k = Math.max(0, k0); k <= k1 && k * CK < N; k++) if (!pedacos.has(k)) { if (kA != null && feitos && k > Math.floor((s + 150) / CK)) break; montar(k); feitos++; } kA = k0;
    for (const [k, q] of pedacos) if (k < k0) { cena.remove(q.g); q.g.traverse(m => m.geometry && m.geometry.dispose()); pedacos.delete(k); }
    let n = 0; for (const q of pedacos.values()) for (const l of q.L) { if (n >= 900) break; const p = ponto(l[0], l[1]); o.position.set(p[0], l[2], p[1]); o.rotation.set(0, p[2], 0); o.scale.set(l[3], l[4], l[5]); o.updateMatrix(); im.setMatrixAt(n, o.matrix); const v = 0.75 + 0.25 * Math.sin(tempo * 5 + l[0] * 0.2); im.setColorAt(n, c3.setRGB(l[6] * v, l[7] * v, l[8] * v)); n++; } im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
    let a = 0, b = 0; for (const t of torres) { if (!t.viva || t.s < s - 20 || t.s > s + 330) continue; const p = ponto(t.s, t.x); o.position.set(p[0], t.y, p[1]); o.rotation.set(0, p[2] + 0.4, 0); o.scale.setScalar(1); o.updateMatrix(); tc.setMatrixAt(a++, o.matrix); for (const l of [-0.7, 0.7]) { const w = ponto(t.s - 2, t.x + l); o.position.set(w[0], t.y + 0.2, w[1]); o.rotation.set(0, w[2], 0); o.updateMatrix(); tb.setMatrixAt(b++, o.matrix); } } tc.count = a; tb.count = b; tc.instanceMatrix.needsUpdate = tb.instanceMatrix.needsUpdate = true;
    const [x, z, tx, tz] = fr(s); P.seguir(x, z, tx, tz); P.U.uT.value = tempo % 1000; sky.material.uniforms.uT.value = tempo;
  }
  // ceninha: pose do gerador e do fogo em cada instante (u = segundos desde o fim da corrida; null = ainda correndo)
  function cinema(tc, tempo) {
    const u = tc - tFim, e = u - 1.7; aneis[0].rotation.set(tempo * 1.7, tempo, 0); aneis[1].rotation.set(tempo, 0, tempo * 1.9); const viva = e < 1.25; nuc.visible = aneis[0].visible = aneis[1].visible = viva; nuc.scale.setScalar(e > 0 ? 1 + e * 0.7 + 0.12 * Math.sin(tempo * 60) : 1 + 0.05 * Math.sin(tempo * 9)); nuc.material.color.setRGB(e > 0 ? 1 : 0.66, e > 0 ? 0.95 : 0.96, e > 0 ? 0.8 : 1);
    P.U.uChefe.value.set(gx, ALT, gz, 90); P.U.uChefeCor.value.set(...(e > 0 ? [2.4, 1.3, 0.5] : [0.5, 1.1, 1.3])); let n = 0;
    if (u > 0.4 && u < 1.72) for (const l of [-1, 1]) for (let j = 0; j < 14; j++) { const v = (u - 0.4 - j * 0.022) / 1.3; if (v < 0) break; const sh = S0 + anda(tFim + 0.4) + 4, w = ponto(mix(sh, sG - 4, v * v * 0.6 + v * 0.4), l * 5 * Math.cos(v * 1.57) + l * Math.sin(v * 9) * 1.2); o.position.set(w[0], ALT - 1 + Math.sin(v * 3.14) * 3 * l, w[1]); o.rotation.set(j, j, 0); o.scale.setScalar(j ? 0.5 * (1 - j / 15) : 0.8); o.updateMatrix(); fogo.setMatrixAt(n, o.matrix); fogo.setColorAt(n, c3.setRGB(...(j < 2 ? [1.6, 1.5, 1.2] : j < 7 ? [1.4, 0.7, 0.2] : [0.5, 0.4, 0.42]))); n++; }   // dois mísseis
    if (e > 0) for (let i = 0; i < 160; i++) { const g = e > 1.25 && i > 50, t0 = g ? 1.2 + hh(i, 1, 7) * 0.5 : hh(i, 1, 7) * 1.3, v = (e - t0) / (g ? 2.6 : 0.8); if (v <= 0 || v >= 1) continue; const a = hh(i, 2, 7) * 6.283, b = Math.acos(hh(i, 3, 7) * 1.5 - 0.5), R = g ? 5 + 34 * (1 - (1 - v) ** 2) * (0.3 + hh(i, 4, 7)) : 8 + v * 5, q = (g ? 8.5 : 2.6) * (0.5 + hh(i, 5, 7)) * Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.14)); o.position.set(gx + Math.sin(b) * Math.cos(a) * R, ALT - 2 + Math.cos(b) * R * (g ? 1.1 : 1), gz + Math.sin(b) * Math.sin(a) * R); o.rotation.set(i, i * 2 + tempo, 0); o.scale.setScalar(q); o.updateMatrix(); fogo.setMatrixAt(n, o.matrix); const f = v * 1.1 + hh(i, 6, 7) * 0.15, C = f < 0.25 ? [1.5, 1.35, 0.95] : f < 0.5 ? [1.45, 0.85, 0.28] : f < 0.75 ? [0.95, 0.34, 0.12] : [0.24, 0.16, 0.18]; fogo.setColorAt(n, c3.setRGB(...C)); n++; } fogo.count = n; fogo.instanceMatrix.needsUpdate = true; fogo.instanceColor.needsUpdate = true;
  }
  // câmera especial: { pos, alvo, fov } ou null (câmera normal atrás da nave)
  function camera(tc, s, tempo) {
    const u = tc - tFim, em = (a, x, y) => { const p = ponto(a, x); return [p[0], y, p[1]]; }, tr = (k) => [Math.sin(tempo * 61) * k, Math.sin(tempo * 73) * k];
    if (tc < ENTRA) return null; if (u < 1.7) return null;
    if (u < 3.3) { const e = (u - 1.7) / 1.6, [a, b] = tr(0.25 + e * 0.5); return { pos: em(sG - 44 + e * 7, -MEIA * 0.8 + a, ALT + 5 + b), alvo: em(sG, 0, ALT), fov: 62 }; }
    const e = (u - 3.3) / 2.9, [a, b] = tr(0.5 * (1 - e)); return { pos: em(sG + 88 + e * 10, 7 + a, ALT + 57 + b), alvo: em(sG + 6, -1, ALT + mix(30, 38, e)), fov: 60 };
  }
  // quanto as naves ficam acima da altura normal e o nariz (entrada: mergulha da superfície; saída: sobe por cima do gerador)
  const nave = tc => { if (tc < ENTRA) { const k = 1 - ss(0.15, ENTRA - 0.25, tc); return { y: 52 * k, nariz: -0.75 * Math.sin(Math.PI * Math.min(1, tc / (ENTRA - 0.2))) * (k > 0 ? 1 : 0), cam: 62 * k }; } const u = tc - tFim; if (u > 1.7) { const k = ss(1.7, 3.5, u), q = ss(3.5, 6.2, u); return { y: 40 * k + 15 * q, nariz: 0.5 * Math.sin(Math.PI * k) + 0.12, cam: 0 }; } return { y: 0, nariz: 0, cam: 0 }; };
  atualizar(S0, 0);
  return { tipo: 'trincheira', arte: 2, S0, U: P.U, sol: P.sol, ceu: null, fr, meia: s => Math.abs(s - sG) < 75 ? MEIA + 24 : MEIA, parede: s => Math.abs(s - sG) < 75 ? MEIA + 24 : MEIA, ponto, atualizar, anda, cinema, camera, nave, torres, pilares: obst, sG, tFim, folgar() {},
    livreEm: t => livres.some(([a, b]) => t > a && t < b), curvatura(s) { const [, , a, b] = fr(s - 6), [, , c, dd] = fr(s + 6); return Math.atan2(a * dd - b * c, a * c + b * dd) / 12; },
    cam: { VEL, CAM_ANG: 10, CAM_ALT: 9.5, CAM_DIST: 30, DIST_CHEFE: 130, CAM_FOV: 66 }, luzChefe: 0 };
}
