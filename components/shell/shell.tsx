"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { ArrowLeft, ArrowUpRight, CircleHelp, MonitorDown, Moon, MoreHorizontal, Plus, Sun } from "lucide-react"
import { JanelaLead, type Lead } from "@/components/crm/janela-lead"
import { useAuth } from "@/contexts/auth-context"
import { esquecerAvisos, useAvisos } from "@/hooks/use-avisos"
import { cn } from "@/lib/utils"
import { ADMIN, ativo, PAINEL } from "./menus"
import { Marca } from "@/components/brand/logo"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { mudarTema } from "@/lib/tema"
import { BotaoBusca, Busca } from "./busca"
import { MenuAvisos } from "./avisos"
import { MenuConta } from "./conta"
import { InstalarApp } from "./instalar"
import { useTema } from "./tema"

/** O que muda a cada tela: a folha clara, com cabeçalho e conteúdo, e barra do celular. O menu do lado fica em moldura.tsx e não é remontado. */
export function Shell({ area, title, subtitle, children, noPadding, acoes }: { area: "painel" | "admin"; title: string; subtitle?: string; children: React.ReactNode; noPadding?: boolean; acoes?: React.ReactNode }) {
  const caminho = usePathname(), router = useRouter(), { user, loading } = useAuth(), { conversas } = useAvisos(), { escuro } = useTema(), admin = area === "admin"
  const grupos = admin ? ADMIN : PAINEL, todos = grupos.flatMap((g) => g.itens), fixos = todos.slice(0, 4), resto = todos.slice(4)
  const [mais, setMais] = useState(false), [lead, setLead] = useState<Partial<Lead> | null>(null)
  useEffect(() => { if (!loading && !user) { esquecerAvisos(); router.replace(`/login?next=${encodeURIComponent(caminho)}`) } }, [loading, user, router, caminho])
  useEffect(() => { setMais(false) }, [caminho])

  if (!user) return <div className="grid h-dvh flex-1 place-items-center rounded-2xl bg-background" role="status" aria-label="Carregando"><span className="size-7 animate-spin rounded-full border-2 border-border border-t-primary" /></div>

  const Icone = todos.find((x) => ativo(x.href, caminho))?.icon
  return (
    <>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col md:py-2 md:pr-2">
        <div data-barra className="dark lateral flex h-14 shrink-0 items-center gap-1 px-3 md:hidden">
          <Link href={admin ? "/admin" : "/dashboard"} aria-label="ZapFunnel, início" className="mr-auto flex items-center gap-2 text-[15px] font-bold tracking-[-0.02em] text-white"><Marca size={26} />ZapFunnel</Link>
          <BotaoBusca /><MenuAvisos /><MenuConta admin={admin} />
        </div>
        <div data-folha className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-2xl bg-background md:rounded-2xl">
          <header className="z-30 flex min-h-14 shrink-0 items-center gap-2 px-4 py-2 md:px-5">
            {Icone && <Icone aria-hidden className="size-[18px] shrink-0 text-foreground max-sm:hidden" />}
            <div className="flex min-w-0 flex-1 items-baseline gap-2.5"><h1 className="truncate text-[15px] font-semibold">{title}</h1>{subtitle && <p className="hidden truncate text-[13px] text-muted-foreground lg:block">{subtitle}</p>}</div>
            {acoes}
            <DropdownMenu>
              <DropdownMenuTrigger aria-label="Mais opções" className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-card shadow-[0_1px_2px_rgb(0_0_0/.06)] outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"><MoreHorizontal className="size-4" /></DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={6} className="w-56 rounded-xl p-1.5">
                <DropdownMenuItem onClick={() => mudarTema(escuro ? "claro" : "escuro")} className="cursor-pointer gap-2.5 rounded-lg py-2">{escuro ? <Sun className="size-4 text-muted-foreground" /> : <Moon className="size-4 text-muted-foreground" />}{escuro ? "Usar o tema claro" : "Usar o tema escuro"}</DropdownMenuItem>
                <DropdownMenuItem render={<Link href="/primeiros-passos" />} className="cursor-pointer gap-2.5 rounded-lg py-2"><CircleHelp className="size-4 text-muted-foreground" />Primeiros passos</DropdownMenuItem>
                <DropdownMenuItem render={<Link href="/" />} className="cursor-pointer gap-2.5 rounded-lg py-2"><ArrowUpRight className="size-4 text-muted-foreground" />Ver o site</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <button onClick={() => setLead({ stage: "novo" })} aria-label="Novo lead" className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-primary px-2.5 text-[13px] font-semibold text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/.22),0_1px_2px_rgb(0_0_0/.3)] outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:px-3.5"><Plus className="size-4 sm:hidden" /><span className="max-sm:hidden">Novo lead</span></button>
          </header>
          <main id="conteudo" tabIndex={-1} className={cn("min-h-0 flex-1 overflow-auto", noPadding ? "pb-[64px] md:pb-0" : "px-4 pb-24 pt-1 md:px-5 md:pb-6")}>{children}</main>
        </div>
      </div>
      <Busca />

      <nav aria-label="Menu" data-barra className="fixed inset-x-0 bottom-0 z-30 flex h-[64px] border-t border-border bg-card md:hidden">
        {fixos.map((x) => (
          <Link key={x.href} href={x.href} className={cn("flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px]", ativo(x.href, caminho) ? "font-semibold text-foreground" : "text-muted-foreground")}>
            <span className="relative"><x.icon className="size-5" />{x.href === "/inbox" && conversas > 0 && <span className="absolute -right-2.5 -top-1.5 min-w-4 rounded-full bg-[#d5002d] px-1 text-center text-[9px] font-bold leading-4 text-white">{conversas > 99 ? "99+" : conversas}</span>}</span><span className="max-w-full truncate px-1">{x.curto || x.label}</span>
          </Link>
        ))}
        <button onClick={() => setMais((v) => !v)} aria-expanded={mais} className={cn("flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px]", mais || resto.some((x) => ativo(x.href, caminho)) ? "font-semibold text-foreground" : "text-muted-foreground")}><MoreHorizontal className="size-5" /> Mais</button>
      </nav>
      {mais && (
        <div className="fixed inset-0 z-20 flex items-end bg-black/50 pb-[64px] md:hidden" onClick={() => setMais(false)}>
          <div className="grid max-h-[70dvh] w-full grid-cols-2 gap-1 overflow-y-auto rounded-t-2xl border-t border-border bg-card p-3">
            {resto.map((x) => <Link key={x.href} href={x.href} className={cn("flex items-center gap-2.5 rounded-2xl px-3 py-3 text-sm", ativo(x.href, caminho) ? "bg-muted font-medium" : "text-muted-foreground")}><x.icon className="size-[18px] shrink-0" /><span className="truncate">{x.label}</span></Link>)}
            <InstalarApp>{(abrir) => <button type="button" onClick={(e) => { e.stopPropagation(); abrir() }} className="flex items-center gap-2.5 rounded-2xl px-3 py-3 text-left text-sm text-muted-foreground"><MonitorDown className="size-[18px] shrink-0" /><span className="truncate">Instalar o app</span></button>}</InstalarApp>
            {admin && <Link href="/dashboard" className="flex items-center gap-2.5 rounded-2xl px-3 py-3 text-sm text-muted-foreground"><ArrowLeft className="size-[18px]" /> Voltar ao painel</Link>}
          </div>
        </div>
      )}
      {lead && <JanelaLead lead={lead} onClose={() => setLead(null)} />}
    </>
  )
}
