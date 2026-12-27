"use client"

import { createContext, memo, useContext } from "react"
import { BaseEdge, EdgeLabelRenderer, getBezierPath, Handle, NodeResizer, Position, type EdgeProps, type NodeProps } from "@xyflow/react"
import { AlertTriangle, Check, Clock, MoreHorizontal, Pin, Play, Plus, Power, Trash2 } from "lucide-react"
import { ehGatilho, entradasDe, saidasDe, tipoDe, type Execucao, type NoA } from "@/lib/automacao/tipos"
import { cn } from "@/lib/utils"
import { Icone } from "./icones"

export type Mesa = { exec: Execucao | null; rodando: boolean; leitura: boolean; faltam: Map<string, string>; ligadas: Set<string>; abrir: (id: string) => void; executar: (id: string) => void; mudar: (id: string, m: Partial<NoA>) => void; apagar: (id: string) => void; apagarLiga: (id: string) => void; somar: (o: { de: string; saida: number; liga?: string }) => void; menu: (id: string, r: DOMRect) => void }
export const MesaCtx = createContext<Mesa>(null as unknown as Mesa)
export const LADO = 96
const alturaDe = (n: NoA) => Math.max(LADO, Math.max(saidasDe(n).length, entradasDe(n).length) * 30 + 12)
const botao = "grid size-6 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"

export const Cartao = memo(function Cartao({ id, data, selected }: NodeProps) {
  const m = useContext(MesaCtx), no = (data as { no: NoA }).no, t = tipoDe(no.tipo)!, gatilho = ehGatilho(no), saidas = saidasDe(no), entradas = entradasDe(no), reg = m.exec?.nos[id], h = alturaDe(no), falta = m.faltam.get(id)
  const borda = reg?.s === "erro" ? "border-red-400" : reg?.s === "espera" ? "border-amber-300" : reg ? "border-emerald-400" : falta ? "border-amber-400/60" : "border-[var(--mesa-fio)]"
  return (
    <div className="group/no relative" style={{ width: LADO, height: h }}>
      {!m.leitura && <div className="nodrag absolute -top-8 left-1/2 flex -translate-x-1/2 rounded-lg bg-card opacity-0 shadow transition-opacity focus-within:opacity-100 group-hover/no:opacity-100">
        <button type="button" aria-label={`Executar até ${no.nome}`} title="Executar até aqui" onClick={() => m.executar(id)} className={botao}><Play className="size-3.5" /></button>
        <button type="button" aria-label={no.desligado ? "Ligar o passo" : "Desligar o passo"} title={no.desligado ? "Ligar" : "Desligar"} onClick={() => m.mudar(id, { desligado: !no.desligado || undefined })} className={botao}><Power className="size-3.5" /></button>
        <button type="button" aria-label={`Apagar ${no.nome}`} title="Apagar" onClick={() => m.apagar(id)} className={botao}><Trash2 className="size-3.5" /></button>
        <button type="button" aria-label="Mais" title="Mais" onClick={(e) => m.menu(id, e.currentTarget.getBoundingClientRect())} className={botao}><MoreHorizontal className="size-3.5" /></button>
      </div>}
      <button type="button" onDoubleClick={() => m.abrir(id)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); m.abrir(id) } }} aria-label={`${no.nome}. ${falta || (reg ? (reg.s === "erro" ? "deu erro" : "executado") : t.nome)}. Enter para abrir`}
        className={cn("relative grid size-full place-items-center rounded-[10px] border-2 bg-[var(--mesa-no)] shadow-lg outline-none transition-shadow focus-visible:ring-4 focus-visible:ring-foreground/20", gatilho && "rounded-l-[38px]", borda, selected && "ring-4 ring-foreground/15", no.desligado && "opacity-45")}>
        <Icone nome={t.icone} cor={t.cor} className="size-10" />
        {no.desligado && <span aria-hidden className="absolute inset-x-[-14px] top-1/2 h-0.5 bg-muted-foreground" />}
        <span className="absolute bottom-1 right-1.5 flex items-center gap-1 text-[10px]">{no.fixado && <Pin className="size-3 text-lilas" />}{reg ? reg.s === "erro" ? <AlertTriangle className="size-3.5 text-red-400" /> : reg.s === "espera" ? <Clock className="size-3.5 text-amber-300" /> : <span className="flex items-center gap-0.5 font-mono text-emerald-300">{reg.n > 1 && reg.n}<Check className="size-3.5" /></span> : falta && <AlertTriangle className="size-3.5 text-amber-400" />}</span>
      </button>
      {entradas.map((e, i) => <Handle key={e} type="target" position={Position.Left} id={`e${i}`} style={{ top: ((i + 1) * h) / (entradas.length + 1) }} className="!h-5 !w-2 !rounded-sm !border-0 !bg-[#9aa0a8]" />)}
      {saidas.map((s, i) => { const top = ((i + 1) * h) / (saidas.length + 1), solta = !m.ligadas.has(`${id}:${i}`); return (
        <div key={i}>
          <Handle type="source" position={Position.Right} id={`s${i}`} style={{ top }} className="!size-3 !border-2 !border-[var(--mesa-no)] !bg-[#9aa0a8]" />
          {saidas.length > 1 && <span className="pointer-events-none absolute left-[calc(100%+10px)] whitespace-nowrap rounded bg-background/80 px-1 text-[10px] text-muted-foreground" style={{ top: top - 17 }}>{s}{reg ? ` ${reg.totais[i] || 0}` : ""}</span>}
          {solta && !m.leitura && <><span aria-hidden className="pointer-events-none absolute left-[calc(100%+6px)] h-0.5 w-12 bg-[var(--mesa-fio)]" style={{ top: top - 1 }} /><button type="button" aria-label={`Acrescentar um passo depois de ${no.nome}${saidas.length > 1 ? `, saída ${s}` : ""}`} onClick={() => m.somar({ de: id, saida: i })} style={{ top: top - 11, left: LADO + 54 }} className="nodrag absolute grid size-[22px] place-items-center rounded-[5px] border border-[var(--mesa-fio)] bg-card hover:border-[#ff6d5a] hover:text-[#ff6d5a]"><Plus className="size-3.5" /></button></>}
        </div>
      ) })}
      <div className="pointer-events-none absolute left-1/2 top-full w-44 -translate-x-1/2 pt-1.5 text-center"><p className="line-clamp-2 text-[13px] font-medium leading-4">{no.nome}{no.desligado ? " (desligado)" : ""}</p>{(resumo(no) || no.notas) && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{no.notas || resumo(no)}</p>}</div>
    </div>
  )
})
const resumo = (n: NoA): string => { const c = n.config; return String(n.tipo === "http" ? `${c.metodo || "GET"} ${c.url || ""}` : n.tipo === "wait" ? `${c.minutes || 5} ${c.unidade || "minutos"}` : c.keyword || c.tag || c.text || c.campo || "").slice(0, 60) }

const CORES = ["#5c4d1f", "#1f4d3f", "#2a4365", "#5b2b3b", "#3f3560"]
export const Nota = memo(function Nota({ id, data, selected }: NodeProps) {
  const m = useContext(MesaCtx), no = (data as { no: NoA }).no, cor = Number(no.config.cor) || 0
  return (
    <div className="group/nota relative size-full rounded-lg border border-white/10 p-3 text-white shadow" style={{ background: `${CORES[cor % CORES.length]}cc` }}>
      {!m.leitura && <NodeResizer isVisible={!!selected} minWidth={140} minHeight={80} />}
      {!m.leitura && <div className="nodrag absolute -top-8 right-0 flex rounded-lg bg-card opacity-0 focus-within:opacity-100 group-hover/nota:opacity-100"><button type="button" aria-label="Trocar a cor" title="Trocar a cor" onClick={() => m.mudar(id, { config: { ...no.config, cor: (cor + 1) % CORES.length } })} className={botao}><span className="size-3 rounded-full border border-white/50" style={{ background: CORES[(cor + 1) % CORES.length] }} /></button><button type="button" aria-label="Apagar a anotação" onClick={() => m.apagar(id)} className={botao}><Trash2 className="size-3.5" /></button></div>}
      <textarea aria-label="Anotação" readOnly={m.leitura} className="nodrag nowheel size-full resize-none bg-transparent text-[13px] leading-5 outline-none placeholder:text-white/50" placeholder="Escreva uma anotação" value={String(no.config.texto || "")} onChange={(e) => m.mudar(id, { config: { ...no.config, texto: e.target.value.slice(0, 2000) } })} />
    </div>
  )
})

export const Linha = memo(function Linha({ id, source, sourceHandleId, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, selected }: EdgeProps) {
  const m = useContext(MesaCtx), saida = Number(String(sourceHandleId || "s0").slice(1)), n = m.exec?.nos[source]?.totais[saida] || 0, passou = n > 0
  const [d, x, y] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition })
  return <>
    <BaseEdge id={id} path={d} interactionWidth={24} style={{ stroke: passou ? "#34d399" : selected ? "var(--foreground)" : "#7b8088", strokeWidth: 2 }} />
    <EdgeLabelRenderer><div style={{ transform: `translate(-50%,-50%) translate(${x}px,${y}px)`, pointerEvents: "all" }} className="nodrag nopan group/l absolute flex min-h-6 min-w-10 items-center justify-center">
      {passou && <span className="rounded bg-background/90 px-1.5 font-mono text-[10px] text-emerald-300 group-hover/l:hidden">{n} {n === 1 ? "item" : "itens"}</span>}
      {!m.leitura && <span className={cn("gap-1 group-focus-within/l:flex group-hover/l:flex", selected ? "flex" : "hidden")}><button type="button" aria-label="Pôr um passo aqui" onClick={() => m.somar({ de: source, saida, liga: id })} className="grid size-6 place-items-center rounded-md border border-[var(--mesa-fio)] bg-card hover:text-[#ff6d5a]"><Plus className="size-3.5" /></button><button type="button" aria-label="Apagar a ligação" onClick={() => m.apagarLiga(id)} className="grid size-6 place-items-center rounded-md border border-[var(--mesa-fio)] bg-card hover:text-destructive"><Trash2 className="size-3.5" /></button></span>}
    </div></EdgeLabelRenderer>
  </>
})
