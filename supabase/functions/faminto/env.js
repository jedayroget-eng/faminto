import { scryptSync, randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';
// E-mail: usa Brevo (BREVO_API_KEY) ou Resend (RESEND_API_KEY); o remetente vem de EMAIL_REMETENTE.
const cfg = n => globalThis.Deno?.env.get(n) || '';
async function postar(url, cabecalho, corpo) {
  const r = await fetch(url, { method: 'POST', headers: { ...cabecalho, 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  if (!r.ok) throw new Error('envio recusado: ' + r.status + ' ' + (await r.text()).slice(0, 300));
}
const correio = {
  pronto: () => !!((cfg('BREVO_API_KEY') || cfg('RESEND_API_KEY')) && cfg('EMAIL_REMETENTE')),
  enviar: ({ para, assunto, html }) => cfg('BREVO_API_KEY')
    ? postar('https://api.brevo.com/v3/smtp/email', { 'api-key': cfg('BREVO_API_KEY') }, { sender: { name: 'Faminto', email: cfg('EMAIL_REMETENTE') }, to: [{ email: para }], subject: assunto, htmlContent: html })
    : postar('https://api.resend.com/emails', { authorization: 'Bearer ' + cfg('RESEND_API_KEY') }, { from: 'Faminto <' + cfg('EMAIL_REMETENTE') + '>', to: [para], subject: assunto, html }),
};
// Notificações no celular (Web Push). A biblioteca é entregue por quem liga o servidor.
const push = {
  lib: null,
  gerar: () => push.lib.generateVAPIDKeys(),
  async enviar({ inscricao, chaves, dados }) {
    const r = push.lib.generateRequestDetails(inscricao, JSON.stringify(dados), { TTL: 3600, urgency: 'high', vapidDetails: { subject: 'https://faminto.online', publicKey: chaves.publica, privateKey: chaves.privada } });
    delete r.headers['Content-Length'];
    const q = await fetch(r.endpoint, { method: r.method, headers: r.headers, body: r.body, redirect: 'error', signal: AbortSignal.timeout(8000) });
    if (!q.ok && q.status !== 404 && q.status !== 410) console.error('notificação recusada', q.status, (await q.text()).slice(0, 200));
    return q.status;
  },
};
// WhatsApp (API oficial da Meta) e a IA que responde. Sem essas chaves, o atendimento automático fica desligado.
const whats = {
  get token() { return cfg('WHATS_TOKEN'); }, get segredo() { return cfg('WHATS_APP_SECRET'); }, get verificacao() { return cfg('WHATS_VERIFY_TOKEN'); }, get chaveIA() { return cfg('ANTHROPIC_API_KEY'); },
  async enviar({ numero, para, texto }) {
    if (!this.token) return;
    await postar(`https://graph.facebook.com/v23.0/${numero}/messages`, { authorization: 'Bearer ' + this.token }, { messaging_product: 'whatsapp', to: para, type: 'text', text: { body: texto } });
  },
};

export const env = {
  whats,
  correio,
  push,
  token: () => randomBytes(32).toString('hex'),
  sha: s => createHash('sha256').update(String(s)).digest('hex'),
  hash: s => { const sal = randomBytes(16); return sal.toString('hex') + ':' + scryptSync(String(s), sal, 32).toString('hex'); },
  confere: (s, h) => { const [sal, k] = String(h).split(':'); if (!k) return false; return timingSafeEqual(scryptSync(String(s), Buffer.from(sal, 'hex'), 32), Buffer.from(k, 'hex')); },
};
