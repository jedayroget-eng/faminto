-- Planos da loja: primeiro mês promocional e depois mensalidade + comissão ou só comissão
ALTER TABLE lojas ADD COLUMN inicio text, ADD COLUMN bloqueada_desde text;
CREATE TABLE planos (loja bigint NOT NULL REFERENCES lojas(id) ON DELETE CASCADE, mes text NOT NULL, plano text NOT NULL, PRIMARY KEY (loja, mes));
ALTER TABLE planos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON planos FROM anon, authenticated;
UPDATE lojas SET inicio = GREATEST(to_char(to_timestamp(criado/1000-10800) AT TIME ZONE 'UTC','YYYY-MM'), '2026-12') WHERE status <> 'pendente' AND dono NOT IN (SELECT id FROM usuarios WHERE email LIKE '%@faminto.invalid');
