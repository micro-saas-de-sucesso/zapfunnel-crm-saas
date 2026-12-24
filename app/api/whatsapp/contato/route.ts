import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"
import { sessaoAtiva } from "@/lib/motor"
import { evoPerfil } from "@/lib/evolution"
import { bloqueadosDe } from "@/lib/aparelho"
import { canalDe, ehGrupo } from "@/lib/wa-contatos"

export const dynamic = "force-dynamic"
export const maxDuration = 30

/** Tudo o que se sabe da pessoa: o perfil no WhatsApp e o que já aconteceu na conversa. */
export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const id = new URL(req.url).searchParams.get("id") || "", db = createAdminClient()
  const { data: c } = /^[0-9a-f-]{36}$/i.test(id) ? await db.from("contacts").select("id,wa_id,phone,avatar_url,created_at,conversations(id,connection_id,created_at)").eq("id", id).eq("user_id", user.id).maybeSingle() : { data: null }
  if (!c) return NextResponse.json({ error: "Contato não encontrado." }, { status: 404 })
  const convs = (c.conversations || []) as any[], ids = convs.map((x) => x.id), grupo = ehGrupo(c.wa_id)
  const contar = async (dir?: string) => (ids.length ? (await (dir ? db.from("messages").select("id", { count: "exact", head: true }).in("conversation_id", ids).eq("direction", dir) : db.from("messages").select("id", { count: "exact", head: true }).in("conversation_id", ids))).count || 0 : 0)
  const ponta = async (cresce: boolean, dir?: string) => {
    if (!ids.length) return null
    let q = db.from("messages").select("created_at").in("conversation_id", ids)
    if (dir) q = q.eq("direction", dir)
    return (await q.order("created_at", { ascending: cresce }).limit(1)).data?.[0]?.created_at || null
  }
  const s = grupo || canalDe(c.wa_id) ? null : await sessaoAtiva(db, user.id, convs[0]?.connection_id)
  const [perfil, recebidas, enviadas, primeira, ultimaDela, bloqueados, { data: envios }, { data: recentes }] = await Promise.all([
    s ? evoPerfil(s.creds, s.instance, c.wa_id || c.phone) : null, contar("in"), contar("out"), ponta(true), ponta(false, "in"), bloqueadosDe(user.id),
    db.from("broadcast_recipients").select("status,sent_at,broadcast:broadcasts(name)").eq("user_id", user.id).eq("contact_id", c.id).order("sent_at", { ascending: false }).limit(5),
    ids.length ? db.from("messages").select("direction,created_at").in("conversation_id", ids).order("created_at", { ascending: false }).limit(500) : Promise.resolve({ data: [] as any[] }),
  ])
  if (perfil?.foto && perfil.foto !== c.avatar_url) await db.from("contacts").update({ avatar_url: perfil.foto }).eq("id", c.id)
  // quanto a pessoa costuma demorar para responder, pela mediana das últimas mensagens
  let nossa = 0
  const esperas: number[] = []
  for (const m of [...(recentes || [])].reverse()) { const t = +new Date(m.created_at); if (m.direction === "out") nossa ||= t; else if (nossa) { if (t - nossa < 3 * 86400000) esperas.push(t - nossa); nossa = 0 } }
  esperas.sort((a, b) => a - b)
  return NextResponse.json({
    perfil, bloqueado: bloqueados.has(c.id), recebidas, enviadas, primeira, ultima_dela: ultimaDela, criado: c.created_at,
    responde_min: esperas.length > 2 ? Math.round(esperas[Math.floor(esperas.length / 2)] / 60000) : null,
    campanhas: (envios || []).map((e: any) => ({ nome: e.broadcast?.name || "Campanha", status: e.status, em: e.sent_at })),
  })
}
