"use client"
import { cn } from "@/lib/utils"
/** Liga e desliga. */
export function Chave({ ligada, onChange, rotulo, disabled }: { ligada: boolean; onChange: (v: boolean) => void; rotulo: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={ligada} aria-label={rotulo} disabled={disabled} onClick={() => onChange(!ligada)} className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50", ligada ? "bg-primary" : "bg-secondary")}>
      <span className={cn("absolute left-0 top-0.5 size-5 rounded-full bg-white transition-transform", ligada ? "translate-x-[22px]" : "translate-x-0.5")} />
    </button>
  )
}
