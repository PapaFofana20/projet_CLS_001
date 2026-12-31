import type { Subscription } from "@/types";
import { todayIso as todayNow } from "@/data/school";
import { computeSubscriptionInfo, type SubscriptionInfo } from "@/utils/subscription";
import { db, respond, schoolOf, studentsOf } from "./db";

// Abonnements (table subscriptions) — lecture depuis le cache hydraté.

/** Dernière subscription connue d'une école (la plus récente). */
export function lastSubscription(schoolId: string): Subscription | null {
  const list = db.subscriptions.filter((s) => s.schoolId === schoolId).sort((a, b) => b.endsAt.localeCompare(a.endsAt));
  return list[0] ?? null;
}

/** Information d'abonnement d'une école (calcul synchrone, utilisé par les gardes). */
export function subscriptionInfoOf(schoolId: string, todayIso: string = todayNow()): SubscriptionInfo {
  return computeSubscriptionInfo(lastSubscription(schoolId), schoolOf(schoolId), studentsOf(schoolId).length, todayIso);
}

// Infos d'abonnement calculées à partir du cache (statut, quotas, lecture seule).
export const getStatus = (schoolId: string, todayIso: string = todayNow()): Promise<SubscriptionInfo> => respond(() => subscriptionInfoOf(schoolId, todayIso));
