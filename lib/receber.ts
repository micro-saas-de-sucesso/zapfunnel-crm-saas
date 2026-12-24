import { sessaoDe, type Alvo } from "@/lib/motor"
import { evoGrupo } from "@/lib/evolution"
import { resumoDaMensagem } from "@/lib/wa-sync"
import { ehGrupo, garantirContato, juntar, pessoaDe, type Extra } from "@/lib/wa-contatos"
import { prefsDe } from "@/lib/aparelho"
import { getProfileSettings } from "@/lib/integrations"

export type Chegou = { key: any; pessoa?: { wa: string; phone: string | null }; foto?: string; status?: string; nome: string; texto: string; extra: Extra; em: Date; saida: boolean }
/** Grava o que chegou, de qualquer canal: contato, conversa e mensagem. Nulo quando já estava aqui. */
export async function gravar(db: any, dono: string, connId: string | null, m: Chegou): Promise<{ alvo: Alvo; novo: boolean } | null> {
  const waMsgId = m.key?.id || null
  if (waMsgId) {
    const { data: ja } = await db.from("messages").select("id").eq("user_id", dono).eq("wa_message_id", waMsgId).limit(1)
    if (ja?.length) return null // a Evolution reenvia o mesmo aviso quando a resposta demora
  }
  const pessoa = m.pessoa || pessoaDe(m.key), grupo = ehGrupo(pessoa.wa)
  let foto: string | undefined = m.foto
  if (grupo) {
    // o aviso só traz o código do grupo: o nome é pedido uma vez, quando ele ainda não está aqui
    const { data: ja } = await db.from("contacts").select("id").eq("user_id", dono).eq("wa_id", pessoa.wa).maybeSingle()
    const s = ja ? null : sessaoDe((await db.from("wa_connections").select("session").eq("id", connId).maybeSingle()).data), info = s ? await evoGrupo(s.creds, s.instance, pessoa.wa) : null
    m.nome = info?.nome || ""; foto = info?.foto || undefined
  }
  const g = await garantirContato(db, dono, { ...pessoa, nome: m.nome, foto })
  if (!g) return null
  const { data: conv } = await db.from("conversations").select("id,unread,last_message_at,status").eq("user_id", dono).eq("contact_id", g.contato.id).order("last_message_at", { ascending: false }).limit(1).maybeSingle()
  const em = m.em.toISOString()
  // mensagem antiga, entregue depois de uma reconexão, não passa na frente da mais nova
  const atrasada = !!conv?.last_message_at && new Date(conv.last_message_at) > m.em
  // grupo arquivado de propósito continua arquivado, como no WhatsApp; cliente volta para a lista, a não ser que a pessoa prefira o contrário
  const fica = conv?.status === "archived" && !!(await prefsDe(dono))[conv.id]?.arq && (grupo || !!(await getProfileSettings(dono)).settings.manter_arquivadas)
  const dados = { connection_id: connId, status: fica ? "archived" : "open", unread: m.saida ? (atrasada ? conv?.unread || 0 : 0) : (conv?.unread || 0) + 1, ...(atrasada ? {} : { last_message: resumoDaMensagem(m.texto, m.extra.n), last_message_at: em }) }
  let convId = conv?.id
  if (conv) await db.from("conversations").update(dados).eq("id", convId)
  else convId = (await db.from("conversations").insert({ user_id: dono, contact_id: g.contato.id, ...dados }).select("id").single()).data?.id
  if (!convId) return null
  const { error } = await db.from("messages").insert({ user_id: dono, conversation_id: convId, direction: m.saida ? "out" : "in", body: juntar(m.texto, m.extra), wa_message_id: waMsgId, status: m.status || (m.saida ? "sent" : "delivered"), created_at: em })
  if (error) { console.error("webhook mensagem", error.message); return null }
  return { alvo: { userId: dono, contactId: g.contato.id, convId }, novo: g.novo }
}
