# Classora AI — intégration Groq

Assistant conversationnel intégré à CLASSORA, sans modification de l'architecture existante (Express + Supabase/RLS + React/TypeScript).

## Configuration Render (Web Service `scolia-api`)

| Variable | Obligatoire | Rôle |
| --- | --- | --- |
| `GROQ_API_KEY` | oui | Clé secrète Groq, **serveur uniquement** (jamais `VITE_GROQ_*`) |

Sans `GROQ_API_KEY`, `/api/ai/chat` répond `503` explicitement : aucun fallback fictif.

Les trois modèles et leur ordre de priorité sont centralisés dans
`backend/api/src/lib/ai/modelRegistry.js` : `openai/gpt-oss-120b` (prioritaire),
`openai/gpt-oss-20b`, puis `qwen/qwen3.8-27b`. Aucune variable `GROQ_MODEL`
n'est utilisée : le basculement entre modèles est automatique.

## Rotation automatique des modèles

- Sélection du premier modèle disponible, basculement transparent vers le
  suivant en cas de quota (`429`, en-têtes `retry-after` / `x-ratelimit-*`
  analysés), de modèle indisponible ou d'erreur fournisseur temporaire.
- Une erreur d'authentification (`401`/`403`) n'entraîne aucune rotation.
- Chaque modèle dispose d'un état (`AVAILABLE`, `RATE_LIMITED`,
  `TEMPORARILY_UNAVAILABLE`, `AUTH_ERROR`, `DISABLED`) partagé par toutes les
  instances Express via PostgreSQL (migration 00062), avec réactivation
  automatique à l'échéance estimée.
- Le contexte conversationnel, les instructions système, les permissions, les
  définitions d'outils et les résultats d'outils déjà exécutés sont identiques
  pour tous les modèles ; un outil n'est jamais réexécuté à cause d'un
  basculement.
- Console admin technique : `GET /admin/ai-models` et
  `POST /admin/ai-models` (désactivation/réactivation superadmin), page
  `/admin/supervision/ia/modeles`. Aucune information de consommation n'est
  exposée aux élèves ni aux professeurs ; seul un libellé discret du modèle
  ayant répondu est affiché dans la conversation.

Si `VITE_API_URL` pointe vers un domaine personnalisé, l'ajouter à `connect-src` de la CSP dans `render.yaml`.

## Migration SQL

Appliquer `backend/supabase/migrations/20260101000061_ai_conversations.sql` (tables `ai_conversations` / `ai_messages`, trigger `updated_at`, RLS propriétaire + établissement) puis `backend/supabase/migrations/20260101000062_ai_model_states.sql` (état partagé des modèles et RPC atomiques de rotation). Aucune migration historique modifiée.
Suite pgTAP associée : `backend/supabase/tests/rls_012_ai_conversations.test.sql`.

## API

- `POST /api/ai/chat` : flux **NDJSON** (`application/x-ndjson`), événements `conversation`, `user_message`, `tool_start`, `tool_result`, `delta`, `done`, `error`. Annulation via `AbortController`. `regenerate: true` remplace la dernière réponse.
- `GET /api/ai/capabilities` : rôle, suggestions et outils autorisés.
- `GET|POST /api/ai/conversations`, `GET|PATCH|DELETE /api/ai/conversations/:id`.

Toutes les routes exigent un JWT Supabase valide, un compte `ACTIF`, un mot de passe changé, un `school_id` et l'un des rôles `directeur`, `professeur`, `instituteur`, `eleve`. Le `school_id` et le rôle proviennent exclusivement du profil serveur.

## Outils

Les lectures sont effectuées avec un client Supabase portant le **JWT de l'appelant** (RLS existante intégralement appliquée) et les calculs réutilisent les RPC métier (`class_report_cards`, `grade_subject_average`, `weighted_average`). Toutes les réponses d'outils sont anonymisées (aucun nom, prénom, e-mail, téléphone ou date de naissance).

- Consultation : `get_my_profile`, `get_my_classes`, `get_class_results`, `get_my_absences`, `get_student_information`, `get_teacher_information`
- Pédagogie (cadrage vérifié, rédaction par le modèle, contenu non publié) : `generate_lesson`, `generate_quiz`, `generate_exercises`, `generate_exam`, `generate_revision_sheet`, `generate_correction`
- Analyse : `calculate_class_average`, `analyze_class_performance`, `analyze_student_progress`, `analyze_attendance`

Interdictions matérielles : aucune écriture sur les notes/officiels, aucune suppression, aucun changement de rôle, aucune publication, aucun accès inter-établissement.

## Tests

```bash
npm run lint
npm run test:backend
npm run build
npm run test:rls:remote   # nécessite SCOLIA_DB_URL + pgtap
```
