"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2, MessageCircle, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { authFetch } from "@/contexts/auth-context"
import { ETAPAS } from "@/hooks/use-dash"
import { contatoDe, centavos, telefone } from "@/lib/formato"
import { cn } from "@/lib/utils"
import { Foto } from "./foto"
import { botao, botaoLeve, campo, Janela, Rotulo } from "./janela"

export type Lead = {
  id: string; name: string; phone: string | null; stage: string; value: number; note: string | null; contact_id: string | null; conversation_id: string | null; position: number; created_at: string; updated_at: string
  contact?: { id: string; name: string | null; phone: string | null; avatar_url: string | null; tags: string[] | null } | null
}

/** Cria ou edita um lead, de qualquer tela. Ao gravar, avisa o funil e o painel com o evento "zf:leads". */
export function JanelaLead({ lead, onClose }: { lead: Partial<Lead>; onClose: () => void }) {
  const router = useRouter(), [salvando, setSalvando] = useState(false), [confirma, setConfirma] = useState(false)
  const [f, setF] = useState({ name: lead.name || "", phone: lead.phone || "", value: lead.value ? (lead.value / 100).toFixed(2).replace(".", ",") : "", note: lead.note || "", stage: lead.stage || "novo" })
  const pronto = (texto: string) => { toast.success(texto); window.dispatchEvent(new Event("zf:leads")); onClose() }
  async function salvar(e: React.FormEvent) {
    e.preventDefault(); setSalvando(true)
    const r = await authFetch("/api/leads", { method: lead.id ? "PATCH" : "POST", body: JSON.stringify({ ...f, id: lead.id, value: centavos(f.value) }) }).catch(() => null)
    setSalvando(false)
    if (!r?.ok) return toast.error((await r?.json().catch(() => null))?.error || "Não foi possível salvar.")
    pronto(lead.id ? "Lead salvo." : "Lead criado.")
  }
  async function excluir() {
    if (!confirma) return setConfirma(true)
    const r = await authFetch(`/api/leads?id=${lead.id}`, { method: "DELETE" }).catch(() => null)
    if (r?.ok) pronto("Lead excluído."); else toast.error("Não foi possível excluir.")
  }
  return (
    <Janela titulo={lead.id ? "Editar lead" : "Novo lead"} onClose={onClose}>
      <form onSubmit={salvar} className="space-y-4">
        {lead.contact && <div className="flex items-center gap-3 rounded-2xl bg-muted/50 p-3"><Foto id={lead.contact.id} nome={lead.contact.name} url={lead.contact.avatar_url} tamanho={44} /><div className="min-w-0"><p className="truncate text-sm font-medium">{lead.contact.name}</p><p className="text-xs text-muted-foreground">{contatoDe(lead.contact)}</p></div>
          <button type="button" onClick={() => { onClose(); router.push(`/inbox?contato=${lead.contact_id}`) }} className={cn(botaoLeve, "ml-auto")}><MessageCircle className="size-4" /> Conversa</button></div>}
        <label className="block"><Rotulo>Nome</Rotulo><input autoFocus required maxLength={120} className={campo} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block"><Rotulo nota="com DDD">Telefone</Rotulo><input inputMode="tel" className={campo} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
          <label className="block"><Rotulo>Valor em reais</Rotulo><input inputMode="decimal" className={campo} placeholder="0,00" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></label>
        </div>
        <fieldset><legend className="mb-1.5 text-sm font-medium">Etapa</legend><div className="flex flex-wrap gap-1.5">{ETAPAS.map((e) => <button key={e.id} type="button" aria-pressed={f.stage === e.id} onClick={() => setF({ ...f, stage: e.id })} className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium", f.stage === e.id ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:text-foreground")}><span className="size-2 rounded-full" style={{ background: e.cor }} />{e.nome}</button>)}</div></fieldset>
        <label className="block"><Rotulo>Anotações</Rotulo><textarea rows={3} maxLength={2000} className={campo} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {lead.id && <button type="button" onClick={excluir} className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10"><Trash2 className="size-4" />{confirma ? "Confirmar exclusão" : "Excluir"}</button>}
          <button disabled={salvando} className={cn(botao, "ml-auto")}>{salvando && <Loader2 className="size-4 animate-spin" />} Salvar</button>
        </div>
      </form>
    </Janela>
  )
}
