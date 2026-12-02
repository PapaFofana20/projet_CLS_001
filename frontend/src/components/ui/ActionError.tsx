// Alerte en ligne pour les actions métier (déclaration de paiement, etc.).
// Les notifications toast étant désactivées, un échec doit rester visible
// jusqu'à la prochaine action réussie : sinon l'utilisateur croit que le
// bouton « ne fait rien ».
import { Icon } from "./Icon";
import { cn } from "@/utils/cn";

interface ActionErrorProps {
  message?: string | null;
  tone?: "error" | "info";
  onClose?: () => void;
}

export function ActionError({ message, tone = "error", onClose }: ActionErrorProps) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className={cn(
        "mt-4 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm",
        tone === "error" ? "border-danger/20 bg-red-50 text-danger" : "border-forest/15 bg-lime-pale text-forest",
      )}
    >
      <Icon name={tone === "error" ? "error" : "info"} className="mt-0.5 shrink-0 text-[18px]" />
      <span className="min-w-0 flex-1 font-medium">{message}</span>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer le message"
          className="-mr-1 -mt-1 shrink-0 rounded-full p-1 transition hover:bg-black/5"
        >
          <Icon name="close" className="text-[16px]" />
        </button>
      )}
    </div>
  );
}
