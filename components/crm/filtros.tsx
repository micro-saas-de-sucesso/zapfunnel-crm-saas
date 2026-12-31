"use client"

import { useEffect, useRef, useState } from "react"
import { Check, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { datasDe, intervalo, iso, PERIODOS, type Periodo } from "@/lib/periodos"
import { botao, campo } from "./janela"

/** Etiqueta cinza com ícone que abre uma janelinha embaixo. */
export function Filtro({ icone: I, texto, rotulo, children }: { icone: React.ElementType; texto: React.ReactNode; rotulo: string; children: (fechar: () => void) => React.ReactNode }) {
  const [aberto, setAberto] = useState(false), ref = useRef<HTMLDivElement>(null), botaoRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setAberto(false) }, esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setAberto(false); botaoRef.current?.focus() } }
    document.addEventListener("pointerdown", fora); document.addEventListener("keydown", esc)
    return () => { document.removeEventListener("pointerdown", fora); document.removeEventListener("keydown", esc) }
  }, [aberto])
  return (
    <div ref={ref} className="sm:relative">
      <button ref={botaoRef} type="button" aria-label={rotulo} aria-expanded={aberto} aria-haspopup="dialog" onClick={() => setAberto((v) => !v)} className="flex h-8 items-center gap-1.5 rounded-full bg-secondary px-3 text-[13px] font-medium outline-none transition-colors hover:bg-foreground/15 focus-visible:ring-2 focus-visible:ring-ring"><I className="size-4 shrink-0" /><span className="max-w-[230px] truncate">{texto}</span><ChevronDown className="size-3.5 shrink-0" /></button>
      {aberto && <div role="dialog" aria-label={rotulo} className="absolute z-40 mt-2 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-xl max-sm:inset-x-4 sm:left-0">{children(() => setAberto(false))}</div>}
    </div>
  )
}
export const Opcao = ({ aqui, onClick, children, nota }: { aqui: boolean; onClick: () => void; children: React.ReactNode; nota?: string }) => (
  <button type="button" aria-pressed={aqui} onClick={onClick} className={cn("flex w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left text-[13px] outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring", aqui && "bg-muted font-medium")}><span className="flex-1">{children}{nota && <span className="block text-[11.5px] font-normal text-muted-foreground">{nota}</span>}</span>{aqui && <Check className="size-4 shrink-0" />}</button>
)
/** Períodos prontos à esquerda e datas livres à direita. */
export function EscolherPeriodo({ periodo, de, ate, onMudar }: { periodo: Periodo; de: string; ate: string; onMudar: (p: Periodo, de: string, ate: string) => void }) {
  const [a, setA] = useState(de), [b, setB] = useState(ate), hoje = iso(new Date()), longo = (+new Date(b) - +new Date(a)) / 86400000 > 399, errado = !a || !b || a > b || b > hoje || longo
  return (
    <div className="flex flex-col sm:w-[430px] sm:flex-row">
      <div className="grid grid-cols-2 gap-0.5 sm:w-44 sm:grid-cols-1">{PERIODOS.map((p) => <Opcao key={p.id} aqui={periodo === p.id} onClick={() => onMudar(p.id, ...datasDe(p.id))}>{p.nome}</Opcao>)}</div>
      <form className="mt-2 flex flex-1 flex-col gap-3 border-t border-border p-2.5 sm:ml-1.5 sm:mt-0 sm:border-l sm:border-t-0 sm:pl-4" onSubmit={(e) => { e.preventDefault(); if (!errado) onMudar("livre", a, b) }}>
        <p className="text-[13px] font-semibold">Escolher as datas</p>
        <label className="text-[12px] text-muted-foreground">De<input type="date" max={b || hoje} value={a} onChange={(e) => setA(e.target.value)} className={cn(campo, "mt-1 text-foreground")} /></label>
        <label className="text-[12px] text-muted-foreground">Até<input type="date" min={a} max={hoje} value={b} onChange={(e) => setB(e.target.value)} className={cn(campo, "mt-1 text-foreground")} /></label>
        <p aria-live="polite" className="text-[12px] text-muted-foreground">{errado ? (longo ? "Escolha até 13 meses." : "Confira as datas.") : intervalo(a, b)}</p>
        <button disabled={errado} className={cn(botao, "mt-auto")}>Aplicar</button>
      </form>
    </div>
  )
}
