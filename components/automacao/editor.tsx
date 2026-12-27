"use client"

import "@xyflow/react/dist/style.css"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Background, BackgroundVariant, MiniMap, ReactFlow, ReactFlowProvider, SelectionMode, useReactFlow, type Connection, type Edge, type EdgeChangeset, type Node, type NodeChangeset } from "@xyflow/react"
import { AlignHorizontalDistributeCenter, ArrowLeft, Copy, Download, FlaskConical, Maximize, MoreVertical, Pencil, Play, Plus, Power, Redo2, SlidersHorizontal, StickyNote, Trash2, Undo2, Upload, X, ZoomIn, ZoomOut } from "lucide-react"
import { toast } from "sonner"
import { authFetch } from "@/contexts/auth-context"
import { arrumar, lerArquivo, paraArquivo, PASSO_X, PASSO_Y } from "@/lib/automacao/desenho"
import { configPadrao, ehGatilho, nomeLivre, problemas, saidasDe, tipoDe, type Execucao, type Grafo, type NoA } from "@/lib/automacao/tipos"
import { Girando, Vazio } from "@/components/ui/bento"
import { Chave } from "@/components/crm/chave"
import { EscolherContato, type Pessoa } from "@/components/crm/escolher-contato"
import { Flutua, ItemMenu } from "@/components/crm/flutua"
import { campo, Janela, Rotulo } from "@/components/crm/janela"
import { useTema } from "@/components/shell/tema"
import { baixar } from "@/lib/formato"
import { nomeDe } from "@/lib/formato"
import { cn } from "@/lib/utils"
import type { Listas } from "./campos"
import { EscolherPasso } from "./escolher-passo"
import { Execucoes } from "./execucoes"
import { JanelaNo } from "./janela-no"
import { Cartao, LADO, Linha, MesaCtx, Nota, type Mesa } from "./no"

type No = Node<{ no: NoA }>
type Foto = { nos: No[]; ligas: Edge[] }
const TIPOS_NO = { passo: Cartao, nota: Nota }, TIPOS_LIGA = { linha: Linha }
const paraNo = (n: NoA): No => ({ id: n.id, type: n.tipo === "nota" ? "nota" : "passo", position: { x: n.x, y: n.y }, data: { no: n }, ...(n.tipo === "nota" ? { style: { width: n.config.l || 240, height: n.config.a || 160 }, zIndex: -1 } : {}) })
const paraLiga = (l: { de: string; saida: number; para: string; entrada: number }): Edge => ({ id: `${l.de}:${l.saida}>${l.para}:${l.entrada}`, type: "linha", source: l.de, sourceHandle: `s${l.saida}`, target: l.para, targetHandle: `e${l.entrada}` })
const numero = (h?: string | null) => Number(String(h || "x0").slice(1)) || 0
const doDesenho = (nos: No[], ligas: Edge[]): Grafo => ({ v: 2, nos: nos.map((n) => ({ ...n.data.no, x: Math.round(n.position.x), y: Math.round(n.position.y) })), ligacoes: ligas.map((e) => ({ de: e.source, saida: numero(e.sourceHandle), para: e.target, entrada: numero(e.targetHandle) })) })
const novoId = () => `n${Math.random().toString(36).slice(2, 9)}`
type Auto = { id: string; name: string; description: string | null; is_active: boolean; trigger_config: any; grafo: Grafo; enderecos: Record<string, string> }
type Teste = { contato: Pessoa | null; texto: string; corpo: string; simular: boolean }

export function Editor({ id }: { id: string }) {
  const [auto, setAuto] = useState<Auto | null>(null), [erro, setErro] = useState("")
  useEffect(() => { authFetch(`/api/automations?id=${id}`).then(async (r) => { const d = await r.json().catch(() => ({})); if (r.ok) setAuto(d.automation); else setErro(d.error || "Não foi possível abrir.") }).catch(() => setErro("Não foi possível abrir.")) }, [id])
  if (erro) return <Vazio titulo={erro}><Link href="/automacoes" className="underline">Voltar para as automações</Link></Vazio>
  if (!auto) return <div className="grid h-full place-items-center"><Girando className="size-6" /></div>
  return <ReactFlowProvider><Tela inicial={auto} /></ReactFlowProvider>
}

function Tela({ inicial }: { inicial: Auto }) {
  const { escuro } = useTema()
  const rf = useReactFlow(), router = useRouter(), mesaRef = useRef<HTMLDivElement>(null)
  const [auto, setAuto] = useState(inicial), [nos, setNos] = useState<No[]>(() => inicial.grafo.nos.map(paraNo)), [ligas, setLigas] = useState<Edge[]>(() => inicial.grafo.ligacoes.map(paraLiga)), [nome, setNome] = useState(inicial.name)
  const [salvo, setSalvo] = useState(() => JSON.stringify(inicial.grafo)), [salvando, setSalvando] = useState(false), [rodando, setRodando] = useState(false), [exec, setExec] = useState<Execucao | null>(null), [aberto, setAberto] = useState<string | null>(null), [aba, setAba] = useState<"editor" | "execucoes">("editor")
  const [gaveta, setGaveta] = useState<{ de?: string; saida?: number; liga?: string; pos?: { x: number; y: number } } | null>(null), [menu, setMenu] = useState<{ id?: string; r: DOMRect } | null>(null), [ajustes, setAjustes] = useState(false), [teste, setTeste] = useState<Teste>({ contato: null, texto: "Oi, quero saber o preço", corpo: "{\n  \"nome\": \"Ana\",\n  \"telefone\": \"\"\n}", simular: true }), [listas, setListas] = useState<Listas>({ fluxos: [], automacoes: [], credenciais: [] })
  const passado = useRef<Foto[]>([]), futuro = useRef<Foto[]>([]), agora = useRef<Foto>({ nos, ligas }), ultimaMuda = useRef(""), arquivo = useRef<HTMLInputElement>(null), [, tique] = useState(0)
  agora.current = { nos, ligas }
  // a lista de execuções divide a tela: enquadra o desenho de novo
  const enquadrado = useRef(aba)
  useEffect(() => { if (enquadrado.current === aba) return; enquadrado.current = aba; const t = setTimeout(() => rf.fitView({ padding: 0.2, maxZoom: 1 }), 80); return () => clearTimeout(t) }, [aba, rf])
  const leitura = aba === "execucoes", grafo = useMemo(() => doDesenho(nos, ligas), [nos, ligas]), mudou = JSON.stringify(grafo) !== salvo, ligada = auto.is_active && !!auto.trigger_config?.motor

  useEffect(() => {
    const j = (u: string) => authFetch(u).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
    Promise.all([j("/api/flows"), j("/api/automations"), j("/api/automations/credenciais")]).then(([f, a, c]: any[]) => setListas({ fluxos: f.flows || [], automacoes: (a.automations || []).filter((x: any) => x.id !== inicial.id), credenciais: c.credenciais || [] }))
  }, [inicial.id])
  useEffect(() => { if (!mudou) return; const f = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", f); return () => removeEventListener("beforeunload", f) }, [mudou])

  // ── desfazer ──
  const guardar = useCallback((motivo = "") => {
    // digitar num campo conta como uma mudança só
    if (motivo && motivo === ultimaMuda.current) return
    ultimaMuda.current = motivo; passado.current = [...passado.current.slice(-60), agora.current]; futuro.current = []; tique((n) => n + 1)
  }, [])
  const voltar = useCallback((refazer: boolean) => {
    const [a, b] = refazer ? [futuro, passado] : [passado, futuro], x = a.current.pop()
    if (!x) return
    b.current.push(agora.current); ultimaMuda.current = ""; setNos(x.nos); setLigas(x.ligas); tique((n) => n + 1)
  }, [])

  // ── mudanças ──
  const mudar = useCallback((id: string, m: Partial<NoA>) => {
    guardar(`${id}:${Object.keys(m).join()}`)
    setNos((l) => {
      const eu = l.find((n) => n.id === id)?.data.no, outros = new Set(l.filter((n) => n.id !== id).map((n) => n.data.no.nome)), novo = m.nome ? nomeLivre(m.nome, outros) : undefined
      return l.map((n) => {
        if (n.id === id) return { ...n, data: { no: { ...n.data.no, ...m, ...(novo ? { nome: novo } : {}) } } }
        // quem cita o passo pelo nome acompanha a troca
        if (!novo || !eu) return n
        const s = JSON.stringify(n.data.no.config), t = s.replaceAll(`$(${JSON.stringify(JSON.stringify(eu.nome)).slice(1, -1)})`, `$(${JSON.stringify(JSON.stringify(novo)).slice(1, -1)})`)
        return s === t ? n : { ...n, data: { no: { ...n.data.no, config: JSON.parse(t) } } }
      })
    })
    // caminho que deixou de existir perde a ligação
    if (m.config || "aoErro" in m) setLigas((l) => { const n = agora.current.nos.find((x) => x.id === id)?.data.no, total = n ? saidasDe({ ...n, ...m }).length : 0; return l.filter((e) => e.source !== id || numero(e.sourceHandle) < total) })
  }, [guardar])
  const apagar = useCallback((...ids: string[]) => { guardar(); const s = new Set(ids); setNos((l) => l.filter((n) => !s.has(n.id))); setLigas((l) => l.filter((e) => !s.has(e.source) && !s.has(e.target))) }, [guardar])
  const apagarLiga = useCallback((id: string) => { guardar(); setLigas((l) => l.filter((e) => e.id !== id)) }, [guardar])
  const ligar = useCallback((c: Connection | Edge) => { if (c.source === c.target) return; guardar(); setLigas((l) => { const n = paraLiga({ de: c.source, saida: numero(c.sourceHandle), para: c.target, entrada: numero(c.targetHandle) }); return l.some((e) => e.id === n.id) ? l : [...l, n] }) }, [guardar])

  const somar = useCallback((tipo: string, onde: NonNullable<typeof gaveta>) => {
    const { nos: ns, ligas: ls } = agora.current, t = tipoDe(tipo)!, novo = { id: novoId(), tipo }, gatilho = ehGatilho(novo)
    let de = onde.de, saida = onde.saida ?? 0
    const sel = ns.filter((n) => n.selected && n.type === "passo")
    if (!de && !onde.pos && sel.length === 1) { const k = saidasDe(sel[0].data.no).findIndex((_, i) => !ls.some((e) => e.source === sel[0].id && numero(e.sourceHandle) === i)); if (k >= 0) { de = sel[0].id; saida = k } }
    if (gatilho || tipo === "nota") de = undefined
    const pai = ns.find((n) => n.id === de), corta = onde.liga ? ls.find((e) => e.id === onde.liga) : undefined
    let pos: { x: number; y: number }
    if (onde.pos) pos = onde.pos
    else if (pai) pos = { x: pai.position.x + PASSO_X, y: pai.position.y + (corta ? 0 : saida * PASSO_Y) }
    else if (gatilho && ns.length) { const g = ns.filter((n) => ehGatilho(n.data.no)); pos = g.length ? { x: g[0].position.x, y: Math.max(...g.map((n) => n.position.y)) + PASSO_Y } : { x: Math.min(...ns.map((n) => n.position.x)) - PASSO_X, y: ns[0].position.y } }
    else { const r = mesaRef.current!.getBoundingClientRect(); pos = rf.screenToFlowPosition({ x: r.left + r.width / 2 - LADO / 2, y: r.top + r.height / 2 - LADO / 2 }) }
    if (!corta) while (ns.some((n) => n.type === "passo" && Math.abs(n.position.x - pos.x) < LADO && Math.abs(n.position.y - pos.y) < LADO + 24)) pos = { ...pos, y: pos.y + PASSO_Y }
    guardar()
    const no: NoA = { ...novo, nome: nomeLivre(t.nome, new Set(ns.map((n) => n.data.no.nome))), x: pos.x, y: pos.y, config: configPadrao(tipo) }
    setNos((l) => [...l.map((n) => ({ ...n, selected: false, ...(corta && n.position.x >= pos.x && n.id !== de ? { position: { ...n.position, x: n.position.x + PASSO_X } } : {}) })), { ...paraNo(no), selected: true }])
    const saiPor = tipo === "loop" ? 1 : 0
    setLigas((l) => [...l.filter((e) => e.id !== corta?.id), ...(pai ? [paraLiga({ de: pai.id, saida, para: no.id, entrada: 0 })] : []), ...(corta && saidasDe(no).length ? [paraLiga({ de: no.id, saida: saiPor, para: corta.target, entrada: numero(corta.targetHandle) })] : [])])
    setGaveta(null)
    if (t.campos.length && tipo !== "nota") setAberto(no.id)
  }, [guardar, rf])

  /** Cola passos copiados daqui ou do n8n, com nomes e códigos novos. */
  const colar = useCallback((g: Grafo, junto: boolean) => {
    guardar()
    const ns = junto ? agora.current.nos : [], nomes = new Set(ns.map((n) => n.data.no.nome)), ids = new Map(g.nos.map((n) => [n.id, novoId()])), dx = junto ? 60 : 0
    let trocas: [string, string][] = []
    const novos = g.nos.map((n) => { const nome = nomeLivre(n.nome, nomes); if (nome !== n.nome) trocas.push([n.nome, nome]); return { ...n, id: ids.get(n.id)!, nome, x: n.x + dx, y: n.y + dx } })
    trocas = trocas.sort((a, b) => b[0].length - a[0].length)
    const certos = novos.map((n) => { let s = JSON.stringify(n.config); for (const [a, b] of trocas) s = s.replaceAll(`$(${JSON.stringify(JSON.stringify(a)).slice(1, -1)})`, `$(${JSON.stringify(JSON.stringify(b)).slice(1, -1)})`); return { ...n, config: JSON.parse(s) } })
    setNos([...ns.map((n) => ({ ...n, selected: false })), ...certos.map((n) => ({ ...paraNo(n), selected: true }))])
    setLigas([...(junto ? agora.current.ligas : []), ...g.ligacoes.map((l) => paraLiga({ ...l, de: ids.get(l.de)!, para: ids.get(l.para)! }))])
    if (!junto) setTimeout(() => rf.fitView({ padding: 0.25, maxZoom: 1 }), 50)
  }, [guardar, rf])
  const escolhidos = () => { const s = agora.current.nos.filter((n) => n.selected), ids = new Set(s.map((n) => n.id)); return doDesenho(s, agora.current.ligas.filter((e) => ids.has(e.source) && ids.has(e.target))) }
  const abrirArquivo = async (f?: File) => { if (arquivo.current) arquivo.current.value = ""; if (!f) return; const r = f.size < 2e6 ? lerArquivo(await f.text()) : null; if (!r) return toast.error("O arquivo não é uma automação daqui nem do n8n."); colar(r.grafo, nos.length > 0); toast.success(r.faltam.length ? `Importada. ${r.faltam.length} passos não têm igual aqui e entraram desligados: ${r.faltam.slice(0, 4).join(", ")}.` : "Importada.") }

  // ── servidor ──
  const salvar = useCallback(async (mais: Record<string, unknown> = {}): Promise<boolean> => {
    const g = doDesenho(agora.current.nos, agora.current.ligas)
    setSalvando(true)
    const r = await authFetch("/api/automations", { method: "PATCH", body: JSON.stringify({ id: inicial.id, grafo: g, ...mais }) }).catch(() => null), d = await r?.json().catch(() => ({}))
    setSalvando(false)
    if (!r?.ok) { toast.error(d?.error || "Sem conexão. Nada foi salvo."); if (d?.problemas?.[0]?.no) setNos((l) => l.map((n) => ({ ...n, selected: n.id === d.problemas[0].no }))); return false }
    setAuto(d.automation); setSalvo(JSON.stringify(g))
    return true
  }, [inicial.id])
  async function alternar(v: boolean) { if (await salvar({ is_active: v })) toast.success(v ? "Automação ligada. Ela roda no servidor, mesmo com esta tela fechada." : "Automação desligada.") }
  const executar = useCallback(async (ate?: string) => {
    const { nos: ns, ligas: ls } = agora.current, g = doDesenho(ns, ls)
    if (!g.nos.some((n) => ehGatilho(n) && !n.desligado)) return toast.error("Falta um gatilho para a automação começar.")
    // começa pelo gatilho que leva até o passo pedido
    let no = ate, vistos = new Set<string>()
    while (no && !ehGatilho(g.nos.find((n) => n.id === no)!) && !vistos.has(no)) { vistos.add(no); no = g.ligacoes.find((l) => l.para === no)?.de }
    if (ate && !no) return toast.error("Este passo não está ligado a um gatilho.")
    const inicio = g.nos.find((n) => n.id === no) || g.nos.find((n) => ehGatilho(n) && n.tipo === "manual" && !n.desligado) || g.nos.find((n) => ehGatilho(n) && !n.desligado)!
    let itens: any[] = [{}]
    if (["new_message", "keyword", "new_contact", "group_message"].includes(inicio.tipo)) itens = [{ mensagem: { texto: teste.texto } }]
    if (inicio.tipo === "webhook") { try { itens = [{ metodo: "POST", corpo: JSON.parse(teste.corpo || "{}"), parametros: {} }] } catch { setAjustes(true); return toast.error("O corpo do teste não é um JSON válido.") } }
    if (!teste.contato && !["webhook", "cron", "manual"].includes(inicio.tipo)) { setAjustes(true); return toast.message("Escolha um contato para o teste.") }
    if (!teste.simular && !confirm(`Executar de verdade? As mensagens saem no WhatsApp${teste.contato ? ` para ${nomeDe(teste.contato)}` : ""} e os contatos são mudados.`)) return
    setRodando(true); setExec(null)
    const r = await authFetch("/api/automations/executar", { method: "POST", body: JSON.stringify({ id: inicial.id, grafo: g, no: inicio.id, contato: teste.contato?.id, itens, simular: teste.simular, ate }) }).catch(() => null), d = await r?.json().catch(() => ({}))
    setRodando(false)
    if (!r?.ok) return toast.error(d?.error || "Sem conexão. O teste não rodou.")
    setExec(d.exec)
    if (d.erro) toast.error(d.erro); else if (!ate) toast.success(teste.simular ? "Teste terminado. Nada foi enviado." : "Execução terminada.")
  }, [inicial.id, teste])

  // ── teclado ──
  useEffect(() => {
    const livre = (e: Event) => !(e.target as HTMLElement).closest?.("input,textarea,select,dialog,[role=dialog]") && !document.querySelector("dialog[open]")
    const tecla = (e: KeyboardEvent) => {
      const c = e.metaKey || e.ctrlKey, k = e.key.toLowerCase()
      if (c && k === "s") { e.preventDefault(); if (!leitura) salvar().then((ok) => ok && toast.success("Salvo.")); return }
      if (!livre(e) || leitura) return
      const sel = agora.current.nos.filter((n) => n.selected)
      if (c && k === "enter") { e.preventDefault(); executar() } else if (c && k === "z") { e.preventDefault(); voltar(e.shiftKey) } else if (c && k === "y") { e.preventDefault(); voltar(true) }
      else if (c && k === "a") { e.preventDefault(); setNos((l) => l.map((n) => ({ ...n, selected: true }))) } else if (c && k === "d") { e.preventDefault(); if (sel.length) colar(escolhidos(), true) }
      else if (c) return
      else if (k === "tab" && document.activeElement === document.body) { e.preventDefault(); setGaveta({}) } else if (k === "d" && sel.length) { guardar(); const v = !sel.every((n) => n.data.no.desligado); setNos((l) => l.map((n) => (n.selected ? { ...n, data: { no: { ...n.data.no, desligado: v || undefined } } } : n))) }
      else if (k === "enter" && sel.length === 1 && document.activeElement === document.body) setAberto(sel[0].id)
    }
    const copiar = (e: ClipboardEvent) => { if (!livre(e) || leitura || getSelection()?.toString()) return; const g = escolhidos(); if (!g.nos.length) return; e.preventDefault(); e.clipboardData?.setData("text/plain", paraArquivo("Passos copiados", g)); if (e.type === "cut") apagar(...g.nos.map((n) => n.id)) }
    const cola = (e: ClipboardEvent) => { if (!livre(e) || leitura) return; const r = lerArquivo(e.clipboardData?.getData("text/plain") || ""); if (r) { e.preventDefault(); colar(r.grafo, true); if (r.faltam.length) toast.message(`${r.faltam.length} passos do n8n não têm igual aqui e entraram desligados.`) } }
    addEventListener("keydown", tecla); document.addEventListener("copy", copiar); document.addEventListener("cut", copiar); document.addEventListener("paste", cola)
    return () => { removeEventListener("keydown", tecla); document.removeEventListener("copy", copiar); document.removeEventListener("cut", copiar); document.removeEventListener("paste", cola) }
  }, [salvar, executar, voltar, colar, apagar, guardar, leitura])

  const mudaNos = useCallback((c: NodeChangeset<No>) => {
    const tamanhos = new Map(c.getByType("dimensions").filter((x) => x.resizing !== undefined && x.dimensions).map((x) => [x.id, x.dimensions!]))
    if (tamanhos.size) guardar("tamanho")
    setNos((l) => c.applyTo(l).map((n) => { const d = tamanhos.get(n.id); return d && n.type === "nota" ? { ...n, style: { ...n.style, ...d }, data: { no: { ...n.data.no, config: { ...n.data.no.config, l: Math.round(d.width), a: Math.round(d.height) } } } } : n }))
  }, [guardar])
  const mudaLigas = useCallback((c: EdgeChangeset<Edge>) => setLigas((l) => c.applyTo(l)), [])
  const faltam = useMemo(() => { const m = new Map<string, string>(); for (const p of problemas(grafo)) if (p.no && !m.has(p.no)) m.set(p.no, p.texto); return m }, [grafo])
  const ligadas = useMemo(() => new Set(ligas.map((e) => `${e.source}:${numero(e.sourceHandle)}`)), [ligas])
  const mesa = useMemo<Mesa>(() => ({ exec, rodando, leitura, faltam, ligadas, abrir: setAberto, executar, mudar, apagar, apagarLiga, somar: (o) => setGaveta(o), menu: (id, r) => setMenu({ id, r }) }), [exec, rodando, leitura, faltam, ligadas, executar, mudar, apagar, apagarLiga])
  const noAberto = nos.find((n) => n.id === aberto)?.data.no, controle = "grid size-9 place-items-center rounded-lg border border-border bg-card hover:bg-muted disabled:opacity-40", temGatilho = grafo.nos.some(ehGatilho), querTexto = grafo.nos.some((n) => ["new_message", "keyword", "new_contact", "group_message"].includes(n.tipo)), querCorpo = grafo.nos.some((n) => n.tipo === "webhook")

  return (
    <MesaCtx.Provider value={mesa}>
      <div className="flex h-full flex-col overflow-hidden border-border bg-card md:rounded-[26px] md:border">
        <div className="flex items-center gap-2 border-b border-border px-2 py-2 md:px-3">
          <Link href="/automacoes" onClick={(e) => { if (mudou && !confirm("Sair sem salvar as mudanças?")) e.preventDefault() }} aria-label="Voltar para as automações" className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-muted"><ArrowLeft className="size-5" /></Link>
          <input aria-label="Nome da automação" maxLength={120} value={nome} onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur() }} onBlur={async () => { const n = nome.trim(); if (!n || n === auto.name) return setNome(auto.name); const r = await authFetch("/api/automations", { method: "PATCH", body: JSON.stringify({ id: auto.id, name: n }) }).catch(() => null); if (r?.ok) setAuto((a) => ({ ...a, name: n })); else { setNome(auto.name); toast.error("Não foi possível mudar o nome.") } }} className="min-w-0 flex-1 truncate rounded-lg bg-transparent px-2 py-1 text-[15px] font-semibold outline-none hover:bg-muted focus:bg-muted" />
          <div role="tablist" aria-label="Telas da automação" className="hidden rounded-lg bg-muted p-0.5 sm:flex">{([["editor", "Editor"], ["execucoes", "Execuções"]] as const).map(([k, n]) => <button key={k} type="button" role="tab" aria-selected={aba === k} onClick={() => { setAba(k); setExec(null); setGaveta(null) }} className={cn("rounded-md px-3 py-1.5 text-[13px]", aba === k ? "bg-card font-medium shadow" : "text-muted-foreground")}>{n}</button>)}</div>
          <span className="flex items-center gap-2 pl-1 text-[12px] text-muted-foreground"><span className="hidden lg:inline">{ligada ? "Ligada" : "Desligada"}</span><Chave ligada={ligada} rotulo="Automação ligada" disabled={salvando} onChange={alternar} /></span>
          <button type="button" onClick={() => salvar()} disabled={salvando || !mudou || leitura} className="flex h-9 shrink-0 items-center gap-2 rounded-full bg-primary px-4 text-[13px] font-semibold text-primary-foreground disabled:bg-muted disabled:text-muted-foreground">{salvando && <Girando />}{mudou ? "Salvar" : "Salvo"}</button>
          <button type="button" aria-label="Mais opções" onClick={(e) => setMenu({ r: e.currentTarget.getBoundingClientRect() })} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-muted"><MoreVertical className="size-5" /></button>
        </div>
        <div className="relative flex min-h-0 flex-1">
          {leitura && <Execucoes automacao={auto.id} onEscolher={(e) => setExec(e)} />}
          <div ref={mesaRef} className="relative min-w-0 flex-1 bg-[var(--mesa)]" onDragOver={(e) => { if (e.dataTransfer.types.includes("application/zf-passo")) { e.preventDefault(); e.dataTransfer.dropEffect = "copy" } }} onDrop={(e) => { const t = e.dataTransfer.getData("application/zf-passo"); if (tipoDe(t)) { e.preventDefault(); const p = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY }); somar(t, { pos: { x: p.x - LADO / 2, y: p.y - LADO / 2 } }) } }}>
            <ReactFlow nodes={nos} edges={ligas} nodeTypes={TIPOS_NO} edgeTypes={TIPOS_LIGA} onNodesChange={mudaNos} onEdgesChange={mudaLigas} onConnect={ligar} className={escuro ? "dark" : ""} fitView fitViewOptions={{ padding: 0.3, maxZoom: 1 }} minZoom={0.15} maxZoom={2.5} snapToGrid snapGrid={[16, 16]} connectionRadius={36} attributionPosition="top-left"
              nodesDraggable={!leitura} nodesConnectable={!leitura} elementsSelectable selectionMode={SelectionMode.Partial} panOnScroll zoomOnDoubleClick={false} deleteKeyCode={leitura ? null : ["Backspace", "Delete"]} onBeforeDelete={async () => { guardar(); return true }} onNodeDragStart={() => guardar()} onPaneClick={() => setGaveta(null)} onNodeContextMenu={(e, n) => { e.preventDefault(); if (!leitura) setMenu({ id: n.id, r: new DOMRect(e.clientX, e.clientY, 0, 0) }) }}
              onConnectEnd={(e, s: any) => { if (s?.toNode || !s?.fromNode || s.fromHandle?.type !== "source") return; const p = "changedTouches" in e ? e.changedTouches[0] : e, q = rf.screenToFlowPosition({ x: p.clientX, y: p.clientY }); setGaveta({ de: s.fromNode.id, saida: numero(s.fromHandle.id), pos: { x: q.x, y: q.y - LADO / 2 } }) }}
              ariaLabelConfig={{ "node.a11yDescription.default": "Enter para escolher o passo. Setas movem o passo escolhido.", "edge.a11yDescription.default": "Enter para escolher a ligação. Delete apaga." }}>
              <Background variant={BackgroundVariant.Dots} gap={16} size={1.2} color={escuro ? "#3a3d42" : "#cfd3d8"} />
              <MiniMap pannable zoomable position="bottom-right" className="!hidden !rounded-lg lg:!block" nodeColor={(n) => tipoDe((n as No).data.no.tipo)?.cor || "#888"} maskColor={escuro ? "rgb(0 0 0 / 55%)" : "rgb(120 130 140 / 18%)"} bgColor={escuro ? "#26282c" : "#ffffff"} />
            </ReactFlow>
            {!nos.length && !gaveta && <div className="pointer-events-none absolute inset-0 grid place-items-center"><button type="button" onClick={() => setGaveta({})} className="pointer-events-auto flex flex-col items-center gap-3 text-[14px]"><span className="grid size-24 place-items-center rounded-[14px] rounded-l-[38px] border-2 border-dashed border-[var(--mesa-fio)] hover:border-[#ff6d5a]"><Plus className="size-8" /></span>Escolha o primeiro passo</button></div>}
            <div className="absolute bottom-4 left-4 z-10 flex gap-1.5">
              <button type="button" aria-label="Ver tudo" title="Ver tudo" onClick={() => rf.fitView({ padding: 0.25, maxZoom: 1, duration: 200 })} className={controle}><Maximize className="size-4" /></button>
              <button type="button" aria-label="Aproximar" title="Aproximar" onClick={() => rf.zoomIn({ duration: 150 })} className={cn(controle, "hidden sm:grid")}><ZoomIn className="size-4" /></button><button type="button" aria-label="Afastar" title="Afastar" onClick={() => rf.zoomOut({ duration: 150 })} className={cn(controle, "hidden sm:grid")}><ZoomOut className="size-4" /></button>
              {!leitura && <><button type="button" aria-label="Desfazer" title="Desfazer" disabled={!passado.current.length} onClick={() => voltar(false)} className={controle}><Undo2 className="size-4" /></button><button type="button" aria-label="Refazer" title="Refazer" disabled={!futuro.current.length} onClick={() => voltar(true)} className={controle}><Redo2 className="size-4" /></button>
                <button type="button" aria-label="Arrumar o desenho" title="Arrumar o desenho" onClick={() => { guardar(); const g = arrumar(grafo), p = new Map(g.nos.map((n) => [n.id, n])); setNos((l) => l.map((n) => ({ ...n, position: { x: p.get(n.id)!.x, y: p.get(n.id)!.y } }))); setTimeout(() => rf.fitView({ padding: 0.25, maxZoom: 1, duration: 200 }), 50) }} className={controle}><AlignHorizontalDistributeCenter className="size-4" /></button></>}
            </div>
            {!leitura && <>
              <div className="absolute right-4 top-4 z-10 flex flex-col gap-1.5"><button type="button" aria-label="Acrescentar passo" title="Acrescentar passo (Tab)" onClick={() => setGaveta({})} className={controle}><Plus className="size-5" /></button><button type="button" aria-label="Acrescentar anotação" title="Acrescentar anotação" onClick={() => somar("nota", {})} className={controle}><StickyNote className="size-4" /></button></div>
              <div className="absolute bottom-16 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 sm:bottom-4">
                <button type="button" onClick={() => executar()} disabled={rodando || !temGatilho} className="flex h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-[#ff6d5a] px-4 text-[13.5px] font-semibold text-black shadow-xl hover:brightness-110 disabled:opacity-50">{rodando ? <Girando /> : <FlaskConical className="size-4" />}{rodando ? "Executando" : teste.simular ? "Testar automação" : "Executar de verdade"}</button>
                <button type="button" aria-label="Dados do teste" title="Dados do teste" onClick={() => setAjustes(true)} className={cn(controle, "size-10")}><SlidersHorizontal className="size-4" /></button>
                {exec && <button type="button" aria-label="Limpar o resultado" title="Limpar o resultado" onClick={() => setExec(null)} className={cn(controle, "size-10")}><X className="size-4" /></button>}
              </div>
            </>}
            {gaveta && <EscolherPasso key={temGatilho ? "p" : "g"} inicio={temGatilho || nos.length ? null : "gatilho"} onEscolher={(t) => somar(t, gaveta)} onClose={() => setGaveta(null)} />}
          </div>
        </div>
      </div>
      <input ref={arquivo} type="file" accept=".json,application/json" hidden onChange={(e) => abrirArquivo(e.target.files?.[0])} />
      {menu && <Flutua ancora={menu.r} onClose={() => setMenu(null)} rotulo="Opções" className="min-w-52">{menu.id ? (() => { const n = nos.find((x) => x.id === menu.id)!, f = (g: () => void) => () => { setMenu(null); g() }; return n ? <>
        <ItemMenu icone={Pencil} onClick={f(() => setAberto(n.id))}>Abrir</ItemMenu><ItemMenu icone={Play} onClick={f(() => executar(n.id))}>Executar até aqui</ItemMenu>
        <ItemMenu icone={Power} onClick={f(() => mudar(n.id, { desligado: !n.data.no.desligado || undefined }))}>{n.data.no.desligado ? "Ligar" : "Desligar"}</ItemMenu>
        <ItemMenu icone={Copy} onClick={f(() => colar({ v: 2, nos: [{ ...n.data.no, x: n.position.x, y: n.position.y }], ligacoes: [] }, true))}>Duplicar</ItemMenu><ItemMenu icone={Trash2} perigo onClick={f(() => apagar(n.id))}>Apagar</ItemMenu>
      </> : null })() : <>
        <span className="sm:hidden"><ItemMenu icone={Play} onClick={() => { setMenu(null); setAba(leitura ? "editor" : "execucoes"); setExec(null) }}>{leitura ? "Editor" : "Execuções"}</ItemMenu></span>
        <ItemMenu icone={Copy} onClick={async () => { setMenu(null); const r = await authFetch("/api/automations", { method: "POST", body: JSON.stringify({ name: `${auto.name} (cópia)`, grafo }) }).catch(() => null); if (r?.ok) router.push(`/automacoes/${(await r.json()).automation.id}`); else toast.error("Não foi possível duplicar.") }}>Duplicar automação</ItemMenu>
        <ItemMenu icone={Download} onClick={() => { setMenu(null); baixar(`${auto.name.replace(/[^\p{L}\p{N} -]/gu, "") || "automacao"}.json`, new Blob([paraArquivo(auto.name, grafo)], { type: "application/json" })) }}>Baixar em arquivo</ItemMenu>
        {!leitura && <ItemMenu icone={Upload} onClick={() => { setMenu(null); arquivo.current?.click() }}>Importar arquivo (daqui ou do n8n)</ItemMenu>}
        <ItemMenu icone={Trash2} perigo onClick={async () => { setMenu(null); if (!confirm("Excluir esta automação e o histórico dela?")) return; const r = await authFetch(`/api/automations?id=${auto.id}`, { method: "DELETE" }).catch(() => null); if (r?.ok) router.push("/automacoes"); else toast.error("Não foi possível excluir.") }}>Excluir</ItemMenu>
      </>}</Flutua>}
      {noAberto && noAberto.tipo !== "nota" && <JanelaNo key={noAberto.id} no={noAberto} grafo={grafo} exec={exec} listas={listas} endereco={auto.enderecos?.[noAberto.id]} rodando={rodando} leitura={leitura} onMudar={(m) => mudar(noAberto.id, m)} onExecutar={() => executar(noAberto.id)} onClose={() => { ultimaMuda.current = ""; setAberto(null) }} />}
      {ajustes && <Janela titulo="Dados do teste" onClose={() => setAjustes(false)}>
        <div className="space-y-5">
          <div className="flex items-start justify-between gap-4"><div><span className="block text-sm font-medium">Só simular</span><span className="text-[12px] text-muted-foreground">Ligado, nenhuma mensagem sai e nenhum contato muda. Chamadas a outros sistemas e a IA rodam de verdade.</span></div><Chave ligada={teste.simular} rotulo="Só simular" onChange={(simular) => setTeste((t) => ({ ...t, simular }))} /></div>
          {querTexto && <label className="block"><Rotulo>Mensagem recebida no teste</Rotulo><input className={campo} value={teste.texto} maxLength={500} onChange={(e) => setTeste((t) => ({ ...t, texto: e.target.value }))} /></label>}
          {querCorpo && <label className="block"><Rotulo>Corpo que o webhook recebe</Rotulo><textarea rows={5} spellCheck={false} className={cn(campo, "font-mono")} value={teste.corpo} onChange={(e) => setTeste((t) => ({ ...t, corpo: e.target.value }))} /></label>}
          <div><Rotulo>Contato do teste</Rotulo>{teste.contato ? <p className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-sm">{nomeDe(teste.contato)}<button type="button" onClick={() => setTeste((t) => ({ ...t, contato: null }))} className="text-[13px] text-muted-foreground underline">Trocar</button></p> : <EscolherContato onEscolher={(contato) => setTeste((t) => ({ ...t, contato }))} />}</div>
        </div>
      </Janela>}
    </MesaCtx.Provider>
  )
}
