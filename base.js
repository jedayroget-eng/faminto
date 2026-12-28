// Apoio de todas as telas: formatos, chamadas ao servidor, navegação e avisos
import { arte, ic } from './arte.js';
export const $ = s => document.querySelector(s), app = $('#app');
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const R = c => (c < 0 ? '−' : '') + 'R$ ' + (Math.abs(c || 0) / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+,)/g, '.');
export const num = c => (c === null || c === undefined ? '' : (c / 100).toFixed(2).replace('.', ','));
export const cent = s => { s = String(s ?? '').replace(/[^\d,.]/g, ''); if (!s) return null; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); return Math.round(parseFloat(s) * 100); };
export const quando = t => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Fortaleza' });
export const hojeISO = () => new Date(Date.now() - 108e5).toISOString().slice(0, 10);
export const ler = k => { try { return JSON.parse(localStorage.getItem('fam.' + k)); } catch { return null; } };
export const guardar = (k, v) => { try { if (k === 'token' && !v) localStorage.removeItem('fam.eu'); localStorage.setItem('fam.' + k, JSON.stringify(v)); } catch {} };
export const S = { eu: null, token: ler('token'), cesta: ler('cesta') || { loja: null, itens: [] }, cot: {} };
export const T = {}, A = {}, F = {}, M = {}; // telas, ações, formulários e mudanças de campo
export const local = window.FAMINTO_LOCAL; // só existe na versão de teste, sem servidor
export const url = r => (window.FAMINTO_API || '/api') + r + (window.FAMINTO_REGIAO ? (r.includes('?') ? '&' : '?') + window.FAMINTO_REGIAO : '');
export async function api(m, r, b) {
  try {
    if (local) return await local.chamar(m, r, b, S.token);
    let q; try { // sem cabeçalho à toa: assim o navegador não precisa perguntar antes (uma ida a menos)
      const cab = {}; if (m !== 'GET') cab['Content-Type'] = 'application/json'; if (S.token) cab.Authorization = 'Bearer ' + S.token;
      q = await fetch(url(r), { method: m, headers: cab, body: m === 'GET' ? undefined : JSON.stringify(b || {}) }); } catch { throw Object.assign(new Error('Sem conexão. Verifique a internet e tente de novo.'), { status: 0 }); }
    const j = await q.json().catch(() => ({})); if (!q.ok) throw Object.assign(new Error(j.erro || 'Algo deu errado.'), { status: q.status }); const eu = r === '/eu' ? j : j.eu; if (eu?.id) guardar('eu', eu); return j;
  } catch (e) { if (e.status === 401 && S.token && r !== '/login') { S.token = S.eu = null; guardar('token', null); } throw e; }
}
// Mostra na hora o que foi visto da última vez e atualiza por trás
export async function rapido(rota) {
  if (local) return api('GET', rota);
  const antes = ler('c' + rota), novo = api('GET', rota).then(j => { if (JSON.stringify(j) !== JSON.stringify(antes)) { guardar('c' + rota, j); if (antes && atual().t === 'inicio' && $('#folha').hidden) pintar(); } return j; });
  if (!antes) return novo;
  novo.catch(() => {}); return antes;
}
export const foto = (id, cls = '', alt = '') => `<span class="foto ${cls}">${!id || id.startsWith('arte:') ? arte((id || '').slice(5)) : `<img loading="lazy" alt="${esc(alt)}" src="${local ? local.foto(id) : url('/foto/' + esc(id))}">`}</span>`;
let tAviso; export const avisar = m => { const a = $('#aviso'); a.textContent = m; a.classList.add('on'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('on'), 3200); };
export const abrir = h => { const f = $('#folha'); f.innerHTML = `<div role="dialog" aria-modal="true" tabindex="-1">${h}</div>`; f.hidden = false; document.body.style.overflow = 'hidden'; f.firstChild.focus({ preventScroll: true }); };
export const fechar = () => { $('#folha').hidden = true; $('#folha').innerHTML = ''; document.body.style.overflow = ''; };
export const topoFolha = t => `<div class="lin entre" style="margin-bottom:14px"><h2 style="margin:0">${t}</h2><button class="ic" data-a="fechar" aria-label="Fechar">${ic('x')}</button></div>`;
export const pilha = [{ t: 'inicio', p: {} }]; export const atual = () => pilha.at(-1);
export const entrar = d => { S.token = d.token; S.eu = d.eu; guardar('token', d.token); tema(); };
export function tema() { const e = S.eu, r = document.documentElement, esc = e?.tema !== 'claro'; r.dataset.tema = esc ? 'escuro' : 'claro'; r.dataset.cor = e?.cor || 'tomate'; }
let vez = 0;
export async function pintar(topo) {
  const n = ++vez, { t, p } = atual(), tela = T[t]; let h;
  try { h = tela.login && !S.eu ? T.entrar.ver({}) : await tela.ver(p); } catch (e) { if (e.status === 401) { S.eu = null; h = T.entrar.ver({}); } else h = `<div class="vazio"><p>${esc(e.message)}</p><button class="bt" data-a="recarregar">Tentar de novo</button></div>`; }
  if (n !== vez) return;
  const rolagem = topo ? [] : [...app.querySelectorAll('.rola')].map(e => e.scrollLeft);
  app.innerHTML = h; app.querySelectorAll('.rola').forEach((e, i) => { e.scrollLeft = rolagem[i] || 0; });
  if (topo) { app.classList.remove('entra'); void app.offsetWidth; app.classList.add('entra'); }
  app.classList.toggle('largo', !!tela.largo); $('#topo').classList.toggle('largo', !!tela.largo); if (topo) scrollTo(0, 0);
  const aba = tela.aba || 'inicio', raiz = pilha.length === 1;
  $('#topo').innerHTML = (local ? local.faixa(S) : '') + `<div class="in">${raiz ? '<img class="marca" src="marca.svg" alt="Faminto">' : `<button class="ic" data-a="voltar" aria-label="Voltar">${ic('volta')}</button><h3 class="g">${esc(tela.nome || '')}</h3>`}${raiz && S.eu ? `<button class="fim pil y" data-a="ir" data-t="fidelidade" style="padding:8px 12px">${S.eu.pontos} pontos</button>` : ''}</div>${t === 'inicio' ? `<div class="procura"><button data-a="buscar">${ic('busca')}<span>Busque por prato ou loja</span></button></div>` : ''}`;
  document.documentElement.style.setProperty('--topo', $('#topo').offsetHeight + 'px'); dispatchEvent(new Event('scroll'));
  $('#barra').innerHTML = tela.semBarra ? '' : cesta() + `<nav aria-label="Principal">${[['inicio', 'Início', 'casa'], ['busca', 'Busca', 'busca'], ['pedidos', 'Pedidos', 'ped'], ['perfil', 'Perfil', 'eu']].map(([k, r, i]) => `<button data-a="aba" data-t="${k}" class="${aba === k ? 'on' : ''}">${ic(i)}${r}</button>`).join('')}</nav>`;
}
const cesta = () => { const c = S.cesta.itens, n = c.reduce((a, x) => a + x.qtd, 0); return n && ['inicio', 'busca', 'loja'].includes(atual().t) ? `<button class="cesta" data-a="ir" data-t="cesta"><span>Ver sacola · ${n} ${n > 1 ? 'itens' : 'item'}</span><span>${R(c.reduce((a, x) => a + x.unit * x.qtd, 0))}</span></button>` : ''; };
export const ir = (t, p = {}) => { fechar(); pilha.push({ t, p }); try { history.pushState({ n: pilha.length }, ''); } catch {} return pintar(true); };
export const aba = t => { fechar(); pilha.splice(0, 99, { t, p: {} }); return pintar(true); };
export const voltar = () => { if (pilha.length > 1) pilha.pop(); return pintar(true); };
addEventListener('popstate', () => { if (!$('#folha').hidden) fechar(); else if (pilha.length > 1) voltar(); });
export const reduzir = async (arq, max = 1000) => {
  const url = URL.createObjectURL(arq), i = new Image(); await new Promise((ok, no) => { i.onload = ok; i.onerror = () => no(new Error('Não consegui abrir essa foto. Use JPG ou PNG.')); i.src = url; });
  const k = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(url); return c.toDataURL('image/jpeg', .8);
};
export const campoFoto = (nome, v, rot, est = 'width:96px;height:80px') => `<label>${rot}<span class="lin"><span data-prev>${foto(v, '').replace('class="foto "', `class="foto" style="${est}"`)}</span><span class="bt b2 peq">Escolher foto</span></span><input type="file" accept="image/*" data-m="foto" style="position:absolute;opacity:0;width:1px;height:1px"><input type="hidden" name="${nome}" value="${esc(v || '')}"></label>`;
M.foto = async el => { if (!el.files[0]) return; const { id } = await api('POST', '/fotos', { dados: await reduzir(el.files[0]) }), l = el.closest('label'); l.querySelector('[type=hidden]').value = id; const f = l.querySelector('.foto'); f.innerHTML = `<img alt="" src="${local ? local.foto(id) : url('/foto/' + id)}">`; avisar('Foto pronta. Agora salve.'); };
export const PAG = { pix: 'Pix', cartao: 'Cartão na entrega', dinheiro: 'Dinheiro' };
export const st = p => ({ novo: 'Aguardando a loja', preparo: 'Em preparo', saiu: p.tipo === 'retirada' ? 'Pronto para retirar' : 'Saiu para entrega', entregue: p.tipo === 'retirada' ? 'Retirado' : 'Entregue', cancelado: 'Cancelado' })[p.status];
export const vazio = (m, b = '') => `<div class="vazio"><p>${m}</p>${b}</div>`;
