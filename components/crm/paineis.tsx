"use client"

// Blocos de números do painel e dos relatórios. Todos leem o mesmo pedido (useDash).
import { ArrowDownRight, ArrowUpRight } from "lucide-react"
import { Area, Barras, Contar, Medidor, Segmentos, Selo, Tile } from "@/components/ui/bento"
import { ETAPAS, type Dash } from "@/hooks/use-dash"
import { duracao, numero, reais } from "@/lib/formato"
import { cn } from "@/lib/utils"

export function Variacao({ agora, antes, periodo }: { agora: number; antes: number; periodo: string }) {
  if (!antes) return <span className="text-[12px] text-muted-foreground">{agora ? `nada ${periodo}` : "sem movimento"}</span>
  const v = Math.round(((agora - antes) / antes) * 100), I = v < 0 ? ArrowDownRight : ArrowUpRight
  return <span className="flex items-center gap-2 text-[12px] text-muted-foreground"><Selo tom={v > 0 ? "verde" : v < 0 ? "ambar" : "neutro"}><I className="size-3" />{v > 0 ? "+" : ""}{v}%</Selo> contra {numero(antes)} {periodo}</span>
}
export const PERIODO: Record<number, string> = { 7: "na semana anterior", 30: "nos 30 dias anteriores", 90: "nos 90 dias anteriores", 365: "no ano anterior" }

export const Movimento = ({ d, className, acao }: { d: Dash; className?: string; acao?: React.ReactNode }) => (
  <Tile titulo="Mensagens" className={className} acao={acao}>
    <Area a={d.msg_series.map((m) => m.in + m.out)} b={d.dias <= 90 ? d.msg_series.map((m) => m.antes) : undefined} nomeA="Neste período" nomeB="Período anterior" rotulos={d.msg_series.map((m) => m.label)} altura={180} rodape={<Variacao agora={d.messages} antes={d.messages_antes} periodo={PERIODO[d.dias] || "antes"} />} />
  </Tile>
)
export const EtapasFunil = ({ d, className }: { d: Dash; className?: string }) => (
  <Tile titulo="Leads por etapa" className={className} acao={<span className="font-mono text-[22px] font-semibold leading-none tracking-[-0.03em]"><Contar valor={d.total_leads} /></span>}>
    <Segmentos partes={ETAPAS.map((e) => ({ id: e.id, nome: e.nome, n: d.by_stage[e.id] || 0, cor: e.cor, href: `/funil?stage=${e.id}` }))} />
  </Tile>
)
export const Conversao = ({ d, className }: { d: Dash; className?: string }) => (
  <Tile titulo="Conversão" className={className}>
    <Medidor pct={d.conversion ?? 0}><p className="mt-3 font-mono text-[34px] font-semibold leading-none tracking-[-0.04em]">{d.conversion === null ? "Sem dados" : <Contar valor={d.conversion} formato={(v) => `${v}%`} />}</p><p className="mt-2 text-[12px] text-muted-foreground">{d.conversion === null ? "aparece quando um lead for ganho ou perdido" : `${d.won} ${d.won === 1 ? "ganho" : "ganhos"} e ${d.lost} ${d.lost === 1 ? "perdido" : "perdidos"}`}</p></Medidor>
  </Tile>
)
/** Bloco na cor da marca: o que entrou de venda. */
export function Vendas({ d, className }: { d: Dash; className?: string }) {
  const total = d.won_value + d.open_value, cheias = total ? Math.round((d.won_value / total) * 10) : 0
  return (
    <section className={cn("flex min-w-0 flex-col justify-between gap-6 rounded-[26px] bg-primary p-5 text-primary-foreground", className)}>
      <h2 className="text-[13px] font-medium opacity-80">Vendas ganhas</h2>
      <div><p className="break-words font-mono text-[34px] font-semibold leading-none tracking-[-0.05em]"><Contar valor={d.won_value} formato={reais} /></p><p className="mt-2 text-[12px] opacity-80">{reais(d.open_value)} ainda em aberto</p></div>
      <div aria-hidden className="flex h-7 gap-1">{Array.from({ length: 10 }, (_, i) => <span key={i} className={cn("flex-1 rounded-[5px]", i < cheias ? "bg-primary-foreground" : "bg-[repeating-linear-gradient(135deg,currentColor_0_1px,transparent_1px_5px)] opacity-35")} />)}</div>
    </section>
  )
}
export const Resposta = ({ d, className }: { d: Dash; className?: string }) => (
  <Tile titulo="Tempo até responder" className={className}>
    <p className="mt-auto font-mono text-[30px] font-semibold leading-none tracking-[-0.04em]">{d.resposta_min === null ? "Sem dados" : duracao(d.resposta_min)}</p>
    <p className="mt-2 text-[12px] text-muted-foreground">{d.resposta_min === null ? "nenhuma resposta neste período" : `metade das ${numero(d.respostas)} respostas saiu em até esse tempo`}</p>
  </Tile>
)
export function Horarios({ d, className }: { d: Dash; className?: string }) {
  const maior = Math.max(...d.por_hora), pico = maior ? d.por_hora.indexOf(maior) : -1
  return <Tile titulo="Hora em que escrevem" acao={pico >= 0 && <Selo tom="lilas">pico às {pico} h</Selo>} className={className}><Barras rotulo="recebidas" unidade="mensagens" dados={d.por_hora.map((n, h) => ({ nome: `${h} h`, n }))} cor="var(--lilas)" destaque={pico} altura={90} /></Tile>
}
