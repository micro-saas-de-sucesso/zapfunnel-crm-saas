// Traz para o ZapFunnel o que está no aparelho: contatos, conversas, mensagens e fotos.
// Trabalha em fatias curtas. O andamento fica em wa_connections.session.sync, então a tela
// e o relógio podem continuar de onde a fatia anterior parou.
import { espelharEstado } from "@/lib/aparelho"
import { aparelhoDe, connectionState, evoFoto, evoGrupos, findChats, findContacts, findMessages, type EvoConversa, type EvoMensagem } from "@/lib/evolution"
import { digitos, ehGrupo, ehLid, fotoVencida, garantirContato, juntar, pessoaDe, separar, semNome, variantes, type Contato } from "@/lib/wa-contatos"
import { sessaoDe, type Sessao } from "@/lib/motor"

type Db = any
const MAX_CONVERSAS = 300, POR_CONVERSA = 150, JUNTAS = 4

export type Andamento = {
  estado: "andando" | "pronto"; feitas: number; total: number; mensagens: number; conversas: number; fim?: string
}
type Guardado = Andamento & { trava?: string; prontas?: string[]; vistas?: Record<string, number>; contagem?: number; arquivou?: boolean; erroEm?: string; versao?: number; complemento?: boolean }
// sobe quando a leitura das mensagens melhora: na próxima vez tudo é relido uma vez
const VERSAO = 3

export const andamentoDe = (session: any): Andamento | null => {
  const s: Guardado | undefined = session?.sync
  return s ? { estado: s.estado, feitas: s.feitas, total: s.total, mensagens: s.mensagens, conversas: s.conversas, fim: s.fim } : null
}

async function paginas(db: Db, tabela: string, colunas: string, userId: string): Promise<any[]> {
  const tudo: any[] = []
  for (let de = 0; de < 30000; de += 1000) {
    const { data, error } = await db.from(tabela).select(colunas).eq("user_id", userId).order("id").range(de, de + 999)
    if (error) throw new Error(error.message)
    tudo.push(...(data || []))
    if ((data?.length || 0) < 1000) break
  }
  return tudo
}

/** A agenda do aparelho. Quem só tem código "@lid" entra quando houver conversa. */
async function trazerContatos(db: Db, userId: string, s: Sessao): Promise<Map<string, string>> {
  const [agenda, existentes] = await Promise.all([findContacts(s.creds, s.instance), paginas(db, "contacts", "id,wa_id,name,phone,avatar_url", userId) as Promise<Contato[]>])
  const porNumero = new Map<string, Contato>()
  for (const c of existentes) for (const n of [...variantes(c.phone), ...(ehLid(c.wa_id) ? [] : variantes(c.wa_id))]) porNumero.set(n, c)
  const nomes = new Map<string, string>(), novos = new Map<string, any>(), mudados = new Map<string, any>()
  for (const c of agenda) {
    if (!semNome(c.nome)) nomes.set(c.jid, c.nome)
    if (ehLid(c.jid)) continue
    const n = digitos(c.jid.split("@")[0].split(":")[0]), foto = c.foto && !fotoVencida(c.foto) ? c.foto : null
    const ja = variantes(n).map((v) => porNumero.get(v)).find(Boolean)
    if (!ja) { if (n.length >= 8 && n.length <= 15) novos.set(n, { user_id: userId, wa_id: n, phone: n, name: semNome(c.nome) ? n : c.nome.slice(0, 120), avatar_url: foto }); continue }
    const nome = semNome(ja.name) && !semNome(c.nome) ? c.nome.slice(0, 120) : ja.name
    const avatar = foto && (!ja.avatar_url || fotoVencida(ja.avatar_url)) ? foto : ja.avatar_url
    if (nome !== ja.name || avatar !== ja.avatar_url) mudados.set(ja.id, { user_id: userId, wa_id: ja.wa_id, phone: ja.phone, name: nome, avatar_url: avatar })
  }
  for (const lote of [[...novos.values()], [...mudados.values()]]) for (let i = 0; i < lote.length; i += 500) {
    const { error } = await db.from("contacts").upsert(lote.slice(i, i + 500), { onConflict: "user_id,wa_id" })
    if (error) console.error("sync contatos", error.message)
  }
  return nomes
}

/** O que já estava gravado sem quem falou, citação, duração ou com a marca antiga. */
const completa = (m: EvoMensagem, v: any) => !v.deleted && !v.edited_at && !Object.keys(separar(v.body).extra).length && juntar(m.texto, m.extra) !== v.body
/** Grava só o que falta e acerta a hora e o recibo do que já estava lá. */
export async function gravarMensagens(db: Db, userId: string, convId: string, msgs: EvoMensagem[]): Promise<number> {
  const unicas = [...new Map(msgs.map((m) => [m.id, m])).values()]
  if (!unicas.length) return 0
  const ja = new Map<string, any>()
  for (let i = 0; i < unicas.length; i += 75) {
    const { data, error } = await db.from("messages").select("id,wa_message_id,created_at,status,body,edited_at,deleted").eq("user_id", userId).in("wa_message_id", unicas.slice(i, i + 75).map((m) => m.id))
    if (error) throw new Error(error.message)
    for (const m of data || []) ja.set(m.wa_message_id, m)
  }
  const faltam = unicas.filter((m) => !ja.has(m.id))
  if (faltam.length) {
    const { error } = await db.from("messages").insert(faltam.map((m) => ({ user_id: userId, conversation_id: convId, direction: m.saida ? "out" : "in", body: juntar(m.texto, m.extra), wa_message_id: m.id, status: m.status, created_at: m.em })))
    if (error) throw new Error(error.message)
  }
  const ordem = ["failed", "sent", "delivered", "read"]
  const acertar = unicas.map((m) => ({ m, v: ja.get(m.id) })).filter(({ m, v }) => v && (Math.abs(new Date(v.created_at).getTime() - new Date(m.em!).getTime()) > 90000 || (m.saida && ordem.indexOf(m.status) > ordem.indexOf(v.status)) || completa(m, v)))
  for (let i = 0; i < acertar.length; i += 10) await Promise.all(acertar.slice(i, i + 10).map(({ m, v }) =>
    db.from("messages").update({ created_at: m.em, ...(m.saida && ordem.indexOf(m.status) > ordem.indexOf(v.status) ? { status: m.status } : {}), ...(completa(m, v) ? { body: juntar(m.texto, m.extra) } : {}) }).eq("id", v.id)))
  return faltam.length
}

/** Na lista, mensagem de grupo mostra quem falou. */
export const resumoDaMensagem = (texto: string, quem?: string) => (quem ? `${quem.split(" ")[0]}: ${texto}` : texto)

async function trazerConversa(db: Db, userId: string, connId: string, s: Sessao, ch: EvoConversa, nomes: Map<string, string>, vista?: number): Promise<{ total: number; novas: number } | null> {
  const hist = await findMessages(s.creds, s.instance, ch.jid, 1, POR_CONVERSA, nomes)
  if (!hist) return null
  if (hist.total === vista) return { total: hist.total, novas: 0 }
  const msgs = hist.mensagens.sort((a, b) => a.em!.localeCompare(b.em!)), ultima = msgs.at(-1)
  if (!ultima) return { total: hist.total, novas: 0 } // só avisos internos, sem mensagem de verdade
  const alt = msgs.map((m) => pessoaDe(m.key)).find((p) => p.phone)
  const wa = pessoaDe({ remoteJid: ch.jid, remoteJidAlt: ehLid(ch.jid) && alt?.phone ? `${alt.phone}@s.whatsapp.net` : "" })
  const g = await garantirContato(db, userId, { ...wa, nome: nomes.get(ch.jid) || (ehGrupo(ch.jid) ? "" : ch.nome), foto: ch.foto && !fotoVencida(ch.foto) ? ch.foto : undefined })
  if (!g) return null
  if (!g.contato.avatar_url || fotoVencida(g.contato.avatar_url)) {
    const foto = await evoFoto(s.creds, s.instance, ch.jid)
    if (foto !== null && foto !== g.contato.avatar_url) await db.from("contacts").update({ avatar_url: foto }).eq("id", g.contato.id)
  }
  const { data: antes, error } = await db.from("conversations").select("id,status,last_message_at,connection_id").eq("user_id", userId).eq("contact_id", g.contato.id).order("last_message_at", { ascending: false }).limit(1)
  if (error) return null
  const conv = antes?.[0], resumo = { last_message: resumoDaMensagem(ultima.texto, ultima.extra.n), last_message_at: ultima.em, connection_id: connId }
  let convId = conv?.id
  if (conv) {
    const maisNova = !conv.last_message_at || new Date(ultima.em!) > new Date(conv.last_message_at)
    // conversa arquivada pela pessoa só volta com mensagem nova; a que veio de outra conexão volta agora
    await db.from("conversations").update({ ...resumo, ...(conv.connection_id !== connId || maisNova ? { status: "open" } : {}) }).eq("id", conv.id)
  } else {
    const { data } = await db.from("conversations").insert({ user_id: userId, contact_id: g.contato.id, ...resumo, unread: ultima.saida ? 0 : ch.naoLidas, status: "open" }).select("id").single()
    convId = data?.id
  }
  if (!convId) return null
  const novas = await gravarMensagens(db, userId, convId, msgs)
  // cópias sem identificação deixadas pela sincronização antiga
  const { data: soltas } = await db.from("messages").select("id,body").eq("conversation_id", convId).eq("status", "delivered").is("wa_message_id", null).limit(200)
  const textos = new Set(msgs.flatMap((m) => [m.texto, m.texto.replace(/^\[[^\]]+\] ?/, "")])), fora = (soltas || []).filter((m: any) => textos.has(m.body)).map((m: any) => m.id)
  if (fora.length) await db.from("messages").delete().in("id", fora)
  return { total: hist.total, novas }
}

/** O que não está mais no aparelho sai da lista principal, sem ser apagado. */
async function arquivarAntigas(db: Db, userId: string, connId: string, conectadoEm: string) {
  // conversa do Telegram e do Instagram também não tem número, mas não é antiga
  const { data: outras } = await db.from("contacts").select("id").eq("user_id", userId).or("wa_id.like.%@telegram,wa_id.like.%@instagram").limit(1000)
  let q = db.from("conversations").update({ status: "archived", unread: 0 }).eq("user_id", userId).neq("status", "archived").is("connection_id", null).lt("last_message_at", conectadoEm)
  if (outras?.length) q = q.not("contact_id", "in", `(${outras.map((c: any) => c.id).join(",")})`)
  await q
  // criadas pela sincronização antiga, sem nenhuma mensagem dentro
  await db.from("conversations").update({ status: "archived", unread: 0 }).eq("user_id", userId).neq("status", "archived").eq("connection_id", connId).eq("last_message", "")
}

/** Uma fatia do trabalho. Devolve nulo quando outra fatia já está rodando. */
export async function sincronizar(db: Db, conn: { id: string; user_id: string }, prazoMs = 8000): Promise<Andamento | null> {
  const fim = Date.now() + prazoMs
  const { data: linha } = await db.from("wa_connections").select("id,user_id,status,qr_token,session,connected_at,updated_at").eq("id", conn.id).eq("user_id", conn.user_id).maybeSingle()
  const s = sessaoDe(linha)
  if (!linha || !s) return null
  const g: Guardado = linha.session.sync || {}
  if (g.trava && new Date(g.trava).getTime() > Date.now()) return null
  const guardar = async (sync: Guardado, so?: string) => {
    let q = db.from("wa_connections").update({ session: { ...linha.session, sync }, updated_at: new Date().toISOString() }).eq("id", linha.id).eq("qr_token", linha.qr_token)
    if (so) q = q.eq("updated_at", so)
    return ((await q.select("id")).data || []).length > 0
  }
  const nova = g.estado !== "andando", antiga = (g.versao || 1) < VERSAO
  const prontas = new Set(nova ? [] : g.prontas || []), vistas: Record<string, number> = antiga ? {} : g.vistas || {}
  const estado: Guardado = { ...g, versao: VERSAO, estado: "andando", feitas: prontas.size, total: nova ? 0 : g.total, mensagens: nova ? 0 : g.mensagens || 0, conversas: nova ? 0 : g.conversas || 0, prontas: [...prontas] }
  if (!(await guardar({ ...estado, trava: new Date(fim + 25000).toISOString() }, linha.updated_at))) return null
  try {
    const [chats, aparelho] = await Promise.all([findChats(s.creds, s.instance), nova ? aparelhoDe(s.creds, s.instance) : null])
    if (!chats) throw new Error("servidor do WhatsApp não respondeu")
    if (nova) estado.contagem = aparelho?.mensagens || 0
    if (aparelho) linha.session = { ...linha.session, aparelho: { nome: aparelho.nome, foto: aparelho.foto, em: new Date().toISOString() } }
    if (nova && aparelho?.phone) await db.from("wa_connections").update({ phone: aparelho.phone }).eq("id", linha.id)
    const nomes = nova ? await trazerContatos(db, linha.user_id, s) : new Map<string, string>()
    if (!nova) for (const c of await findContacts(s.creds, s.instance)) if (!semNome(c.nome)) nomes.set(c.jid, c.nome)
    if (chats.some((c) => ehGrupo(c.jid))) for (const gr of await evoGrupos(s.creds, s.instance)) if (gr.nome) nomes.set(gr.jid, gr.nome)
    const comMensagem = chats.filter((c) => c.ultima).slice(0, MAX_CONVERSAS), fila = comMensagem.filter((c) => !prontas.has(c.jid))
    estado.total = comMensagem.length
    for (let i = 0; i < fila.length && Date.now() < fim; i += JUNTAS) {
      await Promise.all(fila.slice(i, i + JUNTAS).map(async (c) => {
        const r = await trazerConversa(db, linha.user_id, linha.id, s, c, nomes, vistas[c.jid]).catch((e) => { console.error("sync conversa", e?.message); return null })
        prontas.add(c.jid) // com erro também passa: a próxima rodada tenta de novo
        if (r) { vistas[c.jid] = r.total; estado.mensagens += r.novas; if (r.total) estado.conversas++ }
      }))
    }
    estado.feitas = Math.min(prontas.size, estado.total)
    const acabou = comMensagem.every((c) => prontas.has(c.jid))
    if (acabou && comMensagem.length && !g.arquivou) { await arquivarAntigas(db, linha.user_id, linha.id, linha.connected_at || new Date().toISOString()); estado.arquivou = true }
    const espelhou = acabou && (await espelharEstado(db, linha.user_id, s).catch((e) => { console.error("sync estado", e?.message); return false }))
    // com o complemento do servidor os recibos antigos passam a vir: a próxima rodada relê tudo, uma vez só
    const reler = espelhou && !g.complemento
    const fica: Guardado = { ...estado, estado: acabou ? "pronto" : "andando", prontas: acabou ? [] : [...prontas], vistas: reler ? {} : vistas, ...(reler ? { complemento: true } : {}), trava: undefined, erroEm: undefined, ...(acabou ? { fim: reler ? undefined : new Date().toISOString() } : {}) }
    await guardar(fica)
    return andamentoDe({ sync: fica })
  } catch (e: any) {
    console.error("sync", e?.message)
    // número que não existe mais no servidor aparece como desconectado, em vez de ser tentado para sempre
    if ((await connectionState(s.creds, s.instance)) === "close") await db.from("wa_connections").update({ status: "disconnected" }).eq("id", linha.id).eq("qr_token", linha.qr_token)
    await guardar({ ...g, erroEm: new Date().toISOString(), estado: g.estado || "pronto", feitas: g.feitas || 0, total: g.total || 0, mensagens: g.mensagens || 0, conversas: g.conversas || 0, trava: undefined })
    throw e
  }
}

/** Pelo relógio: termina o que parou no meio, acompanha quem acabou de conectar e confere os demais a cada 6 horas. */
export async function sincronizarPendentes(db: Db, prazoMs: number): Promise<number> {
  const fim = Date.now() + prazoMs
  let n = 0
  const { data } = await db.from("wa_connections").select("id,user_id,session,connected_at").eq("status", "connected").order("connected_at", { ascending: false }).limit(300)
  for (const c of data || []) {
    if (n >= 3 || fim - Date.now() < 4000) break
    const g: Guardado | undefined = c.session?.sync, ha = (iso?: string | null) => (iso ? (Date.now() - new Date(iso).getTime()) / 60000 : Infinity)
    const recente = ha(c.connected_at) < 20 && ha(g?.fim) > 2
    if (!sessaoDe(c) || ha(g?.erroEm) < 15 || (g?.estado !== "andando" && !recente && ha(g?.fim) < 360 && (g?.versao || 1) >= VERSAO)) continue
    try { if (await sincronizar(db, c, Math.min(12000, fim - Date.now() - 2000))) n++ } catch { /* tenta no próximo minuto */ }
  }
  return n
}
