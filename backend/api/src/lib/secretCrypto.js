// Chiffrement au repos des secrets TOTP admin (AES-256-GCM).

// La clé TOTP_ENCRYPTION_KEY est OBLIGATOIRE : le serveur ne démarre pas
// sans elle. Isoler la clé de chiffrement de SUPABASE_SERVICE_ROLE_KEY
// garantit que la compromission de la clé de service n'expose pas les secrets
// TOTP en repos.

// Format : "enc:v1:<iv_b64>:<tag_b64>:<cipher_b64>".

// Rotation : changer TOTP_ENCRYPTION_KEY rend les secrets existants
// illisibles (déchiffrement en échec) — migrer les valeurs avec l'ancienne
// clé avant de la remplacer en production.

// Compatibilité : une valeur sans le préfixe "enc:v1:" est traitée comme un
// secret historique en clair (migration progressive) et renvoyée telle telle.
// Cette compatibilité est fournie pour les anciens dépôts qui n'avaient pas
// encore TOTP_ENCRYPTION_KEY ; elle doit être supprimée une fois la migration
// effectuée.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { TOTP_ENCRYPTION_KEY } from "../config.js";

const PREFIX = "enc:v1:";

function deriveKey() {
  // TOTP_ENCRYPTION_KEY est obligatoire ; plus de fallback sur SERVICE_KEY.
  if (!TOTP_ENCRYPTION_KEY) {
    throw new Error(
      "Configuration serveur incomplète : TOTP_ENCRYPTION_KEY est requis. " +
      "Définissez-le dans les environnements du serveur (Render > Environment) " +
      "sans quoi le serveur refusera de démarrer."
    );
  }
  return createHash("sha256").update(TOTP_ENCRYPTION_KEY).digest();
}

// Chiffre un secret TOTP. Retourne la valeur à stocker en base.
export function encryptTOTPSecret(plain) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${ciphertext.toString("base64")}`;
}

// Déchiffre un secret TOTP stocké. Toute valeur sans le préfixe "enc:v1:" est
// rejetée : le mode compatibilité plaintext a été supprimé pour garantir que
// aucun secret TOTP ne reste lisible en clair en base de données.
export function decryptTOTPSecret(stored) {
  if (stored == null) return null;
  if (typeof stored !== "string" || !stored.startsWith(PREFIX)) {
    throw new Error("Format de secret TOTP chiffré invalide (préfixe enc:v1: manquant).");
  }
  const parts = stored.slice(PREFIX.length).split(":");
  if (parts.length !== 3 || parts.some((p) => !p)) {
    throw new Error("Format de secret TOTP chiffré invalide.");
  }
  const [ivB64, tagB64, cipherB64] = parts;
  const decipher = createDecipheriv("aes-256-gcm", deriveKey(), Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(cipherB64, "base64")), decipher.final()]).toString("utf8");
}
