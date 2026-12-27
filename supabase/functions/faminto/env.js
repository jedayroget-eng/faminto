import { scryptSync, randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';
// E-mail: usa Brevo (BREVO_API_KEY) ou Resend (RESEND_API_KEY); o remetente vem de EMAIL_REMETENTE.
const cfg = n => globalThis.Deno?.env.get(n) || '';
async function postar(url, cabecalho, corpo) {
  const r = await fetch(url, { method: 'POST', headers: { ...cabecalho, 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  if (!r.ok) throw new Error('e-mail recusado: ' + r.status + ' ' + (await r.text()).slice(0, 300));
}
const correio = {
  pronto: () => !!((cfg('BREVO_API_KEY') || cfg('RESEND_API_KEY')) && cfg('EMAIL_REMETENTE')),
  enviar: ({ para, assunto, html }) => cfg('BREVO_API_KEY')
    ? postar('https://api.brevo.com/v3/smtp/email', { 'api-key': cfg('BREVO_API_KEY') }, { sender: { name: 'Faminto', email: cfg('EMAIL_REMETENTE') }, to: [{ email: para }], subject: assunto, htmlContent: html })
    : postar('https://api.resend.com/emails', { authorization: 'Bearer ' + cfg('RESEND_API_KEY') }, { from: 'Faminto <' + cfg('EMAIL_REMETENTE') + '>', to: [para], subject: assunto, html }),
};
export const env = {
  correio,
  token: () => randomBytes(32).toString('hex'),
  sha: s => createHash('sha256').update(String(s)).digest('hex'),
  hash: s => { const sal = randomBytes(16); return sal.toString('hex') + ':' + scryptSync(String(s), sal, 32).toString('hex'); },
  confere: (s, h) => { const [sal, k] = String(h).split(':'); if (!k) return false; return timingSafeEqual(scryptSync(String(s), Buffer.from(sal, 'hex'), 32), Buffer.from(k, 'hex')); },
};
