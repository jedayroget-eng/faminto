// Avisos de mensagem nova: janela na tela, botão flutuante com contador, som e vibração
import { S, A, api, esc, atual, ir, ler, guardar } from './base.js';
import { ic } from './arte.js';
const cria = (id, tag = 'div') => { const e = document.createElement(tag); e.id = id; e.hidden = true; document.body.append(e); return e; };
const janela = cria('notifica'), bolha = cria('bolha', 'button');
janela.setAttribute('role', 'alert');
let tocados = {}, lista = [], ocupado = false, som;
const chave = c => c.como + c.pedido, ult = c => c.msgs.at(-1).id;
addEventListener('pointerdown', () => { try { som ||= new AudioContext(); som.resume(); } catch {} }, { once: true, capture: true });
const tocar = () => {
  try { navigator.vibrate?.(180); } catch {}
  try { if (!som) return; [880, 1175].forEach((f, k) => { const o = som.createOscillator(), g = som.createGain(), t = som.currentTime + k * .13; o.frequency.value = f; g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); o.connect(g).connect(som.destination); o.start(t); o.stop(t + .22); }); } catch {}
};
async function ver() {
  if (ocupado) return; ocupado = true;
  try {
    const eu = S.eu?.id, r = eu ? await api('GET', '/avisos') : []; if (S.eu?.id !== eu) return;
    const lidas = ler('lidas') || {}, fechadas = ler('fechadas') || {}, { t, p } = atual();
    const aqui = t === 'chat' && !document.hidden ? (p.como || 'cliente') + p.id : null;
    lista = r.map(c => { if (chave(c) === aqui && c.msgs.length) lidas[aqui] = ult(c); return { ...c, novas: c.msgs.filter(m => m.id > (lidas[chave(c)] || 0)) }; });
    guardar('lidas', lidas);
    // botão de acesso rápido: aparece enquanto houver um chat aberto
    const total = lista.reduce((a, c) => a + c.novas.length, 0), alvo = lista.find(c => c.novas.length) || lista[0];
    bolha.hidden = !alvo || t === 'chat';
    if (alvo) { bolha.dataset.a = 'abrirChat'; bolha.dataset.id = alvo.pedido; bolha.dataset.como = alvo.como; bolha.setAttribute('aria-label', `Abrir conversa com ${alvo.com}${total ? `, ${total} nova(s)` : ''}`);
      const html = ic('chat') + (total ? `<b>${total}</b>` : ''); if (bolha.innerHTML !== html) bolha.innerHTML = html;
      bolha.classList.toggle('alto', !!document.querySelector('.cesta')); }
    // janela com a última mensagem não lida
    const nova = lista.filter(c => c.novas.length && ult(c) > (fechadas[chave(c)] || 0)).sort((a, b) => ult(b) - ult(a))[0];
    if (!nova || t === 'chat') { janela.hidden = true; return; }
    const marca = chave(nova) + ':' + ult(nova);
    if (janela.dataset.m !== marca || janela.hidden) {
      janela.dataset.m = marca;
      janela.innerHTML = `<div class="lin"><span class="ic">${ic('chat')}</span><span class="g"><b>${esc(nova.com)}</b><small>Pedido #${nova.pedido}${nova.novas.length > 1 ? ` · ${nova.novas.length} mensagens` : ''}</small></span><button class="ic" data-a="fecharAviso" data-k="${chave(nova)}" data-m="${ult(nova)}" aria-label="Fechar aviso">${ic('x')}</button></div><p>${esc(nova.msgs.at(-1).texto)}</p><button class="bt cheio" data-a="abrirChat" data-id="${nova.pedido}" data-como="${nova.como}">Responder</button>`;
      janela.hidden = false;
      if (!tocados[marca]) { tocados[marca] = 1; tocar(); }
    }
  } catch {} finally { ocupado = false; }
}
A.abrirChat = async d => { janela.hidden = true; bolha.hidden = true; await ir('chat', { id: d.id, como: d.como }); ver(); };
A.fecharAviso = d => { const f = ler('fechadas') || {}; f[d.k] = +d.m; guardar('fechadas', f); janela.hidden = true; };
setInterval(() => { if (!document.hidden) ver(); }, 5000);

// Lembrete pequenininho do pedido em andamento, no topo da tela inicial
const ilha = document.createElement('button'); ilha.id = 'ilha';
const FASE = p => ({ novo: 'Aguardando', preparo: 'Preparando', saiu: p.tipo === 'retirada' ? 'Pode retirar' : 'A caminho' })[p.status];
let temPedido = false;
const encaixar = () => { const l = document.querySelector('#topo .in'); if (temPedido && atual().t === 'inicio' && l) { if (ilha.parentNode !== l) l.insertBefore(ilha, l.querySelector('.fim')); } else ilha.remove(); };
new MutationObserver(encaixar).observe(document.querySelector('#topo'), { childList: true });
async function pedidoAtivo() {
  try {
    const eu = S.eu?.id, ps = eu ? (await api('GET', '/pedidos-ativos')).filter(FASE) : []; if (S.eu?.id !== eu) return;
    temPedido = !!ps.length;
    if (temPedido) { const p = ps[0], html = `<i></i><span><b>${FASE(p)}</b><small>${esc(p.loja_nome)}${ps.length > 1 ? ` · +${ps.length - 1}` : ''}</small></span>`;
      ilha.dataset.a = 'ir'; ilha.dataset.t = 'pedido'; ilha.dataset.id = p.id; ilha.setAttribute('aria-label', `Pedido em andamento: ${FASE(p)}, ${p.loja_nome}`); if (ilha.innerHTML !== html) ilha.innerHTML = html; }
    encaixar();
  } catch {}
}
setInterval(() => { if (!document.hidden) pedidoAtivo(); }, 6000);
setTimeout(pedidoAtivo, 800);
