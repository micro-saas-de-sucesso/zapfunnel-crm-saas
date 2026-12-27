"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { ArrowLeft, Check, Eye, EyeOff, Loader2 } from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { BotaoTema, useTema } from "@/components/shell/tema"
import { ensureHuman, loadTurnstile, TURNSTILE_SITE_KEY } from "@/lib/turnstile-client"

const Google = () => (
  <svg className="size-5" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z" /><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C42 35 44 30 44 24c0-1.3-.1-2.7-.4-3.9z" />
  </svg>
)
export const entradaCls = "w-full rounded-xl border border-input bg-card px-4 py-3 text-base outline-none placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-ring/30 sm:text-sm"
export const acaoCls = "flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground hover:brightness-110 disabled:opacity-60"

export function MolduraEntrada({ titulo, nota, children }: { titulo: string; nota: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[1fr_1.05fr]">
      <main id="conteudo" tabIndex={-1} className="flex flex-col p-5 sm:p-8">
        <div className="flex items-center justify-between"><Link href="/"><Logo /></Link><span className="flex items-center gap-2"><Link href="/" className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Voltar ao site</Link><BotaoTema /></span></div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10"><h1 className="text-3xl font-semibold tracking-tight">{titulo}</h1><p className="mt-2 text-sm text-muted-foreground">{nota}</p>{children}</div>
      </main>
      <aside aria-hidden="true" className="relative hidden overflow-hidden border-l border-border bg-card lg:flex lg:flex-col lg:justify-center lg:px-16">
        <div className="max-w-md">
          <p className="ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-md bg-primary px-4 py-3 text-sm text-primary-foreground">Oi, Camila! Segue o orçamento que combinamos.</p>
          <p className="mt-3 w-fit max-w-[80%] rounded-2xl rounded-bl-md bg-secondary px-4 py-3 text-sm">Gostei. Pode fechar para sexta?</p>
          <div className="mt-8 flex items-center gap-3 rounded-xl border border-primary/40 bg-background p-4"><span className="grid size-9 place-items-center rounded-full bg-primary/15 text-primary"><Check className="size-5" /></span><span className="text-sm"><b className="block font-semibold">Camila mudou para Ganho</b><span className="text-muted-foreground">O cartão anda no funil junto com a conversa.</span></span></div>
        </div>
      </aside>
    </div>
  )
}

export default function AuthExperience({ aviso, onLogin, onGoogle }: { aviso?: string; onLogin: (email: string, senha: string) => Promise<string | void>; onGoogle: () => void }) {
  const [email, setEmail] = useState("")
  const [senha, setSenha] = useState("")
  const [ver, setVer] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState(""), { escuro } = useTema()
  useEffect(() => { loadTurnstile() }, [])

  async function entrar(e: React.FormEvent) {
    e.preventDefault(); setErro(""); setOcupado(true)
    try {
      const gente = await ensureHuman()
      const falha = gente.ok ? await onLogin(email.trim(), senha) : gente.reason || "A verificação contra robôs falhou."
      if (falha) setErro(falha)
    } catch { setErro("Sem conexão com o servidor. Tente de novo.") }
    setOcupado(false)
  }

  return (
    <MolduraEntrada titulo="Entrar" nota="Use a conta que você já tem no ZapFunnel.">
      {aviso && <p role="status" className="mt-5 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">{aviso}</p>}
      <button type="button" onClick={onGoogle} className="mt-7 flex items-center justify-center gap-3 rounded-xl border border-border bg-card py-3.5 text-sm font-medium hover:bg-secondary"><Google /> Entrar com o Google</button>
      <p className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />ou com e-mail<span className="h-px flex-1 bg-border" /></p>
      <form onSubmit={entrar} className="space-y-4">
        <label className="block"><span className="mb-1.5 block text-sm font-medium">E-mail</span><input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@empresa.com.br" className={entradaCls} /></label>
        <div>
          <div className="mb-1.5 flex justify-between text-sm"><label htmlFor="senha" className="font-medium">Senha</label><Link href="/redefinir-senha" className="text-primary hover:underline">Esqueci a senha</Link></div>
          <div className="relative"><input id="senha" type={ver ? "text" : "password"} required autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} className={`${entradaCls} pr-12`} /><button type="button" onClick={() => setVer(!ver)} aria-label={ver ? "Esconder senha" : "Mostrar senha"} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted-foreground hover:text-foreground">{ver ? <EyeOff className="size-5" /> : <Eye className="size-5" />}</button></div>
        </div>
        {erro && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{erro}</p>}
        {TURNSTILE_SITE_KEY && <div className="cf-turnstile min-h-[65px]" data-sitekey={TURNSTILE_SITE_KEY} data-theme={escuro ? "dark" : "light"} data-language="pt-br" data-size="flexible" />}
        <button disabled={ocupado} className={acaoCls}>{ocupado && <Loader2 className="size-4 animate-spin" />} Entrar</button>
      </form>
    </MolduraEntrada>
  )
}
