"use client"

import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { ArrowLeft, ChevronRight, MonitorDown, PanelLeft, PanelLeftClose, Plus } from "lucide-react"
import { Marca } from "@/components/brand/logo"
import { Foto } from "@/components/crm/foto"
import { PlanBadge } from "@/components/crm/plan-gate"
import { useAuth } from "@/contexts/auth-context"
import { useAvisos } from "@/hooks/use-avisos"
import { usePlan } from "@/hooks/use-plan"
import { telefone } from "@/lib/formato"
import { aplicarTema } from "@/lib/tema"
import { cn } from "@/lib/utils"
import { MenuAvisos } from "./avisos"
import { BotaoBusca } from "./busca"
import { MenuConta } from "./conta"
import { InstalarApp } from "./instalar"
import { ADMIN, ativo, NO_PE, PAINEL, type Item } from "./menus"

/** Fica no layout, acima das páginas: trocar de rota troca só o conteúdo, e o menu continua como estava. */
export function Moldura({ children }: { children: React.ReactNode }) {
  const caminho = usePathname() || "/", { user, isAdmin } = useAuth(), admin = caminho === "/admin" || caminho.startsWith("/admin/")
  // o site é sempre claro e o painel tem as cores dele: a cada troca de tela, confere
  useLayoutEffect(() => { aplicarTema() }, [caminho])
  if (!admin && !PAINEL.some((g) => g.itens.some((x) => ativo(x.href, caminho)))) return <>{children}</>
  return <div data-moldura className="flex h-dvh overflow-hidden bg-[var(--moldura)] max-md:flex-col">{user && (!admin || isAdmin) && <Menu caminho={caminho} admin={admin} />}{children}</div>
}

/**
 * Barra do computador, preta, com a busca em cima e a conta embaixo. Vem aberta; o botão ao lado da marca recolhe.
 * Recolhida mostra só os ícones e abre com o cursor em cima ou com o foco do teclado.
 */
function Menu({ caminho, admin }: { caminho: string; admin: boolean }) {
  const { conversas: naoLidas, numeros } = useAvisos(), grupos = admin ? ADMIN : PAINEL
  // só é montado no navegador, depois da entrada: nasce já na largura certa
  const [fixo, setFixo] = useState(() => localStorage.getItem("zf-menu-fixo") !== "0"), onFixar = () => { localStorage.setItem("zf-menu-fixo", fixo ? "0" : "1"); setFixo(!fixo); if (fixo) setSobre(false) }
  const { planName, can, leads, slug, isAdmin } = usePlan(), { sub } = useAuth(), [sobre, setSobre] = useState(false), espera = useRef<ReturnType<typeof setTimeout> | null>(null), aberto = fixo || sobre
  // um atraso curto evita que a barra abra quando o cursor só passa por ela
  const ir = (v: boolean, ms: number) => { if (espera.current) clearTimeout(espera.current); espera.current = setTimeout(() => setSobre(v), ms) }
  useEffect(() => () => { if (espera.current) clearTimeout(espera.current) }, [])
  const some = cn("min-w-0 transition-opacity duration-200", aberto ? "opacity-100 delay-75" : "pointer-events-none opacity-0"), linha = "flex h-8 items-center rounded-lg text-[13px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring", lugar = "relative grid w-10 shrink-0 place-items-center"
  const Entrada = ({ x }: { x: Item }) => {
    const aqui = ativo(x.href, caminho), preso = !!x.feature && !can(x.feature), novas = !preso && x.href === "/inbox" ? naoLidas : 0
    return (
      <li><Link href={preso ? "/gerenciar-plano" : x.href} aria-current={aqui ? "page" : undefined} aria-label={x.label + (novas ? `, ${novas} esperando` : "") + (preso ? ", disponível em outro plano" : "")} title={aberto ? undefined : x.label} className={cn(linha, aqui ? "bg-gradient-to-b from-white/[.17] to-white/[.13] font-medium text-white ring-1 ring-inset ring-white/10" : "hover:bg-white/10", preso && "opacity-60")}>
        <span className={lugar}><x.icon className={cn("size-4", aqui ? "text-white" : "text-muted-foreground")} />{novas > 0 && !aberto && <span className="absolute right-1.5 top-0 size-2 rounded-full bg-verde ring-2 ring-background" />}</span>
        <span className={cn(some, "flex flex-1 items-center gap-2 pr-2")}><span className="flex-1 truncate">{x.label}</span>{preso && <PlanBadge feature={x.feature!} />}{novas > 0 && <span className="min-w-5 rounded-full bg-verde px-1.5 text-center text-[11px] font-semibold leading-[18px] text-black">{novas > 99 ? "99+" : novas}</span>}</span>
      </Link>
        {aqui && aberto && !preso && x.sub && <Suspense fallback={null}><Subitens itens={x.sub} /></Suspense>}</li>
    )
  }
  const fim = sub?.trial_active && sub.trial_ends_at ? Math.max(0, Math.ceil((+new Date(sub.trial_ends_at) - Date.now()) / 86400000)) : null, semPlano = !isAdmin && (fim !== null || slug === "inicial")
  return (
    <aside data-aberto={aberto} onPointerEnter={(e) => { if (e.pointerType === "mouse" && !fixo) ir(true, 90) }} onPointerLeave={(e) => { if (e.pointerType === "mouse") ir(false, 180) }}
      onFocus={(e) => { if (e.target.matches(":focus-visible")) ir(true, 0) }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) ir(false, 120) }}
      className={cn("dark lateral relative isolate hidden h-dvh shrink-0 flex-col overflow-hidden transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:flex", aberto ? "w-[248px]" : "w-[60px]")}>
      <span aria-hidden className="brilho pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-72" />
      <div className="flex h-14 shrink-0 items-center pl-2.5 pr-2.5">
        <Link href={admin ? "/admin" : "/dashboard"} aria-label="ZapFunnel, início" className="flex min-w-0 flex-1 items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className={lugar}><Marca size={26} /></span><span className={cn(some, "whitespace-nowrap leading-tight")}><span className="block text-[15px] font-bold tracking-[-0.02em] text-white">ZapFunnel</span>{admin && <span className="block text-[11px] text-muted-foreground">Administração</span>}</span>
        </Link>
        <button type="button" onClick={onFixar} aria-pressed={fixo} aria-label={fixo ? "Recolher o menu" : "Fixar o menu aberto"} title={fixo ? "Recolher o menu" : "Fixar o menu aberto"} tabIndex={aberto ? 0 : -1} className={cn("grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground outline-none transition-opacity hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-ring", aberto ? "opacity-100" : "pointer-events-none opacity-0")}>{fixo ? <PanelLeftClose className="size-4" /> : <PanelLeft className="size-4" />}</button>
      </div>
      <div className="shrink-0 px-2.5 pb-2"><BotaoBusca campo={aberto} /></div>
      <nav aria-label="Menu principal" className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-2.5 pb-6 [mask-image:linear-gradient(#000_calc(100%-24px),transparent)] [scrollbar-width:none]">
        {grupos.map((g, i) => <Grupo key={g.nome} nome={g.nome} primeiro={!i} aberto={aberto} some={some}>{g.itens.filter((x) => x.href !== NO_PE).map((x) => <Entrada key={x.href} x={x} />)}</Grupo>)}
        {!admin && numeros.length > 0 && <Grupo nome="Números" href="/conectar" aberto={aberto} some={some}>{numeros.slice(0, 5).map((n) => { const ligado = n.status === "connected", nome = n.nome || n.label || "WhatsApp"; return (
          <li key={n.id}><Link href="/conectar" aria-label={`${nome}, ${ligado ? "conectado" : "desconectado"}`} title={aberto ? telefone(n.phone) || undefined : nome} className={cn(linha, "hover:bg-white/10")}><span className={lugar}><Foto nome={nome} url={n.foto} tamanho={20} /><span className={cn("absolute bottom-[-2px] right-[7px] size-2 rounded-full ring-2 ring-background", ligado ? "bg-verde" : "bg-amber-400")} /></span><span className={cn(some, "flex-1 truncate pr-2")}>{nome}{!ligado && <span className="text-muted-foreground">, desligado</span>}</span></Link></li>) })}</Grupo>}
      </nav>
      <div className="shrink-0 space-y-0.5 px-2.5 pb-3 pt-2">
        <InstalarApp>{(abrir) => <button type="button" onClick={abrir} aria-label="Instalar o aplicativo" title={aberto ? undefined : "Instalar o aplicativo"} className={cn(linha, "w-full text-left hover:bg-white/10")}><span className={lugar}><MonitorDown className="size-4 text-muted-foreground" /></span><span className={cn(some, "flex-1 truncate")}>Instalar o aplicativo</span></button>}</InstalarApp>
        {admin ? <Link href="/dashboard" title={aberto ? undefined : "Voltar ao painel"} aria-label="Voltar ao painel" className={cn(linha, "hover:bg-white/10")}><span className={lugar}><ArrowLeft className="size-4 text-muted-foreground" /></span><span className={cn(some, "flex-1 truncate")}>Voltar ao painel</span></Link>
          : <ul>{grupos.flatMap((g) => g.itens).filter((x) => x.href === NO_PE).map((x) => <Entrada key={x.href} x={x} />)}</ul>}
        <div className={cn("flex items-center", !aberto && "flex-col-reverse")}><MenuConta admin={admin} lateral curto={!aberto} /><MenuAvisos lateral /></div>
        {!admin && <div className={cn("grid transition-[grid-template-rows] duration-300", aberto ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}><div className="overflow-hidden"><div className="mt-2 w-[228px] border-t border-white/15 px-1.5 pt-3">
          <p className="text-[13px] font-medium text-white">{fim !== null ? (fim ? `O teste termina em ${fim} ${fim === 1 ? "dia" : "dias"}` : "O teste termina hoje") : `Plano ${planName}`}</p>
          <p className="mt-0.5 text-[11.5px] text-white/70">{leads.unlimited ? "Contatos sem limite" : `Até ${Number(leads.limit).toLocaleString("pt-BR")} contatos`}</p>
          <Link href="/gerenciar-plano" tabIndex={aberto ? 0 : -1} className={cn("mt-2.5 block rounded-full py-1.5 text-center text-[12.5px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring", semPlano ? "bg-white text-black hover:bg-white/90" : "bg-white/15 text-white hover:bg-white/25")}>{semPlano ? "Escolher um plano" : "Ver plano e uso"}</Link>
        </div></div></div>}
      </div>
    </aside>
  )
}
function Grupo({ nome, primeiro, aberto, some, href, children }: { nome: string; primeiro?: boolean; aberto: boolean; some: string; href?: string; children: React.ReactNode }) {
  const chave = `zf-grupo-${nome}`, [fechado, setFechado] = useState(() => localStorage.getItem(chave) === "1"), mostra = !aberto || !fechado || primeiro
  if (primeiro) return <ul aria-label={nome} className="flex flex-col gap-0.5">{children}</ul>
  return (
    <div className="relative mt-3">
      <div className={cn(some, "flex h-7 items-center")}><button type="button" aria-expanded={mostra} tabIndex={aberto ? 0 : -1} onClick={() => { localStorage.setItem(chave, fechado ? "0" : "1"); setFechado(!fechado) }} className="flex flex-1 items-center gap-1 whitespace-nowrap rounded-md px-2 text-left text-[12px] font-medium text-muted-foreground outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-ring">{nome}<ChevronRight className={cn("size-3 transition-transform", mostra && "rotate-90")} /></button>
        {href && <Link href={href} aria-label="Conectar outro número" title="Conectar outro número" tabIndex={aberto ? 0 : -1} className="grid size-6 place-items-center rounded-md text-muted-foreground hover:bg-white/10 hover:text-white"><Plus className="size-3.5" /></Link>}</div>
      <span aria-hidden className={cn("absolute inset-x-2 top-3 h-px bg-white/12 transition-opacity", aberto && "opacity-0")} />
      {mostra && <ul className="flex flex-col gap-0.5">{children}</ul>}
    </div>
  )
}
function Subitens({ itens }: { itens: { href: string; label: string }[] }) {
  const p = useSearchParams()
  return <ul className="mt-0.5 flex flex-col gap-0.5">{itens.map((s) => { const [k, v] = s.href.split("?")[1].split("="), aqui = p.get(k) === v; return <li key={s.href}><Link href={s.href} aria-current={aqui ? "true" : undefined} className={cn("flex h-7 items-center rounded-lg pl-10 text-[13px] outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-ring", aqui ? "font-medium text-white" : "text-muted-foreground")}>{s.label}</Link></li> })}</ul>
}
