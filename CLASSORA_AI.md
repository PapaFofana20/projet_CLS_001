# Classora AI — intégration CrowLLM (fournisseur unique, modèles NVIDIA)

Assistant conversationnel intégré à CLASSORA, sans modification de l'architecture existante (Express + Supabase/RLS + React/TypeScript).

## Configuration Render (Web Service `scolia-api`)

| Variable | Obligatoire | Rôle |
| --- | --- | --- |
| `CROWLLM_API_KEY` | oui | Clé secrète CrowLLM, **serveur uniquement** (jamais `VITE_CROWLLM_*`) |
| `CROWLLM_BASE_URL` | non | URL de base officielle, défaut `https://crowllm.com/v1` |
| `CROWLLM_MODEL` | non | Modèle NVIDIA Nemotron, défaut `nemotron-3-ultra-550b-a55b:free` |
| `AI_TEMPERATURE`, `AI_TOP_P`, `AI_MAX_TOKENS`, `AI_TIMEOUT_MS` | non | Réglages de génération (valeurs par défaut dans `aiConfig.js`) |

Sans `CROWLLM_API_KEY`, `/api/ai/chat` répond `503` explicitement : aucune réponse fictive. Il n'y a ni fournisseur secondaire ni routage multi-modèles : un seul client (`ai-provider.js`) parle directement à l'API CrowLLM officielle en streaming SSE. Seuls les modèles NVIDIA gratuits autorisés dans `aiConfig.js` (`nemotron-3-ultra-550b-a55b:free` par défaut, `nemotron-3.5-lightning-30b-a3b:free`, `nemotron-3.5-super-vl-120b-a12b:free`) peuvent être envoyés ; tout autre identifiant (autre fournisseur, modèle payant, variante `uncensored` ou modèle instable) est remplacé par le modèle NVIDIA par défaut.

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
