"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { CalendarDays, CalendarSync, Download, MessagesSquare, QrCode, RefreshCw, Target } from "lucide-react"
import { authFetch } from "@/contexts/auth-context"
import { AppShell } from "@/components/crm/app-shell"
import { Area, Barras, Carregando, cartao, Deitadas, Delta, Detalhe, Falhou, Linha, Numero, Risco, SemDados, Selo, Tile, Vazio } from "@/components/ui/bento"
import { useAvisos } from "@/hooks/use-avisos"
import { etapa } from "@/hooks/use-dash"
import { usePainel, type Comparar, type Painel } from "@/hooks/use-painel"
import { quando } from "@/lib/datas"
import { baixarCsv, duracao, nomeDe, numero, reais } from "@/lib/formato"
import { datasDe, intervalo, PERIODOS, type Periodo } from "@/lib/periodos"
import { cn } from "@/lib/utils"
import { EscolherPeriodo, Filtro, Opcao } from "./filtros"
import { Foto } from "./foto"
import { botaoLeve } from "./janela"
import type { Lead } from "./janela-lead"
import { JanelaMeta } from "./janela-meta"

const CANAL: Record<string, string> = { whatsapp: "WhatsApp", telegram: "Telegram", instagram: "Instagram" }
const COMPARAR: { id: Comparar; nome: string; nota: string }[] = [{ id: "periodo", nome: "Período anterior", nota: "Os dias logo antes, na mesma quantidade" }, { id: "ano", nome: "Ano anterior", nota: "Os mesmos dias, um ano antes" }, { id: "nada", nome: "Sem comparação", nota: "Só o período escolhido" }]
const eixoReais = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 1 })
const eixoTempo = (m: number) => (m < 60 ? `${Math.round(m)} min` : `${(m / 60).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h`)
type Escolha = { periodo: Periodo; de: string; ate: string; comparar: Comparar; canal: string }
const inicial = (): Escolha => {
  // o período pronto é guardado pelo nome, para "Hoje" ser sempre o dia de hoje
  try { const x = JSON.parse(localStorage.getItem("zf-painel") || ""); if (PERIODOS.some((p) => p.id === x.periodo) && COMPARAR.some((c) => c.id === x.comparar)) { const [de, ate] = datasDe(x.periodo); return { periodo: x.periodo, de, ate, comparar: x.comparar, canal: "" } } } catch { /* primeira vez */ }
  const [de, ate] = datasDe("7"); return { periodo: "7", de, ate, comparar: "periodo", canal: "" }
}

export function PainelInicial() {
  // só aparece depois da entrada, já no navegador
  const [pronto, setPronto] = useState(false), [e, setE] = useState<Escolha>({ periodo: "7", de: "", ate: "", comparar: "periodo", canal: "" })
  useEffect(() => { setE(inicial()); setPronto(true) }, [])
  return pronto ? <Conteudo e={e} mudar={(x) => { const n = { ...e, ...x }; setE(n); if (n.periodo !== "livre") localStorage.setItem("zf-painel", JSON.stringify({ periodo: n.periodo, comparar: n.comparar })) }} /> : <AppShell title="Visão geral"><Esqueleto /></AppShell>
}

function Conteudo({ e, mudar }: { e: Escolha; mudar: (x: Partial<Escolha>) => void }) {
  const { d, erro, lendo, quando: hora, recarregar } = usePainel(e), [meta, setMeta] = useState(false)
  const pct = d?.meta.alvo ? Math.round((d.meta.feito / d.meta.alvo) * 100) : null
  return (
    <AppShell title="Visão geral" subtitle={hora ? `Atualizado hoje às ${hora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : undefined}
      acoes={<button type="button" onClick={() => setMeta(true)} disabled={!d} aria-label="Meta de vendas do mês" title={d?.meta.alvo ? `${reais(d.meta.feito)} de ${reais(d.meta.alvo)} neste mês` : "Criar a meta de vendas do mês"} className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-[13px] font-medium shadow-[0_1px_2px_rgb(0_0_0/.06)] outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"><Target className="size-4" /><span className="max-sm:hidden">{pct === null ? "Criar meta" : `Meta do mês: ${pct}%`}</span></button>}>
      <div className="relative mb-4 flex flex-wrap items-center gap-2">
        <Filtro icone={CalendarDays} rotulo="Período" texto={e.periodo === "livre" ? intervalo(e.de, e.ate) : PERIODOS.find((p) => p.id === e.periodo)!.nome}>{(fechar) => <EscolherPeriodo periodo={e.periodo} de={e.de} ate={e.ate} onMudar={(periodo, de, ate) => { mudar({ periodo, de, ate }); fechar() }} />}</Filtro>
        <Filtro icone={CalendarSync} rotulo="Comparar com" texto={e.comparar === "nada" ? "Sem comparação" : d?.antes && d.comparar === e.comparar ? intervalo(d.antes.de, d.antes.ate) : COMPARAR.find((c) => c.id === e.comparar)!.nome}>{(fechar) => <div className="sm:w-72">{COMPARAR.map((c) => <Opcao key={c.id} aqui={e.comparar === c.id} nota={c.nota} onClick={() => { mudar({ comparar: c.id }); fechar() }}>{c.nome}</Opcao>)}</div>}</Filtro>
        {((d?.canais.length || 0) > 1 || e.canal) && <Filtro icone={MessagesSquare} rotulo="Canal" texto={e.canal ? CANAL[e.canal] : "Todos os canais"}>{(fechar) => <div className="sm:w-52">{["", ...(d?.canais || [])].map((c) => <Opcao key={c} aqui={e.canal === c} onClick={() => { mudar({ canal: c }); fechar() }}>{c ? CANAL[c] : "Todos os canais"}</Opcao>)}</div>}</Filtro>}
        <span className="ml-auto flex items-center gap-1">
          <button type="button" onClick={recarregar} disabled={lendo} aria-label="Atualizar os números" title="Atualizar os números" className="grid size-8 place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"><RefreshCw className={cn("size-4", lendo && "animate-spin")} /></button>
          <button type="button" onClick={() => d && exportar(d)} disabled={!d} aria-label="Baixar a planilha" title="Baixar a planilha" className="grid size-8 place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"><Download className="size-4" /></button>
        </span>
      </div>
      {!d ? erro ? <Tile><Falhou onTentar={recarregar} /></Tile> : <Esqueleto /> : <>
        {erro && <p role="alert" className="mb-3 rounded-xl bg-destructive/10 px-4 py-2.5 text-[13px] text-destructive">{erro} Os números abaixo são da última leitura.</p>}
        <Quadro d={d} lendo={lendo} />
      </>}
      {meta && d && <JanelaMeta alvo={d.meta.alvo} onClose={() => setMeta(false)} onSalvou={() => { setMeta(false); recarregar() }} />}
    </AppShell>
  )
}
const Esqueleto = () => <div className="grid gap-3"><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[1, 2, 3, 4].map((i) => <Carregando key={i} altura={82} />)}</div><div className="grid gap-3 lg:grid-cols-3"><div className="lg:col-span-2"><Carregando altura={340} /></div><Carregando altura={340} /></div></div>

function Quadro({ d, lendo }: { d: Painel; lendo: boolean }) {
  const a = d.agora, p = d.passado, s = d.serie, b = d.serieAntes, nomeA = intervalo(d.de, d.ate), nomeB = d.antes ? intervalo(d.antes.de, d.antes.ate) : undefined
  const grafico = { nomeA, nomeB, rotulos: d.nomes }, total = Math.max(1, d.funil[0].n), aberto = d.abertos.reduce((x, y) => x + y.valor, 0), pico = Math.max(...d.porHora), hPico = pico ? d.porHora.indexOf(pico) : -1
  return (
    <div className={cn("grid gap-3 transition-opacity", lendo && "opacity-60")} aria-busy={lendo}>
      {d.cortado && <p className="text-[12.5px] text-muted-foreground">O período tem mensagens demais. Os números usam as 40 mil mais recentes.</p>}
      {!d.conexoes && <div className={cn(cartao, "flex flex-wrap items-center gap-3 px-4 py-3 text-[13px]")}><QrCode className="size-5 shrink-0 text-amber-500" /><p className="min-w-0 flex-1"><b className="font-semibold">Nenhum WhatsApp conectado.</b> <span className="text-muted-foreground">As conversas novas só entram depois de ligar um número.</span></p><Link href="/conectar" className={botaoLeve}>Conectar agora</Link></div>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Numero rotulo="Vendas ganhas" valor={reais(a.valor)} delta={<Delta agora={a.valor} antes={p?.valor} />} serie={s.valor} dica="Soma do valor dos leads que foram para a etapa Ganho no período." />
        <Numero rotulo="Conversão" valor={a.conversao === null ? <Risco /> : `${a.conversao}%`} delta={a.conversao !== null && <Delta agora={a.conversao} antes={p?.conversao} />} nota={a.conversao === null ? undefined : `${a.ganhos} de ${a.ganhos + a.perdidos}`} dica="Dos negócios encerrados no período, quantos foram ganhos. Aparece quando um lead vai para Ganho ou Perdido." />
        <Numero rotulo="Leads novos" valor={numero(a.leads)} delta={<Delta agora={a.leads} antes={p?.leads} />} serie={s.leads} dica="Leads criados no período, por quem escreveu pela primeira vez ou por você." />
        <Numero rotulo="Conversas" valor={numero(a.conversas)} delta={<Delta agora={a.conversas} antes={p?.conversas} />} serie={s.conversas} dica="Conversas com pelo menos uma mensagem no período. Grupos ficam de fora." />
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        <Tile titulo="Vendas ganhas no período" dica="Cada ponto soma as vendas ganhas naquele momento. A linha pontilhada é o período de comparação." className="lg:col-span-2" semMargem>
          <div className="mt-1 flex flex-1 flex-col"><Area {...grafico} a={s.valor} b={b?.valor} altura={210} total={reais(a.valor)} rodape={<Delta agora={a.valor} antes={p?.valor} />} formato={reais} eixo={eixoReais} vazio={1000} /></div>
        </Tile>
        <Tile titulo="Detalhamento das vendas" dica="Em cima, o que aconteceu no período. Embaixo, o que está em aberto agora em cada etapa do funil, sem comparação.">
          <Detalhe linhas={[
            { nome: "Leads criados", href: "/funil", valor: reais(a.criado), delta: <Delta agora={a.criado} antes={p?.criado} /> },
            { nome: "Vendas ganhas", href: "/relatorios?aba=vendas", valor: reais(a.valor), delta: <Delta agora={a.valor} antes={p?.valor} /> },
            { nome: "Vendas perdidas", href: "/funil?stage=perdido", valor: reais(a.perdido), delta: <Delta agora={a.perdido} antes={p?.perdido} menorMelhor /> },
            { nome: "Valor médio por venda", href: "/relatorios?aba=vendas", valor: a.ticket === null ? <Risco /> : reais(a.ticket), delta: <Delta agora={a.ticket} antes={p?.ticket} /> },
            ...d.abertos.map((x) => ({ nome: `Aberto: ${etapa(x.id).nome}`, href: `/funil?stage=${x.id}`, valor: reais(x.valor), delta: <span className="text-[12px] tabular-nums text-muted-foreground" title="leads nesta etapa">{numero(x.n)}</span> })),
            { nome: "Total em aberto", href: "/funil", forte: true, valor: reais(aberto), delta: <span className="text-[12px] tabular-nums text-muted-foreground" title="leads em aberto">{numero(d.abertos.reduce((x, y) => x + y.n, 0))}</span> },
          ]} />
        </Tile>
      </div>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        <Tile titulo="Mensagens por canal" dica="Mensagens recebidas e enviadas em cada canal ligado à conta."><Deitadas itens={d.porCanal.map((c) => ({ ...c, nome: CANAL[c.nome] }))} /></Tile>
        <Tile titulo="Valor médio por venda" dica="Vendas ganhas divididas pela quantidade de negócios ganhos." semMargem><div className="mt-1 flex flex-1 flex-col"><Area {...grafico} a={s.ticket} b={b?.ticket} altura={150} total={a.ticket === null ? <Risco /> : reais(a.ticket)} rodape={a.ticket !== null && <Delta agora={a.ticket} antes={p?.ticket} />} formato={reais} eixo={eixoReais} vazio={1000} /></div></Tile>
        <Tile titulo="Vendas por etiqueta" dica="Vendas ganhas somadas pela etiqueta do contato. Quem tem duas etiquetas conta nas duas." className="md:max-lg:col-span-2">{d.porEtiqueta.length ? <Deitadas itens={d.porEtiqueta.map((x) => ({ ...x, texto: reais(x.n), href: "/relatorios?aba=contatos" }))} /> : <SemDados />}</Tile>
        <Tile titulo="Mensagens no período" semMargem dica="Recebidas e enviadas, sem contar os grupos."><div className="mt-1 flex flex-1 flex-col"><Area {...grafico} a={s.mensagens} b={b?.mensagens} altura={150} rodape={<><Delta agora={a.mensagens} antes={p?.mensagens} /><span className="text-[12px] text-muted-foreground">{numero(a.recebidas)} recebidas, {numero(a.enviadas)} enviadas</span></>} /></div></Tile>
        <Tile titulo="Tempo até responder" semMargem dica="Da primeira mensagem sem resposta até a sua seguinte. É o tempo do meio: metade das respostas saiu antes dele. Esperas de mais de um dia não entram."><div className="mt-1 flex flex-1 flex-col"><Area {...grafico} a={s.resposta} b={b?.resposta} altura={150} total={a.resposta === null ? <Risco /> : duracao(a.resposta)} rodape={a.resposta !== null && <Delta agora={a.resposta} antes={p?.resposta} menorMelhor />} formato={duracao} eixo={eixoTempo} /></div></Tile>
        <Tile titulo="Caminho dos leads" className="md:max-lg:col-span-2" dica="Dos leads criados no período, quantos chegaram a cada etapa. A porcentagem é sobre o total criado.">{d.funil[0].n ? <Deitadas itens={d.funil.map((f) => ({ nome: etapa(f.id).nome, n: f.n, href: `/funil?stage=${f.id}`, texto: <>{numero(f.n)} <span className="font-normal text-muted-foreground">{Math.round((f.n / total) * 100)}%</span></> }))} /> : <SemDados />}</Tile>
        <Esperando />
        <Recentes />
        <Tile titulo="Hora em que escrevem" className="md:max-lg:col-span-2" dica="Mensagens recebidas em cada hora do dia, somando os dias do período." acao={hPico >= 0 && <Selo>mais às {hPico} h</Selo>}>{pico ? <Barras rotulo="recebidas por hora" unidade="mensagens" dados={d.porHora.map((n, h) => ({ nome: `${h} h`, n }))} destaque={hPico} altura={150} /> : <SemDados />}</Tile>
      </div>
      <p className="py-3 text-center text-[12.5px] text-muted-foreground">{numero(d.hoje)} {d.hoje === 1 ? "conversa" : "conversas"} hoje e {numero(d.contatos)} {d.contatos === 1 ? "contato" : "contatos"} na conta. <Link href="/relatorios" className="text-elo hover:underline">Abrir os relatórios completos</Link></p>
    </div>
  )
}

const Mais = ({ href, children }: { href: string; children: React.ReactNode }) => <Link href={href} className="text-[12.5px] text-elo hover:underline">{children}</Link>
function Esperando() {
  const { itens, conversas } = useAvisos()
  return (
    <Tile titulo="Esperando resposta" dica="Conversas com mensagem que você ainda não leu, da mais nova para a mais antiga." acao={<Mais href="/inbox?filtro=novas">{conversas ? `Ver ${conversas}` : "Conversas"}</Mais>}>
      {!itens.length ? <Vazio titulo="Tudo respondido">Quando alguém escrever, aparece aqui.</Vazio> : <div className="-mx-2">{itens.slice(0, 5).map((a) => <Linha key={a.id} href={`/inbox?c=${a.id}`} inicio={<Foto id={a.contact?.id} nome={a.contact?.name} url={a.contact?.avatar_url} tamanho={32} />} titulo={nomeDe(a.contact)} nota={a.last_message} fim={<span className="shrink-0 text-[11.5px] text-muted-foreground">{quando(a.last_message_at)}</span>} />)}</div>}
    </Tile>
  )
}
function Recentes() {
  const [leads, setLeads] = useState<Lead[] | null>(null)
  useEffect(() => {
    const f = () => authFetch("/api/leads").then((r) => (r.ok ? r.json() : null)).then((x) => setLeads([...(x?.leads || [])].sort((a: Lead, b: Lead) => b.created_at.localeCompare(a.created_at)).slice(0, 5))).catch(() => setLeads([]))
    f(); window.addEventListener("zf:leads", f)
    return () => window.removeEventListener("zf:leads", f)
  }, [])
  return (
    <Tile titulo="Leads mais novos" acao={<Mais href="/funil">Ver o funil</Mais>}>
      {!leads ? <div className="h-52 animate-pulse rounded-xl bg-muted/60" /> : !leads.length ? <Vazio titulo="Nenhum lead ainda">Quem escreve pela primeira vez entra aqui sozinho.</Vazio>
        : <div className="-mx-2">{leads.map((l) => <Linha key={l.id} href={`/funil?lead=${l.id}`} inicio={<Foto id={l.contact?.id} nome={l.name} url={l.contact ? l.contact.avatar_url : ""} tamanho={32} />} titulo={l.name} nota={<span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full" style={{ background: etapa(l.stage).cor }} />{etapa(l.stage).nome}</span>} fim={<span className="shrink-0 text-right"><span className="block text-[13px] font-medium tabular-nums">{l.value ? reais(l.value) : ""}</span><span className="block text-[11.5px] text-muted-foreground">{quando(l.created_at)}</span></span>} />)}</div>}
    </Tile>
  )
}

function exportar(d: Painel) {
  const v = (c: number | null | undefined) => (c === null || c === undefined ? "" : (c / 100).toFixed(2).replace(".", ",")), n = (x: number | null | undefined) => (x === null || x === undefined ? "" : x), a = d.agora, p = d.passado, s = d.serie
  baixarCsv(`painel-zapfunnel-${d.de}-a-${d.ate}.csv`, [
    ["Visão geral ZapFunnel", intervalo(d.de, d.ate), d.antes ? `comparado com ${intervalo(d.antes.de, d.antes.ate)}` : "sem comparação"], [], ["Indicador", "No período", "Comparação"],
    ["Vendas ganhas (R$)", v(a.valor), v(p?.valor)], ["Vendas perdidas (R$)", v(a.perdido), v(p?.perdido)], ["Valor dos leads criados (R$)", v(a.criado), v(p?.criado)], ["Valor médio por venda (R$)", v(a.ticket), v(p?.ticket)], ["Conversão (%)", n(a.conversao), n(p?.conversao)],
    ["Leads novos", a.leads, n(p?.leads)], ["Conversas", a.conversas, n(p?.conversas)], ["Mensagens recebidas", a.recebidas, n(p?.recebidas)], ["Mensagens enviadas", a.enviadas, n(p?.enviadas)], ["Tempo até responder (min)", n(a.resposta), n(p?.resposta)], [],
    ["Quando", "Vendas (R$)", "Leads novos", "Conversas", "Mensagens", "Tempo até responder (min)"], ...d.nomes.map((nome, i) => [nome, v(s.valor[i]), n(s.leads[i]), n(s.conversas[i]), n(s.mensagens[i]), n(s.resposta[i])]), [],
    ["Em aberto agora", "Leads", "Valor (R$)"], ...d.abertos.map((x) => [etapa(x.id).nome, x.n, v(x.valor)]),
  ])
}
