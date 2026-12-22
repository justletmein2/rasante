// Loja do porta-aviões: o que dá pra comprar com os créditos (pontos ÷ 10) e o que fica equipado.
// Tudo comprado é permanente e fica salvo no aparelho e no perfil (vale em qualquer celular logado).

export const CATEGORIAS = [
  { id: 'nave', nome: 'Nave' },
  { id: 'ataque', nome: 'Ataque' },
  { id: 'defesa', nome: 'Defesa' },
  { id: 'manobra', nome: 'Manobras' },
  { id: 'visual', nome: 'Visual' },
];

// niveis: preço de cada nível. equip: grupo em que só um fica equipado.
export const ITENS = [
  { id: 'calibre', cat: 'ataque', nome: 'Calibre reforçado', desc: '+20% de dano por nível', niveis: [800, 1800, 3500] },
  { id: 'cadencia', cat: 'ataque', nome: 'Gatilho rápido', desc: 'Atira 12% mais rápido por nível', niveis: [900, 2000, 4000] },
  { id: 'lateral', cat: 'ataque', nome: 'Canhões laterais', desc: 'Dois tiros extras, abertos pros lados', niveis: [2500] },
  { id: 'traseiro', cat: 'ataque', nome: 'Tiro traseiro', desc: 'Acerta quem vem por trás', niveis: [1500] },
  { id: 'apoio', cat: 'ataque', nome: 'Mísseis de apoio', desc: 'Míssil teleguiado automático (nível 2: dois)', niveis: [2200, 4500] },
  { id: 'arsenal', cat: 'ataque', nome: 'Arsenal', desc: 'Começa cada etapa com a arma no nível 2', niveis: [3000] },

  { id: 'paiol', cat: 'defesa', nome: 'Paiol', desc: '+1 bomba no começo de cada etapa', niveis: [1200, 2500] },
  { id: 'blindagem', cat: 'defesa', nome: 'Blindagem', desc: 'Começa cada etapa com escudo', niveis: [3000] },
  { id: 'reserva', cat: 'defesa', nome: 'Tanque reserva', desc: '+1 vida no começo da campanha', niveis: [4000] },
  { id: 'ima', cat: 'defesa', nome: 'Ímã de itens', desc: 'Puxa os itens pra perto do avião', niveis: [1200] },
  { id: 'mecanico', cat: 'defesa', nome: 'Mecânico', desc: 'A manobra recarrega 20% mais rápido por nível', niveis: [1000, 2200] },

  { id: 'm_giro', cat: 'manobra', equip: 'manobra', nome: 'Giro', desc: 'Gira pro lado e fica intocável', niveis: [0] },
  { id: 'm_turbo', cat: 'manobra', equip: 'manobra', nome: 'Turbo', desc: 'Dispara longe na direção em que está indo, atravessando os tiros', niveis: [1500] },
  { id: 'm_looping', cat: 'manobra', equip: 'manobra', nome: 'Looping', desc: 'Sobe, dá uma volta no ar e passa por cima de tudo', niveis: [2000] },
  { id: 'm_salto', cat: 'manobra', equip: 'manobra', nome: 'Salto quântico', desc: 'Some e reaparece mais à frente', niveis: [2500] },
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
];
export const porId = Object.fromEntries(ITENS.map(i => [i.id, i]));
export const GRUPOS_VISUAIS = [['pintura', 'Pintura'], ['rastro', 'Rastro'], ['emblema', 'Emblema'], ['peca', 'Peça']];

// TEMPORADA: quando o jogo é refeito, todo mundo recomeça as melhorias. Hangar salvo numa temporada antiga perde créditos, ataque,
// defesa e manobras; o visual (pinturas, rastros, emblemas, peças) fica. Só mexe no Rasante. Pra recomeçar de novo: some 1.
export const TEMPORADA = 2;
export const VAZIO = () => ({
  v: TEMPORADA, cr: 0, total: 0,
  tem: { m_giro: 1, p_lisa: 1, r_nenhum: 1, e_nenhum: 1, x_nenhum: 1 },
  eq: { manobra: 'm_giro', pintura: 'p_lisa', rastro: 'r_nenhum', emblema: 'e_nenhum', peca: 'x_nenhum' },
});
export function normalizar(h) {
  const v = VAZIO();
  if (!h || typeof h !== 'object') return v;
  const antiga = (+h.v || 1) < TEMPORADA, num = x => (antiga ? 0 : Math.max(0, Math.floor(+x || 0)));
  const out = { v: TEMPORADA, cr: num(h.cr), total: num(h.total), tem: { ...v.tem }, eq: { ...v.eq } };
  for (const [k, n] of Object.entries(h.tem || {})) if (porId[k] && !(antiga && porId[k].cat !== 'visual')) out.tem[k] = Math.max(out.tem[k] || 0, Math.min(porId[k].niveis.length, Math.max(0, Math.floor(+n || 0))));
  for (const [g, id] of Object.entries(h.eq || {})) if (porId[id] && porId[id].equip === g && out.tem[id]) out.eq[g] = id;
  return out;
}
// junta o que está no aparelho com o que está no perfil: vale quem jogou mais, e nenhum visual já conquistado se perde
export function juntar(a, b) {
  const m = b.total >= a.total ? b : a, o = m === a ? b : a, r = { ...m, tem: { ...m.tem }, eq: { ...m.eq } };
  for (const [k, n] of Object.entries(o.tem)) if (porId[k].cat === 'visual' && n > (r.tem[k] || 0)) r.tem[k] = n;
  return r;
}
export const nivel = (h, id) => (h.tem[id] || 0);
export const precoProximo = (h, id) => { const it = porId[id], n = nivel(h, id); return n < it.niveis.length ? it.niveis[n] : null; };
export function comprar(h, id) {
  const p = precoProximo(h, id);
  if (p == null || h.cr < p) return false;
  h.cr -= p; h.tem[id] = nivel(h, id) + 1;
  const it = porId[id];
  if (it.equip) h.eq[it.equip] = id; // comprou, já equipa
  return true;
}
export function equipar(h, id) { const it = porId[id]; if (!it || !it.equip || !nivel(h, id)) return false; h.eq[it.equip] = id; return true; }

// o que os upgrades fazem no jogo
export function bonus(h) {
  const n = id => nivel(h, id);
  return {
    dano: 1 + 0.2 * n('calibre'),
    cadencia: 1 + 0.12 * n('cadencia'),
    lateral: n('lateral') > 0,
    traseiro: n('traseiro') > 0,
    apoio: n('apoio'),
    arsenal: n('arsenal') > 0,
    bombasExtra: n('paiol'),
    blindagem: n('blindagem') > 0,
    vidaExtra: n('reserva'),
    ima: n('ima') > 0,
    recarga: 1 - 0.2 * n('mecanico'),
    manobra: (h.eq.manobra || 'm_giro').slice(2),
  };
}
// a aparência que vai pros outros jogadores
export const visual = h => ({ pintura: h.eq.pintura.slice(2), rastro: h.eq.rastro.slice(2), emblema: h.eq.emblema.slice(2), peca: h.eq.peca.slice(2) });

// manobras: duração, recarga e se dá pra atirar durante
export const MANOBRAS = {
  giro: { dur: 450, cd: 2200, atira: true },
  turbo: { dur: 320, cd: 2000, atira: true },
  looping: { dur: 900, cd: 3200, atira: false },
  salto: { dur: 600, cd: 2600, atira: true },
  reflexo: { dur: 800, cd: 3000, atira: false },
};
