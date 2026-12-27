// Raccourci flottant vers Classora AI, présent sur les pages de l'espace école
// (masqué sur l'espace IA lui-même et pour les rôles non habilités).

import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

const ALLOWED = new Set(["directeur", "professeur", "instituteur", "eleve"]);

export function AIFloatingAssistant() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  if (!user || !ALLOWED.has(user.role) || pathname.startsWith("/app/ai")) return null;

  return (
    <Link
      to="/app/ai"
      aria-label="Ouvrir Classora AI"
      title="Classora AI"
      className="no-print group fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-13 items-center gap-2 rounded-full bg-forest pl-2 pr-2 text-sm font-bold text-white shadow-soft transition hover:bg-forest-600 max-md:active:scale-95 sm:pr-4 md:bottom-6 lg:right-6"
    >
      <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-lime shadow-sm ring-2 ring-lime/30">
        <img
          src="/favicon.svg"
          alt=""
          width={36}
          height={36}
          className="size-9 rounded-full object-cover"
        />
      </span>
      <span className="hidden sm:inline">Classora AI</span>
    </Link>
  );
}
