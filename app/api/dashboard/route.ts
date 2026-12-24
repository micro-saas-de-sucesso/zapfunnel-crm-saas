import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"

export const dynamic = "force-dynamic"

const FUSO = "America/Sao_Paulo"
const diaDe = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: FUSO })
const DIA = 86400000

/** Números do período (?dias=7, 30, 90 ou 365). Os cartões de "agora" não dependem dele. */
export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const pedido = Number(new URL(req.url).searchParams.get("dias"))
  const dias = [7, 30, 90, 365].includes(pedido) ? pedido : 7
  const db = createAdminClient()
  const hoje = diaDe(new Date())
  const desde = new Date(new Date(`${hoje}T00:00:00-03:00`).getTime() - (dias - 1) * DIA)

  const paginas = async (tabela: string, colunas: string, coluna: string, inicio?: Date) => {
    const tudo: any[] = []
    for (let de = 0; de < 30000; de += 1000) {
      let q = db.from(tabela).select(colunas).eq("user_id", user.id).order(coluna).range(de, de + 999)
      if (inicio) q = q.gte(coluna, inicio.toISOString())
      const { data } = await q
      tudo.push(...(data || []))
      if ((data?.length || 0) < 1000) break
    }
    return tudo
  }
  const antes = new Date(desde.getTime() - dias * DIA), trinta = new Date(desde.getTime() - (30 - dias) * DIA)
  // conversa de grupo não é atendimento: fica fora dos números
  const { data: grupos } = await db.from("contacts").select("id,conversations(id)").eq("user_id", user.id).like("wa_id", "%@g.us").limit(1000)
  const deGrupo = new Set((grupos || []).flatMap((g: any) => (g.conversations || []).map((c: any) => c.id)))
  const [leads, tudo, convHoje, conexoes, contatos] = await Promise.all([
    paginas("leads", "stage,value,created_at,updated_at", "created_at"),
    paginas("messages", "direction,created_at,conversation_id", "created_at", antes < trinta ? antes : trinta),
    db.from("conversations").select("id").eq("user_id", user.id).gte("last_message_at", `${hoje}T00:00:00-03:00`),
    db.from("wa_connections").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "connected"),
    db.from("contacts").select("id", { count: "exact", head: true }).eq("user_id", user.id).not("wa_id", "like", "%@g.us"),
  ])

  const todas = tudo.filter((m) => !deGrupo.has(m.conversation_id))
  const msgs = todas.filter((m) => new Date(m.created_at) >= desde), anteriores = todas.filter((m) => { const d = new Date(m.created_at); return d >= antes && d < desde })

  const by_stage: Record<string, number> = { novo: 0, em_conversa: 0, qualificado: 0, proposta: 0, ganho: 0, perdido: 0 }
  for (const l of leads) by_stage[l.stage] = (by_stage[l.stage] || 0) + 1
  const noPeriodo = (d: string) => new Date(d) >= desde
  const ganhos = leads.filter((l) => l.stage === "ganho" && noPeriodo(l.updated_at || l.created_at))
  const perdidos = leads.filter((l) => l.stage === "perdido" && noPeriodo(l.updated_at || l.created_at)).length
  const decididos = ganhos.length + perdidos

  // 7 e 30 dias: por dia; 90: por semana; ano: por mês
  const chave = (d: string) => (dias === 365 ? d.slice(0, 7) : dias === 90 ? String(Math.floor((new Date(`${d}T12:00:00Z`).getTime() - new Date(`${diaDe(desde)}T12:00:00Z`).getTime()) / (7 * DIA))) : d)
  const faixas = new Map<string, { label: string; in: number; out: number; antes: number }>()
  for (let i = 0; i < dias; i++) {
    const d = diaDe(new Date(desde.getTime() + i * DIA + 12 * 3600000)), k = chave(d), data = new Date(`${d}T12:00:00Z`)
    if (!faixas.has(k)) faixas.set(k, { label: dias === 7 ? data.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "") : dias === 365 ? data.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "") : data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }), in: 0, out: 0, antes: 0 })
  }
  for (const m of msgs) { const f = faixas.get(chave(diaDe(new Date(m.created_at)))); if (f) f[m.direction === "out" ? "out" : "in"]++ }

  for (const m of anteriores) { const f = faixas.get(chave(diaDe(new Date(new Date(m.created_at).getTime() + dias * DIA)))); if (f) f.antes++ }

  // trinta dias em barras e a hora do dia em que as pessoas escrevem
  const porDia = new Map<string, number>(), por_hora = Array(24).fill(0)
  for (const m of todas) porDia.set(diaDe(new Date(m.created_at)), (porDia.get(diaDe(new Date(m.created_at))) || 0) + 1)
  const tira = Array.from({ length: 30 }, (_, i) => { const d = diaDe(new Date(new Date(`${hoje}T12:00:00-03:00`).getTime() - (29 - i) * DIA)); return { dia: d, n: porDia.get(d) || 0 } })
  for (const m of msgs) if (m.direction === "in") por_hora[Number(new Date(m.created_at).toLocaleString("en-US", { timeZone: FUSO, hour: "2-digit", hourCycle: "h23" })) % 24]++

  // tempo até a primeira resposta: da primeira mensagem sem resposta até a nossa seguinte. Acima de um dia não conta como espera.
  const abertas = new Map<string, number>(), esperas: number[] = []
  for (const m of msgs) {
    const t = new Date(m.created_at).getTime()
    if (m.direction === "in") { if (!abertas.has(m.conversation_id)) abertas.set(m.conversation_id, t) }
    else if (abertas.has(m.conversation_id)) { const e = t - abertas.get(m.conversation_id)!; abertas.delete(m.conversation_id); if (e < DIA) esperas.push(e) }
  }
  esperas.sort((a, b) => a - b)

  return NextResponse.json({
    tira, por_hora, resposta_min: esperas.length ? Math.round(esperas[Math.floor(esperas.length / 2)] / 60000) : null, respostas: esperas.length,
    messages_antes: anteriores.length, new_leads_antes: leads.filter((l) => new Date(l.created_at) >= antes && new Date(l.created_at) < desde).length,
    received: msgs.filter((m) => m.direction === "in").length,
    dias, active_leads: leads.filter((l) => !["ganho", "perdido"].includes(l.stage)).length, total_leads: leads.length, new_leads: leads.filter((l) => noPeriodo(l.created_at)).length,
    conversations_today: (convHoje.data || []).filter((c: any) => !deGrupo.has(c.id)).length, connections: conexoes.count || 0, contacts: contatos.count || 0, messages: msgs.length,
    by_stage, won: ganhos.length, lost: perdidos, won_value: ganhos.reduce((s, l) => s + (l.value || 0), 0),
    open_value: leads.filter((l) => !["ganho", "perdido"].includes(l.stage)).reduce((s, l) => s + (l.value || 0), 0),
    conversion: decididos ? Math.round((ganhos.length / decididos) * 100) : null, msg_series: [...faixas.values()],
  })
}
