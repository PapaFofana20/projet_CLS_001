// Mise en page de l'espace privé : sidebar, topbar et contenu des pages.
import { useState } from "react";
import { useLocation } from "react-router-dom";
import { ChildProvider } from "@/context/ChildContext";
import { useCurrentUser } from "@/context/AuthContext";
import { SidebarProvider, useSidebar } from "@/context/SidebarContext";
import { TeachingProvider } from "@/context/TeachingContext";
import { SubscriptionBanner } from "@/features/subscription/SubscriptionBanner";
import { MaintenanceBanner } from "./MaintenanceBanner";
import { HydrationBanner } from "./HydrationBanner";
import { usePageMeta } from "@/hooks/usePageMeta";
import { BottomNav } from "./BottomNav";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { SuspenseOutlet } from "@/components/ui/PageSuspense";
import { AIFloatingAssistant } from "@/features/ai/components/AIFloatingAssistant";

// Assemblage des deux colonnes et des bandeaux au-dessus du contenu.
function Shell() {
  const user = useCurrentUser();
  const { registerContent } = useSidebar();
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();
  // Sur la page chat, l'en-tête du tableau de bord (Topbar) disparaît
  // sur ordinateur pour laisser l'interface du chat s'afficher correctement.
  const isChatPage = location.pathname === "/app/ai" || location.pathname.startsWith("/app/ai/");
  return (
    <div className={`min-h-screen ${isChatPage ? "bg-lime-pale" : "bg-white"}`}>
      <button type="button" onClick={() => document.getElementById("contenu")?.focus()} className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-lime focus:px-4 focus:py-2">
        Aller au contenu
      </button>
      {/* Deux colonnes dans le flux : la sidebar pousse le contenu, elle ne le recouvre jamais. */}
      <div className={`flex w-full items-start ${isChatPage ? "max-w-none" : "mx-auto max-w-[1920px]"}`}>
        <Sidebar user={user} drawerOpen={drawer} onClose={() => setDrawer(false)} />
        <div
          ref={registerContent}
          className={`@container min-w-0 flex-1 overflow-x-clip ${isChatPage ? "px-0 pb-0" : "px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-8 md:pb-10"}`}
        >
          {/* Sur la page chat, l'en-tête et la barre de navigation mobiles
              sont masqués : la conversation occupe tout l'écran. */}
          {!isChatPage && <Topbar user={user} onMenu={() => setDrawer(true)} />}
          {/* Pas de key={pathname} : il remontait toute la page à chaque clic
              (perte d'état, skeletons et refetch systématiques). Le défilement
              en haut de page est déjà géré par ScrollToTop dans App.tsx. */}
          <main id="contenu" tabIndex={-1} className="min-w-0 focus:outline-none">
            {!isChatPage && (
              <>
                <MaintenanceBanner />
                <HydrationBanner />
                <SubscriptionBanner />
              </>
            )}
            <SuspenseOutlet />
          </main>
        </div>
      </div>
      {!isChatPage && <BottomNav user={user} />}
      <AIFloatingAssistant />
    </div>
  );
}

// Layout public : ajoute les fournisseurs d'état de l'espace privé.
export function DashboardLayout() {
  // Espace scolaire privé : jamais proposé aux moteurs de recherche.
  usePageMeta({ noindex: true });
  return (
    <SidebarProvider>
      <TeachingProvider>
        <ChildProvider>
          <Shell />
        </ChildProvider>
      </TeachingProvider>
    </SidebarProvider>
  );
}