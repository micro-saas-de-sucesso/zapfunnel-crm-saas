"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { BarChart3, Check, FileText, ImageIcon, Lock, MapPin, Mic, Paperclip, Pencil, Plus, Send, Smile, Sparkles, Sticker, Trash2, UserRound, X } from "lucide-react"
import { toast } from "sonner"
import { authFetch } from "@/contexts/auth-context"
import { usePlan } from "@/hooks/use-plan"
import { Girando } from "@/components/ui/bento"
import { cn } from "@/lib/utils"
import { Emojis } from "./emojis"
import { EscolherContato, simples } from "./escolher-contato"
import { Flutua, ItemMenu } from "./flutua"
import { Janela } from "./janela"
import { NovaEnquete } from "./janelas-conversa"
import { Resumo, type Msg } from "./mensagem"

export type Participante = { id: string; fone: string; nome: string }

const FOTOS = "image/jpeg,image/png,image/webp,video/mp4", ACEITA = "image/jpeg,image/png,image/webp,video/mp4,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.zip", TETO = 4 * 1024 * 1024
const rascunhos = new Map<string, string>()

/** Caixa de escrever: texto, anexo, áudio gravado, sugestão da IA e edição. */
export function Escrever({ onEditarUltima, conversa, editando, citada, onCancelar, onEnviar, onEspecial, arquivo, setArquivo, participantes }: { onEditarUltima: () => void; citada: Msg | null; onEspecial: (corpo: Record<string, unknown> | FormData) => Promise<boolean>; participantes?: Participante[]; conversa: string; editando: Msg | null; onCancelar: () => void; onEnviar: (texto: string, arquivo: File | null, marcados?: string[]) => Promise<boolean>; arquivo: File | null; setArquivo: (f: File | null) => void }) {
  const { aiReplies, requiredPlanLabel } = usePlan()
  const [texto, setTexto] = useState(""), [enviando, setEnviando] = useState(false), [ia, setIa] = useState(false), [segundos, setSegundos] = useState<number | null>(null), [previa, setPrevia] = useState(""), [menu, setMenu] = useState<{ qual: "mais" | "emoji"; r: DOMRect } | null>(null), [janela, setJanela] = useState<"contato" | "enquete" | null>(null), [arroba, setArroba] = useState<string | null>(null)
  const area = useRef<HTMLTextAreaElement>(null), escolher = useRef<HTMLInputElement>(null), figurinha = useRef<HTMLInputElement>(null), avisado = useRef(0), gravador = useRef<{ r: MediaRecorder; vale: boolean } | null>(null)

  useEffect(() => { setTexto(rascunhos.get(conversa) || ""); return () => { if (gravador.current) { gravador.current.vale = false; gravador.current.r.stop() } } }, [conversa])
  useEffect(() => { if (editando) { setTexto(editando.body); area.current?.focus() } }, [editando])
  useEffect(() => { if (citada) area.current?.focus() }, [citada])
  useEffect(() => { const a = area.current; if (a) { a.style.height = "auto"; a.style.height = `${Math.min(a.scrollHeight, 140)}px` } }, [texto])
  useEffect(() => { if (!arquivo?.type.startsWith("image/")) return setPrevia(""); const u = URL.createObjectURL(arquivo); setPrevia(u); return () => URL.revokeObjectURL(u) }, [arquivo])
  useEffect(() => { if (segundos === null) return; const t = setTimeout(() => (segundos >= 300 ? gravador.current?.r.stop() : setSegundos(segundos + 1)), 1000); return () => clearTimeout(t) }, [segundos])

  function mudar(v: string) {
    setTexto(v); if (!editando) rascunhos.set(conversa, v)
    if (participantes?.length) { const at = /(?:^|\s)@([\p{L}\d]{0,20})$/u.exec(v.slice(0, area.current?.selectionStart ?? v.length)); setArroba(at ? simples(at[1]) : null) }
    if (v && Date.now() - avisado.current > 4000) { avisado.current = Date.now(); authFetch("/api/whatsapp/typing", { method: "POST", body: JSON.stringify({ conversation_id: conversa, state: "composing" }) }).catch(() => {}) }
  }
  async function enviar(arq = arquivo) {
    const t = texto.trim()
    if (enviando || (!t && !arq)) return
    setEnviando(true); setTexto(""); rascunhos.delete(conversa)
    // no WhatsApp a marcação vai com o código da pessoa; na tela aparece o nome
    const marcados: string[] = []
    let sai = t
    for (const p of [...(participantes || [])].filter((p) => p.nome).sort((a, b) => b.nome.length - a.nome.length)) if (sai.includes(`@${p.nome}`)) { sai = sai.replaceAll(`@${p.nome}`, `@${p.id.split("@")[0]}`); marcados.push(p.id.replace(/@s\.whatsapp\.net$/, "")) }
    const ok = await onEnviar(sai, arq, marcados)
    setEnviando(false)
    if (!ok) { setTexto(t); rascunhos.set(conversa, t) }
    area.current?.focus()
  }
  function anexar(f?: File | null) {
    if (escolher.current) escolher.current.value = ""
    if (!f) return
    if (f.size > TETO) return toast.error("O arquivo passa de 4 MB. Envie pelo celular ou mande um link.")
    setArquivo(f); area.current?.focus()
  }
  function inserir(t: string) {
    const a = area.current, i = a?.selectionStart ?? texto.length, f = a?.selectionEnd ?? i
    mudar(texto.slice(0, i) + t + texto.slice(f)); requestAnimationFrame(() => { a?.focus(); a?.setSelectionRange(i + t.length, i + t.length) })
  }
  function marcar(p: Participante) {
    const i = area.current?.selectionStart ?? texto.length, antes = texto.slice(0, i).replace(/@[\p{L}\d]*$/u, `@${p.nome} `)
    setArroba(null); setTexto(antes + texto.slice(i)); rascunhos.set(conversa, antes + texto.slice(i)); area.current?.focus()
  }
  async function especial(corpo: Record<string, unknown> | FormData) { setEnviando(true); const ok = await onEspecial(corpo); setEnviando(false); return ok }
  function localizar() {
    if (!navigator.geolocation) return toast.error("Este navegador não informa a localização.")
    navigator.geolocation.getCurrentPosition((p) => { if (confirm("Enviar a sua localização atual nesta conversa?")) especial({ tipo: "localizacao", lat: p.coords.latitude, lng: p.coords.longitude }) }, () => toast.error("Libere a localização neste navegador para enviar."), { timeout: 10000 })
  }
  function anexo(f?: File) {
    if (figurinha.current) figurinha.current.value = ""
    if (!f) return
    if (f.size > TETO) return toast.error("A imagem passa de 4 MB.")
    const d = new FormData(); d.append("tipo", "figurinha"); d.append("arquivo", f); especial(d)
  }
  const abrirArquivo = (aceita: string) => { setMenu(null); if (escolher.current) { escolher.current.accept = aceita; escolher.current.click() } }
  async function sugerir() {
    setIa(true)
    const r = await authFetch("/api/ia/sugestao", { method: "POST", body: JSON.stringify({ conversation_id: conversa }) }).catch(() => null), d = await r?.json().catch(() => ({}))
    setIa(false)
    if (d?.texto) { mudar(d.texto); area.current?.focus() } else toast.error(d?.error || "A IA não respondeu agora.")
  }
  async function gravar() {
    const som = await navigator.mediaDevices?.getUserMedia({ audio: true }).catch(() => null)
    if (!som) return toast.error("Libere o microfone neste navegador para gravar.")
    const mime = ["audio/ogg;codecs=opus", "audio/webm;codecs=opus", "audio/mp4"].find((m) => MediaRecorder.isTypeSupported(m)), r = new MediaRecorder(som, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 32000 }), partes: Blob[] = [], eu = { r, vale: true }
    gravador.current = eu
    r.ondataavailable = (e) => { if (e.data.size) partes.push(e.data) }
    r.onstop = async () => {
      som.getTracks().forEach((t) => t.stop()); gravador.current = null; setSegundos(null)
      if (!eu.vale || !partes.length) return
      const tipo = (r.mimeType || "audio/webm").split(";")[0]
      setEnviando(true); await onEnviar("", new File(partes, `audio.${tipo.split("/")[1]}`, { type: tipo })); setEnviando(false)
    }
    r.start(1000); setSegundos(0)
  }
  const redondo = "grid size-10 shrink-0 place-items-center rounded-full transition disabled:opacity-40"

  if (segundos !== null) return (
    <div className="mx-2 mb-2 flex items-center gap-3 rounded-[26px] bg-[var(--wa-campo)] p-1.5 md:mx-4 md:mb-4">
      <button type="button" aria-label="Descartar a gravação" onClick={() => { if (gravador.current) { gravador.current.vale = false; gravador.current.r.stop() } }} className={cn(redondo, "text-destructive hover:bg-destructive/10")}><Trash2 className="size-5" /></button>
      <span role="status" className="flex flex-1 items-center gap-2 text-sm"><span className="size-2.5 animate-pulse rounded-full bg-destructive" /> Gravando <span className="font-mono tabular-nums">{Math.floor(segundos / 60)}:{String(segundos % 60).padStart(2, "0")}</span></span>
      <button type="button" aria-label="Enviar o áudio" onClick={() => gravador.current?.r.stop()} className={cn(redondo, "bg-primary text-primary-foreground")}><Send className="size-4" /></button>
    </div>
  )
  const quais = arroba === null ? [] : (participantes || []).filter((p) => p.nome && simples(p.nome).includes(arroba)).slice(0, 6)
  return (
    <div className="relative px-2 pb-2 md:px-4 md:pb-4">
      {quais.length > 0 && <div role="listbox" aria-label="Marcar alguém" className="absolute inset-x-4 bottom-full z-10 mb-1 rounded-2xl border border-border bg-popover p-1.5 shadow-2xl">{quais.map((p) => <button key={p.id} type="button" role="option" aria-selected={false} onMouseDown={(e) => { e.preventDefault(); marcar(p) }} className="block w-full truncate rounded-xl px-3 py-2 text-left text-[13px] hover:bg-muted">{p.nome}</button>)}</div>}
      <div className="rounded-[26px] bg-[var(--wa-campo)] shadow-lg">
        {(editando || citada) && <div className="flex items-center gap-2 px-3 pt-3"><div className="min-w-0 flex-1 rounded-lg border-l-4 border-[var(--wa-link)] bg-[var(--wa-cava)] px-3 py-1.5 text-[12.5px]"><span className="flex items-center gap-1.5 font-medium text-[var(--wa-link)]">{editando ? <><Pencil className="size-3" /> Editando a mensagem</> : citada!.direction === "out" ? "Você" : citada!.extra?.n || "Respondendo"}</span><span className="block truncate text-foreground/65"><Resumo texto={(editando || citada)!.body} /></span></div><button type="button" aria-label={editando ? "Cancelar a edição" : "Cancelar a resposta"} onClick={() => { onCancelar(); if (editando) setTexto("") }} className="grid size-9 place-items-center rounded-full hover:bg-foreground/10"><X className="size-4" /></button></div>}
        {arquivo && <div className="mx-3 mt-3 flex items-center gap-3 rounded-2xl bg-[var(--wa-cava)] p-2">{previa ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={previa} alt="" className="size-14 rounded-xl object-cover" /> : <span className="grid size-14 place-items-center rounded-xl bg-foreground/10"><Paperclip className="size-5" /></span>}<span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{arquivo.name}</span><span className="text-[11px] text-muted-foreground">{(arquivo.size / 1024 / 1024).toFixed(1).replace(".", ",")} MB. Escreva uma legenda se quiser.</span></span><button type="button" aria-label="Tirar o anexo" onClick={() => setArquivo(null)} className="grid size-9 place-items-center rounded-full hover:bg-foreground/10"><X className="size-4" /></button></div>}
        <input ref={escolher} type="file" hidden onChange={(e) => anexar(e.target.files?.[0])} /><input ref={figurinha} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(e) => anexo(e.target.files?.[0])} />
        <form onSubmit={(e) => { e.preventDefault(); enviar() }} className="flex items-end gap-0.5 p-1.5">
          {!editando && <button type="button" aria-label="Anexar" title="Anexar" onClick={(e) => setMenu({ qual: "mais", r: e.currentTarget.getBoundingClientRect() })} className={cn(redondo, "hover:bg-foreground/10")}><Plus className="size-6" /></button>}
          <button type="button" aria-label="Emojis" title="Emojis" onClick={(e) => setMenu({ qual: "emoji", r: e.currentTarget.getBoundingClientRect() })} className={cn(redondo, "hover:bg-foreground/10")}><Smile className="size-[22px]" /></button>
          <textarea ref={area} rows={1} aria-label="Mensagem" maxLength={4000} value={texto} onChange={(e) => mudar(e.target.value)} placeholder={arquivo ? "Legenda" : innerWidth < 480 ? "Mensagem" : "Digite uma mensagem"} enterKeyHint="send"
            onPaste={(e) => { const f = e.clipboardData.files[0]; if (f && !editando) { e.preventDefault(); anexar(f) } }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (quais.length) marcar(quais[0]); else enviar() } if (e.key === "ArrowUp" && !texto && !editando && !arquivo) { e.preventDefault(); onEditarUltima() } if (e.key === "Escape") { if (arroba !== null) setArroba(null); else if (editando || citada) { onCancelar(); if (editando) setTexto("") } } }}
            className="max-h-36 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-base leading-6 outline-none placeholder:text-foreground/45 sm:text-[15px]" />
          {!editando && (aiReplies ? <button type="button" onClick={sugerir} disabled={ia} aria-label="Sugerir resposta com IA" title="Sugerir resposta com IA" className={cn(redondo, "text-lilas hover:bg-lilas/10")}><Sparkles className={cn("size-5", ia && "animate-pulse")} /></button> : <Link href="/gerenciar-plano" aria-label={`Respostas com IA, plano ${requiredPlanLabel("aiReplies")}`} title={`Respostas com IA: plano ${requiredPlanLabel("aiReplies")}`} className={cn(redondo, "text-muted-foreground hover:bg-foreground/10")}><Lock className="size-4" /></Link>)}
          {texto.trim() || arquivo || editando ? <button aria-label={editando ? "Salvar a edição" : "Enviar"} disabled={enviando || (!texto.trim() && !arquivo)} className={cn(redondo, "bg-[var(--wa-link)] text-black hover:brightness-110")}>{enviando ? <Girando /> : editando ? <Check className="size-4" /> : <Send className="size-4" />}</button>
            : <button type="button" aria-label="Gravar áudio" title="Gravar áudio" disabled={enviando} onClick={gravar} className={cn(redondo, "hover:bg-foreground/10")}>{enviando ? <Girando /> : <Mic className="size-[22px]" />}</button>}
        </form>
      </div>
      {menu && <Flutua ancora={menu.r} onClose={() => setMenu(null)} rotulo={menu.qual === "mais" ? "O que enviar" : "Emojis"} className={menu.qual === "mais" ? "w-56" : ""}>{menu.qual === "emoji" ? <Emojis onEscolher={inserir} /> : <>
        <ItemMenu icone={FileText} onClick={() => abrirArquivo(ACEITA)}>Documento</ItemMenu>
        <ItemMenu icone={ImageIcon} onClick={() => abrirArquivo(FOTOS)}>Fotos e vídeos</ItemMenu>
        <ItemMenu icone={UserRound} onClick={() => { setMenu(null); setJanela("contato") }}>Contato</ItemMenu>
        <ItemMenu icone={BarChart3} onClick={() => { setMenu(null); setJanela("enquete") }}>Enquete</ItemMenu>
        <ItemMenu icone={MapPin} onClick={() => { setMenu(null); localizar() }}>Localização</ItemMenu>
        <ItemMenu icone={Sticker} onClick={() => { setMenu(null); figurinha.current?.click() }}>Nova figurinha</ItemMenu>
      </>}</Flutua>}
      {janela === "enquete" && <NovaEnquete onClose={() => setJanela(null)} onEnviar={(c) => especial({ tipo: "enquete", ...c })} />}
      {janela === "contato" && <Janela titulo="Enviar contato" onClose={() => setJanela(null)}><EscolherContato onEscolher={async (p) => { if (!p.phone) return toast.error("Este contato não tem número."); setJanela(null); await especial({ tipo: "contato", contato: p.id }) }} /></Janela>}
    </div>
  )
}
