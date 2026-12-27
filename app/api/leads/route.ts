import { after, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"
import { variantes } from "@/lib/wa-contatos"
import { aoMudarEtapa, avisarWebhooks, ETAPAS, noTopo } from "@/lib/motor"

export const dynamic = "force-dynamic"
export const maxDuration = 60

// Conversas que já existiam antes de o funil ser preenchido sozinho viram cards uma única vez.
async function primeiraCarga(db: any, userId: string) {
  const { count } = await db.from("leads").select("id", { count: "exact", head: true }).eq("user_id", userId)
  if ((count || 0) > 0) return
  const { data: convs } = await db.from("conversations").select("id,contact_id,contact:contacts(name,phone)").eq("user_id", userId).order("last_message_at", { ascending: false }).limit(100)
  if (!convs?.length) return
  await db.from("leads").insert(convs.map((c: any, i: number) => ({
    user_id: userId, contact_id: c.contact_id, conversation_id: c.id, name: c.contact?.name || c.contact?.phone || "Contato", phone: c.contact?.phone || null, stage: "novo", value: 0, position: i,
  })))
}

const COM_CONTATO = "*,contact:contacts(id,name,phone,avatar_url,tags)"

/** Posição entre dois cartões. Os números têm folga; quando ela acaba, a coluna é renumerada. */
async function posicaoAntesDe(db: any, userId: string, stage: string, id: string, antesDe: string | null): Promise<number> {
  const { data } = await db.from("leads").select("id,user_id,name,position").eq("user_id", userId).eq("stage", stage).neq("id", id).order("position").order("updated_at", { ascending: false }).limit(1000)
  const col: any[] = data || [], i = antesDe ? col.findIndex((l) => l.id === antesDe) : -1, onde = i < 0 ? col.length : i
  const a = col[onde - 1]?.position, d = col[onde]?.position
  if (a === undefined && d === undefined) return noTopo()
  if (a === undefined) return Math.max(-2147483000, Math.min(noTopo(), d - 1000))
  if (d === undefined) return Math.min(2147483000, a + 1000)
  if (d - a > 1) return Math.floor((a + d) / 2)
  await db.from("leads").upsert(col.map((l, n) => ({ ...l, position: (n < onde ? n : n + 1) * 1000 })))
  return onde * 1000
}

const centavos = (v: unknown) => Math.min(100_000_000_00, Math.max(0, Math.round(Number(v) || 0)))
const etapaValida = (e: unknown) => (ETAPAS as readonly string[]).includes(String(e))

export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const db = createAdminClient()
  try { await primeiraCarga(db, user.id) } catch { /* a lista abre mesmo assim */ }
  const { data, error } = await db.from("leads").select(COM_CONTATO).eq("user_id", user.id).order("position").order("updated_at", { ascending: false }).limit(1000)
  if (error) return NextResponse.json({ error: "Não foi possível carregar os leads." }, { status: 500 })
  return NextResponse.json({ leads: data || [] })
}

export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const db = createAdminClient()
  const b = await req.json().catch(() => ({}))
  const name = String(b.name || "").trim().slice(0, 120)
  if (!name) return NextResponse.json({ error: "Informe o nome do lead." }, { status: 400 })
  const phone = String(b.phone || "").replace(/\D/g, "").slice(0, 20) || null
  let contact_id: string | null = null, conversation_id: string | null = null
  if (phone) {
    const { data: c } = await db.from("contacts").select("id,conversations(id)").eq("user_id", user.id).or(variantes(phone.length === 10 || phone.length === 11 ? `55${phone}` : phone).flatMap((n) => [`wa_id.eq.${n}`, `phone.eq.${n}`]).join(",")).limit(1)
    contact_id = c?.[0]?.id || null; conversation_id = (c?.[0]?.conversations as any)?.[0]?.id || null
  }
  const { data, error } = await db.from("leads").insert({
    user_id: user.id, name, phone, contact_id, conversation_id, stage: etapaValida(b.stage) ? b.stage : "novo", value: centavos(b.value), note: String(b.note || "").slice(0, 2000) || null, position: noTopo(),
  }).select(COM_CONTATO).single()
  if (error) return NextResponse.json({ error: "Não foi possível criar o lead." }, { status: 400 })
  after(() => avisarWebhooks(db, user.id, "lead.created", { id: data.id, name, phone, stage: data.stage }))
  return NextResponse.json({ lead: data })
}

export async function PATCH(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const db = createAdminClient()
  const b = await req.json().catch(() => ({}))
  const { data: antes } = await db.from("leads").select("*").eq("id", String(b.id || "")).eq("user_id", user.id).maybeSingle()
  if (!antes) return NextResponse.json({ error: "Lead não encontrado." }, { status: 404 })
  const patch: any = { updated_at: new Date().toISOString() }
  if (b.name !== undefined) { patch.name = String(b.name).trim().slice(0, 120); if (!patch.name) return NextResponse.json({ error: "Informe o nome do lead." }, { status: 400 }) }
  if (b.phone !== undefined) patch.phone = String(b.phone || "").replace(/\D/g, "").slice(0, 20) || null
  if (b.note !== undefined) patch.note = String(b.note || "").slice(0, 2000) || null
  if (b.value !== undefined) patch.value = centavos(b.value)
  if (b.stage !== undefined) { if (!etapaValida(b.stage)) return NextResponse.json({ error: "Etapa inválida." }, { status: 400 }); patch.stage = b.stage }
  const destino = patch.stage || antes.stage
  if (b.antes_de !== undefined) patch.position = await posicaoAntesDe(db, user.id, destino, antes.id, b.antes_de ? String(b.antes_de) : null)
  else if (destino !== antes.stage) patch.position = noTopo()
  const { data, error } = await db.from("leads").update(patch).eq("id", antes.id).eq("user_id", user.id).select(COM_CONTATO).single()
  if (error) return NextResponse.json({ error: "Não foi possível salvar o lead." }, { status: 400 })
  if (patch.stage && patch.stage !== antes.stage) after(() => aoMudarEtapa(db, user.id, data).catch((e) => console.error("motor", e?.message)))
  return NextResponse.json({ lead: data })
}

export async function DELETE(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const id = new URL(req.url).searchParams.get("id")
  if (!id) return NextResponse.json({ error: "id obrigatório" }, { status: 400 })
  const { error } = await createAdminClient().from("leads").delete().eq("id", id).eq("user_id", user.id)
  return error ? NextResponse.json({ error: "Não foi possível excluir." }, { status: 400 }) : NextResponse.json({ ok: true })
}
