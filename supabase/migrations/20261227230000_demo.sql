-- Lojas de demonstração ficam fora da vitrine e aparecem só no Ambiente de teste
alter table lojas add column if not exists demo int not null default 0;
update lojas set demo=1 where dono in (select id from usuarios where email='exemplo@faminto.invalid');
