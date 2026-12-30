import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";
import { SplashScreen } from "@/components/SplashScreen";
import { SplashDoneContext } from "@/context/SplashContext";
import { SuspenseOutlet } from "@/components/ui/PageSuspense";

/**
 * Site public : fond blanc, une seule navbar fixe rendue ici, puis le contenu.
 *
 * Le hero démarre tout en haut de page (marge --hero-top-gap) et la navbar fixe
 * le chevauche visuellement : aucun espace n'est réservé pour elle dans le flux,
 * donc aucune bande blanche ni boîte vide au-dessus du hero.
 */
export function PublicLayout({ hideHeaderFooter }: { hideHeaderFooter?: boolean } = {}) {
  const { pathname } = useLocation();
  // Splash de l'accueil : monté ICI (layout synchrone) et non dans HomePage
  // (lazy). Sinon, pendant le chargement du chunk de la page d'accueil, le
  // footer du layout restait visible quelques secondes AVANT le splash.
  const isHome = pathname === "/";
  const shouldHide = hideHeaderFooter || pathname === "/maintenance";

  // Le carrousel du héros ne démarre qu'une fois le splash de l'accueil terminé.
  const [splashDone, setSplashDone] = useState(!isHome);
  useEffect(() => {
    setSplashDone(!isHome);
  }, [isHome]);

  // Style de barre de défilement propre aux pages publiques (voir index.css).
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("public-site");
    return () => root.classList.remove("public-site");
  }, []);

  return (
    // `relative` : ancre la sentinelle de la navbar sur le haut de page.
    // `flow-root` : la marge du hero ne remonte plus sur <body> (décalage au chargement).
    // `overflow-x-clip` : aucun défilement horizontal, sans conteneur de défilement.
    <div className="page-bg relative min-h-svh flow-root overflow-x-clip bg-white">
      <SplashDoneContext.Provider value={splashDone}>
        {isHome && <SplashScreen forceShow onDone={() => setSplashDone(true)} />}
        {!shouldHide && <Navbar />}
        {/* Pas de key={pathname} : il remontait toute la page à chaque clic
            (perte d'état, skeletons et refetch systématiques). Le défilement
            en haut de page est déjà géré par ScrollToTop dans App.tsx. */}
        <main>
          <SuspenseOutlet />
        </main>
        {!shouldHide && <Footer />}
      </SplashDoneContext.Provider>
    </div>
  );
}
