/**
 * Cache optionnel adossé à l'API REST d'Upstash Redis.
 *
 * AUCUNE dépendance npm : l'API REST est appelée avec le `fetch` natif de
 * Node ≥ 22. Tant que UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN ne
 * sont pas définis, `cache.enabled` vaut false et tous les appels sont des
 * no-op (aucun service externe contacté, aucun comportement modifié).
 *
 * Ce cache est volontairement LIMITÉ aux lectures agrégées non critiques
 * (statistiques d'administration). La sécurité — rate limiting, anti-replay
 * TOTP, sessions MFA — reste atomique dans PostgreSQL : un cache qui perd une
 * clé ne doit jamais ouvrir une barrière de sécurité.
 */
const URL = process.env.UPSTASH_REDIS_REST_URL ?? "";
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN ?? "";

export const cacheEnabled = Boolean(URL && TOKEN);

async function command(...args) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const res = await fetch(URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const body = await res.json();
    return body?.result ?? null;
  } catch {
    return null; // cache best-effort : un échec = miss, jamais d'erreur métier
  } finally {
    clearTimeout(timer);
  }
}

/** Retourne l'objet JSON mis en cache, ou null (absent, expiré ou indisponible). */
export async function cacheGetJson(key) {
  if (!cacheEnabled) return null;
  const raw = await command("GET", key);
  if (typeof raw !== "string") return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** Écrit un objet JSON avec un TTL en secondes. Best-effort. */
export async function cacheSetJson(key, value, ttlSeconds) {
  if (!cacheEnabled) return false;
  const ttl = Number.isInteger(ttlSeconds) && ttlSeconds > 0 ? ttlSeconds : 60;
  const result = await command("SET", key, JSON.stringify(value), "EX", ttl);
  return result === "OK";
}

/** Invalidation explicite (utile après une écriture métier). */
export async function cacheDelete(key) {
  if (!cacheEnabled) return false;
  const result = await command("DEL", key);
  return typeof result === "number" && result > 0;
}
