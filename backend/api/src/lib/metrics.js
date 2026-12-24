/**
 * Observabilité minimale, SANS dépendance externe.
 *
 * Buts :
 *  - fournir un identifiant de requête (X-Request-Id) corrélable dans les logs ;
 *  - exposer des compteurs agrégés sur /healthz (uptime, 5xx, latence p95) ;
 *  - notifier un webhook OPTIONNEL en cas d'erreur non gérée (ALERT_WEBHOOK_URL).
 *
 * Le webhook est désactivé tant que la variable n'est pas définie : aucun
 * service externe n'est donc introduit par défaut. Les messages notifiés sont
 * sanitizés (message seul, jamais le corps de requête ni de donnée d'élève).
 */
import { randomUUID } from "node:crypto";

const STARTED_AT = Date.now();
const MAX_SAMPLES = 1000;

const counters = {
  requests: 0,
  "2xx": 0,
  "4xx": 0,
  "5xx": 0,
  unhandled: 0,
};
const latencies = [];
const lastAlerts = new Map();

/** Enregistre la fin d'une requête et attache un identifiant corrélable. */
export function metricsMiddleware(req, res, next) {
  req.requestId = randomUUID();
  res.setHeader("X-Request-Id", req.requestId);
  const started = process.hrtime.bigint();
  res.on("finish", () => {
    counters.requests += 1;
    const bucket = res.statusCode >= 500 ? "5xx" : res.statusCode >= 400 ? "4xx" : "2xx";
    counters[bucket] += 1;
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    latencies.push(ms);
    if (latencies.length > MAX_SAMPLES) latencies.shift();
  });
  next();
}

/** À appeler depuis le middleware d'erreur final. */
export function recordUnhandledError() {
  counters.unhandled += 1;
}

/** Aperçu lisible sur /healthz (agrégats uniquement, aucune donnée personnelle). */
export function metricsSnapshot() {
  const sorted = latencies.slice().sort((a, b) => a - b);
  const p95 = sorted.length ? Math.round(sorted[Math.floor(sorted.length * 0.95)]) : 0;
  return {
    uptimeSeconds: Math.floor((Date.now() - STARTED_AT) / 1000),
    requests: counters.requests,
    responses2xx: counters["2xx"],
    responses4xx: counters["4xx"],
    responses5xx: counters["5xx"],
    unhandledErrors: counters.unhandled,
    latencyP95Ms: p95,
    memoryRssMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
  };
}

/**
 * Alerte best-effort. Au plus une notification par (kind) toutes les 60 s :
 * une boucle d'erreurs ne doit pas transformer le serveur en générateur de spam.
 */
export function notifyAlert(kind, message) {
  const target = process.env.ALERT_WEBHOOK_URL;
  if (!target) return;
  const now = Date.now();
  if (now - (lastAlerts.get(kind) ?? 0) < 60_000) return;
  lastAlerts.set(kind, now);

  const safeMessage = String(message ?? "").slice(0, 300);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  fetch(target, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, message: safeMessage, at: new Date().toISOString() }),
    signal: controller.signal,
  })
    .catch(() => {
      /* notification best-effort : jamais d'impact sur la réponse HTTP */
    })
    .finally(() => clearTimeout(timer));
}
