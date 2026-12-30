/**
 * Chiffrement au repos des secrets TOTP admin (AES-256-GCM).
 *
 * La clé est dérivée (SHA-256) de TOTP_ENCRYPTION_KEY si elle est définie,
 * sinon de SUPABASE_SERVICE_ROLE_KEY pour compatibilité avec les secrets déjà
 * stockés. Le secret ne repose jamais en clair en base.
 * Format : "enc:v1:<iv_b64>:<tag_b64>:<cipher_b64>".
 *
 * Rotation : changer TOTP_ENCRYPTION_KEY rend les secrets existants
 * illisibles (déchiffrement en échec) — migrer les valeurs avec l'ancienne
 * clé avant de la remplacer en production.
 *
 * Compatibilité : une valeur sans le préfixe "enc:v1:" est traitée comme un
 * secret historique en clair (migration progressive) et renvoyée telle quelle.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { SERVICE_KEY, TOTP_ENCRYPTION_KEY } from "../config.js";

const PREFIX = "enc:v1:";

function deriveKey() {
  // La variable dédiée prend le pas sur la clé de service : on peut ainsi
  // isoler (et remplacer) la clé de chiffrement sans toucher à service_role.
  const source = TOTP_ENCRYPTION_KEY || SERVICE_KEY;
  if (!source) {
    throw new Error("Configuration serveur incomplète (TOTP_ENCRYPTION_KEY ou SUPABASE_SERVICE_ROLE_KEY).");
  }
  return createHash("sha256").update(source).digest();
}

/** Chiffre un secret TOTP. Retourne la valeur à stocker en base. */
export function encryptTOTPSecret(plain) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${ciphertext.toString("base64")}`;
}

/** Déchiffre un secret TOTP stocké. Les secrets historiques en clair sont retournés tels quels. */
export function decryptTOTPSecret(stored) {
  if (stored == null) return null;
  if (typeof stored !== "string" || !stored.startsWith(PREFIX)) return stored;
  const parts = stored.slice(PREFIX.length).split(":");
  if (parts.length !== 3 || parts.some((p) => !p)) {
    throw new Error("Format de secret TOTP chiffré invalide.");
  }
  const [ivB64, tagB64, cipherB64] = parts;
  const decipher = createDecipheriv("aes-256-gcm", deriveKey(), Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(cipherB64, "base64")), decipher.final()]).toString("utf8");
}
