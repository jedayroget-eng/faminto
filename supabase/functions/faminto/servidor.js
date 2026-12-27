// Recebe a chamada da internet e passa para as regras. `rodar(escreve, fn)` abre o banco (com transação se grava).
import { criarApi, Erro } from './api.js';
import { env } from './env.js';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', 'Access-Control-Max-Age': '86400' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const LE = ['/cotar', '/busca'];
export async function atender(req, rodar) {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  try {
    const caminho = new URL(req.url).pathname.replace(/^.*?\/faminto(?=\/|$)/, '') || '/';
    const foto = req.method === 'GET' && /^\/foto\/([a-f0-9]{16,40})$/.exec(caminho);
    if (foto) {
      const d = await rodar(false, db => criarApi(db, env).foto(foto[1]));
      if (!d) return json({ erro: 'Foto não encontrada.' }, 404);
      const [, tipo, b64] = /^data:(image\/\w+);base64,(.*)$/.exec(d);
      return new Response(Uint8Array.from(atob(b64), c => c.charCodeAt(0)), { headers: { ...CORS, 'Content-Type': tipo, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
    }
    let corpo = {};
    if (req.method !== 'GET' && req.method !== 'DELETE') { const t = await req.text(); if (t.length > 1e6) return json({ erro: 'Envio grande demais.' }, 413); try { corpo = JSON.parse(t || '{}'); } catch { return json({ erro: 'Dados inválidos.' }, 400); } }
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
    const escreve = req.method !== 'GET' && !LE.includes(caminho);
    const r = await rodar(escreve, db => criarApi(db, env).chamar(req.method, caminho, corpo, token, ip));
    // o e-mail sai depois de gravar, sem segurar o banco
    if (r && r._correio) {
      const envio = env.correio.enviar(r._correio).catch(e => console.error(e));
      delete r._correio;
      if (globalThis.EdgeRuntime) globalThis.EdgeRuntime.waitUntil(envio); else await envio;
    }
    if (r && r._push) {
      const envio = Promise.allSettled(r._push.map(async m => {
        const st = await env.push.enviar(m);
        // aparelho que não existe mais é apagado
        if (st === 404 || st === 410) await rodar(true, db => db.run('DELETE FROM push_inscricoes WHERE endpoint=?', [m.inscricao.endpoint]));
      })).then(rs => rs.forEach(x => x.status === 'rejected' && console.error(x.reason)));
      delete r._push;
      if (globalThis.EdgeRuntime) globalThis.EdgeRuntime.waitUntil(envio); else await envio;
    }
    return json(r);
  } catch (e) {
    if (e instanceof Erro) return json({ erro: e.message }, e.status);
    console.error(e); return json({ erro: 'Algo deu errado. Tente de novo.' }, 500);
  }
}
