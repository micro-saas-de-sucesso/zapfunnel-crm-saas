import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getAccessForUser, getUserFromRequest } from "@/lib/saas"
import { bloqueadosDe } from "@/lib/aparelho"

export const dynamic = "force-dynamic"

const COLUNAS = "id,wa_id,name,phone,avatar_url,tags,notes,created_at,conversations(id,last_message_at,status)"
const etiquetas = (v: unknown): string[] => [...new Set((Array.isArray(v) ? v : String(v || "").split(",")).map((t) => String(t).trim().slice(0, 40)).filter(Boolean))].slice(0, 20)

export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const db = createAdminClient()
  // o banco entrega no máximo mil linhas por vez
  const contacts: any[] = []
  for (let de = 0; de < 20000; de += 1000) {
    const { data, error } = await db.from("contacts").select(COLUNAS).eq("user_id", user.id).not("wa_id", "like", "%@g.us").order("name").order("id").range(de, de + 999)
    if (error) return NextResponse.json({ error: "Não foi possível carregar os contatos." }, { status: 500 })
    contacts.push(...(data || []))
    if ((data?.length || 0) < 1000) break
  }
  const bloqueados = await bloqueadosDe(user.id)
  return NextResponse.json({ contacts: contacts.map((c) => (bloqueados.has(c.id) ? { ...c, bloqueado: true } : c)) })
}

export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const b = await req.json().catch(() => ({}))
  let numero = String(b.phone || "").replace(/\D/g, "")
  if (numero.length === 10 || numero.length === 11) numero = `55${numero}` // DDD sem código do país
  if (numero.length < 12 || numero.length > 15) return NextResponse.json({ error: "Informe o número com DDD. Ex.: 48 99999-0000" }, { status: 400 })
  const db = createAdminClient()
  const limite = Number((await getAccessForUser(user.id, user.email)).limits?.contacts ?? 50)
  const { count } = await db.from("contacts").select("id", { count: "exact", head: true }).eq("user_id", user.id).not("wa_id", "like", "%@g.us")
  if (limite !== -1 && (count || 0) >= limite) return NextResponse.json({ error: `Seu plano permite ${limite} contatos.` }, { status: 403 })
  const { data, error } = await db.from("contacts").insert({ user_id: user.id, wa_id: numero, phone: numero, name: String(b.name || "").trim().slice(0, 120) || numero, tags: etiquetas(b.tags), notes: String(b.notes || "").slice(0, 2000) || null }).select(COLUNAS).single()
  if (error) return NextResponse.json({ error: error.code === "23505" ? "Este número já está nos seus contatos." : "Não foi possível criar o contato." }, { status: 400 })
  return NextResponse.json({ contact: data })
}

export async function PATCH(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const b = await req.json().catch(() => ({}))
  const patch: any = { updated_at: new Date().toISOString() }
  if (b.name !== undefined) patch.name = String(b.name).trim().slice(0, 120) || "Sem nome"
  if (b.notes !== undefined) patch.notes = String(b.notes || "").slice(0, 2000) || null
  if (b.tags !== undefined) patch.tags = etiquetas(b.tags)
  const { data } = await createAdminClient().from("contacts").update(patch).eq("id", String(b.id || "")).eq("user_id", user.id).select(COLUNAS).maybeSingle()
  return data ? NextResponse.json({ contact: data }) : NextResponse.json({ error: "Contato não encontrado." }, { status: 404 })
}

/** Várias de uma vez: etiquetar ou excluir. */
export async function PUT(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const b = await req.json().catch(() => ({})), ids = (Array.isArray(b.ids) ? b.ids : []).map(String).filter((i: string) => /^[0-9a-f-]{36}$/i.test(i)).slice(0, 500), db = createAdminClient(), t = String(b.etiqueta || "").trim().slice(0, 40)
  if (!ids.length || !["etiquetar", "excluir"].includes(b.acao) || (b.acao === "etiquetar" && !t)) return NextResponse.json({ error: "Escolha os contatos e o que fazer." }, { status: 400 })
  let feitos = 0
  for (let i = 0; i < ids.length; i += 100) {
    const lote = ids.slice(i, i + 100)
    if (b.acao === "excluir") { const { data } = await db.from("contacts").delete().eq("user_id", user.id).in("id", lote).select("id"); feitos += data?.length || 0; continue }
    const { data } = await db.from("contacts").select("id,tags").eq("user_id", user.id).in("id", lote), porJeito = new Map<string, string[]>()
    // quem tem as mesmas etiquetas é gravado de uma vez
    for (const c of data || []) { const k = JSON.stringify(etiquetas([...(c.tags || []), t])); porJeito.set(k, [...(porJeito.get(k) || []), c.id]) }
    for (const [k, quais] of porJeito) { await db.from("contacts").update({ tags: JSON.parse(k) }).eq("user_id", user.id).in("id", quais); feitos += quais.length }
  }
  return NextResponse.json({ ok: true, feitos })
}

export async function DELETE(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const id = new URL(req.url).searchParams.get("id")
  if (!id) return NextResponse.json({ error: "id obrigatório" }, { status: 400 })
  const { error } = await createAdminClient().from("contacts").delete().eq("id", id).eq("user_id", user.id)
  return error ? NextResponse.json({ error: "Não foi possível excluir o contato." }, { status: 400 }) : NextResponse.json({ ok: true })
}
