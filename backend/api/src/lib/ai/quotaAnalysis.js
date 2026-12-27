/**
 * Analyse intelligente des limites Groq (HTTP + en-têtes).
 *
 * Entrée : statut HTTP, en-têtes de réponse et uniquement une indication de
 * classe d'erreur / mots-clés génériques (JAMAIS le corps brut ni la clé API).
 * Sortie : décision de rotation, état cible, type de limitation et date de
 * réinitialisation estimée.
 */

import { MODEL_STATES } from "./modelRegistry.js";

const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const MAX_RESET_MS = DAY_MS + HOUR_MS;
const AUTH_COOLDOWN_MS = MINUTE_MS;
const PROVIDER_BACKOFF_MS = 30_000;
const MODEL_NOT_FOUND_BACKOFF_MS = 15 * MINUTE_MS;

/** Lecture insensible à la casse pour Headers, Map ou objet plain. */
export function getHeader(headers, name) {
  if (!headers) return null;
  const target = name.toLowerCase();
  if (typeof headers.get === "function") {
    try {
      return headers.get(name) ?? null;
    } catch {
      /* en-têtes non conformes */
    }
  }
  if (typeof headers.entries === "function") {
    for (const [key, value] of headers.entries()) {
      if (String(key).toLowerCase() === target) return String(value);
    }
  }
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === target) return String(value);
  }
  return null;
}

/**
 * Convertit une durée Groq (« 6s », « 1m12s », « 2h », « 60 », « 500ms »,
 * HTTP-date) en millisecondes relatives à maintenant. Renvoie null si non
 * interprétable.
 */
export function parseDurationMs(value, now = Date.now()) {
  if (value === null || value === undefined || value === "") return null;
  const raw = typeof value === "number" ? String(value) : String(value).trim();
  if (!raw) return null;

  // retry-after peut être une date HTTP absolue.
  if (/[a-z]{3},\s*\d/i.test(raw) || /\b(gmt|utc)\b/i.test(raw)) {
    const date = Date.parse(raw);
    return Number.isFinite(date) ? Math.max(0, date - now) : null;
  }

  let total = 0;
  let matched = false;
  // « ms » est testé avant « m » pour ne pas lire 500ms comme 500 minutes.
  const unitRe = /(\d+(?:\.\d+)?)\s*(ms|d|h|m|s)/gi;
  for (const match of raw.matchAll(unitRe)) {
    const amount = Number(match[1]);
    const unit = match[2].toLowerCase();
    const factor = unit === "ms" ? 1 : unit === "d" ? DAY_MS : unit === "h" ? HOUR_MS : unit === "m" ? MINUTE_MS : 1000;
    total += amount * factor;
    matched = true;
  }
  if (!matched && /^\d+(?:\.\d+)?$/.test(raw)) {
    total = Number(raw) * 1000;
    matched = true;
  }
  if (!matched || !Number.isFinite(total)) return null;
  return Math.max(0, Math.min(Math.round(total), MAX_RESET_MS));
}

function parseRemaining(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(String(value).trim());
  return Number.isFinite(n) ? n : null;
}

function resetAtFromMs(ms, now = Date.now()) {
  return new Date(now + Math.max(0, Math.min(ms, MAX_RESET_MS))).toISOString();
}

/** Prochaine minuit UTC (réinitialisation journalière Groq), + marge. */
function nextUtcMidnight(now = Date.now()) {
  const d = new Date(now);
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 30);
  return new Date(next).toISOString();
}

/** Extrait les signaux utiles des en-têtes Groq (aucune donnée sensible). */
export function readRateLimitSignals(headers, now = Date.now()) {
  return {
    remainingRequests: parseRemaining(getHeader(headers, "x-ratelimit-remaining-requests")),
    remainingTokens: parseRemaining(getHeader(headers, "x-ratelimit-remaining-tokens")),
    resetRequestsMs: parseDurationMs(getHeader(headers, "x-ratelimit-reset-requests"), now),
    resetTokensMs: parseDurationMs(getHeader(headers, "x-ratelimit-reset-tokens"), now),
    retryAfterMs: parseDurationMs(getHeader(headers, "retry-after"), now),
  };
}

function classify429(signals, hint, now) {
  const text = String(hint ?? "").toLowerCase();
  const mentionsTokens = /token/i.test(text);
  const mentionsDay = /\b(day|daily|24\s*h|24 hours|journalier|rpd|tpd)\b/i.test(text);
  const mentionsMinute = /\b(minute|min|rpm|tpm|par minute)\b/i.test(text);

  const maxResetMs = Math.max(
    signals.retryAfterMs ?? 0,
    signals.resetRequestsMs ?? 0,
    signals.resetTokensMs ?? 0,
  );

  let limitType;
  if (mentionsDay || (maxResetMs >= HOUR_MS && !mentionsMinute && !mentionsTokens)) {
    limitType = "daily";
  } else if (signals.remainingTokens === 0 || mentionsTokens) {
    limitType = "tokens";
  } else if (mentionsMinute || (maxResetMs > 0 && maxResetMs <= 90_000)) {
    limitType = "minute";
  } else {
    limitType = "requests";
  }

  let resetAt;
  if (maxResetMs > 0) {
    resetAt = resetAtFromMs(maxResetMs, now);
  } else if (limitType === "daily") {
    resetAt = nextUtcMidnight(now);
  } else {
    resetAt = resetAtFromMs(MINUTE_MS, now);
  }

  return {
    rotatable: true,
    state: MODEL_STATES.RATE_LIMITED,
    limitType,
    errorCode: `quota_${limitType}`,
    resetAt,
    retryAfterMs: signals.retryAfterMs,
  };
}

/**
 * Extrait uniquement des indicateurs génériques d'un message fournisseur
 * (jamais le message lui-même) : modèle absent, quota journalier, par minute
 * ou de tokens. Le résultat peut être journalisé sans exposer de contenu.
 */
export function extractSafeErrorHint(message) {
  if (typeof message !== "string" || !message) return "";
  const hints = [];
  if (/model.*(not|does not|unknown|inaccessible|unavailable)|unknown model|invalid model/i.test(message)) {
    hints.push("model not found");
  }
  if (/\b(?:per\s+day|daily|rpd|tpd)\b|requests?\s+per\s+day|tokens?\s+per\s+day/i.test(message)) {
    hints.push("daily");
  }
  if (/\b(?:per\s+minute|rpm|tpm)\b|requests?\s+per\s+minute|tokens?\s+per\s+minute/i.test(message)) {
    hints.push("minute");
  }
  if (/\btokens?\b/i.test(message)) hints.push("tokens");
  return hints.join(" ");
}

/**
 * Classe une erreur Groq. `errorClass` est un nom de classe connu ou un statut,
 * `hint` un texte de diagnostic générique (jamais journalisé ni renvoyé tel quel).
 */
export function analyzeQuotaError({ status, headers, errorClass = "", hint = "" }, now = Date.now()) {
  const code = String(errorClass ?? "");
  const text = String(hint ?? "");
  const lower = text.toLowerCase();

  if (code === "Abort" || code === "AbortError" || code === "APIUserAbortError" || code === "ABORT_ERR") {
    return { rotatable: false, state: null, limitType: "abort", errorCode: "aborted", resetAt: null };
  }

  // 401 / 403 : clé ou permissions fournisseur — aucune rotation justifiée.
  if (status === 401 || status === 403 || code === "AuthenticationError" || code === "PermissionDeniedError") {
    return {
      rotatable: false,
      abortRotation: true,
      state: MODEL_STATES.AUTH_ERROR,
      limitType: "auth",
      errorCode: status === 403 ? "provider_forbidden" : "auth_error",
      // Délai court : une correction de clé / permission est réintégrée sans redémarrage.
      resetAt: resetAtFromMs(AUTH_COOLDOWN_MS, now),
    };
  }

  if (status === 429 || code === "RateLimitError") {
    return classify429(readRateLimitSignals(headers, now), text, now);
  }

  // Modèle inexistant ou inaccessible (pas un quota, mais bascule justifiée).
  const modelMissing = /model.*(not|does not|unknown|inaccessible|unavailable)|unknown model|invalid model/i.test(lower);
  if (status === 404 || (status === 400 && modelMissing)) {
    return {
      rotatable: true,
      state: MODEL_STATES.TEMPORARILY_UNAVAILABLE,
      limitType: "model_not_found",
      errorCode: "model_not_found",
      resetAt: resetAtFromMs(MODEL_NOT_FOUND_BACKOFF_MS, now),
    };
  }

  // Indisponibilité temporaire du fournisseur / réseau / timeout.
  if (
    (typeof status === "number" && status >= 500) ||
    (status === undefined && /Timeout|Connection|APIError/i.test(code))
  ) {
    return {
      rotatable: true,
      state: MODEL_STATES.TEMPORARILY_UNAVAILABLE,
      limitType: "provider",
      errorCode: status ? `provider_${status}` : "provider_network",
      resetAt: resetAtFromMs(PROVIDER_BACKOFF_MS, now),
    };
  }

  // Autres 4xx (requête invalide, etc.) : jamais assimilées à un quota.
  return {
    rotatable: false,
    state: null,
    limitType: "client_error",
    errorCode: status ? `http_${status}` : "unknown_error",
    resetAt: null,
  };
}

/**
 * Après une réponse réussie, exploite les en-têtes pour anticiper une limite
 * épuisée et éviter une requête 429 inutile sur le prochain tour.
 * Renvoie null si le modèle reste disponible.
 */
export function analyzeSuccessHeaders(headers, now = Date.now()) {
  const signals = readRateLimitSignals(headers, now);
  const exhaustedRequests = signals.remainingRequests === 0;
  const exhaustedTokens = signals.remainingTokens === 0;
  const resetMs = Math.max(
    signals.resetRequestsMs ?? 0,
    signals.resetTokensMs ?? 0,
    signals.retryAfterMs ?? 0,
  );
  if ((!exhaustedRequests && !exhaustedTokens) || resetMs <= 0) return null;

  const limitType = exhaustedTokens ? "tokens" : "requests";
  return {
    state: MODEL_STATES.RATE_LIMITED,
    limitType,
    errorCode: preactivateCode(limitType),
    resetAt: resetAtFromMs(resetMs, now),
  };
}

function preactivateCode(limitType) {
  return limitType === "tokens" ? "quota_tokens" : "quota_requests";
}
