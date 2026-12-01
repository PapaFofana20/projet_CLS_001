// Champ de date de naissance commun à tous les formulaires : saisie JJ/MM/AAAA
// avec insertion automatique des slashs. La valeur reste au format affiché ;
// chaque formulaire convertit en ISO (AAAA-MM-JJ) au moment de soumettre.
import { Input } from "@/components/ui/Input";
import { formatFrDateInput } from "@/utils/format";

interface Props {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  onBlur?: () => void;
  id?: string;
}

export function BirthDateInput({
  value,
  onChange,
  label = "Date de naissance",
  hint,
  error,
  required,
  onBlur,
  id,
}: Props) {
  return (
    <Input
      id={id}
      label={label}
      required={required}
      placeholder="JJ/MM/AAAA"
      inputMode="numeric"
      autoComplete="bday"
      maxLength={10}
      hint={hint ?? "Tapez les chiffres : les / s'ajoutent automatiquement (JJ/MM/AAAA)."}
      value={value}
      error={error}
      onBlur={onBlur}
      onChange={(e) => onChange(formatFrDateInput(e.target.value))}
    />
  );
}
