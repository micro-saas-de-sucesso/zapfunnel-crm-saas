"use client"

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Bell, Check, WifiOff } from "lucide-react"
import { toast } from "sonner"
import { authFetch } from "@/contexts/auth-context"
import { Foto } from "@/components/crm/foto"
import { Icone, Linha, Vazio } from "@/components/ui/bento"
import { atualizarAvisos, limparAvisos, useAvisos } from "@/hooks/use-avisos"
import { quando } from "@/lib/datas"
import { telefone, nomeDe } from "@/lib/formato"
import { cn } from "@/lib/utils"

/** Sino: conversas com mensagem não lida e números que caíram. Na barra do lado a janela abre ao lado dela, para cima. */
export function MenuAvisos({ lateral }: { lateral?: boolean }) {
  const { itens, conversas, caidas } = useAvisos(), [aberto, setAberto] = useState(false), ref = useRef<HTMLDivElement>(null), janela = useRef<HTMLDivElement>(null), [lugar, setLugar] = useState<React.CSSProperties>({}), caminho = usePathname(), total = conversas + caidas.length
  useEffect(() => setAberto(false), [caminho])
  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node) && !janela.current?.contains(e.target as Node)) setAberto(false) }, esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAberto(false) }
    document.addEventListener("pointerdown", fora); document.addEventListener("keydown", esc)
    return () => { document.removeEventListener("pointerdown", fora); document.removeEventListener("keydown", esc) }
  }, [aberto])
  async function lerTodas() {
    limparAvisos()
    const r = await authFetch("/api/conversations", { method: "PATCH", body: "{}" }).catch(() => null)
    if (!r?.ok) toast.error("Não foi possível marcar como lido.")
    atualizarAvisos()
  }
  return (
    <div className="relative" ref={ref}>
      <button onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setLugar(lateral ? { left: r.right + 14, bottom: Math.max(12, innerHeight - r.bottom - 60) } : {}); setAberto((v) => !v); if (!aberto) atualizarAvisos() }} aria-label={total ? `Avisos, ${total} esperando` : "Avisos"} aria-expanded={aberto} className="relative grid size-9 place-items-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-white/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
        <Bell className="size-4" />
        {total > 0 && <span className="absolute right-0 top-0 min-w-4 rounded-full bg-[#d5002d] px-1 text-center text-[10px] font-bold leading-4 text-white">{total > 99 ? "99+" : total}</span>}
      </button>
      {aberto && createPortal(
        <div ref={janela} role="dialog" aria-label="Avisos" style={lugar} className={cn("fixed z-50 overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl", lateral ? "w-[370px]" : "inset-x-3 top-[3.75rem] sm:left-auto sm:w-[370px]")}>
          <div className="flex items-center justify-between px-5 pb-2 pt-4"><p className="text-[13px] font-medium text-muted-foreground">Avisos</p>{conversas > 0 && <button onClick={lerTodas} className="flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-elo hover:bg-muted"><Check className="size-3.5" /> Marcar tudo como lido</button>}</div>
          <div className="max-h-[min(440px,60dvh)] overflow-y-auto px-3 pb-2">
            {caidas.map((c) => <Linha key={c.id} href="/conectar" inicio={<Icone de={WifiOff} tom="ambar" />} titulo={`${c.label || "WhatsApp"} desconectado`} nota={`${telefone(c.phone) || "número"}: toque para ligar de novo`} />)}
            {itens.map((a) => <Linha key={a.id} href={`/inbox?c=${a.id}`} inicio={<Foto id={a.contact?.id} nome={a.contact?.name} url={a.contact?.avatar_url} tamanho={36} />} titulo={nomeDe(a.contact) || "Nova conversa"} nota={a.last_message || "Nova mensagem"}
              fim={<span className="flex flex-col items-end gap-1"><span className="text-[11px] text-muted-foreground">{quando(a.last_message_at)}</span><span className="min-w-4 rounded-full bg-verde px-1 text-center text-[10px] font-bold leading-4 text-white dark:text-black">{a.unread}</span></span>} />)}
            {!total && <Vazio titulo="Tudo em dia">Nenhuma mensagem esperando resposta.</Vazio>}
          </div>
          <Link href="/inbox" className="block border-t border-border py-3 text-center text-xs font-medium text-muted-foreground hover:text-foreground">Ver todas as conversas</Link>
        </div>, document.body)}
    </div>
  )
}
