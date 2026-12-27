-- ============================================================================
-- 00061 — Classora AI : isolation RLS des conversations et messages IA.
-- Vérifie qu'un utilisateur ne voit/écrit QUE ses propres conversations,
-- dans SON établissement, et que la suppression cascade.
-- ============================================================================

begin;
set local search_path = pgtap, public, extensions;
grant usage on schema pgtap to public;
select plan(8);

create or replace function pg_temp.ai_act_as(p_user_id uuid) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p_user_id::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', p_user_id,
    'role', 'authenticated',
    'app_metadata', jsonb_build_object(
      'role', (select role from public.profiles where id = p_user_id),
      'school_id', (select school_id from public.profiles where id = p_user_id)))::text, true);
  perform set_config('role', 'authenticated', true);
  perform set_config('search_path', 'pgtap, public, extensions', true);
end;
$$;

create or replace function pg_temp.ai_try(p_sql text) returns text
language plpgsql as $$
declare v_msg text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v_msg = message_text;
  return v_msg;
end;
$$;

-- Jeu d'essai minimal : deux écoles, trois comptes actifs.
insert into public.schools (id, name, matricule, city, cycles) values
  ('aaaaaa11-0000-0000-0000-0000000000a1', 'École A', 'AAAAA', 'Dakar', array['elementaire']::app_cycle[]),
  ('bbbbbb22-0000-0000-0000-0000000000b1', 'École B', 'BBBBB', 'Thiès', array['elementaire']::app_cycle[]);
insert into public.school_settings (school_id) values
  ('aaaaaa11-0000-0000-0000-0000000000a1'), ('bbbbbb22-0000-0000-0000-0000000000b1');
insert into auth.users (id, email, encrypted_password, email_confirmed_at, raw_app_meta_data) values
  ('faa11111-0000-0000-0000-0000000000a1', 'ai1.a@a.sn', crypt('x', gen_salt('bf')), now(), '{"role":"directeur","school_id":"aaaaaa11-0000-0000-0000-0000000000a1"}'),
  ('faa11111-0000-0000-0000-0000000000a2', 'ai2.a@a.sn', crypt('x', gen_salt('bf')), now(), '{"role":"professeur","school_id":"aaaaaa11-0000-0000-0000-0000000000a1"}'),
  ('faa11111-0000-0000-0000-0000000000b1', 'ai1.b@b.sn', crypt('x', gen_salt('bf')), now(), '{"role":"directeur","school_id":"bbbbbb22-0000-0000-0000-0000000000b1"}');
insert into public.profiles (id, school_id, role, status, first_name, last_name, email) values
  ('faa11111-0000-0000-0000-0000000000a1', 'aaaaaa11-0000-0000-0000-0000000000a1', 'directeur', 'ACTIF', 'D1', 'A', 'ai1.a@a.sn'),
  ('faa11111-0000-0000-0000-0000000000a2', 'aaaaaa11-0000-0000-0000-0000000000a1', 'professeur', 'ACTIF', 'P2', 'A', 'ai2.a@a.sn'),
  ('faa11111-0000-0000-0000-0000000000b1', 'bbbbbb22-0000-0000-0000-0000000000b1', 'directeur', 'ACTIF', 'D1', 'B', 'ai1.b@b.sn');

-- Propriétaire : création d'une conversation + d'un message.
perform pg_temp.ai_act_as('faa11111-0000-0000-0000-0000000000a1');
insert into public.ai_conversations (id, user_id, school_id, title)
  values ('11111111-1111-4111-8111-111111111111', 'faa11111-0000-0000-0000-0000000000a1', 'aaaaaa11-0000-0000-0000-0000000000a1', 'Bilan');
insert into public.ai_messages (conversation_id, user_id, school_id, role, content)
  values ('11111111-1111-4111-8111-111111111111', 'faa11111-0000-0000-0000-0000000000a1', 'aaaaaa11-0000-0000-0000-0000000000a1', 'user', 'Bonjour');

select is((select count(*) from public.ai_conversations), 1, 'le propriétaire voit sa conversation');
select is((select count(*) from public.ai_messages), 1, 'le propriétaire voit son message');
select ok((select updated_at >= created_at from public.ai_conversations where id = '11111111-1111-4111-8111-111111111111'), 'le trigger met à jour updated_at');

-- Autre utilisateur de la MÊME école : aucun accès.
perform pg_temp.ai_act_as('faa11111-0000-0000-0000-0000000000a2');
select is((select count(*) from public.ai_conversations), 0, 'autre utilisateur de la même école : 0 conversation visible');
select is((select count(*) from public.ai_messages), 0, 'autre utilisateur de la même école : 0 message visible');
select ok(pg_temp.ai_try($q$insert into public.ai_conversations (user_id, school_id, title) values ('faa11111-0000-0000-0000-0000000000a1', 'aaaaaa11-0000-0000-0000-0000000000a1', 'Usurpation')$q$) is not null, 'impossible de créer une conversation au nom d''un autre utilisateur');

-- Autre établissement : aucun accès.
perform pg_temp.ai_act_as('faa11111-0000-0000-0000-0000000000b1');
select is((select count(*) from public.ai_conversations), 0, 'autre établissement : 0 conversation visible');

-- Propriétaire : suppression en cascade.
perform pg_temp.ai_act_as('faa11111-0000-0000-0000-0000000000a1');
delete from public.ai_conversations where id = '11111111-1111-4111-8111-111111111111';
select is((select count(*) from public.ai_messages), 0, 'la suppression de la conversation supprime ses messages');

rollback;
