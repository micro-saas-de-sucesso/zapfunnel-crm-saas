import { timingSafeEqual } from "crypto"
import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { relogio } from "@/lib/motor"
import { sincronizarPendentes } from "@/lib/wa-sync"
import { espelharPendentes, fotosPendentes } from "@/lib/aparelho"

export const dynamic = "force-dynamic"
export const maxDuration = 60

// Chamado a cada minuto pela VPS: esperas dos fluxos, retomadas e campanhas agendadas.
export async function POST(req: Request) {
  const segredo = Buffer.from(`Bearer ${process.env.CRON_SECRET || ""}`)
  const veio = Buffer.from(req.headers.get("authorization") || "")
  if (!process.env.CRON_SECRET || segredo.length !== veio.length || !timingSafeEqual(segredo, veio)) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const db = createAdminClient(), inicio = Date.now(), feito = await relogio(db)
  // a VPS desiste da chamada em 50 s
  const sobra = () => 46000 - (Date.now() - inicio), sincronizadas = await sincronizarPendentes(db, Math.min(20000, sobra())), espelhadas = sobra() > 16000 ? await espelharPendentes(db, sobra() - 3000) : 0
  return NextResponse.json({ ok: true, ...feito, sincronizadas, espelhadas, fotos: sobra() > 8000 ? await fotosPendentes(db, Math.min(15000, sobra())).catch(() => 0) : 0 })
}
