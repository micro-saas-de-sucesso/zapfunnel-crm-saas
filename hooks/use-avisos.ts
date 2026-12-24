"use client"

import { useSyncExternalStore } from "react"
import { authFetch } from "@/contexts/auth-context"
import { contar } from "@/lib/contador"
import { prepararSom, somLigado, tocarAviso } from "@/lib/som"

export type Aviso = { id: string; last_message: string; last_message_at: string; unread: number; contact: { id: string; name: string | null; phone: string | null; avatar_url: string | null } | null }
export type Avisos = { nao_lidas: number; conversas: number; itens: Aviso[]; caidas: { id: string; label: string | null; phone: string | null }[]; numeros: NumeroLigado[] }
export type NumeroLigado = { id: string; label: string | null; phone: string | null; status: string; nome: string; foto: string }

// Um pedido só, dividido entre o menu, a barra do celular e o sino.
const NADA: Avisos = { nao_lidas: 0, conversas: 0, itens: [], caidas: [], numeros: [] }
let dados = NADA, vistos: Map<string, string> | null = null, relogio: ReturnType<typeof setInterval> | null = null, pedindo = false
const ouvintes = new Set<() => void>()
let soltarSom: (() => void) | null = null
const avisar = () => { contar(dados.conversas); ouvintes.forEach((f) => f()) }

function avisarNoSistema(itens: Aviso[]) {
  const antes = vistos
  vistos = new Map(itens.map((a) => [a.id, a.last_message_at]))
  const chegou = antes ? itens.filter((a) => (antes.get(a.id) || "") < a.last_message_at) : []
  if (chegou.length && somLigado()) {
    // com o painel aberto em mais de uma aba, só uma toca
    const marca = chegou.map((a) => a.id + a.last_message_at).sort().join()
    if (localStorage.getItem("zf-tocou") !== marca) { localStorage.setItem("zf-tocou", marca); tocarAviso() }
  }
  if (!antes || typeof Notification === "undefined" || Notification.permission !== "granted" || localStorage.getItem("zf-avisos") !== "1" || !document.hidden) return
  for (const a of chegou) {
    const n = new Notification(a.contact?.name || a.contact?.phone || "Nova conversa", { body: (a.last_message || "Nova mensagem").slice(0, 120), icon: "/icon-192.png", tag: a.id })
    n.onclick = () => { window.focus(); window.location.href = `/inbox?c=${a.id}` }
  }
}
export async function atualizarAvisos() {
  if (pedindo) return
  pedindo = true
  const r = await authFetch("/api/conversations?resumo=1").catch(() => null)
  const d = r?.ok ? await r.json().catch(() => null) : null
  pedindo = false
  if (!d) return
  dados = d; avisarNoSistema(d.itens); avisar()
}
/** Some com o aviso na hora; o servidor confirma na próxima leitura. */
export function limparAvisos(id?: string) {
  const itens = id ? dados.itens.filter((a) => a.id !== id) : [], saiu = dados.itens.find((a) => a.id === id)
  if (id && !saiu) return
  dados = { ...dados, itens, conversas: id ? Math.max(0, dados.conversas - 1) : 0, nao_lidas: id ? Math.max(0, dados.nao_lidas - saiu!.unread) : 0 }
  avisar()
}
/** Ao sair da conta, nada da pessoa anterior fica na memória. */
export function esquecerAvisos() { dados = NADA; vistos = null; avisar() }

function ouvir(f: () => void) {
  ouvintes.add(f)
  if (!relogio) { atualizarAvisos(); relogio = setInterval(atualizarAvisos, 15000); soltarSom = prepararSom() }
  return () => { ouvintes.delete(f); if (!ouvintes.size && relogio) { clearInterval(relogio); relogio = null; soltarSom?.() } }
}
export const useAvisos = () => useSyncExternalStore(ouvir, () => dados, () => NADA)
