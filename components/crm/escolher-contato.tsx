"use client"

import { useEffect, useMemo, useState } from "react"
import { Check, Search } from "lucide-react"
import { authFetch } from "@/contexts/auth-context"
import { Girando } from "@/components/ui/bento"
import { nomeDe, telefone } from "@/lib/formato"
import { cn } from "@/lib/utils"
import { Foto } from "./foto"

export type Pessoa = { id: string; name: string | null; phone: string | null; avatar_url: string | null }
export const simples = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
let guardados: { quando: number; l: Pessoa[] } | null = null

/** Busca na agenda. Com `marcados`, dá para escolher vários. */
export function EscolherContato({ onEscolher, marcados, antes }: { onEscolher: (p: Pessoa) => void; marcados?: string[]; antes?: (q: string) => React.ReactNode }) {
  const [l, setL] = useState<Pessoa[] | null>(guardados && Date.now() - guardados.quando < 60000 ? guardados.l : null), [q, setQ] = useState("")
  useEffect(() => { if (!l) authFetch("/api/contacts").then((r) => r.json()).then((d) => { guardados = { quando: Date.now(), l: d.contacts || [] }; setL(guardados.l) }).catch(() => setL([])) }, [l])
  const achados = useMemo(() => { const s = simples(q.trim()), n = q.replace(/\D/g, ""); return (l || []).filter((c) => !s || simples(c.name || "").includes(s) || (n.length > 2 && (c.phone || "").includes(n))).sort((a, b) => Number(/^\d/.test(a.name || "1")) - Number(/^\d/.test(b.name || "1"))).slice(0, 60) }, [l, q])
  return (
    <div>
      <label className="relative block"><Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar nome ou número" placeholder="Nome ou número" className="h-10 w-full rounded-full border border-border bg-background pl-10 pr-3 text-base outline-none focus:border-primary sm:text-sm" /></label>
      <div className="mt-3 h-[46dvh] max-h-96 overflow-y-auto">
        {antes?.(q)}
        {!l ? <div className="grid h-24 place-items-center"><Girando /></div> : achados.map((c) => (
          <button key={c.id} type="button" onClick={() => onEscolher(c)} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left hover:bg-muted/60">
            <Foto id={c.id} nome={c.name} url={c.avatar_url} tamanho={40} /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{nomeDe(c)}</span><span className="block font-mono text-[11px] text-muted-foreground">{telefone(c.phone)}</span></span>
            {marcados && <span className={cn("grid size-5 place-items-center rounded-full border", marcados.includes(c.id) ? "border-primary bg-primary text-primary-foreground" : "border-input")}>{marcados.includes(c.id) && <Check className="size-3.5" />}</span>}
          </button>
        ))}
        {l && !achados.length && <p className="py-6 text-center text-sm text-muted-foreground">Ninguém com esse nome.</p>}
      </div>
    </div>
  )
}
