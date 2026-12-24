// Contas do desenho: arrumar os passos, modelos prontos e troca de arquivos com o n8n.
import { configPadrao, ehGatilho, limparGrafo, nomeLivre, saidasDe, tipoDe, type Grafo, type LigacaoA, type NoA } from "./tipos"

export const PASSO_X = 224, PASSO_Y = 160

/** Coloca os passos em colunas, da esquerda para a direita, seguindo as ligações. */
export function arrumar(g: Grafo): Grafo {
  const nos = g.nos.filter((n) => n.tipo !== "nota"), sai = (id: string) => g.ligacoes.filter((l) => l.de === id).sort((a, b) => a.saida - b.saida), linha = new Map<string, number>(), coluna = new Map<string, number>()
  let livre = 0
  // cada caminho ocupa uma linha; o primeiro filho fica na linha do pai
  const andar = (id: string, c: number, l: number, pilha: Set<string>) => {
    if (pilha.has(id)) return
    if (coluna.has(id)) { if (coluna.get(id)! < c) { coluna.set(id, c); pilha.add(id); for (const x of sai(id)) andar(x.para, c + 1, linha.get(x.para) ?? l, pilha); pilha.delete(id) } return }
    coluna.set(id, c); linha.set(id, l); livre = Math.max(livre, l)
    pilha.add(id)
    let primeiro = true
    for (const x of sai(id)) { if (coluna.has(x.para)) andar(x.para, c + 1, l, pilha); else { andar(x.para, c + 1, primeiro ? l : livre + 1, pilha); primeiro = false } }
    pilha.delete(id)
  }
  const entrada = new Set(g.ligacoes.map((l) => l.para))
  for (const n of [...nos.filter(ehGatilho), ...nos.filter((n) => !entrada.has(n.id)), ...nos]) if (!coluna.has(n.id)) andar(n.id, 0, coluna.size ? livre + 1 : 0, new Set())
  return { ...g, nos: g.nos.map((n) => (coluna.has(n.id) ? { ...n, x: coluna.get(n.id)! * PASSO_X, y: linha.get(n.id)! * PASSO_Y } : n)) }
}

// ── Modelos ──────────────────────────────────────────────────────────────────
type Passo = [id: string, tipo: string, config?: Record<string, any>, nome?: string]
function montar(passos: Passo[], ligas: [string, string, number?, number?][]): Grafo {
  const usados = new Set<string>(), nos: NoA[] = passos.map(([id, tipo, config, nome]) => ({ id, tipo, nome: nomeLivre(nome || tipoDe(tipo)!.nome, usados), x: 0, y: 0, config: { ...configPadrao(tipo), ...config } }))
  return arrumar({ v: 2, nos, ligacoes: ligas.map(([de, para, saida = 0, entrada = 0]) => ({ de, para, saida, entrada })) })
}
const regra = (a: string, op: string, b = "") => ({ a, op, b })
export const MODELOS: { nome: string; desc: string; grafo: () => Grafo }[] = [
  { nome: "Boas-vindas", desc: "Responde quem escreve pela primeira vez e põe uma etiqueta.", grafo: () => montar([["g", "new_contact"], ["a", "send_message", { text: "Olá, {nome}! Obrigado pelo contato. Como posso ajudar?" }], ["b", "add_tag", { tag: "novo" }]], [["g", "a"], ["a", "b"]]) },
  { nome: "Lead quente", desc: "Marca, move no funil e avisa quando alguém fala em comprar.", grafo: () => montar([["g", "keyword", { keyword: "quero comprar, orçamento, preço" }], ["a", "add_tag", { tag: "lead-quente" }], ["b", "move_stage", { stage: "em_conversa" }], ["c", "notify"]], [["g", "a"], ["a", "b"], ["b", "c"]]) },
  { nome: "Retomada com limite", desc: "Escreve para quem sumiu, menos para quem já é cliente.", grafo: () => montar([["g", "schedule", { after_hours: 24 }], ["f", "if", { regras: [regra("{{ $json.contato.etiquetas }}", "contem", "cliente")] }, "Já é cliente?"], ["n", "noop"], ["a", "send_message", { text: "Oi, {nome}! Ainda posso ajudar com algo?" }]], [["g", "f"], ["f", "n", 0], ["f", "a", 1]]) },
  { nome: "Atendimento com IA", desc: "A IA lê a conversa, responde e chama a equipe quando pedem uma pessoa.", grafo: () => montar([["g", "new_message", { intervalo: 0 }], ["f", "if", { juncao: "ou", regras: [regra("{{ $json.mensagem.texto }}", "palavra", "atendente"), regra("{{ $json.mensagem.texto }}", "palavra", "humano")] }, "Pediu uma pessoa?"], ["h", "notify"], ["a", "ai", { prompt: "Você atende os clientes da empresa. Responda curto, com simpatia, e não invente preço nem prazo.", enviar: true }]], [["g", "f"], ["f", "h", 0], ["f", "a", 1]]) },
  { nome: "Pedido vindo do site", desc: "Recebe os dados de um formulário, cria o contato e manda a confirmação.", grafo: () => montar([["g", "webhook"], ["c", "find_contact", { fone: "{{ $json.corpo.telefone }}", nome: "{{ $json.corpo.nome }}", criar: true }], ["m", "send_message", { text: "Oi, {nome}! Recebemos o seu pedido e já vamos responder." }], ["s", "move_stage", { stage: "novo" }], ["r", "respond", { status: 200, corpo: "{ \"ok\": true }" }]], [["g", "c"], ["c", "m"], ["m", "s"], ["s", "r"]]) },
  { nome: "Resumo diário por API", desc: "Todo dia consulta um endereço e avisa quando a resposta passar de um valor.", grafo: () => montar([["g", "cron", { modo: "dia", hora: "08:00" }], ["h", "http", { metodo: "GET", url: "https://" }], ["f", "if", { regras: [regra("{{ $json.resposta.total }}", "maior", "0")] }], ["c", "find_contact", { fone: "", criar: false }, "Quem recebe"], ["m", "send_message", { text: "Total de hoje: {{ $(\"Requisição HTTP\").item.json.resposta.total }}" }]], [["g", "h"], ["h", "f"], ["f", "c", 0], ["c", "m"]]) },
  { nome: "Recado para uma etiqueta", desc: "Manda uma mensagem, uma pessoa por vez, para até 20 contatos com a mesma etiqueta.", grafo: () => montar([["g", "manual"], ["l", "list_contacts", { tag: "cliente", limite: 20 }], ["r", "loop", { tamanho: 1 }], ["m", "send_message", { text: "Oi, {nome}! Temos uma novidade para você." }]], [["g", "l"], ["l", "r"], ["r", "m", 1], ["m", "r"]]) },
]

// ── Arquivos ─────────────────────────────────────────────────────────────────
const DO_N8N: Record<string, string> = { manualTrigger: "manual", webhook: "webhook", scheduleTrigger: "cron", cron: "cron", httpRequest: "http", if: "if", switch: "switch", filter: "filter", merge: "merge", splitInBatches: "loop", wait: "wait", stopAndError: "stop", noOp: "noop", set: "set", code: "code", function: "code", splitOut: "split", itemLists: "split", aggregate: "aggregate", sort: "sort", limit: "limit", removeDuplicates: "dedupe", dateTime: "datetime", stickyNote: "nota", respondToWebhook: "respond", executeWorkflow: "execute_workflow" }
const OPS: Record<string, string> = { equals: "igual", equal: "igual", notEquals: "diferente", notEqual: "diferente", contains: "contem", notContains: "nao_contem", startsWith: "comeca", endsWith: "termina", gt: "maior", larger: "maior", after: "maior", lt: "menor", smaller: "menor", before: "menor", gte: "maior_igual", largerEqual: "maior_igual", lte: "menor_igual", smallerEqual: "menor_igual", empty: "vazio", isEmpty: "vazio", notExists: "vazio", notEmpty: "nao_vazio", isNotEmpty: "nao_vazio", exists: "nao_vazio", true: "verdadeiro" }
const texto = (v: any): any => (typeof v === "string" ? (v.startsWith("=") ? v.slice(1) : v).replace(/\$json\.body\b/g, "$json.corpo").replace(/\$json\.query\b/g, "$json.parametros") : v === undefined || v === null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v))
const semJson = (v: any) => String(texto(v)).replace(/^\{\{\s*\$json\.?|\s*\}\}$/g, "")
const condicoes = (c: any) => {
  const novas = c?.conditions, l = Array.isArray(novas) ? novas.map((x: any) => regra(texto(x.leftValue), OPS[x.operator?.operation] || "igual", texto(x.rightValue))) : Object.values(c || {}).flatMap((g: any) => (Array.isArray(g) ? g : [])).map((x: any) => regra(texto(x.value1), OPS[x.operation] || "igual", texto(x.value2)))
  return { juncao: (c?.combinator || "and") === "or" ? "ou" : "e", regras: l }
}
const pares = (l: any) => (Array.isArray(l) ? l : []).map((p: any) => ({ nome: String(p.name || ""), valor: texto(p.value) }))
function configDoN8n(tipo: string, p: any): Record<string, any> {
  switch (tipo) {
    case "http": return { metodo: String(p.method || p.requestMethod || "GET"), url: texto(p.url), parametros: pares(p.queryParameters?.parameters), cabecalhos: pares(p.headerParameters?.parameters).filter((h) => !/authorization|api-?key|token/i.test(h.nome)), corpo: p.jsonBody ? texto(p.jsonBody) : p.bodyParameters?.parameters ? JSON.stringify(Object.fromEntries(pares(p.bodyParameters.parameters).map((x) => [x.nome, x.valor])), null, 2) : "" }
    case "if": case "filter": return condicoes(p.conditions)
    case "switch": return { casos: (p.rules?.values || p.rules?.rules || []).map((r: any, i: number) => ({ nome: String(r.outputKey || `caminho ${i + 1}`), ...(condicoes(r.conditions).regras[0] || regra("", "igual")) })) }
    case "set": return { manter: p.includeOtherFields ?? !p.keepOnlySet, campos: (p.assignments?.assignments || Object.values(p.values || {}).flat() || []).map((a: any) => ({ nome: String(a.name || ""), valor: texto(a.value), tipo: a.type === "number" ? "numero" : a.type === "boolean" ? "sim" : "texto" })) }
    case "code": return { codigo: String(p.jsCode || p.functionCode || "") }
    case "wait": return { minutes: Number(p.amount) || 5, unidade: p.unit === "hours" ? "horas" : p.unit === "days" ? "dias" : "minutos" }
    case "merge": return { modo: p.combineBy === "combineByPosition" ? "posicao" : p.mode === "combine" ? "chave" : "anexar", chave: String(p.fieldsToMatchString || p.joinMode || "") }
    case "loop": return { tamanho: Number(p.batchSize) || 1 }
    case "split": return { campo: semJson(p.fieldToSplitOut) }
    case "aggregate": return { campo: String(p.destinationFieldName || "itens") }
    case "sort": return { campo: String(p.sortFieldsUi?.sortField?.[0]?.fieldName || ""), ordem: p.sortFieldsUi?.sortField?.[0]?.order === "descending" ? "desc" : "asc" }
    case "limit": return { quantos: Number(p.maxItems) || 1 }
    case "dedupe": return { campo: String(p.fieldsToCompare || "") }
    case "stop": return { mensagem: texto(p.errorMessage) }
    case "respond": return { status: Number(p.options?.responseCode) || 200, corpo: texto(p.responseBody) || "{ \"ok\": true }" }
    case "nota": return { texto: String(p.content || ""), l: Number(p.width) || 240, a: Number(p.height) || 160 }
    case "cron": { const r = p.rule?.interval?.[0] || {}, dois = (n: any) => String(Number(n) || 0).padStart(2, "0"); return r.field === "cronExpression" ? { modo: "cron", cron: texto(r.expression) } : r.field === "minutes" ? { modo: "minutos", cada: r.minutesInterval || 5 } : r.field === "hours" ? { modo: "horas", cada: r.hoursInterval || 1 } : r.field === "weeks" ? { modo: "semana", dias: (r.triggerAtDay || [1]).join(","), hora: `${dois(r.triggerAtHour)}:${dois(r.triggerAtMinute)}` } : { modo: "dia", hora: `${dois(r.triggerAtHour)}:${dois(r.triggerAtMinute)}` } }
  }
  return {}
}
/** Lê um arquivo daqui ou do n8n. O que não tem igual aqui entra desligado, com um aviso na anotação do passo. */
export function lerArquivo(t: string): { nome: string; grafo: Grafo; faltam: string[] } | null {
  let v: any
  try { v = JSON.parse(t) } catch { return null }
  if (Array.isArray(v?.nos)) { const g = limparGrafo({ v: 2, nos: v.nos, ligacoes: v.ligacoes || [] }); return g && { nome: String(v.nome || "Importada").slice(0, 100), grafo: g, faltam: [] } }
  if (!Array.isArray(v?.nodes)) return null
  const faltam: string[] = [], ids = new Map<string, string>()
  const nos = v.nodes.slice(0, 150).map((n: any, i: number) => {
    const cru = String(n.type || "").split(".").pop()!, tipo = DO_N8N[cru], id = `n${i}`
    ids.set(String(n.name), id)
    if (!tipo) faltam.push(String(n.name))
    return { id, tipo: tipo || "noop", nome: n.name, x: n.position?.[0] ?? n.position?.x ?? i * PASSO_X, y: n.position?.[1] ?? n.position?.y ?? 0, config: tipo ? { ...configPadrao(tipo), ...configDoN8n(tipo, n.parameters || {}) } : {}, desligado: !!n.disabled || !tipo, notas: tipo ? n.notes : `Passo do n8n sem igual aqui: ${cru}`, aoErro: /^continue/.test(n.onError || "") ? (n.onError === "continueErrorOutput" ? "saida" : "seguir") : undefined, tentar: n.retryOnFail ? Math.min(3, Number(n.maxTries) || 1) : undefined }
  })
  const ligacoes: LigacaoA[] = Object.entries(v.connections || {}).flatMap(([de, s]: [string, any]) => (s?.main || []).flatMap((l: any, saida: number) => (l || []).map((x: any) => ({ de: ids.get(de) || "", saida, para: ids.get(x.node) || "", entrada: Number(x.index) || 0 }))))
  const g = limparGrafo({ v: 2, nos, ligacoes })
  return g && { nome: String(v.name || "Importada do n8n").slice(0, 100), grafo: g, faltam }
}
/** Sem credenciais nem dados fixados: o arquivo pode ir para outra pessoa. */
export const paraArquivo = (nome: string, g: Grafo) => JSON.stringify({ zapfunnel: 2, nome, nos: g.nos.map(({ fixado, ...n }) => ({ ...n, config: { ...n.config, ...(n.config.credencial ? { credencial: "" } : {}) } })), ligacoes: g.ligacoes }, null, 2)
export { saidasDe }
