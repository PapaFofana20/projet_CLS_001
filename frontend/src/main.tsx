// Point d'entrée de l'application : monte React et protège le rendu par une barrière d'erreurs.
import React, { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { startPwa } from "@/lib/pwa";
import { restoreDefaultTheme } from "@/components/SplashScreen";

/**
 * ErrorBoundary : capte les erreurs de rendu React et les affiche explicitement
 * au lieu de laisser un écran blanc silencieux.
 */
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // La stack reste en console (diagnostic) ; on ne persiste qu'une référence
    // et un horodatage, pour ne pas exposer de détails applicatifs dans le
    // stockage de session ni saturer ce dernier.
    console.error("[ErrorBoundary] Erreur React capturée :", error, errorInfo);
    try {
      const id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
      sessionStorage.setItem("__lastReactError", JSON.stringify({ id, at: new Date().toISOString() }));
    } catch {
      /* ignore */
    }
  }

  render() {
    if (this.state.hasError && this.state.error) {
      return (
        <div className="min-h-screen bg-mist flex items-center justify-center p-4 text-center">
          <div className="max-w-md bg-white rounded-2xl shadow-soft p-6 border border-red-100">
            <div className="mb-4 grid size-16 place-items-center rounded-full bg-red-50 text-red-600">
              <span aria-hidden="true">⚠️</span>
            </div>
            <h2 className="text-lg font-bold text-ink mb-2">Une erreur est survenue.</h2>
            <p className="text-sm text-neutral-600 mb-4">
              Un problème inattendu est survenu. Rechargez la page ; si le problème persiste, contactez le support{" "}
              en précisant l'heure de l'erreur.
            </p>
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
              className="px-4 py-2 rounded-full bg-forest text-white text-sm font-medium hover:bg-forest-600"
            >
              Recharger la page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Désactive la restauration du scroll par le navigateur AVANT le premier rendu :
// au rechargement de l'accueil, il pouvait restaurer une position en bas de page
// (footer) derrière le splash. Fait ici car un useEffect s'exécute trop tard.
if ("scrollRestoration" in window.history) {
  window.history.scrollRestoration = "manual";
}

// Pose les écouteurs PWA avant le premier rendu : Chrome peut émettre
// beforeinstallprompt très tôt, un écouteur monté dans React serait trop tardif.
startPwa();

// Seule l'accueil mount le splash (PublicLayout) : sur les autres URLs, on
// rétablit immédiatement les couleurs de barre habituelles du site.
if (window.location.pathname !== "/") {
  restoreDefaultTheme();
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);

/**
 * Préchargement des pages publiques les plus demandées (connexion, inscription,
 * tarifs) une fois le premier rendu terminé.
 *
 * Les pages sont découpées en chunks (chargés à la demande par React.lazy) :
 * sans ce préchargement, le premier clic depuis l'accueil attendrait un
 * aller-retour réseau avant d'afficher le formulaire. Ici, le chunk est déjà
 * en cache au moment du clic, sans retarder l'affichage initial.
 */
function prefetchPublicPages() {
  const { pathname } = window.location;
  if (pathname.startsWith("/app") || pathname.startsWith("/admin")) return;

  // Respecte les forfaits mobiles limités et les connexions très lentes.
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (connection?.saveData) return;
  if (connection?.effectiveType && /(^|-)2g$/.test(connection.effectiveType)) return;

  const run = () => {
    // Un chunk indisponible (réseau coupé, déploiement en cours) ne doit pas
    // produire d'erreur non gérée : la navigation affichera l'erreur normalement.
    void import("@/pages/auth/LoginPage").catch(() => {});
    void import("@/pages/auth/RegisterPage").catch(() => {});
    void import("@/pages/auth/PremiumRegisterPage").catch(() => {});
    void import("@/pages/public/PricingPage").catch(() => {});
  };

  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(run, { timeout: 2500 });
  } else {
    window.setTimeout(run, 1500);
  }
}

prefetchPublicPages();