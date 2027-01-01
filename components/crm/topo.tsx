"use client"

// Peças que repetem o alto do painel nas outras telas: a faixa de quatro números e os filtros em etiqueta.
import { useMemo, useState } from "react"
import { iso } from "@/lib/periodos"
import { Carregando } from "@/components/ui/bento"
import { cn } from "@/lib/utils"
import { Filtro, Opcao } from "./filtros"

/** Quatro números lado a lado; no celular, dois. */
export const Faixa = ({ children, className }: { children: React.ReactNode; className?: string }) => <div className={cn("grid grid-cols-2 gap-3 lg:grid-cols-4", className)}>{children}</div>
export const FaixaVazia = () => <Faixa>{[1, 2, 3, 4].map((i) => <Carregando key={i} altura={82} />)}</Faixa>
/** Linha de filtros, com as ações à direita. */
export const Barra = ({ children, fim, className }: { children?: React.ReactNode; fim?: React.ReactNode; className?: string }) => <div className={cn("relative flex flex-wrap items-center gap-2", className)}>{children}{fim && <span className="flex flex-wrap items-center gap-2 sm:ml-auto">{fim}</span>}</div>
export const botaoIcone = "grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 pointer-coarse:size-10"

/** Escolha de um item só, no lugar da lista do navegador. Com muitos itens, ganha uma busca. */
export function Escolher<T extends string>({ icone, rotulo, valor, opcoes, onMudar }: { icone: React.ElementType; rotulo: string; valor: T; opcoes: readonly { id: T; nome: string; nota?: string }[]; onMudar: (v: T) => void }) {
  return <Filtro icone={icone} rotulo={rotulo} texto={opcoes.find((o) => o.id === valor)?.nome || opcoes[0]?.nome}>{(fechar) => <Itens valor={valor} rotulo={rotulo} opcoes={opcoes} onMudar={(v) => { onMudar(v); fechar() }} />}</Filtro>
}
function Itens<T extends string>({ valor, rotulo, opcoes, onMudar }: { valor: T; rotulo: string; opcoes: readonly { id: T; nome: string; nota?: string }[]; onMudar: (v: T) => void }) {
  const [q, setQ] = useState(""), limpo = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), vistas = opcoes.filter((o) => limpo(o.nome).includes(limpo(q.trim())))
  return (
    <div className="sm:w-60">
      {opcoes.length > 9 && <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Procurar em ${rotulo.toLowerCase()}`} placeholder="Procurar" className="mb-1 h-9 w-full rounded-lg border border-border bg-background px-3 text-base outline-none focus:border-primary sm:text-[13px]" />}
      <div className="max-h-72 overflow-y-auto">{vistas.map((o) => <Opcao key={o.id} aqui={o.id === valor} nota={o.nota} onClick={() => onMudar(o.id)}>{o.nome}</Opcao>)}{!vistas.length && <p className="px-2.5 py-2 text-[13px] text-muted-foreground">Nada com esse nome</p>}</div>
    </div>
  )
}

/** Junta datas em dias: a linha dos últimos `dias`, o total deles e o total dos dias logo antes. */
export function useDias<T>(itens: T[] | null, data: (x: T) => string | null | undefined, peso: (x: T) => number = () => 1, dias = 30) {
  return useMemo(() => {
    const h = new Date(), em = new Map<string, number>(), serie = Array<number>(dias).fill(0); let agora = 0, antes = 0
    for (let i = 0; i < dias * 2; i++) em.set(iso(new Date(h.getFullYear(), h.getMonth(), h.getDate() - i)), i)
    for (const x of itens || []) { const d = data(x), i = d ? em.get(iso(new Date(d))) : undefined; if (i === undefined) continue; const p = peso(x); if (i < dias) { agora += p; serie[dias - 1 - i] += p } else antes += p }
    return { serie, agora, antes }
  }, [itens, dias]) // eslint-disable-line react-hooks/exhaustive-deps
}
