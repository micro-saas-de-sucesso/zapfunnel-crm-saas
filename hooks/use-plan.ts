"use client"

import { useAuth } from "@/contexts/auth-context"

// ── Mapa de funcionalidades por plano ────────────────────────────────────────
// Fonte da verdade: app_plans.limits (Supabase). Aqui traduzimos os limites
// crus em booleans/labels de negócio, com o plano mínimo que libera cada um.
export type FeatureKey = "aiReplies" | "automations" | "realTimeMetrics"
const LIMIT_KEY: Record<FeatureKey, string> = { aiReplies: "ai_replies", automations: "automations", realTimeMetrics: "real_time_metrics" }
export const FEATURE_LABEL: Record<FeatureKey, string> = { aiReplies: "Respostas com IA", automations: "Automações de funil", realTimeMetrics: "Relatórios" }

const PLAN_LABEL: Record<string, string> = {
  inicial: "Inicial", starter: "Starter", pro: "Pro", enterprise: "Enterprise",
}

const isUnlimited = (v: unknown) => v === -1 || v === "unlimited" || v === Infinity

export function usePlan() {
  const { sub, isAdmin } = useAuth()
  const limits: Record<string, any> = sub?.limits ?? {}
  const slug: string = isAdmin ? "enterprise" : (sub?.plan?.slug ?? "inicial")
  const planName = isAdmin ? "Admin" : (sub?.plan?.name ?? PLAN_LABEL[slug] ?? "Inicial")

  const can = (f: FeatureKey): boolean => {
    if (isAdmin) return true
    const v = limits[LIMIT_KEY[f]]
    if (typeof v === "boolean") return v
    if (typeof v === "number") return v !== 0
    return !!v
  }

  const waNumbers = { limit: limits.wa_numbers ?? 1, unlimited: isUnlimited(limits.wa_numbers) }
  const leads = { limit: limits.contacts ?? 100, unlimited: isUnlimited(limits.contacts) }

  // plano mínimo (label) que desbloqueia uma feature — para o CTA de upgrade
  const requiredPlanLabel = (_f: FeatureKey) => "Pro"

  return {
    carregando: !sub && !isAdmin, slug, planName, isAdmin, limits,
    can, requiredPlanLabel,
    waNumbers, leads,
    // atalhos
    aiReplies: can("aiReplies"),
    automations: can("automations"),
    realTimeMetrics: can("realTimeMetrics"),
  }
}
