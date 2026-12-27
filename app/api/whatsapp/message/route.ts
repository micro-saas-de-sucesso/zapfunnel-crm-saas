import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"
import { canalDe, ehGrupo, juntar, MARCA, separar } from "@/lib/wa-contatos"
import { apagarNoCanal, editarNoCanal } from "@/lib/canais"
import { sessaoAtiva } from "@/lib/motor"
import { evoDeleteMessage, evoEditText, evoReagir } from "@/lib/evolution"

export const dynamic = "force-dynamic"

async function resolve(db: any, userId: string, messageId: string) {
  const { data: msg } = await db.from("messages").select("*").eq("id", messageId).eq("user_id", userId).maybeSingle()
  if (!msg) return null
  const { data: conv } = await db.from("conversations").select("contact_id,connection_id").eq("id", msg.conversation_id).eq("user_id", userId).maybeSingle()
  const { data: contact } = conv ? await db.from("contacts").select("wa_id,phone").eq("id", conv.contact_id).maybeSingle() : { data: null }
  const to = contact?.wa_id || contact?.phone || ""
  const evo = await sessaoAtiva(db, userId, conv?.connection_id)
  return { msg, to, evo }
}

// Reação e estrela. A estrela é só daqui; a reação vai para a conversa no WhatsApp.
async function marcar(userId: string, id: string, reacao: unknown, estrela: unknown) {
  const db = createAdminClient(), r = await resolve(db, userId, id)
  if (!r || r.msg.deleted) return NextResponse.json({ error: "Mensagem não encontrada." }, { status: 404 })
  const { texto, extra } = separar(r.msg.body)
  if (estrela !== undefined) extra.e = estrela ? 1 : undefined
  else {
    const emoji = String(reacao || "")
    if (emoji && !/^[\p{Extended_Pictographic}\p{Emoji_Component}\u200d\ufe0f]{1,14}$/u.test(emoji) || (emoji && /^[\d#*]+$/.test(emoji))) return NextResponse.json({ error: "Reação inválida." }, { status: 400 })
    if (canalDe(r.to)) return NextResponse.json({ error: "Reagir só funciona no WhatsApp." }, { status: 400 })
    if (!r.evo || !r.msg.wa_message_id) return NextResponse.json({ error: "Conecte o WhatsApp para reagir." }, { status: 409 })
    try { await evoReagir(r.evo.creds, r.evo.instance, r.to, { id: r.msg.wa_message_id, fromMe: r.msg.direction === "out", ...(ehGrupo(r.to) && extra.p ? { participant: extra.p } : {}) }, emoji) }
    catch { return NextResponse.json({ error: "O WhatsApp não aceitou a reação." }, { status: 409 }) }
    extra.r = [...(extra.r || []).filter((x) => x.de !== "eu"), ...(emoji ? [{ e: emoji, de: "eu" }] : [])]
  }
  await db.from("messages").update({ body: juntar(texto, extra) }).eq("id", id).eq("user_id", userId)
  return NextResponse.json({ ok: true, extra })
}

// PATCH — edita o corpo de uma mensagem enviada
export async function PATCH(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const { id, body, reacao, estrela } = await req.json().catch(() => ({}))
  if (id && (reacao !== undefined || estrela !== undefined)) return marcar(user.id, String(id), reacao, estrela)
  const texto = String(body || "").trim().slice(0, 4000)
  if (!id || !texto) return NextResponse.json({ error: "Escreva a mensagem." }, { status: 400 })
  const db = createAdminClient()
  const r = await resolve(db, user.id, id)
  if (!r) return NextResponse.json({ error: "Mensagem não encontrada." }, { status: 404 })
  if (r.msg.direction !== "out" || MARCA.test(separar(r.msg.body).texto)) return NextResponse.json({ error: "Só dá para editar textos enviados por você." }, { status: 400 })

  const canal = canalDe(r.to)
  if (canal && r.msg.wa_message_id) { try { await editarNoCanal(db, user.id, r.to, r.msg.wa_message_id, texto) } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 409 }) } }
  if (!canal && r.msg.wa_message_id && Date.now() - +new Date(r.msg.created_at) > 15 * 60000) return NextResponse.json({ error: "O WhatsApp só deixa editar até 15 minutos depois do envio." }, { status: 409 })
  if (!canal && r.msg.wa_message_id && !r.evo) return NextResponse.json({ error: "Conecte o WhatsApp para editar: a mudança precisa chegar a quem recebeu." }, { status: 409 })
  if (!canal && r.evo && r.msg.wa_message_id) {
    const ok = await evoEditText(r.evo.creds, r.evo.instance, r.to, r.msg.wa_message_id, texto)
    if (!ok) return NextResponse.json({ error: "O WhatsApp não aceitou a edição. Tente de novo em alguns segundos." }, { status: 409 })
  }
  const { data } = await db.from("messages").update({ body: juntar(texto, separar(r.msg.body).extra), edited_at: new Date().toISOString() }).eq("id", id).eq("user_id", user.id).select().single()
  // se era a última, a lista de conversas mostra o texto novo
  await db.from("conversations").update({ last_message: texto }).eq("user_id", user.id).eq("id", data?.conversation_id).eq("last_message", separar(r.msg.body).texto)
  return NextResponse.json({ message: data })
}

// DELETE — apaga (para todos, quando conectado) e marca como excluída
export async function DELETE(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const { searchParams } = new URL(req.url)
  const id = searchParams.get("id")
  if (!id) return NextResponse.json({ error: "id obrigatório" }, { status: 400 })
  const db = createAdminClient()
  const r = await resolve(db, user.id, id)
  if (!r) return NextResponse.json({ error: "Mensagem não encontrada." }, { status: 404 })

  // só dá para apagar para todos o que saiu daqui; mensagem recebida some só desta tela
  if (canalDe(r.to)) { if (r.msg.wa_message_id && r.msg.direction === "out") try { await apagarNoCanal(db, user.id, r.to, r.msg.wa_message_id) } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 409 }) } }
  else if (r.evo && r.msg.wa_message_id && r.msg.direction === "out") {
    const ok = await evoDeleteMessage(r.evo.creds, r.evo.instance, r.to, r.msg.wa_message_id)
    if (!ok) return NextResponse.json({ error: "O WhatsApp não aceitou apagar esta mensagem para todos." }, { status: 409 })
  }
  await db.from("messages").update({ deleted: true, body: "" }).eq("id", id).eq("user_id", user.id)
  return NextResponse.json({ ok: true })
}
