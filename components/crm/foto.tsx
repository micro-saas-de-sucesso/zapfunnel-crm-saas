"use client"

import { useEffect, useState } from "react"
import { authFetch } from "@/contexts/auth-context"
import { fotoVencida } from "@/lib/wa-contatos"
import { iniciais } from "@/lib/formato"
import { cn } from "@/lib/utils"

// As fotos do WhatsApp vencem em alguns dias. Quem aparece na tela com a foto vencida ou
// nunca pedida entra numa fila, e a fila vai ao servidor em lotes de doze.
const sabidas = new Map<string, string>(), ouvintes = new Map<string, Set<(u: string) => void>>(), fila = new Set<string>()
let marcada: ReturnType<typeof setTimeout> | null = null, falhas = 0

async function buscar() {
  marcada = null
  const ids = [...fila].slice(0, 12)
  if (!ids.length) return
  ids.forEach((i) => fila.delete(i))
  const r = await authFetch("/api/whatsapp/fotos", { method: "POST", body: JSON.stringify({ ids }) }).catch(() => null)
  const fotos: Record<string, string> = r?.ok ? (await r.json().catch(() => ({}))).fotos || {} : {}
  if (!r?.ok) falhas++
  for (const id of ids) { const u = fotos[id] ?? ""; sabidas.set(id, u); ouvintes.get(id)?.forEach((f) => f(u)) }
  if (fila.size && falhas < 3) marcada = setTimeout(buscar, 150)
}
function pedir(id: string) {
  if (sabidas.has(id) || falhas >= 3) return
  fila.add(id)
  marcada ??= setTimeout(buscar, 120)
}

const FUNDOS = ["#1f6f55", "#4c4a8f", "#8a5a1f", "#7a3b56", "#2b5f86", "#5a6b2a"]
const fundo = (s: string) => FUNDOS[[...s].reduce((n, c) => (n * 31 + c.codePointAt(0)!) >>> 0, 7) % FUNDOS.length]

/** Foto do contato, com as iniciais no lugar quando a pessoa não mostra foto. */
export function Foto({ id, nome, url, tamanho = 40, className }: { id?: string | null; nome?: string | null; url?: string | null; tamanho?: number; className?: string }) {
  const [nova, setNova] = useState<string | null>(null), [ruim, setRuim] = useState("")
  const guardada = (id && sabidas.get(id)) ?? null, daqui = url && !fotoVencida(url) ? url : ""
  const atual = nova ?? guardada ?? daqui, mostrar = atual && atual !== ruim ? atual : ""
  const precisa = !!id && ((!daqui && url !== "") || (!!ruim && ruim === daqui))
  useEffect(() => { setNova(null); setRuim("") }, [id])
  useEffect(() => {
    if (!id || !precisa) return
    const f = (u: string) => setNova(u), s = ouvintes.get(id) || new Set()
    s.add(f); ouvintes.set(id, s)
    if (sabidas.has(id)) setNova(sabidas.get(id)!); else pedir(id)
    return () => { s.delete(f); if (!s.size) ouvintes.delete(id); fila.delete(id) }
  }, [id, precisa])
  const lado = { width: tamanho, height: tamanho }
  // eslint-disable-next-line @next/next/no-img-element
  if (mostrar) return <img src={mostrar} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setRuim(mostrar)} style={lado} className={cn("shrink-0 rounded-full bg-muted object-cover", className)} />
  return <span aria-hidden style={{ ...lado, background: fundo(nome || "?"), fontSize: Math.max(9, tamanho * 0.34) }} className={cn("grid shrink-0 select-none place-items-center rounded-full font-semibold text-white", className)}>{iniciais(nome)}</span>
}
