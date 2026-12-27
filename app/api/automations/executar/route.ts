import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { faltaNoPlano, getUserFromRequest } from "@/lib/saas"
import { rateLimit } from "@/lib/rate-limit"
import { executar, itemDoContato } from "@/lib/automacao/executar"
import { limparGrafo, type Item } from "@/lib/automacao/tipos"
import type { Alvo } from "@/lib/motor"

export const dynamic = "force-dynamic"
export const maxDuration = 60

/** Botão Executar do editor: roda o desenho que está na tela. Por padrão, nada é enviado nem gravado nos contatos. */
export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const falta = await faltaNoPlano(user, "automations")
  if (falta) return falta
  if (!(await rateLimit(`teste-auto:${user.id}`, 60, 600000)).ok) return NextResponse.json({ error: "Muitos testes seguidos. Espere alguns minutos." }, { status: 429 })
  const b = await req.json().catch(() => ({})), grafo = limparGrafo(b.grafo), db = createAdminClient()
  if (!grafo) return NextResponse.json({ error: "O desenho não é válido." }, { status: 400 })
  const { data: auto } = await db.from("automations").select("*").eq("id", String(b.id || "")).eq("user_id", user.id).maybeSingle()
  if (!auto) return NextResponse.json({ error: "Automação não encontrada." }, { status: 404 })
  let alvo: Alvo | null = null, itens: Item[] = Array.isArray(b.itens) ? b.itens.filter((i: any) => i && typeof i === "object" && !Array.isArray(i)).slice(0, 50) : [{}]
  if (b.contato) {
    const { data: c } = await db.from("contacts").select("id,conversations(id)").eq("id", String(b.contato)).eq("user_id", user.id).maybeSingle()
    if (!c) return NextResponse.json({ error: "Contato não encontrado." }, { status: 404 })
    alvo = { userId: user.id, contactId: c.id, convId: (c.conversations as any)?.[0]?.id || "" }
    if (!alvo.convId && b.simular === false) return NextResponse.json({ error: "Abra uma conversa com este contato antes de testar de verdade." }, { status: 400 })
    itens = [await itemDoContato(db, alvo, itens[0] || {})]
  }
  const r = await executar({ db, auto, grafo, no: b.no ? String(b.no) : undefined, alvo, itens, evento: "teste", simular: b.simular !== false, teste: true, ate: b.ate ? String(b.ate) : undefined })
  return NextResponse.json({ id: r.id, status: r.status, erro: r.erro, exec: r.exec })
}
