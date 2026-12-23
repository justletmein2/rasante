// Medalhas: cada uma é uma façanha, e dá um visual que NÃO se compra (pedido do Lucas, 23/12/2026: prêmio não só pro cockpit).
// O progresso fica em HG.med (aparelho + perfil). Prêmios = itens da loja.js com 'med'. grupo: só dá pra ganhar jogando com alguém.
export const MEDALHAS = [
  { id: 'primeira', nome: 'Asas de piloto', desc: 'Derrube um chefão', meta: 1, premios: ['e_asas'], ic: 'asas' },
  { id: 'porumfio', nome: 'Por um fio', desc: '10 raspões seguidos, com até 3 segundos entre um e outro', meta: 10, maior: true, premios: ['p_relampago'], ic: 'raio' },
  { id: 'nervos', nome: 'Nervos de aço', desc: 'Passe raspando por 300 tiros', meta: 300, premios: ['e_caveira'], ic: 'caveira' },
  { id: 'intocavel', nome: 'Intocável', desc: 'Derrube um chefão sem ser atingido nenhuma vez na luta (da etapa 2 em diante)', meta: 1, premios: ['p_ouro'], ic: 'escudo' },
  { id: 'perfeito', nome: 'Voo perfeito', desc: 'Termine 5 etapas sem cair nenhuma vez', meta: 5, premios: ['r_cometa'], ic: 'estrela' },
  { id: 'firme', nome: 'Dedo firme', desc: 'Termine 3 etapas sem soltar bomba', meta: 3, premios: ['l_aurora'], ic: 'bomba' },
  { id: 'cacador', nome: 'Caçador', desc: 'Derrube 1.000 inimigos', meta: 1000, premios: ['p_tigre'], ic: 'mira' },
  { id: 'agulha', nome: 'Buraco da agulha', desc: 'Passe por 40 arcos nas perseguições sem bater', meta: 40, premios: ['x_farois'], ic: 'arco' },
  { id: 'ima', nome: 'Mão boa', desc: 'Pegue 150 itens no ar', meta: 150, premios: ['k_medalha'], ic: 'item' },
  { id: 'espaco', nome: 'Rumo às estrelas', desc: 'Vença a etapa do espaço', meta: 1, premios: ['p_galaxia'], ic: 'planeta' },
  { id: 'tempestade', nome: 'Domador de tempestades', desc: 'Vença 5 etapas com clima extremo', meta: 5, premios: ['n_tempestade'], ic: 'nuvem' },
  { id: 'heroi', nome: 'Herói da Terra', desc: 'Complete o jogo: destrua a verdadeira Nave-Mãe', meta: 1, premios: ['m_salto', 'x_coroa', 'b_trofeu'], ic: 'coroa' },
  { id: 'anjo', nome: 'Anjo da guarda', desc: 'Resgate um parceiro no ar 5 vezes', meta: 5, grupo: true, premios: ['x_asinhas'], ic: 'paraquedas' },
  { id: 'sintonia', nome: 'Sintonia', desc: 'Faça 15 manobras em dupla', meta: 15, grupo: true, premios: ['r_fita'], ic: 'dupla' },
];
export const porMedalha = Object.fromEntries(MEDALHAS.map(m => [m.id, m]));
export const tem = (h, id) => ((h.med || {})[id] || 0) >= porMedalha[id].meta;
export const lista = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' e ' + L[L.length - 1];
export const quantas = h => MEDALHAS.filter(m => tem(h, m.id)).length;
export function normalizarMedalhas(o) { const r = {}; if (o && typeof o === 'object') for (const m of MEDALHAS) { const n = Math.min(m.meta, Math.max(0, Math.floor(+o[m.id] || 0))); if (n) r[m.id] = n; } return r; }
export function juntarMedalhas(a = {}, b = {}) { const r = { ...a }; for (const k in b) r[k] = Math.max(r[k] || 0, b[k]); return r; }
// os prêmios de tudo que já foi ganho entram no hangar (serve também pra consertar um perfil que perdeu algum)
export function premiar(h) { for (const m of MEDALHAS) if (tem(h, m.id)) for (const p of m.premios) h.tem[p] = 1; return h; }
// soma progresso. Devolve a medalha se ela acabou de ser ganha
export function somar(h, id, n = 1) { const m = porMedalha[id]; h.med = h.med || {}; if (!m || tem(h, id)) return null; h.med[id] = Math.min(m.meta, m.maior ? Math.max(h.med[id] || 0, n) : (h.med[id] || 0) + n); if (h.med[id] < m.meta) return null; premiar(h); return m; }
