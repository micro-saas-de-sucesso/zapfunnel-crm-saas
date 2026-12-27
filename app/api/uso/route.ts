import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getAccessForUser, getUserFromRequest, stripeReq } from "@/lib/saas"
import { limitsFor } from "@/lib/integrations"

export const dynamic = "force-dynamic"

/** Quanto do plano está em uso. Os limites são os mesmos que as outras rotas cobram. */
export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const db = createAdminClient(), mes = `${new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(0, 7)}-01T00:00:00-03:00`
  if (new URL(req.url).searchParams.has("faturas")) {
    const { data: s } = await db.from("app_subscriptions").select("stripe_customer_id").eq("user_id", user.id).maybeSingle()
    if (!s?.stripe_customer_id) return NextResponse.json({ faturas: [] })
    const r = await stripeReq(`invoices?customer=${encodeURIComponent(s.stripe_customer_id)}&limit=12`, undefined, "GET").catch(() => null)
    return NextResponse.json({ faturas: ((r as any)?.data || []).filter((f: any) => f.status !== "draft").map((f: any) => ({ id: f.id, em: new Date(f.created * 1000).toISOString(), valor: f.total, situacao: f.status, link: f.hosted_invoice_url, pdf: f.invoice_pdf })) })
  }
  const contar = async (t: string, f: (q: any) => any = (q) => q) => (await f(db.from(t).select("id", { count: "exact", head: true }).eq("user_id", user.id))).count || 0
  const [acesso, contatos, numeros, automacoes, fluxos, campanhas, mensagens, { data: p }] = await Promise.all([
    getAccessForUser(user.id, user.email), contar("contacts", (q) => q.not("wa_id", "like", "%@g.us")), contar("wa_connections"), contar("automations", (q) => q.eq("is_active", true)), contar("flows", (q) => q.eq("status", "active")), contar("broadcasts", (q) => q.gte("created_at", mes)), contar("messages", (q) => q.gte("created_at", mes)),
    db.from("profiles").select("settings").eq("id", user.id).maybeSingle(),
  ])
  const l: any = acesso.limits, s = p?.settings || {}, api = limitsFor(acesso.effectiveSlug), tudo = acesso.isAdmin
  return NextResponse.json({ plano: acesso.effectiveSlug, uso: [
    { id: "contatos", nome: "Contatos", n: contatos, limite: tudo ? -1 : l.contacts ?? 50, href: "/contatos" }, { id: "numeros", nome: "Números de WhatsApp", n: numeros, limite: tudo ? -1 : l.wa_numbers ?? 1, href: "/conectar" },
    { id: "chaves", nome: "Chaves de API", n: (s.api_keys || []).length, limite: api.apiKeys, href: "/integracoes" }, { id: "webhooks", nome: "Webhooks", n: (s.webhooks || []).length, limite: api.webhooks, href: "/integracoes" },
  ], atividade: [{ nome: "Mensagens neste mês", n: mensagens }, { nome: "Automações ligadas", n: automacoes }, { nome: "Fluxos ligados", n: fluxos }, { nome: "Campanhas neste mês", n: campanhas }, { nome: "Integrações ligadas", n: (s.integracoes || []).filter((x: any) => x.ativa).length }] })
}
