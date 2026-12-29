// Menu latéral de l'espace scolaire : repliable sur desktop, tiroir sur mobile.
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useSchool } from "@/context/SchoolContext";
import { SIDEBAR_COLLAPSED, SIDEBAR_EXPANDED, useSidebar } from "@/context/SidebarContext";
import { useTeaching } from "@/context/TeachingContext";
import { countPendingFor } from "@/services/registrationService";
import { navFor, type NavItem } from "@/routes/navigation";
import type { SessionUser } from "@/types";
import { cn } from "@/utils/cn";
import { Logo, LogoMark } from "@/components/ui/Brand";
import { Icon } from "@/components/ui/Icon";
import { useAsync } from "@/hooks/useAsync";
import { preloadRoute } from "@/lib/routePrefetch";
import { useModalBehavior } from "@/hooks/useModalBehavior";

/** Délai avant affichage de l'info-bulle au survol (au focus clavier : immédiate). */
const TOOLTIP_DELAY = 300;

/**
 * Info-bulle affichée à droite de l'icône quand la sidebar est repliée.
 * Portail sur document.body : la colonne est en overflow-hidden (transition de largeur),
 * une info-bulle dans le flux serait donc coupée.
 */
function MenuItem({ item, expanded, onNavigate, chatPage }: { item: NavItem; expanded: boolean; onNavigate?: () => void; chatPage?: boolean }) {
  const linkRef = useRef<HTMLAnchorElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null);

  const showTip = useCallback((delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const rect = linkRef.current?.getBoundingClientRect();
      if (rect) setTip({ x: rect.right + 12, y: rect.top + rect.height / 2 });
    }, delay);
  }, []);
  const hideTip = useCallback(() => {
    window.clearTimeout(timer.current);
    setTip(null);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <li className="relative">
      <NavLink
        ref={linkRef}
        to={item.to}
        end={item.to === "/app" || item.to === "/app/eleves"}
        onClick={onNavigate}
        aria-label={expanded ? undefined : item.label}
        onPointerEnter={() => { preloadRoute(item.to); showTip(TOOLTIP_DELAY); }}
        onPointerLeave={hideTip}
        onFocus={() => { preloadRoute(item.to); showTip(0); }}
        onBlur={hideTip}
        className={({ isActive }) =>
          cn(
            "group relative flex min-h-11 items-center rounded-full transition active:scale-[0.98] duration-200",
            expanded ? "gap-3 px-4" : "mx-auto size-11 justify-center",
            isActive
              ? chatPage ? "bg-forest text-lime shadow-lg shadow-black/20" : "bg-lime text-forest shadow-lg shadow-black/20"
              : chatPage ? "text-forest/85 hover:bg-forest/10" : "text-white/85 hover:bg-white/10",
          )
        }
      >
        <Icon name={item.icon} className="shrink-0 text-[22px]" />
        {/* Libellé : masqué (largeur nulle) dans le rail, fondu avec 80 ms de retard quand la sidebar s'ouvre. */}
        <span
          aria-hidden={!expanded}
          className={cn("whitespace-nowrap transition-opacity duration-200", expanded ? "opacity-100 delay-[80ms]" : "w-0 overflow-hidden opacity-0")}
        >
          {item.label}
        </span>
        {expanded ? (
          item.badge ? (
            <span className="ml-auto grid min-w-6 place-items-center rounded-full bg-danger px-1.5 text-xs font-bold leading-6 text-white">{item.badge}</span>
          ) : null
        ) : (
          item.badge ? <span className="absolute right-1 top-1 size-2 rounded-full bg-danger" aria-hidden="true" /> : null
        )}
      </NavLink>
      {tip && !expanded && createPortal(
        <span role="tooltip" style={{ left: tip.x, top: tip.y }}         className="pointer-events-none fixed z-[80] -translate-y-1/2 whitespace-nowrap max-w-xs truncate rounded-xl bg-forest-600 px-3 py-2 text-xs font-semibold text-white shadow-soft">
          {item.label}
        </span>,
        document.body,
      )}
    </li>
  );
}

// Contenu du menu (logo, sections, déconnexion), partagé entre desktop et mobile.
function SidebarContent({ user, pending, expanded, onNavigate, onLogoClick, chatPage }: { user: SessionUser; pending: number; expanded: boolean; onNavigate?: () => void; onLogoClick?: () => void; chatPage?: boolean }) {
  const navigate = useNavigate();
  const { headClasses } = useTeaching();
  const school = useSchool();
  const items = navFor(user.role, { isHead: (headClasses || []).length > 0, locked: school?.missing, badges: pending > 0 ? { "/app/eleves/demandes": pending } : {} });
  const sections = Array.from(new Set(items.map((i) => i.section)));

  return (
    <div className={cn("flex h-full flex-col", chatPage ? "text-forest" : "text-white")}>
      <div className={cn("flex h-[68px] shrink-0 items-center", expanded ? "px-6" : "justify-center px-4")}>
        {expanded ? (
          <Logo dark={!chatPage} to="/" />
        ) : (
          <button type="button" onClick={onLogoClick} aria-label={onLogoClick ? "Déplier le menu" : "Classora, retour à l'accueil"} className={cn("grid size-11 place-items-center rounded-xl transition-colors", chatPage ? "hover:bg-forest/10" : "hover:bg-white/10")}>
            <LogoMark className={cn("h-9 w-9", chatPage && "brightness-0")} />
          </button>
        )}
      </div>

      <nav aria-label="Menu du tableau de bord" className="no-scrollbar flex-1 overflow-y-auto overflow-x-hidden px-3 pb-4">
        {sections.map((section) => (
          <div key={section} className="mb-3">
            <div className={cn("mb-2 flex items-center", expanded ? "px-3" : "justify-center")}>
              {expanded ? (
                <span className={cn("text-[11px] font-bold uppercase tracking-[0.16em]", chatPage ? "text-forest/60" : "text-white/50")}>{section}</span>
              ) : (
                <span aria-hidden="true" className={cn("h-px w-8", chatPage ? "bg-forest/20" : "bg-white/15")} />
              )}
            </div>
            <ul className="space-y-1">
              {items.filter((i) => i.section === section).map((i) => (
                <MenuItem key={i.to} item={i} expanded={expanded} onNavigate={onNavigate} chatPage={chatPage} />
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="m-4 shrink-0">
        <button type="button" onClick={() => navigate("/app/parametres")} className={cn("flex min-h-11 items-center justify-center gap-2 rounded-full bg-forest-600 text-sm font-semibold text-white transition hover:bg-forest-500", expanded ? "w-full" : "mx-auto size-11 px-0")}>
          <Icon name="settings" className={expanded ? "text-[20px]" : "text-[22px]"} />
          {expanded && "Paramètres"}
        </button>
      </div>
    </div>
  );
}

interface Props {
  user: SessionUser;
  drawerOpen: boolean;
  onClose: () => void;
  /** Sur la page Chat IA, la sidebar adopte le vert lime uniforme de la page. */
  chatPage?: boolean;
}

// Colonne fixe sur desktop + tiroir latéral sur mobile.
export function Sidebar({ user, drawerOpen, onClose, chatPage = false }: Props) {
  const { pathname } = useLocation();
  const { user: current } = useAuth();
  const active = current ?? user;
  const sidebar = useSidebar();
  const pending = useAsync(() => (active.role === "directeur" ? countPendingFor(active.schoolId) : Promise.resolve(0)), [active.id, pathname]);
  const drawerRef = useRef<HTMLElement>(null);
  // Le tiroir mobile force l'ouverture sans toucher à l'épinglage mémorisé.
  const expanded = sidebar.expanded || drawerOpen;

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => { onCloseRef.current(); }, [pathname]);
  useModalBehavior(drawerOpen, onClose, drawerRef);

  return (
    <>
      {/* Colonne 1 du flux : elle pousse le contenu (pas de superposition). */}
      <div
        onPointerEnter={sidebar.hoverEnabled ? sidebar.handlers.onPointerEnter : undefined}
        onPointerLeave={sidebar.hoverEnabled ? sidebar.handlers.onPointerLeave : undefined}
        onFocusCapture={sidebar.handlers.onFocusCapture}
        onBlurCapture={sidebar.handlers.onBlurCapture}
        style={{ width: expanded ? SIDEBAR_EXPANDED : SIDEBAR_COLLAPSED }}
        className={cn(
          "sidebar-col no-print sticky top-3 hidden h-[calc(100svh-24px)] shrink-0 self-start overflow-hidden rounded-3xl shadow-card lg:m-3 lg:block",
          chatPage ? "sidebar-lime-surface" : "bg-forest",
          sidebar.animating && "will-change-width",
        )}
      >
        <SidebarContent user={active} pending={pending.data ?? 0} expanded={expanded} onLogoClick={sidebar.togglePinned} chatPage={chatPage} />
      </div>
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-[70] lg:hidden">
          <div className="absolute inset-0 bg-forest/60 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
          <aside
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            tabIndex={-1}
            className={cn("absolute inset-y-0 left-0 w-[19rem] max-w-[88vw] overflow-hidden rounded-r-3xl pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] shadow-soft focus:outline-none drawer-enter", chatPage ? "sidebar-lime-surface" : "bg-forest")}
          >
            <button type="button" onClick={onClose} aria-label="Fermer le menu" className={cn("absolute right-3 top-[max(1rem,env(safe-area-inset-top))] z-10 grid size-11 place-items-center rounded-full", chatPage ? "bg-forest/10 text-forest" : "bg-white/10 text-white")}>
              <Icon name="close" />
            </button>
            <SidebarContent user={active} pending={pending.data ?? 0} expanded onNavigate={onClose} chatPage={chatPage} />
          </aside>
        </div>
      )}
    </>
  );
}