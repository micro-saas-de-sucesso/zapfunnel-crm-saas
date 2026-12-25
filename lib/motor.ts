// Motor do ZapFunnel: executa fluxos, automações, campanhas agendadas e webhooks.
// Entradas: mensagem recebida (webhook da Evolution), mudança de etapa no funil e o relógio (/api/cron).
import { createHmac } from "crypto"
import { deleteInstance, desligarAviso, evoSendMedia, evoSendText, midiaDoEndereco, type Midia, type Opcoes } from "@/lib/evolution"
import { canalDe, destino, ehGrupo, juntar, semNome, textoLimpo, type Extra } from "@/lib/wa-contatos"
import { responder } from "@/lib/ia"
import { urlDoWebhook } from "@/lib/wa-webhook"
import { paraGrafo, venceu, type NoA } from "@/lib/automacao/tipos"
import { enderecoPublico, postarJson } from "@/lib/rede"
import type { Webhook } from "@/lib/integrations"

type Db = any
export const ETAPAS = ["novo", "em_conversa", "qualificado", "proposta", "ganho", "perdido"] as const
type No = { key: string; type: string; config: any }
type Ligacao = { from: string; to: string; on?: string }
export type Alvo = { userId: string; contactId: string; convId: string }

const agora = () => new Date().toISOString()
export const semAcento = (s: string) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()

/** Palavras separadas por vírgula. Compara palavras inteiras: "oi" não casa com "depois". */
export function casaPalavra(texto: string, palavras: string): boolean {
  const t = ` ${semAcento(texto).replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `
  return String(palavras || "").split(",").map((p) => semAcento(p).replace(/[^\p{L}\p{N}]+/gu, " ").trim()).filter(Boolean).some((p) => t.includes(` ${p} `))
}

/** {nome} vira o primeiro nome do contato. */
export function preencher(texto: string, nome?: string | null): string {
  const n = String(nome || "").trim()
  const primeiro = !semNome(n) ? n.split(/\s+/)[0] : ""
  return String(texto || "").replace(/\s*\{nome\}/gi, (m) => (primeiro ? (m.startsWith(" ") ? " " : "") + primeiro : ""))
}

/** Horário do gatilho, em Brasília. Sábado e domingo contam como fora. */
export function noHorario(c: any, data = new Date()): boolean {
  if (c?.quando !== "dentro" && c?.quando !== "fora") return true
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(data).map((x) => [x.type, x.value]))
  const h = `${p.hour}:${p.minute}`
  const aberto = !["Sat", "Sun"].includes(p.weekday) && h >= (c.de || "09:00") && h < (c.ate || "18:00")
  return c.quando === "dentro" ? aberto : !aberto
}

// ── Envio ────────────────────────────────────────────────────────────────────
export type Sessao = { creds: { url: string; key: string }; instance: string }

/** Endereço e chave valem os do servidor: conexão antiga guarda os do servidor anterior. */
export function sessaoDe(conn: any): Sessao | null {
  const s = conn?.session || {}
  if (s.provider !== "evolution" || !s.instance) return null
  const url = (s.mode === "managed" ? process.env.EVOLUTION_API_URL : "") || s.url
  const key = (s.mode === "managed" ? process.env.EVOLUTION_API_KEY : "") || s.key
  return url && key ? { creds: { url: String(url).replace(/\/+$/, ""), key }, instance: s.instance } : null
}

/** Encerra o número. A instância adotada do Manager continua viva: só deixa de avisar o ZapFunnel. */
export async function soltarNumero(conn: any): Promise<void> {
  const s = sessaoDe(conn)
  if (!s) return
  if (conn.session?.adotada) await desligarAviso(s.creds, s.instance, urlDoWebhook(s.instance))
  else await deleteInstance(s.creds, s.instance)
}

export async function sessaoAtiva(db: Db, userId: string, connId?: string | null): Promise<Sessao | null> {
  if (connId) {
    const { data } = await db.from("wa_connections").select("session,status").eq("id", connId).eq("user_id", userId).maybeSingle()
    if (data?.status === "connected") return sessaoDe(data)
  }
  const { data } = await db.from("wa_connections").select("session").eq("user_id", userId).eq("status", "connected").order("connected_at", { ascending: false }).limit(1)
  return data?.[0] ? sessaoDe(data[0]) : null
}

const MARCAS = { image: "[imagem]", video: "[vídeo]", audio: "[áudio]", document: "[documento]" } as const

export async function enviar(db: Db, a: Alvo, texto: string, midia?: Midia, op: Opcoes & { extra?: Extra } = {}): Promise<{ ok: boolean; mensagem?: any; erro?: string }> {
  const [{ data: conv }, { data: contato }] = await Promise.all([
    db.from("conversations").select("connection_id").eq("id", a.convId).eq("user_id", a.userId).maybeSingle(),
    db.from("contacts").select("wa_id,phone,name").eq("id", a.contactId).eq("user_id", a.userId).maybeSingle(),
  ])
  const para = destino(contato?.wa_id || contato?.phone || "")
  if (!conv || !para) return { ok: false, erro: "Contato sem número de WhatsApp." }
  const corpo = preencher(texto, contato?.name)
  const sessao = await sessaoAtiva(db, a.userId, conv.connection_id)
  let id = "", erro = ""
  if (midia && /^https?:/.test(midia.dados) && !(await enderecoPublico(midia.dados))) erro = "O endereço do arquivo precisa ser público e começar com https."
  else if (canalDe(para)) {
    const { enviarNoCanal } = await import("@/lib/canais")
    try { id = await enviarNoCanal(db, a.userId, para, corpo, midia, op.citada) } catch (e: any) { erro = String(e?.message || "O canal recusou o envio.").slice(0, 200) }
  }
  else if (!sessao) erro = "Nenhum WhatsApp conectado. Conecte um número para enviar."
  else {
    try {
      id = midia ? await evoSendMedia(sessao.creds, sessao.instance, para, midia, corpo, op) : await evoSendText(sessao.creds, sessao.instance, para, corpo, op)
    } catch (e: any) { erro = String(e?.message || "O WhatsApp recusou o envio.").slice(0, 200) }
  }
  const visivel = midia ? `${MARCAS[midia.tipo]} ${corpo || (midia.tipo === "document" ? midia.nome || "" : "")}`.trim() : corpo
  return { ok: !erro, mensagem: await registrarEnvio(db, a, visivel, id, !erro, op.extra), erro: erro || undefined }
}

/** Grava o que saiu. A hora é a mesma na mensagem e na conversa: a lista usa isso para mostrar o recibo. */
export async function registrarEnvio(db: Db, a: Alvo, visivel: string, id: string, ok: boolean, extra?: Extra) {
  const em = agora()
  const { data } = await db.from("messages").insert({
    user_id: a.userId, conversation_id: a.convId, direction: "out", body: juntar(visivel, extra), wa_message_id: id || null, status: ok ? "sent" : "failed", created_at: em,
  }).select().single()
  await db.from("conversations").update({ last_message: visivel, last_message_at: em, status: "open" }).eq("id", a.convId)
  return data
}

// ── Webhooks do cliente ──────────────────────────────────────────────────────
export async function avisarWebhooks(db: Db, userId: string, evento: string, dados: Record<string, unknown>) {
  const { data } = await db.from("profiles").select("settings").eq("id", userId).maybeSingle()
  const ligadas = data?.settings?.integracoes || []
  if (ligadas.length) { const { dispararIntegracoes } = await import("@/lib/integracoes/disparar"); await dispararIntegracoes(db, userId, ligadas, evento, dados).catch((e) => console.error("integracoes", e?.message)) }
  const lista = ((data?.settings?.webhooks || []) as Webhook[]).filter((w) => w.active && w.events.includes(evento))
  if (!lista.length) return
  const corpo = JSON.stringify({ event: evento, created_at: agora(), data: dados })
  const status = new Map<string, number>()
  await Promise.all(lista.map(async (w) => {
    status.set(w.id, await postarJson(w.url, corpo, { "X-ZapFunnel-Event": evento, "X-ZapFunnel-Signature": createHmac("sha256", w.secret).update(corpo).digest("hex") }))
  }))
  // relê antes de gravar: a pessoa pode ter mexido nos webhooks nesse meio tempo
  const { data: atual } = await db.from("profiles").select("settings").eq("id", userId).maybeSingle()
  const settings = atual?.settings || {}
  await db.from("profiles").update({
    settings: { ...settings, webhooks: (settings.webhooks || []).map((w: Webhook) => (status.has(w.id) ? { ...w, last_status: status.get(w.id), last_delivery_at: agora() } : w)) },
  }).eq("id", userId)
}

// ── Etiquetas e etapa ────────────────────────────────────────────────────────
export async function etiquetar(db: Db, a: Alvo, etiqueta: string) {
  const t = String(etiqueta || "").trim().slice(0, 40)
  if (!t) throw new Error("Etiqueta vazia")
  const { data } = await db.from("contacts").select("tags").eq("id", a.contactId).eq("user_id", a.userId).maybeSingle()
  const tags: string[] = data?.tags || []
  if (!tags.includes(t)) await db.from("contacts").update({ tags: [...tags, t] }).eq("id", a.contactId).eq("user_id", a.userId)
}

export async function moverContato(db: Db, a: Alvo, etapa: string) {
  if (!(ETAPAS as readonly string[]).includes(etapa)) throw new Error("Etapa não escolhida")
  const { data } = await db.from("leads").update({ stage: etapa, updated_at: agora() }).eq("user_id", a.userId).eq("contact_id", a.contactId).select()
  if (!data?.length) await garantirLead(db, a, etapa)
  await avisarWebhooks(db, a.userId, "stage.changed", { contact_id: a.contactId, stage: etapa })
}

/** Cartão novo entra no alto da coluna. */
export const noTopo = () => -Math.floor(Date.now() / 1000)

/** Toda conversa nova vira um card no funil. */
export async function garantirLead(db: Db, a: Alvo, etapa = "novo"): Promise<boolean> {
  const { data: ja } = await db.from("leads").select("id").eq("user_id", a.userId).eq("contact_id", a.contactId).limit(1)
  if (ja?.length) return false
  const { data: c } = await db.from("contacts").select("name,phone").eq("id", a.contactId).maybeSingle()
  const { data: lead } = await db.from("leads").insert({
    user_id: a.userId, contact_id: a.contactId, conversation_id: a.convId, name: c?.name || c?.phone || "Contato", phone: c?.phone || null, stage: etapa, value: 0, position: noTopo(),
  }).select().single()
  if (lead) await avisarWebhooks(db, a.userId, "lead.created", { id: lead.id, name: lead.name, phone: lead.phone, stage: lead.stage })
  return !!lead
}

async function historico(db: Db, convId: string) {
  const { data } = await db.from("messages").select("direction,body,deleted").eq("conversation_id", convId).order("created_at", { ascending: false }).limit(12)
  return (data || []).filter((m: any) => m.body && !m.deleted).reverse().map((m: any) => ({ de: m.direction === "in" ? "cliente" as const : "empresa" as const, texto: textoLimpo(m.body) }))
}
export const historicoDaConversa = historico

export async function avisarEquipe(db: Db, a: Alvo, motivo: string) {
  // a conversa volta para o topo do Inbox como não lida, e quem ouve webhook é avisado
  await db.from("conversations").update({ unread: 1, status: "open" }).eq("id", a.convId)
  await avisarWebhooks(db, a.userId, "team.notify", { conversation_id: a.convId, contact_id: a.contactId, reason: motivo })
}

// ── Automações ───────────────────────────────────────────────────────────────
// O desenho e a execução moram em lib/automacao. Aqui fica o que decide quando cada uma começa.
/** `motor` marca o que foi ligado depois que o motor passou a existir: nada antigo sai enviando sozinho. */
const ligadas = (db: Db, userId?: string) => { const q = db.from("automations").select("*").eq("is_active", true).eq("trigger_config->>motor", "1"); return userId ? q.eq("user_id", userId) : q.limit(1000) }
type Partida = { auto: any; no: NoA }
const partidas = (autos: any[] | null, tipo: string): Partida[] => (autos || []).flatMap((auto) => paraGrafo(auto).nos.filter((n) => n.tipo === tipo && !n.desligado).map((no) => ({ auto, no })))

async function rodouHaPouco(db: Db, autoId: string, contactId: string, horas: number) {
  const { data } = await db.from("automation_logs").select("id").eq("automation_id", autoId).eq("contact_id", contactId).neq("trigger_event", "teste").gte("created_at", new Date(Date.now() - horas * 3600000).toISOString()).limit(1)
  return !!data?.length
}
function palavraVale(c: any, texto: string): boolean {
  const l = String(c.keyword || "").split(",").map(semAcento).filter(Boolean), t = semAcento(texto)
  return c.modo === "igual" ? l.includes(t) : c.modo === "comeca" ? l.some((p) => t.startsWith(p)) : casaPalavra(texto, c.keyword)
}

export async function automacoesDe(db: Db, a: Alvo, evento: { tipo: "mensagem"; texto: string; novo: boolean; fluxoRespondeu: boolean | null } | { tipo: "etapa"; etapa: string } | { tipo: "grupo"; texto: string; quem: string; grupo: string }) {
  const { data } = await ligadas(db, a.userId)
  let quais: Partida[] = []
  if (evento.tipo === "etapa") quais = partidas(data, "deal_stage").filter(({ no }) => !no.config.stage || no.config.stage === evento.etapa)
  else if (evento.tipo === "grupo") quais = partidas(data, "group_message").filter(({ no }) => palavraVale(no.config, evento.texto) && (!no.config.grupo || semAcento(evento.grupo) === semAcento(no.config.grupo)))
  else if (evento.fluxoRespondeu === null) quais = evento.novo ? partidas(data, "new_contact") : []
  else {
    quais = partidas(data, "keyword").filter(({ no }) => palavraVale(no.config, evento.texto))
    // sem este freio, "nova mensagem" responderia a cada linha que o cliente escreve
    if (!evento.fluxoRespondeu) for (const p of partidas(data, "new_message")) { const h = Number(p.no.config.intervalo ?? 12); if (!(h > 0 && (await rodouHaPouco(db, p.auto.id, a.contactId, h)))) quais.push(p) }
  }
  if (!quais.length) return
  const { executar, itemDoContato } = await import("@/lib/automacao/executar")
  for (const { auto, no } of quais) {
    const item = await itemDoContato(db, a, evento.tipo === "etapa" ? { etapa: evento.etapa } : { mensagem: { texto: evento.texto, ...(evento.tipo === "grupo" ? { quem: evento.quem, grupo: evento.grupo } : {}) } })
    await executar({ db, auto, no: no.id, alvo: a, itens: [item], evento: no.tipo }).catch((e) => console.error("automacao", e?.message))
  }
}

const minutos = (v: unknown) => Math.min(43200, Math.max(1, Number(v) || 5))

// ── Fluxos ───────────────────────────────────────────────────────────────────
/** Próximo passo. Uma condição tem duas saídas: "sim" e "nao" (sem marca, vale como "sim"). */
export function proximo(ligacoes: Ligacao[], de: string, saida?: "sim" | "nao"): string | null {
  const l = ligacoes.filter((e) => e.from === de)
  if (!saida) return l[0]?.to ?? null
  return (l.find((e) => (e.on || "sim") === saida))?.to ?? null
}

async function andar(db: Db, fluxo: any, run: any, a: Alvo, chave: string | null, texto: string) {
  const nos = new Map<string, No>((fluxo.nodes || []).map((n: No) => [n.key, n]))
  const ligacoes: Ligacao[] = fluxo.edges || []
  const contexto = run.context || {}
  let atual = chave, status = "completed", extra: any = {}
  for (let i = 0; atual && i < 30; i++) {
    const no = nos.get(atual)
    if (!no) break
    const c = no.config || {}
    let saida: "sim" | "nao" | undefined
    if (no.type === "message" && c.text) { const r = await enviar(db, a, c.text); if (!r.ok) { status = "abandoned"; extra.erro = r.erro; break } }
    else if (no.type === "question") {
      const r = c.text ? await enviar(db, a, c.text) : { ok: true }
      status = r.ok ? "active" : "abandoned"; extra = { espera: "resposta" }; break
    }
    else if (no.type === "condition") saida = casaPalavra(contexto.resposta || texto, c.expr) ? "sim" : "nao"
    else if (no.type === "media" && c.url) { const r = await enviar(db, a, c.caption || "", midiaDoEndereco(c.url)); if (!r.ok) { status = "abandoned"; extra.erro = r.erro; break } }
    else if (no.type === "ai") { const t = await responder(await historico(db, a.convId), c.prompt); if (t) await enviar(db, a, t); else await avisarEquipe(db, a, fluxo.name) }
    else if (no.type === "action") {
      if (c.action === "add_tag" && c.tag) await etiquetar(db, a, c.tag)
      else if (c.action === "move_stage" && c.stage) await moverContato(db, a, c.stage)
      else if (c.action === "notify") await avisarEquipe(db, a, fluxo.name)
      else if (c.action === "handoff") { await avisarEquipe(db, a, fluxo.name); status = "handoff"; break }
    }
    else if (no.type === "webhook" && c.url) await postarJson(c.url, JSON.stringify({ event: "flow.step", flow: fluxo.name, contact_id: a.contactId, conversation_id: a.convId, message: texto, answer: contexto.resposta || null }))
    else if (no.type === "handoff") { if (c.text) await enviar(db, a, c.text); await avisarEquipe(db, a, fluxo.name); status = "handoff"; break }
    else if (no.type === "delay") { status = "active"; extra = { espera: "relogio", ate: new Date(Date.now() + minutos(c.minutes) * 60000).toISOString(), texto }; break }
    atual = proximo(ligacoes, no.key, saida)
  }
  await db.from("flow_runs").update({ status, current_node: atual, context: { ...contexto, espera: undefined, ate: undefined, ...extra } }).eq("id", run.id)
}

const donoDoRun = (run: any): Alvo => ({ userId: run.user_id, contactId: run.contact_id, convId: run.conversation_id })

/** Responde se algum fluxo cuidou da mensagem. */
async function fluxosDe(db: Db, a: Alvo, texto: string): Promise<boolean> {
  const { data: runs } = await db.from("flow_runs").select("*").eq("user_id", a.userId).eq("contact_id", a.contactId).eq("status", "active").order("created_at", { ascending: false }).limit(1)
  const run = runs?.[0]
  if (run) {
    const { data: fluxo } = await db.from("flows").select("*").eq("id", run.flow_id).maybeSingle()
    const vencido = Date.now() - new Date(run.updated_at).getTime() > 24 * 3600000 && run.context?.espera === "resposta"
    if (fluxo?.status === "active" && !vencido) {
      if (run.context?.espera === "resposta") {
        run.context = { ...run.context, resposta: texto }
        await andar(db, fluxo, run, a, proximo(fluxo.edges || [], run.current_node), texto)
      }
      return true
    }
    await db.from("flow_runs").update({ status: "abandoned" }).eq("id", run.id)
  }
  // atendente assumiu: o robô fica quieto com este contato por 12 h
  const { data: humano } = await db.from("flow_runs").select("id").eq("user_id", a.userId).eq("contact_id", a.contactId).eq("status", "handoff").gte("updated_at", new Date(Date.now() - 12 * 3600000).toISOString()).limit(1)
  if (humano?.length) return false

  const { data: fluxos } = await db.from("flows").select("*").eq("user_id", a.userId).eq("status", "active").eq("trigger_config->>motor", "1").order("created_at")
  const gatilho = (f: any) => (f.nodes || []).find((n: No) => n.type === "trigger")?.config || {}
  const palavra = (f: any) => String(gatilho(f).keyword || "").trim()
  const valem = (fluxos || []).filter((f: any) => noHorario(gatilho(f)))
  // palavra-chave ganha de "qualquer mensagem"
  const fluxo = valem.find((f: any) => palavra(f) && casaPalavra(texto, palavra(f))) || valem.find((f: any) => !palavra(f))
  if (!fluxo) return false
  if (!palavra(fluxo)) {
    const { data: ja } = await db.from("flow_runs").select("id").eq("flow_id", fluxo.id).eq("contact_id", a.contactId).gte("created_at", new Date(Date.now() - 12 * 3600000).toISOString()).limit(1)
    if (ja?.length) return false
  }
  return iniciar(db, a, fluxo, texto)
}

/** Usado pelo passo "Começar um fluxo" das automações. */
export async function iniciarFluxo(db: Db, a: Alvo, id: string): Promise<boolean> {
  const { data: fluxo } = await db.from("flows").select("*").eq("id", id).eq("user_id", a.userId).eq("status", "active").maybeSingle()
  if (!fluxo) return false
  await db.from("flow_runs").update({ status: "abandoned" }).eq("user_id", a.userId).eq("contact_id", a.contactId).eq("status", "active")
  return iniciar(db, a, fluxo, "")
}
async function iniciar(db: Db, a: Alvo, fluxo: any, texto: string): Promise<boolean> {
  const inicio = (fluxo.nodes || []).find((n: No) => n.type === "trigger")?.key || fluxo.entry_node
  const { data: novo } = await db.from("flow_runs").insert({ flow_id: fluxo.id, user_id: a.userId, contact_id: a.contactId, conversation_id: a.convId, current_node: inicio, status: "active", context: {} }).select().single()
  if (!novo) return false
  await db.from("flows").update({ execution_count: (fluxo.execution_count || 0) + 1, last_executed_at: agora() }).eq("id", fluxo.id)
  await andar(db, fluxo, novo, a, proximo(fluxo.edges || [], inicio), texto)
  return true
}

// ── Entradas ─────────────────────────────────────────────────────────────────
export async function aoReceber(db: Db, a: Alvo, texto: string, novo: boolean) {
  await garantirLead(db, a)
  await avisarWebhooks(db, a.userId, "message.received", { conversation_id: a.convId, contact_id: a.contactId, body: texto })
  if (!(await planoDe(db, a.userId)).automations) return
  // as boas-vindas saem antes da primeira pergunta de um fluxo
  if (novo) await automacoesDe(db, a, { tipo: "mensagem", texto, novo, fluxoRespondeu: null })
  const fluxoRespondeu = await fluxosDe(db, a, texto)
  await automacoesDe(db, a, { tipo: "mensagem", texto, novo, fluxoRespondeu })
}

/** Grupo não vira lead nem dispara robô: só automações com o gatilho "Mensagem em grupo". */
export async function aoReceberGrupo(db: Db, a: Alvo, texto: string, quem: string) {
  if (!(await planoDe(db, a.userId)).automations) return
  const { data } = await db.from("contacts").select("name").eq("id", a.contactId).maybeSingle()
  await automacoesDe(db, a, { tipo: "grupo", texto, quem, grupo: data?.name || "" })
}

export async function aoMudarEtapa(db: Db, userId: string, lead: any) {
  await avisarWebhooks(db, userId, "stage.changed", { id: lead.id, name: lead.name, stage: lead.stage })
  if (lead.stage === "ganho") await avisarWebhooks(db, userId, "lead.won", { id: lead.id, name: lead.name, value: lead.value })
  if (lead.stage === "perdido") await avisarWebhooks(db, userId, "lead.lost", { id: lead.id, name: lead.name })
  if (!lead.contact_id || !(await planoDe(db, userId)).automations) return
  const { data: conv } = await db.from("conversations").select("id").eq("user_id", userId).eq("contact_id", lead.contact_id).limit(1)
  if (conv?.[0]) await automacoesDe(db, { userId, contactId: lead.contact_id, convId: conv[0].id }, { tipo: "etapa", etapa: lead.stage })
}

export async function planoDe(db: Db, userId: string): Promise<Record<string, any>> {
  const { getAccessForUser } = await import("@/lib/saas")
  const { data } = await db.from("profiles").select("email").eq("id", userId).maybeSingle()
  const acesso = await getAccessForUser(userId, data?.email)
  if (acesso.blocked) return {}
  return acesso.isAdmin ? { ...acesso.limits, automations: true, campaigns: true, ai_replies: true } : acesso.limits
}

// ── Campanhas ────────────────────────────────────────────────────────────────
/** Envia até acabar o prazo; o que sobrar continua no próximo minuto do relógio. */
export async function enviarCampanha(db: Db, bc: any, prazoMs = 40000): Promise<{ enviadas: number; falhas: number; faltam: number; semConexao?: boolean }> {
  const fim = Date.now() + prazoMs
  const sessao = await sessaoAtiva(db, bc.user_id)
  const contar = async (s: string) => (await db.from("broadcast_recipients").select("id", { count: "exact", head: true }).eq("broadcast_id", bc.id).in("status", s === "ok" ? ["sent", "delivered", "read"] : [s])).count || 0
  if (!sessao) return { enviadas: await contar("ok"), falhas: await contar("failed"), faltam: await contar("pending"), semConexao: true }
  await db.from("broadcasts").update({ status: "sending" }).eq("id", bc.id)
  while (Date.now() < fim) {
    const { data: viva } = await db.from("broadcasts").select("status").eq("id", bc.id).maybeSingle()
    if (viva?.status !== "sending") return { enviadas: await contar("ok"), falhas: await contar("failed"), faltam: await contar("pending") } // alguém interrompeu
    const { data: lote } = await db.from("broadcast_recipients").select("id,phone,contact_id").eq("broadcast_id", bc.id).eq("status", "pending").limit(20)
    if (!lote?.length) break
    for (const r of lote) {
      if (Date.now() > fim) break
      // reserva antes de enviar: dois disparos juntos nunca mandam a mesma mensagem duas vezes
      const { data: meu } = await db.from("broadcast_recipients").update({ status: "sent", sent_at: agora() }).eq("id", r.id).eq("status", "pending").select("id")
      if (!meu?.length) continue
      try {
        const { data: c } = r.contact_id ? await db.from("contacts").select("name").eq("id", r.contact_id).maybeSingle() : { data: null }
        const id = await evoSendText(sessao.creds, sessao.instance, r.phone, preencher(bc.message, c?.name))
        await db.from("broadcast_recipients").update({ wa_message_id: id }).eq("id", r.id)
      } catch (e: any) { await db.from("broadcast_recipients").update({ status: "failed", error: String(e?.message || e).slice(0, 200) }).eq("id", r.id) }
      await new Promise((ok) => setTimeout(ok, 900 + Math.random() * 900)) // ritmo de gente, para o WhatsApp não bloquear o número
    }
  }
  const [enviadas, falhas, faltam] = await Promise.all([contar("ok"), contar("failed"), contar("pending")])
  await db.from("broadcasts").update({ status: faltam ? "sending" : enviadas ? "sent" : "failed", sent_count: enviadas, failed_count: falhas }).eq("id", bc.id)
  return { enviadas, falhas, faltam }
}

// ── Relógio ──────────────────────────────────────────────────────────────────
export async function relogio(db: Db) {
  const feito = { fluxos: 0, automacoes: 0, retomadas: 0, agendadas: 0, campanhas: 0 }
  const fim = Date.now() + 45000

  const { data: runs } = await db.from("flow_runs").select("*").eq("status", "active").eq("context->>espera", "relogio").lte("context->>ate", agora()).limit(50)
  for (const run of runs || []) {
    const { data: fluxo } = await db.from("flows").select("*").eq("id", run.flow_id).maybeSingle()
    if (fluxo?.status !== "active") { await db.from("flow_runs").update({ status: "abandoned" }).eq("id", run.id); continue }
    const { data: meu } = await db.from("flow_runs").update({ context: { ...run.context, espera: "andando" } }).eq("id", run.id).eq("context->>espera", "relogio").select("id")
    if (!meu?.length) continue
    await andar(db, fluxo, run, donoDoRun(run), proximo(fluxo.edges || [], run.current_node), run.context?.texto || "")
    feito.fluxos++
  }

  const { executar, itemDoContato } = await import("@/lib/automacao/executar")
  const { data: paradas } = await db.from("automation_logs").select("*").eq("status", "partial").lte("steps_executed->espera->>ate", agora()).limit(50)
  for (const log of paradas || []) {
    const { data: auto } = await db.from("automations").select("*").eq("id", log.automation_id).maybeSingle()
    const { data: meu } = await db.from("automation_logs").update({ status: "success" }).eq("id", log.id).eq("status", "partial").select("id")
    if (!meu?.length || !auto?.is_active) continue
    const espera = log.steps_executed.espera, alvo = log.contact_id && espera.conv ? { userId: log.user_id, contactId: log.contact_id, convId: espera.conv } : null
    await executar({ db, auto, alvo, itens: alvo && !espera.lista ? [await itemDoContato(db, alvo)] : [], evento: log.trigger_event, registro: log, prazoMs: Math.max(5000, fim - Date.now()) }).catch((e) => console.error("automacao", e?.message))
    feito.automacoes++
  }

  // retomada: a última mensagem foi nossa e o cliente não respondeu no prazo
  const { data: todas } = await ligadas(db)
  for (const { auto, no } of partidas(todas, "cron")) {
    if (Date.now() > fim) break
    const ultimo = auto.trigger_config?.ultimo || {}
    if (!venceu(no.config, ultimo[no.id]) || !(await planoDe(db, auto.user_id)).automations) continue
    // marca antes de rodar: se algo cair no meio, não repete no minuto seguinte
    auto.trigger_config = { ...auto.trigger_config, ultimo: { ...ultimo, [no.id]: agora() } }
    await db.from("automations").update({ trigger_config: auto.trigger_config }).eq("id", auto.id)
    await executar({ db, auto, no: no.id, alvo: null, itens: [{ data: agora() }], evento: "cron", prazoMs: Math.max(5000, fim - Date.now()) }).catch((e) => console.error("automacao", e?.message))
    feito.agendadas++
  }
  for (const { auto, no } of partidas(todas, "schedule")) {
    if (Date.now() > fim) break
    if (!(await planoDe(db, auto.user_id)).automations) continue
    const horas = Math.min(720, Math.max(1, Number(no.config.after_hours) || 24))
    const { data: convs } = await db.from("conversations").select("id,contact_id,contact:contacts(wa_id)").eq("user_id", auto.user_id).eq("status", "open")
      .lte("last_message_at", new Date(Date.now() - horas * 3600000).toISOString())
      .gte("last_message_at", new Date(Math.max(Date.now() - (horas + 24) * 3600000, new Date(auto.trigger_config?.desde || 0).getTime())).toISOString()).limit(100)
    for (const c of convs || []) {
      if (Date.now() > fim) break
      if (ehGrupo(c.contact?.wa_id)) continue
      const { data: ult } = await db.from("messages").select("direction,status").eq("conversation_id", c.id).order("created_at", { ascending: false }).limit(1)
      if (ult?.[0]?.direction !== "out" || ult[0].status === "failed" || (await rodouHaPouco(db, auto.id, c.contact_id, 24 * 30))) continue
      const alvo = { userId: auto.user_id, contactId: c.contact_id, convId: c.id }
      await executar({ db, auto, no: no.id, alvo, itens: [await itemDoContato(db, alvo)], evento: "schedule" }).catch((e) => console.error("automacao", e?.message))
      feito.retomadas++
      await new Promise((ok) => setTimeout(ok, 1200))
    }
  }

  const { data: camps } = await db.from("broadcasts").select("*").or(`and(status.eq.scheduled,scheduled_at.lte.${agora()}),status.eq.sending`).order("scheduled_at").limit(5)
  for (const bc of camps || []) {
    const sobra = fim - Date.now()
    if (sobra < 4000) break
    if (!(await planoDe(db, bc.user_id)).campaigns) continue
    const r = await enviarCampanha(db, bc, sobra)
    if (!r.semConexao) feito.campanhas++
  }
  // o histórico das automações guarda 45 dias
  if (new Date().getUTCMinutes() === 7) await db.from("automation_logs").delete().lt("created_at", new Date(Date.now() - 45 * 86400000).toISOString()).neq("status", "partial")
  return feito
}
