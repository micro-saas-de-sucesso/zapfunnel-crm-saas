import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { sessaoDe } from "@/lib/motor"
import { getUserFromRequest } from "@/lib/saas"
import { aparelhoDe, connectInstance, connectionState } from "@/lib/evolution"

export const dynamic = "force-dynamic"
export const maxDuration = 45

/** A tela pergunta de tempos em tempos: já leram o código? Se não, devolve o código atual. */
export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const id = new URL(req.url).searchParams.get("id") || ""
  const db = createAdminClient()
  const { data: conn } = await db.from("wa_connections").select("id,session,status").eq("id", id).eq("user_id", user.id).maybeSingle()
  if (!conn) return NextResponse.json({ error: "Conexão não encontrada" }, { status: 404 })
  const s = sessaoDe(conn), agora = new Date().toISOString()
  if (!s) return NextResponse.json({ status: conn.status })
  const estado = await connectionState(s.creds, s.instance)
  if (estado === "indisponivel") return NextResponse.json({ status: conn.status })
  if (estado === "open") {
    const ap = await aparelhoDe(s.creds, s.instance)
    await db.from("wa_connections").update({
      status: "connected", updated_at: agora, ...(ap?.phone ? { phone: ap.phone } : {}), ...(conn.status === "connected" ? {} : { connected_at: agora }),
      ...(ap ? { session: { ...conn.session, aparelho: { nome: ap.nome, foto: ap.foto, em: agora } } } : {}),
    }).eq("id", conn.id)
    return NextResponse.json({ status: "connected", phone: ap?.phone || null, nome: ap?.nome || "", foto: ap?.foto || "" })
  }
  // número que caiu: mostra a queda em vez de dizer que ainda está conectado
  if (conn.status === "connected") {
    if (estado === "close") await db.from("wa_connections").update({ status: "disconnected", updated_at: agora }).eq("id", conn.id)
    return NextResponse.json({ status: estado === "close" ? "disconnected" : "connected" })
  }
  const c = await connectInstance(s.creds, s.instance)
  return NextResponse.json({ status: "pending", qr: c.qr || null, codigo: c.codigo || null })
}
