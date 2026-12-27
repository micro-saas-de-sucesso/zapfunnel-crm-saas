import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"
import { historicoDaConversa, planoDe } from "@/lib/motor"
import { iaLigada, responder } from "@/lib/ia"
import { rateLimit } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"
export const maxDuration = 30

export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const { conversation_id } = await req.json().catch(() => ({}))
  const db = createAdminClient()
  if (!(await planoDe(db, user.id)).ai_replies) return NextResponse.json({ error: "As sugestões com IA fazem parte do plano Pro." }, { status: 403 })
  if (!iaLigada()) return NextResponse.json({ error: "A IA ainda não foi ligada neste sistema." }, { status: 503 })
  if (!(await rateLimit(`ia:${user.id}`, 60, 3600000)).ok) return NextResponse.json({ error: "Muitos pedidos de sugestão. Tente daqui a pouco." }, { status: 429 })
  const { data: conv } = await db.from("conversations").select("id").eq("id", String(conversation_id || "")).eq("user_id", user.id).maybeSingle()
  if (!conv) return NextResponse.json({ error: "Conversa não encontrada" }, { status: 404 })
  const texto = await responder(await historicoDaConversa(db, conv.id))
  return texto ? NextResponse.json({ texto }) : NextResponse.json({ error: "A IA não respondeu agora. Tente de novo." }, { status: 502 })
}
