/**
 * Tests unitaires — sessions MFA multi-instances et cache optionnel.
 *
 * Aucune base de données n'est contactée : la RPC `consume_mfa_nonce` est
 * simulée par un client factice. Le secret de test est injecté AVANT
 * l'import dynamique pour que config.js le voie (les imports statiques sont
 * évalués avant le corps du module).
 */

import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MFA_PREAUTH_SECRET = "test-secret-mfa-preauth";

const { createPreAuthSession, peekPreAuthSession, consumePreAuthSession } =
  await import("../src/lib/mfa-sessions.js");
const cache = await import("../src/lib/cache.js");

/** Client Supabase factice : ne conserve que les arguments de la RPC. */
function fakeSvc(result, error = null) {
  return {
    calls: [],
    rpc(name, args) {
      this.calls.push({ name, args });
      return Promise.resolve({ data: result, error });
    },
  };
}

test("createPreAuthSession produit un token signé en deux parties", () => {
  const token = createPreAuthSession("agent-123");
  assert.equal(token.split(".").length, 2);
  assert.ok(token.length > 16);
});

test("peekPreAuthSession lit l'agent sans consommer le jeton", () => {
  const token = createPreAuthSession("agent-456");
  assert.equal(peekPreAuthSession(token), "agent-456");
  assert.equal(peekPreAuthSession(token), "agent-456");
});

test("un token falsifié ou tronqué est refusé", () => {
  const token = createPreAuthSession("agent-789");
  const [payload, sig] = token.split(".");
  assert.equal(peekPreAuthSession(`${payload}.${sig.slice(0, -1)}${sig.endsWith("0") ? "1" : "0"}`), null);
  assert.equal(peekPreAuthSession("token-invalide"), null);
  assert.equal(peekPreAuthSession(""), null);
});

test("consumePreAuthSession appelle la RPC atomique avec le nonce et l'expiration", async () => {
  const token = createPreAuthSession("agent-abc");
  const svc = fakeSvc(true);
  assert.equal(await consumePreAuthSession(token, svc), "agent-abc");
  assert.equal(svc.calls.length, 1);
  assert.equal(svc.calls[0].name, "consume_mfa_nonce");
  assert.equal(svc.calls[0].args.p_agent_id, "agent-abc");
  assert.match(svc.calls[0].args.p_nonce, /^[0-9a-f]{32}$/);
  assert.ok(!Number.isNaN(Date.parse(svc.calls[0].args.p_expires_at)));
});

test("consumePreAuthSession échoue fermé sur rejeu ou erreur RPC", async () => {
  const token = createPreAuthSession("agent-def");
  assert.equal(await consumePreAuthSession(token, fakeSvc(false)), null);
  assert.equal(await consumePreAuthSession(token, fakeSvc(null, new Error("DB down"))), null);
});

test("le cache est inactif sans variables d'environnement (aucun service contacté)", async () => {
  // Ce test s'exécute avec les variables UPSTASH absentes de l'environnement
  // de test : les fonctions doivent être des no-op déterministes.
  if (cache.cacheEnabled) return; // environnement explicitement configuré : on saute
  assert.equal(await cache.cacheGetJson("cle"), null);
  assert.equal(await cache.cacheSetJson("cle", { a: 1 }, 30), false);
  assert.equal(await cache.cacheDelete("cle"), false);
});
