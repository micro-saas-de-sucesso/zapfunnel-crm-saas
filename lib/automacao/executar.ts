// Executa o desenho de uma automação. Os itens passam de passo em passo pelas ligações,
// um caminho por vez, de cima para baixo. "Esperar" guarda o que falta no registro e o
// relógio continua depois.
import { createAdminClient } from "@/lib/supabase"
import { avisarEquipe, casaPalavra, enviar, etiquetar, historicoDaConversa, iniciarFluxo, moverContato, semAcento, type Alvo } from "@/lib/motor"
import { midiaDoEndereco } from "@/lib/evolution"
import { digitos, garantirContato, textoLimpo, variantes } from "@/lib/wa-contatos"
import { responder } from "@/lib/ia"
import { pedir } from "@/lib/rede"
import { Caixa } from "./expressao"
import { cabecalhoDa, type Credencial } from "./cofre"
import { ehGatilho, entradasDe, gravarEm, ler, paraGrafo, saidasDe, tipoDe, type Execucao, type Grafo, type Item, type NoA } from "./tipos"

type Db = any
type Tarefa = { no: string; entrada: number; itens: Item[] }
type Contexto = {
  db: Db; userId: string; auto: { id: string; name: string }; grafo: Grafo; alvo: Alvo | null; simular: boolean; teste: boolean; fim: number; nivel: number
  exec: Execucao; dados: Map<string, Item[][]>; caixa: Caixa; alvos: Map<string, Alvo>; envios: number; ate?: string
  chegou: Map<string, Item[][]>; lotes: Map<string, { resto: Item[]; feitos: Item[] }>; esperas: { ate: string; tarefas: Tarefa[] }[]
  resposta?: { status: number; corpo: any }; ultima: Item[]
}
const dorme = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
const MAX_ENVIOS = 40, MAX_PASSOS = 400

// ── O que o gatilho entrega ──────────────────────────────────────────────────
/** Contato, conversa e lead como aparecem dentro das expressões. */
export async function itemDoContato(db: Db, a: Alvo, mais: Item = {}): Promise<Item> {
  const [{ data: c }, { data: l }] = await Promise.all([
    db.from("contacts").select("id,name,phone,wa_id,tags,notes").eq("id", a.contactId).eq("user_id", a.userId).maybeSingle(),
    db.from("leads").select("id,stage,value").eq("user_id", a.userId).eq("contact_id", a.contactId).limit(1),
  ])
  return { contato: c ? { id: c.id, nome: c.name || "", telefone: c.phone || "", etiquetas: c.tags || [], anotacoes: c.notes || "" } : { id: a.contactId }, conversa: { id: a.convId }, lead: l?.[0] ? { id: l[0].id, etapa: l[0].stage, valor: (l[0].value || 0) / 100 } : null, ...mais }
}
async function alvoDe(x: Contexto, item: Item): Promise<Alvo> {
  const id = String(item?.contato?.id || x.alvo?.contactId || "")
  if (!id) throw new Error("Este passo precisa de um contato. Use Buscar contato antes dele.")
  if (x.alvo && x.alvo.contactId === id) return x.alvo
  const ja = x.alvos.get(id)
  if (ja) return ja
  const { data: c } = /^[0-9a-f-]{36}$/.test(id) ? await x.db.from("contacts").select("id").eq("id", id).eq("user_id", x.userId).maybeSingle() : { data: null }
  if (!c) throw new Error("O contato deste item não existe mais.")
  let conv = (await x.db.from("conversations").select("id").eq("user_id", x.userId).eq("contact_id", id).order("last_message_at", { ascending: false }).limit(1)).data?.[0]?.id
  if (!conv && !x.simular) conv = (await x.db.from("conversations").insert({ user_id: x.userId, contact_id: id, last_message: "", last_message_at: new Date().toISOString(), unread: 0, status: "open" }).select("id").single()).data?.id
  const a = { userId: x.userId, contactId: id, convId: conv || "" }
  x.alvos.set(id, a)
  return a
}

// ── Comparações ──────────────────────────────────────────────────────────────
function vale(a: any, op: string, b: any): boolean {
  const n = (v: any) => (typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."))), t = (v: any) => semAcento(typeof v === "object" && v ? JSON.stringify(v) : String(v ?? ""))
  const data = (v: any) => (/^\d{4}-\d\d-\d\d/.test(String(v)) ? Date.parse(String(v)) : NaN), num = (v: any) => (Number.isNaN(data(v)) ? n(typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : v) : data(v))
  switch (op) {
    case "igual": return t(a) === t(b); case "diferente": return t(a) !== t(b)
    case "contem": return Array.isArray(a) ? a.some((v) => t(v) === t(b)) : t(a).includes(t(b)); case "nao_contem": return !vale(a, "contem", b)
    case "palavra": return casaPalavra(String(a ?? ""), String(b ?? "")); case "comeca": return t(a).startsWith(t(b)); case "termina": return t(a).endsWith(t(b))
    case "maior": return num(a) > num(b); case "menor": return num(a) < num(b); case "maior_igual": return num(a) >= num(b); case "menor_igual": return num(a) <= num(b)
    case "vazio": return a === undefined || a === null || a === "" || (Array.isArray(a) && !a.length); case "nao_vazio": return !vale(a, "vazio", b)
    case "verdadeiro": return a === true || ["true", "sim", "1"].includes(t(a))
  }
  return false
}
const regrasValem = (c: any) => { const l = (c.regras || []).map((r: any) => vale(r.a, r.op, r.b)); return c.juncao === "ou" ? l.some(Boolean) : l.every(Boolean) }
const paresDe = (l: any): Record<string, string> => Object.fromEntries((Array.isArray(l) ? l : []).filter((p: any) => p?.nome).map((p: any) => [String(p.nome), typeof p.valor === "object" ? JSON.stringify(p.valor) : String(p.valor ?? "")]))
const minutosDe = (c: any) => Math.min(43200, Math.max(1, Number(c.minutes) || 5) * (c.unidade === "horas" ? 60 : c.unidade === "dias" ? 1440 : 1))

// ── Os passos ────────────────────────────────────────────────────────────────
/** Um passo que age em cada item, com o contato dele. */
const porItem: Record<string, (x: Contexto, c: any, item: Item, avisa: (t: string) => void) => Promise<Item | Item[] | null>> = {
  async send_message(x, c, item, avisa) {
    const texto = String(c.text ?? "").slice(0, 4000)
    if (!texto.trim()) throw new Error("A mensagem ficou vazia.")
    return mandar(x, item, texto, avisa)
  },
  async send_media(x, c, item, avisa) { return mandar(x, item, String(c.caption || "").slice(0, 1000), avisa, String(c.url || "")) },
  async get_messages(x, c, item) {
    const a = await alvoDe(x, item), n = Math.min(100, Math.max(1, Number(c.quantas) || 20))
    const { data } = await x.db.from("messages").select("direction,body,created_at").eq("user_id", x.userId).eq("conversation_id", a.convId).eq("deleted", false).order("created_at", { ascending: false }).limit(n)
    return { ...item, mensagens: (data || []).reverse().map((m: any) => ({ de: m.direction === "in" ? "cliente" : "empresa", texto: textoLimpo(m.body), data: m.created_at })) }
  },
  async start_flow(x, c, item, avisa) { const a = await alvoDe(x, item); if (x.simular) avisa("Simulação: o fluxo não começou."); else if (!(await iniciarFluxo(x.db, a, String(c.fluxo || "")))) throw new Error("O fluxo escolhido não existe ou está desligado."); return item },
  async add_tag(x, c, item, avisa) { const a = await alvoDe(x, item); if (x.simular) avisa(`Simulação: etiqueta ${c.tag} não foi posta.`); else await etiquetar(x.db, a, c.tag); return { ...item, contato: { ...item.contato, id: a.contactId, etiquetas: [...new Set([...(item.contato?.etiquetas || []), String(c.tag).trim()])] } } },
  async remove_tag(x, c, item, avisa) {
    const a = await alvoDe(x, item), t = String(c.tag || "").trim()
    if (x.simular) avisa(`Simulação: etiqueta ${t} não foi tirada.`)
    else { const { data } = await x.db.from("contacts").select("tags").eq("id", a.contactId).eq("user_id", x.userId).maybeSingle(); await x.db.from("contacts").update({ tags: (data?.tags || []).filter((e: string) => e !== t) }).eq("id", a.contactId).eq("user_id", x.userId) }
    return { ...item, contato: { ...item.contato, id: a.contactId, etiquetas: (item.contato?.etiquetas || []).filter((e: string) => e !== t) } }
  },
  async move_stage(x, c, item, avisa) { const a = await alvoDe(x, item); if (x.simular) avisa("Simulação: o lead não foi movido."); else await moverContato(x.db, a, c.stage); return { ...item, lead: { ...(item.lead || {}), etapa: c.stage } } },
  async set_contact(x, c, item, avisa) {
    const a = await alvoDe(x, item), nome = String(c.nome || "").trim().slice(0, 120), nota = String(c.nota || "").trim()
    if (x.simular) avisa("Simulação: o contato não foi mudado.")
    else if (nome || nota) {
      const { data } = await x.db.from("contacts").select("notes").eq("id", a.contactId).eq("user_id", x.userId).maybeSingle()
      await x.db.from("contacts").update({ ...(nome ? { name: nome } : {}), ...(nota ? { notes: [data?.notes, nota].filter(Boolean).join("\n").slice(-2000) } : {}), updated_at: new Date().toISOString() }).eq("id", a.contactId).eq("user_id", x.userId)
    }
    return { ...item, contato: { ...item.contato, id: a.contactId, ...(nome ? { nome } : {}) } }
  },
  async find_contact(x, c, item, avisa) {
    let n = digitos(c.fone)
    if (n.length === 10 || n.length === 11) n = `55${n}`
    if (n.length < 11 || n.length > 15) throw new Error("O telefone precisa ter DDD e número.")
    const { data } = await x.db.from("contacts").select("id").eq("user_id", x.userId).in("phone", variantes(n)).limit(1)
    let id = data?.[0]?.id
    if (!id && c.criar !== false && !x.simular) id = (await garantirContato(x.db, x.userId, { wa: n, phone: n, nome: String(c.nome || "") }))?.contato.id
    if (!id) { avisa(x.simular && c.criar !== false ? "Simulação: o contato não existe e não foi criado." : "Contato não encontrado."); return { ...item, contato: null } }
    const a = await alvoDe(x, { contato: { id } })
    return { ...item, ...(await itemDoContato(x.db, a)) }
  },
  async notify(x, _c, item, avisa) { const a = await alvoDe(x, item); if (x.simular) avisa("Simulação: a equipe não foi avisada."); else await avisarEquipe(x.db, a, x.auto.name); return item },
  async archive(x, _c, item, avisa) { const a = await alvoDe(x, item); if (x.simular) avisa("Simulação: a conversa não foi arquivada."); else await x.db.from("conversations").update({ status: "archived", unread: 0 }).eq("id", a.convId).eq("user_id", x.userId); return item },
  async set(_x, c, item) { let r: Item = c.manter === false ? {} : item; for (const p of c.campos || []) if (p?.nome) r = gravarEm(r, p.nome, p.tipo === "numero" ? Number(String(p.valor).replace(",", ".")) || 0 : p.tipo === "sim" ? ["true", "sim", "1"].includes(String(p.valor)) : p.valor); return r },
  async split(_x, c, item) { const l = ler(item, c.campo); if (l === undefined || l === null) return []; return (Array.isArray(l) ? l : [l]).map((v) => (v && typeof v === "object" && !Array.isArray(v) ? { ...v, ...(item.contato && !v.contato ? { contato: item.contato } : {}) } : { valor: v, ...(item.contato ? { contato: item.contato } : {}) })) },
  async datetime(_x, c, item) {
    const d = c.data ? new Date(/^\d{2}\/\d{2}\/\d{4}/.test(String(c.data)) ? String(c.data).replace(/^(\d{2})\/(\d{2})\/(\d{4})/, "$3-$2-$1") : c.data) : new Date()
    if (isNaN(d.getTime())) throw new Error("A data não foi entendida.")
    const z = new Date(d.getTime() + (Number(c.somar) || 0) * (c.unidade === "minutos" ? 60000 : c.unidade === "horas" ? 3600000 : 86400000) - 3 * 3600000), p = (n: number) => String(n).padStart(2, "0")
    return gravarEm(item, c.campo || "data", String(c.formato || "dd/MM/yyyy HH:mm").replace(/yyyy|MM|dd|HH|mm|ss/g, (k) => ({ yyyy: String(z.getUTCFullYear()), MM: p(z.getUTCMonth() + 1), dd: p(z.getUTCDate()), HH: p(z.getUTCHours()), mm: p(z.getUTCMinutes()), ss: p(z.getUTCSeconds()) })[k]!))
  },
  async http(x, c, item) {
    let url: URL
    try { url = new URL(String(c.url || "")) } catch { throw new Error("O endereço não é válido.") }
    for (const [k, v] of Object.entries(paresDe(c.parametros))) url.searchParams.set(k, v)
    let auth: Record<string, string> = {}
    if (c.credencial) {
      const { data } = await x.db.from("profiles").select("settings").eq("id", x.userId).maybeSingle(), cr = (data?.settings?.credenciais || []).find((k: Credencial) => k.id === c.credencial)
      if (!cr) throw new Error("A credencial escolhida não existe mais.")
      auth = cabecalhoDa(cr)
    }
    const r = await pedir(url.toString(), { metodo: c.metodo || "GET", cabecalhos: { ...paresDe(c.cabecalhos), ...auth }, corpo: c.corpo ? (typeof c.corpo === "string" ? c.corpo : JSON.stringify(c.corpo)) : undefined })
    if (r.status >= 400 || r.status < 200) throw new Error(`O endereço respondeu ${r.status}: ${(typeof r.corpo === "string" ? r.corpo : JSON.stringify(r.corpo)).slice(0, 200)}`)
    return { ...(item.contato ? { contato: item.contato } : {}), status: r.status, resposta: r.corpo }
  },
  async ai(x, c, item, avisa) {
    const a = await alvoDe(x, item).catch(() => null), hist = a?.convId ? await historicoDaConversa(x.db, a.convId) : []
    const t = await responder(hist.length ? hist : [{ de: "cliente", texto: String(item?.mensagem?.texto || "Escreva a mensagem pedida na instrução.") }], String(c.prompt || ""))
    if (!t) throw new Error("A IA não respondeu agora.")
    return c.enviar === true ? { ...(await mandar(x, item, t, avisa)), resposta_ia: t } : { ...item, resposta_ia: t }
  },
  async stop(_x, c) { throw new Error(String(c.mensagem || "A automação foi parada.")) },
}
async function mandar(x: Contexto, item: Item, texto: string, avisa: (t: string) => void, url?: string): Promise<Item> {
  const a = await alvoDe(x, item)
  if (++x.envios > MAX_ENVIOS) throw new Error(`Uma execução envia no máximo ${MAX_ENVIOS} mensagens. Para muita gente, use Campanhas.`)
  if (x.simular) { avisa(`Simulação: não foi enviado. Texto: ${texto || url}`); return { ...item, enviada: { texto, simulada: true } } }
  if (x.envios > 1) await dorme(900)
  const r = await enviar(x.db, a, texto, url ? midiaDoEndereco(url) : undefined)
  if (!r.ok) throw new Error(r.erro || "O WhatsApp recusou o envio.")
  return { ...item, enviada: { id: r.mensagem?.id, texto: textoLimpo(r.mensagem?.body) } }
}

/** Um passo que olha todos os itens de uma vez. Devolve uma lista por saída. */
async function rodarNo(x: Contexto, no: NoA, entradas: Item[][], avisa: (t: string) => void): Promise<Item[][]> {
  const itens = entradas[0] || [], nSaidas = saidasDe({ ...no, aoErro: undefined }).length, junto = <T,>(l: T[][]) => l.flat()
  if (ehGatilho(no) || no.tipo === "noop") return [itens]
  if (no.tipo === "code") { const r = await x.caixa.codigo(String(no.config.codigo || ""), itens); x.caixa.registros.splice(0).forEach((l) => avisa(`console: ${l}`)); return [r] }
  await (JSON.stringify(no.config).includes("{{") ? x.caixa.preparar(itens) : null)
  const cfg = (i: number) => x.caixa.tudo(no.config, itens[i] || {}, i)
  switch (no.tipo) {
    case "if": case "filter": { const s: Item[] = [], n: Item[] = []; for (let i = 0; i < itens.length; i++) (regrasValem(await cfg(i)) ? s : n).push(itens[i]); return no.tipo === "if" ? [s, n] : [s] }
    case "switch": { const r: Item[][] = Array.from({ length: nSaidas }, () => []); for (let i = 0; i < itens.length; i++) { const c = await cfg(i), k = (c.casos || []).findIndex((z: any) => vale(z.a, z.op, z.b)); r[k < 0 ? nSaidas - 1 : k].push(itens[i]) } return r }
    case "merge": {
      const [a, b] = [entradas[0] || [], entradas[1] || []], c = no.config
      if (c.modo === "posicao") return [Array.from({ length: Math.max(a.length, b.length) }, (_, i) => ({ ...a[i], ...b[i] }))]
      if (c.modo === "chave") return [junto(a.map((p) => { const par = b.filter((q) => ler(q, c.chave) !== undefined && String(ler(q, c.chave)) === String(ler(p, c.chave))); return par.map((q) => ({ ...p, ...q })) }))]
      return [[...a, ...b]]
    }
    case "loop": {
      const n = Math.max(1, Math.round(Number(no.config.tamanho) || 1)), l = x.lotes.get(no.id)
      const e = l ? { resto: l.resto, feitos: [...l.feitos, ...itens] } : { resto: itens, feitos: [] }
      if (!e.resto.length) { x.lotes.delete(no.id); return [e.feitos, []] }
      x.lotes.set(no.id, { resto: e.resto.slice(n), feitos: e.feitos })
      return [[], e.resto.slice(0, n)]
    }
    case "aggregate": return [[{ [String(no.config.campo || "itens")]: itens, total: itens.length }]]
    case "sort": { const c = await cfg(0), s = c.ordem === "desc" ? -1 : 1; return [[...itens].sort((p, q) => { const a = ler(p, c.campo), b = ler(q, c.campo); return s * (typeof a === "number" && typeof b === "number" ? a - b : String(a ?? "").localeCompare(String(b ?? ""), "pt-BR", { numeric: true })) })] }
    case "limit": return [itens.slice(0, Math.max(0, Math.round(Number((await cfg(0)).quantos) || 0)))]
    case "dedupe": { const v = new Set<string>(), c = await cfg(0); return [itens.filter((i) => { const k = JSON.stringify(ler(i, c.campo) ?? null); return !v.has(k) && !!v.add(k) })] }
    case "list_contacts": {
      const c = await cfg(0), n = Math.min(200, Math.max(1, Number(c.limite) || 20)), tag = String(c.tag || "").trim()
      let ids: string[] | null = null
      if (c.stage) ids = ((await x.db.from("leads").select("contact_id").eq("user_id", x.userId).eq("stage", c.stage).not("contact_id", "is", null).limit(500)).data || []).map((l: any) => l.contact_id)
      if (ids && !ids.length) return [[]]
      let q = x.db.from("contacts").select("id,name,phone,tags").eq("user_id", x.userId).not("phone", "is", null).order("name").limit(tag || ids ? 1000 : n)
      if (ids) q = q.in("id", ids.slice(0, 200))
      const { data } = await q
      return [(data || []).filter((p: any) => !tag || (p.tags || []).includes(tag)).slice(0, n).map((p: any) => ({ contato: { id: p.id, nome: p.name || "", telefone: p.phone || "", etiquetas: p.tags || [] } }))]
    }
    case "execute_workflow": {
      if (x.nivel >= 3) throw new Error("Uma automação chama outra no máximo três vezes seguidas.")
      const { data: outra } = await x.db.from("automations").select("*").eq("id", String(no.config.automacao || "")).eq("user_id", x.userId).maybeSingle()
      if (!outra) throw new Error("A automação escolhida não existe mais.")
      const r = await executar({ db: x.db, auto: outra, alvo: x.alvo, itens, simular: x.simular, nivel: x.nivel + 1, evento: "execute_workflow" })
      if (r.erro) throw new Error(`${outra.name}: ${r.erro}`)
      return [r.ultima]
    }
    case "respond": {
      const c = await cfg(0)
      let corpo: any = c.corpo
      if (typeof corpo === "string") { try { corpo = JSON.parse(corpo) } catch { /* texto puro */ } }
      x.resposta = { status: Math.min(599, Math.max(200, Number(c.status) || 200)), corpo }
      return [itens]
    }
  }
  const f = porItem[no.tipo], r: Item[] = []
  if (!f) throw new Error("Este passo não existe mais.")
  for (let i = 0; i < itens.length; i++) { const v = await f(x, await cfg(i), itens[i], avisa); if (v) r.push(...(Array.isArray(v) ? v : [v])) }
  return [r]
}

// ── A corrida ────────────────────────────────────────────────────────────────
const encolhe = (v: any, n = 0): any => typeof v === "string" ? (v.length > 1500 ? `${v.slice(0, 1500)}...` : v) : Array.isArray(v) ? (n > 6 ? "[...]" : v.slice(0, 50).map((y) => encolhe(y, n + 1))) : v && typeof v === "object" ? (n > 6 ? "{...}" : Object.fromEntries(Object.entries(v).slice(0, 80).map(([k, y]) => [k, encolhe(y, n + 1)]))) : v
const amostra = (l: Item[]) => l.slice(0, 15).map((i) => encolhe(i))

async function correr(x: Contexto, fila: Tarefa[]): Promise<string | null> {
  const { grafo: g, exec } = x, por = new Map(g.nos.map((n) => [n.id, n]))
  let passos = 0
  for (;;) {
    let t = fila.shift()
    if (!t) {
      // sobrou uma junção esperando um caminho que não chegou: segue com o que tem
      const id = [...x.chegou.keys()][0]
      if (!id) return null
      t = { no: id, entrada: -1, itens: [] }
    }
    const no = por.get(t.no)
    if (!no) continue
    if (++passos > MAX_PASSOS) return "A automação deu voltas demais e foi parada."
    if (Date.now() > x.fim) {
      if (x.teste || x.nivel > 1) return "O teste passou do tempo. Rode por partes ou use Esperar."
      x.esperas.push({ ate: new Date(Date.now() + 1000).toISOString(), tarefas: [t, ...fila] }); return null
    }
    let entradas = [t.itens]
    if (no.tipo === "merge") {
      const a = x.chegou.get(no.id) || []
      if (t.entrada >= 0) { a[t.entrada] = [...(a[t.entrada] || []), ...t.itens]; x.chegou.set(no.id, a) }
      const ligadas = new Set(g.ligacoes.filter((l) => l.para === no.id).map((l) => l.entrada))
      if (t.entrada >= 0 && [...ligadas].some((e) => !a[e])) continue
      x.chegou.delete(no.id); entradas = entradasDe(no).map((_, i) => a[i] || [])
    }
    if (no.tipo === "wait" && !no.desligado && !x.simular && !x.teste) {
      if (x.nivel > 1) return "Esperar não funciona dentro de uma automação chamada por outra."
      const c = await x.caixa.tudo(no.config, t.itens[0] || {}, 0), ate = new Date(Date.now() + minutosDe(c) * 60000).toISOString()
      x.esperas.push({ ate, tarefas: proximas(x, no, [t.itens]) })
      anotar(x, no, { s: "espera", ms: 0, entradas, saidas: [t.itens], avisos: [`Continua em ${new Date(ate).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}`] })
      continue
    }
    const t0 = Date.now(), avisos: string[] = []
    let saidas: Item[][], erro = ""
    try {
      if (no.fixado && x.teste) saidas = [no.fixado]
      else if (no.desligado) saidas = [entradas.flat()]
      else if (no.tipo === "wait") { avisos.push("No teste a espera é pulada."); saidas = [t.itens] }
      else for (let v = 0; ; v++) { try { saidas = await rodarNo(x, no, entradas, (a) => { if (avisos.length < 30) avisos.push(a) }); break } catch (e) { if (v >= (no.tentar || 0) || no.tipo === "stop") throw e; avisos.push(`Tentativa ${v + 1} falhou: ${String((e as any)?.message || e).slice(0, 200)}`); await dorme(1000) } }
    } catch (e: any) {
      erro = String(e?.message || e).slice(0, 300)
      const comErro = (entradas[0]?.length ? entradas[0] : [{}]).map((i) => ({ ...i, erro })), n = saidasDe(no).length
      saidas = no.aoErro === "saida" ? Array.from({ length: n }, (_, i) => (i === n - 1 ? comErro : [])) : no.aoErro === "seguir" ? [comErro] : []
    }
    anotar(x, no, { s: erro ? "erro" : "ok", ms: Date.now() - t0, entradas, saidas, erro, avisos })
    if (erro && !["seguir", "saida"].includes(no.aoErro || "")) return erro
    x.dados.set(no.id, saidas)
    x.ultima = saidas.find((s) => s.length) || x.ultima
    if (x.ate === no.id) { if (!fila.length) return null; fila.length = 0; x.chegou.clear(); return null }
    fila.unshift(...proximas(x, no, saidas))
  }
}
function proximas(x: Contexto, no: NoA, saidas: Item[][]): Tarefa[] {
  const y = new Map(x.grafo.nos.map((n) => [n.id, n.y]))
  return x.grafo.ligacoes.filter((l) => l.de === no.id && saidas[l.saida]?.length).sort((a, b) => a.saida - b.saida || (y.get(a.para) || 0) - (y.get(b.para) || 0)).map((l) => ({ no: l.para, entrada: l.entrada, itens: saidas[l.saida] }))
}
function anotar(x: Contexto, no: NoA, r: { s: "ok" | "erro" | "espera"; ms: number; entradas: Item[][]; saidas: Item[][]; erro?: string; avisos: string[] }) {
  const ja = x.exec.nos[no.id], totais = r.saidas.map((s, i) => s.length + (ja?.totais[i] || 0))
  x.exec.nos[no.id] = { s: r.s, ms: r.ms + (ja?.ms || 0), n: (ja?.n || 0) + 1, entrada: amostra(r.entradas.flat()), saidas: r.saidas.map((s, i) => amostra([...(ja?.saidas[i] || []), ...s])), totais, ...(r.erro ? { erro: r.erro } : {}), ...(r.avisos.length || ja?.avisos ? { avisos: [...(ja?.avisos || []), ...r.avisos].slice(-30) } : {}) }
  if (!ja) x.exec.ordem.push(no.id)
}

export type Pedido = { db?: Db; auto: any; grafo?: Grafo; no?: string; alvo: Alvo | null; itens: Item[]; evento: string; simular?: boolean; teste?: boolean; ate?: string; nivel?: number; registro?: any; prazoMs?: number }
export type Resultado = { erro: string | null; exec: Execucao; status: "success" | "partial" | "failed"; resposta?: { status: number; corpo: any }; ultima: Item[]; id?: string }

/** Roda a partir de um gatilho (ou do que ficou esperando, com `registro`) e grava a execução. */
export async function executar(p: Pedido): Promise<Resultado> {
  const db = p.db || createAdminClient(), g = p.grafo || paraGrafo(p.auto), t0 = Date.now(), antes: Execucao | undefined = p.registro?.steps_executed?.v === 2 ? p.registro.steps_executed : undefined
  const exec: Execucao = antes ? { ...antes, espera: undefined } : { v: 2, nos: {}, ordem: [], ...(p.simular ? { simulada: true } : {}), ...(p.teste ? { teste: true } : {}) }
  const x: Contexto = {
    db, userId: p.auto.user_id, auto: p.auto, grafo: g, alvo: p.alvo, simular: !!p.simular, teste: !!p.teste, fim: t0 + (p.prazoMs || 40000), nivel: p.nivel || 1, exec, dados: new Map(), alvos: new Map(), envios: 0, ate: p.ate,
    caixa: new Caixa((nome) => { const n = g.nos.find((z) => z.nome === nome); if (!n) throw new Error(`Não existe um passo chamado ${nome}.`); return x.dados.get(n.id)?.find((s) => s.length) || exec.nos[n.id]?.saidas.find((s) => s.length) || [] }),
    chegou: new Map(antes?.espera?.chegou || []), lotes: new Map(antes?.espera?.lotes || []), esperas: [], ultima: [],
  }
  let fila: Tarefa[]
  if (p.registro) {
    const e = p.registro.steps_executed?.espera || {}, agora = new Date().toISOString()
    // registro do formato antigo: só guardava a posição da próxima ação
    if (!antes) fila = [{ no: `a${e.proximo}`, entrada: 0, itens: p.itens }]
    else { fila = (e.lista || []).filter((l: any) => l.ate <= agora).flatMap((l: any) => l.tarefas); x.esperas = (e.lista || []).filter((l: any) => l.ate > agora) }
  } else {
    const inicio = (p.no && g.nos.find((n) => n.id === p.no)) || g.nos.find((n) => ehGatilho(n) && n.tipo === "manual" && !n.desligado) || g.nos.find((n) => ehGatilho(n) && !n.desligado)
    fila = inicio ? [{ no: inicio.id, entrada: 0, itens: p.itens }] : []
  }
  let erro: string | null
  try { erro = fila.length ? await correr(x, fila) : p.registro ? null : "Falta um gatilho para a automação começar." } catch (e: any) { erro = String(e?.message || e).slice(0, 300) } finally { x.caixa.fechar() }
  if (!erro && x.esperas.length) {
    x.esperas.sort((a, b) => a.ate.localeCompare(b.ate))
    exec.espera = { ate: x.esperas[0].ate, conv: p.alvo?.convId || null, contato: p.alvo?.contactId || null, lista: x.esperas, chegou: [...x.chegou], lotes: [...x.lotes] }
    if (JSON.stringify(exec.espera).length > 600000) { erro = "Há dados demais para guardar durante a espera."; delete exec.espera }
  }
  exec.ms = (antes?.ms || 0) + Date.now() - t0
  if (JSON.stringify(exec.nos).length > 300000) for (const r of Object.values(exec.nos)) { r.entrada = r.entrada?.slice(0, 1); r.saidas = r.saidas.map((s) => s.slice(0, 1)) }
  const status = erro ? "failed" as const : exec.espera ? "partial" as const : "success" as const, linha = { status, error_message: erro, steps_executed: exec }
  let id = p.registro?.id
  if (p.registro) await db.from("automation_logs").update(linha).eq("id", id)
  else if (p.auto.id && (p.nivel || 1) === 1) {
    id = (await db.from("automation_logs").insert({ automation_id: p.auto.id, user_id: p.auto.user_id, contact_id: p.alvo?.contactId || null, trigger_event: p.evento, ...linha }).select("id").single()).data?.id
    if (!p.teste) { const { data } = await db.from("automations").select("execution_count").eq("id", p.auto.id).maybeSingle(); await db.from("automations").update({ execution_count: (data?.execution_count || 0) + 1, last_executed_at: new Date().toISOString() }).eq("id", p.auto.id) }
  }
  return { erro, exec, status, resposta: x.resposta, ultima: x.ultima, id }
}
export { tipoDe }
