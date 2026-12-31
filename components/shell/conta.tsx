"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowUpRight, CreditCard, LayoutDashboard, LayoutGrid, LogOut, Moon, QrCode, Settings, Sun, UserRound } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Foto } from "@/components/crm/foto"
import { useAuth } from "@/contexts/auth-context"
import { usePerfil } from "@/hooks/use-perfil"
import { mudarTema } from "@/lib/tema"
import { cn } from "@/lib/utils"
import { useTema } from "./tema"

/** Foto, nome e plano de quem está usando, com os atalhos da conta. */
export function MenuConta({ admin, lateral, curto }: { admin?: boolean; lateral?: boolean; curto?: boolean }) {
  const router = useRouter(), { sub, isAdmin, signOut } = useAuth(), { nome, email, foto } = usePerfil(), { escuro } = useTema()
  const papel = isAdmin ? "Admin" : sub?.trial_active ? "Teste Pro" : sub?.plan?.name ? `Plano ${sub.plan.name}` : "Plano Inicial"
  const itens = [
    ...(isAdmin ? [admin ? { href: "/dashboard", label: "Voltar ao painel", icon: LayoutDashboard } : { href: "/admin", label: "Administração", icon: LayoutGrid }] : []),
    { href: "/perfil", label: "Meu perfil", icon: UserRound }, { href: "/gerenciar-plano", label: "Gerenciar plano", icon: CreditCard },
    { href: "/conectar", label: "Conectar WhatsApp", icon: QrCode }, { href: "/configuracoes", label: "Configurações", icon: Settings }, { href: "/", label: "Ver o site", icon: ArrowUpRight },
  ]
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="Sua conta" title={curto ? nome : undefined} className={cn("flex min-w-0 items-center rounded-lg text-left outline-none transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-ring", lateral ? "h-11 flex-1" : "size-9 shrink-0 justify-center")}>
        <span className={cn("grid shrink-0 place-items-center", lateral && "w-10")}><Foto nome={nome} url={foto} tamanho={lateral ? 26 : 30} /></span>
        {lateral && !curto && <span className="min-w-0 flex-1 pr-2 leading-tight"><span className="block truncate text-[13px] font-medium">{nome}</span><span className="block truncate text-[11px] text-muted-foreground">{papel}</span></span>}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={lateral ? "start" : "end"} side={lateral ? "top" : "bottom"} sideOffset={8} className="w-64 rounded-2xl p-1.5">
        <div className="flex items-center gap-3 px-2 py-2"><Foto nome={nome} url={foto} tamanho={36} /><div className="min-w-0 leading-tight"><p className="truncate text-sm font-medium">{nome}</p><p className="truncate text-xs text-muted-foreground">{email}</p></div></div>
        <DropdownMenuSeparator />
        {itens.map((x) => <DropdownMenuItem key={x.href} render={<Link href={x.href} />} className="cursor-pointer gap-2.5 rounded-xl py-2"><x.icon className="size-4 text-muted-foreground" />{x.label}</DropdownMenuItem>)}
        <DropdownMenuItem closeOnClick={false} onClick={() => mudarTema(escuro ? "claro" : "escuro")} className="cursor-pointer gap-2.5 rounded-xl py-2">{escuro ? <Sun className="size-4 text-muted-foreground" /> : <Moon className="size-4 text-muted-foreground" />}{escuro ? "Tema claro" : "Tema escuro"}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={async () => { await signOut(); router.push("/login") }} className="cursor-pointer gap-2.5 rounded-xl py-2 text-destructive focus:text-destructive"><LogOut className="size-4" /> Sair</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
