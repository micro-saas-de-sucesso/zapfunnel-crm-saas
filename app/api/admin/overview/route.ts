import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { requireAdmin } from "@/lib/saas"

export const dynamic = "force-dynamic"

// Só conta o que existe: assinaturas pagas de verdade (com id da Stripe) e o preço de cada plano.
export async function GET(req: Request) {
  const { ok, status } = await requireAdmin(req)
  if (!ok) return NextResponse.json({ error: status === 401 ? "unauthorized" : "forbidden" }, { status })
  const db = createAdminClient()
  const mes = new Date(Date.now() - 30 * 864e5).toISOString()
  const conta = (t: string) => db.from(t).select("*", { count: "exact", head: true })
  const [{ data: subs }, { data: planos }, { data: pessoas }, conectados, recebidas, enviadas] = await Promise.all([
    db.from("app_subscriptions").select("user_id,plan_slug,status,cycle,stripe_subscription_id"),
    db.from("app_plans").select("slug,name,price_month,price_year").order("sort_order"),
    db.from("profiles").select("id,email,full_name,plan_slug,trial_ends_at,created_at").order("created_at", { ascending: false }).limit(1000),
    conta("wa_connections").eq("status", "connected"),
    conta("messages").eq("direction", "in").gt("created_at", mes),
    conta("messages").eq("direction", "out").gt("created_at", mes),
  ])
  const preco = new Map((planos || []).map((p) => [p.slug, p]))
  const pagas = (subs || []).filter((s) => s.stripe_subscription_id && ["active", "past_due"].includes(s.status) && s.plan_slug !== "inicial")
  const valor = (s: any) => { const p: any = preco.get(s.plan_slug); return !p ? 0 : s.cycle === "year" ? Math.round(p.price_year / 12) : p.price_month }
  const mrr = pagas.reduce((t, s) => t + valor(s), 0)
  const agora = new Date().toISOString()
  return NextResponse.json({
    totals: {
      mrr, arr: mrr * 12, paying: pagas.length, arpu: pagas.length ? Math.round(mrr / pagas.length) : 0,
      late: pagas.filter((s) => s.status === "past_due").length,
      canceled: (subs || []).filter((s) => s.status === "canceled").length,
      users: pessoas?.length || 0, trials: (pessoas || []).filter((p) => p.trial_ends_at > agora).length,
      channels: conectados.count || 0, received: recebidas.count || 0, sent: enviadas.count || 0,
    },
    plans: (planos || []).map((p) => ({ slug: p.slug, name: p.name, people: (pessoas || []).filter((x) => (x.plan_slug || "inicial") === p.slug).length, paying: pagas.filter((s) => s.plan_slug === p.slug).length, mrr: pagas.filter((s) => s.plan_slug === p.slug).reduce((t, s) => t + valor(s), 0) })),
    recent: (pessoas || []).slice(0, 6),
  })
}
