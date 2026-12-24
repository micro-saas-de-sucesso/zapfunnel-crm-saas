"use client"

import { useSyncExternalStore } from "react"
import { Monitor, Moon, Sun } from "lucide-react"
import { estaEscuro, lerTema, mudarTema, ouvirTema, type Tema } from "@/lib/tema"
import { cn } from "@/lib/utils"

export const useTema = () => ({ escolha: useSyncExternalStore(ouvirTema, lerTema, () => "escuro" as Tema), escuro: useSyncExternalStore(ouvirTema, estaEscuro, () => true) })

/** Um toque troca entre claro e escuro. */
export function BotaoTema({ className }: { className?: string }) {
  const { escuro } = useTema(), nome = escuro ? "Usar o tema claro" : "Usar o tema escuro", I = escuro ? Sun : Moon
  return <button type="button" onClick={() => mudarTema(escuro ? "claro" : "escuro")} aria-label={nome} title={nome} className={cn("grid size-9 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:border-foreground/20 hover:text-foreground", className)}><I className="size-4" /></button>
}

const OPCOES = [["claro", "Claro", Sun], ["escuro", "Escuro", Moon], ["sistema", "Do aparelho", Monitor]] as const
/** As três opções, para a tela de configurações. */
export function EscolherTema() {
  const { escolha } = useTema()
  return (
    <div role="radiogroup" aria-label="Tema" className="grid grid-cols-3 gap-2">
      {OPCOES.map(([id, nome, I]) => <button key={id} type="button" role="radio" aria-checked={escolha === id} onClick={() => mudarTema(id)} className={cn("flex flex-col items-center gap-2 rounded-2xl border px-2 py-4 text-[13px] transition-colors", escolha === id ? "border-primary bg-primary/10 font-medium text-foreground" : "border-border text-muted-foreground hover:text-foreground")}><I className="size-5" />{nome}</button>)}
    </div>
  )
}
