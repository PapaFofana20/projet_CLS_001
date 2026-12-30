-- ============================================================================
-- 20260101000062 — Correctifs de l'audit technique et sécurité complet.
--
-- Regroupe les corrections SQL sûres et idempotentes :
--   1. Suspension réelle d'école (colonne schools.suspended) + helpers.
--   2. RLS : parents/enseignants par rôle, abonnements sans données financières,
--      historique d'événements réservé au service_role, écritures notes/métadonnées
--      avec contrôle de compte actif.
--   3. Autorisation e-mail de profil (cohérence Auth/profiles).
--   4. save_grade / update_report_meta : gardes compte actif, période, NULL-safe.
--   5. Quota d'élèves : approbation groupée et auto-approbation à la borne exacte.
--   6. Inscription élève déjà inscrit : contrôle registration_open + suspension.
--   7. Paiements : verrouillage de ligne, référence réelle, pas d'effacement
--      d'un encaissement existant.
--   8. open_classes et anti-spam contact_messages.
--
-- Idempotente : peut être rejouée sans erreur.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Suspension d'école (distincte de la fermeture des inscriptions)
-- ----------------------------------------------------------------------------
alter table public.schools
  add column if not exists suspended boolean not null default false;

-- Un compte n'est actif que si son école ne l'est pas suspendue.
create or replace function public.is_active_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    join public.schools s on s.id = p.school_id
    where p.id = auth.uid()
      and p.status = 'ACTIF'
      and p.school_id is not null
      and not coalesce(s.suspended, false)
  )
$$;

create or replace function public.school_is_writable(p_school_id uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select (auth.role() = 'service_role'
          or session_user in ('postgres', 'supabase_admin')
          or coalesce(p_school_id = public.current_school_id(), false))
     and not coalesce((select s.suspended from public.schools s where s.id = p_school_id), false)
     and exists (
       select 1 from public.subscriptions s
       where s.school_id = p_school_id and s.ends_at >= current_date
       limit 1
     )
$$;

create or replace function public.school_is_readable(p_school_id uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select (auth.role() = 'service_role'
          or session_user in ('postgres', 'supabase_admin')
          or coalesce(p_school_id = public.current_school_id(), false))
     and not coalesce((select s.suspended from public.schools s where s.id = p_school_id), false)
     and exists (
       select 1 from public.subscriptions s
       where s.school_id = p_school_id and s.ends_at >= current_date - 7
       limit 1
     )
$$;

-- Le directeur peut toujours ouvrir/fermer ses inscriptions, mais ne peut pas
-- modifier la colonne suspended (absente du grant par colonnes de 00006).
-- L'API admin (service_role) pilote suspended + registration_open ensemble.

-- ----------------------------------------------------------------------------
-- 2. RLS de lecture : limiter les données personnelles / financières
-- ----------------------------------------------------------------------------
drop policy if exists "parents_select_ecole" on public.parents;
create policy "parents_select_ecole" on public.parents
  for select to authenticated
  using (
    public.user_can_query_data()
    and school_id = public.current_school_id()
    and (
      public.current_role() in ('directeur', 'econome', 'secretaire', 'surveillant')
      or (public.current_role() = 'parent' and id = public.current_parent_id())
      or (public.current_role() = 'eleve' and exists (
        select 1 from public.students s
        where s.school_id = parents.school_id
          and s.id = public.current_student_id()
          and s.parent_id = parents.id
      ))
      or (public.current_role() in ('instituteur', 'professeur') and exists (
        select 1 from public.students s
        where s.school_id = parents.school_id
          and s.parent_id = parents.id
          and (
            s.class_id in (
              select ta.class_id from public.teaching_assignments ta
              where ta.teacher_id = public.current_teacher_id()
                and ta.school_id = public.current_school_id()
            )
            or s.class_id in (
              select c.id from public.class_rooms c
              where c.head_teacher_id = public.current_teacher_id()
                and c.school_id = public.current_school_id()
            )
          )
      ))
    )
  );

drop policy if exists "teachers_select_ecole" on public.teachers;
create policy "teachers_select_ecole" on public.teachers
  for select to authenticated
  using (
    public.user_can_query_data()
    and school_id = public.current_school_id()
    and (
      public.current_role() in ('directeur', 'econome', 'secretaire', 'surveillant', 'instituteur', 'professeur')
      or (
        public.current_role() in ('eleve', 'parent')
        and exists (
          select 1 from public.students s
          join public.class_rooms c on c.id = s.class_id
          where s.school_id = teachers.school_id
            and c.school_id = teachers.school_id
            and (
              (public.current_role() = 'eleve' and s.id = public.current_student_id())
              or (public.current_role() = 'parent' and s.parent_id = public.current_parent_id())
            )
            and (
              c.head_teacher_id = teachers.id
              or exists (
                select 1 from public.teaching_assignments ta
                where ta.school_id = teachers.school_id
                  and ta.teacher_id = teachers.id
                  and ta.class_id = s.class_id
              )
            )
        )
      )
    )
  );

-- Les données financières d'abonnement ne concernent pas les élèves/parents.
revoke select on public.subscription_events from anon, authenticated;
drop policy if exists "subscription_events_select_proprie_ecole" on public.subscription_events;

revoke select on public.subscriptions from anon, authenticated;
grant select (id, school_id, plan_id, starts_at, ends_at, student_limit, created_at)
  on public.subscriptions to authenticated;

-- ----------------------------------------------------------------------------
-- 3. Écritures notes / métadonnées : compte actif obligatoire
-- ----------------------------------------------------------------------------
drop policy if exists "grades_insert_enseignant_affecte" on public.grades;
create policy "grades_insert_enseignant_affecte" on public.grades
  for insert to authenticated
  with check (
    public.user_can_query_data()
    and school_is_writable(grades.school_id)
    and grades.school_id = current_school_id()
    and current_teacher_id() is not null
    and exists (select 1 from public.teaching_assignments a
                where a.school_id = grades.school_id
                  and a.teacher_id = current_teacher_id()
                  and a.class_id = grades.class_id
                  and a.subject_id = grades.subject_id)
    and exists (select 1 from public.students s
                where s.id = grades.student_id
                  and s.school_id = grades.school_id
                  and s.class_id = grades.class_id)
  );

drop policy if exists "grades_update_enseignant_affecte" on public.grades;
create policy "grades_update_enseignant_affecte" on public.grades
  for update to authenticated
  using (
    public.user_can_query_data()
    and school_is_writable(grades.school_id)
    and grades.school_id = current_school_id()
    and current_teacher_id() is not null
    and exists (select 1 from public.teaching_assignments a
                where a.school_id = grades.school_id
                  and a.teacher_id = current_teacher_id()
                  and a.class_id = grades.class_id
                  and a.subject_id = grades.subject_id)
    and exists (select 1 from public.students s
                where s.id = grades.student_id
                  and s.school_id = grades.school_id
                  and s.class_id = grades.class_id)
  )
  with check (
    public.user_can_query_data()
    and school_is_writable(grades.school_id)
    and grades.school_id = current_school_id()
    and current_teacher_id() is not null
    and exists (select 1 from public.teaching_assignments a
                where a.school_id = grades.school_id
                  and a.teacher_id = current_teacher_id()
                  and a.class_id = grades.class_id
                  and a.subject_id = grades.subject_id)
    and exists (select 1 from public.students s
                where s.id = grades.student_id
                  and s.school_id = grades.school_id
                  and s.class_id = grades.class_id)
  );

drop policy if exists "report_metas_insert_responsables" on public.report_metas;
create policy "report_metas_insert_responsables" on public.report_metas
  for insert to authenticated
  with check (
    public.user_can_query_data()
    and school_is_writable(report_metas.school_id)
    and report_metas.school_id = current_school_id()
    and (public.current_role() in ('directeur','econome','surveillant')
      or (current_teacher_id() is not null and exists (
        select 1 from public.students s join public.class_rooms c on c.id = s.class_id
        where s.id = report_metas.student_id
          and s.school_id = report_metas.school_id
          and c.head_teacher_id = current_teacher_id())))
  );

drop policy if exists "report_metas_update_role_resume" on public.report_metas;
create policy "report_metas_update_role_resume" on public.report_metas
  for update to authenticated
  using (
    public.user_can_query_data()
    and school_is_writable(report_metas.school_id)
    and report_metas.school_id = current_school_id()
    and (public.current_role() in ('directeur','econome','surveillant')
      or (current_teacher_id() is not null and exists (
        select 1 from public.students s join public.class_rooms c on c.id = s.class_id
        where s.id = report_metas.student_id
          and s.school_id = report_metas.school_id
          and c.head_teacher_id = current_teacher_id())))
  )
  with check (
    public.user_can_query_data()
    and school_is_writable(report_metas.school_id)
    and report_metas.school_id = current_school_id()
    and (public.current_role() in ('directeur','econome','surveillant')
      or (current_teacher_id() is not null and exists (
        select 1 from public.students s join public.class_rooms c on c.id = s.class_id
        where s.id = report_metas.student_id
          and s.school_id = report_metas.school_id
          and c.head_teacher_id = current_teacher_id())))
  );

-- ----------------------------------------------------------------------------
-- 4. Mise à jour du profil : cohérence Auth / profiles.email
-- ----------------------------------------------------------------------------
grant update (email) on public.profiles to authenticated;

-- ----------------------------------------------------------------------------
-- 5. save_grade / update_report_meta : restauration des gardes 00017
-- ----------------------------------------------------------------------------
create or replace function public.save_grade(
  p_student_id uuid,
  p_class_id   uuid,
  p_subject_id uuid,
  p_period     text,
  p_field      text,
  p_value      numeric
)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school  uuid := public.current_school_id();
  v_teacher uuid := public.current_teacher_id();
  v_period_type text;
  v_field   text;
  v_value   numeric;
begin
  perform public.assert_active_account();

  if public.current_role() not in ('instituteur','professeur') or v_teacher is null then
    raise exception 'Action non autorisée : cette classe ou cette matière ne vous est pas affectée.';
  end if;
  if not public.school_is_writable(v_school) then
    raise exception 'Mode lecture seule : l''abonnement de votre école est expiré. Les modifications sont désactivées.';
  end if;

  select period_type into v_period_type
  from public.school_settings where school_id = v_school;
  if coalesce(v_period_type, 'semestre') = 'trimestre' then
    if p_period not in ('T1','T2','T3') then
      raise exception 'Période invalide.';
    end if;
  else
    if p_period not in ('S1','S2') then
      raise exception 'Période invalide.';
    end if;
  end if;

  v_field := p_field;
  if v_field not in ('devoir1','devoir2','composition') then
    raise exception 'Requête invalide.';
  end if;
  v_value := p_value;
  if v_value is not null and (v_value < 0 or v_value > 20) then
    raise exception 'La note doit être comprise entre 0 et 20.';
  end if;
  if not exists (select 1 from public.students s
                  where s.id = p_student_id and s.school_id = v_school and s.class_id = p_class_id) then
    raise exception 'Élève introuvable dans cette classe de votre école.';
  end if;
  if not exists (select 1 from public.teaching_assignments a
                 where a.school_id = v_school and a.teacher_id = v_teacher
                   and a.class_id = p_class_id and a.subject_id = p_subject_id) then
    raise exception 'Action non autorisée : cette classe ou cette matière ne vous est pas affectée.';
  end if;
  if not exists (select 1 from public.class_subjects cs
                 where cs.school_id = v_school and cs.class_id = p_class_id
                   and cs.subject_id = p_subject_id) then
    raise exception 'Cette matière n''est pas au programme de cette classe.';
  end if;

  insert into public.grades
    (school_id, student_id, class_id, subject_id, period, devoir1, devoir2, composition)
  values
    (v_school, p_student_id, p_class_id, p_subject_id, p_period, null, null, null)
  on conflict (school_id, student_id, class_id, subject_id, period) do nothing;

  update public.grades
  set devoir1     = case when v_field = 'devoir1' then v_value else devoir1 end,
      devoir2     = case when v_field = 'devoir2' then v_value else devoir2 end,
      composition = case when v_field = 'composition' then v_value else composition end,
      updated_at  = pg_catalog.now()
  where school_id = v_school and student_id = p_student_id
    and class_id = p_class_id and subject_id = p_subject_id and period = p_period;
end;
$$;

create or replace function public.update_report_meta(
  p_student_id uuid,
  p_period     text,
  p_conduct    text default null,
  p_absences   int  default null,
  p_comment    text default null
)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school  uuid := public.current_school_id();
  v_teacher uuid := public.current_teacher_id();
  v_student record;
  v_period_type text;
begin
  perform public.assert_active_account();

  if public.current_role() not in ('directeur','econome','surveillant') and v_teacher is null then
    raise exception 'Modification non autorisée.';
  end if;
  if not public.school_is_writable(v_school) then
    raise exception 'Mode lecture seule : l''abonnement de votre école est expiré. Les modifications sont désactivées.';
  end if;

  select period_type into v_period_type from public.school_settings where school_id = v_school;
  if coalesce(v_period_type, 'semestre') = 'trimestre' then
    if p_period not in ('T1','T2','T3') then
      raise exception 'Période invalide.';
    end if;
  else
    if p_period not in ('S1','S2') then
      raise exception 'Période invalide.';
    end if;
  end if;

  select s.id, s.class_id, c.head_teacher_id into v_student
  from public.students s join public.class_rooms c on c.id = s.class_id
  where s.id = p_student_id and s.school_id = v_school;
  if not found then
    raise exception 'Élève introuvable dans votre école.';
  end if;
  if v_teacher is not null and v_student.head_teacher_id is distinct from v_teacher then
    raise exception 'Modification non autorisée.';
  end if;
  if p_absences is not null and p_absences < 0 then
    raise exception 'Requête invalide.';
  end if;

  insert into public.report_metas (school_id, student_id, period, conduct, absences, comment)
  values (v_school, p_student_id, p_period, coalesce(p_conduct, 'Bonne'), coalesce(p_absences, 0), coalesce(p_comment, ''))
  on conflict (school_id, student_id, period) do update set
    conduct    = coalesce(p_conduct, public.report_metas.conduct),
    absences   = coalesce(p_absences, public.report_metas.absences),
    comment    = coalesce(p_comment, public.report_metas.comment),
    updated_at = pg_catalog.now();
end;
$$;

revoke execute on function public.save_grade(uuid, uuid, uuid, text, text, numeric) from public, anon;
grant execute on function public.save_grade(uuid, uuid, uuid, text, text, numeric) to authenticated;
revoke execute on function public.update_report_meta(uuid, text, text, int, text) from public, anon;
grant execute on function public.update_report_meta(uuid, text, text, int, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 6. Quota d'élèves : approbation groupée + auto-approbation à la borne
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
        values (v_school, v_req.user_id, 'approve_student', 'registration_requests', v_req.id,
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
        values (v_school, v_req.user_id, 'approve_parent', 'registration_requests', v_req.id, jsonb_build_object('child_code', v_req.child_code));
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
      values (v_school, v_req.user_id, 'reject_student', 'registration_requests', v_req.id, jsonb_build_object('reason', p_reason));
    end if;
  end loop;

  return v_requests;
end;
$$;

revoke execute on function public.decide_registration_requests_impl(uuid[], boolean, text) from public, anon, authenticated;
grant execute on function public.decide_registration_requests_impl(uuid[], boolean, text) to service_role;

create or replace function public.finish_student_registration(
  p_user_id uuid,
  p_school_id uuid,
  p_first_name text,
  p_last_name text,
  p_phone text,
  p_email text,
  p_gender text,
  p_birth_date date,
  p_class_id uuid
)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_profile_exists boolean;
  v_request_id uuid;
  v_approved boolean := false;
  v_student_id uuid;
  v_school record;
  v_child_code text;
  v_pending int;
  v_class record;
  v_seat_count int;
  v_students_before int;
  v_limit int;
begin
  if p_user_id is null then raise exception 'Compte introuvable.'; end if;
  if p_class_id is null then raise exception 'Sélectionnez une classe.'; end if;

  select * into v_school from public.schools where id = p_school_id;
  if not found then raise exception 'École introuvable.'; end if;

  if not v_school.registration_open or coalesce(v_school.suspended, false) then
    raise exception 'Les inscriptions sont fermées dans cette école.';
  end if;

  if not public.school_is_writable(p_school_id) then
    raise exception 'Les inscriptions sont momentanément indisponibles dans cette école (abonnement expiré).';
  end if;

  select count(*) into v_pending
  from public.registration_requests
  where school_id = p_school_id and status = 'EN_ATTENTE';
  if v_pending >= 100 then
    raise exception 'Cette école a déjà trop de demandes en attente. Contactez l''école directement.';
  end if;

  if not exists (
    select 1 from public.class_rooms where id = p_class_id and school_id = p_school_id
  ) then
    raise exception 'Cette classe n''appartient pas à cette école.';
  end if;

  select exists (select 1 from public.profiles where id = p_user_id) into v_profile_exists;
  if v_profile_exists then
    raise exception 'Un compte existe déjà avec cet e-mail.';
  end if;

  -- Contrôle de capacité AVANT toute écriture : l'élève n'est créé
  -- (et le compteur de matricules consommé) que si la classe a une place.
  select * into v_class from public.class_rooms where id = p_class_id;
  select count(*) into v_seat_count
  from public.students s
  where s.school_id = p_school_id
    and s.class_id = p_class_id
    and not exists (
      select 1 from public.profiles pr
      where pr.student_id = s.id and pr.status = 'EN_ATTENTE'
    );
  if v_seat_count >= v_class.capacity then
    raise exception 'La classe % est complète (% places).', v_class.name, v_class.capacity;
  end if;

  -- Effectif actuel (élèves déjà créés, toutes situations confondues) pour
  -- décider l'auto-approbation sans décalage d'un à la borne exacte.
  select count(*) into v_students_before from public.students where school_id = p_school_id;
  select si.student_limit into v_limit from public.subscription_info(p_school_id) si;

  -- Générer le code élève MAINTENANT (6 caractères, unique par école)
  v_child_code := public.generate_school_code(p_school_id, 6, 'child_code');

  -- Créer l'élève MAINTENANT avec son code, parent_id = null pour l'instant
  insert into public.students (
    school_id, matricule, child_code, first_name, last_name, gender, birth_date, class_id, parent_id, enrolled_at
  ) values (
    p_school_id,
    public.next_student_matricule(p_school_id, (select school_year from public.school_settings where school_id = p_school_id)),
    v_child_code,
    trim(p_first_name), trim(p_last_name),
    coalesce(p_gender::public.app_gender, 'F'::public.app_gender),
    coalesce(p_birth_date, date '2015-01-01'),
    p_class_id, null, current_date
  ) returning id into v_student_id;

  -- Profil élève EN_ATTENTE, mais déjà lié à l'élève (student_id)
  insert into public.profiles (id, school_id, role, status, first_name, last_name, phone, email, student_id)
  values (p_user_id, p_school_id, 'eleve', 'EN_ATTENTE', trim(p_first_name), trim(p_last_name), trim(p_phone), trim(p_email), v_student_id);

  -- Demande d'inscription
  insert into public.registration_requests
    (school_id, user_id, role, first_name, last_name, email, phone, gender, birth_date, class_id)
  values
    (p_school_id, p_user_id, 'eleve', trim(p_first_name), trim(p_last_name), trim(p_email), trim(p_phone),
     p_gender::public.app_gender, p_birth_date, p_class_id)
  returning id into v_request_id;

  -- Approbation automatique si activée et si le nouvel élève reste dans le quota
  -- (v_students_before < limite autorise exactement la borne : après insertion
  -- l'effectif vaut v_students_before + 1 <= limite).
  if v_school.auto_approve_students then
    v_approved := (v_limit is null or v_students_before < v_limit)
      and public.school_is_writable(p_school_id);
  end if;

  if v_approved then
    -- Échéancier de l'élève
    perform public.build_payment_plan(v_student_id);

    update public.profiles set status = 'ACTIF' where id = p_user_id;

    update public.registration_requests
    set status = 'APPROUVEE', decided_at = current_date
    where id = v_request_id;

    insert into public.audit_log (school_id, actor_id, action, entity, entity_id, payload)
    values (p_school_id, p_user_id, 'auto_approve_student', 'registration_requests', v_request_id, jsonb_build_object('student_id', v_student_id));
  end if;

  -- Retourner AUSSI le child_code pour l'afficher au parent/élève
  return jsonb_build_object(
    'request_id', v_request_id,
    'approved', v_approved,
    'student_id', v_student_id,
    'child_code', v_child_code
  );
end;
$$;

revoke execute on function public.finish_student_registration(uuid, uuid, text, text, text, text, text, date, uuid)
  from public, anon, authenticated;
grant execute on function public.finish_student_registration(uuid, uuid, text, text, text, text, text, date, uuid)
  to service_role;

-- ----------------------------------------------------------------------------
-- 7. Inscription élève déjà inscrit : contrôle registration_open + suspension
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

revoke execute on function public.finish_enrolled_student_registration(uuid, uuid, text, date, text, text)
  from anon, authenticated, public;
grant execute on function public.finish_enrolled_student_registration(uuid, uuid, text, date, text, text)
  to service_role;

-- ----------------------------------------------------------------------------
-- 8. open_classes : ne rien exposer pour une école suspendue
-- ----------------------------------------------------------------------------
create or replace function public.open_classes(p_school_id uuid, p_matricule text default null)
returns table (class_id uuid, name text, cycle public.app_cycle, level_label text, capacity int, filled int)
language sql stable security definer set search_path = '' as $$
  select c.id, c.name, c.cycle, l.label, c.capacity,
         (select count(*) from public.students st where st.class_id = c.id)::int as filled
  from public.class_rooms c
  join public.levels l on l.id = c.level_id
  join public.schools sc on sc.id = c.school_id
  where c.school_id = p_school_id
    and sc.registration_open
    and not coalesce(sc.suspended, false)
    and (p_matricule is null
         or (sc.matricule is not null
             and upper(trim(p_matricule)) = upper(trim(sc.matricule))))
    and (select count(*) from public.students st where st.class_id = c.id) < c.capacity
  order by c.name
$$;

revoke execute on function public.open_classes(uuid, text) from public;
grant execute on function public.open_classes(uuid, text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 9. Paiements : verrouillage, référence réelle, pas d'effacement
-- ----------------------------------------------------------------------------
create or replace function public.record_cash_payment_unchecked(p_payment_id uuid, p_amount int)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school uuid := public.current_school_id();
  v_role text := public.current_role();
  v_p public.payments%rowtype;
  v_added int;
  v_ref text;
  v_attempt int;
begin
  if v_role not in ('directeur','econome') then
    raise exception 'Seuls l''économe et la direction encaissent les espèces.';
  end if;
  if not public.school_is_writable(v_school) then
    raise exception 'Mode lecture seule : l''abonnement de votre école est expiré. Les modifications sont désactivées.';
  end if;
  select * into v_p from public.payments
  where id = p_payment_id and school_id = v_school
  for update;
  if not found then
    raise exception 'Échéance introuvable.';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > v_p.amount - v_p.paid_amount then
    raise exception 'Montant invalide.';
  end if;

  v_added := least(p_amount, v_p.amount - v_p.paid_amount);
  if nullif(trim(coalesce(v_p.reference, '')), '') is null then
    v_ref := null;
    for v_attempt in 1..20 loop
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

  update public.payments
  set paid_amount = least(v_p.amount, v_p.paid_amount + v_added),
      method = 'especes',
      paid_at = pg_catalog.now(),
      manual_status = null,
      reference = coalesce(nullif(trim(v_p.reference), ''), v_ref)
  where id = p_payment_id
  returning * into v_p;

  insert into public.audit_log (school_id, actor_id, actor_role, action, entity, entity_id, payload)
  values (v_school, auth.uid(), v_role, 'payment_recorded_cash', 'payments', p_payment_id,
          jsonb_build_object('amount', v_added, 'reference', v_p.reference));

  return jsonb_build_object(
    'payment_id', p_payment_id,
    'paid_amount', v_p.paid_amount,
    'status', v_p.status,
    'reference', v_p.reference
  );
end;
$$;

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
  where id = p_payment_id and school_id = v_school
  for update;
  if not found then
    raise exception 'Échéance introuvable.';
  end if;

  if p_manual_status = 'paye' then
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
    if coalesce(v_p.paid_amount, 0) <= 0 then
      raise exception 'Enregistrez d''abord le montant de l''acompte avant de le déclarer.';
    end if;
    update public.payments
    set manual_status = 'acompte',
        method = coalesce(method, 'especes')
    where id = p_payment_id;
  else
    -- 'impaye' ou 'a_venir' : changer uniquement le statut déclaré, sans
    -- jamais effacer un encaissement (paid_amount/method/paid_at conservés).
    update public.payments
    set manual_status = p_manual_status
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

revoke execute on function public.record_cash_payment_unchecked(uuid, int) from public, anon, authenticated;
revoke execute on function public.set_payment_manual_status_unchecked(uuid, text, text) from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 10. Anti-spam contact_messages : dernière IP de la chaîne (la plus fiable)
-- ----------------------------------------------------------------------------
create or replace function public.contact_messages_rate_limit()
returns trigger
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_headers jsonb := nullif(current_setting('request.headers', true), '')::jsonb;
  v_xff     text := coalesce(v_headers ->> 'x-forwarded-for', '');
  v_ip      text := nullif(trim(regexp_replace(v_xff, '^.*,', '')), '');
begin
  if v_ip is not null then
    if not public.sys_rate_limit('contact:' || v_ip, 3, 3600) then
      raise exception 'Trop de messages en peu de temps. Réessayez plus tard.';
    end if;
  elsif not public.sys_rate_limit('contact:' || lower(trim(new.email)), 2, 3600) then
    raise exception 'Trop de messages en peu de temps. Réessayez plus tard.';
  end if;

  if (select count(*) from public.contact_messages
      where email = new.email
        and created_at > pg_catalog.now() - interval '1 hour') >= 3 then
    raise exception 'Trop de messages en peu de temps. Réessayez plus tard.';
  end if;
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 11. admin_school_stats : tenir compte de la suspension réelle
-- ----------------------------------------------------------------------------
create or replace function public.admin_school_stats()
returns table (
  school_id uuid,
  school_name text,
  matricule text,
  student_count bigint,
  class_count bigint,
  teacher_count bigint,
  subscription_status text
)
language plpgsql volatile security definer set search_path = '' as $$
begin
  return query
  select
    s.id as school_id,
    s.name as school_name,
    s.matricule as matricule,
    coalesce(st.cnt, 0) as student_count,
    coalesce(cr.cnt, 0) as class_count,
    coalesce(t.cnt, 0) as teacher_count,
    case
      when coalesce(s.suspended, false) then 'INACTIF'
      when not s.registration_open then 'INACTIF'
      when sub.ends_at is null then 'INACTIF'
      when sub.ends_at < current_date then 'INACTIF'
      else 'ACTIF'
    end as subscription_status
  from public.schools s
  left join (
    select x.school_id, count(*) as cnt from public.students x group by x.school_id
  ) st on st.school_id = s.id
  left join (
    select x.school_id, count(*) as cnt from public.class_rooms x group by x.school_id
  ) cr on cr.school_id = s.id
  left join (
    select x.school_id, count(*) as cnt from public.teachers x group by x.school_id
  ) t on t.school_id = s.id
  left join public.subscriptions sub on sub.school_id = s.id
  order by s.name;
end;
$$;

revoke execute on function public.admin_school_stats() from public, anon, authenticated;
grant execute on function public.admin_school_stats() to service_role;

-- ============================================================================
-- Fin de la migration 20260101000062 — idempotente.
-- ============================================================================
