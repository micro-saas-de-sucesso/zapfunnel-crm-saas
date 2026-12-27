import { NextResponse } from "next/server"
import { createHmac, randomBytes } from "crypto"
import { getUserFromRequest } from "@/lib/saas"
import { enderecoPublico, postarJson } from "@/lib/rede"
import { getProfileSettings, saveProfileSettings, limitesDaConta, newId, type Webhook } from "@/lib/integrations"

export const dynamic = "force-dynamic"

const VALID_EVENTS = ["lead.created", "message.received", "stage.changed", "lead.won", "lead.lost", "team.notify"]

export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const { settings } = await getProfileSettings(user.id)
  const limit = (await limitesDaConta(user)).webhooks
  return NextResponse.json({ webhooks: settings.webhooks || [], limit, used: (settings.webhooks || []).length, events: VALID_EVENTS })
}

export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const { settings } = await getProfileSettings(user.id)
  const limit = (await limitesDaConta(user)).webhooks
  const current = settings.webhooks || []
  if (limit === 0) return NextResponse.json({ error: "Seu plano não inclui webhooks. Faça upgrade." }, { status: 403 })
  if (limit !== -1 && current.length >= limit)
    return NextResponse.json({ error: `Limite de ${limit} webhook(s) atingido no seu plano.` }, { status: 403 })

  const body = await req.json().catch(() => ({}))
  const url = String(body?.url || "").trim()
  try {
    const u = new URL(url)
    if (u.protocol !== "https:") return NextResponse.json({ error: "A URL do webhook deve ser HTTPS." }, { status: 400 })
    if (!(await enderecoPublico(url))) return NextResponse.json({ error: "Este endereço não existe ou é de uma rede interna." }, { status: 400 })
  } catch {
    return NextResponse.json({ error: "URL inválida." }, { status: 400 })
  }
  const events = Array.isArray(body?.events) && body.events.length
    ? body.events.filter((e: string) => VALID_EVENTS.includes(e))
    : VALID_EVENTS

  const wh: Webhook = {
    id: newId(), url, events, secret: `whsec_${randomBytes(18).toString("base64url")}`,
    active: true, created_at: new Date().toISOString(), last_status: null, last_delivery_at: null,
  }
  await saveProfileSettings(user.id, { webhooks: [...current, wh] })
  return NextResponse.json({ webhook: wh })
}

export async function PATCH(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const body = await req.json().catch(() => ({}))
  const { settings } = await getProfileSettings(user.id)
  if (body?.testar) {
    const w = (settings.webhooks || []).find((x) => x.id === body.id)
    if (!w) return NextResponse.json({ error: "Webhook não encontrado." }, { status: 404 })
    const corpo = JSON.stringify({ event: "ping", created_at: new Date().toISOString(), data: { mensagem: "Teste do ZapFunnel" } })
    const status = await postarJson(w.url, corpo, { "X-ZapFunnel-Event": "ping", "X-ZapFunnel-Signature": createHmac("sha256", w.secret).update(corpo).digest("hex") })
    await saveProfileSettings(user.id, { webhooks: (settings.webhooks || []).map((x) => (x.id === w.id ? { ...x, last_status: status, last_delivery_at: new Date().toISOString() } : x)) })
    return NextResponse.json({ status })
  }
  const list = (settings.webhooks || []).map((w) => (w.id === body?.id ? { ...w, active: Boolean(body.active) } : w))
  await saveProfileSettings(user.id, { webhooks: list })
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const id = new URL(req.url).searchParams.get("id")
  if (!id) return NextResponse.json({ error: "id obrigatório" }, { status: 400 })
  const { settings } = await getProfileSettings(user.id)
  await saveProfileSettings(user.id, { webhooks: (settings.webhooks || []).filter((w) => w.id !== id) })
  return NextResponse.json({ ok: true })
}
