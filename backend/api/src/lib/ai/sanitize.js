// Séparation du contenu destiné à l'utilisateur et des tokens de raisonnement
// interne émis par certains modèles (<think>…</think>). Le filtrage se fait au
// niveau du fournisseur, avant tout événement réseau et avant persistance.

// NB (audit 2026-12-31) : ces deux constantes avaient été écrasées par le
// caractère « ∮ » (U+222E) — OPEN === CLOSE — rendant le sanitiseur de flux
// inopérant (le raisonnement brut arrivait jusqu'au client).
const OPEN = "<think>";
const CLOSE = "</think>";

/** Patrons de raisonnement en chaîne que le modèle pourrait glisser dans le
 * contenu final (quand il met son raisonnement dans `content` au lieu de
 * `reasoning_content`). Supprimés avant envoi au client et avant persistance.
 * Ces patrons sont volontairement spécifiques pour ne pas altérer une réponse
 * légitime qui les contiendrait par hasard. */
const REASONING_PATTERNS = [
  /^the user said[^.]*\.\s*/i,
  /^this is a (simple )?(greeting|salutation)[^.]*\.\s*/i,
  /^according to (the )?guidelines?[^.]*\.\s*/i,
  /^i need to (check|verify)[^.]*\.\s*/i,
  /^let('s| us) call[^.]*\.\s*/i,
  /^i should respond[^.]*\.\s*/i,
  /^the user (is asking|wants|said)[^.]*\.\s*/i,
  /^i will (check|verify|look up)[^.]*\.\s*/i,
  /^let me (check|verify|think)[^.]*\.\s*/i,
  /^(l'utilisateur (a dit|demande|veut))[^.]*\.\s*/i,
  /^(c'est une (simple )?(salutation|greeting))[^.]*\.\s*/i,
  /^(selon (les )?(consignes|instructions|règles))[^.]*\.\s*/i,
  /^(je dois (vérifier|contrôler))[^.]*\.\s*/i,
  /^(j'appelle|j vais appeler|appelons l'outil)[^.]*\.\s*/i,
  /^(je devrais répondre)[^.]*\.\s*/i,
  /^(laissez moi (vérifier|regarder|penser))[^.]*\.\s*/i,
];

/** Nettoie un contenu complet (messages persistés, réponses finales). */
export function stripReasoningBlocks(text) {
  let cleaned = String(text ?? "").replace(/∮[\s\S]*?(?:<\/think>|$)/gi, "");
  for (const pattern of REASONING_PATTERNS) {
    cleaned = cleaned.replace(pattern, "");
  }
  return cleaned.trim();
}

/** Supprime les patrons de raisonnement résiduels dans un texte déjà propre. */
export function stripReasoningPatterns(text) {
  let cleaned = String(text ?? "");
  for (const pattern of REASONING_PATTERNS) {
    cleaned = cleaned.replace(pattern, "");
  }
  return cleaned.trim();
}

/**
 * Filtre streaming sans état global : tamponne les préfixes partiels de
 * `∮` répartis sur plusieurs chunks et ne laisse passer que le texte final.
 */
export function createStreamSanitizer() {
  let inThink = false;
  let pending = "";

  return {
    push(chunk) {
      let s = pending + String(chunk ?? "");
      pending = "";
      if (inThink) {
        const end = s.toLowerCase().indexOf(CLOSE);
        if (end === -1) return "";
        inThink = false;
        s = s.slice(end + CLOSE.length);
      }
      let out = "";
      while (s.length) {
        const lower = s.toLowerCase();
        const open = lower.indexOf(OPEN);
        if (open === -1) {
          // Conserver un éventuel début de balise coupé par le chunk.
          let hold = 0;
          for (let len = Math.min(OPEN.length - 1, s.length); len > 0; len -= 1) {
            if (OPEN.startsWith(lower.slice(-len))) { hold = len; break; }
          }
          out += s.slice(0, s.length - hold);
          pending = s.slice(s.length - hold);
          break;
        }
        out += s.slice(0, open);
        const rest = s.slice(open + OPEN.length);
        const end = rest.toLowerCase().indexOf(CLOSE);
        if (end === -1) {
          inThink = true;
          break;
        }
        s = rest.slice(end + CLOSE.length);
      }
      return out;
    },
    flush() {
      const out = pending;
      pending = "";
      return inThink ? "" : out;
    },
  };
}
