"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowLeft, MonitorDown, Pin, PinOff, WifiOff } from "lucide-react"
import { Marca } from "@/components/brand/logo"
import { Foto } from "@/components/crm/foto"
import { PlanBadge } from "@/components/crm/plan-gate"
import { useAuth } from "@/contexts/auth-context"
import { useAvisos } from "@/hooks/use-avisos"
import { usePlan } from "@/hooks/use-plan"
import { telefone } from "@/lib/formato"
import { aplicarTema, ROTAS_DO_SITE } from "@/lib/tema"
import { cn } from "@/lib/utils"
import { InstalarApp } from "./instalar"
import { ADMIN, ativo, PAINEL, type Item } from "./menus"

/** Fica no layout, acima das páginas: trocar de rota troca só o conteúdo, e o menu continua como estava. */
export function Moldura({ children }: { children: React.ReactNode }) {
  const caminho = usePathname() || "/", { user, isAdmin } = useAuth(), admin = caminho === "/admin" || caminho.startsWith("/admin/")
  // entre o site, sempre claro, e o painel, no tema de cada um
  const doSite = ROTAS_DO_SITE.includes(caminho)
  useLayoutEffect(() => { aplicarTema() }, [doSite])
  if (!admin && !PAINEL.some((g) => g.itens.some((x) => ativo(x.href, caminho)))) return <>{children}</>
  return <div data-moldura className="flex h-dvh overflow-hidden bg-background">{user && (!admin || isAdmin) && <Menu caminho={caminho} admin={admin} />}{children}</div>
}

/**
 * Menu do computador. Recolhido mostra só os ícones; com o cursor em cima (ou o foco do teclado) abre com os nomes,
 * e a tela acompanha. O alfinete, no canto de cima, deixa sempre aberto.
 */
function Menu({ caminho, admin }: { caminho: string; admin: boolean }) {
  const { conversas: naoLidas, numeros } = useAvisos(), numero = numeros.find((n) => n.status === "connected") || numeros[0], grupos = admin ? ADMIN : PAINEL
  // só é montado no navegador, depois da entrada: nasce já na largura certa
  const [fixo, setFixo] = useState(() => localStorage.getItem("zf-menu-fixo") === "1"), onFixar = () => { localStorage.setItem("zf-menu-fixo", fixo ? "0" : "1"); setFixo(!fixo) }
  const { planName, can, leads } = usePlan(), { sub } = useAuth(), [sobre, setSobre] = useState(false), espera = useRef<ReturnType<typeof setTimeout> | null>(null), aberto = fixo || sobre
  // um atraso curto evita que o menu abra quando o cursor só passa por ele
  const ir = (v: boolean, ms: number) => { if (espera.current) clearTimeout(espera.current); espera.current = setTimeout(() => setSobre(v), ms) }
  useEffect(() => () => { if (espera.current) clearTimeout(espera.current) }, [])
  const some = cn("min-w-0 transition-opacity duration-200", aberto ? "opacity-100 delay-75" : "pointer-events-none opacity-0"), linha = "flex h-9 items-center rounded-xl text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", lugar = "relative grid w-10 shrink-0 place-items-center"
  const Entrada = ({ x }: { x: Item }) => {
    const aqui = ativo(x.href, caminho), preso = !!x.feature && !can(x.feature), novas = !preso && x.href === "/inbox" ? naoLidas : 0
    return (
      <li><Link href={preso ? "/gerenciar-plano" : x.href} aria-current={aqui ? "page" : undefined} aria-label={x.label + (novas ? `, ${novas} esperando` : "") + (preso ? ", disponível em outro plano" : "")} title={aberto ? undefined : x.label} className={cn(linha, aqui ? "bg-primary/12 font-medium text-primary" : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground", preso && "opacity-70")}>
        <span className={lugar}><x.icon className="size-[18px]" />{novas > 0 && !aberto && <span className="absolute right-1.5 top-0 size-2 rounded-full bg-primary ring-2 ring-sidebar" />}</span>
        <span className={cn(some, "flex flex-1 items-center gap-2 pr-2")}><span className="flex-1 truncate">{x.label}</span>{preso && <PlanBadge feature={x.feature!} />}{novas > 0 && <span className="min-w-5 rounded-full bg-primary px-1.5 text-center font-mono text-[11px] font-semibold leading-5 text-primary-foreground">{novas > 99 ? "99+" : novas}</span>}</span>
      </Link></li>
    )
  }
  const ligado = numero?.status === "connected"
  return (
    <aside data-aberto={aberto} onPointerEnter={(e) => { if (e.pointerType === "mouse") ir(true, 90) }} onPointerLeave={(e) => { if (e.pointerType === "mouse") ir(false, 180) }}
      onFocus={(e) => { if (e.target.matches(":focus-visible")) ir(true, 0) }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) ir(false, 120) }}
      className={cn("hidden h-dvh shrink-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:flex", aberto ? "w-[248px]" : "w-[60px]")}>
      <div className="flex h-16 shrink-0 items-center pl-2.5 pr-2">
        <Link href={admin ? "/admin" : "/dashboard"} aria-label="ZapFunnel, início" className="flex min-w-0 flex-1 items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className={lugar}><Marca size={28} /></span><span className={cn(some, "whitespace-nowrap pl-1 leading-tight")}><span className="block text-[17px] font-bold tracking-[-0.03em]">ZapFunnel</span>{admin && <span className="block text-[11px] text-muted-foreground">Administração</span>}</span>
        </Link>
        <button type="button" onClick={onFixar} aria-pressed={fixo} aria-label={fixo ? "Soltar o menu" : "Fixar o menu aberto"} title={fixo ? "Soltar o menu" : "Fixar o menu aberto"} tabIndex={aberto ? 0 : -1} className={cn("grid size-8 shrink-0 place-items-center rounded-lg transition-opacity hover:bg-sidebar-accent hover:text-foreground", aberto ? "opacity-100" : "pointer-events-none opacity-0", fixo ? "text-primary" : "text-muted-foreground")}>{fixo ? <PinOff className="size-4" /> : <Pin className="size-4" />}</button>
      </div>
      <nav aria-label="Menu principal" className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-2.5 pb-4 [scrollbar-width:none]">
        {grupos.map((g, i) => <div key={g.nome} className="relative"><p className={cn(some, "whitespace-nowrap px-2.5 pb-1.5 pt-4 text-[11px] font-medium text-muted-foreground")}>{g.nome}</p>{i > 0 && <span aria-hidden className={cn("absolute inset-x-2 top-6 h-px bg-sidebar-border transition-opacity", aberto && "opacity-0")} />}<ul className="flex flex-col gap-0.5">{g.itens.map((x) => <Entrada key={x.href} x={x} />)}</ul></div>)}
      </nav>
      <div className="space-y-0.5 border-t border-sidebar-border px-2.5 py-2.5">
        <InstalarApp>{(abrir) => <button type="button" onClick={abrir} aria-label="Instalar o aplicativo" title={aberto ? undefined : "Instalar o aplicativo"} className={cn(linha, "w-full text-left text-muted-foreground hover:bg-sidebar-accent hover:text-foreground")}><span className={lugar}><MonitorDown className="size-[18px]" /></span><span className={cn(some, "flex-1 truncate")}>Instalar o aplicativo</span></button>}</InstalarApp>
        {admin ? <Link href="/dashboard" title={aberto ? undefined : "Voltar ao painel"} aria-label="Voltar ao painel" className={cn(linha, "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground")}><span className={lugar}><ArrowLeft className="size-[18px]" /></span><span className={cn(some, "flex-1 truncate")}>Voltar ao painel</span></Link> : <>
          <Link href="/conectar" aria-label={ligado ? "WhatsApp conectado" : "WhatsApp desconectado"} title={aberto ? undefined : ligado ? "WhatsApp conectado" : "WhatsApp desconectado"} className={cn(linha, "h-12 hover:bg-sidebar-accent")}>
            <span className={lugar}>{ligado ? <Foto nome={numero.nome || numero.label} url={numero.foto} tamanho={30} /> : <WifiOff className="size-[18px] text-muted-foreground" />}<span className={cn("absolute bottom-0 right-1 size-2.5 rounded-full ring-2 ring-sidebar", ligado ? "bg-primary" : "bg-amber-400")} /></span>
            <span className={cn(some, "flex-1 pr-2 leading-tight")}><span className="block truncate font-medium">{ligado ? numero.nome || numero.label || "WhatsApp" : "WhatsApp desconectado"}</span><span className="block truncate text-[11px] text-muted-foreground">{ligado ? telefone(numero.phone) || "Conectado" : "Toque para conectar"}</span></span>
          </Link>
          <div className={cn("grid transition-[grid-template-rows] duration-300", aberto ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}><div className="overflow-hidden"><Link href="/gerenciar-plano" tabIndex={aberto ? 0 : -1} className="mt-1.5 flex w-[226px] items-center justify-between gap-2 rounded-xl border border-sidebar-border px-3 py-2.5 text-[12px] text-muted-foreground hover:border-foreground/20"><span>Plano <b className="font-semibold text-foreground">{sub?.trial_active ? "Teste Pro" : planName}</b></span><span>{leads.unlimited ? "contatos sem limite" : `até ${leads.limit} contatos`}</span></Link></div></div>
        </>}
      </div>
    </aside>
  )
}
