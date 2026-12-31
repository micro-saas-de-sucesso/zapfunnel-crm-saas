"use client"

import { useEffect, useRef } from "react"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"

/** Janela sobre a tela: fecha com Esc, prende o foco (elemento dialog do navegador). */
export function Janela({ titulo, onClose, larga, children }: { titulo: string; onClose: () => void; larga?: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal() }, [])
  return (
    <dialog ref={ref} aria-label={titulo} onCancel={(e) => { e.preventDefault(); onClose() }} onMouseDown={(e) => { if (e.target === ref.current) onClose() }}
      className={cn("m-auto max-h-[90dvh] w-[calc(100vw-1.5rem)] overflow-y-auto rounded-2xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/60", larga ? "max-w-2xl" : "max-w-lg")}>
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-lg font-semibold tracking-tight">{titulo}</h2><button type="button" onClick={onClose} aria-label="Fechar" className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-5" /></button></div>
        {children}
      </div>
    </dialog>
  )
}
export const campo = "w-full rounded-lg border border-input bg-background px-3 py-2 text-base sm:text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
export const Rotulo = ({ children, nota }: { children: React.ReactNode; nota?: string }) => <span className="mb-1.5 block text-sm font-medium">{children}{nota && <span className="ml-1 font-normal text-muted-foreground">{nota}</span>}</span>
export const botao = "inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-[13px] font-semibold text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/.22),0_1px_2px_rgb(0_0_0/.25)] hover:opacity-90 disabled:opacity-50"
export const botaoLeve = "inline-flex items-center justify-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-[13px] font-medium shadow-[0_1px_2px_rgb(0_0_0/.06)] hover:bg-secondary disabled:opacity-50"
