import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { faltaNoPlano, getUserFromRequest } from "@/lib/saas"
import { canalDe, separar } from "@/lib/wa-contatos"
import { nomeDe } from "@/lib/formato"
import { rateLimit } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"
export const maxDuration = 60

const FUSO = "America/Sao_Paulo", DIA = 86400000, MAX = 40000
const diaDe = (d: Date | number) => new Date(d).toLocaleDateString("en-CA", { timeZone: FUSO })
const relogio = new Intl.DateTimeFormat("en-US", { timeZone: FUSO, weekday: "short", hour: "2-digit", hourCycle: "h23" })
const SEMANA = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const mediana = (l: number[]) => (l.length ? l[Math.floor(l.length / 2)] : null)
const ORDEM = ["novo", "em_conversa", "qualificado", "proposta", "ganho"]

/** Relatório completo de um período livre (?de=2026-01-01&ate=2026-01-31&etiqueta=&canal=), comparado com o período de mesmo tamanho logo antes. */
export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const falta = await faltaNoPlano(user, "real_time_metrics")
  if (falta) return falta
  if (!(await rateLimit(`relat:${user.id}`, 40, 60000)).ok) return NextResponse.json({ error: "Muitos pedidos. Espere um minuto." }, { status: 429 })
  const q = new URL(req.url).searchParams, hoje = diaDe(Date.now()), vale = (s: string | null) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(+new Date(`${s}T00:00:00-03:00`)) ? s : null)
  let ate = vale(q.get("ate")) || hoje, de = vale(q.get("de")) || diaDe(+new Date(`${ate}T12:00:00-03:00`) - 29 * DIA)
  if (ate > hoje) ate = hoje
  if (de > ate) de = ate
  const inicio = +new Date(`${de}T00:00:00-03:00`), fim = +new Date(`${ate}T00:00:00-03:00`) + DIA, dias = Math.round((fim - inicio) / DIA)
  if (dias > 400) return NextResponse.json({ error: "Escolha até 13 meses." }, { status: 400 })
  const antes = inicio - dias * DIA, etiqueta = (q.get("etiqueta") || "").slice(0, 60), canal = ["whatsapp", "telegram", "instagram"].includes(q.get("canal") || "") ? q.get("canal") : null
  const db = createAdminClient(), dono = user.id

  /** Lê tudo em partes, seis de cada vez. */
  const paginas = async (tabela: string, colunas: string, coluna: string, entre?: [number, number]) => {
    const parte = (i: number) => { let x = db.from(tabela).select(colunas, i ? undefined : { count: "exact" }).eq("user_id", dono).order(coluna, { ascending: false }).order("id").range(i * 1000, i * 1000 + 999); if (entre) x = x.gte(coluna, new Date(entre[0]).toISOString()).lt(coluna, new Date(entre[1]).toISOString()); return x }
    const { data, count } = await parte(0), tudo: any[] = [...(data || [])], n = Math.min(MAX / 1000, Math.ceil((count || 0) / 1000))
    for (let i = 1; i < n; i += 6) for (const r of await Promise.all(Array.from({ length: Math.min(6, n - i) }, (_, k) => parte(i + k)))) tudo.push(...(r.data || []))
    return { l: tudo, cortado: (count || 0) > MAX }
  }
  const [ct, cv, ld, ms, bc] = await Promise.all([
    paginas("contacts", "id,name,phone,wa_id,avatar_url,tags,created_at", "created_at"),
    paginas("conversations", "id,contact_id,last_message,last_message_at,status,unread", "last_message_at"),
    paginas("leads", "id,contact_id,name,phone,stage,value,created_at,updated_at", "created_at"),
    paginas("messages", "id,conversation_id,direction,status,created_at", "created_at", [antes, fim]),
    db.from("broadcasts").select("id,name,status,created_at").eq("user_id", dono).gte("created_at", new Date(inicio).toISOString()).lt("created_at", new Date(fim).toISOString()).order("created_at", { ascending: false }).limit(20).then((r) => r.data || []),
  ])
  const pessoas = new Map<string, any>(), etiquetas = new Set<string>(), canais = new Set<string>()
  for (const c of ct.l) {
    if (String(c.wa_id).endsWith("@g.us")) continue // grupo não é atendimento
    for (const t of c.tags || []) etiquetas.add(t)
    c.canal = canalDe(c.wa_id) || "whatsapp"; canais.add(c.canal)
    if ((!etiqueta || (c.tags || []).includes(etiqueta)) && (!canal || c.canal === canal)) pessoas.set(c.id, c)
  }
  const convs = new Map<string, any>(cv.l.filter((c) => pessoas.has(c.contact_id)).map((c) => [c.id, c])), leads = ld.l.filter((l) => (l.contact_id ? pessoas.has(l.contact_id) : !etiqueta && !canal))
  const todas = ms.l.filter((m) => convs.has(m.conversation_id)).map((m) => ({ ...m, t: +new Date(m.created_at) })).sort((a, b) => a.t - b.t)

  const resumir = (a: number, b: number) => {
    const l = todas.filter((m) => m.t >= a && m.t < b), em = (s: string) => +new Date(s) >= a && +new Date(s) < b
    // da primeira mensagem sem resposta até a nossa seguinte; acima de um dia não conta como espera
    const abertas = new Map<string, number>(), esperas: number[] = []
    for (const m of l) if (m.direction === "in") { if (!abertas.has(m.conversation_id)) abertas.set(m.conversation_id, m.t) } else if (abertas.has(m.conversation_id)) { const e = m.t - abertas.get(m.conversation_id)!; abertas.delete(m.conversation_id); if (e < DIA) esperas.push(e / 60000) }
    esperas.sort((x, y) => x - y)
    const ganhos = leads.filter((x) => x.stage === "ganho" && em(x.updated_at || x.created_at)), perdidos = leads.filter((x) => x.stage === "perdido" && em(x.updated_at || x.created_at)), valor = ganhos.reduce((s, x) => s + (x.value || 0), 0)
    const ciclos = ganhos.map((x) => (+new Date(x.updated_at) - +new Date(x.created_at)) / DIA).filter((x) => x >= 0).sort((x, y) => x - y)
    return {
      l, esperas, ganhos,
      n: {
        mensagens: l.length, recebidas: l.filter((m) => m.direction === "in").length, enviadas: l.filter((m) => m.direction === "out").length, conversas: new Set(l.map((m) => m.conversation_id)).size,
        contatos: [...pessoas.values()].filter((c) => em(c.created_at)).length, leads: leads.filter((x) => em(x.created_at)).length, ganhos: ganhos.length, perdidos: perdidos.length, valor, ticket: ganhos.length ? Math.round(valor / ganhos.length) : 0,
        conversao: ganhos.length + perdidos.length ? Math.round((ganhos.length / (ganhos.length + perdidos.length)) * 100) : null, resposta: esperas.length ? Math.round(mediana(esperas)!) : null, respostas: esperas.length, rapidas: esperas.length ? Math.round((esperas.filter((e) => e <= 5).length / esperas.length) * 100) : null, ciclo: ciclos.length ? Math.round(mediana(ciclos)! * 10) / 10 : null,
      },
    }
  }
  const agora = resumir(inicio, fim), passado = resumir(antes, inicio)

  // série: por dia até 45 dias, por semana até 200, por mês depois
  const passo = dias <= 45 ? "dia" : dias <= 200 ? "semana" : "mes", chave = (t: number) => (passo === "dia" ? diaDe(t) : passo === "semana" ? String(Math.floor((t - inicio) / (7 * DIA))) : diaDe(t).slice(0, 7))
  const serie = new Map<string, { nome: string; in: number; out: number; antes: number; leads: number; valor: number }>()
  for (let t = inicio + DIA / 2; t < fim; t += DIA) if (!serie.has(chave(t))) serie.set(chave(t), { nome: new Date(t).toLocaleDateString("pt-BR", passo === "mes" ? { month: "short", year: "2-digit", timeZone: FUSO } : { day: "2-digit", month: "2-digit", timeZone: FUSO }).replace(".", "").replace(" de ", " "), in: 0, out: 0, antes: 0, leads: 0, valor: 0 })
  const mapa = Array.from({ length: 7 }, () => Array(24).fill(0) as number[])
  for (const m of agora.l) {
    const f = serie.get(chave(m.t)); if (f) f[m.direction === "out" ? "out" : "in"]++
    if (m.direction === "in") { const p = relogio.formatToParts(m.t); mapa[SEMANA.indexOf(p.find((x) => x.type === "weekday")!.value)][Number(p.find((x) => x.type === "hour")!.value) % 24]++ }
  }
  for (const m of passado.l) { const f = serie.get(chave(m.t + dias * DIA)); if (f) f.antes++ }
  for (const l of leads) { const f = +new Date(l.created_at) >= inicio && serie.get(chave(+new Date(l.created_at))); if (f) f.leads++ }
  for (const l of agora.ganhos) { const f = serie.get(chave(+new Date(l.updated_at || l.created_at))); if (f) f.valor += l.value || 0 }

  const faixas = [["até 5 min", 5], ["5 a 30 min", 30], ["30 min a 1 h", 60], ["1 a 4 h", 240], ["mais de 4 h", 1441]] as const
  const espera = faixas.map(([nome, max], i) => ({ nome, n: agora.esperas.filter((e) => e <= max && e > (i ? faixas[i - 1][1] : -1)).length }))

  // por pessoa e por etiqueta
  const porPessoa = new Map<string, { in: number; out: number }>()
  for (const m of agora.l) { const id = convs.get(m.conversation_id).contact_id, x = porPessoa.get(id) || { in: 0, out: 0 }; x[m.direction === "out" ? "out" : "in"]++; porPessoa.set(id, x) }
  const vendido = new Map<string, number>(); for (const l of agora.ganhos) if (l.contact_id) vendido.set(l.contact_id, (vendido.get(l.contact_id) || 0) + (l.value || 0))
  const cartao = (c: any) => ({ id: c.id, nome: nomeDe(c), telefone: c.phone, wa_id: c.wa_id, foto: c.avatar_url })
  const maiores = [...porPessoa].sort((a, b) => b[1].in + b[1].out - a[1].in - a[1].out).slice(0, 15).map(([id, n]) => ({ ...cartao(pessoas.get(id)), ...n, valor: vendido.get(id) || 0 }))
  const porEtiqueta = [...etiquetas].map((nome) => { const l = [...pessoas.values()].filter((c) => (c.tags || []).includes(nome)); return { nome, contatos: l.length, mensagens: l.reduce((s, c) => s + (porPessoa.get(c.id)?.in || 0) + (porPessoa.get(c.id)?.out || 0), 0), valor: l.reduce((s, c) => s + (vendido.get(c.id) || 0), 0) } }).filter((e) => e.contatos).sort((a, b) => b.mensagens - a.mensagens || b.contatos - a.contatos).slice(0, 20)
  const porCanal = [...canais].map((nome) => { const l = [...pessoas.values()].filter((c) => c.canal === nome); return { nome, contatos: l.length, mensagens: l.reduce((s, c) => s + (porPessoa.get(c.id)?.in || 0) + (porPessoa.get(c.id)?.out || 0), 0) } }).filter((c) => c.contatos)

  // quem escreveu por último e ainda não teve resposta, dentro do período
  const ultima = new Map<string, any>(); for (const m of agora.l) ultima.set(m.conversation_id, m)
  const esperando = [...ultima.values()].filter((m) => m.direction === "in" && convs.get(m.conversation_id).status !== "archived").sort((a, b) => a.t - b.t), agoraMs = Date.now()
  const parados = leads.filter((l) => !["ganho", "perdido"].includes(l.stage) && agoraMs - +new Date(l.updated_at || l.created_at) > 7 * DIA).sort((a, b) => (b.value || 0) - (a.value || 0) || +new Date(a.updated_at) - +new Date(b.updated_at))

  // funil: dos leads criados no período, quantos passaram por cada etapa (quem ganhou passou por todas)
  const criados = leads.filter((l) => +new Date(l.created_at) >= inicio && +new Date(l.created_at) < fim)
  const funil = ORDEM.map((id, i) => ({ id, n: criados.filter((l) => ORDEM.indexOf(l.stage) >= i).length + (i === 0 ? criados.filter((l) => l.stage === "perdido").length : 0) }))
  const abertos = ORDEM.slice(0, 4).map((id) => { const l = leads.filter((x) => x.stage === id); return { id, n: l.length, valor: l.reduce((s, x) => s + (x.value || 0), 0) } })
  const saidas = agora.l.filter((m) => m.direction === "out"), recibo = (s: string[]) => saidas.filter((m) => s.includes(m.status)).length

  const campanhas = await Promise.all(bc.map(async (b: any) => {
    const conta = async (s: string[]) => (await db.from("broadcast_recipients").select("id", { count: "exact", head: true }).eq("broadcast_id", b.id).in("status", s)).count || 0
    const [enviadas, entregues, lidas, falhas, { data: r }] = await Promise.all([conta(["sent", "delivered", "read"]), conta(["delivered", "read"]), conta(["read"]), conta(["failed"]), db.from("broadcast_recipients").select("contact_id,sent_at").eq("broadcast_id", b.id).not("sent_at", "is", null).limit(1000)])
    const foi = new Map((r || []).map((x: any) => [x.contact_id, +new Date(x.sent_at)])), respondeu = new Set<string>()
    for (const m of agora.l) if (m.direction === "in") { const id = convs.get(m.conversation_id).contact_id, t = foi.get(id) as number | undefined; if (t && m.t > t && m.t < t + 3 * DIA) respondeu.add(id) }
    return { id: b.id, nome: b.name, em: b.created_at, enviadas, entregues, lidas, falhas, responderam: respondeu.size }
  }))
  // o tipo das mensagens vem de contagens no banco, sem trazer o texto delas
  const tipos = etiqueta || canal ? [] : (await Promise.all([["Fotos", "[imagem]"], ["Áudios", "[áudio]"], ["Vídeos", "[vídeo]"], ["Documentos", "[documento]"], ["Figurinhas", "[figurinha]"]].map(async ([nome, marca]) => ({ nome, n: (await db.from("messages").select("id", { count: "exact", head: true }).eq("user_id", dono).like("body", `${marca}%`).gte("created_at", new Date(inicio).toISOString()).lt("created_at", new Date(fim).toISOString())).count || 0 })))).filter((t) => t.n)

  const { data: perfil } = await db.from("profiles").select("settings").eq("id", dono).maybeSingle(), mes = hoje.slice(0, 7)
  const noMes = leads.filter((l) => l.stage === "ganho" && diaDe(+new Date(l.updated_at || l.created_at)).startsWith(mes)).reduce((s, l) => s + (l.value || 0), 0)
  return NextResponse.json({
    meta: { alvo: Number(perfil?.settings?.meta_vendas) || 0, feito: noMes },
    de, ate, dias, passo, cortado: ms.cortado || ct.cortado, agora: agora.n, antes: passado.n, serie: [...serie.values()], mapa, espera, maiores, porEtiqueta, porCanal, funil, abertos, campanhas, tipos,
    recibos: { enviadas: saidas.length, entregues: recibo(["delivered", "read"]), lidas: recibo(["read"]), falhas: recibo(["failed"]) }, etiquetas: [...etiquetas].sort((a, b) => a.localeCompare(b, "pt-BR")), canais: [...canais],
    esperando: { n: esperando.length, itens: esperando.slice(0, 12).map((m) => { const c = convs.get(m.conversation_id); return { ...cartao(pessoas.get(c.contact_id)), conversa: c.id, texto: separar(c.last_message || "").texto.slice(0, 90), desde: m.created_at } }) },
    parados: { n: parados.length, itens: parados.slice(0, 12).map((l) => ({ id: l.id, contato: l.contact_id, nome: nomeDe(l), etapa: l.stage, valor: l.value || 0, desde: l.updated_at || l.created_at })) },
  })
}
