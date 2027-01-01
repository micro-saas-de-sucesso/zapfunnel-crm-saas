"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { CalendarDays, Download, MessagesSquare, Printer, RefreshCw, Tag, Target } from "lucide-react"
import { authFetch } from "@/contexts/auth-context"
import { Foto } from "@/components/crm/foto"
import { JanelaMeta } from "@/components/crm/janela-meta"
import { Area, Barras, Carregando, Contar, Delta, Falhou, Grade, Linha, Medidor, Numero, Pills, Risco, Segmentos, Selo, Tabela, Tile, Vazio } from "@/components/ui/bento"
import { ETAPAS, etapa } from "@/hooks/use-dash"
import { baixarCsv, contatoDe, duracao, numero, reais } from "@/lib/formato"
import { quando } from "@/lib/datas"
import { lerTema, mudarTema } from "@/lib/tema"
import { cn } from "@/lib/utils"
import { EscolherPeriodo, Filtro } from "@/components/crm/filtros"
import { datasDe, intervalo, PERIODOS, type Periodo } from "@/lib/periodos"
import { Barra, botaoIcone, Escolher } from "@/components/crm/topo"

type N = { mensagens: number; recebidas: number; enviadas: number; conversas: number; contatos: number; leads: number; ganhos: number; perdidos: number; valor: number; ticket: number; conversao: number | null; resposta: number | null; respostas: number; rapidas: number | null; ciclo: number | null }
type Pessoa = { id: string; nome: string; telefone: string | null; wa_id: string; foto: string | null }
type R = {
  de: string; ate: string; dias: number; passo: "dia" | "semana" | "mes"; cortado: boolean; agora: N; antes: N; meta: { alvo: number; feito: number }
  serie: { nome: string; in: number; out: number; antes: number; leads: number; valor: number }[]; mapa: number[][]; espera: { nome: string; n: number }[]; maiores: (Pessoa & { in: number; out: number; valor: number })[]
  porEtiqueta: { nome: string; contatos: number; mensagens: number; valor: number }[]; porCanal: { nome: string; contatos: number; mensagens: number }[]; funil: { id: string; n: number }[]; abertos: { id: string; n: number; valor: number }[]
  campanhas: { id: string; nome: string; em: string; enviadas: number; entregues: number; lidas: number; falhas: number; responderam: number }[]; tipos: { nome: string; n: number }[]; recibos: { enviadas: number; entregues: number; lidas: number; falhas: number }
  etiquetas: string[]; canais: string[]; esperando: { n: number; itens: (Pessoa & { conversa: string; texto: string; desde: string })[] }; parados: { n: number; itens: { id: string; contato: string | null; nome: string; etapa: string; valor: number; desde: string }[] }
}
const ABAS = [{ id: "geral", nome: "Visão geral" }, { id: "atendimento", nome: "Atendimento" }, { id: "vendas", nome: "Vendas" }, { id: "contatos", nome: "Contatos" }, { id: "campanhas", nome: "Campanhas" }] as const
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"], CANAL: Record<string, string> = { whatsapp: "WhatsApp", telegram: "Telegram", instagram: "Instagram" }
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "0%"), virgula = (c: number) => (c / 100).toFixed(2).replace(".", ",")
const dataCurta = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString("pt-BR")
export function Relatorio() {
  const pedida = useSearchParams().get("aba"), router = useRouter(), aba = ABAS.find((a) => a.id === pedida)?.id || "geral", setAba = (a: string) => router.replace(a === "geral" ? "/relatorios" : `/relatorios?aba=${a}`, { scroll: false })
  const [atalho, setAtalho] = useState<Periodo>("30"), [[de, ate], setDatas] = useState(() => datasDe("30")), [etiqueta, setEtiqueta] = useState(""), [canal, setCanal] = useState("")
  const [r, setR] = useState<R | null>(null), [erro, setErro] = useState(""), [lendo, setLendo] = useState(true), [vez, setVez] = useState(0), [meta, setMeta] = useState(false)
  useEffect(() => {
    let vale = true; setLendo(true); setErro("")
    authFetch(`/api/relatorios?${new URLSearchParams({ de, ate, etiqueta, canal })}`).then(async (x) => { const d = await x.json().catch(() => ({})); if (!vale) return; if (x.ok) setR(d); else setErro(d.error || "falhou") }).catch(() => vale && setErro("falhou")).finally(() => vale && setLendo(false))
    return () => { vale = false }
  }, [de, ate, etiqueta, canal, vez])
  const recarregar = useCallback(() => setVez((v) => v + 1), [])
  function imprimir() {
    // no papel, sempre o tema claro; depois volta ao que estava
    const antes = lerTema(); if (antes !== "claro") { mudarTema("claro"); addEventListener("afterprint", () => mudarTema(antes), { once: true }) }
    setTimeout(() => print(), 350)
  }
  return (
    <div className="space-y-3">
      <Barra className="nao-imprime" fim={<span className="flex items-center gap-1"><button type="button" onClick={recarregar} disabled={lendo} aria-label="Atualizar os números" title="Atualizar os números" className={botaoIcone}><RefreshCw className={cn("size-4", lendo && "animate-spin")} /></button><button type="button" onClick={imprimir} disabled={!r} aria-label="Imprimir ou salvar em PDF" title="Imprimir ou salvar em PDF" className={botaoIcone}><Printer className="size-4" /></button><button type="button" onClick={() => r && exportar(r)} disabled={!r} aria-label="Baixar a planilha" title="Baixar a planilha" className={botaoIcone}><Download className="size-4" /></button></span>}>
        <Filtro icone={CalendarDays} rotulo="Período" texto={atalho === "livre" ? intervalo(de, ate) : PERIODOS.find((p) => p.id === atalho)!.nome}>{(fechar) => <EscolherPeriodo periodo={atalho} de={de} ate={ate} onMudar={(p, a, b) => { setAtalho(p); setDatas([a, b]); fechar() }} />}</Filtro>
        {!!r?.etiquetas.length && <Escolher icone={Tag} rotulo="Etiqueta" valor={etiqueta} onMudar={setEtiqueta} opcoes={[{ id: "", nome: "Todas as etiquetas" }, ...r.etiquetas.map((e) => ({ id: e, nome: e }))]} />}
        {((r?.canais.length || 0) > 1 || canal) && <Escolher icone={MessagesSquare} rotulo="Canal" valor={canal} onMudar={setCanal} opcoes={[{ id: "", nome: "Todos os canais" }, ...(r?.canais || []).map((c) => ({ id: c, nome: CANAL[c] }))]} />}
      </Barra>
      <div className="nao-imprime"><Pills rotulo="Assunto" valor={aba} opcoes={ABAS} onChange={setAba} /></div>
      {erro && !lendo ? <Tile>{erro === "falhou" ? <Falhou onTentar={recarregar} /> : <Vazio titulo={erro} />}</Tile> : !r ? <Grade>{[1, 2, 3, 4].map((i) => <Carregando key={i} />)}</Grade> : (
        <div className={cn("space-y-3 transition-opacity", lendo && "opacity-50")} aria-busy={lendo}>
          <p className="text-[12.5px] text-muted-foreground">De {dataCurta(r.de)} a {dataCurta(r.ate)}, comparado com {r.dias === 1 ? "o dia anterior" : `os ${r.dias} dias anteriores`}. Grupos ficam de fora.{r.cortado && " O período tem mensagens demais: os números usam as 40 mil mais recentes."}</p>
          {aba === "geral" ? <Geral r={r} /> : aba === "atendimento" ? <Atendimento r={r} /> : aba === "vendas" ? <Vendas r={r} onMeta={() => setMeta(true)} /> : aba === "contatos" ? <Contatos r={r} /> : <Campanhas r={r} />}
        </div>)}
      {meta && r && <JanelaMeta alvo={r.meta.alvo} onClose={() => setMeta(false)} onSalvou={() => { setMeta(false); recarregar() }} />}
    </div>
  )
}
const V = ({ r, k }: { r: R; k: "mensagens" | "conversas" | "leads" | "valor" | "contatos" | "recebidas" | "enviadas" | "ganhos" }) => <Delta agora={r.agora[k]} antes={r.antes[k]} />
const PASSO = { dia: "por dia", semana: "por semana", mes: "por mês" }

function Geral({ r }: { r: R }) {
  return (
    <Grade>
      <Numero rotulo="Mensagens" dica="Recebidas e enviadas no período, sem contar os grupos." valor={<Contar valor={r.agora.mensagens} />} delta={<V r={r} k="mensagens" />} serie={r.serie.map((s) => s.in + s.out)} />
      <Numero rotulo="Conversas ativas" dica="Conversas com pelo menos uma mensagem no período." valor={<Contar valor={r.agora.conversas} />} delta={<V r={r} k="conversas" />} />
      <Numero rotulo="Leads novos" dica="Leads criados no período, por quem escreveu pela primeira vez ou por você." valor={<Contar valor={r.agora.leads} />} delta={<V r={r} k="leads" />} serie={r.serie.map((s) => s.leads)} />
      <Numero rotulo="Vendas ganhas" dica="Soma do valor dos leads que foram para Ganho no período." tom="verde" valor={<Contar valor={r.agora.valor} formato={reais} />} delta={<V r={r} k="valor" />} serie={r.serie.map((s) => s.valor)} />
      <Tile titulo="Mensagens" dica="Cada ponto soma as mensagens daquele momento. A linha pontilhada é o período anterior." nota={PASSO[r.passo]} className="sm:col-span-2 lg:col-span-3"><Area a={r.serie.map((s) => s.in + s.out)} b={r.serie.map((s) => s.antes)} nomeA="Neste período" nomeB="Período anterior" rodape={<Delta agora={r.agora.mensagens} antes={r.antes.mensagens} />} rotulos={r.serie.map((s) => s.nome)} altura={200} /></Tile>
      <Tile titulo="Suas mensagens chegaram?" dica="O que o WhatsApp confirmou de cada mensagem enviada. Quem desliga a confirmação de leitura não aparece em Lidas."><Recibos r={r} /></Tile>
      <Mapa r={r} className="sm:col-span-2 lg:col-span-2" /><Esperando r={r} className="sm:col-span-2 lg:col-span-2" />
    </Grade>
  )
}
function Recibos({ r }: { r: R }) {
  const x = r.recibos
  if (!x.enviadas) return <Vazio titulo="Nada enviado" />
  return <ul className="space-y-4">{([["Enviadas", x.enviadas, "var(--muted-foreground)"], ["Entregues", x.entregues, "var(--traco)"], ["Lidas", x.lidas, "var(--verde)"], ["Não saíram", x.falhas, "var(--destructive)"]] as const).map(([n, v, cor]) => <li key={n}><p className="flex justify-between text-[13px]"><span>{n}</span><span className="font-mono text-muted-foreground">{numero(v)} <span className="text-foreground">{pct(v, x.enviadas)}</span></span></p><span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full" style={{ width: pct(v, x.enviadas), background: cor }} /></span></li>)}<li className="text-[11.5px] text-muted-foreground">Quem desliga a confirmação de leitura não entra em Lidas. Mensagens trazidas do aparelho podem vir sem confirmação.</li></ul>
}
function Mapa({ r, className }: { r: R; className?: string }) {
  const [em, setEm] = useState<[number, number] | null>(null), maior = Math.max(1, ...r.mapa.flat()), total = r.mapa.flat().reduce((a, b) => a + b, 0), i = r.mapa.flat().indexOf(maior)
  return (
    <Tile titulo="Quando as pessoas escrevem" nota={em ? `${DIAS[em[0]]}, ${em[1]} h: ${numero(r.mapa[em[0]][em[1]])} mensagens` : total ? `mais movimento: ${DIAS[Math.floor(i / 24)]}, às ${i % 24} h` : "sem mensagens"} className={className}>
      <div role="img" aria-label="Mensagens recebidas por dia da semana e hora" className="grid gap-[3px]" style={{ gridTemplateColumns: "28px repeat(24, minmax(0, 1fr))" }} onPointerLeave={() => setEm(null)}>
        {r.mapa.map((l, d) => [<span key={d} className="self-center font-mono text-[10.5px] text-muted-foreground">{DIAS[d]}</span>, ...l.map((n, h) => <span key={`${d}-${h}`} onPointerEnter={() => setEm([d, h])} className="h-6 rounded-[4px] bg-muted"><span className="block size-full rounded-[4px] bg-traco" style={{ opacity: n ? 0.18 + (n / maior) * 0.82 : 0 }} /></span>)])}
        <span />{Array.from({ length: 24 }, (_, h) => <span key={h} className="text-center font-mono text-[10px] text-muted-foreground">{h % 6 ? "" : h}</span>)}
      </div>
    </Tile>
  )
}
const Esperando = ({ r, className }: { r: R; className?: string }) => (
  <Tile titulo="Esperando sua resposta" acao={<Selo tom={r.esperando.n ? "ambar" : "verde"}>{r.esperando.n}</Selo>} className={className}>
    {!r.esperando.itens.length ? <Vazio titulo="Ninguém esperando" /> : <div className="-mx-2 max-h-64 overflow-y-auto">{r.esperando.itens.map((c) => <Linha key={c.conversa} href={`/inbox?c=${c.conversa}`} inicio={<Foto id={c.id} nome={c.nome} url={c.foto} tamanho={36} />} titulo={c.nome} nota={c.texto.replace(/^\[(.)([^\]]*)\]/, (_, a, b) => a.toUpperCase() + b)} fim={<span className="shrink-0 font-mono text-[11px] text-muted-foreground">{quando(c.desde)}</span>} />)}</div>}
  </Tile>
)
function Atendimento({ r }: { r: R }) {
  const a = r.agora, b = r.antes
  return (
    <Grade>
      <Numero rotulo="Tempo até responder" dica="Da primeira mensagem sem resposta até a sua seguinte. Metade das respostas saiu antes desse tempo." valor={a.resposta === null ? <Risco /> : duracao(a.resposta)} nota={b.resposta === null ? "metade das respostas saiu até esse tempo" : `antes era ${duracao(b.resposta)}`} />
      <Numero rotulo="Respondidas em 5 min" dica="De cada cem respostas, quantas saíram em até cinco minutos." valor={a.rapidas === null ? <Risco /> : `${a.rapidas}%`} nota={b.rapidas === null ? undefined : `antes: ${b.rapidas}%`} />
      <Numero rotulo="Recebidas" dica="Mensagens que as pessoas mandaram para você." valor={<Contar valor={a.recebidas} />} delta={<V r={r} k="recebidas" />} />
      <Numero rotulo="Enviadas" dica="Mensagens que saíram daqui ou do seu celular." valor={<Contar valor={a.enviadas} />} delta={<V r={r} k="enviadas" />} />
      <Tile titulo="Recebidas e enviadas" dica="As duas linhas lado a lado mostram se você responde no mesmo ritmo em que escrevem." nota={PASSO[r.passo]} className="sm:col-span-2 lg:col-span-2"><Area a={r.serie.map((s) => s.in)} b={r.serie.map((s) => s.out)} nomeA="Recebidas" nomeB="Enviadas" rotulos={r.serie.map((s) => s.nome)} altura={190} /></Tile>
      <Tile titulo="Em quanto tempo você responde" nota={`${numero(a.respostas)} respostas`} className="sm:col-span-2 lg:col-span-2">{a.respostas ? <ul className="space-y-3">{r.espera.map((e) => <li key={e.nome} className="grid grid-cols-[92px_1fr_44px] items-center gap-3 text-[12.5px]"><span className="text-muted-foreground">{e.nome}</span><span className="h-3 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-traco" style={{ width: pct(e.n, a.respostas) }} /></span><span className="text-right font-mono">{pct(e.n, a.respostas)}</span></li>)}</ul> : <Vazio titulo="Nenhuma resposta no período" />}</Tile>
      <Mapa r={r} className="sm:col-span-2 lg:col-span-2" /><Esperando r={r} className="sm:col-span-2 lg:col-span-2" />
      {!!r.tipos.length && <Tile titulo="Arquivos trocados" className="sm:col-span-2 lg:col-span-2"><Segmentos partes={r.tipos.map((t, i) => ({ id: t.nome, nome: t.nome, n: t.n, cor: ETAPAS[(i + 1) % 6].cor }))} /></Tile>}
      {r.porCanal.length > 1 && <Tile titulo="Por canal" className="sm:col-span-2 lg:col-span-2"><Segmentos partes={r.porCanal.map((c) => ({ id: c.nome, nome: CANAL[c.nome], n: c.mensagens, cor: { whatsapp: "#25D366", telegram: "#229ED9", instagram: "#E1306C" }[c.nome]! }))} /></Tile>}
    </Grade>
  )
}
function Vendas({ r, onMeta }: { r: R; onMeta: () => void }) {
  const a = r.agora, topo = Math.max(1, r.funil[0]?.n || 0), aberto = r.abertos.reduce((s, x) => s + x.valor, 0)
  return (
    <Grade>
      <Numero rotulo="Vendas ganhas" dica="Soma do valor dos leads que foram para Ganho no período." tom="verde" valor={<Contar valor={a.valor} formato={reais} />} delta={<V r={r} k="valor" />} serie={r.serie.map((s) => s.valor)} />
      <Numero rotulo="Negócios ganhos" dica="Quantos leads foram para Ganho no período." valor={<Contar valor={a.ganhos} />} nota={`${a.perdidos} ${a.perdidos === 1 ? "perdido" : "perdidos"}${a.conversao === null ? "" : `, conversão de ${a.conversao}%`}`} />
      <Numero rotulo="Valor médio" dica="Vendas ganhas divididas pela quantidade de negócios ganhos." valor={a.ganhos ? reais(a.ticket) : <Risco />} nota={r.antes.ganhos ? `antes: ${reais(r.antes.ticket)}` : "por venda ganha"} />
      <Numero rotulo="Tempo até fechar" dica="Do dia em que o lead foi criado até ir para Ganho." valor={a.ciclo === null ? <Risco /> : a.ciclo < 1 ? "no mesmo dia" : `${String(a.ciclo).replace(".", ",")} dias`} nota="do lead criado à venda" />
      <Tile titulo="Vendas ganhas" nota={PASSO[r.passo]} className="sm:col-span-2 lg:col-span-3"><Barras rotulo="valor ganho" unidade="reais" dados={r.serie.map((s) => ({ nome: s.nome, n: Math.round(s.valor / 100) }))} altura={180} /></Tile>
      <Tile titulo="Meta deste mês" acao={<button onClick={onMeta} className="nao-imprime rounded-full border border-border px-2.5 py-1 text-[11.5px] hover:bg-muted">{r.meta.alvo ? "Mudar" : "Criar"}</button>}>{r.meta.alvo ? <Medidor pct={(r.meta.feito / r.meta.alvo) * 100}><p className="mt-3 font-mono text-[28px] font-semibold leading-none">{pct(r.meta.feito, r.meta.alvo)}</p><p className="mt-2 text-[12px] text-muted-foreground">{reais(r.meta.feito)} de {reais(r.meta.alvo)}</p></Medidor> : <Vazio icone={Target} titulo="Sem meta">Defina quanto quer vender por mês.</Vazio>}</Tile>
      <Tile titulo="Caminho dos leads" dica="A porcentagem é sobre o total de leads criados no período." nota="dos leads criados no período, quantos chegaram a cada etapa" className="sm:col-span-2 lg:col-span-2"><ul className="space-y-3">{r.funil.map((f, i) => <li key={f.id} className="text-[12.5px]"><p className="mb-1 flex justify-between"><span>{etapa(f.id).nome}</span><span className="font-mono text-muted-foreground">{f.n}{i > 0 && <span className="ml-2 text-foreground">{pct(f.n, r.funil[i - 1].n)} da anterior</span>}</span></p><span className="block h-5 rounded-lg" style={{ width: `${Math.max(2, (f.n / topo) * 100)}%`, background: etapa(f.id).cor }} /></li>)}</ul></Tile>
      <Tile titulo="Em aberto agora" dica="Não depende do período: é a situação do funil neste momento." nota={reais(aberto)} className="sm:col-span-2 lg:col-span-2"><Segmentos colunas={1} partes={r.abertos.map((x) => ({ id: x.id, nome: `${etapa(x.id).nome}, ${x.n} ${x.n === 1 ? "lead" : "leads"}`, n: x.valor, cor: etapa(x.id).cor, href: `/funil?stage=${x.id}` }))} formato={reais} /></Tile>
      <Tile titulo="Leads parados" nota="sem mudança há mais de uma semana" acao={<Selo tom={r.parados.n ? "ambar" : "verde"}>{r.parados.n}</Selo>} className="sm:col-span-2 lg:col-span-4">{!r.parados.itens.length ? <Vazio titulo="Nenhum lead parado" /> : <Tabela colunas={["Lead", "Etapa", "Valor", "Última mudança", null]}>{r.parados.itens.map((l) => <tr key={l.id}><td className="font-medium">{l.nome}</td><td><span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: etapa(l.etapa).cor }} />{etapa(l.etapa).nome}</span></td><td className="font-mono">{l.valor ? reais(l.valor) : "sem valor"}</td><td className="text-muted-foreground">{quando(l.desde)}</td><td className="text-right">{l.contato && <Link href={`/inbox?contato=${l.contato}`} className="text-elo hover:underline">Conversar</Link>}</td></tr>)}</Tabela>}</Tile>
    </Grade>
  )
}
function Contatos({ r }: { r: R }) {
  return (
    <Grade>
      <Numero rotulo="Contatos novos" dica="Contatos que entraram na conta no período." valor={<Contar valor={r.agora.contatos} />} delta={<V r={r} k="contatos" />} className="sm:col-span-1 lg:col-span-2" /><Numero rotulo="Conversas ativas" dica="Conversas com pelo menos uma mensagem no período." valor={<Contar valor={r.agora.conversas} />} delta={<V r={r} k="conversas" />} className="sm:col-span-1 lg:col-span-2" />
      <Tile titulo="Quem mais conversa" dica="Ordenado pela soma de mensagens no período." className="sm:col-span-2 lg:col-span-4"><Tabela colunas={["Pessoa", "Recebidas", "Enviadas", "Comprou no período", null]} vazio="Nenhuma conversa no período">{r.maiores.map((p) => <tr key={p.id}><td><span className="flex items-center gap-2.5"><Foto id={p.id} nome={p.nome} url={p.foto} tamanho={32} /><span className="min-w-0"><span className="block truncate font-medium">{p.nome}</span><span className="block font-mono text-[11px] text-muted-foreground">{contatoDe({ phone: p.telefone, wa_id: p.wa_id })}</span></span></span></td><td className="font-mono">{numero(p.in)}</td><td className="font-mono">{numero(p.out)}</td><td className="font-mono">{p.valor ? reais(p.valor) : "nada"}</td><td className="text-right"><Link href={`/inbox?contato=${p.id}`} className="text-elo hover:underline">Abrir</Link></td></tr>)}</Tabela></Tile>
      <Tile titulo="Por etiqueta" dica="Quem tem duas etiquetas conta nas duas." className="sm:col-span-2 lg:col-span-4"><Tabela colunas={["Etiqueta", "Contatos", "Mensagens", "Vendas no período"]} vazio="Nenhum contato com etiqueta">{r.porEtiqueta.map((e) => <tr key={e.nome}><td className="font-medium">{e.nome}</td><td className="font-mono">{numero(e.contatos)}</td><td className="font-mono">{numero(e.mensagens)}</td><td className="font-mono">{reais(e.valor)}</td></tr>)}</Tabela></Tile>
    </Grade>
  )
}
const Campanhas = ({ r }: { r: R }) => (
  <Tile titulo="Campanhas do período" nota="respostas contadas até três dias depois do envio"><Tabela colunas={["Campanha", "Enviadas", "Entregues", "Lidas", "Responderam", "Falhas"]} vazio="Nenhuma campanha neste período">{r.campanhas.map((c) => <tr key={c.id}><td><Link href="/broadcast" className="font-medium hover:underline">{c.nome}</Link><span className="block text-[11px] text-muted-foreground">{new Date(c.em).toLocaleDateString("pt-BR")}</span></td><td className="font-mono">{numero(c.enviadas)}</td>{[c.entregues, c.lidas, c.responderam].map((n, i) => <td key={i} className="font-mono">{numero(n)} <span className="text-muted-foreground">{pct(n, c.enviadas)}</span></td>)}<td className={cn("font-mono", c.falhas && "text-destructive")}>{numero(c.falhas)}</td></tr>)}</Tabela></Tile>
)
function exportar(r: R) {
  const L = (nome: string, k: keyof N, f = (v: number) => String(v)) => [nome, r.agora[k] === null ? "sem dados" : f(r.agora[k]!), r.antes[k] === null ? "sem dados" : f(r.antes[k]!)]
  baixarCsv(`relatorio-zapfunnel-${r.de}-a-${r.ate}.csv`, [
    ["Relatório ZapFunnel", `${dataCurta(r.de)} a ${dataCurta(r.ate)}`], [], ["Indicador", "Neste período", "Período anterior"],
    L("Mensagens", "mensagens"), L("Recebidas", "recebidas"), L("Enviadas", "enviadas"), L("Conversas ativas", "conversas"), L("Contatos novos", "contatos"), L("Leads novos", "leads"), L("Negócios ganhos", "ganhos"), L("Negócios perdidos", "perdidos"), L("Conversão (%)", "conversao"), L("Vendas ganhas (R$)", "valor", virgula), L("Valor médio (R$)", "ticket", virgula), L("Tempo até responder (min)", "resposta"), L("Respondidas em 5 min (%)", "rapidas"), [],
    ["Quando", "Recebidas", "Enviadas", "Leads novos", "Vendas (R$)"], ...r.serie.map((s) => [s.nome, s.in, s.out, s.leads, virgula(s.valor)]), [],
    ["Recebidas por hora", ...Array.from({ length: 24 }, (_, h) => `${h} h`)], ...r.mapa.map((l, d) => [DIAS[d], ...l]), [],
    ["Etapa", "Leads que chegaram"], ...r.funil.map((f) => [etapa(f.id).nome, f.n]), [],
    ["Pessoa", "Telefone", "Recebidas", "Enviadas", "Vendas (R$)"], ...r.maiores.map((p) => [p.nome, p.telefone, p.in, p.out, virgula(p.valor)]), [],
    ["Etiqueta", "Contatos", "Mensagens", "Vendas (R$)"], ...r.porEtiqueta.map((e) => [e.nome, e.contatos, e.mensagens, virgula(e.valor)]), [],
    ["Campanha", "Enviadas", "Entregues", "Lidas", "Responderam", "Falhas"], ...r.campanhas.map((c) => [c.nome, c.enviadas, c.entregues, c.lidas, c.responderam, c.falhas]),
  ])
}
