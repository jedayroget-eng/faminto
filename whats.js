// WhatsApp da loja: número, atendente automático e conversas
import { S, T, A, F, api, esc, R, quando, PAG, avisar, pintar, $ } from './base.js';

export const fone = n => { let d = String(n || '').replace(/\D/g, ''); if (d.length === 10 || d.length === 11) d = '55' + d; return d.length >= 12 ? d : ''; };
export function resumoWhats(p) {
  const n = fone(p.loja_whats); if (!n) return '';
  const e = p.endereco, desc = (p.desc_loja || 0) + (p.desc_plat || 0) + (p.desc_pontos || 0);
  const t = [`*Pedido #${p.id} - ${p.loja_nome}*`, quando(p.criado), '', ...p.itens.flatMap(i => [`${i.qtd}x ${i.nome} - ${R(i.unit * i.qtd)}`, ...[...i.ops, i.obs].filter(Boolean).map(o => `   + ${o}`)]), '',
    `Itens: ${R(p.sub)}`, p.taxa ? `Entrega: ${R(p.taxa)}` : null, desc ? `Descontos: -${R(desc)}` : null, `*Total: ${R(p.total)}*`,
    `Pagamento: ${PAG[p.pag]}${p.troco ? ` (troco para ${R(p.troco)})` : ''}`, '',
    p.tipo === 'entrega' && e ? `Entregar em: ${e.rua}, ${e.numero} - ${e.bairro}, ${e.cidade}${e.compl ? ` (${e.compl})` : ''}${e.ref ? ` - ref.: ${e.ref}` : ''}` : 'Vou retirar na loja', p.obs ? `Recado: ${p.obs}` : null].filter(x => x !== null).join('\n');
  return `<a class="bt cheio b2" style="margin-top:14px;text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/${n}?text=${encodeURIComponent(t)}">Resumo pelo WhatsApp</a>`;
}

let W, loja;
export async function abaWhats(L) {
  loja = L; W = await api('GET', `/loja/${L.id}/whats`);
  return `<form data-f="whats"><label>WhatsApp da loja (com DDD)<input name="whats" type="tel" value="${esc(W.whats || '')}" placeholder="85 99999-0000"></label><p class="m">É para este número que o cliente envia o resumo do pedido.</p>
  <label class="op"><input type="checkbox" name="ia" ${W.ia ? 'checked' : ''}>Ativar atendente automático (IA)</label><p class="m">Desligado, você responde pelo seu WhatsApp normal. ${W.conectado ? 'Este número está conectado à API do WhatsApp.' : '<b>A resposta automática ainda não está conectada:</b> peça a ativação ao suporte do Faminto.'}</p>
  ${S.eu.admin ? `<label>ID do número na Meta (só o dono do Faminto vê)<input name="numero_id" inputmode="numeric" value="${esc(W.numero_id || '')}"></label><p class="m">${W.servidor ? 'Chave da Meta configurada no servidor.' : 'Falta configurar as chaves da Meta nos segredos do Supabase.'}</p>` : ''}<button class="bt">Salvar</button></form>
  ${W.conversas.length ? '<h2>Conversas</h2>' : ''}${W.conversas.map(c => `<details class="cx borda" ${c.id === S.zap ? 'open' : ''}><summary data-a="zapAbrir" data-id="${c.id}"><b>${esc(c.nome || c.fone)}</b> <small>${quando(c.ultima)} ${c.humano ? '· aguardando atendente' : ''}</small></summary>${c.msgs.map(m => `<p style="margin:6px 0"><small>${{ cliente: 'Cliente', ia: 'Automático', loja: 'Loja' }[m.de]}:</small> ${esc(m.texto)}</p>`).join('')}<form data-f="zapResp" class="lin"><input type="hidden" name="c" value="${c.id}"><input class="g" name="texto" maxlength="1000" placeholder="Responder" aria-label="Responder" required><button class="bt b2">Enviar</button></form>${c.humano && W.ia ? `<button class="lk" data-a="zapIa" data-id="${c.id}">Devolver para o automático</button>` : ''}</details>`).join('')}`;
}
A.zapAbrir = (d, el) => { const x = el.closest('details'); x.open = !x.open; S.zap = x.open ? +d.id : 0; };
F.whats = async b => { await api('PUT', `/loja/${loja.id}/whats`, { whats: b.whats, ia: !!b.ia, numero_id: b.numero_id }); avisar('WhatsApp salvo.'); pintar(); };
F.zapResp = async b => { await api('POST', `/loja/${loja.id}/whats/${b.c}/responder`, { texto: b.texto }); S.zap = +b.c; avisar('Enviando.'); pintar(); };
A.zapIa = async d => { await api('POST', `/loja/${loja.id}/whats/${d.id}/ia`); avisar('O automático voltou a responder.'); pintar(); };
