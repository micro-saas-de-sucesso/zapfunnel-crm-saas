"use client"

import { useEffect, useState } from "react"
import { authFetch } from "@/contexts/auth-context"

export type Dash = {
  dias: number; active_leads: number; total_leads: number; new_leads: number; conversations_today: number; connections: number; contacts: number; messages: number
  by_stage: Record<string, number>; won: number; lost: number; won_value: number; open_value: number; conversion: number | null; msg_series: { label: string; in: number; out: number; antes: number }[]
  messages_antes: number; new_leads_antes: number; received: number; tira: { dia: string; n: number }[]; por_hora: number[]; resposta_min: number | null; respostas: number
}

export const ETAPAS = [
  { id: "novo", nome: "Novo", cor: "#94a3b8" },
  { id: "em_conversa", nome: "Em conversa", cor: "#38bdf8" },
  { id: "qualificado", nome: "Qualificado", cor: "#a78bfa" },
  { id: "proposta", nome: "Proposta", cor: "#fbbf24" },
  { id: "ganho", nome: "Ganho", cor: "#34d399" },
  { id: "perdido", nome: "Perdido", cor: "#f87171" },
] as const
export const etapa = (id: string) => ETAPAS.find((e) => e.id === id) || ETAPAS[0]

// vários quadros da mesma tela usam os mesmos números: um pedido só
const pedidos = new Map<number, { quando: number; p: Promise<Dash | null> }>()
export function useDash(dias = 7) {
  const [d, setD] = useState<Dash | null>(null)
  const [erro, setErro] = useState(false)
  const [vez, setVez] = useState(0)
  useEffect(() => { const f = () => { pedidos.clear(); setVez((v) => v + 1) }; window.addEventListener("zf:leads", f); return () => window.removeEventListener("zf:leads", f) }, [])
  useEffect(() => {
    let vivo = true
    let item = pedidos.get(dias)
    if (!item || Date.now() - item.quando > 5000) {
      item = { quando: Date.now(), p: authFetch(`/api/dashboard?dias=${dias}`).then((r) => (r.ok ? r.json() : null)).catch(() => null) }
      pedidos.set(dias, item)
    }
    item.p.then((x) => { if (vivo) { setD(x); setErro(!x) } })
    return () => { vivo = false }
  }, [dias, vez])
  return { d, erro, recarregar: () => { pedidos.clear(); setVez((v) => v + 1) } }
}
