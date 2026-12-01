// Carrousel discret d'illustrations 3D de l'univers scolaire : une nouvelle
// icône toutes les 5 secondes, en fondu doux avec un léger mouvement de flottaison.
import { useEffect, useState } from "react";
import { cn } from "@/utils/cn";
import { GraduationCap3D } from "./GraduationCap3D";
import { Backpack3D, Book3D, Calendar3D, Globe3D, Star3D } from "./GreetingIcons3D";

const ICONS = [GraduationCap3D, Book3D, Backpack3D, Globe3D, Star3D, Calendar3D];
const DELAY = 5000;

export function GreetingCarousel3D({ className }: { className?: string }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => setActive((index) => (index + 1) % ICONS.length), DELAY);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className={cn("pointer-events-none relative", className)} aria-hidden="true">
      {/* halo commun : il ne clignote pas pendant le changement d'icône */}
      <span className="absolute inset-[8%] rounded-full bg-[radial-gradient(circle,rgba(76,181,114,0.24),transparent_70%)]" />
      {ICONS.map((Icon, index) => (
        <div
          key={index}
          className={cn(
            "absolute inset-0 transition-[opacity,transform] duration-700 ease-out",
            index === active ? "scale-100 translate-y-0 opacity-100 float-slow" : "scale-90 translate-y-2 opacity-0",
          )}
        >
          <Icon className="size-full drop-shadow-[0_16px_22px_rgba(0,0,0,0.35)]" />
        </div>
      ))}
    </div>
  );
}
