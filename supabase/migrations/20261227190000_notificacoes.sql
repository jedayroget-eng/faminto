CREATE TABLE IF NOT EXISTS push_inscricoes(endpoint TEXT PRIMARY KEY, usuario bigint NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, criado bigint NOT NULL);
CREATE INDEX IF NOT EXISTS push_usuario ON push_inscricoes(usuario);
CREATE TABLE IF NOT EXISTS push_chaves(id int PRIMARY KEY CHECK (id=1), publica TEXT NOT NULL, privada TEXT NOT NULL);
alter table public.push_inscricoes enable row level security;
alter table public.push_chaves enable row level security;
revoke all on public.push_inscricoes, public.push_chaves from anon, authenticated;
