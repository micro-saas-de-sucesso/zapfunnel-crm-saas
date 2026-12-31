"use client"

import { useCallback, useEffect, useState } from "react"
import { authFetch } from "@/contexts/auth-context"

export type Numeros = { mensagens: number; recebidas: number; enviadas: number; conversas: number; contatos: number; leads: number; criado: number; ganhos: number; perdidos: number; valor: number; perdido: number; ticket: number | null; conversao: number | null; resposta: number | null; respostas: number }
type Linha = Record<"mensagens" | "leads" | "valor" | "conversas" | "ticket" | "resposta", (number | null)[]>
export type Comparar = "periodo" | "ano" | "nada"
export type Painel = {
  de: string; ate: string; dias: number; passo: "hora" | "dia" | "semana" | "mes"; comparar: Comparar; cortado: boolean; canais: string[]; antes: { de: string; ate: string } | null
  nomes: string[]; agora: Numeros; passado: Numeros | null; serie: Linha; serieAntes: Linha | null
  porCanal: { nome: string; n: number; antes?: number }[]; porEtiqueta: { nome: string; n: number; antes?: number }[]; funil: { id: string; n: number }[]; abertos: { id: string; n: number; valor: number }[]
  porHora: number[]; meta: { alvo: number; feito: number }; conexoes: number; contatos: number; hoje: number
}
export type Pedido = { de: string; ate: string; comparar: Comparar; canal: string }

/** Lê os números do período; enquanto o período novo não chega, os anteriores continuam na tela. */
export function usePainel({ de, ate, comparar, canal }: Pedido) {
  const [d, setD] = useState<Painel | null>(null), [erro, setErro] = useState(""), [lendo, setLendo] = useState(true), [vez, setVez] = useState(0), [quando, setQuando] = useState<Date | null>(null)
  const recarregar = useCallback(() => setVez((v) => v + 1), [])
  useEffect(() => {
    // lead novo ou mudado em qualquer tela, e a volta para a aba depois de cinco minutos, atualizam os números
    let saiu = 0
    const olha = () => { if (document.hidden) saiu = Date.now(); else if (saiu && Date.now() - saiu > 300000) recarregar() }
    window.addEventListener("zf:leads", recarregar); document.addEventListener("visibilitychange", olha)
    return () => { window.removeEventListener("zf:leads", recarregar); document.removeEventListener("visibilitychange", olha) }
  }, [recarregar])
  useEffect(() => {
    let vale = true
    setLendo(true); setErro("")
    authFetch(`/api/painel?${new URLSearchParams({ de, ate, comparar, canal })}`).then(async (r) => { const x = await r.json().catch(() => null); if (!vale) return; if (r.ok && x) { setD(x); setQuando(new Date()) } else setErro(x?.error || "Não foi possível carregar.") }).catch(() => vale && setErro("Sem conexão com o servidor.")).finally(() => vale && setLendo(false))
    return () => { vale = false }
  }, [de, ate, comparar, canal, vez])
  return { d, erro, lendo, quando, recarregar }
}
