-- ============================================================================
-- Anti-replay des jetons pré-authentifiés MFA, version multi-instances.
--
-- Le jeton reste STATELESS (payload signé HMAC, voir lib/mfa-sessions.js) :
-- cette table ne stocke que les nonces DÉJÀ CONSOMMÉS. La consommation est
-- atomique via RPC, donc un jeton accepté sur une instance d'API ne peut pas
-- être rejoué sur une autre pendant sa fenêtre de validité (5 minutes).
-- ============================================================================

create table if not exists public.admin_mfa_nonces (
  nonce      text primary key,
  agent_id   uuid not null,
  expires_at timestamptz not null
);

create index if not exists idx_admin_mfa_nonces_expires
  on public.admin_mfa_nonces (expires_at);

alter table public.admin_mfa_nonces enable row level security;

-- Aucune politique : anon / authenticated ne peuvent RIEN lire ni écrire.
-- Seul service_role (API Express) utilise la RPC ci-dessous.
revoke all on public.admin_mfa_nonces from anon, authenticated;
grant all on public.admin_mfa_nonces to service_role;

create or replace function public.consume_mfa_nonce(
  p_nonce      text,
  p_agent_id   uuid,
  p_expires_at timestamptz
) returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_inserted integer;
begin
  -- Nettoyage opportuniste et borné par l'index expires_at.
  delete from public.admin_mfa_nonces where expires_at < now();

  insert into public.admin_mfa_nonces (nonce, agent_id, expires_at)
  values (p_nonce, p_agent_id, p_expires_at)
  on conflict (nonce) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted = 1;
end;
$$;

revoke all on function public.consume_mfa_nonce(text, uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.consume_mfa_nonce(text, uuid, timestamptz) to service_role;
