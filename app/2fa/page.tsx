"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Loader2 } from "lucide-react"
import { acaoCls, entradaCls, MolduraEntrada } from "@/components/auth-experience"
import { authFetch, useAuth } from "@/contexts/auth-context"
import { destinoSeguro } from "@/lib/destino"

export default function SegundaEtapa() {
  const { user, loading } = useAuth()
  const [desafio, setDesafio] = useState(""), [codigo, setCodigo] = useState(""), [ocupado, setOcupado] = useState(true), [erro, setErro] = useState(""), pediu = useRef(false)
  const ir = () => window.location.replace(destinoSeguro(new URLSearchParams(window.location.search).get("redirect")))

  const pedir = useCallback(async () => {
    setOcupado(true); setErro("")
    const e = await authFetch("/api/auth/2fa").then((r) => (r.ok ? r.json() : null)).catch(() => null)
    if (e && (!e.admin || e.confirmado)) return ir()
    const d = await authFetch("/api/auth/2fa", { method: "POST", body: "{}" }).then((r) => r.json()).catch(() => null)
    setOcupado(false)
    if (d?.desafio) setDesafio(d.desafio); else setErro(d?.error || "Sem conexão com o servidor.")
  }, [])
  useEffect(() => { if (loading || pediu.current) return; pediu.current = true; if (user) pedir(); else window.location.replace("/login") }, [loading, user, pedir])

  async function conferir(e: React.FormEvent) {
    e.preventDefault(); setOcupado(true); setErro("")
    const r = await authFetch("/api/auth/2fa", { method: "POST", body: JSON.stringify({ desafio, codigo }) }).catch(() => null)
    if (r?.ok) return ir()
    setOcupado(false); setCodigo(""); setErro((await r?.json().catch(() => null))?.error || "Sem conexão com o servidor.")
  }
  return (
    <MolduraEntrada titulo="Confirme que é você" nota={desafio ? "Digite os 6 números que o @SecSaaS_Bot mandou no seu Telegram." : erro ? "O código não foi enviado." : "Enviando o código para o seu Telegram."}>
      <form onSubmit={conferir} className="mt-7 space-y-4">
        {desafio && <input autoFocus aria-label="Código de 6 números" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))} className={`${entradaCls} text-center text-2xl tracking-[.4em] sm:text-2xl`} />}
        {erro && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{erro}</p>}
        {desafio && <button disabled={ocupado || codigo.length !== 6} className={acaoCls}>{ocupado && <Loader2 className="size-4 animate-spin" />} Confirmar</button>}
        <button type="button" disabled={ocupado} onClick={pedir} className="w-full text-sm text-muted-foreground hover:text-foreground disabled:opacity-50">{ocupado && !desafio ? "Aguarde" : "Mandar outro código"}</button>
      </form>
    </MolduraEntrada>
  )
}
