// Impressão em bobina de 80 mm (POS80): usa a impressora instalada no computador
import { S, api, esc, R, quando, PAG, ler, guardar } from './base.js';
const papel = document.createElement('div'); papel.id = 'cupom'; document.body.append(papel);
export function imprimir(html) {
  papel.innerHTML = html; document.body.classList.add('imprimindo');
  const fim = () => { document.body.classList.remove('imprimindo'); removeEventListener('afterprint', fim); };
  addEventListener('afterprint', fim); setTimeout(print, 50);
}
const itens = (lista, precos) => lista.map(i => `<div class="li"><span><b>${i.qtd}x</b> ${esc(i.nome)}</span>${precos ? `<span>${R(i.unit * i.qtd)}</span>` : ''}</div>${(i.ops || []).concat(i.obs || []).filter(Boolean).map(o => `<div class="op2">+ ${esc(o)}</div>`).join('')}`).join('');
const soma = (r, v, x = '') => `<div class="li ${x}"><span>${r}</span><span>${v}</span></div>`;
export const viaPedido = (p, loja) => `<h1>${esc(loja)}</h1><h2>PEDIDO #${p.id}</h2><p>${quando(p.criado)}<br>${p.tipo === 'retirada' ? 'RETIRADA NA LOJA' : 'ENTREGA'}</p><hr><p><b>${esc(p.nome)}</b><br>${esc(p.tel)}</p>${p.endereco ? `<p>${esc(`${p.endereco.rua}, ${p.endereco.numero} - ${p.endereco.bairro}, ${p.endereco.cidade}`)}<br>${esc([p.endereco.compl, p.endereco.ref].filter(Boolean).join(' - '))}</p>` : ''}<hr>${itens(p.itens, true)}${p.obs ? `<p class="obs">OBS: ${esc(p.obs)}</p>` : ''}<hr>${soma('Itens', R(p.sub))}${p.taxa ? soma('Entrega', R(p.taxa)) : ''}${p.desc_loja + p.desc_plat + p.desc_pontos ? soma('Descontos', '-' + R(p.desc_loja + p.desc_plat + p.desc_pontos)) : ''}${soma('TOTAL', R(p.total), 'tot')}<p>${PAG[p.pag]}${p.pag === 'pix' ? (p.pago ? ' - PAGO' : ' - A CONFIRMAR') : ''}${p.troco ? ` - troco para ${R(p.troco)}` : ''}</p>`;
export const viaCozinha = (r, mesa, loja) => `<h2>${esc(loja)}</h2><h1>MESA ${mesa}</h1><p>${quando(r.criado)} - ${esc(r.garcom)}</p><hr><div class="grande">${itens(r.itens)}</div><hr>`;
export const viaConta = (c, loja) => `<h1>${esc(loja)}</h1><h2>CONTA - MESA ${c.mesa}</h2><p>${quando(Date.now())}</p><hr>${itens(c.rodadas.filter(r => r.status !== 'cancelada').flatMap(r => r.itens), true)}<hr>${soma('TOTAL', R(c.total), 'tot')}<p>Obrigado e volte sempre!</p><p>Este não é um documento fiscal.</p>`;

// Impressão automática: neste computador, cada pedido novo sai uma vez
export const automatico = loja => !!ler('auto.' + loja);
export const ligarAutomatico = (loja, sim) => { guardar('auto.' + loja, sim); guardar('impressos.' + loja, null); };
const fila = [];
export function imprimirNovos(loja, lista) { // lista: [{ chave, html }]
  if (!automatico(loja)) return;
  const feitos = ler('impressos.' + loja), chaves = lista.map(x => x.chave);
  // na primeira vez só marca o que já existia
  if (feitos) fila.push(...lista.filter(x => !feitos.includes(x.chave)).map(x => x.html));
  guardar('impressos.' + loja, [...new Set([...(feitos || []), ...chaves])].slice(-500));
  if (fila.length) imprimir(fila.splice(0).join('<div class="corte"></div>'));
}
