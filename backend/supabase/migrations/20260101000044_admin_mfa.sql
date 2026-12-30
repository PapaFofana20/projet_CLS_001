-- 20260101000044_admin_mfa.sql
-- Ajout du MFA/TOTP sur la console d'administration Classora.
-- Renommé depuis l'ancien préfixe « 0045 » : ce préfixe était trié avant
-- 20260101000001 par la CLI, donc ALTER TABLE public.admin_agents échouait
-- (table créée en 20260101000024). Le nouveau préfixe place cette migration
-- après 0043 et avant 0054 qui référence admin_mfa_sessions.
--
-- Colonnes sur admin_agents :
--   totp_secret      : secret base32 généré côté serveur, stocké haché ? non,
--                      le secret brut est nécessaire pour générer les codes.
--                      Il est protégé par le service_role (jamais exposé au client).
--   totp_enabled     : MFA activé pour cet agent.
--   totp_enabled_at  : horodatage de l'activation.
--
-- Table admin_mfa_sessions :
--   Sessions pré-authentifiées (après mot de passe, avant validation TOTP).
--   Durée de vie courte (5 min). Utilisées par /admin/mfa/verify pour compléter
--   l'authentification à 2 facteurs.

ALTER TABLE public.admin_agents
  ADD COLUMN IF NOT EXISTS totp_secret TEXT,
  ADD COLUMN IF NOT EXISTS totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS totp_enabled_at TIMESTAMPTZ;

-- Index pour nettoyage rapide des sessions expirées.
CREATE TABLE IF NOT EXISTS public.admin_mfa_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES public.admin_agents(id) ON DELETE CASCADE,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_mfa_sessions_agent_id
  ON public.admin_mfa_sessions(agent_id);
CREATE INDEX IF NOT EXISTS idx_admin_mfa_sessions_expires_at
  ON public.admin_mfa_sessions(expires_at);

-- RLS : seuls service_role peut écrire ; les agents ne lisent pas leurs propres
-- sessions (contrôle côté route Express via service_role).
ALTER TABLE public.admin_mfa_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_mfa_sessions FORCE ROW LEVEL SECURITY;

-- Pas de policy client : aucune lecture/écriture via clé anon.
-- service_role (bypass RLS) gère tout côté serveur.

-- Commentaires pour la documentation.
COMMENT ON COLUMN public.admin_agents.totp_secret IS 'Secret TOTP base32 (RFC 6238) pour MFA console admin.';
COMMENT ON COLUMN public.admin_agents.totp_enabled IS 'MFA activé pour cet agent administratif.';
COMMENT ON COLUMN public.admin_agents.totp_enabled_at IS 'Date/heure dactivation du MFA.';

-- ============================================================================
-- Partie fusionnée depuis l'ancien doublon 20260101000044_enrolled_student_account.sql
-- (même version de migration : une seule entrée pour le CLI Supabase).
-- ============================================================================

-- ============================================================================
-- 00044 — Compte élève créé à partir du matricule d'élève.
--
-- Parcours : le directeur inscrit l'élève (enroll_student génère son matricule
-- unique, ex. EC260001). L'élève crée ensuite son compte en saisissant SON
-- matricule : le compte est rattaché à la fiche déjà inscrite (profiles.
-- student_id), ACTIF immédiatement — plus de fiche en double, plus d'attente
-- de validation. Le matricule élève ne sert qu'à cette création : la connexion
-- reste matricule d'école + e-mail + mot de passe.
-- Exécution réservée au service_role (Edge Function register-enrolled-student).
-- ============================================================================

create or replace function public.finish_enrolled_student_registration(
  p_user_id uuid,
  p_school_id uuid,
  p_student_matricule text,
  p_email text,
  p_phone text
)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  v_student record;
  v_school record;
begin
  if p_user_id is null then raise exception 'Compte introuvable.'; end if;
  select * into v_school from public.schools where id = p_school_id;
  if not found then raise exception 'École introuvable.'; end if;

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

revoke execute on function public.finish_enrolled_student_registration(uuid, uuid, text, text, text)
  from anon, authenticated, public;
grant execute on function public.finish_enrolled_student_registration(uuid, uuid, text, text, text)
  to service_role;
