-- ============================================================================
-- Indexes complémentaires, uniquement sur des chemins OBSERVÉS dans le code :
--  * adminAnalytics.js  -> comptages mensuels schools/students (created_at)
--  * adminAnalytics.js  -> filtre subscriptions.ends_at >= aujourd'hui
--  * adminAnalytics.js  -> comptages globaux profiles par rôle
--  * admin_dashboard    -> agrégats grades par période / paiements récents
-- Tous les indexes sont IF NOT EXISTS : la migration est rejouable.
-- Aucune politique RLS n'est modifiée.
-- ============================================================================

create index if not exists idx_schools_created_at
  on public.schools (created_at desc);

create index if not exists idx_students_school_created
  on public.students (school_id, created_at desc);

create index if not exists idx_subscriptions_ends_at
  on public.subscriptions (ends_at);

create index if not exists idx_profiles_role_status
  on public.profiles (role, status);

create index if not exists idx_grades_school_period
  on public.grades (school_id, period);

create index if not exists idx_payments_school_created
  on public.payments (school_id, created_at desc);
