import { S, T, A, F, M, $, api, pintar, ir, aba, voltar, fechar, avisar, atual, tema, guardar, ler, pilha } from './base.js';
import './cliente.js'; import './gestao.js'; import './salao.js'; import './avisos.js'; import { abrirDestino } from './instalar.js';
Object.assign(A, { ir: ({ t, a, ...p }) => ir(t, p), aba: d => aba(d.t), voltar, fechar, recarregar: () => pintar() });
// Bolinha girando no botão enquanto o app espera (só aparece se demorar um instante)
const girar = b => { if (!b) return () => {}; const t = setTimeout(() => { if (getComputedStyle(b).position === 'static') b.classList.add('rel'); b.classList.add('girando'); b.setAttribute('aria-busy', 'true'); }, 120); return () => { clearTimeout(t); b.classList.remove('girando', 'rel'); b.removeAttribute('aria-busy'); }; };
const roda = async (f, el, botao = el) => { if (el?.dataset.oc) return; if (el) el.dataset.oc = 1; const parar = girar(botao?.closest('button')); try { await f(); } catch (e) { avisar(e.message); if (e instanceof TypeError || e instanceof ReferenceError) console.error(e); } finally { parar(); if (el) delete el.dataset.oc; } };
document.addEventListener('click', e => { if (e.target.id === 'folha') return fechar(); const el = e.target.closest('[data-a]'); if (el && !el.disabled) roda(() => A[el.dataset.a](el.dataset, el), el); });
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target; roda(() => F[f.dataset.f](Object.fromEntries(new FormData(f)), f), f, e.submitter || f.querySelector('button:not([type=button])')); });
document.addEventListener('change', e => { const m = e.target.dataset?.m; if (m) roda(() => M[m](e.target)); });
document.addEventListener('input', e => { const i = e.target.dataset?.i; if (i) A['i_' + i](e.target); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') fechar(); });
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', tema);
// Atualiza sozinho as telas de pedidos, sem atrapalhar quem está digitando
let tique = 0; setInterval(() => { const { t, p } = atual(), v = T[t].vivo; if (!v || !S.eu || document.hidden && t !== 'minhaLoja' || ++tique % v || !$('#folha').hidden) return; if (t === 'minhaLoja' && p.sub !== 'pedidos') return; const f = document.activeElement; if (f && /INPUT|TEXTAREA/.test(f.tagName) && !/checkbox|radio/.test(f.type) || [...document.querySelectorAll('main input:not([type=hidden]):not([type=checkbox]):not([type=radio])')].some(x => x.value)) return; pintar(); }, 1000);
// Com conta já aberta neste aparelho, a tela aparece na hora e os dados são conferidos por trás
let conferir;
if (S.token) { S.eu = ler('eu'); const p = api('GET', '/eu').then(eu => { S.eu = eu; }); if (S.eu) conferir = p; else { try { await p; } catch {} } }
tema(); let lj; try { lj = new URLSearchParams(location.search).get('loja'); } catch {} if (/^\d+$/.test(lj || '')) pilha.push({ t: 'loja', p: { id: lj } }); pintar();
// toque na notificação com o app fechado: abre direto a tela certa
if (S.eu) abrirDestino(location.search);
conferir?.then(() => { tema(); if (atual().t === 'inicio' && $('#folha').hidden) pintar(); }, e => { if (e.status === 401) pintar(); });
window.FAM = { S, entrar: async (email, senha, t) => { const d = await api('POST', '/login', { email, senha }); S.token = d.token; S.eu = d.eu; guardar('token', d.token); tema(); pilha.splice(0, 99, { t: 'inicio', p: {} }); if (t) { const p = t === 'minhaLoja' ? { id: d.eu.lojas[0].id } : {}; pilha.push({ t: 'perfil', p: {} }); pilha.shift(); return ir(t, p); } return pintar(true); } };
