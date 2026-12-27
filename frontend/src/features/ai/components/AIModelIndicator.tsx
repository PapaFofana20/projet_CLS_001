// Indicateur discret du modèle IA ayant répondu.
// Le libellé sûr provient exclusivement du backend (registre des modèles) :
// aucun identifiant de modèle n'est dupliqué côté frontend.
interface Props {
  model: string | null | undefined;
}

export function AIModelIndicator({ model }: Props) {
  const label = typeof model === "string" ? model.trim() : "";
  if (!label || label.length > 40) return null;
  return (
    <span
      className="ml-2 inline-flex items-center gap-1 rounded-full border border-forest/25 bg-white/60 px-2 py-0.5 text-[10px] font-semibold text-forest/80 backdrop-blur-sm"
      title="Modèle ayant répondu"
    >
      <span className="size-1.5 rounded-full bg-lime" aria-hidden="true" />
      {label}
    </span>
  );
}
