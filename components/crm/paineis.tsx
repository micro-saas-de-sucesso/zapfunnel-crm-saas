"use client"

import { ArrowDownRight, ArrowUpRight } from "lucide-react"
import { Selo } from "@/components/ui/bento"
import { numero } from "@/lib/formato"

export function Variacao({ agora, antes, periodo }: { agora: number; antes: number; periodo: string }) {
  if (!antes) return <span className="text-[12px] text-muted-foreground">{agora ? `nada ${periodo}` : "sem movimento"}</span>
  const v = Math.round(((agora - antes) / antes) * 100), I = v < 0 ? ArrowDownRight : ArrowUpRight
  return <span className="flex items-center gap-2 text-[12px] text-muted-foreground"><Selo tom={v > 0 ? "verde" : v < 0 ? "ambar" : "neutro"}><I className="size-3" />{v > 0 ? "+" : ""}{v}%</Selo> contra {numero(antes)} {periodo}</span>
}
