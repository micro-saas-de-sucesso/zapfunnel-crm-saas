"use client"

// Quadro do funil. Pega com o mouse na hora, com o dedo depois de segurar um instante, e com o
// teclado por espaço e setas. Sem biblioteca de arrastar: eventos de ponteiro e molas do motion.
import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { AnimatePresence, LayoutGroup, motion, useMotionValue, useReducedMotion } from "motion/react"
import { CalendarDays, Download, MoreHorizontal, Plus, Search, Tag } from "lucide-react"
import { toast } from "sonner"
import { authFetch } from "@/contexts/auth-context"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Delta, Falhou, Numero, Risco } from "@/components/ui/bento"
import { Barra, botaoIcone, Escolher, Faixa, FaixaVazia, useDias } from "./topo"
import { ETAPAS } from "@/hooks/use-dash"
import { baixarCsv, reais, telefone } from "@/lib/formato"
import { cn } from "@/lib/utils"
import { Foto } from "./foto"
import { JanelaLead, type Lead } from "./janela-lead"

const LIFT = { type: "spring", stiffness: 520, damping: 34, mass: 0.7 } as const, FLOW = { type: "spring", stiffness: 420, damping: 36, mass: 0.9 } as const
const SQ = "[corner-shape:squircle]", GAP = 8, POR_VEZ = 40
type Slot = { col: string; index: number }
type Arraste = { id: string; de: string; w: number; h: number; dx: number; dy: number }
const simples = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), nomeDe = (id: string) => ETAPAS.find((e) => e.id === id)?.nome || id
const dias = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400000), parado = (l: Lead) => (["ganho", "perdido"].includes(l.stage) ? 0 : dias(l.updated_at))

export function KanbanBoard() {
  const router = useRouter(), params = useSearchParams(), calmo = !!useReducedMotion()
  const [leads, setLeads] = React.useState<Lead[] | null>(null), [erro, setErro] = React.useState(false), [q, setQ] = React.useState(""), [tag, setTag] = React.useState(""), [aberto, setAberto] = React.useState<Partial<Lead> | null>(null), [mostra, setMostra] = React.useState<Record<string, number>>({})
  const [drag, setDrag] = React.useState<Arraste | null>(null), [slot, setSlot] = React.useState<Slot | null>(null), [pego, setPego] = React.useState<string | null>(null), [aviso, setAviso] = React.useState("")
  const dragRef = React.useRef<Arraste | null>(null), slotRef = React.useRef<Slot | null>(null), trilho = React.useRef<HTMLDivElement>(null), colunas = React.useRef(new Map<string, HTMLElement>()), listas = React.useRef(new Map<string, HTMLElement>()), meios = React.useRef(new Map<string, number[]>()), cartoes = React.useRef(new Map<string, HTMLElement>())
  const origem = React.useRef<Lead[] | null>(null), pressao = React.useRef<{ t: ReturnType<typeof setTimeout> | null; x: number; y: number; ev: { id: string; el: HTMLElement; col: string; i: number; toque: boolean } } | null>(null), soltou = React.useRef(0), ponto = React.useRef({ x: 0, y: 0 }), x = useMotionValue(0), y = useMotionValue(0)

  const carregar = React.useCallback(async () => {
    const r = await authFetch("/api/leads").catch(() => null)
    if (r?.ok) { setLeads((await r.json()).leads || []); setErro(false) } else setErro(true)
  }, [])
  React.useEffect(() => { carregar(); window.addEventListener("zf:leads", carregar); return () => window.removeEventListener("zf:leads", carregar) }, [carregar])

  const cols = React.useMemo(() => {
    const s = simples(q.trim()), n = q.replace(/\D/g, ""), acha = (l: Lead) => (!tag || !!l.contact?.tags?.includes(tag)) && (!s || simples(`${l.name} ${l.note || ""} ${(l.contact?.tags || []).join(" ")}`).includes(s) || (n.length > 2 && (l.phone || "").includes(n)))
    return ETAPAS.map((e) => ({ ...e, itens: (leads || []).filter((l) => l.stage === e.id && acha(l)) }))
  }, [leads, q, tag])
  const tags = React.useMemo(() => [...new Set((leads || []).flatMap((l) => l.contact?.tags || []))].sort(), [leads])
  const ganhos = React.useMemo(() => leads && leads.filter((l) => l.stage === "ganho"), [leads]), perdidos = React.useMemo(() => leads && leads.filter((l) => l.stage === "perdido"), [leads])
  const vendido = useDias(ganhos, (l) => l.updated_at, (l) => l.value), fechou = useDias(ganhos, (l) => l.updated_at), perdeu = useDias(perdidos, (l) => l.updated_at), entrou = useDias(leads, (l) => l.created_at)
  const visiveis = (c: (typeof cols)[number]) => c.itens.slice(0, mostra[c.id] || POR_VEZ)

  // endereço com ?lead=, ?novo= ou ?stage=
  const pronto = !!leads, qual = params.get("lead"), novo = params.get("novo"), etapaPedida = params.get("stage")
  React.useEffect(() => {
    if (!pronto) return
    if (novo) { setAberto({ stage: "novo" }); router.replace("/funil") }
    else if (qual) { const l = leads!.find((v) => v.id === qual); if (l) setAberto(l); else toast.error("Lead não encontrado."); router.replace("/funil") }
    else if (etapaPedida) colunas.current.get(etapaPedida)?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" })
  }, [pronto, novo, qual, etapaPedida]) // eslint-disable-line react-hooks/exhaustive-deps

  const local = (ls: Lead[], id: string, para: Slot): { ls: Lead[]; antes: string | null } => {
    const l = ls.find((v) => v.id === id)!, resto = ls.filter((v) => v.id !== id), col = cols.find((c) => c.id === para.col)!.itens.filter((v) => v.id !== id), antes = col[para.index]?.id || null
    const i = antes ? resto.findIndex((v) => v.id === antes) : resto.length
    return { ls: [...resto.slice(0, i), { ...l, stage: para.col, updated_at: l.stage === para.col ? l.updated_at : new Date().toISOString() }, ...resto.slice(i)], antes }
  }
  async function gravar(id: string, col: string, antes: string | null, volta: Lead[]) {
    const r = await authFetch("/api/leads", { method: "PATCH", body: JSON.stringify({ id, stage: col, antes_de: antes }) }).catch(() => null)
    if (!r?.ok) { setLeads(volta); toast.error("Não foi possível mover o lead.") }
  }

  /* ---------- arrastar ---------- */
  const fotografar = (fora: string) => {
    meios.current.clear()
    for (const c of cols) {
      let topo = 0
      meios.current.set(c.id, visiveis(c).filter((l) => l.id !== fora).map((l) => { const h = cartoes.current.get(l.id)?.offsetHeight || 96, m = topo + h / 2; topo += h + GAP; return m }))
    }
  }
  const onde = (cx: number, cy: number): Slot | null => {
    let melhor = "", dist = Infinity
    colunas.current.forEach((el, id) => { const r = el.getBoundingClientRect(), d = cx >= r.left && cx <= r.right ? -1 : Math.abs(cx - (r.left + r.width / 2)); if (d < dist) { dist = d; melhor = id } })
    const lista = listas.current.get(melhor)
    if (!lista) return null
    const topo = lista.getBoundingClientRect().top, ms = meios.current.get(melhor) || [], i = ms.findIndex((m) => cy < topo + m)
    return { col: melhor, index: i < 0 ? ms.length : i }
  }
  const erguer = (ev: { id: string; el: HTMLElement; col: string; i: number }, cx: number, cy: number) => {
    const r = ev.el.getBoundingClientRect(), d = { id: ev.id, de: ev.col, w: r.width, h: r.height, dx: cx - r.left, dy: cy - r.top }
    x.set(r.left); y.set(r.top); ponto.current = { x: cx, y: cy }; fotografar(ev.id)
    dragRef.current = d; slotRef.current = { col: ev.col, index: ev.i }
    setDrag(d); setSlot(slotRef.current); setPego(null)
  }
  const acabou = React.useRef<(vale: boolean) => void>(() => {})
  acabou.current = (vale) => {
    const d = dragRef.current, s = slotRef.current
    dragRef.current = null; slotRef.current = null; soltou.current = Date.now(); setDrag(null); setSlot(null)
    if (!vale || !d || !s || !leads) return
    const eu = cols.find((c) => c.id === d.de)!.itens.findIndex((l) => l.id === d.id)
    if (s.col === d.de && s.index === eu) return
    const n = local(leads, d.id, s)
    setLeads(n.ls); gravar(d.id, s.col, n.antes, leads)
  }
  const refs = React.useRef({ erguer, onde }); refs.current = { erguer, onde }

  React.useEffect(() => {
    const largar = () => { if (pressao.current?.t) clearTimeout(pressao.current.t); pressao.current = null }
    const mover = (e: PointerEvent) => {
      const p = pressao.current
      if (p && !dragRef.current) {
        const andou = Math.hypot(e.clientX - p.x, e.clientY - p.y)
        if (p.ev.toque) { if (andou > 8) largar(); return } // o dedo está rolando a tela
        if (andou < 5) return
        refs.current.erguer(p.ev, p.x, p.y); pressao.current = null
      }
      const d = dragRef.current
      if (!d) return
      ponto.current = { x: e.clientX, y: e.clientY }; x.set(e.clientX - d.dx); y.set(e.clientY - d.dy)
      const n = refs.current.onde(e.clientX, e.clientY), a = slotRef.current
      if (n && (n.col !== a?.col || n.index !== a?.index)) { slotRef.current = n; setSlot(n) }
    }
    const fim = () => { largar(); if (dragRef.current) acabou.current(true) }, cancela = () => { largar(); if (dragRef.current) acabou.current(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && dragRef.current) cancela() }
    // com o cartão no dedo, a tela não rola
    const trava = (e: TouchEvent) => { if (dragRef.current) e.preventDefault() }
    window.addEventListener("pointermove", mover); window.addEventListener("pointerup", fim); window.addEventListener("pointercancel", cancela); window.addEventListener("keydown", esc); document.addEventListener("touchmove", trava, { passive: false })
    return () => { window.removeEventListener("pointermove", mover); window.removeEventListener("pointerup", fim); window.removeEventListener("pointercancel", cancela); window.removeEventListener("keydown", esc); document.removeEventListener("touchmove", trava); largar() }
  }, [x, y])
  // perto da beirada, o quadro (ou a coluna) anda sozinho
  React.useEffect(() => {
    if (!drag) return
    let raf = 0
    const passo = () => {
      const t = trilho.current, { x: cx, y: cy } = ponto.current, r = t?.getBoundingClientRect()
      if (t && r) t.scrollLeft += cx < r.left + 72 ? -14 : cx > r.right - 72 ? 14 : 0
      const rolo = slotRef.current && listas.current.get(slotRef.current.col)?.parentElement, b = rolo?.getBoundingClientRect()
      if (rolo && b) { const v = cy < b.top + 40 ? -9 : cy > b.bottom - 40 ? 9 : 0; if (v) { rolo.scrollTop += v; const n = refs.current.onde(cx, cy); if (n && n.index !== slotRef.current?.index) { slotRef.current = n; setSlot(n) } } }
      raf = requestAnimationFrame(passo)
    }
    raf = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(raf)
  }, [drag])

  const apertou = (e: React.PointerEvent, l: Lead, col: string, i: number) => {
    if (e.button !== 0 || dragRef.current || (e.target as HTMLElement).closest("a")) return
    const ev = { id: l.id, el: e.currentTarget as HTMLElement, col, i, toque: e.pointerType !== "mouse" }, cx = e.clientX, cy = e.clientY
    pressao.current = { x: cx, y: cy, ev, t: ev.toque ? setTimeout(() => { if (!pressao.current) return; pressao.current = null; navigator.vibrate?.(12); refs.current.erguer(ev, cx, cy) }, 260) : null }
  }

  /* ---------- teclado ---------- */
  const tecla = (e: React.KeyboardEvent, l: Lead, col: string, i: number) => {
    if (e.target !== e.currentTarget) return
    if (e.key === "Enter" && pego !== l.id) { e.preventDefault(); return setAberto(l) }
    if (e.key === " " || (e.key === "Enter" && pego === l.id)) {
      e.preventDefault()
      if (pego !== l.id) { origem.current = leads; setPego(l.id); return setAviso(`${l.name} na mão. Use as setas para mover, espaço para soltar e Esc para desistir.`) }
      setPego(null); setAviso(`${l.name} solto em ${nomeDe(col)}, posição ${i + 1}.`)
      if (origem.current && origem.current !== leads) gravar(l.id, col, cols.find((c) => c.id === col)!.itens[i + 1]?.id || null, origem.current)
      return
    }
    if (pego !== l.id) return
    if (e.key === "Escape") { e.preventDefault(); if (origem.current) setLeads(origem.current); setPego(null); return setAviso(`${l.name} voltou para onde estava.`) }
    const c = cols.findIndex((v) => v.id === col), alvo = { ArrowUp: { col, index: Math.max(0, i - 1) }, ArrowDown: { col, index: Math.min(cols[c].itens.length - 1, i + 1) }, ArrowLeft: c > 0 && { col: cols[c - 1].id as string, index: Math.min(i, cols[c - 1].itens.length) }, ArrowRight: c < cols.length - 1 && { col: cols[c + 1].id as string, index: Math.min(i, cols[c + 1].itens.length) } }[e.key]
    if (!alvo || !leads) return
    e.preventDefault(); setLeads(local(leads, l.id, alvo).ls); setAviso(`${l.name} em ${nomeDe(alvo.col)}, posição ${alvo.index + 1}.`)
    requestAnimationFrame(() => requestAnimationFrame(() => { const el = cartoes.current.get(l.id); el?.focus({ preventScroll: true }); el?.scrollIntoView({ block: "nearest", inline: "nearest" }) }))
  }

  if (erro && !leads) return <div className="grid h-full place-items-center"><Falhou onTentar={carregar} /></div>
  if (!leads) return <div className="px-4 md:px-5"><FaixaVazia /></div>
  const fechados = fechou.agora + perdeu.agora, antesFechados = fechou.antes + perdeu.antes, conv = fechados ? Math.round((fechou.agora / fechados) * 100) : null, convAntes = antesFechados ? Math.round((fechou.antes / antesFechados) * 100) : null
  const abertos = leads.filter((l) => !["ganho", "perdido"].includes(l.stage)), naMao = drag && leads.find((l) => l.id === drag.id)
  const planilha = (ls: Lead[], nome: string) => baixarCsv(`${nome}-${new Date().toISOString().slice(0, 10)}.csv`, [["Nome", "Telefone", "Etapa", "Valor (R$)", "Anotações", "Criado em"], ...ls.map((l) => [l.name, l.phone, nomeDe(l.stage), (l.value / 100).toFixed(2).replace(".", ","), l.note, new Date(l.created_at).toLocaleDateString("pt-BR")])])

  return (
    <div className="flex h-full select-none flex-col">
      <div className="shrink-0 space-y-3 px-4 pb-3 md:px-5">
        <Barra fim={<><label className="relative min-w-0 flex-1 sm:w-60"><Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filtrar o funil" placeholder="Nome, telefone ou etiqueta" className="h-8 w-full rounded-full border border-border bg-card pl-10 pr-3 text-base outline-none focus:border-primary sm:text-[13px]" /></label><button onClick={() => planilha(leads, "funil")} disabled={!leads.length} aria-label="Baixar planilha" title="Baixar planilha" className={botaoIcone}><Download className="size-4" /></button></>}>
          {tags.length > 0 && <Escolher icone={Tag} rotulo="Etiqueta" valor={tag} onMudar={setTag} opcoes={[{ id: "", nome: "Todas as etiquetas" }, ...tags.map((t) => ({ id: t, nome: t }))]} />}
        </Barra>
        <Faixa className="max-sm:[&>*:nth-child(n+3)]:hidden [@media(max-height:620px)]:hidden">
          <Numero rotulo="Em aberto" valor={reais(abertos.reduce((s, l) => s + l.value, 0))} nota={`${abertos.length} ${abertos.length === 1 ? "lead" : "leads"}, ${abertos.filter((l) => parado(l) >= 7).length} parados há 7 dias ou mais`} dica="Soma dos leads que ainda não foram ganhos nem perdidos." />
          <Numero rotulo="Ganho em 30 dias" valor={reais(vendido.agora)} delta={<Delta agora={vendido.agora} antes={vendido.antes} />} serie={vendido.serie} dica="Leads que foram para Ganho nos últimos 30 dias, comparados com os 30 dias anteriores." />
          <Numero rotulo="Conversão em 30 dias" valor={conv === null ? <Risco /> : `${conv}%`} delta={conv !== null && <Delta agora={conv} antes={convAntes} />} nota={conv === null ? undefined : `${fechou.agora} de ${fechados} encerrados`} dica="Dos leads encerrados nos últimos 30 dias, quantos foram ganhos." />
          <Numero rotulo="Leads novos em 30 dias" valor={entrou.agora.toLocaleString("pt-BR")} delta={<Delta agora={entrou.agora} antes={entrou.antes} />} serie={entrou.serie} dica="Leads criados nos últimos 30 dias, por quem escreveu ou por você." />
        </Faixa>
      </div>

      <Trilho trilho={trilho} rotulo="Funil de vendas">
        <LayoutGroup>
          {cols.map((c) => {
            const alvo = !!drag && slot?.col === c.id, na = visiveis(c).filter((l) => l.id !== drag?.id), total = c.itens.reduce((s, l) => s + l.value, 0), n = c.itens.length - (drag?.de === c.id ? 1 : 0) + (alvo ? 1 : 0)
            return (
              <section key={c.id} aria-label={c.nome} ref={(el) => { if (el) colunas.current.set(c.id, el); else colunas.current.delete(c.id) }} className={cn("flex max-h-full w-[286px] shrink-0 flex-col rounded-[16px] p-3 transition-colors duration-200", alvo ? "bg-foreground/[0.08]" : "bg-foreground/[0.04]", SQ)}>
                <div className="flex items-center gap-2 px-1">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: c.cor }} /><h2 className="truncate text-[13px] font-medium">{c.nome}</h2>
                  <motion.span key={n} initial={calmo ? false : { y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={FLOW} className={cn("grid h-[18px] min-w-[18px] place-items-center rounded-[6px] bg-foreground/[0.09] px-1 text-[11px] font-medium tabular-nums text-muted-foreground", SQ)}>{n}</motion.span>
                  {total > 0 && <span className="ml-auto truncate font-mono text-[11px] text-muted-foreground">{reais(total)}</span>}
                  <DropdownMenu>
                    <DropdownMenuTrigger aria-label={`Opções de ${c.nome}`} className={cn("grid size-6 place-items-center rounded-[7px] text-muted-foreground hover:bg-foreground/10 hover:text-foreground pointer-coarse:size-8", !total && "ml-auto")}><MoreHorizontal className="size-3.5" /></DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-52 rounded-2xl p-1.5"><DropdownMenuItem onClick={() => setAberto({ stage: c.id })} className="gap-2 rounded-xl py-2"><Plus className="size-4" /> Novo lead aqui</DropdownMenuItem><DropdownMenuItem disabled={!c.itens.length} onClick={() => planilha(c.itens, `funil-${c.id}`)} className="gap-2 rounded-xl py-2"><Download className="size-4" /> Baixar esta etapa</DropdownMenuItem></DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <div className="mt-3 min-h-0 flex-1 overflow-y-auto overflow-x-hidden rounded-[12px] [scrollbar-width:none]">
                  <div ref={(el) => { if (el) listas.current.set(c.id, el); else listas.current.delete(c.id) }} className="flex min-h-10 flex-col gap-2 pt-px">
                    {na.map((l, i) => (
                      <React.Fragment key={l.id}>
                        {alvo && slot!.index === i && <Vaga h={drag!.h} calmo={calmo} />}
                        <motion.div layout={calmo ? false : "position"} transition={calmo ? { duration: 0 } : FLOW} whileHover={calmo || drag ? undefined : { y: -1 }} ref={(el) => { if (el) cartoes.current.set(l.id, el); else cartoes.current.delete(l.id) }}
                          tabIndex={0} role="button" aria-roledescription="cartão que pode ser movido" aria-label={`${l.name}. Enter abre, espaço pega para mover.`} data-lead={l.id}
                          onPointerDown={(e) => apertou(e, l, c.id, i)} onKeyDown={(e) => tecla(e, l, c.id, i)} onContextMenu={(e) => { if (pressao.current || dragRef.current) e.preventDefault() }} onClick={() => { if (Date.now() - soltou.current > 250) setAberto(l) }}
                          className={cn("cursor-grab rounded-[12px] [-webkit-touch-callout:none] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-foreground/40 active:cursor-grabbing", pego === l.id && "ring-2 ring-inset ring-primary", SQ)}>
                          <Cartao l={l} />
                        </motion.div>
                      </React.Fragment>
                    ))}
                    {alvo && slot!.index >= na.length && <Vaga h={drag!.h} calmo={calmo} />}
                    {!na.length && !alvo && <p className="grid h-16 place-items-center text-[12px] text-muted-foreground/70">{q ? "Nada com esse filtro" : "Vazio"}</p>}
                  </div>
                  {c.itens.length > visiveis(c).length && <button onClick={() => setMostra((m) => ({ ...m, [c.id]: (m[c.id] || POR_VEZ) + POR_VEZ }))} className="mt-2 w-full rounded-[10px] py-2 text-[12px] text-muted-foreground hover:bg-foreground/[0.06]">Mostrar mais {Math.min(POR_VEZ, c.itens.length - visiveis(c).length)}</button>}
                </div>
                <button type="button" onClick={() => setAberto({ stage: c.id })} className={cn("mt-2 flex w-full items-center gap-1.5 rounded-[10px] px-2 py-2 text-[12.5px] font-medium text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground", SQ)}><Plus aria-hidden className="size-3.5" /> Novo lead</button>
              </section>
            )
          })}
        </LayoutGroup>
      </Trilho>

      <AnimatePresence>
        {drag && naMao && <motion.div style={{ x, y, width: drag.w }} initial={{ scale: 1, rotate: 0 }} animate={{ scale: calmo ? 1 : 1.03, rotate: calmo ? 0 : 1.6 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={LIFT} className="pointer-events-none fixed left-0 top-0 z-50 origin-top-left"><Cartao l={naMao} solto /></motion.div>}
      </AnimatePresence>
      <p className="sr-only" role="status" aria-live="polite">{aviso}</p>
      {aberto && <JanelaLead lead={aberto} onClose={() => setAberto(null)} />}
    </div>
  )
}

const Vaga = ({ h, calmo }: { h: number; calmo: boolean }) => <motion.div layout={!calmo} initial={calmo ? false : { opacity: 0, scaleY: 0.7 }} animate={{ opacity: 1, scaleY: 1 }} transition={FLOW} style={{ height: h }} className={cn("shrink-0 origin-top rounded-[12px] border border-dashed border-foreground/20 bg-foreground/[0.03]", SQ)} />

const Cartao = React.memo(function Cartao({ l, solto }: { l: Lead; solto?: boolean }) {
  const d = parado(l), etiquetas = l.contact?.tags || [], chip = cn("inline-flex h-[22px] max-w-full items-center gap-1 rounded-[7px] px-1.5 text-[11px]", SQ)
  return (
    <div className={cn("rounded-[12px] border border-foreground/[0.08] bg-card p-3", solto ? "shadow-[0_16px_32px_-12px_rgb(0_0_0/0.35)]" : "shadow-[0_1px_2px_rgb(0_0_0/0.12)]", SQ)}>
      {(d >= 7 || etiquetas.length > 0) && <div className="mb-2.5 flex flex-wrap items-center gap-1.5">{d >= 7 && <span className={cn(chip, "bg-amber-400/15 font-medium text-amber-300")}>Parado há {d} dias</span>}{etiquetas.slice(0, 2).map((t) => <span key={t} className={cn(chip, "bg-foreground/[0.07] text-muted-foreground")}><span className="truncate">{t}</span></span>)}{etiquetas.length > 2 && <span className="text-[11px] text-muted-foreground">+{etiquetas.length - 2}</span>}</div>}
      <p className="line-clamp-2 text-[14px] font-medium leading-snug [overflow-wrap:anywhere]">{l.name}</p>
      {(l.note || l.phone) && <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-muted-foreground">{l.note || telefone(l.phone)}</p>}
      <div className="mt-3 h-px bg-foreground/[0.08]" />
      <div className="mt-2.5 flex items-center justify-between gap-2"><span className="flex min-w-0 items-center gap-2.5 text-[11.5px] text-muted-foreground"><span className="inline-flex shrink-0 items-center gap-1 tabular-nums"><CalendarDays aria-hidden className="size-3" />{new Date(l.created_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</span>{l.value > 0 && <span className="truncate font-mono font-semibold text-foreground">{reais(l.value)}</span>}</span><Foto id={l.contact?.id} nome={l.name} url={l.contact ? l.contact.avatar_url : ""} tamanho={22} /></div>
    </div>
  )
})

/** Faixa que rola de lado, com as beiradas esmaecidas e uma barra própria, sempre visível. */
function Trilho({ trilho, rotulo, children }: { trilho: React.RefObject<HTMLDivElement | null>; rotulo: string; children: React.ReactNode }) {
  const barra = React.useRef<HTMLDivElement>(null), [g, setG] = React.useState({ parte: 1, de: 0 }), [segura, setSegura] = React.useState(false)
  React.useEffect(() => {
    const el = trilho.current
    if (!el) return
    const ler = () => { const max = el.scrollWidth - el.clientWidth; setG({ parte: el.clientWidth / el.scrollWidth, de: max > 0 ? el.scrollLeft / max : 0 }) }, o = new ResizeObserver(ler)
    ler(); el.addEventListener("scroll", ler, { passive: true }); o.observe(el)
    return () => { el.removeEventListener("scroll", ler); o.disconnect() }
  }, [trilho])
  const ir = React.useCallback((cx: number) => { const r = barra.current?.getBoundingClientRect(), el = trilho.current; if (r && el) el.scrollLeft = Math.max(0, Math.min(1, (cx - r.left - (r.width * g.parte) / 2) / (r.width * (1 - g.parte)))) * (el.scrollWidth - el.clientWidth) }, [g.parte, trilho])
  React.useEffect(() => {
    if (!segura) return
    const m = (e: PointerEvent) => ir(e.clientX), u = () => setSegura(false)
    window.addEventListener("pointermove", m); window.addEventListener("pointerup", u)
    return () => { window.removeEventListener("pointermove", m); window.removeEventListener("pointerup", u) }
  }, [segura, ir])
  const mais = g.parte < 0.999, mascara = mais ? `linear-gradient(to right, transparent, #000 ${g.de > 0.01 ? 24 : 0}px, #000 calc(100% - ${g.de < 0.99 ? 24 : 0}px), transparent)` : undefined
  return (
    <>
      <div ref={trilho} role="group" aria-label={rotulo} style={{ maskImage: mascara, WebkitMaskImage: mascara }} className="flex min-h-0 flex-1 items-start gap-3 overflow-x-auto overflow-y-hidden px-4 [scrollbar-width:none] md:px-5">{children}</div>
      {mais && <div ref={barra} aria-hidden onPointerDown={(e) => { setSegura(true); ir(e.clientX) }} className="mx-4 my-3 h-[6px] shrink-0 cursor-pointer rounded-full bg-foreground/[0.07] md:mx-5"><div className={cn("h-full rounded-full transition-colors", segura ? "bg-foreground/50" : "bg-foreground/25 hover:bg-foreground/40")} style={{ width: `${g.parte * 100}%`, marginLeft: `${g.de * (100 - g.parte * 100)}%` }} /></div>}
    </>
  )
}
