import { createAdminClient } from "@/lib/supabase"
import { COMPARACAO, TEXTO_DOS_PLANOS } from "@/lib/planos"

export type PlanoSite = { slug: string; nome: string; mes: number; ano: number; destaque: boolean; info: string; itens: [string, boolean][]; compara: (string | number | boolean)[] }
type Linha = { slug: string; name: string; price_month: number; price_year: number; highlighted: boolean; limits: Record<string, any>; sort_order: number }

// vale quando o banco não responde na hora de montar a página
const um = (slug: string, name: string, price_month: number, wa: number, contacts: number, pago: boolean, sort_order: number): Linha => ({ slug, name, price_month, price_year: price_month * 10, highlighted: slug === "pro", sort_order, limits: { wa_numbers: wa, contacts, campaigns: pago, automations: pago, ai_replies: pago, real_time_metrics: pago } })
const RESERVA = [um("inicial", "Inicial", 0, 1, 50, false, 0), um("starter", "Starter", 9700, 1, 100, false, 1), um("pro", "Pro", 19700, 5, -1, true, 2), um("enterprise", "Enterprise", 39700, -1, -1, true, 3)]
const conta = (n: number, um: string, varios: string) => (n === -1 ? `${varios[0].toUpperCase()}${varios.slice(1)} sem limite` : `${n} ${n === 1 ? um : varios}`)

/** Os planos do banco, os mesmos que o painel cobra, já no formato do site. */
export async function planosDoSite(): Promise<PlanoSite[]> {
  let linhas: Linha[] = RESERVA
  try {
    const { data } = await createAdminClient().from("app_plans").select("slug,name,price_month,price_year,highlighted,limits,sort_order").order("sort_order")
    if (data?.length) linhas = (data as Linha[]).filter((p) => TEXTO_DOS_PLANOS[p.slug])
  } catch { /* fica a reserva */ }
  return linhas.map((p) => {
    const l = p.limits || {}
    return {
      slug: p.slug, nome: p.name, mes: p.price_month / 100, ano: p.price_year / 100, destaque: !!p.highlighted, info: TEXTO_DOS_PLANOS[p.slug].info,
      itens: [[conta(l.wa_numbers ?? 1, "número de WhatsApp", "números de WhatsApp"), true], [l.contacts === -1 ? "Contatos sem limite" : `Até ${l.contacts ?? 50} contatos`, true], ["Conversas e funil", true], ["Telegram e Instagram", true], ["Campanhas", !!l.campaigns], ["Automações e fluxos", !!l.automations], ["Respostas com IA", !!l.ai_replies], ["Relatórios", !!l.real_time_metrics]],
      compara: COMPARACAO.flatMap((g) => g.linhas.map((x) => x.de(l, p.slug))),
    }
  })
}
