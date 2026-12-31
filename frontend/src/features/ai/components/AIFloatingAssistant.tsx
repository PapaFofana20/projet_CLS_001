// Raccourci flottant vers Classora AI, présent sur les pages de l'espace école
// (masqué sur l'espace IA lui-même et pour les rôles non habilités).
// Mobile : icône Classora seule. Ordinateur : logo Classora IA.

import { Link, useLocation } from "react-router-dom";
import { LogoMark } from "@/components/ui/Brand";
import { useAuth } from "@/context/AuthContext";

const ALLOWED = new Set(["directeur", "professeur", "instituteur", "eleve", "parent"]);

export function AIFloatingAssistant() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  if (!user || !ALLOWED.has(user.role) || pathname.startsWith("/app/ai")) return null;

  return (
    <Link
      to="/app/ai"
      aria-label="Ouvrir Classora AI"
      title="Classora AI"
      className="no-print group fixed bottom-6 right-6 z-30 hidden h-13 items-center gap-2 rounded-full bg-forest pl-4 pr-4 text-sm font-bold text-white shadow-soft transition hover:bg-forest-600 lg:flex"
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
