import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"
import { sessaoAtiva } from "@/lib/motor"
import { evoBaixarMidia } from "@/lib/evolution"
import { baixarDoCanal } from "@/lib/canais"
import { separar } from "@/lib/wa-contatos"
import { rateLimit } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"
export const maxDuration = 60

// o que o navegador pode mostrar; o resto só baixa
const MOSTRA = /^(image\/(jpeg|png|webp|gif)|audio\/[\w.+-]+|video\/(mp4|webm|3gpp|quicktime))$/

/** Entrega a foto, o áudio, o vídeo ou o documento de uma mensagem. O arquivo não fica guardado aqui. */
export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  if (!(await rateLimit(`midia:${user.id}`, 90, 60000)).ok) return NextResponse.json({ error: "Muitos pedidos. Espere um minuto." }, { status: 429 })
  const db = createAdminClient(), id = new URL(req.url).searchParams.get("id") || ""
  const { data: m } = await db.from("messages").select("wa_message_id,deleted,conversation_id,body").eq("id", id).eq("user_id", user.id).maybeSingle()
  if (!m?.wa_message_id || m.deleted) return NextResponse.json({ error: "Este arquivo não está mais disponível." }, { status: 404 })
  const { data: conv } = await db.from("conversations").select("connection_id").eq("id", m.conversation_id).maybeSingle()
  const canal = /^(tg|ig)_/.exec(m.wa_message_id)?.[1], u = canal ? separar(m.body).extra.u : ""
  if (canal && !u) return NextResponse.json({ error: "Enviado pelo painel. Veja no aplicativo." }, { status: 404 })
  const s = canal ? null : await sessaoAtiva(db, user.id, conv?.connection_id)
  const arq = canal ? await baixarDoCanal(db, user.id, canal === "tg" ? "telegram" : "instagram", u!).catch(() => null) : s ? await evoBaixarMidia(s.creds, s.instance, m.wa_message_id) : null
  if (!arq) return NextResponse.json({ error: s || canal ? "Este arquivo não está mais no servidor. Abra no celular." : "Conecte o WhatsApp para abrir este arquivo." }, { status: 404 })
  if (arq.bytes.length > 25 * 1024 * 1024) return NextResponse.json({ error: "O arquivo passa de 25 MB. Abra pelo celular." }, { status: 413 })
  let de = 0
  const corpo = new ReadableStream<Uint8Array>({
    pull(c) { if (de >= arq.bytes.length) return c.close(); c.enqueue(new Uint8Array(arq.bytes.subarray(de, de += 262144))) },
  })
  const nome = arq.nome.replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(0, 120)
  return new Response(corpo, { headers: {
    "Content-Type": MOSTRA.test(arq.mime) ? arq.mime : "application/octet-stream", "Content-Disposition": `${MOSTRA.test(arq.mime) ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(nome)}`,
    "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=3600",
  } })
}
