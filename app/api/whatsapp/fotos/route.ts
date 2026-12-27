import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"
import { sessaoAtiva } from "@/lib/motor"
import { evoFoto } from "@/lib/evolution"
import { canalDe } from "@/lib/wa-contatos"
import { rateLimit } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"
export const maxDuration = 45

/** Busca de novo as fotos vencidas ou nunca pedidas. "" quer dizer que a pessoa não mostra foto. */
export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const { ids } = await req.json().catch(() => ({}))
  const pedidos = (Array.isArray(ids) ? ids : []).map(String).filter((i) => /^[0-9a-f-]{36}$/i.test(i)).slice(0, 12)
  if (!pedidos.length) return NextResponse.json({ fotos: {} })
  if (!(await rateLimit(`fotos:${user.id}`, 60, 60000)).ok) return NextResponse.json({ error: "Muitos pedidos." }, { status: 429 })
  const db = createAdminClient()
  const [{ data: contatos }, s] = await Promise.all([db.from("contacts").select("id,wa_id,phone").eq("user_id", user.id).in("id", pedidos), sessaoAtiva(db, user.id)])
  if (!s) return NextResponse.json({ fotos: {} })
  const fila = (contatos || []).filter((c: any) => !canalDe(c.wa_id)), fotos: Record<string, string> = {}
  await Promise.all([1, 2, 3].map(async () => {
    for (let c = fila.shift(); c; c = fila.shift()) {
      const foto = await evoFoto(s.creds, s.instance, c.wa_id || c.phone)
      if (foto === null) continue
      fotos[c.id] = foto
      await db.from("contacts").update({ avatar_url: foto }).eq("id", c.id).eq("user_id", user.id)
    }
  }))
  return NextResponse.json({ fotos })
}
