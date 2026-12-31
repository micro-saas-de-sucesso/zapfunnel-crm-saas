// O que acompanha o aparelho além das mensagens: recibos, arquivadas, bloqueados, fotos e o perfil de quem usa.
import { aparelhoDe, evoEstado, evoFoto, evoGrupos, findMessages, type Grupo } from "@/lib/evolution"
import { canalDe, ehGrupo, ehLid, fotoVencida, garantirContato, variantes } from "@/lib/wa-contatos"
import { getProfileSettings, saveProfileSettings } from "@/lib/integrations"
import { sessaoAtiva, sessaoDe, type Sessao } from "@/lib/motor"

import { arrumarContatos, type Feito } from "@/lib/unir"

type Db = any
/** Fixar, silenciar, favoritar, limpar e arquivar de propósito ficam nas preferências da conta, por conversa. */
export type Pref = { fixa?: string; muda?: string; favorita?: 1; limpa?: string; arq?: 1; apagada?: string }
export const prefsDe = async (userId: string) => ((await getProfileSettings(userId)).settings.conversas || {}) as Record<string, Pref>
export async function mudarPref(userId: string, id: string, muda: Pref) {
  const todas = await prefsDe(userId), nova = JSON.parse(JSON.stringify({ ...todas[id], ...muda }))
  if (Object.keys(nova).length) todas[id] = nova; else delete todas[id]
  await saveProfileSettings(userId, { conversas: todas })
}

export const bloqueadosDe = async (userId: string) => new Set(((await getProfileSettings(userId)).settings.bloqueados as string[]) || [])
export async function marcarBloqueado(userId: string, contato: string, sim: boolean) {
  const b = await bloqueadosDe(userId)
  if (sim) b.add(contato); else b.delete(contato)
  await saveProfileSettings(userId, { bloqueados: [...b] })
}

// ── Recibos ──────────────────────────────────────────────────────────────────
// O aviso de entrega às vezes chega antes de a mensagem estar gravada aqui. Ao abrir a conversa, o que
// ainda não consta como lido é conferido no aparelho, no máximo uma vez a cada 45 segundos.
const conferidas = new Map<string, number>()
export async function conferirRecibos(db: Db, userId: string, convId: string, wa: string, s: Sessao | null, sempre = false): Promise<number> {
  if (!s || canalDe(wa) || (!sempre && Date.now() - (conferidas.get(convId) || 0) < 45000)) return 0
  conferidas.set(convId, Date.now())
  if (conferidas.size > 2000) conferidas.clear()
  const { data } = await db.from("messages").select("wa_message_id,status").eq("conversation_id", convId).eq("user_id", userId).eq("direction", "out").in("status", ["sent", "delivered"]).not("wa_message_id", "is", null)
    .gte("created_at", new Date(Date.now() - 60 * 86400000).toISOString()).order("created_at", { ascending: false }).limit(60)
  if (!data?.length) return 0
  const r = await findMessages(s.creds, s.instance, wa, 1, 120), la = new Map((r?.mensagens || []).map((m) => [m.id, m.status]))
  let n = 0
  for (const [status, antes] of [["read", ["sent", "delivered"]], ["delivered", ["sent"]]] as const) {
    const ids = data.filter((m: any) => la.get(m.wa_message_id) === status && (antes as readonly string[]).includes(m.status)).map((m: any) => m.wa_message_id)
    if (!ids.length) continue
    await db.from("messages").update({ status }).eq("user_id", userId).in("wa_message_id", ids).in("status", antes)
    n += ids.length
  }
  return n
}

// ── Arquivadas e bloqueados do celular ───────────────────────────────────────
/** Espelha só o que mudou no celular desde a última leitura: conversa que voltou à lista aqui não é escondida de novo. */
export async function espelharEstado(db: Db, userId: string, s: Sessao): Promise<boolean> {
  const e = await evoEstado(s.creds, s.instance)
  if (!e) return false
  const idDe = async (jid: string) => {
    const n = jid.split("@")[0].split(":")[0], chaves = ehGrupo(jid) || ehLid(jid) ? [jid] : variantes(n)
    const { data } = await db.from("contacts").select("id").eq("user_id", userId).or(chaves.flatMap((c) => [`wa_id.eq."${c}"`, ...(ehGrupo(jid) || ehLid(jid) ? [] : [`phone.eq."${c}"`])]).join(",")).limit(1)
    return data?.[0]?.id as string | undefined
  }
  const { settings } = await getProfileSettings(userId), prefs = (settings.conversas || {}) as Record<string, Pref>, foto = new Map(Object.entries(prefs).map(([k, v]) => [k, JSON.stringify(v)]))
  // primeiro junta quem está repetido: o que vem depois já acha a pessoa certa
  const feito: Feito | null = await arrumarContatos(db, userId, e, prefs).catch((x) => { console.error("arrumar contatos", x?.message); return null })
  if (feito && (feito.unidos || feito.vazios || feito.escondidas || feito.mensagens)) console.log("contatos arrumados", JSON.stringify(feito))
  const antes = new Set((settings.arquivadas_zap as string[]) || [])
  const agora = new Set<string>(), bloqueados: string[] = []
  let grupos: Grupo[] | null = null, criadas = 0
  for (const jid of e.arquivadas.slice(0, 500)) {
    let c = await idDe(jid), conv = c ? (await db.from("conversations").select("id,status").eq("user_id", userId).eq("contact_id", c).order("last_message_at", { ascending: false }).limit(1)).data?.[0] : null
    // arquivada antes de conectar e sem mensagem no servidor: entra vazia, para a lista ficar igual à do celular
    if (!conv && ehGrupo(jid) && criadas++ < 60) {
      grupos ||= await evoGrupos(s.creds, s.instance)
      const g = grupos.find((x) => x.jid === jid)
      if (!g) continue // saiu do grupo
      c = (await garantirContato(db, userId, { wa: jid, nome: g.nome, foto: g.foto || undefined }))?.contato.id
      if (c) conv = (await db.from("conversations").insert({ user_id: userId, contact_id: c, last_message: "", last_message_at: g.criado || new Date().toISOString(), unread: 0, status: "archived" }).select("id,status").single()).data
    }
    if (!conv) continue
    agora.add(conv.id)
    if (!antes.has(conv.id)) { prefs[conv.id] = { ...prefs[conv.id], arq: 1 }; if (conv.status !== "archived") await db.from("conversations").update({ status: "archived" }).eq("id", conv.id).eq("user_id", userId) }
  }
  for (const id of antes) if (!agora.has(id)) { if (prefs[id]) delete prefs[id].arq; await db.from("conversations").update({ status: "open" }).eq("id", id).eq("user_id", userId).eq("status", "archived") }
  // quem está bloqueado e não é contato daqui não vira contato: antes, cada código criava um cadastro sem nome
  const todos = e.bloqueados.slice(0, 500)
  for (let i = 0; i < todos.length; i += 12) for (const c of await Promise.all(todos.slice(i, i + 12).map((jid) => idDe(jid)))) if (c) bloqueados.push(c)
  // a pessoa pode ter fixado ou silenciado uma conversa enquanto isto rodava: só entra o que mudou aqui
  const atuais = await prefsDe(userId)
  for (const id of new Set([...foto.keys(), ...Object.keys(prefs)])) if (JSON.stringify(prefs[id]) !== foto.get(id)) { if (prefs[id]) atuais[id] = foto.has(id) ? { ...atuais[id], ...prefs[id], arq: prefs[id].arq } : { ...prefs[id], ...atuais[id] }; else delete atuais[id] }
  await saveProfileSettings(userId, { conversas: atuais, arquivadas_zap: [...agora], bloqueados: [...new Set(bloqueados)], aparelho_lido: new Date().toISOString() })
  return true
}

/** Pelo relógio: a cada dez minutos confere o que foi arquivado, bloqueado ou apagado no celular. */
export async function espelharPendentes(db: Db, prazoMs: number): Promise<number> {
  const fim = Date.now() + prazoMs
  let n = 0
  const { data } = await db.from("wa_connections").select("id,user_id,session,connected_at").eq("status", "connected").order("connected_at", { ascending: false }).limit(300)
  for (const c of data || []) {
    if (n >= 2 || fim - Date.now() < 12000) break
    const s = sessaoDe(c), lido = (await getProfileSettings(c.user_id)).settings.aparelho_lido as string | undefined
    if (!s || c.session?.sync?.estado === "andando" || (lido && Date.now() - new Date(lido).getTime() < 600000)) continue
    if (await espelharEstado(db, c.user_id, s).catch((e) => { console.error("espelhar", e?.message); return false })) n++
  }
  return n
}

// ── Perfil de quem conectou ──────────────────────────────────────────────────
export type Meu = { nome: string; foto: string; em?: string }
/** Nome e foto do número conectado. Lê de novo quando falta, quando a foto vence e uma vez por dia. */
export async function meuPerfil(db: Db, conn: { id: string; session: any; phone?: string | null }, forcar = false): Promise<Meu> {
  const a: Meu = conn.session?.aparelho || { nome: "", foto: "" }, s = sessaoDe(conn)
  const vale = a.em && Date.now() - new Date(a.em).getTime() < 86400000 && !fotoVencida(a.foto)
  if (!s || (vale && !forcar)) return a
  const ap = await aparelhoDe(s.creds, s.instance)
  if (!ap) return a
  const novo = { nome: ap.nome || a.nome, foto: ap.foto, em: new Date().toISOString() }
  // relê a sessão: a sincronização grava o andamento nela
  const { data } = await db.from("wa_connections").select("session").eq("id", conn.id).maybeSingle()
  await db.from("wa_connections").update({ session: { ...(data?.session || conn.session), aparelho: novo }, ...(ap.phone ? { phone: ap.phone } : {}) }).eq("id", conn.id)
  return novo
}

// ── Fotos ────────────────────────────────────────────────────────────────────
/** Pelo relógio: algumas fotos nunca pedidas por minuto, primeiro de quem tem conversa. Devagar, para o WhatsApp não estranhar. */
export async function fotosPendentes(db: Db, prazoMs: number, porConta = 18): Promise<number> {
  const fim = Date.now() + prazoMs
  let n = 0
  const { data: contas } = await db.from("wa_connections").select("user_id").eq("status", "connected").limit(50)
  for (const userId of [...new Set((contas || []).map((c: any) => c.user_id as string))]) {
    if (fim - Date.now() < 3000) break
    const s = await sessaoAtiva(db, userId as string)
    if (!s) continue
    const { data } = await db.from("contacts").select("id,wa_id,phone,conversations(id)").eq("user_id", userId).is("avatar_url", null).order("updated_at", { ascending: false }).limit(200)
    const fila = (data || []).filter((c: any) => !canalDe(c.wa_id)).sort((a: any, b: any) => (b.conversations?.length || 0) - (a.conversations?.length || 0)).slice(0, porConta)
    for (const c of fila) {
      if (Date.now() > fim - 2000) break
      const foto = await evoFoto(s.creds, s.instance, c.wa_id || c.phone)
      if (foto === null) break // o servidor não respondeu: tenta no próximo minuto
      await db.from("contacts").update({ avatar_url: foto }).eq("id", c.id)
      n++
    }
  }
  return n
}
