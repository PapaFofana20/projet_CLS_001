// Icônes Material Symbols, utilisées partout dans l'interface.
import { cn } from "@/utils/cn";

interface IconProps {
  name: string;
  className?: string;
  fill?: boolean;
  size?: number;
}

/** Google Material Symbols (Rounded). */
export function Icon({ name, className, fill, size }: IconProps) {
  const defaultSize = size ?? 20; // Taille par défaut augmentée à 20px pour meilleure visibilité
  return (
    <span aria-hidden="true" className={cn("material-symbols-rounded fill overflow-visible", fill && "fill", className)} style={{ fontSize: `${defaultSize}px` }}>
      {name}
    </span>
  );
}
