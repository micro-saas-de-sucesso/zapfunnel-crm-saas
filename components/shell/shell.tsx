"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { ArrowLeft, ArrowUpRight, MonitorDown, MoreHorizontal, Plus } from "lucide-react"
import { JanelaLead, type Lead } from "@/components/crm/janela-lead"
import { useAuth } from "@/contexts/auth-context"
import { esquecerAvisos, useAvisos } from "@/hooks/use-avisos"
import { cn } from "@/lib/utils"
import { ADMIN, ativo, PAINEL } from "./menus"
import { Busca } from "./busca"
import { MenuAvisos } from "./avisos"
import { MenuConta } from "./conta"
import { InstalarApp } from "./instalar"
import { BotaoTema } from "./tema"

/** O que muda a cada tela: barra de cima, conteúdo e barra do celular. O menu do lado fica em moldura.tsx e não é remontado. */
export function Shell({ area, title, subtitle, children, noPadding }: { area: "painel" | "admin"; title: string; subtitle?: string; children: React.ReactNode; noPadding?: boolean }) {
  const caminho = usePathname(), router = useRouter(), { user, loading } = useAuth(), { conversas } = useAvisos(), admin = area === "admin"
  const grupos = admin ? ADMIN : PAINEL, todos = grupos.flatMap((g) => g.itens), fixos = todos.slice(0, 4), resto = todos.slice(4)
  const [mais, setMais] = useState(false), [lead, setLead] = useState<Partial<Lead> | null>(null)
  useEffect(() => { if (!loading && !user) { esquecerAvisos(); router.replace(`/login?next=${encodeURIComponent(caminho)}`) } }, [loading, user, router, caminho])
  useEffect(() => { setMais(false) }, [caminho])

  if (!user) return <div className="grid h-dvh flex-1 place-items-center bg-background" role="status" aria-label="Carregando"><span className="size-7 animate-spin rounded-full border-2 border-border border-t-primary" /></div>

  return (
    <>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="z-30 flex h-16 shrink-0 items-center gap-2 px-4 md:px-5">
          <div className="min-w-0 flex-1"><h1 className="truncate text-[17px] font-semibold tracking-[-0.02em]">{title}</h1>{subtitle && <p className="hidden truncate text-[12px] text-muted-foreground sm:block">{subtitle}</p>}</div>
          <Busca />
          <Link href="/" className="hidden h-9 shrink-0 items-center gap-1.5 rounded-full border border-border px-3.5 text-[13px] font-medium text-muted-foreground transition-colors hover:border-foreground/20 hover:text-foreground xl:flex"><ArrowUpRight className="size-4" /> Ver o site</Link>
          <button onClick={() => setLead({ stage: "novo" })} aria-label="Novo lead" className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-primary px-2.5 text-[13px] font-semibold text-primary-foreground transition-[filter] hover:brightness-110 md:px-3.5"><Plus className="size-4" /><span className="hidden md:inline">Novo lead</span></button>
          <BotaoTema className="hidden sm:grid" />
          <MenuAvisos />
          <MenuConta admin={admin} />
        </header>
        <main id="conteudo" tabIndex={-1} className={cn("min-h-0 flex-1 overflow-auto", noPadding ? "pb-[68px] md:pb-0" : "px-4 pb-24 pt-1 md:px-5 md:pb-6")}>{children}</main>
      </div>

      <nav aria-label="Menu" className="fixed inset-x-0 bottom-0 z-30 flex h-[68px] border-t border-border bg-sidebar/95 backdrop-blur md:hidden">
        {fixos.map((x) => (
          <Link key={x.href} href={x.href} className={cn("flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px]", ativo(x.href, caminho) ? "text-primary" : "text-muted-foreground")}>
            <span className="relative"><x.icon className="size-5" />{x.href === "/inbox" && conversas > 0 && <span className="absolute -right-2.5 -top-1.5 min-w-4 rounded-full bg-primary px-1 text-center font-mono text-[9px] font-bold leading-4 text-primary-foreground">{conversas > 99 ? "99+" : conversas}</span>}</span><span className="max-w-full truncate px-1">{x.curto || x.label}</span>
          </Link>
        ))}
        <button onClick={() => setMais((v) => !v)} aria-expanded={mais} className={cn("flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px]", mais || resto.some((x) => ativo(x.href, caminho)) ? "text-primary" : "text-muted-foreground")}><MoreHorizontal className="size-5" /> Mais</button>
      </nav>
      {mais && (
        <div className="fixed inset-0 z-20 flex items-end bg-black/60 pb-[68px] md:hidden" onClick={() => setMais(false)}>
          <div className="grid max-h-[70dvh] w-full grid-cols-2 gap-1 overflow-y-auto rounded-t-[26px] border-t border-border bg-sidebar p-3">
            {resto.map((x) => <Link key={x.href} href={x.href} className={cn("flex items-center gap-2.5 rounded-2xl px-3 py-3 text-sm", ativo(x.href, caminho) ? "bg-sidebar-accent font-medium" : "text-muted-foreground")}><x.icon className="size-[18px] shrink-0" /><span className="truncate">{x.label}</span></Link>)}
            <InstalarApp>{(abrir) => <button type="button" onClick={(e) => { e.stopPropagation(); abrir() }} className="flex items-center gap-2.5 rounded-2xl px-3 py-3 text-left text-sm text-muted-foreground"><MonitorDown className="size-[18px] shrink-0" /><span className="truncate">Instalar o app</span></button>}</InstalarApp>
            {admin && <Link href="/dashboard" className="flex items-center gap-2.5 rounded-2xl px-3 py-3 text-sm text-muted-foreground"><ArrowLeft className="size-[18px]" /> Voltar ao painel</Link>}
          </div>
        </div>
      )}
      {lead && <JanelaLead lead={lead} onClose={() => setLead(null)} />}
    </>
  )
}
