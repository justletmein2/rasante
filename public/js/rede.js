// Conexão com o Firebase do Forma Palavras (mesmo projeto, mesmo login, mesmo perfil).
// Os dados do Rasante ficam num caminho próprio: rasante/rooms/{CODIGO}/...
//   meta               estado da sala (anfitrião, status, semente, etapa e horário em que ela começa)
//   players/{uid}      quem está na sala (nome, boneco)
//   estado/{uid}       posição, vidas e pontos de cada avião (cada um escreve o seu)
//   dano/{uid}/{alvo}  quanto de dano cada um já deu em cada inimigo (somando dá a vida que falta)
//   pegos/{item}       quem pegou cada item (pra ninguém pegar o mesmo)
// Com ?local=1 tudo roda num "banco de teste" no próprio navegador (cada aba é um jogador).
import { firebaseConfig } from './config.js';

const V = '11.0.2';
const params = new URLSearchParams(location.search);
export const LOCAL = params.has('local');
const SALAS = 'rasante/rooms/';
const PERFIS = 'cacapalavras/profiles/';
const TAGS = 'cacapalavras/tags/';
let B = null, uid = null, offset = 0;

async function backendFirebase() {
  const [{ initializeApp, getApps }, A, D] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-database.js`),
  ]);
  // mesmo nome de app do Forma Palavras: assim o login de lá vale aqui
  const app = getApps().find(a => a.name === 'cacapalavras') || initializeApp(firebaseConfig, 'cacapalavras');
  const auth = A.getAuth(app), db = D.getDatabase(app);
  await auth.authStateReady();
  if (!auth.currentUser) await A.signInAnonymously(auth);
  D.onValue(D.ref(db, '.info/serverTimeOffset'), s => { offset = s.val() || 0; });
  const ref = p => D.ref(db, p);
  const u = auth.currentUser;
  return {
    uid: u.uid,
    logado: u.providerData.length > 0, email: u.email || (u.providerData.find(p => p.email) || {}).email || '',
    get: async p => (await D.get(ref(p))).val(),
    set: (p, v) => D.set(ref(p), v),
    update: (p, v) => D.update(ref(p), v),
    remove: p => D.remove(ref(p)),
    on: (p, cb) => D.onValue(ref(p), s => cb(s.val())),
    aoSair: (p, v) => D.onDisconnect(ref(p)).update(v),
  };
}

// banco de teste: cada caminho "folha" vira uma chave do localStorage (abas não se atropelam)
function backendLocal() {
  const PREF = 'rsdb:';
  const ouvintes = [];
  const montar = prefixo => {
    let raiz;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k.startsWith(PREF)) continue;
      const p = k.slice(PREF.length);
      if (p !== prefixo && !p.startsWith(prefixo + '/')) continue;
      let v; try { v = JSON.parse(localStorage.getItem(k)); } catch { continue; }
      if (p === prefixo) { raiz = v; continue; }
      if (typeof raiz !== 'object' || raiz == null) raiz = {};
      const ks = p.slice(prefixo.length + 1).split('/');
      let o = raiz; for (const x of ks.slice(0, -1)) { o[x] = o[x] || {}; o = o[x]; }
      o[ks[ks.length - 1]] = v;
    }
    return raiz ?? null;
  };
  const avisar = () => ouvintes.forEach(([p, cb]) => cb(montar(p)));
  addEventListener('storage', e => { if (e.key && e.key.startsWith(PREF)) avisar(); });
  let id = sessionStorage.getItem('rs_local_uid');
  if (!id) { id = 'u' + Math.random().toString(36).slice(2, 9); sessionStorage.setItem('rs_local_uid', id); }
  const saidas = [];
  addEventListener('pagehide', () => saidas.forEach(([p, v]) => api.update(p, v)));
  const api = {
    uid: id, logado: false,
    get: async p => montar(p),
    set: async (p, v) => { if (v == null) localStorage.removeItem(PREF + p); else localStorage.setItem(PREF + p, JSON.stringify(v)); avisar(); },
    update: async (p, v) => { let a; try { a = JSON.parse(localStorage.getItem(PREF + p)); } catch {} localStorage.setItem(PREF + p, JSON.stringify({ ...(a || {}), ...v })); avisar(); },
    remove: async p => { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k === PREF + p || k.startsWith(PREF + p + '/')) localStorage.removeItem(k); } avisar(); },
    on: (p, cb) => { const o = [p, cb]; ouvintes.push(o); setTimeout(() => cb(montar(p))); return () => ouvintes.splice(ouvintes.indexOf(o), 1); },
    aoSair: (p, v) => saidas.push([p, v]),
  };
  return api;
}

let conectando = null;
export function conectar() {
  if (!conectando) conectando = (async () => {
    B = LOCAL ? backendLocal() : await backendFirebase();
    uid = B.uid;
    return uid;
  })().catch(e => { conectando = null; throw e; });
  return conectando;
}
export const conectado = () => !!B;
export const agora = () => Date.now() + offset;
export const meuId = () => uid;
// impressão digital do e-mail de quem está neste aparelho (o e-mail em si nunca sai daqui nem fica escrito no código, que é público)
export async function marcaDoEmail() { const e = B && B.email && B.email.trim().toLowerCase(); if (!e || !(window.crypto && crypto.subtle)) return ''; const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('rasante:' + e)); return [...new Uint8Array(h)].map(v => v.toString(16).padStart(2, '0')).join(''); }
export const logado = () => !!(B && B.logado);

// ---------- perfil (o mesmo do Forma Palavras) ----------
export async function lerPerfil() { return (await B.get(PERFIS + uid)) || null; }
export function salvarPerfil(d) { return B.update(PERFIS + uid, d); }
export async function reservarTag(tag, antiga) {
  const k = tag.toLowerCase();
  const dono = await B.get(TAGS + k);
  if (dono && dono !== uid) return false;
  await B.set(TAGS + k, uid);
  if (antiga && antiga.toLowerCase() !== k && (await B.get(TAGS + antiga.toLowerCase())) === uid) await B.remove(TAGS + antiga.toLowerCase()).catch(() => {});
  return true;
}

// ---------- salas ----------
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export async function criarSala() {
  for (let t = 0; t < 8; t++) {
    let code = '';
    for (let i = 0; i < 4; i++) code += CHARS[Math.floor(Math.random() * CHARS.length)];
    if (await B.get(SALAS + code + '/meta')) continue;
    await B.set(SALAS + code + '/meta', { host: uid, status: 'lobby', rodada: 0, criada: agora() });
    return code;
  }
  throw new Error('Não consegui criar a sala, tente de novo');
}
export const lerMeta = code => B.get(SALAS + code + '/meta');
export async function entrarSala(code, publico, cb) {
  const eu = `${SALAS}${code}/players/${uid}`;
  const atual = await B.get(eu);
  await B.update(eu, { ...publico, online: true, ...(atual ? {} : { entrou: agora() }) });
  B.aoSair(eu, { online: false });
  const st = { meta: null, players: {} };
  const offs = [
    B.on(SALAS + code + '/meta', v => { st.meta = v; cb(st); }),
    B.on(SALAS + code + '/players', v => { st.players = v || {}; cb(st); }),
  ];
  return () => { offs.forEach(f => f && f()); B.update(eu, { online: false }); };
}
export const atualizarMeta = (code, d) => B.update(SALAS + code + '/meta', d);
export const atualizarEu = (code, d) => B.update(`${SALAS}${code}/players/${uid}`, d);
const PARTIDA = ['estado', 'dano', 'pegos'];
export async function limparPartida(code) {
  await Promise.all(PARTIDA.map(k => B.remove(SALAS + code + '/' + k)));
}
export const enviarEstado = (code, e) => B.set(`${SALAS}${code}/estado/${uid}`, e);
export const enviarDano = (code, d) => B.update(`${SALAS}${code}/dano/${uid}`, d);
export const pegarItem = (code, item) => B.set(`${SALAS}${code}/pegos/${item}`, uid);
export function ouvirPartida(code, cb) {
  const st = { estado: {}, dano: {}, pegos: {} };
  const offs = PARTIDA.map(k => B.on(SALAS + code + '/' + k, v => { st[k] = v || {}; cb(st, k); }));
  return () => offs.forEach(f => f && f());
}
