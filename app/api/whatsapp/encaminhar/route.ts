import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"
import { enviar, sessaoAtiva } from "@/lib/motor"
import { evoBaixarMidia, type Midia, type TipoMidia } from "@/lib/evolution"
import { MARCA, separar } from "@/lib/wa-contatos"

export const dynamic = "force-dynamic"
export const maxDuration = 60

const TIPOS: Record<string, TipoMidia> = { imagem: "image", vídeo: "video", áudio: "audio", documento: "document" }

/** Manda uma mensagem que já está aqui para até cinco conversas, com o arquivo se houver. */
export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const { id, para } = await req.json().catch(() => ({}))
  const ids = [...new Set((Array.isArray(para) ? para : []).map(String))].filter((i) => /^[0-9a-f-]{36}$/.test(i)).slice(0, 5)
  if (!id || !ids.length) return NextResponse.json({ error: "Escolha para quem encaminhar." }, { status: 400 })
  const db = createAdminClient()
  const { data: m } = await db.from("messages").select("body,wa_message_id,conversation_id,deleted").eq("id", String(id)).eq("user_id", user.id).maybeSingle()
  if (!m || m.deleted) return NextResponse.json({ error: "Mensagem não encontrada." }, { status: 404 })
  const { texto } = separar(m.body), marca = MARCA.exec(texto)?.[1], legenda = texto.replace(MARCA, "")
  let midia: Midia | undefined
  if (marca) {
    if (!TIPOS[marca]) return NextResponse.json({ error: "Este tipo de mensagem não dá para encaminhar por aqui." }, { status: 400 })
    const { data: de } = await db.from("conversations").select("connection_id").eq("id", m.conversation_id).maybeSingle()
    const s = await sessaoAtiva(db, user.id, de?.connection_id), arq = s && m.wa_message_id ? await evoBaixarMidia(s.creds, s.instance, m.wa_message_id) : null
    if (!arq) return NextResponse.json({ error: "O arquivo desta mensagem não está mais disponível." }, { status: 404 })
    midia = { tipo: TIPOS[marca], dados: arq.bytes.toString("base64"), nome: marca === "documento" ? legenda || arq.nome : arq.nome, mime: arq.mime }
  }
  const { data: convs } = await db.from("conversations").select("id,contact_id").eq("user_id", user.id).in("id", ids)
  let falhas = 0
  for (const c of convs || []) if (!(await enviar(db, { userId: user.id, contactId: c.contact_id, convId: c.id }, marca === "documento" ? "" : legenda || (marca ? "" : texto), midia, { extra: { f: 1 } })).ok) falhas++
  const foram = (convs || []).length - falhas
  return foram ? NextResponse.json({ ok: true, enviadas: foram, falhas }) : NextResponse.json({ error: "O WhatsApp não aceitou o encaminhamento." }, { status: 409 })
}
