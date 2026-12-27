// Catálogo dos passos das automações e regras do desenho. Usado pela tela e pelo servidor.
export type Item = Record<string, any>
export type NoA = { id: string; tipo: string; nome: string; x: number; y: number; config: Record<string, any>; desligado?: boolean; notas?: string; aoErro?: "parar" | "seguir" | "saida"; tentar?: number; fixado?: Item[] }
export type LigacaoA = { de: string; saida: number; para: string; entrada: number }
export type Grafo = { v: 2; nos: NoA[]; ligacoes: LigacaoA[] }

export type TipoCampo = "texto" | "area" | "numero" | "select" | "sim" | "etapa" | "codigo" | "regras" | "casos" | "campos" | "credencial" | "fluxo" | "automacao" | "nota" | "url"
export type Campo = { id: string; nome: string; tipo: TipoCampo; padrao?: any; opcoes?: [string, string][]; dica?: string; ex?: string; se?: [string, ...string[]]; obrigatorio?: boolean }
export type Grupo = "gatilho" | "whatsapp" | "crm" | "logica" | "dados" | "integracao"
export type TipoNo = { id: string; nome: string; grupo: Grupo; icone: string; cor: string; desc: string; palavras?: string; campos: Campo[]; saidas?: string[]; entradas?: string[] }

export const GRUPOS: { id: Grupo; nome: string; desc: string; icone: string }[] = [
  { id: "gatilho", nome: "Gatilhos", desc: "O que faz a automação começar", icone: "Zap" }, { id: "whatsapp", nome: "WhatsApp", desc: "Mensagens, arquivos e fluxos de conversa", icone: "MessageCircle" },
  { id: "crm", nome: "Contatos e funil", desc: "Etiquetas, etapas, avisos e buscas", icone: "Users" }, { id: "logica", nome: "Lógica", desc: "Condições, caminhos, repetição e espera", icone: "GitBranch" },
  { id: "dados", nome: "Dados", desc: "Montar, filtrar e transformar informações", icone: "Braces" }, { id: "integracao", nome: "Integrações e IA", desc: "Chamar outros sistemas e usar IA", icone: "Globe" },
]
const MIN: [string, string][] = [["minutos", "A cada tantos minutos"], ["horas", "A cada tantas horas"], ["dia", "Todo dia"], ["semana", "Em dias da semana"], ["cron", "Expressão cron"]]
export const OPERADORES: [string, string, boolean][] = [["igual", "é igual a", true], ["diferente", "é diferente de", true], ["contem", "contém", true], ["nao_contem", "não contém", true], ["palavra", "tem a palavra", true], ["comeca", "começa com", true], ["termina", "termina com", true], ["maior", "é maior que", true], ["menor", "é menor que", true], ["maior_igual", "é maior ou igual a", true], ["menor_igual", "é menor ou igual a", true], ["vazio", "está vazio", false], ["nao_vazio", "está preenchido", false], ["verdadeiro", "é verdadeiro", false]]

const V = "#34d399", A = "#fbbf24", R = "#a78bfa", AZ = "#38bdf8", L = "#fb923c", P = "#f472b6"
export const TIPOS: TipoNo[] = [
  // gatilhos
  { id: "manual", nome: "Início manual", grupo: "gatilho", icone: "MousePointerClick", cor: A, desc: "Começa quando você clica em executar", palavras: "teste clique", campos: [] },
  { id: "new_message", nome: "Nova mensagem", grupo: "gatilho", icone: "MessageCircle", cor: V, desc: "Quando um cliente escreve e nenhum fluxo respondeu", palavras: "recebida whatsapp", campos: [{ id: "intervalo", nome: "Esperar antes de rodar de novo para o mesmo contato (horas)", tipo: "numero", padrao: 12, dica: "0 roda a cada mensagem. O normal é 12, para não responder a cada linha que o cliente escreve." }] },
  { id: "keyword", nome: "Palavra-chave", grupo: "gatilho", icone: "Hash", cor: V, desc: "Quando a mensagem tem uma palavra", palavras: "texto contém", campos: [{ id: "keyword", nome: "Palavras, separadas por vírgula", tipo: "texto", ex: "comprar, orçamento", obrigatorio: true }, { id: "modo", nome: "Como comparar", tipo: "select", padrao: "palavra", opcoes: [["palavra", "A mensagem tem a palavra"], ["igual", "A mensagem é só isso"], ["comeca", "A mensagem começa assim"]] }] },
  { id: "new_contact", nome: "Primeiro contato", grupo: "gatilho", icone: "UserPlus", cor: V, desc: "Quando alguém escreve pela primeira vez", palavras: "boas-vindas novo", campos: [] },
  { id: "group_message", nome: "Mensagem em grupo", grupo: "gatilho", icone: "UsersRound", cor: V, desc: "Quando alguém escreve uma palavra num grupo", campos: [{ id: "keyword", nome: "Palavras, separadas por vírgula", tipo: "texto", ex: "pedido, ajuda", obrigatorio: true, dica: "Em grupo a palavra é obrigatória, para o robô não responder a tudo." }, { id: "grupo", nome: "Só no grupo com este nome", tipo: "texto", ex: "deixe vazio para todos" }] },
  { id: "deal_stage", nome: "Mudança de etapa", grupo: "gatilho", icone: "KanbanSquare", cor: R, desc: "Quando um lead muda de etapa no funil", palavras: "funil lead venda", campos: [{ id: "stage", nome: "Etapa", tipo: "etapa", ex: "Qualquer etapa" }] },
  { id: "schedule", nome: "Cliente sem resposta", grupo: "gatilho", icone: "MailQuestion", cor: L, desc: "Quando a última mensagem foi sua e o cliente sumiu", palavras: "retomada follow up", campos: [{ id: "after_hours", nome: "Depois de quantas horas", tipo: "numero", padrao: 24, dica: "Roda uma vez por mês para cada contato." }] },
  { id: "cron", nome: "Agendamento", grupo: "gatilho", icone: "CalendarClock", cor: AZ, desc: "Em horários marcados, no fuso de Brasília", palavras: "cron horário todo dia schedule", campos: [{ id: "modo", nome: "Repetir", tipo: "select", padrao: "dia", opcoes: MIN }, { id: "cada", nome: "Quantos", tipo: "numero", padrao: 30, se: ["modo", "minutos", "horas"], dica: "O menor intervalo é de 5 minutos." }, { id: "hora", nome: "Hora", tipo: "texto", padrao: "09:00", ex: "09:00", se: ["modo", "dia", "semana"] }, { id: "dias", nome: "Dias da semana", tipo: "texto", padrao: "1,2,3,4,5", ex: "1,2,3,4,5", se: ["modo", "semana"], dica: "0 é domingo, 1 é segunda, 6 é sábado." }, { id: "cron", nome: "Expressão cron", tipo: "texto", ex: "0 9 * * 1-5", se: ["modo", "cron"], obrigatorio: true }] },
  { id: "webhook", nome: "Webhook", grupo: "gatilho", icone: "Webhook", cor: P, desc: "Quando outro sistema chama um endereço", palavras: "url http receber", campos: [{ id: "endereco", nome: "Endereço para chamar", tipo: "url" }, { id: "nota", nome: "O que chega vira corpo, parametros e metodo. O endereço vale depois de salvar e ligar a automação.", tipo: "nota" }] },
  // whatsapp
  { id: "send_message", nome: "Enviar mensagem", grupo: "whatsapp", icone: "Send", cor: V, desc: "Manda um texto para o contato", palavras: "whatsapp texto responder", campos: [{ id: "text", nome: "Texto", tipo: "area", obrigatorio: true, ex: "Oi {nome}, tudo bem?", dica: "{nome} vira o primeiro nome do contato." }] },
  { id: "send_media", nome: "Enviar arquivo", grupo: "whatsapp", icone: "Paperclip", cor: V, desc: "Manda foto, vídeo, áudio ou documento de um endereço", palavras: "imagem pdf mídia", campos: [{ id: "url", nome: "Endereço público do arquivo", tipo: "texto", ex: "https://", obrigatorio: true }, { id: "caption", nome: "Legenda", tipo: "area" }] },
  { id: "get_messages", nome: "Ler a conversa", grupo: "whatsapp", icone: "MessagesSquare", cor: V, desc: "Traz as últimas mensagens da conversa", palavras: "histórico", campos: [{ id: "quantas", nome: "Quantas mensagens", tipo: "numero", padrao: 20 }] },
  { id: "start_flow", nome: "Começar um fluxo", grupo: "whatsapp", icone: "Workflow", cor: V, desc: "Passa o contato para um fluxo de perguntas", palavras: "robô chatbot", campos: [{ id: "fluxo", nome: "Fluxo", tipo: "fluxo", obrigatorio: true }] },
  // crm
  { id: "add_tag", nome: "Pôr etiqueta", grupo: "crm", icone: "Tag", cor: P, desc: "Marca o contato com uma etiqueta", palavras: "tag", campos: [{ id: "tag", nome: "Etiqueta", tipo: "texto", ex: "lead-quente", obrigatorio: true }] },
  { id: "remove_tag", nome: "Tirar etiqueta", grupo: "crm", icone: "TagsIcon", cor: P, desc: "Remove uma etiqueta do contato", campos: [{ id: "tag", nome: "Etiqueta", tipo: "texto", obrigatorio: true }] },
  { id: "move_stage", nome: "Mover no funil", grupo: "crm", icone: "KanbanSquare", cor: R, desc: "Muda a etapa do lead", palavras: "etapa venda", campos: [{ id: "stage", nome: "Etapa de destino", tipo: "etapa", obrigatorio: true }] },
  { id: "set_contact", nome: "Atualizar contato", grupo: "crm", icone: "UserPen", cor: P, desc: "Muda o nome ou acrescenta uma anotação", campos: [{ id: "nome", nome: "Novo nome", tipo: "texto", ex: "deixe vazio para manter" }, { id: "nota", nome: "Acrescentar às anotações", tipo: "area" }] },
  { id: "find_contact", nome: "Buscar contato", grupo: "crm", icone: "UserSearch", cor: P, desc: "Acha um contato pelo telefone, ou cria", palavras: "telefone criar", campos: [{ id: "fone", nome: "Telefone com DDD", tipo: "texto", ex: "{{ $json.corpo.telefone }}", obrigatorio: true }, { id: "criar", nome: "Criar se não existir", tipo: "sim", padrao: true }, { id: "nome", nome: "Nome, se for criar", tipo: "texto" }] },
  { id: "list_contacts", nome: "Listar contatos", grupo: "crm", icone: "Users", cor: P, desc: "Traz os contatos de uma etiqueta ou etapa", campos: [{ id: "tag", nome: "Com a etiqueta", tipo: "texto" }, { id: "stage", nome: "Na etapa", tipo: "etapa", ex: "Qualquer etapa" }, { id: "limite", nome: "No máximo", tipo: "numero", padrao: 20 }] },
  { id: "notify", nome: "Avisar a equipe", grupo: "crm", icone: "BellRing", cor: L, desc: "A conversa volta como não lida e os webhooks de aviso são chamados", campos: [] },
  { id: "archive", nome: "Arquivar conversa", grupo: "crm", icone: "Archive", cor: P, desc: "Tira a conversa da lista principal", campos: [] },
  // lógica
  { id: "if", nome: "Se", grupo: "logica", icone: "GitBranch", cor: "#4ade80", desc: "Divide em dois caminhos: verdadeiro e falso", palavras: "if condição", saidas: ["verdadeiro", "falso"], campos: [{ id: "juncao", nome: "Quando", tipo: "select", padrao: "e", opcoes: [["e", "todas as condições valem"], ["ou", "qualquer condição vale"]] }, { id: "regras", nome: "Condições", tipo: "regras", obrigatorio: true }] },
  { id: "switch", nome: "Escolher caminho", grupo: "logica", icone: "Split", cor: "#4ade80", desc: "Vários caminhos, um para cada regra", palavras: "switch", campos: [{ id: "casos", nome: "Caminhos", tipo: "casos", obrigatorio: true }] },
  { id: "filter", nome: "Filtrar", grupo: "logica", icone: "Filter", cor: AZ, desc: "Só deixa passar o que atende às condições", palavras: "filter", campos: [{ id: "juncao", nome: "Quando", tipo: "select", padrao: "e", opcoes: [["e", "todas as condições valem"], ["ou", "qualquer condição vale"]] }, { id: "regras", nome: "Condições", tipo: "regras", obrigatorio: true }] },
  { id: "merge", nome: "Juntar", grupo: "logica", icone: "Merge", cor: AZ, desc: "Espera dois caminhos e junta os itens", palavras: "merge", entradas: ["1", "2"], campos: [{ id: "modo", nome: "Como juntar", tipo: "select", padrao: "anexar", opcoes: [["anexar", "Um depois do outro"], ["posicao", "Lado a lado, por posição"], ["chave", "Pelo mesmo valor de um campo"]] }, { id: "chave", nome: "Campo em comum", tipo: "texto", ex: "id", se: ["modo", "chave"], obrigatorio: true }] },
  { id: "loop", nome: "Repetir em lotes", grupo: "logica", icone: "Repeat", cor: AZ, desc: "Passa os itens aos poucos por um caminho que volta para cá", palavras: "loop lote split batches", saidas: ["fim", "lote"], campos: [{ id: "tamanho", nome: "Itens por lote", tipo: "numero", padrao: 1 }] },
  { id: "wait", nome: "Esperar", grupo: "logica", icone: "Clock", cor: "#94a3b8", desc: "Pausa e continua depois", palavras: "wait delay aguardar", campos: [{ id: "minutes", nome: "Quanto tempo", tipo: "numero", padrao: 5 }, { id: "unidade", nome: "Unidade", tipo: "select", padrao: "minutos", opcoes: [["minutos", "minutos"], ["horas", "horas"], ["dias", "dias"]] }] },
  { id: "stop", nome: "Parar com erro", grupo: "logica", icone: "OctagonX", cor: "#f87171", desc: "Termina a execução com uma mensagem de erro", campos: [{ id: "mensagem", nome: "Mensagem", tipo: "texto", obrigatorio: true }] },
  { id: "noop", nome: "Não fazer nada", grupo: "logica", icone: "ArrowRight", cor: "#94a3b8", desc: "Só passa adiante, para organizar o desenho", campos: [] },
  { id: "execute_workflow", nome: "Chamar outra automação", grupo: "logica", icone: "SquareArrowOutUpRight", cor: L, desc: "Roda outra automação sua com estes itens", palavras: "sub workflow", campos: [{ id: "automacao", nome: "Automação", tipo: "automacao", obrigatorio: true }] },
  // dados
  { id: "set", nome: "Editar campos", grupo: "dados", icone: "PencilLine", cor: AZ, desc: "Cria ou muda campos dos itens", palavras: "set variável", campos: [{ id: "campos", nome: "Campos", tipo: "campos", obrigatorio: true }, { id: "manter", nome: "Manter os outros campos", tipo: "sim", padrao: true }] },
  { id: "code", nome: "Código", grupo: "dados", icone: "CodeXml", cor: L, desc: "JavaScript numa caixa isolada, sem rede nem arquivos", palavras: "javascript js", campos: [{ id: "codigo", nome: "JavaScript", tipo: "codigo", padrao: "// devolva uma lista de itens\nreturn $input.all().map((item) => ({\n  ...item.json,\n  novo: true,\n}))", obrigatorio: true }] },
  { id: "split", nome: "Separar lista", grupo: "dados", icone: "Rows3", cor: AZ, desc: "Cada elemento de uma lista vira um item", palavras: "split out array", campos: [{ id: "campo", nome: "Campo com a lista", tipo: "texto", ex: "corpo.itens", obrigatorio: true }] },
  { id: "aggregate", nome: "Agrupar itens", grupo: "dados", icone: "Group", cor: AZ, desc: "Junta todos os itens numa lista só", palavras: "aggregate", campos: [{ id: "campo", nome: "Nome da lista", tipo: "texto", padrao: "itens", obrigatorio: true }] },
  { id: "sort", nome: "Ordenar", grupo: "dados", icone: "ArrowDownUp", cor: AZ, desc: "Põe os itens em ordem", campos: [{ id: "campo", nome: "Campo", tipo: "texto", obrigatorio: true }, { id: "ordem", nome: "Ordem", tipo: "select", padrao: "asc", opcoes: [["asc", "Crescente"], ["desc", "Decrescente"]] }] },
  { id: "limit", nome: "Limitar", grupo: "dados", icone: "ListEnd", cor: AZ, desc: "Fica só com os primeiros itens", campos: [{ id: "quantos", nome: "Quantos", tipo: "numero", padrao: 10 }] },
  { id: "dedupe", nome: "Tirar repetidos", grupo: "dados", icone: "CopyMinus", cor: AZ, desc: "Remove itens com o mesmo valor", campos: [{ id: "campo", nome: "Campo", tipo: "texto", ex: "contato.telefone", obrigatorio: true }] },
  { id: "datetime", nome: "Data e hora", grupo: "dados", icone: "CalendarDays", cor: AZ, desc: "Soma tempo a uma data e escreve no formato que quiser", campos: [{ id: "data", nome: "Data", tipo: "texto", ex: "vazio usa agora" }, { id: "somar", nome: "Somar", tipo: "numero", padrao: 0 }, { id: "unidade", nome: "Unidade", tipo: "select", padrao: "dias", opcoes: [["minutos", "minutos"], ["horas", "horas"], ["dias", "dias"]] }, { id: "formato", nome: "Formato", tipo: "texto", padrao: "dd/MM/yyyy HH:mm" }, { id: "campo", nome: "Guardar em", tipo: "texto", padrao: "data", obrigatorio: true }] },
  // integrações
  { id: "http", nome: "Requisição HTTP", grupo: "integracao", icone: "Globe", cor: R, desc: "Chama a API de outro sistema", palavras: "http request api get post", campos: [{ id: "metodo", nome: "Método", tipo: "select", padrao: "GET", opcoes: ["GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => [m, m]) }, { id: "url", nome: "Endereço", tipo: "texto", ex: "https://", obrigatorio: true }, { id: "credencial", nome: "Credencial", tipo: "credencial" }, { id: "parametros", nome: "Parâmetros do endereço", tipo: "campos" }, { id: "cabecalhos", nome: "Cabeçalhos", tipo: "campos", dica: "Chave secreta vai em Credencial, não aqui." }, { id: "corpo", nome: "Corpo em JSON", tipo: "codigo", ex: "{ \"nome\": \"{{ $json.contato.nome }}\" }", se: ["metodo", "POST", "PUT", "PATCH", "DELETE"] }] },
  { id: "ai", nome: "Resposta com IA", grupo: "integracao", icone: "Sparkles", cor: "#c084fc", desc: "A IA lê a conversa e escreve um texto", palavras: "ia inteligência gpt", campos: [{ id: "prompt", nome: "Instrução", tipo: "area", ex: "Somos uma loja de móveis. Responda com simpatia." }, { id: "enviar", nome: "Enviar ao cliente", tipo: "sim", padrao: false, dica: "Desligado, o texto fica em resposta_ia para usar no próximo passo." }] },
  { id: "respond", nome: "Responder ao webhook", grupo: "integracao", icone: "Reply", cor: P, desc: "Define o que o sistema que chamou recebe de volta", campos: [{ id: "status", nome: "Código", tipo: "numero", padrao: 200 }, { id: "corpo", nome: "Corpo em JSON", tipo: "codigo", padrao: "{ \"ok\": true }" }] },
  // anotação
  { id: "nota", nome: "Anotação", grupo: "logica", icone: "StickyNote", cor: "#fde68a", desc: "Um lembrete no desenho, não executa nada", palavras: "sticky note comentário", campos: [{ id: "texto", nome: "Texto", tipo: "area" }] },
]
const POR_ID = new Map(TIPOS.map((t) => [t.id, t]))
export const tipoDe = (id: string) => POR_ID.get(id)
export const ehGatilho = (n: { tipo: string }) => tipoDe(n.tipo)?.grupo === "gatilho"
export function saidasDe(n: { tipo: string; config?: any; aoErro?: string }): string[] {
  const base = n.tipo === "switch" ? [...(n.config?.casos || []).map((c: any, i: number) => c?.nome || `caminho ${i + 1}`), "outros"] : tipoDe(n.tipo)?.saidas || [n.tipo === "nota" || n.tipo === "stop" ? "" : "saída"].filter(Boolean)
  return n.aoErro === "saida" && !ehGatilho(n) ? [...base, "erro"] : base
}
export const entradasDe = (n: { tipo: string }): string[] => (ehGatilho(n) || n.tipo === "nota" ? [] : tipoDe(n.tipo)?.entradas || ["entrada"])
export const campoAparece = (c: Campo, config: any) => !c.se || c.se.slice(1).includes(String(config?.[c.se[0]] ?? tipoPadrao(c.se[0], config)))
const tipoPadrao = (id: string, _: any) => (id === "modo" ? "dia" : id === "metodo" ? "GET" : "")
export const configPadrao = (tipo: string) => Object.fromEntries((tipoDe(tipo)?.campos || []).filter((c) => c.padrao !== undefined).map((c) => [c.id, structuredClone(c.padrao)]))

/** A automação antiga (um gatilho e uma lista de ações) vira um desenho em linha. */
export function paraGrafo(a: { trigger_type?: string; trigger_config?: any; actions?: any }): Grafo {
  const g = a.actions
  if (g && !Array.isArray(g) && g.v === 2) return { v: 2, nos: g.nos || [], ligacoes: g.ligacoes || [] }
  const { motor, desde, ultimo, ...c } = a.trigger_config || {}, tipo = tipoDe(a.trigger_type || "")?.grupo === "gatilho" ? a.trigger_type! : "manual"
  const nos: NoA[] = [{ id: "g", tipo, nome: tipoDe(tipo)!.nome, x: 0, y: 0, config: { ...configPadrao(tipo), ...c } }], ligacoes: LigacaoA[] = []
  const usados = new Set([nos[0].nome])
  ;(Array.isArray(g) ? g : []).forEach((x: any, i: number) => {
    const t = tipoDe(x?.type)
    if (!t) return
    nos.push({ id: `a${i}`, tipo: t.id, nome: nomeLivre(t.nome, usados), x: 224 * nos.length, y: 0, config: { ...configPadrao(t.id), ...(x.config || {}) } })
    ligacoes.push({ de: nos[nos.length - 2].id, saida: 0, para: `a${i}`, entrada: 0 })
  })
  return { v: 2, nos, ligacoes }
}
export function nomeLivre(nome: string, usados: Set<string>): string {
  let n = nome, i = 1
  while (usados.has(n)) n = `${nome} ${++i}`
  usados.add(n)
  return n
}

/** Deixa só o que o motor entende, dentro dos limites. Nulo quando o desenho não presta. */
export function limparGrafo(v: any): Grafo | null {
  if (!v || !Array.isArray(v.nos) || !Array.isArray(v.ligacoes) || v.nos.length > 150 || v.ligacoes.length > 400 || JSON.stringify(v).length > 400000) return null
  const ids = new Set<string>(), nomes = new Set<string>(), num = (x: any) => Math.round(Math.max(-1e5, Math.min(1e5, Number(x) || 0)))
  const nos: NoA[] = []
  for (const n of v.nos) {
    if (!tipoDe(n?.tipo) || !/^[\w-]{1,40}$/.test(String(n.id)) || ids.has(n.id)) return null
    ids.add(n.id)
    nos.push({ id: n.id, tipo: n.tipo, nome: nomeLivre(String(n.nome || tipoDe(n.tipo)!.nome).trim().slice(0, 60) || "Passo", nomes), x: num(n.x), y: num(n.y), config: n.config && typeof n.config === "object" && !Array.isArray(n.config) ? n.config : {},
      ...(n.desligado ? { desligado: true } : {}), ...(n.notas ? { notas: String(n.notas).slice(0, 1000) } : {}), ...(["seguir", "saida"].includes(n.aoErro) ? { aoErro: n.aoErro } : {}), ...(Number(n.tentar) > 0 ? { tentar: Math.min(3, Number(n.tentar)) } : {}), ...(Array.isArray(n.fixado) ? { fixado: n.fixado.slice(0, 50) } : {}) })
  }
  const por = new Map(nos.map((n) => [n.id, n])), vistas = new Set<string>()
  const ligacoes: LigacaoA[] = v.ligacoes.map((l: any) => ({ de: String(l.de), saida: Number(l.saida) || 0, para: String(l.para), entrada: Number(l.entrada) || 0 })).filter((l: LigacaoA) => {
    const a = por.get(l.de), b = por.get(l.para), k = JSON.stringify(l)
    return !!a && !!b && l.saida < saidasDe(a).length && l.entrada < entradasDe(b).length && !vistas.has(k) && !!vistas.add(k)
  })
  return { v: 2, nos, ligacoes }
}

const vazio = (v: any) => v === undefined || v === null || (typeof v === "string" ? !v.trim() : Array.isArray(v) ? !v.length : false)
/** O que falta preencher em cada passo. Passo solto ou desligado não impede de ligar. */
export function problemas(g: Grafo): { no: string; texto: string }[] {
  const p: { no: string; texto: string }[] = [], alcanca = new Set(g.nos.filter((n) => ehGatilho(n) && !n.desligado).map((n) => n.id))
  if (!alcanca.size) p.push({ no: "", texto: "Falta um gatilho para a automação começar." })
  for (let mudou = true; mudou;) { mudou = false; for (const l of g.ligacoes) if (alcanca.has(l.de) && !alcanca.has(l.para)) { alcanca.add(l.para); mudou = true } }
  for (const n of g.nos) if (alcanca.has(n.id) && !n.desligado) {
    for (const c of tipoDe(n.tipo)!.campos) if (c.obrigatorio && campoAparece(c, n.config) && vazio(n.config[c.id])) p.push({ no: n.id, texto: `${n.nome}: preencha ${c.nome.toLowerCase()}.` })
    if (n.tipo === "cron" && n.config.modo === "cron" && n.config.cron && !cronValido(n.config.cron)) p.push({ no: n.id, texto: `${n.nome}: a expressão cron não é válida.` })
  }
  if (alcanca.size && !g.nos.some((n) => alcanca.has(n.id) && !ehGatilho(n))) p.push({ no: "", texto: "Ligue ao menos um passo ao gatilho." })
  return p
}

// ── Agenda ───────────────────────────────────────────────────────────────────
function campoCron(txt: string, de: number, ate: number): Set<number> | null {
  const s = new Set<number>()
  for (const parte of txt.split(",")) {
    const m = /^(\*|\d+)(?:-(\d+))?(?:\/(\d+))?$/.exec(parte)
    if (!m) return null
    const passo = Number(m[3] || 1), a = m[1] === "*" ? de : Number(m[1]), b = m[1] === "*" ? ate : m[2] !== undefined ? Number(m[2]) : m[3] ? ate : a
    if (!passo || a < de || b > ate || a > b) return null
    for (let i = a; i <= b; i += passo) s.add(i)
  }
  return s
}
const partesCron = (e: string) => { const p = String(e || "").trim().split(/\s+/); if (p.length !== 5) return null; const r = [campoCron(p[0], 0, 59), campoCron(p[1], 0, 23), campoCron(p[2], 1, 31), campoCron(p[3], 1, 12), campoCron(p[4].replace(/7/g, "0"), 0, 6)]; return r.every(Boolean) ? { r: r as Set<number>[], p } : null }
export const cronValido = (e: string) => !!partesCron(e)
export function cronDe(c: any): string {
  const [h, m] = String(c?.hora || "09:00").split(":").map((x) => Math.max(0, Number(x) || 0)), n = Math.max(1, Math.round(Number(c?.cada) || 30))
  if (c?.modo === "minutos") return `*/${Math.min(59, Math.max(5, n))} * * * *`
  if (c?.modo === "horas") return `0 */${Math.min(23, n)} * * *`
  if (c?.modo === "cron") return String(c.cron || "")
  return `${Math.min(59, m || 0)} ${Math.min(23, h)} * * ${c?.modo === "semana" ? String(c.dias || "1").replace(/[^\d,-]/g, "") || "1" : "*"}`
}
/** Algum minuto entre `ultimo` e agora casa com a agenda? Olha no máximo os 10 minutos passados. Fuso de Brasília. */
export function venceu(c: any, ultimo: string | undefined, agora = Date.now()): boolean {
  const x = partesCron(cronDe(c))
  if (!x) return false
  const u = ultimo ? Date.parse(ultimo) : agora - 60000
  if (agora - u < 4 * 60000 && ultimo) return false
  for (let t = Math.floor(agora / 60000) * 60000; t > u && t > agora - 10 * 60000; t -= 60000) {
    const d = new Date(t - 3 * 3600000), dm = x.r[2].has(d.getUTCDate()), ds = x.r[4].has(d.getUTCDay())
    const dia = x.p[2] !== "*" && x.p[4] !== "*" ? dm || ds : dm && ds
    if (x.r[0].has(d.getUTCMinutes()) && x.r[1].has(d.getUTCHours()) && x.r[3].has(d.getUTCMonth() + 1) && dia) return true
  }
  return false
}

/** Lê "corpo.itens[0].nome" dentro de um item. */
export const ler = (o: any, caminho: string): any => String(caminho || "").replace(/^\$json\.?/, "").replace(/\[(\w+)\]/g, ".$1").split(".").filter(Boolean).reduce((v, k) => (v !== null && typeof v === "object" && Object.prototype.hasOwnProperty.call(v, k) ? v[k] : undefined), o)
export function gravarEm(o: any, caminho: string, valor: any): any {
  const p = String(caminho).split(".").filter(Boolean), novo = structuredClone(o)
  if (!p.length || p.some((k) => ["__proto__", "constructor", "prototype"].includes(k))) return novo
  let v = novo
  for (const k of p.slice(0, -1)) { if (v[k] === null || typeof v[k] !== "object") v[k] = {}; v = v[k] }
  v[p.at(-1)!] = valor
  return novo
}

export type RegistroNo = { s: "ok" | "erro" | "espera"; ms: number; n: number; entrada?: Item[]; saidas: Item[][]; totais: number[]; erro?: string; avisos?: string[] }
export type Execucao = { v: 2; nos: Record<string, RegistroNo>; ordem: string[]; simulada?: boolean; teste?: boolean; ms?: number; espera?: any; grafo?: Grafo }
