"use client"

import { useMemo, useState } from "react"
import { ArrowLeft, ChevronRight, Search, X } from "lucide-react"
import { GRUPOS, TIPOS, type Grupo } from "@/lib/automacao/tipos"
import { simples } from "@/components/crm/escolher-contato"
import { Icone } from "./icones"

/** Gaveta da direita com todos os passos. Também dá para arrastar um passo para o desenho. */
export function EscolherPasso({ inicio, onEscolher, onClose }: { inicio: Grupo | null; onEscolher: (tipo: string) => void; onClose: () => void }) {
  const [q, setQ] = useState(""), [grupo, setGrupo] = useState<Grupo | null>(inicio), s = simples(q.trim())
  const l = useMemo(() => TIPOS.filter((t) => (s ? simples(`${t.nome} ${t.desc} ${t.palavras || ""}`).includes(s) : t.grupo === grupo)).sort((a, b) => Number(simples(b.nome).startsWith(s)) - Number(simples(a.nome).startsWith(s))), [s, grupo]), g = GRUPOS.find((x) => x.id === grupo)
  return (
    <aside aria-label="Escolher passo" className="absolute inset-y-0 right-0 z-20 flex w-full max-w-[370px] flex-col border-l border-border bg-card shadow-2xl" onKeyDown={(e) => { if (e.key === "Escape") onClose() }}>
      <div className="flex items-center gap-2 p-4 pb-2">{g && !s && <button type="button" aria-label="Voltar" onClick={() => setGrupo(null)} className="grid size-8 place-items-center rounded-full hover:bg-muted"><ArrowLeft className="size-4" /></button>}<h2 className="flex-1 text-[15px] font-semibold">{s ? "Resultado" : g ? g.nome : "O que acontece agora?"}</h2><button type="button" aria-label="Fechar" onClick={onClose} className="grid size-8 place-items-center rounded-full hover:bg-muted"><X className="size-4" /></button></div>
      <label className="relative mx-4 mb-2 block"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && s && l[0]) { e.preventDefault(); onEscolher(l[0].id) } }} aria-label="Buscar passo" placeholder="Buscar passo" className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-base outline-none focus:border-primary sm:text-sm" /></label>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {!s && !g ? GRUPOS.map((x) => <button key={x.id} type="button" onClick={() => setGrupo(x.id)} className="flex w-full items-center gap-3.5 rounded-xl p-3 text-left hover:bg-muted"><Icone nome={x.icone} className="size-6 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1"><span className="block text-[14px] font-medium">{x.nome}</span><span className="block text-[12px] text-muted-foreground">{x.desc}</span></span><ChevronRight className="size-4 text-muted-foreground" /></button>)
          : l.map((t) => <button key={t.id} type="button" draggable onDragStart={(e) => { e.dataTransfer.setData("application/zf-passo", t.id); e.dataTransfer.effectAllowed = "copy" }} onClick={() => onEscolher(t.id)} className="flex w-full items-center gap-3.5 rounded-xl p-3 text-left hover:bg-muted"><Icone nome={t.icone} cor={t.cor} className="size-6 shrink-0" /><span className="min-w-0"><span className="block text-[14px] font-medium">{t.nome}</span><span className="block text-[12px] text-muted-foreground">{t.desc}</span></span></button>)}
        {s && !l.length && <p className="p-6 text-center text-[13px] text-muted-foreground">Nenhum passo com esse nome.</p>}
      </div>
    </aside>
  )
}
