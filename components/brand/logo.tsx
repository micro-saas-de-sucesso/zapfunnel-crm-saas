"use client"

import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

const ALTURA = { sm: 28, md: 34, lg: 44 }
// logo próprio, enviado em Administração > Marca. Procura uma vez só por visita.
const PROPRIO = process.env.NEXT_PUBLIC_SUPABASE_URL ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/brand/logo.png` : ""
let busca: Promise<string> | null = null
const procurar = () => (busca ??= new Promise((ok) => { if (!PROPRIO) return ok(""); const i = new window.Image(); i.onload = () => ok(PROPRIO); i.onerror = () => ok(""); i.src = PROPRIO }))

/** Balão de conversa com um Z que se estreita, como um funil. Arquivos em public/brand/. */
export function Simbolo({ size = 34, className }: { size?: number; className?: string }) {
  return <svg viewBox="0 0 256 256" width={size} height={size} aria-hidden="true" className={cn("shrink-0 text-[#12b76f]", className)}><path fill="currentColor" fillRule="evenodd" d="M126.5 231.7A110 110 0 1 0 24.3 129.5L29.8 209.2Q29.3 226.7 46.8 226.2ZM74.0 77.0Q74.0 70.0 81.0 70.0L183.0 70.0Q190.0 70.0 190.0 77.0L190.0 88.0Q190.0 95.0 184.7 99.5L134.3 142.5Q129.0 147.0 136.0 147.0L165.0 147.0Q172.0 147.0 172.0 154.0L172.0 167.0Q172.0 174.0 165.0 174.0L99.0 174.0Q92.0 174.0 92.0 167.0L92.0 156.0Q92.0 149.0 97.3 144.5L147.7 101.5Q153.0 97.0 146.0 97.0L81.0 97.0Q74.0 97.0 74.0 90.0Z" /></svg>
}

export function Logo({ size = "md", withWordmark = true, subtitle, className }: { size?: keyof typeof ALTURA; withWordmark?: boolean; subtitle?: string; className?: string }) {
  const [proprio, setProprio] = useState("")
  useEffect(() => { procurar().then(setProprio) }, [])
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {proprio ? <img src={proprio} alt="" style={{ height: ALTURA[size], maxWidth: 160 }} className="object-contain" /> : <Simbolo size={ALTURA[size]} />}
      {withWordmark ? <span className="leading-tight"><span className="block text-lg font-bold tracking-[-0.03em]">ZapFunnel</span>{subtitle && <span className="block text-xs text-muted-foreground">{subtitle}</span>}</span> : <span className="sr-only">ZapFunnel</span>}
    </span>
  )
}

/** Só o símbolo, num quadrado: usado no menu recolhido. */
export function Marca({ size = 28 }: { size?: number }) {
  const [proprio, setProprio] = useState("")
  useEffect(() => { procurar().then(setProprio) }, [])
  // eslint-disable-next-line @next/next/no-img-element
  return proprio ? <img src={proprio} alt="" style={{ width: size, height: size }} className="object-contain" /> : <Simbolo size={size} />
}
