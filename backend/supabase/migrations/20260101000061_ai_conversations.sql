-- ============================================================================
-- 00061 — Classora AI : historique conversationnel dédié.
--
-- Les tables existantes `conversations` / `messages` concernent la messagerie
-- parent–enseignant et ne sont PAS réutilisées. Ces deux tables sont réservées
-- à l'assistant IA, avec isolation stricte par utilisateur ET par établissement.
-- Les messages contiennent uniquement les échanges utilisateur/assistant :
-- jamais de résultats d'outils ni de données scolaires sensibles.
-- ============================================================================

create table public.ai_conversations (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  school_id  uuid not null references public.schools (id) on delete cascade,
  title      text not null check (length(trim(title)) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ai_messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations (id) on delete cascade,
  user_id         uuid not null references auth.users (id) on delete cascade,
  school_id       uuid not null references public.schools (id) on delete cascade,
  role            text not null check (role in ('user', 'assistant')),
  content         text not null check (length(content) between 1 and 16000),
  created_at      timestamptz not null default now()
);

create index idx_ai_conversations_owner on public.ai_conversations (user_id, school_id, updated_at desc);
create index idx_ai_messages_conversation on public.ai_messages (conversation_id, created_at);

-- Maintien de updated_at sur la conversation à chaque message ajouté.
create or replace function public.touch_ai_conversation() returns trigger
language plpgsql volatile set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    update public.ai_conversations set updated_at = now() where id = old.conversation_id;
    return old;
  end if;
  update public.ai_conversations set updated_at = now() where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists trg_touch_ai_conversation on public.ai_messages;
create trigger trg_touch_ai_conversation
  after insert or delete on public.ai_messages
  for each row execute function public.touch_ai_conversation();

-- ============================================================================
-- RLS : propriétaire exclusif, dans SON établissement, compte actif.
-- ============================================================================

alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;

create policy "ai_conversations_select_own" on public.ai_conversations
  for select to authenticated
  using (
    user_id = auth.uid()
    and school_id = public.current_school_id()
    and public.user_can_query_data()
  );

create policy "ai_conversations_insert_own" on public.ai_conversations
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and school_id = public.current_school_id()
    and public.user_can_query_data()
  );

create policy "ai_conversations_update_own" on public.ai_conversations
  for update to authenticated
  using (
    user_id = auth.uid()
    and school_id = public.current_school_id()
    and public.user_can_query_data()
  )
  with check (
    user_id = auth.uid()
    and school_id = public.current_school_id()
    and public.user_can_query_data()
  );

create policy "ai_conversations_delete_own" on public.ai_conversations
  for delete to authenticated
  using (
    user_id = auth.uid()
    and school_id = public.current_school_id()
    and public.user_can_query_data()
  );

create policy "ai_messages_select_own" on public.ai_messages
  for select to authenticated
  using (
    user_id = auth.uid()
    and school_id = public.current_school_id()
    and public.user_can_query_data()
    and exists (
      select 1 from public.ai_conversations c
      where c.id = conversation_id and c.user_id = auth.uid() and c.school_id = school_id
    )
  );

create policy "ai_messages_insert_own" on public.ai_messages
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and school_id = public.current_school_id()
    and public.user_can_query_data()
    and exists (
      select 1 from public.ai_conversations c
      where c.id = conversation_id and c.user_id = auth.uid() and c.school_id = school_id
    )
  );

create policy "ai_messages_delete_own" on public.ai_messages
  for delete to authenticated
  using (
    user_id = auth.uid()
    and school_id = public.current_school_id()
    and public.user_can_query_data()
    and exists (
      select 1 from public.ai_conversations c
      where c.id = conversation_id and c.user_id = auth.uid() and c.school_id = school_id
    )
  );

revoke all on public.ai_conversations from anon, public;
revoke all on public.ai_messages from anon, public;
grant select, insert, update, delete on public.ai_conversations to authenticated;
grant select, insert, delete on public.ai_messages to authenticated;
