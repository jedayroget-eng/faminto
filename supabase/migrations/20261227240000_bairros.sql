-- Taxa de entrega diferente por bairro (lista JSON; o que não estiver nela paga a taxa padrão)
alter table lojas add column if not exists taxas_bairro text;
