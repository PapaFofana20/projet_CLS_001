-- ============================================================================
-- 00063 — Corrections de l'audit du 2026-12-31 (round 2)
--
-- Toutes les fonctions recréées ci-dessous sont extraites à l'identique de
-- leur dernière définition (00015 / 00054 / 00056 / 00057 / 00062) et ne
-- reçoivent QUE les corrections listées. Les grants existants sont conservés
-- par `create or replace` (mêmes signatures).
--
--  C1 [élevé] decide_registration_requests_impl : les 3 INSERT dans audit_log
--     listaient 7 colonnes pour 6 valeurs -> erreur 42601 à l'exécution, toute
--     approbation/refus de demande d'inscription échouait. Acteur corrigé :
--     le directeur (auth.uid()) et non le demandeur.
--  C2 [élevé] Preuve d'identité par date de naissance : la valeur
--     '2015-01-01' (placeholder des fiches legacy / auto-inscriptions sans
--     date) était acceptée comme preuve -> création de compte élève ACTIF ou
--     rattachement parent sur n'importe quelle fiche legacy (matricules
--     séquentiels). Garde ajoutée dans les 3 fonctions de preuve.
--  C3 [moyen] admin_agents.totp_secret : le REVOKE colonne (00054) est sans
--     effet tant qu'un privilège table couvre toutes les colonnes.
--  C4 [moyen] profiles.email : grant update (00062) ouvert à tout
--     `authenticated`, sans validation, désynchronisé d'auth.users, et utilisé
--     par du code front mort. Révocation.
--  C5 [faible] admin_set_superadmin : RPC orpheline (jamais appelée par l'API),
--     encore accordée à authenticated, non atomique. Suppression.
--  C6 [faible] consume_totp_step : aucun plafond sur un pas futur.
--  C7 [faible] rate_limits : purge jamais planifiée -> croissance sans borne.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- C1
-- ----------------------------------------------------------------------------
create or replace function public.decide_registration_requests_impl(
  p_ids uuid[],
  p_approve boolean,
  p_reason text default null
)
returns int
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school uuid := public.current_school_id();
  v_role text := public.current_role();
  v_requests int;
  v_req record;
  v_students int;
  v_limit int;
  v_plan text;
  v_parent_id uuid;
  v_student_id uuid;
  v_class record;
  v_child_count int;
begin
  if v_role <> 'directeur' then
    raise exception 'Seule la direction valide les demandes d''inscription.';
  end if;
  if not public.school_is_writable(v_school) then
    raise exception 'Mode lecture seule : l''abonnement de votre école est expiré. Les modifications sont désactivées.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('scolia:enroll:' || v_school::text, 0));

  drop table if exists tmp_requests;
  create temp table tmp_requests on commit drop as
  select * from public.registration_requests
  where school_id = v_school
    and status = 'EN_ATTENTE'
    and id = any (coalesce(p_ids, array[]::uuid[]));
  select count(*) into v_requests from tmp_requests;
  if v_requests = 0 then
    if p_approve then raise exception 'Aucune demande à approuver.'; else raise exception 'Aucune demande à refuser.'; end if;
  end if;

  if p_approve and exists (select 1 from tmp_requests where role = 'eleve') then
    select si.plan_name, si.student_limit into v_plan, v_limit
    from public.subscription_info(v_school) si;
  end if;

  for v_req in select * from tmp_requests loop
    if p_approve then
      if v_req.role = 'eleve' and v_req.class_id is not null then
        -- Le quota est revérifié à CHAQUE approbation : les élèves déjà
        -- approuvés dans ce lot sont ACTIFS et donc comptés.
        select count(*) into v_students
        from public.students s
        where s.school_id = v_school
          and not exists (
            select 1 from public.profiles p
            where p.student_id = s.id and p.status <> 'ACTIF'
          );
        if v_limit is not null and v_students >= v_limit then
          raise exception 'Votre formule % est limitée à % élèves. Changez de formule pour approuver une nouvelle inscription.', v_plan, v_limit;
        end if;

        select * into v_class from public.class_rooms where id = v_req.class_id;
        v_child_count := (select count(*) from public.students s
                          where s.school_id = v_school and s.class_id = v_req.class_id
                            and not exists (
                              select 1 from public.profiles p
                              where p.student_id = s.id and p.status <> 'ACTIF'
                            ));
        if v_child_count >= v_class.capacity then
          raise exception 'La classe % est complète (% places).', v_class.name, v_class.capacity;
        end if;

        select id into v_parent_id from public.parents
        where school_id = v_school and lower(email) = lower(v_req.email)
        limit 1;
        if not found then
          insert into public.parents (school_id, first_name, last_name, phone, email, address)
          values (v_school, v_req.first_name, v_req.last_name, v_req.phone, v_req.email, '')
          returning id into v_parent_id;
        end if;

        select student_id into v_student_id
        from public.profiles
        where id = v_req.user_id
        limit 1;
        if v_student_id is null then
          raise exception 'Aucun élève n''est lié à la demande de % % : validez ce compte depuis l''inscription.', v_req.first_name, v_req.last_name;
        end if;
        if not exists (select 1 from public.students where id = v_student_id and school_id = v_school) then
          raise exception 'L''élève du compte % % est introuvable dans cette école.', v_req.first_name, v_req.last_name;
        end if;

        update public.students
        set parent_id = v_parent_id,
            class_id = v_req.class_id,
            gender = coalesce(v_req.gender, gender),
            birth_date = coalesce(v_req.birth_date, birth_date)
        where id = v_student_id;

        perform public.build_payment_plan(v_student_id);

        update public.profiles set status = 'ACTIF', student_id = v_student_id where id = v_req.user_id;

        update public.registration_requests
        set status = 'APPROUVEE', decided_at = current_date, reason = p_reason
        where id = v_req.id;

        insert into public.audit_log (school_id, actor_id, actor_role, action, entity, entity_id, payload)
        values (v_school, auth.uid(), 'directeur', 'approve_student', 'registration_requests', v_req.id,
                jsonb_build_object('student_id', v_student_id, 'child_code', (select child_code from public.students where id = v_student_id)));
      else
        update public.profiles set status = 'ACTIF' where id = v_req.user_id;
        update public.registration_requests
        set status = 'APPROUVEE', decided_at = current_date, reason = p_reason
        where id = v_req.id;

        select parent_id into v_parent_id from public.profiles where id = v_req.user_id limit 1;
        if v_parent_id is not null and v_req.child_code is not null then
          update public.students
          set parent_id = v_parent_id
          where school_id = v_school
            and child_code = v_req.child_code
            and (parent_id is null or parent_id = v_parent_id);
        end if;

        insert into public.audit_log (school_id, actor_id, actor_role, action, entity, entity_id, payload)
        values (v_school, auth.uid(), 'directeur', 'approve_parent', 'registration_requests', v_req.id, jsonb_build_object('child_code', v_req.child_code));
      end if;
    else
      if v_req.role = 'eleve' then
        select student_id into v_student_id from public.profiles where id = v_req.user_id limit 1;
        if v_student_id is not null then
          delete from public.students where id = v_student_id and school_id = v_school;
        end if;
      end if;

      update public.profiles set status = 'DESACTIVE' where id = v_req.user_id;
      update public.registration_requests
      set status = 'REFUSEE', decided_at = current_date, reason = p_reason
      where id = v_req.id;

      insert into public.audit_log (school_id, actor_id, actor_role, action, entity, entity_id, payload)
      values (v_school, auth.uid(), 'directeur', 'reject_request', 'registration_requests', v_req.id, jsonb_build_object('reason', p_reason));
    end if;
  end loop;

  return v_requests;
end;
$$;

-- ----------------------------------------------------------------------------
-- C2
-- ----------------------------------------------------------------------------
create or replace function public.finish_enrolled_student_registration(
  p_user_id uuid,
  p_school_id uuid,
  p_student_matricule text,
  p_birth_date date,
  p_email text,
  p_phone text
)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_student record;
  v_school record;
begin
  if p_user_id is null then raise exception 'Compte introuvable.'; end if;
  if p_birth_date is null then
    raise exception 'Date de naissance requise pour créer ce compte.';
  end if;
  select * into v_school from public.schools where id = p_school_id;
  if not found then raise exception 'École introuvable.'; end if;

  if not coalesce(v_school.registration_open, false) or coalesce(v_school.suspended, false) then
    raise exception 'Les inscriptions sont fermées dans cette école.';
  end if;

  -- Garde d'abonnement fail-closed : l'école doit être writable.
  if public.school_is_writable(p_school_id) is distinct from true then
    raise exception 'L''abonnement de cette école n''est pas actif.';
  end if;

  if exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'Un compte existe déjà avec cet e-mail.';
  end if;

  select * into v_student
  from public.students
  where school_id = p_school_id and upper(matricule) = upper(trim(p_student_matricule))
  limit 1;
  if not found then
    raise exception 'Matricule élève introuvable dans cette école. Vérifiez le matricule reçu auprès de l''école.';
  end if;

  -- La date « 2015-01-01 » est un placeholder historique (fiches legacy et
  -- auto-inscriptions sans date) : ce n'est pas une preuve d'identité.
  if v_student.birth_date is null or v_student.birth_date = date '2015-01-01' then
    raise exception 'La date de naissance n''est pas renseignée sur cette fiche élève. Contactez l''établissement pour qu''il la complète avant de créer le compte.';
  end if;
  if v_student.birth_date is distinct from p_birth_date then
    raise exception 'Vérification d''identité échouée. Vérifiez le matricule et la date de naissance auprès de l''école.';
  end if;

  if exists (select 1 from public.profiles where student_id = v_student.id) then
    raise exception 'Un compte existe déjà pour cet élève. Connectez-vous avec votre e-mail et votre mot de passe.';
  end if;

  insert into public.profiles (id, school_id, role, status, first_name, last_name, phone, email, student_id)
  values (p_user_id, p_school_id, 'eleve', 'ACTIF', v_student.first_name, v_student.last_name, trim(coalesce(p_phone, '')), trim(p_email), v_student.id);

  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, payload)
  values (p_school_id, p_user_id, 'student_account_created_by_matricule', 'students', v_student.id,
          jsonb_build_object('student_matricule', v_student.matricule));

  return jsonb_build_object(
    'student_id', v_student.id,
    'first_name', v_student.first_name,
    'last_name', v_student.last_name,
    'class_id', v_student.class_id,
    'student_matricule', v_student.matricule
  );
end;
$$;

create or replace function public.link_child(p_student_matricule text, p_birth_date date)
returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_profil record;
  v_child record;
begin
  perform public.assert_active_account();

  if not public.sys_rate_limit('link_child:' || v_uid::text, 10, 3600) then
    raise exception 'Trop de tentatives. Réessayez dans quelques minutes.';
  end if;

  select * into v_profil from public.profiles where id = v_uid;
  if not found or v_profil.role <> 'parent' or v_profil.parent_id is null then
    raise exception 'Action réservée aux comptes parents.';
  end if;
  if not public.school_is_writable(v_profil.school_id) then
    raise exception 'Mode lecture seule : l''abonnement de votre école est expiré. Les modifications sont désactivées.';
  end if;

  if p_birth_date is null then
    raise exception 'Date de naissance requise pour rattacher un élève.';
  end if;

  select * into v_child
  from public.students
  where school_id = v_profil.school_id
    and matricule = upper(coalesce(trim(p_student_matricule), ''))
  limit 1;

  if not found then
    raise exception 'Vérification échouée. Vérifiez le matricule et la date de naissance de l''élève auprès de l''école.';
  end if;
  -- La date « 2015-01-01 » est un placeholder historique (fiches legacy et
  -- auto-inscriptions sans date) : ce n'est pas une preuve d'identité.
  if v_child.birth_date is null or v_child.birth_date = date '2015-01-01' then
    raise exception 'La date de naissance n''est pas renseignée sur cette fiche élève. Contactez l''établissement pour qu''il la complète avant de créer le compte.';
  end if;
  if v_child.birth_date is distinct from p_birth_date then
    raise exception 'Vérification échouée. Vérifiez le matricule et la date de naissance de l''élève auprès de l''école.';
  end if;
  if v_child.parent_id = v_profil.parent_id then
    raise exception 'Cet enfant est déjà rattaché à votre compte.';
  end if;
  if v_child.parent_id is not null then
    raise exception 'Cet enfant est déjà rattaché à une autre famille. Contactez l''école.';
  end if;

  update public.students set parent_id = v_profil.parent_id where id = v_child.id;

  insert into public.audit_log (school_id, actor_id, actor_role, action, entity, entity_id)
  values (v_profil.school_id, v_uid, v_profil.role, 'link_child', 'students', v_child.id);

  return v_child.id;
end;
$$;

create or replace function public.finish_parent_registration(
  p_user_id uuid,
  p_school_id uuid,
  p_first_name text,
  p_last_name text,
  p_phone text,
  p_email text,
  p_student_matricule text,
  p_birth_date date
)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_child record;
  v_request_id uuid;
  v_parent_id uuid;
  v_approved boolean := false;
  v_school record;
  v_pending int;
begin
  if p_user_id is null then raise exception 'Compte introuvable.'; end if;
  select coalesce(trim(p_student_matricule), '')::text into p_student_matricule;
  if p_birth_date is null then
    raise exception 'Date de naissance requise pour rattacher le compte.';
  end if;

  select * into v_school from public.schools where id = p_school_id;
  if not found then raise exception 'École introuvable.'; end if;

  if not v_school.registration_open then
    raise exception 'Les inscriptions sont fermées dans cette école.';
  end if;

  -- Garde d'abonnement fail-closed (comme finish_student_registration) :
  -- toute erreur/NULL bloque l'inscription.
  if public.school_is_writable(p_school_id) is distinct from true then
    raise exception 'Les inscriptions sont momentanément indisponibles dans cette école (abonnement expiré).';
  end if;

  -- Plafond de demandes en attente (modèle 00036) : l'inscription ne doit
  -- pas pouvoir inonder la file de validation de la direction.
  select count(*) into v_pending
  from public.registration_requests
  where school_id = p_school_id and status = 'EN_ATTENTE';
  if v_pending >= 100 then
    raise exception 'Cette école a déjà trop de demandes en attente. Contactez l''école directement.';
  end if;

  if exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'Un compte existe déjà avec cet e-mail.';
  end if;

  select * into v_child
  from public.students
  where school_id = p_school_id and upper(matricule) = upper(trim(p_student_matricule))
  limit 1;

  -- Message UNIQUE et générique (matricule inconnu OU date de naissance
  -- erronée) : la fonction ne doit pas servir d'oracle d'énumération des
  -- matricules séquentielles.
  if not found then
    raise exception 'Vérification échouée. Vérifiez le matricule et la date de naissance de l''élève auprès de l''école.';
  end if;
  -- La date « 2015-01-01 » est un placeholder historique (fiches legacy et
  -- auto-inscriptions sans date) : ce n'est pas une preuve d'identité.
  if v_child.birth_date is null or v_child.birth_date = date '2015-01-01' then
    raise exception 'La date de naissance n''est pas renseignée sur cette fiche élève. Contactez l''établissement pour qu''il la complète avant de créer le compte.';
  end if;
  if v_child.birth_date is distinct from p_birth_date then
    raise exception 'Vérification échouée. Vérifiez le matricule et la date de naissance de l''élève auprès de l''école.';
  end if;

  insert into public.parents (school_id, first_name, last_name, phone, email, address)
  values (p_school_id, trim(p_first_name), trim(p_last_name), trim(p_phone), trim(p_email), '')
  returning id into v_parent_id;

  insert into public.profiles (id, school_id, role, status, first_name, last_name, phone, email, parent_id)
  values (p_user_id, p_school_id, 'parent', 'EN_ATTENTE', trim(p_first_name), trim(p_last_name), trim(p_phone), trim(p_email), v_parent_id);

  insert into public.registration_requests
    (school_id, user_id, role, first_name, last_name, email, phone, class_id, child_code)
  values
    (p_school_id, p_user_id, 'parent', trim(p_first_name), trim(p_last_name), trim(p_email), trim(p_phone),
     v_child.class_id, v_child.child_code)
  returning id into v_request_id;

  if v_school.auto_approve_students then
    v_approved := true;
    update public.profiles set status = 'ACTIF' where id = p_user_id;
    update public.registration_requests set status = 'APPROUVEE', decided_at = current_date where id = v_request_id;

    -- (M3) Rattacher l'enfant SANS écraser un parent déjà posé : sinon le
    -- parent ACTIF ne voit aucun élève (toutes les policies « branche
    -- parent » filtrent sur students.parent_id = current_parent_id()).
    update public.students
    set parent_id = v_parent_id
    where id = v_child.id
      and (parent_id is null or parent_id = v_parent_id);

    insert into public.audit_log (school_id, actor_id, action, entity, entity_id, payload)
    values (p_school_id, p_user_id, 'auto_approve_parent', 'registration_requests', v_request_id, jsonb_build_object('student_id', v_child.id));
  end if;

  return jsonb_build_object(
    'request_id', v_request_id,
    'approved', v_approved,
    'child_id', v_child.id,
    'child_name', v_child.first_name || ' ' || v_child.last_name
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- C3 — lecture de admin_agents : tout sauf totp_secret
-- ----------------------------------------------------------------------------
revoke select on public.admin_agents from anon, authenticated;

do $$
declare
  v_cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
    into v_cols
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'admin_agents'
    and column_name <> 'totp_secret';
  execute format('grant select (%s) on public.admin_agents to authenticated', v_cols);
end;
$$;

-- service_role : accès complet inchangé (y compris totp_secret, chiffré AES-256-GCM).
grant select (totp_secret) on public.admin_agents to service_role;

-- ----------------------------------------------------------------------------
-- C4
-- ----------------------------------------------------------------------------
revoke update (email) on public.profiles from authenticated;

-- ----------------------------------------------------------------------------
-- C5
-- ----------------------------------------------------------------------------
drop function if exists public.admin_set_superadmin(p_agent_id uuid, p_make_super boolean);

-- ----------------------------------------------------------------------------
-- C6
-- ----------------------------------------------------------------------------
create or replace function public.consume_totp_step(p_agent_id uuid, p_step bigint)
returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_ok boolean := false;
begin
  if p_agent_id is null or p_step is null then
    return false;
  end if;
  -- Défense en profondeur : un pas très futur verrouillerait l'agent
  -- jusqu'à cette date (l'API ne produit que le pas courant/précédent).
  if p_step > floor(extract(epoch from now()) / 30) + 2 then
    return false;
  end if;

  insert into public.admin_totp_used_steps as s (agent_id, last_used_step)
  values (p_agent_id, p_step)
  on conflict (agent_id) do update
    set last_used_step = excluded.last_used_step
    where excluded.last_used_step > s.last_used_step
  returning true into v_ok;

  return coalesce(v_ok, false);
end;
$$;

-- ----------------------------------------------------------------------------
-- C7
-- ----------------------------------------------------------------------------
create or replace function public.sys_rate_limit(p_key text, p_max int, p_window_secs int)
returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare
  v_now timestamptz := now();
begin
  -- Purge opportuniste (~2 % des appels) : la table croissait sans borne,
  -- sys_purge_rate_limits() n'étant jamais planifiée.
  if random() < 0.02 then
    delete from public.rate_limits where updated_at < v_now - interval '2 hours';
  end if;
  insert into public.rate_limits (key, count, window_start, updated_at)
  values (p_key, 1, v_now, v_now)
  on conflict (key) do update
    set count        = case
                         when rate_limits.window_start + make_interval(secs => p_window_secs) <= v_now
                         then 1 else rate_limits.count + 1 end,
        window_start = case
                         when rate_limits.window_start + make_interval(secs => p_window_secs) <= v_now
                         then v_now else rate_limits.window_start end,
        updated_at   = v_now
    where rate_limits.window_start + make_interval(secs => p_window_secs) <= v_now
       or rate_limits.count < p_max;
  if not found then
    return false;  -- limite atteinte pour cette clé
  end if;
  return true;
end;
$$;
