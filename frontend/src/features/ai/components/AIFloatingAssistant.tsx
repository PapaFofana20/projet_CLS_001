// Raccourci flottant vers Classora AI, présent sur les pages de l'espace école
// (masqué sur l'espace IA lui-même et pour les rôles non habilités).
// Mobile : icône Classora seule. Ordinateur : logo Classora IA.

import { Link, useLocation } from "react-router-dom";
import { LogoMark } from "@/components/ui/Brand";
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
      className="no-print group fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-13 items-center gap-2 rounded-full bg-forest pl-3 pr-3 text-sm font-bold text-white shadow-soft transition hover:bg-forest-600 lg:bottom-6 lg:right-6 lg:pl-4 lg:pr-4"
    >
      {/* Icône Classora sur mobile */}
      <LogoMark className="size-6 lg:hidden" alt="Classora IA" />
      {/* Logo Classora sur ordinateur */}
      <img
        src="/images/classora-ia-lime.webp"
        alt=""
        width={668}
        height={104}
        className="hidden lg:block h-5 w-auto"
      />
    </Link>
  );
}
