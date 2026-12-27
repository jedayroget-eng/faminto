CREATE TABLE IF NOT EXISTS redefinicoes(usuario bigint PRIMARY KEY, hash TEXT NOT NULL, expira bigint NOT NULL);
alter table public.redefinicoes enable row level security;
revoke all on public.redefinicoes from anon, authenticated;
