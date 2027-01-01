"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import { Plus, Trash2, Loader2, Workflow, ArrowLeft, Save, MessageSquare, HelpCircle, GitBranch, Tag, Clock, Zap, X, Image as ImageIcon, Sparkles, Webhook, UserCheck, Copy } from "lucide-react"
import { toast } from "sonner"
import { authFetch } from "@/contexts/auth-context"
import { cn } from "@/lib/utils"
import { ETAPAS, etapa } from "@/hooks/use-dash"
import { Carregando, cartao, Numero, Risco, Tile, Vazio } from "@/components/ui/bento"
import { Chave } from "./chave"
import { Barra, Faixa, FaixaVazia } from "./topo"
import { botao, botaoLeve, campo } from "./janela"

type NodeType = "trigger" | "message" | "question" | "condition" | "action" | "delay" | "media" | "ai" | "webhook" | "handoff"
type FNode = { key: string; type: NodeType; config: any; x: number; y: number }
type FEdge = { from: string; to: string; on?: "sim" | "nao" }
type Flow = { id: string; name: string; status: "draft" | "active" | "paused"; trigger_config: any; nodes: FNode[]; edges: FEdge[]; execution_count: number }

const TIPOS: Record<NodeType, { label: string; icon: any; color: string }> = {
  trigger: { label: "Início", icon: Zap, color: "#fbbf24" }, message: { label: "Mensagem", icon: MessageSquare, color: "#34d399" }, question: { label: "Pergunta", icon: HelpCircle, color: "#38bdf8" },
  condition: { label: "Condição", icon: GitBranch, color: "#a78bfa" }, media: { label: "Arquivo", icon: ImageIcon, color: "#22d3ee" }, ai: { label: "Resposta da IA", icon: Sparkles, color: "#facc15" },
  action: { label: "Ação", icon: Tag, color: "#f472b6" }, delay: { label: "Espera", icon: Clock, color: "#94a3b8" }, webhook: { label: "Webhook", icon: Webhook, color: "#c084fc" }, handoff: { label: "Atendente", icon: UserCheck, color: "#fb7185" },
}
const L = 190, A = 34 // largura do cartão e altura do ponto de ligação

const MODELOS: { name: string; description: string; nodes: FNode[]; edges: FEdge[] }[] = [
  {
    name: "Menu de atendimento", description: "Mostra duas opções e manda para vendas ou suporte.",
    nodes: [
      { key: "start", type: "trigger", config: { keyword: "menu, oi, olá, bom dia" }, x: 30, y: 150 },
      { key: "q1", type: "question", config: { text: "Olá, {nome}! Responda com o número:\n1. Vendas\n2. Suporte" }, x: 270, y: 150 },
      { key: "c1", type: "condition", config: { expr: "1, vendas" }, x: 510, y: 150 },
      { key: "t1", type: "action", config: { action: "add_tag", tag: "vendas" }, x: 750, y: 50 },
      { key: "h1", type: "handoff", config: { text: "Certo! Alguém de vendas já responde." }, x: 990, y: 50 },
      { key: "h2", type: "handoff", config: { text: "Certo! O suporte já responde. Conte o que aconteceu, por favor." }, x: 750, y: 260 },
    ],
    edges: [{ from: "start", to: "q1" }, { from: "q1", to: "c1" }, { from: "c1", to: "t1", on: "sim" }, { from: "c1", to: "h2", on: "nao" }, { from: "t1", to: "h1" }],
  },
  {
    name: "Qualificação de lead", description: "Pergunta o que a pessoa procura e move o cartão no funil.",
    nodes: [
      { key: "start", type: "trigger", config: { keyword: "orçamento, preço, quanto custa" }, x: 30, y: 140 },
      { key: "q1", type: "question", config: { text: "Claro, {nome}! O que você está procurando?" }, x: 270, y: 140 },
      { key: "t1", type: "action", config: { action: "move_stage", stage: "qualificado" }, x: 510, y: 140 },
      { key: "h1", type: "handoff", config: { text: "Anotado. Já vou passar para quem monta o orçamento." }, x: 750, y: 140 },
    ],
    edges: [{ from: "start", to: "q1" }, { from: "q1", to: "t1" }, { from: "t1", to: "h1" }],
  },
  {
    name: "Fora do horário", description: "Avisa quem escreve à noite ou no fim de semana.",
    nodes: [
      { key: "start", type: "trigger", config: { quando: "fora", de: "09:00", ate: "18:00" }, x: 30, y: 140 },
      { key: "m1", type: "message", config: { text: "Olá, {nome}! Atendemos de segunda a sexta, das 9h às 18h. Deixe sua mensagem que respondemos assim que abrir." }, x: 270, y: 140 },
    ],
    edges: [{ from: "start", to: "m1" }],
  },
]
const ligado = (f: Flow) => f.status === "active" && !!f.trigger_config?.motor

export function FlowsManager() {
  const [flows, setFlows] = useState<Flow[] | null>(null)
  const [editing, setEditing] = useState<Flow | null>(null)
  const load = useCallback(async () => { const r = await authFetch("/api/flows").catch(() => null); if (r?.ok) setFlows((await r.json()).flows || []); else { setFlows([]); toast.error("Não foi possível carregar os fluxos.") } }, [])
  useEffect(() => { load() }, [load])

  async function criar(name: string, nodes: FNode[], edges: FEdge[]) {
    const r = await authFetch("/api/flows", { method: "POST", body: JSON.stringify({ name, nodes, edges, entry_node: "start" }) })
    const d = await r.json().catch(() => ({}))
    if (r.ok) setEditing(d.flow); else toast.error(d.error || "Não foi possível criar.")
  }
  async function alternar(f: Flow) {
    const r = await authFetch("/api/flows", { method: "PATCH", body: JSON.stringify({ id: f.id, status: ligado(f) ? "paused" : "active" }) })
    if (!r.ok) toast.error((await r.json().catch(() => ({}))).error || "Não foi possível mudar.")
    load()
  }
  async function excluir(f: Flow) { if (!confirm(`Excluir o fluxo "${f.name}"?`)) return; await authFetch(`/api/flows?id=${f.id}`, { method: "DELETE" }); load() }

  if (editing) return <Editor flow={editing} onBack={() => { setEditing(null); load() }} />

  const ligados = flows?.filter(ligado).length || 0, guiadas = (flows || []).reduce((s, f) => s + (f.execution_count || 0), 0), campeao = [...(flows || [])].filter((f) => f.execution_count > 0).sort((a, b) => b.execution_count - a.execution_count)[0], tortos = (flows || []).filter((f) => pendencia(f.nodes || []) || (f.status === "active" && !ligado(f))).length
  return (
    <div className="flex flex-col gap-3 p-4 pt-1 md:px-5 md:pb-6">
      <Barra fim={<button onClick={() => criar("Novo fluxo", [{ key: "start", type: "trigger", config: { keyword: "oi" }, x: 30, y: 140 }], [])} className={botao}><Plus className="size-4" /> Novo fluxo</button>}><p className="max-w-xl text-[12.5px] text-muted-foreground">Uma conversa guiada, passo a passo. Quando alguém da equipe assume, o fluxo fica quieto por 12 horas.</p></Barra>
      {!flows ? <FaixaVazia /> : <Faixa>
        <Numero rotulo="Fluxos ligados" valor={<>{ligados}<span className="text-muted-foreground"> de {flows.length}</span></>} nota={ligados ? "respondendo agora" : "nenhum responde agora"} dica="Só os fluxos ligados respondem a quem escreve." />
        <Numero rotulo="Conversas guiadas" valor={guiadas.toLocaleString("pt-BR")} nota="desde que foram criados" dica="Quantas vezes um fluxo começou a conversar com alguém." />
        <Numero rotulo="Mais usado" valor={<span className="line-clamp-1">{campeao ? campeao.name : <Risco />}</span>} nota={campeao ? `${campeao.execution_count.toLocaleString("pt-BR")} ${campeao.execution_count === 1 ? "conversa" : "conversas"}` : "ainda sem conversas"} dica="O fluxo que mais conversou até agora." />
        <Numero rotulo="Precisam de ajuste" valor={tortos} tom={tortos ? "ambar" : undefined} nota={tortos ? "abra e complete os passos" : "tudo completo"} dica="Fluxos com passo vazio ou feitos antes da versão nova. Eles só voltam a valer depois de completos e ligados de novo." />
      </Faixa>}
      <Tile titulo="Começar por um modelo" dica="O modelo abre no editor, desligado. Ajuste os textos e ligue quando estiver pronto.">
        <div className="grid gap-2 sm:grid-cols-3">{MODELOS.map((t) => <button key={t.name} onClick={() => criar(t.name, t.nodes, t.edges)} className="flex flex-col rounded-xl bg-muted/60 p-3.5 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"><span className="flex gap-1.5">{t.nodes.slice(0, 5).map((n) => { const I = TIPOS[n.type].icon; return <span key={n.key} className="grid size-7 place-items-center rounded-lg bg-card" style={{ color: TIPOS[n.type].color }}><I className="size-3.5" /></span> })}</span><span className="mt-3 text-[13px] font-semibold">{t.name}</span><span className="mt-0.5 text-[12px] leading-snug text-muted-foreground">{t.description}</span></button>)}</div>
      </Tile>
      {!flows ? <Carregando altura={120} />
        : !flows.length ? <section className={cartao}><Vazio icone={Workflow} titulo="Nenhum fluxo criado">Comece por um modelo ou por um desenho em branco.</Vazio></section>
        : (
          <ul className={cn(cartao, "divide-y divide-border overflow-hidden")}>
            {flows.map((f) => (
              <li key={f.id} className="flex items-center gap-3 p-4">
                <Chave ligada={ligado(f)} onChange={() => alternar(f)} rotulo={`Ligar ${f.name}`} />
                <button onClick={() => setEditing(f)} className="min-w-0 flex-1 text-left"><span className="block truncate text-[13px] font-semibold">{f.name}</span><span className="text-xs text-muted-foreground">{f.nodes?.length || 0} passos, {f.execution_count} {f.execution_count === 1 ? "conversa" : "conversas"}{ligado(f) ? "" : f.status === "active" ? ". Criado antes da nova versão: ligue de novo para valer" : ". Desligado"}</span></button>
                <button onClick={() => setEditing(f)} className={cn(botaoLeve, "hidden sm:inline-flex")}>Editar</button>
                <button onClick={() => criar(`${f.name} (cópia)`, f.nodes || [], f.edges || [])} aria-label={`Duplicar ${f.name}`} className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted"><Copy className="size-4" /></button>
                <button onClick={() => excluir(f)} aria-label={`Excluir ${f.name}`} className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="size-4" /></button>
              </li>
            ))}
          </ul>
        )}
    </div>
  )
}

const resumo = (n: FNode) => {
  const c = n.config || {}
  switch (n.type) {
    case "trigger": return `${c.keyword ? `Se escrever: ${c.keyword}` : "Qualquer mensagem"}${c.quando === "fora" ? `, fora de ${c.de} a ${c.ate}` : c.quando === "dentro" ? `, de ${c.de} a ${c.ate}` : ""}`
    case "condition": return c.expr ? `A resposta tem: ${c.expr}` : "Defina a palavra"
    case "action": return c.action === "add_tag" ? `Etiqueta ${c.tag || "?"}` : c.action === "move_stage" ? `Mover para ${c.stage ? etapa(c.stage).nome : "?"}` : c.action === "notify" ? "Avisar a equipe" : c.action === "handoff" ? "Passar para atendente" : "Escolha a ação"
    case "delay": return `Esperar ${c.minutes || 5} min`
    case "media": case "webhook": return c.url || "Defina o endereço"
    case "ai": return c.prompt || "Responde com base na conversa"
    case "handoff": return c.text || "Passa para a equipe"
    default: return c.text || "Escreva o texto"
  }
}
function pendencia(nodes: FNode[]): string {
  for (const n of nodes) {
    const c = n.config || {}, nome = TIPOS[n.type].label
    if ((n.type === "message" || n.type === "question") && !c.text?.trim()) return `${nome}: escreva o texto.`
    if (n.type === "condition" && !c.expr?.trim()) return "Condição: escreva a palavra procurada."
    if ((n.type === "media" || n.type === "webhook") && !/^https:\/\//.test(c.url || "")) return `${nome}: use um endereço que comece com https://`
    if (n.type === "action" && (!c.action || (c.action === "add_tag" && !c.tag?.trim()) || (c.action === "move_stage" && !c.stage))) return "Ação: complete a escolha."
  }
  return ""
}

function Editor({ flow, onBack }: { flow: Flow; onBack: () => void }) {
  const [name, setName] = useState(flow.name)
  const [nodes, setNodes] = useState<FNode[]>(flow.nodes?.length ? flow.nodes.map((n: FNode, i: number) => ({ ...n, x: Number.isFinite(n.x) ? n.x : 30 + (i % 4) * 240, y: Number.isFinite(n.y) ? n.y : 60 + Math.floor(i / 4) * 160 })) : [{ key: "start", type: "trigger", config: {}, x: 30, y: 140 }])
  const [edges, setEdges] = useState<FEdge[]>(flow.edges || [])
  const [selected, setSelected] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [mudou, setMudou] = useState(false)
  const [ativo, setAtivo] = useState(ligado(flow))
  const [link, setLink] = useState<{ from: string; on?: "sim" | "nao" } | null>(null)
  const drag = useRef<{ key: string; dx: number; dy: number; andou: boolean } | null>(null)
  const quadro = useRef<HTMLDivElement>(null)
  const primeira = useRef(true)
  useEffect(() => { if (primeira.current) { primeira.current = false; return } setMudou(true) }, [name, nodes, edges])
  useEffect(() => { if (!mudou) return; const f = (e: BeforeUnloadEvent) => e.preventDefault(); window.addEventListener("beforeunload", f); return () => window.removeEventListener("beforeunload", f) }, [mudou])

  function incluir(type: NodeType) {
    const key = `n${Date.now().toString(36)}`, q = quadro.current
    const de = nodes.find((n) => n.key === selected) || nodes[nodes.length - 1]
    let x = de ? de.x + L + 50 : (q?.scrollLeft || 0) + 40, y = de ? de.y : 140
    while (nodes.some((n) => Math.abs(n.x - x) < L && Math.abs(n.y - y) < 90)) y += 110
    setNodes((ns) => [...ns, { key, type, config: type === "delay" ? { minutes: 5 } : {}, x, y }])
    // já liga ao passo escolhido, se ele ainda não leva a lugar nenhum
    if (de && !["handoff", "condition"].includes(de.type) && !edges.some((e) => e.from === de.key)) setEdges((es) => [...es, { from: de.key, to: key }])
    setSelected(key)
    requestAnimationFrame(() => q?.scrollTo({ left: Math.max(0, x - 80), top: Math.max(0, y - 120), behavior: "smooth" }))
  }
  function pegar(e: React.PointerEvent, n: FNode) {
    if (link || (e.target as HTMLElement).closest("button")) return
    drag.current = { key: n.key, dx: e.clientX - n.x, dy: e.clientY - n.y, andou: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function arrastar(e: React.PointerEvent) {
    const d = drag.current; if (!d) return
    const x = Math.max(0, e.clientX - d.dx), y = Math.max(0, e.clientY - d.dy), n = nodes.find((v) => v.key === d.key)!
    if (!d.andou && Math.abs(x - n.x) + Math.abs(y - n.y) < 4) return
    d.andou = true
    setNodes((ns) => ns.map((v) => (v.key === d.key ? { ...v, x, y } : v)))
  }
  function ligarEm(key: string) {
    // cada saída leva a um passo só: a ligação nova substitui a antiga
    if (link && link.from !== key && nodes.find((n) => n.key === key)?.type !== "trigger") setEdges((es) => [...es.filter((e) => !(e.from === link.from && (e.on || "sim") === (link.on || "sim"))), { ...link, to: key }])
    setLink(null)
  }
  const configurar = (key: string, p: any) => setNodes((ns) => ns.map((n) => (n.key === key ? { ...n, config: { ...n.config, ...p } } : n)))

  async function salvar(status?: "active" | "paused") {
    if (status === "active" || (ativo && !status)) { const p = pendencia(nodes); if (p) return toast.error(p) }
    setSaving(true)
    const r = await authFetch("/api/flows", { method: "PATCH", body: JSON.stringify({ id: flow.id, name: name.trim() || "Fluxo sem nome", nodes, edges, entry_node: nodes.find((n) => n.type === "trigger")?.key || null, ...(status ? { status } : ativo ? { status: "active" } : {}) }) }).catch(() => null)
    setSaving(false)
    if (!r?.ok) return toast.error((await r?.json().catch(() => null))?.error || "Não foi possível salvar.")
    setMudou(false); if (status) setAtivo(status === "active")
    toast.success(status === "active" ? "Fluxo salvo e ligado." : status === "paused" ? "Fluxo desligado." : "Fluxo salvo.")
  }

  const sel = nodes.find((n) => n.key === selected)
  const largura = Math.max(900, ...nodes.map((n) => n.x + L + 120)), altura = Math.max(520, ...nodes.map((n) => n.y + 200))
  const saida = (n: FNode, on?: string) => ({ x: n.x + L, y: n.y + (n.type === "condition" ? (on === "nao" ? 74 : 46) : A) })

  return (
    <div className="flex h-full min-h-[560px] flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-card px-3 py-2">
        <button onClick={() => { if (!mudou || confirm("Sair sem salvar?")) onBack() }} aria-label="Voltar" className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted"><ArrowLeft className="size-5" /></button>
        <input aria-label="Nome do fluxo" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className="min-w-0 flex-1 rounded-lg bg-transparent px-2 py-1.5 text-sm font-semibold outline-none focus:bg-muted/50" />
        <label className="flex items-center gap-2 text-xs text-muted-foreground">{ativo ? "Ligado" : "Desligado"}<Chave ligada={ativo} disabled={saving} onChange={(v) => salvar(v ? "active" : "paused")} rotulo="Ligar fluxo" /></label>
        <button onClick={() => salvar()} disabled={saving || !mudou} className={botao}>{saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} {mudou ? "Salvar" : "Salvo"}</button>
      </div>
      <div className="flex gap-1.5 overflow-x-auto border-b border-border bg-card px-3 py-2">
        {(Object.keys(TIPOS) as NodeType[]).filter((t) => t !== "trigger").map((t) => { const M = TIPOS[t]; return <button key={t} onClick={() => incluir(t)} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted/50"><M.icon className="size-3.5" style={{ color: M.color }} />{M.label}</button> })}
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col md:flex-row">
        <div ref={quadro} className="min-h-0 flex-1 overflow-auto bg-[radial-gradient(circle,_var(--border)_1px,_transparent_1px)] [background-size:20px_20px]" onClick={() => { setLink(null); setSelected(null) }}>
          <div className="relative" style={{ width: largura, height: altura }}>
            <svg className="absolute inset-0 size-full">
              {edges.map((e, i) => {
                const a = nodes.find((n) => n.key === e.from), b = nodes.find((n) => n.key === e.to)
                if (!a || !b) return null
                const s = saida(a, e.on), x2 = b.x, y2 = b.y + A, m = Math.max(40, Math.abs(x2 - s.x) / 2)
                const d = `M ${s.x} ${s.y} C ${s.x + m} ${s.y}, ${x2 - m} ${y2}, ${x2} ${y2}`, cx = (s.x + x2) / 2, cy = (s.y + y2) / 2
                return (
                  <g key={i} role="button" aria-label="Tirar ligação" className="group cursor-pointer" onClick={(ev) => { ev.stopPropagation(); setEdges((es) => es.filter((_, j) => j !== i)) }}>
                    <path d={d} stroke="transparent" strokeWidth="18" fill="none" /><path d={d} stroke="var(--primary)" strokeWidth="2" fill="none" className="group-hover:stroke-[var(--destructive)]" />
                    <circle cx={cx} cy={cy} r="9" className="fill-[var(--card)] stroke-[var(--border)]" /><path d={`M${cx - 3} ${cy - 3}l6 6m0-6l-6 6`} stroke="var(--muted-foreground)" strokeWidth="1.5" />
                  </g>
                )
              })}
            </svg>
            {nodes.map((n) => {
              const M = TIPOS[n.type]
              return (
                <div key={n.key} role="group" aria-label={M.label} onPointerDown={(e) => pegar(e, n)} onPointerMove={arrastar} onPointerUp={() => { const d = drag.current; drag.current = null; if (d && !d.andou) setSelected(n.key) }} onPointerCancel={() => { drag.current = null }}
                  onClick={(e) => { e.stopPropagation(); if (link) ligarEm(n.key) }} style={{ left: n.x, top: n.y, width: L }}
                  className={cn("absolute min-h-[92px] cursor-grab touch-none select-none rounded-xl border bg-card active:cursor-grabbing", selected === n.key ? "border-primary ring-2 ring-primary/30" : "border-border", link && link.from !== n.key && n.type !== "trigger" && "cursor-pointer border-primary/60")}>
                  <p className="flex items-center gap-2 px-3 pt-2.5 text-xs font-semibold" style={{ color: M.color }}><M.icon className="size-3.5" />{M.label}</p>
                  <p className={cn("line-clamp-3 whitespace-pre-wrap break-words px-3 pb-3 pt-1.5 text-xs text-muted-foreground", n.type === "condition" && "pr-12")}>{resumo(n)}</p>
                  {n.type !== "handoff" && (n.type === "condition" ? (["sim", "nao"] as const) : ([undefined] as const)).map((on) => (
                    <button key={on || "x"} type="button" title="Ligar a outro passo" aria-label={`Ligar ${M.label}${on ? `, ${on === "sim" ? "sim" : "não"}` : ""}`} onClick={(e) => { e.stopPropagation(); setLink({ from: n.key, on }) }}
                      style={{ top: on === "nao" ? 74 : on ? 46 : A }} className={cn("absolute right-0 flex -translate-y-1/2 translate-x-1/2 items-center justify-center rounded-full border-2 border-card bg-primary text-[10px] font-bold text-primary-foreground after:absolute after:-inset-2", on ? "h-5 px-1.5" : "size-5", on === "nao" && "bg-destructive text-white", link?.from === n.key && link.on === on && "ring-2 ring-foreground")}>{on ? (on === "sim" ? "sim" : "não") : <Plus className="size-3" strokeWidth={3} />}</button>
                  ))}
                </div>
              )
            })}
          </div>
        </div>
        {link && <p className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">Toque no passo que vem depois</p>}
        {sel && (
          <aside className="max-h-[45%] shrink-0 overflow-y-auto border-t border-border bg-card p-4 md:max-h-none md:w-72 md:border-l md:border-t-0">
            <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-semibold">{TIPOS[sel.type].label}</h3><button onClick={() => setSelected(null)} aria-label="Fechar" className="text-muted-foreground"><X className="size-4" /></button></div>
            <Config node={sel} onChange={(p) => configurar(sel.key, p)} />
            {sel.type !== "trigger" && <button onClick={() => { setNodes((ns) => ns.filter((n) => n.key !== sel.key)); setEdges((es) => es.filter((e) => e.from !== sel.key && e.to !== sel.key)); setSelected(null) }} className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-destructive/30 px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10"><Trash2 className="size-4" /> Excluir passo</button>}
          </aside>
        )}
      </div>
    </div>
  )
}

function Config({ node, onChange }: { node: FNode; onChange: (p: any) => void }) {
  const c = node.config || {}
  const Texto = (chave: string, rotulo: string, extra: { linhas?: number; dica?: string; exemplo?: string; tipo?: string } = {}) => (
    <label className="block space-y-1.5"><span className="block text-xs font-medium text-muted-foreground">{rotulo}</span>
      {extra.linhas ? <textarea rows={extra.linhas} maxLength={4000} className={campo} placeholder={extra.exemplo} value={c[chave] || ""} onChange={(e) => onChange({ [chave]: e.target.value })} /> : <input type={extra.tipo || "text"} className={campo} placeholder={extra.exemplo} value={c[chave] || ""} onChange={(e) => onChange({ [chave]: e.target.value })} />}
      {extra.dica && <span className="block text-xs text-muted-foreground">{extra.dica}</span>}
    </label>
  )
  switch (node.type) {
    case "trigger": return (
      <div className="space-y-3">{Texto("keyword", "Palavras que começam o fluxo", { exemplo: "oi, menu", dica: "Separe por vírgula. Vazio: qualquer mensagem, no máximo uma vez a cada 12 horas por contato." })}
        <label className="block space-y-1.5"><span className="block text-xs font-medium text-muted-foreground">Horário</span><select className={campo} value={c.quando || ""} onChange={(e) => onChange(e.target.value ? { quando: e.target.value, de: c.de || "09:00", ate: c.ate || "18:00" } : { quando: "" })}><option value="">A qualquer hora</option><option value="dentro">Só no horário de atendimento</option><option value="fora">Só fora do horário</option></select></label>
        {c.quando && <><div className="grid grid-cols-2 gap-2">{Texto("de", "Abre", { tipo: "time" })}{Texto("ate", "Fecha", { tipo: "time" })}</div><p className="text-xs text-muted-foreground">De segunda a sexta, no horário de Brasília. Sábado e domingo contam como fora.</p></>}
      </div>
    )
    case "message": return Texto("text", "Mensagem", { linhas: 5, dica: "{nome} vira o primeiro nome do contato." })
    case "question": return Texto("text", "Pergunta", { linhas: 5, dica: "O fluxo para aqui e segue quando a pessoa responder." })
    case "condition": return Texto("expr", "A última resposta contém", { exemplo: "sim, quero, 1", dica: "Qualquer uma das palavras vale como sim. Senão, segue pelo não." })
    case "media": return <div className="space-y-3">{Texto("url", "Endereço do arquivo", { exemplo: "https://…/catalogo.pdf", dica: "Imagem, PDF, áudio ou vídeo que abra sem senha." })}{Texto("caption", "Legenda")}</div>
    case "ai": return Texto("prompt", "Orientação para a IA", { linhas: 5, exemplo: "Somos uma loja de tintas. Responda dúvidas sobre rendimento.", dica: "Ela lê as últimas mensagens da conversa. Se não conseguir responder, avisa a equipe." })
    case "webhook": return Texto("url", "Endereço que recebe os dados", { exemplo: "https://…", dica: "Recebe um POST com o contato, a conversa e a última resposta." })
    case "handoff": return Texto("text", "Mensagem antes de passar", { linhas: 3, dica: "A conversa fica como não lida para a equipe e o fluxo termina." })
    case "delay": return <label className="block space-y-1.5"><span className="block text-xs font-medium text-muted-foreground">Minutos</span><input type="number" min={1} max={43200} className={campo} value={c.minutes || 5} onChange={(e) => onChange({ minutes: Number(e.target.value) })} /></label>
    default: return (
      <div className="space-y-3">
        <select aria-label="Ação" className={campo} value={c.action || ""} onChange={(e) => onChange({ action: e.target.value })}><option value="">Escolha</option><option value="add_tag">Pôr etiqueta</option><option value="move_stage">Mover no funil</option><option value="notify">Avisar a equipe</option><option value="handoff">Passar para atendente</option></select>
        {c.action === "add_tag" && Texto("tag", "Etiqueta")}
        {c.action === "move_stage" && <select aria-label="Etapa" className={campo} value={c.stage || ""} onChange={(e) => onChange({ stage: e.target.value })}><option value="">Escolha a etapa</option>{ETAPAS.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select>}
      </div>
    )
  }
}
