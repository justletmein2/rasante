// Naves em 3D de verdade (modelos .glb feitos no Blender), desenhadas por cima do jogo 2D.
// Um único renderizador WebGL pequeno: a cada nave, ajusta cor/inclinação, renderiza e "carimba" no canvas do jogo.
let T = null, ren = null, cena = null, cam = null, carregando = null;
const modelos = {};           // nome -> { raiz, pintura: [materiais], luzes: [materiais] }
const TAM = 224;              // pixels do quadradinho onde a nave é renderizada
const VISTA = 5.2;            // meia-largura da vista (unidades do modelo)

async function iniciar() {
  if (carregando) return carregando;
  carregando = (async () => {
    T = await import('./vendor/three-gltf.min.js');
    const c = document.createElement('canvas'); c.width = c.height = TAM;
    ren = new T.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true });
    ren.setClearColor(0x000000, 0); ren.outputColorSpace = T.SRGBColorSpace; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 0.9;
    cena = new T.Scene();
    cena.add(new T.HemisphereLight(0xdfe9ff, 0x2a2f3a, 1.2));
    const sol = new T.DirectionalLight(0xffffff, 2.6); sol.position.set(-4, 8, -3); cena.add(sol);   // sol no alto, à esquerda
    cam = new T.OrthographicCamera(-VISTA, VISTA, VISTA, -VISTA, 0.1, 100);
    // mesma inclinação da câmera do jogo: olha pra frente (-Z do modelo) e pra baixo, 35° fora da vertical
    olharDe(35);
  })();
  return carregando;
}
let angCam = null;
function olharDe(graus) { // câmera inclinada 'graus' fora da vertical, olhando pra frente (-Z do modelo)
  if (angCam === graus) return; angCam = graus;
  const a = graus * Math.PI / 180; cam.position.set(0, Math.cos(a) * 20, Math.sin(a) * 20); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0);
}
export function carregar(nome, url) {
  if (modelos[nome]) return;
  modelos[nome] = null;
  iniciar().then(() => new T.GLTFLoader().load(url, g => {
    const raiz = g.scene, pintura = [], luzes = [], rotores = [];
    const caixa = new T.Box3().setFromObject(raiz), centro = caixa.getCenter(new T.Vector3());
    if (!/^torre/.test(nome)) raiz.position.sub(centro);   // 'torre*' gira em volta da origem do modelo (o pivô do canhão)
    const pivo = new T.Group(); pivo.add(raiz);
    const giros = [], nomeados = [];
    raiz.traverse(o => { if (/^Giro/.test(o.name)) giros.push(o); if (o.name) nomeados.push(o); });
    raiz.traverse(o => { if (/^Rotor/.test(o.name)) rotores.push(o); if (/^Prop/.test(o.name)) { o.userData.prop = true; rotores.push(o); } });
    raiz.traverse(o => { if (!o.isMesh) return; const m = o.material;
      if (/^Pintura/.test(m.name)) { m.userData.base = m.color.clone(); pintura.push(m); }
      if (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.1) { m.userData.brilho = m.emissiveIntensity || 1; luzes.push(m); } });
    modelos[nome] = { raiz: pivo, pintura, luzes, rotores, giros, nomeados };
  }, undefined, () => { modelos[nome] = false; }));
}
export const pronto = nome => !!modelos[nome];
// desenha a nave centrada em (x, y), com 'larg' unidades do jogo de largura total do quadradinho
export function desenhar(ctx, nome, x, y, larg, o = {}) {
  const M = modelos[nome]; if (!M) return false;
  if (o.cor) for (const m of M.pintura) m.color.set(o.cor);
  const t = o.tempo || 0;
  for (const m of M.luzes) m.emissiveIntensity = m.userData.brilho * (0.85 + 0.35 * Math.sin(t * 6));
  M.rotores.forEach((r, i) => { if (r.userData.prop) r.rotation.z = t * 40; else r.rotation.y = t * 38 * (i % 2 ? 1 : -1) + i; });  // hélices girando
  // peças que giram devagar (anel de torres...): 'giro' em radianos
  for (const g of M.giros) g.rotation.y = (o.giro || 0) * (/Contra/.test(g.name) ? -1 : 1);
  // peças que a gente esconde por nome (ex.: escudo aberto/fechado, rotor que é desenhado à parte)
  if (o.ocultar) for (const n of M.nomeados) n.visible = !o.ocultar.some(pre => n.name.startsWith(pre));
  else for (const n of M.nomeados) n.visible = true;
  olharDe(o.cam || 35);
  M.raiz.rotation.set(o.pitch || 0, o.yaw || 0, -(o.roll || 0));   // roll: inclina nas curvas / gira na esquiva
  M.raiz.scale.setScalar(o.escala || 1);
  cena.add(M.raiz); ren.render(cena, cam); cena.remove(M.raiz);
  const alt = larg * (o.fy ? 1 / o.fy : 1);
  const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true;
  ctx.drawImage(ren.domElement, x - larg / 2, y - alt / 2, larg, alt);
  ctx.imageSmoothingEnabled = sm;
  return true;
}
