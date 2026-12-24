"use client"

import { useMemo, useState } from "react"
import { ChevronRight, Copy } from "lucide-react"
import { toast } from "sonner"
import type { Item } from "@/lib/automacao/tipos"
import { cn } from "@/lib/utils"

const T = { campos: "Campos", tabela: "Tabela", json: "JSON" } as const
type Modo = keyof typeof T
const curto = (v: any) => (v === null ? "vazio" : typeof v === "object" ? (Array.isArray(v) ? `lista de ${v.length}` : "objeto") : v === "" ? "vazio" : String(v))
const passo = (base: string, k: string | number) => (typeof k === "number" ? `${base}[${k}]` : /^[\p{L}_][\p{L}\p{N}_]*$/u.test(k) ? `${base}.${k}` : `${base}[${JSON.stringify(k)}]`)

/** Os dados que entram ou saem de um passo. Com `base`, cada campo pode ser arrastado ou tocado para virar expressão. */
export function Dados({ itens, total, base, onUsar }: { itens: Item[]; total?: number; base?: string; onUsar?: (expressao: string) => void }) {
  const [modo, setModo] = useState<Modo>("campos"), colunas = useMemo(() => [...new Set(itens.flatMap((i) => Object.keys(i || {})))].slice(0, 20), [itens])
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-2 flex items-center justify-between gap-2"><span className="font-mono text-[11px] text-muted-foreground">{total ?? itens.length} {(total ?? itens.length) === 1 ? "item" : "itens"}{(total ?? 0) > itens.length ? `, mostrando ${itens.length}` : ""}</span>
        <span role="radiogroup" aria-label="Como mostrar" className="flex rounded-lg border border-border p-0.5">{(Object.keys(T) as Modo[]).map((m) => <button key={m} type="button" role="radio" aria-checked={modo === m} onClick={() => setModo(m)} className={cn("rounded-md px-2 py-0.5 text-[11px]", modo === m ? "bg-muted font-medium" : "text-muted-foreground")}>{T[m]}</button>)}</span></div>
      <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-border bg-background/60 p-2">
        {modo === "json" ? <div className="relative"><button type="button" aria-label="Copiar o JSON" onClick={() => navigator.clipboard?.writeText(JSON.stringify(itens, null, 2)).then(() => toast.success("Copiado."))} className="absolute right-0 top-0 grid size-7 place-items-center rounded-lg bg-muted"><Copy className="size-3.5" /></button><pre className="whitespace-pre-wrap font-mono text-[11.5px] leading-5 [overflow-wrap:anywhere]">{JSON.stringify(itens, null, 2)}</pre></div>
          : modo === "tabela" ? <table className="w-full border-collapse text-left text-[12px]"><thead><tr>{colunas.map((c) => <th key={c} className="border-b border-border px-2 py-1.5 font-medium">{c}</th>)}</tr></thead><tbody>{itens.map((i, n) => <tr key={n} className="border-b border-border/50 align-top">{colunas.map((c) => <td key={c} className="max-w-48 truncate px-2 py-1.5 text-muted-foreground" title={typeof i?.[c] === "object" ? JSON.stringify(i[c]) : undefined}>{i?.[c] === undefined ? "" : typeof i[c] === "object" ? JSON.stringify(i[c]) : String(i[c])}</td>)}</tr>)}</tbody></table>
          : itens[0] ? Object.entries(itens[0]).map(([k, v]) => <Campo key={k} nome={k} valor={v} caminho={base ? passo(base, k) : undefined} onUsar={onUsar} nivel={0} />) : <p className="p-3 text-center text-[12px] text-muted-foreground">Nenhum item.</p>}
      </div>
    </div>
  )
}
function Campo({ nome, valor, caminho, onUsar, nivel }: { nome: string; valor: any; caminho?: string; onUsar?: (e: string) => void; nivel: number }) {
  const dentro = valor && typeof valor === "object", [aberto, setAberto] = useState(nivel < 1), filhos: [string | number, any][] = dentro ? (Array.isArray(valor) ? valor.slice(0, 20).map((v, i) => [i, v]) : Object.entries(valor)) : [], e = caminho && `{{ ${caminho} }}`
  return (
    <div style={{ paddingLeft: nivel ? 14 : 0 }}>
      <div className="flex items-center gap-1 py-0.5 text-[12px]">
        {dentro ? <button type="button" aria-label={aberto ? "Fechar" : "Abrir"} aria-expanded={aberto} onClick={() => setAberto((v) => !v)} className="grid size-5 shrink-0 place-items-center"><ChevronRight className={cn("size-3.5 transition-transform", aberto && "rotate-90")} /></button> : <span className="w-5 shrink-0" />}
        <button type="button" disabled={!e} draggable={!!e} onDragStart={(d) => { d.dataTransfer.setData("text/plain", e!); d.dataTransfer.effectAllowed = "copy" }} onMouseDown={(m) => m.stopPropagation()} onClick={() => e && onUsar?.(e)} title={e ? "Arraste para um campo ou clique para inserir" : undefined} className="max-w-[60%] shrink-0 truncate rounded-md border border-border bg-card px-1.5 py-0.5 font-medium enabled:cursor-grab enabled:hover:border-primary">{nome}</button>
        <span className="truncate text-muted-foreground">{curto(valor)}</span>
      </div>
      {aberto && filhos.map(([k, v]) => <Campo key={k} nome={String(k)} valor={v} caminho={caminho && passo(caminho, k)} onUsar={onUsar} nivel={nivel + 1} />)}
    </div>
  )
}
