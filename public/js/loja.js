// Loja do porta-aviões: o que dá pra comprar com os créditos (pontos ÷ 10) e o que fica equipado.
// Tudo comprado é permanente e fica salvo no aparelho e no perfil (vale em qualquer celular logado).

import { normalizarItens } from './campanha.js';
import { NOMES, PADRAO } from './armas.js';
import { MEDALHAS, normalizarMedalhas, juntarMedalhas, premiar } from './medalhas.js';
export const CATEGORIAS = [
  { id: 'nave', nome: 'Nave' },
  { id: 'medalhas', nome: 'Medalhas' },
  { id: 'itens', nome: 'Itens' },
  { id: 'armas', nome: 'Armas' },
  { id: 'ataque', nome: 'Ataque' },
  { id: 'defesa', nome: 'Defesa' },
  { id: 'manobra', nome: 'Manobras' },
  { id: 'visual', nome: 'Visual' },
  { id: 'cockpit', nome: 'Cockpit' },
];
const ESTETICO = new Set(['visual', 'cockpit']);   // o que é só aparência nunca se perde quando a temporada muda

// niveis: preço de cada nível. equip: grupo em que só um fica equipado.
export const ITENS = [
  { id: 'w_laranja', cat: 'armas', arma: 'laranja', nome: 'Leque', desc: 'Muitos tiros abertos na frente da nave', niveis: [0] },
  { id: 'w_azul', cat: 'armas', arma: 'azul', nome: 'Laser', desc: 'Reto e rápido, atravessa os inimigos', niveis: [0] },
  { id: 'w_verde', cat: 'armas', arma: 'verde', nome: 'Míssil', desc: 'Persegue o inimigo mais perto', niveis: [0] },
  { id: 'w_elo', cat: 'armas', arma: 'elo', nome: 'Elo', desc: 'Só em grupo: um feixe entre você e o parceiro queima quem encostar e corta tiros', niveis: [1500] },
  { id: 'w_raio', cat: 'armas', arma: 'raio', nome: 'Raio em cadeia', desc: 'Salta de um inimigo pro outro. Ótimo contra bandos', niveis: [2000] },
  { id: 'w_bumerangue', cat: 'armas', arma: 'bumerangue', nome: 'Bumerangue', desc: 'Acerta na ida e na volta. Pegue de volta pra jogar de novo na hora', niveis: [2000] },
  { id: 'w_ricochete', cat: 'armas', arma: 'ricochete', nome: 'Ricochete', desc: 'Quica nas bordas e fica mais forte a cada batida', niveis: [2500] },
  { id: 'w_chama', cat: 'armas', arma: 'chama', nome: 'Lança-chamas', desc: 'O maior dano do jogo, mas só de pertinho', niveis: [3000] },

  { id: 'calibre', cat: 'ataque', nome: 'Calibre reforçado', desc: '+12% de dano por nível', niveis: [800, 1800, 3500] },
  { id: 'cadencia', cat: 'ataque', nome: 'Gatilho rápido', desc: 'Atira 8% mais rápido por nível', niveis: [900, 2000, 4000] },
  { id: 'lateral', cat: 'ataque', nome: 'Canhões laterais', desc: 'Dois tiros extras, abertos pros lados', niveis: [2500] },
  { id: 'traseiro', cat: 'ataque', nome: 'Onda de choque', desc: 'A cada 10 inimigos que você derruba, o próximo apaga os tiros em volta dele', niveis: [1500] },
  { id: 'apoio', cat: 'ataque', nome: 'Mísseis de apoio', desc: 'Míssil teleguiado automático (nível 2: dois)', niveis: [2200, 4500] },
  { id: 'arsenal', cat: 'ataque', nome: 'Arsenal', desc: 'Morrer não tira nível da sua arma', niveis: [3000] },

  { id: 'paiol', cat: 'defesa', nome: 'Paiol', desc: '+1 bomba no começo de cada etapa', niveis: [1200, 2500] },
  { id: 'blindagem', cat: 'defesa', nome: 'Blindagem', desc: 'Começa cada etapa com escudo', niveis: [3000] },
  { id: 'reserva', cat: 'defesa', nome: 'Tanque reserva', desc: '+1 vida no começo da campanha', niveis: [4000] },
  { id: 'ima', cat: 'defesa', nome: 'Ímã de itens', desc: 'Puxa os itens pra perto do avião', niveis: [1200] },
  { id: 'mecanico', cat: 'defesa', nome: 'Mecânico', desc: 'A manobra recarrega 10% mais rápido por nível', niveis: [1000, 2200] },

  { id: 'm_giro', cat: 'manobra', equip: 'manobra', nome: 'Giro', desc: 'Gira pro lado e fica intocável', niveis: [0] },
  { id: 'm_turbo', cat: 'manobra', equip: 'manobra', nome: 'Turbo', desc: 'Dispara longe na direção em que está indo, atravessando os tiros', niveis: [1500] },
  { id: 'm_looping', cat: 'manobra', equip: 'manobra', nome: 'Looping', desc: 'Sobe, dá uma volta no ar e passa por cima de tudo', niveis: [2000] },
  { id: 'm_salto', cat: 'manobra', equip: 'manobra', nome: 'Salto quântico', desc: 'Some e reaparece mais à frente', niveis: [0], med: true, compradoVale: true },
  { id: 'm_reflexo', cat: 'manobra', equip: 'manobra', nome: 'Escudo-reflexo', desc: 'Uma bolha que devolve os tiros nos inimigos', niveis: [3500] },

  { id: 'p_lisa', cat: 'visual', equip: 'pintura', nome: 'Pintura lisa', desc: 'O clássico', niveis: [0] },
  { id: 'p_listras', cat: 'visual', equip: 'pintura', nome: 'Pintura listrada', desc: 'Listras de corrida', niveis: [500] },
  { id: 'p_xadrez', cat: 'visual', equip: 'pintura', nome: 'Pintura xadrez', desc: 'Bandeirada de chegada', niveis: [800] },
  { id: 'p_camuflagem', cat: 'visual', equip: 'pintura', nome: 'Camuflagem', desc: 'Manchas de selva', niveis: [800] },
  { id: 'p_chamas', cat: 'visual', equip: 'pintura', nome: 'Chamas', desc: 'Fogo subindo pela fuselagem', niveis: [1200] },
  { id: 'p_estrelas', cat: 'visual', equip: 'pintura', nome: 'Céu estrelado', desc: 'Azul-noite com estrelinhas', niveis: [1000] },

  { id: 'r_nenhum', cat: 'visual', equip: 'rastro', nome: 'Sem rastro', desc: '', niveis: [0] },
  { id: 'r_fumaca', cat: 'visual', equip: 'rastro', nome: 'Rastro de fumaça', desc: 'Fumaça de acrobacia', niveis: [400] },
  { id: 'r_faiscas', cat: 'visual', equip: 'rastro', nome: 'Rastro de faíscas', desc: 'Faíscas douradas', niveis: [1000] },
  { id: 'r_coracoes', cat: 'visual', equip: 'rastro', nome: 'Rastro de coraçõezinhos', desc: 'Pra voar apaixonado', niveis: [1000] },
  { id: 'r_arcoiris', cat: 'visual', equip: 'rastro', nome: 'Rastro arco-íris', desc: 'O mais chamativo do céu', niveis: [1500] },

  { id: 'e_nenhum', cat: 'visual', equip: 'emblema', nome: 'Sem emblema', desc: '', niveis: [0] },
  { id: 'e_estrela', cat: 'visual', equip: 'emblema', nome: 'Emblema estrela', desc: 'Nas duas asas', niveis: [300] },
  { id: 'e_raio', cat: 'visual', equip: 'emblema', nome: 'Emblema raio', desc: 'Nas duas asas', niveis: [300] },
  { id: 'e_coracao', cat: 'visual', equip: 'emblema', nome: 'Emblema coração', desc: 'Nas duas asas', niveis: [300] },
  { id: 'e_patinha', cat: 'visual', equip: 'emblema', nome: 'Emblema patinha', desc: 'Nas duas asas', niveis: [400] },

  { id: 'x_nenhum', cat: 'visual', equip: 'peca', nome: 'Sem peça extra', desc: '', niveis: [0] },
  { id: 'x_tanques', cat: 'visual', equip: 'peca', nome: 'Tanques nas asas', desc: 'Dois tanques nas pontas', niveis: [600] },
  { id: 'x_canhoes', cat: 'visual', equip: 'peca', nome: 'Canos de canhão', desc: 'Canos compridos nas asas', niveis: [900] },
  { id: 'x_antena', cat: 'visual', equip: 'peca', nome: 'Antena no nariz', desc: 'Sonda de reabastecimento', niveis: [500] },
  { id: 'x_aletas', cat: 'visual', equip: 'peca', nome: 'Aletas na cauda', desc: 'Duas aletas extras', niveis: [700] },

  // prêmios das medalhas (medalhas.js): não têm preço, só se ganham
  ...[['p_ouro', 'pintura', 'Pintura dourada', 'Ouro polido, de quem ninguém acerta'], ['p_relampago', 'pintura', 'Pintura relâmpago', 'Raios cortando a fuselagem'], ['p_tigre', 'pintura', 'Pintura tigre', 'Listras de caçador'], ['p_galaxia', 'pintura', 'Pintura galáxia', 'Nebulosa e estrelas'],
    ['r_cometa', 'rastro', 'Rastro de cometa', 'Uma cauda azul de gelo e luz'], ['r_fita', 'rastro', 'Rastro de fita dupla', 'Duas fitas que se cruzam no ar'],
    ['e_asas', 'emblema', 'Emblema asas de piloto', 'Nas duas asas'], ['e_caveira', 'emblema', 'Emblema caveira', 'Nas duas asas'],
    ['x_farois', 'peca', 'Faróis', 'Dois faróis acesos debaixo das asas'], ['x_asinhas', 'peca', 'Asinhas de anjo', 'Pra quem salva os amigos'], ['x_coroa', 'peca', 'Coroa', 'De quem salvou a Terra']].map(([id, equip, nome, desc]) => ({ id, cat: 'visual', equip, nome, desc, niveis: [0], med: true })),
  { id: 'l_aurora', cat: 'cockpit', equip: 'luz', nome: 'Luzes de aurora', desc: '', niveis: [0], med: true }, { id: 'n_tempestade', cat: 'cockpit', equip: 'painel', nome: 'Painel tempestade', desc: '', niveis: [0], med: true },

  // cockpit: aparece nas cenas da perseguição, com a câmera no piloto
  ...[['marrom', 'Couro marrom', 0], ['preto', 'Couro preto', 400], ['vermelho', 'Couro vermelho', 500], ['azul', 'Couro azul', 500], ['creme', 'Couro creme', 700], ['rosa', 'Couro rosa', 700]].map(([k, nome, p]) => ({ id: 'c_' + k, cat: 'cockpit', equip: 'couro', nome, desc: '', niveis: [p] })),
  ...[['cinza', 'Painel cinza', 0], ['madeira', 'Painel de madeira', 600], ['carbono', 'Fibra de carbono', 700], ['branco', 'Painel branco', 500], ['roxo', 'Painel roxo', 600], ['dourado', 'Painel dourado', 1500]].map(([k, nome, p]) => ({ id: 'n_' + k, cat: 'cockpit', equip: 'painel', nome, desc: '', niveis: [p] })),
  ...[['ambar', 'Luzes âmbar', 0], ['azul', 'Luzes azuis', 400], ['verde', 'Luzes verdes', 400], ['rosa', 'Luzes rosa', 400], ['arcoiris', 'Luzes de festa', 900]].map(([k, nome, p]) => ({ id: 'l_' + k, cat: 'cockpit', equip: 'luz', nome, desc: '', niveis: [p] })),
  ...[['vermelha', 'Almofada vermelha', 0], ['azul', 'Almofada azul', 200], ['verde', 'Almofada verde', 200], ['amarela', 'Almofada amarela', 200], ['rosa', 'Almofada rosa', 300], ['roxa', 'Almofada roxa', 300], ['branca', 'Almofada branca', 300], ['preta', 'Almofada preta', 300], ['dourada', 'Almofada dourada', 1200]].map(([k, nome, p]) => ({ id: 'a_' + k, cat: 'cockpit', equip: 'almofada', nome, desc: '', niveis: [p] })),
  // penduricalho: comprou uma vez, pendura na esquerda ou na direita
  ...[['dados', 'Dados de pelúcia', 0], ['pinheiro', 'Pinheirinho cheiroso', 300], ['coracao', 'Coração', 400], ['patinha', 'Patinha', 400], ['estrela', 'Estrela', 400], ['bola', 'Bola de futebol', 500], ['ovni', 'Disco voador', 700], ['disco', 'Globo de discoteca', 900]].map(([k, nome, p]) => ({ id: 'k_' + k, cat: 'cockpit', slots: ['pend1', 'pend2'], nome, desc: '', niveis: [p] })),
  ...[['pato', 'Patinho', 0], ['cacto', 'Cacto', 400], ['foguete', 'Foguetinho', 500], ['abacaxi', 'Abacaxi de óculos', 600], ['cachorro', 'Cachorrinho que balança a cabeça', 800]].map(([k, nome, p]) => ({ id: 'b_' + k, cat: 'cockpit', slots: ['mimo'], nome, desc: '', niveis: [p] })),
  { id: 'k_medalha', cat: 'cockpit', slots: ['pend1', 'pend2'], nome: 'Medalha de honra', desc: '', niveis: [0], med: true }, { id: 'b_trofeu', cat: 'cockpit', slots: ['mimo'], nome: 'Troféu', desc: '', niveis: [0], med: true },
];
for (const m of MEDALHAS) for (const p of m.premios) { const it = ITENS.find(i => i.id === p); if (it) it.med = m.id; }
export const porId = Object.fromEntries(ITENS.map(i => [i.id, i]));
export const GRUPOS_VISUAIS = [['pintura', 'Pintura'], ['rastro', 'Rastro'], ['emblema', 'Emblema'], ['peca', 'Peça']];
export const GRUPOS_COCKPIT = [['almofada', 'Almofada'], ['couro', 'Estofado'], ['painel', 'Painel'], ['luz', 'Luzes']];
const cabeEm = (it, g) => !!it && (it.equip === g || !!(it.slots && it.slots.includes(g)));

// TEMPORADA: quando o jogo é refeito, todo mundo recomeça as melhorias. Hangar salvo numa temporada antiga perde créditos, ataque,
// defesa e manobras; o visual (pinturas, rastros, emblemas, peças) fica. Só mexe no Rasante. Pra recomeçar de novo: some 1.
export const TEMPORADA = 2;
export const VAZIO = () => ({
  v: TEMPORADA, cr: 0, total: 0, itens: {}, med: {},
  armas: [...PADRAO],
  tem: { w_laranja: 1, w_azul: 1, w_verde: 1, m_giro: 1, p_lisa: 1, r_nenhum: 1, e_nenhum: 1, x_nenhum: 1, a_vermelha: 1, c_marrom: 1, n_cinza: 1, l_ambar: 1, k_dados: 1, b_pato: 1 },
  eq: { manobra: 'm_giro', pintura: 'p_lisa', rastro: 'r_nenhum', emblema: 'e_nenhum', peca: 'x_nenhum', almofada: 'a_vermelha', couro: 'c_marrom', painel: 'n_cinza', luz: 'l_ambar', pend1: 'k_dados', pend2: '', mimo: 'b_pato' },
});
export function normalizar(h) {
  const v = VAZIO();
  if (!h || typeof h !== 'object') return v;
  const antiga = (+h.v || 1) < TEMPORADA, num = x => (antiga ? 0 : Math.max(0, Math.floor(+x || 0)));
  const out = { v: TEMPORADA, cr: num(h.cr), total: num(h.total), itens: normalizarItens(h.itens), med: normalizarMedalhas(h.med), tem: { ...v.tem }, eq: { ...v.eq } }; if (h.mar === 0 || h.mar === 1) out.mar = h.mar;   // escolha da pessoa sobre a perseguição debaixo d'água
  for (const [k, n] of Object.entries(h.tem || {})) if (porId[k] && !(antiga && !ESTETICO.has(porId[k].cat))) if (!porId[k].med || porId[k].compradoVale) out.tem[k] = Math.max(out.tem[k] || 0, Math.min(porId[k].niveis.length, Math.max(0, Math.floor(+n || 0))));
  { const I = out.itens, ja = k => { out.med[k] = 1; }; if (Object.keys(I).length) ja('primeira'); if (I.n5 || I.livre) ja('espaco'); if (I.livre) ja('heroi'); }   // façanhas de antes das medalhas existirem
  premiar(out); if (Array.isArray(h.armas)) { const L = [...new Set(h.armas)].filter(a => NOMES.includes(a) && out.tem['w_' + a]); out.armas = [...L, ...PADRAO.filter(a => !L.includes(a))].slice(0, 3); }   // sempre 3, só das que a pessoa tem
  for (const [g, id] of Object.entries(h.eq || {})) if (cabeEm(porId[id], g) && out.tem[id]) out.eq[g] = id; else if (id === '' && ['pend1', 'pend2', 'mimo'].includes(g)) out.eq[g] = '';
  return out;
}
// junta o que está no aparelho com o que está no perfil: vale quem jogou mais, e nenhum visual já conquistado se perde
export function juntar(a, b) {
  const m = b.total >= a.total ? b : a, o = m === a ? b : a, r = { ...m, tem: { ...m.tem }, eq: { ...m.eq }, itens: { ...m.itens } }; if (o.itens && o.itens.livre) r.itens.livre = 1; if (b.mar != null) r.mar = b.mar; else if (a.mar != null) r.mar = a.mar;
  for (const [k, n] of Object.entries(o.tem)) if (ESTETICO.has(porId[k].cat) && n > (r.tem[k] || 0)) r.tem[k] = n;
  r.med = juntarMedalhas(a.med, b.med); return premiar(r);
}
export const nivel = (h, id) => (h.tem[id] || 0);
export const precoProximo = (h, id) => { const it = porId[id], n = nivel(h, id); if (it.med) return null; return n < it.niveis.length ? it.niveis[n] : null; };
export function comprar(h, id) {
  const p = precoProximo(h, id);
  if (p == null || h.cr < p) return false;
  h.cr -= p; h.tem[id] = nivel(h, id) + 1;
  const it = porId[id];
  if (it.equip) h.eq[it.equip] = id; // comprou, já equipa
  if (it.slots) h.eq[it.slots.find(s => !h.eq[s]) || it.slots[0]] = id;
  return true;
}
// penduricalho: põe naquele lado; se já está lá, tira
export function pendurar(h, id, slot) { const it = porId[id]; if (!cabeEm(it, slot) || !nivel(h, id)) return false; h.eq[slot] = h.eq[slot] === id ? '' : id; return true; }
export function levar(h, arma, pos) { if (!nivel(h, 'w_' + arma) || h.armas.includes(arma) || !(pos in h.armas)) return false; h.armas = h.armas.map((a, i) => i === pos ? arma : a); return true; }
export function equipar(h, id) { const it = porId[id]; if (!it || !it.equip || !nivel(h, id)) return false; h.eq[it.equip] = id; return true; }

// o que os upgrades fazem no jogo
export function bonus(h) {
  const n = id => nivel(h, id);
  return {
    dano: 1 + 0.12 * n('calibre'),
    cadencia: 1 + 0.08 * n('cadencia'),
    lateral: n('lateral') > 0,
    onda: n('traseiro') > 0,
    apoio: n('apoio'),
    arsenal: n('arsenal') > 0,
    bombasExtra: n('paiol'),
    blindagem: n('blindagem') > 0,
    vidaExtra: n('reserva'),
    ima: n('ima') > 0,
    recarga: 1 - 0.1 * n('mecanico'),
    manobra: (h.eq.manobra || 'm_giro').slice(2),
  };
}
// a aparência que vai pros outros jogadores
export const visual = h => ({ pintura: h.eq.pintura.slice(2), rastro: h.eq.rastro.slice(2), emblema: h.eq.emblema.slice(2), peca: h.eq.peca.slice(2), ...Object.fromEntries(['almofada', 'couro', 'painel', 'luz', 'pend1', 'pend2', 'mimo'].map(g => [g, (h.eq[g] || '').slice(2) || 'nenhum'])) });

// manobras: duração, recarga e se dá pra atirar durante
export const MANOBRAS = {
  giro: { dur: 450, cd: 2200, atira: true },
  turbo: { dur: 320, cd: 2000, atira: true },
  looping: { dur: 900, cd: 3200, atira: false },
  salto: { dur: 600, cd: 2600, atira: true },
  reflexo: { dur: 800, cd: 3000, atira: false },
};
