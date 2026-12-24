"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { authFetch } from "@/contexts/auth-context"

export type Andamento = { estado: "andando" | "pronto"; feitas: number; total: number; mensagens: number; conversas: number; fim?: string | null }
export type Numero = { id: string; label: string | null; phone: string | null; status: string; connected_at: string | null; servidor: "ok" | "fora"; nome: string; foto: string; sync: Andamento | null; conversas: number; ultima: string | null }

/** Lê os números da conta e traz as conversas do aparelho em fatias, mostrando o andamento. */
export function useSincronia(aoAvancar?: () => void) {
  const [numeros, setNumeros] = useState<Numero[] | null>(null), [limite, setLimite] = useState(1), [habilitado, setHabilitado] = useState(true), [falhou, setFalhou] = useState(false), [andamento, setAndamento] = useState<(Andamento & { id: string }) | null>(null)
  const vivo = useRef(true), rodando = useRef(false), avancar = useRef(aoAvancar)
  avancar.current = aoAvancar

  const carregar = useCallback(async (): Promise<Numero[]> => {
    const r = await authFetch("/api/whatsapp/connection").catch(() => null)
    if (!vivo.current) return []
    if (!r?.ok) { setFalhou(true); return [] }
    const d = await r.json(), n: Numero[] = (d.connections || []).filter((c: Numero) => c.status !== "pending")
    setNumeros(n); setLimite(d.limit ?? 1); setHabilitado(d.habilitado !== false); setFalhou(false)
    return n
  }, [])

  /** Recém-conectado, o aparelho ainda está mandando as conversas: por isso repete algumas vezes. */
  const sincronizar = useCallback(async (id?: string, voltas = 1) => {
    const alvos = id ? [id] : (numeros || []).filter((n) => n.status === "connected").map((n) => n.id)
    if (rodando.current || !alvos.length) return
    rodando.current = true
    let conversas = 0
    try {
      for (const alvo of alvos) for (let volta = 0; volta < voltas; volta++) {
        if (volta) await new Promise((ok) => setTimeout(ok, 12000))
        for (let i = 0; i < 80 && vivo.current; i++) {
          const r = await authFetch("/api/whatsapp/sync-history", { method: "POST", body: JSON.stringify({ id: alvo }) }).catch(() => null), d = await r?.json().catch(() => null)
          if (!r?.ok || !d) throw new Error(d?.error || "Não foi possível trazer as conversas agora.")
          if (!vivo.current) return
          setAndamento({ ...d, id: alvo }); avancar.current?.()
          if (d.estado === "pronto") { conversas = Math.max(conversas, d.conversas || 0); break }
          await new Promise((ok) => setTimeout(ok, 600))
        }
      }
      if (vivo.current) toast.success(conversas ? `Conversas em dia: ${conversas} do aparelho.` : "Nenhuma conversa individual no aparelho ainda.")
    } catch (e: any) { if (vivo.current) toast.error(e.message) }
    finally { rodando.current = false; if (vivo.current) { setAndamento(null); carregar(); avancar.current?.() } }
  }, [numeros, carregar])

  useEffect(() => { vivo.current = true; carregar(); return () => { vivo.current = false } }, [carregar])
  return { numeros, limite, habilitado, falhou, andamento, carregar, sincronizar }
}
