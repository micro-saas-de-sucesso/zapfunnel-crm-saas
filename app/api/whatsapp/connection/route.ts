import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { sessaoDe } from "@/lib/motor"
import { andamentoDe } from "@/lib/wa-sync"
import { meuPerfil } from "@/lib/aparelho"
import { urlDoWebhook } from "@/lib/wa-webhook"
import { getUserFromRequest, getAccessForUser } from "@/lib/saas"
import { envEvolution, createInstance, connectionState, deleteInstance, reiniciarInstancia, type EvoCreds } from "@/lib/evolution"

export const dynamic = "force-dynamic"

// Quantos números o plano do usuário permite conectar.
async function waLimitFor(userId: string, email?: string | null): Promise<number> {
  const acc = await getAccessForUser(userId, email)
  const raw = (acc.limits as any)?.wa_numbers
  if (raw === -1 || raw === "unlimited" || acc.isAdmin) return 999
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : 1
}

export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const db = createAdminClient()
  const { data } = await db.from("wa_connections").select("id,label,channel,phone,status,session,connected_at,created_at").eq("user_id", user.id).order("created_at")
  // confere no servidor do WhatsApp quem continua conectado de verdade; a sessão nunca sai daqui inteira
  const connections = await Promise.all((data || []).map(async ({ session, ...c }) => {
    const s = sessaoDe({ session }), minhas = () => db.from("conversations").select("id,last_message_at", { count: "exact" }).eq("user_id", user.id).eq("connection_id", c.id).neq("status", "archived")
    const [estado, { data: ult, count }, eu] = await Promise.all([
      c.status === "connected" && s ? connectionState(s.creds, s.instance) : null, minhas().order("last_message_at", { ascending: false }).limit(1),
      c.status === "connected" ? meuPerfil(db, { id: c.id, phone: c.phone, session }).catch(() => session?.aparelho) : session?.aparelho,
    ])
    if (estado === "close") await db.from("wa_connections").update({ status: "disconnected", updated_at: new Date().toISOString() }).eq("id", c.id)
    return { ...c, status: estado === "close" ? "disconnected" : c.status, servidor: estado === "indisponivel" ? "fora" : "ok", nome: eu?.nome || "", foto: eu?.foto || "", sync: andamentoDe(session), conversas: count || 0, ultima: ult?.[0]?.last_message_at || null }
  }))
  return NextResponse.json({ connections, limit: await waLimitFor(user.id, user.email), habilitado: !!envEvolution() })
}

// canal QR — SEMPRE via a Evolution API gerenciada pelo admin (env). O usuário só escaneia o QR.
export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const db = createAdminClient()
  const evo: EvoCreds | null = envEvolution()
  if (!evo) return NextResponse.json({ error: "A conexão por QR Code ainda não foi habilitada pelo administrador.", code: "NO_MANAGED" }, { status: 400 })

  const body = await req.json().catch(() => ({}))
  const label: string = String(body?.label || "").trim().slice(0, 60)
  // com o telefone, o WhatsApp dá um código de oito letras no lugar da câmera
  let numero = String(body?.numero || "").replace(/\D/g, "")
  if (numero.length === 10 || numero.length === 11) numero = `55${numero}`
  if (body?.numero !== undefined && (numero.length < 11 || numero.length > 15)) return NextResponse.json({ error: "Informe o número com DDD. Ex.: 48 99999-0000" }, { status: 400 })

  // Códigos que ninguém leu não ocupam vaga: são descartados antes de contar.
  const { data: existing } = await db.from("wa_connections").select("id,status,session").eq("user_id", user.id)
  const religar = (existing || []).find((c) => c.id === body?.id && c.status !== "connected")
  for (const c of (existing || []).filter((c) => c.status === "pending" || c.id === religar?.id)) {
    const s = sessaoDe(c)
    if (s) await deleteInstance(s.creds, s.instance)
    if (c.id !== religar?.id) await db.from("wa_connections").delete().eq("id", c.id).eq("user_id", user.id)
  }
  const active = (existing || []).filter((c) => c.status === "connected")
  const limit = await waLimitFor(user.id, user.email)
  if (active.length >= limit) {
    return NextResponse.json(
      { error: `Seu plano permite ${limit} número(s) de WhatsApp. Faça upgrade para conectar mais.`, code: "WA_LIMIT", limit },
      { status: 403 },
    )
  }

  const instanceName = `wp_${user.id.slice(0, 8)}_${Date.now().toString(36)}`
  const webhookUrl = urlDoWebhook(instanceName)
  let result: any
  try { result = await createInstance(evo, instanceName, webhookUrl, numero) }
  catch { return NextResponse.json({ error: `O servidor do WhatsApp não respondeu. Tente de novo em instantes.`, code: "GATEWAY_ERROR" }, { status: 400 }) }
  if (!result.ok || !result.qr) return NextResponse.json({ error: result.error || "Não foi possível gerar o QR Code.", code: "GATEWAY_ERROR" }, { status: 400 })

  const dados = { status: "pending", qr_token: instanceName, session: { provider: "evolution", mode: "managed", instance: instanceName } }
  const { data, error } = religar
    ? await db.from("wa_connections").update(dados).eq("id", religar.id).eq("user_id", user.id).select("id,label,channel,status").single()
    : await db.from("wa_connections").insert({ user_id: user.id, label: label || `WhatsApp ${active.length + 1}`, channel: "qr", ...dados }).select("id,label,channel,status").single()
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ connection: data, qr: result.qr, codigo: result.codigo || null, limit })
}

/** Troca o nome do número ou reinicia a ligação com o WhatsApp. */
export async function PATCH(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const b = await req.json().catch(() => ({}))
  const db = createAdminClient()
  const { data: conn } = await db.from("wa_connections").select("id,session").eq("id", String(b.id || "")).eq("user_id", user.id).maybeSingle()
  if (!conn) return NextResponse.json({ error: "Conexão não encontrada." }, { status: 404 })
  if (b.acao === "reiniciar") {
    const s = sessaoDe(conn)
    return s && (await reiniciarInstancia(s.creds, s.instance)) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "O servidor do WhatsApp não aceitou reiniciar agora." }, { status: 502 })
  }
  const label = String(b.label || "").trim().slice(0, 60)
  if (!label) return NextResponse.json({ error: "Escreva um nome." }, { status: 400 })
  await db.from("wa_connections").update({ label }).eq("id", conn.id)
  return NextResponse.json({ ok: true, label })
}

/** Desconecta o aparelho. Com ?manter=1 o cartão fica, para ligar de novo depois. */
export async function DELETE(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const q = new URL(req.url).searchParams, id = q.get("id") || ""
  const db = createAdminClient()
  const { data: conn } = await db.from("wa_connections").select("id,session").eq("id", id).eq("user_id", user.id).maybeSingle()
  if (!conn) return NextResponse.json({ error: "Conexão não encontrada." }, { status: 404 })
  const s = sessaoDe(conn)
  if (s) await deleteInstance(s.creds, s.instance)
  const { error } = q.get("manter")
    ? await db.from("wa_connections").update({ status: "disconnected", session: { aparelho: conn.session?.aparelho }, updated_at: new Date().toISOString() }).eq("id", id)
    : await db.from("wa_connections").delete().eq("id", id).eq("user_id", user.id)
  return error ? NextResponse.json({ error: "Não foi possível desconectar." }, { status: 400 }) : NextResponse.json({ ok: true })
}
