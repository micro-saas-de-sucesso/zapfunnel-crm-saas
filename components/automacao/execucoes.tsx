"use client"

import { useCallback, useEffect, useState } from "react"
import { AlertTriangle, Check, Clock, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { authFetch } from "@/contexts/auth-context"
import { Girando } from "@/components/ui/bento"
import { dia, hora } from "@/lib/datas"
import { tipoDe, type Execucao } from "@/lib/automacao/tipos"
import { cn } from "@/lib/utils"

export type Linha = { id: string; automation_id: string; contact_id: string | null; contato: string | null; trigger_event: string; status: "success" | "partial" | "failed"; error_message: string | null; created_at: string; ms: number | null; ate: string | null }
const FILTROS = [["", "Todas"], ["success", "Certas"], ["failed", "Com erro"], ["partial", "Esperando"]] as const
const S = { success: [Check, "Terminou bem", "text-emerald-400"], failed: [AlertTriangle, "Deu erro", "text-red-400"], partial: [Clock, "Esperando", "text-amber-300"] } as const
const duracao = (ms: number | null) => (ms === null ? "" : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1).replace(".", ",")} s`)

/** Histórico de execuções. Dentro do editor, escolher uma mostra o caminho dela no desenho. */
export function Execucoes({ automacao, nomes, onEscolher, onAbrir }: { automacao?: string; nomes?: Map<string, string>; onEscolher?: (e: Execucao | null) => void; onAbrir?: (l: Linha) => void }) {
  const [l, setL] = useState<Linha[] | null>(null), [f, setF] = useState(""), [sel, setSel] = useState(""), [mais, setMais] = useState(false)
  const ler = useCallback(async (antes?: string) => {
    const p = new URLSearchParams({ ...(automacao ? { automacao } : {}), ...(f ? { status: f } : {}), ...(antes ? { antes } : {}) }), r = await authFetch(`/api/automations/execucoes?${p}`).catch(() => null)
    if (!r?.ok) { setL((x) => x || []); return }
    const n: Linha[] = (await r.json()).execucoes || []
    if (antes || !document.querySelector("[data-maisexec]")) setMais(n.length >= 50)
    setL((x) => (antes ? [...(x || []), ...n] : [...n, ...(x || []).filter((k) => n.length && k.created_at < n.at(-1)!.created_at)]))
  }, [automacao, f])
  useEffect(() => { setL(null); setMais(false); ler(); const t = setInterval(() => { if (!document.hidden) ler() }, 8000); return () => clearInterval(t) }, [ler])
  async function escolher(x: Linha) {
    if (onAbrir) return onAbrir(x)
    setSel(x.id)
    const r = await authFetch(`/api/automations/execucoes?id=${x.id}`).catch(() => null), d = r?.ok ? await r.json() : null, e = d?.execucao?.steps_executed
    if (e?.v === 2) onEscolher?.(e); else { onEscolher?.(null); toast.message("Esta execução é do formato antigo e não guardou os dados dos passos.") }
  }
  async function tirar(x: Linha) {
    const espera = x.status === "partial"
    if (!confirm(espera ? "Cancelar o que falta desta execução?" : "Apagar esta execução do histórico?")) return
    const r = await authFetch(`/api/automations/execucoes?id=${x.id}${espera ? "&cancelar=1" : ""}`, { method: "DELETE" }).catch(() => null)
    if (r?.ok) { setL((k) => k?.filter((y) => y.id !== x.id) || k); ler() } else toast.error("Não foi possível.")
  }
  return (
    <div className={cn("flex min-h-0 flex-col", automacao ? "absolute inset-x-0 top-0 z-10 h-56 w-full border-b border-border bg-card md:static md:h-auto md:w-72 md:shrink-0 md:border-b-0 md:border-r" : "rounded-2xl border border-border bg-card shadow-[var(--sombra)]")}>
      <div role="group" aria-label="Filtrar execuções" className="flex gap-1 overflow-x-auto p-3 pb-2 [scrollbar-width:none]">{FILTROS.map(([id, n]) => <button key={id} type="button" aria-pressed={f === id} onClick={() => setF(id)} className={cn("shrink-0 rounded-full px-3 py-1.5 text-[12px]", f === id ? "bg-muted font-medium" : "text-muted-foreground")}>{n}</button>)}</div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {!l ? <div className="grid h-20 place-items-center"><Girando /></div> : !l.length ? <p className="p-6 text-center text-[13px] text-muted-foreground">Nenhuma execução aqui ainda.</p> : l.map((x) => { const [I, n, cor] = S[x.status] || S.failed; return (
          <div key={x.id} className={cn("group flex items-center gap-1 rounded-xl", sel === x.id ? "bg-muted" : "hover:bg-muted/50")}>
            <button type="button" onClick={() => escolher(x)} className="flex min-w-0 flex-1 items-start gap-2.5 p-2.5 text-left"><I className={cn("mt-0.5 size-4 shrink-0", cor)} aria-label={n} /><span className="min-w-0 flex-1"><span className="flex flex-wrap items-baseline gap-x-2 text-[13px]"><span className="font-medium">{nomes ? nomes.get(x.automation_id) || "Automação excluída" : `${dia(x.created_at)}, ${hora(x.created_at)}`}</span><span className="font-mono text-[10.5px] text-muted-foreground">{nomes ? `${dia(x.created_at)}, ${hora(x.created_at)} ` : ""}{duracao(x.ms)}</span></span><span className="block truncate text-[12px] text-muted-foreground">{x.error_message || (x.ate ? `Continua em ${dia(x.ate)}, ${hora(x.ate)}` : [x.trigger_event === "teste" ? "Teste" : tipoDe(x.trigger_event)?.nome, x.contato].filter(Boolean).join(" · "))}</span></span></button>
            <button type="button" aria-label={x.status === "partial" ? "Cancelar a execução" : "Apagar a execução"} onClick={() => tirar(x)} className="mr-1 grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground opacity-0 hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100"><Trash2 className="size-3.5" /></button>
          </div>
        ) })}
        {mais && !!l?.length && <button type="button" data-maisexec onClick={() => ler(l.at(-1)!.created_at)} className="w-full p-3 text-[13px] text-muted-foreground hover:text-foreground">Mostrar mais antigas</button>}
      </div>
    </div>
  )
}
