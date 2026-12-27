// Convite para baixar o app e para ligar as notificações do pedido
import { S, A, api, atual, abrir, topoFolha, avisar, ir, ler, guardar, local } from './base.js';

const instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const iphone = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const celular = iphone || /android/i.test(navigator.userAgent);
const temPush = !local && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
let pedir; // botão nativo de instalar (Android e computador)
addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedir = e; desenhar(); });
addEventListener('appinstalled', () => { pedir = null; desenhar(); avisar('App instalado. Procure o ícone do Faminto.'); });

const registro = temPush || (!local && 'serviceWorker' in navigator) ? navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).catch(() => null) : null;
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

// Diz ao servidor que este aparelho quer receber os avisos da conta que está aberta
let enviado;
async function inscrever() {
  const reg = await registro; if (!reg || !S.eu || Notification.permission !== 'granted') return;
  const { chave } = await api('GET', '/push/chave');
  const s = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(chave) });
  await api('POST', '/push', s.toJSON()); enviado = S.eu.id;
}
export async function desligar() {
  try { const s = await (await registro)?.pushManager.getSubscription(); if (s) await api('POST', '/push/sair', { endpoint: s.endpoint }); } catch {}
  enviado = null;
}

const caixa = document.createElement('div'); caixa.id = 'convite'; caixa.hidden = true; document.querySelector('#app').before(caixa);
const adiado = k => Date.now() - (ler('adiou.' + k) || 0) < 3 * 864e5;
const cartao = (k, t, sub, acao, rotulo) => `<div class="cx borda lin"><div class="g"><b>${t}</b><br><small>${sub}</small></div><button class="bt peq" data-a="${acao}">${rotulo}</button><button class="lk" data-a="adiar" data-k="${k}" aria-label="Agora não">✕</button></div>`;
function desenhar() {
  const t = atual().t; let h = '';
  if (!local && (t === 'inicio' || t === 'pedido')) {
    if (temPush && S.eu && (instalado || !iphone) && Notification.permission === 'default' && !adiado('avisos')) h = cartao('avisos', 'Ative os avisos do pedido', 'Saiba quando for aceito, sair e chegar.', 'ligarAvisos', 'Ativar');
    else if (!instalado && (celular || pedir) && !adiado('instalar')) h = cartao('instalar', 'Baixe o app do Faminto', 'Abre mais rápido e avisa sobre o seu pedido.', 'baixarApp', 'Baixar');
  }
  if (caixa.innerHTML !== h) caixa.innerHTML = h;
  caixa.hidden = !h;
}
A.adiar = d => { guardar('adiou.' + d.k, Date.now()); desenhar(); };
A.ligarAvisos = async () => {
  if (await Notification.requestPermission() !== 'granted') { desenhar(); return avisar('Avisos bloqueados. Libere nos ajustes do celular.'); }
  await inscrever(); desenhar(); avisar('Pronto! Você vai receber os avisos do pedido.');
};
A.baixarApp = async () => {
  if (pedir && !iphone) { const p = pedir; pedir = null; await p.prompt(); return desenhar(); }
  const passos = iphone
    ? ['Abra este site no <b>Safari</b>.', 'Toque em <b>Compartilhar</b> (o quadrado com a seta para cima).', 'Escolha <b>Adicionar à Tela de Início</b> e toque em <b>Adicionar</b>.', 'Abra o Faminto pelo ícone novo, entre na sua conta e toque em <b>Ativar</b> os avisos.']
    : ['Toque no menu <b>⋮</b> do navegador.', 'Escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.', 'Abra o Faminto pelo ícone novo e toque em <b>Ativar</b> os avisos.'];
  abrir(topoFolha('Baixar o app') + `<ol style="padding-left:20px;line-height:1.6">${passos.map(p => `<li style="margin-bottom:8px">${p}</li>`).join('')}</ol>`);
};
new MutationObserver(() => { desenhar(); if (temPush && S.eu && enviado !== S.eu.id) { enviado = S.eu.id; inscrever().catch(() => {}); } }).observe(document.querySelector('#app'), { childList: true });
// Toque na notificação abre o pedido certo
export const abrirDestino = q => { const p = new URLSearchParams(q.replace(/^[^?]*/, '')), id = p.get('pedido'), loja = p.get('pedidosLoja'), salao = p.get('salao'); if (/^\d+$/.test(salao || '')) return ir('salao', { id: salao, sub: p.get('aba') || 'mesas' }); if (/^\d+$/.test(id || '')) ir('pedido', { id }); else if (/^\d+$/.test(loja || '')) ir('minhaLoja', { id: loja, sub: 'pedidos' }); };
navigator.serviceWorker?.addEventListener('message', e => abrirDestino(e.data?.ir || ''));
desenhar();
