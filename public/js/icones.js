// Desenhos do hangar: ícones das abas (traço, seguem a cor do texto) e figuras coloridas das melhorias, manobras, rastros e peças do cockpit.
const T = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
export const ICONE = {
  nave: T('<path d="M12 2.5l2.2 7.2 7.3 5.6v2.6l-7-1.6-.7 3.2 1.9 1.7H8.300l1.900-1.700-.7-3.200-7 1.600v-2.600l7.300-5.600z"/>'),
  itens: T('<path d="M12 3l8 4.400v9.200L12 21l-8-4.400V7.400z"/><path d="M4 7.400l8 4.500 8-4.500M12 11.900V21"/>'),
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
