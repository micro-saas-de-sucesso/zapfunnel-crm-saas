import { after, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { aoReceber, aoReceberGrupo, sessaoDe } from "@/lib/motor"
import { gravar } from "@/lib/receber"
import { digitos, ehGrupo, extraDe, juntar, pessoaDe, semMarca, separar, statusDe, textoDe } from "@/lib/wa-contatos"
import { conferirRecibos } from "@/lib/aparelho"
import { codigoConfere } from "@/lib/wa-webhook"

export const dynamic = "force-dynamic"
export const maxDuration = 60

const lista = (d: any): any[] => (Array.isArray(d) ? d : [d]).filter(Boolean)
const FORA = /@(broadcast|newsletter)$/

/** Põe, troca ou tira a reação de alguém numa mensagem. */
async function reagir(db: any, dono: string, id: string, de: string, emoji: string) {
  const { data } = await db.from("messages").select("id,body").eq("user_id", dono).eq("wa_message_id", id).eq("deleted", false).limit(1)
  if (!data?.[0]) return
  const { texto, extra } = separar(data[0].body), r = (extra.r || []).filter((x) => x.de !== de)
  if (emoji) r.push({ e: emoji.slice(0, 16), de })
  await db.from("messages").update({ body: juntar(texto, { ...extra, r: r.slice(-60) }) }).eq("id", data[0].id)
}

/** Ligação recebida no celular: entra na conversa como registro. Atender é no aparelho. */
async function ligacao(db: any, dono: string, connId: string, c: any) {
  const de = String(c?.from || c?.chatId || ""), id = c?.id ? `call_${c.id}` : ""
  if (!id || !de || c.isGroup || FORA.test(de) || ehGrupo(de)) return
  const tipo = c.isVideo ? "de vídeo" : "de voz"
  if (c.status === "offer") await gravar(db, dono, connId, { key: { remoteJid: de, id }, nome: "", texto: `[ligação] ${tipo}`, extra: {}, em: new Date(), saida: false })
  else if (c.status === "timeout" || c.status === "reject") {
    const texto = `[ligação] ${tipo} ${c.status === "reject" ? "recusada" : "perdida"}`, { data } = await db.from("messages").update({ body: texto }).eq("user_id", dono).eq("wa_message_id", id).select("conversation_id")
    // a lista mostra o mesmo, se nada chegou depois
    if (data?.[0]) await db.from("conversations").update({ last_message: texto }).eq("id", data[0].conversation_id).eq("user_id", dono).eq("last_message", `[ligação] ${tipo}`)
  }
}

// Avisos da Evolution. A resposta sai logo; fluxos, automações e IA continuam depois dela.
export async function POST(req: Request) {
  const payload: any = await req.json().catch(() => null)
  const instancia = String(payload?.instance || "")
  if (!payload?.event || !instancia) return NextResponse.json({ ok: true })
  if (!codigoConfere(instancia, new URL(req.url).searchParams.get("c"))) return NextResponse.json({ error: "forbidden" }, { status: 403 })
  const db = createAdminClient()
  const { data: conn } = await db.from("wa_connections").select("id,user_id,status").eq("qr_token", instancia).maybeSingle()
  if (!conn) return NextResponse.json({ ok: true })
  const evt = String(payload.event).toLowerCase().replace(/[.-]/g, "_")

  try {
    if (evt === "messages_upsert") {
      for (const m of lista(payload.data)) {
        const jid = String(m?.key?.remoteJid || "")
        if (!jid || FORA.test(jid)) continue
        const reacao = m.message?.reactionMessage
        if (reacao?.key?.id) { await reagir(db, conn.user_id, String(reacao.key.id), m.key.fromMe ? "eu" : digitos(String(m.key.participant || jid).split("@")[0]), String(reacao.text || "")); continue }
        const texto = textoDe(m).slice(0, 4000)
        if (!texto) continue
        const ts = Number(m.messageTimestamp) * 1000, em = new Date(ts > 0 && ts <= Date.now() + 60000 ? ts : Date.now())
        const chegou = { key: m.key, nome: m.key.fromMe ? "" : m.pushName || "", texto, extra: extraDe(m), em, saida: !!m.key.fromMe }
        if (m.key.fromMe) {
          // enviada pelo celular: entra no histórico. A espera evita repetir a que saiu daqui e ainda está sendo gravada.
          after(async () => { await new Promise((ok) => setTimeout(ok, 6000)); const r = await gravar(db, conn.user_id, conn.id, chegou)
            // o recibo pode ter chegado nesses segundos, antes de a mensagem existir aqui
            const s = r ? sessaoDe((await db.from("wa_connections").select("session").eq("id", conn.id).maybeSingle()).data) : null
            if (r && s) await conferirRecibos(db, conn.user_id, r.alvo.convId, jid, s, true) })
          continue
        }
        const r = await gravar(db, conn.user_id, conn.id, chegou)
        // o robô não responde ao que ficou parado enquanto o número estava fora do ar
        if (r && ehGrupo(jid) && Date.now() - em.getTime() < 10 * 60000) after(() => aoReceberGrupo(db, r.alvo, semMarca(texto), chegou.extra.n || "").catch((e) => console.error("motor", e?.message)))
        else if (r && Date.now() - em.getTime() < 10 * 60000) after(() => aoReceber(db, r.alvo, semMarca(texto), r.novo).catch((e) => console.error("motor", e?.message)))
      }
    } else if (evt === "messages_update") {
      for (const u of lista(payload.data)) {
        const id = u?.keyId || u?.key?.id
        const status = statusDe(u?.update?.status ?? u?.status)
        if (!id || !status || status === "sent") continue
        const antes = status === "read" ? ["sent", "delivered"] : ["sent"] // nunca volta de lida para entregue
        await db.from("messages").update({ status }).eq("wa_message_id", id).eq("user_id", conn.user_id).in("status", antes)
        await db.from("broadcast_recipients").update({ status }).eq("wa_message_id", id).eq("user_id", conn.user_id).in("status", antes)
      }
    } else if (evt === "presence_update") {
      const jid = String(payload?.data?.id || payload?.data?.remoteJid || "")
      const digitando = Object.values(payload?.data?.presences || {}).some((p: any) => ["composing", "recording"].includes(p?.lastKnownPresence))
      if (jid && !FORA.test(jid)) {
        const { wa } = pessoaDe({ remoteJid: jid })
        const { data } = await db.from("contacts").select("id").eq("user_id", conn.user_id).or(`wa_id.eq."${wa}",phone.eq."${wa}"`).limit(1)
        const c = data?.[0]
        if (c) await db.from("conversations").update({ typing_until: new Date(digitando ? Date.now() + 8000 : 0).toISOString() }).eq("user_id", conn.user_id).eq("contact_id", c.id)
      }
    } else if (evt === "messages_edited") {
      for (const d of lista(payload.data)) {
        const id = d?.key?.id, novo = d?.editedMessage ? textoDe({ message: d.editedMessage }).slice(0, 4000) : ""
        const { data: antes } = id && novo ? await db.from("messages").select("id,body").eq("wa_message_id", id).eq("user_id", conn.user_id).eq("deleted", false).limit(1) : { data: null }
        if (antes?.[0]) await db.from("messages").update({ body: juntar(novo, separar(antes[0].body).extra), edited_at: new Date().toISOString() }).eq("id", antes[0].id)
      }
    } else if (evt === "call") {
      for (const c of lista(payload.data)) await ligacao(db, conn.user_id, conn.id, c)
    } else if (evt === "messages_delete") {
      for (const d of lista(payload.data)) {
        const id = d?.key?.id || d?.id
        if (id) await db.from("messages").update({ deleted: true, body: "" }).eq("wa_message_id", id).eq("user_id", conn.user_id)
      }
    } else if (evt === "connection_update") {
      const estado = payload?.data?.state
      if (estado === "close" && conn.status === "connected") await db.from("wa_connections").update({ status: "disconnected", updated_at: new Date().toISOString() }).eq("id", conn.id)
      if (estado === "open" && conn.status === "disconnected") await db.from("wa_connections").update({ status: "connected", updated_at: new Date().toISOString() }).eq("id", conn.id)
    }
  } catch (e: any) { console.error("webhook wa", evt, e?.message) }
  return NextResponse.json({ received: true })
}
