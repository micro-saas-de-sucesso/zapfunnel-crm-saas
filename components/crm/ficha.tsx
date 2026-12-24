"use client"

import { useEffect, useState } from "react"
import { AtSign, BadgeCheck, Ban, CalendarDays, Copy, ExternalLink, Globe, KanbanSquare, Megaphone, MessageCircle, Pencil, Phone, Plus, Timer, X } from "lucide-react"
import { toast } from "sonner"
import { authFetch } from "@/contexts/auth-context"
import { etapa } from "@/hooks/use-dash"
import { contatoDe, duracao, numero, reais, telefone } from "@/lib/formato"
import { dia, quando } from "@/lib/datas"
import { CriarTarefa } from "./ligacoes"
import { Foto } from "./foto"
import { botao, campo, Rotulo } from "./janela"
import { JanelaLead, type Lead } from "./janela-lead"

type Sobre = { perfil: { recado: string; comercial: boolean; email: string; descricao: string; site: string } | null; bloqueado: boolean; recebidas: number; enviadas: number; primeira: string | null; ultima_dela: string | null; criado: string; responde_min: number | null; campanhas: { nome: string; status: string; em: string | null }[] }
export type ContatoFicha = { id: string; name: string | null; phone: string | null; wa_id: string; avatar_url: string | null; tags: string[] | null; notes: string | null }

/** Coluna da direita da conversa: quem é a pessoa e em que etapa da venda está. */
export function Ficha({ contato, lead, conversa, onClose, onMudou, onAmpliar, grupo, children }: { onAmpliar?: (url: string) => void; grupo?: boolean; children?: React.ReactNode; contato: ContatoFicha; lead: { id: string; stage: string; value: number; name: string } | null; conversa: string; onClose: () => void; onMudou: () => void }) {
  const [f, setF] = useState({ name: contato.name || "", tags: (contato.tags || []).join(", "), notes: contato.notes || "" }), [salvando, setSalvando] = useState(false), [abrir, setAbrir] = useState<Partial<Lead> | null>(null)
  useEffect(() => { setF({ name: contato.name || "", tags: (contato.tags || []).join(", "), notes: contato.notes || "" }) }, [contato.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const [sobre, setSobre] = useState<Sobre | null>(null)
  useEffect(() => { let vale = true; setSobre(null); authFetch(`/api/whatsapp/contato?id=${contato.id}`).then((r) => (r.ok ? r.json() : null)).then((d) => { if (vale) setSobre(d) }).catch(() => {}); return () => { vale = false } }, [contato.id])
  const copiar = (t: string) => navigator.clipboard?.writeText(t).then(() => toast.success("Copiado."))
  const mudou = f.name !== (contato.name || "") || f.tags !== (contato.tags || []).join(", ") || f.notes !== (contato.notes || "")
  async function salvar(e: React.FormEvent) {
    e.preventDefault(); setSalvando(true)
    const r = await authFetch("/api/contacts", { method: "PATCH", body: JSON.stringify({ id: contato.id, ...f }) }).catch(() => null)
    setSalvando(false)
    if (r?.ok) { toast.success("Contato salvo."); onMudou() } else toast.error("Não foi possível salvar.")
  }
  async function verLead() {
    if (!lead) return setAbrir({ stage: "em_conversa", name: contato.name || "", phone: contato.phone, contact_id: contato.id, conversation_id: conversa })
    const r = await authFetch("/api/leads").catch(() => null), l = r?.ok ? (await r.json()).leads.find((x: Lead) => x.id === lead.id) : null
    if (l) setAbrir(l); else toast.error("Não foi possível abrir o lead.")
  }
  return (
    <aside aria-label={grupo ? "Dados do grupo" : "Dados do contato"} className="absolute inset-0 z-20 flex w-full flex-col overflow-y-auto border-border bg-card xl:static xl:w-[330px] xl:shrink-0 xl:border-l">
      <div className="flex items-center justify-between px-5 pt-4"><h2 className="text-[13px] font-medium text-muted-foreground">{grupo ? "Dados do grupo" : "Dados do contato"}</h2><button onClick={onClose} aria-label="Fechar os dados" className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted"><X className="size-4" /></button></div>
      <div className="flex flex-col items-center px-5 py-5 text-center"><button type="button" disabled={!contato.avatar_url} onClick={() => onAmpliar?.(contato.avatar_url!)} aria-label="Ver a foto maior" className="rounded-full enabled:hover:brightness-90"><Foto id={contato.id} nome={contato.name} url={contato.avatar_url} tamanho={128} /></button>
        <p className="mt-3 flex max-w-full items-center gap-1.5 text-lg font-semibold tracking-tight"><span className="truncate">{contato.name}</span>{sobre?.perfil?.comercial && <BadgeCheck className="size-4 shrink-0 text-primary" aria-label="Conta comercial" />}</p>
        {grupo ? <p className="text-[12px] text-muted-foreground">Grupo</p> : contato.phone ? <button type="button" onClick={() => copiar(telefone(contato.phone))} title="Copiar o número" className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-[12px] text-muted-foreground hover:text-foreground">{telefone(contato.phone)}<Copy className="size-3" /></button> : <p className="text-[12px] text-muted-foreground">{contatoDe(contato)}</p>}
        {sobre?.bloqueado && <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-destructive/15 px-2.5 py-1 text-[12px] font-medium text-destructive"><Ban className="size-3.5" /> Bloqueado</span>}
        {!grupo && contato.phone && <div className="mt-4 flex gap-2"><a href={`https://wa.me/${contato.phone}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-[12px] hover:bg-muted"><ExternalLink className="size-3.5" /> Abrir no WhatsApp</a><a href={`tel:+${contato.phone}`} className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-[12px] hover:bg-muted"><Phone className="size-3.5" /> Ligar</a></div>}</div>
      {sobre?.perfil && (sobre.perfil.recado || sobre.perfil.descricao || sobre.perfil.email || sobre.perfil.site) && <div className="mx-5 mb-4 space-y-2 rounded-2xl bg-muted/50 p-3.5 text-[13px]">
        {sobre.perfil.recado && <p className="[overflow-wrap:anywhere]"><span className="block text-[11px] text-muted-foreground">Recado</span>{sobre.perfil.recado}</p>}
        {sobre.perfil.descricao && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]"><span className="block text-[11px] text-muted-foreground">Sobre a empresa</span>{sobre.perfil.descricao}</p>}
        {sobre.perfil.email && <a href={`mailto:${sobre.perfil.email}`} className="flex items-center gap-2 hover:underline"><AtSign className="size-3.5 text-muted-foreground" /><span className="truncate">{sobre.perfil.email}</span></a>}
        {/^https?:\/\//.test(sobre.perfil.site) && <a href={sobre.perfil.site} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:underline"><Globe className="size-3.5 text-muted-foreground" /><span className="truncate">{sobre.perfil.site.replace(/^https?:\/\//, "")}</span></a>}
      </div>}
      {!grupo && <dl className="mx-5 mb-4 divide-y divide-border rounded-2xl border border-border px-3.5 text-[12.5px]">
        {([[MessageCircle, "Mensagens", sobre ? `${numero(sobre.recebidas)} recebidas, ${numero(sobre.enviadas)} enviadas` : "..."], [Timer, "Costuma responder em", sobre ? (sobre.responde_min === null ? "sem dados" : duracao(sobre.responde_min)) : "..."], [CalendarDays, "Primeira mensagem", sobre ? (sobre.primeira ? dia(sobre.primeira) : "nenhuma") : "..."], [CalendarDays, "Última dela", sobre ? (sobre.ultima_dela ? quando(sobre.ultima_dela) : "nenhuma") : "..."]] as [React.ElementType, string, string][]).map(([I, a, b]) => <div key={a} className="flex items-center gap-2.5 py-2.5"><I className="size-3.5 shrink-0 text-muted-foreground" aria-hidden /><dt className="flex-1 text-muted-foreground">{a}</dt><dd className="text-right font-medium">{b}</dd></div>)}
      </dl>}
      {!!sobre?.campanhas.length && <div className="mx-5 mb-4 text-[12.5px]"><p className="mb-1.5 flex items-center gap-1.5 text-muted-foreground"><Megaphone className="size-3.5" /> Campanhas recebidas</p>{sobre.campanhas.map((c, i) => <p key={i} className="flex justify-between gap-2 py-1"><span className="truncate">{c.nome}</span><span className="shrink-0 text-muted-foreground">{({ read: "lida", delivered: "entregue", sent: "enviada", failed: "não saiu" } as Record<string, string>)[c.status] || "na fila"}</span></p>)}</div>}
      {!grupo && <div className="px-5">
        <button onClick={verLead} className="flex w-full items-center gap-3 rounded-2xl border border-border p-3 text-left hover:border-foreground/20"><span className="grid size-9 place-items-center rounded-xl bg-muted"><KanbanSquare className="size-4" /></span>
          {lead ? <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 text-[13px] font-medium"><span className="size-2 rounded-full" style={{ background: etapa(lead.stage).cor }} />{etapa(lead.stage).nome}</span><span className="font-mono text-[11px] text-muted-foreground">{lead.value ? reais(lead.value) : "sem valor"}</span></span> : <span className="flex-1 text-[13px] font-medium">Pôr no funil</span>}
          {lead ? <Pencil className="size-3.5 text-muted-foreground" /> : <Plus className="size-4 text-muted-foreground" />}</button>
        <CriarTarefa contato={contato.id} nome={contato.name || "contato"} />
      </div>}
      {children}
      {!grupo && <form onSubmit={salvar} className="space-y-4 p-5">
        <label className="block"><Rotulo>Nome</Rotulo><input className={campo} maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="block"><Rotulo nota="separadas por vírgula">Etiquetas</Rotulo><input className={campo} placeholder="cliente, orçamento" value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} /></label>
        <label className="block"><Rotulo>Anotações</Rotulo><textarea rows={4} maxLength={2000} className={campo} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
        {mudou && <button disabled={salvando} className={`${botao} w-full`}>Salvar</button>}
      </form>}
      {abrir && <JanelaLead lead={abrir} onClose={() => { setAbrir(null); onMudou() }} />}
    </aside>
  )
}
