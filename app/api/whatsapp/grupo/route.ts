import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"
import { sessaoAtiva } from "@/lib/motor"
import { evoCriarGrupo, evoGrupo, evoMudarGrupo } from "@/lib/evolution"
import { digitos, ehGrupo, garantirContato, separar, variantes } from "@/lib/wa-contatos"
import { rateLimit } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"
export const maxDuration = 60

const recusa = (error: string, status = 400) => NextResponse.json({ error }, { status })

async function abrir(req: Request, conversa: string) {
  const user = await getUserFromRequest(req)
  if (!user) return null
  const db = createAdminClient()
  const { data: c } = await db.from("conversations").select("id,connection_id,contact_id,contact:contacts(wa_id)").eq("id", conversa).eq("user_id", user.id).maybeSingle()
  const jid = String((c?.contact as any)?.wa_id || "")
  return { user, db, conv: c, jid, s: ehGrupo(jid) ? await sessaoAtiva(db, user.id, c!.connection_id) : null }
}

/** Dados do grupo com o nome de cada participante, quando ele já é conhecido aqui. */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams, x = await abrir(req, p.get("conversa") || "")
  if (!x) return recusa("unauthorized", 401)
  if (!x.s || !x.conv) return recusa("Grupo não encontrado ou número desconectado.", 404)
  const g = await evoGrupo(x.s.creds, x.s.instance, x.jid)
  if (!g) return recusa("O WhatsApp não entregou os dados deste grupo.", 502)
  const nomes = new Map<string, string>()
  const { data: falas } = await x.db.from("messages").select("body").eq("conversation_id", x.conv.id).eq("direction", "in").order("created_at", { ascending: false }).limit(1000)
  for (const m of falas || []) { const e = separar(m.body).extra; if (e.p && e.n && !nomes.has(e.p)) nomes.set(e.p, e.n) }
  const fones = g.participantes.filter((q) => q.fone).slice(0, 400).map((q) => ({ q, v: variantes(q.fone) }))
  for (let i = 0; i < fones.length; i += 60) {
    const { data } = await x.db.from("contacts").select("name,phone").eq("user_id", x.user.id).in("phone", fones.slice(i, i + 60).flatMap((f) => f.v))
    for (const f of fones.slice(i, i + 60)) { const c = (data || []).find((c: any) => f.v.includes(c.phone) && c.name && !/^\d+$/.test(c.name)); if (c) nomes.set(f.q.id, c.name) }
  }
  const { data: conn } = await x.db.from("wa_connections").select("phone").eq("id", x.conv.connection_id).maybeSingle(), meu = variantes(conn?.phone)
  const participantes = g.participantes.map((q) => ({ ...q, nome: nomes.get(q.id) || "", eu: meu.includes(q.fone) })).sort((a, b) => Number(b.eu) - Number(a.eu) || Number(b.admin) - Number(a.admin) || (a.nome || "~").localeCompare(b.nome || "~"))
  return NextResponse.json({ grupo: { ...g, participantes, souAdmin: participantes.some((q) => q.eu && q.admin) } })
}

/** Cria um grupo ou muda um que já existe. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})), acao = String(b.acao || "")
  const user = await getUserFromRequest(req)
  if (!user) return recusa("unauthorized", 401)
  if (!(await rateLimit(`grupo:${user.id}`, 30, 600000)).ok) return recusa("Muitas mudanças seguidas. Espere alguns minutos.", 429)
  const numeros = (Array.isArray(b.numeros) ? b.numeros : []).map(digitos).filter((n: string) => n.length >= 10 && n.length <= 20).slice(0, 50)

  if (acao === "criar") {
    const nome = String(b.nome || "").trim().slice(0, 100)
    if (!nome || !numeros.length) return recusa("Dê um nome e escolha ao menos uma pessoa.")
    const db = createAdminClient(), s = await sessaoAtiva(db, user.id)
    if (!s) return recusa("Nenhum WhatsApp conectado.", 409)
    try {
      const g = await evoCriarGrupo(s.creds, s.instance, nome, numeros), c = await garantirContato(db, user.id, { wa: g.jid, nome: g.nome || nome })
      const { data: conn } = await db.from("wa_connections").select("id").eq("user_id", user.id).eq("status", "connected").order("connected_at", { ascending: false }).limit(1)
      const { data } = c ? await db.from("conversations").insert({ user_id: user.id, contact_id: c.contato.id, connection_id: conn?.[0]?.id, last_message: "", last_message_at: new Date().toISOString(), unread: 0, status: "open" }).select("id").single() : { data: null }
      return data ? NextResponse.json({ id: data.id }) : recusa("O grupo foi criado. Atualize as conversas para vê-lo aqui.", 502)
    } catch (e: any) { return recusa(String(e?.message || "O WhatsApp não criou o grupo.").slice(0, 200), 409) }
  }

  const x = await abrir(req, String(b.conversa || ""))
  if (!x?.s || !x.conv) return recusa("Grupo não encontrado ou número desconectado.", 404)
  const texto = String(b.texto || "").trim(), { creds, instance } = x.s
  try {
    if (acao === "nome") {
      if (!texto) return recusa("Escreva o nome do grupo.")
      await evoMudarGrupo(creds, instance, "POST", "updateGroupSubject", x.jid, { subject: texto.slice(0, 100) })
      await x.db.from("contacts").update({ name: texto.slice(0, 100) }).eq("id", x.conv.contact_id).eq("user_id", user.id)
    } else if (acao === "descricao") await evoMudarGrupo(creds, instance, "POST", "updateGroupDescription", x.jid, { description: texto.slice(0, 500) || " " })
    else if (["add", "remove", "promote", "demote"].includes(acao)) { if (!numeros.length) return recusa("Escolha a pessoa."); await evoMudarGrupo(creds, instance, "POST", "updateParticipant", x.jid, { action: acao, participants: numeros }) }
    else if (acao === "convite") return NextResponse.json({ link: String((await evoMudarGrupo(creds, instance, "GET", "inviteCode", x.jid))?.inviteUrl || "") })
    else if (acao === "sair") { await evoMudarGrupo(creds, instance, "DELETE", "leaveGroup", x.jid); await x.db.from("conversations").update({ status: "archived", unread: 0 }).eq("id", x.conv.id) }
    else return recusa("Ação inválida.")
    return NextResponse.json({ ok: true })
  } catch (e: any) { return recusa(/admin|forbidden|not-authorized/i.test(String(e?.message)) ? "Só um administrador do grupo pode fazer isso." : String(e?.message || "O WhatsApp não aceitou a mudança.").slice(0, 200), 409) }
}
