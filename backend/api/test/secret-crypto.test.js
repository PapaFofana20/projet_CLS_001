/**
 * Tests unitaires — chiffrement au repos des secrets TOTP (secretCrypto.js).
 *
 * Régression critique : le déchiffrement lisait mal le préfixe "enc:v1:"
 * (split(":") décalait iv/tag/cipher) et échouait systématiquement.
 */

import { test } from "node:test";
import assert from "node:assert/strict";

process.env.TOTP_ENCRYPTION_KEY = "test-totp-encryption-key";

const { encryptTOTPSecret, decryptTOTPSecret } = await import("../src/lib/secretCrypto.js");

test("encrypt/decrypt TOTP fait un aller-retour exact", () => {
  const secret = "JBSWY3DPEHPK3PXP";
  const stored = encryptTOTPSecret(secret);
  assert.match(stored, /^enc:v1:[^:]+:[^:]+:[^:]+$/);
  assert.equal(stored.split(":").length, 5);
  assert.equal(decryptTOTPSecret(stored), secret);
});

test("decrypt TOTP refuse un format tronqué", () => {
  assert.throws(() => decryptTOTPSecret("enc:v1:abc"), /invalide/i);
});

test("decrypt TOTP rejette les secrets sans préfixe chiffré (pas de plaintext)", () => {
  assert.throws(() => decryptTOTPSecret("JBSWY3DPEHPK3PXP"), /invalide/i);
});

test("decrypt TOTP rejette une altération du chiffré", () => {
  const stored = encryptTOTPSecret("JBSWY3DPEHPK3PXP");
  const parts = stored.split(":");
  parts[4] = `${parts[4].slice(0, -2)}AA`;
  assert.throws(() => decryptTOTPSecret(parts.join(":")));
});
