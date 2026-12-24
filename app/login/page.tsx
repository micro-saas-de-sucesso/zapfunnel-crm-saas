"use client"

import { Suspense, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { authFetch, useAuth } from "@/contexts/auth-context"
import AuthExperience from "@/components/auth-experience"
import { destinoSeguro } from "@/lib/destino"

const ADMINS = (process.env.NEXT_PUBLIC_ADMIN_EMAILS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)

export default function LoginPage() { return <Suspense fallback={null}><Entrar /></Suspense> }

function Entrar() {
  const router = useRouter()
  const params = useSearchParams()
  const { user, loading, signIn, signInWithGoogle, signOut } = useAuth()
  const [aviso, setAviso] = useState("")
  const next = params.get("next")
  const destino = (email?: string | null) => destinoSeguro(next, email && ADMINS.includes(email.toLowerCase()) ? "/admin" : "/dashboard")

  // Volta do Google: o cadastro é fechado, então conta que acabou de nascer é desfeita aqui.
  useEffect(() => {
    if (loading || !user) return
    let vivo = true
    ;(async () => {
      if (params.get("google")) {
        const d = await authFetch("/api/conta/novo-google", { method: "POST" }).then((r) => r.json()).catch(() => ({}))
        if (d.desfeita) { await signOut(); if (vivo) { setAviso("Este e-mail do Google ainda não tem conta no ZapFunnel. Fale com a equipe no chat para criar a sua."); router.replace("/login") } return }
      }
      if (vivo) router.replace(destino(user.email))
    })()
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user])

  async function entrar(email: string, senha: string) {
    const { error } = await signIn(email, senha)
    if (error) return /invalid login/i.test(error.message || "") ? "E-mail ou senha incorretos." : /rate|too many/i.test(error.message || "") ? "Muitas tentativas. Espere alguns minutos." : "Não foi possível entrar agora."
  }
  return <AuthExperience aviso={aviso} onLogin={entrar} onGoogle={async () => { const { error } = await signInWithGoogle(next); if (error) setAviso("O Google não respondeu. Entre com e-mail e senha.") }} />
}
