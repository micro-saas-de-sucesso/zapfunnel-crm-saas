// Uma pessoa, um contato. O WhatsApp entrega a mesma pessoa ora pelo telefone, ora pelo código "@lid", e cada
// caminho criava um cadastro. Aqui os dois viram um só, com tudo o que cada um tinha. Também espelha o que foi
// apagado no celular: a conversa sai da lista daqui e volta sozinha se a pessoa escrever de novo.
import { digitos, ehGrupo, ehLid, nomeProvisorio, semNome, separar, variantes } from "@/lib/wa-contatos"

type Db = any
type Linha = { id: string; wa_id: string; name: string | null; phone: string | null; avatar_url: string | null; tags: string[] | null; notes: string | null; created_at: string }
type Conversa = { id: string; contact_id: string; last_message: string | null; last_message_at: string | null; unread: number; status: string; connection_id: string | null }
export type Prefs = Record<string, any>

/** Quem está nas preferências como apagada continua fora até chegar mensagem mais nova que a exclusão. */
export const apagadaNoCelular = (p: { apagada?: string } | undefined, ultima?: string | null) => !!p?.apagada && (!ultima || new Date(ultima) <= new Date(p.apagada))

const fotoDe = (url?: string | null) => /(\d+_\d+_\d+_n\.\w+)/.exec(String(url || ""))?.[1] || ""
// código antigo gravado sem o "@lid": telefone de verdade tem no máximo 13 dígitos nas nossas bases
const codigoSolto = (c: Linha) => /^\d{14,}$/.test(c.wa_id)

async function tudo(db: Db, tabela: string, colunas: string, userId: string): Promise<any[]> {
  const r: any[] = []
  for (let de = 0; de < 30000; de += 1000) {
    const { data, error } = await db.from(tabela).select(colunas).eq("user_id", userId).order("id").range(de, de + 999)
    if (error) throw new Error(error.message)
    r.push(...(data || []))
    if ((data?.length || 0) < 1000) break
  }
  return r
}
const certo = async (q: PromiseLike<{ error: any }>) => { const { error } = await q; if (error) throw new Error(error.message) }

/** Junta duas conversas da mesma pessoa. Mensagem que está nas duas fica uma vez só. */
async function unirConversas(db: Db, userId: string, fica: Conversa, sai: Conversa, prefs: Prefs) {
  const ids = async (conv: string) => { const r: any[] = []; for (let de = 0; ; de += 1000) { const { data, error } = await db.from("messages").select("id,wa_message_id").eq("conversation_id", conv).eq("user_id", userId).order("id").range(de, de + 999); if (error) throw new Error(error.message); r.push(...(data || [])); if ((data?.length || 0) < 1000) return r } }
  const [a, b] = await Promise.all([ids(fica.id), ids(sai.id)]), ja = new Set(a.map((m) => m.wa_message_id).filter(Boolean)), repetidas = b.filter((m) => m.wa_message_id && ja.has(m.wa_message_id)).map((m) => m.id)
  for (let i = 0; i < repetidas.length; i += 100) await certo(db.from("messages").delete().in("id", repetidas.slice(i, i + 100)))
  await certo(db.from("messages").update({ conversation_id: fica.id }).eq("conversation_id", sai.id).eq("user_id", userId))
  for (const t of ["leads", "flow_runs"]) await certo(db.from(t).update({ conversation_id: fica.id }).eq("conversation_id", sai.id).eq("user_id", userId))
  const nova = (sai.last_message_at || "") > (fica.last_message_at || "") ? sai : fica
  const muda = { last_message: nova.last_message, last_message_at: nova.last_message_at, connection_id: nova.connection_id || fica.connection_id, unread: Math.max(fica.unread || 0, sai.unread || 0), status: fica.status === "open" || sai.status === "open" ? "open" : fica.status }
  await certo(db.from("conversations").update(muda).eq("id", fica.id).eq("user_id", userId))
  Object.assign(fica, muda)
  if (prefs[sai.id]) { prefs[fica.id] = { ...prefs[sai.id], ...prefs[fica.id] }; delete prefs[sai.id] }
  await certo(db.from("conversations").delete().eq("id", sai.id).eq("user_id", userId))
}

/** Passa tudo de `sai` para `fica` e só então apaga a cópia. Se algo falhar no meio, a cópia continua. */
async function unirDois(db: Db, userId: string, fica: Linha, sai: Linha, convs: Conversa[], prefs: Prefs) {
  const minhas = convs.filter((c) => c.contact_id === fica.id), dela = convs.filter((c) => c.contact_id === sai.id)
  for (const t of ["conversations", "deals", "broadcast_recipients", "flow_runs", "automation_logs"]) await certo(db.from(t).update({ contact_id: fica.id }).eq("contact_id", sai.id).eq("user_id", userId))
  for (const c of dela) c.contact_id = fica.id
  const todas = [...minhas, ...dela].sort((a, b) => (b.last_message_at || "").localeCompare(a.last_message_at || ""))
  for (const c of todas.slice(1)) { await unirConversas(db, userId, todas[0], c, prefs); convs.splice(convs.indexOf(c), 1) }
  // cartão repetido no funil só sai se ninguém mexeu nele
  const { data: leads, error } = await db.from("leads").select("id,contact_id,stage,value,note").eq("user_id", userId).in("contact_id", [fica.id, sai.id])
  if (error) throw new Error(error.message)
  const tem = (leads || []).some((l: any) => l.contact_id === fica.id)
  for (const l of (leads || []).filter((l: any) => l.contact_id === sai.id)) {
    if (tem && l.stage === "novo" && !l.value && !l.note) await certo(db.from("leads").delete().eq("id", l.id).eq("user_id", userId))
    else await certo(db.from("leads").update({ contact_id: fica.id }).eq("id", l.id).eq("user_id", userId))
  }
  const muda: any = {
    wa_id: [fica, sai].find((c) => ehLid(c.wa_id))?.wa_id || fica.wa_id, phone: [fica.phone, sai.phone].find((p) => p && digitos(p).length < 14) || null,
    name: !semNome(fica.name) ? fica.name : !semNome(sai.name) ? sai.name : fica.name, avatar_url: fica.avatar_url || sai.avatar_url,
    tags: [...new Set([...(fica.tags || []), ...(sai.tags || [])])].slice(0, 20), notes: [...new Set([fica.notes, sai.notes].filter(Boolean))].join("\n").slice(0, 2000) || null,
  }
  if (semNome(muda.name) && muda.phone) muda.name = nomeProvisorio(muda.phone)
  await certo(db.from("contacts").delete().eq("id", sai.id).eq("user_id", userId))
  await certo(db.from("contacts").update({ ...muda, updated_at: new Date().toISOString() }).eq("id", fica.id).eq("user_id", userId))
  Object.assign(fica, muda)
}

export type Celular = { lids?: Record<string, string>; apagadas?: Record<string, number>; limpas?: Record<string, number>; mensagensApagadas?: string[] }
export type Feito = { unidos: number; vazios: number; escondidas: number; mensagens: number }

/** Junta repetidos e aplica o que foi apagado no celular. Muda `prefs` no lugar; quem chama grava. */
export async function arrumarContatos(db: Db, userId: string, cel: Celular, prefs: Prefs, prazoMs = 20000): Promise<Feito> {
  const fim = Date.now() + prazoMs, feito: Feito = { unidos: 0, vazios: 0, escondidas: 0, mensagens: 0 }
  const [contatos, convs] = await Promise.all([tudo(db, "contacts", "id,wa_id,name,phone,avatar_url,tags,notes,created_at", userId) as Promise<Linha[]>, tudo(db, "conversations", "id,contact_id,last_message,last_message_at,unread,status,connection_id", userId) as Promise<Conversa[]>])
  const lids = cel.lids || {}, pessoas = contatos.filter((c) => !ehGrupo(c.wa_id) && !/@(telegram|instagram)$/.test(c.wa_id))
  // 1. que telefone é cada código, pelo que o próprio WhatsApp informou
  const foneDe = (c: Linha) => (c.phone && digitos(c.phone).length < 14 ? digitos(c.phone) : !ehLid(c.wa_id) && !codigoSolto(c) ? digitos(c.wa_id) : digitos(lids[ehLid(c.wa_id) ? c.wa_id : `${c.wa_id}@lid`]))
  const grupos = new Map<string, Set<Linha>>(), porContato = new Map<string, Set<Linha>>()
  const ligar = (chave: string, c: Linha) => { const a = grupos.get(chave), b = porContato.get(c.id); if (a && b && a !== b) { for (const x of b) { a.add(x); porContato.set(x.id, a) } for (const [k, v] of grupos) if (v === b) grupos.set(k, a) } else { const s = a || b || new Set<Linha>(); s.add(c); grupos.set(chave, s); porContato.set(c.id, s) } }
  for (const c of pessoas) {
    const fone = foneDe(c)
    if (fone) ligar(`f${variantes(fone)[0]}`, c)
    if (ehLid(c.wa_id) || codigoSolto(c)) ligar(`l${digitos(c.wa_id)}`, c)
  }
  // 2. a mesma foto, no mesmo arquivo do WhatsApp: um só pelo código e um só pelo telefone
  const fotos = new Map<string, Linha[]>()
  for (const c of pessoas) { const f = fotoDe(c.avatar_url); if (f) fotos.set(f, [...(fotos.get(f) || []), c]) }
  for (const [f, l] of fotos) { const semFone = l.filter((c) => !foneDe(c)), comFone = l.filter((c) => foneDe(c)); if (semFone.length === 1 && comFone.length === 1) { ligar(`i${f}`, comFone[0]); ligar(`i${f}`, semFone[0]) } }

  const temConversa = new Set(convs.map((c) => c.contact_id)), sairam = new Set<string>()
  for (const g of new Set(grupos.values())) {
    if (g.size < 2) continue
    if (Date.now() > fim) break
    // fica quem tem conversa, depois quem tem nome de verdade, depois o mais antigo
    const [fica, ...resto] = [...g].sort((a, b) => Number(temConversa.has(b.id)) - Number(temConversa.has(a.id)) || Number(semNome(a.name)) - Number(semNome(b.name)) || a.created_at.localeCompare(b.created_at))
    for (const sai of resto) { try { await unirDois(db, userId, fica, sai, convs, prefs); sairam.add(sai.id); feito.unidos++ } catch (e: any) { console.error("unir contatos", e?.message); break } }
  }
  // uma pessoa, uma conversa
  const porPessoa = new Map<string, Conversa[]>()
  for (const c of convs) porPessoa.set(c.contact_id, [...(porPessoa.get(c.contact_id) || []), c])
  for (const l of porPessoa.values()) if (l.length > 1 && Date.now() < fim) { l.sort((a, b) => (b.last_message_at || "").localeCompare(a.last_message_at || "")); for (const c of l.slice(1)) { await unirConversas(db, userId, l[0], c, prefs); convs.splice(convs.indexOf(c), 1) } }

  // 3. códigos que o WhatsApp já traduziu ganham o telefone; código antigo sem o "@lid" volta ao formato certo
  const vivos = pessoas.filter((c) => !sairam.has(c.id))
  for (const c of vivos) {
    if (Date.now() > fim) break
    const muda: any = {}, wa = codigoSolto(c) ? `${c.wa_id}@lid` : c.wa_id, fone = digitos(lids[wa])
    if (wa !== c.wa_id) muda.wa_id = wa
    if (fone && (!c.phone || digitos(c.phone).length >= 14)) muda.phone = fone
    else if (c.phone && digitos(c.phone).length >= 14) muda.phone = null
    if (!Object.keys(muda).length) continue
    if (semNome(c.name)) muda.name = nomeProvisorio(muda.phone || wa)
    const { error } = await db.from("contacts").update(muda).eq("id", c.id).eq("user_id", userId)
    if (!error) Object.assign(c, muda)
  }

  // 4. cadastros que o sistema criou só porque o código estava na lista de bloqueados: sem nome, telefone, conversa ou anotação
  const comConversa = new Set(convs.map((c) => c.contact_id)), ocos = vivos.filter((c) => ehLid(c.wa_id) && !c.phone && semNome(c.name) && !c.notes && !c.tags?.length && !comConversa.has(c.id)).map((c) => c.id)
  for (let i = 0; i < ocos.length; i += 80) {
    const lote = ocos.slice(i, i + 80), usados = new Set<string>()
    for (const t of ["leads", "deals", "broadcast_recipients", "flow_runs"]) { const { data, error } = await db.from(t).select("contact_id").in("contact_id", lote); if (error) lote.forEach((x) => usados.add(x)); for (const x of data || []) usados.add(x.contact_id) }
    const fora = lote.filter((x) => !usados.has(x))
    if (fora.length) { const { error } = await db.from("contacts").delete().eq("user_id", userId).in("id", fora); if (!error) { feito.vazios += fora.length; fora.forEach((x) => sairam.add(x)) } }
  }

  // 5. conversa apagada ou limpa no celular
  const todos = contatos.filter((c) => !sairam.has(c.id)), porWa = new Map(todos.map((c) => [c.wa_id, c])), porFone = new Map<string, Linha>()
  for (const c of todos) for (const f of [...variantes(c.phone), ...(/@/.test(c.wa_id) ? [] : variantes(c.wa_id))]) porFone.set(f, c)
  const donoDe = (jid: string) => { const j = jid.replace(/:\d+@/, "@"); return porWa.get(j) || (/@(g\.us|lid)$/.test(j) ? porFone.get(variantes(lids[j])[0] || "") : porFone.get(variantes(j.split("@")[0])[0])) }
  for (const [lista, some] of [[cel.apagadas, true], [cel.limpas, false]] as const) for (const [jid, ms] of Object.entries(lista || {})) {
    const c = donoDe(jid), conv = c && convs.find((x) => x.contact_id === c.id), em = Number(ms) > 0 ? new Date(Number(ms)).toISOString() : ""
    if (!conv || !em) continue
    const p = prefs[conv.id] || {}
    if ((p.limpa || "") < em) p.limpa = em
    if (some && (p.apagada || "") < em) { p.apagada = em; if (apagadaNoCelular(p, conv.last_message_at)) feito.escondidas++ }
    prefs[conv.id] = p
    if (some && conv.unread && apagadaNoCelular(p, conv.last_message_at)) await db.from("conversations").update({ unread: 0 }).eq("id", conv.id).eq("user_id", userId)
  }

  // 6. mensagem apagada só para si: some daqui também
  const apagar = cel.mensagensApagadas || [], mexidas = new Set<string>()
  for (let i = 0; i < apagar.length && Date.now() < fim; i += 80) {
    const { data } = await db.from("messages").select("id,conversation_id").eq("user_id", userId).in("wa_message_id", apagar.slice(i, i + 80)).neq("body", "")
    if (!data?.length) continue
    // vazia e marcada como editada: não aparece e a sincronização não a preenche de volta
    await db.from("messages").update({ body: "", edited_at: new Date().toISOString() }).in("id", data.map((m: any) => m.id))
    data.forEach((m: any) => mexidas.add(m.conversation_id)); feito.mensagens += data.length
  }
  for (const id of mexidas) {
    const { data } = await db.from("messages").select("body").eq("conversation_id", id).eq("user_id", userId).neq("body", "").eq("deleted", false).order("created_at", { ascending: false }).limit(1), x = separar(data?.[0]?.body)
    await db.from("conversations").update({ last_message: (x.extra.n ? `${x.extra.n.split(" ")[0]}: ` : "") + x.texto }).eq("id", id).eq("user_id", userId)
  }
  return feito
}
