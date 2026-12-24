import { after, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { sessaoDe } from "@/lib/motor"
import { getUserFromRequest } from "@/lib/saas"
import { urlDoWebhook } from "@/lib/wa-webhook"
import { connectionState, setWebhook } from "@/lib/evolution"
import { andamentoDe, sincronizar } from "@/lib/wa-sync"

export const dynamic = "force-dynamic"
export const maxDuration = 60

// Uma fatia da sincronização por chamada. A tela chama de novo até vir "pronto".
export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const { id } = await req.json().catch(() => ({}))
  const db = createAdminClient()
  const { data: conn } = await db.from("wa_connections").select("id,user_id,session").eq("id", String(id || "")).eq("user_id", user.id).maybeSingle()
  const s = sessaoDe(conn)
  if (!conn || !s) return NextResponse.json({ error: "Conexão não encontrada." }, { status: 404 })
  if (andamentoDe(conn.session)?.estado !== "andando") {
    if ((await connectionState(s.creds, s.instance)) !== "open") return NextResponse.json({ error: "Este número não está conectado agora." }, { status: 409 })
    after(() => setWebhook(s.creds, s.instance, urlDoWebhook(s.instance)))
  }
  try {
    const r = await sincronizar(db, conn)
    return NextResponse.json(r || { ...(andamentoDe(conn.session) || { feitas: 0, total: 0, mensagens: 0, conversas: 0 }), estado: "andando" })
  } catch { return NextResponse.json({ error: "O servidor do WhatsApp demorou a responder. Tente de novo em instantes." }, { status: 502 }) }
}
