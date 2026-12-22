// A campanha: 5 etapas no tempo normal (na 5ª, no espaço, a verdadeira Nave-Mãe foge) e depois as mesmas 5 com clima extremo
// (aí ela cai de vez). Cada chefão derrubado dá um item que se gasta no hangar pra começar já na fase seguinte.
export const ETAPAS = 5;
// chave: 'n3' = chefão da etapa 3 no tempo normal; 'x3' = a mesma no clima extremo; 'livre' = o item infinito
const nomes = { fortaleza: ['Motor da Fortaleza', '#ff9a3c'], tufao: ['Hélice do Tufão', '#36c7e8'], serpente: ['Escama da Serpente', '#9be04a'], mae: ['Antena da Nave-Mãe', '#ffd23a'], final: ['Estilhaço de Galáxia', '#ff6a8a'] };
const ORDEM = ['fortaleza', 'tufao', 'serpente', 'mae', 'final'];
export const PASSES = {};
for (const v of ['n', 'x']) ORDEM.forEach((q, i) => {
  const e = i + 1; if (v === 'x' && e === ETAPAS) return;
  const destino = e < ETAPAS ? { etapa: e + 1, clima: v === 'x' } : { etapa: 1, clima: true };
  PASSES[v + e] = { id: v + e, nome: nomes[q][0] + (v === 'x' ? ' eletrizada' : ''), cor: nomes[q][1], forma: q, extremo: v === 'x', destino };
});
PASSES.x1.nome = 'Motor eletrizado da Fortaleza';
export const LIVRE = { id: 'livre', nome: 'Bússola do Universo', cor: '#fff2b0', forma: 'livre' };
export const rotulo = (etapa, clima) => `Etapa ${etapa}${clima ? ' · clima extremo' : ''}`;
export const premio = (etapa, clima) => etapa === ETAPAS && clima ? 'livre' : (clima ? 'x' : 'n') + etapa;
export const proxima = (etapa, clima) => etapa < ETAPAS ? { etapa: etapa + 1, clima } : clima ? null : { etapa: 1, clima: true };

// itens guardados no hangar: { n1: 2, x3: 1, livre: 1 }
export function normalizarItens(o) { const r = {}; if (o && typeof o === 'object') for (const k in PASSES) { const n = Math.min(99, Math.max(0, Math.floor(+o[k] || 0))); if (n) r[k] = n; } if (o && o.livre) r.livre = 1; return r; }
export function ganhar(itens, k) { if (k === 'livre') itens.livre = 1; else itens[k] = Math.min(99, (itens[k] || 0) + 1); }

// ---------- música do chefão: quando ele cai, ela pula pro final. [segundo do pulo (começo de compasso), duração do arquivo] ----------
// O tempo entre o chefão cair e a volta pro hangar é o que sobra da música, então os dois terminam juntos.
export const FINAL = { fortaleza: [139.593, 148.8], tufao: [139.859, 149.56], serpente: [150.586, 160.76], mae: [157.924, 168.68], final: [173.421, 186.92] };
export const tempoFinal = q => { const [a, b] = FINAL[q]; return b - a; };

// ---------- história ----------
export const HISTORIA = {
  fuga: { titulo: 'ELA FUGIU', botao: 'Voltar pra Terra', paginas: [
    'A verdadeira Nave-Mãe abriu um buraco de minhoca e escapou por ele, em pedaços, no último segundo.',
    'Nos destroços, a esquadrilha achou os planos dos alienígenas: armas avançadas, já ligadas, que mexem com o clima da Terra.',
    'Tempestades, nevascas, cinzas e areia estão engolindo o planeta. E os chefões voltaram, mais agressivos do que nunca.',
    'Vai ser preciso abrir caminho de novo, no meio do clima extremo. Desta vez, até o fim.' ] },
  vitoria: { titulo: 'O MUNDO ESTÁ SALVO', botao: 'Missão cumprida', paginas: [
    'A Nave-Mãe se partiu ao meio e a explosão iluminou a galáxia inteira. As armas do clima se calaram junto com ela.',
    'Na Terra, as nuvens abriram. Parou de nevar no deserto. O sol nasceu na hora certa.',
    'No meio dos destroços, uma coisa brilhava: a Bússola do Universo. Ela nunca se gasta, e leva a esquadrilha pra qualquer lugar.' ] },
};
