"use client"

import { useState } from "react"
import { Check, Search, UserPlus, UsersRound } from "lucide-react"
import { toast } from "sonner"
import { authFetch } from "@/contexts/auth-context"
import { Girando } from "@/components/ui/bento"
import { nomeDe } from "@/lib/formato"
import { cn } from "@/lib/utils"
import { EscolherContato, simples, type Pessoa } from "./escolher-contato"
import { Foto } from "./foto"
import { botao, campo, Janela, Rotulo } from "./janela"

const erroDe = async (r: Response | null, padrao: string) => (await r?.json().catch(() => null))?.error || padrao
export async function mandarJson(url: string, corpo: unknown, method = "POST"): Promise<any> {
  const r = await authFetch(url, { method, body: JSON.stringify(corpo) }).catch(() => null)
  if (!r?.ok) throw new Error(await erroDe(r, "Não deu certo. Tente de novo."))
  return r.json()
}

/** Nova conversa com alguém da agenda, com um número novo ou com um grupo novo. */
export function NovaConversa({ grupo: soGrupo, onClose, onAbrir, onContato }: { grupo?: boolean; onClose: () => void; onAbrir: (conversa: string) => void; onContato: (contato: string) => void }) {
  const [grupo, setGrupo] = useState(!!soGrupo), [quem, setQuem] = useState<Pessoa[]>([]), [nome, setNome] = useState(""), [indo, setIndo] = useState(false)
  async function numero(n: string) { setIndo(true); try { onContato((await mandarJson("/api/whatsapp/novo", { numero: n })).contact_id) } catch (e: any) { toast.error(e.message) } setIndo(false) }
  async function criar() { setIndo(true); try { onAbrir((await mandarJson("/api/whatsapp/grupo", { acao: "criar", nome, numeros: quem.map((p) => p.phone) })).id) } catch (e: any) { toast.error(e.message) } setIndo(false) }
  return (
    <Janela titulo={grupo ? "Novo grupo" : "Nova conversa"} onClose={onClose}>
      {grupo && <div className="mb-4 space-y-3"><label className="block"><Rotulo>Nome do grupo</Rotulo><input className={campo} maxLength={100} value={nome} onChange={(e) => setNome(e.target.value)} /></label>{quem.length > 0 && <p className="text-[13px] text-muted-foreground">{quem.map((p) => nomeDe(p)).join(", ")}</p>}</div>}
      <EscolherContato marcados={grupo ? quem.map((p) => p.id) : undefined}
        onEscolher={(p) => { if (!grupo) return onContato(p.id); if (p.phone) setQuem((l) => (l.some((x) => x.id === p.id) ? l.filter((x) => x.id !== p.id) : [...l, p])) }}
        antes={grupo ? undefined : (q) => <>
          <button type="button" onClick={() => setGrupo(true)} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left text-sm font-medium hover:bg-muted/60"><span className="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground"><UsersRound className="size-5" /></span>Novo grupo</button>
          {q.replace(/\D/g, "").length >= 10 && <button type="button" disabled={indo} onClick={() => numero(q)} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left text-sm font-medium hover:bg-muted/60"><span className="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground">{indo ? <Girando /> : <UserPlus className="size-5" />}</span>Conversar com {q}</button>}
        </>} />
      {grupo && <div className="mt-4 flex items-center justify-between gap-3"><p className="text-[12px] text-muted-foreground">O grupo é criado no seu WhatsApp e as pessoas são avisadas.</p><button type="button" onClick={criar} disabled={indo || !nome.trim() || !quem.length} className={botao}>{indo && <Girando />} Criar</button></div>}
    </Janela>
  )
}

export type Destino = { id: string; contact: { id: string; name: string | null; phone: string | null; avatar_url: string | null } }
/** Encaminha para até cinco conversas. */
export function Encaminhar({ mensagem, conversas, onClose, onFoi }: { mensagem: string; conversas: Destino[]; onClose: () => void; onFoi: () => void }) {
  const [q, setQ] = useState(""), [para, setPara] = useState<string[]>([]), [indo, setIndo] = useState(false), s = simples(q.trim())
  async function mandar() {
    setIndo(true)
    try { const r = await mandarJson("/api/whatsapp/encaminhar", { id: mensagem, para }); toast.success(r.falhas ? `Encaminhada para ${r.enviadas}. ${r.falhas} não saíram.` : "Mensagem encaminhada."); onFoi() } catch (e: any) { toast.error(e.message) }
    setIndo(false)
  }
  return (
    <Janela titulo="Encaminhar para" onClose={onClose}>
      <label className="relative block"><Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar conversa" placeholder="Buscar conversa" className="h-10 w-full rounded-full border border-border bg-background pl-10 pr-3 text-base outline-none focus:border-primary sm:text-sm" /></label>
      <div className="mt-3 max-h-[46dvh] overflow-y-auto">{conversas.filter((c) => !s || simples(c.contact?.name || "").includes(s)).slice(0, 80).map((c) => { const sim = para.includes(c.id); return (
        <button key={c.id} type="button" aria-pressed={sim} onClick={() => setPara((l) => (sim ? l.filter((x) => x !== c.id) : l.length < 5 ? [...l, c.id] : (toast.error("Escolha até 5 conversas por vez."), l)))} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left hover:bg-muted/60"><Foto id={c.contact?.id} nome={c.contact?.name} url={c.contact?.avatar_url} tamanho={38} /><span className="min-w-0 flex-1 truncate text-sm font-medium">{nomeDe(c.contact)}</span><span className={cn("grid size-5 place-items-center rounded-full border", sim ? "border-primary bg-primary text-primary-foreground" : "border-input")}>{sim && <Check className="size-3.5" />}</span></button>
      ) })}</div>
      <div className="mt-4 flex justify-end"><button type="button" onClick={mandar} disabled={!para.length || indo} className={botao}>{indo && <Girando />} Encaminhar{para.length > 1 ? ` para ${para.length}` : ""}</button></div>
    </Janela>
  )
}

export function NovaEnquete({ onClose, onEnviar }: { onClose: () => void; onEnviar: (c: { pergunta: string; opcoes: string[]; varias: boolean }) => Promise<boolean> }) {
  const [pergunta, setPergunta] = useState(""), [opcoes, setOpcoes] = useState(["", ""]), [varias, setVarias] = useState(true), [indo, setIndo] = useState(false), boas = opcoes.map((o) => o.trim()).filter(Boolean)
  return (
    <Janela titulo="Criar enquete" onClose={onClose}>
      <form onSubmit={async (e) => { e.preventDefault(); setIndo(true); if (await onEnviar({ pergunta, opcoes: boas, varias })) onClose(); setIndo(false) }} className="space-y-4">
        <label className="block"><Rotulo>Pergunta</Rotulo><input autoFocus className={campo} maxLength={250} value={pergunta} onChange={(e) => setPergunta(e.target.value)} /></label>
        <fieldset className="space-y-2"><legend className="mb-1.5 text-sm font-medium">Opções</legend>{opcoes.map((o, i) => <input key={i} aria-label={`Opção ${i + 1}`} className={campo} maxLength={100} placeholder={`Opção ${i + 1}`} value={o} onChange={(e) => setOpcoes((l) => { const n = l.map((x, j) => (j === i ? e.target.value : x)); return n.length < 10 && n.every(Boolean) ? [...n, ""] : n })} />)}</fieldset>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={varias} onChange={(e) => setVarias(e.target.checked)} className="size-4 accent-[var(--primary)]" /> Permitir mais de uma resposta</label>
        <div className="flex justify-end"><button disabled={indo || !pergunta.trim() || new Set(boas).size < 2} className={botao}>{indo && <Girando />} Enviar</button></div>
      </form>
    </Janela>
  )
}

const FUNDOS = ["#1f6f55", "#4c4a8f", "#7a3b56", "#2b5f86", "#8a5a1f", "#3a3a3a"]
/** Publica no status do WhatsApp por 24 horas. */
export function NovoStatus({ onClose }: { onClose: () => void }) {
  const [texto, setTexto] = useState(""), [cor, setCor] = useState(FUNDOS[0]), [arq, setArq] = useState<File | null>(null), [indo, setIndo] = useState(false), [certo, setCerto] = useState(false)
  async function publicar(e: React.FormEvent) {
    e.preventDefault(); setIndo(true)
    const f = new FormData(); f.append("texto", texto); f.append("cor", cor); if (arq) f.append("arquivo", arq)
    const r = await authFetch("/api/whatsapp/status", { method: "POST", body: f }).catch(() => null)
    setIndo(false)
    if (r?.ok) { toast.success("Status publicado."); onClose() } else toast.error(await erroDe(r, "Não foi possível publicar."))
  }
  return (
    <Janela titulo="Publicar no status" onClose={onClose}>
      <form onSubmit={publicar} className="space-y-4">
        <textarea autoFocus aria-label="Texto do status" rows={4} maxLength={700} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={arq ? "Legenda" : "Escreva seu status"} style={arq ? undefined : { background: cor, color: "#fff" }} className="w-full resize-none rounded-2xl border border-input bg-background p-4 text-center text-lg outline-none placeholder:text-white/60" />
        {!arq && <div role="radiogroup" aria-label="Cor de fundo" className="flex gap-2">{FUNDOS.map((c) => <button key={c} type="button" role="radio" aria-checked={cor === c} aria-label={c} onClick={() => setCor(c)} style={{ background: c }} className={cn("size-8 rounded-full border-2", cor === c ? "border-white" : "border-transparent")} />)}</div>}
        <label className="block"><Rotulo nota="ou só texto">Foto ou vídeo MP4, até 4 MB</Rotulo><input type="file" accept="image/jpeg,image/png,image/webp,video/mp4" onChange={(e) => setArq(e.target.files?.[0] || null)} className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-muted file:px-4 file:py-2 file:text-sm file:text-foreground" /></label>
        <label className="flex items-start gap-2 text-[13px] text-muted-foreground"><input type="checkbox" checked={certo} onChange={(e) => setCerto(e.target.checked)} className="mt-0.5 size-4 accent-[var(--primary)]" /> Entendi que isso aparece no status do meu WhatsApp para os contatos do aparelho, por 24 horas.</label>
        <div className="flex justify-end"><button disabled={indo || !certo || (!texto.trim() && !arq)} className={botao}>{indo && <Girando />} Publicar</button></div>
      </form>
    </Janela>
  )
}
