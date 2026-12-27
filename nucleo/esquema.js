// Dinheiro sempre em centavos. Datas em milissegundos.
export const ESQUEMA = `
CREATE TABLE IF NOT EXISTS usuarios(id INTEGER PRIMARY KEY, nome TEXT NOT NULL, email TEXT UNIQUE NOT NULL, tel TEXT, senha TEXT NOT NULL,
 admin INTEGER DEFAULT 0, foto TEXT, nasc TEXT, tema TEXT DEFAULT 'auto', cor TEXT DEFAULT 'tomate', prefs TEXT DEFAULT '[]', pontos INTEGER DEFAULT 0, criado INTEGER);
CREATE TABLE IF NOT EXISTS sessoes(hash TEXT PRIMARY KEY, usuario INTEGER NOT NULL, expira INTEGER);
CREATE TABLE IF NOT EXISTS enderecos(id INTEGER PRIMARY KEY, usuario INTEGER NOT NULL, apelido TEXT, rua TEXT, numero TEXT, bairro TEXT, cidade TEXT, compl TEXT, ref TEXT);
CREATE TABLE IF NOT EXISTS lojas(id INTEGER PRIMARY KEY, dono INTEGER NOT NULL, nome TEXT NOT NULL, descr TEXT, cat TEXT, logo TEXT, capa TEXT, tel TEXT, endereco TEXT,
 taxa INTEGER DEFAULT 0, gratis_acima INTEGER, minimo INTEGER DEFAULT 0, tmin INTEGER DEFAULT 30, tmax INTEGER DEFAULT 50, entrega INTEGER DEFAULT 1, retirada INTEGER DEFAULT 1,
 pausada INTEGER DEFAULT 0, horarios TEXT, pix_chave TEXT, pix_nome TEXT, pix_cidade TEXT, status TEXT DEFAULT 'pendente', criado INTEGER);
CREATE TABLE IF NOT EXISTS itens(id INTEGER PRIMARY KEY, loja INTEGER NOT NULL, secao TEXT, nome TEXT NOT NULL, descr TEXT, serve INTEGER DEFAULT 1, preco INTEGER NOT NULL,
 preco_de INTEGER, custo INTEGER, foto TEXT, grupos TEXT DEFAULT '[]', ativo INTEGER DEFAULT 1, excluido INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS cupons(id INTEGER PRIMARY KEY, loja INTEGER, codigo TEXT NOT NULL, descr TEXT, tipo TEXT NOT NULL, valor INTEGER DEFAULT 0, teto INTEGER, minimo INTEGER DEFAULT 0,
 limite INTEGER, por_usuario INTEGER DEFAULT 1, primeiro INTEGER DEFAULT 0, fim INTEGER, ativo INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS pedidos(id INTEGER PRIMARY KEY, usuario INTEGER NOT NULL, loja INTEGER NOT NULL, status TEXT NOT NULL, tipo TEXT, nome TEXT, tel TEXT, endereco TEXT,
 sub INTEGER, taxa INTEGER, desc_loja INTEGER DEFAULT 0, desc_plat INTEGER DEFAULT 0, desc_pontos INTEGER DEFAULT 0, total INTEGER, cupom INTEGER, cupom_cod TEXT,
 pts_usados INTEGER DEFAULT 0, pts_ganhos INTEGER DEFAULT 0, com_pct REAL, comissao INTEGER, custo INTEGER, pag TEXT, troco INTEGER, pago INTEGER DEFAULT 0, obs TEXT, motivo TEXT,
 historico TEXT, criado INTEGER);
CREATE INDEX IF NOT EXISTS ix_ped_loja ON pedidos(loja,criado);
CREATE INDEX IF NOT EXISTS ix_ped_usu ON pedidos(usuario,criado);
CREATE TABLE IF NOT EXISTS pedido_itens(id INTEGER PRIMARY KEY, pedido INTEGER NOT NULL, item INTEGER, nome TEXT, qtd INTEGER, unit INTEGER, custo INTEGER, ops TEXT, sel TEXT, obs TEXT);
CREATE INDEX IF NOT EXISTS ix_pi ON pedido_itens(pedido);
CREATE TABLE IF NOT EXISTS favoritos(usuario INTEGER, loja INTEGER, PRIMARY KEY(usuario,loja));
CREATE TABLE IF NOT EXISTS avaliacoes(pedido INTEGER PRIMARY KEY, usuario INTEGER, loja INTEGER, nota INTEGER, texto TEXT, resposta TEXT, criado INTEGER);
CREATE TABLE IF NOT EXISTS mensagens(id INTEGER PRIMARY KEY, pedido INTEGER, de TEXT, texto TEXT, criado INTEGER);
CREATE TABLE IF NOT EXISTS pontos_mov(id INTEGER PRIMARY KEY, usuario INTEGER, pedido INTEGER, pts INTEGER, motivo TEXT, criado INTEGER);
CREATE TABLE IF NOT EXISTS fotos(id TEXT PRIMARY KEY, usuario INTEGER, dados TEXT);
CREATE TABLE IF NOT EXISTS acertos(loja INTEGER, mes TEXT, valor INTEGER, pago_em INTEGER, PRIMARY KEY(loja,mes));
CREATE TABLE IF NOT EXISTS config(chave TEXT PRIMARY KEY, valor TEXT);
`;
export const CONFIG = {
  // Fidelidade do cliente: pontos por real gasto; quanto vale cada ponto; máximo do pedido pagável com pontos
  venc_dia: 5, venc_aviso: 10, // acerto da comissão: dia do vencimento e com quantos dias avisar
  pontos_por_real: 1, ponto_vale: 2, pontos_max_pct: 50,
  // Nível pelo gasto dos últimos 12 meses
  niveis: [{ nome: 'Bronze', min: 0, mult: 1 }, { nome: 'Prata', min: 50000, mult: 1.25 }, { nome: 'Ouro', min: 150000, mult: 1.5 }, { nome: 'Diamante', min: 400000, mult: 2 }],
  // Desconto na comissão de quem vende mais (vendas dos últimos 30 dias)
  faixas: [{ nome: 'Início', min: 0, pct: 12 }, { nome: 'Cresce', min: 500000, pct: 11 }, { nome: 'Destaque', min: 1500000, pct: 10 }, { nome: 'Elite', min: 4000000, pct: 8 }],
};
