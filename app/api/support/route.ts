import { NextResponse } from "next/server"
import { clientIp, rateLimit } from "@/lib/rate-limit"

// Chat do site ligado ao Chatwoot pela API pública da caixa de entrada: nenhuma senha
// de usuário. Cada visitante só alcança a própria conversa, pelo código que recebe.
export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const BASE = (process.env.CHATWOOT_URL || "").replace(/\/+$/, "")
const CAIXA = process.env.CHATWOOT_INBOX_IDENTIFIER || ""
const ligado = () => !!(BASE && CAIXA)
const VALIDO = /^[A-Za-z0-9-]{16,64}$/

async function cw(caminho: string, corpo?: unknown) {
  const r = await fetch(`${BASE}/public/api/v1/inboxes/${CAIXA}/${caminho}`, {
    method: corpo ? "POST" : "GET", headers: { "Content-Type": "application/json" }, body: corpo ? JSON.stringify(corpo) : undefined, cache: "no-store", signal: AbortSignal.timeout(12000),
  })
  if (!r.ok) throw new Error(`chatwoot ${r.status}`)
  return r.json()
}

const mensagens = async (visitante: string, conversa: string) => ((await cw(`contacts/${visitante}/conversations/${conversa}/messages`)) as any[])
  .filter((m) => (m.message_type === 0 || m.message_type === 1 || m.message_type === "incoming" || m.message_type === "outgoing") && String(m.content || "").trim())
  .sort((a, b) => a.id - b.id)
  .map((m) => ({ id: String(m.id), role: m.message_type === 1 || m.message_type === "outgoing" ? "agent" : "user", content: String(m.content) }))

export async function POST(req: Request) {
  if (!ligado()) return NextResponse.json({ error: "O chat está fora do ar agora." }, { status: 503 })
  if (!(await rateLimit(`chat:${clientIp(req)}`, 20, 60000)).ok) return NextResponse.json({ error: "Muitas mensagens seguidas. Espere um minuto." }, { status: 429 })
  const b = await req.json().catch(() => ({}))
  const texto = String(b?.message ?? "").trim().slice(0, 4000)
  if (!texto) return NextResponse.json({ error: "Escreva a mensagem." }, { status: 400 })
  let visitante = VALIDO.test(String(b?.visitante)) ? String(b.visitante) : "", conversa = /^\d+$/.test(String(b?.conversa)) ? String(b.conversa) : ""
  try {
    if (!visitante || !conversa) {
      const nome = String(b?.name || "").trim().slice(0, 80), email = String(b?.email || "").trim().slice(0, 120)
      visitante = (await cw("contacts", { name: nome || "Visitante do ZapFunnel", ...(/^\S+@\S+\.\S+$/.test(email) ? { email } : {}) })).source_id
      conversa = String((await cw(`contacts/${visitante}/conversations`, {})).id)
    }
    await cw(`contacts/${visitante}/conversations/${conversa}/messages`, { content: texto })
    return NextResponse.json({ visitante, conversa, messages: await mensagens(visitante, conversa) })
  } catch (e: any) {
    console.error("chat", e?.message)
    return NextResponse.json({ error: "Não foi possível enviar agora." }, { status: 502 })
  }
}

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams, visitante = p.get("visitante") || "", conversa = p.get("conversa") || ""
  if (!ligado()) return NextResponse.json({ messages: [], ligado: false })
  if (!VALIDO.test(visitante) || !/^\d+$/.test(conversa)) return NextResponse.json({ messages: [], ligado: true })
  try { return NextResponse.json({ messages: await mensagens(visitante, conversa), ligado: true }) } catch { return NextResponse.json({ error: "indisponível" }, { status: 502 }) }
}
