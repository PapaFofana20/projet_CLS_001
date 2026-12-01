// Réglage d'accès aux bulletins, déplacé du tableau de bord vers les paramètres.
import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Switch } from "@/components/ui/Switch";
import { useSchool } from "@/context/SchoolContext";
import { useToast } from "@/context/ToastContext";
import { PanelHeading } from "@/features/admin/adminUi";
import { updateSettings } from "@/services/schoolService";

export function BulletinAccessCard() {
  const { schoolId, reload, settings } = useSchool();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const isBlocked = settings?.blockStudentBulletins ?? false;

  const toggle = async (checked: boolean) => {
    setBusy(true);
    try {
      await updateSettings(schoolId, { blockStudentBulletins: checked });
      reload();
      toast(checked ? "Bulletins masqués aux élèves et parents." : "Bulletins visibles aux élèves et parents.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Impossible de mettre à jour.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <PanelHeading
        icon="lock"
        title="Accès aux bulletins"
        subtitle="Contrôle l'affichage et le téléchargement des bulletins pour les élèves et parents."
      />
      <div className="mt-4">
        <Switch
          checked={isBlocked}
          disabled={busy}
          onChange={(v) => void toggle(v)}
          label="Bloquer les bulletins (élèves / parents)"
          description="Quand activé, les bulletins sont masqués et le téléchargement/impression est désactivé."
        />
      </div>
    </Card>
  );
}
