// Desenhos do hangar: ícones das abas (traço, seguem a cor do texto) e figuras coloridas das melhorias, manobras, rastros e peças do cockpit.
const T = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
export const ICONE = {
  medalhas: T('<circle cx="12" cy="15.500" r="5.800"/><path d="M8.500 10.500L5 3h4.500l2.500 5 2.500-5H19l-3.500 7.500"/><path d="M12 12.800l.9 1.800 2 .3-1.400 1.400.3 2-1.800-.9-1.800.9.3-2-1.400-1.400 2-.3z" stroke-width="1.200"/>'),
  nave: T('<path d="M12 2.5l2.2 7.2 7.3 5.6v2.6l-7-1.6-.7 3.2 1.9 1.7H8.300l1.900-1.700-.7-3.200-7 1.600v-2.600l7.300-5.600z"/>'),
  itens: T('<path d="M12 3l8 4.400v9.200L12 21l-8-4.400V7.400z"/><path d="M4 7.400l8 4.500 8-4.500M12 11.900V21"/>'),
  armas: T('<path d="M13 2.500L5 13.500h5.500L9.500 21.500 19 9.500h-6z"/>'),
  ataque: T('<circle cx="12" cy="12" r="6.500"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>'),
  defesa: T('<path d="M12 2.800l7.500 2.700v6c0 4.700-3.100 8-7.500 9.700-4.400-1.700-7.500-5-7.500-9.700v-6z"/>'),
  manobra: T('<path d="M20 12a8 8 0 1 1-2.600-5.900"/><path d="M20.500 2.500v4.700h-4.700"/>'),
  visual: T('<path d="M4 20c0-3 1.500-4.500 3.500-4.500S11 17 11 18.500 9.500 21 7 21c-1.500 0-3-1-3-1z"/><path d="M10 15L19 4.500l1.500 1.500L11.500 16.500"/>'),
  cockpit: T('<path d="M3 17C4 9.500 7.500 5 12 5s8 4.500 9 12z"/><path d="M8.500 17c.3-5.500 1.500-9.500 3.500-12 2 2.500 3.200 6.500 3.500 12"/>'),
};
const G = d => `<svg viewBox="0 0 48 48" aria-hidden="true">${d}</svg>`, L = '#ff8a2a', A = '#ffc46b', C = '#fbe9cd', Z = '#6fc8ee', E = '#4d4778', V = '#ff5a4a';
const bala = (x, y, k = 1, c = A) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0-10C4-6 5-2 5 2v8h-10V2c0-4 1-8 5-12z" fill="${c}"/><path transform="translate(${x} ${y}) scale(${k})" d="M-5 6h10v4H-5z" fill="${L}"/>`;
const navinha = (x, y, k = 1, g = 0, c = C, o = 1) => `<path opacity="${o}" transform="translate(${x} ${y}) rotate(${g}) scale(${k})" d="M0-11L3-3l9 7v3L3 5l1 5h-8l1-5-9 2V4l9-7z" fill="${c}"/>`;
const FIG = {
  w_laranja: navinha(24, 38, .7) + [-38, -19, 0, 19, 38].map(g => `<g transform="rotate(${g} 24 38)">${bala(24, 12, .55)}</g>`).join(''),
  w_azul: navinha(24, 38, .7) + `<path d="M18.500 26V3h11v23z" fill="#46b4ff"/><path d="M22 26V3h4v23z" fill="#fff"/>`,
  w_verde: navinha(24, 38, .7) + `<path d="M12 30C5 20 9 12 16 9M36 30c7-10 3-18-4-21" fill="none" stroke="#5dff8a" stroke-width="3" stroke-dasharray="4 4"/><path d="M16 3l7 5-8 5zM32 3l-7 5 8 5z" fill="#5dff8a"/>`,
  w_raio: `<path d="M8 43L18 28l-5-3L25 13" fill="none" stroke="#ffe92e" stroke-width="4.500" stroke-linejoin="round"/><path d="M25 13l5 8 9-3-4 10 8 5" fill="none" stroke="#ffe92e" stroke-width="3.500" stroke-linejoin="round"/>${[[25, 12], [38, 18], [42, 34]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="${V}"/><circle cx="${x}" cy="${y}" r="2" fill="${C}"/>`).join('')}`,
  w_chama: navinha(24, 41, .6) + `<path d="M24 33C10 27 9 15 18 3c1 5 4 6 6 8 2-3 3-5 3-9 11 9 13 24-3 31z" fill="${V}"/><path d="M24 33c-8-4-9-11-3-18 1 3 2 4 4 5 1-2 2-3 2-5 6 6 6 14-3 18z" fill="${A}"/><path d="M24 33c-4-3-4-6-1-10 4 3 5 7 1 10z" fill="#fff"/>`,
  w_bumerangue: `<path d="M9 40C13 20 20 8 24 8s11 12 15 32l-8 1c-2-12-5-18-7-18s-5 6-7 18z" fill="#22b8dc"/><path d="M14 38c3-15 8-25 10-25" fill="none" stroke="#c6fbff" stroke-width="3" stroke-linecap="round"/><path d="M41 22a18 18 0 0 0-9-14M7 22a18 18 0 0 1 7-12" fill="none" stroke="${C}" stroke-width="2.500" stroke-linecap="round" stroke-dasharray="4 4"/>`,
  w_ricochete: `<path d="M5 4v40M43 4v40" stroke="${E}" stroke-width="5"/><path d="M22 44L8 32 40 19 18 6" fill="none" stroke="#ffbe2e" stroke-width="4" stroke-linejoin="round"/><path d="M12 3l9 1-5 7z" fill="#ffbe2e"/><circle cx="9" cy="32" r="3.500" fill="#fff"/><circle cx="39" cy="19" r="3.500" fill="#fff"/>`,
  w_elo: `<path d="M10 28h28" stroke="#7f9cff" stroke-width="10" opacity=".45"/><path d="M10 28h28" stroke="#fff" stroke-width="3.500"/><path d="M12 15c8-7 16-7 24 0" fill="none" stroke="#b9ccff" stroke-width="3" stroke-linecap="round"/>` + navinha(9, 29, .75) + navinha(39, 29, .75, 0, A),
  calibre: bala(24, 26, 1.75), cadencia: bala(12, 32, .85) + bala(24, 24, 1) + bala(36, 16, .85) + `<path d="M8 12h10M8 18h6M34 36h8M30 42h8" stroke="${Z}" stroke-width="3" stroke-linecap="round"/>`,
  lateral: navinha(24, 33, 1) + `<path d="M15 24L6 8M33 24l9-16" stroke="${A}" stroke-width="5" stroke-linecap="round"/><path d="M24 18V6" stroke="${L}" stroke-width="5" stroke-linecap="round"/>`,
  traseiro: `<circle cx="24" cy="24" r="19" fill="none" stroke="${Z}" stroke-width="3" opacity=".5"/><circle cx="24" cy="24" r="12.500" fill="none" stroke="${Z}" stroke-width="4"/><path d="M24 14l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="${A}"/>`,
  apoio: `<g transform="rotate(38 24 24)"><path d="M24 4c5 5 6 10 6 15v14H18V19c0-5 1-10 6-15z" fill="${C}"/><path d="M18 14h12v5H18z" fill="${V}"/><path d="M18 26l-7 8v4l7-3zM30 26l7 8v4l-7-3z" fill="${V}"/><path d="M20 35h8l-4 10z" fill="${L}"/></g>`,
  arsenal: `<path d="M14 21v-5a10 10 0 0 1 20 0v5" fill="none" stroke="${C}" stroke-width="4.500"/><path d="M9 20h30v22H9z" fill="${L}"/>` + bala(24, 31, .8, C),
  paiol: `<circle cx="22" cy="29" r="14" fill="${V}"/><path d="M13 25a10 10 0 0 1 7-6" stroke="#ffb0a4" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M28 12l6 6-4 4-6-6z" fill="${E}"/><path d="M32 14c3-6 7-6 10-4" stroke="${A}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  blindagem: `<path d="M24 4l17 6v13c0 10-7 17-17 21C14 40 7 33 7 23V10z" fill="${Z}"/><path d="M24 4l17 6v13c0 10-7 17-17 21z" fill="#3a8fc4"/><path d="M15 23l7 7 12-13" fill="none" stroke="${C}" stroke-width="4.500"/>`,
  reserva: `<path d="M24 42C8 31 5 23 7 16 9 8 19 7 24 15c5-8 15-7 17 1 2 7-1 15-17 26z" fill="${V}"/><path d="M24 17v15M16.500 24.500h15" stroke="${C}" stroke-width="5"/>`,
  ima: `<g transform="rotate(-35 24 24)"><path d="M8 8h11v17a5 5 0 0 0 10 0V8h11v17a16 16 0 0 1-32 0z" fill="${V}"/><path d="M8 8h11v7H8zM29 8h11v7H29z" fill="${C}"/></g>`,
  mecanico: `<path d="M31 5a12 12 0 0 0-11 16L5 36l7 7 15-15A12 12 0 0 0 43 15l-7 7-7-3-3-7z" fill="${C}"/><circle cx="12" cy="36" r="2.500" fill="${E}"/>`,
  m_giro: navinha(24, 26, 1) + `<path d="M42 24A18 18 0 1 1 35 10" fill="none" stroke="${Z}" stroke-width="4"/><path d="M29 7l13-2-3 12z" fill="${Z}"/>`,
  m_turbo: navinha(24, 15, 1) + `<path d="M14 34l10-7 10 7M14 44l10-7 10 7" fill="none" stroke="${L}" stroke-width="5"/>`,
  m_looping: `<circle cx="24" cy="23" r="15" fill="none" stroke="${Z}" stroke-width="4" stroke-dasharray="6 5"/>` + navinha(24, 8, .75, 90) + navinha(24, 40, .75, -90, A),
  m_salto: navinha(13, 35, .85, 0, C, .35) + `<path d="M19 29L30 18" stroke="${Z}" stroke-width="4" stroke-dasharray="3 5" stroke-linecap="round"/>` + navinha(35, 14, 1, 0),
  m_reflexo: navinha(24, 27, .9) + `<path d="M5 28a19 19 0 0 1 38 0" fill="none" stroke="${Z}" stroke-width="4.500"/><path d="M14 13L7 3M34 13l7-10" stroke="${A}" stroke-width="4" stroke-linecap="round"/>`,
  r_cometa: `<path d="M24 45C16 34 17 24 24 18c7 6 8 16 0 27z" fill="#2f7dff"/><path d="M24 38c-4-7-4-12 0-16 4 4 4 9 0 16z" fill="#bfeaff"/>` + navinha(24, 12, .85),
  r_fita: navinha(24, 11, .85) + `<path d="M19 23c10 5-1 9 9 12 6 2 0 6-4 9" fill="none" stroke="${L}" stroke-width="4" stroke-linecap="round"/><path d="M29 23c-10 5 1 9-9 12-6 2 0 6 4 9" fill="none" stroke="#46c8ff" stroke-width="4" stroke-linecap="round" opacity=".9"/>`,
  k_medalha: `<path d="M15 4h18l-5 18h-8z" fill="${V}"/><path d="M22 4h4v18h-4z" fill="${C}"/><circle cx="24" cy="32" r="12" fill="${A}"/><path d="M24 24l2.600 5.300 5.900.8-4.300 4.100 1 5.800-5.200-2.800-5.200 2.800 1-5.800-4.300-4.100 5.900-.8z" fill="${C}"/>`,
  b_trofeu: `<path d="M14 7h20v10c0 8-4 13-10 13s-10-5-10-13z" fill="${A}"/><path d="M14 10H7c0 8 3 12 8 13M34 10h7c0 8-3 12-8 13" fill="none" stroke="${A}" stroke-width="3.500"/><path d="M22 29h4v7h-4zM15 36h18v6H15z" fill="${L}"/>`,
  r_fumaca: navinha(24, 12, .85) + [[24, 26, 4], [21, 33, 5.500], [28, 39, 7]].map(([a, b, r]) => `<circle cx="${a}" cy="${b}" r="${r}" fill="#e6dfe6" opacity=".85"/>`).join(''),
  r_faiscas: navinha(24, 12, .85) + [[24, 27, 3.500], [18, 34, 3], [30, 35, 3.500], [23, 42, 2.500]].map(([a, b, r]) => `<path d="M${a} ${b - r * 1.8}l${r * .6} ${r * 1.2} ${r * 1.2} ${r * .6}-${r * 1.2} ${r * .6}-${r * .6} ${r * 1.2}-${r * .6}-${r * 1.2}-${r * 1.2}-${r * .6} ${r * 1.2}-${r * .6}z" fill="${A}"/>`).join(''),
  r_coracoes: navinha(24, 12, .85) + [[24, 30, .9], [15, 39, .7], [33, 40, .8]].map(([a, b, k]) => `<path transform="translate(${a} ${b}) scale(${k})" d="M0 6C-9 0-7-6-3.500-6-1.500-6 0-4 0-3c0-1 1.500-3 3.500-3C7-6 9 0 0 6z" fill="#ff4f8b"/>`).join(''),
  r_arcoiris: navinha(24, 12, .85) + ['#ff4a4a', '#ff9a2a', '#ffe14d', '#4fe07a', '#4aa8ff', '#a06bff'].map((k, i) => `<path d="M${13.500 + i * 3.500} 25h3.500v20h-3.500z" fill="${k}"/>`).join(''),
};
const nada = G(`<circle cx="24" cy="24" r="15" fill="none" stroke="#6f688f" stroke-width="4"/><path d="M13.500 34.500l21-21" stroke="#6f688f" stroke-width="4"/>`);
// c = cor da amostra (peças do cockpit)
export function figura(id, c) {
  if (FIG[id]) return G(FIG[id]); if (id.endsWith('_nenhum')) return nada; if (!c) return '';
  const g = id[0]; if (g === 'a') return G(`<path d="M7 20c6-5 28-5 34 0 3 5 3 13 0 18-6 4-28 4-34 0-3-5-3-13 0-18z" fill="${c}"/><path d="M7 38c-3-5-3-13 0-18 2 4 2 14 0 18zM41 38c3-5 3-13 0-18-2 4-2 14 0 18z" fill="#0003"/><path d="M12 23c6-2.500 18-2.500 24 0" stroke="#fff5" stroke-width="2.500" fill="none" stroke-linecap="round"/><circle cx="24" cy="29" r="2.200" fill="#0004"/>`);
  if (g === 'c') return G(`<path d="M14 5h20c3 0 4 2 4 5l-2 20H12L10 10c0-3 1-5 4-5z" fill="${c}"/><path d="M9 30h30c3 0 4 3 3 6l-2 6H8l-2-6c-1-3 0-6 3-6z" fill="${c}"/><path d="M9 30h30c3 0 4 3 3 6l-2 6H8l-2-6c-1-3 0-6 3-6z" fill="#0002"/><path d="M18 9v18M24 9v18M30 9v18" stroke="#0003" stroke-width="2"/><path d="M15 8.500h18" stroke="#fff4" stroke-width="2" stroke-linecap="round"/>`);
  if (g === 'n') return G(`<path d="M4 16c8-7 32-7 40 0v20H4z" fill="${c}"/><path d="M4 16c8-7 32-7 40 0v3C36 12 12 12 4 19z" fill="#fff3"/><circle cx="15" cy="26" r="6" fill="#14122a"/><circle cx="33" cy="26" r="6" fill="#14122a"/><path d="M15 26l3-4M33 26l-4-2" stroke="${A}" stroke-width="2"/><path d="M22 32h4" stroke="${A}" stroke-width="3"/>`);
  if (g === 'l') { const K = c.startsWith('linear') ? ['#ffd23a', '#36e7ff', '#ff5ad2'] : [c, c, c]; return G(K.map((k, i) => `<circle cx="${11 + i * 13}" cy="${i === 1 ? 17 : 27}" r="9" fill="${k}" opacity=".28"/><circle cx="${11 + i * 13}" cy="${i === 1 ? 17 : 27}" r="5" fill="${k}"/><circle cx="${9.500 + i * 13}" cy="${i === 1 ? 15.500 : 25.500}" r="1.500" fill="#fff"/>`).join('')); }
  return '';
}

// ---------- medalhas ----------
const SIMB = {
  asas: '<path d="M32 34c-6-9-14-11-23-9 1 7 6 11 13 11-1 2-3 3-5 3 5 5 11 4 15 1 4 3 10 4 15-1-2 0-4-1-5-3 7 0 12-4 13-11-9-2-17 0-23 9z"/><circle cx="32" cy="30" r="5"/>',
  raio: '<path d="M36 14L19 36h10l-3 15 18-23H34z"/>', caveira: '<path d="M32 15c-10 0-16 7-16 15 0 5 2 8 6 10v7h20v-7c4-2 6-5 6-10 0-8-6-15-16-15zm-7 20a4.500 4.500 0 1 1 0-9 4.500 4.500 0 0 1 0 9zm14 0a4.500 4.500 0 1 1 0-9 4.500 4.500 0 0 1 0 9zm-7 6l-2.500-4h5z" fill-rule="evenodd"/>',
  escudo: '<path d="M32 13l15 5v12c0 10-6 16-15 20-9-4-15-10-15-20V18z"/>', estrela: '<path d="M32 13l5.600 11.800 12.900 1.700-9.500 9 2.400 12.800L32 42l-11.400 6.300L23 35.500l-9.500-9 12.900-1.700z"/>',
  bomba: '<circle cx="30" cy="36" r="13"/><path d="M37 23l5-5 4 4-5 5z"/><path d="M44 18c2-4 5-4 7-2" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>', mira: '<path d="M32 12v10M32 42v10M12 32h10M42 32h10" stroke="currentColor" stroke-width="4.500"/><circle cx="32" cy="32" r="12" fill="none" stroke="currentColor" stroke-width="4.500"/><circle cx="32" cy="32" r="3.500"/>',
  arco: '<path d="M13 49V33a19 19 0 0 1 38 0v16H41V34a9 9 0 0 0-18 0v15z"/><path d="M32 33l6 12h-12z"/>', item: '<path d="M32 13l16 9v19l-16 9-16-9V22z"/><path d="M32 22v20M22 32h20" stroke="#0005" stroke-width="5"/>',
  planeta: '<circle cx="32" cy="32" r="12"/><path d="M14 40c-6-4 30-24 36-17 5 6-24 24-36 17z" fill="none" stroke="currentColor" stroke-width="3.500"/>', nuvem: '<path d="M21 37a8 8 0 0 1 1-16 11 11 0 0 1 20 1 8 8 0 0 1 1 15z"/><path d="M33 38l-6 8h5l-2 7 8-10h-5l3-5z"/>',
  coroa: '<path d="M14 22l8 8 10-14 10 14 8-8-4 24H18z"/>', paraquedas: '<path d="M13 30a19 17 0 0 1 38 0c-4-3-8-3-12 0-4-3-10-3-14 0-4-3-8-3-12 0z"/><path d="M14 31l17 14M50 31L33 45M26 31l5 13M38 31l-5 13" stroke="currentColor" stroke-width="2"/><circle cx="32" cy="47" r="4.500"/>',
  dupla: '<path d="M18 48C18 32 46 32 46 16M46 48C46 32 18 32 18 16" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><path d="M12 22l6-9 6 9zM40 22l6-9 6 9z"/>',
};
export function medalha(ic, ganha) {
  const [a, b, c, s] = ganha ? ['#ffe39a', '#f0a92e', '#a8621a', '#6b3a10'] : ['#55507a', '#3d3860', '#2a2645', '#7a74a0'];
  return `<svg class="mdIc" viewBox="0 0 64 72" aria-hidden="true"><path d="M18 46l-7 22 10-4 6 7 5-17zM46 46l7 22-10-4-6 7-5-17z" fill="${ganha ? '#d23c3c' : '#332e52'}"/><path d="M32 2l7 5 9-1 3 8 8 4-1 9 5 7-5 7 1 9-8 4-3 8-9-1-7 5-7-5-9 1-3-8-8-4 1-9-5-7 5-7-1-9 8-4 3-8 9 1z" transform="translate(3.200 1) scale(.9)" fill="${c}"/><circle cx="32" cy="32" r="25" fill="${b}"/><path d="M32 7a25 25 0 0 1 22 13L14 49A25 25 0 0 1 32 7z" fill="${a}" opacity="${ganha ? .55 : .25}"/><circle cx="32" cy="32" r="21.500" fill="none" stroke="${c}" stroke-width="1.800"/><g fill="${s}" color="${s}">${SIMB[ic] || SIMB.estrela}</g></svg>`;
}
