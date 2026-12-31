# Classora AI — intégration CrowLLM (primaire) avec fallback Groq

Assistant conversationnel intégré à CLASSORA, sans modification de l'architecture existante (Express + Supabase/RLS + React/TypeScript).

## Configuration Render (Web Service `scolia-api`)

| Variable | Obligatoire | Rôle |
| --- | --- | --- |
| `CROWLLM_API_KEY` | oui | Clé secrète CrowLLM, **serveur uniquement** (jamais `VITE_CROWLLM_*`) |
| `CROWLLM_BASE_URL` | non | URL de base, défaut `https://crowllm.com/v1` |
| `CROWLLM_MODEL_DEFAULT` | non | Modèle chat par défaut, défaut `nemotron-3.5-lightning-30b-a3b:free` |
| `CROWLLM_MODEL_REASONING` | non | Modèle raisonnement, défaut `nemotron-3-ultra-550b-a55b:free` |
| `CROWLLM_MODEL_VISION` | non | Modèle vision, défaut `nemotron-3.5-super-vl-120b-a12b:free` |
| `CROWLLM_MODEL_LIGHT` | non | Modèle léger, défaut `nemotron-3.5-bolt-e4b:free` |
| `GROQ_API_KEY` | non | Clé secrète Groq, fallback si CrowLLM échoue avant tout jeton émis |
| `GROQ_BASE_URL` | non | URL de base, défaut `https://api.groq.com/openai/v1` |
| `GROQ_MODEL_*` | non | Modèles de repli (`default`, `reasoning`, `vision`, `light`) |

Sans `CROWLLM_API_KEY` ni `GROQ_API_KEY`, `/api/ai/chat` répond `503` explicitement : aucune réponse fictive. CrowLLM est le fournisseur primaire ; le bascule vers Groq ne se déclenche que si CrowLLM échoue avant d'avoir délivré le premier jeton au client.

Le prompt système (identité Classora IA + rôle + contexte vérifié + outils) est indépendant du modèle utilisé ; aucune mention de fournisseur ou modèle externe n'est renvoyée à l'utilisateur.

CrowLLM n'expose aucun modèle de transcription audio : la dictée fonctionne via la Web Speech API dans Chrome/Edge. `/api/ai/transcribe` répond explicitement `503` (transcription serveur indisponible) et `capabilities.transcription = false` ; les navigateurs sans Web Speech API affichent directement l'invitation à utiliser Chrome/Edge.

Si `VITE_API_URL` pointe vers un domaine personnalisé, l'ajouter à `connect-src` de la CSP dans `render.yaml`.

## Migration SQL

Appliquer `backend/supabase/migrations/20260101000061_ai_conversations.sql` (tables `ai_conversations` / `ai_messages`, trigger `updated_at`, RLS propriétaire + établissement). Aucune migration historique modifiée.
Suite pgTAP associée : `backend/supabase/tests/rls_012_ai_conversations.test.sql`.

## API

- `POST /api/ai/chat` : flux **NDJSON** (`application/x-ndjson`), événements `conversation`, `user_message`, `tool_start`, `tool_result`, `delta`, `done`, `error`. Annulation via `AbortController`. `regenerate: true` remplace la dernière réponse.
- `GET /api/ai/capabilities` : rôle, suggestions, outils autorisés et disponibilité de la transcription serveur (`transcription`).
- `POST /api/ai/transcribe` : désactivé (CrowLLM n'a pas de modèle audio) — répond `503` avec invitation à utiliser Chrome/Edge.
- `GET|POST /api/ai/conversations`, `GET|PATCH|DELETE /api/ai/conversations/:id`.

Toutes les routes exigent un JWT Supabase valide, un compte `ACTIF`, un mot de passe changé, un `school_id` et l'un des rôles `directeur`, `professeur`, `instituteur`, `eleve` ou `parent`. Le `school_id` et le rôle proviennent exclusivement du profil serveur.

## Personnalité et prompts

La couche `backend/api/src/lib/ai/prompts/` compose le prompt système en sections indépendantes du modèle : identité officielle Classora IA (`identity.js`), instructions du rôle (`director.js`, `teacher.js`, `student.js`, `parent.js`), contexte utilisateur vérifié, règles opérationnelles et outils autorisés (`composePrompt.js`). Classora IA ne se présente jamais comme un modèle ou fournisseur externe.

## Outils

Les lectures sont effectuées avec un client Supabase portant le **JWT de l'appelant** (RLS existante intégralement appliquée) et les calculs réutilisent les RPC métier (`class_report_cards`, `grade_subject_average`, `weighted_average`). Les périmètres nominatifs dépendent du rôle : direction (établissement), enseignant (classes affectées), élève (son dossier), parent (ses enfants rattachés). Toutes les données transmises restent limitées par la RLS et les contrôles serveur.

- Consultation : `get_my_profile`, `get_my_classes`, `list_students`, `list_teachers`, `get_class_results`, `get_my_absences`, `get_student_information`, `get_teacher_information`, `get_parent_children`, `get_child_school_report`
- Pédagogie (cadrage vérifié, rédaction par le modèle, contenu non publié) : `generate_lesson`, `generate_quiz`, `generate_exercises`, `generate_exam`, `generate_revision_sheet`, `generate_correction`
- Analyse : `calculate_class_average`, `analyze_class_performance`, `analyze_student_progress`, `analyze_attendance`, `list_students_by_results`, `get_attendance_ranking`, `get_school_statistics`, `compare_classes`

Interdictions matérielles : aucune écriture sur les notes/officiels, aucune suppression, aucun changement de rôle, aucune publication, aucun accès inter-établissement.

## Tests

```bash
npm run lint
npm run test:backend
npm run build
npm run test:rls:remote   # nécessite SCOLIA_DB_URL + pgtap
```
