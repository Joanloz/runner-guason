-- Copia usuarios y datos de producción (app_private) a pruebas (app_test).
-- Solo lee producción: nunca la modifica. Reemplaza los datos de pruebas.
-- Las sesiones, invitaciones y el registro de uso no se copian.
begin;
delete from app_test.sessions;
delete from app_test.user_state;
delete from app_test.users;
insert into app_test.users select * from app_private.users;
insert into app_test.user_state select * from app_private.user_state;
commit;
select (select count(*) from app_test.users) as usuarios, (select count(*) from app_test.user_state) as datos;
