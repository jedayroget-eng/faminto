// Salão: mapa de mesas do garçom e fila da cozinha
import { S, T, A, F, M, $, api, esc, R, ir, abrir, fechar, topoFolha, pintar, avisar, quando, vazio, PAG, atual, local } from './base.js';
import { imprimir, viaCozinha, viaConta, imprimirNovos, automatico, ligarAutomatico } from './imprimir.js';
import qrcode from './vendor/qrcode.js';

let D, mesa, carrinho = [], item;
const aberta = n => D.comandas.find(c => c.mesa === n);
const rodadas = () => D.comandas.flatMap(c => c.rodadas.map(r => ({ ...r, mesa: c.mesa }))).sort((a, b) => a.id - b.id);
const nomes = l => l.map(i => `<b>${i.qtd}×</b> ${esc(i.nome)}${i.ops.length || i.obs ? ` <small>(${esc([...i.ops, i.obs].filter(Boolean).join(', '))})</small>` : ''}`).join('<br>');
const EST = { cozinha: 'Na cozinha', pronto: 'Pronto para levar', entregue: 'Na mesa', cancelada: 'Cancelado' };
const carregar = async id => { D = await api('GET', '/salao/' + id); imprimirNovos(D.loja.id, rodadas().filter(r => r.status === 'cozinha').map(r => ({ chave: 'r' + r.id, html: viaCozinha(r, r.mesa, D.loja.nome) }))); };

T.salao = { aba: 'perfil', nome: 'Salão', login: true, largo: true, vivo: 6, async ver(p) {
  await carregar(p.id); const sub = p.sub || 'mesas', fila = rodadas().filter(r => r.status === 'cozinha');
  const topo = `<h1>${esc(D.loja.nome)}</h1><div class="abas">${[['mesas', 'Mesas'], ['cozinha', `Cozinha (${fila.length})`]].map(([k, r]) => `<button data-a="sub" data-k="${k}" class="${k === sub ? 'on' : ''}">${r}</button>`).join('')}</div>`;
  if (sub === 'cozinha') return topo + `<label class="op"><input type="checkbox" data-m="autoImp" data-loja="${D.loja.id}" ${automatico(D.loja.id) ? 'checked' : ''}>Imprimir pedidos novos automaticamente neste computador</label><div class="cols">${fila.map(r => `<div class="cx borda"><div class="lin entre"><b>Mesa ${r.mesa}</b><small>${quando(r.criado)} · ${esc(r.garcom)}</small></div><p style="margin:8px 0">${nomes(r.itens)}</p><div class="lin quebra"><button class="bt g" data-a="rodada" data-id="${r.id}" data-s="pronto">Pronto</button><button class="bt b2" data-a="viaCozinha" data-id="${r.id}">Imprimir</button></div></div>`).join('') || '<p class="m">Nenhum pedido na fila.</p>'}</div>`;
  if (!D.loja.mesas) return topo + vazio(D.gerente ? 'Informe quantas mesas o salão tem, na aba Mesas da sua loja.' : 'A loja ainda não configurou as mesas.');
  return topo + `<div class="mesas">${Array.from({ length: D.loja.mesas }, (_, k) => { const c = aberta(k + 1), pronto = c?.rodadas.some(r => r.status === 'pronto'); return `<button class="mesa ${c ? 'on' : ''}" data-a="mesa" data-n="${k + 1}"><small>Mesa</small><b>${k + 1}</b><small>${c ? (pronto ? '🔔 Pronto' : R(c.total)) : 'Livre'}</small></button>`; }).join('')}</div>`;
} };

const telaMesa = () => {
  const c = aberta(mesa);
  abrir(topoFolha('Mesa ' + mesa) + (carrinho.length ? `<div class="cx"><h3>Para enviar</h3>${carrinho.map((x, k) => `<div class="lin entre" style="margin-top:6px"><span>${nomes([x])}</span><button class="lk" data-a="tirar" data-k="${k}">Tirar</button></div>`).join('')}<button class="bt cheio" style="margin-top:10px" data-a="enviar">Enviar para a cozinha</button></div>` : '') +
    (c ? c.rodadas.map(r => `<div class="cx borda"><div class="lin entre"><b class="pil ${r.status === 'pronto' ? 'y' : ''}">${EST[r.status]}</b><small>${quando(r.criado)} · ${esc(r.garcom)}</small></div><p style="margin:8px 0;${r.status === 'cancelada' ? 'text-decoration:line-through' : ''}">${nomes(r.itens)}</p><div class="lin quebra">${r.status === 'pronto' ? `<button class="bt peq" data-a="rodada" data-id="${r.id}" data-s="entregue">Levei à mesa</button>` : ''}${r.status === 'cozinha' || D.gerente && r.status !== 'cancelada' ? `<button class="lk" data-a="rodada" data-id="${r.id}" data-s="cancelada">Cancelar</button>` : ''}</div></div>`).join('') + `<div class="lin entre" style="font-size:20px;margin:8px 0"><b>Total</b><b>${R(c.total)}</b></div><button class="bt cheio b2" data-a="conta">Fechar conta</button>` : '') +
    `<h2>Cardápio</h2>${[...new Set(D.itens.map(i => i.secao))].map(s => `<h3 style="margin:10px 0 4px">${esc(s)}</h3>${D.itens.filter(i => i.secao === s).map(i => `<button class="lin entre op" style="width:100%" data-a="escolher" data-id="${i.id}"><span>${esc(i.nome)}</span><span class="m">${R(i.preco)} +</span></button>`).join('')}`).join('') || '<p class="m">A loja ainda não tem itens no cardápio.</p>'}`);
};
A.mesa = d => { if (mesa !== +d.n) carrinho = []; mesa = +d.n; telaMesa(); };
A.voltarMesa = () => telaMesa();
A.tirar = d => { carrinho.splice(+d.k, 1); telaMesa(); };
A.escolher = d => {
  item = D.itens.find(i => i.id == d.id);
  abrir(topoFolha(esc(item.nome)) + `<form data-f="juntar">${item.grupos.map((g, k) => `<div><b>${esc(g.nome)}</b> <small>${g.min ? 'obrigatório' : 'opcional'}, até ${g.max}</small>${g.ops.map((o, j) => `<label class="op"><span class="g">${esc(o.nome)}</span>${o.preco ? `<span class="m">+ ${R(o.preco)}</span>` : ''}<input type="${g.max === 1 && g.min ? 'radio' : 'checkbox'}" name="s${k}" value="${j}"></label>`).join('')}</div>`).join('')}<label>Quantidade<input name="qtd" type="number" min="1" max="99" value="1" inputmode="numeric"></label><label>Observação<input name="obs" maxlength="200" placeholder="Ex.: sem cebola"></label><button class="bt">Adicionar</button></form><button class="lk" data-a="voltarMesa">Voltar</button>`);
};
F.juntar = b => {
  const sel = item.grupos.map((_, k) => [...document.querySelectorAll(`#folha [name=s${k}]:checked`)].map(x => +x.value));
  item.grupos.forEach((g, k) => { if (sel[k].length < g.min || sel[k].length > g.max) throw new Error(`Confira: ${g.nome}.`); });
  carrinho.push({ id: item.id, nome: item.nome, qtd: Math.max(1, Math.min(99, +b.qtd || 1)), sel, ops: sel.flatMap((s, k) => s.map(o => item.grupos[k].ops[o].nome)), obs: String(b.obs || '').trim() });
  telaMesa();
};
A.enviar = async () => { await api('POST', `/salao/${D.loja.id}/pedir`, { mesa, itens: carrinho }); carrinho = []; fechar(); avisar('Enviado para a cozinha.'); await pintar(); };
A.rodada = async d => { const naFolha = !$('#folha').hidden; await api('POST', `/salao/${D.loja.id}/rodada/${d.id}`, { status: d.s }); await carregar(D.loja.id); if (naFolha) telaMesa(); pintar(); };
A.viaCozinha = d => { const r = rodadas().find(x => x.id == d.id); if (r) imprimir(viaCozinha(r, r.mesa, D.loja.nome)); };
A.conta = () => {
  const c = aberta(mesa); if (!c) return fechar(); let qr = '';
  if (c.pix) { const q = qrcode(0, 'M'); q.addData(c.pix); q.make(); S.pix = c.pix; qr = `<div class="cx"><h3>Pix · ${R(c.total)}</h3>${local ? '<p class="erro">Código de exemplo: não pague.</p>' : ''}<div style="background:#fff;border-radius:12px;padding:12px;width:220px;margin:12px auto">${q.createSvgTag({ scalable: true, margin: 0 })}</div><div class="cod">${esc(c.pix)}</div><button class="bt cheio b2" data-a="copiarPix">Copiar código Pix</button><p class="m">Confira o dinheiro na conta antes de confirmar.</p></div>`; }
  abrir(topoFolha('Conta da mesa ' + mesa) + `<div class="lin entre" style="font-size:22px;margin-bottom:12px"><b>Total</b><b>${R(c.total)}</b></div>${qr}<button class="bt cheio b2" data-a="viaConta">Imprimir conta</button><h3 style="margin:14px 0 8px">Como o cliente pagou?</h3><div class="lin quebra">${Object.entries({ ...PAG, cartao: 'Cartão' }).map(([k, r]) => `<button class="bt g" data-a="pagar" data-p="${k}" data-t="${c.total}">${r}</button>`).join('')}</div><button class="lk" data-a="voltarMesa">Voltar</button>`);
};
A.viaConta = () => { const c = aberta(mesa); if (c) imprimir(viaConta(c, D.loja.nome)); };
A.pagar = async d => { await api('POST', `/salao/${D.loja.id}/fechar`, { mesa, pag: d.p, total: +d.t }); fechar(); avisar('Mesa fechada.'); await pintar(); };
M.autoImp = el => { ligarAutomatico(el.dataset.loja, el.checked); if (el.checked) avisar('Deixe esta tela aberta neste computador.'); pintar(); };
