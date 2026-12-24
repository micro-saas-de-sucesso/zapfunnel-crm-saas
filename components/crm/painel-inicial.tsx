"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { ArrowUpRight, QrCode } from "lucide-react"
import { authFetch } from "@/contexts/auth-context"
import { Barras, Carregando, Contar, EASE, Falhou, Grade, Linha, Numero, Pills, Tile, useMontado, Vazio } from "@/components/ui/bento"
import { useAvisos } from "@/hooks/use-avisos"
import { etapa, useDash, type Dash } from "@/hooks/use-dash"
import { usePerfil } from "@/hooks/use-perfil"
import { quando } from "@/lib/datas"
import { numero, reais, nomeDe } from "@/lib/formato"
import { Foto } from "./foto"
import type { Lead } from "./janela-lead"
import { Conversao, EtapasFunil, Horarios, Movimento, PERIODO, Resposta, Variacao, Vendas } from "./paineis"

const PERIODOS = [{ id: 7, nome: "7 dias" }, { id: 30, nome: "30 dias" }, { id: 90, nome: "90 dias" }] as const

export function PainelInicial() {
  const [dias, setDias] = useState<7 | 30 | 90>(7), { d, erro, recarregar } = useDash(dias)
  if (!d) return erro ? <Tile><Falhou onTentar={recarregar} /></Tile> : <Grade><div className="sm:col-span-2"><Carregando altura={260} /></div><Carregando altura={260} /><Carregando altura={260} /><div className="sm:col-span-2 lg:col-span-3"><Carregando altura={320} /></div><Carregando altura={320} /></Grade>
  return (
    <Grade>
      <Heroi d={d} />
      <Esperando />
      <Movimento d={d} className="sm:col-span-2 lg:col-span-3" acao={<Pills rotulo="Período" valor={dias} opcoes={PERIODOS} onChange={setDias} />} />
      <Conversao d={d} />
      <EtapasFunil d={d} className="sm:col-span-2" />
      <Vendas d={d} />
      <div className="grid gap-3">
        <Numero rotulo="Leads novos" valor={<Contar valor={d.new_leads} />} nota={<Variacao agora={d.new_leads} antes={d.new_leads_antes} periodo={PERIODO[d.dias]} />} href="/funil" />
        <Resposta d={d} />
      </div>
      <Recentes className="sm:col-span-2" />
      <Horarios d={d} className="sm:col-span-2" />
    </Grade>
  )
}

function Heroi({ d }: { d: Dash }) {
  const { nome } = usePerfil(), h = new Date().getHours(), total = d.tira.reduce((s, x) => s + x.n, 0), data = (iso: string) => iso.split("-").slice(1).reverse().join("/")
  return (
    <Tile className="sm:col-span-2">
      <p className="text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[34px]">{h < 5 ? "Boa noite" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"}, <span className="text-primary">{nome.split(" ")[0]}</span></p>
      <div className="mt-6 flex flex-wrap items-end gap-x-8 gap-y-3">
        {[["Conversas hoje", d.conversations_today, "/inbox"], ["Leads em aberto", d.active_leads, "/funil"], ["Contatos", d.contacts, "/contatos"]].map(([a, n, href]) => <Link key={a as string} href={href as string} className="group"><span className="flex items-center gap-1 text-[12px] text-muted-foreground group-hover:text-foreground">{a}<ArrowUpRight className="size-3 opacity-0 transition-opacity group-hover:opacity-100" /></span><span className="mt-1 block font-mono text-[30px] font-semibold leading-none tracking-[-0.045em]"><Contar valor={n as number} /></span></Link>)}
      </div>
      <div className="mt-6 flex flex-1 flex-col"><Barras rotulo={`${numero(total)} mensagens em 30 dias`} unidade="mensagens" dados={d.tira.map((x) => ({ nome: data(x.dia), n: x.n }))} fim="hoje" altura={70} /></div>
      {!d.connections && <Link href="/conectar" className="mt-4 flex items-center gap-2.5 rounded-2xl bg-amber-400/10 px-3.5 py-3 text-[13px] text-amber-200 hover:bg-amber-400/15"><QrCode className="size-4 shrink-0" /> Nenhum WhatsApp conectado. Conectar agora</Link>}
    </Tile>
  )
}

/** Leque de cartões com quem espera resposta; o de cima é o mais recente. */
function Esperando() {
  const { itens, conversas } = useAvisos(), montado = useMontado(), [em, setEm] = useState<number | null>(null), topo = itens.slice(0, 4)
  return (
    <Tile className="sm:col-span-2" titulo="Esperando resposta" acao={<Link href="/inbox" className="font-mono text-[12px] font-medium text-muted-foreground hover:text-foreground">{conversas ? `${conversas} no total` : "Conversas"}</Link>}>
      {!topo.length ? <Vazio titulo="Tudo respondido">Quando alguém escrever, aparece aqui.</Vazio> : (
        <div className="relative flex-1" style={{ minHeight: 60 + topo.length * 50 }} onPointerLeave={() => setEm(null)}>
          {topo.map((a, i) => (
            <Link key={a.id} href={`/inbox?c=${a.id}`} onPointerEnter={() => setEm(i)} onFocus={() => setEm(i)} onBlur={() => setEm(null)} className="absolute inset-x-0 flex h-[84px] items-start gap-3 rounded-[20px] border border-border bg-muted p-3 shadow-[0_-8px_24px_-12px_rgb(0_0_0/0.5)] outline-none focus-visible:ring-2 focus-visible:ring-ring"
              style={{ top: i * 50, zIndex: i + 1, opacity: montado ? 1 : 0, transform: `translateY(${montado ? (em !== null && i > em ? 24 : 0) : 20}px)`, transition: `transform 450ms ${EASE} ${montado && em === null ? i * 40 : 0}ms, opacity 400ms ease` }}>
              <Foto id={a.contact?.id} nome={a.contact?.name} url={a.contact?.avatar_url} tamanho={32} />
              <span className="min-w-0 flex-1"><span className="flex h-8 items-center justify-between gap-2"><span className="truncate text-[13px] font-medium">{nomeDe(a.contact)}</span><span className="shrink-0 font-mono text-[11px] text-muted-foreground">{quando(a.last_message_at)}</span></span><span className="block truncate text-[12px] text-muted-foreground">{a.last_message}</span></span>
            </Link>
          ))}
        </div>
      )}
    </Tile>
  )
}

function Recentes({ className }: { className?: string }) {
  const [leads, setLeads] = useState<Lead[] | null>(null)
  useEffect(() => {
    const f = () => authFetch("/api/leads").then((r) => (r.ok ? r.json() : null)).then((x) => setLeads([...(x?.leads || [])].sort((a: Lead, b: Lead) => b.created_at.localeCompare(a.created_at)).slice(0, 6))).catch(() => setLeads([]))
    f(); window.addEventListener("zf:leads", f)
    return () => window.removeEventListener("zf:leads", f)
  }, [])
  return (
    <Tile titulo="Leads mais novos" className={className} acao={<Link href="/funil" className="font-mono text-[12px] font-medium text-muted-foreground hover:text-foreground">Ver o funil</Link>}>
      {!leads ? <div className="h-60 animate-pulse rounded-2xl bg-muted/50" /> : !leads.length ? <Vazio titulo="Nenhum lead ainda">Quem escreve pela primeira vez entra aqui sozinho.</Vazio>
        : <div className="-mx-2">{leads.map((l) => <Linha key={l.id} href={`/funil?lead=${l.id}`} inicio={<Foto id={l.contact?.id} nome={l.name} url={l.contact ? l.contact.avatar_url : ""} tamanho={36} />} titulo={l.name} nota={<span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full" style={{ background: etapa(l.stage).cor }} />{etapa(l.stage).nome}</span>} fim={<span className="text-right"><span className="block font-mono text-[13px] font-medium">{l.value ? reais(l.value) : ""}</span><span className="block text-[11px] text-muted-foreground">{quando(l.created_at)}</span></span>} />)}</div>}
    </Tile>
  )
}
