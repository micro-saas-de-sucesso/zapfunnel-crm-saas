"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { acaoCls, entradaCls, MolduraEntrada } from "@/components/auth-experience"
import { supabase } from "@/lib/supabase"
import { useTema } from "@/components/shell/tema"
import { ensureHuman, loadTurnstile, TURNSTILE_SITE_KEY } from "@/lib/turnstile-client"

export default function RedefinirSenha() {
  const router = useRouter()
  const [fase, setFase] = useState<"pedir" | "enviado" | "trocar">("pedir")
  const [email, setEmail] = useState("")
  const [senha, setSenha] = useState("")
  const [repete, setRepete] = useState("")
  const [erro, setErro] = useState("")
  const [ocupado, setOcupado] = useState(false), { escuro } = useTema()

  useEffect(() => {
    loadTurnstile()
    // o link do e-mail volta com a prova no endereço e o Supabase avisa
    if (/error_code|error=/.test(window.location.hash + window.location.search)) setErro("Este link venceu ou já foi usado. Peça outro.")
    if (/type=recovery/.test(window.location.hash)) setFase("trocar")
    const { data } = supabase.auth.onAuthStateChange((e) => { if (e === "PASSWORD_RECOVERY") setFase("trocar") })
    return () => data.subscription.unsubscribe()
  }, [])

  async function pedir(e: React.FormEvent) {
    e.preventDefault(); setErro(""); setOcupado(true)
    const gente = await ensureHuman()
    if (!gente.ok) { setOcupado(false); return setErro(gente.reason || "A verificação falhou.") }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/redefinir-senha` })
    setOcupado(false)
    if (error) setErro(/rate|seconds/i.test(error.message) ? "Espere um minuto antes de pedir outro link." : "Não foi possível enviar agora."); else setFase("enviado")
  }
  async function trocar(e: React.FormEvent) {
    e.preventDefault(); setErro("")
    if (senha.length < 10) return setErro("Use ao menos 10 caracteres.")
    if (senha !== repete) return setErro("As senhas não são iguais.")
    setOcupado(true)
    const { error } = await supabase.auth.updateUser({ password: senha })
    setOcupado(false)
    if (error) return setErro(/session/i.test(error.message) ? "O link venceu. Peça outro." : "Não foi possível trocar. Escolha outra senha.")
    toast.success("Senha trocada."); router.push("/dashboard")
  }
  const Erro = erro && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{erro}</p>

  if (fase === "enviado") return <MolduraEntrada titulo="Veja seu e-mail" nota={`Se ${email} tiver conta, o link para criar outra senha chega em instantes. Confira também o spam.`}><Link href="/login" className="mt-6 text-sm font-medium text-primary hover:underline">Voltar para a entrada</Link></MolduraEntrada>
  if (fase === "trocar") return (
    <MolduraEntrada titulo="Crie outra senha" nota="Ao menos 10 caracteres.">
      <form onSubmit={trocar} className="mt-7 space-y-4">
        <label className="block"><span className="mb-1.5 block text-sm font-medium">Senha nova</span><input type="password" required autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} className={entradaCls} /></label>
        <label className="block"><span className="mb-1.5 block text-sm font-medium">Repita a senha</span><input type="password" required autoComplete="new-password" value={repete} onChange={(e) => setRepete(e.target.value)} className={entradaCls} /></label>
        {Erro}<button disabled={ocupado} className={acaoCls}>{ocupado && <Loader2 className="size-4 animate-spin" />} Salvar senha</button>
      </form>
    </MolduraEntrada>
  )
  return (
    <MolduraEntrada titulo="Esqueci a senha" nota="Mandamos um link para você criar outra.">
      <form onSubmit={pedir} className="mt-7 space-y-4">
        <label className="block"><span className="mb-1.5 block text-sm font-medium">E-mail da conta</span><input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={entradaCls} /></label>
        {Erro}
        {TURNSTILE_SITE_KEY && <div className="cf-turnstile min-h-[65px]" data-sitekey={TURNSTILE_SITE_KEY} data-theme={escuro ? "dark" : "light"} data-language="pt-br" data-size="flexible" />}
        <button disabled={ocupado} className={acaoCls}>{ocupado && <Loader2 className="size-4 animate-spin" />} Enviar link</button>
        <Link href="/login" className="block text-center text-sm text-muted-foreground hover:text-foreground">Voltar para a entrada</Link>
      </form>
    </MolduraEntrada>
  )
}
