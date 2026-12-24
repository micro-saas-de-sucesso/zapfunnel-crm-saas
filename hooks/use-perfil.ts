"use client"

import { useEffect, useSyncExternalStore } from "react"
import { authFetch, useAuth } from "@/contexts/auth-context"

// Nome e foto de quem está usando, guardados para não piscar a cada troca de tela.
type Perfil = { dono: string; full_name?: string; avatar_url?: string }
let perfil: Perfil = { dono: "" }
const ouvintes = new Set<() => void>(), ouvir = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f) } }

export function mudarPerfil(p: Partial<Perfil>) { perfil = { ...perfil, ...p }; ouvintes.forEach((f) => f()) }

export function usePerfil() {
  const { user } = useAuth(), p = useSyncExternalStore(ouvir, () => perfil, () => perfil)
  useEffect(() => {
    if (!user || perfil.dono === user.id) return
    perfil = { dono: user.id }
    authFetch("/api/profile").then((r) => (r.ok ? r.json() : null)).then((d) => { if (d?.profile && perfil.dono === user.id) mudarPerfil({ full_name: d.profile.full_name || "", avatar_url: d.profile.avatar_url || "" }) }).catch(() => { perfil = { dono: "" } })
  }, [user])
  const meu = p.dono === user?.id ? p : { dono: "" } as Perfil, m = user?.user_metadata || {}
  return { email: user?.email || "", nome: meu.full_name || m.full_name || m.name || user?.email?.split("@")[0] || "Usuário", foto: meu.avatar_url || m.avatar_url || m.picture || "" }
}
