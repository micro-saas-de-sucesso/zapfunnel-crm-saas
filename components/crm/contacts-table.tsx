"use client"

import { useEffect, useMemo, useRef, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { ArrowDownUp, Ban, Download, LayoutGrid, List, Loader2, MessageCircle, Pencil, Plus, Search, ShieldCheck, Tag, Trash2, Users } from "lucide-react"
import { toast } from "sonner"
import { authFetch } from "@/contexts/auth-context"
import { usePlan } from "@/hooks/use-plan"
import { cn } from "@/lib/utils"
import { LimitBanner } from "@/components/crm/plan-gate"
import { contatoDe, baixarCsv, telefone, nomeDe } from "@/lib/formato"
import { Delta, Numero, Pills, Selo } from "@/components/ui/bento"
import { Barra, botaoIcone, Escolher, Faixa, FaixaVazia, useDias } from "./topo"
import { dia } from "@/lib/datas"
import { Foto } from "./foto"
import { mandarJson } from "./janelas-conversa"
import { botao, botaoLeve, campo, Janela, Rotulo } from "./janela"

type Contact = { id: string; wa_id: string; name: string; phone: string | null; avatar_url: string | null; tags: string[] | null; notes: string | null; created_at: string; bloqueado?: boolean; conversations: { id: string; last_message_at: string; status: string }[] | null }
const LOTE = 60
type Quais = "todos" | "conversa" | "sem" | "foto" | "bloqueados"
type Ordem = "nome" | "recente" | "novo"
const ultimaDe = (c: Contact) => (c.conversations || []).map((x) => x.last_message_at || "").sort().at(-1) || ""
const semNome = (c: Contact) => !c.name || /^\+?[\d\s()-]+$/.test(c.name)
const simples = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()

export function ContactsTable() {
  const router = useRouter()
  const { leads } = usePlan()
  const [contacts, setContacts] = useState<Contact[]>([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState("")
  const [tag, setTag] = useState("")
  const [quais, setQuais] = useState<Quais>("todos"), [ordem, setOrdem] = useState<Ordem>("recente"), [modo, setModo] = useState<"grade" | "lista">("grade"), [ate, setAte] = useState(LOTE), [marcados, setMarcados] = useState<Set<string>>(new Set()), [etiqueta, setEtiqueta] = useState<string | null>(null), [indo, setIndo] = useState(false)
  const fim = useRef<HTMLDivElement>(null)
  const [aberto, setAberto] = useState<Partial<Contact> | null>(null)

  const load = useCallback(async () => {
    const r = await authFetch("/api/contacts").catch(() => null)
    if (r?.ok) setContacts((await r.json()).contacts || []); else toast.error("Não foi possível carregar os contatos.")
    setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])
  useEffect(() => { setModo(localStorage.getItem("zf-contatos") === "lista" ? "lista" : "grade") }, [])
  useEffect(() => { setAte(LOTE); setMarcados(new Set()) }, [q, tag, quais, ordem])

  const tags = useMemo(() => [...new Set(contacts.flatMap((c) => c.tags || []))].sort(), [contacts])
  const lista = useMemo(() => {
    const s = simples(q.trim()), n = q.replace(/\D/g, "")
    const cabe = (c: Contact) => quais === "conversa" ? !!c.conversations?.length : quais === "sem" ? !c.conversations?.length : quais === "foto" ? !!c.avatar_url : quais === "bloqueados" ? !!c.bloqueado : true
    return contacts.filter((c) => cabe(c) && (!tag || c.tags?.includes(tag)) && (!s || simples(c.name || "").includes(s) || (n.length > 2 && (c.phone || "").includes(n))))
      // quem só tem número vai para o fim da ordem por nome
      .sort((a, b) => ordem === "recente" ? ultimaDe(b).localeCompare(ultimaDe(a)) || Number(semNome(a)) - Number(semNome(b)) || (a.name || "").localeCompare(b.name || "", "pt-BR") : ordem === "novo" ? b.created_at.localeCompare(a.created_at) : Number(semNome(a)) - Number(semNome(b)) || (a.name || "").localeCompare(b.name || "", "pt-BR"))
  }, [contacts, q, tag, quais, ordem])
  const conta = useMemo(() => ({ conversa: contacts.filter((c) => c.conversations?.length).length, foto: contacts.filter((c) => c.avatar_url).length, bloqueados: contacts.filter((c) => c.bloqueado).length }), [contacts])
  const novos = useDias(loading ? null : contacts, (c) => c.created_at), falaram = useDias(loading ? null : contacts, (c) => ultimaDe(c) || null)
  // a lista cresce sozinha ao chegar perto do fim
  useEffect(() => {
    const el = fim.current
    if (!el || ate >= lista.length) return
    const o = new IntersectionObserver((e) => { if (e[0].isIntersecting) setAte((n) => n + LOTE) }, { rootMargin: "600px" })
    o.observe(el)
    return () => o.disconnect()
  }, [ate, lista.length, modo])
  const marcar = (id: string) => setMarcados((m) => { const n = new Set(m); if (!n.delete(id)) n.add(id); return n })
  async function bloquear(c: Contact) {
    if (!c.bloqueado && !confirm(`Bloquear ${nomeDe(c)} no seu WhatsApp?`)) return
    try { await mandarJson("/api/whatsapp/novo", { contato: c.id, bloquear: !c.bloqueado }, "PATCH"); toast.success(c.bloqueado ? "Contato liberado." : "Contato bloqueado."); load() } catch (e: any) { toast.error(e.message) }
  }
  async function emLote(acao: "etiquetar" | "excluir", valor = "") {
    if (acao === "excluir" && !confirm(`Excluir ${marcados.size} contatos com as conversas deles? No celular nada muda.`)) return
    setIndo(true)
    try { const d = await mandarJson("/api/contacts", { ids: [...marcados], acao, etiqueta: valor }, "PUT"); toast.success(`${d.feitos} contatos ${acao === "excluir" ? "excluídos" : "etiquetados"}.`); setMarcados(new Set()); setEtiqueta(null); await load() } catch (e: any) { toast.error(e.message) } finally { setIndo(false) }
  }

  const exportar = () => baixarCsv(`contatos-${new Date().toISOString().slice(0, 10)}.csv`, [["Nome", "Telefone", "Etiquetas", "Anotações"], ...lista.map((c) => [c.name, c.phone, (c.tags || []).join(", "), c.notes])])

  return (
    <>
      <LimitBanner used={contacts.length} limit={leads.limit} unlimited={leads.unlimited} noun="contatos" requiredPlan="Pro" />
      <div className="space-y-3">
      <Barra fim={<><button onClick={exportar} disabled={!lista.length} aria-label="Baixar a planilha" title="Baixar a planilha" className={botaoIcone}><Download className="size-4" /></button><button onClick={() => setAberto({})} className={botao}><Plus className="size-4" /> Novo contato</button></>}>
        {tags.length > 0 && <Escolher icone={Tag} rotulo="Etiqueta" valor={tag} onMudar={setTag} opcoes={[{ id: "", nome: "Todas as etiquetas" }, ...tags.map((x) => ({ id: x, nome: x }))]} />}
        <Escolher icone={ArrowDownUp} rotulo="Ordem" valor={ordem} onMudar={setOrdem} opcoes={[{ id: "recente", nome: "Conversa mais recente" }, { id: "nome", nome: "Nome" }, { id: "novo", nome: "Adicionados por último" }] as const} />
      </Barra>
      {loading ? <FaixaVazia /> : <Faixa>
        <Numero rotulo="Contatos" valor={contacts.length.toLocaleString("pt-BR")} nota={`${conta.conversa.toLocaleString("pt-BR")} com conversa`} dica="Todos os contatos da sua conta. Grupos ficam de fora." />
        <Numero rotulo="Novos em 30 dias" valor={novos.agora.toLocaleString("pt-BR")} delta={<Delta agora={novos.agora} antes={novos.antes} />} serie={novos.serie} dica="Contatos que entraram nos últimos 30 dias, comparados com os 30 dias anteriores." />
        <Numero rotulo="Falaram em 30 dias" valor={falaram.agora.toLocaleString("pt-BR")} nota={contacts.length ? `${Math.round((falaram.agora / contacts.length) * 100)}% da base` : undefined} serie={falaram.serie} dica="Contatos com a última mensagem nos últimos 30 dias. Cada um aparece no dia da conversa mais recente." />
        <Numero rotulo="Com etiqueta" valor={contacts.filter((c) => c.tags?.length).length.toLocaleString("pt-BR")} nota={`${tags.length} ${tags.length === 1 ? "etiqueta" : "etiquetas"} em uso`} dica="Etiquetas separam os contatos para campanhas, filtros e relatórios." />
      </Faixa>}
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--sombra)]">
        <div className="space-y-3 border-b border-border p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="mr-auto text-[13px] text-muted-foreground"><b className="text-[17px] font-semibold tracking-[-0.01em] tabular-nums text-foreground">{lista.length.toLocaleString("pt-BR")}</b> {lista.length === 1 ? "contato" : "contatos"}</p>
            <label className="relative w-full sm:w-72"><Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input aria-label="Buscar contato" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome ou telefone" className={cn(campo, "h-9 rounded-full pl-10")} /></label>
            <div role="group" aria-label="Forma de ver" className="flex rounded-full bg-muted p-0.5">{([["grade", LayoutGrid, "Ver em cartões"], ["lista", List, "Ver em lista"]] as const).map(([id, I, nome]) => <button key={id} type="button" aria-pressed={modo === id} aria-label={nome} title={nome} onClick={() => { setModo(id); localStorage.setItem("zf-contatos", id) }} className={cn("grid size-8 place-items-center rounded-full", modo === id ? "bg-card text-foreground shadow-[0_1px_2px_rgb(0_0_0/.14)]" : "text-muted-foreground hover:text-foreground")}><I className="size-4" /></button>)}</div>
          </div>
          <Pills rotulo="Quais contatos" valor={quais} onChange={setQuais} opcoes={[{ id: "todos", nome: "Todos", n: contacts.length }, { id: "conversa", nome: "Com conversa", n: conta.conversa }, { id: "sem", nome: "Sem conversa", n: contacts.length - conta.conversa }, { id: "foto", nome: "Com foto", n: conta.foto }, { id: "bloqueados", nome: "Bloqueados", n: conta.bloqueados }] as const} />
        </div>
        {marcados.size > 0 && <div role="toolbar" aria-label="Contatos marcados" className="flex flex-wrap items-center gap-2 border-b border-border bg-primary/10 px-4 py-2.5 text-[13px] sm:px-5"><b className="mr-auto">{marcados.size} marcados</b><button onClick={() => setMarcados(new Set(lista.slice(0, 500).map((c) => c.id)))} className="px-2 underline underline-offset-2">Marcar {lista.length > 500 ? "os 500 primeiros" : "todos"}</button><button disabled={indo} onClick={() => setEtiqueta("")} className={botaoLeve}><Tag className="size-4" /> Etiquetar</button><button disabled={indo} onClick={() => emLote("excluir")} className={cn(botaoLeve, "text-destructive")}><Trash2 className="size-4" /> Excluir</button><button onClick={() => setMarcados(new Set())} className="px-2 text-muted-foreground">Desmarcar</button></div>}
        {loading ? <div className="grid place-items-center py-20"><Loader2 className="size-6 animate-spin text-muted-foreground" /></div>
          : !lista.length ? <div className="px-6 py-16 text-center text-sm text-muted-foreground"><Users className="mx-auto mb-2 size-8 opacity-40" />{quais === "bloqueados" ? "Ninguém bloqueado por aqui." : q || tag || quais !== "todos" ? "Nenhum contato com esse filtro." : "Nenhum contato ainda. Conecte o WhatsApp para trazer os seus, ou crie um."}</div>
          : modo === "grade" ? (
            <ul className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
              {lista.slice(0, ate).map((c) => (
                <li key={c.id} className={cn("group relative flex min-w-0 flex-col items-center rounded-2xl border p-4 text-center transition-colors", marcados.has(c.id) ? "border-primary bg-primary/5" : "border-border hover:border-foreground/20")}>
                  <input type="checkbox" aria-label={`Marcar ${nomeDe(c)}`} checked={marcados.has(c.id)} onChange={() => marcar(c.id)} className={cn("absolute left-3 top-3 size-4 accent-[var(--primary)] transition-opacity focus-visible:opacity-100 pointer-coarse:opacity-100", !marcados.size && "opacity-0 group-hover:opacity-100")} />
                  <button onClick={() => setAberto(c)} className="flex w-full min-w-0 flex-col items-center"><span className="relative"><Foto id={c.id} nome={c.name} url={c.avatar_url} tamanho={76} className={cn(c.bloqueado && "opacity-50 grayscale")} />{c.bloqueado && <span className="absolute -bottom-0.5 -right-0.5 grid size-6 place-items-center rounded-full border-2 border-card bg-destructive text-white"><Ban className="size-3" /></span>}</span>
                    <span className="mt-3 w-full truncate text-[13.5px] font-medium">{nomeDe(c)}</span><span className="w-full truncate font-mono text-[11px] text-muted-foreground">{contatoDe(c, "número oculto")}</span>
                    <span className="mt-1 text-[11px] text-muted-foreground">{c.bloqueado ? "bloqueado" : ultimaDe(c) ? `última conversa: ${dia(ultimaDe(c)).toLowerCase()}` : "sem conversa"}</span></button>
                  {!!c.tags?.length && <span className="mt-2 flex max-w-full flex-wrap justify-center gap-1">{c.tags.slice(0, 2).map((t) => <span key={t} className="max-w-full truncate rounded-full bg-primary/10 px-2 py-0.5 text-[10.5px] font-medium text-primary">{t}</span>)}{c.tags.length > 2 && <span className="text-[10.5px] text-muted-foreground">+{c.tags.length - 2}</span>}</span>}
                  <span className="mt-auto flex w-full gap-1.5 pt-3">{c.bloqueado ? <button onClick={() => bloquear(c)} className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-border py-1.5 text-[12px] font-medium hover:bg-muted"><ShieldCheck className="size-3.5" /> Liberar</button> : <button onClick={() => router.push(`/inbox?contato=${c.id}`)} aria-label={`Conversar com ${nomeDe(c)}`} className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-primary/10 py-1.5 text-[12px] font-medium text-primary hover:bg-primary/20"><MessageCircle className="size-3.5" /> Conversar</button>}</span>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="p-2">
              {lista.slice(0, ate).map((c) => (
                <li key={c.id} className="flex items-center gap-3 rounded-2xl px-2 py-2 transition-colors hover:bg-muted/50 sm:px-3">
                  <input type="checkbox" aria-label={`Marcar ${nomeDe(c)}`} checked={marcados.has(c.id)} onChange={() => marcar(c.id)} className="size-4 shrink-0 accent-[var(--primary)]" />
                  <Foto id={c.id} nome={c.name} url={c.avatar_url} tamanho={44} className={cn(c.bloqueado && "opacity-50 grayscale")} />
                  <button onClick={() => setAberto(c)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-sm font-medium">{nomeDe(c)}</span>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground"><span className="font-mono">{contatoDe(c)}</span>{c.bloqueado && <Selo tom="vermelho">bloqueado</Selo>}{(c.tags || []).map((t) => <span key={t} className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">{t}</span>)}</span>
                  </button>
                  <span className="hidden text-xs text-muted-foreground sm:block">{ultimaDe(c) ? dia(ultimaDe(c)) : "sem conversa"}</span>
                  <button onClick={() => bloquear(c)} aria-label={`${c.bloqueado ? "Liberar" : "Bloquear"} ${nomeDe(c)}`} title={c.bloqueado ? "Liberar" : "Bloquear"} className="hidden size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground sm:grid">{c.bloqueado ? <ShieldCheck className="size-4" /> : <Ban className="size-4" />}</button>
                  <button onClick={() => setAberto(c)} aria-label={`Editar ${nomeDe(c)}`} title="Editar" className="hidden size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground sm:grid"><Pencil className="size-4" /></button>
                  <button onClick={() => router.push(`/inbox?contato=${c.id}`)} aria-label={`Conversar com ${nomeDe(c)}`} title="Conversar" className="grid size-9 place-items-center rounded-full bg-primary/10 text-primary hover:bg-primary/20"><MessageCircle className="size-4" /></button>
                </li>
              ))}
            </ul>
          )}
        {lista.length > ate && <div ref={fim} className="grid place-items-center border-t border-border py-4 text-[12px] text-muted-foreground">Mostrando {ate} de {lista.length.toLocaleString("pt-BR")}</div>}
      </div>
      </div>
      {etiqueta !== null && <Janela titulo={`Etiquetar ${marcados.size} contatos`} onClose={() => setEtiqueta(null)}><form onSubmit={(e) => { e.preventDefault(); emLote("etiquetar", etiqueta) }} className="space-y-4"><label className="block"><Rotulo>Etiqueta</Rotulo><input autoFocus required maxLength={40} list="etiquetas-lote" className={campo} placeholder="cliente" value={etiqueta} onChange={(e) => setEtiqueta(e.target.value)} /><datalist id="etiquetas-lote">{tags.map((t) => <option key={t} value={t} />)}</datalist></label><div className="flex justify-end"><button disabled={indo} className={botao}>Etiquetar</button></div></form></Janela>}
      {aberto && <JanelaContato c={aberto} tags={tags} onClose={() => setAberto(null)} onMudou={() => { setAberto(null); load() }} />}
    </>
  )
}

function JanelaContato({ c, tags, onClose, onMudou }: { c: Partial<Contact>; tags: string[]; onClose: () => void; onMudou: () => void }) {
  const [f, setF] = useState({ name: c.name || "", phone: c.phone || "", tags: (c.tags || []).join(", "), notes: c.notes || "" })
  const [salvando, setSalvando] = useState(false)
  const [confirma, setConfirma] = useState(false)
  async function salvar(e: React.FormEvent) {
    e.preventDefault(); setSalvando(true)
    const r = await authFetch("/api/contacts", { method: c.id ? "PATCH" : "POST", body: JSON.stringify({ ...f, id: c.id }) }).catch(() => null)
    setSalvando(false)
    if (!r?.ok) return toast.error((await r?.json().catch(() => null))?.error || "Não foi possível salvar.")
    toast.success("Contato salvo."); onMudou()
  }
  async function excluir() {
    if (!confirma) return setConfirma(true)
    const r = await authFetch(`/api/contacts?id=${c.id}`, { method: "DELETE" })
    if (r.ok) { toast.success("Contato excluído."); onMudou() } else toast.error("Não foi possível excluir.")
  }
  return (
    <Janela titulo={c.id ? "Editar contato" : "Novo contato"} onClose={onClose}>
      {c.id && <div className="mb-5 flex items-center gap-4"><Foto id={c.id} nome={c.name} url={c.avatar_url} tamanho={72} /><div className="min-w-0"><p className="truncate font-semibold">{nomeDe(c as Contact)}</p><p className="font-mono text-[12px] text-muted-foreground">{contatoDe(c)}</p>{c.bloqueado && <Selo tom="vermelho" className="mt-1">bloqueado</Selo>}</div></div>}
      <form onSubmit={salvar} className="space-y-4">
        <label className="block"><Rotulo>Nome</Rotulo><input autoFocus maxLength={120} className={campo} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="block"><Rotulo nota={c.id ? "não muda depois de criado" : "com DDD"}>WhatsApp</Rotulo><input inputMode="tel" required={!c.id} disabled={!!c.id} className={cn(campo, "disabled:opacity-60")} placeholder="48 99999-0000" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
        <label className="block"><Rotulo nota="separadas por vírgula">Etiquetas</Rotulo><input list="etiquetas" className={campo} placeholder="cliente, orçamento" value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} /><datalist id="etiquetas">{tags.map((t) => <option key={t} value={t} />)}</datalist></label>
        <label className="block"><Rotulo>Anotações</Rotulo><textarea rows={3} maxLength={2000} className={campo} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
        <div className="flex flex-wrap items-center gap-2">
          {c.id && <button type="button" onClick={excluir} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10"><Trash2 className="size-4" />{confirma ? "Excluir com a conversa inteira" : "Excluir"}</button>}
          <button disabled={salvando} className={cn(botao, "ml-auto")}>{salvando && <Loader2 className="size-4 animate-spin" />} Salvar</button>
        </div>
      </form>
    </Janela>
  )
}
