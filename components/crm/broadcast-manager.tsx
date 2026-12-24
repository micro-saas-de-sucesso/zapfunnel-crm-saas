"use client"

import { useCallback, useEffect, useState } from "react"
import { Plus, Send, Loader2, Trash2, Square } from "lucide-react"
import { toast } from "sonner"
import { authFetch } from "@/contexts/auth-context"
import { cn } from "@/lib/utils"
import { botao, botaoLeve, campo, Janela, Rotulo } from "./janela"

type Broadcast = { id: string; name: string; message: string; status: "draft" | "scheduled" | "sending" | "sent" | "failed"; total: number; sent_count: number; failed_count: number; scheduled_at: string | null; created_at: string; audience: { all?: boolean; tags?: string[] } }
const STATUS: Record<Broadcast["status"], [string, string]> = {
  draft: ["Rascunho", "bg-muted text-muted-foreground"], scheduled: ["Agendada", "bg-amber-400/15 text-amber-300"], sending: ["Enviando", "bg-sky-400/15 text-sky-300"], sent: ["Enviada", "bg-primary/15 text-primary"], failed: ["Falhou", "bg-destructive/15 text-destructive"],
}
const tempo = (n: number) => { const m = Math.max(1, Math.round((n * 2) / 60)); return m < 60 ? `${m} min` : `${(m / 60).toFixed(1).replace(".", ",")} h` }

export function BroadcastManager() {
  const [list, setList] = useState<Broadcast[] | null>(null)
  const [base, setBase] = useState<{ etiquetas: Record<string, number>; contatos: number }>({ etiquetas: {}, contatos: 0 })
  const [nova, setNova] = useState(false)
  const [disparar, setDisparar] = useState<Broadcast | null>(null)

  const load = useCallback(async () => {
    const r = await authFetch("/api/broadcast").catch(() => null)
    if (!r?.ok) { setList((l) => l || []); return }
    const d = await r.json(); setList(d.broadcasts || []); setBase({ etiquetas: d.etiquetas || {}, contatos: d.contatos || 0 })
  }, [])
  useEffect(() => { load() }, [load])
  const enviando = list?.some((b) => b.status === "sending")
  useEffect(() => { if (!enviando) return; const t = setInterval(load, 5000); return () => clearInterval(t) }, [enviando, load])

  async function enviar(b: Broadcast) {
    setDisparar(null)
    setList((l) => (l || []).map((x) => (x.id === b.id ? { ...x, status: "sending" } : x)))
    const r = await authFetch(`/api/broadcast/${b.id}/send`, { method: "POST" }).catch(() => null)
    const d = await r?.json().catch(() => ({}))
    if (r && !r.ok) toast.error(d?.error || "Não foi possível disparar."); else if (d?.faltam) toast.success(`${d.enviadas} enviadas. As outras ${d.faltam} seguem sozinhas, no ritmo seguro para o seu número.`); else if (d) toast.success("Campanha enviada.")
    load()
  }
  async function parar(b: Broadcast) { const r = await authFetch("/api/broadcast", { method: "PATCH", body: JSON.stringify({ id: b.id }) }); if (r.ok) toast.success("Parou. O que já saiu não volta."); load() }
  async function excluir(b: Broadcast) { if (!confirm(`Excluir a campanha "${b.name}"?`)) return; await authFetch(`/api/broadcast?id=${b.id}`, { method: "DELETE" }); load() }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-muted-foreground">Uma mensagem para muita gente, enviada aos poucos. Mande só para quem já falou com você: o WhatsApp bloqueia número denunciado.</p>
        <button onClick={() => setNova(true)} className={botao}><Plus className="size-4" /> Nova campanha</button>
      </div>
      {!list ? <div className="grid place-items-center py-20"><Loader2 className="size-6 animate-spin text-muted-foreground" /></div>
        : !list.length ? <p className="rounded-[26px] border border-dashed border-border py-16 text-center text-sm text-muted-foreground">Nenhuma campanha criada.</p>
        : (
          <div className="grid gap-3 md:grid-cols-2">
            {list.map((b) => {
              const feito = b.sent_count + b.failed_count, retomar = b.status === "draft" && feito > 0
              return (
                <article key={b.id} className="flex flex-col rounded-[26px] border border-border bg-card p-5">
                  <div className="flex items-start justify-between gap-3"><h2 className="min-w-0 truncate text-[15px] font-semibold tracking-tight">{b.name}</h2><span className={cn("shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold", STATUS[b.status][1])}>{retomar ? "Parada" : STATUS[b.status][0]}</span></div>
                  <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-sm text-muted-foreground">{b.message}</p>
                  <p className="mt-3 text-xs text-muted-foreground">{b.total} {b.total === 1 ? "contato" : "contatos"}, {b.audience?.all ? "base inteira" : (b.audience?.tags || []).join(", ")}{b.scheduled_at && b.status === "scheduled" ? `. Sai em ${new Date(b.scheduled_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}` : ""}</p>
                  {feito > 0 && <><div className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-muted"><span className="bg-primary" style={{ width: `${(b.sent_count / b.total) * 100}%` }} /><span className="bg-destructive" style={{ width: `${(b.failed_count / b.total) * 100}%` }} /></div><p className="mt-1.5 text-xs text-muted-foreground">{b.sent_count} enviadas{b.failed_count ? `, ${b.failed_count} falharam` : ""}</p></>}
                  <div className="mt-auto flex gap-2 pt-4">
                    {["draft", "scheduled", "failed"].includes(b.status) && <button onClick={() => setDisparar(b)} className={botao}><Send className="size-4" /> {b.status === "failed" ? "Tentar de novo" : retomar ? "Continuar" : "Enviar agora"}</button>}
                    {["scheduled", "sending"].includes(b.status) && <button onClick={() => parar(b)} className={botaoLeve}><Square className="size-3.5" /> {b.status === "sending" ? "Parar" : "Cancelar agendamento"}</button>}
                    {b.status !== "sending" && <button onClick={() => excluir(b)} aria-label={`Excluir ${b.name}`} className="ml-auto grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="size-4" /></button>}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      {nova && <Nova base={base} onClose={() => setNova(false)} onCriou={() => { setNova(false); load() }} />}
      {disparar && (
        <Janela titulo="Enviar a campanha?" onClose={() => setDisparar(null)}>
          <p className="text-sm">A mensagem vai para <b>{disparar.total - disparar.sent_count} {disparar.total - disparar.sent_count === 1 ? "pessoa" : "pessoas"}</b> e leva cerca de {tempo(disparar.total - disparar.sent_count)}.</p>
          <p className="mt-3 whitespace-pre-wrap rounded-xl bg-background p-4 text-sm">{disparar.message}</p>
          <div className="mt-5 flex justify-end gap-2"><button onClick={() => setDisparar(null)} className={botaoLeve}>Voltar</button><button onClick={() => enviar(disparar)} className={botao}><Send className="size-4" /> Enviar para {disparar.total - disparar.sent_count}</button></div>
        </Janela>
      )}
    </div>
  )
}

function Nova({ base, onClose, onCriou }: { base: { etiquetas: Record<string, number>; contatos: number }; onClose: () => void; onCriou: () => void }) {
  const [f, setF] = useState({ name: "", message: "", all: !Object.keys(base.etiquetas).length, tags: [] as string[], quando: "" })
  const [erro, setErro] = useState("")
  const [salvando, setSalvando] = useState(false)
  async function criar(e: React.FormEvent) {
    e.preventDefault(); setSalvando(true); setErro("")
    const r = await authFetch("/api/broadcast", { method: "POST", body: JSON.stringify({ name: f.name, message: f.message, audience: { all: f.all, tags: f.tags }, scheduled_at: f.quando ? new Date(f.quando).toISOString() : null }) }).catch(() => null)
    setSalvando(false)
    if (!r?.ok) return setErro((await r?.json().catch(() => null))?.error || "Não foi possível criar.")
    toast.success(f.quando ? "Campanha agendada." : "Rascunho criado. Confira e envie."); onCriou()
  }
  return (
    <Janela titulo="Nova campanha" onClose={onClose}>
      <form onSubmit={criar} className="space-y-4">
        <label className="block"><Rotulo nota="só você vê">Nome</Rotulo><input required maxLength={120} className={campo} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="block"><Rotulo>Mensagem</Rotulo><textarea required rows={5} maxLength={4000} className={campo} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /><span className="mt-1 block text-xs text-muted-foreground">Escreva {"{nome}"} para usar o primeiro nome de cada pessoa.</span></label>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Para quem</legend>
          <label className="flex items-center gap-2 py-1 text-sm"><input type="radio" name="p" checked={!f.all} disabled={!Object.keys(base.etiquetas).length} onChange={() => setF({ ...f, all: false })} className="accent-primary" /> Quem tem a etiqueta</label>
          {!f.all && <div className="flex flex-wrap gap-1.5 py-1 pl-6">{Object.entries(base.etiquetas).map(([t, n]) => { const on = f.tags.includes(t); return <button key={t} type="button" aria-pressed={on} onClick={() => setF({ ...f, tags: on ? f.tags.filter((x) => x !== t) : [...f.tags, t] })} className={cn("rounded-md border px-2.5 py-1 text-xs", on ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground")}>{t} ({n})</button> })}</div>}
          <label className="flex items-center gap-2 py-1 text-sm"><input type="radio" name="p" checked={f.all} onChange={() => setF({ ...f, all: true })} className="accent-primary" /> Todos os {base.contatos} contatos</label>
        </fieldset>
        <label className="block"><Rotulo nota="opcional">Agendar</Rotulo><input type="datetime-local" className={campo} value={f.quando} onChange={(e) => setF({ ...f, quando: e.target.value })} /></label>
        {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
        <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className={botaoLeve}>Cancelar</button><button disabled={salvando} className={botao}>{salvando && <Loader2 className="size-4 animate-spin" />} {f.quando ? "Agendar" : "Criar rascunho"}</button></div>
      </form>
    </Janela>
  )
}
