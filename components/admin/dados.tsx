"use client"

import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { authFetch } from "@/contexts/auth-context"
import { Carregando, Falhou, Grade, Tile } from "@/components/ui/bento"
import { botao, botaoLeve, Janela } from "@/components/crm/janela"

/** Lê uma rota do admin e sabe repetir. */
export function useDados<T = any>(rota: string) {
  const [d, setD] = useState<T | null>(null), [erro, setErro] = useState(false)
  const ler = useCallback(async () => {
    const r = await authFetch(rota).catch(() => null)
    if (r?.ok) { setD(await r.json()); setErro(false) } else setErro(true)
  }, [rota])
  useEffect(() => { setD(null); ler() }, [ler])
  return { d, erro, ler }
}
/** Grava e conta o resultado. Devolve a resposta, ou nulo se falhou. */
export async function gravar(metodo: "POST" | "PATCH" | "DELETE", rota: string, corpo?: unknown, certo?: string): Promise<any | null> {
  const r = await authFetch(rota, { method: metodo, ...(corpo ? { body: JSON.stringify(corpo) } : {}) }).catch(() => null), x = await r?.json().catch(() => ({}))
  if (!r?.ok) { toast.error(x?.error && x.error !== "forbidden" ? x.error : r?.status === 403 ? "Confirme o código do Telegram de novo para continuar." : "Não foi possível concluir."); return null }
  if (certo) toast.success(certo)
  return x
}
export const Espera = ({ erro, onTentar }: { erro: boolean; onTentar: () => void }) => (erro ? <Tile><Falhou onTentar={onTentar} /></Tile> : <Grade><Carregando /><Carregando /><Carregando /><Carregando /><div className="sm:col-span-2 lg:col-span-4"><Carregando altura={320} /></div></Grade>)

export function Confirmar({ titulo, children, acao, onSim, onClose }: { titulo: string; children: React.ReactNode; acao: string; onSim: () => void; onClose: () => void }) {
  return <Janela titulo={titulo} onClose={onClose}><div className="text-sm text-muted-foreground">{children}</div><div className="mt-5 flex justify-end gap-2"><button onClick={onClose} className={botaoLeve}>Voltar</button><button onClick={() => { onClose(); onSim() }} className={`${botao} bg-destructive text-white`}>{acao}</button></div></Janela>
}
export const acaoLinha = "grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
