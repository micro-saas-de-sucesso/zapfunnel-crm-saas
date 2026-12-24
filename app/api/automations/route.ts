import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { faltaNoPlano, getUserFromRequest, siteUrl } from "@/lib/saas"
import { ehGatilho, limparGrafo, paraGrafo, problemas, type Grafo } from "@/lib/automacao/tipos"
import { codigoDoGatilho } from "@/lib/automacao/cofre"

export const dynamic = "force-dynamic"

// "motor" libera a execução; "desde" impede a retomada de mexer em conversas antigas.
const marca = (c: any, ligada: boolean) => ({ ...(c || {}), ...(ligada ? { motor: 1, desde: c?.motor && c?.desde ? c.desde : new Date().toISOString() } : {}) })
const erro = (error: string, status = 400, mais = {}) => NextResponse.json({ error, ...mais }, { status })
/** O desenho mora em `actions`; o primeiro gatilho também vai para `trigger_type`, que a lista mostra. */
const doGrafo = (g: Grafo) => ({ actions: g, trigger_type: g.nos.find((n) => ehGatilho(n) && !n.desligado)?.tipo || "manual" })
const comEnderecos = (a: any) => { const g = paraGrafo(a); return { ...a, grafo: g, enderecos: Object.fromEntries(g.nos.filter((n) => n.tipo === "webhook").map((n) => [n.id, `${siteUrl()}/api/gatilho/${codigoDoGatilho(a.id, n.id)}`])) } }

export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return erro("unauthorized", 401)
  const db = createAdminClient(), id = new URL(req.url).searchParams.get("id")
  if (id) {
    const { data } = await db.from("automations").select("*").eq("id", id).eq("user_id", user.id).maybeSingle()
    return data ? NextResponse.json({ automation: comEnderecos(data) }) : erro("Automação não encontrada.", 404)
  }
  const { data } = await db.from("automations").select("*").eq("user_id", user.id).order("updated_at", { ascending: false })
  return NextResponse.json({ automations: (data || []).map((a: any) => ({ ...a, grafo: paraGrafo(a) })) })
}

export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return erro("unauthorized", 401)
  const falta = await faltaNoPlano(user, "automations")
  if (falta) return falta
  const body = await req.json().catch(() => ({}))
  if (!body.name) return erro("Dê um nome à automação.")
  const g = body.grafo ? limparGrafo(body.grafo) : null
  if (body.grafo && !g) return erro("O desenho não é válido.")
  const db = createAdminClient(), { count } = await db.from("automations").select("id", { count: "exact", head: true }).eq("user_id", user.id)
  if ((count || 0) >= 200) return erro("O limite é de 200 automações.")
  const { data, error } = await db.from("automations").insert({
    user_id: user.id, name: String(body.name).slice(0, 120), description: body.description ? String(body.description).slice(0, 500) : null, trigger_type: body.trigger_type || "new_message", trigger_config: marca(body.trigger_config, !!body.is_active),
    actions: Array.isArray(body.actions) ? body.actions : [], is_active: !!body.is_active, ...(g ? { ...doGrafo(g), trigger_config: {}, is_active: false } : {}),
  }).select().single()
  if (error) return erro("Não foi possível criar a automação.", 500)
  return NextResponse.json({ automation: comEnderecos(data) })
}

export async function PATCH(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return erro("unauthorized", 401)
  const falta = await faltaNoPlano(user, "automations")
  if (falta) return falta
  const { id, grafo, ...patch } = await req.json().catch(() => ({}))
  if (!id) return erro("id obrigatório")
  const db = createAdminClient(), { data: atual } = await db.from("automations").select("*").eq("id", id).eq("user_id", user.id).maybeSingle()
  if (!atual) return erro("Automação não encontrada.", 404)
  const muda: any = {}
  for (const k of ["description", "trigger_type", "trigger_config", "actions", "is_active"]) if (k in patch) muda[k] = patch[k]
  if ("name" in patch) muda.name = String(patch.name || "").trim().slice(0, 120) || atual.name
  if (muda.actions && !Array.isArray(muda.actions)) return erro("Ações inválidas.")
  if (grafo) { const g = limparGrafo(grafo); if (!g) return erro("O desenho não é válido."); Object.assign(muda, doGrafo(g)); delete muda.trigger_config }
  const ligada = muda.is_active ?? atual.is_active
  if (ligada && (grafo || muda.is_active)) { const p = problemas(paraGrafo({ ...atual, ...muda })); if (p.length) return erro(p[0].texto, 422, { problemas: p }) }
  if (muda.is_active || muda.trigger_config) {
    const { motor, desde, ultimo } = atual.trigger_config || {}
    // desligar e ligar de novo recomeça a contagem da retomada
    muda.trigger_config = marca(muda.trigger_config ? { ...muda.trigger_config, ...(atual.is_active ? { motor, desde, ultimo } : {}) } : { ...atual.trigger_config, ...(atual.is_active ? {} : { motor: undefined }) }, ligada)
  }
  const { data, error } = await db.from("automations").update({ ...muda, updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", user.id).select().single()
  if (error) return erro("Não foi possível salvar.", 500)
  return NextResponse.json({ automation: comEnderecos(data) })
}

export async function DELETE(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return erro("unauthorized", 401)
  const id = new URL(req.url).searchParams.get("id")
  if (!id) return erro("id obrigatório")
  await createAdminClient().from("automations").delete().eq("id", id).eq("user_id", user.id)
  return NextResponse.json({ ok: true })
}
