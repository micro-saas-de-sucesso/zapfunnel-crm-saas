"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { KanbanSquare, Search, UserCog, X } from "lucide-react"
import { authFetch, useAuth } from "@/contexts/auth-context"
import { Foto } from "@/components/crm/foto"
import { Girando, Icone } from "@/components/ui/bento"
import { etapa } from "@/hooks/use-dash"
import { usePlan } from "@/hooks/use-plan"
import { contatoDe, reais, telefone, nomeDe } from "@/lib/formato"
import { cn } from "@/lib/utils"
import { ADMIN, PAINEL } from "./menus"

type Achado = { id: string; grupo: string; nome: string; nota: string; href: string; icone: React.ReactNode }
const simples = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()

const ABRIR = "zf:busca"
/** Botão de busca: campo na barra do lado (com texto) ou só a lupa. Abre a janela que está em <Busca />. */
export function BotaoBusca({ campo, className }: { campo?: boolean; className?: string }) {
  const [mac, setMac] = useState(false)
  useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform)), [])
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(ABRIR))} aria-label="Buscar leads e contatos" title={campo ? undefined : "Buscar"} className={cn("flex h-9 items-center rounded-lg text-[13px] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", campo ? "w-full bg-white/12 hover:bg-white/16" : "w-10 justify-center hover:bg-white/10", className)}>
      <span className="grid w-10 shrink-0 place-items-center"><Search className="size-4" /></span>{campo && <><span className="flex-1 truncate text-left">Buscar</span><kbd className="pr-3 text-[11px]">{mac ? "⌘K" : "Ctrl K"}</kbd></>}
    </button>
  )
}
/** A janela de busca, uma por tela. Atalho: Ctrl K ou Command K. */
export function Busca() {
  const [aberta, setAberta] = useState(false)
  useEffect(() => {
    const abrir = () => setAberta(true)
    window.addEventListener(ABRIR, abrir)
    const f = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setAberta((v) => !v) } }
    document.addEventListener("keydown", f)
    return () => { document.removeEventListener("keydown", f); window.removeEventListener(ABRIR, abrir) }
  }, [])
  return aberta ? <Janela onClose={() => setAberta(false)} /> : null
}

function Janela({ onClose }: { onClose: () => void }) {
  const router = useRouter(), { isAdmin } = useAuth(), { can } = usePlan()
  const [q, setQ] = useState(""), [vindo, setVindo] = useState<Achado[]>([]), [buscando, setBuscando] = useState(false), [erro, setErro] = useState(false), [i, setI] = useState(0)
  const ref = useRef<HTMLDialogElement>(null), lista = useRef<HTMLDivElement>(null), termo = q.trim()
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal() }, [])

  const telas = useMemo<Achado[]>(() => {
    const s = simples(termo)
    return [...PAINEL, ...(isAdmin ? ADMIN : [])].flatMap((g) => g.itens.map((x) => ({ ...x, adm: x.href.startsWith("/admin") })))
      .filter((x) => !x.feature || can(x.feature)).filter((x) => !s || simples(`${x.label} ${x.palavras || ""} ${x.adm ? "admin" : ""}`).includes(s)).slice(0, s ? 6 : 8)
      .map((x) => ({ id: x.href, grupo: "Telas", nome: x.label, nota: x.adm ? "administração" : "", href: x.href, icone: <Icone de={x.icon} /> }))
  }, [termo, isAdmin, can])

  useEffect(() => {
    setI(0); setErro(false)
    if (termo.length < 2) { setVindo([]); setBuscando(false); return }
    let vivo = true
    setBuscando(true)
    const t = setTimeout(async () => {
      const r = await authFetch(`/api/busca?q=${encodeURIComponent(termo)}`).catch(() => null), d = r?.ok ? await r.json().catch(() => null) : null
      if (!vivo) return
      setBuscando(false); setErro(!d)
      setVindo(!d ? [] : [
        ...d.leads.map((l: any) => ({ id: `l${l.id}`, grupo: "Leads", nome: l.name, nota: `${etapa(l.stage).nome}${l.value ? `, ${reais(l.value)}` : ""}`, href: `/funil?lead=${l.id}`, icone: l.contact ? <Foto id={l.contact.id} nome={l.name} url={l.contact.avatar_url} tamanho={36} /> : <Icone de={KanbanSquare} tom="verde" /> })),
        ...d.contatos.map((c: any) => ({ id: `c${c.id}`, grupo: "Contatos", nome: nomeDe(c), nota: contatoDe(c), href: `/inbox?contato=${c.id}`, icone: <Foto id={c.id} nome={c.name} url={c.avatar_url} tamanho={36} /> })),
        ...(d.contas || []).map((c: any) => ({ id: `u${c.id}`, grupo: "Contas de clientes", nome: c.full_name || c.email, nota: c.email, href: `/admin/usuarios?q=${encodeURIComponent(c.email)}`, icone: <Icone de={UserCog} tom="lilas" /> })),
      ])
    }, 220)
    return () => { vivo = false; clearTimeout(t) }
  }, [termo])

  const itens = [...vindo, ...telas]
  function ir(x?: Achado) { if (x) { onClose(); router.push(x.href) } }
  function tecla(e: React.KeyboardEvent) {
    if (!itens.length) return
    const n = e.key === "ArrowDown" ? (i + 1) % itens.length : e.key === "ArrowUp" ? (i - 1 + itens.length) % itens.length : -1
    if (n >= 0) { e.preventDefault(); setI(n); lista.current?.querySelectorAll("[role=option]")[n]?.scrollIntoView({ block: "nearest" }) }
    if (e.key === "Enter") { e.preventDefault(); ir(itens[i]) }
  }
  return (
    <dialog ref={ref} aria-label="Buscar" onCancel={(e) => { e.preventDefault(); onClose() }} onMouseDown={(e) => { if (e.target === ref.current) onClose() }}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden border-0 border-border bg-card p-0 text-foreground backdrop:bg-black/60 sm:mx-auto sm:mt-[12vh] sm:h-auto sm:max-h-[70vh] sm:max-w-xl sm:rounded-2xl sm:border">
      <div className="flex h-full max-h-[inherit] flex-col">
        <div className="flex items-center gap-3 border-b border-border px-5 py-3">
          {buscando ? <Girando className="text-muted-foreground" /> : <Search className="size-4 shrink-0 text-muted-foreground" />}
          <input autoFocus type="text" enterKeyHint="search" role="combobox" aria-expanded aria-controls="busca-lista" aria-label="Buscar leads, contatos e telas" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={tecla} placeholder="Nome, telefone ou tela" className="h-9 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm" />
          <button onClick={onClose} aria-label="Fechar a busca" className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-4" /></button>
        </div>
        <div ref={lista} id="busca-lista" role="listbox" className="min-h-0 flex-1 overflow-y-auto p-2">
          {itens.map((x, n) => (
            <div key={x.id}>
              {x.grupo !== itens[n - 1]?.grupo && <p className="px-3 pb-1 pt-3 text-[11px] font-medium text-muted-foreground">{x.grupo}</p>}
              <button role="option" aria-selected={n === i} tabIndex={-1} onMouseMove={() => setI(n)} onClick={() => ir(x)} className={cn("flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left", n === i && "bg-muted")}>
                {x.icone}<span className="min-w-0"><span className="block truncate text-[13px] font-medium">{x.nome}</span>{x.nota && <span className="block truncate text-[11px] text-muted-foreground">{x.nota}</span>}</span>
              </button>
            </div>
          ))}
          {!buscando && !itens.length && <p className="px-4 py-10 text-center text-sm text-muted-foreground">{erro ? "Sem conexão com o servidor. Tente de novo." : `Nada encontrado para “${termo}”.`}</p>}
        </div>
      </div>
    </dialog>
  )
}
