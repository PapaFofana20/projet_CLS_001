// Navigation du bas sur mobile : quatre raccourcis autour d'un bouton « Plus » central.
import { useState } from "react";
import { NavLink } from "react-router-dom";
import { useSchool } from "@/context/SchoolContext";
import { useTeaching } from "@/context/TeachingContext";
import { navFor, type NavItem } from "@/routes/navigation";
import type { Role, SessionUser } from "@/types";
import { cn } from "@/utils/cn";
import { preloadRoute } from "@/lib/routePrefetch";
import { Icon } from "@/components/ui/Icon";
import { MoreSheet } from "./MoreSheet";

// Quatre raccourcis maximum autour du bouton « Plus ». Chaque rôle n'affiche
// que les onglets dont il a réellement besoin ; le reste (emploi du temps,
// bulletins, paramètres…) reste accessible depuis le menu « Plus ».
const PRIMARY_PATHS: Record<Role, string[]> = {
  // Direction : pilotage, inscriptions et finances — pas d'emploi du temps.
  directeur: ["/app", "/app/eleves", "/app/eleves/demandes", "/app/paiements"],
  econome: ["/app", "/app/paiements", "/app/eleves", "/app/parametres"],
  secretaire: ["/app", "/app/eleves", "/app/parametres"],
  surveillant: ["/app", "/app/presences", "/app/eleves", "/app/parametres"],
  // Enseignants : classe, appel et notes ; l'emploi du temps reste dans « Plus ».
  instituteur: ["/app", "/app/eleves", "/app/presences", "/app/notes"],
  professeur: ["/app", "/app/eleves", "/app/presences", "/app/notes"],
  eleve: ["/app", "/app/notes", "/app/bulletins", "/app/timetables"],
  // Les parents suivent les résultats et les paiements, pas l'EDT de l'école.
  parent: ["/app", "/app/notes", "/app/paiements", "/app/bulletins"],
};

const SHORT_LABELS: Record<string, string> = {
  "/app": "Accueil",
  "/app/eleves": "Élèves",
  "/app/eleves/demandes": "Demandes",
  "/app/inscription-eleve": "Inscrire",
  "/app/timetables": "EDT",
  "/app/notes": "Notes",
  "/app/bulletins": "Bulletins",
  "/app/presences": "Présences",
  "/app/paiements": "Paiements",
  "/app/parametres": "Profil",
  "/app/abonnement": "Abo",
};

// Petite règle métier : on raccourcit les libellés pour qu'ils tiennent dans la barre du bas.
function shortLabel(item: NavItem): string {
  if (SHORT_LABELS[item.to]) return SHORT_LABELS[item.to];
  return item.label.length > 12 ? item.label.split(" ")[0] : item.label;
}

// On garde UNIQUEMENT les pages propres au rôle : plus de remplissage
// automatique avec les premiers liens restants (c'est ce qui ajoutait l'EDT
// au directeur). Une entrée indisponible (ex. école verrouillée, bulletins
// réservés au professeur titulaire) laisse simplement un emplacement vide.
function primaryItems(items: NavItem[], role: Role): NavItem[] {
  const preferred = PRIMARY_PATHS[role]
    .map((path) => items.find((item) => item.to === path))
    .filter((item): item is NavItem => Boolean(item));
  if (preferred.length > 0) return preferred.slice(0, 4);
  // École sans abonnement : seuls Abonnement et Profil subsistent. On les
  // garde visibles plutôt que d'afficher une barre vide.
  return items.slice(0, 4);
}

// Barre de navigation mobile, visible seulement sur petit écran.
export function BottomNav({ user }: { user: SessionUser }) {
  const { headClasses } = useTeaching();
  const school = useSchool();
  const [moreOpen, setMoreOpen] = useState(false);
  const items = navFor(user.role, { isHead: (headClasses || []).length > 0, locked: school?.missing });
  const primary = primaryItems(items, user.role);
  // Deux raccourcis à gauche, deux à droite : le « + » reste au centre même
  // quand un rôle a moins de quatre entrées (emplacement vide compensé).
  const left = [primary[0], primary[1]];
  const right = [primary[2], primary[3]];

  const renderShortcut = (item: NavItem | undefined, slot: number) => {
    if (!item) return <span key={`vide-${slot}`} aria-hidden="true" className="min-w-0 flex-1" />;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.to === "/app"}
        aria-label={item.label}
        onMouseEnter={() => preloadRoute(item.to)}
        onFocus={() => preloadRoute(item.to)}
        className={({ isActive }) =>
          cn(
            "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[11px] font-semibold leading-none transition",
            isActive ? "bg-lime text-forest" : "text-white/80",
          )
        }
      >
        <Icon name={item.icon} className="text-[22px]" />
        <span className="w-full truncate text-center">{shortLabel(item)}</span>
      </NavLink>
    );
  };

  return (
    <>
      <nav
        aria-label="Navigation mobile"
        className="no-print fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 flex items-center gap-1 rounded-3xl bg-forest px-1.5 py-1 shadow-soft md:hidden"
      >
        {left.map((item, index) => renderShortcut(item, index))}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-label="Ouvrir le menu complet"
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          aria-controls="more-sheet"
          className="flex min-h-14 min-w-0 flex-1 flex-col items-center justify-end gap-0.5 rounded-2xl px-1 pb-1 text-[11px] font-semibold leading-none text-white/80 transition"
        >
          <span className="grid size-12 -mt-7 place-items-center rounded-full bg-lime text-forest shadow-card ring-4 ring-forest">
            <Icon name="add" className="text-[26px]" />
          </span>
          <span>Plus</span>
        </button>
        {right.map((item, index) => renderShortcut(item, index + 2))}
      </nav>
      <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} user={user} />
    </>
  );
}
