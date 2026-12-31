import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"
import { canalDe } from "@/lib/wa-contatos"
import { rateLimit } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"
export const maxDuration = 60

const FUSO = "America/Sao_Paulo", HORA = 3600000, DIA = 24 * HORA, MAX = 40
const diaDe = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: FUSO })
const meiaNoite = (d: string) => +new Date(`${d}T00:00:00-03:00`)
const mediana = (l: number[]) => (l.length ? Math.round([...l].sort((a, b) => a - b)[Math.floor(l.length / 2)]) : null)
const ORDEM = ["novo", "em_conversa", "qualificado", "proposta", "ganho"]

type Lead = { stage: string; value: number | null; contact_id: string | null; criado: number; mudou: number }
type Msg = { t: number; conv: string; contato: string; entrou: boolean }

/**
 * Números da visão geral (?de=2026-01-01&ate=2026-01-31&comparar=periodo|ano|nada&canal=).
 * Um dia sai por hora, até 45 por dia, até 200 por semana e depois por mês.
 */
export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  if (!(await rateLimit(`painel:${user.id}`, 90, 60000)).ok) return NextResponse.json({ error: "Muitos pedidos. Espere um minuto." }, { status: 429 })
  const q = new URL(req.url).searchParams, agora = Date.now(), hoje = diaDe(agora)
  const vale = (s: string | null) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(meiaNoite(s)) ? s : null)
  let ate = vale(q.get("ate")) || hoje, de = vale(q.get("de")) || diaDe(meiaNoite(ate) - 6 * DIA + HORA)
  if (ate > hoje) ate = hoje
  if (de > ate) de = ate
  const inicio = meiaNoite(de), fim = meiaNoite(ate) + DIA, dias = Math.round((fim - inicio) / DIA)
  if (dias > 400) return NextResponse.json({ error: "Escolha até 13 meses." }, { status: 400 })
  const comparar = q.get("comparar") === "ano" ? "ano" : q.get("comparar") === "nada" ? "nada" : "periodo"
  const salto = comparar === "ano" ? 365 * DIA : dias * DIA, antes = inicio - salto, compara = comparar !== "nada"
  const canal = ["whatsapp", "telegram", "instagram"].includes(q.get("canal") || "") ? q.get("canal") : null
  const db = createAdminClient(), dono = user.id
  let cortado = false

  /** Lê tudo em partes de mil, seis de cada vez. */
  const paginas = async (tabela: string, colunas: string, coluna: string, entre?: [number, number]) => {
    const parte = (i: number) => { let x = db.from(tabela).select(colunas, i ? undefined : { count: "exact" }).eq("user_id", dono).order(coluna, { ascending: false }).order("id").range(i * 1000, i * 1000 + 999); if (entre) x = x.gte(coluna, new Date(entre[0]).toISOString()).lt(coluna, new Date(entre[1]).toISOString()); return x }
    const { data, count, error } = await parte(0), tudo: any[] = [...(data || [])], n = Math.min(MAX, Math.ceil((count || 0) / 1000))
    if (error) throw new Error(error.message)
    if ((count || 0) > MAX * 1000) cortado = true
    for (let i = 1; i < n; i += 6) for (const r of await Promise.all(Array.from({ length: Math.min(6, n - i) }, (_, k) => parte(i + k)))) tudo.push(...(r.data || []))
    return tudo
  }
  let lidos: any[][], conexoes: number, metaAlvo: number
  try {
    const [ct, cv, ld, ms, passadas, wa, perfil] = await Promise.all([
      paginas("contacts", "id,wa_id,tags,created_at", "created_at"),
      paginas("conversations", "id,contact_id,last_message_at", "last_message_at"),
      paginas("leads", "id,contact_id,stage,value,created_at,updated_at", "created_at"),
      paginas("messages", "id,conversation_id,direction,created_at", "created_at", [inicio, fim]),
      compara ? paginas("messages", "id,conversation_id,direction,created_at", "created_at", [antes, antes + (fim - inicio)]) : [],
      db.from("wa_connections").select("id", { count: "exact", head: true }).eq("user_id", dono).eq("status", "connected"),
      db.from("profiles").select("settings").eq("id", dono).maybeSingle(),
    ])
    lidos = [ct, cv, ld, [...ms, ...passadas]]; conexoes = wa.count || 0; metaAlvo = Number((perfil.data as any)?.settings?.meta_vendas) || 0
  } catch { return NextResponse.json({ error: "Não foi possível ler os números." }, { status: 503 }) }

  const pessoas = new Map<string, { canal: string; tags: string[]; criado: number }>(), canais = new Set<string>()
  for (const c of lidos[0]) {
    if (String(c.wa_id).endsWith("@g.us")) continue // grupo não é atendimento
    const k = canalDe(c.wa_id) || "whatsapp"; canais.add(k)
    if (!canal || k === canal) pessoas.set(c.id, { canal: k, tags: c.tags || [], criado: +new Date(c.created_at) })
  }
  const convs = new Map<string, string>(lidos[1].filter((c) => pessoas.has(c.contact_id)).map((c) => [c.id, c.contact_id]))
  const leads: Lead[] = lidos[2].filter((l) => (l.contact_id ? pessoas.has(l.contact_id) : !canal)).map((l) => ({ stage: l.stage, value: l.value, contact_id: l.contact_id, criado: +new Date(l.created_at), mudou: +new Date(l.updated_at || l.created_at) }))
  const msgs = new Map<string, Msg>()
  for (const m of lidos[3]) if (convs.has(m.conversation_id)) msgs.set(m.id, { t: +new Date(m.created_at), conv: m.conversation_id, contato: convs.get(m.conversation_id)!, entrou: m.direction === "in" })
  const todas = [...msgs.values()].sort((a, b) => a.t - b.t)

  /** Tudo o que se conta entre dois momentos. */
  const contar = (a: number, b: number) => {
    const l = todas.filter((m) => m.t >= a && m.t < b), dentro = (t: number) => t >= a && t < b
    const novos = leads.filter((x) => dentro(x.criado)), ganhos = leads.filter((x) => x.stage === "ganho" && dentro(x.mudou)), perdidos = leads.filter((x) => x.stage === "perdido" && dentro(x.mudou)), soma = (y: Lead[]) => y.reduce((s, x) => s + (x.value || 0), 0)
    // da primeira mensagem sem resposta até a nossa seguinte; acima de um dia não conta como espera
    const abertas = new Map<string, number>(), esperas: { t: number; min: number }[] = []
    for (const m of l) if (m.entrou) { if (!abertas.has(m.conv)) abertas.set(m.conv, m.t) } else if (abertas.has(m.conv)) { const t = abertas.get(m.conv)!; abertas.delete(m.conv); if (m.t - t < DIA) esperas.push({ t, min: (m.t - t) / 60000 }) }
    const valor = soma(ganhos), fechados = ganhos.length + perdidos.length
    return {
      l, novos, ganhos, esperas,
      n: {
        mensagens: l.length, recebidas: l.filter((m) => m.entrou).length, enviadas: l.filter((m) => !m.entrou).length, conversas: new Set(l.map((m) => m.conv)).size, contatos: [...pessoas.values()].filter((c) => dentro(c.criado)).length,
        leads: novos.length, criado: soma(novos), ganhos: ganhos.length, perdidos: perdidos.length, valor, perdido: soma(perdidos), ticket: ganhos.length ? Math.round(valor / ganhos.length) : null,
        conversao: fechados ? Math.round((ganhos.length / fechados) * 100) : null, resposta: mediana(esperas.map((e) => e.min)), respostas: esperas.length,
      },
    }
  }
  const atual = contar(inicio, fim), inteiro = compara ? contar(antes, antes + (fim - inicio)) : null
  // com o dia de hoje pela metade, compara até a mesma hora: meio dia contra um dia inteiro daria sempre queda
  const justo = compara && ate === hoje ? contar(antes, antes + (agora - inicio)).n : inteiro?.n || null

  const passo = dias === 1 ? "hora" : dias <= 45 ? "dia" : dias <= 200 ? "semana" : "mes"
  const mesDe = (t: number) => { const [y, m] = diaDe(t).split("-").map(Number); return y * 12 + m }, mes0 = mesDe(inicio)
  const lugar = (t: number) => (passo === "hora" ? Math.floor((t - inicio) / HORA) : passo === "dia" ? Math.floor((t - inicio) / DIA) : passo === "semana" ? Math.floor((t - inicio) / (7 * DIA)) : mesDe(t) - mes0)
  const total = lugar(fim - 1) + 1
  const nomeDo = (i: number) => {
    if (passo === "hora") return `${i} h`
    if (passo === "mes") return new Date(Date.UTC(Math.floor((mes0 + i - 1) / 12), (mes0 + i - 1) % 12, 15)).toLocaleDateString("pt-BR", { month: "short", year: "2-digit", timeZone: "UTC" }).replace(".", "").replace(" de ", " ")
    return new Date(inicio + i * (passo === "dia" ? 1 : 7) * DIA + DIA / 2).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: FUSO })
  }
  const linha = (r: ReturnType<typeof contar>, desloca: number, corta: boolean) => {
    const zero = () => Array(total).fill(0) as number[], s = { mensagens: zero(), leads: zero(), valor: zero(), ganhos: zero() }, vistas = Array.from({ length: total }, () => new Set<string>()), tempos = Array.from({ length: total }, () => [] as number[])
    const em = (t: number) => Math.max(0, Math.min(total - 1, lugar(t + desloca)))
    for (const m of r.l) { s.mensagens[em(m.t)]++; vistas[em(m.t)].add(m.conv) }
    for (const x of r.novos) s.leads[em(x.criado)]++
    for (const x of r.ganhos) { s.valor[em(x.mudou)] += x.value || 0; s.ganhos[em(x.mudou)]++ }
    for (const e of r.esperas) tempos[em(e.t)].push(e.min)
    // o que ainda não chegou fica vazio, e não zero: a linha para na hora de agora
    const ultimo = corta && fim > agora ? lugar(agora) : total, v = (l: (number | null)[]) => l.map((x, i) => (i > ultimo ? null : x))
    return { mensagens: v(s.mensagens), leads: v(s.leads), valor: v(s.valor), conversas: v(vistas.map((x) => x.size)), ticket: v(s.valor.map((x, i) => (s.ganhos[i] ? Math.round(x / s.ganhos[i]) : null))), resposta: v(tempos.map(mediana)) }
  }

  const porCanal = [...canais].filter((c) => !canal || c === canal).map((nome) => ({ nome, n: atual.l.filter((m) => pessoas.get(m.contato)!.canal === nome).length, antes: inteiro ? inteiro.l.filter((m) => pessoas.get(m.contato)!.canal === nome && (ate !== hoje || m.t < antes + (agora - inicio))).length : undefined })).sort((a, b) => b.n - a.n)
  const etiquetas = (l: Lead[]) => { const r = new Map<string, number>(); for (const x of l) for (const t of (x.contact_id && pessoas.get(x.contact_id)?.tags) || []) r.set(t, (r.get(t) || 0) + (x.value || 0)); return r }
  const eAgora = etiquetas(atual.ganhos), eAntes = inteiro ? etiquetas(inteiro.ganhos) : null
  const porEtiqueta = [...eAgora].filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([nome, n]) => ({ nome, n, antes: eAntes ? eAntes.get(nome) || 0 : undefined }))
  const funil = ORDEM.map((id, i) => ({ id, n: atual.novos.filter((l) => ORDEM.indexOf(l.stage) >= i).length + (i ? 0 : atual.novos.filter((l) => l.stage === "perdido").length) }))
  const abertos = ORDEM.slice(0, 4).map((id) => { const l = leads.filter((x) => x.stage === id); return { id, n: l.length, valor: l.reduce((s, x) => s + (x.value || 0), 0) } })
  const porHora = Array(24).fill(0) as number[]
  for (const m of atual.l) if (m.entrou) porHora[Math.floor((((m.t - 3 * HORA) % DIA) + DIA) % DIA / HORA)]++
  const esteMes = hoje.slice(0, 7), feito = leads.filter((l) => l.stage === "ganho" && diaDe(l.mudou).startsWith(esteMes)).reduce((s, l) => s + (l.value || 0), 0)

  return NextResponse.json({
    de, ate, dias, passo, comparar, cortado, canais: [...canais], antes: compara ? { de: diaDe(antes + HORA), ate: diaDe(antes + (fim - inicio) - HORA) } : null,
    nomes: Array.from({ length: total }, (_, i) => nomeDo(i)), agora: atual.n, passado: justo, serie: linha(atual, 0, true), serieAntes: inteiro ? linha(inteiro, salto, false) : null,
    porCanal, porEtiqueta, funil, abertos, porHora, meta: { alvo: metaAlvo, feito }, conexoes, contatos: pessoas.size,
    hoje: lidos[1].filter((c) => pessoas.has(c.contact_id) && +new Date(c.last_message_at) >= meiaNoite(hoje)).length,
  })
}
