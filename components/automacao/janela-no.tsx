"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowLeft, FlaskConical, Pin, PinOff, X } from "lucide-react"
import { ehGatilho, saidasDe, tipoDe, type Execucao, type Grafo, type Item, type NoA } from "@/lib/automacao/tipos"
import { Girando } from "@/components/ui/bento"
import { campo as base, Rotulo } from "@/components/crm/janela"
import { Chave } from "@/components/crm/chave"
import { cn } from "@/lib/utils"
import { CampoNo, EditarFixo, type Listas } from "./campos"
import { Dados } from "./dados"
import { Icone } from "./icones"

const abaCls = (s: boolean) => cn("border-b-2 px-3 py-2 text-[13px]", s ? "border-primary font-medium" : "border-transparent text-muted-foreground")
/** Passos que vêm antes deste, do mais perto ao mais longe. */
function anteriores(g: Grafo, id: string): NoA[] {
  const vistos = new Set([id]), fila = [id], r: NoA[] = []
  while (fila.length) { const x = fila.shift()!; for (const l of g.ligacoes) if (l.para === x && !vistos.has(l.de)) { vistos.add(l.de); fila.push(l.de); const n = g.nos.find((k) => k.id === l.de); if (n) r.push(n) } }
  return r
}

/** Um passo aberto: o que entra, os ajustes e o que sai. */
export function JanelaNo({ no, grafo, exec, listas, endereco, rodando, leitura, onMudar, onExecutar, onClose }: { no: NoA; grafo: Grafo; exec: Execucao | null; listas: Listas; endereco?: string; rodando: boolean; leitura: boolean; onMudar: (m: Partial<NoA>) => void; onExecutar: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), foco = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null), [aba, setAba] = useState<"campos" | "ajustes">("campos"), [lado, setLado] = useState<"entrada" | "meio" | "saida">("meio"), [de, setDe] = useState(""), [qual, setQual] = useState(0), [editaFixo, setEditaFixo] = useState(false), [nome, setNome] = useState(no.nome)
  const t = tipoDe(no.tipo)!, reg = exec?.nos[no.id], antes = anteriores(grafo, no.id), diretos = new Set(grafo.ligacoes.filter((l) => l.para === no.id).map((l) => l.de)), fonte = antes.find((n) => n.id === de) || antes[0], gatilho = ehGatilho(no), nomes = saidasDe(no)
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal() }, [])
  useEffect(() => { setNome(no.nome) }, [no.nome])
  useEffect(() => { if (reg) setQual(Math.max(0, reg.saidas.findIndex((s) => s.length))) }, [reg])
  const saidaDe = (n?: NoA): Item[] | undefined => { if (!n) return; if (n.fixado) return n.fixado; const r = exec?.nos[n.id]; if (!r) return; const l = grafo.ligacoes.find((x) => x.de === n.id && x.para === no.id); return (l && r.saidas[l.saida]?.length ? r.saidas[l.saida] : r.saidas.find((s) => s.length)) || [] }
  const entrada = fonte ? saidaDe(fonte) : undefined, item = (diretos.has(fonte?.id || "") ? entrada?.[0] : undefined) || reg?.entrada?.[0]
  function inserir(e: string) {
    const a = foco.current
    if (!a?.isConnected) { navigator.clipboard?.writeText(e); return }
    a.setRangeText(e, a.selectionStart ?? a.value.length, a.selectionEnd ?? a.value.length, "end")
    a.dispatchEvent(new Event("input", { bubbles: true })); a.focus()
  }
  const campos = t.campos, coluna = "min-h-0 flex-col p-4 md:flex"
  return (
    <dialog ref={ref} aria-label={no.nome} onCancel={(e) => { e.preventDefault(); onClose() }} onMouseDown={(e) => { if (e.target === ref.current) onClose() }} className="m-auto h-[calc(100dvh-1rem)] max-h-none w-[calc(100vw-1rem)] max-w-[1500px] overflow-hidden rounded-[22px] border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/70 md:h-[88dvh] md:w-[94vw]">
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-3 border-b border-border px-3 py-2.5 md:px-4">
          <button type="button" onClick={onClose} aria-label="Voltar ao desenho" className="grid size-9 place-items-center rounded-full hover:bg-muted"><ArrowLeft className="size-5" /></button>
          <Icone nome={t.icone} cor={t.cor} className="size-6 shrink-0" />
          <input aria-label="Nome do passo" maxLength={60} disabled={leitura} value={nome} onChange={(e) => setNome(e.target.value)} onBlur={() => { const n = nome.trim(); if (n && n !== no.nome) onMudar({ nome: n }); else setNome(no.nome) }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur() }} className="min-w-0 flex-1 rounded-lg bg-transparent px-2 py-1 text-[15px] font-semibold outline-none hover:bg-muted focus:bg-muted" />
          {!leitura && <button type="button" onClick={onExecutar} disabled={rodando} className="flex shrink-0 items-center gap-2 rounded-full bg-[#ff6d5a] px-3.5 py-2 text-[13px] font-semibold text-black hover:brightness-110 disabled:opacity-60">{rodando ? <Girando /> : <FlaskConical className="size-4" />}<span className="hidden sm:inline">{gatilho ? "Testar gatilho" : "Executar até aqui"}</span></button>}
          <button type="button" onClick={onClose} aria-label="Fechar" className="grid size-9 place-items-center rounded-full hover:bg-muted"><X className="size-5" /></button>
        </div>
        <div role="tablist" aria-label="Partes do passo" className="flex border-b border-border px-2 md:hidden">{([["entrada", "Entrada"], ["meio", "Passo"], ["saida", "Saída"]] as const).map(([id, n]) => <button key={id} type="button" role="tab" aria-selected={lado === id} onClick={() => setLado(id)} className={cn(abaCls(lado === id), "flex-1")}>{n}</button>)}</div>
        <div className="grid min-h-0 flex-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)]">
          <section aria-label="Entrada" className={cn(coluna, "bg-background/40", lado === "entrada" ? "flex" : "hidden")}>
            <div className="mb-3 flex items-center gap-2"><h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Entrada</h3>{antes.length > 0 && <select aria-label="Mostrar a saída de" value={fonte?.id} onChange={(e) => setDe(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-border bg-card px-2 py-1 text-[12px]">{antes.map((n) => <option key={n.id} value={n.id}>{n.nome}</option>)}</select>}</div>
            {gatilho ? <p className="m-auto max-w-56 text-center text-[13px] text-muted-foreground">Um gatilho não tem entrada: é ele que começa a automação.</p> : entrada ? <Dados itens={entrada} total={fonte && exec?.nos[fonte.id]?.totais[0]} base={diretos.has(fonte!.id) ? "$json" : `$(${JSON.stringify(fonte!.nome)}).item.json`} onUsar={leitura ? undefined : inserir} /> : <div className="m-auto max-w-56 text-center text-[13px] text-muted-foreground"><p>{antes.length ? "Execute os passos anteriores para ver os dados que chegam aqui." : "Ligue este passo a outro para ele receber dados."}</p></div>}
          </section>
          <section aria-label="Passo" className={cn(coluna, "border-border p-0 md:border-x", lado === "meio" ? "flex" : "hidden")} onFocusCapture={(e) => { const x = e.target; if (x instanceof HTMLTextAreaElement || (x instanceof HTMLInputElement && x.type === "text" && !x.readOnly)) foco.current = x }}>
            <div role="tablist" className="flex border-b border-border px-3"><button type="button" role="tab" aria-selected={aba === "campos"} onClick={() => setAba("campos")} className={abaCls(aba === "campos")}>Parâmetros</button><button type="button" role="tab" aria-selected={aba === "ajustes"} onClick={() => setAba("ajustes")} className={abaCls(aba === "ajustes")}>Ajustes</button></div>
            <fieldset disabled={leitura} className="min-h-0 min-w-0 flex-1 space-y-5 overflow-y-auto p-4 md:p-5">
              {aba === "campos" ? <><p className="text-[13px] text-muted-foreground">{t.desc}</p>{campos.map((c) => <CampoNo key={c.id} c={c} no={no} config={no.config} item={item} listas={listas} endereco={endereco} mudar={(v) => onMudar({ config: { ...no.config, [c.id]: v } })} />)}{!campos.length && <p className="rounded-xl bg-muted/60 p-3 text-[13px] text-muted-foreground">Este passo não tem nada para preencher.</p>}</>
                : <>
                  <div className="flex items-center justify-between gap-4"><div><span className="block text-sm font-medium">Desligado</span><span className="text-[12px] text-muted-foreground">Os itens passam direto, sem executar este passo.</span></div><Chave ligada={!!no.desligado} rotulo="Desligado" onChange={(v) => onMudar({ desligado: v || undefined })} /></div>
                  {!gatilho && <><label className="block"><Rotulo>Se der erro</Rotulo><select className={base} value={no.aoErro || "parar"} onChange={(e) => onMudar({ aoErro: e.target.value === "parar" ? undefined : (e.target.value as NoA["aoErro"]) })}><option value="parar">Parar a automação</option><option value="seguir">Continuar, com o erro no item</option><option value="saida">Continuar por uma saída de erro</option></select></label>
                    <label className="block"><Rotulo>Tentar de novo quando falhar</Rotulo><select className={base} value={no.tentar || 0} onChange={(e) => onMudar({ tentar: Number(e.target.value) || undefined })}><option value={0}>Não</option><option value={1}>1 vez</option><option value={2}>2 vezes</option><option value={3}>3 vezes</option></select></label></>}
                  <label className="block"><Rotulo>Anotação</Rotulo><textarea rows={4} maxLength={1000} className={base} value={no.notas || ""} onChange={(e) => onMudar({ notas: e.target.value || undefined })} /></label>
                </>}
            </fieldset>
          </section>
          <section aria-label="Saída" className={cn(coluna, "bg-background/40", lado === "saida" ? "flex" : "hidden")}>
            <div className="mb-3 flex min-h-7 flex-wrap items-center gap-2"><h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Saída</h3>
              {reg && <span className={cn("rounded-full px-2 py-0.5 text-[11px]", reg.s === "erro" ? "bg-red-500/15 text-red-300" : "bg-emerald-500/15 text-emerald-300")}>{reg.s === "erro" ? "erro" : reg.s === "espera" ? "esperando" : `${reg.ms} ms`}</span>}
              <span className="flex-1" />
              {!leitura && !editaFixo && no.tipo !== "nota" && <button type="button" onClick={() => setEditaFixo(true)} title="Usar sempre estes dados nos testes" className={cn("flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-[11px]", no.fixado && "border-lilas/50 text-lilas")}><Pin className="size-3" /> {no.fixado ? "Editar fixos" : "Fixar"}</button>}
              {!leitura && no.fixado && !editaFixo && <button type="button" aria-label="Soltar os dados fixos" title="Soltar os dados fixos" onClick={() => onMudar({ fixado: undefined })} className="grid size-7 place-items-center rounded-lg border border-border"><PinOff className="size-3" /></button>}
            </div>
            {editaFixo ? <EditarFixo valor={no.fixado || reg?.saidas.find((s) => s.length) || [{}]} onClose={() => setEditaFixo(false)} onSalvar={(v) => { onMudar({ fixado: v }); setEditaFixo(false) }} /> : <>
              {no.fixado && <p className="mb-2 rounded-lg bg-lilas/10 px-3 py-2 text-[12px] text-lilas">Dados fixos: valem só nos testes, nunca na automação ligada.</p>}
              {reg?.erro && <p role="alert" className="mb-2 rounded-lg bg-red-500/10 px-3 py-2 text-[12.5px] text-red-200 [overflow-wrap:anywhere]">{reg.erro}</p>}
              {reg?.avisos?.map((a, i) => <p key={i} className="mb-1.5 rounded-lg bg-muted px-3 py-1.5 text-[12px] text-muted-foreground [overflow-wrap:anywhere]">{a}</p>)}
              {no.fixado ? <Dados itens={no.fixado} /> : reg ? <>{nomes.length > 1 && <div className="mb-2 flex gap-1 overflow-x-auto">{nomes.map((n, i) => <button key={i} type="button" aria-pressed={qual === i} onClick={() => setQual(i)} className={cn("shrink-0 rounded-lg px-2.5 py-1 text-[12px]", qual === i ? "bg-muted font-medium" : "text-muted-foreground")}>{n} ({reg.totais[i] || 0})</button>)}</div>}{reg.saidas.length ? <Dados itens={reg.saidas[qual] || []} total={reg.totais[qual]} /> : null}</>
                : <p className="m-auto max-w-56 text-center text-[13px] text-muted-foreground">Execute para ver o que sai deste passo.</p>}
            </>}
          </section>
        </div>
      </div>
    </dialog>
  )
}
