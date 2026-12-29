// Icônes WhatsApp en SVG inline : la police Material Symbols du projet est un
// sous-ensemble figé, donc les glyphes spécifiques (coches bleues, queue de
// bulle, avion de papier…) sont dessinés ici pour un rendu fidèle et garanti.

import type { SVGProps } from "react";
import { cn } from "@/utils/cn";

type IconProps = SVGProps<SVGSVGElement>;

/** Double coche bleue « lu » (messages envoyés). */
export function DoubleCheckIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 18 12" className={cn("h-3 w-[18px]", className)} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M1.2 6.5 4.4 9.7 10.6 2.5" />
      <path d="M6.6 6.5 9.8 9.7 16.5 2.5" />
    </svg>
  );
}

/** Coche simple « envoyé » (message en cours). */
export function SingleCheckIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 12 12" className={cn("h-3 w-3", className)} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M1.5 6.5 4.5 9.5 10.5 2.5" />
    </svg>
  );
}

/** Petite queue attachée au coin supérieur de la bulle (gauche ou droite). */
export function BubbleTail({ side, className }: { side: "left" | "right"; className?: string }) {
  return (
    <svg
      viewBox="0 0 8 13"
      className={cn("pointer-events-none absolute top-0 h-[13px] w-[8px]", side === "right" ? "-right-[7px]" : "-left-[7px]", className)}
      aria-hidden="true"
    >
      {side === "right" ? (
        <path d="M0 0v13c2.6 0 5.2-2.1 8-5.4C5.4 3.7 3.1 1.4 0 0Z" fill="currentColor" />
      ) : (
        <path d="M8 0v13c-2.6 0-5.2-2.1-8-5.4C2.6 3.7 4.9 1.4 8 0Z" fill="currentColor" />
      )}
    </svg>
  );
}

export function SendIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} fill="currentColor" aria-hidden="true" {...props}>
      <path d="M2.7 3.2a1 1 0 0 0-1.4 1.1l1.9 6.4a1 1 0 0 0 .8.7l6.7 1.1-6.7 1.1a1 1 0 0 0-.8.7l-1.9 6.4a1 1 0 0 0 1.4 1.1l17.6-7.5a1 1 0 0 0 0-1.8L2.7 3.2Z" />
    </svg>
  );
}

export function MicIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <rect x="9" y="2.5" width="6" height="12" rx="3" />
      <path d="M5 10.5a7 7 0 0 0 14 0M12 17.5V21M8.5 21h7" />
    </svg>
  );
}

export function PaperclipIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l8.6-8.6a4 4 0 1 1 5.7 5.7l-8.6 8.6a2 2 0 0 1-2.8-2.8l8.5-8.5" />
    </svg>
  );
}

export function EmojiIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <circle cx="12" cy="12" r="9.2" />
      <circle cx="8.7" cy="10" r="1" fill="currentColor" stroke="none" />
      <circle cx="15.3" cy="10" r="1" fill="currentColor" stroke="none" />
      <path d="M8.2 14.3a4.6 4.6 0 0 0 7.6 0" />
    </svg>
  );
}

export function SearchIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <circle cx="10.8" cy="10.8" r="6.8" />
      <path d="m16 16 4.5 4.5" />
    </svg>
  );
}

export function MoreIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} fill="currentColor" aria-hidden="true" {...props}>
      <circle cx="12" cy="5.5" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="12" cy="18.5" r="1.8" />
    </svg>
  );
}

export function BackIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M20 12H4M10 6l-6 6 6 6" />
    </svg>
  );
}

export function NewChatIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M20 11.5a8 8 0 0 1-11.7 7.1L4 20l1.4-4.3A8 8 0 1 1 20 11.5Z" />
      <path d="M12 8.5v6M9 11.5h6" />
    </svg>
  );
}

export function ChatIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M20 11.5a8 8 0 0 1-11.7 7.1L4 20l1.4-4.3A8 8 0 1 1 20 11.5Z" />
    </svg>
  );
}

export function LockIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-3.5", className)} fill="currentColor" aria-hidden="true" {...props}>
      <path d="M12 2a5 5 0 0 0-5 5v3H5.5A1.5 1.5 0 0 0 4 11.5v8A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 18.5 10H17V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 0 1 6 0v3H9Z" />
    </svg>
  );
}

export function CloseIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

export function StopIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-4", className)} fill="currentColor" aria-hidden="true" {...props}>
      <rect x="5" y="5" width="14" height="14" rx="3" />
    </svg>
  );
}

export function CopyIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-[18px]", className)} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <rect x="8.5" y="8.5" width="11.5" height="12" rx="2" />
      <path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2.5" />
    </svg>
  );
}

export function RefreshIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-[18px]", className)} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M20 11a8 8 0 1 0-2.3 6.2" />
      <path d="M20 4.5V11h-6.5" />
    </svg>
  );
}

export function ThumbUpIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-[18px]", className)} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M7 10.5v10H4a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1h3Z" />
      <path d="M7 10.5 11.2 3a2 2 0 0 1 3.7 1.4L14 9h5.2a2 2 0 0 1 2 2.4l-1.6 7.2a2 2 0 0 1-2 1.6H7" />
    </svg>
  );
}

export function ThumbDownIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-[18px]", className)} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M7 13.5v-10H4a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h3Z" />
      <path d="M7 13.5 11.2 21a2 2 0 0 0 3.7-1.4L14 15h5.2a2 2 0 0 0 2-2.4l-1.6-7.2a2 2 0 0 0-2-1.6H7" />
    </svg>
  );
}

export function DocumentIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-6", className)} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M14 2.5H6.5A2 2 0 0 0 4.5 4.5v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8L14 2.5Z" />
      <path d="M14 2.5V8h5.5M8.5 13h7M8.5 16.5h5" />
    </svg>
  );
}

export function SpeakerIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" />
      <path d="M15.2 9.2a4 4 0 0 1 0 5.6M18 6.4a8 8 0 0 1 0 11.2" />
    </svg>
  );
}

export function EditIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-[18px]", className)} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4L16.5 3.5Z" />
    </svg>
  );
}

export function DeleteIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-[18px]", className)} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M4 7h16M10 4h4M6 7l1 13h10l1-13M10 11v6M14 11v6" />
    </svg>
  );
}

export function ChevronLeftIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="m14.5 6-6 6 6 6" />
    </svg>
  );
}

/** Avatar circulaire Classora IA, partagé entre l'en-tête, la liste et les bulles. */
export function AIAvatar({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("grid shrink-0 place-items-center rounded-full bg-forest ring-1 ring-black/5", className ?? "size-9")}>
      <img src="/images/logo-mark-lime.svg" alt="" className="h-[58%] w-[58%] object-contain" />
    </span>
  );
}

/** Avatar de l'utilisateur (initiales sur fond WhatsApp), pour les bulles envoyées. */
export function UserAvatar({ name, className }: { name: string; className?: string }) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = `${parts[0]?.charAt(0) ?? ""}${parts.length > 1 ? parts[parts.length - 1]!.charAt(0) : ""}`.toUpperCase() || "M";
  return (
    <span aria-hidden="true" className={cn("grid shrink-0 place-items-center rounded-full bg-[#d9fdd3] text-[11px] font-bold text-[#111b21] ring-1 ring-black/5", className ?? "size-7")}>
      {letters}
    </span>
  );
}
