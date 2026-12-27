"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { cn } from "@/lib/utils"

/** Caixa que abre ao lado de um botão e nunca sai da tela. Fecha com Esc, clique fora ou rolagem. */
export function Flutua({ ancora, onClose, className, rotulo, children }: { ancora: DOMRect; onClose: () => void; className?: string; rotulo: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), [pos, setPos] = useState<{ left: number; top: number } | null>(null), fechar = useRef(onClose)
  fechar.current = onClose
  useLayoutEffect(() => {
    const r = ref.current!.getBoundingClientRect(), m = 8
    const top = ancora.bottom + 4 + r.height < innerHeight - m ? ancora.bottom + 4 : Math.max(m, ancora.top - 4 - r.height), left = ancora.left + r.width < innerWidth - m ? ancora.left : ancora.right - r.width
    setPos({ top, left: Math.max(m, Math.min(left, innerWidth - m - r.width)) })
  }, [ancora])
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null, sai = (e: Event) => { if (!ref.current?.contains(e.target as Node)) fechar.current() }
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); fechar.current(); antes?.focus() }
      if (!["ArrowDown", "ArrowUp"].includes(e.key) || (e.target as HTMLElement).tagName === "INPUT") return
      const l = [...(ref.current?.querySelectorAll<HTMLElement>("button:not(:disabled),a") || [])], i = l.indexOf(document.activeElement as HTMLElement)
      e.preventDefault(); l[(i + (e.key === "ArrowDown" ? 1 : -1) + l.length) % l.length]?.focus()
    }
    const t = setTimeout(() => { addEventListener("pointerdown", sai, true); addEventListener("wheel", sai, { passive: true, capture: true }) })
    addEventListener("keydown", tecla, true)
    ref.current?.querySelector<HTMLElement>("button,input")?.focus({ preventScroll: true })
    return () => { clearTimeout(t); removeEventListener("pointerdown", sai, true); removeEventListener("wheel", sai, true); removeEventListener("keydown", tecla, true) }
  }, [])
  return createPortal(<div ref={ref} role="dialog" aria-label={rotulo} style={{ ...pos, visibility: pos ? "visible" : "hidden" }} className={cn("fixed z-50 max-h-[80dvh] overflow-y-auto rounded-2xl border border-border bg-popover p-1.5 text-popover-foreground shadow-2xl", className)}>{children}</div>, document.body)
}
export function ItemMenu({ icone: I, perigo, onClick, children }: { icone: React.ElementType; perigo?: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className={cn("flex w-full items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2 text-left text-[13px] hover:bg-muted focus-visible:bg-muted focus-visible:outline-none", perigo && "text-destructive")}><I className="size-4 shrink-0 opacity-80" />{children}</button>
}
