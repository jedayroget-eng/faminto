// Regras do Faminto. Usa um banco com {all,get,run,tx} e serve tanto o servidor quanto a versão de teste.
import { guardarResposta } from './whats.js';
import { CONFIG } from './esquema.js';
import { pixCopiaCola } from './pix.js';

export class Erro extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const nao = (s, m) => { throw new Erro(s, m); };
export const FUSO = -3 * 3600e3, DIA = 864e5;
const J = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
const txt = (v, n = 200) => String(v ?? '').trim().slice(0, n);
const obrig = (v, nome, n) => txt(v, n) || nao(400, `Preencha: ${nome}.`);
const int = (v, min = 0, max = 1e8) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min; };
const intOu = (v, ...a) => (v === null || v === undefined || v === '' ? null : int(v, ...a));
const foto = v => { v = txt(v, 60); return /^(arte:[a-z]+|[a-f0-9]{16,40})$/.test(v) ? v : null; };
const bool = v => (v ? 1 : 0);
export const CATEGORIAS = ['Lanches', 'Pizza', 'Marmitas', 'Japonesa', 'Açaí', 'Doces', 'Salgados', 'Bebidas', 'Saudável', 'Mercado', 'Outros'];
const PAGS = ['pix', 'cartao', 'dinheiro'];

export function lojaAberta(l, agora) {
  if (l.pausada || l.status !== 'ativa') return false;
  const h = J(l.horarios, []), d = new Date(agora + FUSO), dia = d.getUTCDay(), m = d.getUTCHours() * 60 + d.getUTCMinutes();
  const min = s => { const [a, b] = s.split(':'); return +a * 60 + +b; };
  const hoje = h[dia], ontem = h[(dia + 6) % 7];
  if (hoje) { const a = min(hoje.a), f = min(hoje.f); if (f > a ? m >= a && m < f : m >= a) return true; }
  if (ontem) { const a = min(ontem.a), f = min(ontem.f); if (f <= a && m < f) return true; }
  return false;
}

// Intervalo [ini,fim) do dia, semana (seg-dom), mês ou ano que contém a data, com deslocamento
export function intervalo(periodo, ref, agora, desloca = 0) {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(ref || '') ? Date.parse(ref + 'T00:00:00Z') : agora + FUSO;
  if (!Number.isFinite(base)) nao(400, 'Data inválida.');
  const d = new Date(base), y = d.getUTCFullYear(), m = d.getUTCMonth(), dd = d.getUTCDate();
  let a, b;
  if (periodo === 'ano') { a = Date.UTC(y + desloca, 0); b = Date.UTC(y + desloca + 1, 0); }
  else if (periodo === 'mes') { a = Date.UTC(y, m + desloca); b = Date.UTC(y, m + desloca + 1); }
  else if (periodo === 'semana') { a = Date.UTC(y, m, dd - ((d.getUTCDay() + 6) % 7) + 7 * desloca); b = a + 7 * DIA; }
  else { a = Date.UTC(y, m, dd + desloca); b = a + DIA; }
  return [a - FUSO, b - FUSO];
}

export function criarApi(db, env) {
  const agora = () => (env.agora ? env.agora() : Date.now());
  const cfg = async () => { const c = { ...CONFIG }; for (const r of await db.all('SELECT * FROM config')) c[r.chave] = J(r.valor, c[r.chave]); return c; };
  // ---------- plano e acerto mensal ----------
  const mesDe = t => new Date(t - 108e5).toISOString().slice(0, 7);
  const maisMes = m => { const [y, mm] = m.split('-').map(Number); return new Date(Date.UTC(y, mm, 1)).toISOString().slice(0, 7); };
  // Até o mês da aprovação vale o plano inicial. Depois vale a última escolha; sem escolha, só comissão (sem mensalidade).
  const planoDe = async (loja, mes) => {
    const { inicio } = await db.get('SELECT inicio FROM lojas WHERE id=?', [loja]);
    const chave = !inicio || mes <= inicio ? 'inicial' : (await db.get('SELECT plano FROM planos WHERE loja=? AND mes<=? ORDER BY mes DESC LIMIT 1', [loja, mes]))?.plano || 'comissao';
    return { chave, ...(await cfg()).planos[chave] };
  };
  const vendidos = async loja => new Map((await db.all("SELECT to_char(to_timestamp(criado/1000-10800) at time zone 'UTC','YYYY-MM') mes, SUM(comissao-desc_plat-desc_pontos) valor FROM pedidos WHERE loja=? AND status='entregue' GROUP BY mes", [loja])).map(x => [x.mes, x.valor]));
  // Só cobra a partir do mês em que o controle começou e em que a loja foi aprovada
  const acerto = async loja => {
    const c = await cfg(), hoje = Math.floor((agora() - 108e5) / 864e5), l = await db.get('SELECT inicio,status,bloqueada_desde FROM lojas WHERE id=?', [loja]);
    if (!l.inicio) return null;
    const vendas = await vendidos(loja), pagos = new Set((await db.all('SELECT mes FROM acertos WHERE loja=?', [loja])).map(x => x.mes));
    for (let mes = l.inicio > c.cobrar_desde ? l.inicio : c.cobrar_desde; mes <= mesDe(agora()); mes = maisMes(mes)) {
      if (pagos.has(mes)) continue;
      // loja bloqueada não paga mensalidade dos meses seguintes ao bloqueio
      const mensalidade = l.status === 'bloqueada' && mes > (l.bloqueada_desde || mes) ? 0 : (await planoDe(loja, mes)).mensal;
      const valor = (vendas.get(mes) || 0) + mensalidade; if (valor <= 0) continue;
      const [y, mm] = mes.split('-').map(Number), vence = Date.UTC(y, mm, c.venc_dia, 12), dias = Math.floor(vence / 864e5) - hoje;
      return { mes, valor, mensalidade, vence, dias, fechado: mes < mesDe(agora()), avisar: dias <= c.venc_aviso };
    }
    return null;
  };
  const planoDaLoja = async loja => { const m = mesDe(agora()); return { ...await planoDe(loja, m), mes: m, proximo: await planoDe(loja, maisMes(m)), planos: (await cfg()).planos }; };
  const rotas = [], rota = (metodo, cam, nivel, fn) => rotas.push({ metodo, nivel, fn, re: new RegExp('^' + cam.replace(/:(\w+)/g, '(?<$1>[\\w-]+)') + '$') });
  const freio = async (ch, max, seg) => {
    const t = agora();
    const v = await db.solto('INSERT INTO freios(chave,n,ate) VALUES(?,1,?) ON CONFLICT(chave) DO UPDATE SET n=CASE WHEN freios.ate<? THEN 1 ELSE freios.n+1 END, ate=CASE WHEN freios.ate<? THEN excluded.ate ELSE freios.ate END RETURNING n', [ch, t + seg * 1e3, t, t]);
    if (v.n > max) nao(429, 'Muitas tentativas. Aguarde alguns minutos.');
  };

  // ---------- apoio ----------
  const nivelDe = async id => {
    const c = await cfg(), gasto = (await db.get("SELECT COALESCE(SUM(total),0) v FROM pedidos WHERE usuario=? AND status='entregue' AND criado>?", [id, agora() - 365 * DIA])).v;
    const ns = [...c.niveis].sort((a, b) => a.min - b.min); let i = 0; ns.forEach((n, k) => { if (gasto >= n.min) i = k; });
    return { ...ns[i], gasto, proximo: ns[i + 1] || null };
  };
  const eu = async u => {
    const { senha, prefs, ...r } = u;
    return { ...r, prefs: J(prefs, []), nivel: await nivelDe(u.id), ponto_vale: (await cfg()).ponto_vale, enderecos: await db.all('SELECT * FROM enderecos WHERE usuario=? ORDER BY id DESC', [u.id]),
      garcom: await db.all("SELECT l.id,l.nome FROM garcons g JOIN lojas l ON l.id=g.loja WHERE g.usuario=? AND l.status='ativa'", [u.id]),
      favoritos: (await db.all('SELECT loja FROM favoritos WHERE usuario=?', [u.id])).map(x => x.loja), lojas: await db.all('SELECT id,nome,status,logo FROM lojas WHERE dono=?', [u.id]) };
  };
  const pubLoja = async l => {
    const a = await db.get('SELECT AVG(nota) m, COUNT(*) n FROM avaliacoes WHERE loja=?', [l.id]);
    const { dono, pix_chave, pix_nome, pix_cidade, whats_ia, whats_id, inicio, bloqueada_desde, ...r } = l;
    return { ...r, horarios: J(l.horarios, []), taxas_bairro: J(l.taxas_bairro, []), nota: a.m, avaliacoes: a.n, aberta: lojaAberta(l, agora()), tem_pix: !!pix_chave };
  };
  const pubItem = (i, comCusto) => { const { custo, excluido, ...r } = i; r.grupos = J(i.grupos, []); if (comCusto) r.custo = custo; else r.grupos.forEach(g => g.ops.forEach(o => delete o.custo)); return r; };
  const minhaLoja = async (u, id) => { const l = await db.get('SELECT * FROM lojas WHERE id=?', [id]); if (!l || (l.dono !== u.id && !u.admin)) nao(404, 'Loja não encontrada.'); return l; };
  const pontua = async (u, pts, motivo, ped) => { if (!pts) return; await db.run('UPDATE usuarios SET pontos=pontos+? WHERE id=?', [pts, u]); await db.run('INSERT INTO pontos_mov(usuario,pedido,pts,motivo,criado) VALUES(?,?,?,?,?)', [u, ped ?? null, pts, motivo, agora()]); };
  const verPedido = async (p, lado) => {
    const l = await db.get('SELECT * FROM lojas WHERE id=?', [p.loja]);
    const r = { ...p, endereco: J(p.endereco, null), historico: J(p.historico, []), itens: (await db.all('SELECT * FROM pedido_itens WHERE pedido=?', [p.id])).map(i => ({ ...i, ops: J(i.ops, []), sel: J(i.sel, []) })),
      loja_nome: l.nome, loja_logo: l.logo, loja_tel: l.tel, loja_whats: l.whats || l.tel, loja_end: l.endereco, tmin: l.tmin, tmax: l.tmax, avaliacao: await db.get('SELECT nota,nota_pedido,nota_entrega,texto,resposta FROM avaliacoes WHERE pedido=?', [p.id]) || null,
      mensagens: await db.all('SELECT id,de,texto,criado FROM mensagens WHERE pedido=? ORDER BY id', [p.id]) };
    if (lado === 'cliente') {
      delete r.custo; delete r.comissao; delete r.com_pct; r.itens.forEach(i => delete i.custo);
      if (p.pag === 'pix' && !p.pago && p.status !== 'cancelado' && l.pix_chave) r.pix = pixCopiaCola({ chave: l.pix_chave, nome: l.pix_nome || l.nome, cidade: l.pix_cidade, centavos: p.total, txid: 'FAMINTO' + p.id });
    }
    return r;
  };

  // ---------- conta ----------
  const sessao = async u => { const t = env.token(); await db.run('INSERT INTO sessoes VALUES(?,?,?)', [env.sha(t), u.id, agora() + 60 * DIA]); return { token: t, eu: await eu(u) }; };
  const emailOk = e => { e = txt(e, 120).toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : nao(400, 'E-mail inválido.'); };
  const senhaOk = s => (typeof s === 'string' && s.length >= 8 && s.length <= 200 ? s : nao(400, 'A senha precisa ter pelo menos 8 caracteres.'));
  rota('POST', '/cadastro', 0, async ({ b, ip }) => {
    await freio('cad' + ip, 20, 3600);
    const email = emailOk(b.email), nome = obrig(b.nome, 'nome', 80), tel = obrig(b.tel, 'telefone', 20); senhaOk(b.senha);
    if (await db.get('SELECT 1 x FROM usuarios WHERE email=?', [email])) nao(409, 'Este e-mail já tem conta. Faça login.');
    const u = await db.get('INSERT INTO usuarios(nome,email,tel,senha,criado) VALUES(?,?,?,?,?) RETURNING *', [nome, email, tel, env.hash(b.senha), agora()]);
    return await sessao(u);
  });
  rota('POST', '/login', 0, async ({ b, ip }) => {
    const email = txt(b.email, 120).toLowerCase(); await freio('log' + ip, 30, 900); await freio('log' + email, 10, 900);
    const u = await db.get('SELECT * FROM usuarios WHERE email=?', [email]);
    if (!u || !env.confere(String(b.senha ?? '').slice(0, 200), u.senha)) nao(401, 'E-mail ou senha incorretos.');
    await db.solto('DELETE FROM freios WHERE chave=?', ['log' + email]); return await sessao(u);
  });
  // Esqueci a senha: código de 6 números por e-mail, vale 15 minutos. A senha antiga nunca é enviada.
  rota('POST', '/esqueci', 0, async ({ b, ip }) => {
    if (!env.correio.pronto()) nao(503, 'O envio de e-mail ainda não foi configurado. Peça uma senha provisória ao suporte do Faminto.');
    const email = emailOk(b.email); await freio('esq' + ip, 10, 900); await freio('esq' + email, 3, 900);
    const u = await db.get("SELECT id,nome FROM usuarios WHERE email=? AND senha<>'x'", [email]);
    if (!u) return {}; // mesma resposta com ou sem conta
    const codigo = String(parseInt(env.token().slice(0, 8), 16) % 1e6).padStart(6, '0');
    await db.run('INSERT INTO redefinicoes(usuario,hash,expira) VALUES(?,?,?) ON CONFLICT(usuario) DO UPDATE SET hash=excluded.hash, expira=excluded.expira', [u.id, env.sha(u.id + ':' + codigo), agora() + 9e5]);
    const nome = String(u.nome).split(' ')[0].replace(/[<>&"]/g, '');
    return { _correio: { para: email, assunto: 'Faminto: seu código para criar uma nova senha',
      html: `<div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;background:#0b0f0c;color:#fff;padding:28px;border-radius:16px"><h2 style="color:#22c55e;margin:0 0 12px">Faminto</h2><p>Oi, ${nome}. Use este código no app para criar uma nova senha:</p><p style="font-size:34px;font-weight:bold;letter-spacing:8px;color:#22c55e">${codigo}</p><p style="color:#bbb;font-size:13px">Vale por 15 minutos. Se não foi você quem pediu, ignore este e-mail: sua senha continua a mesma.</p></div>` } };
  });
  rota('POST', '/redefinir', 0, async ({ b, ip }) => {
    const email = emailOk(b.email); await freio('red' + ip, 30, 900); await freio('red' + email, 6, 900); senhaOk(b.senha);
    const u = await db.get("SELECT * FROM usuarios WHERE email=? AND senha<>'x'", [email]);
    const r = u && await db.get('SELECT * FROM redefinicoes WHERE usuario=?', [u.id]);
    if (!r || r.expira < agora() || r.hash !== env.sha(u.id + ':' + txt(b.codigo, 6))) nao(400, 'Código inválido ou vencido.');
    await db.run('UPDATE usuarios SET senha=? WHERE id=?', [env.hash(b.senha), u.id]);
    await db.run('DELETE FROM redefinicoes WHERE usuario=?', [u.id]); await db.run('DELETE FROM sessoes WHERE usuario=?', [u.id]);
    await db.solto('DELETE FROM freios WHERE chave=?', ['log' + email]); return await sessao(u);
  });
  rota('POST', '/sair', 1, async ({ token }) => { await db.run('DELETE FROM sessoes WHERE hash=?', [env.sha(token)]); return {}; });
  rota('GET', '/eu', 1, async ({ u }) => await eu(u));
  rota('PUT', '/eu', 1, async ({ u, b }) => {
    const prefs = (Array.isArray(b.prefs) ? b.prefs : []).slice(0, 12).map(x => txt(x, 30));
    await db.run('UPDATE usuarios SET nome=?,tel=?,foto=?,nasc=?,tema=?,cor=?,prefs=? WHERE id=?', [obrig(b.nome, 'nome', 80), txt(b.tel, 20), foto(b.foto), txt(b.nasc, 10) || null,
      ['auto', 'claro', 'escuro'].includes(b.tema) ? b.tema : 'auto', ['tomate', 'uva', 'folha', 'mar'].includes(b.cor) ? b.cor : 'tomate', JSON.stringify(prefs), u.id]);
    return await eu(await db.get('SELECT * FROM usuarios WHERE id=?', [u.id]));
  });
  rota('PUT', '/eu/senha', 1, async ({ u, b, token }) => {
    await freio('sen' + u.id, 8, 900); if (!env.confere(String(b.atual ?? ''), u.senha)) nao(400, 'Senha atual incorreta.');
    await db.run('UPDATE usuarios SET senha=? WHERE id=?', [env.hash(senhaOk(b.nova)), u.id]); await db.run('DELETE FROM sessoes WHERE usuario=? AND hash<>?', [u.id, env.sha(token)]); return {};
  });
  rota('POST', '/eu/excluir', 1, async ({ u, b }) => {
    await freio('sen' + u.id, 8, 900); if (!env.confere(String(b.senha ?? ''), u.senha)) nao(400, 'Senha incorreta.');
    if (u.admin) nao(400, 'A conta do dono não pode ser excluída por aqui.');
    if (await db.get("SELECT 1 x FROM pedidos p LEFT JOIN lojas l ON l.id=p.loja WHERE (p.usuario=? OR l.dono=?) AND p.status NOT IN('entregue','cancelado')", [u.id, u.id])) nao(400, 'Há pedidos em andamento. Tente depois.');
    // Os pedidos ficam sem dados pessoais, porque a loja precisa do histórico de vendas
    await db.run("UPDATE pedidos SET nome='Conta excluída',tel=NULL,endereco=NULL,obs=NULL WHERE usuario=?", [u.id]);
    await db.run('DELETE FROM mensagens WHERE pedido IN(SELECT id FROM pedidos WHERE usuario=?)', [u.id]); await db.run('UPDATE pedido_itens SET obs=NULL WHERE pedido IN(SELECT id FROM pedidos WHERE usuario=?)', [u.id]);
    for (const t of ['sessoes', 'enderecos', 'favoritos', 'pontos_mov', 'push_inscricoes', 'garcons']) await db.run(`DELETE FROM ${t} WHERE usuario=?`, [u.id]);
    if (u.foto) await db.run('DELETE FROM fotos WHERE id=? AND usuario=?', [u.foto, u.id]);
    await db.run("UPDATE lojas SET status='bloqueada',tel=NULL,whats=NULL,whats_ia=0,whats_id=NULL,pix_chave=NULL,pix_nome=NULL WHERE dono=?", [u.id]);
    await db.run("UPDATE usuarios SET nome='Conta excluída',email=?,tel=NULL,foto=NULL,nasc=NULL,prefs='[]',pontos=0,senha='x' WHERE id=?", ['excluida-' + u.id + '@invalido', u.id]);
    return {};
  });
  rota('POST', '/enderecos', 1, async ({ u, b }) => {
    const v = [txt(b.apelido, 30) || 'Casa', obrig(b.rua, 'rua', 120), obrig(b.numero, 'número', 15), obrig(b.bairro, 'bairro', 60), obrig(b.cidade, 'cidade', 60), txt(b.compl, 80), txt(b.ref, 120)];
    if (b.id) await db.run('UPDATE enderecos SET apelido=?,rua=?,numero=?,bairro=?,cidade=?,compl=?,ref=? WHERE id=? AND usuario=?', [...v, b.id, u.id]);
    else { if ((await db.get('SELECT COUNT(*) n FROM enderecos WHERE usuario=?', [u.id])).n >= 15) nao(400, 'Limite de 15 endereços.'); await db.run('INSERT INTO enderecos(apelido,rua,numero,bairro,cidade,compl,ref,usuario) VALUES(?,?,?,?,?,?,?,?)', [...v, u.id]); }
    return await eu(u);
  });
  rota('DELETE', '/enderecos/:id', 1, async ({ u, p }) => { await db.run('DELETE FROM enderecos WHERE id=? AND usuario=?', [p.id, u.id]); return await eu(u); });
  rota('POST', '/favoritos/:id', 1, async ({ u, p }) => {
    if (await db.get('SELECT 1 x FROM favoritos WHERE usuario=? AND loja=?', [u.id, p.id])) await db.run('DELETE FROM favoritos WHERE usuario=? AND loja=?', [u.id, p.id]);
    else if (await db.get('SELECT 1 x FROM lojas WHERE id=?', [p.id])) await db.run('INSERT INTO favoritos VALUES(?,?)', [u.id, p.id]);
    return await eu(u);
  });
  rota('GET', '/pontos', 1, async ({ u }) => { const c = await cfg(); return { saldo: u.pontos, por_real: c.pontos_por_real, recompensas: c.recompensas, nivel: await nivelDe(u.id), niveis: c.niveis, mov: await db.all('SELECT * FROM pontos_mov WHERE usuario=? ORDER BY id DESC LIMIT 60', [u.id]) }; });
  rota('POST', '/fotos', 1, async ({ u, b }) => {
    await freio('foto' + u.id, 200, 3600);
    if (typeof b.dados !== 'string' || b.dados.length > 9e5 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(b.dados)) nao(400, 'Foto inválida ou muito grande.');
    const id = env.token().slice(0, 24); await db.run('INSERT INTO fotos VALUES(?,?,?)', [id, u.id, b.dados]); return { id };
  });

  // ---------- vitrine ----------
  rota('GET', '/lojas', 0, async () => {
    const ls = await Promise.all((await db.all("SELECT * FROM lojas WHERE status='ativa' AND demo=0")).map(pubLoja)), t = agora();
    const cs = await db.all('SELECT id,loja,codigo,descr,tipo,valor,teto,minimo,primeiro,fim FROM cupons WHERE ativo=1 AND (fim IS NULL OR fim>?)', [t]);
    ls.forEach(l => { l.cupom = cs.find(c => c.loja === l.id)?.descr || null; });
    ls.sort((a, b) => b.aberta - a.aberta || (b.nota || 0) - (a.nota || 0));
    const vendidos = (await db.all("SELECT i.*,l.nome loja_nome,SUM(pi.qtd) q FROM pedido_itens pi JOIN pedidos p ON p.id=pi.pedido JOIN itens i ON i.id=pi.item JOIN lojas l ON l.id=i.loja WHERE p.status='entregue' AND p.criado>? AND i.ativo=1 AND i.excluido=0 AND l.status='ativa' AND l.demo=0 GROUP BY i.id,l.nome ORDER BY q DESC LIMIT 8", [t - 30 * DIA])).map(i => pubItem(i));
    return { lojas: ls, cupons: cs.filter(c => !c.loja), vendidos, categorias: CATEGORIAS };
  });
  rota('GET', '/demo', 0, async () => ({ lojas: await Promise.all((await db.all("SELECT * FROM lojas WHERE status='ativa' AND demo=1 ORDER BY id")).map(pubLoja)) }));
  rota('POST', '/busca', 0, async ({ b }) => {
    const sem = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), q = sem(txt(b.q, 60)).trim(); if (q.length < 2) return { lojas: [], itens: [] };
    const ps = q.split(/\s+/), tem = s => { const t = sem(s); return ps.every(p => t.includes(p)); };
    const ativas = await db.all("SELECT * FROM lojas WHERE status='ativa' AND demo=0");
    const itens = (await db.all("SELECT i.*,l.nome loja_nome FROM itens i JOIN lojas l ON l.id=i.loja WHERE l.status='ativa' AND l.demo=0 AND i.ativo=1 AND i.excluido=0")).filter(i => tem(i.nome + ' ' + i.descr + ' ' + i.secao));
    const comItem = new Set(itens.map(i => i.loja)), pelaLoja = ativas.filter(l => tem(l.nome + ' ' + l.cat + ' ' + l.descr)), ids = new Set(pelaLoja.map(l => l.id));
    return { lojas: await Promise.all([...pelaLoja, ...ativas.filter(l => comItem.has(l.id) && !ids.has(l.id))].slice(0, 20).map(pubLoja)), itens: itens.slice(0, 40).map(i => pubItem(i)) }; });
  rota('GET', '/lojas/:id', 0, async ({ p }) => {
    const l = await db.get("SELECT * FROM lojas WHERE id=? AND status='ativa'", [p.id]) || nao(404, 'Loja não encontrada.');
    return { ...await pubLoja(l), itens: (await db.all('SELECT * FROM itens WHERE loja=? AND ativo=1 AND excluido=0 ORDER BY id', [l.id])).map(i => pubItem(i)),
      cupons: await db.all('SELECT codigo,descr,minimo FROM cupons WHERE loja=? AND ativo=1 AND (fim IS NULL OR fim>?)', [l.id, agora()]),
      coment: (await db.all('SELECT a.nota,a.texto,a.resposta,a.criado,u.nome FROM avaliacoes a JOIN usuarios u ON u.id=a.usuario WHERE a.loja=? ORDER BY a.criado DESC LIMIT 30', [l.id])).map(a => ({ ...a, nome: a.nome.split(' ')[0] })) };
  });

  // ---------- pedido ----------
  const normBairro = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/^bairro (de |da |do )?/, '').replace(/^conj /, 'conjunto ');
  const taxaDo = async (u, l, endereco) => {
    const lista = J(l.taxas_bairro, []); if (!lista.length || !endereco) return l.taxa;
    const e = await db.get('SELECT bairro FROM enderecos WHERE id=? AND usuario=?', [int(endereco), u.id]), n = normBairro(e?.bairro), x = lista.find(y => normBairro(y.b) === n);
    return x ? x.v : l.taxa;
  };
  async function cotar(u, b) {
    const l = await db.get("SELECT * FROM lojas WHERE id=? AND status='ativa'", [int(b.loja)]) || nao(404, 'Loja não encontrada.');
    const pedidos = Array.isArray(b.itens) ? b.itens : []; if (!pedidos.length || pedidos.length > 60) nao(400, 'Seu carrinho está vazio.');
    let sub = 0, custo = 0;
    const linhas = []; for (const x of pedidos) {
      const i = await db.get('SELECT * FROM itens WHERE id=? AND loja=? AND ativo=1 AND excluido=0', [int(x.id), l.id]) || nao(409, `Um item do carrinho ficou indisponível${x.nome ? ': ' + txt(x.nome, 60) : ''}. Remova para continuar.`);
      const sel = Array.isArray(x.sel) ? x.sel : [], ops = []; let unit = i.preco, cu = i.custo;
      J(i.grupos, []).forEach((g, gi) => {
        const m = [...new Set((Array.isArray(sel[gi]) ? sel[gi] : []).map(Number))].filter(k => g.ops[k]);
        if (m.length < g.min || m.length > g.max) nao(409, `Em "${i.nome}", revise a escolha de "${g.nome}".`);
        m.forEach(k => { const o = g.ops[k]; ops.push(o.nome); unit += o.preco; if (cu !== null) cu = o.custo == null && o.preco > 0 ? null : cu + (o.custo || 0); });
      });
      const qtd = int(x.qtd, 1, 99); sub += unit * qtd; custo = custo === null || cu === null ? null : custo + cu * qtd;
      linhas.push({ item: i.id, nome: i.nome, qtd, unit, custo: cu, ops, sel, obs: txt(x.obs, 200) });
    }
    const tipo = b.tipo === 'retirada' ? 'retirada' : 'entrega'; if (!l[tipo]) nao(400, tipo === 'entrega' ? 'Esta loja só atende retirada.' : 'Esta loja não faz retirada.');
    const taxa = tipo === 'retirada' || (l.gratis_acima !== null && sub >= l.gratis_acima) ? 0 : await taxaDo(u, l, b.endereco);
    let desc_loja = 0, desc_plat = 0, descItens = 0, cupom = null, cupomErro = null; const cod = txt(b.cupom, 30).toUpperCase();
    if (cod) {
      const c = await db.get('SELECT * FROM cupons WHERE codigo=? AND ativo=1 AND (loja=? OR loja IS NULL) ORDER BY loja IS NULL', [cod, l.id]), real = v => 'R$ ' + (v / 100).toFixed(2).replace('.', ',');
      const usos = async (q, ...a) => (await db.get(`SELECT COUNT(*) n FROM pedidos WHERE status<>'cancelado' AND ${q}`, a)).n;
      cupomErro = !c ? 'Cupom não encontrado.' : c.fim && c.fim < agora() ? 'Cupom vencido.' : sub < c.minimo ? `Cupom válido a partir de ${real(c.minimo)}.`
        : c.limite && await usos('cupom=?', c.id) >= c.limite ? 'Cupom esgotado.' : c.por_usuario && await usos('cupom=? AND usuario=?', c.id, u.id) >= c.por_usuario ? 'Você já usou este cupom.'
        : c.primeiro && await usos('usuario=?', u.id) ? 'Cupom só para o primeiro pedido.' : c.tipo === 'frete' && !taxa ? 'Este pedido já está sem taxa de entrega.' : null;
      if (!cupomErro) {
        let d = c.tipo === 'pct' ? Math.floor(sub * c.valor / 100) : c.tipo === 'valor' ? c.valor : taxa; if (c.teto) d = Math.min(d, c.teto);
        if (c.tipo !== 'frete') { d = Math.min(d, sub); descItens = d; }
        if (c.loja) desc_loja = d; else desc_plat = d; cupom = c;
      }
    }
    // Loja de pontos: troca uma recompensa por pedido; o desconto é pago pelo Faminto
    const c = await cfg(), R_ = c.recompensas, freteCupom = cupom?.tipo === 'frete' ? desc_loja + desc_plat : 0;
    const recompensas = [
      { id: 'frete', nome: 'Frete grátis', pts: R_.frete.pts, valor: Math.max(0, taxa - freteCupom) },
      { id: 'desconto', nome: `${R_.desconto.pct}% de desconto`, pts: R_.desconto.pts, valor: Math.floor((sub - descItens) * R_.desconto.pct / 100) },
    ].map(x => ({ ...x, ok: u.pontos >= x.pts && x.valor > 0 }));
    const premio = recompensas.find(x => x.id === b.resgate && x.ok);
    const pts_usados = premio ? premio.pts : 0, desc_pontos = premio ? premio.valor : 0, descPontosItens = premio?.id === 'desconto' ? desc_pontos : 0;
    const total = sub + taxa - desc_loja - desc_plat - desc_pontos, fx = await planoDe(l.id, mesDe(agora()));
    // Cupom de frete da loja reduz a taxa, não o valor dos itens
    const baseCom = sub - (cupom?.loja && cupom.tipo !== 'frete' ? desc_loja : 0);
    return { l, linhas, sub, taxa, desc_loja, desc_plat, desc_pontos, pts_usados, recompensas, resgate: premio?.id || null, saldo: u.pontos, total, custo, cupom, cupomErro, tipo, com_pct: fx.pct,
      comissao: Math.round(baseCom * fx.pct / 100), pts_ganhos: Math.floor((sub - descItens - descPontosItens) / 100 * c.pontos_por_real * (await nivelDe(u.id)).mult), falta: Math.max(0, l.minimo - sub) };
  }
  rota('POST', '/cotar', 1, async ({ u, b }) => { const { l, cupom, custo, comissao, com_pct, linhas, ...r } = await cotar(u, b); return { ...r, linhas: linhas.map(({ custo, ...x }) => x), aberta: lojaAberta(l, agora()), entrega: l.entrega, retirada: l.retirada, tem_pix: !!l.pix_chave, tmin: l.tmin, tmax: l.tmax }; });
  rota('POST', '/pedidos', 1, async ({ u, b }) => await db.tx(async () => {
    await freio('ped' + u.id, 20, 600);
    const q = await cotar(u, b); if (!lojaAberta(q.l, agora())) nao(409, 'A loja está fechada agora.');
    if (q.falta) nao(400, 'O pedido ainda não atingiu o valor mínimo da loja.'); if (q.cupomErro) nao(409, q.cupomErro);
    if (b.total !== undefined && int(b.total) !== q.total) nao(409, 'Os preços mudaram. Confira o novo total e confirme de novo.');
    const pag = PAGS.includes(b.pag) ? b.pag : nao(400, 'Escolha a forma de pagamento.'); if (pag === 'pix' && !q.l.pix_chave) nao(400, 'Esta loja ainda não aceita Pix.');
    let end = null; if (q.tipo === 'entrega') { end = await db.get('SELECT apelido,rua,numero,bairro,cidade,compl,ref FROM enderecos WHERE id=? AND usuario=?', [int(b.endereco), u.id]) || nao(400, 'Escolha o endereço de entrega.'); }
    const troco = pag === 'dinheiro' ? intOu(b.troco) : null; if (troco && troco < q.total) nao(400, 'O troco precisa ser para um valor maior que o total.');
    const t = agora();
    const ped = await db.get('INSERT INTO pedidos(usuario,loja,status,tipo,nome,tel,endereco,sub,taxa,desc_loja,desc_plat,desc_pontos,total,cupom,cupom_cod,pts_usados,pts_ganhos,com_pct,comissao,custo,pag,troco,obs,historico,criado) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING *',
      [u.id, q.l.id, 'novo', q.tipo, u.nome, u.tel, JSON.stringify(end), q.sub, q.taxa, q.desc_loja, q.desc_plat, q.desc_pontos, q.total, q.cupom?.id ?? null, q.cupom?.codigo ?? null, q.pts_usados, q.pts_ganhos, q.com_pct, q.comissao, q.custo, pag, troco, txt(b.obs, 300), JSON.stringify([['novo', t]]), t]);
    for (const i of q.linhas) await db.run('INSERT INTO pedido_itens(pedido,item,nome,qtd,unit,custo,ops,sel,obs) VALUES(?,?,?,?,?,?,?,?,?)', [ped.id, i.item, i.nome, i.qtd, i.unit, i.custo, JSON.stringify(i.ops), JSON.stringify(i.sel), i.obs]);
    await pontua(u.id, -q.pts_usados, 'Usados no pedido', ped.id);
    await noticiar(ped, 'novo');
    pendentes.push({ usuario: q.l.dono, titulo: 'Novo pedido', corpo: `Pedido #${ped.id} em ${q.l.nome}. Toque para aceitar.`, tag: 'loja-' + ped.id, ir: './?pedidosLoja=' + q.l.id });
    return await verPedido(ped, 'cliente');
  }));
  rota('GET', '/pedidos', 1, async ({ u }) => Promise.all((await db.all('SELECT * FROM pedidos WHERE usuario=? ORDER BY criado DESC LIMIT 200', [u.id])).map(p => verPedido(p, 'cliente'))));
  const meuPed = async (u, id) => await db.get('SELECT * FROM pedidos WHERE id=? AND usuario=?', [id, u.id]) || nao(404, 'Pedido não encontrado.');
  const pedLoja = async (u, id) => { const p = await db.get('SELECT * FROM pedidos WHERE id=?', [id]) || nao(404, 'Pedido não encontrado.'); await minhaLoja(u, p.loja); return p; };
  rota('GET', '/pedidos-ativos', 1, async ({ u }) => await db.all("SELECT p.id,p.status,p.tipo,l.nome loja_nome FROM pedidos p JOIN lojas l ON l.id=p.loja WHERE p.usuario=? AND p.status IN('novo','preparo','saiu') ORDER BY p.criado DESC", [u.id]));
  rota('GET', '/pedidos/:id', 1, async ({ u, p }) => await verPedido(await meuPed(u, p.id), 'cliente'));
  // ---------- notificações ----------
  const pendentes = []; // saem só depois que o pedido é gravado
  async function noticiar(p, para) {
    const loja = (await db.get('SELECT nome FROM lojas WHERE id=?', [p.loja]))?.nome || 'A loja';
    const [titulo, corpo] = {
      novo: ['Pedido feito', `${loja} recebeu o seu pedido #${p.id}.`],
      preparo: ['Pedido aceito', `${loja} está preparando o pedido #${p.id}.`],
      saiu: p.tipo === 'retirada' ? ['Pronto para retirar', `O pedido #${p.id} está esperando você em ${loja}.`] : ['Pedido em trânsito', `O pedido #${p.id} saiu para entrega.`],
      entregue: ['Pedido finalizado', `O pedido #${p.id} foi concluído. Que tal avaliar?`],
      cancelado: ['Pedido cancelado', `O pedido #${p.id} foi cancelado.`],
    }[para];
    pendentes.push({ usuario: p.usuario, titulo, corpo, tag: 'pedido-' + p.id, ir: './?pedido=' + p.id });
  }
  // só aceitamos endereços dos serviços de notificação dos navegadores
  const PUSH = /^https:\/\/(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)\//;
  const chaves = async () => {
    let k = await db.get('SELECT publica,privada FROM push_chaves WHERE id=1');
    if (!k) { const n = env.push.gerar(); await db.run('INSERT INTO push_chaves(id,publica,privada) VALUES(1,?,?) ON CONFLICT(id) DO NOTHING', [n.publicKey, n.privateKey]); k = await db.get('SELECT publica,privada FROM push_chaves WHERE id=1'); }
    return k;
  };
  rota('GET', '/push/chave', 0, async () => ({ chave: (await chaves()).publica }));
  rota('POST', '/push', 1, async ({ u, b }) => {
    const e = String(b.endpoint || ''), p = String(b.keys?.p256dh || ''), s = String(b.keys?.auth || '');
    if (e.length > 1000 || !PUSH.test(e) || !/^[\w=+/-]{80,100}$/.test(p) || !/^[\w=+/-]{16,40}$/.test(s)) nao(400, 'Este aparelho não pôde ser cadastrado para avisos.');
    await db.run('INSERT INTO push_inscricoes(endpoint,usuario,p256dh,auth,criado) VALUES(?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET usuario=excluded.usuario, p256dh=excluded.p256dh, auth=excluded.auth, criado=excluded.criado', [e, u.id, p, s, agora()]);
    await db.run('DELETE FROM push_inscricoes WHERE usuario=? AND endpoint NOT IN(SELECT endpoint FROM push_inscricoes WHERE usuario=? ORDER BY criado DESC LIMIT 8)', [u.id, u.id]);
    return {};
  });
  rota('POST', '/push/sair', 1, async ({ u, b }) => { await db.run('DELETE FROM push_inscricoes WHERE endpoint=? AND usuario=?', [String(b.endpoint || ''), u.id]); return {}; });
  async function envios() {
    if (!pendentes.length) return [];
    const k = await chaves(), lista = [];
    for (const { usuario, ...dados } of pendentes.splice(0)) for (const i of await db.all('SELECT endpoint,p256dh,auth FROM push_inscricoes WHERE usuario=?', [usuario]))
      lista.push({ inscricao: { endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } }, chaves: k, dados });
    return lista;
  }

  async function mudar(p, para, motivo) {
    const h = J(p.historico, []); h.push([para, agora()]);
    await db.run('UPDATE pedidos SET status=?,historico=?,motivo=? WHERE id=?', [para, JSON.stringify(h), motivo || null, p.id]);
    if (para === 'entregue') { await db.run('UPDATE pedidos SET pago=1 WHERE id=?', [p.id]); await pontua(p.usuario, p.pts_ganhos, 'Ganhos no pedido', p.id); }
    if (para === 'cancelado') await pontua(p.usuario, p.pts_usados, 'Devolvidos (pedido cancelado)', p.id);
    await noticiar(p, para);
  }
  rota('POST', '/pedidos/:id/cancelar', 1, async ({ u, p }) => await db.tx(async () => { const x = await meuPed(u, p.id); if (x.status !== 'novo') nao(409, 'A loja já aceitou. Fale com ela pelo chat do pedido.'); await mudar(x, 'cancelado', 'Cancelado pelo cliente'); return await verPedido(await meuPed(u, p.id), 'cliente'); }));
  rota('POST', '/pedidos/:id/avaliar', 1, async ({ u, p, b }) => {
    const x = await meuPed(u, p.id); if (x.status !== 'entregue') nao(400, 'Avalie depois de receber o pedido.');
    if (await db.get('SELECT 1 x FROM avaliacoes WHERE pedido=?', [x.id])) nao(409, 'Você já avaliou este pedido.');
    await db.run('INSERT INTO avaliacoes(pedido,usuario,loja,nota,nota_pedido,nota_entrega,texto,criado) VALUES(?,?,?,?,?,?,?,?)', [x.id, u.id, x.loja, int(b.nota, 1, 5), int(b.nota_pedido, 1, 5), int(b.nota_entrega, 1, 5), txt(b.texto, 500), agora()]); return await verPedido(x, 'cliente');
  });
  const falar = async (x, de, b) => { const id = x.id; if (!['preparo', 'saiu'].includes(x.status)) nao(409, x.status === 'novo' ? 'O chat abre quando a loja confirmar o pedido.' : 'Este pedido foi encerrado. O chat está fechado.'); await freio('msg' + id, 60, 600); await db.run('INSERT INTO mensagens(pedido,de,texto,criado) VALUES(?,?,?,?)', [id, de, obrig(b.texto, 'mensagem', 500), agora()]); };
  rota('POST', '/pedidos/:id/mensagem', 1, async ({ u, p, b }) => { const x = await meuPed(u, p.id); await falar(x, 'cliente', b); return await verPedido(x, 'cliente'); });

  // ---------- lojista ----------
  const camposLoja = b => {
    const h = Array.from({ length: 7 }, (_, i) => { const x = b.horarios?.[i], ok = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s || ''); return x && ok(x.a) && ok(x.f) ? { a: x.a, f: x.f } : null; });
    if (!b.entrega && !b.retirada) nao(400, 'Ative entrega, retirada ou as duas.');
    const tmin = int(b.tmin, 0, 600);
    return { nome: obrig(b.nome, 'nome da loja', 60), descr: txt(b.descr, 300), cat: CATEGORIAS.includes(b.cat) ? b.cat : 'Outros', logo: foto(b.logo), capa: foto(b.capa), tel: txt(b.tel, 20), endereco: txt(b.endereco, 200),
      taxa: int(b.taxa), gratis_acima: intOu(b.gratis_acima), minimo: int(b.minimo), tmin, tmax: int(b.tmax, tmin, 600), entrega: bool(b.entrega), retirada: bool(b.retirada), horarios: JSON.stringify(h),
      pix_chave: txt(b.pix_chave, 77) || null, pix_nome: txt(b.pix_nome, 25) || null, pix_cidade: txt(b.pix_cidade, 15) || null,
      ...(Array.isArray(b.taxas_bairro) ? { taxas_bairro: JSON.stringify(b.taxas_bairro.slice(0, 80).map(x => ({ b: txt(x?.b, 60), v: int(x?.v) })).filter(x => x.b)) } : {}) };
  };
  rota('POST', '/minhas-lojas', 1, async ({ u, b }) => {
    if ((await db.get('SELECT COUNT(*) n FROM lojas WHERE dono=?', [u.id])).n >= 10) nao(400, 'Limite de 10 lojas por conta.');
    const c = camposLoja(b), k = Object.keys(c);
    const l = await db.get(`INSERT INTO lojas(${k},dono,criado) VALUES(${k.map(() => '?')},?,?) RETURNING id`, [...Object.values(c), u.id, agora()]); return { id: l.id, eu: await eu(u) };
  });
  rota('GET', '/loja/:id', 1, async ({ u, p }) => { const l = await minhaLoja(u, p.id); return { ...l, horarios: J(l.horarios, []), taxas_bairro: J(l.taxas_bairro, []), aberta: lojaAberta(l, agora()), plano: await planoDaLoja(l.id),
    itens: (await db.all('SELECT * FROM itens WHERE loja=? AND excluido=0 ORDER BY secao,id', [l.id])).map(i => pubItem(i, true)), categorias: CATEGORIAS, acerto: await acerto(l.id),
    cupons: await db.all("SELECT c.*,(SELECT COUNT(*) FROM pedidos p WHERE p.cupom=c.id AND p.status<>'cancelado') usos FROM cupons c WHERE loja=? ORDER BY id DESC", [l.id]),
    avaliacoes: await db.all('SELECT a.*,u.nome FROM avaliacoes a JOIN usuarios u ON u.id=a.usuario WHERE a.loja=? ORDER BY a.criado DESC LIMIT 100', [l.id]) }; });
  rota('PUT', '/loja/:id', 1, async ({ u, p, b }) => { const l = await minhaLoja(u, p.id), c = camposLoja(b); await db.run(`UPDATE lojas SET ${Object.keys(c).map(k => k + '=?')} WHERE id=?`, [...Object.values(c), l.id]); return {}; });
  // a troca de plano vale a partir do mês seguinte
  rota('POST', '/loja/:id/plano', 1, async ({ u, p, b }) => { const l = await minhaLoja(u, p.id); if (!['mensal', 'comissao'].includes(b.plano)) nao(400, 'Escolha um plano.');
    await db.run('INSERT INTO planos(loja,mes,plano) VALUES(?,?,?) ON CONFLICT(loja,mes) DO UPDATE SET plano=excluded.plano', [l.id, maisMes(mesDe(agora())), b.plano]); return {}; });
  rota('POST', '/loja/:id/pausar', 1, async ({ u, p }) => { const l = await minhaLoja(u, p.id); await db.run('UPDATE lojas SET pausada=1-pausada WHERE id=?', [l.id]); return {}; });
  rota('POST', '/loja/:id/itens', 1, async ({ u, p, b }) => {
    const l = await minhaLoja(u, p.id);
    const grupos = (Array.isArray(b.grupos) ? b.grupos : []).slice(0, 15).map(g => { const ops = (g.ops || []).slice(0, 40).map(o => ({ nome: txt(o.nome, 60), preco: int(o.preco), custo: intOu(o.custo) })).filter(o => o.nome);
      const max = int(g.max, 1, Math.max(1, ops.length)); return { nome: txt(g.nome, 60) || 'Opções', min: int(g.min, 0, max), max, ops }; }).filter(g => g.ops.length);
    const preco = int(b.preco); if (preco < 1) nao(400, 'Informe o preço de venda.'); const de = intOu(b.preco_de);
    const v = [txt(b.secao, 40) || 'Cardápio', obrig(b.nome, 'nome do item', 80), txt(b.descr, 500), int(b.serve, 1, 50), preco, de && de > preco ? de : null, intOu(b.custo), foto(b.foto), JSON.stringify(grupos), bool(b.ativo)];
    if (b.id) await db.run('UPDATE itens SET secao=?,nome=?,descr=?,serve=?,preco=?,preco_de=?,custo=?,foto=?,grupos=?,ativo=? WHERE id=? AND loja=?', [...v, int(b.id), l.id]);
    else await db.run('INSERT INTO itens(secao,nome,descr,serve,preco,preco_de,custo,foto,grupos,ativo,loja) VALUES(?,?,?,?,?,?,?,?,?,?,?)', [...v, l.id]);
    return {};
  });
  rota('POST', '/loja/:id/itens/:item/ativo', 1, async ({ u, p }) => { await db.run('UPDATE itens SET ativo=1-ativo WHERE id=? AND loja=?', [p.item, (await minhaLoja(u, p.id)).id]); return {}; });
  rota('DELETE', '/loja/:id/itens/:item', 1, async ({ u, p }) => { await db.run('UPDATE itens SET excluido=1 WHERE id=? AND loja=?', [p.item, (await minhaLoja(u, p.id)).id]); return {}; });
  const salvarCupom = async (loja, b) => {
    const cod = obrig(b.codigo, 'código', 20).toUpperCase().replace(/\s/g, ''), tipo = ['pct', 'valor', 'frete'].includes(b.tipo) ? b.tipo : 'pct', valor = tipo === 'pct' ? int(b.valor, 1, 100) : int(b.valor);
    if (tipo === 'valor' && !valor) nao(400, 'Informe o valor do desconto.');
    if (await db.get('SELECT 1 x FROM cupons WHERE codigo=? AND COALESCE(loja,0)=?', [cod, loja || 0])) nao(409, 'Já existe um cupom com esse código.');
    const d = tipo === 'pct' ? `${valor}% de desconto` : tipo === 'valor' ? `R$ ${(valor / 100).toFixed(2).replace('.', ',')} de desconto` : 'Entrega grátis';
    const fim = /^\d{4}-\d{2}-\d{2}$/.test(b.fim || '') ? Date.parse(b.fim + 'T00:00:00Z') - FUSO + DIA : null;
    await db.run('INSERT INTO cupons(loja,codigo,descr,tipo,valor,teto,minimo,limite,por_usuario,primeiro,fim) VALUES(?,?,?,?,?,?,?,?,?,?,?)', [loja, cod, d, tipo, valor, intOu(b.teto) || null, int(b.minimo), intOu(b.limite) || null, int(b.por_usuario ?? 1, 0, 999), bool(b.primeiro), fim]);
    return {};
  };
  rota('POST', '/loja/:id/cupons', 1, async ({ u, p, b }) => await salvarCupom((await minhaLoja(u, p.id)).id, b));
  rota('POST', '/loja/:id/cupons/:c/ativo', 1, async ({ u, p }) => { await db.run('UPDATE cupons SET ativo=1-ativo WHERE id=? AND loja=?', [p.c, (await minhaLoja(u, p.id)).id]); return {}; });
  rota('POST', '/loja/:id/responder/:ped', 1, async ({ u, p, b }) => { await db.run('UPDATE avaliacoes SET resposta=? WHERE pedido=? AND loja=?', [obrig(b.texto, 'resposta', 500), p.ped, (await minhaLoja(u, p.id)).id]); return {}; });
  rota('GET', '/loja/:id/pedidos', 1, async ({ u, p }) => Promise.all((await db.all("SELECT * FROM pedidos WHERE loja=? AND (status NOT IN('entregue','cancelado') OR criado>?) ORDER BY criado DESC", [(await minhaLoja(u, p.id)).id, agora() - DIA])).map(x => verPedido(x, 'loja'))));
  rota('POST', '/loja-pedidos/:id/status', 1, async ({ u, p, b }) => await db.tx(async () => {
    const x = await pedLoja(u, p.id), prox = { novo: 'preparo', preparo: 'saiu', saiu: 'entregue' };
    if (b.para === 'cancelado') { if (['entregue', 'cancelado'].includes(x.status)) nao(409, 'Este pedido já foi encerrado.'); await mudar(x, 'cancelado', obrig(b.motivo, 'motivo do cancelamento', 200)); }
    else { if (prox[x.status] !== b.para) nao(409, 'O pedido mudou de status. Atualize a tela.'); await mudar(x, b.para); }
    return {};
  }));
  rota('POST', '/loja-pedidos/:id/pago', 1, async ({ u, p }) => { const x = await pedLoja(u, p.id); await db.run('UPDATE pedidos SET pago=1 WHERE id=?', [x.id]); return {}; });
  // mensagens do outro lado nos pedidos com chat aberto (como cliente e como loja)
  rota('GET', '/avisos', 1, async ({ u }) => {
    const ativos = "p.status IN('preparo','saiu')", msgs = async (id, de) => await db.all('SELECT id,texto FROM mensagens WHERE pedido=? AND de=? ORDER BY id', [id, de]);
    const cli = await Promise.all((await db.all(`SELECT p.id,l.nome com FROM pedidos p JOIN lojas l ON l.id=p.loja WHERE p.usuario=? AND ${ativos} ORDER BY p.id DESC`, [u.id])).map(async x => ({ pedido: x.id, como: 'cliente', com: x.com, msgs: await msgs(x.id, 'loja') })));
    const loja = await Promise.all((await db.all(`SELECT p.id,p.nome com FROM pedidos p JOIN lojas l ON l.id=p.loja WHERE l.dono=? AND ${ativos} ORDER BY p.id DESC`, [u.id])).map(async x => ({ pedido: x.id, como: 'loja', com: x.com, msgs: await msgs(x.id, 'cliente') })));
    return [...cli, ...loja.filter(c => c.msgs.length)]; });
  rota('GET', '/loja-pedidos/:id', 1, async ({ u, p }) => await verPedido(await pedLoja(u, p.id), 'loja'));
  rota('POST', '/loja-pedidos/:id/mensagem', 1, async ({ u, p, b }) => { await falar(await pedLoja(u, p.id), 'loja', b); return {}; });

  // ---------- salão: mesas, garçom e cozinha ----------
  // atende quem é o lojista, o dono do Faminto ou um garçom cadastrado na loja
  const noSalao = async (u, id) => {
    const l = await db.get('SELECT * FROM lojas WHERE id=?', [int(id)]), gerente = !!l && (l.dono === u.id || !!u.admin);
    if (!l || (!gerente && !await db.get('SELECT 1 x FROM garcons WHERE loja=? AND usuario=?', [l.id, u.id]))) nao(404, 'Loja não encontrada.');
    if (l.status !== 'ativa' && !gerente) nao(403, 'Esta loja não está no ar.');
    return { l, gerente };
  };
  const numMesa = (l, n) => { const m = int(n); if (m < 1 || m > (l.mesas || 0)) nao(400, 'Mesa inválida.'); return m; };
  const comandaDe = (l, mesa) => db.get("SELECT * FROM comandas WHERE loja=? AND mesa=? AND status='aberta'", [l.id, mesa]);
  rota('GET', '/salao/:id', 1, async ({ u, p }) => {
    const { l, gerente } = await noSalao(u, p.id);
    const abertas = await db.all("SELECT * FROM comandas WHERE loja=? AND status='aberta'", [l.id]);
    const comandas = await Promise.all(abertas.map(async c => {
      const rs = (await db.all('SELECT r.*,u.nome garcom_nome FROM rodadas r JOIN usuarios u ON u.id=r.garcom WHERE r.comanda=? ORDER BY r.id', [c.id])).map(r => ({ id: r.id, status: r.status, total: r.total, criado: r.criado, garcom: String(r.garcom_nome).split(' ')[0], itens: J(r.itens, []) }));
      const total = rs.filter(r => r.status !== 'cancelada').reduce((s, r) => s + r.total, 0);
      return { id: c.id, mesa: c.mesa, criado: c.criado, total, rodadas: rs, pix: l.pix_chave && total ? pixCopiaCola({ chave: l.pix_chave, nome: l.pix_nome || l.nome, cidade: l.pix_cidade, centavos: total, txid: 'MESA' + c.id }) : null };
    }));
    return { loja: { id: l.id, nome: l.nome, mesas: l.mesas || 0 }, gerente, comandas,
      itens: (await db.all('SELECT * FROM itens WHERE loja=? AND ativo=1 AND excluido=0 ORDER BY secao,id', [l.id])).map(i => pubItem(i)) };
  });
  rota('POST', '/salao/:id/pedir', 1, async ({ u, p, b }) => await db.tx(async () => {
    const { l } = await noSalao(u, p.id), mesa = numMesa(l, b.mesa);
    await freio('rod' + u.id, 120, 600);
    const pedidos = Array.isArray(b.itens) ? b.itens.slice(0, 40) : []; if (!pedidos.length) nao(400, 'Escolha pelo menos um item.');
    const linhas = [];
    for (const x of pedidos) {
      const i = await db.get('SELECT * FROM itens WHERE id=? AND loja=? AND ativo=1 AND excluido=0', [int(x.id), l.id]) || nao(409, 'Um item saiu do cardápio. Atualize a tela.');
      let unit = i.preco; const ops = [];
      J(i.grupos, []).forEach((g, k) => {
        const sel = [...new Set(Array.isArray(x.sel?.[k]) ? x.sel[k] : [])];
        if (sel.length < g.min || sel.length > g.max) nao(400, `Confira as opções de ${i.nome}: ${g.nome}.`);
        for (const o of sel) { const op = g.ops[int(o)] || nao(400, 'Opção inválida.'); unit += op.preco; ops.push(op.nome); }
      });
      linhas.push({ nome: i.nome, qtd: int(x.qtd, 1, 99), unit, ops, obs: txt(x.obs, 200) });
    }
    let c = await comandaDe(l, mesa);
    if (!c) c = await db.get("INSERT INTO comandas(loja,mesa,status,criado) VALUES(?,?,'aberta',?) RETURNING *", [l.id, mesa, agora()]);
    const r = await db.get("INSERT INTO rodadas(comanda,loja,garcom,itens,total,status,criado) VALUES(?,?,?,?,?,'cozinha',?) RETURNING id", [c.id, l.id, u.id, JSON.stringify(linhas), linhas.reduce((s, x) => s + x.unit * x.qtd, 0), agora()]);
    if (l.dono !== u.id) pendentes.push({ usuario: l.dono, titulo: 'Cozinha: mesa ' + mesa, corpo: linhas.map(x => `${x.qtd}× ${x.nome}`).join(', ').slice(0, 150), tag: 'rodada-' + r.id, ir: './?salao=' + l.id + '&aba=cozinha' });
    return { rodada: r.id };
  }));
  rota('POST', '/salao/:id/rodada/:r', 1, async ({ u, p, b }) => await db.tx(async () => {
    const { l, gerente } = await noSalao(u, p.id);
    const r = await db.get("SELECT r.*,c.mesa,c.status cstatus FROM rodadas r JOIN comandas c ON c.id=r.comanda WHERE r.id=? AND r.loja=?", [int(p.r), l.id]) || nao(404, 'Pedido não encontrado.');
    const pode = { pronto: ['cozinha'], entregue: ['pronto'], cancelada: gerente ? ['cozinha', 'pronto', 'entregue'] : ['cozinha'] }[b.status];
    if (r.cstatus !== 'aberta' || !pode?.includes(r.status)) nao(409, b.status === 'cancelada' ? 'Só o responsável pela loja pode cancelar depois de pronto.' : 'Este pedido mudou. Atualize a tela.');
    await db.run('UPDATE rodadas SET status=? WHERE id=?', [b.status, r.id]);
    if (b.status === 'pronto' && r.garcom !== u.id) pendentes.push({ usuario: r.garcom, titulo: `Mesa ${r.mesa}: pedido pronto`, corpo: 'Pode buscar na cozinha.', tag: 'rodada-' + r.id, ir: './?salao=' + l.id });
    return {};
  }));
  rota('POST', '/salao/:id/fechar', 1, async ({ u, p, b }) => await db.tx(async () => {
    const { l, gerente } = await noSalao(u, p.id), c = await comandaDe(l, numMesa(l, b.mesa)) || nao(409, 'Esta mesa já foi fechada.');
    const rs = await db.all("SELECT total,status FROM rodadas WHERE comanda=? AND status<>'cancelada'", [c.id]), total = rs.reduce((s, r) => s + r.total, 0);
    if (rs.some(r => r.status === 'cozinha')) nao(409, 'Ainda há pedido na cozinha.');
    if (!rs.length) { await db.run("UPDATE comandas SET status='cancelada',total=0,fechado=?,fechado_por=? WHERE id=?", [agora(), u.id, c.id]); return {}; }
    if (b.total !== undefined && int(b.total) !== total) nao(409, 'A conta mudou. Confira o novo total.');
    const pag = PAGS.includes(b.pag) ? b.pag : nao(400, 'Escolha como o cliente pagou.');
    await db.run("UPDATE comandas SET status='fechada',total=?,pag=?,fechado=?,fechado_por=? WHERE id=?", [total, pag, agora(), u.id, c.id]);
    return {};
  }));
  rota('PUT', '/loja/:id/mesas', 1, async ({ u, p, b }) => {
    const l = await minhaLoja(u, p.id), n = int(b.mesas, 0, 200);
    if (await db.get("SELECT 1 x FROM comandas WHERE loja=? AND status='aberta' AND mesa>?", [l.id, n])) nao(409, 'Feche as mesas abertas antes de diminuir.');
    await db.run('UPDATE lojas SET mesas=? WHERE id=?', [n, l.id]); return {};
  });
  rota('GET', '/loja/:id/garcons', 1, async ({ u, p }) => await db.all('SELECT u.id,u.nome,u.email FROM garcons g JOIN usuarios u ON u.id=g.usuario WHERE g.loja=? ORDER BY u.nome', [(await minhaLoja(u, p.id)).id]));
  rota('POST', '/loja/:id/garcons', 1, async ({ u, p, b }) => {
    const l = await minhaLoja(u, p.id); await freio('gar' + u.id, 30, 3600);
    const g = await db.get("SELECT id FROM usuarios WHERE email=? AND senha<>'x'", [txt(b.email, 120).toLowerCase()]) || nao(404, 'Não achei conta com esse e-mail. O garçom precisa criar a conta no app primeiro.');
    await db.run('INSERT INTO garcons(loja,usuario) VALUES(?,?) ON CONFLICT(loja,usuario) DO NOTHING', [l.id, g.id]); return {};
  });
  rota('DELETE', '/loja/:id/garcons/:g', 1, async ({ u, p }) => { await db.run('DELETE FROM garcons WHERE loja=? AND usuario=?', [(await minhaLoja(u, p.id)).id, int(p.g)]); return {}; });

  // ---------- WhatsApp ----------
  rota('GET', '/loja/:id/whats', 1, async ({ u, p }) => {
    const l = await minhaLoja(u, p.id);
    const conversas = (await db.all('SELECT * FROM whats_conversas WHERE loja=? ORDER BY ultima DESC LIMIT 30', [l.id])).map(c => ({ id: c.id, nome: c.nome, fone: c.fone, ultima: c.ultima, humano: c.pausada_ate > agora(), msgs: J(c.msgs, []).slice(-15).map(({ id, ...m }) => m) }));
    return { whats: l.whats || l.tel || '', ia: !!l.whats_ia, conectado: !!(l.whats_id && env.whats?.token), servidor: !!(env.whats?.token && env.whats?.segredo), numero_id: u.admin ? l.whats_id : undefined, conversas };
  });
  rota('PUT', '/loja/:id/whats', 1, async ({ u, p, b }) => {
    const l = await minhaLoja(u, p.id), n = txt(b.whats, 20).replace(/\D/g, '');
    if (n && (n.length < 10 || n.length > 13)) nao(400, 'Confira o número: DDD e telefone.');
    // só o dono do Faminto liga um número da Meta a uma loja
    let id = l.whats_id;
    if (u.admin && b.numero_id !== undefined) { id = txt(b.numero_id, 30).replace(/\D/g, '') || null; if (id && await db.get('SELECT 1 x FROM lojas WHERE whats_id=? AND id<>?', [id, l.id])) nao(409, 'Este número já está em outra loja.'); }
    await db.run('UPDATE lojas SET whats=?,whats_ia=?,whats_id=? WHERE id=?', [n || null, b.ia ? 1 : 0, id, l.id]); return {};
  });
  const conversaDe = async (u, p) => { const l = await minhaLoja(u, p.id), c = await db.get('SELECT * FROM whats_conversas WHERE id=? AND loja=?', [int(p.c), l.id]) || nao(404, 'Conversa não encontrada.'); return { l, c }; };
  rota('POST', '/loja/:id/whats/:c/responder', 1, async ({ u, p, b }) => {
    const { l, c } = await conversaDe(u, p), texto = txt(b.texto, 1000) || nao(400, 'Escreva a mensagem.');
    if (!l.whats_id || !env.whats?.token) nao(409, 'O número ainda não está conectado à API do WhatsApp.');
    if (agora() - (J(c.msgs, []).filter(m => m.de === 'cliente').at(-1)?.em || 0) > 864e5) nao(409, 'Passaram 24 horas da última mensagem do cliente; a Meta não permite resposta livre.');
    await freio('zap' + u.id, 60, 600);
    await db.run('UPDATE whats_conversas SET pausada_ate=? WHERE id=?', [agora() + 12 * 36e5, c.id]);
    await guardarResposta(db, c.id, texto, agora(), 'loja');
    return { _whats: { numero: l.whats_id, para: c.fone, texto } };
  });
  rota('POST', '/loja/:id/whats/:c/ia', 1, async ({ u, p }) => { const { c } = await conversaDe(u, p); await db.run('UPDATE whats_conversas SET pausada_ate=0 WHERE id=?', [c.id]); return {}; });

  // ---------- relatórios ----------
  // Lucro só entra em pedidos com custo cadastrado em todos os itens
  const SOMA = "COUNT(*) pedidos, COALESCE(SUM(sub),0) itens, COALESCE(SUM(taxa),0) taxas, COALESCE(SUM(desc_loja),0) descontos, COALESCE(SUM(sub+taxa-desc_loja),0) vendas, COALESCE(SUM(comissao),0) comissao, COALESCE(SUM(desc_plat+desc_pontos),0) bancado, COALESCE(SUM(custo),0) custo, COALESCE(SUM(CASE WHEN custo IS NOT NULL THEN sub-desc_loja-comissao-custo END),0) lucro, COALESCE(SUM(CASE WHEN custo IS NOT NULL THEN sub-desc_loja END),0) base_lucro, COALESCE(SUM(sub-desc_loja),0) base_total, COUNT(DISTINCT usuario) clientes";
  async function relatorio(loja, periodo, ref) {
    periodo = ['dia', 'semana', 'mes', 'ano'].includes(periodo) ? periodo : 'dia';
    const [a, b] = intervalo(periodo, ref, agora()), [a0, b0] = intervalo(periodo, ref, agora(), -1), W = (loja ? 'loja=? AND ' : '') + 'criado>=? AND criado<?', L = loja ? [loja] : [];
    const fmt = { dia: 'HH24', semana: 'YYYY-MM-DD', mes: 'YYYY-MM-DD', ano: 'YYYY-MM' }[periodo];
    const linhas = await db.all(`SELECT to_char(to_timestamp(criado/1000-10800) at time zone 'UTC','${fmt}') k,${SOMA} FROM pedidos WHERE ${W} AND status='entregue' GROUP BY k`, [...L, a, b]), m = Object.fromEntries(linhas.map(x => [x.k, x])), serie = [];
    const põe = (k, r) => serie.push({ r, vendas: m[k]?.vendas || 0, pedidos: m[k]?.pedidos || 0, lucro: m[k]?.lucro || 0 });
    if (periodo === 'dia') for (let h = 0; h < 24; h++) põe(String(h).padStart(2, '0'), h + 'h');
    else if (periodo === 'ano') { const y = new Date(a + FUSO).getUTCFullYear(); 'jan fev mar abr mai jun jul ago set out nov dez'.split(' ').forEach((r, i) => põe(`${y}-${String(i + 1).padStart(2, '0')}`, r)); }
    else for (let t = a; t < b; t += DIA) { const d = new Date(t + FUSO); põe(d.toISOString().slice(0, 10), periodo === 'semana' ? ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d.getUTCDay()] : String(d.getUTCDate())); }
    const salao = loja ? await db.get("SELECT COUNT(*) n, COALESCE(SUM(total),0) total FROM comandas WHERE loja=? AND status='fechada' AND fechado>=? AND fechado<?", [loja, a, b]) : null;
    return { salao, periodo, ini: a, fim: b, total: await db.get(`SELECT ${SOMA} FROM pedidos WHERE ${W} AND status='entregue'`, [...L, a, b]), antes: await db.get(`SELECT ${SOMA} FROM pedidos WHERE ${W} AND status='entregue'`, [...L, a0, b0]), serie,
      cancelados: (await db.get(`SELECT COUNT(*) n FROM pedidos WHERE ${W} AND status='cancelado'`, [...L, a, b])).n, andamento: (await db.get(`SELECT COUNT(*) n FROM pedidos WHERE ${W} AND status NOT IN('entregue','cancelado')`, [...L, a, b])).n,
      pags: await db.all(`SELECT pag,COUNT(*) n,SUM(total) v FROM pedidos WHERE ${W} AND status='entregue' GROUP BY pag ORDER BY v DESC`, [...L, a, b]),
      itens: loja ? await db.all(`SELECT pi.nome,SUM(pi.qtd) qtd,SUM(pi.qtd*pi.unit) receita,CASE WHEN COUNT(*)=COUNT(pi.custo) THEN SUM(pi.qtd*pi.custo) END custo FROM pedido_itens pi JOIN pedidos ON pedidos.id=pi.pedido WHERE ${W} AND status='entregue' GROUP BY pi.item,pi.nome ORDER BY receita DESC LIMIT 100`, [...L, a, b]) : [] };
  }
  rota('GET', '/loja/:id/relatorio/:per/:ref', 1, async ({ u, p }) => await relatorio((await minhaLoja(u, p.id)).id, p.per, p.ref));

  // ---------- dono do Faminto ----------
  rota('GET', '/dono', 2, async () => {
    const [a, b] = intervalo('mes', null, agora());
    return { config: await cfg(), clientes: (await db.get('SELECT COUNT(*) n FROM usuarios')).n, categorias: CATEGORIAS, cupons: await db.all("SELECT c.*,(SELECT COUNT(*) FROM pedidos p WHERE p.cupom=c.id AND p.status<>'cancelado') usos FROM cupons c WHERE loja IS NULL ORDER BY id DESC"),
      lojas: await Promise.all((await db.all("SELECT l.id,l.nome,l.cat,l.status,l.logo,l.tel,l.endereco,u.nome dono_nome,u.email FROM lojas l JOIN usuarios u ON u.id=l.dono ORDER BY l.status='pendente' DESC,l.nome")).map(async l => ({ ...l, plano: await planoDaLoja(l.id), acerto: await acerto(l.id), mes: await db.get(`SELECT ${SOMA} FROM pedidos WHERE loja=? AND criado>=? AND criado<? AND status='entregue'`, [l.id, a, b]) }))) };
  });
  rota('GET', '/dono/relatorio/:per/:ref', 2, async ({ p }) => {
    const r = await relatorio(null, p.per, p.ref);
    r.porLoja = await db.all(`SELECT loja id,(SELECT nome FROM lojas WHERE id=pedidos.loja) nome,${SOMA} FROM pedidos WHERE criado>=? AND criado<? AND status='entregue' GROUP BY loja ORDER BY vendas DESC`, [r.ini, r.fim]);
    return r; });
  rota('GET', '/dono/relatorio/:per/:ref/:loja', 2, async ({ p }) => await relatorio(int(p.loja), p.per, p.ref));
  rota('POST', '/dono/acertos/:id/:mes', 2, async ({ p }) => { const x = await acerto(int(p.id)); if (!x || x.mes !== p.mes || !x.fechado) nao(409, 'Esse mês ainda não pode ser baixado.'); await db.run('INSERT INTO acertos VALUES(?,?,?,?)', [int(p.id), x.mes, x.valor, agora()]); return {}; });
  rota('POST', '/dono/lojas/:id/:st', 2, async ({ p }) => { if (!['ativa', 'bloqueada'].includes(p.st)) nao(400, 'Status inválido.'); const l = await db.get('SELECT * FROM lojas WHERE id=?', [p.id]) || nao(404, 'Loja não encontrada.'), mes = mesDe(agora());
    await db.tx(async () => {
      if (p.st === 'bloqueada') return await db.run("UPDATE lojas SET status='bloqueada', bloqueada_desde=? WHERE id=?", [l.bloqueada_desde || mes, l.id]);
      // ao reativar, os meses parados (sem vendas) ficam quitados com valor zero
      if (l.bloqueada_desde) { const v = await vendidos(l.id); for (let m = maisMes(l.bloqueada_desde); m < mes; m = maisMes(m)) if (!v.has(m) && !await db.get('SELECT 1 x FROM acertos WHERE loja=? AND mes=?', [l.id, m])) await db.run('INSERT INTO acertos VALUES(?,?,?,?)', [l.id, m, 0, agora()]); }
      await db.run("UPDATE lojas SET status='ativa', bloqueada_desde=NULL, inicio=? WHERE id=?", [l.inicio || mes, l.id]);
    });
    return {}; });
  rota('POST', '/dono/cupons', 2, async ({ b }) => await salvarCupom(null, b));
  rota('POST', '/dono/cupons/:c/ativo', 2, async ({ p }) => { await db.run('UPDATE cupons SET ativo=1-ativo WHERE id=? AND loja IS NULL', [p.c]); return {}; });
  rota('PUT', '/dono/config', 2, async ({ b }) => {
    const num = (v, a, z) => { const n = Number(v); return Number.isFinite(n) && n >= a && n <= z ? n : nao(400, 'Revise os números informados.'); };
    const lista = (l, extra, a, z) => { if (!Array.isArray(l) || !l.length || l.length > 10) nao(400, 'Revise os níveis.'); const r = l.map(x => ({ nome: obrig(x.nome, 'nome do nível', 20), min: int(x.min), [extra]: num(x[extra], a, z) })).sort((x, y) => x.min - y.min); r[0].min = 0; return r; };
    const rc = b.recompensas || {}, c = { pontos_por_real: num(b.pontos_por_real, 0, 100), recompensas: { frete: { pts: int(num(rc.frete?.pts, 1, 1e7)) }, desconto: { pts: int(num(rc.desconto?.pts, 1, 1e7)), pct: num(rc.desconto?.pct, 1, 90) } }, niveis: lista(b.niveis, 'mult', 0, 10), planos: Object.fromEntries(['inicial', 'mensal', 'comissao'].map(k => [k, { mensal: int(b.planos?.[k]?.mensal), pct: num(b.planos?.[k]?.pct, 0, 50) }])), venc_dia: int(num(b.venc_dia, 1, 28)), venc_aviso: int(num(b.venc_aviso, 0, 31)) };
    await db.tx(async () => { for (const k in c) await db.run('INSERT INTO config VALUES(?,?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor', [k, JSON.stringify(c[k])]); }); return await cfg();
  });
  rota('POST', '/dono/senha', 2, async ({ b }) => {
    const u = await db.get('SELECT * FROM usuarios WHERE email=?', [txt(b.email, 120).toLowerCase()]) || nao(404, 'E-mail não encontrado.'); if (u.admin) nao(400, 'Troque a sua senha no perfil.');
    const nova = env.token().slice(0, 10); await db.run('UPDATE usuarios SET senha=? WHERE id=?', [env.hash(nova), u.id]); await db.run('DELETE FROM sessoes WHERE usuario=?', [u.id]); return { nova };
  });

  async function chamar(metodo, caminho, corpo, token, ip = '') {
    for (const r of rotas) {
      const m = r.metodo === metodo && r.re.exec(caminho); if (!m) continue;
      let u = null;
      if (r.nivel) {
        const s = token && await db.get('SELECT u.* FROM sessoes s JOIN usuarios u ON u.id=s.usuario WHERE s.hash=? AND s.expira>?', [env.sha(token), agora()]);
        u = s || nao(401, 'Entre na sua conta para continuar.'); if (r.nivel === 2 && !u.admin) nao(403, 'Acesso só para o dono do Faminto.');
      }
      const out = await r.fn({ u, b: corpo && typeof corpo === 'object' ? corpo : {}, p: { ...m.groups }, token, ip }), push = await envios();
      return push.length ? { ...out, _push: push } : out;
    }
    nao(404, 'Endereço não encontrado.');
  }
  return { chamar, foto: async id => (await db.get('SELECT dados FROM fotos WHERE id=?', [id]))?.dados, mudar };
}
