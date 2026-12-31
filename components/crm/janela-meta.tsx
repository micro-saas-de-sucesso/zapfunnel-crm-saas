"use client"

import { useState } from "react"
import { toast } from "sonner"
import { centavos } from "@/lib/formato"
import { botao, campo, Janela, Rotulo } from "./janela"
import { mandarJson } from "./janelas-conversa"

const virgula = (c: number) => (c / 100).toFixed(2).replace(".", ",")

/** Quanto a pessoa quer vender por mês. Vale no painel e nos relatórios. */
export function JanelaMeta({ alvo, onClose, onSalvou }: { alvo: number; onClose: () => void; onSalvou: () => void }) {
  const [v, setV] = useState(alvo ? virgula(alvo) : ""), [indo, setIndo] = useState(false)
  return <Janela titulo="Meta de vendas" onClose={onClose}><form onSubmit={async (e) => { e.preventDefault(); setIndo(true); try { await mandarJson("/api/profile", { settings: { meta_vendas: centavos(v) } }, "PATCH"); toast.success("Meta salva."); onSalvou() } catch (x: any) { toast.error(x.message) } finally { setIndo(false) } }}><label className="block"><Rotulo nota="em reais, por mês">Quanto quer vender</Rotulo><input autoFocus inputMode="decimal" className={campo} placeholder="10.000,00" value={v} onChange={(e) => setV(e.target.value)} /></label><button disabled={indo} className={`${botao} mt-4 w-full`}>Salvar</button></form></Janela>
}
