import { after, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { planoDe } from "@/lib/motor"
import { rateLimit } from "@/lib/rate-limit"
import { executar } from "@/lib/automacao/executar"
import { lerCodigo } from "@/lib/automacao/cofre"
import { paraGrafo } from "@/lib/automacao/tipos"

export const dynamic = "force-dynamic"
export const maxDuration = 60

/** Endereço do gatilho Webhook. O código tem uma assinatura: sem ela não dá para adivinhar o de outra pessoa. */
async function chamar(req: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const c = lerCodigo((await params).codigo)
  if (!c) return NextResponse.json({ error: "Endereço inválido." }, { status: 404 })
  if (!(await rateLimit(`gatilho:${c.auto}`, 60, 60000)).ok) return NextResponse.json({ error: "Muitas chamadas. Espere um minuto." }, { status: 429 })
  const db = createAdminClient(), { data: auto } = await db.from("automations").select("*").eq("id", c.auto).eq("is_active", true).maybeSingle()
  const g = auto ? paraGrafo(auto) : null, no = g?.nos.find((n) => n.id === c.no && n.tipo === "webhook" && !n.desligado)
  if (!g || !no || !(await planoDe(db, auto.user_id)).automations) return NextResponse.json({ error: "Esta automação está desligada." }, { status: 404 })
  const t = req.method === "GET" ? "" : await req.text()
  if (t.length > 262144) return NextResponse.json({ error: "O corpo passa de 256 KB." }, { status: 413 })
  let corpo: any = t
  try { corpo = t ? JSON.parse(t) : {} } catch { if ((req.headers.get("content-type") || "").includes("urlencoded")) corpo = Object.fromEntries(new URLSearchParams(t)) }
  const itens = [{ metodo: req.method, corpo, parametros: Object.fromEntries(new URL(req.url).searchParams) }]
  // só espera terminar quando o desenho tem o passo que responde
  if (g.nos.some((n) => n.tipo === "respond" && !n.desligado)) {
    const r = await executar({ db, auto, no: no.id, alvo: null, itens, evento: "webhook", prazoMs: 40000 })
    return r.resposta ? NextResponse.json(r.resposta.corpo ?? null, { status: r.resposta.status }) : NextResponse.json(r.erro ? { error: "A automação falhou." } : { ok: true }, { status: r.erro ? 500 : 200 })
  }
  after(() => executar({ db, auto, no: no.id, alvo: null, itens, evento: "webhook" }).catch((e) => console.error("gatilho", e?.message)))
  return NextResponse.json({ ok: true })
}
export { chamar as GET, chamar as POST, chamar as PUT }
