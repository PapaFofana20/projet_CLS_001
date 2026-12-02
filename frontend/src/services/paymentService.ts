import type { ManualPaymentStatus, Payment, SessionUser } from "@/types";
import { ensure } from "./access";
import { hydrate, paymentsOf, respond, studentsOf } from "./db";
import { supabase } from "@/lib/supabase";
import { toPaymentRow, type PaymentRow } from "./paymentRows";

// Paiements de l'école (table payments) : lecture, encaissement espèces et relances.

export type { PaymentRow };
const toRow = toPaymentRow;

/** Paiements de l'école de l'acteur (jamais ceux d'une autre école). */
export const listPaymentRows = (actor: SessionUser): Promise<PaymentRow[]> => respond(() => paymentsOf(actor.schoolId).map(toRow));

// Paiements visibles par un parent ou un élève (seulement ses enfants / lui-même).
export function listParentPayments(actor: SessionUser): Promise<PaymentRow[]> {
  return respond(() => {
    const ids = studentsOf(actor.schoolId).filter((s) => (actor.role === "eleve" ? s.id === actor.studentId : s.parentId === actor.parentId)).map((s) => s.id);
    return paymentsOf(actor.schoolId)
      .filter((p) => ids.includes(p.studentId))
      .map(toRow);
  });
}

// Paiements bruts d'un élève donné (sans l'enrichissement d'affichage).
export function listStudentPayments(schoolId: string, studentId: string): Promise<Payment[]> {
  return respond(() => paymentsOf(schoolId).filter((p) => p.studentId === studentId));
}

// Les RPC de statut exigent une référence non vide pour « Payé ». La base en
// génère une depuis la migration 58 ; on en fournit aussi une ici pour rester
// compatible avec une base n'ayant reçu que la migration 46.
function cashReference(): string {
  const random = Math.floor(Math.random() * 900000) + 100000;
  const stamp = Date.now().toString(36).slice(-4).toUpperCase();
  return `EC-${stamp}-${random}`;
}

/** Traduit un message Postgres en message utilisateur explicite (toasts désactivés). */
function rpcError(message: string, fallback: string): Error {
  if (message.includes("Montant invalide")) return new Error("Montant invalide.");
  if (message.includes("lecture seule")) return new Error("Mode lecture seule : l'abonnement de votre école est expiré.");
  if (message.includes("Échéance introuvable")) return new Error("Échéance introuvable.");
  if (message.includes("Statut invalide")) return new Error("Statut invalide.");
  if (message.includes("Seuls")) return new Error("Seuls l'économe et la direction modifient le statut de paiement.");
  if (/r[eé]f[eé]rence/i.test(message)) return new Error("Référence de paiement invalide ou déjà utilisée dans l'école.");
  if (message.includes("Compte inactif")) return new Error("Votre compte n'est pas actif.");
  if (message.includes("mot de passe temporaire")) return new Error("Vous devez changer votre mot de passe temporaire.");
  if (message.includes("connecté")) return new Error("Vous devez être connecté.");
  if (message.includes("acompte")) return new Error("Enregistrez d'abord le montant de l'acompte avant de le déclarer.");
  return new Error(`${fallback} (${message})`);
}

/** Encaissement espèces (économe / direction) via RPC serveur. */
export function recordCashPayment(actor: SessionUser, paymentId: string, amount: number): Promise<PaymentRow> {
  return (async () => {
    const { error } = await supabase.rpc("record_cash_payment", {
      p_payment_id: paymentId,
      p_amount: amount,
    });
    if (error) throw rpcError(error.message, "Impossible d'enregistrer l'encaissement. Réessayez.");
    await hydrate("payments");
    const p = paymentsOf(actor.schoolId).find((x) => x.id === paymentId);
    ensure(!!p, "Échéance introuvable.");
    return toRow(p as Payment);
  })();
}

/** Choix manuel du statut d'une échéance (fiche élève, tableau de bord) : RPC serveur. */
export function setPaymentManualStatus(actor: SessionUser, paymentId: string, manualStatus: ManualPaymentStatus): Promise<PaymentRow> {
  return (async () => {
    const args: Record<string, unknown> = {
      p_payment_id: paymentId,
      p_manual_status: manualStatus,
    };
    if (manualStatus === "paye") args.p_reference = cashReference();

    let { error } = await supabase.rpc("set_payment_manual_status", args);
    // Base n'ayant reçu que l'ancienne signature à 2 arguments : on réessaie
    // sans référence (le RPC historique la générait lui-même).
    if (error && manualStatus === "paye" && /could not find the function|does not exist|schema cache/i.test(error.message)) {
      error = (await supabase.rpc("set_payment_manual_status", {
        p_payment_id: paymentId,
        p_manual_status: manualStatus,
      })).error;
    }
    if (error) throw rpcError(error.message, "Impossible de changer le statut. Réessayez.");
    await hydrate("payments");
    const p = paymentsOf(actor.schoolId).find((x) => x.id === paymentId);
    ensure(!!p, "Échéance introuvable.");
    return toRow(p as Payment);
  })();
}

/** Relances impayés (direction / économe) : RPC serveur. */
export function sendReminders(studentIds: string[]): Promise<number> {
  return (async () => {
    const { data, error } = await supabase.rpc("send_reminders", {
      p_student_ids: studentIds,
    });
    if (error) throw rpcError(error.message, "Impossible d'envoyer les relances. Réessayez.");
    return Number(data ?? studentIds.length);
  })();
}
