"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import { Loader2, MessageCircle, Send, X } from "lucide-react"
import { ROTAS_DO_SITE } from "@/lib/tema"
import { cn } from "@/lib/utils"
import { Simbolo } from "@/components/brand/logo"
import { useAuth } from "@/contexts/auth-context"

// Chat do site. As mensagens caem na caixa "ZapFunnel" do Chatwoot e a resposta volta aqui.
// Qualquer botão abre com texto pronto: window.dispatchEvent(new CustomEvent("zf:chat", { detail: "texto" }))
type Msg = { id: string; role: "user" | "agent"; content: string; falhou?: boolean }
const GUARDADO = "zf-chat"
const PERGUNTAS = ["Quero conhecer os planos", "Quero uma conta no ZapFunnel", "Preciso de ajuda com a minha conta"]
const ler = (): { visitante?: string; conversa?: string } => { try { return JSON.parse(localStorage.getItem(GUARDADO) || "{}") } catch { return {} } }
export const abrirChat = (texto = "") => window.dispatchEvent(new CustomEvent("zf:chat", { detail: texto }))
/** Usado pelos formulários do site: cai na mesma conversa do chat. Devolve o erro, ou texto vazio se deu certo. */
export async function mandarPedido({ texto, nome, email }: { texto: string; nome?: string; email?: string }): Promise<string> {
  try {
    const r = await fetch("/api/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...ler(), message: texto, name: nome, email }) }), d = await r.json()
    if (!r.ok) return d.error || "Não foi possível enviar agora."
    try { localStorage.setItem(GUARDADO, JSON.stringify({ visitante: d.visitante, conversa: d.conversa })) } catch { /* sem armazenamento */ }
    return ""
  } catch { return "Sem conexão. Confira a internet e tente de novo." }
}

export default function ChatwootLoader() {
  const caminho = usePathname()
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [texto, setTexto] = useState("")
  const [enviando, setEnviando] = useState(false)
  const [fora, setFora] = useState(false)
  const ids = useRef<{ visitante?: string; conversa?: string }>({})
  const lista = useRef<HTMLDivElement>(null)
  const entrada = useRef<HTMLTextAreaElement>(null)
  const botao = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    ids.current = ler()
    const abrir = (e: Event) => { ids.current = { ...ids.current, ...ler() }; setOpen(true); const t = (e as CustomEvent).detail; if (t) setTexto(t) }
    window.addEventListener("zf:chat", abrir)
    return () => window.removeEventListener("zf:chat", abrir)
  }, [])
  useEffect(() => { lista.current?.scrollTo({ top: lista.current.scrollHeight }) }, [msgs, open])

  const buscar = useCallback(async () => {
    const { visitante = "", conversa = "" } = ids.current
    const r = await fetch(`/api/support?visitante=${visitante}&conversa=${conversa}`, { cache: "no-store" }).catch(() => null)
    if (!r?.ok) return
    const d = await r.json()
    setFora(d.ligado === false)
    if (d.messages?.length) setMsgs((a) => [...d.messages, ...a.filter((m) => m.falhou)])
  }, [])
  useEffect(() => {
    if (!open) return
    buscar(); entrada.current?.focus()
    const t = setInterval(() => { if (!document.hidden) buscar() }, 5000)
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); botao.current?.focus() } }
    window.addEventListener("keydown", esc)
    return () => { clearInterval(t); window.removeEventListener("keydown", esc) }
  }, [open, buscar])

  async function enviar(t: string) {
    const corpo = t.trim()
    if (!corpo || enviando) return
    setTexto(""); setEnviando(true)
    const id = `t${Date.now()}`
    setMsgs((m) => [...m, { id, role: "user", content: corpo }])
    try {
      const r = await fetch("/api/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...ids.current, message: corpo, name: user?.user_metadata?.full_name, email: user?.email }) })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error)
      ids.current = { visitante: d.visitante, conversa: d.conversa }
      try { localStorage.setItem(GUARDADO, JSON.stringify(ids.current)) } catch { /* sem armazenamento */ }
      if (d.messages?.length) setMsgs(d.messages)
    } catch { setMsgs((m) => m.map((x) => (x.id === id ? { ...x, falhou: true } : x))) }
    setEnviando(false)
  }

  // no painel do celular o canto é da barra de navegação e do campo de mensagem
  const noPainel = ![...ROTAS_DO_SITE, "/login", "/redefinir-senha"].includes(caminho)
  if (caminho === "/2fa" || (noPainel && !open)) return null

  return (
    <>
      <button ref={botao} onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={open ? "Fechar conversa" : "Falar com a equipe"}
        className={cn("fixed bottom-4 right-4 z-[90] flex h-13 items-center gap-2.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-lg shadow-black/40 transition hover:brightness-110 sm:bottom-6 sm:right-6", open && "max-sm:hidden")}>
        {open ? <X className="size-5" /> : <MessageCircle className="size-5" />}<span className={cn("max-sm:sr-only", open && "sr-only")}>Fale com a gente</span>
      </button>
      {open && (
        <section role="dialog" aria-label="Conversa com a equipe" className="fixed inset-0 z-[95] flex flex-col overflow-hidden bg-card text-foreground sm:inset-auto sm:bottom-24 sm:right-6 sm:h-[min(560px,calc(100dvh-8rem))] sm:w-[372px] sm:rounded-2xl sm:border sm:border-border sm:shadow-2xl sm:shadow-black/50">
          <header className="flex items-center gap-3 border-b border-border px-4 py-3.5">
            <Simbolo size={34} />
            <div className="min-w-0 flex-1"><h2 className="text-sm font-semibold">Equipe ZapFunnel</h2><p className="text-xs text-muted-foreground">Uma pessoa lê e responde por aqui</p></div>
            <button onClick={() => { setOpen(false); botao.current?.focus() }} aria-label="Fechar" className="grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-5" /></button>
          </header>
          <div ref={lista} aria-live="polite" className="flex-1 space-y-2.5 overflow-y-auto bg-background p-4">
            <p className="max-w-[85%] rounded-2xl rounded-bl-md bg-secondary px-3.5 py-2.5 text-sm leading-relaxed">Oi! Conte o que você precisa. Pode fechar esta janela: a resposta fica guardada aqui.</p>
            {msgs.map((m) => (
              <div key={m.id} className={cn("max-w-[85%]", m.role === "user" && "ml-auto")}>
                <p className={cn("whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed", m.role === "user" ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-secondary")}>{m.content}</p>
                {m.falhou && <button onClick={() => { setMsgs((a) => a.filter((x) => x.id !== m.id)); enviar(m.content) }} className="mt-1 text-xs font-medium text-destructive underline">Não foi enviada. Tentar de novo</button>}
              </div>
            ))}
            {!msgs.length && !fora && <div className="flex flex-col items-end gap-2 pt-2">{PERGUNTAS.map((p) => <button key={p} onClick={() => enviar(p)} className="rounded-2xl rounded-br-md border border-primary/40 px-3.5 py-2 text-sm text-primary hover:bg-primary/10">{p}</button>)}</div>}
            {fora && <p className="rounded-xl border border-border p-3 text-sm text-muted-foreground">O chat está fora do ar agora. Tente mais tarde.</p>}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); enviar(texto) }} className="flex items-end gap-2 border-t border-border p-3">
            <textarea ref={entrada} rows={1} aria-label="Mensagem" maxLength={4000} disabled={fora} value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(texto) } }} placeholder="Escreva sua mensagem"
              className="field-sizing-content max-h-32 min-h-11 flex-1 resize-none rounded-xl border border-input bg-background px-3.5 py-2.5 text-base outline-none focus:border-primary focus:ring-2 focus:ring-ring/30 sm:text-sm" />
            <button aria-label="Enviar" disabled={enviando || fora || !texto.trim()} className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground hover:brightness-110 disabled:opacity-40">{enviando ? <Loader2 className="size-5 animate-spin" /> : <Send className="size-5" />}</button>
          </form>
        </section>
      )}
    </>
  )
}
