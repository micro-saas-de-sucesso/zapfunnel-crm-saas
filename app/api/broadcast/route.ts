import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { faltaNoPlano, getUserFromRequest } from "@/lib/saas"

export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const db = createAdminClient()
  const { data } = await db.from("broadcasts").select("*").eq("user_id", user.id).order("created_at", { ascending: false })
  // etiquetas que existem de verdade, para escolher o público sem digitar
  const contagem: Record<string, number> = {}
  let contatos = 0
  for (let de = 0; de < 20000; de += 1000) {
    const { data: c } = await db.from("contacts").select("tags").eq("user_id", user.id).order("id").range(de, de + 999)
    contatos += c?.length || 0
    for (const x of c || []) for (const t of x.tags || []) contagem[t] = (contagem[t] || 0) + 1
    if ((c?.length || 0) < 1000) break
  }
  return NextResponse.json({ broadcasts: data || [], etiquetas: contagem, contatos })
}

export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const falta = await faltaNoPlano(user, "campaigns")
  if (falta) return falta
  const b = await req.json().catch(() => ({}))
  const name = String(b.name || "").trim().slice(0, 120), message = String(b.message || "").trim().slice(0, 4000)
  const tags: string[] = Array.isArray(b.audience?.tags) ? b.audience.tags.map(String) : []
  const todos = b.audience?.all === true
  if (!name || !message) return NextResponse.json({ error: "Preencha o nome e a mensagem." }, { status: 400 })
  if (!todos && !tags.length) return NextResponse.json({ error: "Escolha ao menos uma etiqueta ou envie para todos." }, { status: 400 })
  const quando = b.scheduled_at ? new Date(b.scheduled_at) : null
  if (quando && (isNaN(quando.getTime()) || quando.getTime() < Date.now())) return NextResponse.json({ error: "Escolha uma data no futuro." }, { status: 400 })

  const db = createAdminClient()
  const alvo = new Map<string, string>() // número → contato, sem repetir
  for (let de = 0; de < 20000; de += 1000) {
    let q = db.from("contacts").select("id,phone,wa_id").eq("user_id", user.id).not("phone", "is", null).order("id").range(de, de + 999)
    if (!todos) q = q.overlaps("tags", tags)
    const { data } = await q
    for (const c of data || []) { const n = String(c.phone || c.wa_id).replace(/\D/g, ""); if (n.length >= 10 && !alvo.has(n)) alvo.set(n, c.id) }
    if ((data?.length || 0) < 1000) break
  }
  if (!alvo.size) return NextResponse.json({ error: "Nenhum contato com número neste público." }, { status: 400 })
  const { data: bc, error } = await db.from("broadcasts").insert({
    user_id: user.id, name, message, audience: { all: todos, tags }, scheduled_at: quando?.toISOString() || null, status: "draft", total: alvo.size,
  }).select().single()
  if (error) return NextResponse.json({ error: "Não foi possível criar a campanha." }, { status: 500 })
  const linhas = [...alvo].map(([phone, contact_id]) => ({ broadcast_id: bc.id, user_id: user.id, contact_id, phone, status: "pending" }))
  for (let i = 0; i < linhas.length; i += 500) {
    const { error: e } = await db.from("broadcast_recipients").insert(linhas.slice(i, i + 500))
    if (e) { await db.from("broadcasts").delete().eq("id", bc.id); return NextResponse.json({ error: "Não foi possível montar a lista de envio." }, { status: 500 }) }
  }
  // só agenda depois de a lista estar completa
  if (quando) { await db.from("broadcasts").update({ status: "scheduled" }).eq("id", bc.id); bc.status = "scheduled" }
  return NextResponse.json({ broadcast: bc })
}

// Tira do agendamento ou interrompe um envio em andamento; volta a ser rascunho.
export async function PATCH(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const { id } = await req.json().catch(() => ({}))
  const { data } = await createAdminClient().from("broadcasts").update({ status: "draft", scheduled_at: null }).eq("id", String(id || "")).eq("user_id", user.id).in("status", ["scheduled", "sending"]).select().maybeSingle()
  return data ? NextResponse.json({ broadcast: data }) : NextResponse.json({ error: "Esta campanha não está em envio." }, { status: 404 })
}

export async function DELETE(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const id = new URL(req.url).searchParams.get("id") || ""
  await createAdminClient().from("broadcasts").delete().eq("id", id).eq("user_id", user.id).neq("status", "sending")
  return NextResponse.json({ ok: true })
}
