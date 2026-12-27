// Supervision technique des modèles Groq Classora AI (console admin).
// État opérationnel uniquement : aucun secret, aucune donnée d'élève,
// aucune information de consommation interne n'est exposée ici.
import { useCallback, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { AsyncView } from "@/components/ui/AsyncView";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Table } from "@/components/ui/Table";
import { ConfirmDialog } from "@/components/ui/Modal";
import { useAsync } from "@/hooks/useAsync";
import { getAdminAiModels, setAdminAiModel } from "@/services/admin";
import type { AiModelStatusSummary, AiModelSnapshot } from "@/types";
import { formatDateTime } from "@/utils/format";
import { cn } from "@/utils/cn";
import { KpiTile, Notice, PanelHeading, StatusDot } from "@/features/admin/adminUi";

export type AiModelAction = "reactivate" | "disable";

function stateTone(state: AiModelStatusSummary["models"][number]["state"]): "success" | "warning" | "neutral" | "danger" {
  switch (state) {
    case "AVAILABLE":
      return "success";
    case "RATE_LIMITED":
      return "warning";
    case "TEMPORARILY_UNAVAILABLE":
      return "neutral";
    case "AUTH_ERROR":
    case "DISABLED":
      return "danger";
  }
}

function stateLabel(state: string): string {
  switch (state) {
    case "AVAILABLE":
      return "Disponible";
    case "RATE_LIMITED":
      return "Limite atteinte";
    case "TEMPORARILY_UNAVAILABLE":
      return "Indisponible";
    case "AUTH_ERROR":
      return "Erreur d'authentification";
    case "DISABLED":
      return "Désactivé";
    default:
      return state;
  }
}

export default function AdminAiModelsPage() {
  const state = useAsync(() => getAdminAiModels(), []);
  const [actionBusy, setActionBusy] = useState<{ modelId: string; action: AiModelAction } | null>(null);
  const [pending, setPending] = useState<{ modelId: string; action: AiModelAction } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const models = state.data?.models ?? [];
  const configured = state.data?.configured ?? false;

  const activeCount = models.filter((m: AiModelSnapshot) => m.state === "AVAILABLE").length;
  const switchCount = models.reduce((sum: number, m: AiModelSnapshot) => sum + m.switchCount, 0);

  const confirm = useCallback((model: AiModelSnapshot, action: AiModelAction) => {
    setActionError(null);
    setPending({ modelId: model.modelId, action });
  }, []);

  const apply = async () => {
    if (!pending) return;
    setActionBusy(pending);
    setActionError(null);
    try {
      await setAdminAiModel({ modelId: pending.modelId, action: pending.action });
      state.reload();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Action impossible sur ce modèle.");
    } finally {
      setPending(null);
      setActionBusy(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Modèles d'IA Classora"
        subtitle="État des trois modèles Groq, basculement automatique et réactivation"
        actions={
          <div className="flex flex-wrap gap-2">
            <LinkButton to="/admin/supervision/audit" variant="outline" icon="history">
              Journal d'audit
            </LinkButton>
            {!configured && (
              <LinkButton to="/admin/parametres" variant="outline" icon="settings">
                Paramètres
              </LinkButton>
            )}
          </div>
        }
      />

      <AsyncView
        state={state}
        skeleton={
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8" role="status" aria-label="Chargement">
            <span className="size-8 animate-spin rounded-full border-4 border-forest/15 border-t-forest" />
            <p className="text-sm font-semibold text-forest/70">Chargement de l'état des modèles…</p>
          </div>
        }
      >
        {(data) => (
          <div className="space-y-4">
            {/* Bandeau de synthèse */}
            <div className="grid gap-4 lg:grid-cols-4">
              <KpiTile
                icon="smart_toy"
                label="Modèles configurés"
                value={data.models.length}
                note="Trois modèles en rotation"
              />
              <KpiTile
                icon="check_circle"
                label="Disponibles"
                value={activeCount}
                tone={activeCount === 3 ? "lime" : "amber"}
                note={`${activeCount === 3 ? "Tous opérationnels" : `${3 - activeCount} limité(s)`}`}
              />
              <KpiTile
                icon="swap_horiz"
                label="Basculements"
                value={switchCount}
                note="Rotation automatique entre modèles"
              />
              <KpiTile
                icon="rocket_launch"
                label="Modèle prioritaire"
                value={data.priorityModelId ? data.models.find((m) => m.modelId === data.priorityModelId)?.label ?? "—" : "—"}
                note="Retour automatique dès réactivation"
              />
            </div>

            <PanelHeading
              icon="smart_toy"
              title="État des modèles et basculements"
              subtitle="État partagé par toutes les instances de l'API"
            />

            {actionError && (
              <Notice tone="error" onClose={() => setActionError(null)}>
                {actionError}
              </Notice>
            )}

            <Card>
              <Table
                columns={[
                  {
                    key: "model",
                    header: "Modèle",
                    render: (row: AiModelSnapshot) => (
                      <div className="flex items-center gap-2">
                        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-forest/10 text-forest">
                          <Icon name="smart_toy" className="text-[16px]" />
                        </span>
                        <div>
                          <p className="text-sm font-medium text-ink">{row.label}</p>
                          <p className="text-[10px] text-neutral-500">{row.modelId}</p>
                        </div>
                      </div>
                    ),
                  },
                  {
                    key: "priority",
                    header: "Priorité",
                    render: (row: AiModelSnapshot) =>
                      row.isCurrentPriority ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-lime/30 bg-lime-soft text-forest text-[10px] font-semibold">
                          <span className="size-1.5 rounded-full bg-current" /> Prioritaire
                        </span>
                      ) : (
                        <Badge tone="neutral">{row.priority}</Badge>
                      ),
                  },
                  {
                    key: "state",
                    header: "État",
                    render: (row: AiModelSnapshot) => {
                      const tone = stateTone(row.state);
                      return (
                        <Badge tone={tone === "success" ? "success" : tone === "warning" ? "warning" : tone === "danger" ? "danger" : "neutral"}>
                          <StatusDot tone={tone} />
                          {stateLabel(row.state)}
                        </Badge>
                      );
                    },
                  },
                  {
                    key: "switches",
                    header: "Basculements",
                    align: "center",
                    numeric: true,
                    render: (row: AiModelSnapshot) => (
                      <span className="tabular-nums text-sm font-medium">{row.switchCount}</span>
                    ),
                  },
                  {
                    key: "lastError",
                    header: "Dernière erreur",
                    render: (row: AiModelSnapshot) =>
                      row.lastError ? (
                        <p className="text-[11px] text-danger">{row.lastError}</p>
                      ) : (
                        <p className="text-[11px] text-neutral-400">—</p>
                      ),
                  },
                  {
                    key: "resetAt",
                    header: "Réactivation estimée",
                    render: (row: AiModelSnapshot) => {
                      if (!row.resetAt) return <p className="text-[11px] text-neutral-400">—</p>;
                      const expired = Date.parse(row.resetAt) <= Date.now();
                      return (
                        <p className={cn("text-[11px]", expired ? "text-lime-700 font-medium" : "text-neutral-600")}>
                          {formatDateTime(row.resetAt)}
                        </p>
                      );
                    },
                  },
                  {
                    key: "lastUsedAt",
                    header: "Dernière utilisation",
                    render: (row: AiModelSnapshot) =>
                      row.lastUsedAt ? (
                        <p className="text-[11px] text-neutral-600">{formatDateTime(row.lastUsedAt)}</p>
                      ) : (
                        <p className="text-[11px] text-neutral-400">—</p>
                      ),
                  },
                  {
                    key: "actions",
                    header: "Action",
                    align: "right",
                    shrink: 1,
                    render: (row: AiModelSnapshot) => {
                      const isBusy = actionBusy?.modelId === row.modelId;
                      const isPending = pending?.modelId === row.modelId && pending.action === "reactivate";
                      const canReactivate =
                        row.state === "RATE_LIMITED" ||
                        row.state === "TEMPORARILY_UNAVAILABLE" ||
                        row.state === "AUTH_ERROR" ||
                        row.state === "DISABLED";
                      const isDisabled = row.state === "DISABLED";
                      return (
                        <div className="flex flex-wrap justify-end gap-2">
                          {canReactivate && (
                            <Button
                              variant="outline"
                              size="sm"
                              loading={isBusy || isPending}
                              disabled={isBusy}
                              onClick={() => confirm(row, "reactivate")}
                              aria-label={`Réactiver ${row.label}`}
                            >
                              <Icon name="refresh" className="text-[14px]" /> Réactiver
                            </Button>
                          )}
                          {!isDisabled && (
                            <Button
                              variant="danger"
                              size="sm"
                              loading={isBusy}
                              disabled={isBusy}
                              onClick={() => confirm(row, "disable")}
                              aria-label={`Désactiver ${row.label}`}
                            >
                              <Icon name="block" className="text-[14px]" /> Désactiver
                            </Button>
                          )}
                        </div>
                      );
                    },
                  },
                ]}
                rows={models}
                rowKey={(row) => row.modelId}
                caption="État des trois modèles Groq de Classora AI"
              />
            </Card>

            <Notice tone="info">
              <strong>Comportement de la rotation :</strong> lorsqu'un
              modèle atteint une limite de consommation (quota journalier,
              limite par minute ou tokens), Classora bascule
              automatiquement sur le modèle suivant sans interrompre la
              conversation. Le modèle prioritaire est réintégré dès que sa
              fenêtre de réinitialisation est atteinte, sans intervention
              manuelle. Le bouton « Désactiver » verrouille un modèle hors
              rotation ; « Réactiver » le rend à nouveau éligible.
            </Notice>

            {pending && (
              <ConfirmDialog
                open
                title={
                  pending.action === "reactivate"
                    ? "Réactiver le modèle d'IA ?"
                    : "Désactiver le modèle d'IA ?"
                }
                message={
                  pending.action === "reactivate"
                    ? "Le modèle redevient éligible à la rotation dès sa prochaine sélection."
                    : "Le modèle sera verrouillé hors rotation jusqu'à une réactivation manuelle."
                }
                onConfirm={apply}
                onCancel={() => setPending(null)}
                confirmLabel={pending.action === "reactivate" ? "Réactiver" : "Désactiver"}
                loading={
                  actionBusy !== null &&
                  actionBusy.modelId === pending.modelId &&
                  actionBusy.action === pending.action
                }
              />
            )}
          </div>
        )}
      </AsyncView>
    </>
  );
}
