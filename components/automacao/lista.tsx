"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Copy, Download, KeyRound, MoreVertical, Plus, Search, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"
import { authFetch } from "@/contexts/auth-context"
import { lerArquivo, MODELOS, paraArquivo } from "@/lib/automacao/desenho"
import { ehGatilho, tipoDe, type Grafo } from "@/lib/automacao/tipos"
import { dia, quando } from "@/lib/datas"
import { Carregando, cartao, Delta, Girando, Numero, Pills, Risco, Tile, Vazio } from "@/components/ui/bento"
import { Barra, Faixa, FaixaVazia } from "@/components/crm/topo"
import { cn } from "@/lib/utils"
import { Chave } from "@/components/crm/chave"
import { simples } from "@/components/crm/escolher-contato"
import { Flutua, ItemMenu } from "@/components/crm/flutua"
import { botao, botaoLeve, campo, Janela, Rotulo } from "@/components/crm/janela"
import { baixar } from "@/lib/formato"
import { Execucoes } from "./execucoes"
import { Icone } from "./icones"

type Auto = { id: string; name: string; description: string | null; is_active: boolean; trigger_config: any; trigger_type: string; execution_count: number; last_executed_at: string | null; updated_at: string; grafo: Grafo }
type Cred = { id: string; nome: string; tipo: string; created_at: string }
type Rodadas = { dias: number[]; agora: number; antes: number; certas: number; erros: number; esperando: number }
const vezes = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
const ligada = (a: Auto) => a.is_active && !!a.trigger_config?.motor

export function Automacoes() {
  const router = useRouter(), [aba, setAba] = useState<"lista" | "execucoes" | "credenciais">("lista"), [l, setL] = useState<Auto[] | null>(null), [q, setQ] = useState(""), [menu, setMenu] = useState<{ a: Auto; r: DOMRect } | null>(null), [criando, setCriando] = useState(false), [modelos, setModelos] = useState(false), arquivo = useRef<HTMLInputElement>(null)
  const ler = useCallback(async () => { const r = await authFetch("/api/automations").catch(() => null); if (r?.ok) setL((await r.json()).automations || []); else { setL((x) => x || []); toast.error("Não foi possível carregar as automações.") } }, [])
  const [rod, setRod] = useState<Rodadas | null>(null)
  useEffect(() => { ler(); authFetch("/api/automations/execucoes?resumo=1").then((r) => (r.ok ? r.json() : null)).then((d) => setRod(d?.resumo || null)).catch(() => {}) }, [ler])
  async function criar(name: string, grafo: Grafo, description?: string) {
    if (criando) return
    setCriando(true)
    const r = await authFetch("/api/automations", { method: "POST", body: JSON.stringify({ name, grafo, description }) }).catch(() => null), d = await r?.json().catch(() => ({}))
    if (r?.ok) router.push(`/automacoes/${d.automation.id}`); else { setCriando(false); toast.error(d?.error || "Não foi possível criar.") }
  }
  async function alternar(a: Auto) {
    const v = !ligada(a), r = await authFetch("/api/automations", { method: "PATCH", body: JSON.stringify({ id: a.id, is_active: v }) }).catch(() => null)
    if (!r?.ok) { const d = await r?.json().catch(() => ({})); toast.error(d?.error || "Não foi possível mudar.", { action: { label: "Abrir", onClick: () => router.push(`/automacoes/${a.id}`) } }) }
    ler()
  }
  const importar = async (f?: File) => { if (arquivo.current) arquivo.current.value = ""; if (!f) return; const r = f.size < 2e6 ? lerArquivo(await f.text()) : null; if (!r) return toast.error("O arquivo não é uma automação daqui nem do n8n."); if (r.faltam.length) toast.message(`${r.faltam.length} passos do n8n não têm igual aqui e entraram desligados: ${r.faltam.slice(0, 4).join(", ")}.`, { duration: 9000 }); criar(r.nome, r.grafo) }
  const vistas = (l || []).filter((a) => simples(`${a.name} ${a.description || ""}`).includes(simples(q.trim()))), nomes = useMemo(() => new Map((l || []).map((a) => [a.id, a.name])), [l])
  const cartoes = <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{MODELOS.map((m) => { const g = m.grafo(); return <button key={m.nome} type="button" disabled={criando} onClick={() => criar(m.nome, g, m.desc)} className="rounded-xl bg-muted/60 p-3.5 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"><span className="flex gap-1.5">{g.nos.slice(0, 6).map((n) => <span key={n.id} className="grid size-7 place-items-center rounded-lg bg-card"><Icone nome={tipoDe(n.tipo)!.icone} cor={tipoDe(n.tipo)!.cor} className="size-4" /></span>)}</span><span className="mt-3 block text-[13px] font-semibold">{m.nome}</span><span className="mt-1 block text-[12.5px] text-muted-foreground">{m.desc}</span></button> })}</div>
  return (
    <div className="space-y-3">
      <Barra fim={<>
        <button type="button" onClick={() => arquivo.current?.click()} className={botaoLeve}><Upload className="size-4" /> Importar</button>
        <button type="button" disabled={criando} onClick={() => criar("Nova automação", { v: 2, nos: [], ligacoes: [] })} className={botao}>{criando ? <Girando /> : <Plus className="size-4" />} Nova automação</button>
      </>}>
        <Pills rotulo="Seções" valor={aba} onChange={setAba} opcoes={[{ id: "lista", nome: "Automações", n: l?.length || undefined }, { id: "execucoes", nome: "Execuções" }, { id: "credenciais", nome: "Credenciais" }] as const} />
        <input ref={arquivo} type="file" hidden accept=".json,application/json" onChange={(e) => importar(e.target.files?.[0])} />
      </Barra>
      {!l ? <FaixaVazia /> : <Faixa>
        <Numero rotulo="Automações ligadas" valor={<>{l.filter(ligada).length}<span className="text-muted-foreground"> de {l.length}</span></>} nota={l.some(ligada) ? "trabalhando agora" : "nenhuma ligada"} dica="Só as ligadas rodam quando o gatilho acontece." />
        <Numero rotulo="Execuções em 30 dias" valor={rod ? rod.agora.toLocaleString("pt-BR") : <Risco />} delta={rod && <Delta agora={rod.agora} antes={rod.antes} />} serie={rod?.dias} dica="Quantas vezes as automações rodaram nos últimos 30 dias, comparadas com os 30 dias anteriores." />
        <Numero rotulo="Terminaram bem" valor={rod && rod.certas + rod.erros ? `${Math.round((rod.certas / (rod.certas + rod.erros)) * 100)}%` : <Risco />} nota={rod && rod.certas + rod.erros ? `${rod.erros.toLocaleString("pt-BR")} com erro` : "ainda não rodou"} dica="Das execuções encerradas em 30 dias, quantas foram até o fim sem erro." />
        <Numero rotulo="Esperando" valor={rod ? rod.esperando.toLocaleString("pt-BR") : <Risco />} nota="seguem sozinhas na hora" dica="Execuções paradas em um passo de espera, que continuam quando o tempo acabar." />
      </Faixa>}
      {aba === "credenciais" ? <Credenciais /> : aba === "execucoes" ? <Execucoes nomes={nomes} onAbrir={(x) => router.push(`/automacoes/${x.automation_id}`)} /> : !l ? <Carregando altura={160} /> : !l.length ? <Tile titulo="Começar por um modelo" nota="Ou por um desenho em branco. A automação só roda depois que você a liga.">{cartoes}</Tile> : <>
        <section className={cn(cartao, "overflow-hidden")}>
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3"><h2 className="text-[13px] font-semibold">Suas automações</h2><label className="relative block w-full sm:w-64"><Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar automação" placeholder="Buscar automação" className="h-9 w-full rounded-full border border-border bg-background pl-10 pr-3 text-base outline-none focus:border-primary sm:text-[13px]" /></label></header>
        <ul className="divide-y divide-border">{vistas.map((a) => { const g = a.grafo.nos.find((n) => ehGatilho(n)), t = tipoDe(g?.tipo || a.trigger_type); return (
          <li key={a.id} className="flex items-center gap-3 p-3.5 sm:px-5">
            <Link href={`/automacoes/${a.id}`} className="flex min-w-0 flex-1 items-center gap-3.5"><span className="grid size-11 shrink-0 place-items-center rounded-xl rounded-l-[18px] bg-muted"><Icone nome={t?.icone || "Zap"} cor={t?.cor} className="size-5" /></span><span className="min-w-0"><span className="block truncate text-[13px] font-semibold">{a.name}</span><span className="block truncate text-[12px] text-muted-foreground">{t?.nome || "Sem gatilho"}, {vezes(a.grafo.nos.filter((n) => !ehGatilho(n) && n.tipo !== "nota").length, "passo", "passos")}. {a.execution_count ? `Rodou ${vezes(a.execution_count, "vez", "vezes")}, a última ${quando(a.last_executed_at || "").replace(/^Ontem$/, "ontem")}.` : "Ainda não rodou."}</span></span></Link>
            <span className="hidden font-mono text-[11px] text-muted-foreground md:block">mudou {dia(a.updated_at).toLowerCase()}</span><Chave ligada={ligada(a)} rotulo={`Ligar ${a.name}`} onChange={() => alternar(a)} />
            <button type="button" aria-label={`Opções de ${a.name}`} onClick={(e) => setMenu({ a, r: e.currentTarget.getBoundingClientRect() })} className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted"><MoreVertical className="size-4" /></button>
          </li>
        ) })}{!vistas.length && <li><Vazio titulo="Nenhuma automação com esse nome" /></li>}</ul></section>
        <Tile titulo="Modelos prontos" acao={<button type="button" aria-expanded={modelos} onClick={() => setModelos((v) => !v)} className="text-[12.5px] text-elo hover:underline">{modelos ? "Esconder" : `Ver os ${MODELOS.length}`}</button>} semMargem={!modelos}>{modelos && cartoes}</Tile>
      </>}
      {menu && <Flutua ancora={menu.r} onClose={() => setMenu(null)} rotulo="Opções da automação">
        <ItemMenu icone={Copy} onClick={() => { const a = menu.a; setMenu(null); criar(`${a.name} (cópia)`, a.grafo, a.description || undefined) }}>Duplicar</ItemMenu>
        <ItemMenu icone={Download} onClick={() => { const a = menu.a; setMenu(null); baixar(`${a.name.replace(/[^\p{L}\p{N} -]/gu, "") || "automacao"}.json`, new Blob([paraArquivo(a.name, a.grafo)], { type: "application/json" })) }}>Baixar em arquivo</ItemMenu>
        <ItemMenu icone={Trash2} perigo onClick={async () => { const a = menu.a; setMenu(null); if (!confirm(`Excluir "${a.name}" e o histórico dela?`)) return; const r = await authFetch(`/api/automations?id=${a.id}`, { method: "DELETE" }).catch(() => null); if (!r?.ok) toast.error("Não foi possível excluir."); ler() }}>Excluir</ItemMenu>
      </Flutua>}
    </div>
  )
}

const TIPOS_CRED: Record<string, string> = { bearer: "Token (Bearer)", cabecalho: "Cabeçalho", basico: "Usuário e senha" }
/** Chaves de outros sistemas, guardadas cifradas. Depois de salvas, o valor não aparece mais. */
function Credenciais() {
  const [l, setL] = useState<Cred[] | null>(null), [nova, setNova] = useState(false), [tipo, setTipo] = useState("bearer"), [indo, setIndo] = useState(false)
  const ler = useCallback(() => authFetch("/api/automations/credenciais").then((r) => r.json()).then((d) => setL(d.credenciais || [])).catch(() => setL([])), [])
  useEffect(() => { ler() }, [ler])
  async function salvar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setIndo(true)
    const r = await authFetch("/api/automations/credenciais", { method: "POST", body: JSON.stringify({ tipo, ...Object.fromEntries(new FormData(e.currentTarget)) }) }).catch(() => null), d = await r?.json().catch(() => ({}))
    setIndo(false)
    if (r?.ok) { setNova(false); ler(); toast.success("Credencial guardada.") } else toast.error(d?.error || "Não foi possível guardar.")
  }
  return (
    <div className={cn(cartao, "p-4")}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><p className="max-w-lg text-[13px] text-muted-foreground">Usadas no passo Requisição HTTP. O valor fica cifrado e nunca mais aparece na tela, no histórico nem nos arquivos baixados.</p><button type="button" onClick={() => setNova(true)} className={botaoLeve}><Plus className="size-4" /> Credencial</button></div>
      {!l ? <Girando /> : !l.length ? <Vazio icone={KeyRound} titulo="Nenhuma credencial" /> : <ul className="divide-y divide-border">{l.map((c) => <li key={c.id} className="flex items-center gap-3 py-3"><KeyRound className="size-4 text-muted-foreground" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{c.nome}</span><span className="text-[12px] text-muted-foreground">{TIPOS_CRED[c.tipo]}</span></span><button type="button" aria-label={`Apagar ${c.nome}`} onClick={async () => { if (!confirm(`Apagar "${c.nome}"? Os passos que usam esta credencial param de funcionar.`)) return; await authFetch(`/api/automations/credenciais?id=${c.id}`, { method: "DELETE" }); ler() }} className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"><Trash2 className="size-4" /></button></li>)}</ul>}
      {nova && <Janela titulo="Nova credencial" onClose={() => setNova(false)}><form onSubmit={salvar} autoComplete="off" className="space-y-4">
        <label className="block"><Rotulo>Nome</Rotulo><input name="nome" required maxLength={60} placeholder="API da loja" className={campo} /></label>
        <label className="block"><Rotulo>Tipo</Rotulo><select className={campo} value={tipo} onChange={(e) => setTipo(e.target.value)}>{Object.entries(TIPOS_CRED).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        {tipo !== "bearer" && <label className="block"><Rotulo>{tipo === "basico" ? "Usuário" : "Nome do cabeçalho"}</Rotulo><input name="usuario" required maxLength={200} placeholder={tipo === "basico" ? "" : "X-Api-Key"} className={campo} /></label>}
        <label className="block"><Rotulo>{tipo === "basico" ? "Senha" : tipo === "bearer" ? "Token" : "Valor"}</Rotulo><input name="valor" type="password" autoComplete="new-password" required className={campo} /></label>
        <div className="flex justify-end"><button disabled={indo} className={botao}>{indo && <Girando />} Guardar</button></div>
      </form></Janela>}
    </div>
  )
}
