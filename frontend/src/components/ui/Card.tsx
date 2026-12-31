// Carte blanche de base, avec padding et ombre par défaut.
import type { HTMLAttributes } from "react";
import { cn } from "@/utils/cn";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  hover?: boolean;
  dark?: boolean;
  padded?: boolean;
}

// Corps de la carte, sans les traits d'en-tête.
export function Card({ hover, dark, padded = true, className, children, ...rest }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-2xl shadow-card border border-neutral-200",
        dark ? "bg-forest text-white border-white/10" : "bg-white",
        padded && "p-5 sm:p-6",
        hover && "transition-transform duration-300 hover:-translate-y-1 hover:shadow-soft",
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
