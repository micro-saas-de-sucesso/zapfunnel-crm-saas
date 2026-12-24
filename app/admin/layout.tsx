"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { authFetch, useAuth } from "@/contexts/auth-context"
import { Falhou, Girando } from "@/components/ui/bento"

// Quem protege os dados é o servidor (requireAdmin). Aqui só se escolhe a tela certa.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth(), router = useRouter(), [estado, setEstado] = useState<"" | "ok" | "erro">(""), [vez, setVez] = useState(0), id = user?.id
  useEffect(() => {
    if (loading) return
    if (!id) { router.replace("/login?next=/admin"); return }
    setEstado("")
    authFetch("/api/auth/2fa").then(async (r) => { if (!r.ok) throw 0; const d = await r.json(); if (!d.admin) router.replace("/dashboard"); else if (!d.confirmado) router.replace(`/2fa?redirect=${encodeURIComponent(window.location.pathname)}`); else setEstado("ok") }).catch(() => setEstado("erro"))
  }, [loading, id, router, vez])
  if (estado !== "ok") return <div className="grid h-dvh flex-1 place-items-center bg-background">{estado === "erro" ? <Falhou onTentar={() => setVez((v) => v + 1)} /> : <Girando className="size-6 text-primary" />}</div>
  return <>{children}</>
}
