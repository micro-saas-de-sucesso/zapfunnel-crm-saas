import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"
import { sessaoAtiva } from "@/lib/motor"
import { evoBloquear, evoTemWhatsApp } from "@/lib/evolution"
import { marcarBloqueado } from "@/lib/aparelho"
import { canalDe, digitos, garantirContato, pessoaDe } from "@/lib/wa-contatos"
import { rateLimit } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"
export const maxDuration = 30

/** Começa uma conversa com um número que ainda não está nos contatos, depois de conferir se ele tem WhatsApp. */
export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  if (!(await rateLimit(`novo:${user.id}`, 40, 3600000)).ok) return NextResponse.json({ error: "Muitos números conferidos. Tente daqui a pouco." }, { status: 429 })
  let n = digitos((await req.json().catch(() => ({}))).numero)
  if (n.length === 10 || n.length === 11) n = `55${n}`
  if (n.length < 11 || n.length > 15) return NextResponse.json({ error: "Informe o número com DDD. Ex.: 48 99999-0000" }, { status: 400 })
  const db = createAdminClient(), s = await sessaoAtiva(db, user.id)
  if (!s) return NextResponse.json({ error: "Nenhum WhatsApp conectado." }, { status: 409 })
  const r = await evoTemWhatsApp(s.creds, s.instance, n)
  if (r && !r.existe) return NextResponse.json({ error: "Este número não tem WhatsApp." }, { status: 404 })
  const p = pessoaDe({ remoteJid: r?.jid || `${n}@s.whatsapp.net` }), g = await garantirContato(db, user.id, { ...p, wa: p.wa || n, phone: p.phone || n })
  return g ? NextResponse.json({ contact_id: g.contato.id }) : NextResponse.json({ error: "Não foi possível abrir a conversa." }, { status: 400 })
}

/** Bloqueia ou libera a pessoa no WhatsApp. */
export async function PATCH(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const { contato, bloquear } = await req.json().catch(() => ({})), db = createAdminClient()
  const { data: c } = await db.from("contacts").select("wa_id,phone").eq("id", String(contato || "")).eq("user_id", user.id).maybeSingle(), s = c ? await sessaoAtiva(db, user.id) : null
  if (canalDe(c?.wa_id)) return NextResponse.json({ error: "Bloqueie esta pessoa no aplicativo de onde ela escreveu." }, { status: 400 })
  if (!c || !s) return NextResponse.json({ error: "Contato não encontrado ou número desconectado." }, { status: 404 })
  if (await evoBloquear(s.creds, s.instance, c.phone || c.wa_id, !!bloquear)) { await marcarBloqueado(user.id, String(contato), !!bloquear); return NextResponse.json({ ok: true, bloqueado: !!bloquear }) }
  return NextResponse.json({ error: "O WhatsApp não aceitou a mudança." }, { status: 409 })
}
