import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { requireAdmin } from "@/lib/saas"

export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  const a = await requireAdmin(req)
  if (!a.ok) return NextResponse.json({ error: "forbidden" }, { status: a.status })
  const db = createAdminClient()
  // tudo medido agora; nada guardado
  const medir = async (service: string, falta: boolean, f: () => Promise<boolean>) => {
    if (falta) return { service, status: "off", latency_ms: 0 }
    const t0 = Date.now()
    const bom = await f().catch(() => false)
    return { service, status: bom ? "operational" : "down", latency_ms: Date.now() - t0 }
  }
  const abre = (u: string, headers = {}) => fetch(u, { headers, cache: "no-store", signal: AbortSignal.timeout(6000) })
  const evo = (process.env.EVOLUTION_API_URL || "").replace(/\/$/, ""), chat = (process.env.CHATWOOT_URL || "").replace(/\/$/, "")
  const services = await Promise.all([
    medir("Banco de dados", false, async () => !(await db.from("app_plans").select("slug").limit(1)).error),
    medir("Stripe", !process.env.STRIPE_SECRET_KEY, async () => (await abre("https://api.stripe.com/v1/balance", { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` })).ok),
    medir("WhatsApp (Evolution)", !evo, async () => (await abre(evo + "/")).ok),
    medir("Chat do site (Chatwoot)", !chat, async () => (await abre(chat + "/api")).ok),
  ])

  const [{ data: visitors }, viCount] = await Promise.all([
    db.from("visitors").select("country,country_code,city,device,browser,os,source,lat,lng,created_at").order("created_at", { ascending: false }).limit(200),
    db.from("visitors").select("id", { count: "exact", head: true }),
  ])
  const vis = visitors || []
  const tally = (k: string) => { const m: Record<string, number> = {}; for (const v of vis) { const key = (v as any)[k] || "Não informado"; m[key] = (m[key] || 0) + 1 } return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 8) }
  return NextResponse.json({
    services,
    visitors: { total: viCount.count || 0, recent: vis, byCountry: tally("country"), byDevice: tally("device"), bySource: tally("source"), points: vis.filter((v) => v.lat && v.lng) },
  })
}
