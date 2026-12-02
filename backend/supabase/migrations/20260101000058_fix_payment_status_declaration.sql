-- ============================================================================
-- 00058 — Déclaration des statuts de paiement depuis le tableau de bord.
--
-- Les boutons « Payé / En retard / Non payé / Acompte » du tableau de bord de
-- la direction (et de la fiche élève) appellent set_payment_manual_status.
-- Depuis la migration 00046, ce RPC exige une référence NON VIDE transmise par
-- le client pour « Payé » et refuse « Acompte » : les appels du front échouent
-- tous, en silence (les notifications toast sont désactivées côté interface).
--
-- Ce correctif rend la déclaration autonome côté serveur :
--   - une référence EC- unique est générée automatiquement si aucune n'est
--     fournie (le directeur n'a rien à saisir) ;
--   - « acompte » devient un statut manuel valide et ne remet PAS à zéro le
--     montant déjà encaissé par record_cash_payment.
-- L'unicité et la non-vacuité de la référence sont conservées.
-- ============================================================================

-- 1. Le champ manual_status doit accepter l'acompte (déjà proposé dans l'UI).
alter table public.payments
  drop constraint if exists payments_manual_status_check;
alter table public.payments
  add constraint payments_manual_status_check
  check (manual_status in ('a_venir', 'paye', 'impaye', 'acompte'));

-- 2. Le trigger garde le calcul automatique pour « acompte » : un montant
--    partiellement versé reste « partiel », et non « à venir ».
create or replace function public.set_payment_status() returns trigger
language plpgsql volatile set search_path = '' as $$
begin
  if new.manual_status = 'paye' then
    new.status := 'paye'::public.app_payment_status;
  elsif new.manual_status = 'impaye' then
    new.status := 'en_retard'::public.app_payment_status;
  elsif new.manual_status = 'a_venir' then
    new.status := 'a_venir'::public.app_payment_status;
  else
    -- NULL ou 'acompte' : statut calculé depuis le montant réellement versé.
    new.status := public.payment_status_of(new.amount, new.paid_amount, new.due_date);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_set_payment_status on public.payments;
create trigger trg_set_payment_status
  before insert or update on public.payments
  for each row execute function public.set_payment_status();

-- 3. RPC de déclaration manuelle : référence auto + acompte accepté.
create or replace function public.set_payment_manual_status_unchecked(
  p_payment_id uuid,
  p_manual_status text,
  p_reference text default null
)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school uuid := public.current_school_id();
  v_role text := public.current_role();
  v_p public.payments%rowtype;
  v_ref text;
begin
  if v_role not in ('directeur','econome') then
    raise exception 'Seuls l''économe et la direction modifient le statut de paiement.';
  end if;
  if not public.school_is_writable(v_school) then
    raise exception 'Mode lecture seule : l''abonnement de votre école est expiré. Les modifications sont désactivées.';
  end if;
  if p_manual_status is null
     or p_manual_status not in ('a_venir', 'paye', 'impaye', 'acompte') then
    raise exception 'Statut invalide.';
  end if;
  select * into v_p from public.payments
  where id = p_payment_id and school_id = v_school;
  if not found then
    raise exception 'Échéance introuvable.';
  end if;

  if p_manual_status = 'paye' then
    -- Référence existante > référence transmise > génération automatique.
    v_ref := nullif(trim(coalesce(v_p.reference, '')), '');
    if v_ref is null then
      v_ref := nullif(trim(coalesce(p_reference, '')), '');
    end if;
    if v_ref is null then
      for attempt in 1..20 loop
        v_ref := 'EC-' || (100000 + floor(pg_catalog.random() * 900000))::int::text;
        exit when not exists (
          select 1 from public.payments pr
          where pr.school_id = v_school
            and pr.id <> p_payment_id
            and upper(trim(coalesce(pr.reference, ''))) = upper(v_ref)
        );
        v_ref := null;
      end loop;
      if v_ref is null then
        raise exception 'Impossible de générer une référence de paiement unique, réessayez.';
      end if;
    end if;
    if exists (
      select 1 from public.payments pr
      where pr.school_id = v_school
        and pr.id <> p_payment_id
        and upper(trim(coalesce(pr.reference, ''))) = upper(v_ref)
    ) then
      raise exception 'Cette référence de paiement est déjà utilisée dans votre école.';
    end if;
    update public.payments
    set manual_status = 'paye',
        paid_amount = amount,
        method = coalesce(method, 'especes'),
        paid_at = coalesce(paid_at, pg_catalog.now()),
        reference = v_ref
    where id = p_payment_id;
  elsif p_manual_status = 'acompte' then
    -- L'acompte a déjà été encaissé par record_cash_payment : on conserve
    -- montant, moyen et date, on change seulement la nature déclarée.
    if coalesce(v_p.paid_amount, 0) <= 0 then
      raise exception 'Enregistrez d''abord le montant de l''acompte avant de le déclarer.';
    end if;
    update public.payments
    set manual_status = 'acompte',
        method = coalesce(method, 'especes')
    where id = p_payment_id;
  else
    -- 'impaye' ou 'a_venir' : rien n'a été encaissé pour cette échéance.
    update public.payments
    set manual_status = p_manual_status,
        paid_amount = 0,
        method = null,
        paid_at = null
    where id = p_payment_id;
  end if;

  insert into public.audit_log (school_id, actor_id, actor_role, action, entity, entity_id, payload)
  values (v_school, auth.uid(), v_role, 'payment_manual_status', 'payments', p_payment_id,
          jsonb_build_object('manual_status', p_manual_status, 'label', v_p.label, 'reference', v_ref));

  select * into v_p from public.payments where id = p_payment_id;
  return jsonb_build_object(
    'payment_id', p_payment_id,
    'manual_status', v_p.manual_status,
    'paid_amount', v_p.paid_amount,
    'status', v_p.status
  );
end;
$$;

-- L'enveloppe publique garde la garde de compte actif ; signature inchangée.
create or replace function public.set_payment_manual_status(
  p_payment_id uuid,
  p_manual_status text,
  p_reference text default null
)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.assert_active_account();
  return public.set_payment_manual_status_unchecked(p_payment_id, p_manual_status, p_reference);
end;
$$;

revoke execute on function public.set_payment_manual_status_unchecked(uuid, text, text)
  from public, anon, authenticated;
revoke execute on function public.set_payment_manual_status(uuid, text, text) from public, anon;
grant execute on function public.set_payment_manual_status(uuid, text, text) to authenticated;
