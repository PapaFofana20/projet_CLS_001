-- ============================================================================
-- 00062 — Classora AI : état partagé des modèles Groq (rotation automatique).
--
-- Une ligne par modèle du registre : l'état est partagé par TOUTES les
-- instances Express (pas de mémoire locale, pas de Redis). Seul service_role
-- peut lire/écrire via l'API et appeler les RPC atomiques ci-dessous.
-- Aucune clé API, donnée d'élève ou contenu de conversation n'est stocké :
-- uniquement des codes d'erreur sanitizés et des dates de réinitialisation.
-- ============================================================================

create table if not exists public.ai_model_states (
  model_id        text primary key,
  priority        smallint not null unique check (priority between 1 and 10),
  state           text not null default 'AVAILABLE'
                    check (state in ('AVAILABLE', 'RATE_LIMITED', 'TEMPORARILY_UNAVAILABLE', 'AUTH_ERROR', 'DISABLED')),
  limit_type      text,
  last_error      text,
  last_used_at    timestamptz,
  reset_at        timestamptz,
  switch_count    integer not null default 0 check (switch_count >= 0),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table public.ai_model_states enable row level security;

revoke all on public.ai_model_states from anon, authenticated, public;
grant select, insert, update, delete on public.ai_model_states to service_role;

-- Réactive atomiquement les modèles dont la fenêtre de limitation est arrivée
-- à échéance, puis renvoie les trois lignes ordonnées par priorité avec un
-- indicateur `reactivated` (journalisation sans double comptage sous concurrence).
-- Le retour automatique au modèle principal ne dépend d'aucune intervention.
create or replace function public.ai_reactivate_due_models()
returns table (
  model_id        text,
  priority        smallint,
  state           text,
  limit_type      text,
  last_error      text,
  last_used_at    timestamptz,
  reset_at        timestamptz,
  switch_count    integer,
  created_at      timestamptz,
  updated_at      timestamptz,
  reactivated     boolean
)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_reactivated text[] := array[]::text[];
begin
  with due as (
    update public.ai_model_states
       set state = 'AVAILABLE',
           limit_type = null,
           last_error = null,
           reset_at = null,
           updated_at = now()
     where state in ('RATE_LIMITED', 'TEMPORARILY_UNAVAILABLE', 'AUTH_ERROR')
       and reset_at is not null
       and reset_at <= now()
    returning model_id
  )
  select coalesce(array_agg(model_id), array[]::text[]) into v_reactivated from due;

  return query
    select s.model_id, s.priority, s.state, s.limit_type, s.last_error,
           s.last_used_at, s.reset_at, s.switch_count, s.created_at, s.updated_at,
           (s.model_id = any(v_reactivated)) as reactivated
      from public.ai_model_states s
     order by s.priority asc;
end;
$$;

-- Enregistrement atomique d'un événement (mise à jour de ligne, pas de
-- lecture-écriture concurrente). L'incrément de switch_count est fait en SQL.
-- Deux garde-fous de concurrence :
--  * un modèle DISABLED par l'administration n'est jamais réactivé par une
--    réponse réussie concurrente (seul p_force=true le permet) ;
--  * une limite encore active (reset_at futur) n'est pas effacée par une
--    réponse réussie concurrente.
drop function if exists public.ai_record_model_event(text, text, text, timestamptz, text, boolean, boolean);

create or replace function public.ai_record_model_event(
  p_model_id      text,
  p_state         text,
  p_limit_type    text,
  p_reset_at      timestamptz,
  p_error_code    text,
  p_count_switch  boolean default false,
  p_mark_used     boolean default false,
  p_force         boolean default false
)
returns public.ai_model_states
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_row public.ai_model_states;
begin
  update public.ai_model_states s
     set state = case
           when not p_force and s.state = 'DISABLED' and p_state <> 'DISABLED' then s.state
           when not p_force and p_state = 'AVAILABLE'
                and s.state in ('RATE_LIMITED', 'TEMPORARILY_UNAVAILABLE', 'AUTH_ERROR')
                and s.reset_at is not null
                and s.reset_at > now()
             then s.state
           else p_state
         end,
         limit_type = case
           when not p_force and s.state = 'DISABLED' and p_state <> 'DISABLED' then s.limit_type
           when not p_force and p_state = 'AVAILABLE'
                and s.state in ('RATE_LIMITED', 'TEMPORARILY_UNAVAILABLE', 'AUTH_ERROR')
                and s.reset_at is not null
                and s.reset_at > now()
             then s.limit_type
           else p_limit_type
         end,
         reset_at = case
           when not p_force and s.state = 'DISABLED' and p_state <> 'DISABLED' then s.reset_at
           when not p_force and p_state = 'AVAILABLE'
                and s.state in ('RATE_LIMITED', 'TEMPORARILY_UNAVAILABLE', 'AUTH_ERROR')
                and s.reset_at is not null
                and s.reset_at > now()
             then s.reset_at
           else p_reset_at
         end,
         last_error = case
           when not p_force and s.state = 'DISABLED' and p_state <> 'DISABLED' then s.last_error
           when not p_force and p_state = 'AVAILABLE'
                and s.state in ('RATE_LIMITED', 'TEMPORARILY_UNAVAILABLE', 'AUTH_ERROR')
                and s.reset_at is not null
                and s.reset_at > now()
             then s.last_error
           else p_error_code
         end,
         last_used_at = case when p_mark_used then now() else s.last_used_at end,
         switch_count = s.switch_count + case when p_count_switch then 1 else 0 end,
         updated_at = now()
   where s.model_id = p_model_id
  returning * into v_row;

  return v_row;
end;
$$;

-- Insertion initiale / resynchronisation du registre (sans écraser l'état).
-- Miroir initial de backend/api/src/lib/ai/modelRegistry.js (source de vérité
-- applicative pour les identifiants et l'ordre de priorité).
insert into public.ai_model_states (model_id, priority)
values
  ('openai/gpt-oss-120b', 1),
  ('openai/gpt-oss-20b', 2),
  ('qwen/qwen3.8-27b', 3)
on conflict (model_id) do nothing;

revoke all on function public.ai_reactivate_due_models() from public, anon, authenticated;
revoke all on function public.ai_record_model_event(text, text, text, timestamptz, text, boolean, boolean, boolean) from public, anon, authenticated;
grant execute on function public.ai_reactivate_due_models() to service_role;
grant execute on function public.ai_record_model_event(text, text, text, timestamptz, text, boolean, boolean, boolean) to service_role;

comment on table public.ai_model_states is
  'État partagé des modèles Groq pour la rotation automatique (service_role uniquement).';
