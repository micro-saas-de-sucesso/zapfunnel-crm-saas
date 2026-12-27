import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { faltaNoPlano, getUserFromRequest } from "@/lib/saas"
import { enviarCampanha } from "@/lib/motor"

export const dynamic = "force-dynamic"
export const maxDuration = 60

// Dispara a campanha. Lista grande não cabe em um pedido: o relógio continua de minuto em minuto.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const falta = await faltaNoPlano(user, "campaigns")
  if (falta) return falta
  const db = createAdminClient()
  const { data: bc } = await db.from("broadcasts").select("*").eq("id", (await params).id).eq("user_id", user.id).maybeSingle()
  if (!bc) return NextResponse.json({ error: "Campanha não encontrada." }, { status: 404 })
  if (bc.status === "sending" || bc.status === "sent") return NextResponse.json({ error: "Esta campanha já foi disparada." }, { status: 409 })
  if (bc.status === "failed") await db.from("broadcast_recipients").update({ status: "pending", error: null }).eq("broadcast_id", bc.id).eq("status", "failed")
  const r = await enviarCampanha(db, bc, 25000)
  if (r.semConexao) return NextResponse.json({ error: "Nenhum WhatsApp conectado. Conecte um número antes de disparar.", offline: true }, { status: 409 })
  return NextResponse.json(r)
}
