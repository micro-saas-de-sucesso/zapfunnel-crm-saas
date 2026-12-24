"use client"

import { useEffect, useRef, useState } from "react"
import { Check, Copy, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { ETAPAS } from "@/hooks/use-dash"
import { campoAparece, ler, OPERADORES, type Campo, type Item, type NoA } from "@/lib/automacao/tipos"
import { cn } from "@/lib/utils"
import { Chave } from "@/components/crm/chave"
import { campo as base, Rotulo } from "@/components/crm/janela"

export type Listas = { fluxos: { id: string; name: string; status?: string }[]; automacoes: { id: string; name: string }[]; credenciais: { id: string; nome: string; tipo: string }[] }
const SIMPLES = /^\$json(\.[\p{L}_][\p{L}\p{N}_]*|\[\d+\])*$/u
/** Valor da expressão com o primeiro item da entrada. O que é mais do que um caminho só o servidor calcula. */
function previa(t: string, item?: Item): string | null {
  if (!t.includes("{{")) return null
  if (!item) return "O valor aparece depois de executar os passos anteriores."
  let falta = false
  const r = t.replace(/\{\{([\s\S]*?)\}\}/g, (_, e) => { if (!SIMPLES.test(e.trim())) { falta = true; return "…" } const v = e.trim() === "$json" ? item : ler(item, e.trim()); return v === undefined || v === null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v) })
  return falta ? "Calculado ao executar." : r || "vazio"
}
export function Texto({ valor, onChange, linhas, ex, item, rotulo, mono }: { valor: any; onChange: (v: string) => void; linhas?: number; ex?: string; item?: Item; rotulo: string; mono?: boolean }) {
  const v = typeof valor === "string" ? valor : valor === undefined || valor === null ? "" : typeof valor === "object" ? JSON.stringify(valor) : String(valor), p = mono && !v.includes("{{") ? null : previa(v, item), cls = cn(base, mono && "font-mono text-[12.5px] sm:text-[12.5px]", v.includes("{{") && "border-[#fb923c]/50 bg-[#fb923c]/5")
  return <div className="min-w-0 flex-1">{linhas ? <textarea aria-label={rotulo} rows={linhas} spellCheck={!mono} className={cn(cls, "resize-y")} placeholder={ex} value={v} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (mono && e.key === "Tab" && !e.shiftKey) { e.preventDefault(); const a = e.currentTarget; a.setRangeText("  ", a.selectionStart, a.selectionEnd, "end"); onChange(a.value) } }} /> : <input aria-label={rotulo} className={cls} placeholder={ex} value={v} onChange={(e) => onChange(e.target.value)} />}{p !== null && <p className="mt-1 truncate font-mono text-[11px] text-muted-foreground" title={p}>{p}</p>}</div>
}
const tira = "grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-destructive", mais = "mt-2 flex items-center gap-1.5 rounded-lg border border-dashed border-border px-3 py-1.5 text-[12.5px] hover:border-foreground/30"

export function CampoNo({ c, no, config, mudar, item, listas, endereco }: { c: Campo; no: NoA; config: Record<string, any>; mudar: (v: any) => void; item?: Item; listas: Listas; endereco?: string }) {
  if (!campoAparece(c, config)) return null
  const v = config[c.id] ?? "", titulo = <Rotulo nota={c.obrigatorio ? "obrigatório" : undefined}>{c.nome}</Rotulo>, dica = c.dica && <span className="mt-1 block text-[12px] text-muted-foreground">{c.dica}</span>
  const lista: any[] = Array.isArray(v) ? v : [], poe = (i: number, m: any) => mudar(lista.map((x, j) => (j === i ? { ...x, ...m } : x))), some = (i: number) => mudar(lista.filter((_, j) => j !== i))
  const escolha = (l: [string, string][], vazio?: string) => <label className="block">{titulo}<select className={base} value={String(v)} onChange={(e) => mudar(e.target.value)}>{vazio !== undefined && <option value="">{vazio}</option>}{l.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>{dica}</label>
  const comparar = (r: any, i: number) => <><Texto rotulo="Valor" valor={r.a} item={item} ex="{{ $json.mensagem.texto }}" onChange={(a) => poe(i, { a })} /><select aria-label="Comparação" className={cn(base, "sm:w-40 sm:shrink-0")} value={r.op || "igual"} onChange={(e) => poe(i, { op: e.target.value })}>{OPERADORES.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>{OPERADORES.find((o) => o[0] === (r.op || "igual"))?.[2] && <Texto rotulo="Comparar com" valor={r.b} item={item} ex="valor" onChange={(b) => poe(i, { b })} />}</>
  switch (c.tipo) {
    case "select": return escolha(c.opcoes || [])
    case "etapa": return escolha(ETAPAS.map((e) => [e.id, e.nome]), c.ex || "Escolha a etapa")
    case "fluxo": return escolha(listas.fluxos.map((f) => [f.id, `${f.name}${f.status === "active" ? "" : " (desligado)"}`]), listas.fluxos.length ? "Escolha o fluxo" : "Você ainda não tem fluxos")
    case "automacao": return escolha(listas.automacoes.map((f) => [f.id, f.name]), "Escolha a automação")
    case "credencial": return <>{escolha(listas.credenciais.map((f) => [f.id, f.nome]), "Nenhuma")}<p className="-mt-3 text-[12px] text-muted-foreground">Cadastre as chaves na aba Credenciais da lista de automações.</p></>
    case "nota": return <p className="rounded-xl bg-muted/60 p-3 text-[13px] text-muted-foreground">{c.nome}</p>
    case "numero": return <label className="block">{titulo}<Texto rotulo={c.nome} valor={v} ex={String(c.padrao ?? "")} item={item} onChange={mudar} />{dica}</label>
    case "sim": return <div className="flex items-start justify-between gap-4"><div><span className="block text-sm font-medium">{c.nome}</span>{dica}</div><Chave ligada={v === true || (v === "" && c.padrao === true)} rotulo={c.nome} onChange={mudar} /></div>
    case "area": return <div>{titulo}<Texto rotulo={c.nome} valor={v} linhas={5} ex={c.ex} item={item} onChange={mudar} />{dica}</div>
    case "codigo": return <div>{titulo}<Texto rotulo={c.nome} valor={v} linhas={c.id === "codigo" ? 14 : 7} ex={c.ex} item={item} mono onChange={mudar} />{no.tipo === "code" && <span className="mt-1 block text-[12px] text-muted-foreground">Use $input.all(), $json, $(&quot;Nome do passo&quot;) e console.log. Sem rede e sem arquivos; até um segundo e meio.</span>}{dica}</div>
    case "url": return <div>{titulo}{endereco ? <span className="flex gap-2"><input readOnly aria-label={c.nome} className={cn(base, "font-mono text-[12px] sm:text-[12px]")} value={endereco} onFocus={(e) => e.target.select()} /><button type="button" aria-label="Copiar o endereço" onClick={() => navigator.clipboard?.writeText(endereco).then(() => toast.success("Endereço copiado."))} className="grid size-10 shrink-0 place-items-center rounded-xl border border-border"><Copy className="size-4" /></button></span> : <p className="text-[13px] text-muted-foreground">Salve a automação para gerar o endereço.</p>}</div>
    case "regras": return <div>{titulo}<div className="space-y-2">{lista.map((r, i) => <div key={i} className="flex gap-2 rounded-xl border border-border p-2"><div className="flex min-w-0 flex-1 flex-col gap-2">{comparar(r, i)}</div><button type="button" aria-label="Tirar a condição" onClick={() => some(i)} className={tira}><Trash2 className="size-4" /></button></div>)}</div><button type="button" onClick={() => mudar([...lista, { a: "", op: "contem", b: "" }])} className={mais}><Plus className="size-4" /> Condição</button></div>
    case "casos": return <div>{titulo}<div className="space-y-2">{lista.map((r, i) => <div key={i} className="flex gap-2 rounded-xl border border-border p-2"><div className="flex min-w-0 flex-1 flex-col gap-2"><input aria-label="Nome do caminho" className={base} maxLength={30} placeholder={`caminho ${i + 1}`} value={r.nome || ""} onChange={(e) => poe(i, { nome: e.target.value })} />{comparar(r, i)}</div><button type="button" aria-label="Tirar o caminho" onClick={() => some(i)} className={tira}><Trash2 className="size-4" /></button></div>)}</div><button type="button" onClick={() => mudar([...lista, { nome: "", a: "", op: "igual", b: "" }])} className={mais}><Plus className="size-4" /> Caminho</button><span className="mt-1.5 block text-[12px] text-muted-foreground">O que não casar com nenhum sai por &quot;outros&quot;.</span></div>
    case "campos": return <div>{titulo}<div className="space-y-2">{lista.map((r, i) => <div key={i} className="flex gap-2"><input aria-label="Nome do campo" className={cn(base, "w-2/5 self-start")} placeholder="nome" value={r.nome || ""} onChange={(e) => poe(i, { nome: e.target.value })} /><Texto rotulo="Valor do campo" valor={r.valor} item={item} ex="valor" onChange={(valor) => poe(i, { valor })} />{no.tipo === "set" && <select aria-label="Tipo do valor" className={cn(base, "w-24 shrink-0 self-start px-1.5")} value={r.tipo || "texto"} onChange={(e) => poe(i, { tipo: e.target.value })}><option value="texto">texto</option><option value="numero">número</option><option value="sim">sim ou não</option></select>}<button type="button" aria-label="Tirar o campo" onClick={() => some(i)} className={tira}><Trash2 className="size-4" /></button></div>)}</div><button type="button" onClick={() => mudar([...lista, { nome: "", valor: "" }])} className={mais}><Plus className="size-4" /> Campo</button>{dica}</div>
  }
  return <label className="block">{titulo}<Texto rotulo={c.nome} valor={v} ex={c.ex} item={item} onChange={mudar} />{dica}</label>
}

/** Dados fixos: o teste usa estes itens no lugar de rodar o passo. */
export function EditarFixo({ valor, onSalvar, onClose }: { valor: Item[]; onSalvar: (v: Item[]) => void; onClose: () => void }) {
  const [t, setT] = useState(JSON.stringify(valor, null, 2)), [erro, setErro] = useState(""), ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => ref.current?.focus(), [])
  function salvar() { try { const v = JSON.parse(t), l = Array.isArray(v) ? v : [v]; if (l.some((x) => !x || typeof x !== "object" || Array.isArray(x))) throw 0; if (t.length > 60000) return setErro("Use até 60 mil letras."); onSalvar(l.slice(0, 50)) } catch { setErro("Precisa ser uma lista de objetos em JSON.") } }
  return <div className="flex min-h-0 flex-1 flex-col gap-2"><textarea ref={ref} aria-label="Dados fixos em JSON" spellCheck={false} value={t} onChange={(e) => { setT(e.target.value); setErro("") }} className={cn(base, "min-h-40 flex-1 resize-none font-mono text-[12px] sm:text-[12px]")} />{erro && <p className="text-[12px] text-destructive">{erro}</p>}<div className="flex justify-end gap-2"><button type="button" onClick={onClose} className="px-3 text-[13px] text-muted-foreground">Cancelar</button><button type="button" onClick={salvar} className="flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-[13px] font-semibold text-primary-foreground"><Check className="size-3.5" /> Fixar</button></div></div>
}
