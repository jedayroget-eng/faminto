import { resumoWhats } from './whats.js';
import { S, T, A, F, M, $, api, rapido, esc, R, foto, ir, aba, abrir, fechar, topoFolha, pintar, avisar, guardar, entrar, tema, quando, vazio, PAG, st, atual, campoFoto, cent, local, pilha } from './base.js';
import { arte, ic, CAT_ARTE } from './arte.js';
import { desligar } from './instalar.js';
import qrcode from './vendor/qrcode.js';
const faixa = l => { const v = [l.taxa, ...(l.taxas_bairro || []).map(x => x.v)], a = Math.min(...v), z = Math.max(...v); return a !== z ? `Entrega de ${R(a)} a ${R(z)}` : a ? 'Entrega ' + R(a) : ''; };
const nota = l => (l.nota ? `<span class="nota">★ ${l.nota.toFixed(1).replace('.', ',')}</span>` : '<span class="pil">Nova</span>');
const cardLoja = l => `<button class="loja ${l.aberta ? '' : 'fechada'}" data-a="ir" data-t="loja" data-id="${l.id}">${foto(l.logo, '', l.nome)}<span class="g"><b>${esc(l.nome)}</b><br><small>${nota(l)} · ${esc(l.cat)} · ${l.tmin}-${l.tmax} min</small><br><small>${!l.aberta ? 'Fechada agora' : !l.entrega ? 'Só retirada' : faixa(l) || '<span class="pil ok">Entrega grátis</span>'}</small> ${l.cupom ? `<span class="pil p">${esc(l.cupom)}</span>` : ''}</span></button>`;
const preco = i => `<span class="preco">${i.grupos.some(g => g.min && g.ops.some(o => o.preco)) ? '<small>a partir de </small>' : ''}${R(i.preco)}</span>${i.preco_de ? ` <s>${R(i.preco_de)}</s>` : ''}`;
const prato = i => `<button class="prato" data-a="item" data-loja="${i.loja}" data-id="${i.id}"><span class="g"><b>${esc(i.nome)}</b>${i.loja_nome ? `<br><small>${esc(i.loja_nome)}</small>` : ''}<p>${esc(i.descr)}</p>${preco(i)}</span>${foto(i.foto, '', i.nome)}</button>`;

let filtro = { cat: null, gratis: false, aberta: false, ordem: '' };
T.inicio = { aba: 'inicio', async ver() {
  const d = await rapido('/lojas'); const f = filtro;
  const cats = d.categorias.filter(c => d.lojas.some(l => l.cat === c));
  let ls = d.lojas.filter(l => (!f.cat || l.cat === f.cat) && (!f.gratis || !l.taxa || l.gratis_acima) && (!f.aberta || l.aberta));
  if (f.ordem === 'nota') ls.sort((a, b) => (b.nota || 0) - (a.nota || 0)); if (f.ordem === 'tempo') ls.sort((a, b) => a.tmax - b.tmax);
  const end = S.eu?.enderecos[0], prefs = S.eu?.prefs || []; if (!f.cat && !f.ordem && prefs.length) ls.sort((a, b) => b.aberta - a.aberta || prefs.includes(b.cat) - prefs.includes(a.cat));
  let denovo = [];
  if (S.eu && !f.cat) { const ps = await api('GET', '/pedidos'), vi = new Set(); denovo = ps.filter(p => p.status === 'entregue' && !vi.has(p.loja) && vi.add(p.loja)).slice(0, 6); }
  const tile = (c, k) => `<button class="tile ${k < 2 ? 'grande' : ''} ${f.cat === c ? 'on' : ''}" data-a="cat" data-c="${esc(c)}" aria-pressed="${f.cat === c}"><span class="foto">${arte(CAT_ARTE[c])}</span><b>${esc(c)}</b></button>`;
  const banner = (c, k) => `<button class="banner b${k % 3}" data-a="usarCupom" data-c="${esc(c.codigo)}"><span class="g"><b>${esc(c.descr)}</b><small>${c.primeiro ? 'No primeiro pedido. ' : ''}${c.minimo ? 'A partir de ' + R(c.minimo) : 'Sem valor mínimo'}</small><i>Usar ${esc(c.codigo)}</i></span><span class="foto">${arte(['burger', 'pizza', 'acai'][k % 3])}</span></button>`;
  return `<button class="lin endereco" data-a="${S.eu ? 'ir' : 'aba'}" data-t="${S.eu ? 'enderecos' : 'perfil'}">${ic('pin')}<span class="g"><small>${S.eu ? 'Entregar em' : 'Olá! Onde vai ser hoje?'}</small><b>${end ? esc(end.rua + ', ' + end.numero) : S.eu ? 'Cadastrar endereço' : 'Entre para pedir'}</b></span>${ic('vai')}</button>
  <div class="tiles">${cats.map(tile).join('')}</div>
  ${d.cupons.length && !f.cat ? `<div class="rola banners">${d.cupons.map(banner).join('')}</div>${d.cupons.length > 1 ? `<div class="pontos" aria-hidden="true">${d.cupons.map((_, k) => `<i class="${k ? '' : 'on'}"></i>`).join('')}</div>` : ''}` : ''}
  ${denovo.length ? `<h2>Peça de novo</h2><div class="rola">${denovo.map(p => `<button class="denovo" data-a="repetir" data-id="${p.id}">${foto(p.loja_logo, '', p.loja_nome)}<b>${esc(p.loja_nome)}</b></button>`).join('')}</div>` : ''}
  ${d.vendidos.length && !f.cat ? `<h2>Mais pedidos do mês</h2><div class="rola">${d.vendidos.map(i => `<button class="pop" data-a="item" data-loja="${i.loja}" data-id="${i.id}">${foto(i.foto, '', i.nome)}<span class="preco">${R(i.preco)}</span><b>${esc(i.nome)}</b><small>${esc(i.loja_nome)}</small></button>`).join('')}</div>` : ''}
  <h2>${f.cat ? esc(f.cat) : 'Lojas'}</h2><div class="rola filtros"><button class="chip ${f.ordem === 'tempo' ? 'on' : ''}" data-a="ordem" data-k="tempo">Mais rápidas</button><button class="chip ${f.gratis ? 'on' : ''}" data-a="filtro" data-k="gratis">Entrega grátis</button><button class="chip ${f.ordem === 'nota' ? 'on' : ''}" data-a="ordem" data-k="nota">Melhor nota</button><button class="chip ${f.aberta ? 'on' : ''}" data-a="filtro" data-k="aberta">Abertas</button></div>
  <div class="lojas">${ls.map(cardLoja).join('') || vazio(d.lojas.length ? 'Nenhuma loja com esses filtros.' : 'As primeiras lojas estão chegando. Tem um restaurante?', d.lojas.length ? '' : '<button class="bt" data-a="ir" data-t="novaLoja">Cadastrar minha loja</button>')}</div>`;
} };
A.buscar = async () => { await aba('busca'); $('#q')?.focus(); };
// banners passam sozinhos; param quando a pessoa toca neles
let tocou = 0;
addEventListener('pointerdown', e => { if (e.target.closest?.('.banners')) tocou = Date.now(); }, true);
addEventListener('scroll', e => { const r = e.target; if (!r.classList?.contains('banners')) return; const k = Math.round(r.scrollLeft / (r.firstElementChild.offsetWidth + 12)); r.nextElementSibling?.querySelectorAll('i').forEach((p, n) => p.classList.toggle('on', n === k)); }, true);
setInterval(() => { const r = $('.banners'); if (!r || document.hidden || Date.now() - tocou < 9000 || matchMedia('(prefers-reduced-motion: reduce)').matches) return; const fim = r.scrollLeft + r.clientWidth >= r.scrollWidth - 8; r.scrollTo({ left: fim ? 0 : r.scrollLeft + r.firstElementChild.offsetWidth + 12, behavior: 'smooth' }); }, 4500);
A.cat = d => { filtro.cat = filtro.cat === d.c ? null : d.c; pintar(); }; A.filtro = d => { filtro[d.k] = !filtro[d.k]; pintar(); }; A.ordem = d => { filtro.ordem = filtro.ordem === d.k ? '' : d.k; pintar(); };
A.usarCupom = d => { S.cot.cupom = d.c; avisar(`Cupom ${d.c} será aplicado na sacola.`); };

const atalhos = () => `<h2>Procurar por</h2><div class="chips">${Object.keys(CAT_ARTE).filter(x => x !== 'Outros').map(x => `<button class="chip" data-a="termo" data-q="${x}">${x}</button>`).join('')}</div>`;
async function buscar() {
  const q = S.q || '', r = q.trim().length > 1 ? await api('POST', '/busca', { q }) : null, el = $('#res'); if (q !== (S.q || '') || !el) return;
  el.innerHTML = !r ? atalhos() : (r.lojas.length ? `<h2>Estabelecimentos</h2>${r.lojas.map(cardLoja).join('')}` : '') + (r.itens.length ? `<h2>Comidas</h2>${r.itens.map(prato).join('')}` : '') || vazio('Nada encontrado. Tente outra palavra.');
}
T.busca = { aba: 'busca', ver: () => { setTimeout(buscar); return `<label class="disp" style="font-size:24px">O que você quer comer?<input id="q" type="search" data-i="busca" placeholder="Comida ou estabelecimento" value="${esc(S.q || '')}" autocomplete="off"></label><div id="res"></div>`; } };
let tb; A.i_busca = el => { S.q = el.value; clearTimeout(tb); tb = setTimeout(buscar, 200); };
A.termo = d => { S.q = d.q; $('#q').value = d.q; buscar(); };

T.loja = { aba: 'inicio', nome: 'Cardápio', async ver({ id }) {
  const l = await api('GET', '/lojas/' + id), secs = [...new Set(l.itens.map(i => i.secao))], fav = S.eu?.favoritos.includes(l.id);
  return `${foto(l.capa, 'capa', '')}<div class="cab lin entre">${foto(l.logo, 'lg', l.nome)}<button class="ic" data-a="fav" data-id="${l.id}" aria-pressed="${!!fav}" aria-label="Favoritar" style="${fav ? 'color:var(--p);background:var(--ps)' : ''}">${ic('cor')}</button></div>
  <h1 style="margin:8px 0 4px">${esc(l.nome)}</h1>${ehDemo(l) ? avisoDemo : ''}<p class="m">${esc(l.descr)}</p><p style="margin:10px 0">${nota(l)} <small>(${l.avaliacoes})</small> · ${l.tmin}-${l.tmax} min · ${!l.entrega ? 'Só retirada' : faixa(l) || 'Entrega grátis'}</p>
  <div class="chips">${l.aberta ? '<span class="pil ok">Aberta agora</span>' : '<span class="pil p">Fechada agora</span>'}${l.minimo ? `<span class="pil">Mínimo ${R(l.minimo)}</span>` : ''}${l.gratis_acima && l.taxa ? `<span class="pil ok">Entrega grátis acima de ${R(l.gratis_acima)}</span>` : ''}${l.retirada ? '<span class="pil">Aceita retirada</span>' : ''}</div>
  ${l.cupons.map(c => `<button class="cupom" style="width:100%;margin-top:14px" data-a="usarCupom" data-c="${esc(c.codigo)}"><b>${esc(c.descr)}</b>${c.minimo ? 'A partir de ' + R(c.minimo) : 'Sem valor mínimo'} · <code>${esc(c.codigo)}</code></button>`).join('')}
  ${secs.length > 1 ? `<nav class="secoes" aria-label="Categorias do cardápio">${secs.map((s, k) => `<button class="chip ${k ? '' : 'on'}" data-a="secao" data-k="${k}">${esc(s || 'Outros')}</button>`).join('')}</nav>` : ''}
  ${secs.map((s, k) => `<h2 data-sec="${k}">${esc(s || 'Outros')}</h2>${l.itens.filter(i => i.secao === s).map(prato).join('')}`).join('') || vazio('Cardápio em montagem.')}
  ${l.coment.length ? `<h2>Avaliações</h2>${l.coment.map(a => `<div class="cx"><span class="nota">${'★'.repeat(a.nota)}</span> <b>${esc(a.nome)}</b><p>${esc(a.texto)}</p>${a.resposta ? `<small>Resposta da loja: ${esc(a.resposta)}</small>` : ''}</div>`).join('')}` : ''}`;
} };
// Barra de categorias do cardápio: toca e vai até a seção; rolando, a categoria atual fica marcada
let secFixa = null;
const marcarSecao = () => {
  const barra = document.querySelector('.secoes'); if (!barra) return;
  const limite = barra.getBoundingClientRect().bottom + 24; let k = 0;
  document.querySelectorAll('h2[data-sec]').forEach(h => { if (h.getBoundingClientRect().top <= limite) k = +h.dataset.sec; });
  const b = barra.children[secFixa ?? k]; if (!b || b.classList.contains('on')) return;
  barra.querySelector('.on')?.classList.remove('on'); b.classList.add('on');
  barra.scrollTo({ left: b.offsetLeft - (barra.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
};
addEventListener('scroll', marcarSecao, { passive: true });
for (const e of ['touchstart', 'wheel', 'mousedown', 'keydown']) addEventListener(e, () => { secFixa = null; }, { passive: true, capture: true });
A.secao = d => { secFixa = +d.k; document.querySelector(`h2[data-sec="${d.k}"]`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); marcarSecao(); };

A.fav = async d => { if (!S.eu) return aba('perfil'); S.eu = await api('POST', '/favoritos/' + d.id); pintar(); };

const ehDemo = l => !!l.demo || /loja de demonstração/i.test(l.descr || '');
const avisoDemo = '<p class="pil y" style="margin:10px 0;white-space:normal">Loja de demonstração: nenhum pedido é preparado nem entregue.</p>';
const btDemo = `<button class="bt b2 cheio" style="margin-top:18px" data-a="ir" data-t="demo">Ambiente de teste</button>`;
T.demo = { aba: 'perfil', nome: 'Ambiente de teste', async ver() {
  const d = await api('GET', '/demo');
  return `<h1 style="margin-bottom:6px">Ambiente de teste</h1><p class="m" style="margin-bottom:16px">Lojas de mentira para você conhecer o app. Pode montar pedidos à vontade: nada é preparado nem entregue.</p><div class="lojas">${d.lojas.map(cardLoja).join('') || vazio('Nenhuma loja de demonstração.')}</div>`;
} };

let it;
A.item = async d => {
  const l = await api('GET', '/lojas/' + d.loja), i = l.itens.find(x => x.id == d.id); if (!i) return avisar('Item indisponível.'); it = { l, i, qtd: 1 };
  abrir(`<div style="position:relative">${foto(i.foto, '', i.nome).replace('class="foto "', 'class="foto" style="height:min(46vh,300px)"')}<button class="ic" data-a="fechar" aria-label="Fechar" style="position:absolute;top:10px;right:10px;background:var(--bg)">${ic('x')}</button></div>
  <form data-f="por"><div><h1 style="margin-top:14px">${esc(i.nome)}</h1><small>${esc(l.nome)} · Serve ${i.serve} ${i.serve > 1 ? 'pessoas' : 'pessoa'}</small><p style="margin:8px 0;white-space:pre-line">${esc(i.descr)}</p>${preco(i)}</div>
  ${i.grupos.map((g, gi) => `<div><div class="gt"><span><b>${esc(g.nome)}</b><br><small>${g.max === 1 ? 'Escolha 1' : 'Escolha até ' + g.max}</small></span><span class="pil ${g.min ? 'y' : ''}">${g.min ? 'Obrigatório' : 'Opcional'}</span></div>${g.ops.map((o, oi) => `<label class="op"><span class="g">${esc(o.nome)}</span>${o.preco ? `<span class="m">+ ${R(o.preco)}</span>` : ''}<input type="${g.max === 1 && g.min ? 'radio' : 'checkbox'}" name="g${gi}" value="${oi}" data-m="op" data-max="${g.max}"></label>`).join('')}</div>`).join('')}
  <label>Alguma observação?<textarea name="obs" maxlength="200" placeholder="Ex.: sem cebola"></textarea></label>
  <div class="pe"><span class="qt"><button type="button" data-a="qtd" data-d="-1" aria-label="Menos">−</button><span id="iq">1</span><button type="button" data-a="qtd" data-d="1" aria-label="Mais">+</button></span><button class="bt g" ${l.aberta ? '' : 'disabled'}>${l.aberta ? `Adicionar&nbsp;<span id="ip">${R(i.preco)}</span>` : 'Loja fechada'}</button></div></form>`);
};
const selAtual = () => it.i.grupos.map((g, k) => [...document.querySelectorAll(`#folha [name=g${k}]:checked`)].map(x => +x.value));
const unit = () => it.i.preco + selAtual().reduce((a, s, k) => a + s.reduce((b, o) => b + it.i.grupos[k].ops[o].preco, 0), 0);
const atItem = () => { $('#iq').textContent = it.qtd; if ($('#ip')) $('#ip').textContent = R(unit() * it.qtd); };
M.op = el => { if (el.type === 'checkbox') { const m = [...document.querySelectorAll(`#folha [name=${el.name}]:checked`)]; if (m.length > +el.dataset.max) { if (+el.dataset.max === 1) m.forEach(x => { if (x !== el) x.checked = false; }); else { el.checked = false; avisar(`Escolha até ${el.dataset.max}.`); } } } atItem(); };
A.qtd = d => { it.qtd = Math.max(1, Math.min(99, it.qtd + +d.d)); atItem(); };
F.por = b => {
  const sel = selAtual(), falta = it.i.grupos.find((g, k) => sel[k].length < g.min); if (falta) throw new Error(`Escolha: ${falta.nome}.`);
  const põe = () => { const n = { id: it.i.id, nome: it.i.nome, foto: it.i.foto, qtd: it.qtd, unit: unit(), sel, ops: sel.flatMap((s, k) => s.map(o => it.i.grupos[k].ops[o].nome)), obs: b.obs.trim() }, ig = S.cesta.itens.find(x => x.id === n.id && x.obs === n.obs && JSON.stringify(x.sel) === JSON.stringify(sel));
    if (ig) ig.qtd += n.qtd; else S.cesta.itens.push(n); S.cesta.loja = it.l.id; S.cesta.nome = it.l.nome; S.cesta.demo = ehDemo(it.l); guardar('cesta', S.cesta); fechar(); avisar('Adicionado à sacola.'); pintar(); };
  if (S.cesta.itens.length && S.cesta.loja !== it.l.id) { A.trocaSim = () => { S.cesta = { loja: null, itens: [] }; põe(); }; abrir(topoFolha('Trocar de loja?') + `<p>Sua sacola tem itens de ${esc(S.cesta.nome)}. Para pedir em ${esc(it.l.nome)}, ela será esvaziada.</p><div class="pe"><button class="bt b2 g" data-a="fechar">Manter</button><button class="bt g" data-a="trocaSim">Trocar</button></div>`); return; }
  põe();
};

T.cesta = { nome: 'Sacola', login: true, semBarra: true, async ver() {
  const c = S.cesta, o = S.cot; if (!c.itens.length) return vazio('Sua sacola está vazia.', '<button class="bt" data-a="aba" data-t="inicio">Ver lojas</button>');
  const lista = S.eu.enderecos; if (!lista.some(e => e.id == o.end)) o.end = lista[0]?.id;
  const corpo = { loja: c.loja, itens: c.itens, endereco: o.end, tipo: o.tipo, cupom: o.cupom, resgate: o.resgate }; let q, erro = '';
  const linhas = `<h1>${esc(c.nome)}</h1>${c.demo ? avisoDemo : ''}${c.itens.map((x, k) => `<div class="prato">${foto(x.foto).replace('class="foto "', 'class="foto" style="width:64px;height:56px"')}<div class="g"><b>${esc(x.nome)}</b><br><small>${esc([...x.ops, x.obs].filter(Boolean).join(' · '))}</small><div class="preco">${R(x.unit * x.qtd)}</div></div><span class="qt" style="align-self:center"><button data-a="mudaQtd" data-k="${k}" data-d="-1" aria-label="Menos">−</button><span>${x.qtd}</span><button data-a="mudaQtd" data-k="${k}" data-d="1" aria-label="Mais">+</button></span></div>`).join('')}`;
  try { q = await api('POST', '/cotar', corpo); } catch (e) { if (e.status === 401) throw e; return linhas + `<p class="erro" style="margin-top:16px">${esc(e.message)}</p>`; }
  q.linhas.forEach((l, k) => { c.itens[k].unit = l.unit; }); guardar('cesta', c); S.q_ = q;
  if (!q.entrega && q.tipo === 'entrega') { o.tipo = 'retirada'; return T.cesta.ver(); }
  const ends = S.eu.enderecos; if (!ends.some(e => e.id == o.end)) o.end = ends[0]?.id; if (!o.pag || (o.pag === 'pix' && !q.tem_pix)) o.pag = q.tem_pix ? 'pix' : 'cartao';
  const lin = (r, v, x = '') => `<div class="lin entre" style="padding:4px 0;${x}"><span>${r}</span><span>${v}</span></div>`;
  return linhas + `<h2>Como quer receber?</h2><div class="chips">${q.entrega ? `<button class="chip ${q.tipo === 'entrega' ? 'on' : ''}" data-a="cot" data-k="tipo" data-v="entrega">Entrega</button>` : ''}${q.retirada ? `<button class="chip ${q.tipo === 'retirada' ? 'on' : ''}" data-a="cot" data-k="tipo" data-v="retirada">Retirar na loja</button>` : ''}</div>
  ${q.tipo === 'entrega' ? ends.map(e => `<label class="op"><input type="radio" name="end" data-m="cot" data-k="end" value="${e.id}" ${e.id == o.end ? 'checked' : ''}><span class="g"><b>${esc(e.apelido)}</b><br><small>${esc(`${e.rua}, ${e.numero} - ${e.bairro}`)}</small></span></label>`).join('') + '<button class="lk" data-a="editarEnd">+ Novo endereço</button>' : ''}
  <h2>Pagamento</h2>${Object.entries(PAG).filter(([k]) => k !== 'pix' || q.tem_pix).map(([k, r]) => `<label class="op"><input type="radio" name="pag" data-m="cot" data-k="pag" value="${k}" ${o.pag === k ? 'checked' : ''}><span>${k === 'cartao' && q.tipo === 'retirada' ? 'Cartão na retirada' : r}</span></label>`).join('')}
  ${o.pag === 'dinheiro' ? `<label style="margin-top:12px">Troco para quanto? (opcional)<input id="troco" inputmode="decimal" placeholder="Ex.: 100,00"></label>` : ''}
  <h2>Descontos</h2><form data-f="cupom" class="lin"><input class="g" name="c" aria-label="Cupom" placeholder="Código do cupom" value="${esc(o.cupom || '')}" autocapitalize="characters"><button class="bt b2">Aplicar</button></form>${q.cupomErro ? `<p class="erro">${esc(q.cupomErro)}</p>` : q.cupomErro === null && o.cupom ? '<p class="pil ok" style="margin-top:8px">Cupom aplicado</p>' : ''}
  <h3 style="margin-top:14px">Loja de pontos</h3><p class="m">Você tem ${pts(q.saldo)} pontos.</p>${q.recompensas.map(x => `<label class="op"><input type="radio" name="resgate" data-m="cot" data-k="resgate" value="${x.id}" ${q.resgate === x.id ? 'checked' : ''} ${x.ok ? '' : 'disabled'}><span class="g"><b>${esc(x.nome)}</b><br><small>${pts(x.pts)} pontos${x.ok ? ` · economize ${R(x.valor)}` : q.saldo < x.pts ? ` · faltam ${pts(x.pts - q.saldo)}` : ' · este pedido já não paga entrega'}</small></span></label>`).join('')}${q.resgate ? '<label class="op"><input type="radio" name="resgate" data-m="cot" data-k="resgate" value=""><span class="g">Guardar meus pontos</span></label>' : ''}
  <label style="margin-top:14px">Recado para a loja (opcional)<textarea id="obs" maxlength="300" data-i="obs">${esc(o.obs || '')}</textarea></label>
  <div class="cx" style="margin-top:18px">${lin('Itens', R(q.sub))}${lin('Entrega', q.taxa ? R(q.taxa) : 'Grátis')}${q.desc_loja + q.desc_plat ? lin('Cupom', '−' + R(q.desc_loja + q.desc_plat), 'color:var(--ok)') : ''}${q.desc_pontos ? lin('Pontos', '−' + R(q.desc_pontos), 'color:var(--ok)') : ''}${lin('<b>Total</b>', `<b>${R(q.total)}</b>`, 'font-size:19px')}<small>Você ganha ${q.pts_ganhos} pontos quando receber. Previsão: ${q.tmin}-${q.tmax} min.</small></div>
  ${q.falta ? `<p class="erro">Faltam ${R(q.falta)} para o pedido mínimo.</p>` : ''}${q.aberta ? '' : '<p class="erro">A loja está fechada agora.</p>'}
  <button class="bt cheio" data-a="pedir" ${q.falta || !q.aberta ? 'disabled' : ''}>Fazer pedido · ${R(q.total)}</button>`;
} };
A.mudaQtd = d => { const x = S.cesta.itens[d.k]; x.qtd += +d.d; if (x.qtd < 1) S.cesta.itens.splice(d.k, 1); guardar('cesta', S.cesta); pintar(); };
A.cot = d => { S.cot[d.k] = d.v; pintar(); }; M.cot = el => { S.cot[el.dataset.k] = el.value; pintar(); }; A.i_obs = el => { S.cot.obs = el.value; };
F.cupom = b => { S.cot.cupom = b.c.trim().toUpperCase(); pintar(); };
A.pedir = async () => {
  const o = S.cot, q = S.q_, troco = $('#troco') ? cent($('#troco').value) : null; if (q.cupomErro) o.cupom = '';
  if (q.tipo === 'entrega' && !o.end) return A.editarEnd({});
  let p; try { p = await api('POST', '/pedidos', { loja: S.cesta.loja, itens: S.cesta.itens, tipo: q.tipo, cupom: o.cupom, resgate: o.resgate, endereco: o.end, pag: o.pag, troco, obs: o.obs, total: q.total }); } catch (e) { if (e.status === 409) pintar(); throw e; }
  S.cesta = { loja: null, itens: [] }; S.cot = {}; guardar('cesta', S.cesta); S.eu = await api('GET', '/eu'); pilha.splice(0, 99, { t: 'pedidos', p: {} }); ir('pedido', { id: p.id }); avisar('Pedido enviado para a loja!');
};

T.pedidos = { aba: 'pedidos', login: true, vivo: 15, async ver() {
  const ps = await api('GET', '/pedidos'); if (!ps.length) return vazio('Você ainda não fez pedidos. Eles ficam todos salvos aqui.', '<button class="bt" data-a="aba" data-t="inicio">Pedir agora</button>');
  const c = p => `<div class="cx borda"><button class="lin" style="width:100%" data-a="ir" data-t="pedido" data-id="${p.id}">${foto(p.loja_logo).replace('class="foto "', 'class="foto" style="width:50px;height:50px;border-radius:50%"')}<span class="g"><b>${esc(p.loja_nome)}</b><br><small>${quando(p.criado)} · ${R(p.total)}</small></span><span class="pil ${p.status === 'cancelado' ? '' : p.status === 'entregue' ? 'ok' : 'y'}">${st(p)}</span></button><p class="m" style="margin:10px 0">${p.itens.map(i => i.qtd + '× ' + esc(i.nome)).join(', ')}</p><div class="chips"><button class="bt peq" data-a="repetir" data-id="${p.id}">↻ Repetir pedido</button>${p.status === 'entregue' && !p.avaliacao ? `<button class="bt b2 peq" data-a="ir" data-t="pedido" data-id="${p.id}">Avaliar</button>` : ''}</div></div>`;
  const and = ps.filter(p => !['entregue', 'cancelado'].includes(p.status)), ant = ps.filter(p => !and.includes(p));
  return `${and.length ? '<h1 style="margin-bottom:14px">Em andamento</h1>' + and.map(c).join('') : ''}${ant.length ? '<h2>Histórico</h2>' + ant.map(c).join('') : ''}`;
} };
A.repetir = async d => {
  const p = await api('GET', '/pedidos/' + d.id), l = await api('GET', '/lojas/' + p.loja), its = []; let fora = 0;
  for (const x of p.itens) { const i = l.itens.find(y => y.id === x.item); if (!i || i.grupos.some((g, k) => (x.sel[k] || []).length < g.min || (x.sel[k] || []).some(o => !g.ops[o]))) { fora++; continue; } its.push({ id: i.id, nome: i.nome, foto: i.foto, qtd: x.qtd, sel: x.sel, ops: i.grupos.flatMap((g, k) => (x.sel[k] || []).map(o => g.ops[o].nome)), obs: x.obs || '', unit: i.preco + i.grupos.reduce((a, g, k) => a + (x.sel[k] || []).reduce((b, o) => b + g.ops[o].preco, 0), 0) }); }
  if (!its.length) return avisar('Esses itens não estão mais disponíveis.'); S.cesta = { loja: l.id, nome: l.nome, demo: ehDemo(l), itens: its }; guardar('cesta', S.cesta); ir('cesta'); if (fora) avisar(`${fora} item saiu do cardápio e não foi incluído.`);
};
const estrelas = (nome, rotulo) => `<fieldset class="estrelas"><legend>${rotulo}</legend><div>${[5, 4, 3, 2, 1].map(n => `<input type="radio" id="${nome}${n}" name="${nome}" value="${n}"><label for="${nome}${n}" title="${n} de 5">★</label>`).join('')}</div></fieldset>`;
const formNota = p => `<form data-f="avaliar" class="cx"><input type="hidden" name="id" value="${p.id}">${estrelas('nota_pedido', 'O pedido')}${estrelas('nota', 'A loja')}${estrelas('nota_entrega', p.tipo === 'retirada' ? 'A retirada' : 'A entrega')}<label>Conte mais (opcional)<textarea name="texto" maxlength="500"></textarea></label><button class="bt">Enviar avaliação</button></form>`;
const notaDada = a => `<div class="cx">${[['O pedido', a.nota_pedido], ['A loja', a.nota], ['A entrega', a.nota_entrega]].filter(x => x[1]).map(([r, n]) => `<div class="lin entre"><span>${r}</span><span class="nota">${'★'.repeat(n)}</span></div>`).join('')}${a.texto ? `<p>${esc(a.texto)}</p>` : ''}${a.resposta ? `<small>Resposta da loja: ${esc(a.resposta)}</small>` : ''}</div>`;
F.avaliar = async b => { if (!b.nota || !b.nota_pedido || !b.nota_entrega) throw new Error('Dê as três notas: pedido, loja e entrega.'); await api('POST', `/pedidos/${b.id}/avaliar`, b); avisar('Obrigado pela avaliação!'); pintar(); };

// conversa do pedido: só existe entre a confirmação da loja e o fim da entrega
export const chatAberto = p => ['preparo', 'saiu'].includes(p.status);
export const bolhas = (p, eu) => p.mensagens.map(m => `<div class="msg ${m.de === eu ? 'eu' : ''}">${esc(m.texto)}<br><small>${quando(m.criado)}</small></div>`).join('') || '<p class="m" style="text-align:center">Nenhuma mensagem ainda. Diga um oi.</p>';
const rotaPed = como => como === 'loja' ? '/loja-pedidos/' : '/pedidos/';
const RAPIDAS = { cliente: ['Vai demorar muito?', 'Pode caprichar, por favor', 'Estou te esperando na porta'], loja: ['Já estamos preparando', 'Saiu para entrega', 'O entregador está chegando'] };
const descer = () => scrollTo(0, document.body.scrollHeight);
T.chat = { aba: 'pedidos', nome: 'Conversa', login: true, semBarra: true, async ver({ id, como = 'cliente' }) {
  const p = await api('GET', rotaPed(como) + id), com = como === 'loja' ? p.nome : p.loja_nome; setTimeout(descer);
  return `<div class="quem"><b>${esc(com)}</b><br><small>Pedido #${p.id} · <span id="chatSt">${st(p)}</span></small></div><div id="msgs" data-n="${p.mensagens.length}">${bolhas(p, como)}</div>
  ${chatAberto(p) ? `<div class="escrever"><div class="rola">${RAPIDAS[como].map(t => `<button class="chip" data-a="rapida" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div><form data-f="chat" class="lin"><input class="g" id="txt" name="texto" required maxlength="500" aria-label="Mensagem" placeholder="Escreva uma mensagem" autocomplete="off"><button class="bt">Enviar</button></form></div>` : '<p class="pil y" style="margin-top:14px">Pedido encerrado. O chat está fechado.</p>'}`;
} };
async function atualizarChat() {
  const { t, p } = atual(); if (t !== 'chat' || !$('#msgs')) return;
  const como = p.como || 'cliente', ped = await api('GET', rotaPed(como) + p.id), el = $('#msgs'); if (!el || atual().p !== p) return;
  if (!chatAberto(ped) && $('.escrever')) return pintar();
  $('#chatSt').textContent = st(ped);
  if (+el.dataset.n !== ped.mensagens.length) { el.dataset.n = ped.mensagens.length; el.innerHTML = bolhas(ped, como); descer(); }
}
setInterval(() => { if (!document.hidden) atualizarChat().catch(() => {}); }, 3000);
const enviar = async texto => { const { p } = atual(); await api('POST', rotaPed(p.como || 'cliente') + p.id + '/mensagem', { texto }); await atualizarChat(); };
F.chat = async (b, f) => { await enviar(b.texto); f.reset(); }; A.rapida = d => enviar(d.t);

T.pedido = { aba: 'pedidos', nome: 'Acompanhar pedido', login: true, vivo: 8, async ver({ id }) {
  const p = await api('GET', '/pedidos/' + id), et = ['novo', 'preparo', 'saiu', 'entregue'], k = et.indexOf(p.status); let qr = '';
  if (p.pix) { const q = qrcode(0, 'M'); q.addData(p.pix); q.make(); S.pix = p.pix; qr = `<div class="cx"><h3>Pague com Pix · ${R(p.total)}</h3>${local || p.pix.includes('faminto.invalid') ? '<p class="erro">Código de exemplo: não pague.</p>' : ''}<div style="background:#fff;border-radius:12px;padding:12px;width:220px;margin:12px auto">${q.createSvgTag({ scalable: true, margin: 0 })}</div><div class="cod">${esc(p.pix)}</div><button class="bt cheio" style="margin-top:10px" data-a="copiarPix">Copiar código Pix</button><small>A loja confere o pagamento e confirma aqui.</small></div>`; }
  return `<small>Pedido #${p.id} · ${esc(p.loja_nome)}</small><h1>${st(p)}</h1>${k < 0 ? `<p class="erro">${esc(p.motivo)}</p>` : `<div class="passos">${et.map((_, i) => `<i class="${i <= k ? 'on' : ''}"></i>`).join('')}</div><p class="m">${p.status === 'entregue' ? `Você ganhou ${p.pts_ganhos} pontos.` : `Previsão: ${p.tmin}-${p.tmax} min após o pedido de ${quando(p.criado)}.`}</p>`}
  ${resumoWhats(p)}
  ${chatAberto(p) ? `<button class="bt cheio" style="margin-top:14px" data-a="ir" data-t="chat" data-id="${p.id}">${ic('chat')}Conversar com a loja${p.mensagens.length ? ` · ${p.mensagens.length}` : ''}</button>` : p.status === 'novo' ? '<p class="m" style="margin-top:14px">O chat abre assim que a loja confirmar o pedido.</p>' : ''}
  ${p.status === 'entregue' ? (p.avaliacao ? `<h2>Sua avaliação</h2>${notaDada(p.avaliacao)}` : `<h2>Como foi?</h2>${formNota(p)}`) : ''}<div style="margin-top:16px">${qr}</div>${p.pag === 'pix' && p.pago && k >= 0 ? '<p class="pil ok">Pix confirmado</p>' : ''}
  ${p.status === 'novo' ? `<button class="lk" data-a="cancelar" data-id="${p.id}">Cancelar pedido</button>` : ''}
  ${k === 3 || k < 0 ? `<button class="bt cheio" style="margin-top:14px" data-a="repetir" data-id="${p.id}">↻ Repetir pedido</button>` : ''}
  <h2>Resumo</h2>${resumo(p)}<p style="margin-top:12px">${p.tipo === 'entrega' && p.endereco ? `${ic('pin')} ${esc(`${p.endereco.rua}, ${p.endereco.numero} - ${p.endereco.bairro}`)}` : `Retirada: ${esc(p.loja_end)}`}</p>${p.loja_tel && chatAberto(p) ? `<p class="m">Telefone da loja: ${esc(p.loja_tel)}</p>` : ''}`;
} };
export const resumo = p => { const l = (a, b) => `<div class="lin entre"><span>${a}</span><span>${b}</span></div>`; return `<div class="cx">${p.itens.map(i => l(`<b>${i.qtd}×</b> ${esc(i.nome)}<br><small>${esc([...i.ops, i.obs].filter(Boolean).join(' · '))}</small>`, R(i.unit * i.qtd))).join('')}<hr style="border:0;border-top:1px solid var(--l);margin:10px 0">${l('Entrega', p.taxa ? R(p.taxa) : 'Grátis')}${p.desc_loja + p.desc_plat ? l('Cupom ' + esc(p.cupom_cod), '−' + R(p.desc_loja + p.desc_plat)) : ''}${p.desc_pontos ? l('Pontos', '−' + R(p.desc_pontos)) : ''}${l('<b>Total</b>', `<b>${R(p.total)}</b>`)}<small>${PAG[p.pag]}${p.troco ? ' · troco para ' + R(p.troco) : ''}</small>${p.obs ? `<p><b>Recado:</b> ${esc(p.obs)}</p>` : ''}</div>`; };
A.copiarPix = async () => { try { await navigator.clipboard.writeText(S.pix); avisar('Código copiado. Cole no app do seu banco.'); } catch { avisar('Toque no código para selecionar e copiar.'); } };
A.cancelar = async d => { await api('POST', `/pedidos/${d.id}/cancelar`); S.eu = await api('GET', '/eu'); avisar('Pedido cancelado.'); pintar(); };

const rodapeLegal = '<p class="m" style="text-align:center;margin-top:18px"><a href="/privacidade/">Privacidade</a> · <a href="/termos/">Termos de uso</a></p>';
T.entrar = { aba: 'perfil', nome: 'Entrar', ver: ({ novo }) => `<h1 style="margin-bottom:6px">${novo ? 'Crie sua conta' : 'Entre na sua conta'}</h1><p class="m" style="margin-bottom:18px">${novo ? 'Seus pedidos, pontos e endereços ficam salvos.' : 'Para pedir, juntar pontos e ver seu histórico.'}</p><form data-f="${novo ? 'cadastro' : 'login'}">${novo ? '<label>Nome<input name="nome" required autocomplete="name"></label><label>Celular com DDD<input name="tel" type="tel" required autocomplete="tel"></label>' : ''}<label>E-mail<input name="email" type="email" required autocomplete="email"></label><label>Senha${novo ? ' (mínimo 8 caracteres)' : ''}<input name="senha" type="password" required ${novo ? 'minlength="8" autocomplete="new-password"' : 'autocomplete="current-password"'}></label><button class="bt">${novo ? 'Criar conta' : 'Entrar'}</button></form>${novo ? '' : '<button class="lk" style="display:block" data-a="ir" data-t="esqueci">Esqueci minha senha</button>'}<button class="lk" data-a="${novo ? 'voltar' : 'ir'}" data-t="entrar" data-novo="1">${novo ? 'Já tenho conta' : 'Criar uma conta'}</button>${novo ? '<p class="m" style="margin-top:8px">Ao criar a conta você concorda com os <a href="/termos/">Termos de uso</a> e a <a href="/privacidade/">Política de privacidade</a>.</p>' : ''}${btDemo}${rodapeLegal}` };
const telasConta = ['entrar', 'esqueci', 'redefinir'];
const entrou = d => { entrar(d); while (pilha.length > 1 && telasConta.includes(atual().t)) pilha.pop(); pintar(true); };
T.esqueci = { aba: 'perfil', nome: 'Esqueci a senha', ver: () => `<h1 style="margin-bottom:6px">Esqueceu a senha?</h1><p class="m" style="margin-bottom:18px">Digite o e-mail da sua conta. Enviamos um código para você criar uma senha nova.</p><form data-f="esqueci"><label>E-mail<input name="email" type="email" required autocomplete="email"></label><button class="bt">Enviar código</button></form>` };
T.redefinir = { aba: 'perfil', nome: 'Nova senha', ver: ({ email }) => `<h1 style="margin-bottom:6px">Confira seu e-mail</h1><p class="m" style="margin-bottom:18px">Se existir uma conta com <b>${esc(email)}</b>, o código chega em instantes. Olhe também o spam.</p><form data-f="redefinir"><input type="hidden" name="email" value="${esc(email)}"><label>Código de 6 números<input name="codigo" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required autocomplete="one-time-code"></label><label>Nova senha (mínimo 8 caracteres)<input name="senha" type="password" required minlength="8" autocomplete="new-password"></label><button class="bt">Salvar e entrar</button></form>` };
F.esqueci = async b => { await api('POST', '/esqueci', b); ir('redefinir', { email: b.email.trim().toLowerCase() }); };
F.redefinir = async b => { entrou(await api('POST', '/redefinir', b)); avisar('Senha nova salva.'); };
F.login = async b => entrou(await api('POST', '/login', b)); F.cadastro = async b => { entrou(await api('POST', '/cadastro', b)); avisar('Conta criada. Boas-vindas!'); };
T.perfil = { aba: 'perfil', login: true, ver() {
  const e = S.eu, b = (t, i, r, x = '') => `<button data-a="ir" data-t="${t}" ${x}>${ic(i)}<span class="g">${r}</span>${ic('vai')}</button>`;
  return `<div class="lin">${foto(e.foto).replace('class="foto "', 'class="foto" style="width:76px;height:76px;border-radius:50%"')}<div><h1>${esc(e.nome)}</h1><small>${pts(e.pontos)} pontos</small></div></div><div class="menu" style="margin-top:14px">${b('editarPerfil', 'eng', 'Personalizar perfil')}${b('enderecos', 'pin', 'Meus endereços')}${b('favoritos', 'cor', 'Lojas favoritas')}${b('fidelidade', 'pts', 'Loja de pontos')}${local ? '' : `<button data-a="baixarApp">${ic('vai')}<span class="g">Baixar o app</span></button>`}${!local && 'Notification' in window && Notification.permission === 'default' ? `<button data-a="ligarAvisos">${ic('chat')}<span class="g">Ativar avisos do pedido</span></button>` : ''}${e.lojas.map(l => b('minhaLoja', 'loja', `${esc(l.nome)}${l.status === 'ativa' ? '' : ' <span class="pil y">' + (l.status === 'pendente' ? 'Em análise' : 'Bloqueada') + '</span>'}`, `data-id="${l.id}"`)).join('')}${(e.garcom || []).map(l => b('salao', 'loja', `Salão: ${esc(l.nome)}`, `data-id="${l.id}"`)).join('')}${b('novaLoja', 'loja', e.lojas.length ? 'Cadastrar outra loja' : 'Tenho um restaurante')}${e.admin ? b('dono', 'graf', 'Administrar o Faminto') : ''}${b('demo', 'loja', 'Ambiente de teste')}<button data-a="sair">${ic('sai')}Sair</button></div>${rodapeLegal}`;
} };
A.sair = async () => { await desligar(); try { await api('POST', '/sair'); } catch {} S.eu = S.token = null; guardar('token', null); tema(); aba('inicio'); };
T.editarPerfil = { aba: 'perfil', nome: 'Personalizar perfil', login: true, ver() {
  const e = S.eu; return `<form data-f="perfil">${campoFoto('foto', e.foto, 'Sua foto', 'width:88px;height:88px;border-radius:50%')}<label>Nome<input name="nome" required value="${esc(e.nome)}"></label><label>Celular com DDD<input name="tel" type="tel" value="${esc(e.tel)}"></label><label>Aniversário<input name="nasc" type="date" value="${esc(e.nasc)}"></label>
  <label>Aparência<select name="tema">${[['auto', 'Preta (padrão)'], ['claro', 'Clara']].map(([k, r]) => `<option value="${k}" ${e.tema === k ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
  <div><b>Cor do app</b><div class="chips" style="margin-top:8px">${[['tomate', '#04e378'], ['uva', '#7a2f8f'], ['folha', '#ffb547'], ['mar', '#125f9c']].map(([k, c]) => `<button type="button" class="cor ${e.cor === k ? 'on' : ''}" data-a="cor" data-c="${k}" aria-label="Cor ${k}" style="background:${c}"></button>`).join('')}</div><input type="hidden" name="cor" value="${e.cor}"></div>
  <div><b>O que você mais gosta?</b><p class="m">Mostramos essas lojas primeiro.</p><div class="chips" style="margin-top:8px">${Object.keys(CAT_ARTE).filter(c => c !== 'Outros').map(c => `<button type="button" class="chip ${e.prefs.includes(c) ? 'on' : ''}" data-a="pref" data-c="${c}">${c}</button>`).join('')}</div></div><button class="bt">Salvar</button></form>
  <h2>Trocar senha</h2><form data-f="senha"><label>Senha atual<input type="password" name="atual" required autocomplete="current-password"></label><label>Nova senha<input type="password" name="nova" required minlength="8" autocomplete="new-password"></label><button class="bt b2">Trocar senha</button></form><button class="lk" style="margin-top:20px" data-a="excluir">Excluir minha conta</button>`;
} };
A.cor = d => { document.querySelectorAll('.cor').forEach(b => b.classList.toggle('on', b.dataset.c === d.c)); $('[name=cor]').value = d.c; document.documentElement.dataset.cor = d.c; }; A.pref = (d, el) => el.classList.toggle('on');
F.perfil = async b => { S.eu = await api('PUT', '/eu', { ...b, prefs: [...document.querySelectorAll('.chip.on')].map(x => x.dataset.c) }); tema(); avisar('Perfil salvo.'); A.voltar(); };
F.senha = async (b, f) => { await api('PUT', '/eu/senha', b); f.reset(); avisar('Senha trocada.'); };
A.excluir = () => abrir(topoFolha('Excluir conta') + `<p style="margin-bottom:14px">Seus dados pessoais, endereços e pontos serão apagados. Isso não pode ser desfeito.</p><form data-f="excluir"><label>Confirme sua senha<input type="password" name="senha" required></label><button class="bt">Excluir para sempre</button></form>`);
F.excluir = async b => { await api('POST', '/eu/excluir', b); S.eu = S.token = null; guardar('token', null); tema(); aba('inicio'); avisar('Conta excluída.'); };
T.enderecos = { aba: 'perfil', nome: 'Meus endereços', login: true, ver: () => S.eu.enderecos.map(e => `<div class="cx borda lin">${ic('pin')}<div class="g"><b>${esc(e.apelido)}</b><br><small>${esc(`${e.rua}, ${e.numero} - ${e.bairro}, ${e.cidade}`)}</small></div><button class="lk" data-a="editarEnd" data-id="${e.id}">Editar</button><button class="ic" data-a="apagarEnd" data-id="${e.id}" aria-label="Apagar">${ic('x')}</button></div>`).join('') + '<button class="bt cheio" data-a="editarEnd">Adicionar endereço</button>' };
// bairros que as lojas já cadastraram (taxa por bairro), sem repetir
const chaveBairro = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const bairros = async () => { const m = new Map(); try { (await api('GET', '/lojas')).lojas.forEach(l => (l.taxas_bairro || []).forEach(x => m.set(chaveBairro(x.b), x.b))); } catch {} return [...m.values()].sort((a, b) => a.localeCompare(b, 'pt-BR')); };
const campoBairro = (lista, v) => {
  const atualB = lista.find(x => chaveBairro(x) === chaveBairro(v)), outro = !!v && !atualB;
  if (!lista.length) return `<label>Bairro<input name="bairro" required value="${esc(v)}"></label>`;
  return `<label>Bairro<select name="bairro" data-m="bairro" required><option value="">Escolha o bairro</option>${lista.map(x => `<option ${x === atualB ? 'selected' : ''}>${esc(x)}</option>`).join('')}<option value="__outro" ${outro ? 'selected' : ''}>Outro (digitar)</option></select></label>`;
};
const campoOutro = (lista, v) => { if (!lista.length) return ''; const outro = !!v && !lista.some(x => chaveBairro(x) === chaveBairro(v)); return `<label data-outro ${outro ? '' : 'hidden'}>Nome do bairro<input name="bairro_outro" value="${outro ? esc(v) : ''}" ${outro ? 'required' : ''}></label>`; };
M.bairro = el => { const o = el.form.querySelector('[data-outro]'), sim = el.value === '__outro'; o.hidden = !sim; o.querySelector('input').required = sim; if (sim) o.querySelector('input').focus(); };
A.editarEnd = async d => { const e = S.eu.enderecos.find(x => x.id == d.id) || {}, c = (n, r, q = 'required') => `<label>${r}<input name="${n}" ${q} value="${esc(e[n])}"></label>`, lista = await bairros(); abrir(topoFolha(e.id ? 'Editar endereço' : 'Novo endereço') + `<form data-f="end"><input type="hidden" name="id" value="${e.id || ''}">${c('apelido', 'Nome (Casa, Trabalho)', '')}${c('rua', 'Rua')}<div class="duo">${c('numero', 'Número')}${c('compl', 'Complemento', '')}</div><div class="duo">${campoBairro(lista, e.bairro)}${c('cidade', 'Cidade')}</div>${campoOutro(lista, e.bairro)}${c('ref', 'Ponto de referência', '')}<button class="bt">Salvar endereço</button></form>`); };
F.end = async b => { if (b.bairro === '__outro') b.bairro = b.bairro_outro; delete b.bairro_outro; S.eu = await api('POST', '/enderecos', b); if (!b.id) S.cot.end = S.eu.enderecos[0].id; fechar(); pintar(); }; A.apagarEnd = async d => { S.eu = await api('DELETE', '/enderecos/' + d.id); pintar(); };
T.favoritos = { aba: 'perfil', nome: 'Lojas favoritas', login: true, async ver() { const d = await api('GET', '/lojas'); return d.lojas.filter(l => S.eu.favoritos.includes(l.id)).map(cardLoja).join('') || vazio('Toque no coração de uma loja para guardar aqui.'); } };
const pts = n => Number(n).toLocaleString('pt-BR');
T.fidelidade = { aba: 'perfil', nome: 'Loja de pontos', login: true, async ver() {
  const d = await api('GET', '/pontos'), niveis = d.niveis.some(x => x.mult !== 1), r = d.recompensas, gasto = p => R(Math.ceil(p / d.por_real) * 100);
  const cartao = (nome, p) => `<div class="cx borda"><div class="lin entre"><b>${nome}</b><span class="pil ${d.saldo >= p ? 'ok' : 'y'}">${d.saldo >= p ? 'Disponível' : 'Faltam ' + pts(p - d.saldo)}</span></div><small>${pts(p)} pontos · ${gasto(p)} em pedidos</small><div class="trilho"><i style="width:${Math.min(100, d.saldo / p * 100)}%"></i></div></div>`;
  return `<div class="nivel"><small>Seu saldo</small><div class="disp">${pts(d.saldo)} pontos</div></div>
  <h2>Troque seus pontos</h2>${cartao('Frete grátis', r.frete.pts)}${cartao(`${r.desconto.pct}% de desconto nos itens`, r.desconto.pts)}<p class="m">Para trocar, escolha a recompensa na sacola, antes de enviar o pedido. Vale uma por pedido.</p>
  <h2>Como funciona</h2><p>Cada R$ 1 em itens rende ${String(d.por_real).replace('.', ',')} pontos. Os pontos entram quando o pedido é entregue e valem em qualquer loja.</p>
  ${niveis ? `<h2>Níveis</h2><p class="m">Contam os pedidos entregues nos últimos 12 meses.</p>${d.niveis.map(x => `<div class="lin entre" style="padding:12px 0;border-bottom:1px solid var(--l)"><span><b>${esc(x.nome)}</b><br><small>${x.min ? 'A partir de ' + R(x.min) : 'Para todos'}</small></span><b>${String(x.mult).replace('.', ',')}× pontos</b></div>`).join('')}` : ''}
  <h2>Extrato</h2>${d.mov.map(m => `<div class="lin entre" style="padding:9px 0"><span>${esc(m.motivo)}${m.pedido ? ' #' + m.pedido : ''}<br><small>${quando(m.criado)}</small></span><b style="color:${m.pts > 0 ? 'var(--ok)' : 'inherit'}">${m.pts > 0 ? '+' : '−'}${Math.abs(m.pts)}</b></div>`).join('') || '<p class="m">Seus pontos aparecem aqui.</p>'}`;
} };
